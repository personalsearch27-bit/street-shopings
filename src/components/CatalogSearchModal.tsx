import { useEffect, useState } from 'react';
import {
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  Check,
  Code2,
  Search,
  ShoppingBag,
  X,
} from 'lucide-react';
import { queryCatalogProducts } from '../utils/storeApiClient';
import {
  getProductSizeStock,
  getTotalProductStock,
  type StoreProduct,
} from '../utils/storeCatalog';
import { CppComplexityPanel } from './CppComplexityPanel';

type SortOrder = 'none' | 'asc' | 'desc';
type SortAlgo = 'merge' | 'quick';
type StoreFilter = 'all' | 'sole-district' | 'thread-theory';
export type CatalogModalTab = 'catalog' | 'details';

interface CatalogSearchModalProps {
  open: boolean;
  defaultStore?: StoreFilter;
  initialTab?: CatalogModalTab;
  liveInventory?: Readonly<Record<string, Readonly<Record<string, number>>>>;
  onClose: () => void;
  onInspectProduct: (product: StoreProduct) => void;
  onAddToCart: (product: StoreProduct, size: string) => Promise<boolean>;
}

export function CatalogSearchModal({
  open,
  defaultStore = 'all',
  initialTab = 'catalog',
  liveInventory,
  onClose,
  onInspectProduct,
  onAddToCart,
}: CatalogSearchModalProps) {
  const [activeTab, setActiveTab] = useState<CatalogModalTab>(initialTab);
  const [query, setQuery] = useState('');
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');
  const [sortAlgo, setSortAlgo] = useState<SortAlgo>('merge');
  const [storeFilter, setStoreFilter] = useState<StoreFilter>(defaultStore);
  const [products, setProducts] = useState<StoreProduct[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [addedSku, setAddedSku] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setStoreFilter(defaultStore);
      setActiveTab(initialTab);
      setErrorMsg(null);
      setAddedSku(null);
    }
  }, [open, defaultStore, initialTab]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || activeTab !== 'catalog') return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const data = await queryCatalogProducts({
          query,
          sort: sortOrder,
          algo: sortAlgo,
          store: storeFilter,
          signal: controller.signal,
        });
        setProducts(Array.isArray(data.products) ? data.products : []);
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setErrorMsg('Unable to search products right now. Please try again.');
        }
      } finally {
        setLoading(false);
      }
    }, 100);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, activeTab, query, sortOrder, sortAlgo, storeFilter]);

  if (!open) return null;

  const handleQuickAdd = async (product: StoreProduct) => {
    const preferred =
      product.sizes.length >= 3
        ? product.sizes[2]
        : product.sizes[0] ?? 'One Size';
    let targetSize = preferred;
    if (getProductSizeStock(product, targetSize, liveInventory) <= 0) {
      let found = '';
      for (let i = 0; i < product.sizes.length; i++) {
        if (getProductSizeStock(product, product.sizes[i], liveInventory) > 0) {
          found = product.sizes[i];
          break;
        }
      }
      if (!found) return;
      targetSize = found;
    }
    const ok = await onAddToCart(product, targetSize);
    if (ok) {
      setAddedSku(product.sku);
      window.setTimeout(() => {
        setAddedSku((prev) => (prev === product.sku ? null : prev));
      }, 1100);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-3 backdrop-blur-md sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Search and sort store catalog and C++ complexity details"
      data-testid="catalog-search-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-white/15 bg-[#09090d] shadow-[0_28px_80px_rgba(0,0,0,0.92)]">
        {/* Header */}
        <div className="flex flex-col gap-2.5 border-b border-white/10 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5 sm:py-4">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-baseline gap-2.5 min-w-0">
              <h2 className="font-display truncate text-xl tracking-wider text-white sm:text-3xl">
                Catalog Explorer
              </h2>
              <span className="font-signature hidden text-2xl text-[#FF2A1F] sm:inline">
                Search &amp; Sort
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close catalog search"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-white/15 bg-zinc-950 text-zinc-300 transition-colors hover:border-white/40 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF2A1F] sm:hidden"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('catalog')}
              data-testid="tab-catalog-btn"
              className={`font-brush flex flex-1 items-center justify-center gap-1 rounded-md border px-2.5 py-1.5 text-xs transition-colors whitespace-nowrap sm:flex-initial ${
                activeTab === 'catalog'
                  ? 'border-[#FF2A1F] bg-[#FF2A1F]/18 text-white'
                  : 'border-white/12 bg-zinc-900/70 text-zinc-400 hover:border-white/30 hover:text-zinc-100'
              }`}
            >
              <Search className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Catalog</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('details')}
              data-testid="tab-cpp-details-btn"
              className={`font-brush flex flex-1 items-center justify-center gap-1 rounded-md border px-2.5 py-1.5 text-xs transition-colors whitespace-nowrap sm:flex-initial ${
                activeTab === 'details'
                  ? 'border-[#FF2A1F] bg-[#FF2A1F]/18 text-white'
                  : 'border-white/12 bg-zinc-900/70 text-zinc-400 hover:border-white/30 hover:text-zinc-100'
              }`}
            >
              <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>C++ &amp; Big-O</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close catalog search"
              data-testid="close-catalog-btn"
              className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-md border border-white/15 bg-zinc-950 text-zinc-300 transition-colors hover:border-white/40 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF2A1F] sm:flex"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {activeTab === 'details' ? (
          <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-5">
            <CppComplexityPanel />
          </div>
        ) : (
          <>
            {/* Search & Price Sort Controls */}
            <div className="space-y-3 border-b border-white/10 bg-zinc-950/80 px-4 py-3.5 sm:px-5 sm:py-4">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search name or ID (e.g. SD-101, Chicago)"
                  aria-label="Search products by name or ID"
                  data-testid="catalog-search-input"
                  maxLength={80}
                  autoFocus
                  className="font-brush w-full rounded-md border border-white/15 bg-[#0c0c12] py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-zinc-500 focus:border-[#FF2A1F] focus:outline-none focus:ring-1 focus:ring-[#FF2A1F]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2.5">
                {/* Store Filter */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'all', label: 'All Stores' },
                      { id: 'sole-district', label: 'Sole District' },
                      { id: 'thread-theory', label: 'Thread Theory' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setStoreFilter(tab.id)}
                      data-testid={`filter-store-${tab.id}`}
                      className={`font-brush rounded-md border px-3 py-1.5 text-xs transition-colors whitespace-nowrap ${
                        storeFilter === tab.id
                          ? 'border-[#FF2A1F] bg-[#FF2A1F]/18 text-white'
                          : 'border-white/12 bg-zinc-900/70 text-zinc-400 hover:border-white/30 hover:text-zinc-100'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {/* Price Sort & Algorithm Switch */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSortOrder('asc')}
                    data-testid="sort-price-asc-btn"
                    className={`font-brush flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs transition-colors whitespace-nowrap ${
                      sortOrder === 'asc'
                        ? 'border-[#FF2A1F] bg-[#FF2A1F]/18 text-white'
                        : 'border-white/12 bg-zinc-900/70 text-zinc-400 hover:border-white/30 hover:text-zinc-100'
                    }`}
                  >
                    <ArrowUpNarrowWide className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Price: Low</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSortOrder('desc')}
                    data-testid="sort-price-desc-btn"
                    className={`font-brush flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs transition-colors whitespace-nowrap ${
                      sortOrder === 'desc'
                        ? 'border-[#FF2A1F] bg-[#FF2A1F]/18 text-white'
                        : 'border-white/12 bg-zinc-900/70 text-zinc-400 hover:border-white/30 hover:text-zinc-100'
                    }`}
                  >
                    <ArrowDownWideNarrow className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Price: High</span>
                  </button>
                  <select
                    value={sortAlgo}
                    onChange={(e) =>
                      setSortAlgo(e.target.value === 'quick' ? 'quick' : 'merge')
                    }
                    aria-label="Sorting algorithm"
                    data-testid="sort-algo-select"
                    className="font-mono-tabular rounded-md border border-white/15 bg-zinc-900 px-2 py-1.5 text-xs text-zinc-200 focus:border-[#FF2A1F] focus:outline-none"
                  >
                    <option value="merge">Merge Sort</option>
                    <option value="quick">Quick Sort</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Results */}
            <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-5">
              {errorMsg ? (
                <div className="rounded-lg border border-[#FF2A1F]/40 bg-[#FF2A1F]/10 p-4 text-center font-brush text-sm text-zinc-200">
                  {errorMsg}
                </div>
              ) : loading && products.length === 0 ? (
                <div className="py-12 text-center font-brush text-sm text-zinc-400">
                  Searching catalog…
                </div>
              ) : products.length === 0 ? (
                <div className="py-12 text-center" data-testid="catalog-empty-state">
                  <p className="font-display text-2xl text-zinc-300">
                    No matching items
                  </p>
                  <p className="font-brush mt-1 text-sm text-zinc-500">
                    Try searching by name like &ldquo;Chicago&rdquo; or ID like &ldquo;SD-101&rdquo;.
                  </p>
                </div>
              ) : (
                <ul
                  className="grid grid-cols-1 gap-3 sm:grid-cols-2"
                  data-testid="catalog-results-list"
                >
                  {products.map((product) => {
                    const isAdded = addedSku === product.sku;
                    const accent =
                      product.store === 'thread-theory' ? '#F59E0B' : '#FF2A1F';
                    const totalStock = getTotalProductStock(
                      product,
                      liveInventory
                    );
                    const isSoldOut = totalStock <= 0;
                    const stockToneClass = isSoldOut
                      ? 'text-red-400'
                      : totalStock <= 3
                        ? 'text-amber-400'
                        : 'text-emerald-400';
                    return (
                      <li
                        key={product.sku}
                        data-testid={`catalog-card-${product.sku}`}
                        className="flex gap-3 rounded-lg border border-white/10 bg-zinc-950/90 p-3 transition-colors hover:border-white/25"
                      >
                        <button
                          type="button"
                          onClick={() => onInspectProduct(product)}
                          className="h-20 w-20 shrink-0 overflow-hidden rounded-md border border-white/10 bg-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF2A1F] sm:w-24"
                          aria-label={`Inspect ${product.name}`}
                        >
                          <img
                            src={product.detailImageSrc}
                            alt={product.name}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        </button>

                        <div className="flex min-w-0 flex-1 flex-col justify-between">
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <span
                                  className="font-mono-tabular block text-[11px] tracking-wider"
                                  style={{ color: accent }}
                                >
                                  {product.sku} ·{' '}
                                  {product.store === 'thread-theory'
                                    ? 'Thread Theory'
                                    : 'Sole District'}
                                </span>
                                <h3 className="font-display truncate text-base tracking-wide text-white sm:text-lg">
                                  {product.name}
                                </h3>
                              </div>
                              <span
                                className="font-mono-tabular shrink-0 text-sm text-white sm:text-base whitespace-nowrap"
                                data-testid={`catalog-price-${product.sku}`}
                              >
                                ${product.priceUsd}
                              </span>
                            </div>
                            <p className="font-brush truncate text-xs text-zinc-400">
                              {product.colorway}
                            </p>
                            <p
                              className={`font-mono-tabular mt-0.5 text-[11px] ${stockToneClass}`}
                              data-testid={`catalog-stock-${product.sku}`}
                            >
                              {isSoldOut
                                ? 'Out of stock'
                                : totalStock <= 3
                                  ? `Low stock · ${totalStock} left`
                                  : `${totalStock} in stock`}
                            </p>
                          </div>

                          <div className="mt-2 flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onInspectProduct(product)}
                              className="font-brush rounded border border-white/15 bg-zinc-900 px-2.5 py-1 text-xs text-zinc-200 transition-colors hover:border-white/40 hover:text-white"
                            >
                              Details
                            </button>
                            <button
                              type="button"
                              disabled={isSoldOut}
                              onClick={() => void handleQuickAdd(product)}
                              data-testid={`catalog-add-${product.sku}`}
                              style={
                                isSoldOut
                                  ? {
                                      backgroundColor: '#27272a',
                                      borderColor: '#3f3f46',
                                    }
                                  : isAdded
                                    ? {
                                        backgroundColor: '#16a34a',
                                        borderColor: '#22c55e',
                                      }
                                    : {
                                        backgroundColor: accent,
                                        borderColor: accent,
                                      }
                              }
                              className={`font-brush flex items-center gap-1 rounded border px-2.5 py-1 text-xs transition-transform hover:scale-[1.03] active:scale-95 disabled:cursor-not-allowed disabled:opacity-65 ${
                                !isAdded &&
                                !isSoldOut &&
                                product.store === 'thread-theory'
                                  ? 'text-zinc-950 font-semibold'
                                  : 'text-white'
                              }`}
                            >
                              {isSoldOut ? (
                                <span>Sold Out</span>
                              ) : isAdded ? (
                                <>
                                  <Check className="h-3 w-3" aria-hidden="true" />
                                  <span>Added</span>
                                </>
                              ) : (
                                <>
                                  <ShoppingBag
                                    className="h-3 w-3"
                                    aria-hidden="true"
                                  />
                                  <span>Add</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </>
        )}

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-white/10 bg-zinc-950/95 px-4 py-2.5 sm:px-5">
          {activeTab === 'catalog' ? (
            <span
              className="font-mono-tabular text-xs text-zinc-400"
              data-testid="catalog-count"
            >
              {products.length} {products.length === 1 ? 'item' : 'items'} shown
            </span>
          ) : (
            <span className="font-mono-tabular text-xs text-zinc-400">
              Singly Linked List · Hash Table · Recursion
            </span>
          )}
          <button
            type="button"
            onClick={onClose}
            className="font-brush text-xs text-zinc-300 hover:text-white"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
