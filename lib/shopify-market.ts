import type { CatalogMarket, CatalogMoney } from '@/types/shopify';

const currencies = new Set(Intl.supportedValuesOf('currency'));

export class CatalogError extends Error {
  constructor(public status: number, message: string, public retryAfter?: number) { super(message); }
}

export const marketProperties = {
  country: { type: 'string', pattern: '^[A-Z]{2}$', description: 'Delivery country as an ISO 3166-1 alpha-2 code. Use US until the buyer names a different delivery country.' },
  currency: { type: 'string', enum: [...currencies], description: 'ISO 4217 currency. Include it in the shopping market when requested or when needed to apply a budget.' },
};

export function validateMarket(country: string, currency: string): Required<CatalogMarket> {
  validateDeliveryCountry(country);
  if (!currencies.has(currency)) throw new CatalogError(400, 'Specify a recognized three-letter currency code.');
  return { country, currency };
}

export function validateDeliveryCountry(country: unknown): asserts country is string {
  if (typeof country !== 'string' || !/^[A-Z]{2}$/.test(country)) {
    throw new CatalogError(400, 'Specify a two-letter delivery country code.');
  }
}

export function currencyDigits(currency: string): number {
  return new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits!;
}

export function formatCatalogPrice({ amount, currency }: CatalogMoney): string {
  return new Intl.NumberFormat('en', { style: 'currency', currency, currencyDisplay: 'code' })
    .format(amount / 10 ** currencyDigits(currency));
}

export function budgetInMinorUnits(budget: number | undefined, currency: string): number | undefined {
  if (budget === undefined) return undefined;
  const scaled = budget * 10 ** currencyDigits(currency);
  const amount = Math.round(scaled);
  if (!Number.isFinite(budget) || budget <= 0 || !Number.isSafeInteger(amount) || amount <= 0 || Math.abs(scaled - amount) > 1e-7) {
    throw new CatalogError(400, 'Enter a positive budget within the currency precision and safe integer range.');
  }
  return amount;
}

// Keep the hosted Agent's conversion instructions aligned with diagnostic conversions.
export const currencyUnitGuidance = [0, 3, 4].map(digits => {
  const codes = [...currencies].filter(currency => currencyDigits(currency) === digits);
  return codes.length ? `${digits}-decimal currencies: ${codes.join(', ')}.` : '';
}).filter(Boolean).join(' ') + ' Other listed currencies use 2 decimal places. Multiply a budget by 10 to that decimal power; divide returned minor-unit prices by the same factor.';
