import { Pool, type PoolClient } from 'pg';
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

export interface Queryable { query(text: string, values?: any[]): Promise<{rows: any[]; rowCount?: number | null}> }
export class Database {
  constructor(readonly pool: Pool) {}
  query(text: string, values: any[] = []) { return this.pool.query(text, values); }
  async transaction<T>(work: (tx: Queryable) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try { await client.query('BEGIN'); const result = await work(client); await client.query('COMMIT'); return result; }
    catch(error) { await client.query('ROLLBACK'); throw error; }
    finally { client.release(); }
  }
}
export const migrationsDir = fileURLToPath(new URL('../migrations/', import.meta.url));
export async function migrate(db: Queryable, folder = migrationsDir) {
  await db.query('SELECT pg_advisory_lock(823614002)');
  try {
    await db.query('CREATE TABLE IF NOT EXISTS schema_migrations(name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())');
    for (const file of (await readdir(folder)).filter(x=>x.endsWith('.sql')).sort()) {
      if ((await db.query('SELECT name FROM schema_migrations WHERE name=$1',[file])).rows.length) continue;
      await db.query('BEGIN');
      try { await db.query(await readFile(folder+'/'+file,'utf8')); await db.query('INSERT INTO schema_migrations(name) VALUES($1)',[file]); await db.query('COMMIT'); }
      catch(error) { await db.query('ROLLBACK'); throw error; }
    }
  } finally { await db.query('SELECT pg_advisory_unlock(823614002)'); }
}
// Migration and advisory lock must use the same connection.
export async function migratePool(pool: Pool) { const client=await pool.connect(); try { await migrate(client); } finally { client.release(); } }
