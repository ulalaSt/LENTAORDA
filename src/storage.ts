import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const DB_PATH = process.env.DB_PATH ?? '/data/state.db';

mkdirSync(dirname(DB_PATH), { recursive: true });

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS state (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    expires_at INTEGER NOT NULL
  );
`);

const upsert = db.prepare(
  'INSERT INTO state (key, value, expires_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, expires_at = excluded.expires_at',
);
const select = db.prepare('SELECT value, expires_at FROM state WHERE key = ?');
const cleanup = db.prepare('DELETE FROM state WHERE expires_at < ?');

export interface KVLike {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, opts?: { expirationTtl?: number }): Promise<void>;
}

export const store: KVLike = {
  async get(key) {
    const row = select.get(key) as { value: string; expires_at: number } | undefined;
    if (!row) return null;
    if (row.expires_at < Date.now()) return null;
    return row.value;
  },
  async put(key, value, opts) {
    const ttl = opts?.expirationTtl ?? 3600;
    upsert.run(key, value, Date.now() + ttl * 1000);
  },
};

setInterval(() => cleanup.run(Date.now()), 60_000).unref();
