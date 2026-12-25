// Pure helpers for native Android OEM FM Radio integration.
// Zero fake stations or simulated frequencies: users add their real local frequencies
// or receive real RDS/frequency broadcasts when supported by the head unit firmware.

export interface NativeFmRadioApp {
  name: string;
  packageName: string;
  activityName?: string;
  platformHint?: string;
  iconDataUrl?: string;
}

export interface NativeFmHardwareState {
  supported: boolean;
  activeAppPackage: string;
  frequencyMhz: number | null;
  rdsStationName: string;
  rdsRadioText: string;
  playing: boolean | null;
  source: 'oem_broadcast' | 'media_session' | 'none';
}

export const EMPTY_FM_STATE: NativeFmHardwareState = {
  supported: false,
  activeAppPackage: '',
  frequencyMhz: null,
  rdsStationName: '',
  rdsRadioText: '',
  playing: null,
  source: 'none',
};

export interface SavedFmFavorite {
  id: string;
  frequencyMhz: number;
  name: string;
  logoUrl?: string;
  addedAt: string;
}

export const KNOWN_OEM_FM_PACKAGES: ReadonlyArray<{
  packageName: string;
  platformHint: string;
}> = [
  { packageName: 'com.syu.radio', platformHint: 'FYT / Topway (UIS7862 / UIS8581 / TS10 / TS18)' },
  { packageName: 'com.microntek.radio', platformHint: 'Microntek MTCD / MTCE / PX5 / PX6' },
  { packageName: 'com.tw.radio', platformHint: 'Topway Legacy FM Radio' },
  { packageName: 'com.ts.mainui', platformHint: 'Topway TS Main UI Radio' },
  { packageName: 'com.xyauto.radio', platformHint: 'XYAuto FM Tuner' },
  { packageName: 'com.nwd.radio', platformHint: 'NWD Head Unit FM' },
  { packageName: 'com.hct.radio', platformHint: 'HCT Head Unit FM' },
  { packageName: 'com.sz.radio', platformHint: 'Generic Android Car Radio' },
  { packageName: 'com.fyt.radio', platformHint: 'FYT Radio Service' },
  { packageName: 'com.car.fmradio', platformHint: 'Android Car FM Radio' },
  { packageName: 'com.android.fmradio', platformHint: 'AOSP FM Radio' },
  { packageName: 'com.qualcomm.qti.fmradio', platformHint: 'Qualcomm Snapdragon FM' },
  { packageName: 'com.caf.fmradio', platformHint: 'CodeAurora FM Radio' },
  { packageName: 'com.motorola.fmradio', platformHint: 'Motorola FM Radio' },
  { packageName: 'com.sec.android.app.fm', platformHint: 'Samsung FM Radio' },
  { packageName: 'com.miui.fm', platformHint: 'Xiaomi FM Radio' },
];

export const FM_MIN_MHZ = 87.5;
export const FM_MAX_MHZ = 108.0;

export function parseFmFrequencyInput(raw: string): number | null {
  const cleaned = raw.trim().replace(',', '.').replace(/\s*mhz$/i, '');
  if (!/^\d{2,3}(\.\d{1,2})?$/.test(cleaned)) return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num < FM_MIN_MHZ || num > FM_MAX_MHZ) return null;
  return Math.round(num * 10) / 10;
}

export function formatFmFrequency(freqMhz: number | null | undefined): string {
  if (typeof freqMhz !== 'number' || !Number.isFinite(freqMhz)) return '—';
  return `${freqMhz.toFixed(1)} MHz`;
}

export function validateFavoriteName(name: string): string {
  return name.trim().slice(0, 60);
}

export function isValidLogoUrl(url: string | undefined): boolean {
  if (!url || !url.trim()) return true;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function upsertSavedFmFavorite(
  list: SavedFmFavorite[],
  frequencyMhz: number,
  name: string,
  logoUrl?: string,
): SavedFmFavorite[] {
  const rounded = Math.round(frequencyMhz * 10) / 10;
  const safeName = validateFavoriteName(name) || `${rounded.toFixed(1)} FM`;
  const safeLogo = logoUrl && isValidLogoUrl(logoUrl) ? logoUrl.trim() : undefined;
  const existingIdx = list.findIndex((item) => Math.abs(item.frequencyMhz - rounded) < 0.05);
  if (existingIdx >= 0) {
    const next = [...list];
    next[existingIdx] = {
      ...next[existingIdx],
      frequencyMhz: rounded,
      name: safeName,
      logoUrl: safeLogo,
    };
    return next;
  }
  const entry: SavedFmFavorite = {
    id: `fm_${String(rounded).replace('.', '_')}`,
    frequencyMhz: rounded,
    name: safeName,
    ...(safeLogo ? { logoUrl: safeLogo } : {}),
    addedAt: new Date().toISOString(),
  };
  return [...list, entry].sort((a, b) => a.frequencyMhz - b.frequencyMhz);
}
