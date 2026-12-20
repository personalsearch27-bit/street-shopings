import { useState } from 'react';
import {
  getTotalProductStock,
  type StoreProduct,
} from '../utils/storeCatalog';

interface InteractiveWallShowcaseProps {
  wallImageSrc: string;
  wallAlt: string;
  products: readonly StoreProduct[];
  liveInventory?: Readonly<Record<string, Readonly<Record<string, number>>>>;
  accentHex: string;
  glowRgba: string;
  onSelectProduct: (product: StoreProduct) => void;
  onHoverProductChange?: (product: StoreProduct | null) => void;
}

export function InteractiveWallShowcase({
  wallImageSrc,
  wallAlt,
  products,
  liveInventory,
  accentHex,
  glowRgba,
  onSelectProduct,
  onHoverProductChange,
}: InteractiveWallShowcaseProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const handleHover = (product: StoreProduct | null) => {
    setHoveredId(product?.id ?? null);
    onHoverProductChange?.(product);
  };

  return (
    <div
      className="animate-store-enter absolute inset-0 z-30 overflow-hidden bg-[#060608]"
      data-testid="store-wall-showcase"
      data-hovered-product={hoveredId ?? 'none'}
      onMouseLeave={() => handleHover(null)}
    >
      {/* Base high-resolution wall image */}
      <img
        src={wallImageSrc}
        alt={wallAlt}
        referrerPolicy="no-referrer"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover select-none"
      />

      {/* Subtle atmospheric dim when hovering a shoe so the lifted shoe pops */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-black transition-opacity duration-300"
        style={{ opacity: hoveredId ? 0.28 : 0 }}
      />

      {/* Interactive Product Slots: each shoe moves up & glows on cursor hover */}
      {products.map((product) => {
        const isHovered = hoveredId === product.id;
        const { leftPct, topPct, widthPct, heightPct } = product.wallBox;
        const totalStock = getTotalProductStock(product, liveInventory);
        const stockToneClass =
          totalStock <= 0
            ? 'text-red-400'
            : totalStock <= 3
              ? 'text-amber-400'
              : 'text-emerald-400';
        const stockLabel =
          totalStock <= 0
            ? 'Out of stock'
            : totalStock <= 3
              ? `Low stock: ${totalStock} left`
              : `${totalStock} in stock`;

        const imgWidthPct = (100 / widthPct) * 100;
        const imgHeightPct = (100 / heightPct) * 100;
        const imgLeftPct = -(leftPct / widthPct) * 100;
        const imgTopPct = -(topPct / heightPct) * 100;

        return (
          <button
            key={product.id}
            type="button"
            aria-label={`Inspect ${product.name} — $${product.priceUsd}`}
            data-testid={`wall-product-${product.id}`}
            onMouseEnter={() => handleHover(product)}
            onFocus={() => handleHover(product)}
            onClick={() => onSelectProduct(product)}
            style={{
              left: `${leftPct}%`,
              top: `${topPct}%`,
              width: `${widthPct}%`,
              height: `${heightPct}%`,
              zIndex: isHovered ? 35 : 15,
            }}
            className="group absolute cursor-pointer border-0 bg-transparent p-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/90 rounded-lg"
          >
            {/* Shelf recess shadow cast underneath when shoe lifts */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-1 left-[10%] right-[10%] h-3.5 rounded-full bg-black/95 blur-sm transition-opacity duration-300"
              style={{ opacity: isHovered ? 0.95 : 0 }}
            />

            {/* Neon underglow halo behind the hovered shoe */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-[-18%] rounded-full transition-all duration-300 ease-out"
              style={{
                background: `radial-gradient(ellipse at 50% 54%, ${glowRgba} 0%, rgba(255,255,255,0.22) 34%, transparent 72%)`,
                opacity: isHovered ? 1 : 0,
                transform: isHovered ? 'scale(1.22) translateY(-12px)' : 'scale(0.85)',
              }}
            />

            {/* Feathered shoe cutout that physically lifts UP and GLOWS on hover */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 overflow-hidden will-change-[transform,filter]"
              style={{
                opacity: isHovered ? 1 : 0,
                transform: isHovered
                  ? 'translate3d(0, -18px, 0) scale(1.11)'
                  : 'translate3d(0, 0, 0) scale(1)',
                filter: isHovered
                  ? `drop-shadow(0 16px 26px ${glowRgba}) brightness(1.18) contrast(1.06)`
                  : 'none',
                WebkitMaskImage:
                  'radial-gradient(ellipse 88% 86% at 50% 52%, #000 60%, transparent 98%)',
                maskImage:
                  'radial-gradient(ellipse 88% 86% at 50% 52%, #000 60%, transparent 98%)',
                transition:
                  'transform 340ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease-out, filter 300ms ease-out',
              }}
            >
              <img
                src={wallImageSrc}
                alt=""
                referrerPolicy="no-referrer"
                className="pointer-events-none absolute max-w-none select-none"
                style={{
                  width: `${imgWidthPct}%`,
                  height: `${imgHeightPct}%`,
                  left: `${imgLeftPct}%`,
                  top: `${imgTopPct}%`,
                }}
              />
            </span>

            {/* Crisp subtle shelf glow accent & floating label */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md border border-white/20 bg-[#09090d]/92 px-3 py-1 text-center shadow-[0_8px_22px_rgba(0,0,0,0.85)] transition-all duration-250"
              style={{
                opacity: isHovered ? 1 : 0,
                transform: isHovered
                  ? 'translate(-50%, 6px)'
                  : 'translate(-50%, 0px)',
                borderColor: isHovered ? accentHex : undefined,
              }}
            >
              <span className="font-brush block text-xs text-white md:text-sm">
                {product.name}
              </span>
              <span
                className="font-mono-tabular block text-[11px]"
                style={{ color: accentHex }}
              >
                ${product.priceUsd} ·{' '}
                <span
                  className={stockToneClass}
                  data-testid={`wall-stock-${product.sku}`}
                >
                  {stockLabel}
                </span>
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
