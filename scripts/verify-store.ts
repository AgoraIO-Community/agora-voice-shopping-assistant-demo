import { mentionedVariant, optionReporter } from '../lib/option-mention';
import { POST as option } from '../app/api/store/option/route';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { NextRequest } from 'next/server';
import { POST } from '../app/api/store/route';
import { cookieName } from '../lib/northline-store';
import { signShoppingTicket } from '../lib/shopping-tool-delivery';
import { storeTools } from '../lib/northline-agent';
import { isStoreNotice } from '../lib/shopping-results';

const request = (body: object, headers: Record<string, string>) => POST(new NextRequest('https://example.test/api/store', {
  method: 'POST', headers, body: JSON.stringify(body),
}));

async function test() {
  delete process.env.VERCEL;
  delete process.env.VERCEL_ENV;
  delete process.env.REDIS_URL;
  delete process.env.SHOPIFY_STORE_DOMAIN;
  delete process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN;
  process.env.NEXT_AGORA_APP_CERTIFICATE = 'fixture-secret';
  delete process.env.NEXT_PUBLIC_AGORA_APP_ID;
  const browser = { 'x-northline': 'browser', cookie: '' };
  const first = await request({ action: 'read' }, browser);
  assert.match(first.headers.get('set-cookie')!, /SameSite=Strict/i);
  const framed = await request({ action: 'read' }, { ...browser, 'x-recipe-frame': '1' });
  for (const flag of ['Partitioned', 'HttpOnly', 'Secure', 'SameSite=None']) {
    assert.match(framed.headers.get('set-cookie')!, new RegExp(flag, 'i'));
  }
  const key = first.cookies.get(cookieName)!.value;
  browser.cookie = cookieName + '=' + key;
  const ticket = signShoppingTicket('store', { key, channel: 'demo' }, 'fixture-secret');
  const voice = { authorization: 'Bearer ' + ticket };
  assert.equal(storeTools('https://example.test', ticket).length, 6);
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
  assert.equal((await request({ ...select, revision: 3, product: 'relay', variant: 'relay-sand' }, browser)).status, 409);
  assert.equal((await request({ ...select, revision: 3, product: 'relay', variant: '' }, browser)).status, 200);
  assert.equal((await request({ ...change, variant: 'relay-sand', revision: 4 }, browser)).status, 409);
  await request({ ...change, revision: 4, quantity: 0 }, browser);
  const result = await request({ action: 'search', revision: 5, query: 'wireless headphones' }, voice);
  const { store } = await result.json();
  assert.equal(store.results.length, 2);
  assert.equal(store.subtotal, 0);
  const present = {action:'display',layout:'compare',ids:'relay,drift',maxUSD:100,variant:'none',searchId:6,revision:6};
  assert.match((await (await request({...present, ids:'trail-duffel,drift'}, voice)).json()).error, /budget/);
  assert.ok((await (await request({...present, ids:'drift,drift'}, voice)).json()).error);
  assert.ok((await (await request({...present, ids:'drift,unknown'}, voice)).json()).error);
  await request(present, voice);
  const comparison = (await (await request({action:'read'}, browser)).json()).store;
  assert.equal(comparison.panel, 'compare');
  assert.deepEqual(comparison.results.map((p: {id:string}) => p.id), ['relay','drift']);
  await request({ action:'search', query:'travel', maxUSD:100, revision:7 }, voice);
  await request({...present,layout:'picks',ids:'summit-bottle,ridge-backpack',searchId:8,revision:8},voice);
  assert.equal((await (await request({action:'read'}, browser)).json()).store.panel,'picks');
  const explicit = {action:'quantity',variant:'summit-bottle-navy',quantity:1,revision:9};
  assert.equal((await request(explicit,browser)).status,409);
  assert.equal((await (await request(explicit,voice)).json()).recovery, 'ask_user');
  const finish = { ...present, layout: 'detail', ids: 'summit-bottle', variant: explicit.variant, revision: 9 };
  const chosen = await (await request(finish, voice)).json();
  assert.equal(chosen.store.variant, explicit.variant);
  assert.equal((await (await request({ ...explicit, revision: chosen.store.revision }, voice)).json()).store.subtotal, 34);
  assert.equal((await (await request({action:'read'},browser)).json()).store.panel,'cart');
  await checkCartNotice();
  await checkSearchToDisplay();
  await checkReviewQuantity();
  await checkSelectionRecovery();
  await checkNamedOption();
  await checkUnresolvedSwitch();
  await checkVoiceShopping();
  await checkStorefrontSnapshot();
  console.log('Offline storefront and voice cart checks passed.');
}

