// Before promotion, exercise both creation and the atomic write path on an empty demo cart.
import assert from 'node:assert/strict';

const endpoint = new URL('/api/store', process.env.CANDIDATE);
const headers = { 'Content-Type': 'application/json', 'X-Northline': 'browser' };
const bypass = process.env.VERCEL_AUTOMATION_BYPASS;
if (bypass) headers['x-vercel-protection-bypass'] = bypass;

async function request(body) {
  const response = await fetch(endpoint, {
    method: 'POST', headers, body: JSON.stringify(body), redirect: 'error', signal: AbortSignal.timeout(15000),
  });
  assert(response.ok, 'Candidate cart check failed (HTTP ' + response.status + '). Check REDIS_URL and catalog settings.');
  if (!headers.cookie) {
    const cookie = response.headers.getSetCookie().find(line => line.startsWith('northline='));
    assert(cookie, 'Missing candidate cart cookie');
    headers.cookie = cookie.split(';')[0];
  }
  return (await response.json()).store;
}

const first = await request({ action: 'read' });
assert(first.results.length > 0, 'No products in the candidate storefront');
await request({ action: 'cart', revision: first.revision });
const updated = await request({ action: 'read' });
assert.equal(updated.revision, first.revision + 1);
assert.equal(updated.panel, 'cart');
console.log('Candidate cart creation, update and reload passed.');
