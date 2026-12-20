import { useEffect, useState } from 'react';
import { ArrowLeft, Check, ShoppingBag, Sparkles } from 'lucide-react';
import {
  getProductSizeStock,
  type StoreProduct,
} from '../utils/storeCatalog';

interface ProductDetailViewProps {
  product: StoreProduct;
  wallImageSrc: string;
  accentHex: string;
  liveInventory?: Readonly<Record<string, Readonly<Record<string, number>>>>;
  onAddToCart: (product: StoreProduct, size: string) => Promise<boolean> | void;
  onOpenCart: () => void;
  onClose: () => void;
}

function pickInitialSize(
  product: StoreProduct,
  liveInventory?: Readonly<Record<string, Readonly<Record<string, number>>>>
): string {
  const preferred =
    product.sizes.length >= 3 ? product.sizes[2] : product.sizes[0] ?? 'One Size';
  if (getProductSizeStock(product, preferred, liveInventory) > 0) {
    return preferred;
  }
  for (let i = 0; i < product.sizes.length; i++) {
    const candidate = product.sizes[i];
    if (getProductSizeStock(product, candidate, liveInventory) > 0) {
      return candidate;
    }
  }
  return preferred;
}

export function ProductDetailView({
  product,
  wallImageSrc,
  accentHex,
  liveInventory,
  onAddToCart,
  onOpenCart,
  onClose,
}: ProductDetailViewProps) {
  const [selectedSize, setSelectedSize] = useState<string>(() =>
    pickInitialSize(product, liveInventory)
  );
  const [justAdded, setJustAdded] = useState(false);
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  useEffect(() => {
    setSelectedSize(pickInitialSize(product, liveInventory));
    setJustAdded(false);
    setAddError(null);
    // Reset only when switching to a different product
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const selectedStock = getProductSizeStock(product, selectedSize, liveInventory);
  const isSelectedOutOfStock = selectedStock <= 0;

  const handleAdd = async () => {
    if (isSelectedOutOfStock) {
      setAddError(`Size ${selectedSize} is out of stock.`);
      return;
    }
    setAdding(true);
    setAddError(null);
    try {
      const result = await onAddToCart(product, selectedSize);
      if (result === false) {
        setAddError('Could not add this item — it may be out of stock.');
        return;
      }
      setJustAdded(true);
    } finally {
      setAdding(false);
    }
  };

  const { leftPct, topPct, widthPct, heightPct } = product.wallBox;
  const cropWidthPct = (100 / widthPct) * 100;
  const cropHeightPct = (100 / heightPct) * 100;
  const cropLeftPct = -(leftPct / widthPct) * 100;
  const cropTopPct = -(topPct / heightPct) * 100;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-3 backdrop-blur-md sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`${product.name} product details`}
      data-testid="product-detail-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative flex max-h-[92vh] w-full max-w-5xl flex-col overflow-y-auto rounded-xl border border-white/15 bg-[#0a0a0e] shadow-[0_28px_80px_rgba(0,0,0,0.92)] lg:grid lg:grid-cols-[1.25fr_1fr] lg:overflow-hidden">
        {/* Left: High-Resolution 2K Glass-Pedestal Presentation */}
        <div className="relative aspect-video w-full shrink-0 overflow-hidden bg-black lg:aspect-auto lg:min-h-[480px]">
          <img
            src={product.detailImageSrc}
            alt={`${product.name} displayed on illuminated glass pedestal`}
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0a0a0e] via-transparent to-black/35 lg:bg-gradient-to-r lg:from-transparent lg:via-transparent lg:to-[#0a0a0e]/85"
          />

          {/* Top-left Return Button over showcase */}
          <button
            type="button"
            onClick={onClose}
            data-testid="back-to-wall-btn"
            className="font-brush absolute left-3 top-3 flex items-center gap-1.5 rounded-md border border-white/25 bg-black/75 px-3 py-1.5 text-xs text-white backdrop-blur-sm transition-colors hover:border-white/60 sm:left-4 sm:top-4 sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Wall</span>
          </button>

          {/* Bottom-left Inset Wall Reference Crop */}
          <div className="absolute bottom-3 left-3 flex items-center gap-2.5 rounded-lg border border-white/20 bg-black/80 p-1.5 backdrop-blur-sm sm:bottom-4 sm:left-4">
            <div className="relative h-12 w-16 overflow-hidden rounded border border-white/15 bg-zinc-950">
              <img
                src={wallImageSrc}
                alt=""
                referrerPolicy="no-referrer"
                className="pointer-events-none absolute max-w-none select-none"
                style={{
                  width: `${cropWidthPct}%`,
                  height: `${cropHeightPct}%`,
                  left: `${cropLeftPct}%`,
                  top: `${cropTopPct}%`,
                }}
              />
            </div>
            <div className="pr-2">
              <span className="font-signature block text-base leading-none" style={{ color: accentHex }}>
                {product.edition}
              </span>
              <span className="font-brush block text-xs text-zinc-200">
                Wall Selection
              </span>
            </div>
          </div>
        </div>

        {/* Right: Product Specs, Size Picker & Add to Cart */}
        <div className="flex flex-col justify-between gap-5 p-5 sm:p-7">
          <div>
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-baseline gap-2.5">
                  <span
                    className="font-signature text-2xl sm:text-3xl"
                    style={{ color: accentHex }}
                  >
                    {product.edition}
                  </span>
                  <span
                    className="font-mono-tabular text-xs tracking-wider text-zinc-400"
                    data-testid="detail-product-sku"
                  >
                    {product.sku}
                  </span>
                </div>
                <h2
                  className="font-display mt-0.5 text-2xl tracking-wider text-white sm:text-4xl"
                  data-testid="detail-product-name"
                >
                  {product.name}
                </h2>
              </div>
              <div
                className="font-mono-tabular shrink-0 text-2xl text-white sm:text-3xl"
                data-testid="detail-product-price"
              >
                ${product.priceUsd}
              </div>
            </div>

            <p className="font-brush mt-3 text-sm leading-relaxed text-zinc-300">
              {product.description}
            </p>

            <dl className="mt-4 grid grid-cols-1 gap-2.5 border-y border-white/10 py-3.5 text-xs sm:text-sm">
              <div className="flex items-baseline justify-between gap-3">
                <dt className="font-brush text-zinc-400">Colorway</dt>
                <dd className="font-brush text-right text-zinc-100">
                  {product.colorway}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="font-brush text-zinc-400">Craft</dt>
                <dd className="font-brush text-right text-zinc-100">
                  {product.material}
                </dd>
              </div>
            </dl>

            {/* Size Selector */}
            <div className="mt-4">
              <div className="flex items-center justify-between gap-2">
                <span className="font-brush text-sm text-zinc-300">
                  Select Size
                </span>
                <span className="font-mono-tabular text-xs" data-testid="detail-selected-stock">
                  <span style={{ color: accentHex }}>Selected: {selectedSize}</span>
                  <span className="mx-1.5 text-zinc-600">·</span>
                  <span
                    className={
                      selectedStock <= 0
                        ? 'text-red-400'
                        : selectedStock <= 2
                          ? 'text-amber-400'
                          : 'text-emerald-400'
                    }
                  >
                    {selectedStock <= 0
                      ? 'Out of stock'
                      : `${selectedStock} left in stock`}
                  </span>
                </span>
              </div>
              <div
                className="mt-2 grid grid-cols-3 gap-2"
                role="radiogroup"
                aria-label="Available sizes"
              >
                {product.sizes.map((size) => {
                  const isActive = selectedSize === size;
                  const sizeStock = getProductSizeStock(product, size, liveInventory);
                  const soldOut = sizeStock <= 0;
                  return (
                    <button
                      key={size}
                      type="button"
                      role="radio"
                      aria-checked={isActive}
                      disabled={soldOut}
                      data-testid={`size-option-${size.replace(/\s+/g, '-')}`}
                      onClick={() => {
                        setSelectedSize(size);
                        setJustAdded(false);
                        setAddError(null);
                      }}
                      className={`font-mono-tabular flex flex-col items-center justify-center rounded-md border py-1.5 text-xs transition-all duration-150 sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                        soldOut
                          ? 'cursor-not-allowed border-white/8 bg-zinc-950/40 text-zinc-600'
                          : isActive
                            ? 'bg-white/12 text-white shadow-[0_0_16px_rgba(255,42,31,0.28)]'
                            : 'border-white/15 bg-zinc-950/75 text-zinc-300 hover:border-white/35 hover:text-zinc-100'
                      }`}
                      style={
                        isActive && !soldOut
                          ? { borderColor: accentHex }
                          : undefined
                      }
                    >
                      <span className={soldOut ? 'line-through' : ''}>{size}</span>
                      <span
                        className={`text-[10px] leading-tight ${
                          soldOut
                            ? 'text-red-400/80'
                            : sizeStock <= 2
                              ? 'text-amber-400'
                              : 'text-emerald-400/90'
                        }`}
                      >
                        {soldOut ? 'Out' : `${sizeStock} left`}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Primary Actions */}
          <div className="space-y-2 pt-2">
            {addError && (
              <p
                role="alert"
                className="font-brush rounded border border-[#FF2A1F]/40 bg-[#FF2A1F]/12 px-3 py-1.5 text-xs text-zinc-100"
              >
                {addError}
              </p>
            )}
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                disabled={adding || isSelectedOutOfStock}
                onClick={() => void handleAdd()}
                data-testid="add-to-cart-btn"
                style={{
                  backgroundColor: isSelectedOutOfStock
                    ? '#27272a'
                    : justAdded
                      ? '#16a34a'
                      : accentHex,
                  borderColor: isSelectedOutOfStock
                    ? '#3f3f46'
                    : justAdded
                      ? '#22c55e'
                      : accentHex,
                }}
                className="font-display flex flex-1 items-center justify-center gap-2 rounded-md border px-5 py-3 text-xl tracking-wider text-white shadow-[0_10px_28px_rgba(255,42,31,0.35)] transition-transform duration-150 hover:scale-[1.02] active:scale-95 disabled:cursor-not-allowed disabled:opacity-60 disabled:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                {isSelectedOutOfStock ? (
                  <span>Out of Stock</span>
                ) : justAdded ? (
                  <>
                    <Check className="h-5 w-5" aria-hidden="true" />
                    <span>Added to Cart</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="h-5 w-5" aria-hidden="true" />
                    <span>{adding ? 'Adding...' : 'Add to Cart'}</span>
                  </>
                )}
              </button>

              {justAdded && (
                <button
                  type="button"
                  onClick={onOpenCart}
                  data-testid="open-cart-after-add-btn"
                  className="font-brush flex items-center justify-center gap-2 rounded-md border border-white/25 bg-zinc-900 px-5 py-3 text-sm text-white transition-colors hover:border-white/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white whitespace-nowrap"
                >
                  <Sparkles className="h-4 w-4 text-[#FF2A1F]" aria-hidden="true" />
                  <span>View Bag</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