// The live shopper can start with a search instead of a full catalog read.
async function checkSearchToDisplay() {
  const cart = await request({ action: 'read' }, { 'x-northline': 'browser' });
  const key = cart.cookies.get(cookieName)!.value;
  const ticket = signShoppingTicket('store', { key, channel: 'search' }, 'fixture-secret');
  const invoke = async (input: object) => (await request(input, { authorization: 'Bearer ' + ticket })).json();
  const search = await invoke({ action: 'search', query: 'headphones', category: 'Electronics', maxUSD: 100, revision: 0 });
  assert.equal(search.store.catalog.length, 2);
  assert.deepEqual(search.store.catalog.map((p: { productId: string }) => p.productId), ['drift', 'relay']);
  const display = { action: 'display', ids: 'drift,relay', layout: 'compare', maxUSD: 100, variant: '', searchId: search.store.searchId, revision: 1 };
  const comparison = await invoke(display);
  assert.equal(comparison.success, true);
  assert.deepEqual(comparison.store.catalog, search.store.catalog);
  const [first, second] = comparison.store.catalog;
  assert.deepEqual([first.variants[0].price, second.variants[0].price], [79, 89]);
  assert.match(first.feature, /battery/);
  assert.deepEqual(second.variants.map((v: { color: string }) => v.color), ['Black']);
  const detail = await invoke({ ...display, ids: first.productId, layout: 'detail', revision: 2 });
  assert.deepEqual(detail.store.catalog, [first]);
  assert.equal(detail.store.variant, '');
  const invalid = await invoke({ ...display, ids: first.productId, layout: 'detail', variant: 'unknown', revision: 3 });
  assert.equal(invalid.success, false);
  assert.equal(invalid.store.revision, 3);
  assert.deepEqual(invalid.store.catalog, [first]);

  // A verbatim phrase can miss even when useful products exist.
  const miss = await invoke({ action: 'search', query: 'weekend presents', revision: 3 });
  assert.deepEqual(miss.store.results, []);
  assert.equal(miss.store.catalogScope, 'all');
  assert.ok(miss.store.catalog.some((p: { feature: string }) => p.feature.includes('weekend')));
  assert.equal(search.store.catalogScope, 'results');
  assert.equal(detail.store.catalogScope, 'detail');
}

// A checkout preview changes the panel version, but leaves the cart contents intact.
async function checkReviewQuantity() {
  const browser = { 'x-northline': 'browser', cookie: '' };
  const first = await request({ action: 'read' }, browser);
  const key = first.cookies.get(cookieName)!.value;
  browser.cookie = cookieName + '=' + key;
  const call = async (body: object, channel = 'review') => (await request(body, {
    authorization: 'Bearer ' + signShoppingTicket('store', { key, channel }, 'fixture-secret'),
  })).json();
  const variant = 'drift-lake';
  await request({ action: 'select', product: 'drift', variant, revision: 0 }, browser);
  const change = { action: 'quantity', variant, quantity: 1, revision: 2 };
  await call({ ...change, quantity: 2, revision: 1 });
  assert.equal((await call({ action: 'cart', revision: 2 })).store.revision, 2);
  const checkout = { action: 'checkout', revision: 2 };
  assert.equal((await call(checkout)).store.checkoutRevision, 3);
  assert.equal((await call(checkout)).recovery, 'refresh');
  assert.equal((await call(change, 'other')).recovery, 'refresh');
  assert.equal((await request(change, browser)).status, 409);
  assert.equal((await call({ ...change, variant: 'drift-cream' })).recovery, 'refresh');
  const result = await call(change);
  assert.equal(result.store.subtotal, 79);
  assert.equal(result.store.checkoutRevision, null);
  assert.equal(result.store.revision, 4);
  assert.equal((await call(change)).recovery, 'refresh');
  await call({ ...checkout, revision: 4 });
  await request({ ...change, revision: 5, quantity: 3 }, browser);
  const stale = await call({ ...change, revision: 4, quantity: 0 });
  assert.equal(stale.recovery, 'refresh');
  assert.equal(stale.store.subtotal, 237);
}

