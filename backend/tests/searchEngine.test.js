const { describe, it } = require('node:test');
const assert = require('node:assert/strict');

const { calculateIDF, computeTermBM25, scoreCandidateBM25 } = require('../engine/bm25');
const MinHeap = require('../engine/topk');
const { InvertedIndex, tokenizeText, prepareCandidateMeta } = require('../engine/invertedIndex');
const { getRoleCacheKey, revokeToken, tokenDenyList } = require('../middleware/auth');

describe('bm25 scoring', () => {
  it('computes higher IDF for rarer terms', () => {
    const rare = calculateIDF(100, 2);
    const common = calculateIDF(100, 50);
    assert.ok(rare > common);
    assert.ok(rare > 0);
  });

  it('returns 0 BM25 weight when term frequency is zero or negative', () => {
    assert.equal(computeTermBM25(0, 50, 40, 2.5), 0);
    assert.equal(computeTermBM25(-1, 50, 40, 2.5), 0);
  });

  it('ranks candidates with exact skill and headline matches higher', () => {
    const idfMap = new Map([
      ['react', 1.8],
      ['typescript', 2.1]
    ]);

    const strongCand = {
      id: 1,
      headline: 'Senior React Developer',
      skills: ['React', 'TypeScript'],
      years_of_experience: 4,
      resume_text: 'Built React and TypeScript web applications'
    };
    strongCand._meta = prepareCandidateMeta(strongCand);

    const weakCand = {
      id: 2,
      headline: 'Database Administrator',
      skills: ['PostgreSQL'],
      years_of_experience: 4,
      resume_text: 'Mentioned react once in legacy migration notes'
    };
    weakCand._meta = prepareCandidateMeta(weakCand);

    const strongScore = scoreCandidateBM25({
      candidate: strongCand,
      queryTokens: ['react', 'typescript'],
      idfMap,
      avgDocLength: 8
    });
    const weakScore = scoreCandidateBM25({
      candidate: weakCand,
      queryTokens: ['react', 'typescript'],
      idfMap,
      avgDocLength: 8
    });

    assert.ok(strongScore > weakScore);
  });
});

describe('MinHeap top-K selection', () => {
  it('retains only the K highest-scoring items in descending order', () => {
    const heap = new MinHeap(3);
    const entries = [
      { id: 'a', score: 1.2 },
      { id: 'b', score: 9.5 },
      { id: 'c', score: 4.0 },
      { id: 'd', score: 7.8 },
      { id: 'e', score: 2.3 },
      { id: 'f', score: 8.1 }
    ];

    for (const item of entries) {
      heap.push(item);
    }

    assert.equal(heap.size(), 3);
    const top = heap.getSortedResults();
    assert.deepEqual(top.map((r) => r.id), ['b', 'f', 'd']);
  });
});

describe('InvertedIndex', () => {
  it('builds vocabulary, aliases, and candidate lookup sets', () => {
    const index = new InvertedIndex();
    const candidates = [
      {
        id: 1,
        name: 'Alice',
        location: 'Bangalore',
        years_of_experience: 5,
        headline: 'Full Stack Engineer',
        skills: ['React', 'Node.js'],
        resume_text: 'React and PostgreSQL microservices'
      },
      {
        id: 2,
        name: 'Bob',
        location: 'Pune',
        years_of_experience: 3,
        headline: 'Backend Developer',
        skills: ['Python', 'Django'],
        resume_text: 'Python REST APIs and Redis'
      }
    ];

    index.build(candidates);
    index.setAliases([{ alias: 'reactjs', canonical_skill: 'React' }]);

    assert.equal(index.isBuilt, true);
    assert.equal(index.aliasesLoaded, true);
    assert.equal(index.totalDocs, 2);
    assert.equal(index.aliasMap.get('reactjs'), 'react');

    const reactIds = index.getCandidateIdsForTokens(['React']);
    assert.deepEqual(Array.from(reactIds), [1]);

    const matched = index.getCandidatesByIds(reactIds);
    assert.equal(matched.length, 1);
    assert.equal(matched[0].name, 'Alice');

    index.invalidate();
    assert.equal(index.isBuilt, false);
    assert.equal(index.aliasesLoaded, false);
  });

  it('strips leading and trailing dots from tokens', () => {
    assert.deepEqual(tokenizeText('React. Node.js ...test.'), ['react', 'node.js', 'test']);
  });
});

describe('auth middleware helpers', () => {
  it('produces identical role cache keys regardless of param key order or casing', () => {
    const keyA = getRoleCacheKey('recruiter', 'candidates', { q: 'React ', location: 'Bangalore' });
    const keyB = getRoleCacheKey('recruiter', 'candidates', { location: 'bangalore', q: 'react' });
    const keyPublic = getRoleCacheKey('public', 'candidates', { q: 'react', location: 'bangalore' });

    assert.equal(keyA, keyB);
    assert.notEqual(keyA, keyPublic);
  });

  it('adds revoked bearer tokens to the deny-list without prefix', () => {
    const sampleToken = 'sample.jwt.token.for.unit.test';
    revokeToken(`Bearer ${sampleToken}`);
    assert.equal(tokenDenyList.has(sampleToken), true);
    tokenDenyList.delete(sampleToken);
  });
});
