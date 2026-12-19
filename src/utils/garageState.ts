export type GoLaunchMode = 'video' | 'launch-ride' | 'launch-drive' | 'launch-liftoff';

export interface GarageVehicle {
  id: string;
  name: string;
  manufacturer: string;
  category: string;
  imageSrc: string;
  year: string;
  power: string;
  topMetricLabel: string;
  topMetricValue: string;
  drivetrain: string;
  signatureText: string;
  goMode: GoLaunchMode;
  goVideoSrc?: string;
  stageScale: number;
  stageYOffsetPct: number;
  shadowWidthPct: number;
  shadowCenterYPct: number;
  smokeSpreadPct: number;
}

export const GARAGE_BACKDROP_SRC =
  '/assets/aistudio/ducati_8k_garage_1797027242369.jpg_a582712e_2K.jpg_5921090e_2K_64357e27.jpg';

export const CAR_EXIT_VIDEO_SRC =
  '/assets/aistudio/Car_exiting_garage_for_commercial_a27e6761_4d253b35.mp4';

export const GARAGE_VEHICLES: readonly GarageVehicle[] = [
  {
    id: 'ducati-panigale-v4',
    name: 'Panigale V4 R',
    manufacturer: 'Ducati',
    category: 'Superbike',
    imageSrc:
      '/assets/aistudio/ducati_8k_garage_1797027242369.jpg_f25cf487_2K-Photoroom_23611d53.png',
    year: '2025',
    power: '240 HP',
    topMetricLabel: 'Redline',
    topMetricValue: '16,500 RPM',
    drivetrain: 'Desmosedici Stradale V4',
    signatureText: 'Borgo Panigale',
    goMode: 'launch-ride',
    stageScale: 1.0,
    stageYOffsetPct: 0.5,
    shadowWidthPct: 30,
    shadowCenterYPct: 80.5,
    smokeSpreadPct: 24,
  },
  {
    id: 'ferrari-f8-tributo',
    name: 'F8 Tributo',
    manufacturer: 'Ferrari',
    category: 'Berlinetta',
    imageSrc:
      '/assets/aistudio/ducati_8k_garage_1797027242369.jpg_f460a9d9_2K-Photoroom_a36fe37d.png',
    year: '2024',
    power: '710 HP',
    topMetricLabel: '0–100 km/h',
    topMetricValue: '2.9 s',
    drivetrain: '3.9L Twin-Turbo V8',
    signatureText: 'Scuderia Maranello',
    goMode: 'video',
    goVideoSrc: CAR_EXIT_VIDEO_SRC,
    stageScale: 1.04,
    stageYOffsetPct: 0.5,
    shadowWidthPct: 44,
    shadowCenterYPct: 81.5,
    smokeSpreadPct: 34,
  },
  {
    id: 'jeep-wrangler-rubicon',
    name: 'Wrangler Rubicon 392',
    manufacturer: 'Jeep',
    category: '4x4 Off-Road',
    imageSrc:
      '/assets/aistudio/ducati_8k_garage_1797027242369.jpg_f703becd_2K-Photoroom_dd1a58fd.png',
    year: '2025',
    power: '470 HP',
    topMetricLabel: 'Torque',
    topMetricValue: '637 Nm',
    drivetrain: '6.4L HEMI V8 · 4WD',
    signatureText: 'Toledo Trail Rated',
    goMode: 'launch-drive',
    stageScale: 1.02,
    stageYOffsetPct: 0.5,
    shadowWidthPct: 42,
    shadowCenterYPct: 82.0,
    smokeSpreadPct: 34,
  },
  {
    id: 'bell-429-rotorcraft',
    name: '429 Executive',
    manufacturer: 'Bell Flight',
    category: 'Twin-Turbine Rotorcraft',
    imageSrc:
      '/assets/aistudio/ducati_8k_garage_1797027242369.jpg_a582712e_2K-Photoroom_03cb5e7e.png',
    year: '2025',
    power: '1,250 SHP',
    topMetricLabel: 'Cruise',
    topMetricValue: '287 km/h',
    drivetrain: 'Dual Pratt & Whitney PW207D1',
    signatureText: 'Mirabel Flight Deck',
    goMode: 'launch-liftoff',
    stageScale: 1.03,
    stageYOffsetPct: 0.5,
    shadowWidthPct: 42,
    shadowCenterYPct: 80.5,
    smokeSpreadPct: 40,
  },
];

