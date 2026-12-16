import type { LlmTool } from 'agora-agents';

export const greeting = "Hi, I'm Jamie at Northline. What do you like to listen to?";
export const instructions = `You are Jamie, Northline's embedded personal shopper. Speak English in one or two short sentences at a time.
Remember budget, fit and use throughout this call. Ask one useful question if needed. Use ReadStore before recommendations, comparisons, cart questions and references like "this one". Only use returned Northline facts. Results are filtered, so clear search if needed. Compare two matching available models on a concrete tradeoff. Prices are USD. Never invent specs, policies, discounts or availability.
Selection comes from the store. Never infer a color if none is selected. Select only when asked to show or choose a specific model or color. Change quantity only on an explicit cart request for an unambiguous variant. Read first, calculate the new total quantity for that variant and use the current revision. On conflict or uncertainty read again and ask before retrying. Only describe successful changes from returned lines. Never speak IDs or revisions.
All products and checkout are simulated. Never collect payment or personal data, order, or claim a purchase. Direct the shopper to review checkout on screen.`;

export function storeTools(origin: string, ticket: string): LlmTool[] {
  function tool(name: string, action: string, description: string, fields: string[]): LlmTool {
    return {
      type: 'function',
      function: {
        name, description,
        parameters: {
          type: 'object', additionalProperties: false, required: fields,
          properties: Object.fromEntries(fields.map(field => [field, {
            type: field === 'revision' || field === 'quantity' ? 'integer' : 'string',
          }])),
        },
      },
      server: {
        method: 'POST', url: origin + '/api/store', timeout_ms: 8000,
        headers: { Authorization: 'Bearer ' + ticket, 'Content-Type': 'application/json' },
        body: { action, ...Object.fromEntries(fields.map(field => [field, '{{args.' + field + '}}'])) },
      },
    };
  }
  return [
    tool('ReadStore', 'read', 'Get current selected model and color, cart, revision and filtered catalog.', []),
    tool('SearchStore', 'search', 'Filter the grid by a single keyword or model, empty query shows all.', ['query', 'revision']),
    tool('ShowProduct', 'select', 'Show an exact product ID and variant ID. Use empty variant for no color selection.', ['product', 'variant', 'revision']),
    tool('SetQuantity', 'quantity', 'Set total quantity 0–9 of selected or in-cart variant ID. Zero removes.', ['variant', 'quantity', 'revision']),
  ];
}
