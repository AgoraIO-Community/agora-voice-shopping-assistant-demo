'use client';

import { useEffect, useRef, useState } from 'react';
import type { Product, StoreView } from '@/lib/northline';
import './northline.css';

function Headphones({ model, color }: { model: Product; color?: string }) {
  const size = model.fit === 'On-ear' ? 22 : 30;
  const paint = color === 'Sand' ? '#c69d73' : color === 'Lake' ? '#217c8c' : '#394459';
  return <svg viewBox="0 0 220 160" aria-hidden="true">
    <ellipse cx="110" cy="145" rx="68" ry="5" fill="#182131" opacity=".13"/>
    <g transform="rotate(-10 110 82)">
      <path d="M51 99V77a59 59 0 0 1 118 0v22" stroke={paint} strokeWidth="13" fill="none"/>
      <path d="M58 49q52-62 104 0" stroke="#fff" strokeOpacity=".23" strokeWidth="3" fill="none"/>
      {[0, 1].map(side => <g key={side} transform={side ? 'translate(220 0) scale(-1 1)' : ''}>
        <g transform="rotate(-15 55 107)">
          <rect x="55" y={104-size} width="23" height={size*2} rx="11" fill="#202733"/>
          <rect x="32" y={104-size} width="29" height={size*2} rx="14" fill={paint}/>
          <path d="M39 94v17" stroke="white" opacity=".4" strokeWidth="3" strokeLinecap="round"/>
          <circle cx="49" cy="103" r="4" fill="#eee"/>
        </g>
      </g>)}
      {model.id.startsWith('relay') && <path d="M165 106q-2 35-55 29" stroke="#232a36" strokeWidth="6" strokeLinecap="round" fill="none"/>}
    </g>
  </svg>;
}

export function Northline({ refresh, ready }: { refresh: number; ready: (value: boolean) => void }) {
  const [store, setStore] = useState<StoreView>();
  const [error, setError] = useState('');
  const [review, setReview] = useState<number>();
  const detail = useRef<HTMLDivElement>(null);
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
  return <section className="northline" aria-label="Northline shop">
    <h2>Northline <span>/ Headphones</span></h2>
    <p>Fictional collection · USD · Simulated checkout</p>
    {error && <p role="alert">{error} <button onClick={() => send({ action: 'read' })}>Refresh cart</button></p>}
    {store && <div className="nl-layout">
      <div>
        <form key={store.query} onSubmit={event => {
          event.preventDefault();
          send({ action: 'search', query: new FormData(event.currentTarget).get('query'), revision: store.revision });
        }}>
          <input name="query" aria-label="Search headphones" maxLength={64} placeholder="Try calls or wireless" defaultValue={store.query}/>
          <button>Search</button>
          {store.query && <button type="button" onClick={() => send({ action: 'search', query: '', revision: store.revision })}>Reset</button>}
        </form>
        {!store.results.length && <p>No matches. Try a different keyword.</p>}
        <div className="nl-grid">{store.results.map((p, i) =>
          <button key={p.id} aria-pressed={model?.id === p.id} onClick={() => {
            select(p.id);
            detail.current?.focus();
          }}>
            <Headphones model={p} color={p.variants.find(v => v.available && v === p.variants[i%3])?.color}/>
            <strong>{p.name}</strong> · ${p.price}
            <small>{p.variants.some(v => v.available) ? p.fit : 'Sold out'}</small>
          </button>)}</div>
      </div>
      <aside>
        <div ref={detail} tabIndex={-1} aria-live="polite">
          {model ? <>
            <Headphones model={model} color={choice?.color}/>
            <h3>{model.name} · ${model.price}</h3>
            <p>{model.fit} · {model.hours ? model.hours + ' h wireless' : 'Wired'}</p>
            <p>{model.feature}</p>
            {model.variants.map(v => <button key={v.id} aria-pressed={v.id === choice?.id} disabled={!v.available} onClick={() => select(model.id, v.id)}>
              {v.color}{!v.available && ' · Sold out'}
            </button>)}
            <button className="nl-primary" disabled={!choice?.available || count >= 9} onClick={() => choice && update(choice.id, count + 1)}>
              {choice ? 'Add to cart' : 'Choose a color'}
            </button>
          </> : <p>Select headphones to see specs and colors.</p>}
        </div>
        <h3>Cart · ${store.subtotal}</h3>
        {!store.lines.length && <p>Your cart is empty.</p>}
        {store.lines.map(line => <div key={line.id}>
          <p>{line.name} · ${line.price * line.quantity}</p>
          <button aria-label={'Decrease ' + line.name} onClick={() => update(line.id, line.quantity - 1)}>−</button>
          {line.quantity}
          <button disabled={line.quantity >= 9} aria-label={'Increase ' + line.name} onClick={() => update(line.id, line.quantity + 1)}>+</button>
          <button onClick={() => update(line.id, 0)}>Remove</button>
        </div>)}
        {!!store.lines.length && (review === store.revision
          ? <p role="status">Demo checkout · {store.lines.map(l => l.quantity + ' × ' + l.name).join(', ')} · USD ${store.subtotal}. No payment or order will be made.</p>
          : <button onClick={() => setReview(store.revision)}>Review demo checkout</button>)}
      </aside>
    </div>}
  </section>;
}
