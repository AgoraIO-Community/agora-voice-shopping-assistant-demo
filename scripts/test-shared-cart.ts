import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import Redis from 'ioredis';
import { Agent } from 'agora-agents';
import { NextRequest } from 'next/server';
import { POST as invite } from '../app/api/invite-agent/route';
import { POST as store } from '../app/api/store/route';
import { cartFor, saveCart } from '../lib/cart-storage';
import { cookieName } from '../lib/northline-store';

// This suite never uses configured deployment credentials or a remote database.
const port = Number(process.env.TEST_REDIS_PORT ?? '6379');
assert(Number.isInteger(port) && port > 0 && port <= 65535);
const url = 'redis://127.0.0.1:' + port;
process.env.VERCEL = '1';
process.env.REDIS_URL = url;
process.env.SHOPPING_TOOL_ORIGIN = 'https://example.test';
process.env.NEXT_AGORA_APP_CERTIFICATE = 'a'.repeat(32);
delete process.env.NEXT_PUBLIC_AGORA_APP_ID;
delete process.env.SHOPIFY_STORE_DOMAIN;
delete process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN;
global.fetch = async () => { throw new Error('Unexpected HTTP request'); };

const browser = (key = '') => ({ 'x-northline': 'browser', cookie: cookieName + '=' + key });
const post = (body: object, headers: Record<string, string>) => store(new NextRequest('https://example.test/api/store', {
  method: 'POST', headers, body: JSON.stringify(body),
}));
const read = { action: 'read' };
const change = { action: 'quantity', variant: 'drift-lake', quantity: 2, revision: 2 };

async function voiceWorker(key: string) {
  process.env.NEXT_PUBLIC_AGORA_APP_ID = 'b'.repeat(32);
  let authorization = '';
  Agent.prototype.createSession = function (this: Agent) {
    const tools = this.llm?.tools;
    assert.equal(tools?.length, 5);
    authorization = String(tools?.find(t => t.function.name === 'SetQuantity')?.server.headers?.Authorization);
    return { start: async () => 'fixture' };
  } as unknown as typeof Agent.prototype.createSession;
  const response = await invite(new NextRequest('https://example.test/api/invite-agent', {
    method: 'POST', headers: browser(key), body: JSON.stringify({ requester_id: '1234', channel_name: 'demo' }),
  }));
  assert.equal(response.status, 200);
  delete process.env.NEXT_PUBLIC_AGORA_APP_ID;
  const before = (await (await post(read, { authorization })).json()).store;
  assert.equal(before.subtotal, 79);
  assert.equal(before.variant, 'drift-lake');
  const result = await (await post(change, { authorization })).json();
  assert.equal(result.error, undefined);
  assert.equal(result.store.subtotal, 158);
}

async function test() {
  delete process.env.REDIS_URL;
  const missing = await post(read, browser());
  assert.equal(missing.status, 503);
  assert.equal(missing.cookies.get(cookieName), undefined);
  process.env.REDIS_URL = url;
  const first = await post(read, browser());
  assert.equal(first.status, 200);
  const key = first.cookies.get(cookieName)!.value;
  const headers = browser(key);
  const db = new Redis(url);
  const id = 'northline:cart:v1:' + key;
  try {
    const ttl = await db.pttl(id);
    assert(ttl > 0 && ttl <= 3600000);
    assert.equal((await post({ action: 'select', product: 'drift', variant: 'drift-lake', revision: 0 }, headers)).status, 200);
    assert.equal((await post({ ...change, quantity: 1, revision: 1 }, headers)).status, 200);
    // A fresh process must be able to invite Jamie, read the selection and change the cart.
    await promisify(execFile)(process.execPath, ['--import', 'tsx', process.argv[1], key], { timeout: 15000 });
    const snapshot = await (await post(read, headers)).json();
    assert.equal(snapshot.store.subtotal, 158);
    assert.equal(snapshot.store.revision, 3);
    assert.equal((await post(change, headers)).status, 409);
    const race = await Promise.all([1, 3].map(quantity => post({ ...change, revision: 3, quantity }, headers)));
    assert.deepEqual(race.map(r => r.status).sort(), [200, 409]);
    const [left, right] = await Promise.all(race.map(async r => (await r.json()).store));
    assert.equal(left.revision, 4);
    assert.deepEqual(left, right);
    const remaining = await db.pttl(id);
    assert(remaining > 0 && remaining < ttl);
    const stale = (await cartFor(key))!;
    stale.revision++;
    await db.pexpire(id, 0);
    assert.equal(await saveCart(key, stale), false);
    assert.equal((await post({ ...change, revision: 4 }, headers)).status, 410);
    console.log('Two-process cart, voice invite, concurrent updates, TTL and expiry passed.');
  } finally {
    await db.del(id);
    db.disconnect();
  }
}

const run = process.argv[2] ? voiceWorker(process.argv[2]) : test();
run.then(() => process.exit(0), error => { console.error(error); process.exit(1); });
