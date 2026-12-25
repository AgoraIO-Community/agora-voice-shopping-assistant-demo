import type { StoreView } from './northline';

export type CompletedAgentTurn = {
  id: string;
  text: string;
};

export type NorthlineSuggestionContext = {
  store?: StoreView;
  agentTurn?: CompletedAgentTurn | null;
  hasUserTurn?: boolean;
};

export const INITIAL_NORTHLINE_SUGGESTIONS = [
  'Which headphones are best for calls?',
  'Can you find a travel gift under $100?',
  'Show me two options for my desk.',
];

function availableVariants(product: StoreView['results'][number]) {
  return product.variants.filter((variant) => variant.available);
}

function itemLabel(line: StoreView['lines'][number]) {
  return line.name.replace(' · ', ' in ');
}

function showSingleVariant(product: StoreView['results'][number]) {
  const variants = availableVariants(product);
  return variants.length === 1
    ? `Show ${product.name} in ${variants[0].color}`
    : null;
}

function showFirstAvailableVariant(product: StoreView['results'][number]) {
  const variant = availableVariants(product)[0];
  return variant ? `Show ${product.name} in ${variant.color}` : null;
}

function comparisonSuggestions(results: StoreView['results']) {
  if (results.length !== 2) return [];

  const suggestions = ['Compare these two'];
  const prices = results.map((product) =>
    Math.min(...availableVariants(product).map((variant) => variant.price)),
  );
  if (prices.every(Number.isFinite)) suggestions.push('Which one is cheaper?');
  return suggestions;
}

/**
 * Pick prompts from the signed browser view and the latest completed agent turn.
 * The turn is a freshness boundary. Its text is deliberately not parsed or
 * sent anywhere, so prompts cannot become transcript or agent input.
 */
export function getNorthlineVoiceSuggestions({
  store,
  agentTurn,
  hasUserTurn,
}: NorthlineSuggestionContext): string[] {
  if (!store || !agentTurn?.id || !agentTurn.text.trim()) return [];
  if (!hasUserTurn) return INITIAL_NORTHLINE_SUGGESTIONS;
  if (store.checkoutRevision === store.revision) return [];

  if (store.panel === 'compare') {
    const suggestions = comparisonSuggestions(store.results);
    const detail = store.results[0] ? showFirstAvailableVariant(store.results[0]) : null;
    return detail ? [...suggestions, detail] : suggestions;
  }

  if (store.panel === 'browse' || store.panel === 'picks') {
    if (store.results.length === 2) return comparisonSuggestions(store.results);
    if (store.results.length === 1) {
      const suggestion = showSingleVariant(store.results[0]);
      return suggestion ? [suggestion] : [];
    }
    return [];
  }

  if (store.panel === 'detail' && store.selected) {
    const variants = availableVariants(store.selected);
    if (!store.variant) {
      if (variants.length > 1) return ['What colors are available?'];
      return variants.length === 1 ? [`Choose ${variants[0].color}`] : [];
    }

    const alternatives = variants.filter((variant) => variant.id !== store.variant);
    const suggestions: string[] = [];
    if (alternatives.length === 1) suggestions.push(`Switch to ${alternatives[0].color}`);
    if (variants.length > 1) suggestions.push('What colors are available?');
    suggestions.push('Put two of this color in my cart');
    return suggestions;
  }

  if (store.panel === 'cart' && store.lines.length) {
    const line = store.lines[0];
    const suggestions: string[] = [];
    if (line.quantity !== 2) suggestions.push(`Put two ${itemLabel(line)} in my cart`);
    if (line.quantity !== 1) suggestions.push(`Make ${itemLabel(line)} one pair`);
    if (!suggestions.length) suggestions.push('Preview the demo checkout');
    else suggestions.push('Preview the demo checkout');
    return suggestions;
  }

  return [];
}
