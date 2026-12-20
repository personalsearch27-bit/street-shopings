import { useEffect, useState } from 'react';

interface GarageIntroOverlayProps {
  /** Called right as the Netflix zoom-in begins so the garage reveals smoothly behind it */
  onRevealStart: () => void;
  /** Called once the intro finishes and can be unmounted */
  onComplete: () => void;
}

const TITLE_TEXT = 'Apex Redline Garage';
const CHAR_INTERVAL_MS = 72;
const HOLD_AFTER_TYPE_MS = 320;
const ZOOM_DURATION_MS = 920;

export function GarageIntroOverlay({
  onRevealStart,
  onComplete,
}: GarageIntroOverlayProps) {
  const [typedCount, setTypedCount] = useState(0);
  const [phase, setPhase] = useState<'typing' | 'zooming' | 'done'>('typing');

  useEffect(() => {
    const prefersReduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    if (prefersReduced) {
      setTypedCount(TITLE_TEXT.length);
      onRevealStart();
      setPhase('done');
      onComplete();
      return;
    }

    let cancelled = false;
    let holdTimer: number | null = null;
    let zoomTimer: number | null = null;
    let typeTimer: number | null = null;
    let started = false;

    const startTyping = () => {
      if (cancelled || started) return;
      started = true;
      let current = 0;
      const typeNext = () => {
        if (cancelled) return;
        current += 1;
        setTypedCount(current);
        if (current < TITLE_TEXT.length) {
          typeTimer = window.setTimeout(typeNext, CHAR_INTERVAL_MS);
        } else {
          holdTimer = window.setTimeout(() => {
            if (cancelled) return;
            setPhase('zooming');
            onRevealStart();
            zoomTimer = window.setTimeout(() => {
              if (cancelled) return;
              setPhase('done');
              onComplete();
            }, ZOOM_DURATION_MS);
          }, HOLD_AFTER_TYPE_MS);
        }
      };
      typeTimer = window.setTimeout(typeNext, 160);
    };

    const fallbackStart = window.setTimeout(startTyping, 600);
    if (document.fonts?.ready) {
      void document.fonts.ready.then(startTyping);
    } else {
      startTyping();
    }

    return () => {
      cancelled = true;
      window.clearTimeout(fallbackStart);
      if (typeTimer) window.clearTimeout(typeTimer);
      if (holdTimer) window.clearTimeout(holdTimer);
      if (zoomTimer) window.clearTimeout(zoomTimer);
    };
  }, [onComplete, onRevealStart]);

  const skipIntro = () => {
    if (phase === 'done') return;
    onRevealStart();
    setPhase('done');
    onComplete();
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        skipIntro();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (phase === 'done') return null;

  const isZooming = phase === 'zooming';

  return (
    <div
      data-testid="garage-intro-overlay"
      data-phase={phase}
      onClick={skipIntro}
      role="button"
      tabIndex={0}
      aria-label="Skip opening intro"
      className={`fixed inset-0 z-[100] flex cursor-pointer items-center justify-center overflow-hidden bg-black ${
        isZooming ? 'animate-intro-backdrop-fade pointer-events-none' : ''
      }`}
    >
      {/* Subtle Crimson Ambient Glow behind typed name */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 transition-opacity duration-500 ${
          isZooming ? 'opacity-100' : 'opacity-60'
        }`}
        style={{
          background:
            'radial-gradient(ellipse 52% 32% at 50% 50%, rgba(255,42,31,0.22) 0%, rgba(160,12,8,0.08) 42%, rgba(0,0,0,0) 75%)',
        }}
      />

      {/* Netflix-style Crimson Light Ribbons burst on zoom-in */}
      {isZooming && (
        <div
          aria-hidden="true"
          className="animate-intro-ribbon-burst pointer-events-none absolute inset-0 flex items-center justify-center"
        >
          <div
            className="h-[130%] w-[26%]"
            style={{
              background:
                'linear-gradient(90deg, rgba(0,0,0,0) 0%, rgba(255,42,31,0.16) 24%, rgba(255,68,52,0.72) 50%, rgba(255,42,31,0.16) 76%, rgba(0,0,0,0) 100%)',
            }}
          />
          <div
            className="absolute h-[130%] w-[10%] -translate-x-32"
            style={{
              background:
                'linear-gradient(90deg, rgba(0,0,0,0) 0%, rgba(255,42,31,0.6) 50%, rgba(0,0,0,0) 100%)',
            }}
          />
          <div
            className="absolute h-[130%] w-[10%] translate-x-32"
            style={{
              background:
                'linear-gradient(90deg, rgba(0,0,0,0) 0%, rgba(255,42,31,0.6) 50%, rgba(0,0,0,0) 100%)',
            }}
          />
        </div>
      )}

      {/* Typed Red Garage Name → Netflix Zoom-In */}
      <div
        className={`relative z-10 flex flex-col items-center px-6 text-center ${
          isZooming ? 'animate-intro-netflix-zoom' : ''
        }`}
      >
        <h1
          data-testid="intro-typed-title"
          className="font-display text-4xl leading-none tracking-[0.06em] text-[#FF2A1F] sm:text-6xl md:text-8xl"
          style={{
            textShadow:
              '0 0 28px rgba(255,42,31,0.68), 0 0 64px rgba(255,42,31,0.34)',
          }}
        >
          <span>{TITLE_TEXT.slice(0, typedCount)}</span>
          <span
            aria-hidden="true"
            className={`ml-1 inline-block h-[0.82em] w-[0.08em] align-middle bg-[#FF2A1F] ${
              isZooming ? 'opacity-0' : 'animate-intro-cursor'
            }`}
            style={{ boxShadow: '0 0 14px rgba(255,42,31,0.9)' }}
          />
        </h1>
        <span
          className={`font-signature mt-3 text-2xl tracking-wider text-red-400/80 transition-opacity duration-300 sm:text-3xl ${
            typedCount >= TITLE_TEXT.length ? 'opacity-100' : 'opacity-0'
          }`}
        >
          Private Collection
        </span>
      </div>

      {/* Subtle Skip Hint */}
      {!isZooming && (
        <span className="font-brush pointer-events-none fixed bottom-6 left-1/2 -translate-x-1/2 text-xs tracking-widest text-zinc-500 uppercase">
          Tap to skip
        </span>
      )}
    </div>
  );
}