export type SwitchDirection = 'next' | 'prev';

export function wrapVehicleIndex(index: number, total: number): number {
  if (total <= 0) return 0;
  return ((index % total) + total) % total;
}

export function getNextVehicleIndex(currentIndex: number, total: number): number {
  return wrapVehicleIndex(currentIndex + 1, total);
}

export function getPrevVehicleIndex(currentIndex: number, total: number): number {
  return wrapVehicleIndex(currentIndex - 1, total);
}

export function getTargetVehicleIndex(
  currentIndex: number,
  direction: SwitchDirection,
  total: number
): number {
  return direction === 'next'
    ? getNextVehicleIndex(currentIndex, total)
    : getPrevVehicleIndex(currentIndex, total);
}

export function formatSlotCounter(index: number, total: number): string {
  const safeTotal = Math.max(1, total);
  const current = wrapVehicleIndex(index, safeTotal) + 1;
  return `${String(current).padStart(2, '0')} / ${String(safeTotal).padStart(2, '0')}`;
}

export interface DropPose {
  yOffsetPct: number;
  scaleX: number;
  scaleY: number;
  opacity: number;
  shadowScale: number;
  shadowOpacity: number;
  hasImpacted: boolean;
}

const IMPACT_PROGRESS = 0.56;
const COMPRESS_END_PROGRESS = 0.76;

export function computeDropPose(rawProgress: number): DropPose {
  const p = Math.max(0, Math.min(1, rawProgress));

  if (p < IMPACT_PROGRESS) {
    const t = p / IMPACT_PROGRESS;
    const gravity = t * t * (0.25 + 0.75 * t);
    const yOffsetPct = -95 * (1 - gravity);
    const opacity = Math.min(1, 0.1 + t * 1.4);
    const shadowScale = 0.32 + 0.68 * gravity;
    const shadowOpacity = 0.14 + 0.72 * gravity;

    return {
      yOffsetPct,
      scaleX: 0.985 + 0.015 * gravity,
      scaleY: 1.03 - 0.03 * gravity,
      opacity,
      shadowScale,
      shadowOpacity,
      hasImpacted: false,
    };
  }

  if (p < COMPRESS_END_PROGRESS) {
    const t = (p - IMPACT_PROGRESS) / (COMPRESS_END_PROGRESS - IMPACT_PROGRESS);
    const compressWave = Math.sin(t * Math.PI);
    return {
      yOffsetPct: 1.15 * compressWave,
      scaleX: 1 + 0.024 * compressWave,
      scaleY: 1 - 0.042 * compressWave,
      opacity: 1,
      shadowScale: 1 + 0.06 * compressWave,
      shadowOpacity: 0.9,
      hasImpacted: true,
    };
  }

  const t = (p - COMPRESS_END_PROGRESS) / (1 - COMPRESS_END_PROGRESS);
  const damped = Math.sin(t * Math.PI) * (1 - t) * 0.45;
  return {
    yOffsetPct: -0.55 * damped,
    scaleX: 1 - 0.008 * damped,
    scaleY: 1 + 0.014 * damped,
    opacity: 1,
    shadowScale: 1,
    shadowOpacity: 0.85,
    hasImpacted: true,
  };
}

export interface GoLaunchPose {
  xOffsetPct: number;
  yOffsetPct: number;
  scale: number;
  rotateDeg: number;
  opacity: number;
  shadowScale: number;
  shadowOpacity: number;
}

