const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { Worker } = require('node:worker_threads');

const { tokenize, processPartition } = require('../engine/parallel/worker');
const { kWayMerge, MergeHeap } = require('../engine/parallel/kWayMerge');
const { hashPartition } = require('../engine/parallel/supervisor');

describe('worker.tokenize', () => {
  it('returns an empty array for null, undefined, or empty input', () => {
    assert.deepEqual(tokenize(''), []);
    assert.deepEqual(tokenize(null), []);
    assert.deepEqual(tokenize(undefined), []);
    assert.deepEqual(tokenize('   !!!   '), []);
  });

  it('keeps technical symbols like C++, C#, Node.js, and hyphens intact', () => {
    const tokens = tokenize('Senior Node.js & C++ / C# Engineer - AWS, K8s');
    assert.deepEqual(tokens, [
      'senior',
      'node.js',
      'c++',
      'c#',
      'engineer',
      '-',
      'aws',
      'k8s'
    ]);
  });

  it('normalizes mixed casing and splits punctuation boundaries', () => {
    const tokens = tokenize('Full-Stack | Python, Docker, React.js (PostgreSQL)');
    assert.deepEqual(tokens, [
      'full-stack',
      'python',
      'docker',
      'react.js',
      'postgresql'
    ]);
  });
});

describe('worker.processPartition', () => {
  it('builds a lexicographically sorted partial index with accurate term frequencies', () => {
    const docs = [
      {
        id: 10,
        headline: 'React Frontend Engineer',
        resume_text: 'Built React apps with React hooks',
        skills: ['React', 'JavaScript']
      },
      {
        id: 20,
        headline: 'Backend Python Engineer',
        resume_text: 'FastAPI and PostgreSQL services',
        skills: ['Python', 'PostgreSQL']
      }
    ];

    const res = processPartition(0, docs);

    assert.equal(res.shardId, 0);
    assert.equal(res.docCount, 2);
    assert.ok(res.totalTokens > 0);
    assert.equal(res.uniqueTerms, res.sortedIndexEntries.length);

    for (let i = 1; i < res.sortedIndexEntries.length; i++) {
      const prev = res.sortedIndexEntries[i - 1][0];
      const curr = res.sortedIndexEntries[i][0];
      assert.ok(prev < curr, `expected ${prev} < ${curr}`);
    }

    const indexMap = new Map(res.sortedIndexEntries);
    assert.deepEqual(indexMap.get('react'), [{ docId: 10, tf: 4 }]);
    assert.deepEqual(indexMap.get('postgresql'), [{ docId: 20, tf: 2 }]);
  });

  it('handles empty shards cleanly', () => {
    const res = processPartition(2, []);
    assert.equal(res.shardId, 2);
    assert.equal(res.docCount, 0);
    assert.equal(res.totalTokens, 0);
    assert.equal(res.uniqueTerms, 0);
    assert.deepEqual(res.sortedIndexEntries, []);
    assert.deepEqual(res.docLengths, []);
  });

  it('runs inside a Node worker_thread in pooled message mode', async () => {
    const workerPath = path.join(__dirname, '../engine/parallel/worker.js');
    const worker = new Worker(workerPath);

    try {
      const msg = await new Promise((resolve, reject) => {
        worker.once('message', resolve);
        worker.once('error', reject);
        worker.postMessage({
          taskId: 7,
          shardId: 1,
          documents: [
            { id: 101, headline: 'SRE', resume_text: 'Docker Kubernetes', skills: ['Go'] }
          ]
        });
      });

      assert.equal(msg.taskId, 7);
      assert.equal(msg.result.shardId, 1);
      assert.equal(msg.result.docCount, 1);
      assert.equal(msg.result.totalTokens, 4);
      assert.equal(msg.result.uniqueTerms, 4);
    } finally {
      await worker.terminate();
    }
  });
});

describe('kWayMerge & MergeHeap', () => {
  it('pops items in lexicographical term order', () => {
    const heap = new MergeHeap();
    heap.push({ term: 'zebra', postings: [], workerIdx: 0 });
    heap.push({ term: 'aws', postings: [], workerIdx: 1 });
    heap.push({ term: 'node.js', postings: [], workerIdx: 2 });
    heap.push({ term: 'docker', postings: [], workerIdx: 3 });

    const popped = [];
    while (heap.size() > 0) {
      popped.push(heap.pop().term);
    }
    assert.deepEqual(popped, ['aws', 'docker', 'node.js', 'zebra']);
    assert.equal(heap.pop(), null);
  });

  it('supports replaceTop on empty and non-empty heaps', () => {
    const heap = new MergeHeap();
    heap.replaceTop({ term: 'react', postings: [], workerIdx: 0 });
    assert.equal(heap.peek().term, 'react');

    heap.push({ term: 'typescript', postings: [], workerIdx: 1 });
    heap.replaceTop({ term: 'vue', postings: [], workerIdx: 0 });
    assert.equal(heap.pop().term, 'typescript');
    assert.equal(heap.pop().term, 'vue');
  });

  it('merges postings across shards and calculates global IDF', () => {
    const docs = [
      { id: 1, headline: 'React Engineer', resume_text: 'React Node.js', skills: ['React'] },
      { id: 2, headline: 'Backend Engineer', resume_text: 'Python PostgreSQL', skills: ['Python'] },
      { id: 3, headline: 'Full Stack', resume_text: 'React Python Docker', skills: ['Docker'] },
      { id: 4, headline: 'Infra', resume_text: 'Kubernetes AWS', skills: ['Kubernetes'] }
    ];

    const shards = [[], [], [], []];
    for (const d of docs) {
      shards[hashPartition(d.id, 4)].push(d);
    }

    const streams = shards.map((s, idx) => processPartition(idx, s).sortedIndexEntries);
    const merged = kWayMerge(streams, docs.length);

    assert.equal(merged.finalIndex.get('react').length, 2);
    assert.equal(merged.finalIndex.get('python').length, 2);
    assert.equal(merged.finalIndex.get('kubernetes').length, 1);
    assert.equal(merged.totalTerms, merged.finalIndex.size);

    assert.ok(merged.idfMap.get('kubernetes') > merged.idfMap.get('react'));
  });
});

describe('supervisor.hashPartition', () => {
  it('assigns deterministic shards within [0, numShards)', () => {
    for (let id = 1; id <= 50; id++) {
      const shardA = hashPartition(id, 4);
      const shardB = hashPartition(id, 4);
      assert.equal(shardA, shardB);
      assert.ok(shardA >= 0 && shardA < 4);
    }
  });
});
