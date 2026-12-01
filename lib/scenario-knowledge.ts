// Source guidance only. Never bundle live product results or merchant images.
export const SCENARIO_KNOWLEDGE = {
  source: {
    kind: 'Live Shopify Global Catalog, queried through read-only MCP tools',
    documentation: 'https://shopify.dev/docs/agents/catalog/global-catalog',
    revision: '2026-11-10',
  },
  timeZone: 'America/New_York',
  market: 'Start with United States delivery until the buyer names another country. Use the currency returned by Shopify unless the buyer requests one or sets a budget. Coverage depends on returned Catalog offers.',
  comparisonGuide: {
    requirements: 'Ask about intended use and the missing requirement that changes the recommendation. Keep sales calls and catalog searches focused on office and contact center headsets. Do not infer compatibility, size, materials or performance from price or marketing labels.',
    prices: 'Use each returned currency and its ISO 4217 minor units. For budgets or price comparisons, compare only matching currencies; never convert or relabel an offer. Tax, shipping and discounts remain unconfirmed.',
    availability: 'Use the returned variant availability. Unknown availability is not in stock; in stock does not guarantee delivery.',
    provenance: 'Catalog descriptions and technical attributes can be inferred. Do not present inferred attributes as independently verified manufacturer specifications.',
  },
} as const;
