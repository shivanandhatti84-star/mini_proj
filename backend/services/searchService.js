const candidateRepository = require('../repositories/candidateRepository');
const searchRepository = require('../repositories/searchRepository');
const { scoreCandidateBM25 } = require('../engine/bm25');
const MinHeap = require('../engine/topk');
const { globalIndex, tokenizeText } = require('../engine/invertedIndex');
const { getRoleCacheKey } = require('../middleware/auth');
const AppError = require('../utils/AppError');

// Role-based result cache: keyed by role + hashed params, NOT by user token
const roleResultCache = new Map();
const CACHE_TTL_MS = 60 * 1000;

let warmingPromise = null;

function clearSearchCache() {
  roleResultCache.clear();
}

async function warmSearchEngine(force = false) {
  if (!force && globalIndex.isBuilt && globalIndex.aliasesLoaded) {
    return;
  }

  if (warmingPromise) {
    return warmingPromise;
  }

  warmingPromise = (async () => {
    try {
      const [candidates, aliases] = await Promise.all([
        candidateRepository.findAllForIndexing(),
        searchRepository.findAllSkillAliases()
      ]);

      globalIndex.build(candidates);
      globalIndex.setAliases(aliases);
    } finally {
      warmingPromise = null;
    }
  })();

  return warmingPromise;
}

function normalizeQueryTokens(queryString) {
  if (!queryString) return [];
  const words = tokenizeText(queryString);
  return words.map(w => globalIndex.aliasMap.get(w) || w);
}

function sanitizeCandidate(candidate) {
  if (!candidate || !candidate._meta) return candidate;
  const { _meta, ...publicFields } = candidate;
  return publicFields;
}

async function searchCandidates({ q, location, min_exp, limit = 20, role = 'public' }) {
  const startTime = process.hrtime();

  if (!q && !location && !min_exp) {
    throw new AppError('Please provide at least a query (q), location, or min_exp filter.', 400);
  }

  // Check role-based result cache
  const cacheKey = getRoleCacheKey(role, 'candidates', { q, location, min_exp, limit });
  if (roleResultCache.has(cacheKey)) {
    const cached = roleResultCache.get(cacheKey);
    if (Date.now() < cached.expireAt) {
      const [seconds, nanoseconds] = process.hrtime(startTime);
      const cacheLatencyMs = Number((seconds * 1000 + nanoseconds / 1e6).toFixed(2));
      return {
        ...cached.data,
        execution_time_ms: cacheLatencyMs,
        cached: true,
        cacheKey
      };
    }
    roleResultCache.delete(cacheKey);
  }

  await warmSearchEngine();

  const tokens = normalizeQueryTokens(q);

  let candidatePool;
  if (tokens.length > 0) {
    const candidateIdSet = globalIndex.getCandidateIdsForTokens(tokens);
    candidatePool = globalIndex.getCandidatesByIds(candidateIdSet);
  } else {
    candidatePool = globalIndex.getCandidatesArray();
  }

  const lowerLocationFilter = location ? location.trim().toLowerCase() : '';
  const minExpNum = min_exp ? parseFloat(min_exp) : null;

  if (lowerLocationFilter || (minExpNum !== null && !Number.isNaN(minExpNum))) {
    candidatePool = candidatePool.filter(c => {
      if (lowerLocationFilter && !c._meta.lowerLocation.includes(lowerLocationFilter)) {
        return false;
      }
      if (minExpNum !== null && !Number.isNaN(minExpNum) && Number(c.years_of_experience) < minExpNum) {
        return false;
      }
      return true;
    });
  }

  const kLimit = parseInt(limit, 10) || 20;
  const topKHeap = new MinHeap(kLimit);

  for (const candidate of candidatePool) {
    const bm25Score = tokens.length > 0
      ? scoreCandidateBM25({
          candidate,
          queryTokens: tokens,
          idfMap: globalIndex.idfMap,
          avgDocLength: globalIndex.avgDocLength
        })
      : (Number(candidate.years_of_experience) || 0);

    if (tokens.length === 0 || bm25Score > 0) {
      topKHeap.push({
        ...sanitizeCandidate(candidate),
        score: bm25Score,
        match_score: bm25Score
      });
    }
  }

  const finalResults = topKHeap.getSortedResults();
  const [seconds, nanoseconds] = process.hrtime(startTime);
  const executionTimeMs = Number((seconds * 1000 + nanoseconds / 1e6).toFixed(2));

  // Fire-and-forget latency benchmark log
  searchRepository.logSearch({
    queryText: q || '',
    filters: { location, min_exp, limit: kLimit },
    executionTimeMs,
    resultsCount: finalResults.length
  }).catch(err => console.error('Error writing search log:', err.message));

  const responseData = {
    success: true,
    query: q || '',
    normalized_tokens: tokens,
    algorithm: 'Okapi BM25 (k1=1.5, b=0.75) + Top-K Min-Heap + Inverted Index',
    total_matches: finalResults.length,
    execution_time_ms: executionTimeMs,
    results: finalResults
  };

  roleResultCache.set(cacheKey, {
    expireAt: Date.now() + CACHE_TTL_MS,
    data: responseData
  });

  return responseData;
}

async function getSearchLogs() {
  return searchRepository.findRecentLogs(50);
}

module.exports = {
  warmSearchEngine,
  clearSearchCache,
  searchCandidates,
  getSearchLogs
};
