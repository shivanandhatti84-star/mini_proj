const { query } = require('../config/db');

exports.findAll = async ({ q, location, workType, minExp, skill } = {}) => {
  let sql = 'SELECT * FROM jobs WHERE 1=1';
  const params = [];

  if (q) {
    params.push(`%${q}%`);
    sql += ` AND (title ILIKE $${params.length} OR company ILIKE $${params.length} OR description ILIKE $${params.length})`;
  }

  if (location) {
    params.push(`%${location}%`);
    sql += ` AND location ILIKE $${params.length}`;
  }

  if (workType) {
    params.push(`%${workType}%`);
    sql += ` AND work_type ILIKE $${params.length}`;
  }

  if (minExp) {
    params.push(parseFloat(minExp));
    sql += ` AND min_experience <= $${params.length}`;
  }

  if (skill) {
    params.push(skill);
    sql += ` AND $${params.length} = ANY(required_skills)`;
  }

  sql += ' ORDER BY created_at DESC';

  const { rows } = await query(sql, params);
  return rows;
};

exports.findById = async (id) => {
  const { rows } = await query('SELECT id, title, company FROM jobs WHERE id = $1', [id]);
  return rows[0] || null;
};

exports.findByIdOrJobId = async (id) => {
  const { rows } = await query('SELECT * FROM jobs WHERE id = $1 OR job_id = $1', [id]);
  return rows[0] || null;
};

exports.create = async ({
  jobId,
  title,
  company,
  location,
  workType,
  minExperience,
  salaryInfo,
  description,
  requiredSkills,
  source
}) => {
  const { rows } = await query(
    `INSERT INTO jobs (job_id, title, company, location, work_type, min_experience, salary_info, description, required_skills, source)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
     RETURNING *`,
    [
      jobId,
      title,
      company,
      location || 'Remote',
      workType || 'Full-time',
      minExperience || 0,
      salaryInfo || 'Competitive',
      description,
      Array.isArray(requiredSkills) ? requiredSkills : [],
      source || 'recruiter_portal'
    ]
  );
  return rows[0];
};

exports.incrementAppliesCount = async (jobId) => {
  await query(
    'UPDATE jobs SET applies_count = COALESCE(applies_count, 0) + 1 WHERE id = $1',
    [jobId]
  );
};
