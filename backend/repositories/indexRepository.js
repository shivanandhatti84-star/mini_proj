const { query } = require('../config/db');

exports.getMaxVersionNumber = async () => {
  const { rows } = await query('SELECT MAX(version_number) as max_ver FROM index_versions');
  return rows[0]?.max_ver || 0;
};

exports.markActiveAsSuperseded = async () => {
  await query(
    "UPDATE index_versions SET status = 'superseded', superseded_at = NOW() WHERE status = 'active'"
  );
};

exports.createActiveVersion = async ({
  versionNumber,
  shardCount,
  totalDocuments,
  totalTerms,
  avgDocLength,
  manifestPath,
  notes
}) => {
  const { rows } = await query(
    `INSERT INTO index_versions
      (version_number, status, shard_count, total_documents, total_terms, avg_doc_length, manifest_path, notes, activated_at)
     VALUES ($1, 'active', $2, $3, $4, $5, $6, $7, NOW())
     RETURNING *`,
    [versionNumber, shardCount, totalDocuments, totalTerms, avgDocLength, manifestPath, notes]
  );
  return rows[0];
};

/**
 * Single-roundtrip atomic CTE: supersedes active version, computes next version number,
 * and inserts the new active version in 1 DB query instead of 3 sequential network calls.
 */
exports.publishActiveVersionAtomic = async ({
  shardCount,
  totalDocuments,
  totalTerms,
  avgDocLength,
  notes
}) => {
  const { rows } = await query(
    `WITH superseded AS (
       UPDATE index_versions
       SET status = 'superseded', superseded_at = NOW()
       WHERE status = 'active'
     ),
     next_ver AS (
       SELECT COALESCE(MAX(version_number), 0) + 1 AS ver FROM index_versions
     )
     INSERT INTO index_versions (
       version_number, status, shard_count, total_documents, total_terms,
       avg_doc_length, manifest_path, notes, activated_at
     )
     SELECT
       ver, 'active', $1, $2, $3, $4,
       'manifest_v' || ver || '.json',
       $5, NOW()
     FROM next_ver
     RETURNING *`,
    [shardCount, totalDocuments, totalTerms, avgDocLength, notes]
  );
  return rows[0];
};

exports.findRecentVersions = async (limit = 10) => {
  const { rows } = await query(
    'SELECT * FROM index_versions ORDER BY version_number DESC LIMIT $1',
    [limit]
  );
  return rows;
};
