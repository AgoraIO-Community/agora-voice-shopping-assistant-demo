import { products, type Product } from './northline';

type Listing = {
  title: string; productType: string; description: string; featuredImage: {url:string} | null;
  variants: {nodes: {title:string; availableForSale:boolean; image?:{url:string}|null; price:{amount:string; currencyCode:string}}[]};
};

// One immutable catalog snapshot per demo cart. No merchant writes or payments.
export async function catalog(): Promise<Product[]> {
  const domain = process.env.SHOPIFY_STORE_DOMAIN?.trim();
  const token = process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN?.trim();
  if (!domain && !token) return products;
  if (!domain || !/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/i.test(domain) || !token) throw Error('Invalid storefront settings');
  const res = await fetch('https://' + domain + '/api/2026-10/graphql.json', {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(6000), cache: 'no-store',
    headers: {'Content-Type':'application/json','X-Shopify-Storefront-Access-Token':token},
    body: JSON.stringify({query: `query DemoCollection {
      products(first: 24) { nodes { title productType description featuredImage { url }
        variants(first: 12) { nodes { title availableForSale image { url } price { amount currencyCode } } }
      } }
    }`}),
  });
  if (!res.ok) throw Error('Storefront unavailable');
  const data = await res.json();
  if (data.errors || !data.data?.products?.nodes?.length) throw Error('No products');
  return data.data.products.nodes.map((p: Listing, i: number) => ({
    id: 'p' + i, name: p.title.slice(0,80), category: p.productType.slice(0,40) || 'Collection',
    feature: p.description.slice(0,200),
    photo: p.featuredImage?.url.startsWith('https://cdn.shopify.com/') ? p.featuredImage.url : '',
    variants: p.variants.nodes.map((v,j) => {
      const price = Number(v.price.amount);
      if (v.price.currencyCode !== 'USD' || !Number.isFinite(price) || price < 0) throw Error('Expected USD prices');
      return { id: 'p' + i + 'v' + j, color: v.title.slice(0,80), photo:v.image?.url.startsWith("https://cdn.shopify.com/") ? v.image.url : undefined, available: v.availableForSale, price };
    }),
  })).filter((p: Product) => p.variants.length);
}
