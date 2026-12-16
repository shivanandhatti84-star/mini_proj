/**
 * Worker Thread for Parallel Shard Indexing
 * Supports both persistent pooled messaging (zero V8 spawn overhead)
 * and one-shot workerData execution.
 */

const { parentPort, workerData } = require('worker_threads');

const TOKEN_PATTERN = /[a-z0-9.#+-]+/g;

function tokenize(text) {
  if (!text) return [];
  return String(text).toLowerCase().match(TOKEN_PATTERN) || [];
}

function compareEntries(a, b) {
  if (a[0] < b[0]) return -1;
  if (a[0] > b[0]) return 1;
  return 0;
}

function appendTokens(text, tfMap) {
  if (!text) return 0;
  const matches = String(text).toLowerCase().match(TOKEN_PATTERN);
  if (!matches) return 0;

  for (let i = 0; i < matches.length; i++) {
    const token = matches[i];
    tfMap.set(token, (tfMap.get(token) || 0) + 1);
  }
  return matches.length;
}

function processPartition(shardId, documents) {
  const startTime = performance.now();
  const partialIndex = new Map(); // term -> Array<{ docId, tf }>
  const docLengths = new Array(documents.length);
  const tfMap = new Map();
  let totalTokensInShard = 0;

  for (let i = 0; i < documents.length; i++) {
    const doc = documents[i];
    tfMap.clear();

    let docLength = 0;
    docLength += appendTokens(doc.headline, tfMap);
    docLength += appendTokens(doc.resume_text, tfMap);

    const skills = doc.skills;
    if (Array.isArray(skills) && skills.length > 0) {
      for (let j = 0; j < skills.length; j++) {
        docLength += appendTokens(skills[j], tfMap);
      }
    }

    docLengths[i] = [doc.id, docLength];
    totalTokensInShard += docLength;

    for (const [term, tf] of tfMap.entries()) {
      let postings = partialIndex.get(term);
      if (!postings) {
        postings = [];
        partialIndex.set(term, postings);
      }
      postings.push({ docId: doc.id, tf });
    }
  }

  const sortedEntries = Array.from(partialIndex.entries()).sort(compareEntries);

  return {
    shardId,
    docCount: documents.length,
    totalTokens: totalTokensInShard,
    uniqueTerms: sortedEntries.length,
    elapsedMs: Math.round(performance.now() - startTime),
    sortedIndexEntries: sortedEntries,
    docLengths
  };
}

if (parentPort) {
  if (workerData && workerData.documents) {
    const result = processPartition(workerData.shardId, workerData.documents);
    parentPort.postMessage(result);
  } else {
    // Persistent worker pool mode: process jobs sent via postMessage
    parentPort.on('message', ({ taskId, shardId, documents }) => {
      try {
        const result = processPartition(shardId, documents);
        parentPort.postMessage({ taskId, result });
      } catch (err) {
        parentPort.postMessage({ taskId, error: err.message });
      }
    });
  }
}

module.exports = { processPartition, tokenize };
