import type { CartItem, StoreProduct } from '../utils/storeCatalog';

/**
 * CS-250 Data Structures and Algorithms Backend Engine
 * Strictly implements ONLY structures and algorithms from the CS-250 lectures:
 *  - Lecture 1:  OOP (Classes, Encapsulation, Constructors, Methods)
 *  - Lecture 2:  Arrays (Fixed-size indexed buffers, for-loop traversal)
 *  - Lecture 3:  Vectors (Dynamic resizable array: pushBack, at, setAt, erase, size)
 *  - Lecture 4:  Linked Lists (Singly linked nodes, while-loop traversal)
 *  - Lecture 5:  Linked List Operations (insertAtFront, insertAtEnd, deleteHead, deleteTail)
 *  - Lecture 6:  Stacks (LIFO undo stack) and Queues (FIFO checkout queue)
 *  - Lecture 7:  Recursion (Base case + recursive step for total cost & item count)
 *  - Lecture 9:  Merge Sort (Divide & conquer with L/R temporary arrays)
 *  - Lecture 10: Quick Sort (Lomuto partition with pivot = arr[high])
 *  - Lecture 11: Search Algorithms (Linear Search & Binary Search)
 *  - Lecture 12: Hashing (Separate chaining hash table with ASCII folding modulo hash)
 *
 * No JavaScript built-in .sort(), .filter(), .find(), .reduce(), .map(), Map, or Set are used.
 */

// ---------------------------------------------------------------------------
// Lecture 1 (OOP): Product Record Class
// ---------------------------------------------------------------------------
export class ProductRecord {
  public readonly id: string;
  public readonly sku: string;
  public readonly store: 'sole-district' | 'thread-theory';
  public readonly name: string;
  public readonly edition: string;
  public readonly priceUsd: number;
  public readonly colorway: string;
  public readonly material: string;
  public readonly description: string;
  public readonly sizes: readonly string[];
  private readonly stockCounts: number[];
  public readonly detailImageSrc: string;
  public readonly wallBox: StoreProduct['wallBox'];

  constructor(source: StoreProduct) {
    this.id = source.id;
    this.sku = source.sku;
    this.store = source.store;
    this.name = source.name;
    this.edition = source.edition;
    this.priceUsd = source.priceUsd;
    this.colorway = source.colorway;
    this.material = source.material;
    this.description = source.description;
    // Copy sizes & parallel stock arrays using explicit index loops (Lecture 2)
    const sizeCopy: string[] = new Array(source.sizes.length);
    const stockCopy: number[] = new Array(source.sizes.length);
    for (let i = 0; i < source.sizes.length; i++) {
      sizeCopy[i] = source.sizes[i];
      const rawQty = source.stock[source.sizes[i]];
      stockCopy[i] = typeof rawQty === 'number' && rawQty > 0 ? Math.floor(rawQty) : 0;
    }
    this.sizes = sizeCopy;
    this.stockCounts = stockCopy;
    this.detailImageSrc = source.detailImageSrc;
    this.wallBox = {
      leftPct: source.wallBox.leftPct,
      topPct: source.wallBox.topPct,
      widthPct: source.wallBox.widthPct,
      heightPct: source.wallBox.heightPct,
    };
  }

  public findSizeIndex(size: string): number {
    for (let i = 0; i < this.sizes.length; i++) {
      if (this.sizes[i] === size) {
        return i;
      }
    }
    return -1;
  }

  public hasSize(size: string): boolean {
    return this.findSizeIndex(size) !== -1;
  }

  public getStock(size: string): number {
    const idx = this.findSizeIndex(size);
    return idx === -1 ? 0 : this.stockCounts[idx];
  }

  public getTotalStock(): number {
    let total = 0;
    for (let i = 0; i < this.stockCounts.length; i++) {
      total += this.stockCounts[i];
    }
    return total;
  }

  public decrementStock(size: string, qty: number = 1): boolean {
    const idx = this.findSizeIndex(size);
    if (idx === -1 || qty <= 0 || this.stockCounts[idx] < qty) {
      return false;
    }
    this.stockCounts[idx] = this.stockCounts[idx] - qty;
    return true;
  }

  public restoreStock(size: string, qty: number = 1): void {
    const idx = this.findSizeIndex(size);
    if (idx === -1 || qty <= 0) {
      return;
    }
    this.stockCounts[idx] = this.stockCounts[idx] + qty;
  }

