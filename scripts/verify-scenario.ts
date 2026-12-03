import { getConversationContext } from '../lib/prompt-context';
import assert from 'node:assert/strict';
import { getScenarioConfig, getScenarioPrompt } from '../lib/agent-config';
import { getScenarioPresentation } from '../lib/presentation';
const config = getScenarioConfig();
assert.equal(config.id, "10-voice-shopping");
assert.equal(getScenarioPresentation().id, config.id);
for (const key of ['role', 'workflow', 'guardrails', 'greeting'] as const) assert.ok(config[key]);
assert.match(config.greeting, /Jamie from Northline Headsets.*headsets for your team.*Do you have a minute/);
assert.doesNotMatch(config.greeting, /\bAI\b|assistant/i);
assert.equal(getScenarioPresentation().startLabel, 'Start simulated call');
assert.match(getScenarioPrompt(), /# Goal and conversation flow/);
assert.match(getScenarioPrompt(), /# Read-only shopping boundary/);
assert.match(getScenarioPrompt(), /No cart changes, order placement/);
assert.match(getScenarioPrompt(), /ISO 4217 minor-unit prices/);
assert.match(getScenarioPrompt(), /price.max/);
assert.match(getScenarioPrompt(), /budget is optional/i);
assert.match(getScenarioPrompt(), /Default to United States delivery/);
for (const inline of [false, true]) {
  const prompt = getScenarioPrompt(undefined, inline);
  assert.match(prompt, /A short acknowledgment.*does not establish a request for new products/);
  assert.match(prompt, /ask one short, neutral question.*Wait for the reply before calling a tool/);
  assert.match(prompt, /trade-offs directly without a tool call when the facts are already available/);
  assert.match(prompt, /Search for products only for a clear request/);
  assert.doesNotMatch(prompt, /When asked to compare two offers, call it for each one/);
  assert.match(prompt, /If they are busy, decline.*close immediately/);
  assert.match(prompt, /concrete office-headset need.*clear buying signal/);
  assert.doesNotMatch(prompt, /Use this spoken pattern|By comparison, the other model/i, 'Comparison wording should be free-form.');
  assert.match(prompt, /Only the sales team can prepare a quote in this simulation/);
  if (inline) {
    // Inline offers use the CRM tools: prepare, then an explicit page or spoken answer, then approve or decline.
    assert.match(prompt, /Call LookupProspectAccount once/);
    assert.match(prompt, /CreateSalesFollowUp with decision prepare/);
    assert.ok(prompt.includes('[Follow-up button <id>] Approve.'));
    assert.match(prompt, /A product price, a quoted estimate and a catalog price filter are never a caller budget/);
    assert.match(prompt, /ask for permission/i);
    assert.doesNotMatch(prompt, /Say:\s*I[’']ve summarized/i, 'Permission to share requirements should be requested in the context of this call.');
    assert.match(prompt, /After approve succeeds, end the simulated call with this line: I have passed your requirements to our sales team/);
    assert.match(prompt, /explain that this is a simulated call/);
  } else {
    assert.match(prompt, /wait for explicit consent/);
    assert.match(prompt, /After the caller clearly consents.*I have passed your requirements to our sales team/);
  }
  assert.match(prompt, /Before calling a search tool, check whether the shopper has already given a budget or a useful requirement/);
  assert.match(prompt, /After asking about preferences once, use whatever answer they give/);
  assert.doesNotMatch(prompt, /when the product is clear, search immediately/i);
}
assert.match(getScenarioPrompt(undefined, true), /call SearchShopifyProducts and fill every argument/);
assert.match(getScenarioPrompt(undefined, true), /even an approximate one such as around 200 dollars each, pass it as maxPrice/);
assert.doesNotMatch(getScenarioPrompt(undefined, true), /SearchShopifyMarket/);
assert.match(getScenarioPrompt(), /Apply a stated budget only to offers in the budget currency/);
assert.doesNotMatch(config.role + config.greeting, /microphones|cameras|electronics/);
assert.doesNotMatch(getScenarioPrompt(), /Agora Mini Mic|Agora Studio Mic|Agora Desk Camera/);
assert.doesNotMatch(getScenarioPrompt(), /AG-100[123]|patient-alex|AST-R3001|travelerKey|participantId/);
assert.doesNotMatch(getScenarioPrompt(), /View at store|Continue to merchant|Browse products|Discuss by voice|product-button request|Catalog context/, 'The voice prompt must not refer to the removed product browser.');
console.log('Scenario conversation contract passed: ' + config.id);

// Calendar regressions: U.S. dates can differ from UTC and offsets change with DST.
const localNight = getConversationContext('America/New_York', new Date('2026-11-05T02:30:00Z'));
assert.match(localNight, /Current local date: 2026-11-04/);
assert.match(localNight, /UTC-05:00/);
assert.match(getConversationContext('America/New_York', new Date('2026-03-08T06:30:00Z')), /UTC-05:00/);
assert.match(getConversationContext('America/New_York', new Date('2026-03-08T07:30:00Z')), /UTC-04:00/);
assert.match(getConversationContext('America/Chicago', new Date('2026-07-01T03:30:00Z')), /Current local date: 2026-06-30/);
assert.match(getConversationContext('America/New_York', new Date('2026-12-31T17:00:00Z')), /2027-01-01 Friday/);
assert.match(getConversationContext('America/New_York', new Date('2028-02-28T17:00:00Z')), /2028-02-29 Tuesday; 2028-03-01 Wednesday/);
console.log('Prompt local-date, DST and calendar regressions passed.');
