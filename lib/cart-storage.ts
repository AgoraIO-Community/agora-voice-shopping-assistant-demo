import Redis from 'ioredis';
import { lifetime, type Cart } from './northline-store';

// Separate Next.js bundles in one development server share this process only.
const host = globalThis as typeof globalThis & {
  northlineCarts?: Map<string, Cart>;
  northlineRedis?: Redis;
};
const memory = host.northlineCarts ??= new Map<string, Cart>();

function database() {
  const url = process.env.REDIS_URL?.trim();
  if (!url) {
    if (process.env.VERCEL === '1' || ['preview', 'production'].includes(process.env.VERCEL_ENV ?? '')) {
      throw new Error('Vercel requires shared cart storage.');
    }
    return;
  }
  if (!/^rediss?:\/\//.test(url)) throw new Error('Invalid Redis URL.');
  if (!host.northlineRedis || host.northlineRedis.status === 'end') {
    const client = new Redis(url, {
      connectTimeout: 2000, commandTimeout: 3000, maxRetriesPerRequest: 0,
      retryStrategy: () => null,
    });
    // The requesting route reports failures without printing connection details.
    client.on('error', () => {});
    host.northlineRedis = client;
  }
  return host.northlineRedis;
}

const redisKey = (key: string) => 'northline:cart:v1:' + key;
const encode = (cart: Cart) => JSON.stringify({ ...cart, quantities: [...cart.quantities] });

export async function openCart(cart: Cart) {
  const key = crypto.randomUUID();
  const db = database();
  if (db) {
    if (!await db.set(redisKey(key), encode(cart), 'EX', lifetime, 'NX')) throw new Error('Cart creation failed.');
  } else {
    for (const [id, entry] of memory) if (entry.expires <= Date.now()) memory.delete(id);
    if (memory.size >= 1000) throw new Error('Cart limit reached.');
    memory.set(key, cart);
  }
  return key;
}

export async function cartFor(key: string | undefined): Promise<Cart | undefined> {
  if (!key || !/^[a-f0-9-]{36}$/.test(key)) return;
  const db = database();
  if (db) {
    const raw = await db.get(redisKey(key));
    if (!raw) return;
    const cart = JSON.parse(raw) as Omit<Cart, 'quantities'> & { quantities: [string, number][] };
    if (cart.expires > Date.now()) return { ...cart, quantities: new Map(cart.quantities) };
    return;
  }
  const cart = memory.get(key);
  // The catalog is immutable. Mutating a request must never change another request's response.
  if (cart && cart.expires > Date.now()) return { ...cart, quantities: new Map(cart.quantities) };
}

// Compare and commit in a single Redis operation. An expired key must stay expired.
const commit = `
  local old = redis.call('GET', KEYS[1])
  if not old or cjson.decode(old).revision ~= tonumber(ARGV[1]) then return 0 end
  redis.call('SET', KEYS[1], ARGV[2], 'KEEPTTL')
  return 1
`;

export async function saveCart(key: string, cart: Cart) {
  const db = database();
  const previous = cart.revision - 1;
  if (db) return await db.eval(commit, 1, redisKey(key), previous, encode(cart)) === 1;
  const current = memory.get(key);
  if (!current || current.expires <= Date.now() || current.revision !== previous) return false;
  memory.set(key, cart);
  return true;
}
