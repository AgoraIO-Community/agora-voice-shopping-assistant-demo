export type Product = {
  id: string; name: string; category: string; feature: string; photo: number | string;
  variants: { id: string; color: string; photo?: string; price: number; available: boolean }[];
};
export type StoreView = {
  revision: number;
  checkoutRevision: number | null;
  source: 'Shopify' | 'Northline';
  query: string;
  panel: 'browse' | 'compare' | 'picks' | 'detail' | 'cart';
  categories: string[];
  results: Product[];
  selected: Product | null;
  variant: string;
  lines: { id: string; name: string; product: string; photo: Product["photo"]; price: number; quantity: number }[];
  subtotal: number;
};

// The photo sheet shows the first finish for each design.
const collection: [string,string,number,string,string[]][] = [
  ['Ridge Backpack','Travel',89,'20 L daypack with a padded laptop sleeve for commuting',['Sage','Slate']],
  ['Drift','Audio',79,'Wireless over-ear headphones with 32 hours of battery and a built-in mic for calls',['Cream','Lake']],
  ['Ember Dutch Oven','Home',115,'5 qt enameled cast iron pot for slow cooking and baking',['Clay','Sand']],
  ['Halo Lamp','Home',95,'Dimmable desk lamp with three warm light settings',['Chrome','Brass']],
  ['Trail Duffel','Travel',109,'40 L weekend bag with a detachable strap and a shoe pocket',['Orange','Slate']],
  ['Pebble Speaker','Audio',65,'Portable wireless Bluetooth speaker with 14 hours of battery',['Black','Blue']],
  ['Dune Mug','Home',22,'12 oz ceramic coffee mug with a ribbed glaze',['Sky','Clay']],
  ['Summit Bottle','Travel',34,'Insulated 24 oz steel water bottle with a leakproof lid',['Navy','Mint']],
  ['Relay','Audio',89,'Wireless on-ear headphones with a boom mic for calls and 26 hours of battery',['Black','Sand']],
];
export const products: Product[] = collection.map(([name, category, price, feature, colors], photo) => {
  const id = name.toLowerCase().replaceAll(' ', '-');
  return { id, name, category, feature, photo, variants: colors.map((color, index) => ({
    id: id + '-' + color.toLowerCase(), color, price, available: color !== 'Sand',
    photo: index === 1 && color !== 'Sand' ? '/northline/option-' + photo + '.webp' : undefined,
  })) };
});
