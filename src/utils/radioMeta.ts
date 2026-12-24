import { RadioCategory, RadioStation } from '../data/radioStations';

export interface ParsedIcyMetadata {
  icyName: string;
  icyGenre: string;
  streamTitle: string;
}

const GENERIC_JUNK_NAMES = new Set([
  'n/a',
  'na',
  'none',
  'unknown',
  'this is my server name',
  "mini2's broadcast",
  'default',
  'stream',
  'radio',
]);

/**
 * Cleans generic Icecast/Shoutcast placeholder titles so DRIVE OS never displays fake or junk metadata.
 */
export function cleanIcyField(raw?: string | null): string {
  if (!raw) return '';
  const trimmed = raw.replace(/\0/g, '').trim();
  if (!trimmed) return '';
  if (GENERIC_JUNK_NAMES.has(trimmed.toLowerCase())) return '';
  return trimmed;
}

/**
 * Parses raw Shoutcast/Icecast metadata block like: StreamTitle='Surah Al-Fatihah - Reciter';StreamUrl='';
 */
export function parseIcyMetadataBlock(rawBlock: string): string {
  if (!rawBlock) return '';
  const match = rawBlock.match(/StreamTitle='([^']*)'/i);
  if (!match) return '';
  return cleanIcyField(match[1]);
}

/**
 * Attempts to fix UTF-8 strings that were erroneously decoded as Latin-1 by older Icecast servers.
 */
export function repairUtf8Mojibake(input: string): string {
  if (!input) return '';
  // Quick heuristic: classic UTF-8 Arabic byte sequence misread as Latin-1 starts with Ø or Ù
  if (!/[ØÙÃÂÐÑ]/.test(input)) return input;
  try {
    const bytes = new Uint8Array(input.length);
    for (let i = 0; i < input.length; i++) {
      const code = input.charCodeAt(i);
      if (code > 255) return input; // already proper Unicode
      bytes[i] = code;
    }
    const decoded = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    return decoded || input;
  } catch {
    return input;
  }
}

export function filterRadioStations(
  stations: RadioStation[],
  category: RadioCategory,
  searchQuery: string,
  favoriteIds: string[],
): RadioStation[] {
  const q = searchQuery.trim().toLowerCase();
  return stations.filter((s) => {
    if (category === 'favorites' && !favoriteIds.includes(s.id)) return false;
    if (category !== 'all' && category !== 'favorites' && s.category !== category) return false;
    if (!q) return true;
    return (
      s.nameAr.toLowerCase().includes(q) ||
      s.nameEn.toLowerCase().includes(q) ||
      s.countryAr.toLowerCase().includes(q) ||
      s.countryEn.toLowerCase().includes(q) ||
      (s.frequency ? s.frequency.toLowerCase().includes(q) : false) ||
      s.descriptionAr.toLowerCase().includes(q)
    );
  });
}
