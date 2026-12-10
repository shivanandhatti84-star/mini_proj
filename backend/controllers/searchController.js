const { query } = require('../config/db');
const { scoreCandidateBM25 } = require('../engine/bm25');
const MinHeap = require('../engine/topk');
const { globalIndex, tokenizeText } = require('../engine/invertedIndex');
const { getRoleCacheKey } = require('../middleware/auth');

// Role-based result cache: keyed by role + hashed params, NOT by user token
const roleResultCache = new Map();
const CACHE_TTL_MS = 60 * 1000; // 60s TTL

let warmingPromise = null;

function clearSearchCache() {
  roleResultCache.clear();
}

// Pre-warm in-memory inverted index, candidate docs, and skill aliases once
async function warmSearchEngine(force = false) {
  if (!force && globalIndex.isBuilt && globalIndex.aliasesLoaded) {
    return;
  }

  if (warmingPromise) {
    return warmingPromise;
  }

  warmingPromise = (async () => {
    try {
      const [candResult, aliasResult] = await Promise.all([
        query(
          'SELECT id, name, email, location, years_of_experience, headline, skills, resume_text, created_at FROM candidates ORDER BY created_at DESC'
        ),
        query('SELECT alias, canonical_skill FROM skill_aliases')
      ]);

      globalIndex.build(candResult.rows);
      globalIndex.setAliases(aliasResult.rows);
    } finally {
      warmingPromise = null;
    }
  })();

  return warmingPromise;
}

// Normalize query tokens using in-memory skill_aliases map (0 DB calls)
function normalizeQueryTokens(queryString) {
  if (!queryString) return [];
  const words = tokenizeText(queryString);
  return words.map(w => globalIndex.aliasMap.get(w) || w);
}

// Strip internal precomputed metadata before returning API payloads
function sanitizeCandidate(candidate) {
  if (!candidate || !candidate._meta) return candidate;
  const { _meta, ...publicFields } = candidate;
  return publicFields;
}

// GET /api/search - Recruiter candidate search with full BM25 + Min-Heap + Inverted Index
exports.searchCandidates = async (req, res) => {
  const startTime = process.hrtime();
  try {
    const { q, location, min_exp, limit = 20 } = req.query;

    if (!q && !location && !min_exp) {
      return res.status(400).json({
        success: false,
        message: 'Please provide at least a query (q), location, or min_exp filter.'
      });
    }

    // Role-based result caching: shared across users with the same role
    const role = req.user?.role || 'public';
    const cacheKey = getRoleCacheKey(role, 'candidates', { q, location, min_exp, limit });

    if (roleResultCache.has(cacheKey)) {
      const cached = roleResultCache.get(cacheKey);
      if (Date.now() < cached.expireAt) {
        const [seconds, nanoseconds] = process.hrtime(startTime);
        const cacheLatencyMs = Number((seconds * 1000 + nanoseconds / 1e6).toFixed(2));
        return res.json({
          ...cached.data,
          execution_time_ms: cacheLatencyMs,
          cached: true,
          cacheKey
        });
      }
      roleResultCache.delete(cacheKey);
    }

    // Step 1: Ensure in-memory index, candidates & skill aliases are warm
    await warmSearchEngine();

    // Step 2: Algorithmic Skill Alias Normalization (in-memory O(tokens))
    const tokens = normalizeQueryTokens(q);

    // Step 3: Fast Postings Retrieval via Inverted Index (O(1) term lookup)
    let candidatePool;
    if (tokens.length > 0) {
      const candidateIdSet = globalIndex.getCandidateIdsForTokens(tokens);
      candidatePool = globalIndex.getCandidatesByIds(candidateIdSet);
    } else {
      candidatePool = globalIndex.getCandidatesArray();
    }

    // Step 4: Apply structured filters (location & min_exp) in memory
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

    // Step 5: Okapi BM25 Ranking Algorithm + O(N log K) Top-K Min-Heap
    const kLimit = parseInt(limit, 10) || 20;
    const topKHeap = new MinHeap(kLimit);

    for (const candidate of candidatePool) {
      let bm25Score = 0;
      if (tokens.length > 0) {
        bm25Score = scoreCandidateBM25({
          candidate,
          queryTokens: tokens,
          idfMap: globalIndex.idfMap,
          avgDocLength: globalIndex.avgDocLength
        });
      } else {
        bm25Score = Number(candidate.years_of_experience) || 0;
      }

      if (tokens.length === 0 || bm25Score > 0) {
        topKHeap.push({
          ...sanitizeCandidate(candidate),
          score: bm25Score,
          match_score: bm25Score
        });
      }
    }

    // Extract sorted top-K candidates from heap
    const finalResults = topKHeap.getSortedResults();

    // Calculate latency in milliseconds
    const [seconds, nanoseconds] = process.hrtime(startTime);
    const executionTimeMs = (seconds * 1000 + nanoseconds / 1e6).toFixed(2);

    // Log query execution performance asynchronously (does not block response)
    query(
      `INSERT INTO search_logs (query_text, filters, execution_time_ms, results_count)
       VALUES ($1, $2, $3, $4)`,
      [
        q || '',
        JSON.stringify({ location, min_exp, limit: kLimit }),
        executionTimeMs,
        finalResults.length
      ]
    ).catch(err => console.error('Error writing search log:', err.message));

    const responseData = {
      success: true,
      query: q || '',
      normalized_tokens: tokens,
      algorithm: 'Okapi BM25 (k1=1.5, b=0.75) + Top-K Min-Heap + Inverted Index',
      total_matches: finalResults.length,
      execution_time_ms: Number(executionTimeMs),
      results: finalResults
    };

    roleResultCache.set(cacheKey, {
      expireAt: Date.now() + CACHE_TTL_MS,
      data: responseData
    });

    res.json(responseData);

  } catch (error) {
    console.error('Search error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// GET /api/search/logs - View query latency logs
exports.getSearchLogs = async (req, res) => {
  try {
    const { rows } = await query(
      'SELECT * FROM search_logs ORDER BY created_at DESC LIMIT 50'
    );
    res.json({ success: true, count: rows.length, data: rows });
  } catch (error) {
    console.error('Error fetching search logs:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.warmSearchEngine = warmSearchEngine;
exports.clearSearchCache = clearSearchCache;
