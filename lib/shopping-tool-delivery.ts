import { createHmac, timingSafeEqual } from 'node:crypto';
import { RtmTokenBuilder } from 'agora-token';
import { TOKEN_LIFETIME_SECONDS } from './agora';
import { SHOPPING_PUBLISHER, type ShoppingEvent, type StoreNotice } from './shopping-results';
import type { ToolEvent } from './tool-events';

export function shoppingToolOrigin(): string | undefined {
  const origin = process.env.SHOPPING_TOOL_ORIGIN || process.env.VERCEL_ENV === 'production' && process.env.VERCEL_PROJECT_PRODUCTION_URL &&
    'https://' + process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (!origin) return;
  const url = new URL(origin);
  if (url.protocol !== 'https:' || url.username || url.password || url.href !== url.origin + '/') {
    throw new Error('SHOPPING_TOOL_ORIGIN must be an HTTPS origin.');
  }
  return url.origin;
}

type Ticket<T> = { purpose: 'session' | 'search' | 'decision' | 'store'; expiresAt: number; data: T };

export function signShoppingTicket<T>(purpose: Ticket<T>['purpose'], data: T, secret: string): string {
  const body = Buffer.from(JSON.stringify({
    purpose, data, expiresAt: Date.now() + TOKEN_LIFETIME_SECONDS * 1000,
  })).toString('base64url');
  return body + '.' + createHmac('sha256', secret).update(body).digest('base64url');
}

export function readShoppingTicket<T>(ticket: string, purpose: Ticket<T>['purpose'], secret: string): T | null {
  const [body, signature, extra] = ticket.split('.');
  if (!body || !signature || extra !== undefined || body.length > 4096) return null;
  const received = Buffer.from(signature, 'base64url');
  const expected = createHmac('sha256', secret).update(body).digest();
  if (received.length !== expected.length || !timingSafeEqual(received, expected)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString()) as Ticket<T>;
    return parsed.purpose === purpose && parsed.expiresAt >= Date.now() ? parsed.data : null;
  } catch {
    return null;
  }
}

/**
 * A short search reference the LLM can copy exactly, such as US-USD-20000-Ab12Cd34Ef.
 * Long signed tokens were copied incorrectly by the LLM in real calls, so the detail tool failed.
 * The reference encodes only the market and budget; the signature binds it to the session.
 */
export function signSearchRef(market: { country: string; currency?: string }, maxPrice: number | undefined, session: string, secret: string): string {
  const fields = [market.country, market.currency ?? 'ANY', String(maxPrice ?? 0)];
  const signature = createHmac('sha256', secret).update(['search', session, ...fields].join('|')).digest('base64url').slice(0, 10);
  return [...fields, signature].join('-');
}

export function readSearchRef(ref: string, session: string, secret: string): { market: { country: string; currency?: string }; maxPrice?: number } | null {
  const match = ref.trim().match(/^([A-Z]{2})-([A-Z]{3})-(\d{1,12})-([\w-]{10})$/);
  if (!match) return null;
  const [, country, currency, max, signature] = match;
  const expected = signSearchRef({ country, currency: currency === 'ANY' ? undefined : currency }, Number(max) || undefined, session, secret).slice(-10);
  const received = Buffer.from(signature);
  if (received.length !== expected.length || !timingSafeEqual(received, Buffer.from(expected))) return null;
  return { market: currency === 'ANY' ? { country } : { country, currency }, maxPrice: Number(max) || undefined };
}

export async function publishShoppingEvent(channel: string, event: ShoppingEvent | ToolEvent | StoreNotice | { type: 'store.changed' }): Promise<boolean> {
  const appId = process.env.NEXT_PUBLIC_AGORA_APP_ID;
  const appCertificate = process.env.NEXT_AGORA_APP_CERTIFICATE;
  if (!appId || !appCertificate) return false;
  const endpoint = 'https://api.agora.io/rtm/v2/publish/' + encodeURIComponent(appId) +
    '/userId/' + SHOPPING_PUBLISHER + '/channelType/message/channel/' + encodeURIComponent(channel);
  try {
    const token = RtmTokenBuilder.buildToken(appId, appCertificate, SHOPPING_PUBLISHER, 60);
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { Authorization: 'agora token=' + token, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(event),
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(2000),
    });
    const result: { error?: boolean; errorCode?: number } = await response.json();
    return response.ok && result.error !== true && (result.errorCode === undefined || result.errorCode === 200);
  } catch {
    return false;
  }
}
