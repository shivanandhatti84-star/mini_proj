const { query } = require('../config/db');

exports.findByEmail = async (email) => {
  const { rows } = await query('SELECT * FROM users WHERE email = $1', [email]);
  return rows[0] || null;
};

exports.findById = async (id) => {
  const { rows } = await query(
    'SELECT id, name, email, role, company, created_at FROM users WHERE id = $1',
    [id]
  );
  return rows[0] || null;
};

exports.findAll = async () => {
  const { rows } = await query(
    'SELECT id, name, email, role, company, created_at FROM users ORDER BY created_at DESC'
  );
  return rows;
};

exports.create = async ({ name, email, passwordHash, role, company }) => {
  const { rows } = await query(
    `INSERT INTO users (name, email, password_hash, role, company)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, name, email, role, company, created_at`,
    [name, email, passwordHash, role, company || null]
  );
  return rows[0];
};
