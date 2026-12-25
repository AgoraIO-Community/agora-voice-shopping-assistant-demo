import { catalog } from '@/lib/storefront-source';
import { NextRequest, NextResponse } from 'next/server';
import { apply, cookieName, lifetime, newCart, quantityNotice, revisionConflict, selectionRequired, view, type Cart } from '@/lib/northline-store';
import { cartFor, openCart, saveCart } from '@/lib/cart-storage';
import { publishShoppingEvent, readShoppingTicket } from '@/lib/shopping-tool-delivery';

export async function POST(request: NextRequest) {
  const authorization = request.headers.get('authorization');
  const secret = process.env.NEXT_AGORA_APP_CERTIFICATE;
  const voice = authorization && secret
    ? readShoppingTicket<{ key: string; channel: string }>(authorization.replace(/^Bearer /, ''), 'store', secret)
    : null;
  if (authorization ? !voice : request.headers.get('x-northline') !== 'browser') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const input = await request.json().catch(() => null);
  if (!input || typeof input.action !== 'string') return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  let key = voice?.key ?? request.cookies.get(cookieName)?.value;
  let cart: Cart | undefined;
  let create = false;
  let error: string | undefined;
  try {
    cart = await cartFor(key);
    if (!cart && !voice && input.action === 'read') {
      const items = await catalog().catch(() => null);
      if (!items?.length) return NextResponse.json({ error: 'Check Shopify settings and published USD products.' }, { status: 503 });
      cart = newCart();
      cart.items = items;
      if (process.env.SHOPIFY_STORE_DOMAIN?.trim()) cart.source = 'Shopify';
      key = await openCart(cart);
      create = true;
    }
    if (cart && key && input.action !== 'read') {
      const previous = cart.revision;
      if (voice && input.action === 'search') input.channel = voice.channel;
      if (voice && input.action === 'display' && input.layout !== 'detail' && cart.search && cart.search.channel !== voice.channel) {
        error = 'Start a new search for this session.';
      } else {
        error = apply(cart, input, Boolean(voice), voice?.channel);
      }
      if (!error && cart.revision !== previous && !await saveCart(key, cart)) {
        error = revisionConflict;
        cart = await cartFor(key);
      }
    }
  } catch {
    return NextResponse.json({ error: 'Cart storage unavailable. Please retry.' }, { status: 503 });
  }
  if (!cart || !key) return NextResponse.json({ error: request.headers.get('x-recipe-frame') === '1' ? 'Cart unavailable. Open the demo in a new tab to allow browser storage.' : 'Cart unavailable. Reload the page.' }, { status: 410 });
  const store = view(cart);
  if (voice) {
    const reason = error && input.action === 'quantity' ? quantityNotice(error) : undefined;
    if (reason) {
      const notified = await publishShoppingEvent(voice.channel, { type: 'store.notice', reason, revision: store.revision });
      if (process.env.VERCEL) console.warn('Voice cart update rejected', { reason, notified });
    } else if (!error && input.action !== 'read') {
      await publishShoppingEvent(voice.channel, { type: 'store.changed' });
    }
    const { revision, checkoutRevision, panel, selected, variant, lines, subtotal, results } = store;
    // A turn can start with search or display. Return the facts needed to
    // describe the actual panel even when the model skipped ReadStore.
    const catalogScope = input.action === 'read' || (panel === 'browse' && !results.length) ? 'all'
      : panel === 'detail' ? 'detail' : panel === 'cart' ? 'none' : 'results';
    const items = catalogScope === 'all' ? cart.items
      : catalogScope === 'detail' && selected ? [selected]
      : catalogScope === 'none' ? [] : results;
    // Only expose a new line as a quantity target after a successful selection.
    const selectedVariant = cart.needsChoice ? '' : variant;
    const quantityTargets = new Set(lines.map(line => line.id));
    if (selectedVariant) quantityTargets.add(selectedVariant);
    const recovery = !error ? undefined : error === revisionConflict ? 'refresh'
      : reason === 'matched' ? 'report_cart'
      : error === selectionRequired ? 'resolve_selection'
      : input.layout === 'picks' || input.action === 'search' || (input.layout === 'compare' && !cart.search?.ids.length) ? 'search'
      : input.layout === 'compare' ? 'correct_ids' : 'ask_user';
    return NextResponse.json({ success: !error, error, recovery,
      ...(input.action === 'checkout' && !error && { message: 'Demo review only. Say the subtotal and that no payment or order was made. Never offer to finalize an order.' }),
      store: {
        searchId: cart.search?.id ?? 0,
        revision, checkoutRevision, panel, selected: selected?.id,
        needsChoice: Boolean(cart.needsChoice), variant: selectedVariant, quantityTargets: [...quantityTargets],
        lines: lines.map(({ id, name, price, quantity }) => ({ variantId: id, name, price, quantity })), subtotal,
        results: results.map(p => p.id),
        catalogScope, catalog: items.map(({ id, name, category, feature, variants }) => ({
          productId: id, name, category, feature,
          variants: variants.filter(v => v.available).map(({ id, color, price }) => ({ variantId: id, color, price })),
        })),
      },
    });
  }
  const response = NextResponse.json({ error, store }, { status: error ? 409 : 200 });
  const framed = request.nextUrl.protocol === 'https:' && request.headers.get('x-recipe-frame') === '1';
  if (create) response.cookies.set(cookieName, key, {
    httpOnly: true, sameSite: framed ? 'none' : 'strict', partitioned: framed, secure: request.nextUrl.protocol === 'https:', path: '/', maxAge: lifetime,
  });
  return response;
}
