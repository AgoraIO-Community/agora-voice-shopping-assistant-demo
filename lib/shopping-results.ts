import type { CatalogMarket, CatalogMoney } from '@/types/shopify';

export const SHOPPING_PUBLISHER = 'voice-shopping-catalog';

export const storeNoticeText = {
  selection: 'Cart unchanged. Choose an option first, then tap Add to cart.',
  refresh: 'Your cart changed. Check the current quantity before trying again.',
  matched: 'Your cart already has that quantity.',
  soldOut: 'That option is sold out. Choose another available option.',
  budget: 'This option exceeds your budget. Your cart hasn’t changed.',
  unchanged: 'Cart unchanged. Check the item and choose a quantity from 0 to 9.',
};

export type StoreNotice = { type: 'store.notice'; reason: keyof typeof storeNoticeText; revision: number };

export function isStoreNotice(value: unknown): value is StoreNotice {
  const notice = value as StoreNotice | null;
  return notice?.type === 'store.notice' && typeof notice.reason === 'string'
    && Object.hasOwn(storeNoticeText, notice.reason) && Number.isSafeInteger(notice.revision) && notice.revision >= 0;
}

export type ShoppingOffer = {
  id: string;
  title: string;
  variant: string;
  merchant: string;
  price: CatalogMoney;
  productUrl: string | null;
  options: { name: string; label: string }[];
};

type SearchVersion = { id: string; startedAt: number };
export type ShoppingResult = {
  type: 'shopping.result';
  search: SearchVersion;
  lookupAt: number;
  checkedAt: number;
  market: CatalogMarket;
  offers: [ShoppingOffer] | [ShoppingOffer, ShoppingOffer];
};
export type ShoppingEvent =
  | { type: 'shopping.search'; search: SearchVersion }
  | { type: 'shopping.notice'; search: SearchVersion; lookupAt: number; message: string }
  | ShoppingResult;

export function merchantUrl(value: string): string | null {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

export function isShoppingEvent(value: unknown): value is ShoppingEvent {
  const event = value as ShoppingEvent | null;
  if (!event?.search || typeof event.search.id !== 'string' || !Number.isSafeInteger(event.search.startedAt)) return false;
  if (event.type === 'shopping.search') return true;
  if (event.type === 'shopping.notice') {
    return Number.isSafeInteger(event.lookupAt) && typeof event.message === 'string';
  }
  return event.type === 'shopping.result' && Number.isSafeInteger(event.lookupAt) && Number.isSafeInteger(event.checkedAt) &&
    /^[A-Z]{2}$/.test(event.market?.country) &&
    (event.market.currency === undefined || /^[A-Z]{3}$/.test(event.market.currency)) &&
    Array.isArray(event.offers) && event.offers.length >= 1 && event.offers.length <= 2 &&
    event.offers.every(offer => offer && typeof offer.id === 'string' && typeof offer.title === 'string' &&
      typeof offer.variant === 'string' && typeof offer.merchant === 'string' && offer.price && /^[A-Z]{3}$/.test(offer.price.currency) &&
      (event.market.currency === undefined || offer.price.currency === event.market.currency) &&
      Number.isSafeInteger(offer.price.amount) && offer.price.amount >= 0 &&
      (offer.productUrl === null || typeof offer.productUrl === 'string' && merchantUrl(offer.productUrl) !== null) &&
      Array.isArray(offer.options) && offer.options.every(option => option && typeof option.name === 'string' && typeof option.label === 'string'));
}

export function updateShoppingEvents(events: ShoppingEvent[], next: ShoppingEvent): ShoppingEvent[] {
  const latest = events.at(-1);
  if (!latest) return [next];

  const bySearch = next.search.startedAt - latest.search.startedAt || next.search.id.localeCompare(latest.search.id);
  if (bySearch < 0) return events;
  if (bySearch === 0 && (next.type === 'shopping.search' ||
      (latest.type !== 'shopping.search' && next.lookupAt <= latest.lookupAt))) {
    return events;
  }

  // Keep completed results in the transcript. Only the current status is temporary.
  return latest.type === 'shopping.result' ? [...events, next] : [...events.slice(0, -1), next];
}
