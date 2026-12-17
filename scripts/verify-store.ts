import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { NextRequest } from 'next/server';
import { POST } from '../app/api/store/route';
import { cookieName } from '../lib/northline-store';
import { signShoppingTicket } from '../lib/shopping-tool-delivery';
import { storeTools } from '../lib/northline-agent';

async function test() {
  delete process.env.VERCEL;
  delete process.env.VERCEL_ENV;
  delete process.env.REDIS_URL;
  delete process.env.SHOPIFY_STORE_DOMAIN;
  delete process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN;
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
  assert.equal(storeTools('https://example.test', ticket).length, 5);
  assert.equal((await request({ action: 'read' }, {})).status, 401);
  assert.equal((await request({ action: 'read' }, { authorization: 'Bearer ' + ticket + 'X' })).status, 401);
  const catalog = (await first.json()).store.results;
  assert.equal(catalog.length, 9);
  for (const product of catalog) {
    for (const option of product.variants.slice(1)) {
      if (option.available) assert.ok(option.photo && existsSync('public' + option.photo), option.id);
    }
  }
  const select = { action: 'select', revision: 0, product: 'drift', variant: 'drift-lake' };
  assert.equal((await request({ ...select, product: 'arc' }, browser)).status, 409);
  await request(select, browser);
  assert.equal((await (await request({ action: 'read' }, voice)).json()).store.variant, 'drift-lake');
  const change = { action: 'quantity', variant: 'drift-lake', revision: 1, quantity: 1, price: -2 };
  const [added, replay] = await Promise.all([request(change, voice), request(change, browser)]);
  assert.equal((await added.json()).store.subtotal, 79);
  assert.equal(replay.status, 409);
  const line = (await replay.json()).store.lines[0];
  assert.equal(line.photo, '/northline/option-1.webp');
  assert.equal(line.product, 'drift');
  assert.equal(line.id, 'drift-lake');
  await request({ ...change, revision: 2, quantity: 2 }, browser);
  assert.equal((await (await request({ action: 'read' }, voice)).json()).store.subtotal, 158);
  assert.equal((await (await request({ action: 'read' }, { ...browser, cookie: '' })).json()).store.subtotal, 0);
  await request({ ...select, revision: 3, product: 'relay', variant: 'relay-sand' }, browser);
  assert.equal((await request({ ...change, variant: 'relay-sand', revision: 4 }, browser)).status, 409);
  await request({ ...change, revision: 4, quantity: 0 }, browser);
  const result = await request({ action: 'search', revision: 5, query: 'wireless headphones' }, voice);
  const { store } = await result.json();
  assert.equal(store.results.length, 2);
  assert.equal(store.subtotal, 0);
  const present = {action:'display',layout:'compare',ids:'relay,drift',maxUSD:100,variant:'none',revision:6};
  assert.match((await (await request({...present, ids:'trail-duffel,drift'}, voice)).json()).error, /budget/);
  assert.ok((await (await request({...present, ids:'drift,drift'}, voice)).json()).error);
  assert.ok((await (await request({...present, ids:'drift,unknown'}, voice)).json()).error);
  await request(present, voice);
  const comparison = (await (await request({action:'read'}, browser)).json()).store;
  assert.equal(comparison.panel, 'compare');
  assert.deepEqual(comparison.results.map((p: {id:string}) => p.id), ['relay','drift']);
  await request({...present,layout:'picks',ids:'summit-bottle,ridge-backpack',revision:7},voice);
  assert.equal((await (await request({action:'read'}, browser)).json()).store.panel,'picks');
  const explicit = {action:'quantity',variant:'summit-bottle-navy',quantity:1,revision:8};
  assert.equal((await request(explicit,browser)).status,409);
  assert.equal((await (await request(explicit,voice)).json()).store.subtotal,34);
  assert.equal((await (await request({action:'read'},browser)).json()).store.panel,'cart');
  const originalFetch = global.fetch;
  process.env.SHOPIFY_STORE_DOMAIN = 'test.myshopify.com';
  process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN = 'fixture';
  try {
    global.fetch = async url => {
      assert.equal(url, 'https://test.myshopify.com/api/2026-10/graphql.json');
      const listing = {title:'Board',productType:'Snowboards',description:'Demo',
        variants:{nodes:[{title:'Small',image:{url:'https://cdn.shopify.com/demo/blue.png'},availableForSale:true,price:{amount:'10.95',currencyCode:'USD'}}]}};
      return Response.json({data:{products:{nodes:[listing]}}});
    };
    const fresh = await request({action:'read'}, {'x-northline':'browser'});
    const snapshot = (await fresh.json()).store;
    assert.equal(snapshot.source,'Shopify');
    assert.equal(snapshot.results[0].variants[0].photo,'https://cdn.shopify.com/demo/blue.png');
    assert.equal(snapshot.results[0].variants[0].price,10.95);
    assert.equal(snapshot.results[0].name,'Board');
    process.env.SHOPIFY_STORE_DOMAIN = 'invalid.example';
    assert.equal((await request({action:'read'}, {'x-northline':'browser'})).status,503);
  } finally {
    global.fetch = originalFetch;
  }
  console.log('Offline storefront and voice cart checks passed.');
}
void test();
