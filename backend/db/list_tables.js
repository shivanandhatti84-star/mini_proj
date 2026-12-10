require('dotenv').config();
const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
const sql = "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name";
pool.query(sql)
  .then(r => {
    console.log('Tables currently in Neon DB:');
    r.rows.forEach(t => console.log(' -', t.table_name));
    process.exit(0);
  })
  .catch(e => { console.error(e.message); process.exit(1); });
