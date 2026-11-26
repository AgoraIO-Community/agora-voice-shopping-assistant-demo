import { randomUUID } from 'node:crypto';
import { getShopifyOffer, searchShopifyCatalogWithLimit } from '@/lib/shopify-catalog';
import { CatalogError, formatCatalogPrice, validateDeliveryCountry, validateMarket } from '@/lib/shopify-market';
import { publishShoppingEvent, readShoppingTicket, signShoppingTicket } from '@/lib/shopping-tool-delivery';
import type { ShoppingOffer, ShoppingResult } from '@/lib/shopping-results';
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

function spokenOffer(offer: ShoppingOffer) {
  return {
    variantId: offer.id,
    title: offer.title,
    variant: offer.variant,
    merchant: offer.merchant,
    price: formatCatalogPrice(offer.price),
    options: offer.options,
    merchantLinkAvailable: !!offer.productUrl,
  };
}

async function showOffers(channel: string, search: Search, lookupAt: number, details: VerifiedOffer[]) {
  if (!details.length) {
    const message = 'No matching offers could be verified. Try refining your search.';
    await publishShoppingEvent(channel, { type: 'shopping.notice', search: search.version, lookupAt, message });
    return { offers: [], published: false, message };
  }
  const offers = details.map(({ offer }) => offer) as ShoppingResult['offers'];
  const result: ShoppingResult = {
    type: 'shopping.result', search: search.version, lookupAt, checkedAt: Date.now(), market: search.market, offers,
  };
  const published = await publishShoppingEvent(channel, result);
  return { offers: offers.map(spokenOffer), published };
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

export async function POST(request: Request) {
  const secret = process.env.NEXT_AGORA_APP_CERTIFICATE;
  const ticket = request.headers.get('authorization')?.match(/^Bearer ([\w.-]+)$/)?.[1];
  const session = secret && ticket && readShoppingTicket<{ channel: string; id: string }>(ticket, 'session', secret);
  if (!session || !secret) return reply({ error: 'Invalid shopping tool session.' }, 401);

  const input = await request.json().catch(() => null);
  if (!input || typeof input !== 'object') return reply({ error: 'Invalid shopping tool request.' }, 400);

  let activeSearch: Search | undefined;
  const lookupAt = Date.now();
  try {
    if (input.action === 'search') {
      const query = typeof input.query === 'string' ? input.query.trim() : '';
      if (!query || query.length > 180) throw new CatalogError(400, 'Enter a product search between 1 and 180 characters.');
      const maxPrice: number | undefined = input.maxPrice === 0 ? undefined : input.maxPrice ?? input.price?.max;
      if (maxPrice !== undefined && (!Number.isSafeInteger(maxPrice) || maxPrice <= 0)) {
        throw new CatalogError(400, 'Use a positive budget in currency minor units.');
      }
      const country = input.country ?? 'US';
      validateDeliveryCountry(country);
      const requestedCurrency = input.currency === 'ANY' ? undefined : input.currency;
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
      const checks = await Promise.allSettled(candidates.slice(0, offerCount).map(({ productId, variantId }) =>
        getShopifyOffer(productId, variantId, market, maxPrice, 3000)));
      const details = checks.flatMap(check => check.status === 'fulfilled' ? [check.value] : []);
      const upstreamFailure = checks.find(check => check.status === 'rejected' && check.reason instanceof CatalogError && check.reason.status !== 422);
      if (!details.length && upstreamFailure?.status === 'rejected') throw upstreamFailure.reason;
      const displayed = await showOffers(session.channel, search, lookupAt, details);
      return reply({
        ...displayed, candidates, market, warnings: result.warnings,
        searchRef: signShoppingTicket('search', search, secret),
      });
    }

    if (input.action === 'details') {
      const search = typeof input.searchRef === 'string' && readShoppingTicket<Search>(input.searchRef, 'search', secret);
      if (!search || search.session !== session.id) throw new CatalogError(400, 'Use the reference from the latest search in this conversation.');
      const selections: Selection[] = input.selections;
      if (!Array.isArray(selections) || selections.length < 1 || selections.length > 2 ||
          !selections.every(selection => selection && typeof selection.productId === 'string' &&
            typeof selection.variantId === 'string' && productIdPattern.test(selection.productId) &&
            variantIdPattern.test(selection.variantId)) ||
          selections.length === 2 && selections[0].variantId === selections[1].variantId) {
        throw new CatalogError(400, 'Choose one or two distinct exact Shopify variants from search.');
      }

      const details = await Promise.all(selections.map(({ productId, variantId }) =>
        getShopifyOffer(productId, variantId, search.market, search.maxPrice)));
      return reply(await showOffers(session.channel, search, lookupAt, details));
    }

    return reply({ error: 'Unknown shopping tool action.' }, 400);
  } catch (error) {
    const message = error instanceof CatalogError ? error.message : 'Could not complete the catalog lookup. Try again.';
    if (activeSearch) {
      await publishShoppingEvent(session.channel, { type: 'shopping.notice', search: activeSearch.version, lookupAt, message });
    }
    if (!(error instanceof CatalogError)) {
      console.error('Shopping tool request failed:', error instanceof Error ? error.name : 'unknown error');
    }
    return reply({ error: message });
  }
}
