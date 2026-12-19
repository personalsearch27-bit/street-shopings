export type ShopId = 'thread-theory' | 'sole-district' | 'form-fable' | 'level-up';

export interface StreetShop {
  id: ShopId;
  name: string;
  tagline: string;
  signatureNote: string;
  accentHex: string;
  focalOrigin: string;
  enlargedImageSrc: string;
  /** High-resolution source image used for this shop's un-enlarged slice in the neutral car-free view */
  neutralSliceSrc: string;
  /** Start percentage (0-100) within neutralSliceSrc */
  neutralSliceStartPct: number;
  /** End percentage (0-100) within neutralSliceSrc */
  neutralSliceEndPct: number;
}

const HQ_THREAD_THEORY =
  '/src/assets/images/store_thread_theory_hq_1797320935986.jpg';
const HQ_SOLE_DISTRICT =
  '/src/assets/images/store_sole_district_hq_1797320935641.jpg';
const HQ_FORM_FABLE =
  '/src/assets/images/store_form_fable_hq_1797320935823.jpg';
const HQ_LEVEL_UP =
  '/src/assets/images/store_level_up_hq_1797320937606.jpg';

export const STREET_SHOPS: readonly StreetShop[] = [
  {
    id: 'thread-theory',
    name: 'Thread Theory',
    tagline: 'Wear Your Story',
    signatureNote: 'Atelier Apparel',
    accentHex: '#F59E0B',
    focalOrigin: '26% 55%',
    enlargedImageSrc: HQ_THREAD_THEORY,
    neutralSliceSrc: HQ_SOLE_DISTRICT,
    neutralSliceStartPct: 0,
    neutralSliceEndPct: 21.8,
  },
  {
    id: 'sole-district',
    name: 'Sole District',
    tagline: 'Step Higher',
    signatureNote: 'Limited Footwear',
    accentHex: '#FF2A1F',
    focalOrigin: '41% 55%',
    enlargedImageSrc: HQ_SOLE_DISTRICT,
    neutralSliceSrc: HQ_FORM_FABLE,
    neutralSliceStartPct: 21.6,
    neutralSliceEndPct: 40.9,
  },
  {
    id: 'form-fable',
    name: 'Form & Fable',
    tagline: 'Crafted for Everyday',
    signatureNote: 'Artisan Studio',
    accentHex: '#FBBF24',
    focalOrigin: '60% 55%',
    enlargedImageSrc: HQ_FORM_FABLE,
    neutralSliceSrc: HQ_SOLE_DISTRICT,
    neutralSliceStartPct: 57.5,
    neutralSliceEndPct: 78.2,
  },
  {
    id: 'level-up',
    name: 'Level Up',
    tagline: 'Play · Stream · Win',
    signatureNote: 'Esports Lounge',
    accentHex: '#A855F7',
    focalOrigin: '76% 55%',
    enlargedImageSrc: HQ_LEVEL_UP,
    neutralSliceSrc: HQ_SOLE_DISTRICT,
    neutralSliceStartPct: 78.2,
    neutralSliceEndPct: 100,
  },
];

export interface ShopHitZones {
  'thread-theory': number;
  'sole-district': number;
  'form-fable': number;
  'level-up': number;
}

/**
 * Returns horizontal percentage widths for the 4 interactive shop hit-zones
 * matching whichever photo state is currently visible so hovering an enlarged
 * shop stays locked onto that shop without boundary jitter.
 */
export function getShopHitZoneWidths(activeShop: ShopId | null): ShopHitZones {
  switch (activeShop) {
    case 'thread-theory':
      return {
        'thread-theory': 54,
        'sole-district': 17,
        'form-fable': 15,
        'level-up': 14,
      };
    case 'sole-district':
      return {
        'thread-theory': 22,
        'sole-district': 35,
        'form-fable': 21,
        'level-up': 22,
      };
    case 'form-fable':
      return {
        'thread-theory': 21,
        'sole-district': 20,
        'form-fable': 37,
        'level-up': 22,
      };
    case 'level-up':
      return {
        'thread-theory': 18,
        'sole-district': 16,
        'form-fable': 18,
        'level-up': 48,
      };
    case null:
    default: {
      const totalSlice = STREET_SHOPS.reduce(
        (sum, s) => sum + (s.neutralSliceEndPct - s.neutralSliceStartPct),
        0
      );
      return {
        'thread-theory':
          ((STREET_SHOPS[0].neutralSliceEndPct - STREET_SHOPS[0].neutralSliceStartPct) /
            totalSlice) *
          100,
        'sole-district':
          ((STREET_SHOPS[1].neutralSliceEndPct - STREET_SHOPS[1].neutralSliceStartPct) /
            totalSlice) *
          100,
        'form-fable':
          ((STREET_SHOPS[2].neutralSliceEndPct - STREET_SHOPS[2].neutralSliceStartPct) /
            totalSlice) *
          100,
        'level-up':
          ((STREET_SHOPS[3].neutralSliceEndPct - STREET_SHOPS[3].neutralSliceStartPct) /
            totalSlice) *
          100,
      };
    }
  }
}
