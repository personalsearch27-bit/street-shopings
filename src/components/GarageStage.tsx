import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Search,
  ShoppingBag,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  GARAGE_BACKDROP_SRC,
  GARAGE_VEHICLES,
  computeDropPose,
  computeGoLaunchPose,
  formatSlotCounter,
  getTargetVehicleIndex,
  type SwitchDirection,
} from '../utils/garageState';
import { STREET_SHOPS, type ShopId } from '../utils/shopPlaza';
import {
  PEDESTAL_BRED_IMAGE_SRC,
  PEDESTAL_FRAGMENT_IMAGE_SRC,
  SOLE_WALL_IMAGE_SRC,
  SOLE_WALL_PRODUCTS,
  THREAD_BOUTIQUE_IMAGE_SRC,
  THREAD_BOUTIQUE_PRODUCTS,
  type CartItem,
  type StoreProduct,
} from '../utils/storeCatalog';
import {
  playDropTransitionSound,
  playGoLaunchSound,
  playStorePortalSound,
} from '../utils/soundEffects';
import { CartDrawer, type PlacedOrderSummary } from './CartDrawer';
import { CatalogSearchModal } from './CatalogSearchModal';
import { InteractiveWallShowcase } from './InteractiveWallShowcase';
import { NetflixPortalOverlay } from './NetflixPortalOverlay';
import { ProductDetailView } from './ProductDetailView';
import { SmokeCanvas } from './SmokeCanvas';
import { ShopStreetPlaza } from './ShopStreetPlaza';

const DROP_DURATION_MS = 740;
const LAUNCH_DURATION_MS = 960;
const PORTAL_DURATION_MS = 780;

type StageMode =
  | 'idle'
  | 'dropping'
  | 'launching'
  | 'departed'
  | 'video'
  | 'street'
  | 'entering-store'
  | 'store-wall';

type EnteredStoreId = 'sole-district' | 'thread-theory';

interface CartApiState {
  items: CartItem[];
  totalItems: number;
  totalCostUsd: number;
  canUndo: boolean;
}

