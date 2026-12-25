import { products, type StoreView } from './northline';
import type { StoreNotice } from './shopping-results';

export const cookieName = 'northline';
export const lifetime = 3600;
export function newCart() {
  return {
    items: products, source: 'Northline' as StoreView['source'], panel: 'browse' as StoreView['panel'], picks: [] as string[], revision: 0, query: '', product: '', variant: '', quantities: new Map<string, number>(),
    checkoutRevision: null as number | null, needsChoice: false,
    reviewedCart: undefined as { channel: string; revision: number } | undefined,
    detailLimit: 0,
    mention: undefined as { channel: string; turn: number; variant: string; expires: number } | undefined,
    mentionVersion: 0,
    search: undefined as { id: number; ids: string[]; limit: number; category: string; channel: string } | undefined,
    expires: Date.now() + lifetime * 1000,
  };
}
export type Cart = ReturnType<typeof newCart>;
export const selectionRequired = 'No option selected. Use DisplayProducts detail for the exact option the shopper named. Otherwise ask which option and wait.';
const optionMismatch = 'Option not selected. Ask which product or option only if unclear. For an explicit choice use DisplayProducts detail first. Do not repeat a confirmation.';
const quantityMatched = 'Quantity already matches. Report the current cart without retrying.';
const soldOut = 'That color is sold out.';
const overBudget = 'Over budget. Ask before changing the limit.';
export const revisionConflict = 'Store changed. Check the current selection and cart before retrying.';

export function quantityNotice(error: string): StoreNotice['reason'] {
  switch (error) {
    case selectionRequired:
    case optionMismatch: return 'selection';
    case revisionConflict: return 'refresh';
    case quantityMatched: return 'matched';
    case soldOut: return 'soldOut';
    case overBudget: return 'budget';
    default: return 'unchanged';
  }
}

export function optionProduct(cart: Cart, channel: string) {
  if (cart.variant) return;
  if (cart.panel === 'detail') return cart.product;
  if (cart.panel === 'browse' && cart.search?.channel === channel && cart.search.ids.length === 1) {
    return cart.search.ids[0];
  }
}

function options(cart: Cart) {
  return cart.items.flatMap(p => p.variants.map(v => ({
    ...v, photo: v.photo || p.photo, name: p.name + ' · ' + v.color, product: p.id,
  })));
}

export function view(cart: Cart): StoreView {
  const lines = options(cart).flatMap(({ id, name, price, product, photo }) => {
    const quantity = cart.quantities.get(id);
    return quantity ? [{ id, name, price, quantity, product, photo }] : [];
  });
  const terms = cart.query.toLowerCase().split(/\s+/).map(word => word.replace(/s$/, ''));
  const selected = cart.items.find(p => p.id === cart.product) ?? null;
  const results = cart.picks.length ? cart.picks.flatMap(id => cart.items.filter(p => p.id === id))
    : cart.search ? cart.items.filter(p => cart.search!.ids.includes(p.id)) : cart.items.filter(p => {
      const text = [p.name,p.category,p.feature,...p.variants.map(v => v.color)].join(' ').toLowerCase();
      return terms.every(term => text.includes(term));
    });
  return {
    revision: cart.revision, query: cart.query, panel: cart.panel, results,
    source: cart.source, checkoutRevision: cart.checkoutRevision ?? null,
    categories: [...new Set(cart.items.map(p => p.category))],
    selected, variant: cart.variant,
    lines, subtotal: lines.reduce((total, l) => total + Math.round(l.price * 100) * l.quantity, 0) / 100,
  };
}

