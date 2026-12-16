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

const WORKER_SCRIPT = path.join(__dirname, 'worker.js');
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

  const worker = new Worker(WORKER_SCRIPT);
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

    worker.postMessage({ taskId, shardId, documents });
  });
}

/**
 * Main Supervisor Execution
 */
async function runParallelIndexing(numShards = 4, options = {}) {
  const overallStart = Date.now();
  console.log(`Parallel Indexing Engine: starting ${numShards}-shard rebuild`);

  // Step 1: Use warm in-memory candidates if available, otherwise fetch from PostgreSQL
  const fetchStart = Date.now();
  const useWarmCache = !options.forceDbFetch && globalIndex.isBuilt && globalIndex.candidatesById.size > 0;
  let candidates = null;
  let totalDocuments = 0;

  // Step 2: Partition minimal indexing payloads into shards to avoid cloning unused fields across threads
  const partitions = Array.from({ length: numShards }, () => []);
  if (useWarmCache) {
    for (const cand of globalIndex.candidatesById.values()) {
      const shardIdx = hashPartition(cand.id, numShards);
      partitions[shardIdx].push({
        id: cand.id,
        headline: cand.headline,
        skills: cand.skills,
        resume_text: cand.resume_text
      });
      totalDocuments++;
    }
  } else {
    candidates = await candidateRepository.findAllForIndexing();
    totalDocuments = candidates.length;
    for (let i = 0; i < candidates.length; i++) {
      const cand = candidates[i];
      const shardIdx = hashPartition(cand.id, numShards);
      partitions[shardIdx].push({
        id: cand.id,
        headline: cand.headline,
        skills: cand.skills,
        resume_text: cand.resume_text
      });
    }
  }
  const dbFetchMs = Date.now() - fetchStart;

  console.log(`Loaded ${totalDocuments} candidates (${dbFetchMs}ms).`);

  // Step 3: Dispatch concurrently to persistent parallel worker threads
  const workerStart = Date.now();
  const workerPromises = partitions.map((docs, shardId) => dispatchToWorker(shardId, docs));
  const workerResults = await Promise.all(workerPromises);
  const workersWallMs = Date.now() - workerStart;

  let totalTokensAcrossShards = 0;
  const sortedIndexStreams = new Array(workerResults.length);

  for (let i = 0; i < workerResults.length; i++) {
    const w = workerResults[i];
    console.log(`  Shard [${w.shardId}] finished in ${w.elapsedMs}ms: ${w.docCount} docs, ${w.uniqueTerms} unique terms`);
    totalTokensAcrossShards += w.totalTokens;
    sortedIndexStreams[i] = w.sortedIndexEntries;
  }

  // Step 4: K-Way Heap Merge of Partial Indexes
  const mergeStart = Date.now();
  const { finalIndex, idfMap, totalTerms } = kWayMerge(sortedIndexStreams, totalDocuments);
  const mergeElapsed = Date.now() - mergeStart;

  const avgDocLength = totalDocuments > 0 ? totalTokensAcrossShards / totalDocuments : 0;
  console.log(`K-Way Merge complete in ${mergeElapsed}ms (${totalTerms} terms, avgdl=${avgDocLength.toFixed(2)})`);

  // Step 5: Atomic Zero-Downtime Memory Swap in live Search Engine without intermediate .map() arrays
  const nextIndex = new Map();
  for (const [term, postings] of finalIndex.entries()) {
    const docIdSet = new Set();
    for (let i = 0; i < postings.length; i++) {
      docIdSet.add(postings[i].docId);
    }
    nextIndex.set(term, docIdSet);
  }
  globalIndex.index = nextIndex;
  globalIndex.idfMap = idfMap;
  globalIndex.totalDocs = totalDocuments;
  globalIndex.avgDocLength = avgDocLength;
  if (!useWarmCache && candidates) {
    globalIndex.setCandidates(candidates);
  }
  globalIndex.isBuilt = true;

  // Step 6: Optimistic immediate version + write-behind atomic CTE publish to PostgreSQL
  const dbPublishStart = Date.now();
  const baseVer = latestActiveVersion?.version_number ?? (await indexRepository.getMaxVersionNumber());
  const nextVer = baseVer + 1;
  const nowIso = new Date().toISOString();

  const optimisticVersion = {
    version_number: nextVer,
    status: 'active',
    shard_count: numShards,
    total_documents: totalDocuments,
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
        totalDocuments,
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
  console.log(`Indexing Engine completed in ${totalTime}ms (Workers: ${workersWallMs}ms, Merge: ${mergeElapsed}ms, Publish Dispatch: ${dbPublishMs}ms)`);

  return {
    success: true,
    version: latestActiveVersion,
    shards: workerResults.map(w => ({ shardId: w.shardId, docs: w.docCount, terms: w.uniqueTerms, elapsedMs: w.elapsedMs })),
    totalDocuments,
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