  public getStockSnapshot(): Record<string, number> {
    const snap: Record<string, number> = {};
    for (let i = 0; i < this.sizes.length; i++) {
      snap[this.sizes[i]] = this.stockCounts[i];
    }
    return snap;
  }

  public toPlainObject(): StoreProduct {
    const sizeCopy: string[] = new Array(this.sizes.length);
    for (let i = 0; i < this.sizes.length; i++) {
      sizeCopy[i] = this.sizes[i];
    }
    return {
      id: this.id,
      sku: this.sku,
      store: this.store,
      name: this.name,
      edition: this.edition,
      priceUsd: this.priceUsd,
      colorway: this.colorway,
      material: this.material,
      description: this.description,
      sizes: sizeCopy,
      stock: this.getStockSnapshot(),
      detailImageSrc: this.detailImageSrc,
      wallBox: {
        leftPct: this.wallBox.leftPct,
        topPct: this.wallBox.topPct,
        widthPct: this.wallBox.widthPct,
        heightPct: this.wallBox.heightPct,
      },
    };
  }
}

// ---------------------------------------------------------------------------
// Lectures 2 & 3 (Arrays & Vectors): Dynamic Resizable Array Wrapper
// ---------------------------------------------------------------------------
export class DynamicVector<T> {
  private buffer: Array<T | undefined>;
  private count: number;
  private capacity: number;

  constructor(initialCapacity: number = 8) {
    this.capacity = initialCapacity > 0 ? initialCapacity : 8;
    this.buffer = new Array<T | undefined>(this.capacity);
    this.count = 0;
  }

  private grow(): void {
    const newCapacity = this.capacity * 2;
    const nextBuffer = new Array<T | undefined>(newCapacity);
    for (let i = 0; i < this.count; i++) {
      nextBuffer[i] = this.buffer[i];
    }
    this.buffer = nextBuffer;
    this.capacity = newCapacity;
  }

  public size(): number {
    return this.count;
  }

  public isEmpty(): boolean {
    return this.count === 0;
  }

  public pushBack(value: T): void {
    if (this.count >= this.capacity) {
      this.grow();
    }
    this.buffer[this.count] = value;
    this.count++;
  }

  public popBack(): T | null {
    if (this.count === 0) {
      return null;
    }
    this.count--;
    const value = this.buffer[this.count];
    this.buffer[this.count] = undefined;
    return value === undefined ? null : value;
  }

  public getAt(index: number): T {
    if (index < 0 || index >= this.count) {
      throw new RangeError(`Vector index out of bounds: ${index}`);
    }
    return this.buffer[index] as T;
  }

  public setAt(index: number, value: T): void {
    if (index < 0 || index >= this.count) {
      throw new RangeError(`Vector index out of bounds: ${index}`);
    }
    this.buffer[index] = value;
  }

  public insertAt(index: number, value: T): void {
    if (index < 0 || index > this.count) {
      throw new RangeError(`Vector insert index out of bounds: ${index}`);
    }
    if (this.count >= this.capacity) {
      this.grow();
    }
    for (let i = this.count; i > index; i--) {
      this.buffer[i] = this.buffer[i - 1];
    }
    this.buffer[index] = value;
    this.count++;
  }

  public removeAt(index: number): T {
    if (index < 0 || index >= this.count) {
      throw new RangeError(`Vector remove index out of bounds: ${index}`);
    }
    const removed = this.buffer[index] as T;
    for (let i = index; i < this.count - 1; i++) {
      this.buffer[i] = this.buffer[i + 1];
    }
    this.count--;
    this.buffer[this.count] = undefined;
    return removed;
  }

  public toArray(): T[] {
    const out: T[] = new Array<T>(this.count);
    for (let i = 0; i < this.count; i++) {
      out[i] = this.buffer[i] as T;
    }
    return out;
  }
}

// ---------------------------------------------------------------------------
// Lectures 4 & 5 (Linked Lists & Operations): Singly Linked List Shopping Cart
// ---------------------------------------------------------------------------
export class CartNode {
  public product: ProductRecord;
  public size: string;
  public quantity: number;
  public next: CartNode | null;

  constructor(
    product: ProductRecord,
    size: string,
    quantity: number,
    next: CartNode | null = null
  ) {
    this.product = product;
    this.size = size;
    this.quantity = quantity;
    this.next = next;
  }
}

export class ShoppingCartLinkedList {
  private head: CartNode | null = null;
  private length: number = 0;

  public getHead(): CartNode | null {
    return this.head;
  }

  public getLength(): number {
    return this.length;
  }

  public isEmpty(): boolean {
    return this.head === null;
  }

