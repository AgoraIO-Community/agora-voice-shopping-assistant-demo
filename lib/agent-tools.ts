import type { LlmTool } from 'agora-agents';
import { getShopifyAgentProfile, getShopifyHeaders, SHOPIFY_CATALOG_ENDPOINT } from './shopify-config';
import { marketProperties } from './shopify-market';

// Shopify returns structuredContent without content; synchronous HTTP tools preserve that JSON.
// The native MCP client's CallToolResult validator currently rejects this otherwise successful reply.
export function getScenarioTools(delivery?: { origin: string; ticket: string }): LlmTool[] {
  if (delivery) return getShoppingTools(delivery);
  const meta = { 'ucp-agent': { profile: getShopifyAgentProfile() } };
  const context = { address_country: '{{args.country}}', currency: '{{args.currency}}', language: 'en-US' };
  const server = { method: 'POST' as const, url: SHOPIFY_CATALOG_ENDPOINT,
    headers: { ...getShopifyHeaders(), Accept: 'application/json' }, timeout_ms: 12_000 };
  return [
    {
      type: 'function',
      function: {
        name: 'SearchShopifyProducts',
        description: 'Find new product options across Shopify merchants once the caller’s intent is clear. For questions or comparisons you can answer from existing offers, reuse those results. Returns JSON-RPC result.structuredContent.products. Check each returned price currency before comparing: localization can return other currencies. Prices are integer ISO 4217 minor units, not always cents. Read-only; does not create a cart or purchase.',
        parameters: {
          type: 'object', additionalProperties: false,
          properties: {
            query: { type: 'string', minLength: 1, maxLength: 180, description: 'Specific product/use-case search, such as trail running shoes or organic coffee beans. No fixed product-category restriction.' },
            ...marketProperties,
            price: { type: 'object', additionalProperties: false,
              description: 'Set max to the confirmed budget in the chosen currency minor units. Use an empty object when there is no budget cap; never invent a cap. GBP 150 = 15000, JPY 15000 = 15000, KWD 15 = 15000.',
              properties: { max: { type: 'integer', minimum: 1, maximum: Number.MAX_SAFE_INTEGER } } },
          },
          required: ['query', 'country', 'currency', 'price'],
        },
      },
      server: { ...server, body: { jsonrpc: '2.0', id: '{{tool_call_id}}', method: 'tools/call',
        params: { name: 'search_catalog', arguments: { meta, catalog: {
          query: '{{args.query}}', context, pagination: { limit: 4 },
          filters: { available: true, ships_to: { country: '{{args.country}}' }, price: '{{args.price}}' },
        } } } } },
    },
    {
      type: 'function',
      function: {
        name: 'GetShopifyProduct',
        description: 'Verify a candidate before first recommending it, check a missing detail, or recheck on request. Use a returned Shopify product or variant ID and the same country and currency as search. Returns JSON-RPC result.structuredContent.product with integer minor-unit prices, currency codes, availability and merchant. Returned currencies may differ from the requested currency; never relabel or convert them. Read-only.',
        parameters: {
          type: 'object', additionalProperties: false,
          properties: { id: { type: 'string', pattern: '^gid://shopify/(p|Product|ProductVariant)/[A-Za-z0-9_-]+$', description: 'Use an exact product or variant ID from search results or the caller-selected product.' }, ...marketProperties },
          required: ['id', 'country', 'currency'],
        },
      },
      server: { ...server, body: { jsonrpc: '2.0', id: '{{tool_call_id}}', method: 'tools/call',
        params: { name: 'get_product', arguments: { meta, catalog: { id: '{{args.id}}', context } } } } },
    },
  ];
}

