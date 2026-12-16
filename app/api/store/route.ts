import { NextRequest, NextResponse } from 'next/server';
import { apply, cartFor, cookieName, lifetime, openCart, view } from '@/lib/northline-store';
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
  const create = !voice && input.action === 'read' && !cartFor(key);
  if (create) key = openCart();
  const cart = cartFor(key);
  if (!cart || !key) return NextResponse.json({ error: 'Cart unavailable. Reload the page.' }, { status: create ? 503 : 410 });
  const error = apply(cart, input);
  if (voice && !error && input.action !== 'read') await publishShoppingEvent(voice.channel, { type: 'store.changed' });
  const response = NextResponse.json({ error, store: view(cart) }, { status: error && !voice ? 409 : 200 });
  if (create) response.cookies.set(cookieName, key, {
    httpOnly: true, sameSite: 'strict', secure: request.nextUrl.protocol === 'https:', path: '/', maxAge: lifetime,
  });
  return response;
}