// A missing UI selection and a missing user choice are different. The
// Agent decides whether the current utterance names a unique option.
async function checkSelectionRecovery() {
  const first = await request({ action: 'read' }, { 'x-northline': 'browser' });
  const key = first.cookies.get(cookieName)!.value;
  const ticket = signShoppingTicket('store', { key, channel: 'selection' }, 'fixture-secret');
  const call = async (input: object) => (await request(input, { authorization: 'Bearer ' + ticket })).json();
  const detail = { action: 'display', layout: 'detail', ids: 'summit-bottle', variant: '', maxUSD: 100, searchId: 0 };
  const initial = await call({ ...detail, revision: 0 });
  const quantity = { action: 'quantity', quantity: 2, variant: 'summit-bottle-mint' };
  assert.deepEqual(initial.store.quantityTargets, []);
  for (const variant of ['summit-bottle-navy', 'summit-bottle-mint']) {
    const unknownChoice = await call({ ...quantity, variant, revision: 1 });
    assert.equal(unknownChoice.success, false);
    assert.equal(unknownChoice.recovery, 'resolve_selection');
    assert.deepEqual(unknownChoice.store, initial.store);
  }
  const chosen = await call({ ...detail, variant: quantity.variant, revision: 1 });
  assert.equal(chosen.store.subtotal, 0);
  assert.deepEqual(chosen.store.quantityTargets, [quantity.variant]);
  // A quantity request racing the selection must use its new revision.
  const race = await call({ ...quantity, revision: 1 });
  assert.equal(race.recovery, 'refresh');
  assert.deepEqual(race.store, chosen.store);
  const result = await call({ ...quantity, variant: chosen.store.quantityTargets[0], revision: chosen.store.revision });
  assert.equal(result.store.subtotal, 68);
  assert.deepEqual(result.store.quantityTargets, [quantity.variant]);
  assert.equal(result.store.lines[0].variantId, quantity.variant);
  assert.equal(result.store.lines[0].quantity, 2);
  // Reviewing an already visible cart must not invalidate its own checkout.
  const visible = await call({ action: 'cart', revision: result.store.revision });
  assert.deepEqual(visible.store, result.store);
  assert.equal((await call({ action: 'cart', revision: chosen.store.revision })).recovery, 'refresh');
  assert.equal((await call({ ...quantity, revision: chosen.store.revision })).recovery, 'refresh');
  const duplicate = await call({ ...quantity, revision: result.store.revision });
  assert.equal(duplicate.success, false);
  assert.equal(duplicate.store.revision, result.store.revision);
  const review = await call({ action: 'checkout', revision: result.store.revision });
  assert.equal(review.store.checkoutRevision, result.store.revision + 1);
  const other = await call({ ...detail, variant: 'summit-bottle-navy', revision: review.store.revision });
  assert.deepEqual(other.store.quantityTargets, ['summit-bottle-mint', 'summit-bottle-navy']);
  assert.equal(other.store.subtotal, 68);
  const removed = await call({ ...quantity, quantity: 0, revision: other.store.revision });
  assert.equal(removed.store.subtotal, 0);
  assert.deepEqual(removed.store.quantityTargets, ['summit-bottle-navy']);
}

