import type { Product } from './northline';

export type OpenOptions = { product: Product; revision: number };

// Compare complete catalog labels locally. No synonyms, color inference or
// interpretation of cart intent. Reject overlapping and ambiguous labels.
export function mentionedVariant(product: Product, text: string) {
  const normalize = (value: string) => value.normalize('NFKC').toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const utterance = ' ' + normalize(text) + ' ';
  const matches = product.variants.filter(option => {
    const label = normalize(option.color);
    return label && utterance.includes(' ' + label + ' ');
  });
  return matches.length === 1 && matches[0].available ? matches[0].id : undefined;
}

export function optionReporter(channel: string, current: () => OpenOptions | null) {
  let last = -1;
  let pending: { turn: number; revision: number } | undefined;
  function send(turn: number, revision: number, variant: string) {
    void fetch('/api/store/option', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Northline': 'browser' },
      body: JSON.stringify({ channel, turn, revision, variant }), keepalive: true,
    }).catch(() => { /* The normal selection requirement remains in force. */ });
  }
  function close() {
    if (pending) send(pending.turn, pending.revision, '');
    pending = undefined;
  }
  return {
    close,
    observe(turn: number, text: string) {
      if (turn <= last) return;
      last = turn;
      close();
      const detail = current();
      if (!detail) return;
      const variant = mentionedVariant(detail.product, text);
      if (!variant) return;
      pending = { turn, revision: detail.revision };
      send(turn, detail.revision, variant);
    },
  };
}
