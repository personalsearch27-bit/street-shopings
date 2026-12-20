export const SOLE_WALL_IMAGE_SRC =
  '/assets/aistudio/Sole_District_Neon_Sneaker_Wall_35e68a95.png';

export const THREAD_BOUTIQUE_IMAGE_SRC =
  '/assets/aistudio/Thread_Theory_Boutique_Display_47c62829.png';

export const PEDESTAL_BRED_IMAGE_SRC =
  '/assets/aistudio/Streetwear_sneaker_presentation_864c4f7a_2K.jpg_4a4d5000_2K_e67fb7dd.jpg';

export const PEDESTAL_FRAGMENT_IMAGE_SRC =
  '/assets/aistudio/Streetwear_sneaker_presentation_864c4f7a_2K.jpg_542d1577_2K_3abac1c8.jpg';

export interface WallProductBox {
  leftPct: number;
  topPct: number;
  widthPct: number;
  heightPct: number;
}

export interface StoreProduct {
  id: string;
  sku: string;
  store: 'sole-district' | 'thread-theory';
  name: string;
  edition: string;
  priceUsd: number;
  colorway: string;
  material: string;
  description: string;
  sizes: readonly string[];
  stock: Readonly<Record<string, number>>;
  detailImageSrc: string;
  wallBox: WallProductBox;
}

export function getProductSizeStock(
  product: Pick<StoreProduct, 'stock'>,
  size: string,
  liveInventory?: Readonly<Record<string, Readonly<Record<string, number>>>>
): number {
  const fromLive = liveInventory?.[(product as StoreProduct).sku]?.[size];
  if (typeof fromLive === 'number') return Math.max(0, fromLive);
  const base = product.stock[size];
  return typeof base === 'number' ? Math.max(0, base) : 0;
}

export function getTotalProductStock(
  product: Pick<StoreProduct, 'sku' | 'sizes' | 'stock'>,
  liveInventory?: Readonly<Record<string, Readonly<Record<string, number>>>>
): number {
  const skuMap = liveInventory?.[product.sku];
  let total = 0;
  for (let i = 0; i < product.sizes.length; i++) {
    const size = product.sizes[i];
    const qty = skuMap && typeof skuMap[size] === 'number' ? skuMap[size] : product.stock[size];
    if (typeof qty === 'number' && qty > 0) total += qty;
  }
  return total;
}

