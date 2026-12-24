import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Battery,
  BookOpenCheck,
  CarFront,
  CloudSun,
  Compass,
  EyeOff,
  Grid2x2,
  Loader2,
  Maximize2,
  Minimize2,
  Moon,
  Navigation,
  Palette,
  Pause,
  Play,
  Plus,
  Radio,
  RefreshCw,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Star,
  Sun,
  Tv,
  Volume2,
  Wifi,
  WifiOff,
  Wrench,
} from 'lucide-react';
import {
  AppView,
  DhikrEntry,
  DriveDesignConfig,
  WeatherData,
} from '../../types/driveos';
import {
  calculatePrayerTimes,
  formatGregorianDate,
  formatHijriDate,
  getNextPrayer,
} from '../../utils/prayerTimes';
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
import { persistGet, persistSet } from '../../utils/storage';
import { useRadioPlayer } from '../../hooks/useRadioPlayer';
import { AppIcon } from '../icons/AppIcon';
import { TravelDuaModal } from './TravelDuaModal';
import { AdhkarCounterModal } from './AdhkarCounterModal';
import { RadioModal } from './RadioModal';

interface LiveCockpitScreenProps {
  config: DriveDesignConfig;
  adhkarLibrary: DhikrEntry[];
  weather: WeatherData | null;
  weatherLoading: boolean;
  onRefreshWeather: () => void;
  fullscreenMode?: boolean;
  onExitFullscreen?: () => void;
  onOpenSettings?: () => void;
  onToggleTvMode?: () => void;
  onUpdateConfig?: React.Dispatch<React.SetStateAction<DriveDesignConfig>>;
  onNavigateView?: (view: AppView) => void;
  compactPreview?: boolean;
}

const STORAGE_TIMED_ADHKAR_PROGRESS = 'driveos_timed_adhkar_progress_v1';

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
}

function getNative(): DriveOsNativeApi | undefined {
  if (typeof window === 'undefined') return undefined;
  return (window as unknown as { DriveOsNative?: DriveOsNativeApi }).DriveOsNative;
}

