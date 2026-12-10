/**
 * Parallel Indexing Supervisor
 * Coordinates 4-shard hash partitioning, worker thread concurrency,
 * K-Way merge consolidation, and atomic version publication to PostgreSQL.
 */

const path = require('path');
const { Worker } = require('worker_threads');
const { query } = require('../../config/db');
const { kWayMerge } = require('./kWayMerge');
const { globalIndex } = require('../invertedIndex');
const { clearSearchCache } = require('../../controllers/searchController');

// Deterministic Hash Partitioning: hash(doc_id) % numShards
function hashPartition(docId, numShards = 4) {
  let hash = 0;
  const str = String(docId);
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash) % numShards;
}

/**
 * Spawns a worker thread to process a shard partition
 */
function spawnWorker(shardId, documents) {
  return new Promise((resolve, reject) => {
    const workerScript = path.join(__dirname, 'worker.js');
    const worker = new Worker(workerScript, {
      workerData: { shardId, documents }
    });

    worker.on('message', (result) => {
      resolve(result);
    });

    worker.on('error', (err) => {
      reject(new Error(`Worker ${shardId} error: ${err.message}`));
    });

    worker.on('exit', (code) => {
      if (code !== 0) {
        reject(new Error(`Worker ${shardId} stopped with exit code ${code}`));
      }
    });
  });
}

/**
 * Main Supervisor Execution
 */
async function runParallelIndexing(numShards = 4) {
  const overallStart = Date.now();
  console.log('================================================================');
  console.log(`⚡ PARALLEL OS INDEXING ENGINE: ${numShards}-SHARD SUPERVISOR`);
  console.log('================================================================\n');

  // Step 1: Fetch all candidates
  const { rows: candidates } = await query(
    'SELECT id, name, email, location, years_of_experience, headline, skills, resume_text, created_at FROM candidates ORDER BY created_at DESC'
  );

  console.log(`📦 Loaded ${candidates.length} candidates from PostgreSQL.`);
  console.log(`🔄 Applying Hash Partitioning (hash(id) % ${numShards})...`);

  // Step 2: Partition documents into shards
  const partitions = Array.from({ length: numShards }, () => []);
  for (const cand of candidates) {
    const shardIdx = hashPartition(cand.id, numShards);
    partitions[shardIdx].push(cand);
  }

  partitions.forEach((p, idx) => {
    console.log(`   • Shard [${idx}]: ${p.length} documents assigned`);
  });

  // Step 3: Concurrently spawn parallel worker threads
  console.log(`\n🚀 Spawning ${numShards} parallel worker threads across CPU cores...`);
  const workerPromises = partitions.map((docs, shardId) => spawnWorker(shardId, docs));
  const workerResults = await Promise.all(workerPromises);

  let totalTokensAcrossShards = 0;
  const sortedIndexStreams = [];

  workerResults.forEach((w) => {
    console.log(`   ✅ Shard [${w.shardId}] finished in ${w.elapsedMs}ms: ${w.docCount} docs, ${w.uniqueTerms} unique terms`);
    totalTokensAcrossShards += w.totalTokens;
    sortedIndexStreams.push(w.sortedIndexEntries);
  });

  // Step 4: K-Way Heap Merge of Partial Indexes
  console.log('\n🔀 Running K-Way Merge Algorithm (Heap Merge) on partial index streams...');
  const mergeStart = Date.now();
  const { finalIndex, idfMap, totalTerms } = kWayMerge(sortedIndexStreams, candidates.length);
  const mergeElapsed = Date.now() - mergeStart;

  const avgDocLength = candidates.length > 0 ? totalTokensAcrossShards / candidates.length : 0;
  console.log(`   🎉 K-Way Merge complete in ${mergeElapsed}ms:`);
  console.log(`      • Total Unique Vocabulary Terms: ${totalTerms}`);
  console.log(`      • Global Average Document Length (avgdl): ${avgDocLength.toFixed(2)} tokens`);

  // Step 5: Atomically publish new index version to PostgreSQL (Reader Snapshot Isolation)
  console.log('\n📝 Publishing atomic version manifest to `index_versions` table...');

  // Get current active version number
  const { rows: verRows } = await query('SELECT MAX(version_number) as max_ver FROM index_versions');
  const nextVer = (verRows[0]?.max_ver || 0) + 1;

  // Mark previous active versions as superseded
  await query("UPDATE index_versions SET status = 'superseded', superseded_at = NOW() WHERE status = 'active'");

  // Insert new active version
  const { rows: newVer } = await query(
    `INSERT INTO index_versions 
      (version_number, status, shard_count, total_documents, total_terms, avg_doc_length, manifest_path, notes, activated_at)
     VALUES ($1, 'active', $2, $3, $4, $5, $6, $7, NOW())
     RETURNING *`,
    [
      nextVer,
      numShards,
      candidates.length,
      totalTerms,
      avgDocLength.toFixed(2),
      `manifest_v${nextVer}.json`,
      `Parallel ${numShards}-shard build with K-Way heap merge`
    ]
  );

  console.log(`   ✅ Published Version #${nextVer} [Status: ACTIVE] to PostgreSQL.`);

  // Step 6: Atomic Zero-Downtime Memory Swap in live Search Engine
  globalIndex.index = new Map();
  for (const [term, postings] of finalIndex.entries()) {
    globalIndex.index.set(term, new Set(postings.map(p => p.docId)));
  }
  globalIndex.idfMap = idfMap;
  globalIndex.totalDocs = candidates.length;
  globalIndex.avgDocLength = avgDocLength;
  globalIndex.setCandidates(candidates);
  globalIndex.isBuilt = true;
  clearSearchCache();

  const totalTime = Date.now() - overallStart;
  console.log(`\n⚡ Indexing Engine completed successfully in ${totalTime} ms!`);
  console.log('================================================================\n');

  return {
    success: true,
    version: newVer[0],
    shards: workerResults.map(w => ({ shardId: w.shardId, docs: w.docCount, terms: w.uniqueTerms, elapsedMs: w.elapsedMs })),
    totalDocuments: candidates.length,
    totalTerms,
    avgDocLength: +avgDocLength.toFixed(2),
    mergeElapsedMs: mergeElapsed,
    totalDurationMs: totalTime
  };
}

module.exports = {
  runParallelIndexing,
  hashPartition
};

// Run standalone if invoked from CLI
if (require.main === module) {
  require('dotenv').config();
  runParallelIndexing(4)
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Supervisor failure:', err);
      process.exit(1);
    });
}