export const SOLE_WALL_PRODUCTS: readonly StoreProduct[] = [
  {
    id: 'chicago-apex-high',
    sku: 'SD-101',
    store: 'sole-district',
    name: 'Chicago Apex 1 High',
    edition: 'Heritage Vault',
    priceUsd: 265,
    colorway: 'Varsity Crimson / Sail / Obsidian',
    material: 'Full-grain tumbled calfskin with stitched Air cupsole',
    description:
      'Elevated high-top silhouette anchored in deep crimson overlays, perforated vamp breathing channels, and vintage sail midsoles.',
    sizes: ['US 7', 'US 8', 'US 9', 'US 10', 'US 11', 'US 12'],
    stock: { 'US 7': 2, 'US 8': 4, 'US 9': 3, 'US 10': 2, 'US 11': 0, 'US 12': 1 },
    detailImageSrc: PEDESTAL_BRED_IMAGE_SRC,
    wallBox: { leftPct: 17.8, topPct: 30.8, widthPct: 16.8, heightPct: 18.2 },
  },
  {
    id: 'district-shadow-mid',
    sku: 'SD-102',
    store: 'sole-district',
    name: 'District Shadow Mid',
    edition: 'Collector Flagship',
    priceUsd: 310,
    colorway: 'Carbon Black / Infrared / Chrome',
    material: 'Ballistic mesh, metallic patent trim & visible heel unit',
    description:
      'Architectural flagship high-cut trainer combining sculpted carbon armor panels, crimson suede accents, and high-rebound Air cushioning.',
    sizes: ['US 7', 'US 8', 'US 9', 'US 10', 'US 11', 'US 12'],
    stock: { 'US 7': 1, 'US 8': 3, 'US 9': 2, 'US 10': 4, 'US 11': 2, 'US 12': 1 },
    detailImageSrc: PEDESTAL_BRED_IMAGE_SRC,
    wallBox: { leftPct: 39.4, topPct: 23.6, widthPct: 21.0, heightPct: 24.4 },
  },
  {
    id: 'monochrome-court-high',
    sku: 'SD-103',
    store: 'sole-district',
    name: 'Monochrome 1 High',
    edition: 'Atelier Contrast',
    priceUsd: 245,
    colorway: 'Chalk White / Matte Onyx',
    material: 'Waxed nubuck collar with pebble-leather quarter panels',
    description:
      'Crisp two-tone court classic balanced with razor-sharp black collar wings, reinforced heel counter, and dual-lace options.',
    sizes: ['US 7', 'US 8', 'US 9', 'US 10', 'US 11', 'US 12'],
    stock: { 'US 7': 3, 'US 8': 5, 'US 9': 4, 'US 10': 2, 'US 11': 1, 'US 12': 0 },
    detailImageSrc: PEDESTAL_FRAGMENT_IMAGE_SRC,
    wallBox: { leftPct: 67.2, topPct: 26.5, widthPct: 19.2, heightPct: 21.2 },
  },
  {
    id: 'stealth-velocity-low',
    sku: 'SD-104',
    store: 'sole-district',
    name: 'Stealth Velocity Low',
    edition: 'Night Runner',
    priceUsd: 195,
    colorway: 'Jet Black / Platinum Foam',
    material: 'Engineered ripstop knit with dual-density EVA slab',
    description:
      'Featherweight low-profile runner engineered for late-night asphalt response with reflective heel piping and responsive foam.',
    sizes: ['US 7', 'US 8', 'US 9', 'US 10', 'US 11', 'US 12'],
    stock: { 'US 7': 4, 'US 8': 6, 'US 9': 5, 'US 10': 3, 'US 11': 2, 'US 12': 2 },
    detailImageSrc: PEDESTAL_FRAGMENT_IMAGE_SRC,
    wallBox: { leftPct: 17.6, topPct: 57.6, widthPct: 17.4, heightPct: 20.2 },
  },
  {
    id: 'bone-stride-knit',
    sku: 'SD-105',
    store: 'sole-district',
    name: 'Bone Stride Knit',
    edition: 'Minimalist Series',
    priceUsd: 215,
    colorway: 'Warm Alabaster / Limestone',
    material: 'Seamless 3D micro-knit upper & sculpted heel cradle',
    description:
      'Monochromatic alabaster runner crafted with breathable zonal knit tension and an organic rocker outsole for effortless stride.',
    sizes: ['US 7', 'US 8', 'US 9', 'US 10', 'US 11', 'US 12'],
    stock: { 'US 7': 2, 'US 8': 2, 'US 9': 1, 'US 10': 0, 'US 11': 3, 'US 12': 1 },
    detailImageSrc: PEDESTAL_FRAGMENT_IMAGE_SRC,
    wallBox: { leftPct: 40.4, topPct: 59.8, widthPct: 19.4, heightPct: 18.0 },
  },
  {
    id: 'crimson-pulse-low',
    sku: 'SD-106',
    store: 'sole-district',
    name: 'Crimson Pulse Low',
    edition: 'Redline Drop',
    priceUsd: 230,
    colorway: 'Obsidian / Torch Red / Ice White',
    material: 'Perforated suede toe box with traction-locked rubber sole',
    description:
      'Low-cut street icon finished in torch-red heel wraps, obsidian leather quarters, and crisp white midsole contrast.',
    sizes: ['US 7', 'US 8', 'US 9', 'US 10', 'US 11', 'US 12'],
    stock: { 'US 7': 3, 'US 8': 3, 'US 9': 4, 'US 10': 2, 'US 11': 2, 'US 12': 1 },
    detailImageSrc: PEDESTAL_BRED_IMAGE_SRC,
    wallBox: { leftPct: 68.2, topPct: 57.0, widthPct: 19.4, heightPct: 20.6 },
  },
];

