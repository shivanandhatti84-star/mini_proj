/**
 * Parallel Indexing Supervisor
 * Coordinates 4-shard hash partitioning, persistent worker thread pool concurrency,
 * K-Way merge consolidation, and single-roundtrip atomic version publication to PostgreSQL.
 */

const path = require('path');
const { Worker } = require('worker_threads');
const candidateRepository = require('../../repositories/candidateRepository');
const indexRepository = require('../../repositories/indexRepository');
const { kWayMerge } = require('./kWayMerge');
const { globalIndex } = require('../invertedIndex');

const workerPool = new Map(); // shardId -> Worker
let nextTaskId = 1;
let latestActiveVersion = null;
let pendingPublishPromise = null;

function setLatestActiveVersion(ver) {
  latestActiveVersion = ver;
}

function getLatestActiveVersion() {
  return latestActiveVersion;
}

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
 * Gets or initializes a persistent worker thread for the shard (avoids V8 isolate cold-start per rebuild)
 */
function getOrCreateWorker(shardId) {
  const existing = workerPool.get(shardId);
  if (existing) return existing;

  const workerScript = path.join(__dirname, 'worker.js');
  const worker = new Worker(workerScript);
  worker.unref(); // Do not block clean process exit
  worker.on('exit', () => workerPool.delete(shardId));
  worker.on('error', () => workerPool.delete(shardId));
  workerPool.set(shardId, worker);
  return worker;
}

/**
 * Pre-warms N persistent worker threads so rebuilds have zero thread-spawn delay
 */
function warmWorkerPool(numShards = 4) {
  for (let i = 0; i < numShards; i++) {
    getOrCreateWorker(i);
  }
}

/**
 * Dispatches a shard partition to its persistent worker thread
 */
function dispatchToWorker(shardId, documents) {
  return new Promise((resolve, reject) => {
    const worker = getOrCreateWorker(shardId);
    const taskId = nextTaskId++;

    const onMessage = (msg) => {
      if (msg.taskId !== taskId) return;
      cleanup();
      if (msg.error) {
        reject(new Error(`Worker ${shardId} error: ${msg.error}`));
      } else {
        resolve(msg.result);
      }
    };

    const onError = (err) => {
      cleanup();
      reject(new Error(`Worker ${shardId} error: ${err.message}`));
    };

    const cleanup = () => {
      worker.off('message', onMessage);
      worker.off('error', onError);
    };

    worker.on('message', onMessage);
    worker.on('error', onError);

    // Strip internal _meta before transferring via structured clone
    const cleanDocs = documents.map(d => (d._meta ? (({ _meta, ...rest }) => rest)(d) : d));
    worker.postMessage({ taskId, shardId, documents: cleanDocs });
  });
}

/**
 * Main Supervisor Execution
 */
