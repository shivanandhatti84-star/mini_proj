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

  peek() {
    return this.heap[0] || null;
  }

  size() {
    return this.heap.length;
  }

  _up(i) {
    while (i > 0) {
      const p = Math.floor((i - 1) / 2);
      if (this.heap[i].term.localeCompare(this.heap[p].term) < 0) {
        [this.heap[i], this.heap[p]] = [this.heap[p], this.heap[i]];
        i = p;
      } else {
        break;
      }
    }
  }

  _down(i) {
    const len = this.heap.length;
    while (true) {
      const left = 2 * i + 1;
      const right = 2 * i + 2;
      let smallest = i;

      if (left < len && this.heap[left].term.localeCompare(this.heap[smallest].term) < 0) {
        smallest = left;
      }
      if (right < len && this.heap[right].term.localeCompare(this.heap[smallest].term) < 0) {
        smallest = right;
      }
      if (smallest !== i) {
        [this.heap[i], this.heap[smallest]] = [this.heap[smallest], this.heap[i]];
        i = smallest;
      } else {
        break;
      }
    }
  }
}

/**
 * Merge partial indexes from all K workers
 * @param {Array<Array<[term, postings]>>} workerSortedIndexes - Array of sorted [term, postings] lists
 * @param {number} totalDocuments - Total documents indexed across all shards
 */
function kWayMerge(workerSortedIndexes, totalDocuments) {
  const heap = new MergeHeap();
  const workerPointers = new Array(workerSortedIndexes.length).fill(0);

  // Initialize heap with first term from each worker stream
  workerSortedIndexes.forEach((stream, workerIdx) => {
    if (stream.length > 0) {
      const [term, postings] = stream[0];
      heap.push({ term, postings, workerIdx });
      workerPointers[workerIdx] = 1;
    }
  });

  const finalIndex = new Map();  // term -> consolidated postings
  const idfMap = new Map();      // term -> idf

  while (heap.size() > 0) {
    // Current smallest term
    const currentTerm = heap.peek().term;
    const consolidatedPostings = [];

    // Collect postings for currentTerm from all workers that have this term
    while (heap.size() > 0 && heap.peek().term === currentTerm) {
      const item = heap.pop();
      consolidatedPostings.push(...item.postings);

      // Advance this worker's stream
      const wIdx = item.workerIdx;
      if (workerPointers[wIdx] < workerSortedIndexes[wIdx].length) {
        const [nextTerm, nextPostings] = workerSortedIndexes[wIdx][workerPointers[wIdx]];
        heap.push({ term: nextTerm, postings: nextPostings, workerIdx: wIdx });
        workerPointers[wIdx]++;
      }
    }

    finalIndex.set(currentTerm, consolidatedPostings);

    // Compute global IDF for this term
    const docFrequency = consolidatedPostings.length;
    const idf = calculateIDF(totalDocuments, docFrequency);
    idfMap.set(currentTerm, idf);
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
