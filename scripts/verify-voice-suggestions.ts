import assert from 'node:assert/strict';
import type { Product, StoreView } from '../lib/northline';
import { getNorthlineVoiceSuggestions } from '../lib/northline-voice-suggestions';

const turn = { id: 'agent-1', text: 'Here are the current options.' };

function product(
  id: string,
  name: string,
  variants: Array<{ color: string; price?: number; available?: boolean }>,
): Product {
  return {
    id,
    name,
    category: 'Audio',
    feature: 'A fictional product.',
    photo: 0,
    variants: variants.map((variant) => ({
      id: `${id}-${variant.color.toLowerCase()}`,
      color: variant.color,
      price: variant.price ?? 79,
      available: variant.available ?? true,
    })),
  };
}

function store(overrides: Partial<StoreView> = {}): StoreView {
  return {
    revision: 1,
    checkoutRevision: null,
    source: 'Northline',
    query: '',
    panel: 'browse',
    categories: ['Audio'],
    results: [],
    selected: null,
    variant: '',
    lines: [],
    subtotal: 0,
    ...overrides,
  };
}

assert.deepEqual(getNorthlineVoiceSuggestions({ store: store(), agentTurn: turn, hasUserTurn: true }), []);
assert.deepEqual(getNorthlineVoiceSuggestions({ store: store({
  panel: 'compare',
  results: [
    product('drift', 'Drift', [{ color: 'Cream', price: 79 }]),
    product('relay', 'Relay', [{ color: 'Black', price: 89 }]),
  ],
}), agentTurn: turn, hasUserTurn: true }), ['Compare these two', 'Which one is cheaper?', 'Show Drift in Cream']);

const ambiguous = product('drift', 'Drift', [
  { color: 'Cream', price: 79 },
  { color: 'Lake', price: 79 },
  { color: 'Moss', price: 79, available: false },
]);
assert.deepEqual(getNorthlineVoiceSuggestions({ store: store({
  panel: 'detail',
  selected: ambiguous,
  variant: '',
}), agentTurn: turn, hasUserTurn: true }), ['What colors are available?']);
assert.deepEqual(getNorthlineVoiceSuggestions({ store: store({
  panel: 'detail',
  selected: ambiguous,
  variant: 'drift-cream',
}), agentTurn: turn, hasUserTurn: true }), ['Switch to Lake', 'What colors are available?', 'Put two of this color in my cart']);
assert.deepEqual(getNorthlineVoiceSuggestions({ store: store({
  panel: 'browse',
  results: [product('solo', 'Solo', [
    { color: 'Blue', price: 65 },
    { color: 'Red', price: 65, available: false },
  ])],
}), agentTurn: turn, hasUserTurn: true }), ['Show Solo in Blue']);

const line = { id: 'drift-cream', name: 'Drift · Cream', product: 'drift', photo: 0, price: 79, quantity: 2 };
assert.deepEqual(getNorthlineVoiceSuggestions({ store: store({ panel: 'cart', lines: [line], subtotal: 158 }), agentTurn: turn, hasUserTurn: true }), [
  'Make Drift in Cream one pair',
  'Preview the demo checkout',
]);
assert.deepEqual(getNorthlineVoiceSuggestions({ store: store({
  panel: 'cart',
  checkoutRevision: 1,
  revision: 1,
  lines: [line],
}), agentTurn: turn, hasUserTurn: true }), []);
assert.deepEqual(getNorthlineVoiceSuggestions({ store: store({
  panel: 'detail',
  selected: ambiguous,
}), agentTurn: turn, hasUserTurn: false }), [
  'Which headphones are best for calls?',
  'Can you find a travel gift under $100?',
  'Show me two options for my desk.',
]);
assert.deepEqual(getNorthlineVoiceSuggestions({ store: store({
  panel: 'cart',
  lines: [line],
}), agentTurn: null, hasUserTurn: true }), []);

console.log('Voice suggestion state checks passed.');