  // O(1) insertion at front (Lecture 5)
  public insertAtFront(
    product: ProductRecord,
    size: string,
    quantity: number
  ): CartNode {
    const newNode = new CartNode(product, size, quantity, this.head);
    this.head = newNode;
    this.length++;
    return newNode;
  }

  // O(n) insertion at end (Lecture 5)
  public insertAtEnd(
    product: ProductRecord,
    size: string,
    quantity: number
  ): CartNode {
    const newNode = new CartNode(product, size, quantity, null);
    if (this.head === null) {
      this.head = newNode;
      this.length++;
      return newNode;
    }
    let temp: CartNode = this.head;
    while (temp.next !== null) {
      temp = temp.next;
    }
    temp.next = newNode;
    this.length++;
    return newNode;
  }

  // O(1) delete head (Lecture 5)
  public deleteHead(): CartNode | null {
    if (this.head === null) {
      return null;
    }
    const removed = this.head;
    this.head = this.head.next;
    removed.next = null;
    this.length--;
    return removed;
  }

  // O(n) delete tail (Lecture 5)
  public deleteTail(): CartNode | null {
    if (this.head === null) {
      return null;
    }
    if (this.head.next === null) {
      const only = this.head;
      this.head = null;
      this.length--;
      return only;
    }
    let temp: CartNode = this.head;
    while (temp.next !== null && temp.next.next !== null) {
      temp = temp.next;
    }
    const removed = temp.next;
    temp.next = null;
    this.length--;
    return removed;
  }

  // Traverse with while-loop to locate matching (productId, size) node (Lecture 4)
  public findNode(productId: string, size: string): CartNode | null {
    let temp: CartNode | null = this.head;
    while (temp !== null) {
      if (
        (temp.product.id === productId || temp.product.sku === productId) &&
        temp.size === size
      ) {
        return temp;
      }
      temp = temp.next;
    }
    return null;
  }

  public deleteByProductAndSize(productId: string, size: string): boolean {
    if (this.head === null) {
      return false;
    }
    if (
      (this.head.product.id === productId ||
        this.head.product.sku === productId) &&
      this.head.size === size
    ) {
      this.deleteHead();
      return true;
    }
    let prev: CartNode = this.head;
    let curr: CartNode | null = this.head.next;
    while (curr !== null) {
      if (
        (curr.product.id === productId || curr.product.sku === productId) &&
        curr.size === size
      ) {
        prev.next = curr.next;
        curr.next = null;
        this.length--;
        return true;
      }
      prev = curr;
      curr = curr.next;
    }
    return false;
  }

  public addOrIncrement(product: ProductRecord, size: string): CartNode {
    const existing = this.findNode(product.id, size);
    if (existing !== null) {
      existing.quantity = existing.quantity + 1;
      return existing;
    }
    return this.insertAtEnd(product, size, 1);
  }

  public updateQuantity(
    productId: string,
    size: string,
    delta: number
  ): boolean {
    const existing = this.findNode(productId, size);
    if (existing === null) {
      return false;
    }
    const nextQty = existing.quantity + delta;
    if (nextQty <= 0) {
      return this.deleteByProductAndSize(productId, size);
    }
    existing.quantity = nextQty > 99 ? 99 : nextQty;
    return true;
  }

  public clear(): void {
    this.head = null;
    this.length = 0;
  }

  public clone(): ShoppingCartLinkedList {
    const copy = new ShoppingCartLinkedList();
    let temp: CartNode | null = this.head;
    while (temp !== null) {
      copy.insertAtEnd(temp.product, temp.size, temp.quantity);
      temp = temp.next;
    }
    return copy;
  }

  public toArray(): CartItem[] {
    const out: CartItem[] = new Array<CartItem>(this.length);
    let idx = 0;
    let temp: CartNode | null = this.head;
    while (temp !== null) {
      out[idx] = {
        product: temp.product.toPlainObject(),
        size: temp.size,
        quantity: temp.quantity,
      };
      idx++;
      temp = temp.next;
    }
    return out;
  }
}

// ---------------------------------------------------------------------------
// Lecture 7 (Recursion): Calculate Total Shopping Cost & Total Item Count
// ---------------------------------------------------------------------------
export function calculateTotalCostRecursive(node: CartNode | null): number {
  if (node === null) {
    return 0;
  }
  const lineCost = node.product.priceUsd * node.quantity;
  return lineCost + calculateTotalCostRecursive(node.next);
}

