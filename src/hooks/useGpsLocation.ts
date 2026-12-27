import { useCallback, useEffect, useRef, useState } from 'react';
import { CityOption } from '../types/driveos';
import { CITIES } from '../data/cities';
import {
  classifyAccuracy,
  GpsFix,
  GpsStatusKind,
  isFixStale,
  isValidCoordinate,
  resolveCityFromGps,
  shouldAcceptFix,
  shouldUpdateLocationTarget,
} from '../utils/gpsEngine';
import { getReliableSpeedKmh } from '../utils/smartPrefs';

export interface NativeLocationBridge {
  isLocationEnabled?: () => boolean;
  hasLocationPermission?: () => boolean;
  requestLocationPermission?: () => void;
  startNativeLocation?: () => boolean;
  stopNativeLocation?: () => void;
  getLastFreshLocation?: () => string;
  openLocationSettings?: () => void;
  openAppSettings?: () => void;
}

function getNativeBridge(): NativeLocationBridge | undefined {
  if (typeof window === 'undefined') return undefined;
  return (window as unknown as { DriveOsNative?: NativeLocationBridge }).DriveOsNative;
}

export interface UseGpsLocationOptions {
  enabled: boolean;
  syncCityToGps: boolean;
  currentLat: number;
  currentLon: number;
  onCityResolved?: (city: CityOption, fix: GpsFix) => void;
  onPermissionDenied?: () => void;
}

export interface GpsLocationState {
  status: GpsStatusKind;
  fix: GpsFix | null;
  speedKmh: number | null;
  accuracyM: number | null;
  accuracyLevel: ReturnType<typeof classifyAccuracy>;
  weakSignal: boolean;
  speedSuppressed: boolean;
  lastError: string | null;
  isNativeLocation: boolean;
  isPermissionDenied: boolean;
  isLocationDisabled: boolean;
  start: () => void;
  stop: () => void;
  requestOneShot: (onResolved?: (city: CityOption, fix: GpsFix) => void) => void;
  openSystemSettings: () => void;
}

function parseNativePayload(raw: string | Record<string, unknown> | null | undefined): GpsFix | null {
  if (!raw) return null;
  try {
    const obj = (typeof raw === 'string' ? JSON.parse(raw) : raw) as Record<string, unknown>;
    const lat = Number(obj.latitude);
    const lon = Number(obj.longitude);
    if (!isValidCoordinate(lat, lon)) return null;
    const rawTs = Number(obj.timestampMs ?? obj.time ?? Date.now());
    if (isFixStale(rawTs)) return null;
    const acc = typeof obj.accuracyM === 'number' && Number.isFinite(obj.accuracyM) && obj.accuracyM > 0
      ? obj.accuracyM
      : typeof obj.accuracy === 'number' && Number.isFinite(obj.accuracy) && obj.accuracy > 0
        ? obj.accuracy
        : null;
    const rawSpeed =
      typeof obj.speedKmh === 'number' && Number.isFinite(obj.speedKmh)
        ? Math.max(0, obj.speedKmh)
        : typeof obj.speedMs === 'number' && Number.isFinite(obj.speedMs)
          ? Math.max(0, obj.speedMs * 3.6)
          : null;
    return {
      latitude: lat,
      longitude: lon,
      accuracyM: acc,
      speedKmh: rawSpeed,
      headingDeg: typeof obj.headingDeg === 'number' && Number.isFinite(obj.headingDeg) ? obj.headingDeg : null,
      altitudeM: typeof obj.altitudeM === 'number' && Number.isFinite(obj.altitudeM) ? obj.altitudeM : null,
      provider: typeof obj.provider === 'string' ? obj.provider : 'gps',
      timestampMs: rawTs,
    };
  } catch {
    return null;
  }
}

