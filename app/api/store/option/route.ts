import { NextRequest, NextResponse } from 'next/server';
import { cartFor, saveCart } from '@/lib/cart-storage';
import { cookieName, optionProduct } from '@/lib/northline-store';

// This browser-only signal names an option. It cannot select it or edit a cart.
export async function POST(request: NextRequest) {
  const key = request.cookies.get(cookieName)?.value;
  const reply = (status: number) => NextResponse.json({ accepted: status === 200 }, { status });
  if (!key || request.headers.has('authorization') || request.headers.get('x-northline') !== 'browser') return reply(401);
  const { channel, turn, variant, revision } = await request.json().catch(() => null) ?? {};
  if (typeof channel !== 'string' || !channel || channel.length > 128 || !Number.isSafeInteger(turn) || turn < 0
    || typeof variant !== 'string' || !Number.isSafeInteger(revision)) return reply(400);
  try {
    const cart = await cartFor(key);
    if (!cart) return reply(410);
    // A successful cart write already discarded the old signal.
    if (!variant && revision < cart.revision) return reply(200);
    const product = optionProduct(cart, channel);
    if (revision !== cart.revision || !product) return reply(409);
    const previous = cart.mention;
    if (previous?.channel === channel && (turn < previous.turn || (turn === previous.turn && variant))) return reply(409);
    if (variant) {
      const item = cart.items.find(p => p.id === product);
      if (!item?.variants.some(v => v.id === variant && v.available)) return reply(409);
    } else if (!previous || previous.channel !== channel || previous.turn !== turn) return reply(409);
    cart.mention = { channel, turn, variant, expires: Date.now() + 12000 };
    return reply(await saveCart(key, cart, true) ? 200 : 409);
  } catch {
    return reply(503);
  }
}
