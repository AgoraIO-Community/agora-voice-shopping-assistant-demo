import { randomUUID } from 'node:crypto';
import { getShopifyOffer, searchShopifyCatalogWithLimit } from '@/lib/shopify-catalog';
import { CatalogError, formatCatalogPrice, validateDeliveryCountry, validateMarket } from '@/lib/shopify-market';
import { publishShoppingEvent, readSearchRef, readShoppingTicket, signSearchRef } from '@/lib/shopping-tool-delivery';
import type { ShoppingOffer, ShoppingResult } from '@/lib/shopping-results';
import { traceToolCall, type TracedOutcome } from '@/lib/tool-trace';
import type { CatalogMarket, CatalogProduct } from '@/types/shopify';

type Search = {
  session: string;
  version: ShoppingResult['search'];
  market: CatalogMarket;
  maxPrice?: number;
};
type Selection = { productId: string; variantId: string };
type VerifiedOffer = Awaited<ReturnType<typeof getShopifyOffer>>;

const productIdPattern = /^gid:\/\/shopify\/(?:p|Product)\/[A-Za-z0-9_-]+$/;
const variantIdPattern = /^gid:\/\/shopify\/(?:ProductVariant|p)\/[A-Za-z0-9_-]+$/;

function reply(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

function spokenOffer(offer: ShoppingOffer, productId: string) {
  return {
    productId,
    variantId: offer.id,
    title: offer.title,
    variant: offer.variant,
    merchant: offer.merchant,
    price: formatCatalogPrice(offer.price),
    options: offer.options,
    merchantLinkAvailable: !!offer.productUrl,
  };
}

type ShownOffer = VerifiedOffer & { productId: string };

async function showOffers(channel: string, search: Search, lookupAt: number, details: ShownOffer[]) {
  const perItemPriceLimit = search.maxPrice !== undefined && search.market.currency
    ? formatCatalogPrice({ amount: search.maxPrice, currency: search.market.currency })
    : null;
  if (!details.length) {
    const message = 'No matching offers could be verified. Try refining your search.';
    await publishShoppingEvent(channel, { type: 'shopping.notice', search: search.version, lookupAt, message });
    return { offers: [], published: false, message, perItemPriceLimit };
  }
  const offers = details.map(({ offer }) => offer) as ShoppingResult['offers'];
  const result: ShoppingResult = {
    type: 'shopping.result', search: search.version, lookupAt, checkedAt: Date.now(), market: search.market, offers,
  };
  const published = await publishShoppingEvent(channel, result);
  return { offers: details.map(({ offer, productId }) => spokenOffer(offer, productId)), published, perItemPriceLimit };
}

function candidatesFromSearch(products: CatalogProduct[], market: CatalogMarket, maxPrice?: number) {
  return products.flatMap(product => {
    const eligible = product.variants.filter(variant => variant.available === true &&
      variant.price && (market.currency === undefined || variant.price.currency === market.currency) &&
      (maxPrice === undefined || variant.price.amount <= maxPrice));
    const variant = eligible.find(item => item.productUrl) ?? eligible[0];
    return variant ? [{
      productId: product.id,
      variantId: variant.id,
      title: product.title,
    }] : [];
  });
}

const TOOL_SOURCE = 'app/api/catalog/voice/route.ts';

function marketLabel(market: CatalogMarket) {
  return market.currency ? market.country + ' · ' + market.currency : market.country + ' · any currency';
}

function shownSummary(count: number, market: CatalogMarket) {
  return count ? count + (count === 1 ? ' verified offer shown' : ' verified offers shown') + ' · ' + marketLabel(market)
    : 'No matching offers could be verified';
}

function displayArgs(input: Record<string, unknown>) {
  const { action: _action, tool: _tool, ...args } = input;
  return args;
}

export async function POST(request: Request) {
  const secret = process.env.NEXT_AGORA_APP_CERTIFICATE;
  const ticket = request.headers.get('authorization')?.match(/^Bearer ([\w.-]+)$/)?.[1];
  const session = secret && ticket && readShoppingTicket<{ channel: string; id: string }>(ticket, 'session', secret);
  if (!session || !secret) return reply({ error: 'Invalid shopping tool session.' }, 401);

  const input = await request.json().catch(() => null);
  if (!input || typeof input !== 'object') return reply({ error: 'Invalid shopping tool request.' }, 400);

  const details = input.action === 'details';
  const outcome = await traceToolCall(session.channel, {
    name: typeof input.tool === 'string' ? input.tool : details ? 'GetShopifyProduct' : 'SearchShopifyProducts',
    title: details ? 'Check Shopify offers' : 'Search Shopify Catalog',
    source: TOOL_SOURCE,
    args: displayArgs(input),
  }, () => runCatalogTool(input, session, secret));
  return reply(outcome.body);
}

async function runCatalogTool(
  input: Record<string, unknown>,
  session: { channel: string; id: string },
  secret: string,
): Promise<TracedOutcome> {
  let activeSearch: Search | undefined;
  const lookupAt = Date.now();
  try {
    if (input.action === 'search') {
      const query = typeof input.query === 'string' ? input.query.trim() : '';
      if (!query || query.length > 180) throw new CatalogError(400, 'Enter a product search between 1 and 180 characters.');
      const rawMax = input.maxPrice ?? (input.price as { max?: unknown } | undefined)?.max;
      const maxPrice = rawMax === 0 || rawMax === undefined ? undefined : rawMax;
      if (maxPrice !== undefined && (typeof maxPrice !== 'number' || !Number.isSafeInteger(maxPrice) || maxPrice <= 0)) {
        throw new CatalogError(400, 'Use a positive budget in currency minor units.');
      }
      const country = input.country ?? 'US';
      validateDeliveryCountry(country);
      const requestedCurrency = input.currency === 'ANY' || input.currency === undefined ? undefined : input.currency;
      if (requestedCurrency !== undefined && typeof requestedCurrency !== 'string') throw new CatalogError(400, 'Use an ISO 4217 currency code.');
      const currency = requestedCurrency ?? (country === 'US' && maxPrice !== undefined ? 'USD' : undefined);
      if (maxPrice !== undefined && currency === undefined) {
        throw new CatalogError(400, 'Use the delivery country’s usual currency for the budget.');
      }
      const market = currency === undefined ? { country } : validateMarket(country, currency);
      const offerCount = input.offerCount ?? 1;
      if (offerCount !== 1 && offerCount !== 2) throw new CatalogError(400, 'Request one or two offers.');
      const version = { id: randomUUID(), startedAt: lookupAt };
      const search: Search = { session: session.id, version, market, maxPrice };
      activeSearch = search;
      const [, result] = await Promise.all([
        publishShoppingEvent(session.channel, { type: 'shopping.search', search: version }),
        searchShopifyCatalogWithLimit(query, market, maxPrice),
      ]);
      const candidates = candidatesFromSearch(result.products, market, maxPrice);
      const selected = candidates.slice(0, offerCount);
      const checks = await Promise.allSettled(selected.map(({ productId, variantId }) =>
        getShopifyOffer(productId, variantId, market, maxPrice, 3000)));
      const shown = checks.flatMap((check, index) =>
        check.status === 'fulfilled' ? [{ ...check.value, productId: selected[index].productId }] : []);
      const upstreamFailure = checks.find(check => check.status === 'rejected' && check.reason instanceof CatalogError && check.reason.status !== 422);
      if (!shown.length && upstreamFailure?.status === 'rejected') throw upstreamFailure.reason;
      const displayed = await showOffers(session.channel, search, lookupAt, shown);
      return {
        body: { ...displayed, candidates, market, warnings: result.warnings, searchRef: signSearchRef(market, maxPrice, session.id, secret) },
        status: 'complete',
        summary: shownSummary(displayed.offers.length, market),
      };
    }

    if (input.action === 'details') {
      const ref = typeof input.searchRef === 'string' ? readSearchRef(input.searchRef, session.id, secret) : null;
      if (!ref) throw new CatalogError(400, 'Use the reference from the latest search in this conversation.');
      // A detail check publishes as its own result, so it gets a new display version.
      const search: Search = { session: session.id, version: { id: randomUUID(), startedAt: lookupAt }, market: ref.market as CatalogMarket, maxPrice: ref.maxPrice };
      const selections = input.selections as Selection[];
      if (!Array.isArray(selections) || selections.length < 1 || selections.length > 2 ||
          !selections.every(selection => selection && typeof selection.productId === 'string' &&
            typeof selection.variantId === 'string' && productIdPattern.test(selection.productId) &&
            variantIdPattern.test(selection.variantId)) ||
          selections.length === 2 && selections[0].variantId === selections[1].variantId) {
        throw new CatalogError(400, 'Choose one or two distinct exact Shopify variants from search.');
      }

      const verified = await Promise.all(selections.map(({ productId, variantId }) =>
        getShopifyOffer(productId, variantId, search.market, search.maxPrice)));
      const displayed = await showOffers(session.channel, search, lookupAt,
        verified.map((offer, index) => ({ ...offer, productId: selections[index].productId })));
      return { body: { ...displayed, searchRef: input.searchRef }, status: 'complete', summary: shownSummary(displayed.offers.length, search.market) };
    }

    return { body: { error: 'Unknown shopping tool action.' }, status: 'error', summary: 'Unknown shopping tool action.' };
  } catch (error) {
    const message = error instanceof CatalogError ? error.message : 'Could not complete the catalog lookup. Try again.';
    if (activeSearch) {
      await publishShoppingEvent(session.channel, { type: 'shopping.notice', search: activeSearch.version, lookupAt, message });
    }
    if (!(error instanceof CatalogError)) {
      console.error('Shopping tool request failed:', error instanceof Error ? error.name : 'unknown error');
    }
    return { body: { error: message }, status: 'error', summary: message };
  }
}
