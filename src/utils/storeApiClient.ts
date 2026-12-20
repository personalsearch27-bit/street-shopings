import {
  StoreBackendService,
  type CartSnapshotResponse,
  type OrderRecord,
  type ProductQueryResult,
  type SortAlgorithm,
  type SortDirection,
} from '../backend/cs250DataStructures';
import {
  SOLE_WALL_PRODUCTS,
  THREAD_BOUTIQUE_PRODUCTS,
} from './storeCatalog';

/**
 * Unified CS-250 Store API client.
 * Uses the Express /api/* backend when reachable (AI Studio & Vercel Serverless).
 * If /api/* returns HTML (e.g. static SPA fallback on Vercel), 404, or a network error,
 * seamlessly executes the EXACT same CS-250 StoreBackendService engine locally so
 * Search, Sort, Add to Cart, Undo, Recursive Total, and Orders always work reliably.
 */

const LOCAL_CART_KEY = 'apex_cs250_cart_fallback_v1';
let localEngine: StoreBackendService | null = null;
let localHydrated = false;

function getLocalEngine(): StoreBackendService {
  if (!localEngine) {
    localEngine = new StoreBackendService([
      ...SOLE_WALL_PRODUCTS,
      ...THREAD_BOUTIQUE_PRODUCTS,
    ]);
  }
  if (!localHydrated && typeof window !== 'undefined') {
    localHydrated = true;
    try {
      const raw = window.localStorage.getItem(LOCAL_CART_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Array<{
          sku?: string;
          size?: string;
          qty?: number;
        }>;
        if (Array.isArray(parsed)) {
          for (let i = 0; i < parsed.length; i++) {
            const entry = parsed[i];
            if (
              typeof entry?.sku === 'string' &&
              typeof entry?.size === 'string' &&
              typeof entry?.qty === 'number' &&
              Number.isInteger(entry.qty) &&
              entry.qty > 0 &&
              entry.qty <= 99
            ) {
              for (let q = 0; q < entry.qty; q++) {
                localEngine.addToCart(entry.sku, entry.size);
              }
            }
          }
        }
      }
    } catch {
      // Ignore corrupt localStorage
    }
  }
  return localEngine;
}

function persistLocalCart(cart: CartSnapshotResponse): void {
  if (typeof window === 'undefined') return;
  try {
    const compact: Array<{ sku: string; size: string; qty: number }> = [];
    for (let i = 0; i < cart.items.length; i++) {
      compact.push({
        sku: cart.items[i].product.sku,
        size: cart.items[i].size,
        qty: cart.items[i].quantity,
      });
    }
    window.localStorage.setItem(LOCAL_CART_KEY, JSON.stringify(compact));
  } catch {
    // Ignore storage quota errors
  }
}

export function hydrateLocalCartFromItems(
  items: ReadonlyArray<{ sku: string; size: string; quantity: number }>
): CartSnapshotResponse {
  const engine = getLocalEngine();
  engine.clearCart();
  for (let i = 0; i < items.length; i++) {
    const entry = items[i];
    const safeQty = Math.min(99, Math.max(0, Math.floor(entry.quantity)));
    for (let q = 0; q < safeQty; q++) {
      engine.addToCart(entry.sku, entry.size);
    }
  }
  const snapshot = engine.getCartState();
  persistLocalCart(snapshot);
  return snapshot;
}

async function tryFetchJson<T>(
  url: string,
  init?: RequestInit
): Promise<{ hit: true; ok: boolean; status: number; data: T } | { hit: false }> {
  try {
    const res = await fetch(url, init);
    const contentType = res.headers.get('content-type') ?? '';
    if (!contentType.includes('application/json')) {
      // Static hosts (like Vercel without serverless routing) return index.html (200 text/html)
      return { hit: false };
    }
    const data = (await res.json()) as T;
    if (res.status === 404 && (data as { error?: string })?.error !== 'Product not found.') {
      return { hit: false };
    }
    return { hit: true, ok: res.ok, status: res.status, data };
  } catch {
    return { hit: false };
  }
}

