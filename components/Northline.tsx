'use client';

import { useEffect, useRef, useState, type RefObject } from 'react';
import { storeNoticeText, type StoreNotice } from '@/lib/shopping-results';
import type { OpenOptions } from '@/lib/option-mention';
import type { Product, StoreView } from '@/lib/northline';
import { ArrowLeft, ArrowRight, Check, Columns2, Minus, Plus, Search, ShoppingBag, Trash2, X } from 'lucide-react';
import './northline.css';

function Photo({ item: { photo } }: { item: Pick<Product, 'photo'> }) {
  // Alternate finishes use the same outlines as the original photo sheet.
  // Remote merchant photos keep their original framing.
  const tile = typeof photo === 'number' ? photo : photo.match(/^\/northline\/option-([0-8])\.webp$/)?.[1];
  const position = tile === undefined ? undefined
    : `${(Number(tile) % 3) * 50}% ${Math.floor(Number(tile) / 3) * 50}%`;
  const image = typeof photo === 'number'
    ? { backgroundImage: 'url(/collection.png)', backgroundSize: '300% 300%', backgroundPosition: position }
    : photo ? { backgroundImage: 'url(' + JSON.stringify(photo) + ')' } : {};

  return (
    <span className="nl-studio" data-tile={tile}>
      <span className="nl-photo" aria-hidden="true" style={{ ...image, maskPosition: position }}>
        {photo === '' && 'No image'}
      </span>
    </span>
  );
}

const money = (price: number) => '$' + Number(price.toFixed(2)).toLocaleString('en-US', {minimumFractionDigits: Number.isInteger(price) ? 0 : 2});

const finishes: Record<string, string> = {
  Sage: '#81866e', Slate: '#525c6a', Cream: '#e8ddc9', Lake: '#5781a0', Clay: '#ad5131',
  Sand: '#d6bd9d', Chrome: '#bebdb8', Brass: '#b48446', Orange: '#bb6026', Blue: '#36597f',
  Black: '#252625', Sky: '#9bb4c0', Navy: '#253b52', Mint: '#9ec8b2',
};

function priceLabel(product: Product) {
  const prices = product.variants.filter(v => v.available).map(v => v.price);
  if (!prices.length) return 'Sold out';
  return (new Set(prices).size > 1 ? 'From ' : '') + money(Math.min(...prices));
}

