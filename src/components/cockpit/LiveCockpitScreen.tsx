import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Battery,
  BookOpen,
  BookOpenCheck,
  Camera,
  CarFront,
  Compass,
  MapPin,
  EyeOff,
  ExternalLink,
  Film,
  Grid2x2,
  Maximize2,
  Minimize2,
  Moon,
  Navigation,
  Palette,
  Pause,
  Play,
  Plus,
  QrCode,
  Radio,
  RefreshCw,
  Search,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Star,
  Sun,
  Tv,
  Wifi,
  WifiOff,
  Wrench,
} from 'lucide-react';
import {
  CityOption,
  AppView,
  DhikrEntry,
  DriveDesignConfig,
  WeatherData,
} from '../../types/driveos';
import {
  applyLivePrayerTimings,
  calculatePrayerTimes,
  formatGregorianDate,
  formatHijriDate,
  getNextPrayerFromList,
  LivePrayerTimings,
} from '../../utils/prayerTimes';
import { formatHourLabel, isWeatherStale } from '../../utils/weatherLogic';
import {
  createActionGuard,
  formatLastUpdatedTime,
  isWeakGpsAccuracy,
} from '../../utils/smartPrefs';
import {
  AdhkarTimeType,
  EVENING_ADHKAR,
  MORNING_ADHKAR,
} from '../../data/morningEveningAdhkar';
import {
  AdhkarProgressMap,
  getSectionStats,
  hydrateProgress,
} from '../../utils/adhkarProgress';
import {
  EMPTY_FM_STATE,
  formatFmFrequency,
  NativeFmHardwareState,
  NativeFmRadioApp,
  SavedFmFavorite,
  upsertSavedFmFavorite,
} from '../../utils/nativeFmRadio';
import { persistGet, persistSet } from '../../utils/storage';
import { AppIcon } from '../icons/AppIcon';
import { TravelDuaModal } from './TravelDuaModal';
import { AdhkarCounterModal } from './AdhkarCounterModal';
import { NativeFmRadioModal } from './NativeFmRadioModal';
import { WeatherIcon } from './WeatherIcon';
import { CitySearchModal } from './CitySearchModal';
import { WeatherDetailsModal } from './WeatherDetailsModal';
import { GpsLocationState } from '../../hooks/useGpsLocation';
import { getGpsStatusMeta } from '../../utils/gpsEngine';
import { UseRearCameraResult } from '../../hooks/useRearCamera';
import { DEFAULT_REAR_CAMERA_SETTINGS } from '../../data/defaults';
import { RearCameraOverlay } from './RearCameraOverlay';

interface LiveCockpitScreenProps {
  config: DriveDesignConfig;
  adhkarLibrary: DhikrEntry[];
  weather: WeatherData | null;
  weatherLoading: boolean;
  weatherError?: string | null;
  livePrayerTimings?: LivePrayerTimings | null;
  gpsState?: GpsLocationState;
  rearCamera?: UseRearCameraResult;
  onRefreshWeather: () => void;
  fullscreenMode?: boolean;
  onExitFullscreen?: () => void;
  onOpenSettings?: () => void;
  onToggleTvMode?: () => void;
  onUpdateConfig?: React.Dispatch<React.SetStateAction<DriveDesignConfig>>;
  onNavigateView?: (view: AppView) => void;
  onOpenQuran?: () => void;
  compactPreview?: boolean;
}

const STORAGE_TIMED_ADHKAR_PROGRESS = 'driveos_timed_adhkar_progress_v1';
const STORAGE_NATIVE_FM_FAVORITES = 'driveos_native_fm_favorites_v1';
const STORAGE_NATIVE_FM_LAST_ID = 'driveos_native_fm_last_id_v1';

interface NativeAppEntry {
  name: string;
  packageName: string;
  iconDataUrl?: string;
}

interface DriveOsNativeApi {
  getInstalledApps?: () => string;
  launchPackage?: (pkg: string) => boolean;
  openExternalUrl?: (target: string) => boolean;
  isLocationEnabled?: () => boolean;
  openLocationSettings?: () => void;
  discoverNativeFmRadios?: () => string;
  launchNativeFmRadio?: (pkg?: string) => boolean;
  sendFmCommand?: (cmd: string) => boolean;
  getFmRadioState?: () => string;
}

function getNative(): DriveOsNativeApi | undefined {
  if (typeof window === 'undefined') return undefined;
  return (window as unknown as { DriveOsNative?: DriveOsNativeApi }).DriveOsNative;
}

