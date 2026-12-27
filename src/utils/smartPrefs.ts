import { AppView, Language } from '../types/driveos';
import { persistGet, persistSet } from './storage';

export type PerformanceTier = 'auto' | 'high' | 'balanced' | 'lite';

export interface SmartPrefs {
  autoNightMode: boolean;
  nightStartHour: number;
  nightEndHour: number;
  rememberLastView: boolean;
  hideUnsupportedFeatures: boolean;
  performanceMode: PerformanceTier;
}

export const DEFAULT_SMART_PREFS: SmartPrefs = {
  autoNightMode: false,
  nightStartHour: 18,
  nightEndHour: 6,
  rememberLastView: false,
  hideUnsupportedFeatures: true,
  performanceMode: 'auto',
};

export const STORAGE_LAST_VIEW = 'driveos_last_view_v1';
export const STORAGE_ADHKAR_LAST_INDEX = 'driveos_adhkar_last_index_v1';
export const GPS_WEAK_ACCURACY_M = 80;
export const GPS_UNRELIABLE_SPEED_ACCURACY_M = 100;

const RESTORABLE_VIEWS = new Set<AppView>([
  'home',
  'cockpit',
  'cars',
  'designer',
  'themes',
  'settings',
  'videos',
  'pair',
  'remote',
  'download',
  'guide',
  'faq',
  'camera',
  'account',
  'admin',
]);

export function hydrateSmartPrefs(raw: Partial<SmartPrefs> | null | undefined): SmartPrefs {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_SMART_PREFS };
  const tier: PerformanceTier =
    raw.performanceMode === 'high' ||
    raw.performanceMode === 'balanced' ||
    raw.performanceMode === 'lite' ||
    raw.performanceMode === 'auto'
      ? raw.performanceMode
      : 'auto';

  const clampHour = (h: unknown, fb: number) =>
    typeof h === 'number' && Number.isFinite(h) ? Math.max(0, Math.min(23, Math.floor(h))) : fb;

  return {
    autoNightMode: typeof raw.autoNightMode === 'boolean' ? raw.autoNightMode : DEFAULT_SMART_PREFS.autoNightMode,
    nightStartHour: clampHour(raw.nightStartHour, DEFAULT_SMART_PREFS.nightStartHour),
    nightEndHour: clampHour(raw.nightEndHour, DEFAULT_SMART_PREFS.nightEndHour),
    rememberLastView:
      typeof raw.rememberLastView === 'boolean' ? raw.rememberLastView : DEFAULT_SMART_PREFS.rememberLastView,
    hideUnsupportedFeatures:
      typeof raw.hideUnsupportedFeatures === 'boolean'
        ? raw.hideUnsupportedFeatures
        : DEFAULT_SMART_PREFS.hideUnsupportedFeatures,
    performanceMode: tier,
  };
}

/**
 * Returns true when local clock falls within the configured night window (handles midnight wrap).
 */
export function isNightTimeHour(
  date: Date = new Date(),
  startHour = 18,
  endHour = 6,
): boolean {
  const h = date.getHours();
  if (startHour === endHour) return false;
  if (startHour > endHour) {
    return h >= startHour || h < endHour;
  }
  return h >= startHour && h < endHour;
}

export function isWeakGpsAccuracy(accuracyM: number | null | undefined): boolean {
  return typeof accuracyM === 'number' && Number.isFinite(accuracyM) && accuracyM > GPS_WEAK_ACCURACY_M;
}

/**
 * Suppresses noisy/unreliable GPS speed values when accuracy exceeds 100m.
 */
export function getReliableSpeedKmh(
  speedKmh: number | null | undefined,
  accuracyM: number | null | undefined,
): { value: number | null; weakSignal: boolean; suppressed: boolean } {
  const weak = isWeakGpsAccuracy(accuracyM);
  if (typeof speedKmh !== 'number' || !Number.isFinite(speedKmh)) {
    return { value: null, weakSignal: weak, suppressed: false };
  }
  if (typeof accuracyM === 'number' && Number.isFinite(accuracyM) && accuracyM > GPS_UNRELIABLE_SPEED_ACCURACY_M) {
    return { value: null, weakSignal: true, suppressed: true };
  }
  return { value: Math.max(0, speedKmh), weakSignal: weak, suppressed: false };
}

export function resolveEffectivePerformanceTier(
  configured: PerformanceTier,
  hardwareConcurrency?: number,
  deviceMemoryGb?: number,
): 'high' | 'balanced' | 'lite' {
  if (configured !== 'auto') return configured;
  const cores = typeof hardwareConcurrency === 'number' && Number.isFinite(hardwareConcurrency) ? hardwareConcurrency : 4;
  const mem = typeof deviceMemoryGb === 'number' && Number.isFinite(deviceMemoryGb) ? deviceMemoryGb : 4;
  if (mem <= 2 || cores <= 2) return 'lite';
  if (mem <= 4 || cores <= 4) return 'balanced';
  return 'high';
}

export function formatLastUpdatedTime(isoString: string | null | undefined, lang: Language): string {
  if (!isoString) return '';
  const ts = Date.parse(isoString);
  if (!Number.isFinite(ts)) return '';
  const diffMin = Math.floor((Date.now() - ts) / 60_000);
  if (diffMin < 1) return lang === 'ar' ? 'الآن' : 'just now';
  if (diffMin < 60) {
    return lang === 'ar' ? `منذ ${diffMin} د` : `${diffMin}m ago`;
  }
  const d = new Date(ts);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return lang === 'ar' ? `الساعة ${hh}:${mm}` : `${hh}:${mm}`;
}

/**
 * Simple cooldown lock preventing accidental duplicate rapid taps/requests on head units.
 */
export function createActionGuard(cooldownMs = 700): { canRun: () => boolean; reset: () => void } {
  let lastRun = 0;
  return {
    canRun: () => {
      const now = Date.now();
      if (now - lastRun < cooldownMs) return false;
      lastRun = now;
      return true;
    },
    reset: () => {
      lastRun = 0;
    },
  };
}

export function saveLastView(view: AppView): void {
  if (RESTORABLE_VIEWS.has(view)) {
    persistSet(STORAGE_LAST_VIEW, view);
  }
}

export function loadLastView(): AppView | null {
  const raw = persistGet(STORAGE_LAST_VIEW) as AppView | null;
  if (raw && RESTORABLE_VIEWS.has(raw)) return raw;
  return null;
}

export function saveLastAdhkarIndex(section: 'morning' | 'evening', index: number): void {
  try {
    const raw = persistGet(STORAGE_ADHKAR_LAST_INDEX);
    const map = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    map[section] = Math.max(0, Math.floor(index));
    persistSet(STORAGE_ADHKAR_LAST_INDEX, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

export function loadLastAdhkarIndex(section: 'morning' | 'evening'): number | null {
  try {
    const raw = persistGet(STORAGE_ADHKAR_LAST_INDEX);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, unknown>;
    const v = map?.[section];
    return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : null;
  } catch {
    return null;
  }
}