function getShoppingTools({ origin, ticket }: { origin: string; ticket: string }): LlmTool[] {
  const headers = { Authorization: 'Bearer ' + ticket, 'Content-Type': 'application/json' };
  const server = { method: 'POST' as const, url: origin + '/api/catalog/voice', headers, timeout_ms: 18_000 };
  // CRM tools for the Northline sales team. See lib/crm.ts.
  const crm = { method: 'POST' as const, url: origin + '/api/crm', headers, timeout_ms: 8_000 };
  return [
    {
      type: 'function',
      function: {
        name: 'SearchShopifyProducts',
        description: 'Find new Shopify offers and display verified ones. Fill every argument. country: US unless the buyer named another delivery country. currency: ANY unless the buyer asked for a currency or stated a budget; with a budget use the budget currency, which is USD for US delivery. maxPrice: 0 without a budget, otherwise the per-item budget in minor units of that currency (USD 200 is 20000). offerCount: 2 for a comparison or two options, otherwise 1.',
        parameters: {
          type: 'object', additionalProperties: false,
          properties: {
            query: { type: 'string', minLength: 1, maxLength: 180 },
            country: marketProperties.country,
            currency: {
              ...marketProperties.currency,
              enum: ['ANY', ...marketProperties.currency.enum],
              description: 'ANY when the buyer has no currency preference and no budget. Otherwise the requested or budget currency.',
            },
            maxPrice: {
              type: 'integer',
              description: '0 without a budget. Otherwise the buyer’s per-item maximum in minor units of the chosen currency.',
            },
            offerCount: { type: 'integer', enum: [1, 2] },
          },
          required: ['query', 'country', 'currency', 'maxPrice', 'offerCount'],
        },
      },
      server: {
        ...server,
        body: { action: 'search', tool: 'SearchShopifyProducts', query: '{{args.query}}', country: '{{args.country}}', currency: '{{args.currency}}', maxPrice: '{{args.maxPrice}}', offerCount: '{{args.offerCount}}' },
      },
    },
    {
      type: 'function',
      function: {
        name: 'GetShopifyProduct',
        description: 'Check a different selection or missing detail from the latest search, or display a new comparison when requested. Reuse known facts for spoken comparisons. For a comparison, make one call with both selections; never call it once per product. Copy productId and variantId exactly from the offers or candidates of the latest search.',
        parameters: {
          type: 'object', additionalProperties: false,
          properties: {
            searchRef: { type: 'string', description: 'The exact searchRef returned by the latest search, for example US-USD-20000-Ab12Cd34Ef.' },
            selections: {
              type: 'array', minItems: 1, maxItems: 2,
              items: {
                type: 'object', additionalProperties: false,
                properties: {
                  productId: { type: 'string', description: 'Exact productId returned by search.' },
                  variantId: { type: 'string', description: 'Exact variantId under that product. Use one for a recommendation and two distinct IDs for a comparison.' },
                },
                required: ['productId', 'variantId'],
              },
            },
          },
          required: ['searchRef', 'selections'],
        },
      },
      server: {
        ...server,
        body: { action: 'details', tool: 'GetShopifyProduct', searchRef: '{{args.searchRef}}', selections: '{{args.selections}}' },
      },
    },
    {
      type: 'function',
      function: {
        name: 'LookupProspectAccount',
        description: 'CRM. Load the account record of the company you are calling. Call it once, right after the caller agrees to talk.',
        parameters: { type: 'object', additionalProperties: false, properties: {}, required: [] },
      },
      server: { ...crm, body: { action: 'account', tool: 'LookupProspectAccount' } },
    },
    {
      type: 'function',
      function: {
        name: 'CreateSalesFollowUp',
        description: 'CRM. Prepare a purchase-requirements summary for a simulated sales follow-up. First call with decision prepare and the requirements. Ask the caller whether to pass the requirements to sales for follow-up. After they answer, call again with decision approve or decline and the returned followUpRef.',
        parameters: {
          type: 'object', additionalProperties: false,
          properties: {
            decision: { type: 'string', enum: ['prepare', 'approve', 'decline'] },
            requirements: { type: 'string', maxLength: 240, description: 'One-sentence summary of the use and must-have features. Use an empty string after prepare.' },
            shortlist: { type: 'string', maxLength: 240, description: 'Models discussed, or an empty string.' },
            seats: { type: 'integer', description: 'Approximate headset count, or 0 when unknown.' },
            budget: { type: 'string', maxLength: 80, description: 'Copy the caller’s latest explicit budget wording, including per-item or team scope. Leave empty if no clear budget was stated. Do not use an offer price or a search filter.' },
            timing: { type: 'string', maxLength: 80, description: 'Purchase timing as stated by the caller, or an empty string.' },
            followUpRef: { type: 'string', description: 'Empty for prepare. Otherwise the exact followUpRef returned by prepare, for example FU-1a2b3c4d-Ab12Cd34Ef.' },
          },
          required: ['decision', 'requirements', 'shortlist', 'seats', 'budget', 'timing', 'followUpRef'],
        },
      },
      server: {
        ...crm,
        body: { action: 'follow_up', tool: 'CreateSalesFollowUp', decision: '{{args.decision}}', requirements: '{{args.requirements}}', shortlist: '{{args.shortlist}}', seats: '{{args.seats}}', budget: '{{args.budget}}', timing: '{{args.timing}}', followUpRef: '{{args.followUpRef}}' },
      },
    },
  ];
}