// Resolve IDs against this cart's snapshot. A variant in ids can identify its
// parent, but cannot authorize selecting a finish or bypass its price/stock.
function display(cart: Cart, { layout, ids, variant, maxUSD, searchId }: Record<string, unknown>) {
  if (typeof ids !== 'string' || (layout !== 'detail' && layout !== 'compare' && layout !== 'picks')) {
    return 'Use productId values with compare, picks or detail.';
  }
  const limit = typeof maxUSD === 'string' && maxUSD.trim() ? Number(maxUSD) : maxUSD;
  if (typeof limit !== 'number' || !Number.isFinite(limit) || limit < 0) return 'Invalid budget.';
  const scoped = layout === 'picks' || (layout === 'compare' && (cart.search || Number(searchId)));
  if (scoped && (!cart.search?.id || (searchId !== cart.search.id && searchId !== String(cart.search.id)))) {
    return 'SearchStore first for the current request, then use the returned searchId.';
  }
  const withinBudget = (price: number) => (!limit || price <= limit)
    && (!scoped || !cart.search?.limit || price <= cart.search.limit);
  let choice = variant === 'none' ? '' : variant;
  if (typeof choice !== 'string' || (choice && layout !== 'detail')) {
    return 'Only detail accepts a variantId. Otherwise use an empty variant.';
  }

  const requested = ids.split(',').map(id => id.trim());
  if (layout === 'detail' && requested.length !== 1) return 'Use one productId for detail.';
  const productIds = new Set<string>();
  for (const id of requested) {
    const product = cart.items.find(p => p.id === id)
      ?? cart.items.find(p => p.variants.some(v => v.id === id));
    if (!product) return 'Unknown product ID. Copy productId from ReadStore and retry with the same budget.';
    // A generic request for the same detail must not silently reset a manual choice.
    if (layout === 'detail' && !choice && product.id === cart.product) choice = cart.variant;
    const alias = product.id !== id;
    if (alias && choice && choice !== id) return 'Conflicting options. Ask which option the shopper wants.';
    const optionId = choice || (alias ? id : '');
    const options = optionId ? product.variants.filter(v => v.id === optionId) : product.variants;
    if (!options.length) return 'Unknown variantId for this product. Ask which listed option the shopper wants.';
    if (!options.some(v => v.available)) return 'That option is sold out. Ask before substituting.';
    if (!options.some(v => v.available && withinBudget(v.price))) {
      return 'Over budget for ' + product.id + '. Choose an eligible productId within the same budget.';
    }
    if (scoped && !cart.search?.ids.includes(product.id)) return 'Outside the current search. Choose from its results.';
    productIds.add(product.id);
  }
  const revision = cart.revision;
  if (layout === 'detail') {
    const product = [...productIds][0];
    const searchLimit = cart.search?.ids.includes(product) ? cart.search.limit : 0;
    const error = apply(cart, { action: 'select', product, variant: choice, revision });
    if (!error) cart.detailLimit = searchLimit && limit ? Math.min(searchLimit, limit) : searchLimit || limit;
    return error;
  }
  return apply(cart, { action: 'present', panel: layout, ids: [...productIds].join(','), revision });
}

