import { CityOption, Language } from '../types/driveos';
import { findNearestCity, haversineDistanceKm } from './weatherLogic';

export type GpsStatusKind =
  | 'idle'
  | 'searching'
  | 'active'
  | 'lost'
  | 'denied'
  | 'disabled'
  | 'unavailable';

export type GpsAccuracyLevel = 'high' | 'medium' | 'low' | 'unknown';

export interface GpsFix {
  latitude: number;
  longitude: number;
  accuracyM: number | null;
  speedKmh: number | null;
  headingDeg: number | null;
  altitudeM: number | null;
  provider: string;
  timestampMs: number;
}

export const GPS_MAX_FIX_AGE_MS = 30_000;
export const GPS_HIGH_ACCURACY_M = 20;
export const GPS_MEDIUM_ACCURACY_M = 80;
export const GPS_CITY_CHANGE_THRESHOLD_KM = 5;

export function isFixStale(
  fixTimestampMs: number,
  nowMs: number = Date.now(),
  maxAgeMs: number = GPS_MAX_FIX_AGE_MS,
): boolean {
  if (!Number.isFinite(fixTimestampMs) || fixTimestampMs <= 0) return true;
  return nowMs - fixTimestampMs > maxAgeMs;
}

export function isValidCoordinate(lat: number, lon: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= -90 &&
    lat <= 90 &&
    lon >= -180 &&
    lon <= 180 &&
    !(lat === 0 && lon === 0)
  );
}

export function classifyAccuracy(accuracyM: number | null | undefined): GpsAccuracyLevel {
  if (typeof accuracyM !== 'number' || !Number.isFinite(accuracyM) || accuracyM <= 0) {
    return 'unknown';
  }
  if (accuracyM <= GPS_HIGH_ACCURACY_M) return 'high';
  if (accuracyM <= GPS_MEDIUM_ACCURACY_M) return 'medium';
  return 'low';
}

/**
 * Selects whether a new GPS fix should replace the current fix.
 * Rejects invalid or stale fixes (> 30s) and favors higher precision when timestamps are close.
 */
export function shouldAcceptFix(
  current: GpsFix | null,
  candidate: GpsFix,
  nowMs: number = Date.now(),
): boolean {
  if (!isValidCoordinate(candidate.latitude, candidate.longitude)) return false;
  if (isFixStale(candidate.timestampMs, nowMs)) return false;
  if (!current) return true;
  if (isFixStale(current.timestampMs, nowMs)) return true;

  const timeDeltaMs = candidate.timestampMs - current.timestampMs;
  const candAcc =
    typeof candidate.accuracyM === 'number' && Number.isFinite(candidate.accuracyM) && candidate.accuracyM > 0
      ? candidate.accuracyM
      : Number.POSITIVE_INFINITY;
  const currAcc =
    typeof current.accuracyM === 'number' && Number.isFinite(current.accuracyM) && current.accuracyM > 0
      ? current.accuracyM
      : Number.POSITIVE_INFINITY;

  // Strongly newer fix (> 10s newer) wins as long as it isn't massively worse
  if (timeDeltaMs > 10_000 && candAcc <= Math.max(currAcc * 2.5, 150)) {
    return true;
  }

  // Prefer significantly more accurate fix
  if (candAcc < currAcc * 0.9) return true;

  // Accept newer fix if accuracy is comparable or better
  if (timeDeltaMs >= 0 && candAcc <= currAcc * 1.25) return true;

  // Accept GPS provider over network provider when accuracy is reasonably close
  if (
    candidate.provider === 'gps' &&
    current.provider !== 'gps' &&
    candAcc <= currAcc * 1.3 &&
    timeDeltaMs > -5_000
  ) {
    return true;
  }

  return false;
}

/**
 * Determines if coordinates moved meaningfully enough to refresh city name, weather & prayer times.
 */
export function shouldUpdateLocationTarget(
  prevLat: number | null | undefined,
  prevLon: number | null | undefined,
  nextLat: number,
  nextLon: number,
  thresholdKm: number = GPS_CITY_CHANGE_THRESHOLD_KM,
): boolean {
  if (!isValidCoordinate(nextLat, nextLon)) return false;
  if (
    typeof prevLat !== 'number' ||
    typeof prevLon !== 'number' ||
    !isValidCoordinate(prevLat, prevLon)
  ) {
    return true;
  }
  return haversineDistanceKm(prevLat, prevLon, nextLat, nextLon) >= thresholdKm;
}