export function calculateTotalItemsRecursive(node: CartNode | null): number {
  if (node === null) {
    return 0;
  }
  return node.quantity + calculateTotalItemsRecursive(node.next);
}

// ---------------------------------------------------------------------------
// Lecture 6 (Stacks & Queues): LIFO Undo Stack & FIFO Order Queue
// ---------------------------------------------------------------------------
class StackNode<T> {
  public data: T;
  public next: StackNode<T> | null;

  constructor(data: T, next: StackNode<T> | null = null) {
    this.data = data;
    this.next = next;
  }
}

export class CartUndoStack {
  private topNode: StackNode<ShoppingCartLinkedList> | null = null;
  private count: number = 0;
  private readonly maxDepth: number;

  constructor(maxDepth: number = 25) {
    this.maxDepth = maxDepth;
  }

  public push(snapshot: ShoppingCartLinkedList): void {
    const node = new StackNode(snapshot, this.topNode);
    this.topNode = node;
    this.count++;
    if (this.count > this.maxDepth) {
      // Trim oldest bottom node via traversal to keep bounded memory
      let curr: StackNode<ShoppingCartLinkedList> | null = this.topNode;
      let steps = 0;
      while (curr !== null && steps < this.maxDepth - 1) {
        curr = curr.next;
        steps++;
      }
      if (curr !== null) {
        curr.next = null;
        this.count = this.maxDepth;
      }
    }
  }

  public pop(): ShoppingCartLinkedList | null {
    if (this.topNode === null) {
      return null;
    }
    const popped = this.topNode.data;
    this.topNode = this.topNode.next;
    this.count--;
    return popped;
  }

  public peek(): ShoppingCartLinkedList | null {
    return this.topNode === null ? null : this.topNode.data;
  }

  public isEmpty(): boolean {
    return this.topNode === null;
  }

  public size(): number {
    return this.count;
  }
}

export interface OrderRecord {
  orderId: string;
  items: CartItem[];
  itemCount: number;
  totalCostUsd: number;
  queuePosition: number;
  createdAtIso: string;
}

class QueueNode<T> {
  public data: T;
  public next: QueueNode<T> | null;

  constructor(data: T, next: QueueNode<T> | null = null) {
    this.data = data;
    this.next = next;
  }
}

export class OrderQueue {
  private frontNode: QueueNode<OrderRecord> | null = null;
  private rearNode: QueueNode<OrderRecord> | null = null;
  private count: number = 0;

  public enqueue(order: OrderRecord): void {
    const node = new QueueNode(order, null);
    if (this.rearNode === null) {
      this.frontNode = node;
      this.rearNode = node;
    } else {
      this.rearNode.next = node;
      this.rearNode = node;
    }
    this.count++;
  }

  public dequeue(): OrderRecord | null {
    if (this.frontNode === null) {
      return null;
    }
    const value = this.frontNode.data;
    this.frontNode = this.frontNode.next;
    if (this.frontNode === null) {
      this.rearNode = null;
    }
    this.count--;
    return value;
  }

  public front(): OrderRecord | null {
    return this.frontNode === null ? null : this.frontNode.data;
  }

  public isEmpty(): boolean {
    return this.frontNode === null;
  }

  public size(): number {
    return this.count;
  }
}

// ---------------------------------------------------------------------------
// Lecture 12 (Hashing): Separate Chaining Hash Table for O(1) Lookup by ID/SKU
// ---------------------------------------------------------------------------
class HashBucketNode {
  public key: string;
  public value: ProductRecord;
  public next: HashBucketNode | null;

  constructor(
    key: string,
    value: ProductRecord,
    next: HashBucketNode | null = null
  ) {
    this.key = key;
    this.value = value;
    this.next = next;
  }
}

function normalizeText(input: string): string {
  let result = '';
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    if (code >= 65 && code <= 90) {
      result += String.fromCharCode(code + 32);
    } else {
      result += input[i];
    }
  }
  return result.trim();
}

export class ProductHashTable {
  private readonly capacity: number;
  private readonly buckets: Array<HashBucketNode | null>;

  constructor(capacity: number = 13) {
    this.capacity = capacity > 0 ? capacity : 13;
    this.buckets = new Array<HashBucketNode | null>(this.capacity);
    for (let i = 0; i < this.capacity; i++) {
      this.buckets[i] = null;
    }
  }

  // ASCII sum folding + prime modulo hash function: h(k) = sum(chars) % capacity
  private hash(rawKey: string): number {
    const key = normalizeText(rawKey);
    let sum = 0;
    for (let i = 0; i < key.length; i++) {
      sum = sum + key.charCodeAt(i) * (i + 1);
    }
    return sum % this.capacity;
  }

