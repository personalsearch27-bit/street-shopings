import { useEffect, useRef, useState } from 'react';
import {
  STREET_SHOPS,
  getShopHitZoneWidths,
  type ShopId,
} from '../utils/shopPlaza';

interface ShopStreetPlazaProps {
  activeShop: ShopId | null;
  onActiveShopChange: (shop: ShopId | null) => void;
  onEnterStore: (shopId: ShopId) => void;
  enteringStore: ShopId | null;
  /** True as soon as video finishes and street plaza becomes active */
  isRevealed: boolean;
}

const TOTAL_NEUTRAL_SPAN = STREET_SHOPS.reduce(
  (sum, s) => sum + (s.neutralSliceEndPct - s.neutralSliceStartPct),
  0
);

export function ShopStreetPlaza({
  activeShop,
  onActiveShopChange,
  onEnterStore,
  enteringStore,
  isRevealed,
}: ShopStreetPlazaProps) {
  const hitZones = getShopHitZoneWidths(activeShop);
  const [prevShop, setPrevShop] = useState<ShopId | null>(null);
  const prevRef = useRef<ShopId | null>(null);
  const clearPrevTimerRef = useRef<number | null>(null);

  const enteringShopObj =
    STREET_SHOPS.find((s) => s.id === enteringStore) ?? null;

  // Keep the previously hovered shop solid underneath while the newly hovered shop
  // crossfades smoothly on top (prevents any brightness dip during rapid sweeps).
  useEffect(() => {
    const previous = prevRef.current;
    if (previous !== activeShop) {
      if (clearPrevTimerRef.current) {
        window.clearTimeout(clearPrevTimerRef.current);
        clearPrevTimerRef.current = null;
      }
      if (previous !== null && activeShop !== null) {
        setPrevShop(previous);
        clearPrevTimerRef.current = window.setTimeout(() => {
          setPrevShop(null);
          clearPrevTimerRef.current = null;
        }, 560);
      } else if (activeShop === null) {
        setPrevShop(null);
      }
      prevRef.current = activeShop;
    }
  }, [activeShop]);

  useEffect(() => {
    return () => {
      if (clearPrevTimerRef.current) {
        window.clearTimeout(clearPrevTimerRef.current);
      }
    };
  }, []);

  return (
    <div
      className="absolute inset-0 z-25 overflow-hidden bg-[#060608]"
      data-testid="shop-street-plaza"
      data-active-shop={activeShop ?? 'none'}
      data-entering-store={enteringStore ?? 'none'}
      data-revealed={isRevealed ? 'true' : 'false'}
      onMouseLeave={() => {
        if (!enteringStore) {
          onActiveShopChange(null);
        }
      }}
    >
      {/* Slight buttery camera push-in when video ends, and deep doorway dive when entering a store */}
      <div
        className="relative h-full w-full will-change-[transform,opacity]"
        style={{
          opacity: enteringStore ? 0.25 : 1,
          transform: enteringStore
            ? 'scale(2.55)'
            : isRevealed
              ? activeShop
                ? 'scale(1.058)'
                : 'scale(1.042)'
              : 'scale(1)',
          transformOrigin: enteringShopObj
            ? enteringShopObj.focalOrigin
            : '50% 56%',
          transition: enteringStore
            ? 'transform 760ms cubic-bezier(0.22, 1, 0.36, 1), opacity 620ms ease-in'
            : 'transform 1050ms cubic-bezier(0.16, 1, 0.3, 1), opacity 400ms ease-out',
        }}
      >
        {/* 1. Always-solid Neutral Car-Free 4-Shop Composite Strip (base layer z-0) */}
        <div
          aria-hidden={activeShop !== null}
          className="absolute inset-0 z-0 flex h-full w-full"
        >
          {STREET_SHOPS.map((shop, idx) => {
            const sliceSpan =
              shop.neutralSliceEndPct - shop.neutralSliceStartPct;
            const colWidthPct = (sliceSpan / TOTAL_NEUTRAL_SPAN) * 100;
            const imgWidthPct = (100 / sliceSpan) * 100;
            const imgLeftPct = -(shop.neutralSliceStartPct / sliceSpan) * 100;
            const imgHeightPct = (100 / TOTAL_NEUTRAL_SPAN) * 100;

            return (
              <div
                key={`neutral-${shop.id}`}
                className="relative h-full overflow-hidden"
                style={{ width: `${colWidthPct}%` }}
              >
                <img
                  src={shop.neutralSliceSrc}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="pointer-events-none absolute max-w-none select-none"
                  style={{
                    width: `${imgWidthPct}%`,
                    height: `${imgHeightPct}%`,
                    left: `${imgLeftPct}%`,
                    top: `${-(imgHeightPct - 100) * 0.56}%`,
                  }}
                />
                {idx > 0 && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-0 w-3 bg-gradient-to-r from-black/50 to-transparent"
                  />
                )}
                {idx < STREET_SHOPS.length - 1 && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 right-0 w-3 bg-gradient-to-l from-black/50 to-transparent"
                  />
                )}
              </div>
            );
          })}
        </div>

        {/* 2. Layered Enlarged Storefront Photos (active shop glides in over previous shop) */}
        {STREET_SHOPS.map((shop) => {
          const isHovered = activeShop === shop.id;
          const isHoldingUnderneath = prevShop === shop.id && !isHovered;

          return (
            <img
              key={`enlarged-${shop.id}`}
              src={shop.enlargedImageSrc}
              alt={`${shop.name} — ${shop.tagline}`}
              referrerPolicy="no-referrer"
              style={{
                zIndex: isHovered ? 20 : isHoldingUnderneath ? 10 : 5,
                opacity: isHovered || isHoldingUnderneath ? 1 : 0,
                transform: isHovered ? 'scale(1.016)' : 'scale(0.992)',
                transformOrigin: shop.focalOrigin,
                transition:
                  'opacity 520ms cubic-bezier(0.22, 1, 0.36, 1), transform 620ms cubic-bezier(0.16, 1, 0.3, 1)',
              }}
              className="pointer-events-none absolute inset-0 h-full w-full object-cover will-change-[opacity,transform]"
            />
          );
        })}

        {/* 3. Interactive Shop Hit-Zones (smoothly match active storefront geometry) */}
        {isRevealed && !enteringStore && (
          <div className="absolute inset-0 z-30 flex h-full w-full">
            {STREET_SHOPS.map((shop) => {
              const isHovered = activeShop === shop.id;
              return (
                <button
                  key={`zone-${shop.id}`}
                  type="button"
                  aria-label={`Enter ${shop.name}`}
                  aria-pressed={isHovered}
                  data-testid={`shop-zone-${shop.id}`}
                  onMouseEnter={() => onActiveShopChange(shop.id)}
                  onFocus={() => onActiveShopChange(shop.id)}
                  onClick={() => onEnterStore(shop.id)}
                  style={{
                    width: `${hitZones[shop.id]}%`,
                    transition: 'width 460ms cubic-bezier(0.22, 1, 0.36, 1)',
                  }}
                  className="relative h-full cursor-pointer border-0 bg-transparent p-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/80"
                />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