export function useGpsLocation(options: UseGpsLocationOptions): GpsLocationState {
  const { enabled, syncCityToGps, currentLat, currentLon, onCityResolved, onPermissionDenied } = options;

  const [status, setStatus] = useState<GpsStatusKind>('idle');
  const [fix, setFix] = useState<GpsFix | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);

  const fixRef = useRef<GpsFix | null>(null);
  const watchIdRef = useRef<number | null>(null);
  const refineTimerRef = useRef<number | null>(null);
  const staleCheckTimerRef = useRef<number | null>(null);
  const lastCitySyncCoordRef = useRef<{ lat: number; lon: number } | null>({
    lat: currentLat,
    lon: currentLon,
  });
  const onCityResolvedRef = useRef(onCityResolved);
  const onPermissionDeniedRef = useRef(onPermissionDenied);
  const syncCityToGpsRef = useRef(syncCityToGps);
  const enabledRef = useRef(enabled);
  const oneShotCbRef = useRef<((city: CityOption, fix: GpsFix) => void) | null>(null);

  onCityResolvedRef.current = onCityResolved;
  onPermissionDeniedRef.current = onPermissionDenied;
  syncCityToGpsRef.current = syncCityToGps;
  enabledRef.current = enabled;

  const isNativeLocation = Boolean(getNativeBridge()?.startNativeLocation);

  // Sync ref when user manually changes city so next GPS update compares cleanly
  useEffect(() => {
    lastCitySyncCoordRef.current = { lat: currentLat, lon: currentLon };
  }, [currentLat, currentLon]);

  const applyIncomingFix = useCallback((candidate: GpsFix, forceCityCallback = false) => {
    const nowMs = Date.now();
    if (!shouldAcceptFix(fixRef.current, candidate, nowMs)) return;

    fixRef.current = candidate;
    setFix(candidate);
    setStatus('active');
    setLastError(null);

    const resolved = resolveCityFromGps(candidate.latitude, candidate.longitude, CITIES);

    if (oneShotCbRef.current) {
      const cb = oneShotCbRef.current;
      oneShotCbRef.current = null;
      lastCitySyncCoordRef.current = { lat: candidate.latitude, lon: candidate.longitude };
      cb(resolved.city, candidate);
      return;
    }

    if (syncCityToGpsRef.current || forceCityCallback) {
      const prev = lastCitySyncCoordRef.current;
      if (
        forceCityCallback ||
        shouldUpdateLocationTarget(prev?.lat, prev?.lon, candidate.latitude, candidate.longitude)
      ) {
        lastCitySyncCoordRef.current = { lat: candidate.latitude, lon: candidate.longitude };
        onCityResolvedRef.current?.(resolved.city, candidate);
      }
    }
  }, []);

  const clearTimers = useCallback(() => {
    if (refineTimerRef.current !== null) {
      window.clearTimeout(refineTimerRef.current);
      refineTimerRef.current = null;
    }
    if (staleCheckTimerRef.current !== null) {
      window.clearInterval(staleCheckTimerRef.current);
      staleCheckTimerRef.current = null;
    }
  }, []);

  const stop = useCallback(() => {
    clearTimers();
    if (watchIdRef.current !== null && typeof navigator !== 'undefined' && 'geolocation' in navigator) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    try {
      getNativeBridge()?.stopNativeLocation?.();
    } catch {
      // ignore
    }
    fixRef.current = null;
    setFix(null);
    setStatus('idle');
    setLastError(null);
  }, [clearTimers]);

  const startBrowserWatch = useCallback(() => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setStatus('unavailable');
      setLastError('unavailable');
      return;
    }
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setStatus(fixRef.current && !isFixStale(fixRef.current.timestampMs) ? 'active' : 'searching');

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const candidate: GpsFix = {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracyM:
            typeof pos.coords.accuracy === 'number' && Number.isFinite(pos.coords.accuracy)
              ? pos.coords.accuracy
              : null,
          speedKmh:
            typeof pos.coords.speed === 'number' && Number.isFinite(pos.coords.speed)
              ? Math.max(0, pos.coords.speed * 3.6)
              : 0,
          headingDeg:
            typeof pos.coords.heading === 'number' && Number.isFinite(pos.coords.heading)
              ? pos.coords.heading
              : null,
          altitudeM:
            typeof pos.coords.altitude === 'number' && Number.isFinite(pos.coords.altitude)
              ? pos.coords.altitude
              : null,
          provider: 'gps',
          timestampMs: pos.timestamp || Date.now(),
        };
        applyIncomingFix(candidate);

        // If accuracy is poor (> 80m), gently schedule a high-accuracy single refinement without blocking UI
        if ((candidate.accuracyM ?? 999) > 80 && refineTimerRef.current === null) {
          refineTimerRef.current = window.setTimeout(() => {
            refineTimerRef.current = null;
            if (!enabledRef.current || document.visibilityState !== 'visible') return;
            navigator.geolocation.getCurrentPosition(
              (refined) => {
                applyIncomingFix({
                  latitude: refined.coords.latitude,
                  longitude: refined.coords.longitude,
                  accuracyM: refined.coords.accuracy ?? null,
                  speedKmh:
                    typeof refined.coords.speed === 'number' && Number.isFinite(refined.coords.speed)
                      ? Math.max(0, refined.coords.speed * 3.6)
                      : null,
                  headingDeg: refined.coords.heading ?? null,
                  altitudeM: refined.coords.altitude ?? null,
                  provider: 'gps',
                  timestampMs: refined.timestamp || Date.now(),
                });
              },
              () => {
                // Keep watcher running silently
              },
              { enableHighAccuracy: true, maximumAge: 0, timeout: 12_000 },
            );
          }, 5_000);
        }
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setStatus('denied');
          setLastError('denied');
          fixRef.current = null;
          setFix(null);
          onPermissionDeniedRef.current?.();
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          setStatus('lost');
          setLastError('unavailable');
        } else {
          setStatus((prev) => (prev === 'active' ? prev : 'searching'));
          setLastError('timeout');
        }
      },
      {
        enableHighAccuracy: true,
        maximumAge: 0,
        timeout: 15_000,
      },
    );
  }, [applyIncomingFix]);

  const start = useCallback(() => {
    setLastError(null);
    const bridge = getNativeBridge();

    if (bridge?.isLocationEnabled && !bridge.isLocationEnabled()) {
      setStatus('disabled');
      setLastError('disabled');
      fixRef.current = null;
      setFix(null);
      return;
    }

    if (bridge?.hasLocationPermission && !bridge.hasLocationPermission()) {
      setStatus('searching');
      bridge.requestLocationPermission?.();
      return;
    }

    if (bridge?.startNativeLocation) {
      const ok = bridge.startNativeLocation();
      if (ok) {
        setStatus('searching');
        if (bridge.getLastFreshLocation) {
          const fresh = parseNativePayload(bridge.getLastFreshLocation());
          if (fresh) applyIncomingFix(fresh);
        }
        return;
      }
    }

    startBrowserWatch();
  }, [applyIncomingFix, startBrowserWatch]);

  const requestOneShot = useCallback(
    (onResolved?: (city: CityOption, fix: GpsFix) => void) => {
      oneShotCbRef.current = onResolved || null;
      setLastError(null);
      const bridge = getNativeBridge();

      if (bridge?.isLocationEnabled && !bridge.isLocationEnabled()) {
        setStatus('disabled');
        setLastError('disabled');
        oneShotCbRef.current = null;
        return;
      }

      if (bridge?.hasLocationPermission && !bridge.hasLocationPermission()) {
        bridge.requestLocationPermission?.();
        return;
      }

      // If we already have a fresh accurate native/browser fix, deliver it immediately
      if (fixRef.current && !isFixStale(fixRef.current.timestampMs, Date.now(), 15_000)) {
        const current = fixRef.current;
        const resolved = resolveCityFromGps(current.latitude, current.longitude, CITIES);
        lastCitySyncCoordRef.current = { lat: current.latitude, lon: current.longitude };
        onResolved?.(resolved.city, current);
        oneShotCbRef.current = null;
        return;
      }

      if (bridge?.getLastFreshLocation) {
        const fresh = parseNativePayload(bridge.getLastFreshLocation());
        if (fresh) {
          applyIncomingFix(fresh, true);
          return;
        }
      }

      if (bridge?.startNativeLocation) {
        setStatus('searching');
        bridge.startNativeLocation();
        return;
      }

      if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
        setStatus('unavailable');
        setLastError('unavailable');
        oneShotCbRef.current = null;
        return;
      }

      setStatus('searching');
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const candidate: GpsFix = {
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            accuracyM:
              typeof pos.coords.accuracy === 'number' && Number.isFinite(pos.coords.accuracy)
                ? pos.coords.accuracy
                : null,
            speedKmh:
              typeof pos.coords.speed === 'number' && Number.isFinite(pos.coords.speed)
                ? Math.max(0, pos.coords.speed * 3.6)
                : 0,
            headingDeg: pos.coords.heading ?? null,
            altitudeM: pos.coords.altitude ?? null,
            provider: 'gps',
            timestampMs: pos.timestamp || Date.now(),
          };
          applyIncomingFix(candidate, true);
        },
        (err) => {
          oneShotCbRef.current = null;
          if (err.code === err.PERMISSION_DENIED) {
            setStatus('denied');
            setLastError('denied');
            onPermissionDeniedRef.current?.();
          } else {
            setStatus('lost');
            setLastError('timeout');
          }
        },
        { enableHighAccuracy: true, maximumAge: 0, timeout: 14_000 },
      );
    },
    [applyIncomingFix],
  );

  const openSystemSettings = useCallback(() => {
    const bridge = getNativeBridge();
    if (status === 'denied' && bridge?.openAppSettings) {
      bridge.openAppSettings();
      return;
    }
    bridge?.openLocationSettings?.();
  }, [status]);

  // Register global native callbacks pushed by Android LocationManager
  useEffect(() => {
    const w = window as unknown as {
      __onDriveOsNativeLocation?: (payload: string | Record<string, unknown>) => void;
      __onDriveOsNativeLocationStatus?: (statusStr: string, reason?: string) => void;
    };
    w.__onDriveOsNativeLocation = (payload) => {
      const parsed = parseNativePayload(payload);
      if (parsed) {
        applyIncomingFix(parsed);
      }
    };
    w.__onDriveOsNativeLocationStatus = (statusStr, reason) => {
      if (statusStr === 'denied') {
        setStatus('denied');
        setLastError('denied');
        fixRef.current = null;
        setFix(null);
        oneShotCbRef.current = null;
        onPermissionDeniedRef.current?.();
      } else if (statusStr === 'disabled') {
        setStatus('disabled');
        setLastError('disabled');
        fixRef.current = null;
        setFix(null);
        oneShotCbRef.current = null;
      } else if (statusStr === 'searching') {
        setStatus('searching');
      } else if (statusStr === 'lost') {
        setStatus('lost');
        setLastError(reason || 'lost');
      } else if (statusStr === 'granted' && (enabledRef.current || oneShotCbRef.current)) {
        start();
      }
    };
    return () => {
      delete w.__onDriveOsNativeLocation;
      delete w.__onDriveOsNativeLocationStatus;
    };
  }, [applyIncomingFix, start]);

  // Adaptive lifecycle: start/stop with enabled flag & pause in background to preserve battery
  useEffect(() => {
    if (!enabled) {
      stop();
      return undefined;
    }

    start();

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        clearTimers();
        if (watchIdRef.current !== null && 'geolocation' in navigator) {
          navigator.geolocation.clearWatch(watchIdRef.current);
          watchIdRef.current = null;
        }
        try {
          getNativeBridge()?.stopNativeLocation?.();
        } catch {
          // ignore
        }
      } else if (enabledRef.current) {
        start();
      }
    };

    // Periodically expire stale GPS fixes so we NEVER show an old position/speed as current
    staleCheckTimerRef.current = window.setInterval(() => {
      if (fixRef.current && isFixStale(fixRef.current.timestampMs, Date.now(), 45_000)) {
        fixRef.current = null;
        setFix(null);
        setStatus((prev) => (prev === 'active' ? 'searching' : prev));
      }
    }, 10_000);

    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      stop();
    };
  }, [enabled, start, stop, clearTimers]);

  const currentFix = fix && !isFixStale(fix.timestampMs, Date.now(), 45_000) ? fix : null;
  const speedQuality = getReliableSpeedKmh(currentFix?.speedKmh, currentFix?.accuracyM);

  return {
    status,
    fix: currentFix,
    speedKmh: speedQuality.value,
    accuracyM: currentFix ? currentFix.accuracyM : null,
    accuracyLevel: classifyAccuracy(currentFix?.accuracyM),
    weakSignal: speedQuality.weakSignal,
    speedSuppressed: speedQuality.suppressed,
    lastError,
    isNativeLocation,
    isPermissionDenied: status === 'denied',
    isLocationDisabled: status === 'disabled',
    start,
    stop,
    requestOneShot,
    openSystemSettings,
  };
}