  public insert(rawKey: string, value: ProductRecord): void {
    const key = normalizeText(rawKey);
    const index = this.hash(key);
    let curr = this.buckets[index];
    while (curr !== null) {
      if (curr.key === key) {
        curr.value = value;
        return;
      }
      curr = curr.next;
    }
    // Insert at front of collision chain (Lecture 5 + Lecture 12)
    this.buckets[index] = new HashBucketNode(key, value, this.buckets[index]);
  }

  public get(rawKey: string): ProductRecord | null {
    const key = normalizeText(rawKey);
    if (key.length === 0) {
      return null;
    }
    const index = this.hash(key);
    let curr = this.buckets[index];
    while (curr !== null) {
      if (curr.key === key) {
        return curr.value;
      }
      curr = curr.next;
    }
    return null;
  }

  public getBucketDistribution(): number[] {
    const counts: number[] = new Array<number>(this.capacity);
    for (let i = 0; i < this.capacity; i++) {
      let c = 0;
      let curr = this.buckets[i];
      while (curr !== null) {
        c++;
        curr = curr.next;
      }
      counts[i] = c;
    }
    return counts;
  }
}

// ---------------------------------------------------------------------------
// Lecture 9 (Merge Sort): Divide & Conquer Sort by Price and by SKU ID
// ---------------------------------------------------------------------------
function mergeByPrice(
  arr: ProductRecord[],
  left: number,
  mid: number,
  right: number,
  ascending: boolean
): void {
  const n1 = mid - left + 1;
  const n2 = right - mid;

  const L: ProductRecord[] = new Array<ProductRecord>(n1);
  const R: ProductRecord[] = new Array<ProductRecord>(n2);

  for (let i = 0; i < n1; i++) {
    L[i] = arr[left + i];
  }
  for (let j = 0; j < n2; j++) {
    R[j] = arr[mid + 1 + j];
  }

  let i = 0;
  let j = 0;
  let k = left;

  while (i < n1 && j < n2) {
    const takeLeft = ascending
      ? L[i].priceUsd <= R[j].priceUsd
      : L[i].priceUsd >= R[j].priceUsd;
    if (takeLeft) {
      arr[k] = L[i];
      i++;
    } else {
      arr[k] = R[j];
      j++;
    }
    k++;
  }

  while (i < n1) {
    arr[k] = L[i];
    i++;
    k++;
  }
  while (j < n2) {
    arr[k] = R[j];
    j++;
    k++;
  }
}

export function mergeSortProductsByPrice(
  arr: ProductRecord[],
  left: number,
  right: number,
  ascending: boolean
): void {
  if (left >= right) {
    return;
  }
  const mid = Math.floor(left + (right - left) / 2);
  mergeSortProductsByPrice(arr, left, mid, ascending);
  mergeSortProductsByPrice(arr, mid + 1, right, ascending);
  mergeByPrice(arr, left, mid, right, ascending);
}

function mergeBySku(
  arr: ProductRecord[],
  left: number,
  mid: number,
  right: number
): void {
  const n1 = mid - left + 1;
  const n2 = right - mid;

  const L: ProductRecord[] = new Array<ProductRecord>(n1);
  const R: ProductRecord[] = new Array<ProductRecord>(n2);

  for (let i = 0; i < n1; i++) {
    L[i] = arr[left + i];
  }
  for (let j = 0; j < n2; j++) {
    R[j] = arr[mid + 1 + j];
  }

  let i = 0;
  let j = 0;
  let k = left;

  while (i < n1 && j < n2) {
    if (normalizeText(L[i].sku) <= normalizeText(R[j].sku)) {
      arr[k] = L[i];
      i++;
    } else {
      arr[k] = R[j];
      j++;
    }
    k++;
  }

  while (i < n1) {
    arr[k] = L[i];
    i++;
    k++;
  }
  while (j < n2) {
    arr[k] = R[j];
    j++;
    k++;
  }
}

export function mergeSortProductsBySku(
  arr: ProductRecord[],
  left: number,
  right: number
): void {
  if (left >= right) {
    return;
  }
  const mid = Math.floor(left + (right - left) / 2);
  mergeSortProductsBySku(arr, left, mid);
  mergeSortProductsBySku(arr, mid + 1, right);
  mergeBySku(arr, left, mid, right);
}