/**
 * Resolves display city metadata from real GPS coordinates while ALWAYS preserving exact GPS lat/lon
 * for weather and astronomical prayer times.
 */
export function resolveCityFromGps(
  lat: number,
  lon: number,
  cities: CityOption[],
): { city: CityOption; distanceKm: number | null } {
  const safeLat = Number(lat.toFixed(5));
  const safeLon = Number(lon.toFixed(5));
  const nearest = findNearestCity(safeLat, safeLon, cities);
  const localTz = -new Date().getTimezoneOffset() / 60;

  if (nearest && nearest.distanceKm <= 45) {
    return {
      city: {
        ...nearest.city,
        latitude: safeLat,
        longitude: safeLon,
        timezoneOffsetHours: nearest.city.countryEn === 'Saudi Arabia' ? 3 : localTz,
      },
      distanceKm: nearest.distanceKm,
    };
  }

  return {
    city: {
      id: `gps_${safeLat.toFixed(2)}_${safeLon.toFixed(2)}`,
      nameAr: nearest ? `${nearest.city.nameAr} (قريب)` : `موقع GPS`,
      nameEn: nearest ? `${nearest.city.nameEn} (Nearby)` : `GPS Location`,
      regionAr: nearest?.city.regionAr || '',
      regionEn: nearest?.city.regionEn || '',
      countryAr: nearest?.city.countryAr || '',
      countryEn: nearest?.city.countryEn || '',
      latitude: safeLat,
      longitude: safeLon,
      timezoneOffsetHours:
        nearest && nearest.city.countryEn === 'Saudi Arabia' && nearest.distanceKm <= 150
          ? 3
          : localTz,
    },
    distanceKm: nearest ? nearest.distanceKm : null,
  };
}

export function formatAccuracyLabel(accuracyM: number | null | undefined, lang: Language): string {
  if (typeof accuracyM !== 'number' || !Number.isFinite(accuracyM) || accuracyM <= 0) return '';
  const rounded = accuracyM < 10 ? Math.max(1, Math.round(accuracyM)) : Math.round(accuracyM);
  return lang === 'ar' ? `±${rounded} م` : `±${rounded} m`;
}

export function getGpsStatusMeta(
  status: GpsStatusKind,
  accuracyM: number | null | undefined,
  lang: Language,
): { color: string; label: string; shortLabel: string; refining: boolean } {
  const accLevel = classifyAccuracy(accuracyM);
  const accText = formatAccuracyLabel(accuracyM, lang);

  if (status === 'active') {
    const refining = accLevel === 'low';
    const labelBase = lang === 'ar' ? 'تم تحديد الموقع' : 'Location locked';
    return {
      color: refining ? '#F59E0B' : '#10B981',
      label: accText ? `${labelBase} (${accText})` : labelBase,
      shortLabel: accText
        ? lang === 'ar'
          ? `تم التحديد ${accText}`
          : `Locked ${accText}`
        : labelBase,
      refining,
    };
  }
  if (status === 'searching') {
    return {
      color: '#F59E0B',
      label: lang === 'ar' ? 'جارٍ تحديد الموقع...' : 'Locating...',
      shortLabel: lang === 'ar' ? 'جارٍ تحديد الموقع' : 'Locating',
      refining: true,
    };
  }
  if (status === 'disabled') {
    return {
      color: '#EF4444',
      label: lang === 'ar' ? 'تعذر تحديد الموقع (GPS مغلق)' : 'GPS disabled on device',
      shortLabel: lang === 'ar' ? 'GPS مغلق' : 'GPS Off',
      refining: false,
    };
  }
  if (status === 'denied') {
    return {
      color: '#EF4444',
      label: lang === 'ar' ? 'تعذر تحديد الموقع (الإذن مرفوض)' : 'Location permission denied',
      shortLabel: lang === 'ar' ? 'إذن الموقع مرفوض' : 'GPS Denied',
      refining: false,
    };
  }
  if (status === 'lost' || status === 'unavailable') {
    return {
      color: '#EF4444',
      label: lang === 'ar' ? 'تعذر تحديد الموقع' : 'Unable to determine location',
      shortLabel: lang === 'ar' ? 'تعذر تحديد الموقع' : 'No GPS Fix',
      refining: false,
    };
  }
  return {
    color: '#64748B',
    label: lang === 'ar' ? 'GPS متوقف' : 'GPS Idle',
    shortLabel: lang === 'ar' ? 'GPS متوقف' : 'GPS Idle',
    refining: false,
  };
}