// Work on one request snapshot. The storage layer checks the revision again at commit.
export function apply(cart: Cart, input: Record<string, unknown>, voice = false, channel?: string): string | undefined {
  const { action, query, product, variant, quantity, revision } = input;
  if (action === 'read') return;
  // Opening a summary from the visible cart only changes presentation.
  // The same session can still edit those exact lines with the cart version
  // it just reviewed. Every actual write still commits against cart.revision.
  const matches = (value: number) => revision === value || revision === String(value);
  const onReviewedCart = voice && channel && action === 'quantity' && typeof variant === 'string'
    && cart.quantities.has(variant) && cart.checkoutRevision === cart.revision
    && cart.reviewedCart?.channel === channel && matches(cart.reviewedCart.revision);
  if (!matches(cart.revision) && !onReviewedCart) return revisionConflict;
  if (voice && (action === 'select' || action === 'present')) return 'Use DisplayProducts to select or show products.';
  if (action === 'display') {
    const error = display(cart, input);
    // Browsing the same detail can retain a manual swatch on screen. An
    // unresolved voice request must not reuse that choice to increase a line.
    if (!error && voice && input.layout === 'detail' && (!variant || variant === 'none')) {
      cart.needsChoice = true;
    }
    return error;
  }
  const reviewing = voice && channel && action === 'checkout' && cart.panel === 'cart' && cart.checkoutRevision == null
    ? { channel, revision: cart.revision } : undefined;
  const item = options(cart).find(v => v.id === variant);
  if (action === 'search' && typeof query === 'string' && query.length <= 64) {
    const limit = voice ? input.maxUSD ?? 0 : 0;
    const cap = typeof limit === 'string' && limit.trim() ? Number(limit) : limit;
    if (typeof cap !== 'number' || !Number.isFinite(cap) || cap < 0) return 'Invalid budget.';
    cart.search = undefined;
    cart.query = query.trim();
    cart.panel = 'browse';
    cart.picks = [];
    cart.product = cart.variant = '';
    if (voice) {
      // The model may supply a broader taxonomy than this store. A guessed
      // category must not discard a valid product keyword.
      const hint = String(input.category || '').trim().toLowerCase();
      const category = cart.items.find(p => p.category.toLowerCase() === hint)?.category.toLowerCase() ?? '';
      if (!category && hint && !cart.query) cart.query = hint;
      const ids = view(cart).results.filter(p => (!category || p.category.toLowerCase() === category)
        && p.variants.some(v => v.available && (!cap || v.price <= cap))).map(p => p.id);
      cart.search = { id: cart.revision + 1, ids, limit: cap, category, channel: String(input.channel) };
    }
  } else if (action === 'cart' || action === 'checkout') {
    // A repeated voice lookup should not invalidate the displayed cart.
    if (voice && action === 'cart' && cart.panel === 'cart' && cart.checkoutRevision == null) return;
    if (action === 'checkout' && !cart.quantities.size) return 'The cart is empty. Add an item before reviewing demo checkout.';
    cart.panel = 'cart';
  } else if (action === 'present' && (input.panel === 'compare' || input.panel === 'picks') && typeof input.ids === 'string') {
    const ids = input.ids.split(',').map(id => id.trim());
    if (ids.length > 3 || (input.panel === 'compare' && ids.length !== 2) || new Set(ids).size !== ids.length
      || ids.some(id => !cart.items.some(p => p.id === id))) return 'Use two distinct productId values for compare or one to three for picks. Colors of one product count once.';
    cart.panel = input.panel;
    cart.picks = ids;
    cart.query = cart.product = cart.variant = '';
  } else if (action === 'select' && typeof product === 'string' && cart.items.some(p => p.id === product)
    && typeof variant === 'string' && (!variant || item?.product === product)) {
    if (item && !item.available) return soldOut;
    cart.detailLimit = 0;
    cart.panel = 'detail';
    cart.product = product;
    cart.variant = variant;
  } else if (action === 'quantity' && item && /^[0-9]$/.test(String(quantity)) && ['number', 'string'].includes(typeof quantity)) {
    const current = cart.quantities.get(item.id) ?? 0;
    const next = Number(quantity);
    const unresolved = voice && cart.needsChoice && cart.product === item.product;
    const mismatch = cart.variant !== item.id && (!current || cart.panel === 'detail');
    // A signed add and a unique, independently observed option on the open
    // detail can perform selection and addition in one revision. A tool
    // argument alone cannot supply that observation or replace a swatch.
    const mention = cart.mention;
    const combined = voice && !current && next > 0 && channel && mention?.channel === channel
      && optionProduct(cart, channel) === item.product && mention.variant === item.id && mention.expires > Date.now();
    if (next > current && (unresolved || mismatch) && !combined) {
      if (!voice) return 'Please select the product and option first.';
      if (!cart.variant && cart.panel === 'detail' && cart.product === item.product) return selectionRequired;
      return optionMismatch;
    }
    if (!current && !next) return 'That option is not in the cart.';
    if (voice && current === next) return quantityMatched;
    if (next && !item.available) return soldOut;
    if (combined) {
      const limit = cart.panel === 'browse' ? cart.search?.limit : cart.detailLimit;
      if (limit && item.price > limit) return overBudget;
      cart.product = item.product;
      cart.search = undefined;
      cart.variant = item.id;
      cart.needsChoice = false;
    }
    cart.panel = 'cart';
    if (next) cart.quantities.set(item.id, next);
    else cart.quantities.delete(item.id);
  } else return 'Invalid product, color or operation. Choose a quantity from 0 to 9.';
  if (action === 'select') cart.search = undefined;
  if (action === 'select' || action === 'search' || action === 'present') cart.needsChoice = false;
  cart.mention = undefined;
  cart.revision++;
  cart.checkoutRevision = action === 'checkout' ? cart.revision : null;
  cart.reviewedCart = reviewing;
}
