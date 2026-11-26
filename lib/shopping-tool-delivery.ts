import { createHmac, timingSafeEqual } from 'node:crypto';
import { RtmTokenBuilder } from 'agora-token';
import { TOKEN_LIFETIME_SECONDS } from './agora';
import { SHOPPING_PUBLISHER, type ShoppingEvent } from './shopping-results';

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

type Ticket<T> = { purpose: 'session' | 'search'; expiresAt: number; data: T };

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

export async function publishShoppingEvent(channel: string, event: ShoppingEvent): Promise<boolean> {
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
