import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import {
  SOLE_WALL_PRODUCTS,
  THREAD_BOUTIQUE_PRODUCTS,
  type CartItem,
  type StoreProduct,
} from '../utils/storeCatalog';
import { OperationType, db, handleFirestoreError } from './firebase';

const ALL_PRODUCTS: readonly StoreProduct[] = [
  ...SOLE_WALL_PRODUCTS,
  ...THREAD_BOUTIQUE_PRODUCTS,
];

function findCatalogProduct(skuOrId: string): StoreProduct | null {
  const needle = skuOrId.trim().toLowerCase();
  for (let i = 0; i < ALL_PRODUCTS.length; i++) {
    const p = ALL_PRODUCTS[i];
    if (p.sku.toLowerCase() === needle || p.id.toLowerCase() === needle) {
      return p;
    }
  }
  return null;
}

export function makeCartDocId(sku: string, size: string): string {
  const cleanSku = sku.replace(/[^a-zA-Z0-9_-]/g, '-');
  const cleanSize = size.trim().replace(/\s+/g, '-').replace(/[^a-zA-Z0-9_-]/g, '');
  return `${cleanSku}_${cleanSize || 'STD'}`.slice(0, 128);
}

export interface PersistedOrderRecord {
  orderId: string;
  itemCount: number;
  totalCostUsd: number;
  queuePosition: number;
  status: string;
  summary: string;
  createdAtMs: number;
}

export async function ensureUserProfile(user: User): Promise<void> {
  if (!user.emailVerified || !user.email) return;

  const profilePath = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);

  try {
    const snap = await getDoc(ref);
    const displayName = (user.displayName ?? '').slice(0, 120);
    const photoURL = (user.photoURL ?? '').slice(0, 512);

    if (!snap.exists()) {
      const payload: Record<string, unknown> = {
        uid: user.uid,
        displayName,
        email: user.email,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (photoURL.length > 0) {
        payload.photoURL = photoURL;
      }
      await setDoc(ref, payload);
      return;
    }

    const existing = snap.data() as { displayName?: string; photoURL?: string };
    const updates: Record<string, unknown> = {};
    if (existing.displayName !== displayName) {
      updates.displayName = displayName;
    }
    if (photoURL.length > 0 && existing.photoURL !== photoURL) {
      updates.photoURL = photoURL;
    }
    if (Object.keys(updates).length > 0) {
      updates.updatedAt = serverTimestamp();
      await updateDoc(ref, updates);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, profilePath);
  }
}

export async function loadUserCart(uid: string): Promise<CartItem[]> {
  const path = `users/${uid}/cartItems`;
  try {
    const q = query(
      collection(db, 'users', uid, 'cartItems'),
      where('ownerId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    const items: CartItem[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data() as {
        sku?: string;
        productId?: string;
        size?: string;
        quantity?: number;
      };
      const product = findCatalogProduct(data.sku ?? data.productId ?? '');
      if (
        product &&
        typeof data.size === 'string' &&
        typeof data.quantity === 'number' &&
        Number.isInteger(data.quantity) &&
        data.quantity >= 1 &&
        data.quantity <= 99
      ) {
        items.push({
          product,
          size: data.size,
          quantity: data.quantity,
        });
      }
    });
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function syncUserCartToFirestore(
  uid: string,
  items: readonly CartItem[]
): Promise<void> {
  const path = `users/${uid}/cartItems`;
  try {
    const q = query(
      collection(db, 'users', uid, 'cartItems'),
      where('ownerId', '==', uid),
      limit(50)
    );
    const existingSnap = await getDocs(q);
    const existingIds = new Set<string>();
    const existingCreatedAt = new Map<string, Timestamp>();
    existingSnap.forEach((docSnap) => {
      existingIds.add(docSnap.id);
      const data = docSnap.data() as { createdAt?: Timestamp };
      if (data.createdAt) {
        existingCreatedAt.set(docSnap.id, data.createdAt);
      }
    });

    const desiredIds = new Set<string>();
    const batch = writeBatch(db);

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const docId = makeCartDocId(item.product.sku, item.size);
      desiredIds.add(docId);
      const ref = doc(db, 'users', uid, 'cartItems', docId);
      const clampedQty = Math.min(99, Math.max(1, Math.floor(item.quantity)));

      if (existingIds.has(docId) && existingCreatedAt.has(docId)) {
        batch.update(ref, {
          quantity: clampedQty,
          unitPriceUsd: item.product.priceUsd,
          productName: item.product.name.slice(0, 120),
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(ref, {
          ownerId: uid,
          sku: item.product.sku,
          productId: item.product.id,
          productName: item.product.name.slice(0, 120),
          store: item.product.store,
          size: item.size.slice(0, 24),
          unitPriceUsd: item.product.priceUsd,
          quantity: clampedQty,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }

    existingIds.forEach((id) => {
      if (!desiredIds.has(id)) {
        batch.delete(doc(db, 'users', uid, 'cartItems', id));
      }
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveOrderToFirestore(
  uid: string,
  order: {
    orderId: string;
    itemCount: number;
    totalCostUsd: number;
    queuePosition: number;
  },
  items: readonly CartItem[]
): Promise<void> {
  const safeOrderId = order.orderId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 48);
  const orderPath = `users/${uid}/orders/${safeOrderId}`;
  const summaryParts: string[] = [];
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    summaryParts.push(`${it.product.sku} (${it.size}) x${it.quantity}`);
  }
  const summary = (summaryParts.join(', ') || 'Store reservation').slice(0, 500);

  try {
    const orderRef = doc(db, 'users', uid, 'orders', safeOrderId);
    await setDoc(orderRef, {
      ownerId: uid,
      orderId: safeOrderId,
      itemCount: Math.max(1, Math.min(500, Math.floor(order.itemCount))),
      totalCostUsd: Math.max(1, Math.min(250000, order.totalCostUsd)),
      queuePosition: Math.max(1, Math.min(1000000, Math.floor(order.queuePosition))),
      status: 'reserved',
      summary,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, orderPath);
  }
}

export async function loadUserOrders(
  uid: string
): Promise<PersistedOrderRecord[]> {
  const path = `users/${uid}/orders`;
  try {
    const q = query(
      collection(db, 'users', uid, 'orders'),
      where('ownerId', '==', uid),
      limit(25)
    );
    const snap = await getDocs(q);
    const records: PersistedOrderRecord[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data() as {
        orderId?: string;
        itemCount?: number;
        totalCostUsd?: number;
        queuePosition?: number;
        status?: string;
        summary?: string;
        createdAt?: Timestamp;
      };
      if (data.orderId && typeof data.totalCostUsd === 'number') {
        records.push({
          orderId: data.orderId,
          itemCount: typeof data.itemCount === 'number' ? data.itemCount : 0,
          totalCostUsd: data.totalCostUsd,
          queuePosition:
            typeof data.queuePosition === 'number' ? data.queuePosition : 1,
          status: data.status ?? 'reserved',
          summary: data.summary ?? '',
          createdAtMs: data.createdAt ? data.createdAt.toMillis() : 0,
        });
      }
    });
    records.sort((a, b) => b.createdAtMs - a.createdAtMs);
    return records;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