// ---------------------------------------------------------------------------
// Lecture 10 (Quick Sort): Lomuto Partition Scheme (pivot = arr[high])
// ---------------------------------------------------------------------------
function swap(arr: ProductRecord[], i: number, j: number): void {
  const temp = arr[i];
  arr[i] = arr[j];
  arr[j] = temp;
}

function partitionByPrice(
  arr: ProductRecord[],
  low: number,
  high: number,
  ascending: boolean
): number {
  const pivotPrice = arr[high].priceUsd;
  let i = low - 1;

  for (let j = low; j < high; j++) {
    const shouldMoveLeft = ascending
      ? arr[j].priceUsd <= pivotPrice
      : arr[j].priceUsd >= pivotPrice;
    if (shouldMoveLeft) {
      i++;
      swap(arr, i, j);
    }
  }
  swap(arr, i + 1, high);
  return i + 1;
}

export function quickSortProductsByPrice(
  arr: ProductRecord[],
  low: number,
  high: number,
  ascending: boolean
): void {
  if (low < high) {
    const pi = partitionByPrice(arr, low, high, ascending);
    quickSortProductsByPrice(arr, low, pi - 1, ascending);
    quickSortProductsByPrice(arr, pi + 1, high, ascending);
  }
}

// ---------------------------------------------------------------------------
// Lecture 11 (Search Algorithms): Linear Search & Binary Search
// ---------------------------------------------------------------------------
function containsSubstring(haystack: string, needle: string): boolean {
  const h = normalizeText(haystack);
  const n = normalizeText(needle);
  if (n.length === 0) return true;
  if (n.length > h.length) return false;

  for (let i = 0; i <= h.length - n.length; i++) {
    let matched = true;
    for (let j = 0; j < n.length; j++) {
      if (h[i + j] !== n[j]) {
        matched = false;
        break;
      }
    }
    if (matched) {
      return true;
    }
  }
  return false;
}

export function linearSearchProducts(
  products: ProductRecord[],
  query: string
): ProductRecord[] {
  const cleaned = normalizeText(query);
  const matches = new DynamicVector<ProductRecord>(products.length || 4);
  for (let i = 0; i < products.length; i++) {
    const p = products[i];
    if (
      cleaned.length === 0 ||
      containsSubstring(p.name, cleaned) ||
      containsSubstring(p.sku, cleaned) ||
      containsSubstring(p.id, cleaned) ||
      containsSubstring(p.edition, cleaned) ||
      containsSubstring(p.colorway, cleaned)
    ) {
      matches.pushBack(p);
    }
  }
  return matches.toArray();
}

