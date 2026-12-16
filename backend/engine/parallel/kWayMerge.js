/**
 * K-Way Merge Algorithm (Heap Merge)
 * Merges K sorted partial indexes from parallel workers into a single unified global index.
 * 
 * Complexity: O(M log K)
 *   where M = total unique term instances across all shards
 *   K = number of parallel worker shards (e.g. 4)
 */

const { calculateIDF } = require('../bm25');

class MergeHeap {
  constructor() {
    this.heap = [];
  }

  push(item) {
    this.heap.push(item);
    this._up(this.heap.length - 1);
  }

  pop() {
    if (this.heap.length === 0) return null;
    const top = this.heap[0];
    const bottom = this.heap.pop();
    if (this.heap.length > 0) {
      this.heap[0] = bottom;
      this._down(0);
    }
    return top;
  }

  // Replace root element and restore heap order in a single sift-down pass
  replaceTop(item) {
    if (this.heap.length === 0) {
      this.heap.push(item);
      return;
    }
    this.heap[0] = item;
    this._down(0);
  }

  peek() {
    return this.heap[0] || null;
  }

  size() {
    return this.heap.length;
  }

  _up(i) {
    const heap = this.heap;
    const item = heap[i];
    const term = item.term;

    while (i > 0) {
      const p = (i - 1) >> 1;
      if (term < heap[p].term) {
        heap[i] = heap[p];
        i = p;
      } else {
        break;
      }
    }
    heap[i] = item;
  }

  _down(i) {
    const heap = this.heap;
    const len = heap.length;
    const item = heap[i];
    const term = item.term;

    while (true) {
      const left = (i << 1) + 1;
      if (left >= len) break;

      const right = left + 1;
      let smallest = left;
      if (right < len && heap[right].term < heap[left].term) {
        smallest = right;
      }

      if (heap[smallest].term < term) {
        heap[i] = heap[smallest];
        i = smallest;
      } else {
        break;
      }
    }
    heap[i] = item;
  }
}

function appendPostings(target, source) {
  for (let i = 0; i < source.length; i++) {
    target.push(source[i]);
  }
}

/**
 * Merge partial indexes from all K workers
 * @param {Array<Array<[term, postings]>>} workerSortedIndexes - Array of sorted [term, postings] lists
 * @param {number} totalDocuments - Total documents indexed across all shards
 */
function kWayMerge(workerSortedIndexes, totalDocuments) {
  const shardCount = workerSortedIndexes.length;
  const heap = new MergeHeap();
  const workerPointers = new Int32Array(shardCount);

  // Initialize heap with the first term from each non-empty worker stream
  for (let workerIdx = 0; workerIdx < shardCount; workerIdx++) {
    const stream = workerSortedIndexes[workerIdx];
    if (stream && stream.length > 0) {
      const [term, postings] = stream[0];
      heap.push({ term, postings, workerIdx });
      workerPointers[workerIdx] = 1;
    }
  }

  const finalIndex = new Map();  // term -> consolidated postings
  const idfMap = new Map();      // term -> idf

  while (heap.size() > 0) {
    const currentTerm = heap.peek().term;
    let consolidatedPostings = null;
    let copied = false;

    // Collect postings for currentTerm across all shards that contain it
    while (heap.size() > 0 && heap.peek().term === currentTerm) {
      const top = heap.peek();
      const postings = top.postings;
      const wIdx = top.workerIdx;

      if (consolidatedPostings === null) {
        consolidatedPostings = postings;
      } else {
        if (!copied) {
          // Only allocate a new array when multiple shards share the same term
          consolidatedPostings = consolidatedPostings.slice();
          copied = true;
        }
        appendPostings(consolidatedPostings, postings);
      }

      const stream = workerSortedIndexes[wIdx];
      const nextPtr = workerPointers[wIdx];
      if (nextPtr < stream.length) {
        const [nextTerm, nextPostings] = stream[nextPtr];
        workerPointers[wIdx] = nextPtr + 1;
        heap.replaceTop({ term: nextTerm, postings: nextPostings, workerIdx: wIdx });
      } else {
        heap.pop();
      }
    }

    finalIndex.set(currentTerm, consolidatedPostings);

    // Compute global IDF for this term
    const docFrequency = consolidatedPostings.length;
    idfMap.set(currentTerm, calculateIDF(totalDocuments, docFrequency));
  }

  return {
    finalIndex,
    idfMap,
    totalTerms: finalIndex.size
  };
}

module.exports = {
  kWayMerge,
  MergeHeap
};