export function GarageStage() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [transitionCount, setTransitionCount] = useState(0);
  const [wakeKey, setWakeKey] = useState(0);
  const [burstKey, setBurstKey] = useState(0);
  const [pulseKey, setPulseKey] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [imageFailed, setImageFailed] = useState<Record<string, boolean>>({});
  const [stageMode, setStageMode] = useState<StageMode>('idle');
  const [videoProgress, setVideoProgress] = useState(0);
  const [videoFadingOut, setVideoFadingOut] = useState(false);
  const [activeShop, setActiveShop] = useState<ShopId | null>(null);
  const [enteringStore, setEnteringStore] = useState<ShopId | null>(null);
  const [enteredStore, setEnteredStore] = useState<EnteredStoreId | null>(null);
  const [hoveredWallProduct, setHoveredWallProduct] =
    useState<StoreProduct | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<StoreProduct | null>(
    null
  );
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartTotalItems, setCartTotalItems] = useState(0);
  const [cartTotalCostUsd, setCartTotalCostUsd] = useState(0);
  const [cartCanUndo, setCartCanUndo] = useState(false);
  const [cartBusy, setCartBusy] = useState(false);
  const [cartError, setCartError] = useState<string | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [streetNotice, setStreetNotice] = useState<string | null>(null);

  const vehicleWrapRef = useRef<HTMLDivElement | null>(null);
  const shadowRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const animRafRef = useRef<number>(0);
  const fadeTimerRef = useRef<number | null>(null);
  const portalTimerRef = useRef<number | null>(null);

  const activeVehicle = GARAGE_VEHICLES[activeIndex];
  const currentShopObj =
    STREET_SHOPS.find((s) => s.id === activeShop) ?? null;
  const enteringShopObj =
    STREET_SHOPS.find((s) => s.id === enteringStore) ?? null;
  const enteredShopObj =
    STREET_SHOPS.find((s) => s.id === enteredStore) ?? null;
  const cartCount = cartTotalItems;

  const applyCartSnapshot = useCallback((data: CartApiState) => {
    setCart(Array.isArray(data.items) ? data.items : []);
    setCartTotalItems(typeof data.totalItems === 'number' ? data.totalItems : 0);
    setCartTotalCostUsd(
      typeof data.totalCostUsd === 'number' ? data.totalCostUsd : 0
    );
    setCartCanUndo(Boolean(data.canUndo));
  }, []);

  // Hydrate shopping cart from CS-250 backend on mount
  useEffect(() => {
    let cancelled = false;
    fetch('/api/cart')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: CartApiState | null) => {
        if (!cancelled && data) {
          applyCartSnapshot(data);
        }
      })
      .catch(() => {
        // Leave cart empty if backend is unreachable on initial boot
      });
    return () => {
      cancelled = true;
    };
  }, [applyCartSnapshot]);

  // Preload backdrop, 4 vehicle cutouts, 4 street shop hover images, and store interiors
  useEffect(() => {
    const preloadSources = [
      GARAGE_BACKDROP_SRC,
      ...GARAGE_VEHICLES.map((v) => v.imageSrc),
      ...STREET_SHOPS.map((s) => s.enlargedImageSrc),
      SOLE_WALL_IMAGE_SRC,
      THREAD_BOUTIQUE_IMAGE_SRC,
      PEDESTAL_BRED_IMAGE_SRC,
      PEDESTAL_FRAGMENT_IMAGE_SRC,
    ];
    for (const src of preloadSources) {
      const img = new Image();
      img.src = src;
    }
  }, []);

  const stopAnimationLoop = useCallback(() => {
    if (animRafRef.current) {
      cancelAnimationFrame(animRafRef.current);
      animRafRef.current = 0;
    }
    if (fadeTimerRef.current) {
      window.clearTimeout(fadeTimerRef.current);
      fadeTimerRef.current = null;
    }
    if (portalTimerRef.current) {
      window.clearTimeout(portalTimerRef.current);
      portalTimerRef.current = null;
    }
  }, []);

  const runDropAnimation = useCallback(
    (withSound: boolean) => {
      stopAnimationLoop();
      setVideoProgress(0);
      setVideoFadingOut(false);
      setActiveShop(null);
      setEnteringStore(null);
      setEnteredStore(null);
      setHoveredWallProduct(null);
      setSelectedProduct(null);
      setStreetNotice(null);

      const prefersReducedMotion = window.matchMedia(
        '(prefers-reduced-motion: reduce)'
      ).matches;

      if (withSound) {
        playDropTransitionSound(true);
      }

      if (prefersReducedMotion) {
        if (vehicleWrapRef.current) {
          vehicleWrapRef.current.style.transform = `translate3d(0, ${activeVehicle.stageYOffsetPct}%, 0) scale(${activeVehicle.stageScale})`;
          vehicleWrapRef.current.style.opacity = '1';
        }
        if (shadowRef.current) {
          shadowRef.current.style.transform = 'translate(-50%, -50%) scale(1)';
          shadowRef.current.style.opacity = '0.85';
        }
        setStageMode('idle');
        return;
      }

      setStageMode('dropping');
      setWakeKey((k) => k + 1);

      let impactFired = false;
      const startTime = performance.now();

      const step = (now: number) => {
        const elapsed = now - startTime;
        const progress = Math.min(1, elapsed / DROP_DURATION_MS);
        const pose = computeDropPose(progress);

        if (vehicleWrapRef.current) {
          const currentScale = activeVehicle.stageScale;
          const yTotal = pose.yOffsetPct + activeVehicle.stageYOffsetPct;
          vehicleWrapRef.current.style.transform = `translate3d(0, ${yTotal}%, 0) scale(${
            pose.scaleX * currentScale
          }, ${pose.scaleY * currentScale})`;
          vehicleWrapRef.current.style.opacity = String(pose.opacity);
        }

        if (shadowRef.current) {
          shadowRef.current.style.transform = `translate(-50%, -50%) scale(${pose.shadowScale})`;
          shadowRef.current.style.opacity = String(pose.shadowOpacity);
        }

        if (pose.hasImpacted && !impactFired) {
          impactFired = true;
          setBurstKey((k) => k + 1);
          setPulseKey((k) => k + 1);
        }

        if (progress < 1) {
          animRafRef.current = requestAnimationFrame(step);
        } else {
          animRafRef.current = 0;
          setStageMode('idle');
        }
      };

      const initialPose = computeDropPose(0);
      if (vehicleWrapRef.current) {
        vehicleWrapRef.current.style.transform = `translate3d(0, ${
          initialPose.yOffsetPct + activeVehicle.stageYOffsetPct
        }%, 0) scale(${initialPose.scaleX * activeVehicle.stageScale}, ${
          initialPose.scaleY * activeVehicle.stageScale
        })`;
        vehicleWrapRef.current.style.opacity = String(initialPose.opacity);
      }
      if (shadowRef.current) {
        shadowRef.current.style.transform = `translate(-50%, -50%) scale(${initialPose.shadowScale})`;
        shadowRef.current.style.opacity = String(initialPose.shadowOpacity);
      }

      animRafRef.current = requestAnimationFrame(step);
    },
    [activeVehicle.stageScale, activeVehicle.stageYOffsetPct, stopAnimationLoop]
  );

  // Run initial entrance drop on mount and on every vehicle switch
  const hasMountedRef = useRef(false);
  useEffect(() => {
    const isSwitch = hasMountedRef.current;
    hasMountedRef.current = true;
    runDropAnimation(isSwitch && soundEnabled);

    return () => {
      stopAnimationLoop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIndex, transitionCount]);

  const switchByDirection = useCallback((direction: SwitchDirection) => {
    setActiveIndex((prev) =>
      getTargetVehicleIndex(prev, direction, GARAGE_VEHICLES.length)
    );
    setTransitionCount((c) => c + 1);
  }, []);

  const selectVehicleIndex = useCallback((index: number) => {
    setActiveIndex(index);
    setTransitionCount((c) => c + 1);
  }, []);

  const handleGoAction = useCallback(() => {
    if (
      stageMode === 'launching' ||
      stageMode === 'video' ||
      stageMode === 'street' ||
      stageMode === 'entering-store' ||
      stageMode === 'store-wall'
    ) {
      return;
    }

    if (activeVehicle.goMode === 'video' && activeVehicle.goVideoSrc) {
      stopAnimationLoop();
      setVideoProgress(0);
      setVideoFadingOut(false);
      setActiveShop(null);
      setStageMode('video');
      return;
    }

    const launchMode =
      activeVehicle.goMode === 'video' ? 'launch-drive' : activeVehicle.goMode;

    stopAnimationLoop();
    setStageMode('launching');
    setBurstKey((k) => k + 1);
    setPulseKey((k) => k + 1);
    playGoLaunchSound(soundEnabled, launchMode);

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    if (prefersReducedMotion) {
      if (vehicleWrapRef.current) {
        vehicleWrapRef.current.style.opacity = '0';
      }
      if (shadowRef.current) {
        shadowRef.current.style.opacity = '0';
      }
      setStageMode('departed');
      return;
    }

    const startTime = performance.now();
    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / LAUNCH_DURATION_MS);
      const pose = computeGoLaunchPose(launchMode, progress);

      if (vehicleWrapRef.current) {
        const s = pose.scale * activeVehicle.stageScale;
        vehicleWrapRef.current.style.transform = `translate3d(${
          pose.xOffsetPct
        }%, ${pose.yOffsetPct + activeVehicle.stageYOffsetPct}%, 0) scale(${s}) rotate(${
          pose.rotateDeg
        }deg)`;
        vehicleWrapRef.current.style.opacity = String(pose.opacity);
      }

      if (shadowRef.current) {
        shadowRef.current.style.transform = `translate(-50%, -50%) scale(${pose.shadowScale})`;
        shadowRef.current.style.opacity = String(pose.shadowOpacity);
      }

      if (progress < 1) {
        animRafRef.current = requestAnimationFrame(step);
      } else {
        animRafRef.current = 0;
        setStageMode('departed');
      }
    };

    animRafRef.current = requestAnimationFrame(step);
  }, [
    activeVehicle.goMode,
    activeVehicle.goVideoSrc,
    activeVehicle.stageScale,
    activeVehicle.stageYOffsetPct,
    soundEnabled,
    stageMode,
    stopAnimationLoop,
  ]);

  const handleRecallToPodium = useCallback(() => {
    setTransitionCount((c) => c + 1);
  }, []);

  const handleReturnToStreet = useCallback(() => {
    if (portalTimerRef.current) {
      window.clearTimeout(portalTimerRef.current);
      portalTimerRef.current = null;
    }
    setEnteringStore(null);
    setEnteredStore(null);
    setHoveredWallProduct(null);
    setSelectedProduct(null);
    setStreetNotice(null);
    setStageMode('street');
  }, []);

  const handleEnterStore = useCallback(
    (shopId: ShopId) => {
      if (shopId !== 'sole-district' && shopId !== 'thread-theory') {
        setActiveShop(shopId);
        const target = STREET_SHOPS.find((s) => s.id === shopId);
        setStreetNotice(
          target
            ? `${target.name} interior opens soon — explore Sole District or Thread Theory now`
            : 'Interior opens soon'
        );
        return;
      }

      if (portalTimerRef.current) {
        window.clearTimeout(portalTimerRef.current);
        portalTimerRef.current = null;
      }

      setStreetNotice(null);
      setActiveShop(shopId);
      setEnteringStore(shopId);
      setHoveredWallProduct(null);
      setSelectedProduct(null);
      setStageMode('entering-store');
      playStorePortalSound(soundEnabled);

      const prefersReducedMotion = window.matchMedia(
        '(prefers-reduced-motion: reduce)'
      ).matches;

      portalTimerRef.current = window.setTimeout(
        () => {
          setEnteredStore(shopId);
          setEnteringStore(null);
          setStageMode('store-wall');
          portalTimerRef.current = null;
        },
        prefersReducedMotion ? 100 : PORTAL_DURATION_MS
      );
    },
    [soundEnabled]
  );

  const handleAddToCart = useCallback(
    async (product: StoreProduct, size: string): Promise<boolean> => {
      setCartBusy(true);
      setCartError(null);
      try {
        const res = await fetch('/api/cart/items', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ productId: product.sku, size }),
        });
        const data = await res.json();
        if (!res.ok) {
          setCartError(data?.error ?? 'Could not add item to bag.');
          return false;
        }
        applyCartSnapshot(data as CartApiState);
        return true;
      } catch {
        setCartError('Network error while adding item.');
        return false;
      } finally {
        setCartBusy(false);
      }
    },
    [applyCartSnapshot]
  );

  const handleUpdateCartQuantity = useCallback(
    async (productId: string, size: string, delta: number) => {
      setCartBusy(true);
      setCartError(null);
      try {
        const res = await fetch('/api/cart/items', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ productId, size, delta }),
        });
        const data = await res.json();
        if (!res.ok) {
          setCartError(data?.error ?? 'Could not update item quantity.');
          return;
        }
        applyCartSnapshot(data as CartApiState);
      } catch {
        setCartError('Network error while updating bag.');
      } finally {
        setCartBusy(false);
      }
    },
    [applyCartSnapshot]
  );

  const handleUndoCart = useCallback(async () => {
    setCartBusy(true);
    setCartError(null);
    try {
      const res = await fetch('/api/cart/undo', { method: 'POST' });
      const data = await res.json();
      if (res.ok) {
        applyCartSnapshot(data as CartApiState);
      }
    } catch {
      setCartError('Unable to undo right now.');
    } finally {
      setCartBusy(false);
    }
  }, [applyCartSnapshot]);

  const handleClearCart = useCallback(async () => {
    setCartBusy(true);
    setCartError(null);
    try {
      const res = await fetch('/api/cart', { method: 'DELETE' });
      const data = await res.json();
      if (res.ok) {
        applyCartSnapshot(data as CartApiState);
      }
    } catch {
      setCartError('Unable to clear bag right now.');
    } finally {
      setCartBusy(false);
    }
  }, [applyCartSnapshot]);

  const handleCheckout = useCallback(async (): Promise<PlacedOrderSummary | null> => {
    setCartBusy(true);
    setCartError(null);
    try {
      const res = await fetch('/api/orders', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        setCartError(data?.error ?? 'Could not reserve order.');
        return null;
      }
      if (data?.cart) {
        applyCartSnapshot(data.cart as CartApiState);
      }
      return data?.order as PlacedOrderSummary;
    } catch {
      setCartError('Network error while reserving order.');
      return null;
    } finally {
      setCartBusy(false);
    }
  }, [applyCartSnapshot]);

  const handleReplayVideo = useCallback(() => {
    if (fadeTimerRef.current) {
      window.clearTimeout(fadeTimerRef.current);
      fadeTimerRef.current = null;
    }
    if (portalTimerRef.current) {
      window.clearTimeout(portalTimerRef.current);
      portalTimerRef.current = null;
    }
    setVideoFadingOut(false);
    setActiveShop(null);
    setEnteringStore(null);
    setEnteredStore(null);
    setHoveredWallProduct(null);
    setSelectedProduct(null);
    setStreetNotice(null);
    setVideoProgress(0);
    setStageMode('video');
    requestAnimationFrame(() => {
      if (videoRef.current) {
        videoRef.current.currentTime = 0;
        videoRef.current.play().catch(() => {});
      }
    });
  }, []);

  // Sync mute state to active video element
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.muted = !soundEnabled;
    }
  }, [soundEnabled, stageMode]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (selectedProduct || cartOpen || catalogOpen) return;

      const inExterior =
        stageMode === 'street' ||
        stageMode === 'video' ||
        stageMode === 'entering-store' ||
        stageMode === 'store-wall';

      if (e.key === 'ArrowRight' && !inExterior) {
        e.preventDefault();
        switchByDirection('next');
      } else if (e.key === 'ArrowLeft' && !inExterior) {
        e.preventDefault();
        switchByDirection('prev');
      } else if (e.key === 'Escape') {
        if (stageMode === 'store-wall' || stageMode === 'entering-store') {
          e.preventDefault();
          handleReturnToStreet();
        } else if (
          stageMode === 'video' ||
          stageMode === 'departed' ||
          stageMode === 'street'
        ) {
          e.preventDefault();
          handleRecallToPodium();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    cartOpen,
    catalogOpen,
    handleRecallToPodium,
    handleReturnToStreet,
    selectedProduct,
    stageMode,
    switchByDirection,
  ]);

  const isVideoActive = stageMode === 'video';
  const isStreetActive = stageMode === 'street';
  const isEnteringStore = stageMode === 'entering-store';
  const isStoreWall = stageMode === 'store-wall';
  const isDeparted = stageMode === 'departed';
  const isExteriorMode =
    isVideoActive || isStreetActive || isEnteringStore || isStoreWall;

  const activeWallImageSrc =
    enteredStore === 'thread-theory'
      ? THREAD_BOUTIQUE_IMAGE_SRC
      : SOLE_WALL_IMAGE_SRC;
  const activeWallProducts =
    enteredStore === 'thread-theory'
      ? THREAD_BOUTIQUE_PRODUCTS
      : SOLE_WALL_PRODUCTS;
  const activeStoreAccent = enteredShopObj?.accentHex ?? '#FF2A1F';
  const activeStoreGlow =
    enteredStore === 'thread-theory'
      ? 'rgba(245, 158, 11, 0.55)'
      : 'rgba(255, 42, 31, 0.65)';

  return (
    <main
      className="relative flex min-h-screen w-full flex-col justify-between overflow-hidden bg-[#060608] text-zinc-100 select-none md:h-screen"
      data-testid="garage-stage"
      data-active-vehicle={activeVehicle.id}
      data-stage-mode={stageMode}
      data-entered-store={enteredStore ?? 'none'}
      data-transition-count={transitionCount}
    >
      {/* Top Showroom Bar */}
      <header className="relative z-40 flex items-center justify-between gap-2 px-4 py-3.5 md:px-10 md:py-6 bg-gradient-to-b from-[#060608]/90 via-[#060608]/45 to-transparent">
        <div className="flex items-baseline gap-3 min-w-0">
          <span className="font-display truncate text-base tracking-wider text-white sm:text-2xl md:text-3xl">
            {isStoreWall && enteredShopObj
              ? enteredShopObj.name
              : 'Apex Redline Garage'}
          </span>
          <span
            className="font-signature hidden text-2xl whitespace-nowrap sm:inline"
            style={{
              color:
                isStoreWall && enteredShopObj
                  ? enteredShopObj.accentHex
                  : '#FF2A1F',
            }}
          >
            {isStoreWall && enteredShopObj
              ? enteredShopObj.signatureNote
              : 'Private Collection'}
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          {isStoreWall && (
            <button
              type="button"
              onClick={handleReturnToStreet}
              data-testid="back-to-street-btn"
              className="font-brush flex items-center gap-1 rounded-md border border-white/20 bg-zinc-950/85 px-2.5 py-1.5 text-xs text-zinc-100 transition-colors duration-150 hover:border-[#FF2A1F] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF2A1F] whitespace-nowrap sm:px-3.5 sm:py-2 sm:text-sm"
            >
              <ArrowLeft className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
              <span className="sm:hidden">Street</span>
              <span className="hidden sm:inline">Back to Street</span>
            </button>
          )}
          {isExteriorMode && (
            <button
              type="button"
              onClick={handleRecallToPodium}
              data-testid="back-to-garage-btn"
              className={`font-brush items-center gap-1 rounded-md border border-white/20 bg-zinc-950/85 px-2.5 py-1.5 text-xs text-zinc-100 transition-colors duration-150 hover:border-[#FF2A1F] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF2A1F] whitespace-nowrap sm:px-3.5 sm:py-2 sm:text-sm ${
                isStoreWall ? 'hidden sm:flex' : 'flex'
              }`}
            >
              <X className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
              <span className="sm:hidden">Garage</span>
              <span className="hidden sm:inline">Back to Garage</span>
            </button>
          )}
          {(isStreetActive || isStoreWall || cartCount > 0) && (
            <>
              <button
                type="button"
                onClick={() => setCatalogOpen(true)}
                aria-label="Search and sort catalog"
                data-testid="open-catalog-btn"
                className="font-brush flex items-center gap-1.5 rounded-md border border-white/20 bg-zinc-950/85 px-2.5 py-1.5 text-xs text-zinc-100 transition-colors duration-150 hover:border-[#FF2A1F] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF2A1F] whitespace-nowrap sm:px-3.5 sm:py-2 sm:text-sm"
              >
                <Search className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Search</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setCartError(null);
                  setCartOpen(true);
                }}
                aria-label={`Open shopping bag (${cartCount} items)`}
                data-testid="open-cart-btn"
                className="font-brush relative flex items-center gap-1.5 rounded-md border border-white/20 bg-zinc-950/85 px-2.5 py-1.5 text-xs text-zinc-100 transition-colors duration-150 hover:border-[#FF2A1F] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF2A1F] whitespace-nowrap sm:px-3.5 sm:py-2 sm:text-sm"
              >
                <ShoppingBag className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Bag</span>
                <span
                  className="font-mono-tabular inline-flex min-w-5 items-center justify-center rounded bg-[#FF2A1F] px-1.5 py-0.5 text-[11px] leading-none text-white"
                  data-testid="cart-count-badge"
                >
                  {cartCount}
                </span>
              </button>
            </>
          )}
          {!isStoreWall && (
            <span
              className="font-mono-tabular text-sm tracking-wider text-zinc-300 whitespace-nowrap sm:text-base"
              data-testid="slot-counter"
            >
              {formatSlotCounter(activeIndex, GARAGE_VEHICLES.length)}
            </span>
          )}
          <button
            type="button"
            onClick={() => setSoundEnabled((s) => !s)}
            aria-label={soundEnabled ? 'Mute garage audio' : 'Enable garage audio'}
            aria-pressed={soundEnabled}
            className="flex h-9 w-9 items-center justify-center rounded-md border border-white/15 bg-zinc-950/75 text-zinc-300 transition-colors duration-150 hover:border-[#FF2A1F]/70 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF2A1F] sm:h-10 sm:w-10"
          >
            {soundEnabled ? (
              <Volume2 className="h-4 w-4" aria-hidden="true" />
            ) : (
              <VolumeX className="h-4 w-4 text-zinc-500" aria-hidden="true" />
            )}
          </button>
        </div>
      </header>

      {/* Unified 16:9 Stage Layer */}
      <div className="relative flex flex-1 items-center justify-center md:absolute md:inset-0 md:z-0">
        <div className="relative w-full aspect-video overflow-hidden md:h-auto md:min-h-full md:min-w-full">
          {/* 1. User-Provided Garage Backdrop */}
          <img
            src={GARAGE_BACKDROP_SRC}
            alt="Dark automotive garage with crimson LED wall lines and central turntable podium"
            referrerPolicy="no-referrer"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover"
          />

          {/* 2. Overhead Spotlight Surge Cone */}
          <div
            key={`spot-${pulseKey}`}
            aria-hidden="true"
            className="animate-spotlight-surge pointer-events-none absolute left-1/2 top-0 h-[85%] w-[44%] -translate-x-1/2 opacity-15"
            style={{
              background:
                'radial-gradient(ellipse 55% 88% at 50% 0%, rgba(255,245,235,0.45) 0%, rgba(255,42,31,0.12) 48%, rgba(6,6,8,0) 78%)',
            }}
          />

          {/* 3. Dynamic Turntable Contact Shadow */}
          <div
            ref={shadowRef}
            aria-hidden="true"
            className="pointer-events-none absolute z-10 rounded-full will-change-transform"
            style={{
              left: '50%',
              top: `${activeVehicle.shadowCenterYPct}%`,
              width: `${activeVehicle.shadowWidthPct}%`,
              height: '8.5%',
              background:
                'radial-gradient(ellipse at center, rgba(0,0,0,0.94) 0%, rgba(0,0,0,0.72) 48%, rgba(0,0,0,0) 76%)',
              transform: 'translate(-50%, -50%) scale(1)',
              opacity: 0.85,
            }}
          />

          {/* 4. Crimson Turntable Shockwave Ring on Touchdown */}
          {pulseKey > 0 && (
            <div
              key={`ring-${pulseKey}`}
              aria-hidden="true"
              className="animate-turntable-pulse pointer-events-none absolute z-10 rounded-full border-2 border-[#FF2A1F]/70"
              style={{
                left: '50%',
                top: '80.5%',
                width: '56%',
                height: '13%',
                boxShadow: '0 0 28px rgba(255, 42, 31, 0.45)',
              }}
            />
          )}

          {/* 5. Active Vehicle Cutout (hidden when exterior street/store layers are active) */}
          <div
            ref={vehicleWrapRef}
            className={`pointer-events-none absolute inset-0 z-10 flex items-center justify-center will-change-transform transition-opacity duration-200 ${
              isExteriorMode ? 'opacity-0 invisible' : ''
            }`}
          >
            {imageFailed[activeVehicle.id] ? (
              <div className="flex flex-col items-center justify-center rounded-lg border border-white/15 bg-zinc-950/90 px-8 py-6 text-center">
                <span className="font-display text-3xl tracking-wider text-white">
                  {activeVehicle.manufacturer} {activeVehicle.name}
                </span>
                <span className="font-signature mt-1 text-2xl text-[#FF2A1F]">
                  {activeVehicle.signatureText}
                </span>
              </div>
            ) : (
              <img
                key={activeVehicle.id}
                src={activeVehicle.imageSrc}
                alt={`${activeVehicle.manufacturer} ${activeVehicle.name}`}
                referrerPolicy="no-referrer"
                onError={() =>
                  setImageFailed((prev) => ({
                    ...prev,
                    [activeVehicle.id]: true,
                  }))
                }
                className="h-full w-full object-cover drop-shadow-[0_12px_22px_rgba(0,0,0,0.75)]"
              />
            )}
          </div>

          {/* 6. Real-Time Volumetric Smoke Canvas Overlay */}
          <SmokeCanvas
            burstKey={burstKey}
            wakeKey={wakeKey}
            spreadPct={activeVehicle.smokeSpreadPct}
            originYPct={activeVehicle.shadowCenterYPct}
          />

          {/* 7. Pre-mounted Interactive Street Plaza (sits ready beneath video for seamless cross-dissolve) */}
          {(isVideoActive || isStreetActive || isEnteringStore) && (
            <ShopStreetPlaza
              activeShop={activeShop}
              onActiveShopChange={(shop) => {
                setActiveShop(shop);
                setStreetNotice(null);
              }}
              onEnterStore={handleEnterStore}
              enteringStore={enteringStore}
              isRevealed={isStreetActive || isEnteringStore}
            />
          )}

          {/* 7b. Netflix-Style Store Entry Portal Overlay */}
          <NetflixPortalOverlay
            active={isEnteringStore}
            accentColor={enteringShopObj?.accentHex ?? '#FF2A1F'}
            label={enteringShopObj?.name ?? 'Sole District'}
          />

          {/* 7c. Store Interior Interactive Wall (Sole District Sneakers / Thread Theory) */}
          {isStoreWall && enteredStore && (
            <InteractiveWallShowcase
              wallImageSrc={activeWallImageSrc}
              wallAlt={`${enteredShopObj?.name ?? 'Store'} interior product wall`}
              products={activeWallProducts}
              accentHex={activeStoreAccent}
              glowRgba={activeStoreGlow}
              onSelectProduct={(product) => setSelectedProduct(product)}
              onHoverProductChange={setHoveredWallProduct}
            />
          )}

          {/* 8. Car Exit Video Layer (cross-dissolves smoothly into street plaza when finished) */}
          {(isVideoActive || videoFadingOut) && activeVehicle.goVideoSrc && (
            <div
              className={`absolute inset-0 z-26 overflow-hidden bg-black will-change-[opacity,transform] ${
                videoFadingOut ? 'pointer-events-none' : ''
              }`}
              style={{
                opacity: videoFadingOut ? 0 : 1,
                transform: videoFadingOut ? 'scale(1.042)' : 'scale(1)',
                transformOrigin: '50% 56%',
                transition:
                  'opacity 850ms cubic-bezier(0.22, 1, 0.36, 1), transform 1050ms cubic-bezier(0.16, 1, 0.3, 1)',
              }}
              data-testid="car-video-overlay"
            >
              <video
                ref={videoRef}
                src={activeVehicle.goVideoSrc}
                data-testid="car-exit-video"
                autoPlay
                playsInline
                muted={!soundEnabled}
                onTimeUpdate={(e) => {
                  const vid = e.currentTarget;
                  if (vid.duration > 0) {
                    setVideoProgress((vid.currentTime / vid.duration) * 100);
                  }
                }}
                onEnded={() => {
                  setVideoProgress(100);
                  setActiveShop(null);
                  setVideoFadingOut(true);
                  setStageMode('street');
                  fadeTimerRef.current = window.setTimeout(() => {
                    setVideoFadingOut(false);
                    fadeTimerRef.current = null;
                  }, 920);
                }}
                className="h-full w-full object-cover"
              />

              {/* Subtle bottom progress bar */}
              <div
                className="pointer-events-none absolute bottom-0 left-0 right-0 z-30 h-1 bg-white/15"
                aria-hidden="true"
              >
                <div
                  className="h-full bg-[#FF2A1F] transition-[width] duration-150"
                  style={{ width: `${videoProgress}%` }}
                />
              </div>
            </div>
          )}

          {/* 9. Non-Video Vehicle Departed State (Recall / Next) */}
          {isDeparted && (
            <div
              className="absolute inset-0 z-25 flex flex-col items-center justify-center bg-[#060608]/45 px-6 text-center"
              data-testid="departed-overlay"
            >
              <span className="font-signature text-3xl text-[#FF2A1F] md:text-4xl">
                {activeVehicle.signatureText}
              </span>
              <h2 className="font-display mt-1 text-3xl tracking-wider text-white md:text-5xl">
                {activeVehicle.name} Launched
              </h2>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={handleRecallToPodium}
                  data-testid="recall-vehicle-btn"
                  className="font-brush flex items-center gap-2 rounded-md border border-[#FF2A1F] bg-[#FF2A1F] px-6 py-2.5 text-base text-white transition-transform duration-150 hover:scale-[1.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white whitespace-nowrap"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  <span>Recall to Podium</span>
                </button>
                <button
                  type="button"
                  onClick={() => switchByDirection('next')}
                  className="font-brush flex items-center gap-2 rounded-md border border-white/25 bg-zinc-950/85 px-6 py-2.5 text-base text-zinc-100 transition-colors duration-150 hover:border-white/50 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF2A1F] whitespace-nowrap"
                >
                  <span>Next Vehicle</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Left / Right Switch Arrows */}
        {!isExteriorMode && (
          <>
            <button
              type="button"
              onClick={() => switchByDirection('prev')}
              aria-label="Previous vehicle"
              data-testid="prev-vehicle-btn"
              className="group absolute left-3 top-1/2 z-30 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-md border border-white/20 bg-[#0b0b0f]/85 text-zinc-100 shadow-[0_8px_24px_rgba(0,0,0,0.7)] transition-all duration-150 hover:border-[#FF2A1F] hover:bg-[#161013] hover:text-white active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF2A1F] md:left-8 md:h-14 md:w-14"
            >
              <ChevronLeft
                className="h-6 w-6 transition-transform duration-150 group-hover:-translate-x-0.5 md:h-7 md:w-7"
                aria-hidden="true"
              />
            </button>

            <button
              type="button"
              onClick={() => switchByDirection('next')}
              aria-label="Next vehicle"
              data-testid="next-vehicle-btn"
              className="group absolute right-3 top-1/2 z-30 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-md border border-white/20 bg-[#0b0b0f]/85 text-zinc-100 shadow-[0_8px_24px_rgba(0,0,0,0.7)] transition-all duration-150 hover:border-[#FF2A1F] hover:bg-[#161013] hover:text-white active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF2A1F] md:right-8 md:h-14 md:w-14"
            >
              <ChevronRight
                className="h-6 w-6 transition-transform duration-150 group-hover:translate-x-0.5 md:h-7 md:w-7"
                aria-hidden="true"
              />
            </button>
          </>
        )}
      </div>

      {/* Bottom Footer: switches cleanly between Store Wall, Street Plaza, and Garage HUD */}
      {isStoreWall && enteredStore ? (
        <footer
          className="relative z-40 bg-gradient-to-t from-[#060608] via-[#060608]/92 to-transparent px-4 pb-4 pt-5 md:px-10 md:pb-6 md:pt-10"
          data-testid="store-wall-footer"
        >
          <div className="mx-auto flex max-w-[1360px] flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-3">
                <h2
                  className="font-display text-2xl tracking-wider text-white sm:text-3xl md:text-4xl"
                  data-testid="wall-active-title"
                >
                  {hoveredWallProduct
                    ? hoveredWallProduct.name
                    : `${enteredShopObj?.name ?? 'Store'} Wall`}
                </h2>
                <span
                  className="font-signature text-2xl md:text-3xl whitespace-nowrap"
                  style={{ color: activeStoreAccent }}
                >
                  {hoveredWallProduct
                    ? hoveredWallProduct.edition
                    : enteredStore === 'thread-theory'
                      ? 'Hover Any Piece'
                      : 'Hover Any Pair'}
                </span>
              </div>
              <p className="font-brush mt-0.5 text-xs text-zinc-300 sm:text-sm">
                {hoveredWallProduct
                  ? `$${hoveredWallProduct.priceUsd} · ${hoveredWallProduct.colorway} · Click to inspect & add to cart`
                  : enteredStore === 'thread-theory'
                    ? 'Move cursor over any garment or carry piece to lift & glow — click to open details'
                    : 'Move cursor over a sneaker on the wall to lift & glow — click to open details'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {activeWallProducts.slice(0, 3).map((item) => (
                <button
                  key={`quick-${item.id}`}
                  type="button"
                  onMouseEnter={() => setHoveredWallProduct(item)}
                  onMouseLeave={() => setHoveredWallProduct(null)}
                  onClick={() => setSelectedProduct(item)}
                  className="font-brush rounded-md border border-white/15 bg-zinc-950/85 px-2.5 py-1.5 text-xs text-zinc-200 transition-colors hover:border-[#FF2A1F] hover:text-white whitespace-nowrap md:hidden"
                >
                  {item.name}
                </button>
              ))}
              <button
                type="button"
                onClick={handleReturnToStreet}
                className="font-brush flex items-center gap-1.5 rounded-md border border-white/25 bg-zinc-950/85 px-4 py-2 text-xs text-zinc-100 transition-colors hover:border-white/55 whitespace-nowrap md:text-sm"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Back to Street</span>
              </button>
            </div>
          </div>
        </footer>
      ) : isStreetActive || isEnteringStore ? (
        <footer
          className="relative z-40 bg-gradient-to-t from-[#060608] via-[#060608]/90 to-transparent px-5 pb-5 pt-6 md:px-10 md:pb-7 md:pt-12"
          data-testid="street-footer"
        >
          <div className="mx-auto flex max-w-[1360px] flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-3">
                <h2
                  className="font-display text-3xl tracking-wider text-white md:text-4xl"
                  data-testid="active-shop-title"
                >
                  {currentShopObj ? currentShopObj.name : 'Explore The Strip'}
                </h2>
                <span
                  className="font-signature text-2xl md:text-3xl whitespace-nowrap"
                  style={{ color: currentShopObj?.accentHex ?? '#FF2A1F' }}
                >
                  {currentShopObj
                    ? currentShopObj.signatureNote
                    : 'Click To Enter'}
                </span>
              </div>
              <p className="font-brush mt-1 text-sm text-zinc-300">
                {streetNotice
                  ? streetNotice
                  : currentShopObj
                    ? currentShopObj.id === 'sole-district' ||
                      currentShopObj.id === 'thread-theory'
                      ? `${currentShopObj.tagline} · Click storefront to step inside`
                      : `${currentShopObj.tagline} · VIP preview opening soon`
                    : 'Hover a shop to enlarge it · Click Sole District or Thread Theory to enter'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {STREET_SHOPS.map((shop) => {
                const isSelected = activeShop === shop.id;
                const isEnterable =
                  shop.id === 'sole-district' || shop.id === 'thread-theory';
                return (
                  <button
                    key={`tab-${shop.id}`}
                    type="button"
                    onMouseEnter={() => {
                      setActiveShop(shop.id);
                      setStreetNotice(null);
                    }}
                    onClick={() => handleEnterStore(shop.id)}
                    data-testid={`footer-shop-${shop.id}`}
                    className={`font-brush rounded-md border px-3 py-2 text-xs transition-colors duration-150 whitespace-nowrap md:text-sm ${
                      isSelected
                        ? 'border-[#FF2A1F] bg-[#FF2A1F]/20 text-white'
                        : 'border-white/15 bg-zinc-950/80 text-zinc-300 hover:border-white/35 hover:text-white'
                    }`}
                  >
                    {shop.name}
                    {isEnterable ? ' →' : ''}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={handleReplayVideo}
                data-testid="replay-video-btn"
                className="font-brush flex items-center gap-1.5 rounded-md border border-[#FF2A1F] bg-[#FF2A1F] px-4 py-2 text-xs text-white transition-transform duration-150 hover:scale-[1.03] whitespace-nowrap md:text-sm"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Replay Drive</span>
              </button>
            </div>
          </div>
        </footer>
      ) : (
        <footer className="relative z-30 bg-gradient-to-t from-[#060608] via-[#060608]/90 to-transparent px-5 pb-5 pt-6 md:px-10 md:pb-7 md:pt-12">
          <div className="mx-auto flex max-w-[1360px] flex-col gap-5 md:flex-row md:items-end md:justify-between">
            {/* Vehicle Nameplate + Signature + Primary GO Button */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:gap-6 min-w-0">
              <div className="min-w-0">
                <div className="font-brush flex flex-wrap items-center gap-2 text-sm text-zinc-300">
                  <span className="text-[#FF2A1F]">
                    {activeVehicle.manufacturer}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{activeVehicle.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular">{activeVehicle.year}</span>
                </div>
                <div className="mt-0.5 flex flex-wrap items-baseline gap-x-4 gap-y-0">
                  <h1
                    className="font-display text-3xl tracking-wider text-white md:text-5xl"
                    data-testid="vehicle-title"
                  >
                    {activeVehicle.name}
                  </h1>
                  <span className="font-signature text-2xl text-[#FF2A1F] md:text-3xl whitespace-nowrap">
                    {activeVehicle.signatureText}
                  </span>
                </div>
                <p className="font-brush mt-1 text-sm text-zinc-400">
                  {activeVehicle.drivetrain}
                </p>
              </div>

              {!isVideoActive && (
                <button
                  type="button"
                  onClick={handleGoAction}
                  disabled={stageMode === 'launching'}
                  aria-label={`Go with ${activeVehicle.manufacturer} ${activeVehicle.name}`}
                  data-testid="go-vehicle-btn"
                  className="font-display group flex h-12 shrink-0 items-center justify-center gap-2 rounded-md border border-[#FF2A1F] bg-[#FF2A1F] px-7 text-2xl tracking-wider text-white shadow-[0_8px_28px_rgba(255,42,31,0.35)] transition-all duration-150 hover:bg-[#ff4137] hover:scale-[1.03] active:scale-95 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white whitespace-nowrap"
                >
                  <span>Go</span>
                  <ArrowUpRight
                    className="h-5 w-5 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                    aria-hidden="true"
                  />
                </button>
              )}
            </div>

            {/* Specs & Bay Switcher */}
            <div className="flex flex-col gap-3.5 md:items-end">
              <div className="flex items-center gap-6 border-t border-white/10 pt-3 md:border-t-0 md:pt-0">
                <div>
                  <div className="font-brush text-xs text-zinc-400">Output</div>
                  <div className="font-mono-tabular text-lg text-zinc-100 md:text-xl">
                    {activeVehicle.power}
                  </div>
                </div>
                <div className="h-7 w-px bg-white/10" aria-hidden="true" />
                <div>
                  <div className="font-brush text-xs text-zinc-400">
                    {activeVehicle.topMetricLabel}
                  </div>
                  <div className="font-mono-tabular text-lg text-zinc-100 md:text-xl">
                    {activeVehicle.topMetricValue}
                  </div>
                </div>
              </div>

              {/* Interactive Bay Selector */}
              <nav
                aria-label="Vehicle bay selector"
                className="flex flex-wrap items-center gap-1.5"
              >
                {GARAGE_VEHICLES.map((vehicle, idx) => {
                  const isActive = idx === activeIndex;
                  return (
                    <button
                      key={vehicle.id}
                      type="button"
                      onClick={() => selectVehicleIndex(idx)}
                      aria-current={isActive ? 'true' : undefined}
                      className={`font-brush flex items-center gap-2 rounded-md border px-3.5 py-2 text-sm transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF2A1F] ${
                        isActive
                          ? 'border-[#FF2A1F] bg-[#FF2A1F]/15 text-white'
                          : 'border-white/10 bg-zinc-950/70 text-zinc-400 hover:border-white/25 hover:text-zinc-200'
                      }`}
                    >
                      <span className="font-mono-tabular text-xs opacity-75">
                        0{idx + 1}
                      </span>
                      <span>{vehicle.manufacturer}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
          </div>
        </footer>
      )}

      {/* Product Detail Modal (2K Glass-Pedestal Presentation + Add to Cart) */}
      {selectedProduct && (
        <ProductDetailView
          product={selectedProduct}
          wallImageSrc={
            selectedProduct.store === 'thread-theory'
              ? THREAD_BOUTIQUE_IMAGE_SRC
              : SOLE_WALL_IMAGE_SRC
          }
          accentHex={
            selectedProduct.store === 'thread-theory' ? '#F59E0B' : '#FF2A1F'
          }
          onAddToCart={handleAddToCart}
          onOpenCart={() => {
            setSelectedProduct(null);
            setCartError(null);
            setCartOpen(true);
          }}
          onClose={() => setSelectedProduct(null)}
        />
      )}

      {/* Search by Name / ID & Sort by Price Modal (CS-250 API backed) */}
      <CatalogSearchModal
        open={catalogOpen}
        defaultStore={enteredStore ?? 'all'}
        onClose={() => setCatalogOpen(false)}
        onInspectProduct={(product) => {
          setCatalogOpen(false);
          setSelectedProduct(product);
        }}
        onAddToCart={handleAddToCart}
      />

      {/* Slide-Over Shopping Bag Drawer */}
      <CartDrawer
        open={cartOpen}
        items={cart}
        totalItems={cartTotalItems}
        totalCostUsd={cartTotalCostUsd}
        canUndo={cartCanUndo}
        busy={cartBusy}
        errorMsg={cartError}
        onClose={() => setCartOpen(false)}
        onUpdateQuantity={(productId, size, delta) => {
          void handleUpdateCartQuantity(productId, size, delta);
        }}
        onUndo={() => {
          void handleUndoCart();
        }}
        onClearCart={() => {
          void handleClearCart();
        }}
        onCheckout={handleCheckout}
      />
    </main>
  );
}
