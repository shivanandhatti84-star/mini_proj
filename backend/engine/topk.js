/**
 * Top-K Min-Heap Algorithm
 * Maintains the K highest-scoring elements in O(N log K) time and O(K) space,
 * avoiding expensive full-array O(N log N) sorting.
 */

class MinHeap {
  constructor(k) {
    this.k = k;
    this.heap = [];
  }

  size() {
    return this.heap.length;
  }

  peek() {
    return this.heap[0];
  }

  push(element) {
    if (this.heap.length < this.k) {
      this.heap.push(element);
      this._bubbleUp(this.heap.length - 1);
    } else if (element.score > this.heap[0].score) {
      // Replace root if current element has higher score
      this.heap[0] = element;
      this._sinkDown(0);
    }
  }

  getSortedResults() {
    // Return sorted in descending order (highest score first)
    return [...this.heap].sort((a, b) => b.score - a.score);
  }

  _bubbleUp(index) {
    while (index > 0) {
      const parentIdx = Math.floor((index - 1) / 2);
      if (this.heap[index].score < this.heap[parentIdx].score) {
        [this.heap[index], this.heap[parentIdx]] = [this.heap[parentIdx], this.heap[index]];
        index = parentIdx;
      } else {
        break;
      }
    }
  }

  _sinkDown(index) {
    const length = this.heap.length;
    while (true) {
      const leftChildIdx = 2 * index + 1;
      const rightChildIdx = 2 * index + 2;
      let smallestIdx = index;

      if (leftChildIdx < length && this.heap[leftChildIdx].score < this.heap[smallestIdx].score) {
        smallestIdx = leftChildIdx;
      }

      if (rightChildIdx < length && this.heap[rightChildIdx].score < this.heap[smallestIdx].score) {
        smallestIdx = rightChildIdx;
      }

      if (smallestIdx !== index) {
        [this.heap[index], this.heap[smallestIdx]] = [this.heap[smallestIdx], this.heap[index]];
        index = smallestIdx;
      } else {
        break;
      }
    }
  }
}

module.exports = MinHeap;