async function checkNamedOption() {
  const browser = { 'x-northline': 'browser', cookie: '' };
  const first = await request({ action: 'read' }, browser);
  const key = first.cookies.get(cookieName)!.value;
  browser.cookie = cookieName + '=' + key;
  const signed = (channel: string) => ({
    authorization: 'Bearer ' + signShoppingTicket('store', { key, channel }, 'fixture-secret'),
  });
  const call = async (input: object, channel = 'named') => (await request(input, signed(channel))).json();
  const detail = { action: 'display', layout: 'detail', ids: 'summit-bottle', variant: '', maxUSD: 100, revision: 0 };
  await call(detail);
  const empty = await call({ action: 'read' });
  const add = { action: 'quantity', variant: 'summit-bottle-mint', quantity: 2, revision: 1 };
  const product = (await (await request({ action: 'read' }, browser)).json()).store.selected;
  for (const text of ['Give me two of that same shade.', 'purple', 'Mint or Navy?', 'peppermint']) {
    assert.equal(mentionedVariant(product, text), undefined);
  }
  const channel = 'named';
  const posted: object[] = [];
  const fetchBefore = global.fetch;
  try {
    global.fetch = async (url, init) => {
      assert.equal(url, '/api/store/option');
      posted.push(JSON.parse(String(init?.body)));
      return Response.json({ accepted: true });
    };
    const reporter = optionReporter(channel, () => ({ product, revision: 1 }));
    reporter.observe(1, 'same shade');
    reporter.observe(2, 'Two in Mint, please');
    reporter.observe(2, 'Two in Mint, please');
    reporter.close();
    assert.deepEqual(posted, [
      { channel, turn: 2, revision: 1, variant: add.variant },
      { channel, turn: 2, revision: 1, variant: '' },
    ]);
  } finally {
    global.fetch = fetchBefore;
  }
  const variant = mentionedVariant(product, 'Mint is my choice. Add two mint bottles to the cart, please.');
  assert.equal(variant, add.variant);
  const signal = { channel: 'named', turn: 4, variant, revision: 1 };
  assert.equal((await call({ ...add, mention: signal })).success, false);
  const mention = async (body: object, headers: Record<string, string> = browser) => {
    return option(new NextRequest('https://example.test/api/store/option', {
      method: 'POST', headers, body: JSON.stringify(body),
    }));
  };
  assert.equal((await mention(signal, { ...browser, ...signed('named') })).status, 401);
  assert.equal((await mention({ ...signal, variant: 'drift-lake' })).status, 409);
  assert.equal((await mention(signal)).status, 200);
  assert.deepEqual((await call({ action: 'read' })).store, empty.store);
  assert.equal((await call(add, 'other')).success, false);
  assert.equal((await call({ ...add, variant: 'summit-bottle-navy' })).success, false);
  assert.equal((await mention({ ...signal, variant: '' })).status, 200);
  assert.equal((await call(add)).success, false);
  assert.equal((await mention(signal)).status, 409);
  assert.equal((await mention({ ...signal, turn: 5 })).status, 200);
  const now = Date.now;
  try {
    Date.now = () => now() + 15000;
    assert.equal((await call(add)).success, false);
  } finally {
    Date.now = now;
  }
  assert.equal((await mention({ ...signal, turn: 6 })).status, 200);
  const result = await call(add);
  assert.equal(result.success, true);
  assert.equal(result.store.variant, add.variant);
  assert.equal(result.store.subtotal, 68);
  assert.equal(result.store.revision, 2);
  assert.equal((await call(add)).recovery, 'refresh');
  assert.equal((await mention({ ...signal, turn: 6 })).status, 409);
  const saved = (await (await request({ action: 'read' }, browser)).json()).store;
  assert.equal(saved.lines[0].photo, '/northline/option-7.webp');
  assert.equal((await request({ action: 'select', product: detail.ids, variant: 'summit-bottle-navy', revision: 2 }, browser)).status, 200);
  assert.equal((await mention({ ...signal, turn: 7, revision: 3 })).status, 409);
  assert.equal((await call({ ...add, quantity: 3, revision: 3 })).success, false);

  // A follow-up may name an option after a search without opening detail.
  const search = { action: 'search', category: 'mugs', query: '', maxUSD: 100, revision: 3 };
  const only = await call(search);
  assert.deepEqual(only.store.results, ['dune-mug']);
  const clay = { ...signal, variant: 'dune-mug-clay', revision: 4, turn: 8 };
  assert.equal((await mention({ ...clay, channel: 'other' })).status, 409);
  assert.equal((await mention(clay)).status, 200);
  const mugs = await call({ ...add, variant: clay.variant, revision: 4 });
  assert.equal(mugs.store.subtotal, 112);
  assert.equal(mugs.store.lines.length, 2);
  assert.equal(mugs.store.selected, 'dune-mug');
  assert.equal((await mention({ ...clay, variant: '' })).status, 200);
  const many = await call({ ...search, category: 'home', revision: 5 });
  assert.ok(many.store.results.length > 1);
  assert.equal((await mention({ ...clay, revision: 6, turn: 9 })).status, 409);
}

