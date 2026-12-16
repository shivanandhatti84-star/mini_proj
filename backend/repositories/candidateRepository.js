const { query } = require('../config/db');

exports.findAll = async ({ location, minExp, skill } = {}) => {
  let sql = 'SELECT * FROM candidates WHERE 1=1';
  const params = [];

  if (location) {
    params.push(`%${location}%`);
    sql += ` AND location ILIKE $${params.length}`;
  }

  if (minExp !== undefined && minExp !== null && minExp !== '') {
    params.push(parseFloat(minExp));
    sql += ` AND years_of_experience >= $${params.length}`;
  }

  if (skill) {
    params.push(skill);
    sql += ` AND $${params.length} = ANY(skills)`;
  }

  sql += ' ORDER BY created_at DESC';

  const { rows } = await query(sql, params);
  return rows;
};

exports.findAllForIndexing = async () => {
  const { rows } = await query(
    'SELECT id, name, email, location, years_of_experience, headline, skills, resume_text, created_at FROM candidates ORDER BY created_at DESC'
  );
  return rows;
};

exports.findById = async (id) => {
  const { rows } = await query('SELECT * FROM candidates WHERE id = $1', [id]);
  return rows[0] || null;
};

exports.create = async ({ name, email, location, yearsOfExperience, headline, skills, resumeText }) => {
  const { rows } = await query(
    `INSERT INTO candidates (name, email, location, years_of_experience, headline, skills, resume_text)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [
      name,
      email,
      location || 'Not Specified',
      yearsOfExperience || 0,
      headline || '',
      Array.isArray(skills) ? skills : [],
      resumeText
    ]
  );
  return rows[0];
};

exports.deleteById = async (id) => {
  const { rowCount } = await query('DELETE FROM candidates WHERE id = $1', [id]);
  return rowCount > 0;
};
