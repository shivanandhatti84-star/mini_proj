/**
 * Okapi BM25 Probabilistic Ranking Algorithm
 * Mathematical specification:
 *   score(D, Q) = SUM_{t in Q} IDF(t) * [ (f(t, D) * (k1 + 1)) / (f(t, D) + k1 * (1 - b + b * (|D| / avgdl))) ]
 *
 * Parameters:
 *   k1 = 1.5 (Controls term frequency saturation)
 *   b  = 0.75 (Controls document length normalization penalty)
 */

const K1 = 1.5;
const B = 0.75;

function calculateIDF(totalDocs, docFrequency) {
  return Math.log(1 + (totalDocs - docFrequency + 0.5) / (docFrequency + 0.5));
}

function computeTermBM25(tf, docLength, avgDocLength, idf) {
  if (tf <= 0) return 0;
  const numerator = tf * (K1 + 1);
  const denominator = tf + K1 * (1 - B + B * (docLength / (avgDocLength || 1)));
  return idf * (numerator / denominator);
}

function scoreCandidateBM25({ candidate, queryTokens, idfMap, avgDocLength }) {
  let score = 0;
  const meta = candidate._meta;

  const docLength = meta
    ? meta.docLength
    : (candidate.resume_text || '').toLowerCase().split(/\s+/).length;

  const lowerSkillsSet = meta
    ? meta.lowerSkillsSet
    : new Set((candidate.skills || []).map(s => s.toLowerCase()));

  const lowerHeadline = meta
    ? meta.lowerHeadline
    : (candidate.headline || '').toLowerCase();

  const lowerText = meta ? null : (candidate.resume_text || '').toLowerCase();

  for (const token of queryTokens) {
    const idf = idfMap.get(token) || 1.2;

    let tf = 0;
    if (meta) {
      tf = meta.resumeTfMap.get(token) || 0;
    } else {
      const matches = lowerText.match(new RegExp('\\b' + escapeRegex(token) + '\\b', 'g'));
      tf = matches ? matches.length : 0;
    }
    const bodyScore = computeTermBM25(tf, docLength, avgDocLength, idf);

    let skillBoost = 0;
    if (lowerSkillsSet.has(token)) {
      skillBoost = idf * 4.0;
    }

    let headlineBoost = 0;
    if (lowerHeadline.includes(token)) {
      headlineBoost = idf * 2.5;
    }

    score += (bodyScore + skillBoost + headlineBoost);
  }

  const expYears = Number(candidate.years_of_experience) || 0;
  const expPrior = Math.log1p(expYears) * 0.8;

  return +(score + expPrior).toFixed(2);
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

module.exports = {
  calculateIDF,
  computeTermBM25,
  scoreCandidateBM25,
  K1,
  B
};
