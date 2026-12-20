import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SOLE_WALL_PRODUCTS,
  THREAD_BOUTIQUE_PRODUCTS,
} from '../utils/storeCatalog';
import {
  CartUndoStack,
  DynamicVector,
  OrderQueue,
  ProductHashTable,
  ProductRecord,
  ShoppingCartLinkedList,
  StoreBackendService,
  binarySearchProductBySku,
  calculateTotalCostRecursive,
  calculateTotalItemsRecursive,
  linearSearchProducts,
  mergeSortProductsByPrice,
  mergeSortProductsBySku,
  quickSortProductsByPrice,
} from './cs250DataStructures';

const ALL_PRODUCTS = [...SOLE_WALL_PRODUCTS, ...THREAD_BOUTIQUE_PRODUCTS];

test('DynamicVector supports pushBack, grow, getAt, setAt, insertAt, removeAt, popBack', () => {
  const vec = new DynamicVector<number>(2);
  vec.pushBack(10);
  vec.pushBack(20);
  vec.pushBack(30); // triggers grow
  assert.equal(vec.size(), 3);
  assert.equal(vec.getAt(1), 20);
  vec.setAt(1, 25);
  assert.equal(vec.getAt(1), 25);
  vec.insertAt(1, 15);
  assert.deepEqual(vec.toArray(), [10, 15, 25, 30]);
  assert.equal(vec.removeAt(2), 25);
  assert.deepEqual(vec.toArray(), [10, 15, 30]);
  assert.equal(vec.popBack(), 30);
  assert.deepEqual(vec.toArray(), [10, 15]);
});

test('ShoppingCartLinkedList supports insertAtFront, insertAtEnd, deleteHead, deleteTail, and recursive totals', () => {
  const list = new ShoppingCartLinkedList();
  const p1 = new ProductRecord(SOLE_WALL_PRODUCTS[0]); // 265
  const p2 = new ProductRecord(SOLE_WALL_PRODUCTS[1]); // 310
  const p3 = new ProductRecord(SOLE_WALL_PRODUCTS[3]); // 195

  list.insertAtFront(p1, 'US 9', 1);
  list.insertAtEnd(p2, 'US 10', 2);
  list.insertAtFront(p3, 'US 8', 1);

  assert.equal(list.getLength(), 3);
  assert.equal(calculateTotalItemsRecursive(list.getHead()), 4);
  assert.equal(calculateTotalCostRecursive(list.getHead()), 195 + 265 + 310 * 2);

  const removedHead = list.deleteHead();
  assert.equal(removedHead?.product.sku, p3.sku);
  const removedTail = list.deleteTail();
  assert.equal(removedTail?.product.sku, p2.sku);
  assert.equal(list.getLength(), 1);
  assert.equal(calculateTotalCostRecursive(list.getHead()), 265);
});

test('ProductHashTable resolves collisions cleanly and looks up by id or sku', () => {
  const table = new ProductHashTable(5); // intentionally small to force chaining collisions
  for (let i = 0; i < ALL_PRODUCTS.length; i++) {
    const rec = new ProductRecord(ALL_PRODUCTS[i]);
    table.insert(rec.id, rec);
    table.insert(rec.sku, rec);
  }
  assert.equal(table.get('sd-101')?.name, 'Chicago Apex 1 High');
  assert.equal(table.get('chicago-apex-high')?.sku, 'SD-101');
  assert.equal(table.get('TT-203')?.priceUsd, 340);
  assert.equal(table.get('missing-id'), null);
});

test('Merge Sort and Quick Sort sort products accurately by price asc and desc', () => {
  const mergeAsc = ALL_PRODUCTS.map((p) => new ProductRecord(p));
  mergeSortProductsByPrice(mergeAsc, 0, mergeAsc.length - 1, true);
  for (let i = 1; i < mergeAsc.length; i++) {
    assert.ok(mergeAsc[i - 1].priceUsd <= mergeAsc[i].priceUsd);
  }

  const quickDesc = ALL_PRODUCTS.map((p) => new ProductRecord(p));
  quickSortProductsByPrice(quickDesc, 0, quickDesc.length - 1, false);
  for (let i = 1; i < quickDesc.length; i++) {
    assert.ok(quickDesc[i - 1].priceUsd >= quickDesc[i].priceUsd);
  }
  assert.equal(quickDesc[0].priceUsd, 340);
  assert.equal(mergeAsc[0].priceUsd, 165);
});

test('Binary Search by SKU and Linear Search by name return expected results', () => {
  const recs = ALL_PRODUCTS.map((p) => new ProductRecord(p));
  mergeSortProductsBySku(recs, 0, recs.length - 1);

  assert.equal(binarySearchProductBySku(recs, 'SD-104')?.id, 'stealth-velocity-low');
  assert.equal(binarySearchProductBySku(recs, 'tt-202')?.sku, 'TT-202');
  assert.equal(binarySearchProductBySku(recs, 'XX-999'), null);

  const hoodMatches = linearSearchProducts(recs, 'hoodie');
  assert.equal(hoodMatches.length, 1);
  assert.equal(hoodMatches[0].sku, 'TT-201');

  const highMatches = linearSearchProducts(recs, 'high');
  assert.equal(highMatches.length, 2);
});

