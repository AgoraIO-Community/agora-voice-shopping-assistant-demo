import assert from 'node:assert/strict';
import { cookieName, newCart } from '../lib/northline-store';
import { openCart } from '../lib/cart-storage';
import { instructions } from '../lib/northline-agent';
import fs from 'node:fs';
import { Agent } from 'agora-agents';
import { NextRequest } from 'next/server';
import { getScenarioTools } from '../lib/agent-tools';
import { SHOPIFY_CATALOG_ENDPOINT, SHOPIFY_EXAMPLE_PROFILE } from '../lib/shopify-config';
import { getScenarioConfig, getScenarioPrompt } from '../lib/agent-config';
import { getScenarioPresentation } from '../lib/presentation';
import { followUpButtonMessage, normalizeTranscript } from '../lib/conversation';

async function main() {
  const context = '\n[Catalog context: gid://shopify/ProductVariant/12345]';
  const message = (uid: string, text: string) => ({ uid, text, turn_id: 1 }) as Parameters<typeof normalizeTranscript>[0][number];
  const visible = normalizeTranscript([
    message('0', 'Tell me about Example Mic. My budget is USD 150.' + context),
    message('voice-user', 'Please compare two microphones.'),
    message('agent', 'Agent text' + context),
    message('voice-user', 'The product ID is gid://shopify/ProductVariant/12345.'),
    message('agent', '**Product.** See [the merchant](https://example.com/products/test).'),
  ], 'voice-user');
  assert.equal(visible[0].text, 'Tell me about Example Mic. My budget is USD 150.');
  assert.equal(visible[0].uid, 'voice-user');
  assert.equal(visible[1].text, 'Please compare two microphones.');
  assert.equal(visible[2].text, 'Agent text' + context);
  assert.equal(visible[3].text, 'The product ID is gid://shopify/ProductVariant/12345.');
  assert.equal(visible[4].text, 'Product. See the merchant.');
  const list = 'I found two options:1. New Bee M54 costs USD 29.99.2. Delton 87X costs USD 69.99.';
  const comparison = normalizeTranscript([
    message('agent', list),
    message('voice-user', list),
    message('agent', 'It costs USD 29.99. The receiver supports 2.4 GHz.'),
  ], 'voice-user');
  assert.equal(comparison[0].text, 'I found two options: New Bee M54 costs USD 29.99. Delton 87X costs USD 69.99.');
  assert.equal(comparison[1].text, list);
  assert.equal(comparison[2].text, 'It costs USD 29.99. The receiver supports 2.4 GHz.');
  const approveButton = followUpButtonMessage('1234abcd', 'approve');
  const declineButton = followUpButtonMessage('1234abcd', 'decline');
  const approvalTranscript = normalizeTranscript([
    message('0', approveButton),
    message('voice-user', declineButton),
    message('voice-user', 'Yes, please pass it to sales.'),
    message('agent', 'The follow-up was approved.'),
  ], 'voice-user');
  assert.deepEqual(approvalTranscript.map(turn => turn.text), ['Yes, please pass it to sales.', 'The follow-up was approved.']);
  const config = getScenarioConfig();
  assert.equal(getScenarioPresentation().id, config.id);
  const tools = getScenarioTools();
  assert.deepEqual(tools.map(tool => tool.function.name), ['SearchShopifyProducts', 'GetShopifyProduct']);
  assert.match(getScenarioPrompt(), /live, read-only Shopify/);
  assert.match(getScenarioPrompt(), /structuredContent/);
  for (const tool of tools) {
    assert.equal(tool.server.url, SHOPIFY_CATALOG_ENDPOINT);
    assert.equal(tool.server.method, 'POST');
    assert.equal(tool.server.headers?.Accept, 'application/json');
    const body = tool.server.body as { params: { arguments: { meta: { 'ucp-agent': { profile: string } }; catalog: { context: { currency: string; address_country: string } } } } };
    assert.equal(body.params.arguments.meta['ucp-agent'].profile, process.env.SHOPIFY_UCP_AGENT_PROFILE_URL || SHOPIFY_EXAMPLE_PROFILE);
    assert.equal(body.params.arguments.catalog.context.currency, '{{args.currency}}');
    assert.equal(body.params.arguments.catalog.context.address_country, '{{args.country}}');
  }
  const inline = getScenarioTools({ origin: 'https://example.com', ticket: 'test-ticket' });
  assert.deepEqual(inline.map(tool => tool.function.name), ['SearchShopifyProducts', 'GetShopifyProduct', 'LookupProspectAccount', 'CreateSalesFollowUp']);
  const [search, details, account, followUp] = inline;
  // One search tool with every market argument required, so a budget cannot select an unfiltered search.
  assert.deepEqual(search.function.parameters?.required, ['query', 'country', 'currency', 'maxPrice', 'offerCount']);
  assert.deepEqual(search.server.body, {
    action: 'search', tool: 'SearchShopifyProducts', query: '{{args.query}}', country: '{{args.country}}',
    currency: '{{args.currency}}', maxPrice: '{{args.maxPrice}}', offerCount: '{{args.offerCount}}',
  });
  assert.equal(search.server.url, 'https://example.com/api/catalog/voice');
  assert.equal(details.server.url, 'https://example.com/api/catalog/voice');
  // CRM tools call the repository's own route.
  for (const tool of [account, followUp]) {
    assert.equal(tool.server.url, 'https://example.com/api/crm');
    assert.match(tool.function.description ?? '', /^CRM\./);
  }
  assert.deepEqual(followUp.function.parameters?.properties?.decision, { type: 'string', enum: ['prepare', 'approve', 'decline'] });

  const landing = fs.readFileSync('components/LandingPage.tsx', 'utf8');
  assert.doesNotMatch(landing, /api\/scenarios|shopping_session_id|event_session_id|followUpApi|useShopping|useFollowUps/);

  process.env.NEXT_PUBLIC_AGORA_APP_ID = '0123456789abcdef0123456789abcdef';
  delete process.env.VERCEL;
  delete process.env.VERCEL_ENV;
  delete process.env.REDIS_URL;
  delete process.env.SHOPIFY_STORE_DOMAIN;
  delete process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN;
  process.env.NEXT_AGORA_APP_CERTIFICATE = 'fedcba9876543210fedcba9876543210';
  const { POST } = await import('../app/api/invite-agent/route');
  const originalCreate = Agent.prototype.createSession;
  let captured: Agent | null = null;
  let sessionOptions: unknown;
  let starts = 0;
  Agent.prototype.createSession = (function (this: Agent, options: unknown) {
    captured = this;
    sessionOptions = options;
    return { start: async () => { starts += 1; return 'read-only-shopping-agent'; } };
  }) as unknown as typeof Agent.prototype.createSession;
  try {
    const response = await POST(new NextRequest('http://localhost/api/invite-agent', {
      method: 'POST',
      body: JSON.stringify({ requester_id: 'voice-user', channel_name: 'shopping-channel' }),
    }));
    const result = await response.json();
    assert.equal(response.status, 200, JSON.stringify(result));
    assert.equal(result.agent_id, 'read-only-shopping-agent');
    const actual = captured as unknown as Agent;
    assert.equal(actual.advancedFeatures?.enable_rtm, true);
    assert.equal(actual.advancedFeatures?.enable_tools, true);
    assert.equal(actual.fillerWords?.enable ?? false, false);
    assert.deepEqual(actual.llm?.tools, []);
    assert.deepEqual(actual.llm?.mcp_servers ?? [], [], 'Use the HTTP adapter for structured-content-only replies.');
    assert.deepEqual((sessionOptions as { remoteUids: string[] }).remoteUids, ['voice-user']);
    assert.match(String(actual.instructions), /store access is offline/);
    assert.equal(starts, 1);
    process.env.SHOPPING_TOOL_ORIGIN = 'https://example.test';
    const key = await openCart(newCart());
    const connected = await POST(new NextRequest('http://localhost/api/invite-agent', {
      method: 'POST',
      headers: { cookie: cookieName + '=' + key },
      body: JSON.stringify({ requester_id: 'voice-user', channel_name: 'shopping-channel' }),
    }));
    assert.equal(connected.status, 200);
    const shopper = captured as unknown as Agent;
    assert.equal(shopper.instructions, instructions);
    assert.deepEqual(shopper.llm?.tools?.map(t => t.function.name), ['ReadStore', 'SearchStore', 'DisplayProducts', 'ShowCart', 'SetQuantity', 'ReviewCheckout']);
    const display = shopper.llm?.tools?.find(t => t.function.name === 'DisplayProducts');
    const fields = display?.function.parameters.properties as Record<string, { description: string }>;
    assert.match(fields?.ids?.description ?? '', /productId/);
    assert.match(fields?.variant?.description ?? '', /variantId/);
    assert.match(fields?.layout?.description ?? '', /picks.*gift/i);
    const filter = shopper.llm?.tools?.find(t => t.function.name === 'SearchStore');
    assert.equal(filter?.server.body?.category, '{{args.category}}');
    assert.equal(filter?.server.body?.maxUSD, '{{args.maxUSD}}');
    assert.equal(display?.server.body?.searchId, '{{args.searchId}}');
    assert.deepEqual(display?.function.parameters.required, ['layout', 'ids', 'searchId', 'maxUSD', 'variant', 'revision']);
    const quantity = shopper.llm?.tools?.find(t => t.function.name === 'SetQuantity');
    assert.match((quantity?.function.parameters.properties.variant as { description: string }).description, /quantityTargets/);
    assert.deepEqual(quantity?.function.parameters.required, ['variant', 'quantity', 'revision']);
    assert.deepEqual(quantity?.server.body, {
      action: 'quantity', variant: '{{args.variant}}', quantity: '{{args.quantity}}', revision: '{{args.revision}}',
    });
    const review = shopper.llm?.tools?.find(t => t.function.name === 'ReviewCheckout');
    assert.deepEqual(review?.function.parameters?.required, ['revision']);
    assert.deepEqual(review?.server.body, { action: 'checkout', revision: '{{args.revision}}' });
    for (const tool of shopper.llm?.tools ?? []) {
      assert.equal(tool.server.url, 'https://example.test/api/store');
      assert.match(String(tool.server.headers?.Authorization), /^Bearer /);
    }
  } finally {
    Agent.prototype.createSession = originalCreate;
  }
  console.log('Northline startup and product-context display checks passed.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