export const LiveCockpitScreen: React.FC<LiveCockpitScreenProps> = ({
  config,
  weather,
  weatherLoading,
  onRefreshWeather,
  fullscreenMode = false,
  onExitFullscreen,
  onOpenSettings,
  onToggleTvMode,
  onUpdateConfig,
  onNavigateView,
  compactPreview = false,
}) => {
  const lang = config.language;
  const is12h = config.clockFormat === '12h';
  const [now, setNow] = useState(() => new Date());
  const [speedKmh, setSpeedKmh] = useState<number | null>(null);
  const [gpsStatus, setGpsStatus] = useState<
    'idle' | 'searching' | 'active' | 'lost' | 'denied' | 'disabled' | 'unavailable'
  >('idle');
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [batteryLevel, setBatteryLevel] = useState<number | null>(null);
  const [duaOpen, setDuaOpen] = useState(false);
  const [radioOpen, setRadioOpen] = useState(false);
  const [adhkarModal, setAdhkarModal] = useState<AdhkarTimeType | null>(null);
  const [appsTab, setAppsTab] = useState<'all' | 'favorites' | 'device'>('all');
  const [editingApps, setEditingApps] = useState(false);
  const [showSplash, setShowSplash] = useState(fullscreenMode && config.splashEnabled);
  const [nativeInstalledApps, setNativeInstalledApps] = useState<NativeAppEntry[]>([]);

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

  // Real Live FM / Internet Radio player
  const radio = useRadioPlayer(isOnline);

  // Load real installed Android apps WITH their real launcher icons when inside APK
  useEffect(() => {
    const bridge = getNative();
    if (!bridge?.getInstalledApps) return;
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
  }, []);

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

  // Battery API when exposed
  useEffect(() => {
    const nav = navigator as Navigator & {
      getBattery?: () => Promise<{ level: number; addEventListener: (e: string, fn: () => void) => void }>;
    };
    if (!nav.getBattery) return;
    nav
      .getBattery()
      .then((bat) => {
        setBatteryLevel(Math.round(bat.level * 100));
        bat.addEventListener('levelchange', () => setBatteryLevel(Math.round(bat.level * 100)));
      })
      .catch(() => {});
  }, []);

  // Persistent Real GPS Speed Watcher
  const watchIdRef = useRef<number | null>(null);
  const stopGpsWatch = (persistOff = false) => {
    if (watchIdRef.current !== null && 'geolocation' in navigator) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setSpeedKmh(null);
    setGpsStatus('idle');
    if (persistOff) {
      onUpdateConfig?.((prev) => ({ ...prev, gpsEnabled: false, updatedAt: new Date().toISOString() }));
    }
  };

  const startGpsWatch = (persistOn = true) => {
    const bridge = getNative();
    if (bridge?.isLocationEnabled && !bridge.isLocationEnabled()) {
      setGpsStatus('disabled');
      if (persistOn) {
        onUpdateConfig?.((prev) => ({ ...prev, gpsEnabled: true, updatedAt: new Date().toISOString() }));
      }
      return;
    }
    if (!('geolocation' in navigator)) {
      setGpsStatus('unavailable');
      return;
    }
    if (persistOn) {
      onUpdateConfig?.((prev) => ({ ...prev, gpsEnabled: true, updatedAt: new Date().toISOString() }));
    }
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
    }
    setGpsStatus('searching');
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        setGpsStatus('active');
        if (typeof pos.coords.speed === 'number' && !Number.isNaN(pos.coords.speed)) {
          setSpeedKmh(pos.coords.speed * 3.6);
        } else {
          setSpeedKmh(0);
        }
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setGpsStatus('denied');
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          setGpsStatus('lost');
        } else {
          setGpsStatus('searching');
        }
      },
      { enableHighAccuracy: true, maximumAge: 1500, timeout: 15000 },
    );
  };

  useEffect(() => {
    if (config.gpsEnabled && watchIdRef.current === null) {
      startGpsWatch(false);
    } else if (!config.gpsEnabled && watchIdRef.current !== null) {
      stopGpsWatch(false);
    }
    return () => {
      if (watchIdRef.current !== null && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config.gpsEnabled]);

  const handleGpsButtonClick = () => {
    const bridge = getNative();
    if (gpsStatus === 'disabled' && bridge?.openLocationSettings) {
      bridge.openLocationSettings();
      return;
    }
    if (config.gpsEnabled && (gpsStatus === 'active' || gpsStatus === 'searching')) {
      stopGpsWatch(true);
    } else {
      startGpsWatch(true);
    }
  };

  // Real astronomical prayer times (works 100% offline!)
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
  const dailyPrayers = useMemo(
    () => calculatePrayerTimes({ ...prayerOptions, date: now }),
    [prayerOptions, now.getDate(), now.getMonth(), now.getFullYear()],
  );
  const nextPrayer = useMemo(() => getNextPrayer(now, prayerOptions), [now, prayerOptions]);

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
  const hijriStr = formatHijriDate(now, lang);
  const gregStr = formatGregorianDate(now, lang);

  const visibleApps = config.apps.filter((a) => a.visible);
  const filteredApps = appsTab === 'favorites' ? visibleApps.filter((a) => a.favorite) : visibleApps;

  const isTvMode = config.androidPrefs.tvRemoteMode;
  const scaleClass =
    config.uiScale === 'large'
      ? 'text-[106%]'
      : config.uiScale === 'compact'
        ? 'text-[95%]'
        : '';

  const gpsShortBadge =
    gpsStatus === 'active'
      ? { color: '#10B981', text: lang === 'ar' ? 'GPS يعمل' : 'GPS Active' }
      : gpsStatus === 'searching'
        ? { color: '#F59E0B', text: lang === 'ar' ? 'GPS بحث' : 'GPS Searching' }
        : gpsStatus === 'disabled'
          ? { color: '#EF4444', text: lang === 'ar' ? 'GPS مغلق' : 'GPS Off' }
          : gpsStatus === 'lost'
            ? { color: '#EF4444', text: lang === 'ar' ? 'انقطع GPS' : 'GPS Lost' }
            : gpsStatus === 'denied'
              ? { color: '#EF4444', text: lang === 'ar' ? 'بلا إذن GPS' : 'GPS Denied' }
              : { color: '#64748B', text: lang === 'ar' ? 'GPS متوقف' : 'GPS Idle' };

  const radioIsPlaying = radio.playState === 'playing';
  const radioIsLoading = radio.playState === 'loading';
  const activeMeta = radio.liveMeta?.streamTitle || radio.liveMeta?.stationName || '';
  const showTravelDuaBtn = config.travelDua.enabled && config.travelDua.showButtonOnHome;

  return (
    <div
      className={`relative cockpit-shell text-[#F1F3F6] select-none overflow-x-hidden ${scaleClass} ${
        fullscreenMode
          ? 'min-h-screen lg:h-screen w-full lg:overflow-hidden flex flex-col'
          : 'rounded-[28px] border border-white/10 overflow-hidden shadow-2xl flex flex-col'
      } ${isTvMode ? 'tv-mode' : ''} ${config.nightMode ? '' : 'brightness-110'}`}
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
    >
      {/* Luxury Ambient Dark Carbon Lighting */}
      {config.wallpaperUrl && (
        <div
          className="absolute inset-0 bg-cover bg-center opacity-15 pointer-events-none"
          style={{ backgroundImage: `url(${config.wallpaperUrl})` }}
        />
      )}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: `radial-gradient(ellipse 72% 62% at 50% 25%, ${config.accentColor}1C 0%, rgba(5,6,10,0.92) 60%, #020305 100%)`,
        }}
      />
      <div
        className="absolute top-0 inset-x-0 h-[1px] pointer-events-none opacity-80"
        style={{
          background: `linear-gradient(90deg, transparent 0%, ${config.accentColor} 50%, transparent 100%)`,
        }}
      />

      {/* Brief Branded Splash Overlay */}
      {showSplash && (
        <div className="absolute inset-0 z-50 bg-[#040507] flex flex-col items-center justify-center gap-3">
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
                className="text-base md:text-lg font-bold tracking-[0.2em] text-white"
                style={{ fontFamily: 'Outfit, sans-serif' }}
              >
                DRIVE OS
              </span>
            </div>

            <span className="hidden sm:inline-block h-4 w-[1px] bg-white/15" />

            <button
              type="button"
              onClick={handleGpsButtonClick}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/[0.05] hover:bg-white/[0.11] text-[11.5px] font-medium text-zinc-100 transition-colors"
              dir={lang === 'ar' ? 'rtl' : 'ltr'}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: gpsShortBadge.color }}
              />
              <span>{gpsShortBadge.text}</span>
            </button>

            <span className="hidden md:inline-flex items-center gap-1.5 text-[11.5px] text-zinc-200">
              {isOnline ? (
                <Wifi size={14} className="text-emerald-400" />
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

            {batteryLevel !== null && (
              <span className="hidden xl:inline-flex items-center gap-1 font-display-num text-[11.5px] text-zinc-300">
                <Battery size={14} className="text-zinc-400" />
                {batteryLevel}%
              </span>
            )}
          </div>

          {/* Center Clock & Full Hijri / Gregorian Date */}
          {config.widgets.clock && (
            <div className="hidden lg:flex items-center gap-5 shrink-0" dir="ltr">
              <div className="font-display-num text-2xl font-bold text-white leading-none flex items-baseline gap-1.5 pe-1">
                <span>
                  {displayHour}
                  <span style={{ color: config.accentColor }}>:</span>
                  {displayMin}
                </span>
                <span className="text-xs text-zinc-400 font-medium">{displaySec}</span>
                {amPmLabel && (
                  <span className="text-xs font-bold" style={{ color: config.accentColor }}>
                    {amPmLabel}
                  </span>
                )}
              </div>
              {(config.widgets.hijriDate || config.widgets.date) && (
                <div
                  className="text-xs text-zinc-200 border-l border-white/15 pl-4 whitespace-nowrap"
                  dir={lang === 'ar' ? 'rtl' : 'ltr'}
                >
                  {config.widgets.hijriDate ? hijriStr : ''}
                  {config.widgets.hijriDate && config.widgets.date ? '  ·  ' : ''}
                  {config.widgets.date ? gregStr : ''}
                </div>
              )}
            </div>
          )}

          {/* System Controls: TV Remote, Settings, Portal */}
          <div className="flex items-center gap-1.5 shrink-0">
            {onToggleTvMode && (
              <button
                type="button"
                onClick={onToggleTvMode}
                title={lang === 'ar' ? 'وضع ريموت TV' : 'TV Remote Mode'}
                aria-label={lang === 'ar' ? 'وضع ريموت TV' : 'TV Remote Mode'}
                className={`p-2 rounded-xl transition-colors ${
                  isTvMode
                    ? 'bg-blue-500/25 text-blue-200 border border-blue-400/40'
                    : 'bg-white/[0.06] text-zinc-300 hover:bg-white/[0.12]'
                }`}
              >
                <Tv size={16} />
              </button>
            )}
            {onOpenSettings && (
              <button
                type="button"
                onClick={onOpenSettings}
                title={lang === 'ar' ? 'الإعدادات' : 'Settings'}
                aria-label={lang === 'ar' ? 'الإعدادات' : 'Settings'}
                className="p-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-zinc-100 transition-colors"
              >
                <SlidersHorizontal size={16} />
              </button>
            )}
            {fullscreenMode && onExitFullscreen && (
              <button
                type="button"
                onClick={onExitFullscreen}
                title={lang === 'ar' ? 'العودة للموقع' : 'Portal'}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-zinc-200 transition-colors"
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
                className="p-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-zinc-200 transition-colors"
              >
                <Maximize2 size={14} />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* ==================== 2. MIDDLE ZONE: PRAYER TIMES + HUGE COUNTDOWN + WEATHER & GPS ==================== */}
      <section
        aria-label="Prayer times, countdown, weather and speed"
        className={`relative z-10 px-3 md:px-4 pt-2.5 shrink-0 grid grid-cols-1 lg:grid-cols-12 gap-2.5 ${
          compactPreview ? '' : ''
        }`}
        dir={lang === 'ar' ? 'rtl' : 'ltr'}
      >
        {/* Prayer Times & Oversized Next Prayer Countdown (8/12) */}
        <div className="lg:col-span-9 cockpit-pod rounded-3xl px-4 md:px-5 py-3 flex flex-col justify-between gap-2.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-baseline gap-3 min-w-0">
              <div className="text-xs font-semibold text-zinc-400">
                {lang === 'ar' ? 'الصلاة القادمة' : 'Next Prayer'} · {config.prayer.manualCityName}
                {!isOnline && (
                  <span className="text-amber-300 ms-1.5">
                    ({lang === 'ar' ? 'حساب محلي' : 'offline'})
                  </span>
                )}
              </div>
              <div className="text-3xl md:text-4xl font-extrabold text-white leading-none">
                {lang === 'ar' ? nextPrayer.prayer.labelAr : nextPrayer.prayer.labelEn}
              </div>
            </div>

            <div className="flex items-baseline gap-3 shrink-0">
              <span className="text-xs font-medium text-zinc-400">
                {lang === 'ar' ? 'الوقت المتبقي' : 'Remaining'}
              </span>
              <span
                className="font-display-num text-3xl md:text-4xl font-extrabold leading-none tracking-tight"
                dir="ltr"
                style={{
                  color: config.accentColor,
                  textShadow: `0 0 24px ${config.accentColor}66`,
                }}
              >
                {nextPrayer.countdown}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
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
                  className={`rounded-2xl py-2 px-2 text-center transition-all border ${
                    isNext
                      ? 'text-white scale-[1.02]'
                      : 'bg-white/[0.035] border-white/[0.06] text-zinc-200'
                  }`}
                  style={
                    isNext
                      ? {
                          backgroundColor: `${config.accentColor}2C`,
                          borderColor: `${config.accentColor}AA`,
                          boxShadow: `0 0 20px -6px ${config.accentColor}`,
                        }
                      : undefined
                  }
                >
                  <div className="text-xs md:text-[13px] font-bold opacity-95 leading-tight">
                    {lang === 'ar' ? p.labelAr : p.labelEn}
                  </div>
                  <div className="font-display-num text-sm md:text-base font-extrabold mt-0.5 whitespace-nowrap">
                    {formattedTime}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Weather + Live GPS Speed Compact Column (3/12) */}
        <div className="lg:col-span-3 flex flex-row lg:flex-col gap-2">
          {/* Weather */}
          <button
            type="button"
            onClick={onRefreshWeather}
            className="flex-1 cockpit-pod rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2 hover:bg-white/[0.07] transition-colors text-start"
          >
            <div className="min-w-0">
              <div className="flex items-baseline gap-1.5">
                <span className="font-display-num text-2xl md:text-3xl font-bold text-white leading-none">
                  {weather ? `${Math.round(weather.temperatureC)}°` : '—'}
                </span>
                <span className="text-xs font-semibold text-zinc-200 truncate">
                  {config.prayer.manualCityName}
                </span>
              </div>
              <div className="text-[11px] text-zinc-400 mt-0.5 truncate">
                {weatherLoading
                  ? lang === 'ar'
                    ? 'تحديث الطقس...'
                    : 'Updating...'
                  : weather
                    ? `${lang === 'ar' ? weather.conditionAr : weather.conditionEn}${
                        weather.isFallback ? (lang === 'ar' ? ' (محفوظ)' : ' (cached)') : ''
                      }`
                    : lang === 'ar'
                      ? 'الطقس غير متوفر'
                      : 'Unavailable'}
              </div>
            </div>
            <div className="flex flex-col items-center gap-1 shrink-0">
              <CloudSun size={22} style={{ color: config.accentColor }} />
              <RefreshCw size={10} className={`text-zinc-500 ${weatherLoading ? 'animate-spin' : ''}`} />
            </div>
          </button>

          {/* Compact Real GPS Speed Toggle */}
          <button
            type="button"
            onClick={handleGpsButtonClick}
            className="flex-1 cockpit-pod rounded-2xl px-3.5 py-2 flex items-center justify-between gap-2 hover:bg-white/[0.07] transition-colors text-start"
          >
            <div className="min-w-0">
              <div className="flex items-baseline gap-1.5" dir="ltr">
                <span className="font-display-num text-2xl font-bold text-white leading-none">
                  {speedKmh !== null ? Math.round(speedKmh) : '—'}
                </span>
                <span className="text-[10.5px] font-semibold text-zinc-400">KM/H</span>
              </div>
              <div className="text-[11px] mt-0.5 truncate" style={{ color: gpsShortBadge.color }}>
                {gpsShortBadge.text}
              </div>
            </div>
            <Compass size={22} style={{ color: gpsShortBadge.color }} className="shrink-0" />
          </button>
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
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/[0.08] shrink-0">
            <div className="flex items-center gap-1 bg-white/[0.05] p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setAppsTab('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  appsTab === 'all' ? 'bg-white/18 text-white' : 'text-zinc-400 hover:text-white'
                }`}
              >
                {lang === 'ar' ? 'التطبيقات' : 'Apps'}
              </button>
              <button
                type="button"
                onClick={() => setAppsTab('favorites')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors inline-flex items-center gap-1 ${
                  appsTab === 'favorites' ? 'bg-white/18 text-white' : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Star size={12} className={appsTab === 'favorites' ? 'fill-amber-400 text-amber-400' : ''} />
                <span>{lang === 'ar' ? 'المفضلة' : 'Fav'}</span>
              </button>
              {nativeInstalledApps.length > 0 && (
                <button
                  type="button"
                  onClick={() => setAppsTab('device')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    appsTab === 'device' ? 'bg-white/18 text-white' : 'text-zinc-400 hover:text-white'
                  }`}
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
                    className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.11] text-[11px] font-medium text-zinc-200"
                  >
                    <Palette size={13} />
                    <span>{lang === 'ar' ? 'الثيمات' : 'Themes'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigateView('cars')}
                    title={lang === 'ar' ? 'قاعدة السيارات' : 'Cars'}
                    className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.11] text-[11px] font-medium text-zinc-200"
                  >
                    <CarFront size={13} />
                    <span>{lang === 'ar' ? 'السيارات' : 'Cars'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigateView('designer')}
                    title={lang === 'ar' ? 'المصمم' : 'Designer'}
                    className="hidden xl:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.11] text-[11px] font-medium text-zinc-200"
                  >
                    <Wrench size={13} />
                    <span>{lang === 'ar' ? 'المصمم' : 'Designer'}</span>
                  </button>
                </>
              )}
              {appsTab !== 'device' && onUpdateConfig && (
                <button
                  type="button"
                  onClick={() => setEditingApps((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                    editingApps
                      ? 'bg-blue-500/25 text-blue-200 border border-blue-400/40'
                      : 'bg-white/[0.07] text-zinc-100 hover:bg-white/[0.14]'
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
                    className="flex flex-col items-center justify-center gap-2 p-3 rounded-2xl bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.07] transition-all min-h-[100px]"
                  >
                    <AppIcon
                      iconKey="chrome"
                      accent={config.accentColor}
                      shape={config.iconShape}
                      size="lg"
                      iconDataUrl={devApp.iconDataUrl}
                      label={devApp.name}
                    />
                    <span className="text-xs font-bold text-zinc-100 truncate max-w-full">
                      {devApp.name}
                    </span>
                  </button>
                ))}
              </div>
            ) : filteredApps.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-zinc-500 py-8">
                {lang === 'ar'
                  ? 'لا توجد تطبيقات ظاهرة هنا. يمكنك إظهارها من الإعدادات.'
                  : 'No apps visible here. Unhide apps in Settings.'}
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2.5 h-full auto-rows-fr">
                {filteredApps.map((appItem, idx) => (
                  <div
                    key={appItem.id}
                    className="relative group rounded-2xl bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.08] transition-all flex items-center justify-center min-h-[96px]"
                  >
                    <button
                      type="button"
                      onClick={() => !editingApps && launchApp(appItem.webUrl, appItem.packageName)}
                      className={`w-full h-full flex flex-col items-center justify-center gap-2 rounded-2xl focus-visible:outline-2 focus-visible:outline-blue-500 ${
                        editingApps ? 'pt-8 pb-2 px-2' : 'p-2.5'
                      }`}
                    >
                      <AppIcon
                        iconKey={appItem.iconKey}
                        accent={appItem.accent}
                        shape={config.iconShape}
                        size="lg"
                        iconDataUrl={appItem.iconDataUrl}
                        label={lang === 'ar' ? appItem.nameAr : appItem.name}
                      />
                      <span className="text-xs md:text-[13.5px] font-bold text-white truncate max-w-full">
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
          {/* 1. LIVE FM / INTERNET RADIO CARD */}
          <div className="cockpit-pod rounded-3xl p-3.5 flex-1 min-h-[192px] flex flex-col justify-between gap-2">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-12 h-12 rounded-2xl flex items-center justify-center overflow-hidden shrink-0 border border-white/15"
                  style={{
                    backgroundColor: `${radio.currentStation.badgeColor}2A`,
                    color: radio.currentStation.badgeColor,
                  }}
                >
                  {radio.currentStation.logoUrl ? (
                    <img
                      src={radio.currentStation.logoUrl}
                      alt={radio.currentStation.nameAr}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                    />
                  ) : (
                    <Radio size={24} />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                      {lang === 'ar' ? 'راديو مباشر · FM / إنترنت' : 'LIVE RADIO'}
                    </span>
                    {!isOnline && (
                      <span className="text-[10px] font-semibold text-amber-300">
                        ({lang === 'ar' ? 'غير متصل' : 'Offline'})
                      </span>
                    )}
                  </div>
                  <h2 className="text-base md:text-lg font-extrabold text-white truncate leading-tight mt-0.5">
                    {lang === 'ar' ? radio.currentStation.nameAr : radio.currentStation.nameEn}
                  </h2>
                  <div className="text-[11.5px] text-zinc-300 truncate mt-0.5">
                    {radio.errorMessageAr && isOnline
                      ? lang === 'ar'
                        ? radio.errorMessageAr
                        : radio.errorMessageEn
                      : !isOnline
                        ? lang === 'ar'
                          ? 'راديو الإنترنت يحتاج اتصالاً بالإنترنت'
                          : 'Internet connection required'
                        : activeMeta
                          ? activeMeta
                          : lang === 'ar'
                            ? radio.currentStation.descriptionAr
                            : radio.currentStation.descriptionEn}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setRadioOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] border border-white/12 text-xs font-bold text-white shrink-0"
              >
                <Radio size={13} style={{ color: config.accentColor }} />
                <span>{lang === 'ar' ? 'المحطات' : 'Stations'}</span>
              </button>
            </div>

            {/* Quick Favorite Stations Strip */}
            <div className="grid grid-cols-2 gap-1.5">
              {(() => {
                const favList = radio.stations.filter((s) => radio.favoriteIds.includes(s.id));
                const quickStations = [
                  ...favList,
                  ...radio.stations.filter((s) => !radio.favoriteIds.includes(s.id)),
                ].slice(0, 4);
                return quickStations.map((st) => {
                  const isActive = st.id === radio.currentStation.id;
                  const isFav = radio.favoriteIds.includes(st.id);
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => radio.playStation(st)}
                      className={`px-2.5 py-1.5 rounded-xl border text-start flex items-center gap-2 transition-colors min-w-0 ${
                        isActive
                          ? 'bg-white/[0.13] border-white/25 text-white'
                          : 'bg-white/[0.035] border-white/[0.07] text-zinc-300 hover:bg-white/[0.09] hover:text-white'
                      }`}
                      style={isActive ? { borderColor: `${config.accentColor}99` } : undefined}
                    >
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: st.badgeColor }}
                      />
                      <span className="text-[11px] font-semibold truncate flex-1">
                        {lang === 'ar' ? st.nameAr : st.nameEn}
                      </span>
                      {isFav && <Star size={10} className="fill-amber-400 text-amber-400 shrink-0" />}
                    </button>
                  );
                });
              })()}
            </div>

            {/* Radio Playback Controls */}
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.08]" dir="ltr">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => radio.stepStation(-1)}
                  aria-label={lang === 'ar' ? 'المحطة السابقة' : 'Previous station'}
                  className="p-2 rounded-xl bg-white/[0.07] hover:bg-white/[0.14] text-white"
                >
                  <SkipBack size={15} />
                </button>
                <button
                  type="button"
                  onClick={radio.togglePlay}
                  aria-label={
                    radioIsPlaying
                      ? lang === 'ar'
                        ? 'إيقاف الراديو'
                        : 'Stop radio'
                      : lang === 'ar'
                        ? 'تشغيل الراديو'
                        : 'Play radio'
                  }
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold text-white"
                  style={{ backgroundColor: config.accentColor }}
                >
                  {radioIsLoading ? (
                    <Loader2 size={15} className="animate-spin" />
                  ) : radioIsPlaying ? (
                    <Pause size={15} />
                  ) : (
                    <Play size={15} />
                  )}
                  <span>
                    {radioIsLoading
                      ? lang === 'ar'
                        ? 'اتصال'
                        : 'Loading'
                      : radioIsPlaying
                        ? lang === 'ar'
                          ? 'إيقاف'
                          : 'Stop'
                        : lang === 'ar'
                          ? 'تشغيل'
                          : 'Play'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => radio.stepStation(1)}
                  aria-label={lang === 'ar' ? 'المحطة التالية' : 'Next station'}
                  className="p-2 rounded-xl bg-white/[0.07] hover:bg-white/[0.14] text-white"
                >
                  <SkipForward size={15} />
                </button>
              </div>

              <label className="flex items-center gap-1.5 text-zinc-300">
                <Volume2 size={14} />
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={radio.volume}
                  onChange={(e) => radio.setVolume(Number(e.target.value))}
                  aria-label={lang === 'ar' ? 'مستوى صوت الراديو' : 'Radio volume'}
                  className="w-20 accent-blue-500"
                />
                <span className="font-display-num text-[11px] font-semibold w-8 text-end">
                  {Math.round(radio.volume * 100)}%
                </span>
              </label>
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

          {/* 3. PROMINENT INDEPENDENT TRAVEL DUA BUTTON */}
          {showTravelDuaBtn && (
            <button
              type="button"
              onClick={() => setDuaOpen(true)}
              className="rounded-3xl p-4 border transition-all active:scale-[0.99] text-start flex items-center justify-between gap-3 shrink-0 min-h-[82px] hover:brightness-110"
              style={{
                background: `linear-gradient(120deg, ${config.accentColor}30 0%, rgba(12,15,24,0.95) 85%)`,
                borderColor: `${config.accentColor}88`,
                boxShadow: `0 0 24px -10px ${config.accentColor}`,
              }}
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span
                  className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 text-white"
                  style={{ backgroundColor: `${config.accentColor}40` }}
                >
                  <BookOpenCheck size={24} />
                </span>
                <div className="min-w-0">
                  <div className="text-lg md:text-xl font-extrabold text-white leading-tight">
                    {lang === 'ar' ? 'دعاء السفر' : 'Travel Dua'}
                  </div>
                  <div className="text-xs md:text-[13px] font-medium text-zinc-200 mt-0.5">
                    {lang === 'ar' ? 'اضغط لعرض دعاء السفر' : 'Tap to view the travel supplication'}
                  </div>
                </div>
              </div>
              <Navigation
                size={18}
                className="shrink-0 opacity-80"
                style={{ color: config.accentColor }}
              />
            </button>
          )}
        </section>
      </div>

      {/* Modals */}
      <RadioModal
        open={radioOpen}
        onClose={() => setRadioOpen(false)}
        lang={lang}
        accentColor={config.accentColor}
        isOnline={isOnline}
        stations={radio.stations}
        currentStation={radio.currentStation}
        playState={radio.playState}
        errorMessageAr={radio.errorMessageAr}
        errorMessageEn={radio.errorMessageEn}
        liveMeta={radio.liveMeta}
        favoriteIds={radio.favoriteIds}
        volume={radio.volume}
        onVolumeChange={radio.setVolume}
        onToggleFavorite={radio.toggleFavorite}
        onPlayStation={radio.playStation}
        onTogglePlay={radio.togglePlay}
        onStepStation={radio.stepStation}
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
    </div>
  );
};