test('CartUndoStack (LIFO) and OrderQueue (FIFO) maintain strict ordering', () => {
  const stack = new CartUndoStack(10);
  const p = new ProductRecord(SOLE_WALL_PRODUCTS[0]);
  const s1 = new ShoppingCartLinkedList();
  s1.insertAtEnd(p, 'US 9', 1);
  const s2 = new ShoppingCartLinkedList();
  s2.insertAtEnd(p, 'US 9', 2);
  stack.push(s1);
  stack.push(s2);
  assert.equal(stack.pop()?.getHead()?.quantity, 2);
  assert.equal(stack.pop()?.getHead()?.quantity, 1);
  assert.equal(stack.isEmpty(), true);

  const queue = new OrderQueue();
  queue.enqueue({
    orderId: 'ORD-1',
    items: [],
    itemCount: 1,
    totalCostUsd: 100,
    queuePosition: 1,
    createdAtIso: '2026-01-01T00:00:00Z',
  });
  queue.enqueue({
    orderId: 'ORD-2',
    items: [],
    itemCount: 2,
    totalCostUsd: 200,
    queuePosition: 2,
    createdAtIso: '2026-01-01T00:01:00Z',
  });
  assert.equal(queue.dequeue()?.orderId, 'ORD-1');
  assert.equal(queue.dequeue()?.orderId, 'ORD-2');
  assert.equal(queue.isEmpty(), true);
});

test('StoreBackendService handles full search, sort, add, recursive total, undo, and checkout flow', () => {
  const service = new StoreBackendService(ALL_PRODUCTS);

  // Search by SKU uses Binary Search
  const bySku = service.searchAndSortProducts({ query: 'SD-101' });
  assert.equal(bySku.searchMethod, 'binary-search');
  assert.equal(bySku.products.length, 1);
  assert.equal(bySku.products[0].sku, 'SD-101');

  // Search by Name uses Linear Search + Quick Sort
  const byName = service.searchAndSortProducts({
    query: 'low',
    sort: 'asc',
    algo: 'quick',
  });
  assert.equal(byName.searchMethod, 'linear-search');
  assert.equal(byName.sortMethod, 'quick-sort');
  assert.ok(byName.products.length >= 2);
  assert.ok(byName.products[0].priceUsd <= byName.products[1].priceUsd);

  // Add items to cart linked list
  const add1 = service.addToCart('SD-101', 'US 10');
  assert.equal(add1.ok, true);
  if (!add1.ok) return;
  assert.equal(add1.cart.totalItems, 1);
  assert.equal(add1.cart.totalCostUsd, 265);

  const add2 = service.addToCart('TT-201', 'L');
  assert.equal(add2.ok, true);
  if (!add2.ok) return;
  assert.equal(add2.cart.totalItems, 2);
  assert.equal(add2.cart.totalCostUsd, 265 + 165);

  // Reject invalid size
  const badSize = service.addToCart('SD-101', 'US 99');
  assert.equal(badSize.ok, false);

  // Undo last addition via LIFO stack
  const undone = service.undoLastCartAction();
  assert.equal(undone.totalItems, 1);
  assert.equal(undone.totalCostUsd, 265);

  // Place order via FIFO queue
  const checkout = service.placeOrder();
  assert.equal(checkout.ok, true);
  if (!checkout.ok) return;
  assert.equal(checkout.order.totalCostUsd, 265);
  assert.equal(checkout.order.queuePosition, 1);
  assert.equal(checkout.cart.totalItems, 0);
});

test('StoreBackendService tracks per-size inventory on add, block, undo, clear, and checkout', () => {
  const service = new StoreBackendService(ALL_PRODUCTS);
  const initialStock = service.getCartState().inventory['SD-101']['US 10'];
  assert.equal(initialStock, 2);

  // Sold-out size is rejected immediately
  const soldOut = service.addToCart('SD-101', 'US 11');
  assert.equal(soldOut.ok, false);

  // Adding decrements available stock down to 0
  const a1 = service.addToCart('SD-101', 'US 10');
  assert.equal(a1.ok, true);
  if (!a1.ok) return;
  assert.equal(a1.cart.inventory['SD-101']['US 10'], 1);

  const a2 = service.addToCart('SD-101', 'US 10');
  assert.equal(a2.ok, true);
  if (!a2.ok) return;
  assert.equal(a2.cart.inventory['SD-101']['US 10'], 0);

  // Third add is blocked once stock hits 0
  const blocked = service.addToCart('SD-101', 'US 10');
  assert.equal(blocked.ok, false);

  // Undo restores stock from 0 -> 1
  const afterUndo = service.undoLastCartAction();
  assert.equal(afterUndo.inventory['SD-101']['US 10'], 1);

  // Decrement removes item and restores stock to 2
  const dec = service.updateCartQuantity('SD-101', 'US 10', -1);
  assert.equal(dec.ok, true);
  if (!dec.ok) return;
  assert.equal(dec.cart.inventory['SD-101']['US 10'], 2);

  // Checkout keeps reserved stock deducted
  service.addToCart('TT-203', 'One Size'); // 2 -> 1
  const ord = service.placeOrder();
  assert.equal(ord.ok, true);
  if (!ord.ok) return;
  assert.equal(ord.cart.inventory['TT-203']['One Size'], 1);
});
