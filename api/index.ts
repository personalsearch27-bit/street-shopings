import express, { type Request, type Response } from 'express';
import {
  StoreBackendService,
  type SortAlgorithm,
  type SortDirection,
} from '../src/backend/cs250DataStructures.ts';
import {
  SOLE_WALL_PRODUCTS,
  THREAD_BOUTIQUE_PRODUCTS,
} from '../src/utils/storeCatalog.ts';

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '64kb' }));

const storeService = new StoreBackendService([
  ...SOLE_WALL_PRODUCTS,
  ...THREAD_BOUTIQUE_PRODUCTS,
]);

function readBoundedString(value: unknown, maxLen: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > maxLen) return null;
  return trimmed;
}

app.get('/api/products', (req: Request, res: Response) => {
  const rawQ = typeof req.query.q === 'string' ? req.query.q : '';
  const query = rawQ.slice(0, 80);

  const rawSort = typeof req.query.sort === 'string' ? req.query.sort : 'none';
  const sort: SortDirection =
    rawSort === 'asc' || rawSort === 'desc' ? rawSort : 'none';

  const rawAlgo = typeof req.query.algo === 'string' ? req.query.algo : 'merge';
  const algo: SortAlgorithm = rawAlgo === 'quick' ? 'quick' : 'merge';

  const rawStore =
    typeof req.query.store === 'string' ? req.query.store : 'all';
  const store: 'all' | 'sole-district' | 'thread-theory' =
    rawStore === 'sole-district' || rawStore === 'thread-theory'
      ? rawStore
      : 'all';

  res.json(storeService.searchAndSortProducts({ query, sort, algo, store }));
});

app.get('/api/products/:id', (req: Request, res: Response) => {
  const id = readBoundedString(req.params.id, 64);
  if (!id) {
    res.status(400).json({ error: 'Invalid product identifier.' });
    return;
  }
  const found = storeService.lookupProductByIdOrSku(id);
  if (!found.product) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  res.json({
    product: found.product.toPlainObject(),
    searchMethod: found.method,
  });
});

app.get('/api/cart', (_req: Request, res: Response) => {
  res.json(storeService.getCartState());
});

app.post('/api/cart/items', (req: Request, res: Response) => {
  const productId = readBoundedString(req.body?.productId, 64);
  const size = readBoundedString(req.body?.size, 24);
  if (!productId || !size) {
    res.status(400).json({ error: 'productId and size are required.' });
    return;
  }
  const result = storeService.addToCart(productId, size);
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.status(201).json(result.cart);
});

app.patch('/api/cart/items', (req: Request, res: Response) => {
  const productId = readBoundedString(req.body?.productId, 64);
  const size = readBoundedString(req.body?.size, 24);
  const delta = Number(req.body?.delta);
  if (!productId || !size || !Number.isInteger(delta)) {
    res
      .status(400)
      .json({ error: 'productId, size, and integer delta are required.' });
    return;
  }
  const result = storeService.updateCartQuantity(productId, size, delta);
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.json(result.cart);
});

app.post('/api/cart/undo', (_req: Request, res: Response) => {
  res.json(storeService.undoLastCartAction());
});

app.delete('/api/cart', (_req: Request, res: Response) => {
  res.json(storeService.clearCart());
});

app.post('/api/orders', (_req: Request, res: Response) => {
  const result = storeService.placeOrder();
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.status(201).json(result);
});

app.use('/api', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'API route not found.' });
});

export default app;
