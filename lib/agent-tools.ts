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
  const server = {
    method: 'POST' as const,
    url: origin + '/api/catalog/voice',
    headers: { Authorization: 'Bearer ' + ticket, 'Content-Type': 'application/json' },
    timeout_ms: 18_000,
  };
  return [
    {
      type: 'function',
      function: {
        name: 'SearchShopifyProducts',
        description: 'Find new Shopify offers for US delivery when the buyer did not request a different country, a currency, or a budget. Displays verified offers in their original currencies. Use offerCount 2 for a comparison and 1 for one recommendation.',
        parameters: {
          type: 'object', additionalProperties: false,
          properties: {
            query: { type: 'string', minLength: 1, maxLength: 180 },
            offerCount: { type: 'integer', enum: [1, 2] },
          },
          required: ['query', 'offerCount'],
        },
      },
      server: {
        ...server,
        body: { action: 'search', query: '{{args.query}}', country: 'US', offerCount: '{{args.offerCount}}' },
      },
    },
    {
      type: 'function',
      function: {
        name: 'SearchShopifyMarket',
        description: 'Find new Shopify offers when the buyer wants a different delivery country, a particular currency, or a budget. Use offerCount 2 for a comparison and 1 for one recommendation.',
        parameters: {
          type: 'object', additionalProperties: false,
          properties: {
            query: { type: 'string', minLength: 1, maxLength: 180 },
            country: marketProperties.country,
            currency: {
              ...marketProperties.currency,
              enum: ['ANY', ...marketProperties.currency.enum],
              description: 'Use ANY when the buyer has no currency preference and no budget. Otherwise use the explicitly requested or budget currency.',
            },
            offerCount: { type: 'integer', enum: [1, 2] },
            maxPrice: {
              type: 'integer',
              description: 'Use 0 without a budget. Otherwise use the buyer’s maximum price in currency minor units.',
            },
          },
          required: ['query', 'country', 'currency', 'maxPrice', 'offerCount'],
        },
      },
      server: {
        ...server,
        body: { action: 'search', query: '{{args.query}}', country: '{{args.country}}', currency: '{{args.currency}}', maxPrice: '{{args.maxPrice}}', offerCount: '{{args.offerCount}}' },
      },
    },
    {
      type: 'function',
      function: {
        name: 'GetShopifyProduct',
        description: 'Check a different selection or missing detail from the latest search, or display a new comparison when requested. Reuse known facts for spoken comparisons. Pass both selections when you need to display a pair.',
        parameters: {
          type: 'object', additionalProperties: false,
          properties: {
            searchRef: { type: 'string', description: 'The exact searchRef returned by the latest search in the confirmed market.' },
            selections: {
              type: 'array', minItems: 1, maxItems: 2,
              items: {
                type: 'object', additionalProperties: false,
                properties: {
                  productId: { type: 'string', description: 'Exact Shopify product ID returned by search.' },
                  variantId: { type: 'string', description: 'Exact variant ID under that product. Use one for a recommendation and two distinct IDs for a comparison.' },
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
        body: { action: 'details', searchRef: '{{args.searchRef}}', selections: '{{args.selections}}' },
      },
    },
  ];
}