async function checkCartNotice() {
  const first = await request({ action: 'read' }, { 'x-northline': 'browser' });
  const key = first.cookies.get(cookieName)!.value;
  const ticket = signShoppingTicket('store', { key, channel: 'backpack' }, 'fixture-secret');
  const call = async (input: object) => {
    const response = await request(input, { authorization: 'Bearer ' + ticket });
    assert.equal(response.status, 200);
    return response.json();
  };
  const detail = { action: 'display', layout: 'detail', ids: 'ridge-backpack', variant: '', maxUSD: 0, searchId: 0 };
  await call({ ...detail, revision: 0 });
  const add = { action: 'quantity', variant: 'ridge-backpack-slate', quantity: 1, revision: 1 };
  const originalFetch = global.fetch;
  const notices: unknown[] = [];
  try {
    process.env.NEXT_PUBLIC_AGORA_APP_ID = 'b'.repeat(32);
    global.fetch = async (url, init) => {
      assert.ok(String(url).endsWith('/channel/backpack'));
      notices.push(JSON.parse(String(init?.body)));
      return Response.json({ errorCode: 200 });
    };
    const blocked = await call(add);
    assert.equal(blocked.success, false);
    assert.equal(blocked.store.subtotal, 0);
    assert.equal(blocked.recovery, 'resolve_selection');
    const notice = notices.pop();
    assert.deepEqual(notice, { type: 'store.notice', reason: 'selection', revision: 1 });
    assert.ok(isStoreNotice(notice));
    assert.ok(!isStoreNotice({ ...notice, reason: '__proto__' }));
    assert.ok(!isStoreNotice({ ...notice, revision: -1 }));
    const selected = await call({ ...detail, variant: add.variant, revision: 1 });
    assert.deepEqual(notices.pop(), { type: 'store.changed' });
    const stale = await call(add);
    assert.equal(stale.recovery, 'refresh');
    assert.deepEqual(notices.pop(), { type: 'store.notice', reason: 'refresh', revision: 2 });
    const result = await call({ ...add, revision: selected.store.revision });
    assert.equal(result.success, true);
    assert.equal(result.store.subtotal, 89);
    assert.deepEqual(notices.pop(), { type: 'store.changed' });
    const repeated = await call({ ...add, revision: result.store.revision });
    assert.equal(repeated.recovery, 'report_cart');
    assert.equal(repeated.store.subtotal, 89);
    assert.deepEqual(notices.pop(), { type: 'store.notice', reason: 'matched', revision: 3 });
    assert.equal(notices.length, 0);
  } finally {
    global.fetch = originalFetch;
    delete process.env.NEXT_PUBLIC_AGORA_APP_ID;
  }
}

async function checkUnresolvedSwitch() {
  const first = await request({ action: 'read' }, { 'x-northline': 'browser' });
  const key = first.cookies.get(cookieName)!.value;
  const ticket = signShoppingTicket('store', { key, channel: 'switch' }, 'fixture-secret');
  const voice = { authorization: 'Bearer ' + ticket };
  const browser = { 'x-northline': 'browser', cookie: cookieName + '=' + key };
  const invoke = async (input: object) => (await request(input, voice)).json();
  const detail = { action: 'display', layout: 'detail', ids: 'drift', variant: 'drift-cream', maxUSD: 0 };
  await invoke({ ...detail, revision: 0 });
  const unclear = await invoke({ ...detail, variant: '', revision: 1 });
  const guess = { action: 'quantity', quantity: 2, variant: detail.variant, revision: 2 };
  const blocked = await invoke(guess);
  assert.match(blocked.error, /ask/i);
  assert.equal(blocked.recovery, 'ask_user');
  assert.deepEqual(blocked.store.catalog[0].variants.map((v: { color: string }) => v.color), ['Cream', 'Lake']);
  assert.equal(blocked.store.subtotal, 0);
  assert.equal(unclear.store.needsChoice, true);
  assert.deepEqual(unclear.store.quantityTargets, []);
  assert.equal((await invoke({ action: 'read' })).store.variant, '');
  const chosen = await invoke({ ...detail, variant: 'drift-lake', revision: 2 });
  assert.equal(chosen.store.needsChoice, false);
  const added = await invoke({ ...guess, variant: chosen.store.variant, revision: 3 });
  assert.equal(added.store.subtotal, 158);
  const manual = { action: 'select', product: 'drift', variant: 'drift-cream', revision: 4 };
  await request(manual, browser);
  await invoke({ ...detail, variant: 'none', revision: 5 });
  assert.equal((await (await request({ action: 'read' }, browser)).json()).store.variant, manual.variant);
  assert.match((await invoke({ ...guess, revision: 6 })).error, /ask/i);
  await request({ ...manual, revision: 6 }, browser);
  assert.equal((await invoke({ ...guess, revision: 7 })).store.subtotal, 316);
}

