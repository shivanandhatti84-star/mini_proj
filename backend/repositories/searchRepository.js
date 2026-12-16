const { query } = require('../config/db');

exports.findAllSkillAliases = async () => {
  const { rows } = await query('SELECT alias, canonical_skill FROM skill_aliases');
  return rows;
};

exports.logSearch = async ({ queryText, filters, executionTimeMs, resultsCount }) => {
  await query(
    `INSERT INTO search_logs (query_text, filters, execution_time_ms, results_count)
     VALUES ($1, $2, $3, $4)`,
    [queryText || '', JSON.stringify(filters || {}), executionTimeMs, resultsCount]
  );
};

exports.findRecentLogs = async (limit = 50) => {
  const { rows } = await query(
    'SELECT * FROM search_logs ORDER BY created_at DESC LIMIT $1',
    [limit]
  );
  return rows;
};
