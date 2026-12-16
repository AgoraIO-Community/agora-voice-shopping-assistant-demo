import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import { POST } from '../app/api/store/route';
import { cookieName } from '../lib/northline-store';
import { signShoppingTicket } from '../lib/shopping-tool-delivery';
import { storeTools } from '../lib/northline-agent';

async function test() {
  process.env.NEXT_AGORA_APP_CERTIFICATE = 'fixture-secret';
  delete process.env.NEXT_PUBLIC_AGORA_APP_ID;
  const request = (body: object, headers: Record<string, string>) => POST(new NextRequest('https://example.test/api/store', {
    method: 'POST', headers, body: JSON.stringify(body),
  }));
  const browser = { 'x-northline': 'browser', cookie: '' };
  const first = await request({ action: 'read' }, browser);
  const key = first.cookies.get(cookieName)!.value;
  browser.cookie = cookieName + '=' + key;
  const ticket = signShoppingTicket('store', { key, channel: 'demo' }, 'fixture-secret');
  const voice = { authorization: 'Bearer ' + ticket };
  assert.equal(storeTools('https://example.test', ticket).length, 4);
  assert.equal((await request({ action: 'read' }, {})).status, 401);
  assert.equal((await request({ action: 'read' }, { authorization: 'Bearer ' + ticket + 'X' })).status, 401);
  assert.equal((await first.json()).store.results.length, 12);
  const select = { action: 'select', revision: 0, product: 'drift', variant: 'drift-lake' };
  assert.equal((await request({ ...select, product: 'arc' }, browser)).status, 409);
  await request(select, browser);
  assert.equal((await (await request({ action: 'read' }, voice)).json()).store.variant, 'drift-lake');
  const change = { action: 'quantity', variant: 'drift-lake', revision: 1, quantity: 1, price: -2 };
  const [added, replay] = await Promise.all([request(change, voice), request(change, browser)]);
  assert.equal((await added.json()).store.subtotal, 79);
  assert.equal(replay.status, 409);
  await request({ ...change, revision: 2, quantity: 2 }, browser);
  assert.equal((await (await request({ action: 'read' }, voice)).json()).store.subtotal, 158);
  assert.equal((await (await request({ action: 'read' }, { ...browser, cookie: '' })).json()).store.subtotal, 0);
  await request({ ...select, revision: 3, product: 'arc-studio', variant: 'arc-studio-sand' }, browser);
  assert.equal((await request({ ...change, variant: 'arc-studio-sand', revision: 4 }, browser)).status, 409);
  await request({ ...change, revision: 4, quantity: 0 }, browser);
  const result = await request({ action: 'search', revision: 5, query: 'Relay' }, voice);
  const { store } = await result.json();
  assert.equal(store.results.length, 3);
  assert.equal(store.subtotal, 0);
  console.log('Offline storefront and voice cart checks passed.');
}
void test();