async function checkVoiceShopping() {
  // Replay the signed display request with multiple finishes of one product.
  const display = { action: 'display', layout: 'compare', ids: 'drift-cream,drift-lake,relay-black',
    maxUSD: 100, variant: '', revision: 0 };
  const separate = await request({ action: 'read' }, { 'x-northline': 'browser' });
  const demoKey = separate.cookies.get(cookieName)!.value;
  const demoTicket = signShoppingTicket('store', { key: demoKey, channel: 'demo' }, 'fixture-secret');
  const call = async (body: object) => (await request(body, { authorization: 'Bearer ' + demoTicket })).json();
  const recovered = await call(display);
  assert.equal(recovered.error, undefined);
  assert.deepEqual(recovered.store.results, ['drift', 'relay']);
  assert.equal(recovered.store.panel, 'compare');
  assert.equal(recovered.store.variant, '');
  const read = (await call({ action: 'read' })).store;
  const headphones = read.catalog.find((p: { productId: string }) => p.productId === 'drift');
  assert.equal(headphones.variants[1].variantId, 'drift-lake');
  for (const [ids, reason] of [
    ['drift-lake,drift-cream', /distinct product/i],
    ['drift-cream,relay-sand', /sold out/i],
    ['drift-cream,trail-duffel-orange', /budget/i],
    ['no-such-item,relay', /unknown product/i],
  ] as const) {
    const rejected = await call({ ...display, ids, revision: 1 });
    assert.match(rejected.error, reason);
    assert.deepEqual(rejected.store.results, ['drift', 'relay']);
    assert.equal(rejected.store.revision, 1);
  }
  const scope = await call({ action: 'search', query: 'travel', maxUSD: 100, revision: 1 });
  assert.deepEqual(scope.store.results, ['ridge-backpack', 'summit-bottle']);
  for (const [searchId, ids] of [[0, 'ridge-backpack'], [scope.store.searchId, 'drift,relay'], [scope.store.searchId, 'trail-duffel']] as const) {
    const rejected = await call({ ...display, layout: 'picks', maxUSD: 0, ids, searchId, revision: 2 });
    assert.equal(rejected.success, false);
    assert.equal(rejected.store.revision, 2);
  }
  const gifts = await call({ ...display, ids: 'summit-bottle-mint,ridge-backpack', layout: 'picks', searchId: scope.store.searchId, revision: 2 });
  assert.equal(gifts.store.panel, 'picks');
  assert.deepEqual(gifts.store.results, ['summit-bottle', 'ridge-backpack']);

  const two = { action: 'quantity', variant: 'drift-cream', quantity: 2, revision: 4 };
  const detail = { ...display, layout: 'detail', ids: 'drift-cream', revision: 3 };
  const unselected = await call(detail);
  assert.equal(unselected.store.selected, 'drift');
  assert.equal(unselected.store.variant, '');
  const guess = await call(two);
  assert.equal(guess.recovery, 'resolve_selection');
  assert.deepEqual(guess.store, unselected.store);

  const manual = { 'x-northline': 'browser', cookie: cookieName + '=' + demoKey };
  const selectLake = { action: 'select', product: 'drift', variant: 'drift-lake', revision: 4 };
  assert.equal((await request(selectLake, manual)).status, 200);
  assert.match((await call(two)).error, /changed/i);
  const conflict = await call({ ...two, revision: 5 });
  assert.equal(conflict.recovery, 'ask_user');
  assert.equal(conflict.store.variant, 'drift-lake');
  assert.equal(conflict.store.revision, 5);
  assert.equal(conflict.store.subtotal, 0);
  const wrongFinish = await call({ ...detail, revision: 5 });
  assert.match(wrongFinish.error, /ask/i);
  assert.equal(wrongFinish.store.variant, 'drift-lake');
  assert.equal(wrongFinish.store.revision, 5);
  const confirmed = await call({ ...two, variant: 'drift-lake', revision: 5 });
  assert.equal(confirmed.store.subtotal, 158);
  assert.equal(confirmed.store.lines[0].variantId, 'drift-lake');

  // Increasing an existing line must not bypass a different manual detail selection.
  const otherColor = await request({ ...selectLake, revision: 6, variant: 'drift-cream' }, manual);
  const moreLake = { ...two, quantity: 3, variant: 'drift-lake', revision: (await otherColor.json()).store.revision };
  const protectedChoice = await call(moreLake);
  assert.equal(protectedChoice.recovery, 'ask_user');
  assert.equal(protectedChoice.store.variant, 'drift-cream');
  assert.equal(protectedChoice.store.subtotal, 158);
  const checkout = { action: 'checkout', revision: moreLake.revision };
  const reviewed = await call(checkout);
  assert.equal(reviewed.error, undefined);
  assert.equal(reviewed.store.panel, 'cart');
  assert.equal(reviewed.store.checkoutRevision, checkout.revision + 1);
  assert.equal(reviewed.store.checkoutRevision, reviewed.store.revision);
  assert.deepEqual(reviewed.store.lines, confirmed.store.lines);
  const reload = async () => (await (await request({ action: 'read' }, manual)).json()).store;
  assert.equal((await reload()).checkoutRevision, reviewed.store.revision);
  assert.match((await call(checkout)).error, /changed/i);
  assert.equal((await reload()).checkoutRevision, reviewed.store.revision);
  const edit = await request({ ...two, variant: 'drift-lake', quantity: 1, revision: reviewed.store.revision }, manual);
  const edited = (await edit.json()).store;
  assert.equal(edited.subtotal, 79);
  assert.equal(edited.checkoutRevision, null);
  const clicked = await request({ ...checkout, revision: edited.revision }, manual);
  const shared = (await call({ action: 'read' })).store;
  assert.equal(shared.checkoutRevision, (await clicked.json()).store.revision);
  const cartOnly = await call({ action: 'cart', revision: shared.revision });
  assert.equal(cartOnly.store.checkoutRevision, null);
  const remove = await call({ ...two, variant: 'drift-lake', quantity: 0, revision: cartOnly.store.revision });
  assert.equal(remove.store.subtotal, 0);
  const empty = await call({ ...checkout, revision: remove.store.revision });
  assert.match(empty.error, /empty/i);
  assert.deepEqual(empty.store, remove.store);
}

