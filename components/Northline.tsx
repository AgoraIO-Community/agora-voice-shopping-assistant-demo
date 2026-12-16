'use client';

import { useEffect, useRef, useState } from 'react';
import type { Product, StoreView } from '@/lib/northline';
import './northline.css';

function Photo({ item }: { item: Pick<Product,"photo"> }) {
  const photo = item.photo;
  return <span className="nl-photo" aria-hidden="true" style={typeof photo === 'number'
    ? { backgroundImage: 'url(/collection.png)', backgroundSize: '300% 300%', backgroundPosition: (photo%3)*50 + '% ' + Math.floor(photo/3)*50 + '%' }
    : photo ? { backgroundImage: 'url(' + JSON.stringify(photo) + ')' } : {}}>{photo === '' && 'No image'}</span>;
}

const money = (price: number) => '$' + Number(price.toFixed(2)).toLocaleString('en-US', {minimumFractionDigits: Number.isInteger(price) ? 0 : 2});

export function Northline({ refresh, ready }: { refresh: number; ready: (value: boolean) => void }) {
  const [store, setStore] = useState<StoreView>();
  const [error, setError] = useState('');
  const [review, setReview] = useState<number>();
  const [compare, setCompare] = useState('');
  const top = useRef<HTMLElement>(null);
  const previous = useRef<number | undefined>(undefined);
  const queue = useRef(Promise.resolve());
  function send(input: Record<string, unknown>) {
    queue.current = queue.current.then(async () => {
      try {
        const response = await fetch('/api/store', {
          method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Northline': 'browser' },
          body: JSON.stringify(input),
        });
        const data = await response.json();
        if (data.store) {
          if (previous.current !== undefined && previous.current !== data.store.revision) {
            setCompare('');
            if (top.current && top.current.getBoundingClientRect().top < 0) top.current.scrollIntoView({block:'start'});
          }
          previous.current = data.store.revision;
          setStore(data.store);
          ready(true);
        }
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
  const model = store?.selected;
  const choice = model?.variants.find(v => v.id === store?.variant);
  const count = store?.lines.find(line => line.id === choice?.id)?.quantity ?? 0;
  const update = (variant: string, quantity: number) => send({ action: 'quantity', variant, quantity, revision: store?.revision });
  const select = (product: string, variant = '') => send({ action: 'select', product, variant, revision: store?.revision });
  const search = (query: string) => send({ action:'search', query, revision: store?.revision });
  const panel = store?.panel;
  const title = panel === 'cart' ? 'Your cart' : panel === 'compare' ? 'Side by side' : panel === 'picks'
    ? 'Picked for you' : panel === 'detail' ? model?.name : store?.query || 'The collection';
  return <section data-panel={panel} className="northline" ref={top} aria-label="Shop">
    {error && <p role="alert">{error} <button onClick={() => send({ action: 'read' })}>Retry</button></p>}
    {store && <>
      <div className="nl-bar">
        <strong>{store.source}<small>USD · Demo checkout</small></strong>
        <form key={store.query} onSubmit={event => {
          event.preventDefault();
          search(String(new FormData(event.currentTarget).get('query') ?? ''));
        }}>
          <input name="query" aria-label="Search products" maxLength={64} placeholder="Search the shop" defaultValue={store.query}/>
          <button>Search</button>
        </form>
        <button className="nl-primary" onClick={() => send({action:'cart',revision:store.revision})}>Cart · {money(store.subtotal)}</button>
      </div>
      <nav aria-label="Categories">
        {['',...store.categories].map(c => <button key={c} aria-pressed={panel === 'browse' && store.query === c} onClick={() => search(c)}>{c || 'All'}</button>)}
      </nav>
      <h2 aria-live="polite">{title}</h2>
      {panel !== "browse" && panel !== "cart" && <button className="nl-back" onClick={() => search("")}>All products</button>}
      {panel === 'cart' ? <>
        {!store.lines.length && <p>Your cart is empty.</p>}
        {store.lines.map(line => <div className="nl-line" key={line.id}>
          <button className="nl-line-product" aria-label={'View '+line.name} onClick={()=>select(line.product,line.id)}>
            <Photo item={line}/>
            <span><strong>{line.name}</strong><small>{money(line.price)} each</small></span>
          </button>
          <strong className="nl-line-total">{money(line.price * line.quantity)}</strong>
          <div className="nl-line-controls">
            <button aria-label={'Decrease ' + line.name} onClick={() => update(line.id, line.quantity - 1)}>−</button>
            <span>{line.quantity}</span>
            <button disabled={line.quantity >= 9} aria-label={'Increase ' + line.name} onClick={() => update(line.id, line.quantity + 1)}>+</button>
            <button aria-label={'Remove ' + line.name} onClick={() => update(line.id, 0)}>Remove</button>
          </div>
        </div>)}
        {!!store.lines.length && (review === store.revision
          ? <p role="status">Demo checkout · {store.lines.map(l => l.quantity + ' × ' + l.name).join(', ')} · USD {money(store.subtotal)}. No payment or order will be made.</p>
          : <button className="nl-primary" onClick={() => setReview(store.revision)}>Review demo checkout</button>)}
        <button onClick={() => search('')}>Keep shopping</button>
      </> : panel === 'detail' && model ? <div className="nl-detail">
        <Photo item={choice?.photo ? {photo:choice.photo} : model}/>
        <div>
          <strong>{money((choice ?? model.variants[0]).price)}</strong>
          <p>{model.feature}</p>
          {store.source === 'Northline' && <small>Shown in {model.variants[0].color}</small>}
          {model.variants.map(v => <button key={v.id} aria-pressed={v.id === choice?.id} disabled={!v.available} onClick={() => select(model.id, v.id)}>
            {v.color}{!v.available && ' · Sold out'}
          </button>)}
          <div><button className="nl-primary" disabled={!choice?.available || count >= 9} onClick={() => choice && update(choice.id, count + 1)}>
            {choice ? 'Add to cart' : 'Choose an option'}
          </button></div>
        </div>
      </div> : <>
        {!store.results.length && <p>No matches. Try a different keyword.</p>}
        {compare && <p role="status">Choose a second item to compare with {store.results.find(p => p.id === compare)?.name}.</p>}
        <div className={'nl-grid nl-' + panel}>{store.results.map(p => {
          const available = p.variants.filter(v => v.available);
          const prices = (available.length ? available : p.variants).map(v => v.price);
          return <article key={p.id}>
            <button className="nl-card" onClick={() => select(p.id)}>
              <Photo item={p}/>
              <small>{p.category}</small>
              <strong>{p.name}</strong>
              <span>{available.length ? (new Set(prices).size > 1 ? 'From ' : '') + money(Math.min(...prices)) : 'Sold out'}</span>
            </button>
            {panel !== 'browse' && <><p>{p.feature}</p><small>{available.map(v => v.color).join(' · ')}</small></>}
            {panel === 'compare' ? <button onClick={() => select(p.id)}>View options</button> :
            store.results.length > 1 && <button className="nl-compare-btn" aria-pressed={compare === p.id} onClick={() => {
              if (compare && compare !== p.id) send({action:'present',panel:'compare',ids:compare+','+p.id,revision:store.revision});
              else setCompare(compare ? '' : p.id);
            }}>{compare === p.id ? 'Cancel' : compare ? 'Compare here' : '+ Compare'}</button>}
          </article>;
        })}</div>
      </>}
    </>}
  </section>;
}
