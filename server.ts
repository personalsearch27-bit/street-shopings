import express, { type Request, type Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  StoreBackendService,
  type SortAlgorithm,
  type SortDirection,
} from './src/backend/cs250DataStructures.ts';
import {
  SOLE_WALL_PRODUCTS,
  THREAD_BOUTIQUE_PRODUCTS,
} from './src/utils/storeCatalog.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

// Single shared backend store powered exclusively by CS-250 DSA implementations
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

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  // -------------------------------------------------------------------------
  // GET /api/products?q=&sort=asc|desc&algo=merge|quick&store=all|sole-district|thread-theory
  // Search by name (Linear Search) or ID/SKU (Binary Search / Hash Table)
  // Sort by price using Merge Sort or Quick Sort
  // -------------------------------------------------------------------------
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

    const result = storeService.searchAndSortProducts({
      query,
      sort,
      algo,
      store,
    });
    res.json(result);
  });

  // -------------------------------------------------------------------------
  // GET /api/products/:id
  // Exact lookup using Binary Search (SKU) / Hash Table (ID/SKU)
  // -------------------------------------------------------------------------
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

  // -------------------------------------------------------------------------
  // GET /api/cart
  // Reads Singly Linked List cart and computes total cost & count recursively
  // -------------------------------------------------------------------------
  app.get('/api/cart', (_req: Request, res: Response) => {
    res.json(storeService.getCartState());
  });

  // -------------------------------------------------------------------------
  // POST /api/cart/items { productId, size }
  // Validates product via Hash Table, pushes undo snapshot to Stack, inserts into Linked List
  // -------------------------------------------------------------------------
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

  // -------------------------------------------------------------------------
  // PATCH /api/cart/items { productId, size, delta }
  // Updates node quantity or deletes node from Singly Linked List
  // -------------------------------------------------------------------------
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

  // -------------------------------------------------------------------------
  // POST /api/cart/undo
  // Pops previous Linked List snapshot from LIFO Undo Stack
  // -------------------------------------------------------------------------
  app.post('/api/cart/undo', (_req: Request, res: Response) => {
    res.json(storeService.undoLastCartAction());
  });

  // -------------------------------------------------------------------------
  // DELETE /api/cart
  // Clears Singly Linked List cart (saves undo snapshot onto Stack)
  // -------------------------------------------------------------------------
  app.delete('/api/cart', (_req: Request, res: Response) => {
    res.json(storeService.clearCart());
  });

  // -------------------------------------------------------------------------
  // POST /api/orders
  // Enqueues finalized order with recursive total into FIFO Order Queue
  // -------------------------------------------------------------------------
  app.post('/api/orders', (_req: Request, res: Response) => {
    const result = storeService.placeOrder();
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.status(201).json(result);
  });

  // Return JSON 404 for unknown API endpoints
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  // Mount Vite middleware in dev, or serve static dist/ in production
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`Server listening on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
