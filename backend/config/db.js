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
    console.log(`✅ PostgreSQL Connected successfully!`);
    console.log(`📦 Database: "${res.rows[0].db_name}" | Server Time: ${res.rows[0].current_time}`);
    client.release();
  } catch (error) {
    console.error(`❌ PostgreSQL Connection Error: ${error.message}`);
    console.error('💡 Common fixes:');
    console.error('   1. Check your DATABASE_URL in backend/.env');
    console.error('   2. If using Cloud PostgreSQL (Neon/Supabase/Aiven/Render), ensure sslmode=require is present.');
    console.error('   3. If using local PostgreSQL, ensure the Postgres service is running on port 5432.');
    process.exit(1);
  }
};

module.exports = {
  pool,
  query: (text, params) => pool.query(text, params),
  connectDB
};