async function runParallelIndexing(numShards = 4, options = {}) {
  const overallStart = Date.now();
  console.log('================================================================');
  console.log(`⚡ PARALLEL OS INDEXING ENGINE: ${numShards}-SHARD SUPERVISOR`);
  console.log('================================================================\n');

  // Step 1: Use warm in-memory candidates if available, otherwise fetch from PostgreSQL
  const fetchStart = Date.now();
  let candidates;
  if (!options.forceDbFetch && globalIndex.isBuilt && globalIndex.candidatesById.size > 0) {
    candidates = globalIndex.getCandidatesArray().map(({ _meta, ...rest }) => rest);
  } else {
    candidates = await candidateRepository.findAllForIndexing();
  }
  const dbFetchMs = Date.now() - fetchStart;

  console.log(`📦 Loaded ${candidates.length} candidates (${dbFetchMs}ms).`);

  // Step 2: Partition documents into shards
  const partitions = Array.from({ length: numShards }, () => []);
  for (const cand of candidates) {
    const shardIdx = hashPartition(cand.id, numShards);
    partitions[shardIdx].push(cand);
  }

  // Step 3: Dispatch concurrently to persistent parallel worker threads
  const workerStart = Date.now();
  const workerPromises = partitions.map((docs, shardId) => dispatchToWorker(shardId, docs));
  const workerResults = await Promise.all(workerPromises);
  const workersWallMs = Date.now() - workerStart;

  let totalTokensAcrossShards = 0;
  const sortedIndexStreams = [];

  workerResults.forEach((w) => {
    console.log(`   ✅ Shard [${w.shardId}] finished in ${w.elapsedMs}ms: ${w.docCount} docs, ${w.uniqueTerms} unique terms`);
    totalTokensAcrossShards += w.totalTokens;
    sortedIndexStreams.push(w.sortedIndexEntries);
  });

  // Step 4: K-Way Heap Merge of Partial Indexes
  const mergeStart = Date.now();
  const { finalIndex, idfMap, totalTerms } = kWayMerge(sortedIndexStreams, candidates.length);
  const mergeElapsed = Date.now() - mergeStart;

  const avgDocLength = candidates.length > 0 ? totalTokensAcrossShards / candidates.length : 0;
  console.log(`   🎉 K-Way Merge complete in ${mergeElapsed}ms (${totalTerms} terms, avgdl=${avgDocLength.toFixed(2)})`);

  // Step 5: Atomic Zero-Downtime Memory Swap in live Search Engine
  globalIndex.index = new Map();
  for (const [term, postings] of finalIndex.entries()) {
    globalIndex.index.set(term, new Set(postings.map(p => p.docId)));
  }
  globalIndex.idfMap = idfMap;
  globalIndex.totalDocs = candidates.length;
  globalIndex.avgDocLength = avgDocLength;
  globalIndex.setCandidates(candidates);
  globalIndex.isBuilt = true;

  // Step 6: Optimistic immediate version + write-behind atomic CTE publish to PostgreSQL
  // (avoids blocking HTTP response on ~3-5s remote Neon AWS us-east-2 TLS round-trip)
  const dbPublishStart = Date.now();
  const baseVer = latestActiveVersion?.version_number ?? (await indexRepository.getMaxVersionNumber());
  const nextVer = baseVer + 1;
  const nowIso = new Date().toISOString();

  const optimisticVersion = {
    version_number: nextVer,
    status: 'active',
    shard_count: numShards,
    total_documents: candidates.length,
    total_terms: totalTerms,
    avg_doc_length: avgDocLength.toFixed(2),
    manifest_path: `manifest_v${nextVer}.json`,
    notes: `Parallel ${numShards}-shard build with K-Way heap merge`,
    built_at: nowIso,
    activated_at: nowIso,
    superseded_at: null
  };
  latestActiveVersion = optimisticVersion;

  const publishTask = (async () => {
    try {
      if (pendingPublishPromise) {
        await pendingPublishPromise.catch(() => {});
      }
      const saved = await indexRepository.publishActiveVersionAtomic({
        shardCount: numShards,
        totalDocuments: candidates.length,
        totalTerms,
        avgDocLength: avgDocLength.toFixed(2),
        notes: optimisticVersion.notes
      });
      if (saved && saved.version_number >= (latestActiveVersion?.version_number || 0)) {
        latestActiveVersion = saved;
      }
      return saved;
    } catch (err) {
      console.error('Background index_versions publish error:', err.message);
      return null;
    }
  })();

  pendingPublishPromise = publishTask;
  if (options.waitForDbPublish) {
    await publishTask;
  }
  const dbPublishMs = Date.now() - dbPublishStart;

  const totalTime = Date.now() - overallStart;
  console.log(`\n⚡ Indexing Engine completed in ${totalTime}ms (Workers: ${workersWallMs}ms, Merge: ${mergeElapsed}ms, Publish Dispatch: ${dbPublishMs}ms)!`);

  return {
    success: true,
    version: latestActiveVersion,
    shards: workerResults.map(w => ({ shardId: w.shardId, docs: w.docCount, terms: w.uniqueTerms, elapsedMs: w.elapsedMs })),
    totalDocuments: candidates.length,
    totalTerms,
    avgDocLength: +avgDocLength.toFixed(2),
    dbFetchMs,
    workersWallMs,
    mergeElapsedMs: mergeElapsed,
    dbPublishMs,
    totalDurationMs: totalTime
  };
}

module.exports = {
  runParallelIndexing,
  warmWorkerPool,
  setLatestActiveVersion,
  getLatestActiveVersion,
  hashPartition
};

// Run standalone if invoked from CLI
if (require.main === module) {
  require('dotenv').config();
  runParallelIndexing(4, { forceDbFetch: true, waitForDbPublish: true })
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Supervisor failure:', err);
      process.exit(1);
    });
}
