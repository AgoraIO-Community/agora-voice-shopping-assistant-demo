import { catalog } from '@/lib/storefront-source';
import { NextRequest, NextResponse } from 'next/server';
import { apply, cookieName, lifetime, newCart, revisionConflict, view, type Cart } from '@/lib/northline-store';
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
      error = apply(cart, input, Boolean(voice));
      if (!error && !await saveCart(key, cart)) {
        error = revisionConflict;
        cart = await cartFor(key);
      }
    }
  } catch {
    return NextResponse.json({ error: 'Cart storage unavailable. Please retry.' }, { status: 503 });
  }
  if (!cart || !key) return NextResponse.json({ error: 'Cart unavailable. Reload the page.' }, { status: 410 });
  const store = view(cart);
  if (voice && !error && input.action !== 'read') await publishShoppingEvent(voice.channel, { type: 'store.changed' });
  if (voice) {
    const {revision, panel, selected, variant, lines, subtotal, results} = store;
    return NextResponse.json({ error, store: {
      revision, panel, selected: selected?.id, variant, lines:lines.map(({id,name,price,quantity})=>({id,name,price,quantity})), subtotal,
      results: results.map(p => p.id),
      catalog: input.action === 'read' ? cart.items.map(({id,name,category,feature,variants}) =>
        ({id,name,category,feature,variants: variants.filter(v => v.available).map(({id,color,price})=>({id,color,price}))})) : undefined,
    } });
  }
  const response = NextResponse.json({ error, store }, { status: error ? 409 : 200 });
  if (create) response.cookies.set(cookieName, key, {
    httpOnly: true, sameSite: 'strict', secure: request.nextUrl.protocol === 'https:', path: '/', maxAge: lifetime,
  });
  return response;
}
