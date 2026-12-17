import type { ShoppingEvent, ShoppingOffer, ShoppingResult } from '@/lib/shopping-results';
import type { TranscriptMessage } from './agent-ui/conversation-panel';
import { formatCatalogPrice } from '@/lib/shopify-market';

function MerchantLink({ offer }: { offer: ShoppingOffer }) {
  return offer.productUrl ? (
    <a href={offer.productUrl} target="_blank" rel="noopener noreferrer" aria-label={`View ${offer.title}, ${offer.variant} at ${offer.merchant} (opens in a new tab)`}>
      View at merchant
    </a>
  ) : <span className="shopping-result-muted">Link unavailable</span>;
}

function ShoppingResultContent({ result }: { result: ShoppingResult }) {
  const { offers, market, checkedAt } = result;
  const checked = new Intl.DateTimeFormat('en', { hour: 'numeric', minute: '2-digit' }).format(checkedAt);
  const marketName = new Intl.DisplayNames('en', { type: 'region', fallback: 'code' }).of(market.country);
  const [first, second] = offers;
  const options = [...new Set(offers.flatMap(offer => offer.options.map(option => option.name)))];
  const variant = (offer: ShoppingOffer) => offer.variant === offer.title ? '—' : offer.variant;
  return (
    <div className="shopping-result">
      {second ? (
        <table>
          <caption className="sr-only">Compare two Shopify offers</caption>
          <thead>
            <tr>
              <th scope="col">Compare</th>
              {offers.map(offer => <th scope="col" key={offer.id}>{offer.title}</th>)}
            </tr>
          </thead>
          <tbody>
            <tr><th scope="row">Price</th><td>{formatCatalogPrice(first.price)}</td><td>{formatCatalogPrice(second.price)}</td></tr>
            <tr><th scope="row">Variant</th><td>{variant(first)}</td><td>{variant(second)}</td></tr>
            {options.map(name => (
              <tr key={name}>
                <th scope="row">{name}</th>
                {offers.map(offer => <td key={offer.id}>{offer.options.find(option => option.name === name)?.label ?? '—'}</td>)}
              </tr>
            ))}
            <tr><th scope="row">Merchant</th><td>{first.merchant}</td><td>{second.merchant}</td></tr>
            <tr><th scope="row">Product</th><td><MerchantLink offer={first} /></td><td><MerchantLink offer={second} /></td></tr>
          </tbody>
        </table>
      ) : (
        <article className="shopping-result-card" aria-label={first.title}>
          <strong>{first.title}</strong>
          {first.variant !== first.title && <span>{first.variant}</span>}
          {first.options.length > 0 && <span>{first.options.map(option => option.label).join(' · ')}</span>}
          <span><b>{formatCatalogPrice(first.price)}</b> · {first.merchant}</span>
          <MerchantLink offer={first} />
        </article>
      )}
      <a download="shopping-shortlist.json" href={'data:application/json;charset=utf-8,' + encodeURIComponent(JSON.stringify({
        version: 1, country: market.country, variantIds: offers.map(offer => offer.id),
      }, null, 2))}>Download these variant IDs for this market</a>
      <p className="shopping-result-meta">
        {marketName} · Checked <time dateTime={new Date(checkedAt).toISOString()}>{checked}</time> · Shopify Catalog
      </p>
    </div>
  );
}

export function shoppingTranscriptContent(messages: TranscriptMessage[], events: ShoppingEvent[] = []) {
  return events.map(event => {
    const lookupAt = event.type === 'shopping.search' ? event.search.startedAt : event.lookupAt;
    const reply = messages.find(message => message.role === 'agent' && (message.createdAt ?? 0) >= lookupAt);
    return {
      id: `shopping-${event.search.id}-${lookupAt}`,
      afterMessageId: reply?.id,
      content: event.type === 'shopping.result'
        ? <ShoppingResultContent result={event} />
        : <p className="demo-note" role="status">{event.type === 'shopping.search' ? 'Searching Shopify…' : event.message}</p>,
    };
  });
}
