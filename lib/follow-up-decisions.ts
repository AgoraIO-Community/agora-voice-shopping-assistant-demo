import { createHash } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { TOKEN_LIFETIME_SECONDS } from './agora';

type Decision = 'approve' | 'decline';
const lifetime = 2 * TOKEN_LIFETIME_SECONDS + 60;
let database: DatabaseSync | undefined;

// Keep only a scoped digest and the terminal decision during the signed ticket lifetime.
export async function recordDecision(session: string, id: string, decision: Decision): Promise<boolean> {
  const key = 'shopping:decision:' + createHash('sha256').update(JSON.stringify([session, id])).digest('hex');
  const endpoint = process.env.SHOPPING_DECISIONS_REDIS_URL;
  const token = process.env.SHOPPING_DECISIONS_REDIS_TOKEN;
  if (endpoint || token || process.env.VERCEL_ENV) {
    if (!endpoint || !token || new URL(endpoint).protocol !== 'https:') throw new Error('Shared approval storage unavailable.');
    const script = "local v=redis.call('GET',KEYS[1]); if v then return v end; redis.call('SET',KEYS[1],ARGV[1],'EX',ARGV[2]); return ARGV[1]";
    const response = await fetch(endpoint, {
      method: 'POST', redirect: 'error', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify(['EVAL', script, '1', key, decision, lifetime]), signal: AbortSignal.timeout(4000),
    });
    if (!response.ok) throw new Error('Approval storage unavailable.');
    const { result } = await response.json();
    if (result !== 'approve' && result !== 'decline') throw new Error('Invalid approval storage response.');
    return result === decision;
  }
  if (!database) {
    const path = process.env.SHOPPING_DECISIONS_DB_PATH || resolve('.scenario-data/decisions.sqlite');
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
    database = new DatabaseSync(path);
    database.exec('PRAGMA busy_timeout=4000; CREATE TABLE IF NOT EXISTS decisions (key TEXT PRIMARY KEY, decision TEXT NOT NULL, expires INTEGER NOT NULL)');
  }
  const now = Date.now();
  database.prepare('DELETE FROM decisions WHERE expires < ?').run(now);
  database.prepare('INSERT OR IGNORE INTO decisions VALUES (?, ?, ?)').run(key, decision, now + lifetime * 1000);
  return database.prepare('SELECT decision FROM decisions WHERE key = ?').get(key)?.decision === decision;
}