export async function queryCatalogProducts(options: {
  query?: string;
  sort?: SortDirection;
  algo?: SortAlgorithm;
  store?: 'all' | 'sole-district' | 'thread-theory';
  signal?: AbortSignal;
}): Promise<ProductQueryResult> {
  const params = new URLSearchParams();
  if (options.query && options.query.trim().length > 0) {
    params.set('q', options.query.trim());
  }
  if (options.sort && options.sort !== 'none') {
    params.set('sort', options.sort);
    params.set('algo', options.algo === 'quick' ? 'quick' : 'merge');
  }
  params.set('store', options.store ?? 'all');

  const remote = await tryFetchJson<ProductQueryResult>(
    `/api/products?${params.toString()}`,
    { signal: options.signal }
  );
  if (remote.hit && remote.ok) {
    return remote.data;
  }
  if (options.signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }
  return getLocalEngine().searchAndSortProducts({
    query: options.query,
    sort: options.sort,
    algo: options.algo,
    store: options.store,
  });
}

export async function fetchCartState(): Promise<CartSnapshotResponse> {
  const remote = await tryFetchJson<CartSnapshotResponse>('/api/cart');
  if (remote.hit && remote.ok) {
    return remote.data;
  }
  return getLocalEngine().getCartState();
}

export async function addCartItemRequest(
  productIdOrSku: string,
  size: string
): Promise<
  { ok: true; cart: CartSnapshotResponse } | { ok: false; error: string }
> {
  const remote = await tryFetchJson<CartSnapshotResponse & { error?: string }>(
    '/api/cart/items',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ productId: productIdOrSku, size }),
    }
  );
  if (remote.hit) {
    if (remote.ok) return { ok: true, cart: remote.data };
    return { ok: false, error: remote.data?.error ?? 'Could not add item.' };
  }
  const local = getLocalEngine().addToCart(productIdOrSku, size);
  if (local.ok) persistLocalCart(local.cart);
  return local;
}

export async function updateCartItemRequest(
  productIdOrSku: string,
  size: string,
  delta: number
): Promise<
  { ok: true; cart: CartSnapshotResponse } | { ok: false; error: string }
> {
  const remote = await tryFetchJson<CartSnapshotResponse & { error?: string }>(
    '/api/cart/items',
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ productId: productIdOrSku, size, delta }),
    }
  );
  if (remote.hit) {
    if (remote.ok) return { ok: true, cart: remote.data };
    return { ok: false, error: remote.data?.error ?? 'Could not update item.' };
  }
  const local = getLocalEngine().updateCartQuantity(productIdOrSku, size, delta);
  if (local.ok) persistLocalCart(local.cart);
  return local;
}

export async function undoCartRequest(): Promise<CartSnapshotResponse> {
  const remote = await tryFetchJson<CartSnapshotResponse>('/api/cart/undo', {
    method: 'POST',
  });
  if (remote.hit && remote.ok) {
    return remote.data;
  }
  const cart = getLocalEngine().undoLastCartAction();
  persistLocalCart(cart);
  return cart;
}

export async function clearCartRequest(): Promise<CartSnapshotResponse> {
  const remote = await tryFetchJson<CartSnapshotResponse>('/api/cart', {
    method: 'DELETE',
  });
  if (remote.hit && remote.ok) {
    return remote.data;
  }
  const cart = getLocalEngine().clearCart();
  persistLocalCart(cart);
  return cart;
}

export async function placeOrderRequest(): Promise<
  | { ok: true; order: OrderRecord; cart: CartSnapshotResponse }
  | { ok: false; error: string }
> {
  const remote = await tryFetchJson<{
    order: OrderRecord;
    cart: CartSnapshotResponse;
    error?: string;
  }>('/api/orders', { method: 'POST' });
  if (remote.hit) {
    if (remote.ok) return { ok: true, order: remote.data.order, cart: remote.data.cart };
    return { ok: false, error: remote.data?.error ?? 'Could not reserve order.' };
  }
  const local = getLocalEngine().placeOrder();
  if (local.ok) persistLocalCart(local.cart);
  return local;
}
