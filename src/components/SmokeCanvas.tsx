import { useEffect, useRef } from 'react';
import { createSmokeBurstSeeds, type SmokeSeedParticle } from '../utils/garageState';

interface SmokeCanvasProps {
  /** Incremented whenever an impact smoke burst should erupt */
  burstKey: number;
  /** Incremented at the start of a drop to emit overhead wake mist */
  wakeKey: number;
  /** Horizontal spread percentage of the active vehicle on the 16:9 stage */
  spreadPct: number;
  /** Vertical touchdown line percentage on the 16:9 stage */
  originYPct: number;
}

type PuffTextures = Record<SmokeSeedParticle['tint'], HTMLCanvasElement>;

const CANVAS_W = 960;
const CANVAS_H = 540;
const MAX_PARTICLES = 22;

function buildPuffTexture(
  r: number,
  g: number,
  b: number,
  coreAlpha: number
): HTMLCanvasElement {
  const size = 144;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const lobes = [
    { x: 0.5, y: 0.5, rad: 0.42, a: coreAlpha },
    { x: 0.36, y: 0.47, rad: 0.32, a: coreAlpha * 0.72 },
    { x: 0.64, y: 0.49, rad: 0.32, a: coreAlpha * 0.72 },
    { x: 0.5, y: 0.35, rad: 0.3, a: coreAlpha * 0.6 },
    { x: 0.48, y: 0.61, rad: 0.3, a: coreAlpha * 0.58 },
  ];

  for (const lobe of lobes) {
    const cx = lobe.x * size;
    const cy = lobe.y * size;
    const radius = lobe.rad * size;
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
    grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${lobe.a})`);
    grad.addColorStop(0.42, `rgba(${r}, ${g}, ${b}, ${lobe.a * 0.48})`);
    grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  return canvas;
}

export function SmokeCanvas({
  burstKey,
  wakeKey,
  spreadPct,
  originYPct,
}: SmokeCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<SmokeSeedParticle[]>([]);
  const texturesRef = useRef<PuffTextures | null>(null);
  const rafIdRef = useRef<number>(0);
  const lastTimeRef = useRef<number>(0);
  const latestPropsRef = useRef({ spreadPct, originYPct });
  latestPropsRef.current = { spreadPct, originYPct };

  const ensureLoopRunning = useRef<() => void>(() => {});

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = CANVAS_W;
    canvas.height = CANVAS_H;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    texturesRef.current = {
      mist: buildPuffTexture(224, 230, 238, 0.48),
      tungsten: buildPuffTexture(252, 242, 232, 0.44),
      crimson: buildPuffTexture(255, 68, 52, 0.36),
    };

    const tick = (now: number) => {
      const rawDt = (now - lastTimeRef.current) / 1000;
      lastTimeRef.current = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

      ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

      const textures = texturesRef.current;
      const nextParticles: SmokeSeedParticle[] = [];

      for (const p of particlesRef.current) {
        p.life += dt;
        if (p.life >= p.maxLife) continue;

        const progress = p.life / p.maxLife;
        const drag = Math.pow(0.24, dt);
        p.vx *= drag;
        p.x += p.vx * 44 * dt;
        p.y += p.vy * 44 * dt;
        p.vy -= 0.1 * dt;
        p.rotation += p.spin * dt;

        const currentRadius =
          p.radius + (p.maxRadius - p.radius) * Math.pow(progress, 0.5);

        const fadeIn = Math.min(1, progress / 0.12);
        const fadeOut = Math.pow(1 - progress, 1.45);
        const alpha = p.alpha * fadeIn * fadeOut;

        if (textures && alpha > 0.005) {
          const tex = textures[p.tint];
          ctx.save();
          ctx.globalAlpha = Math.min(0.36, alpha);
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          ctx.scale(1.28, 0.78);
          ctx.drawImage(
            tex,
            -currentRadius,
            -currentRadius,
            currentRadius * 2,
            currentRadius * 2
          );
          ctx.restore();
        }

        nextParticles.push(p);
      }

      particlesRef.current =
        nextParticles.length > MAX_PARTICLES
          ? nextParticles.slice(nextParticles.length - MAX_PARTICLES)
          : nextParticles;

      if (particlesRef.current.length > 0) {
        rafIdRef.current = requestAnimationFrame(tick);
      } else {
        rafIdRef.current = 0;
        ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
      }
    };

    ensureLoopRunning.current = () => {
      if (rafIdRef.current === 0 && particlesRef.current.length > 0) {
        lastTimeRef.current = performance.now();
        rafIdRef.current = requestAnimationFrame(tick);
      }
    };

    return () => {
      if (rafIdRef.current) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = 0;
      }
    };
  }, []);

  // Subtle floor-level smoke burst on touchdown
  useEffect(() => {
    if (burstKey === 0) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const { spreadPct: spread, originYPct: yPct } = latestPropsRef.current;
    const seeds = createSmokeBurstSeeds(
      12,
      CANVAS_W * 0.5,
      CANVAS_H * (yPct / 100),
      CANVAS_W * (spread / 100) * 0.85
    );

    const scale = (CANVAS_W / 1280) * 0.65;
    for (const s of seeds) {
      s.radius *= scale;
      s.maxRadius *= scale;
      s.alpha *= 0.44;
      s.maxLife *= 0.78;
      particlesRef.current.push(s);
    }

    ensureLoopRunning.current();
  }, [burstKey]);

  // Light descending wake mist when vehicle enters from above
  useEffect(() => {
    if (wakeKey === 0) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    for (let i = 0; i < 5; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      particlesRef.current.push({
        x: CANVAS_W * 0.5 + (Math.random() - 0.5) * CANVAS_W * 0.2,
        y: CANVAS_H * (0.2 + Math.random() * 0.42),
        vx: side * (0.35 + Math.random() * 0.85),
        vy: 0.6 + Math.random() * 0.9,
        radius: 18 + Math.random() * 14,
        maxRadius: 48 + Math.random() * 26,
        alpha: 0.1 + Math.random() * 0.08,
        life: 0,
        maxLife: 0.85 + Math.random() * 0.45,
        tint: i % 3 === 0 ? 'tungsten' : i % 4 === 0 ? 'crimson' : 'mist',
        rotation: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.4,
      });
    }

    ensureLoopRunning.current();
  }, [wakeKey]);

  return (
    <canvas
      ref={canvasRef}
      data-testid="smoke-canvas"
      data-burst-count={burstKey}
      className="pointer-events-none absolute inset-0 h-full w-full z-20"
      aria-hidden="true"
    />
  );
}
