// Fictional products. Prices are whole US dollars, battery life is in hours.
const models: [string, number, number, string, string][] = [
  ['Drift', 79, 32, 'On-ear', 'Lightweight folding frame for commuting'],
  ['Drift Plus', 109, 44, 'On-ear', 'Padded headband and multipoint for office calls'],
  ['Drift Mini', 59, 22, 'On-ear', 'Compact fit and volume limiter for travel'],
  ['Field', 119, 40, 'Over-ear', 'Breathable cushions and detachable cable for home listening'],
  ['Field Pro', 179, 56, 'Over-ear', 'Active noise cancellation and multipoint for open offices'],
  ['Field Max', 239, 72, 'Over-ear', 'Adaptive noise cancellation and a hard case for long flights'],
  ['Arc', 99, 0, 'Over-ear', 'Wired closed back with a coiled cable for recording'],
  ['Arc Air', 149, 0, 'Over-ear', 'Wired open back with velour pads for mixing'],
  ['Arc Studio', 199, 0, 'Over-ear', 'Wired closed back with replaceable pads and two cables for studio use'],
  ['Relay', 89, 26, 'On-ear', 'Flip-up boom microphone for calls'],
  ['Relay Pro', 139, 38, 'Over-ear', 'Noise-filtering boom microphone and USB receiver for calls'],
  ['Relay Flex', 159, 48, 'On-ear', 'Detachable boom microphone and multipoint for hybrid work'],
];

export const products = models.map(([name, price, hours, fit, feature], i) => {
  const id = name.toLowerCase().replaceAll(' ', '-');
  return {
    id, name, price, hours, fit, feature,
    variants: ['Slate', 'Sand', 'Lake'].map((color, index) => ({
      id: id + '-' + color.toLowerCase(), color, available: i !== 8 && i % 5 !== index + 1,
    })),
  };
});
export type Product = typeof products[number];
export type StoreView = {
  revision: number;
  query: string;
  results: Product[];
  selected: Product | null;
  variant: string;
  lines: { id: string; name: string; price: number; quantity: number }[];
  subtotal: number;
};
