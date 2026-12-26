const fs = require('node:fs/promises');
const path = require('node:path');
const { Pool } = require('pg');

function createPool(connectionString = process.env.DATABASE_URL) {
  if (!connectionString) throw new Error('DATABASE_URL is not set. See .env.example.');
  const pool = new Pool({ connectionString, connectionTimeoutMillis: 10000 });
  // An idle connection dropped by the server must not crash the process.
  pool.on('error', (err) => console.error('Database connection error:', err.message));
  return pool;
}

async function migrate(pool) {
  const sql = await fs.readFile(path.join(__dirname, '..', 'db', 'schema.sql'), 'utf8');
  await pool.query(sql);
}

module.exports = { createPool, migrate };