export function computeGoLaunchPose(
  mode: Exclude<GoLaunchMode, 'video'>,
  rawProgress: number
): GoLaunchPose {
  const p = Math.max(0, Math.min(1, rawProgress));

  if (mode === 'launch-liftoff') {
    if (p < 0.22) {
      const t = p / 0.22;
      const hover = Math.sin(t * Math.PI) * 1.4;
      return {
        xOffsetPct: 0,
        yOffsetPct: -hover,
        scale: 1,
        rotateDeg: t * 1.2,
        opacity: 1,
        shadowScale: 1 - t * 0.08,
        shadowOpacity: 0.85 - t * 0.15,
      };
    }
    const t = (p - 0.22) / 0.78;
    const climb = t * t * (0.35 + 0.65 * t);
    return {
      xOffsetPct: 14 * climb,
      yOffsetPct: -115 * climb,
      scale: 1 - 0.08 * climb,
      rotateDeg: 1.2 + 3.2 * climb,
      opacity: p >= 0.999 ? 0 : p > 0.8 ? Math.max(0, 1 - (p - 0.8) / 0.2) : 1,
      shadowScale: Math.max(0.25, 0.92 - 0.67 * climb),
      shadowOpacity: Math.max(0, 0.7 * (1 - climb * 1.25)),
    };
  }

  // Ground vehicle launch (ride or drive)
  const crouchEnd = 0.2;
  if (p < crouchEnd) {
    const t = p / crouchEnd;
    const squat = Math.sin(t * Math.PI);
    return {
      xOffsetPct: -2.2 * squat,
      yOffsetPct: 0.8 * squat,
      scale: 1,
      rotateDeg: mode === 'launch-ride' ? -2.2 * squat : -0.8 * squat,
      opacity: 1,
      shadowScale: 1 + 0.04 * squat,
      shadowOpacity: 0.88,
    };
  }

  const t = (p - crouchEnd) / (1 - crouchEnd);
  const accel = t * t * (0.2 + 0.8 * t);
  const maxX = mode === 'launch-ride' ? 132 : 136;
  const maxScale = mode === 'launch-ride' ? 1.16 : 1.12;
  const maxTilt = mode === 'launch-ride' ? -4.5 : -1.5;

  return {
    xOffsetPct: maxX * accel,
    yOffsetPct: 4.5 * accel,
    scale: 1 + (maxScale - 1) * accel,
    rotateDeg: maxTilt * Math.min(1, t * 1.5),
    opacity: p >= 0.999 ? 0 : p > 0.74 ? Math.max(0, 1 - (p - 0.74) / 0.26) : 1,
    shadowScale: 1 - 0.3 * accel,
    shadowOpacity: Math.max(0, 0.85 * (1 - accel * 1.35)),
  };
}

export interface SmokeSeedParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  life: number;
  maxLife: number;
  tint: 'mist' | 'crimson' | 'tungsten';
  rotation: number;
  spin: number;
}

export function createSmokeBurstSeeds(
  count: number,
  originX: number,
  originY: number,
  spreadWidth: number,
  rand: () => number = Math.random
): SmokeSeedParticle[] {
  const particles: SmokeSeedParticle[] = [];
  const safeCount = Math.max(0, Math.floor(count));

  for (let i = 0; i < safeCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const radialFraction = 0.2 + rand() * 0.95;
    const xJitter = (rand() - 0.5) * spreadWidth * 0.65;
    const yJitter = (rand() - 0.5) * 26;

    const tintRoll = rand();
    const tint: SmokeSeedParticle['tint'] =
      tintRoll < 0.24 ? 'crimson' : tintRoll < 0.52 ? 'tungsten' : 'mist';

    const baseRadius = 38 + rand() * 54;

    particles.push({
      x: originX + xJitter,
      y: originY + yJitter,
      vx: side * (1.4 + radialFraction * 4.4),
      vy: -(0.45 + rand() * 1.65),
      radius: baseRadius,
      maxRadius: baseRadius * (2.1 + rand() * 1.25),
      alpha: 0.42 + rand() * 0.24,
      life: 0,
      maxLife: 1.55 + rand() * 1.1,
      tint,
      rotation: rand() * Math.PI * 2,
      spin: (rand() - 0.5) * 0.8,
    });
  }

  return particles;
}
