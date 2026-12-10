/**
 * Inverted Index Data Structure, In-Memory Candidate Store & Skill Alias Cache
 * Maps Term -> Set(candidateId) and caches pre-tokenized candidate metadata
 * for sub-millisecond in-memory BM25 ranking without per-search DB round-trips.
 */

const { calculateIDF } = require('./bm25');

function tokenizeText(text) {
  if (!text) return [];
  return text
    .toLowerCase()
    .replace(/[^a-z0-9.#+ -]/g, ' ')
    .split(/\s+/)
    .map(t => t.replace(/^\.+|\.+$/g, ''))
    .filter(Boolean);
}

function prepareCandidateMeta(cand) {
  const resumeTokens = tokenizeText(cand.resume_text || '');
  const resumeTfMap = new Map();
  for (const token of resumeTokens) {
    resumeTfMap.set(token, (resumeTfMap.get(token) || 0) + 1);
  }

  return {
    lowerHeadline: (cand.headline || '').toLowerCase(),
    lowerLocation: (cand.location || '').toLowerCase(),
    lowerSkillsSet: new Set((cand.skills || []).map(s => String(s).toLowerCase())),
    docLength: resumeTokens.length,
    resumeTfMap
  };
}

class InvertedIndex {
  constructor() {
    this.index = new Map();          // term -> Set(candidateId)
    this.idfMap = new Map();         // term -> idf
    this.candidatesById = new Map(); // candidateId -> { ...cand, _meta }
    this.aliasMap = new Map();       // lowercase alias -> lowercase canonical_skill
    this.totalDocs = 0;
    this.avgDocLength = 0;
    this.docLengths = new Map();     // candidateId -> total token count
    this.isBuilt = false;
    this.aliasesLoaded = false;
  }

  setCandidates(candidates) {
    this.candidatesById.clear();
    for (const cand of candidates) {
      this.candidatesById.set(cand.id, {
        ...cand,
        _meta: prepareCandidateMeta(cand)
      });
    }
  }

  setAliases(aliases) {
    this.aliasMap.clear();
    for (const row of aliases) {
      if (row.alias && row.canonical_skill) {
        this.aliasMap.set(
          row.alias.toLowerCase(),
          row.canonical_skill.toLowerCase()
        );
      }
    }
    this.aliasesLoaded = true;
  }

  invalidate() {
    this.isBuilt = false;
    this.aliasesLoaded = false;
  }

  build(candidates) {
    this.index.clear();
    this.idfMap.clear();
    this.docLengths.clear();
    this.candidatesById.clear();

    this.totalDocs = candidates.length;
    let totalTokens = 0;

    for (const cand of candidates) {
      const meta = prepareCandidateMeta(cand);
      this.candidatesById.set(cand.id, { ...cand, _meta: meta });

      const text = `${cand.headline || ''} ${cand.resume_text || ''} ${(cand.skills || []).join(' ')}`;
      const tokens = tokenizeText(text);

      this.docLengths.set(cand.id, tokens.length);
      totalTokens += tokens.length;

      const uniqueTerms = new Set(tokens);
      for (const term of uniqueTerms) {
        if (!this.index.has(term)) {
          this.index.set(term, new Set());
        }
        this.index.get(term).add(cand.id);
      }
    }

    this.avgDocLength = this.totalDocs > 0 ? totalTokens / this.totalDocs : 0;

    // Compute IDF for all terms in the vocabulary
    for (const [term, docSet] of this.index.entries()) {
      const idf = calculateIDF(this.totalDocs, docSet.size);
      this.idfMap.set(term, idf);
    }

    this.isBuilt = true;
  }

  // Retrieve candidate IDs matching any of the query tokens
  getCandidateIdsForTokens(tokens) {
    const matchingIds = new Set();
    for (const token of tokens) {
      const postList = this.index.get(token.toLowerCase());
      if (postList) {
        for (const id of postList) {
          matchingIds.add(id);
        }
      }
    }
    return matchingIds;
  }

  getCandidatesByIds(idSet) {
    const result = [];
    for (const id of idSet) {
      const cand = this.candidatesById.get(id);
      if (cand) result.push(cand);
    }
    return result;
  }

  getCandidatesArray() {
    return Array.from(this.candidatesById.values());
  }

  getIdf(term) {
    return this.idfMap.get(term.toLowerCase()) || calculateIDF(this.totalDocs, 1);
  }
}

// Global Singleton Instance
const globalIndex = new InvertedIndex();

module.exports = {
  InvertedIndex,
  globalIndex,
  tokenizeText,
  prepareCandidateMeta
};
