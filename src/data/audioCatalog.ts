import { TRAVEL_DUA_AUTHENTIC } from './adhkar.ts';
import { EVENING_ADHKAR, MORNING_ADHKAR } from './morningEveningAdhkar.ts';

export type AudioCatalogSection = 'travel' | 'morning' | 'evening';

export interface AudioCatalogEntry {
  id: string;
  section: AudioCatalogSection;
  titleAr: string;
  titleEn: string;
  textAr: string;
  targetCount: number;
}

export const AUDIO_CATALOG: AudioCatalogEntry[] = [
  {
    id: 'travel-dua',
    section: 'travel',
    titleAr: TRAVEL_DUA_AUTHENTIC.titleAr,
    titleEn: TRAVEL_DUA_AUTHENTIC.titleEn,
    textAr: TRAVEL_DUA_AUTHENTIC.fullTextAr,
    targetCount: 1,
  },
  {
    id: 'travel-dua-return',
    section: 'travel',
    titleAr: 'دعاء الرجوع من السفر',
    titleEn: 'Return from Travel Supplication',
    textAr: TRAVEL_DUA_AUTHENTIC.returnTextAr,
    targetCount: 1,
  },
  ...MORNING_ADHKAR.map((item) => ({
    id: item.id,
    section: 'morning' as const,
    titleAr: item.titleAr,
    titleEn: item.titleEn,
    textAr: item.textAr,
    targetCount: item.targetCount,
  })),
  ...EVENING_ADHKAR.map((item) => ({
    id: item.id,
    section: 'evening' as const,
    titleAr: item.titleAr,
    titleEn: item.titleEn,
    textAr: item.textAr,
    targetCount: item.targetCount,
  })),
];

export const AUDIO_CATALOG_MAP = new Map<string, AudioCatalogEntry>(
  AUDIO_CATALOG.map((entry) => [entry.id, entry]),
);

export const MORNING_AUDIO_IDS = MORNING_ADHKAR.map((item) => item.id);
export const EVENING_AUDIO_IDS = EVENING_ADHKAR.map((item) => item.id);
export const TRAVEL_AUDIO_IDS = ['travel-dua', 'travel-dua-return'];
