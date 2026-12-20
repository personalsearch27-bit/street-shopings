import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Code2,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import {
  getProductSizeStock,
  type CartItem,
} from '../utils/storeCatalog';

export interface PlacedOrderSummary {
  orderId: string;
  itemCount: number;
  totalCostUsd: number;
  queuePosition: number;
}

interface CartDrawerProps {
  open: boolean;
  items: readonly CartItem[];
  totalItems: number;
  totalCostUsd: number;
  canUndo: boolean;
  liveInventory?: Readonly<Record<string, Readonly<Record<string, number>>>>;
  busy?: boolean;
  errorMsg?: string | null;
  onClose: () => void;
  onUpdateQuantity: (productId: string, size: string, delta: number) => void;
  onUndo: () => void;
  onClearCart: () => void;
  onCheckout: () => Promise<PlacedOrderSummary | null>;
  onViewCodeDetails?: () => void;
}

export function CartDrawer({
  open,
  items,
  totalItems,
  totalCostUsd,
  canUndo,
  liveInventory,
  busy = false,
  errorMsg = null,
  onClose,
  onUpdateQuantity,
  onUndo,
  onClearCart,
  onCheckout,
  onViewCodeDetails,
}: CartDrawerProps) {
  const [placedOrder, setPlacedOrder] = useState<PlacedOrderSummary | null>(
    null
  );

  useEffect(() => {
    if (!open) {
      setPlacedOrder(null);
    }
  }, [open]);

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

  if (!open) return null;

  const handleReserveOrder = async () => {
    const order = await onCheckout();
    if (order) {
      setPlacedOrder(order);
    }
  };

  return (
    <div
      className="fixed inset-0 z-55 flex justify-end bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping bag"
      data-testid="cart-drawer"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-full w-full max-w-md flex-col border-l border-white/15 bg-[#09090d] shadow-[-20px_0_60px_rgba(0,0,0,0.85)]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="flex items-baseline gap-2.5">
            <h2 className="font-display text-2xl tracking-wider text-white">
              Your Bag
            </h2>
            <span
              className="font-mono-tabular text-sm text-[#FF2A1F]"
              data-testid="cart-drawer-count"
            >
              ({totalItems})
            </span>
          </div>
          <div className="flex items-center gap-2">
            {canUndo && !placedOrder && (
              <button
                type="button"
                onClick={onUndo}
                disabled={busy}
                aria-label="Undo last bag change"
                data-testid="cart-undo-btn"
                className="font-brush flex items-center gap-1 rounded-md border border-white/15 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-200 transition-colors hover:border-white/40 hover:text-white disabled:opacity-50"
              >
                <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Undo</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close shopping bag"
              data-testid="close-cart-btn"
              className="flex h-9 w-9 items-center justify-center rounded-md border border-white/15 bg-zinc-950 text-zinc-300 transition-colors hover:border-white/40 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF2A1F]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Inline Error Notice */}
        {errorMsg && (
          <div
            className="mx-5 mt-3 rounded-md border border-[#FF2A1F]/40 bg-[#FF2A1F]/12 px-3 py-2 font-brush text-xs text-zinc-100"
            role="alert"
          >
            {errorMsg}
          </div>
        )}

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {placedOrder ? (
            <div
              className="flex h-full flex-col items-center justify-center text-center"
              data-testid="checkout-confirmation"
            >
              <CheckCircle2
                className="h-12 w-12 text-emerald-400"
                aria-hidden="true"
              />
              <span className="font-signature mt-3 text-3xl text-[#FF2A1F]">
                Reserved in Locker
              </span>
              <h3 className="font-display mt-1 text-2xl tracking-wider text-white">
                Order {placedOrder.orderId}
              </h3>
              <p className="font-mono-tabular mt-2 text-sm text-zinc-200">
                {placedOrder.itemCount}{' '}
                {placedOrder.itemCount === 1 ? 'item' : 'items'} · $
                {placedOrder.totalCostUsd}
              </p>
              <p className="font-brush mt-2 max-w-xs text-xs text-zinc-400">
                Queued at position #{placedOrder.queuePosition} for pickup at
                Sole District &amp; Thread Theory concierge.
              </p>
              <button
                type="button"
                onClick={() => {
                  setPlacedOrder(null);
                  onClose();
                }}
                className="font-brush mt-6 rounded-md border border-white/25 bg-zinc-900 px-5 py-2.5 text-sm text-white hover:border-white/50"
              >
                Continue Exploring
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <ShoppingBag
                className="h-10 w-10 text-zinc-600"
                aria-hidden="true"
              />
              <p className="font-display mt-3 text-2xl text-zinc-300">
                Your bag is empty
              </p>
              <p className="font-brush mt-1 text-sm text-zinc-500">
                Click any item on the wall or use Search to add items here.
              </p>
              {onViewCodeDetails && (
                <button
                  type="button"
                  onClick={onViewCodeDetails}
                  data-testid="cart-empty-view-cpp-btn"
                  className="font-brush mt-5 flex items-center gap-1.5 rounded-md border border-white/15 bg-zinc-900 px-4 py-2 text-xs text-zinc-200 transition-colors hover:border-[#FF2A1F] hover:text-white"
                >
                  <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>View Add to Cart C++ &amp; Complexity</span>
                </button>
              )}
            </div>
          ) : (
            <ul className="space-y-3">
              {items.map((item) => {
                const remainingStock = getProductSizeStock(
                  item.product,
                  item.size,
                  liveInventory
                );
                const maxReached = remainingStock <= 0;
                return (
                <li
                  key={`${item.product.id}-${item.size}`}
                  data-testid={`cart-item-${item.product.id}`}
                  className="flex gap-3.5 rounded-lg border border-white/10 bg-zinc-950/85 p-3"
                >
                  <img
                    src={item.product.detailImageSrc}
                    alt={item.product.name}
                    referrerPolicy="no-referrer"
                    className="h-20 w-24 shrink-0 rounded-md border border-white/10 object-cover"
                  />
                  <div className="flex min-w-0 flex-1 flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span className="font-mono-tabular block text-[10px] tracking-wider text-zinc-500">
                            {item.product.sku}
                          </span>
                          <h3 className="font-display truncate text-lg leading-tight tracking-wide text-white">
                            {item.product.name}
                          </h3>
                        </div>
                        <span className="font-mono-tabular shrink-0 text-sm text-zinc-100">
                          ${item.product.priceUsd * item.quantity}
                        </span>
                      </div>
                      <p className="font-brush text-xs text-zinc-400">
                        Size {item.size} · ${item.product.priceUsd} each
                      </p>
                      <p
                        className={`font-mono-tabular text-[11px] ${
                          maxReached
                            ? 'text-amber-400'
                            : remainingStock <= 2
                              ? 'text-amber-400/90'
                              : 'text-emerald-400/90'
                        }`}
                        data-testid={`cart-stock-${item.product.sku}`}
                      >
                        {maxReached
                          ? 'Max in bag (0 left)'
                          : `${remainingStock} left in stock`}
                      </p>
                    </div>

                    <div className="mt-2 flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            onUpdateQuantity(item.product.id, item.size, -1)
                          }
                          aria-label={`Decrease quantity of ${item.product.name}`}
                          className="flex h-7 w-7 items-center justify-center rounded border border-white/15 bg-zinc-900 text-zinc-200 hover:border-white/40 disabled:opacity-50"
                        >
                          <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <span className="font-mono-tabular w-6 text-center text-sm text-white">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          disabled={busy || maxReached}
                          onClick={() =>
                            onUpdateQuantity(item.product.id, item.size, 1)
                          }
                          aria-label={`Increase quantity of ${item.product.name}`}
                          className="flex h-7 w-7 items-center justify-center rounded border border-white/15 bg-zinc-900 text-zinc-200 hover:border-white/40 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          onUpdateQuantity(
                            item.product.id,
                            item.size,
                            -item.quantity
                          )
                        }
                        aria-label={`Remove ${item.product.name}`}
                        className="flex h-7 w-7 items-center justify-center rounded text-zinc-500 transition-colors hover:text-[#FF2A1F] disabled:opacity-50"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Footer Total & Actions */}
        {items.length > 0 && !placedOrder && (
          <div className="border-t border-white/10 bg-zinc-950/95 px-5 py-4">
            <div className="flex items-baseline justify-between">
              <span className="font-brush text-sm text-zinc-400">
                Total Cost
              </span>
              <span
                className="font-mono-tabular text-2xl text-white"
                data-testid="cart-subtotal"
              >
                ${totalCostUsd}
              </span>
            </div>
            <div className="mt-4 flex gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={onClearCart}
                className="font-brush rounded-md border border-white/15 bg-zinc-900 px-4 py-2.5 text-sm text-zinc-300 hover:border-white/35 hover:text-white disabled:opacity-50"
              >
                Clear
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleReserveOrder()}
                data-testid="checkout-btn"
                className="font-display flex-1 rounded-md border border-[#FF2A1F] bg-[#FF2A1F] px-5 py-2.5 text-xl tracking-wider text-white shadow-[0_8px_24px_rgba(255,42,31,0.35)] transition-transform duration-150 hover:scale-[1.02] disabled:opacity-50"
              >
                Reserve Order
              </button>
            </div>
            {onViewCodeDetails && (
              <button
                type="button"
                onClick={onViewCodeDetails}
                data-testid="cart-view-cpp-btn"
                className="font-brush mt-3 flex w-full items-center justify-center gap-1.5 rounded-md border border-white/10 bg-zinc-900/70 py-1.5 text-xs text-zinc-300 transition-colors hover:border-[#FF2A1F] hover:text-white"
              >
                <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add to Cart C++ Code &amp; Time/Space Complexity</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