async function checkStorefrontSnapshot() {
  const originalFetch = global.fetch;
  process.env.SHOPIFY_STORE_DOMAIN = 'test.myshopify.com';
  process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN = 'fixture';
  try {
    global.fetch = async url => {
      assert.equal(url, 'https://test.myshopify.com/api/2026-10/graphql.json');
      const option = (title: string, amount: string, availableForSale = true) => ({
        title, image: { url: 'https://cdn.shopify.com/demo/' + title + '.png' }, availableForSale,
        price: { amount, currencyCode: 'USD' },
      });
      const listing = { title: 'Board', productType: 'Snowboards', description: 'Demo',
        variants: { nodes: [option('blue', '10.95'), option('indigo', '34.55'), option('red', '9', false)] } };
      const second = { ...listing, title: 'Binding', variants: { nodes: [option('large', '14.90')] } };
      return Response.json({ data: { products: { nodes: [listing, second] } } });
    };
    const fresh = await request({action:'read'}, {'x-northline':'browser'});
    const snapshot = (await fresh.json()).store;
    assert.equal(snapshot.source,'Shopify');
    assert.equal(snapshot.results[0].variants[0].photo,'https://cdn.shopify.com/demo/blue.png');
    assert.equal(snapshot.results[0].variants[0].price,10.95);
    assert.equal(snapshot.results[0].name,'Board');
    const fixtureKey = fresh.cookies.get(cookieName)!.value;
    const fixtureTicket = signShoppingTicket('store', { key: fixtureKey, channel: 'fixture' }, 'fixture-secret');
    const tools = storeTools('https://example.test', fixtureTicket);
    // Use the actual signed tool definitions and substitute typed arguments as Agora would.
    const invoke = async (name: string, args: Record<string, unknown>) => {
      const tool = tools.find(t => t.function.name === name)!;
      const body = Object.fromEntries(Object.entries(tool.server.body as Record<string, string>).map(([key, value]) => {
        if (key === 'action') return [key, value];
        assert.equal(value, '{{args.' + key + '}}');
        return [key, args[key]];
      }));
      const response = await request(body, tool.server.headers as Record<string, string>);
      assert.equal(response.status, 200);
      return response.json();
    };
    const other = await request({ action: 'read' }, { 'x-northline': 'browser' });
    const otherKey = other.cookies.get(cookieName)!.value;
    const limited = { authorization: 'Bearer ' + signShoppingTicket('store', { key: otherKey, channel: 'limit' }, 'fixture-secret') };
    await request({ ids: 'p0', layout: 'detail', revision: 0, action: 'display', variant: '', maxUSD: 15 }, limited);
    const signal = (variant: string) => option(new NextRequest('https://example.test/api/store/option', {
      method: 'POST', headers: { 'x-northline': 'browser', cookie: cookieName + '=' + otherKey },
      body: JSON.stringify({ channel: 'limit', turn: 1, variant, revision: 1 }),
    }));
    assert.equal((await signal('p0v2')).status, 409);
    assert.equal((await signal('p0v1')).status, 200);
    const over = await (await request({ action: 'quantity', variant: 'p0v1', revision: 1, quantity: 1 }, limited)).json();
    assert.match(over.error, /budget/i);
    assert.equal(over.store.subtotal, 0);
    const messages: unknown[] = [];
    process.env.NEXT_PUBLIC_AGORA_APP_ID = 'b'.repeat(32);
    global.fetch = async (url, init) => {
      messages.push([String(url).endsWith('/channel/fixture'), JSON.parse(String(init?.body))]);
      return Response.json({ errorCode: 200 });
    };
    const [board, binding] = (await invoke('ReadStore', {})).store.catalog;
    const [blue, indigo] = board.variants;
    assert.equal(board.variants.length, 2);
    const compare = { ids: blue.variantId + ',' + binding.productId, layout: 'compare', maxUSD: 15, variant: '', revision: 0 };
    for (const invalid of [
      { ids: indigo.variantId + ',' + binding.productId }, { ids: 'p0v2,p1' }, { layout: 'unknown' },
      { maxUSD: -1 }, { maxUSD: null }, { maxUSD: 'unlimited' }, { revision: [0] },
      { layout: 'detail', ids: board.productId, variant: indigo.variantId },
      { layout: 'detail', ids: binding.productId, variant: blue.variantId },
      { layout: 'detail', ids: blue.variantId, variant: indigo.variantId, maxUSD: 50 },
    ]) {
      const rejected = await invoke('DisplayProducts', { ...compare, ...invalid });
      assert.ok(rejected.error);
      assert.equal(rejected.store.revision, 0);
    }
    assert.deepEqual(messages, []);
    const compared = await invoke('DisplayProducts', compare);
    assert.deepEqual(compared.store.results, [board.productId, binding.productId]);
    const choose = { ...compare, ids: board.productId, layout: 'detail', variant: blue.variantId, revision: 1 };
    await invoke('DisplayProducts', choose);
    const switched = await invoke('DisplayProducts', { ...choose, variant: indigo.variantId, maxUSD: 35, revision: 2 });
    assert.deepEqual(switched.store.quantityTargets, [indigo.variantId]);
    assert.equal(switched.store.variant, indigo.variantId);
    const add = { variant: switched.store.variant, quantity: 3, revision: switched.store.revision };
    for (const quantity of [-1, 1.5, 10, null]) assert.ok((await invoke('SetQuantity', { ...add, quantity })).error);
    assert.deepEqual(messages.splice(3), Array(4).fill([true, { type: 'store.notice', reason: 'unchanged', revision: 3 }]));
    const basket = await invoke('SetQuantity', add);
    const review = await invoke('ReviewCheckout', { revision: basket.store.revision });
    assert.equal(review.store.subtotal, 103.65);
    assert.equal(review.store.checkoutRevision, 5);
    const saved = (await (await request({ action: 'read' }, { 'x-northline': 'browser', cookie: cookieName + '=' + fixtureKey })).json()).store;
    assert.equal(saved.lines[0].photo, 'https://cdn.shopify.com/demo/indigo.png');
    assert.equal(saved.lines[0].price, 34.55);
    assert.equal(saved.checkoutRevision, 5);
    assert.deepEqual(messages, Array(5).fill([true, { type: 'store.changed' }]));
    process.env.SHOPIFY_STORE_DOMAIN = 'invalid.example';
    assert.equal((await request({action:'read'}, {'x-northline':'browser'})).status,503);
  } finally {
    global.fetch = originalFetch;
    delete process.env.NEXT_PUBLIC_AGORA_APP_ID;
  }
}

void test();
