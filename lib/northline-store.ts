import { products, type StoreView } from './northline';

export const cookieName = 'northline';
export const lifetime = 3600;
export function newCart() {
  return {
    revision: 0, query: '', product: '', variant: '', quantities: new Map<string, number>(),
    expires: Date.now() + lifetime * 1000,
  };
}
type Cart = ReturnType<typeof newCart>;
// Next.js route bundles share one process in the local demo.
const host = globalThis as typeof globalThis & { northline?: Map<string, Cart> };
const carts = host.northline ??= new Map<string, Cart>();

export function cartFor(key?: string) {
  const cart = key && carts.get(key);
  return cart && cart.expires > Date.now() ? cart : undefined;
}
export function openCart() {
  for (const [key, cart] of carts) if (cart.expires <= Date.now()) carts.delete(key);
  if (carts.size >= 1000) return;
  const key = crypto.randomUUID();
  carts.set(key, newCart());
  return key;
}

const variants = products.flatMap(p => p.variants.map(v => ({
  ...v, price: p.price, name: p.name + ' · ' + v.color, product: p.id,
})));

export function view(cart: Cart): StoreView {
  const lines = variants.flatMap(({ id, name, price }) => {
    const quantity = cart.quantities.get(id);
    return quantity ? [{ id, name, price, quantity }] : [];
  });
  return {
    revision: cart.revision, query: cart.query,
    results: products.filter(p => [p.name, p.fit, p.feature, p.hours ? 'wireless' : 'wired']
      .join(' ').toLowerCase().includes(cart.query.toLowerCase())),
    selected: products.find(p => p.id === cart.product) ?? null, variant: cart.variant,
    lines, subtotal: lines.reduce((total, l) => total + l.price * l.quantity, 0),
  };
}

// No await between checking the revision and committing the operation.
// Replaying a successful write with its original revision is a conflict.
export function apply(cart: Cart, input: Record<string, unknown>): string | undefined {
  const { action, query, product, variant, quantity, revision } = input;
  if (action === 'read') return;
  if (String(cart.revision) !== String(revision)) return 'Store changed. Check the current selection and cart before retrying.';
  const item = variants.find(v => v.id === variant);
  if (action === 'search' && typeof query === 'string' && query.length <= 64) {
    cart.query = query.trim();
  } else if (action === 'select' && typeof product === 'string' && products.some(p => p.id === product)
    && typeof variant === 'string' && (!variant || item?.product === product)) {
    cart.product = product;
    cart.variant = variant;
  } else if (action === 'quantity' && item && /^[0-9]$/.test(String(quantity)) && ['number', 'string'].includes(typeof quantity)) {
    if (!cart.quantities.has(item.id) && cart.variant !== item.id) return 'Select the product and color first.';
    if (Number(quantity) && !item.available) return 'That color is sold out.';
    if (Number(quantity)) cart.quantities.set(item.id, Number(quantity));
    else cart.quantities.delete(item.id);
  } else return 'Invalid product, color or operation. Choose a quantity from 0 to 9.';
  cart.revision++;
}