export const LiveCockpitScreen: React.FC<LiveCockpitScreenProps> = ({
  config,
  weather,
  weatherLoading,
  weatherError = null,
  livePrayerTimings = null,
  gpsState,
  rearCamera,
  onRefreshWeather,
  fullscreenMode = false,
  onExitFullscreen,
  onOpenSettings,
  onToggleTvMode,
  onUpdateConfig,
  onNavigateView,
  onOpenQuran,
  compactPreview = false,
}) => {
  const lang = config.language;
  const is12h = config.clockFormat === '12h';
  const [now, setNow] = useState(() => new Date());
  const [gpsRationaleOpen, setGpsRationaleOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [batteryLevel, setBatteryLevel] = useState<number | null>(null);
  const [duaOpen, setDuaOpen] = useState(false);
  const [radioOpen, setRadioOpen] = useState(false);
  const [cityModalOpen, setCityModalOpen] = useState(false);
  const [weatherModalOpen, setWeatherModalOpen] = useState(false);
  const [adhkarModal, setAdhkarModal] = useState<AdhkarTimeType | null>(null);
  const [appsTab, setAppsTab] = useState<'all' | 'favorites' | 'device'>('all');
  const [editingApps, setEditingApps] = useState(false);
  const [showSplash, setShowSplash] = useState(fullscreenMode && config.splashEnabled);
  const [nativeInstalledApps, setNativeInstalledApps] = useState<NativeAppEntry[]>([]);
  const gpsClickGuardRef = React.useRef(createActionGuard(650));
  const weatherClickGuardRef = React.useRef(createActionGuard(800));

  // Morning & Evening Adhkar persistent progress (localStorage + Android SharedPreferences)
  const [timedProgress, setTimedProgress] = useState<AdhkarProgressMap>(() =>
    hydrateProgress(persistGet(STORAGE_TIMED_ADHKAR_PROGRESS)),
  );
  const handleUpdateTimedProgress = (next: AdhkarProgressMap) => {
    setTimedProgress(next);
    persistSet(STORAGE_TIMED_ADHKAR_PROGRESS, JSON.stringify(next));
  };
  const morningStats = useMemo(
    () => getSectionStats(timedProgress, MORNING_ADHKAR),
    [timedProgress],
  );
  const eveningStats = useMemo(
    () => getSectionStats(timedProgress, EVENING_ADHKAR),
    [timedProgress],
  );

  // Real Native Offline OEM FM Radio integration (zero internet stream replacement, zero fake stations)
  const [detectedFmApps, setDetectedFmApps] = useState<NativeFmRadioApp[]>([]);
  const [fmHardwareState, setFmHardwareState] = useState<NativeFmHardwareState>(EMPTY_FM_STATE);
  const [fmCommandFeedback, setFmCommandFeedback] = useState<string | null>(null);
  const [fmFavorites, setFmFavorites] = useState<SavedFmFavorite[]>(() => {
    try {
      const raw = persistGet(STORAGE_NATIVE_FM_FAVORITES);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed as SavedFmFavorite[];
      }
    } catch {
      // ignore corrupted cache
    }
    return [];
  });
  const [fmLastSelectedId, setFmLastSelectedId] = useState<string | null>(() =>
    persistGet(STORAGE_NATIVE_FM_LAST_ID),
  );

  const hasNativeFmBridge = Boolean(
    getNative()?.discoverNativeFmRadios || getNative()?.launchNativeFmRadio,
  );

  // Load real installed Android apps + discover real OEM FM radio apps when inside APK
  useEffect(() => {
    const bridge = getNative();
    if (bridge?.getInstalledApps) {
      try {
        const parsed = JSON.parse(bridge.getInstalledApps() || '[]');
        if (Array.isArray(parsed)) {
          setNativeInstalledApps(
            parsed.filter(
              (item): item is NativeAppEntry =>
                Boolean(item && typeof item.name === 'string' && typeof item.packageName === 'string'),
            ),
          );
        }
      } catch {
        // ignore malformed JSON
      }
    }
    if (bridge?.discoverNativeFmRadios) {
      try {
        const parsed = JSON.parse(bridge.discoverNativeFmRadios() || '[]');
        if (Array.isArray(parsed)) {
          setDetectedFmApps(
            parsed.filter(
              (item): item is NativeFmRadioApp =>
                Boolean(item && typeof item.name === 'string' && typeof item.packageName === 'string'),
            ),
          );
        }
      } catch {
        // ignore malformed JSON
      }
    }
    if (bridge?.getFmRadioState) {
      const pollFm = () => {
        try {
          const parsed = JSON.parse(bridge.getFmRadioState!() || 'null');
          if (parsed && typeof parsed === 'object') {
            setFmHardwareState({
              ...EMPTY_FM_STATE,
              ...parsed,
            });
          }
        } catch {
          // ignore malformed JSON
        }
      };
      pollFm();
      const id = window.setInterval(pollFm, 4000);
      return () => window.clearInterval(id);
    }
    return undefined;
  }, []);

  const handleOpenNativeFmApp = (pkg?: string) => {
    setFmCommandFeedback(null);
    const bridge = getNative();
    const targetPkg = pkg || detectedFmApps[0]?.packageName;
    if (bridge?.launchNativeFmRadio) {
      const ok = bridge.launchNativeFmRadio(targetPkg || '');
      if (!ok) {
        setFmCommandFeedback(
          lang === 'ar'
            ? 'تعذّر فتح تطبيق الراديو الأصلي تلقائياً. تأكد من وجوده في قائمة التطبيقات المثبتة أو أضف اسم الحزمة.'
            : 'Could not launch the OEM FM radio app automatically.',
        );
      }
      return;
    }
    if (targetPkg && bridge?.launchPackage && bridge.launchPackage(targetPkg)) {
      return;
    }
    setFmCommandFeedback(
      lang === 'ar'
        ? 'يتطلب فتح راديو FM الأصلي تشغيل DRIVE-OS.apk على شاشة السيارة المزودة بمستقبل FM حقيقي.'
        : 'Opening the native OEM FM radio requires running DRIVE-OS.apk on a head unit with an FM tuner.',
    );
  };

  const handleSendFmCommand = (cmd: 'toggle' | 'next' | 'prev' | 'scan') => {
    setFmCommandFeedback(null);
    const bridge = getNative();
    if (!bridge?.sendFmCommand) {
      setFmCommandFeedback(
        lang === 'ar'
          ? 'أوامر التحكم المباشر بمستقبل FM متاحة داخل تطبيق DRIVE-OS.apk على الشاشة المتوافقة.'
          : 'Direct FM tuner commands require DRIVE-OS.apk on a compatible head unit.',
      );
      return;
    }
    const ok = bridge.sendFmCommand(cmd);
    if (!ok) {
      setFmCommandFeedback(
        lang === 'ar'
          ? 'الشركة المصنعة للشاشة لا تستجيب لهذا الأمر المباشر. يمكنك فتح تطبيق الراديو الأصلي واستخدامه مباشرة.'
          : 'This head unit did not accept direct FM command dispatch. Open the native FM app directly.',
      );
    }
  };

  const handleAddFmFavorite = (freqMhz: number, name: string, logoUrl?: string) => {
    const next = upsertSavedFmFavorite(fmFavorites, freqMhz, name, logoUrl);
    setFmFavorites(next);
    persistSet(STORAGE_NATIVE_FM_FAVORITES, JSON.stringify(next));
    const added = next.find((f) => f.frequencyMhz === Number(freqMhz.toFixed(1)));
    if (added) {
      setFmLastSelectedId(added.id);
      persistSet(STORAGE_NATIVE_FM_LAST_ID, added.id);
    }
  };

  const handleRemoveFmFavorite = (id: string) => {
    const next = fmFavorites.filter((f) => f.id !== id);
    setFmFavorites(next);
    persistSet(STORAGE_NATIVE_FM_FAVORITES, JSON.stringify(next));
    if (fmLastSelectedId === id) {
      setFmLastSelectedId(null);
    }
  };

  const handleSelectFmFavorite = (fav: SavedFmFavorite) => {
    setFmLastSelectedId(fav.id);
    persistSet(STORAGE_NATIVE_FM_LAST_ID, fav.id);
    setFmCommandFeedback(
      lang === 'ar'
        ? `تم تحديد ${fav.name} (${formatFmFrequency(fav.frequencyMhz)}). افتح الراديو الأصلي لضبط التردد إن لم تدعم الشاشة الضبط الخارجي.`
        : `Selected ${fav.name} (${formatFmFrequency(fav.frequencyMhz)}). Open OEM FM app if direct tuning is restricted.`,
    );
  };

  // Brief splash dismissal
  useEffect(() => {
    if (!showSplash) return;
    const t = window.setTimeout(() => setShowSplash(false), 750);
    return () => window.clearTimeout(t);
  }, [showSplash]);

  // Live 1s clock & prayer countdown
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Online / Offline listener
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Battery API when exposed (with proper cleanup to avoid memory leaks)
  useEffect(() => {
    const nav = navigator as Navigator & {
      getBattery?: () => Promise<{
        level: number;
        addEventListener: (e: string, fn: () => void) => void;
        removeEventListener: (e: string, fn: () => void) => void;
      }>;
    };
    if (!nav.getBattery) return undefined;
    let active = true;
    let batteryRef: {
      level: number;
      addEventListener: (e: string, fn: () => void) => void;
      removeEventListener: (e: string, fn: () => void) => void;
    } | null = null;
    const onLevelChange = () => {
      if (active && batteryRef) {
        setBatteryLevel(Math.round(batteryRef.level * 100));
      }
    };
    nav
      .getBattery()
      .then((bat) => {
        if (!active) return;
        batteryRef = bat;
        setBatteryLevel(Math.round(bat.level * 100));
        bat.addEventListener('levelchange', onLevelChange);
      })
      .catch(() => {});
    return () => {
      active = false;
      batteryRef?.removeEventListener('levelchange', onLevelChange);
    };
  }, []);

  // Unified high-accuracy GPS state (single watcher managed by App.tsx; no duplicate background requests!)
  const gpsStatus = gpsState ? gpsState.status : 'idle';
  const speedKmh = gpsState ? gpsState.speedKmh : null;
  const gpsAccuracyM = gpsState ? gpsState.accuracyM : null;

  const enableGpsAfterRationale = () => {
    setGpsRationaleOpen(false);
    onUpdateConfig?.((prev) => ({
      ...prev,
      gpsEnabled: true,
      prayer: { ...prev.prayer, useGps: true },
      updatedAt: new Date().toISOString(),
    }));
    gpsState?.start();
  };

  const handleGpsButtonClick = () => {
    if (!gpsClickGuardRef.current.canRun()) return;
    const bridge = getNative();
    if ((gpsStatus === 'disabled' || gpsStatus === 'denied') && gpsState?.openSystemSettings) {
      gpsState.openSystemSettings();
      return;
    }
    if (gpsStatus === 'disabled' && bridge?.openLocationSettings) {
      bridge.openLocationSettings();
      return;
    }
    if (config.gpsEnabled && (gpsStatus === 'active' || gpsStatus === 'searching')) {
      onUpdateConfig?.((prev) => ({
        ...prev,
        gpsEnabled: false,
        updatedAt: new Date().toISOString(),
      }));
      gpsState?.stop();
      return;
    }
    if (!config.gpsEnabled) {
      setGpsRationaleOpen(true);
      return;
    }
    gpsState?.start();
  };

  // Real prayer times: live AlAdhan Umm Al-Qura when synced for current city/date, instant offline astronomical fallback
  const prayerOptions = useMemo(
    () => ({
      latitude: config.prayer.latitude,
      longitude: config.prayer.longitude,
      timezoneOffsetHours: config.prayer.timezoneOffsetHours,
      method: config.prayer.method,
      asrSchool: config.prayer.asrSchool,
      offsets: config.prayer.offsets,
    }),
    [config.prayer],
  );
  const todayCoordKey = `${config.prayer.latitude.toFixed(2)},${config.prayer.longitude.toFixed(2)}`;
  const todayDateKey = `${String(now.getDate()).padStart(2, '0')}-${String(now.getMonth() + 1).padStart(2, '0')}-${now.getFullYear()}`;
  const matchingLivePrayer =
    livePrayerTimings &&
    livePrayerTimings.coordKey === todayCoordKey &&
    livePrayerTimings.dateKey === todayDateKey &&
    livePrayerTimings.method === config.prayer.method &&
    livePrayerTimings.asrSchool === config.prayer.asrSchool
      ? livePrayerTimings
      : null;

  const fallbackDailyPrayers = useMemo(
    () => calculatePrayerTimes({ ...prayerOptions, date: now }),
    [prayerOptions, now.getDate(), now.getMonth(), now.getFullYear()],
  );
  const { list: dailyPrayers, usingLive: usingLivePrayers } = useMemo(
    () => applyLivePrayerTimings(fallbackDailyPrayers, matchingLivePrayer, now, config.prayer.offsets),
    [fallbackDailyPrayers, matchingLivePrayer, now.getDate(), now.getMonth(), now.getFullYear(), config.prayer.offsets],
  );
  const nextPrayer = useMemo(
    () => getNextPrayerFromList(now, dailyPrayers, prayerOptions),
    [now, dailyPrayers, prayerOptions],
  );

  const handleSelectCity = (city: CityOption, isGps = false) => {
    onUpdateConfig?.((prev) => ({
      ...prev,
      prayer: {
        ...prev.prayer,
        useGps: isGps,
        cityId: city.id,
        manualCityName: lang === 'ar' ? city.nameAr : city.nameEn,
        latitude: city.latitude,
        longitude: city.longitude,
        timezoneOffsetHours: city.timezoneOffsetHours,
      },
      updatedAt: new Date().toISOString(),
    }));
  };

  const isWeatherNowRaining = weather?.rainState === 'now';
  const isWeatherDataStale = weather ? weather.isFallback || isWeatherStale(weather.fetchedAt) : false;

  // Native launch helper
  const launchApp = (url?: string, packageName?: string) => {
    const bridge = getNative();
    if (bridge && packageName && bridge.launchPackage) {
      if (bridge.launchPackage(packageName)) return;
    }
    if (url) {
      if (bridge?.openExternalUrl) {
        bridge.openExternalUrl(url);
        return;
      }
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  const toggleFavorite = (appId: string) => {
    onUpdateConfig?.((prev) => ({
      ...prev,
      apps: prev.apps.map((a) => (a.id === appId ? { ...a, favorite: !a.favorite } : a)),
      updatedAt: new Date().toISOString(),
    }));
  };

  const hideApp = (appId: string) => {
    onUpdateConfig?.((prev) => ({
      ...prev,
      apps: prev.apps.map((a) => (a.id === appId ? { ...a, visible: false } : a)),
      updatedAt: new Date().toISOString(),
    }));
  };

  const moveApp = (appId: string, dir: -1 | 1) => {
    onUpdateConfig?.((prev) => {
      const list = [...prev.apps];
      const idx = list.findIndex((a) => a.id === appId);
      const nextIdx = idx + dir;
      if (idx < 0 || nextIdx < 0 || nextIdx >= list.length) return prev;
      [list[idx], list[nextIdx]] = [list[nextIdx], list[idx]];
      return { ...prev, apps: list, updatedAt: new Date().toISOString() };
    });
  };

  // Clock honoring persistent 12h / 24h setting
  const rawHour = now.getHours();
  const displayHour = is12h
    ? String(rawHour % 12 === 0 ? 12 : rawHour % 12).padStart(2, '0')
    : String(rawHour).padStart(2, '0');
  const displayMin = String(now.getMinutes()).padStart(2, '0');
  const displaySec = String(now.getSeconds()).padStart(2, '0');
  const amPmLabel = is12h
    ? lang === 'ar'
      ? rawHour >= 12
        ? 'م'
        : 'ص'
      : rawHour >= 12
        ? 'PM'
        : 'AM'
    : '';
  const dayCacheKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}-${lang}`;
  const { hijriStr, gregStr } = useMemo(
    () => ({
      hijriStr: formatHijriDate(now, lang),
      gregStr: formatGregorianDate(now, lang),
    }),
    // Only recompute expensive Intl calendar strings once per calendar day or language switch
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dayCacheKey],
  );

  const visibleApps = config.apps.filter((a) => a.visible);
  const filteredApps = appsTab === 'favorites' ? visibleApps.filter((a) => a.favorite) : visibleApps;

  const isTvMode = config.androidPrefs.tvRemoteMode;
  const scaleClass =
    config.uiScale === 'large'
      ? 'text-[106%]'
      : config.uiScale === 'compact'
        ? 'text-[95%]'
        : '';

  const gpsMeta = getGpsStatusMeta(gpsStatus, gpsAccuracyM, lang);
  const gpsShortBadge = {
    color: gpsMeta.color,
    text: gpsMeta.shortLabel,
  };

  const lastSavedFmFav = fmFavorites.find((f) => f.id === fmLastSelectedId) || null;
  const fmDisplayFreq =
    fmHardwareState.frequencyMhz !== null
      ? formatFmFrequency(fmHardwareState.frequencyMhz)
      : lastSavedFmFav
        ? formatFmFrequency(lastSavedFmFav.frequencyMhz)
        : '—';
  const fmDisplayTitle =
    fmHardwareState.rdsStationName ||
    lastSavedFmFav?.name ||
    detectedFmApps[0]?.name ||
    (lang === 'ar' ? 'راديو FM الأصلي' : 'Native FM Radio');
  const showTravelDuaBtn = config.travelDua.enabled && config.travelDua.showButtonOnHome;

  return (
    <div
      className={`relative cockpit-shell select-none overflow-x-hidden ${scaleClass} ${
        fullscreenMode
          ? 'min-h-screen lg:h-screen w-full lg:overflow-hidden flex flex-col'
          : 'rounded-[28px] border overflow-hidden shadow-2xl flex flex-col'
      } ${isTvMode ? 'tv-mode' : ''} ${config.nightMode ? '' : 'brightness-105'}`}
      style={{
        backgroundColor: 'var(--drive-bg)',
        color: 'var(--drive-text)',
        borderColor: 'var(--drive-divider)',
      }}
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
    >
      {/* Ambient Lighting driven cleanly by live custom theme variables */}
      {config.wallpaperUrl && (
        <div
          className="absolute inset-0 bg-cover bg-center opacity-12 pointer-events-none"
          style={{ backgroundImage: `url(${config.wallpaperUrl})` }}
        />
      )}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 72% 62% at 50% 25%, var(--drive-accent-soft) 0%, transparent 62%)',
        }}
      />
      <div
        className="absolute top-0 inset-x-0 h-[1px] pointer-events-none opacity-80"
        style={{
          background: 'linear-gradient(90deg, transparent 0%, var(--drive-selected-bg) 50%, transparent 100%)',
        }}
      />

      {/* Brief Non-Blocking Branded Splash Overlay (tap to dismiss immediately) */}
      {showSplash && (
        <div
          onClick={() => setShowSplash(false)}
          className="absolute inset-0 z-50 bg-[#040507] flex flex-col items-center justify-center gap-3 cursor-pointer"
        >
          <div
            className="w-14 h-1 rounded-full"
            style={{ backgroundColor: config.accentColor, boxShadow: `0 0 18px ${config.accentColor}` }}
          />
          <div
            className="text-4xl md:text-5xl font-bold tracking-[0.26em] text-white"
            style={{ fontFamily: 'Outfit, sans-serif' }}
          >
            {config.splashTitle || 'DRIVE OS'}
          </div>
          <div className="text-sm text-zinc-400">
            {config.splashSubtitle || (lang === 'ar' ? 'تجربة قيادة ذكية' : 'Smart Cockpit OS')}
          </div>
        </div>
      )}

      {/* Clear Location Permission Rationale Dialog */}
      {gpsRationaleOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setGpsRationaleOpen(false)}
          dir={lang === 'ar' ? 'rtl' : 'ltr'}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={lang === 'ar' ? 'إذن تحديد الموقع GPS' : 'GPS Location Permission'}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-[#0B0F17] border border-white/15 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center gap-3">
              <span
                className="w-11 h-11 rounded-2xl flex items-center justify-center text-white shrink-0"
                style={{ backgroundColor: `${config.accentColor}33` }}
              >
                <Compass size={22} style={{ color: config.accentColor }} />
              </span>
              <div>
                <h2 className="text-lg font-extrabold text-white">
                  {lang === 'ar' ? 'تفعيل تحديد الموقع بدقة عالية' : 'Enable High-Accuracy GPS'}
                </h2>
                <p className="text-xs text-zinc-400">
                  {lang === 'ar' ? 'يُستخدم محلياً داخل سيارتك فقط' : 'Used locally for cockpit telemetry'}
                </p>
              </div>
            </div>
            <p className="text-sm text-zinc-200 leading-relaxed">
              {lang === 'ar'
                ? 'يحتاج DRIVE OS إلى صلاحية الموقع لعرض السرعة الحقيقية، وتحديد مدينتك بدقة، وحساب مواقيت الصلاة والطقس وفق إحداثيات موقعك الفعلية وتحديثها تلقائياً عند السفر.'
                : 'DRIVE OS uses device location to display real GPS speed, detect your city accurately, and update prayer times and weather automatically as you travel.'}
            </p>
            <div className="flex items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={enableGpsAfterRationale}
                className="flex-1 py-3 rounded-2xl text-sm font-bold text-white"
                style={{ backgroundColor: config.accentColor }}
              >
                {lang === 'ar' ? 'تفعيل والسماح بالوصول' : 'Enable GPS'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setGpsRationaleOpen(false);
                  setCityModalOpen(true);
                }}
                className="px-4 py-3 rounded-2xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-zinc-200"
              >
                {lang === 'ar' ? 'اختيار يدوي' : 'Manual City'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 1. TOP BAR: LOGO | CLOCK & DATE | GPS & INTERNET ==================== */}
      <header className="relative z-10 px-3 md:px-4 pt-2 shrink-0" dir="ltr">
        <div className="cockpit-bar rounded-2xl px-3.5 md:px-4 py-2 flex flex-wrap lg:flex-nowrap items-center justify-between gap-3">
          {/* Brand + GPS + Connection + Battery */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex items-center gap-2 shrink-0">
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{
                  backgroundColor: config.accentColor,
                  boxShadow: `0 0 12px ${config.accentColor}`,
                }}
              />
              <span
                className="text-base md:text-lg font-bold tracking-[0.2em]"
                style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--drive-text)' }}
              >
                DRIVE OS
              </span>
            </div>

            <span className="hidden sm:inline-block h-4 w-[1px]" style={{ backgroundColor: 'var(--drive-divider)' }} />

            <button
              type="button"
              onClick={handleGpsButtonClick}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11.5px] font-medium transition-opacity hover:opacity-90"
              style={{
                backgroundColor: 'var(--drive-btn-bg)',
                borderColor: 'var(--drive-btn-border)',
                color: 'var(--drive-btn-text)',
              }}
              dir={lang === 'ar' ? 'rtl' : 'ltr'}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: gpsShortBadge.color }}
              />
              <span>{gpsShortBadge.text}</span>
            </button>

            <span className="hidden md:inline-flex items-center gap-1.5 text-[11.5px]" style={{ color: 'var(--drive-text)' }}>
              {isOnline ? (
                <Wifi size={14} style={{ color: 'var(--drive-indicator)' }} />
              ) : (
                <WifiOff size={14} className="text-amber-400" />
              )}
              <span>
                {isOnline
                  ? lang === 'ar'
                    ? 'متصل'
                    : 'Online'
                  : lang === 'ar'
                    ? 'بدون إنترنت'
                    : 'Offline'}
              </span>
            </span>

            {weather && (
              <span
                className="hidden xl:inline-flex items-center gap-1 text-[11px] font-medium"
                style={{ color: isWeatherDataStale ? '#FBBF24' : 'var(--drive-text-secondary)' }}
                title={
                  lang === 'ar'
                    ? `آخر تحديث للطقس: ${formatLastUpdatedTime(weather.fetchedAt, lang)}`
                    : `Weather updated: ${formatLastUpdatedTime(weather.fetchedAt, lang)}`
                }
              >
                <span className="font-display-num" dir="ltr">{Math.round(weather.temperatureC)}°</span>
                <span>{isWeatherDataStale ? (lang === 'ar' ? 'محفوظ' : 'Cached') : (lang === 'ar' ? 'طقس حي' : 'Live')}</span>
              </span>
            )}

            {batteryLevel !== null && (
              <span
                className="hidden xl:inline-flex items-center gap-1 font-display-num text-[11.5px]"
                style={{ color: 'var(--drive-text-secondary)' }}
              >
                <Battery size={14} />
                {batteryLevel}%
              </span>
            )}
          </div>

          {/* Center quiet label — Clock & Date live cleanly in the supporting tile below */}
          <div className="hidden lg:flex items-center gap-2 text-[11.5px] font-medium" style={{ color: 'var(--drive-text-secondary)' }}>
            <span>{lang === 'ar' ? 'شاشة القيادة' : 'COCKPIT'}</span>
          </div>

          {/* System Controls: Videos, Phone Pair, Rear Camera, TV Remote, Settings, Portal */}
          <div className="flex items-center gap-1.5 shrink-0">
            {onNavigateView && (
              <>
                <button
                  type="button"
                  data-testid="cockpit-videos-btn"
                  onClick={() => onNavigateView('videos')}
                  title={lang === 'ar' ? 'مكتبة الفيديوهات' : 'Video Library'}
                  aria-label={lang === 'ar' ? 'مكتبة الفيديوهات' : 'Video Library'}
                  className="p-2 rounded-xl drive-btn"
                >
                  <Film size={16} />
                </button>
                <button
                  type="button"
                  data-testid="cockpit-pair-btn"
                  onClick={() => onNavigateView('pair')}
                  title={lang === 'ar' ? 'الربط بالجوال' : 'Pair Phone'}
                  aria-label={lang === 'ar' ? 'الربط بالجوال' : 'Pair Phone'}
                  className="p-2 rounded-xl drive-btn"
                >
                  <QrCode size={16} />
                </button>
              </>
            )}
            {rearCamera && onUpdateConfig && (
              <button
                type="button"
                data-testid="cockpit-camera-toggle"
                onClick={() => {
                  const cur = {
                    ...DEFAULT_REAR_CAMERA_SETTINGS,
                    ...(config.rearCamera || {}),
                  };
                  const nextMode = cur.displayMode === 'hidden' ? 'mini' : 'hidden';
                  onUpdateConfig((prev) => ({
                    ...prev,
                    rearCamera: {
                      ...DEFAULT_REAR_CAMERA_SETTINGS,
                      ...(prev.rearCamera || {}),
                      enabled: true,
                      displayMode: nextMode,
                    },
                    updatedAt: new Date().toISOString(),
                  }));
                  if (nextMode === 'hidden') {
                    rearCamera.stopStream('user');
                  } else if (rearCamera.report?.canAttemptStream && !rearCamera.streamActive) {
                    void rearCamera.startStream(cur.selectedDeviceId);
                  } else if (nextMode === 'mini') {
                    void rearCamera.scanCapabilities();
                  }
                }}
                title={lang === 'ar' ? 'الكاميرا الخلفية المستمرة' : 'Always On Rear Camera'}
                aria-label={lang === 'ar' ? 'الكاميرا الخلفية المستمرة' : 'Always On Rear Camera'}
                className={`p-2 rounded-xl transition-colors ${
                  (config.rearCamera?.displayMode ?? 'hidden') !== 'hidden'
                    ? 'drive-btn-selected'
                    : 'drive-btn'
                }`}
              >
                <Camera size={16} />
              </button>
            )}
            {onToggleTvMode && (
              <button
                type="button"
                onClick={onToggleTvMode}
                title={lang === 'ar' ? 'وضع ريموت TV' : 'TV Remote Mode'}
                aria-label={lang === 'ar' ? 'وضع ريموت TV' : 'TV Remote Mode'}
                className={`p-2 rounded-xl transition-colors ${
                  isTvMode ? 'drive-btn-selected' : 'drive-btn'
                }`}
              >
                <Tv size={16} />
              </button>
            )}
            {onOpenSettings && (
              <>
                <button
                  type="button"
                  data-testid="cockpit-colors-btn"
                  onClick={() => onNavigateView ? onNavigateView('designer') : onOpenSettings()}
                  title={lang === 'ar' ? 'تخصيص الألوان' : 'Customize Colors'}
                  aria-label={lang === 'ar' ? 'تخصيص الألوان' : 'Customize Colors'}
                  className="p-2 rounded-xl drive-btn"
                >
                  <Palette size={16} style={{ color: 'var(--drive-icon)' }} />
                </button>
                <button
                  type="button"
                  onClick={onOpenSettings}
                  title={lang === 'ar' ? 'الإعدادات' : 'Settings'}
                  aria-label={lang === 'ar' ? 'الإعدادات' : 'Settings'}
                  className="p-2 rounded-xl drive-btn"
                >
                  <SlidersHorizontal size={16} />
                </button>
              </>
            )}
            {fullscreenMode && onExitFullscreen && (
              <button
                type="button"
                onClick={onExitFullscreen}
                title={lang === 'ar' ? 'العودة للموقع' : 'Portal'}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-medium drive-btn"
              >
                <Minimize2 size={14} />
                <span className="hidden md:inline">{lang === 'ar' ? 'الموقع' : 'Portal'}</span>
              </button>
            )}
            {!fullscreenMode && onNavigateView && (
              <button
                type="button"
                onClick={() => onNavigateView('cockpit')}
                title={lang === 'ar' ? 'ملء الشاشة' : 'Fullscreen'}
                className="p-2 rounded-xl drive-btn"
              >
                <Maximize2 size={14} />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* ==================== 2. HERO ZONE: #1 SPEEDOMETER | #2 NEXT PRAYER | COMPACT WEATHER & CLOCK ==================== */}
      <section
        aria-label="Speedometer, next prayer, and weather"
        className="relative z-10 px-3 md:px-4 pt-2.5 shrink-0 grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-stretch"
        dir={lang === 'ar' ? 'rtl' : 'ltr'}
      >
        {/* #1 HERO ELEMENT: PRIMARY AUTOMOTIVE SPEEDOMETER (5/12) */}
        {(() => {
          const hasRealSpeed = speedKmh !== null && Number.isFinite(speedKmh);
          const isWeakGps = Boolean(gpsState?.weakSignal || isWeakGpsAccuracy(gpsAccuracyM));
          const isSpeedSuppressed = Boolean(gpsState?.speedSuppressed);
          const safeSpeed = hasRealSpeed ? Math.max(0, Math.min(260, speedKmh!)) : 0;
          const arcRatio = hasRealSpeed ? Math.min(1, safeSpeed / 220) : 0;
          const arcTotal = 276;
          const arcOffset = arcTotal - arcTotal * arcRatio;

          return (
            <button
              type="button"
              data-testid="hero-speedometer"
              onClick={handleGpsButtonClick}
              className="lg:col-span-5 cockpit-pod rounded-3xl px-5 py-2.5 relative overflow-hidden flex flex-col items-center justify-center text-center border transition-all group cursor-pointer min-h-[146px]"
              style={{
                borderColor: isWeakGps ? 'rgba(245,158,11,0.55)' : 'var(--drive-border)',
                background:
                  'radial-gradient(ellipse 80% 90% at 50% 60%, var(--drive-accent-soft) 0%, var(--drive-card-bottom) 74%)',
              }}
              title={
                lang === 'ar'
                  ? 'اضغط لتحديث أو تفعيل GPS لقراءة السرعة الفعلية'
                  : 'Tap to enable or refresh real GPS speed'
              }
            >
              <div className="relative flex flex-col items-center justify-center w-full max-w-[290px]">
                <svg
                  viewBox="0 0 240 124"
                  className="w-full max-w-[238px] h-auto overflow-visible"
                  aria-hidden="true"
                >
                  <path
                    d="M 32 110 A 88 88 0 1 1 208 110"
                    fill="none"
                    stroke="var(--drive-divider)"
                    strokeWidth="8.5"
                    strokeLinecap="round"
                  />
                  {hasRealSpeed && arcRatio > 0.005 && (
                    <path
                      d="M 32 110 A 88 88 0 1 1 208 110"
                      fill="none"
                      stroke="var(--drive-speed)"
                      strokeWidth="8.5"
                      strokeLinecap="round"
                      strokeDasharray={arcTotal}
                      strokeDashoffset={arcOffset}
                      style={{
                        transition: 'stroke-dashoffset 450ms cubic-bezier(0.22, 1, 0.36, 1)',
                        filter: 'drop-shadow(0 0 8px var(--drive-speed-glow))',
                      }}
                    />
                  )}
                </svg>

                <div className="absolute inset-x-0 bottom-1.5 flex flex-col items-center justify-end pointer-events-none">
                  <div
                    className={`font-display-num leading-none tracking-tight tabular-nums ${
                      hasRealSpeed
                        ? 'text-6xl sm:text-7xl lg:text-[78px] font-extrabold'
                        : 'text-6xl font-light opacity-85'
                    }`}
                    dir="ltr"
                    style={{
                      color: hasRealSpeed ? 'var(--drive-speed)' : 'var(--drive-number)',
                      textShadow: hasRealSpeed ? '0 0 28px var(--drive-speed-glow)' : 'none',
                    }}
                  >
                    {hasRealSpeed ? Math.round(safeSpeed) : '—'}
                  </div>
                  <div
                    className="text-xs font-bold tracking-[0.18em] mt-1"
                    style={{ color: 'var(--drive-text-secondary)' }}
                  >
                    {lang === 'ar' ? 'كم/س' : 'KM/H'}
                  </div>
                </div>
              </div>

              <div className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-semibold">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: isWeakGps ? '#F59E0B' : gpsShortBadge.color }}
                />
                <span style={{ color: isWeakGps ? '#F59E0B' : hasRealSpeed ? 'var(--drive-text-secondary)' : gpsShortBadge.color }}>
                  {isSpeedSuppressed
                    ? lang === 'ar'
                      ? 'إشارة GPS ضعيفة — السرعة مخفية لضمان الدقة'
                      : 'Weak GPS — speed hidden for accuracy'
                    : isWeakGps
                      ? lang === 'ar'
                        ? `إشارة GPS ضعيفة (${gpsShortBadge.text})`
                        : `Weak GPS (${gpsShortBadge.text})`
                      : hasRealSpeed
                        ? gpsShortBadge.text
                        : lang === 'ar'
                          ? 'GPS غير متوفر — اضغط للتفعيل'
                          : 'GPS unavailable — tap to enable'}
                </span>
              </div>
            </button>
          );
        })()}

        {/* #2 SECONDARY HERO: NEXT PRAYER & COMPACT PRAYER STRIP (4/12) */}
        <div
          data-testid="secondary-prayer-card"
          className="lg:col-span-4 cockpit-pod rounded-3xl px-4 py-3 flex flex-col justify-between gap-2 border"
          style={{ borderColor: 'var(--drive-border)' }}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div
                className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold"
                style={{ color: 'var(--drive-text-secondary)' }}
              >
                <span>{lang === 'ar' ? 'الصلاة القادمة' : 'Next Prayer'}</span>
                <button
                  type="button"
                  onClick={() => onUpdateConfig && setCityModalOpen(true)}
                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border transition-opacity ${
                    onUpdateConfig ? 'hover:opacity-90 cursor-pointer' : 'cursor-default'
                  }`}
                  style={{
                    backgroundColor: 'var(--drive-btn-bg)',
                    borderColor: 'var(--drive-btn-border)',
                    color: 'var(--drive-btn-text)',
                  }}
                  title={lang === 'ar' ? 'اضغط لتغيير المدينة' : 'Tap to change city'}
                >
                  <MapPin size={10} style={{ color: 'var(--drive-icon)' }} />
                  <span className="truncate max-w-[110px]">{config.prayer.manualCityName}</span>
                </button>
              </div>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-3xl font-extrabold leading-none" style={{ color: 'var(--drive-text)' }}>
                  {lang === 'ar' ? nextPrayer.prayer.labelAr : nextPrayer.prayer.labelEn}
                </span>
                <span
                  className="font-display-num text-sm font-bold whitespace-nowrap"
                  style={{ color: 'var(--drive-number)' }}
                >
                  {is12h
                    ? lang === 'ar'
                      ? nextPrayer.prayer.formatted12Ar
                      : nextPrayer.prayer.formatted12En
                    : nextPrayer.prayer.formatted24}
                </span>
              </div>
            </div>

            <div className="text-end shrink-0">
              <div className="text-[10.5px] font-medium" style={{ color: 'var(--drive-text-secondary)' }}>
                {lang === 'ar' ? 'المتبقي' : 'Left'}
              </div>
              <div
                className="font-display-num text-2xl md:text-3xl font-extrabold leading-none tracking-tight mt-0.5 tabular-nums"
                dir="ltr"
                style={{
                  color: 'var(--drive-selected-bg)',
                  textShadow: '0 0 20px var(--drive-accent-glow)',
                }}
              >
                {nextPrayer.countdown}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-3 xl:grid-cols-6 gap-1.5">
            {dailyPrayers.map((p) => {
              const isNext = nextPrayer.prayer.key === p.key;
              const formattedTime = is12h
                ? lang === 'ar'
                  ? p.formatted12Ar
                  : p.formatted12En
                : p.formatted24;
              return (
                <div
                  key={p.key}
                  className="rounded-xl py-1.5 px-1 text-center transition-all border"
                  style={
                    isNext
                      ? {
                          backgroundColor: 'var(--drive-selected-soft)',
                          borderColor: 'var(--drive-selected-bg)',
                          color: 'var(--drive-text)',
                        }
                      : {
                          backgroundColor: 'var(--drive-bg-subtle)',
                          borderColor: 'var(--drive-divider)',
                          color: 'var(--drive-text-secondary)',
                        }
                  }
                >
                  <div className="text-[10px] font-bold opacity-90 leading-tight truncate">
                    {lang === 'ar' ? p.labelAr : p.labelEn}
                  </div>
                  <div
                    className="font-display-num text-[11px] font-bold mt-0.5 whitespace-nowrap"
                    style={{ color: isNext ? 'var(--drive-text)' : 'var(--drive-number)' }}
                  >
                    {formattedTime}
                  </div>
                </div>
              );
            })}
          </div>

          {!usingLivePrayers && (
            <div className="text-[10px] text-amber-500 font-medium text-center">
              {lang === 'ar' ? 'حساب فلكي محلي (بدون إنترنت)' : 'Offline astronomical calculation'}
            </div>
          )}
        </div>

        {/* SUPPORTING COLUMN: COMPACT WEATHER + CLOCK/DATE SUMMARY (3/12) */}
        <div className="lg:col-span-3 flex flex-row lg:flex-col gap-2">
          {/* Compact Hyper-local Weather & Rain Pod */}
          <button
            type="button"
            onClick={() => setWeatherModalOpen(true)}
            className={`relative overflow-hidden flex-1 cockpit-pod rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2 transition-opacity hover:opacity-95 text-start border ${
              weather?.weatherAlert?.level === 'warning'
                ? 'border-rose-400/60'
                : isWeatherNowRaining
                  ? 'border-sky-400/60'
                  : ''
            }`}
            style={{
              borderColor:
                weather?.weatherAlert?.level === 'warning' || isWeatherNowRaining
                  ? undefined
                  : 'var(--drive-border)',
              background: isWeatherNowRaining
                ? 'linear-gradient(135deg, rgba(14,165,233,0.18) 0%, var(--drive-card-bottom) 78%)'
                : weather?.rainState === 'expected'
                  ? 'linear-gradient(135deg, rgba(99,102,241,0.14) 0%, var(--drive-card-bottom) 78%)'
                  : undefined,
            }}
          >
            {isWeatherNowRaining && (
              <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
                {[10, 26, 44, 62, 80].map((leftPct, i) => (
                  <span
                    key={leftPct}
                    className="weather-rain-drop"
                    style={{
                      left: `${leftPct}%`,
                      animationDelay: `${i * 0.28}s`,
                      animationDuration: `${1.05 + (i % 3) * 0.22}s`,
                    }}
                  />
                ))}
              </div>
            )}

            <div className="relative z-10 min-w-0 flex-1">
              <div className="flex items-baseline gap-1.5">
                <span
                  className="font-display-num text-2xl font-extrabold leading-none"
                  style={{ color: 'var(--drive-number)' }}
                  dir="ltr"
                >
                  {weather ? `${Math.round(weather.temperatureC)}°` : '—'}
                </span>
                <span className="text-xs font-bold truncate" style={{ color: 'var(--drive-text)' }}>
                  {config.prayer.manualCityName}
                </span>
                {weather?.weatherAlert && (
                  <AlertTriangle
                    size={12}
                    className={`shrink-0 ${
                      weather.weatherAlert.level === 'warning' ? 'text-rose-500' : 'text-amber-500'
                    }`}
                  />
                )}
              </div>

              <div className="text-[11px] mt-0.5 truncate flex items-center gap-1">
                {weatherLoading ? (
                  <span style={{ color: 'var(--drive-text-secondary)' }}>
                    {lang === 'ar' ? 'تحديث الطقس...' : 'Updating...'}
                  </span>
                ) : weather ? (
                  <>
                    <span
                      className={isWeatherNowRaining ? 'font-bold text-sky-500' : ''}
                      style={isWeatherNowRaining ? undefined : { color: 'var(--drive-text-secondary)' }}
                    >
                      {isWeatherNowRaining
                        ? lang === 'ar'
                          ? 'أمطار الآن'
                          : 'Rain now'
                        : lang === 'ar'
                          ? weather.conditionAr
                          : weather.conditionEn}
                    </span>
                    {!isWeatherNowRaining && weather.rainState === 'expected' && (
                      <span className="text-indigo-400 font-semibold">
                        ·{' '}
                        {lang === 'ar'
                          ? `مطر ${formatHourLabel(weather.expectedRainTimeIso || '')}`
                          : `Rain ${formatHourLabel(weather.expectedRainTimeIso || '')}`}
                      </span>
                    )}
                    {isWeatherDataStale && (
                      <span className="text-amber-500 font-medium whitespace-nowrap">
                        {lang === 'ar'
                          ? `(محفوظ · ${formatLastUpdatedTime(weather.fetchedAt, lang)})`
                          : `(cached · ${formatLastUpdatedTime(weather.fetchedAt, lang)})`}
                      </span>
                    )}
                  </>
                ) : (
                  <span style={{ color: 'var(--drive-text-secondary)' }}>
                    {weatherError
                      ? lang === 'ar'
                        ? 'تعذر التحديث'
                        : 'Unavailable'
                      : lang === 'ar'
                        ? 'اضغط للتفاصيل'
                        : 'Tap details'}
                  </span>
                )}
              </div>
            </div>

            <div className="relative z-10 flex flex-col items-center gap-1 shrink-0">
              {weather ? (
                <WeatherIcon
                  conditionCode={weather.conditionCode}
                  isDay={weather.isDay}
                  size={22}
                  accentColor={config.accentColor}
                />
              ) : (
                <WeatherIcon conditionCode={2} isDay size={22} accentColor={config.accentColor} />
              )}
              <RefreshCw
                size={10}
                className={weatherLoading ? 'animate-spin' : ''}
                style={{ color: 'var(--drive-text-secondary)' }}
                onClick={(e) => {
                  e.stopPropagation();
                  if (!weatherClickGuardRef.current.canRun()) return;
                  onRefreshWeather();
                }}
              />
            </div>
          </button>

          {/* Compact Clock & Date Tile */}
          <div
            className="flex-1 cockpit-pod rounded-2xl px-3.5 py-2 flex flex-col justify-center gap-0.5 border"
            style={{ borderColor: 'var(--drive-border)' }}
          >
            <div
              className="flex items-baseline gap-1 font-display-num text-xl md:text-2xl font-bold leading-none"
              style={{ color: 'var(--drive-clock)' }}
              dir="ltr"
            >
              <span>
                {displayHour}
                <span style={{ color: 'var(--drive-selected-bg)' }}>:</span>
                {displayMin}
              </span>
              <span className="text-[11px] font-medium" style={{ color: 'var(--drive-text-secondary)' }}>
                {displaySec}
              </span>
              {amPmLabel && (
                <span className="text-[11px] font-bold ms-0.5" style={{ color: 'var(--drive-selected-bg)' }}>
                  {amPmLabel}
                </span>
              )}
            </div>
            <div className="text-[10.5px] truncate" style={{ color: 'var(--drive-text)' }}>
              {config.widgets.hijriDate ? hijriStr : gregStr}
            </div>
            {config.widgets.hijriDate && config.widgets.date && (
              <div className="text-[10px] truncate" style={{ color: 'var(--drive-text-secondary)' }}>
                {gregStr}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ==================== 3. BOTTOM ZONE: LARGE APPS GRID + RADIO + MORNING/EVENING ADHKAR + TRAVEL DUA ==================== */}
      <div
        className={`relative z-10 flex-1 min-h-0 px-3 md:px-4 py-2.5 grid grid-cols-1 lg:grid-cols-12 gap-2.5 ${
          compactPreview ? 'min-h-[380px]' : ''
        }`}
        dir={lang === 'ar' ? 'rtl' : 'ltr'}
      >
        {/* ========== APPS GRID (7/12 — RIGHT UNDER PRAYER TIMES, LARGE ORIGINAL ICONS!) ========== */}
        <section
          aria-label={lang === 'ar' ? 'شبكة التطبيقات' : 'Apps grid'}
          className="lg:col-span-7 cockpit-pod rounded-3xl p-3.5 flex flex-col gap-2.5 min-h-0"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b shrink-0" style={{ borderColor: 'var(--drive-divider)' }}>
            <div className="flex items-center gap-1 p-1 rounded-xl border" style={{ backgroundColor: 'var(--drive-bg-subtle)', borderColor: 'var(--drive-divider)' }}>
              <button
                type="button"
                onClick={() => setAppsTab('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-opacity ${
                  appsTab === 'all' ? 'drive-btn-selected' : 'hover:opacity-100 opacity-80'
                }`}
                style={appsTab === 'all' ? { color: '#FFFFFF' } : { color: 'var(--drive-text-secondary)' }}
              >
                {lang === 'ar' ? 'التطبيقات' : 'Apps'}
              </button>
              <button
                type="button"
                onClick={() => setAppsTab('favorites')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-opacity inline-flex items-center gap-1 ${
                  appsTab === 'favorites' ? 'drive-btn-selected' : 'hover:opacity-100 opacity-80'
                }`}
                style={appsTab === 'favorites' ? { color: '#FFFFFF' } : { color: 'var(--drive-text-secondary)' }}
              >
                <Star size={12} className={appsTab === 'favorites' ? 'fill-amber-400 text-amber-400' : ''} />
                <span>{lang === 'ar' ? 'المفضلة' : 'Fav'}</span>
              </button>
              {nativeInstalledApps.length > 0 && (
                <button
                  type="button"
                  onClick={() => setAppsTab('device')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-opacity ${
                    appsTab === 'device' ? 'drive-btn-selected' : 'hover:opacity-100 opacity-80'
                  }`}
                  style={appsTab === 'device' ? { color: '#FFFFFF' } : { color: 'var(--drive-text-secondary)' }}
                >
                  {lang === 'ar'
                    ? `المثبتة (${nativeInstalledApps.length})`
                    : `Installed (${nativeInstalledApps.length})`}
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {onNavigateView && (
                <>
                  <button
                    type="button"
                    onClick={() => onNavigateView('themes')}
                    title={lang === 'ar' ? 'الثيمات' : 'Themes'}
                    className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-medium drive-btn"
                  >
                    <Palette size={13} style={{ color: 'var(--drive-icon)' }} />
                    <span>{lang === 'ar' ? 'الثيمات' : 'Themes'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigateView('cars')}
                    title={lang === 'ar' ? 'قاعدة السيارات' : 'Cars'}
                    className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-medium drive-btn"
                  >
                    <CarFront size={13} style={{ color: 'var(--drive-icon)' }} />
                    <span>{lang === 'ar' ? 'السيارات' : 'Cars'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigateView('designer')}
                    title={lang === 'ar' ? 'المصمم' : 'Designer'}
                    className="hidden xl:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-medium drive-btn"
                  >
                    <Wrench size={13} style={{ color: 'var(--drive-icon)' }} />
                    <span>{lang === 'ar' ? 'المصمم' : 'Designer'}</span>
                  </button>
                </>
              )}
              {appsTab !== 'device' && onUpdateConfig && (
                <button
                  type="button"
                  onClick={() => setEditingApps((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                    editingApps ? 'drive-btn-selected' : 'drive-btn'
                  }`}
                >
                  <Grid2x2 size={13} />
                  <span>
                    {editingApps ? (lang === 'ar' ? 'تم' : 'Done') : lang === 'ar' ? 'تخصيص' : 'Edit'}
                  </span>
                </button>
              )}
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto">
            {appsTab === 'device' && nativeInstalledApps.length > 0 ? (
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2.5">
                {nativeInstalledApps.map((devApp) => (
                  <button
                    key={devApp.packageName}
                    type="button"
                    onClick={() => launchApp(undefined, devApp.packageName)}
                    className="flex flex-col items-center justify-center gap-2 p-3 rounded-2xl border transition-opacity hover:opacity-90 min-h-[100px]"
                    style={{
                      backgroundColor: 'var(--drive-bg-subtle)',
                      borderColor: 'var(--drive-divider)',
                    }}
                  >
                    <AppIcon
                      iconKey="chrome"
                      accent={config.accentColor}
                      shape={config.iconShape}
                      size="lg"
                      iconDataUrl={devApp.iconDataUrl}
                      label={devApp.name}
                    />
                    <span className="text-xs font-bold truncate max-w-full" style={{ color: 'var(--drive-text)' }}>
                      {devApp.name}
                    </span>
                  </button>
                ))}
              </div>
            ) : filteredApps.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm py-8" style={{ color: 'var(--drive-text-secondary)' }}>
                {lang === 'ar'
                  ? 'لا توجد تطبيقات ظاهرة هنا. يمكنك إظهارها من الإعدادات.'
                  : 'No apps visible here. Unhide apps in Settings.'}
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2 h-full auto-rows-fr">
                {filteredApps.map((appItem, idx) => (
                  <div
                    key={appItem.id}
                    className="relative group rounded-2xl border transition-opacity hover:opacity-95 flex items-center justify-center min-h-[76px] overflow-hidden"
                    style={{
                      backgroundColor: 'var(--drive-bg-subtle)',
                      borderColor: 'var(--drive-divider)',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (editingApps) return;
                        if (appItem.iconKey === 'quran' && onOpenQuran) {
                          onOpenQuran();
                          return;
                        }
                        launchApp(appItem.webUrl, appItem.packageName);
                      }}
                      className={`w-full h-full flex flex-col items-center justify-center gap-1.5 rounded-2xl focus-visible:outline-2 focus-visible:outline-blue-500 ${
                        editingApps ? 'pt-8 pb-1.5 px-2' : 'py-2 px-2'
                      }`}
                    >
                      <AppIcon
                        iconKey={appItem.iconKey}
                        accent={appItem.accent}
                        shape={config.iconShape}
                        size="md"
                        iconDataUrl={appItem.iconDataUrl}
                        label={lang === 'ar' ? appItem.nameAr : appItem.name}
                      />
                      <span
                        className="text-[11.5px] md:text-xs font-bold leading-tight truncate max-w-full"
                        style={{ color: 'var(--drive-text)' }}
                      >
                        {lang === 'ar' ? appItem.nameAr : appItem.name}
                      </span>
                    </button>

                    {appItem.favorite && !editingApps && (
                      <Star
                        size={13}
                        className="absolute top-2.5 start-2.5 fill-amber-400 text-amber-400 pointer-events-none"
                      />
                    )}

                    {editingApps && (
                      <div className="absolute inset-x-1.5 top-1.5 z-10 flex items-center justify-between bg-black/85 rounded-xl p-1 border border-white/10">
                        <button
                          type="button"
                          onClick={() => toggleFavorite(appItem.id)}
                          aria-label={lang === 'ar' ? 'تفضيل' : 'Favorite'}
                          className="p-1 rounded-lg hover:bg-white/15"
                        >
                          <Star
                            size={12}
                            className={
                              appItem.favorite ? 'fill-amber-400 text-amber-400' : 'text-zinc-400'
                            }
                          />
                        </button>
                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveApp(appItem.id, -1)}
                            aria-label="Move up"
                            className="p-1 rounded-lg hover:bg-white/15 disabled:opacity-30 text-zinc-200"
                          >
                            <ArrowUp size={12} />
                          </button>
                          <button
                            type="button"
                            disabled={idx === filteredApps.length - 1}
                            onClick={() => moveApp(appItem.id, 1)}
                            aria-label="Move down"
                            className="p-1 rounded-lg hover:bg-white/15 disabled:opacity-30 text-zinc-200"
                          >
                            <ArrowDown size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={() => hideApp(appItem.id)}
                            aria-label={lang === 'ar' ? 'إخفاء' : 'Hide'}
                            className="p-1 rounded-lg hover:bg-rose-500/30 text-rose-300"
                          >
                            <EyeOff size={12} />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* ========== RIGHT CONTROL STACK (5/12): RADIO + MORNING/EVENING ADHKAR + TRAVEL DUA ========== */}
        <section
          aria-label={lang === 'ar' ? 'الراديو والأذكار ودعاء السفر' : 'Radio, adhkar and travel dua'}
          className="lg:col-span-5 flex flex-col gap-2.5 min-h-0"
        >
          {/* 1. NATIVE OFFLINE OEM FM RADIO CARD */}
          <div className="cockpit-pod rounded-3xl p-3.5 flex-1 min-h-[192px] flex flex-col justify-between gap-2">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-12 h-12 rounded-2xl flex items-center justify-center overflow-hidden shrink-0 border border-white/15"
                  style={{
                    backgroundColor: `${config.accentColor}26`,
                    color: config.accentColor,
                  }}
                >
                  {lastSavedFmFav?.logoUrl ? (
                    <img
                      src={lastSavedFmFav.logoUrl}
                      alt={lastSavedFmFav.name}
                      className="w-full h-full object-cover"
                    />
                  ) : detectedFmApps[0]?.iconDataUrl ? (
                    <img
                      src={detectedFmApps[0].iconDataUrl}
                      alt={detectedFmApps[0].name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Radio size={24} />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className="text-[11px] font-bold uppercase tracking-wider"
                      style={{ color: 'var(--drive-text-secondary)' }}
                    >
                      {lang === 'ar' ? 'راديو FM الأصلي · بدون إنترنت' : 'NATIVE OEM FM · OFFLINE'}
                    </span>
                  </div>
                  <div className="flex items-baseline gap-2.5 mt-0.5 min-w-0">
                    <h2
                      className="text-base md:text-lg font-extrabold truncate leading-tight"
                      style={{ color: 'var(--drive-text)' }}
                    >
                      {fmDisplayTitle}
                    </h2>
                    <span
                      className="font-display-num text-base font-extrabold shrink-0"
                      dir="ltr"
                      style={{ color: 'var(--drive-selected-bg)' }}
                    >
                      {fmDisplayFreq}
                    </span>
                  </div>
                  <div className="text-[11px] truncate mt-0.5" style={{ color: 'var(--drive-text-secondary)' }}>
                    {fmHardwareState.rdsStationName
                      ? `RDS: ${fmHardwareState.rdsStationName}`
                      : detectedFmApps[0]
                        ? `${lang === 'ar' ? 'تم اكتشاف:' : 'Detected:'} ${detectedFmApps[0].packageName}`
                        : hasNativeFmBridge
                          ? lang === 'ar'
                            ? 'لم يُكتشف تطبيق FM معروف تلقائياً'
                            : 'No known OEM FM package found'
                          : lang === 'ar'
                            ? 'يعمل مع مستقبل FM الحقيقي داخل APK'
                            : 'Connects to real FM tuner inside APK'}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setRadioOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 drive-btn"
              >
                <Radio size={13} style={{ color: 'var(--drive-icon)' }} />
                <span>{lang === 'ar' ? 'التحكم' : 'Manage'}</span>
              </button>
            </div>

            {/* Real User-Saved Local FM Favorites Strip (Zero Fake Frequencies) */}
            {fmFavorites.length > 0 ? (
              <div className="grid grid-cols-2 gap-1.5">
                {fmFavorites.slice(0, 4).map((fav) => {
                  const isActive = fav.id === fmLastSelectedId;
                  return (
                    <button
                      key={fav.id}
                      type="button"
                      onClick={() => handleSelectFmFavorite(fav)}
                      className="px-2.5 py-1.5 rounded-xl border text-start flex items-center gap-2 transition-opacity hover:opacity-95 min-w-0"
                      style={
                        isActive
                          ? {
                              backgroundColor: 'var(--drive-selected-soft)',
                              borderColor: 'var(--drive-selected-bg)',
                              color: 'var(--drive-text)',
                            }
                          : {
                              backgroundColor: 'var(--drive-bg-subtle)',
                              borderColor: 'var(--drive-divider)',
                              color: 'var(--drive-text-secondary)',
                            }
                      }
                    >
                      <Star size={11} className="fill-amber-400 text-amber-400 shrink-0" />
                      <span className="text-[11px] font-semibold truncate flex-1">{fav.name}</span>
                      <span className="font-display-num text-[10.5px] shrink-0" style={{ color: 'var(--drive-number)' }} dir="ltr">
                        {fav.frequencyMhz.toFixed(1)}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div
                className="rounded-xl border border-dashed px-3 py-2 text-[11px] flex items-center justify-between gap-2"
                style={{
                  backgroundColor: 'var(--drive-bg-subtle)',
                  borderColor: 'var(--drive-divider)',
                  color: 'var(--drive-text-secondary)',
                }}
              >
                <span>
                  {lang === 'ar'
                    ? 'لا توجد ترددات FM محفوظة بعد (بدون ترددات وهمية).'
                    : 'No saved FM frequencies yet (zero fake presets).'}
                </span>
                <button
                  type="button"
                  onClick={() => setRadioOpen(true)}
                  className="text-xs font-semibold shrink-0 hover:underline"
                  style={{ color: 'var(--drive-selected-bg)' }}
                >
                  {lang === 'ar' ? '+ إضافة تردد' : '+ Add'}
                </button>
              </div>
            )}

            {/* Native FM Hardware Controls */}
            <div className="flex items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: 'var(--drive-divider)' }} dir="ltr">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleSendFmCommand('prev')}
                  aria-label={lang === 'ar' ? 'المحطة السابقة' : 'Previous station'}
                  className="p-2 rounded-xl drive-btn"
                >
                  <SkipBack size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => handleSendFmCommand('toggle')}
                  aria-label={lang === 'ar' ? 'تشغيل / إيقاف FM' : 'Play / Pause FM'}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold text-white"
                  style={{ backgroundColor: 'var(--drive-selected-bg)' }}
                >
                  {fmHardwareState.playing ? <Pause size={14} /> : <Play size={14} />}
                  <span>{fmHardwareState.playing ? (lang === 'ar' ? 'إيقاف' : 'Stop') : lang === 'ar' ? 'تشغيل' : 'Play'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSendFmCommand('next')}
                  aria-label={lang === 'ar' ? 'المحطة التالية' : 'Next station'}
                  className="p-2 rounded-xl drive-btn"
                >
                  <SkipForward size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => handleSendFmCommand('scan')}
                  title={lang === 'ar' ? 'بحث تلقائي' : 'Seek'}
                  aria-label={lang === 'ar' ? 'بحث تلقائي' : 'Seek'}
                  className="p-2 rounded-xl drive-btn"
                >
                  <Search size={14} />
                </button>
              </div>

              <button
                type="button"
                onClick={() => handleOpenNativeFmApp(detectedFmApps[0]?.packageName)}
                dir={lang === 'ar' ? 'rtl' : 'ltr'}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600/85 hover:bg-emerald-500 text-[11px] font-bold text-white shrink-0"
              >
                <ExternalLink size={13} />
                <span>{lang === 'ar' ? 'فتح الراديو الأصلي' : 'Open FM App'}</span>
              </button>
            </div>
          </div>

          {/* 2. DISTINCT LARGE MORNING & EVENING ADHKAR BUTTONS */}
          <div className="grid grid-cols-2 gap-2.5 flex-[0.72] min-h-[122px]">
            <button
              type="button"
              onClick={() => setAdhkarModal('morning')}
              className="rounded-3xl p-4 border transition-all active:scale-[0.98] text-start flex flex-col justify-between h-full hover:brightness-110"
              style={{
                background: 'linear-gradient(145deg, rgba(245,158,11,0.24) 0%, rgba(18,14,9,0.94) 85%)',
                borderColor: 'rgba(245,158,11,0.52)',
              }}
            >
              <div className="w-full flex items-center justify-between gap-2">
                <span className="w-10 h-10 rounded-2xl bg-amber-500/25 text-amber-300 flex items-center justify-center">
                  <Sun size={22} />
                </span>
                <span className="w-8 h-8 rounded-full bg-amber-400/20 text-amber-200 border border-amber-300/40 flex items-center justify-center">
                  <Plus size={18} />
                </span>
              </div>
              <div className="mt-2">
                <div className="text-base md:text-lg font-extrabold text-amber-100 leading-tight">
                  {lang === 'ar' ? 'أذكار الصباح' : 'Morning Adhkar'}
                </div>
                <div className="text-xs font-semibold text-amber-200/80 mt-0.5">
                  {morningStats.remainingItems === 0
                    ? lang === 'ar'
                      ? 'مكتملة اليوم ✓'
                      : 'Done today ✓'
                    : lang === 'ar'
                      ? `المتبقي: ${morningStats.remainingItems} من ${morningStats.totalItems}`
                      : `Left: ${morningStats.remainingItems}/${morningStats.totalItems}`}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setAdhkarModal('evening')}
              className="rounded-3xl p-4 border transition-all active:scale-[0.98] text-start flex flex-col justify-between h-full hover:brightness-110"
              style={{
                background: 'linear-gradient(145deg, rgba(99,102,241,0.26) 0%, rgba(10,12,24,0.96) 85%)',
                borderColor: 'rgba(129,140,248,0.52)',
              }}
            >
              <div className="w-full flex items-center justify-between gap-2">
                <span className="w-10 h-10 rounded-2xl bg-indigo-500/25 text-indigo-300 flex items-center justify-center">
                  <Moon size={22} />
                </span>
                <span className="w-8 h-8 rounded-full bg-indigo-400/20 text-indigo-200 border border-indigo-300/40 flex items-center justify-center">
                  <Plus size={18} />
                </span>
              </div>
              <div className="mt-2">
                <div className="text-base md:text-lg font-extrabold text-indigo-100 leading-tight">
                  {lang === 'ar' ? 'أذكار المساء' : 'Evening Adhkar'}
                </div>
                <div className="text-xs font-semibold text-indigo-200/80 mt-0.5">
                  {eveningStats.remainingItems === 0
                    ? lang === 'ar'
                      ? 'مكتملة اليوم ✓'
                      : 'Done today ✓'
                    : lang === 'ar'
                      ? `المتبقي: ${eveningStats.remainingItems} من ${eveningStats.totalItems}`
                      : `Left: ${eveningStats.remainingItems}/${eveningStats.totalItems}`}
                </div>
              </div>
            </button>
          </div>

          {/* 3. TRAVEL DUA & BUILT-IN QURAN PLAYER */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 shrink-0">
            {showTravelDuaBtn && (
              <button
                type="button"
                data-testid="cockpit-travel-dua-btn"
                onClick={() => setDuaOpen(true)}
                className={`rounded-3xl p-3.5 border transition-all active:scale-[0.99] text-start flex items-center justify-between gap-2.5 min-h-[76px] hover:brightness-110 ${
                  onOpenQuran ? '' : 'sm:col-span-2'
                }`}
                style={{
                  background: `linear-gradient(120deg, ${config.accentColor}30 0%, rgba(12,15,24,0.95) 85%)`,
                  borderColor: `${config.accentColor}88`,
                  boxShadow: `0 0 24px -10px ${config.accentColor}`,
                }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 text-white"
                    style={{ backgroundColor: `${config.accentColor}40` }}
                  >
                    <BookOpenCheck size={20} />
                  </span>
                  <div className="min-w-0">
                    <div className="text-base font-extrabold text-white leading-tight truncate">
                      {lang === 'ar' ? 'دعاء السفر' : 'Travel Dua'}
                    </div>
                    <div className="text-[11px] font-medium text-zinc-200 mt-0.5 truncate">
                      {lang === 'ar' ? 'استماع وتسميع' : 'Listen & recite'}
                    </div>
                  </div>
                </div>
                <Navigation
                  size={16}
                  className="shrink-0 opacity-80"
                  style={{ color: config.accentColor }}
                />
              </button>
            )}

            {onOpenQuran && (
              <button
                type="button"
                data-testid="cockpit-quran-btn"
                onClick={onOpenQuran}
                className={`rounded-3xl p-3.5 border border-emerald-400/45 transition-all active:scale-[0.99] text-start flex items-center justify-between gap-2.5 min-h-[76px] hover:brightness-110 ${
                  showTravelDuaBtn ? '' : 'sm:col-span-2'
                }`}
                style={{
                  background: 'linear-gradient(120deg, rgba(16,185,129,0.24) 0%, rgba(10,16,20,0.95) 85%)',
                }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-10 h-10 rounded-2xl bg-emerald-500/25 text-emerald-300 flex items-center justify-center shrink-0">
                    <BookOpen size={20} />
                  </span>
                  <div className="min-w-0">
                    <div className="text-base font-extrabold text-emerald-100 leading-tight truncate">
                      {lang === 'ar' ? 'القرآن الكريم' : 'Holy Quran'}
                    </div>
                    <div className="text-[11px] font-medium text-emerald-200/80 mt-0.5 truncate">
                      {lang === 'ar' ? 'تلاوات وتحميل MP3' : 'MP3 & offline'}
                    </div>
                  </div>
                </div>
              </button>
            )}
          </div>
        </section>
      </div>

      {/* Modals */}
      <NativeFmRadioModal
        open={radioOpen}
        onClose={() => setRadioOpen(false)}
        lang={lang}
        accentColor={config.accentColor}
        hasNativeBridge={hasNativeFmBridge}
        detectedApps={detectedFmApps}
        hardwareState={fmHardwareState}
        favorites={fmFavorites}
        lastSelectedId={fmLastSelectedId}
        commandFeedback={fmCommandFeedback}
        onOpenNativeApp={handleOpenNativeFmApp}
        onSendFmCommand={handleSendFmCommand}
        onAddFavorite={handleAddFmFavorite}
        onRemoveFavorite={handleRemoveFmFavorite}
        onSelectFavorite={handleSelectFmFavorite}
      />

      <AdhkarCounterModal
        open={adhkarModal !== null}
        section={adhkarModal || 'morning'}
        items={adhkarModal === 'evening' ? EVENING_ADHKAR : MORNING_ADHKAR}
        progress={timedProgress}
        onUpdateProgress={handleUpdateTimedProgress}
        onClose={() => setAdhkarModal(null)}
        lang={lang}
      />

      <TravelDuaModal
        open={duaOpen}
        onClose={() => setDuaOpen(false)}
        lang={lang}
        autoReadAloud={config.travelDua.autoReadAloud}
        accentColor={config.accentColor}
      />

      <CitySearchModal
        open={cityModalOpen}
        onClose={() => setCityModalOpen(false)}
        lang={lang}
        accentColor={config.accentColor}
        currentCityId={config.prayer.cityId}
        currentCityName={config.prayer.manualCityName}
        onSelectCity={handleSelectCity}
      />

      <WeatherDetailsModal
        open={weatherModalOpen}
        onClose={() => setWeatherModalOpen(false)}
        lang={lang}
        accentColor={config.accentColor}
        cityName={config.prayer.manualCityName}
        latitude={config.prayer.latitude}
        longitude={config.prayer.longitude}
        weather={weather}
        weatherLoading={weatherLoading}
        weatherError={weatherError}
        onRefresh={onRefreshWeather}
        onChangeCity={() => {
          setWeatherModalOpen(false);
          if (onUpdateConfig) {
            setCityModalOpen(true);
          } else {
            onOpenSettings?.();
          }
        }}
      />

      {rearCamera && onUpdateConfig && (
        <RearCameraOverlay
          language={lang}
          settings={{
            ...DEFAULT_REAR_CAMERA_SETTINGS,
            ...(config.rearCamera || {}),
          }}
          camera={rearCamera}
          onUpdateSettings={(patch) =>
            onUpdateConfig((prev) => ({
              ...prev,
              rearCamera: {
                ...DEFAULT_REAR_CAMERA_SETTINGS,
                ...(prev.rearCamera || {}),
                ...patch,
              },
              updatedAt: new Date().toISOString(),
            }))
          }
          onOpenSettings={() => {
            if (onNavigateView) onNavigateView('camera');
            else onOpenSettings?.();
          }}
        />
      )}
    </div>
  );
};
