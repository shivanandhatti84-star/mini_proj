require('dotenv').config();
const { Pool } = require('pg');

// Support both full connection string (DATABASE_URL) or individual host/port/user/pass variables
const isCloudUrl = process.env.DATABASE_URL && (
  process.env.DATABASE_URL.includes('sslmode=require') || 
  process.env.DATABASE_URL.includes('neon.tech') ||
  process.env.DATABASE_URL.includes('supabase.co') ||
  process.env.DATABASE_URL.includes('render.com') ||
  process.env.DATABASE_URL.includes('aivencloud.com')
);

const pool = new Pool(
  process.env.DATABASE_URL
    ? {
        connectionString: process.env.DATABASE_URL,
        ssl: isCloudUrl ? { rejectUnauthorized: false } : false,
      }
    : {
        user: process.env.PG_USER || 'postgres',
        host: process.env.PG_HOST || 'localhost',
        database: process.env.PG_DATABASE || 'miniproject',
        password: process.env.PG_PASSWORD || 'postgres',
        port: process.env.PG_PORT || 5432,
      }
);

const connectDB = async () => {
  try {
    const client = await pool.connect();
    const res = await client.query('SELECT NOW() as current_time, current_database() as db_name');
    console.log('PostgreSQL connected.');
    console.log(`Database: "${res.rows[0].db_name}" | Server Time: ${res.rows[0].current_time}`);
    client.release();
  } catch (error) {
    console.error(`PostgreSQL connection error: ${error.message}`);
    console.error('Troubleshooting tips:');
    console.error('  - Check DATABASE_URL in backend/.env');
    console.error('  - For hosted PostgreSQL (Neon/Supabase/Aiven/Render), verify sslmode=require is set.');
    console.error('  - For local PostgreSQL, verify the service is running on port 5432.');
    process.exit(1);
  }
};

module.exports = {
  pool,
  query: (text, params) => pool.query(text, params),
  connectDB
};
