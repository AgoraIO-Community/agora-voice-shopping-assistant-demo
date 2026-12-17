import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import Redis from 'ioredis';
import { Agent } from 'agora-agents';
import { NextRequest } from 'next/server';
import { POST as invite } from '../app/api/invite-agent/route';
import { POST as store } from '../app/api/store/route';
import { POST as option } from '../app/api/store/option/route';
import { cartFor, saveCart } from '../lib/cart-storage';
import { apply, cookieName } from '../lib/northline-store';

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
    assert.equal(tools?.length, 6);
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
  const review = await (await post({ action: 'checkout', revision: result.store.revision }, { authorization })).json();
  assert.equal(review.error, undefined);
  assert.equal(review.store.checkoutRevision, 4);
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
    assert.equal(snapshot.store.revision, 4);
    assert.equal(snapshot.store.checkoutRevision, 4);
    assert.equal((await post(change, headers)).status, 409);
    // The review was created by a separate worker. This edit must still
    // lose its commit if a real write wins between lookup and save.
    const reviewed = (await cartFor(key))!;
    assert.equal(apply(reviewed, { ...change, revision: 3, quantity: 1 }, true, 'demo'), undefined);
    assert.equal(reviewed.checkoutRevision, null);
    const race = await Promise.all([
      post({ action: 'checkout', revision: 4 }, headers),
      post({ ...change, revision: 4, quantity: 3 }, headers),
    ]);
    assert.deepEqual(race.map(r => r.status).sort(), [200, 409]);
    const [left, right] = await Promise.all(race.map(async r => (await r.json()).store));
    assert.equal(left.revision, 5);
    assert.equal(left.checkoutRevision, left.subtotal === 158 ? 5 : null);
    assert.deepEqual(left, right);
    assert.equal(await saveCart(key, reviewed), false);
    assert.equal((await post({ action: 'select', product: 'summit-bottle', variant: '', revision: 5 }, headers)).status, 200);
    const signal = (variant: string) => option(new NextRequest('https://example.test/api/store/option', {
      method: 'POST', headers, body: JSON.stringify({ channel: 'demo', turn: 1, revision: 6, variant }),
    }));
    assert.equal((await signal('summit-bottle-mint')).status, 200);
    const pending = (await cartFor(key))!;
    assert.equal(apply(pending, { action: 'quantity', variant: 'summit-bottle-mint', revision: 6, quantity: 2 }, true, 'demo'), undefined);
    assert.equal((await signal('')).status, 200);
    assert.equal(await saveCart(key, pending), false);
    assert.equal((await cartFor(key))!.revision, 6);
    const remaining = await db.pttl(id);
    assert(remaining > 0 && remaining < ttl);
    const stale = (await cartFor(key))!;
    stale.revision++;
    await db.pexpire(id, 0);
    assert.equal(await saveCart(key, stale), false);
    assert.equal((await post({ ...change, revision: 5 }, headers)).status, 410);
    console.log('Two-process cart, voice invite, concurrent updates, TTL and expiry passed.');
  } finally {
    await db.del(id);
    db.disconnect();
  }
}

const run = process.argv[2] ? voiceWorker(process.argv[2]) : test();
run.then(() => process.exit(0), error => { console.error(error); process.exit(1); });