export function Northline({ refresh, ready, openOptions, onStoreChange, notice, dismissNotice }: {
  refresh: number;
  notice: StoreNotice | null;
  dismissNotice: () => void;
  ready: (value: boolean) => void;
  openOptions: RefObject<OpenOptions | null>;
  onStoreChange?: (store: StoreView) => void;
}) {
  const [store, setStore] = useState<StoreView>();
  const [error, setError] = useState('');
  const summary = useRef<HTMLElement>(null);
  const [compare, setCompare] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const searchButton = useRef<HTMLButtonElement>(null);
  const shelf = useRef<HTMLElement>(null);
  const previous = useRef<number | undefined>(undefined);
  const queue = useRef(Promise.resolve());
  function send(input: Record<string, unknown>) {
    queue.current = queue.current.then(async () => {
      try {
        const response = await fetch('/api/store', {
          method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Northline': 'browser', 'X-Recipe-Frame': window.self !== window.top ? '1' : '0' },
          body: JSON.stringify(input),
        });
        const data = await response.json();
        const product = data.store?.panel === 'detail' ? data.store.selected
          : data.store?.panel === 'browse' && data.store.results.length === 1 ? data.store.results[0] : null;
        openOptions.current = product && !data.store.variant ? { product, revision: data.store.revision } : null;
        if (data.store) {
          if (previous.current !== undefined && previous.current !== data.store.revision) {
            setCompare('');
            setSearchOpen(false);
            const editingCart = input.action === 'quantity' && store?.panel === 'cart';
            const choosingColor = input.action === 'select' && store?.panel === 'detail' && store.selected?.id === input.product;
            if (!editingCart && !choosingColor) {
              shelf.current?.scrollTo({top: 0, behavior: 'instant'});
            }
          }
          previous.current = data.store.revision;
          setStore(data.store);
          onStoreChange?.(data.store);
          ready(true);
        }
        if (response.status === 410) ready(false);
        setError(data.error ?? '');
      } catch {
        setError('Could not reach Northline. Refresh your cart before retrying.');
      }
    });
  }
  useEffect(() => {
    const sync = () => send({ action: 'read' });
    sync();
    window.addEventListener('focus', sync);
    return () => window.removeEventListener('focus', sync);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refresh]);
  const reviewing = store?.panel === 'cart' && store.checkoutRevision === store.revision;
  useEffect(() => {
    if (reviewing) summary.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  }, [reviewing, store?.revision]);
  const model = store?.selected;
  const choice = model?.variants.find(v => v.id === store?.variant);
  const count = store?.lines.find(line => line.id === choice?.id)?.quantity ?? 0;
  const update = (variant: string, quantity: number) => send({ action: 'quantity', variant, quantity, revision: store?.revision });
  const select = (product: string, variant = '') => send({ action: 'select', product, variant, revision: store?.revision });
  const search = (query: string) => send({ action:'search', query, revision: store?.revision });
  const panel = store?.panel;
  const total = store?.lines.reduce((sum, line) => sum + line.quantity, 0) ?? 0;
  const title = panel === 'cart' ? 'Your cart' : panel === 'compare' ? 'Compare products' : panel === 'picks'
    ? 'Jamie’s picks' : store?.query && !store.categories.includes(store.query) ? 'Results for “' + store.query + '”' : '';
  const shopping = store?.source === 'Northline';
  const showCollection = () => search('');
  function closeSearch() {
    setSearchOpen(false);
    requestAnimationFrame(() => searchButton.current?.focus());
  }

  return <section data-panel={panel} className="northline" aria-label="Shop">
    {store && <div className="nl-tools">
      <div className="nl-bar">
        {searchOpen ? <form className="nl-search" onKeyDown={event => {
          if (event.key === 'Escape') closeSearch();
        }} onSubmit={event => {
          event.preventDefault();
          search(String(new FormData(event.currentTarget).get('query') ?? ''));
          closeSearch();
        }}>
          <Search aria-hidden size={19} />
          <input autoFocus name="query" aria-label="Search the shop" maxLength={64} placeholder="Search products" defaultValue={store.query} />
          <button className="nl-primary">Search</button>
          <button type="button" className="nl-icon" aria-label="Close search" onClick={closeSearch}><X size={19} /></button>
        </form> : <>
          <button className="nl-brand" aria-label={store.source + ' home'} onClick={showCollection}>
            {shopping && <svg viewBox="0 0 40 28" width="36" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinejoin="round" strokeLinecap="round" aria-hidden>
              <path d="M2 24 15 4l13 20h-7l-6-9-6 9H2Zm19-17 3-4 14 21h-5" />
            </svg>}
            {store.source}
          </button>
          <button ref={searchButton} className="nl-icon" aria-label="Search products" onClick={() => setSearchOpen(true)}>
            <Search size={21} strokeWidth={1.7} />
          </button>
          <button className="nl-cart" aria-label={'Cart · ' + money(store.subtotal)} onClick={() => send({ action:'cart', revision:store.revision })}>
            <ShoppingBag size={19} strokeWidth={1.7} aria-hidden /> Cart <b>{total}</b>
          </button>
        </>}
      </div>
      {panel === 'browse' ? <nav aria-label="Categories">
        <button onClick={showCollection} aria-pressed={!store.query}>All products</button>
        {store.categories.map(c => <button key={c} aria-pressed={store.query === c} onClick={() => search(c)}>{c}</button>)}
      </nav> : <button className="nl-back" onClick={showCollection}>
        <ArrowLeft size={16} aria-hidden /> All products
      </button>}
      {compare && <div className="nl-instruction" role="status">
        <span>Choose a second item to compare with {store.results.find(p => p.id === compare)?.name}.</span>
        <button onClick={() => setCompare('')}>Cancel</button>
      </div>}
    </div>}
    {error && <p className="nl-error" role="alert">{error} <button onClick={() => send({action:'read'})}>Retry</button></p>}
    {!error && notice && notice.revision === store?.revision && <p className="nl-error" role="alert">
      {storeNoticeText[notice.reason]}
      <button type="button" onClick={dismissNotice}>Dismiss</button>
    </p>}
    {!store && !error && <p className="nl-wait" role="status">Opening the shop…</p>}
    {store && <section className="nl-shelf" ref={shelf} aria-label="Products" tabIndex={0}>
        {panel !== 'detail' && title && <h2 aria-live="polite">{title}</h2>}
        {panel === 'cart' ? <>
          {!store.lines.length ? <p>Your cart is empty.</p> : <div className="nl-basket">
            <div>
              {store.lines.map(line => <div className="nl-line" key={line.id}>
                <button className="nl-line-product" aria-label={'View '+line.name} onClick={() => select(line.product,line.id)}>
                  <Photo item={line} />
                  <span><strong>{line.name}</strong><small>{money(line.price)} each</small></span>
                </button>
                <div className="nl-line-controls">
                  <button aria-label={'Decrease ' + line.name} onClick={() => update(line.id, line.quantity - 1)}><Minus size={15} /></button>
                  <span>{line.quantity}</span>
                  <button disabled={line.quantity >= 9} aria-label={'Increase ' + line.name} onClick={() => update(line.id, line.quantity + 1)}><Plus size={15} /></button>
                </div>
                <strong>{money(line.price * line.quantity)}</strong>
                <button className="nl-icon" aria-label={'Remove ' + line.name} onClick={() => update(line.id, 0)}><Trash2 size={16} /></button>
              </div>)}
            </div>
            <aside className="nl-summary" ref={summary}>
              <h3>Order summary</h3>
              <div>Subtotal <strong>{money(store.subtotal)}</strong></div>
              {reviewing
                ? <p role="status"><Check size={18} aria-hidden /> Demo checkout · {store.lines.map(l => l.quantity + ' × ' + l.name).join(', ')} · USD {money(store.subtotal)}. No payment or order will be made.</p>
                : <button className="nl-primary" onClick={() => send({ action: 'checkout', revision: store.revision })}>Review demo checkout <ArrowRight size={16} /></button>}
              {!reviewing && <small>Simulated checkout · No payment or order</small>}
            </aside>
          </div>}
          <button className="nl-back" onClick={showCollection}>Keep shopping <ArrowRight size={16} aria-hidden /></button>
        </> : panel === 'detail' && model ? <div className="nl-detail">
          <Photo item={choice?.photo ? {photo:choice.photo} : model}/>
          <div>
            <small>{model.category}</small>
            <h2 aria-live="polite">{model.name}</h2>
            <strong>{choice ? money(choice.price) : priceLabel(model)}</strong>
            <p>{model.feature}</p>
            <fieldset>
              <legend>{shopping ? 'Color' : 'Options'}</legend>
              {model.variants.map(v => <button key={v.id} aria-pressed={v.id === choice?.id} disabled={!v.available} onClick={() => select(model.id, v.id)}>
                {shopping && <i style={{ background: finishes[v.color] }} />}
                {v.color}{!v.available ? ' · Sold out' : !shopping && ' · ' + money(v.price)}
              </button>)}
            </fieldset>
            <button className="nl-primary" disabled={!choice?.available || count >= 9} onClick={() => choice && update(choice.id, count + 1)}>
              <ShoppingBag size={18} aria-hidden />
              {count >= 9 ? 'Cart limit reached' : choice ? 'Add to cart' : 'Choose an option'}
            </button>
          </div>
        </div> : <>
          {!store.results.length && <p role="status">No matches. Try a different keyword or choose All products.</p>}
          <div className={'nl-grid nl-' + panel}>{store.results.map(p =>
            <article key={p.id} data-selected={compare === p.id || undefined}>
              <button className="nl-card" onClick={() => select(p.id)}>
                <Photo item={p}/>
                <span className="nl-price"><strong>{p.name}</strong>{priceLabel(p)}</span>
              </button>
              {panel !== 'browse' && <p>{p.feature}</p>}
              {panel === 'compare' ? <>
                <small>{p.variants.filter(v => v.available).map(v => v.color).join(' · ')}</small>
                <button className="nl-primary" onClick={() => select(p.id)}>View options <ArrowRight size={15} /></button>
              </> : <div className="nl-extras">
                {shopping && <div className="nl-swatches">
                  {p.variants.filter(v => v.available).map(v =>
                    <button key={v.id} aria-label={p.name + ' in ' + v.color} title={v.color} onClick={() => select(p.id, v.id)}>
                      <i style={{background: finishes[v.color]}} />
                    </button>)}
                </div>}
                {store.results.length > 1 && <button className="nl-compare-btn" aria-pressed={compare === p.id}
                  aria-label={(compare === p.id ? 'Cancel comparison with ' : 'Compare ') + p.name} onClick={() => {
                    if (compare && compare !== p.id) send({action:'present',panel:'compare',ids:compare+','+p.id,revision:store.revision});
                    else setCompare(compare ? '' : p.id);
                  }}>
                  {compare === p.id ? <Check size={14} aria-hidden /> : <Columns2 size={14} aria-hidden />}
                  {compare === p.id ? 'Selected' : 'Compare'}
                </button>}
              </div>}
            </article>
          )}</div>
        </>}
        <footer className="nl-footer">Prices in USD · Simulated checkout</footer>
    </section>}
  </section>;
}
