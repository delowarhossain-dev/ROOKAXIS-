import { Pool } from 'pg';
import { migratePool } from './db.js';
const pool = new Pool({connectionString:process.env.DATABASE_URL});
try { await migratePool(pool); console.log('Platform migrations applied.'); } finally { await pool.end(); }