export const THREAD_BOUTIQUE_PRODUCTS: readonly StoreProduct[] = [
  {
    id: 'atelier-heavy-hoodie',
    sku: 'TT-201',
    store: 'thread-theory',
    name: 'Atelier Heavyweight Hoodie',
    edition: 'Signature Knit',
    priceUsd: 165,
    colorway: 'Obsidian Black / Gold Crest',
    material: '480gsm organic French terry cotton',
    description:
      'Drop-shoulder studio hoodie featuring minimalist metallic hanger crest embroidery and double-lined hood structure.',
    sizes: ['S', 'M', 'L', 'XL'],
    stock: { S: 3, M: 5, L: 4, XL: 2 },
    detailImageSrc: THREAD_BOUTIQUE_IMAGE_SRC,
    wallBox: { leftPct: 24.5, topPct: 41.5, widthPct: 11.8, heightPct: 28.5 },
  },
  {
    id: 'sandstone-bomber-shirt',
    sku: 'TT-202',
    store: 'thread-theory',
    name: 'Tailored Studio Overshirt',
    edition: 'Capsule 04',
    priceUsd: 190,
    colorway: 'Warm Ivory / Matte Horn',
    material: 'Brushed Japanese cotton twill',
    description:
      'Structured architectural overshirt cut with concealed placket stitching and crisp tailored cuffs.',
    sizes: ['S', 'M', 'L', 'XL'],
    stock: { S: 2, M: 3, L: 1, XL: 0 },
    detailImageSrc: THREAD_BOUTIQUE_IMAGE_SRC,
    wallBox: { leftPct: 51.8, topPct: 42.0, widthPct: 9.2, heightPct: 28.0 },
  },
  {
    id: 'weekender-atelier-duffel',
    sku: 'TT-203',
    store: 'thread-theory',
    name: 'Atelier Leather Weekender',
    edition: 'Limited Carry',
    priceUsd: 340,
    colorway: 'Pitch Black / Brushed Brass',
    material: 'Full-grain pebbled calfskin & ballistic lining',
    description:
      'Carry-on duffel finished with solid brass hardware, padded shoulder strap, and signature Thread Theory crest.',
    sizes: ['One Size'],
    stock: { 'One Size': 2 },
    detailImageSrc: THREAD_BOUTIQUE_IMAGE_SRC,
    wallBox: { leftPct: 64.2, topPct: 22.5, widthPct: 14.5, heightPct: 13.0 },
  },
  {
    id: 'selvedge-denim-stack',
    sku: 'TT-204',
    store: 'thread-theory',
    name: 'Raw Selvedge Denim',
    edition: '14oz Loomstate',
    priceUsd: 210,
    colorway: 'Deep Indigo / Charcoal Wash',
    material: '14oz shuttle-loom Japanese selvedge denim',
    description:
      'Tapered straight-leg denim woven on vintage shuttle looms with custom matte rivets and reinforced pocket bags.',
    sizes: ['30', '32', '34', '36'],
    stock: { '30': 4, '32': 3, '34': 2, '36': 1 },
    detailImageSrc: THREAD_BOUTIQUE_IMAGE_SRC,
    wallBox: { leftPct: 23.0, topPct: 73.5, widthPct: 43.0, heightPct: 14.0 },
  },
];

export interface CartItem {
  product: StoreProduct;
  size: string;
  quantity: number;
}

export function addItemToCart(
  cart: readonly CartItem[],
  product: StoreProduct,
  size: string
): CartItem[] {
  const existingIndex = cart.findIndex(
    (item) => item.product.id === product.id && item.size === size
  );
  if (existingIndex >= 0) {
    return cart.map((item, idx) =>
      idx === existingIndex ? { ...item, quantity: item.quantity + 1 } : item
    );
  }
  return [...cart, { product, size, quantity: 1 }];
}

export function updateCartItemQuantity(
  cart: readonly CartItem[],
  productId: string,
  size: string,
  delta: number
): CartItem[] {
  return cart
    .map((item) =>
      item.product.id === productId && item.size === size
        ? { ...item, quantity: item.quantity + delta }
        : item
    )
    .filter((item) => item.quantity > 0);
}

export function getCartTotalCount(cart: readonly CartItem[]): number {
  return cart.reduce((sum, item) => sum + item.quantity, 0);
}

export function getCartSubtotalUsd(cart: readonly CartItem[]): number {
  return cart.reduce(
    (sum, item) => sum + item.product.priceUsd * item.quantity,
    0
  );
}
