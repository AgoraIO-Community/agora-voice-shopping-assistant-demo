import { products, type StoreView } from './northline';

export const cookieName = 'northline';
export const lifetime = 3600;
export function newCart() {
  return {
    items: products, source: 'Northline' as StoreView['source'], panel: 'browse' as StoreView['panel'], picks: [] as string[], revision: 0, query: '', product: '', variant: '', quantities: new Map<string, number>(),
    expires: Date.now() + lifetime * 1000,
  };
}
type Cart = ReturnType<typeof newCart>;
// Next.js route bundles share one process in the local demo.
const host = globalThis as typeof globalThis & { northline?: Map<string, Cart> };
const carts = host.northline ??= new Map<string, Cart>();

export function cartFor(key?: string) {
  const cart = key && carts.get(key);
  return cart && cart.source && cart.expires > Date.now() ? cart : undefined;
}
export function openCart(items = products, source: StoreView['source'] = 'Northline') {
  for (const [key, cart] of carts) if (cart.expires <= Date.now()) carts.delete(key);
  if (carts.size >= 1000) return;
  const key = crypto.randomUUID();
  carts.set(key, { ...newCart(), items, source });
  return key;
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
    : cart.items.filter(p => {
      const text = [p.name,p.category,p.feature,...p.variants.map(v => v.color)].join(' ').toLowerCase();
      return terms.every(term => text.includes(term));
    });
  return {
    revision: cart.revision, query: cart.query, panel: cart.panel, results,
    source: cart.source,
    categories: [...new Set(cart.items.map(p => p.category))],
    selected, variant: cart.variant,
    lines, subtotal: lines.reduce((total, l) => total + Math.round(l.price * 100) * l.quantity, 0) / 100,
  };
}

// No await between checking the revision and committing the operation.
// Replaying a successful write with its original revision is a conflict.
export function apply(cart: Cart, input: Record<string, unknown>, voice = false): string | undefined {
  const { action, query, product, variant, quantity, revision } = input;
  if (action === 'read') return;
  if (String(cart.revision) !== String(revision)) return 'Store changed. Check the current selection and cart before retrying.';
  if (action === 'display' && typeof input.ids === 'string') {
    const ids = input.ids.split(',').map(id => id.trim());
    const limit = Number(input.maxUSD);
    if (!Number.isFinite(limit) || limit < 0) return 'Invalid budget.';
    const eligible = cart.items.filter(p => p.variants.some(v => v.available && (!limit || v.price <= limit)));
    if (ids.some(id => !eligible.some(p => p.id === id))) {
      return 'Unavailable or over budget. Retry with eligible IDs: ' + eligible.map(p => p.id).join(', ');
    }
    if (input.layout === 'detail') {
      if (ids.length !== 1) return 'Use compare or picks for multiple products.';
      const choice = variant === 'none' ? '' : variant;
      if (choice && !eligible.find(p => p.id === ids[0])?.variants.some(v =>
        v.id === choice && v.available && (!limit || v.price <= limit))) return 'Unavailable option.';
      return apply(cart, {action:'select', product:ids[0], variant:choice, revision});
    }
    return apply(cart, {action:'present', panel:input.layout, ids:input.ids, revision});
  }
  const item = options(cart).find(v => v.id === variant);
  if (action === 'search' && typeof query === 'string' && query.length <= 64) {
    cart.query = query.trim();
    cart.panel = 'browse';
    cart.picks = [];
    cart.product = cart.variant = '';
  } else if (action === 'cart') {
    cart.panel = 'cart';
  } else if (action === 'present' && (input.panel === 'compare' || input.panel === 'picks') && typeof input.ids === 'string') {
    const ids = input.ids.split(',').map(id => id.trim());
    if (ids.length > 3 || (input.panel === 'compare' && ids.length !== 2) || new Set(ids).size !== ids.length
      || ids.some(id => !cart.items.some(p => p.id === id))) return 'Choose two distinct IDs for comparison or one to three for recommendations.';
    cart.panel = input.panel;
    cart.picks = ids;
    cart.query = cart.product = cart.variant = '';
  } else if (action === 'select' && typeof product === 'string' && cart.items.some(p => p.id === product)
    && typeof variant === 'string' && (!variant || item?.product === product)) {
    cart.panel = 'detail';
    cart.product = product;
    cart.variant = variant;
  } else if (action === 'quantity' && item && /^[0-9]$/.test(String(quantity)) && ['number', 'string'].includes(typeof quantity)) {
    const shown = cart.panel === 'detail' ? cart.product === item.product
      : cart.panel !== 'cart' && view(cart).results.some(p => p.id === item.product);
    if (!cart.quantities.has(item.id) && cart.variant !== item.id && !(voice && shown)) return 'Select the product and color first.';
    if (Number(quantity) && !item.available) return 'That color is sold out.';
    cart.panel = 'cart';
    if (Number(quantity)) cart.quantities.set(item.id, Number(quantity));
    else cart.quantities.delete(item.id);
  } else return 'Invalid product, color or operation. Choose a quantity from 0 to 9.';
  cart.revision++;
}
