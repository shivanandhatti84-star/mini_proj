/**
 * Worker Thread for Parallel Shard Indexing
 * Each worker processes its assigned shard partition independently,
 * constructing a sorted partial inverted index.
 */

const { parentPort, workerData } = require('worker_threads');

function tokenize(text) {
  if (!text) return [];
  return text
    .toLowerCase()
    .replace(/[^a-z0-9.#+ -]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

function processPartition(shardId, documents) {
  const startTime = Date.now();
  const partialIndex = new Map(); // term -> Array<{ docId, tf }>
  const docLengths = new Map();
  let totalTokensInShard = 0;

  for (const doc of documents) {
    const rawText = `${doc.headline || ''} ${doc.resume_text || ''} ${(doc.skills || []).join(' ')}`;
    const tokens = tokenize(rawText);
    const docLength = tokens.length;
    docLengths.set(doc.id, docLength);
    totalTokensInShard += docLength;

    // Calculate term frequencies in this document
    const tfMap = new Map();
    for (const t of tokens) {
      tfMap.set(t, (tfMap.get(t) || 0) + 1);
    }

    // Append to partial index posting list
    for (const [term, tf] of tfMap.entries()) {
      if (!partialIndex.has(term)) {
        partialIndex.set(term, []);
      }
      partialIndex.get(term).push({ docId: doc.id, tf });
    }
  }

  // Convert partial index to sorted array of [term, postings] for K-way merge
  const sortedEntries = Array.from(partialIndex.entries()).sort((a, b) => a[0].localeCompare(b[0]));

  return {
    shardId,
    docCount: documents.length,
    totalTokens: totalTokensInShard,
    uniqueTerms: sortedEntries.length,
    elapsedMs: Date.now() - startTime,
    sortedIndexEntries: sortedEntries,
    docLengths: Array.from(docLengths.entries())
  };
}

if (parentPort && workerData) {
  const result = processPartition(workerData.shardId, workerData.documents);
  parentPort.postMessage(result);
}

module.exports = { processPartition, tokenize };