export function binarySearchProductBySku(
  sortedBySku: ProductRecord[],
  targetSku: string
): ProductRecord | null {
  const target = normalizeText(targetSku);
  if (target.length === 0) {
    return null;
  }
  let low = 0;
  let high = sortedBySku.length - 1;

  while (low <= high) {
    const mid = Math.floor(low + (high - low) / 2);
    const currentSku = normalizeText(sortedBySku[mid].sku);
    if (currentSku === target) {
      return sortedBySku[mid];
    }
    if (currentSku < target) {
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// Encapsulated Store Backend Service (combines all CS-250 structures)
// ---------------------------------------------------------------------------
export type SortDirection = 'none' | 'asc' | 'desc';
export type SortAlgorithm = 'merge' | 'quick';

export interface ProductQueryResult {
  products: StoreProduct[];
  searchMethod: 'none' | 'binary-search' | 'hash-table' | 'linear-search';
  sortMethod: 'none' | 'merge-sort' | 'quick-sort';
  totalMatches: number;
}

export interface CartSnapshotResponse {
  items: CartItem[];
  totalItems: number;
  totalCostUsd: number;
  canUndo: boolean;
  linkedListNodes: number;
  inventory: Record<string, Record<string, number>>;
}

export class StoreBackendService {
  private readonly catalogVector: DynamicVector<ProductRecord>;
  private readonly sortedBySkuArray: ProductRecord[];
  private readonly productHashTable: ProductHashTable;
  private cartList: ShoppingCartLinkedList;
  private readonly undoStack: CartUndoStack;
  private readonly orderQueue: OrderQueue;
  private orderSequence: number = 1001;

  constructor(seedProducts: readonly StoreProduct[]) {
    this.catalogVector = new DynamicVector<ProductRecord>(
      seedProducts.length > 0 ? seedProducts.length : 8
    );
    this.productHashTable = new ProductHashTable(13);
    this.cartList = new ShoppingCartLinkedList();
    this.undoStack = new CartUndoStack(25);
    this.orderQueue = new OrderQueue();

    for (let i = 0; i < seedProducts.length; i++) {
      const record = new ProductRecord(seedProducts[i]);
      this.catalogVector.pushBack(record);
      this.productHashTable.insert(record.id, record);
      this.productHashTable.insert(record.sku, record);
    }

    // Build SKU-sorted array once via Merge Sort (Lecture 9) for Binary Search (Lecture 11)
    this.sortedBySkuArray = this.catalogVector.toArray();
    if (this.sortedBySkuArray.length > 1) {
      mergeSortProductsBySku(
        this.sortedBySkuArray,
        0,
        this.sortedBySkuArray.length - 1
      );
    }
  }

  public lookupProductByIdOrSku(identifier: string): {
    product: ProductRecord | null;
    method: 'binary-search' | 'hash-table' | 'none';
  } {
    const cleaned = normalizeText(identifier);
    if (cleaned.length === 0) {
      return { product: null, method: 'none' };
    }
    const viaBinary = binarySearchProductBySku(this.sortedBySkuArray, cleaned);
    if (viaBinary !== null) {
      return { product: viaBinary, method: 'binary-search' };
    }
    const viaHash = this.productHashTable.get(cleaned);
    if (viaHash !== null) {
      return { product: viaHash, method: 'hash-table' };
    }
    return { product: null, method: 'none' };
  }

  public searchAndSortProducts(options: {
    query?: string;
    sort?: SortDirection;
    algo?: SortAlgorithm;
    store?: 'all' | 'sole-district' | 'thread-theory';
  }): ProductQueryResult {
    const rawQuery = typeof options.query === 'string' ? options.query : '';
    const trimmedQuery = rawQuery.trim();
    const sort: SortDirection =
      options.sort === 'asc' || options.sort === 'desc' ? options.sort : 'none';
    const algo: SortAlgorithm = options.algo === 'quick' ? 'quick' : 'merge';
    const storeFilter = options.store ?? 'all';

    // Step 1: Collect base array from DynamicVector filtered by store (index loop)
    const baseVector = new DynamicVector<ProductRecord>(
      this.catalogVector.size()
    );
    for (let i = 0; i < this.catalogVector.size(); i++) {
      const rec = this.catalogVector.getAt(i);
      if (storeFilter === 'all' || rec.store === storeFilter) {
        baseVector.pushBack(rec);
      }
    }
    let working = baseVector.toArray();
    let searchMethod: ProductQueryResult['searchMethod'] = 'none';

    // Step 2: Search by exact ID/SKU (Binary Search / Hash Table) or Name (Linear Search)
    if (trimmedQuery.length > 0) {
      const exactLookup = this.lookupProductByIdOrSku(trimmedQuery);
      if (
        exactLookup.product !== null &&
        (storeFilter === 'all' || exactLookup.product.store === storeFilter)
      ) {
        working = [exactLookup.product];
        searchMethod = exactLookup.method;
      } else {
        working = linearSearchProducts(working, trimmedQuery);
        searchMethod = 'linear-search';
      }
    }

    // Step 3: Sort by price using Merge Sort (Lecture 9) or Quick Sort (Lecture 10)
    let sortMethod: ProductQueryResult['sortMethod'] = 'none';
    if (sort === 'asc' || sort === 'desc') {
      const ascending = sort === 'asc';
      if (working.length > 1) {
        if (algo === 'quick') {
          quickSortProductsByPrice(working, 0, working.length - 1, ascending);
        } else {
          mergeSortProductsByPrice(working, 0, working.length - 1, ascending);
        }
      }
      sortMethod = algo === 'quick' ? 'quick-sort' : 'merge-sort';
    }

    // Step 4: Convert ProductRecord[] to plain response objects using index loop
    const plainProducts: StoreProduct[] = new Array<StoreProduct>(
      working.length
    );
    for (let i = 0; i < working.length; i++) {
      plainProducts[i] = working[i].toPlainObject();
    }

    return {
      products: plainProducts,
      searchMethod,
      sortMethod,
      totalMatches: plainProducts.length,
    };
  }

  public getInventorySnapshot(): Record<string, Record<string, number>> {
    const inv: Record<string, Record<string, number>> = {};
    for (let i = 0; i < this.catalogVector.size(); i++) {
      const rec = this.catalogVector.getAt(i);
      inv[rec.sku] = rec.getStockSnapshot();
    }
    return inv;
  }

  private adjustInventoryForCart(
    list: ShoppingCartLinkedList,
    mode: 'restore' | 'decrement'
  ): void {
    let curr = list.getHead();
    while (curr !== null) {
      if (mode === 'restore') {
        curr.product.restoreStock(curr.size, curr.quantity);
      } else {
        curr.product.decrementStock(curr.size, curr.quantity);
      }
      curr = curr.next;
    }
  }

  public getCartState(): CartSnapshotResponse {
    const head = this.cartList.getHead();
    return {
      items: this.cartList.toArray(),
      totalItems: calculateTotalItemsRecursive(head),
      totalCostUsd: calculateTotalCostRecursive(head),
      canUndo: !this.undoStack.isEmpty(),
      linkedListNodes: this.cartList.getLength(),
      inventory: this.getInventorySnapshot(),
    };
  }

  public addToCart(
    productIdOrSku: string,
    size: string
  ): { ok: true; cart: CartSnapshotResponse } | { ok: false; error: string } {
    const product = this.productHashTable.get(productIdOrSku);
    if (product === null) {
      return { ok: false, error: 'Product not found in catalog.' };
    }
    if (!product.hasSize(size)) {
      return { ok: false, error: 'Selected size is not available.' };
    }
    if (product.getStock(size) <= 0) {
      return { ok: false, error: `${product.name} (${size}) is out of stock.` };
    }
    this.undoStack.push(this.cartList.clone());
    product.decrementStock(size, 1);
    this.cartList.addOrIncrement(product, size);
    return { ok: true, cart: this.getCartState() };
  }

  public updateCartQuantity(
    productIdOrSku: string,
    size: string,
    delta: number
  ): { ok: true; cart: CartSnapshotResponse } | { ok: false; error: string } {
    if (!Number.isInteger(delta) || delta === 0 || delta < -99 || delta > 99) {
      return { ok: false, error: 'Quantity change must be a valid integer.' };
    }
    const existing = this.cartList.findNode(productIdOrSku, size);
    if (existing === null) {
      return { ok: false, error: 'Item not found in cart.' };
    }
    if (delta > 0) {
      const available = existing.product.getStock(size);
      if (available <= 0) {
        return {
          ok: false,
          error: `No more stock available for ${existing.product.name} (${size}).`,
        };
      }
      const allowedAdd = delta < available ? delta : available;
      this.undoStack.push(this.cartList.clone());
      existing.product.decrementStock(size, allowedAdd);
      this.cartList.updateQuantity(productIdOrSku, size, allowedAdd);
      return { ok: true, cart: this.getCartState() };
    }

    const removeCount = -delta < existing.quantity ? -delta : existing.quantity;
    this.undoStack.push(this.cartList.clone());
    existing.product.restoreStock(size, removeCount);
    this.cartList.updateQuantity(productIdOrSku, size, -removeCount);
    return { ok: true, cart: this.getCartState() };
  }

  public undoLastCartAction(): CartSnapshotResponse {
    const previous = this.undoStack.pop();
    if (previous !== null) {
      this.adjustInventoryForCart(this.cartList, 'restore');
      this.cartList = previous;
      this.adjustInventoryForCart(this.cartList, 'decrement');
    }
    return this.getCartState();
  }

  public clearCart(): CartSnapshotResponse {
    if (!this.cartList.isEmpty()) {
      this.undoStack.push(this.cartList.clone());
      this.adjustInventoryForCart(this.cartList, 'restore');
      this.cartList.clear();
    }
    return this.getCartState();
  }

  public placeOrder():
    | { ok: true; order: OrderRecord; cart: CartSnapshotResponse }
    | { ok: false; error: string } {
    if (this.cartList.isEmpty()) {
      return { ok: false, error: 'Cannot reserve an empty bag.' };
    }
    const head = this.cartList.getHead();
    const order: OrderRecord = {
      orderId: `ORD-${this.orderSequence}`,
      items: this.cartList.toArray(),
      itemCount: calculateTotalItemsRecursive(head),
      totalCostUsd: calculateTotalCostRecursive(head),
      queuePosition: this.orderQueue.size() + 1,
      createdAtIso: new Date().toISOString(),
    };
    this.orderSequence++;
    this.orderQueue.enqueue(order);
    this.cartList.clear();
    // Clear undo stack after finalized order checkout (stock remains reserved)
    while (!this.undoStack.isEmpty()) {
      this.undoStack.pop();
    }
    return {
      ok: true,
      order,
      cart: this.getCartState(),
    };
  }
}
