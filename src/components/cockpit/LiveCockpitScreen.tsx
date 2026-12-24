import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Battery,
  BookOpenCheck,
  CarFront,
  ChevronRight,
  CloudSun,
  Compass,
  Grid2x2,
  Maximize2,
  Minimize2,
  Music2,
  Navigation,
  Palette,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Star,
  Tv,
  Upload,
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
  AdhkarQueueState,
  createInitialQueueState,
  filterAdhkarByCategory,
  pickDisplayBatch,
} from '../../utils/adhkarEngine';
import { SpeedometerGauge } from './SpeedometerGauge';
import { AppIcon } from '../icons/AppIcon';
import { CarSilhouette } from '../icons/CarSilhouette';
import { TravelDuaModal } from './TravelDuaModal';
import { QuickCarModal } from './QuickCarModal';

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

const ADHKAR_QUEUE_STORAGE_KEY = 'driveos_adhkar_queue_v1';

interface LocalTrack {
  name: string;
  artist: string;
  url: string;
}

interface NativeAppEntry {
  name: string;
  packageName: string;
}

export const LiveCockpitScreen: React.FC<LiveCockpitScreenProps> = ({
  config,
  adhkarLibrary,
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
  const [now, setNow] = useState(() => new Date());
  const [speedKmh, setSpeedKmh] = useState<number | null>(null);
  const [gpsAccuracy, setGpsAccuracy] = useState<number | null>(null);
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'active' | 'denied' | 'unavailable'>('idle');
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [batteryLevel, setBatteryLevel] = useState<number | null>(null);
  const [duaOpen, setDuaOpen] = useState(false);
  const [carModalOpen, setCarModalOpen] = useState(false);
  const [appsTab, setAppsTab] = useState<'all' | 'favorites' | 'device'>('all');
  const [editingApps, setEditingApps] = useState(false);
  const [showSplash, setShowSplash] = useState(fullscreenMode && config.splashEnabled);
  const [nativeInstalledApps, setNativeInstalledApps] = useState<NativeAppEntry[]>([]);

  // Load real installed apps when running inside Android APK
  useEffect(() => {
    const bridge = (
      window as unknown as {
        DriveOsNative?: { getInstalledApps?: () => string };
      }
    ).DriveOsNative;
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
      // ignore malformed bridge JSON
    }
  }, []);

  // Local music player state (real local audio files only — zero fake songs)
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [tracks, setTracks] = useState<LocalTrack[]>([]);
  const [trackIndex, setTrackIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [volume, setVolume] = useState(0.75);

  // Persistent non-repeating Adhkar queue
  const filteredPool = useMemo(
    () => filterAdhkarByCategory(adhkarLibrary, config.adhkar.categoryFilter),
    [adhkarLibrary, config.adhkar.categoryFilter],
  );
  const [queueState, setQueueState] = useState<AdhkarQueueState>(() => {
    try {
      const raw = localStorage.getItem(ADHKAR_QUEUE_STORAGE_KEY);
      if (raw) return JSON.parse(raw) as AdhkarQueueState;
    } catch {
      // ignore storage errors
    }
    return createInitialQueueState();
  });
  const [activeAdhkar, setActiveAdhkar] = useState<DhikrEntry[]>(() => {
    if (filteredPool.length === 0) return [];
    return pickDisplayBatch(
      filteredPool,
      createInitialQueueState(),
      config.adhkar.displayCount,
      config.adhkar.orderMode,
    ).entries;
  });
  const [dhikrTick, setDhikrTick] = useState(0);

  const advanceAdhkar = (resetFirst = false) => {
    if (filteredPool.length === 0) return;
    const baseState = resetFirst ? createInitialQueueState() : queueState;
    const result = pickDisplayBatch(
      filteredPool,
      baseState,
      config.adhkar.displayCount,
      config.adhkar.orderMode,
    );
    setActiveAdhkar(result.entries);
    setQueueState(result.nextState);
    setDhikrTick((t) => t + 1);
    try {
      localStorage.setItem(ADHKAR_QUEUE_STORAGE_KEY, JSON.stringify(result.nextState));
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    advanceAdhkar(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config.adhkar.categoryFilter, config.adhkar.displayCount, config.adhkar.orderMode, adhkarLibrary.length]);

  useEffect(() => {
    if (!config.adhkar.enabled || !config.widgets.adhkar) return;
    const ms = Math.max(5, config.adhkar.intervalSeconds) * 1000;
    const id = window.setInterval(() => advanceAdhkar(false), ms);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config.adhkar.enabled, config.adhkar.intervalSeconds, config.widgets.adhkar, queueState, filteredPool]);

  // Brief splash dismissal
  useEffect(() => {
    if (!showSplash) return;
    const t = window.setTimeout(() => setShowSplash(false), 1000);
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

  // Real GPS speed watcher (never simulated)
  const watchIdRef = useRef<number | null>(null);
  const startGpsWatch = () => {
    if (!('geolocation' in navigator)) {
      setGpsStatus('unavailable');
      return;
    }
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
    }
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        setGpsStatus('active');
        setGpsAccuracy(pos.coords.accuracy ?? null);
        if (typeof pos.coords.speed === 'number' && !Number.isNaN(pos.coords.speed)) {
          setSpeedKmh(pos.coords.speed * 3.6);
        } else {
          setSpeedKmh(0);
        }
      },
      (err) => {
        setGpsStatus(err.code === err.PERMISSION_DENIED ? 'denied' : 'unavailable');
      },
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 10000 },
    );
  };

  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  // Real local audio playback
  const currentTrack = tracks[trackIndex] ?? null;
  const handleAudioUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    const added = files.map((file) => ({
      name: file.name.replace(/\.[^.]+$/, ''),
      artist: lang === 'ar' ? 'ملف محلي' : 'Local Track',
      url: URL.createObjectURL(file),
    }));
    setTracks((prev) => [...prev, ...added]);
    setTrackIndex(tracks.length);
    setIsPlaying(true);
  };

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = volume;
  }, [volume]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;
    if (isPlaying) {
      audio.play().catch(() => setIsPlaying(false));
    } else {
      audio.pause();
    }
  }, [isPlaying, currentTrack]);

  // Prayer calculations (real astronomical algorithm)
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
    const bridge = (
      window as unknown as {
        DriveOsNative?: {
          launchPackage?: (pkg: string) => boolean;
          openExternalUrl?: (target: string) => boolean;
        };
      }
    ).DriveOsNative;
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

  const openMapsNavigation = () => {
    launchApp(
      `https://www.google.com/maps/@${config.prayer.latitude},${config.prayer.longitude},13z`,
      'com.google.android.apps.maps',
    );
  };

  const toggleFavorite = (appId: string) => {
    if (!onUpdateConfig) return;
    onUpdateConfig((prev) => ({
      ...prev,
      apps: prev.apps.map((a) => (a.id === appId ? { ...a, favorite: !a.favorite } : a)),
      updatedAt: new Date().toISOString(),
    }));
  };

  const moveApp = (appId: string, dir: -1 | 1) => {
    if (!onUpdateConfig) return;
    onUpdateConfig((prev) => {
      const list = [...prev.apps];
      const idx = list.findIndex((a) => a.id === appId);
      const nextIdx = idx + dir;
      if (idx < 0 || nextIdx < 0 || nextIdx >= list.length) return prev;
      [list[idx], list[nextIdx]] = [list[nextIdx], list[idx]];
      return { ...prev, apps: list, updatedAt: new Date().toISOString() };
    });
  };

  // Clock strings
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const seconds = String(now.getSeconds()).padStart(2, '0');
  const hijriStr = formatHijriDate(now, lang);
  const gregStr = formatGregorianDate(now, lang);

  // Apps filtered
  const visibleApps = config.apps.filter((a) => a.visible);
  const filteredApps = appsTab === 'favorites' ? visibleApps.filter((a) => a.favorite) : visibleApps;

  // Dynamic car visual (guard nullable carSelection)
  const car = config.carSelection;
  const carBrandName = car?.brandName ?? 'DRIVE OS';
  const carModelName = car?.modelName ?? (lang === 'ar' ? 'اختر سيارتك' : 'Select Vehicle');
  const carYear = car?.year ?? 2025;
  const carTrim = car?.trim ?? (lang === 'ar' ? 'قياسي' : 'Standard');
  const carColorHex = car?.colorHex ?? '#14171D';
  const carColorName = car?.colorName ?? (lang === 'ar' ? 'أسود أوبسيديان' : 'Obsidian Black');
  const carBodyType = car?.bodyType ?? 'sedan';
  const heroImageUrl = car?.representativeImageUrl || '';
  const usePhoto = (car?.showRepresentativeImage ?? false) && Boolean(heroImageUrl);

  const isTvMode = config.androidPrefs.tvRemoteMode;

  return (
    <div
      className={`relative cockpit-shell text-[#F1F3F6] select-none overflow-x-hidden ${
        fullscreenMode
          ? 'min-h-screen lg:h-screen w-full lg:overflow-hidden flex flex-col'
          : 'rounded-[28px] border border-white/10 overflow-hidden shadow-2xl flex flex-col'
      } ${isTvMode ? 'tv-mode' : ''}`}
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
    >
      {/* Hidden real HTML5 Audio element */}
      <audio
        ref={audioRef}
        src={currentTrack?.url}
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          if (el.duration) setProgress((el.currentTime / el.duration) * 100);
        }}
        onEnded={() => {
          if (tracks.length > 1) {
            setTrackIndex((i) => (i + 1) % tracks.length);
          } else {
            setIsPlaying(false);
          }
        }}
      />
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*"
        multiple
        onChange={handleAudioUpload}
        className="hidden"
      />

      {/* Dynamic Wallpaper Layer + Deep Studio Vignette */}
      {config.wallpaperUrl && (
        <div
          className="absolute inset-0 bg-cover bg-center opacity-30 pointer-events-none"
          style={{ backgroundImage: `url(${config.wallpaperUrl})` }}
        />
      )}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: `radial-gradient(ellipse 65% 50% at 50% 42%, ${config.accentColor}22 0%, rgba(4,5,8,0.86) 62%, #030406 100%)`,
        }}
      />
      {/* Subtle horizontal instrument light hairline */}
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
            className="w-12 h-1 rounded-full"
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

      {/* ==================== 1. TOP TELEMETRY BAR ==================== */}
      <header
        className="relative z-10 px-3 md:px-4 pt-2.5 shrink-0"
        dir="ltr"
      >
        <div className="cockpit-bar rounded-2xl px-3.5 md:px-5 py-2 flex flex-wrap lg:flex-nowrap items-center justify-between gap-3">
          {/* Left: Brand & live telemetry status */}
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
                className="text-sm md:text-base font-bold tracking-[0.2em] text-white"
                style={{ fontFamily: 'Outfit, sans-serif' }}
              >
                DRIVE OS
              </span>
            </div>

            <span className="hidden sm:inline-block h-4 w-[1px] bg-white/12" />

            <div className="hidden sm:flex items-center gap-2.5 text-[11px] text-zinc-300">
              <span className="inline-flex items-center gap-1">
                {isOnline ? (
                  <Wifi size={13} className="text-emerald-400" />
                ) : (
                  <WifiOff size={13} className="text-amber-400" />
                )}
                <span>
                  {isOnline
                    ? lang === 'ar'
                      ? 'متصل'
                      : 'Online'
                    : lang === 'ar'
                      ? 'محلي'
                      : 'Offline'}
                </span>
              </span>
              {batteryLevel !== null && (
                <span className="inline-flex items-center gap-1 font-display-num text-zinc-300">
                  <Battery size={13} className="text-zinc-400" />
                  {batteryLevel}%
                </span>
              )}
            </div>
          </div>

          {/* Center: Prominent Clock + Hijri/Gregorian + Live Weather */}
          <div className="flex items-center gap-4 md:gap-6 mx-auto order-3 lg:order-2 w-full lg:w-auto justify-center border-t border-white/8 lg:border-t-0 pt-2 lg:pt-0">
            {config.widgets.clock && (
              <div className="flex items-center gap-4 md:gap-5 shrink-0">
                <div className="font-display-num text-2xl md:text-3xl font-bold tracking-tight text-white leading-none flex items-baseline shrink-0">
                  <span>{hours}</span>
                  <span style={{ color: config.accentColor }} className="mx-0.5">
                    :
                  </span>
                  <span>{minutes}</span>
                  <span className="text-xs font-medium text-zinc-400 ml-1.5 inline-block w-5">{seconds}</span>
                </div>
                {(config.widgets.hijriDate || config.widgets.date) && (
                  <div
                    className="hidden sm:flex flex-col text-[10.5px] leading-snug text-zinc-300 border-s border-white/12 ps-4 whitespace-nowrap"
                    dir={lang === 'ar' ? 'rtl' : 'ltr'}
                  >
                    {config.widgets.hijriDate && <span className="font-semibold text-zinc-100">{hijriStr}</span>}
                    {config.widgets.date && <span className="text-zinc-400">{gregStr}</span>}
                  </div>
                )}
              </div>
            )}

            {config.widgets.weather && (
              <>
                <span className="hidden md:inline-block h-6 w-[1px] bg-white/12" />
                <button
                  type="button"
                  onClick={onRefreshWeather}
                  title={lang === 'ar' ? 'تحديث الطقس' : 'Refresh weather'}
                  className="inline-flex items-center gap-2 px-2.5 py-1 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] transition-colors"
                >
                  <CloudSun size={18} style={{ color: config.accentColor }} />
                  <div className="text-left leading-tight" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
                    <div className="flex items-center gap-1.5 text-xs font-bold text-white font-display-num">
                      <span>{weather ? `${Math.round(weather.temperatureC)}°C` : '—'}</span>
                      <span className="text-[10px] font-normal text-zinc-400">
                        {weatherLoading
                          ? '...'
                          : weather
                            ? lang === 'ar'
                              ? weather.conditionAr
                              : weather.conditionEn
                            : lang === 'ar'
                              ? 'غير متصل'
                              : 'Offline'}
                      </span>
                    </div>
                    <div className="text-[10px] text-zinc-400">{config.prayer.manualCityName}</div>
                  </div>
                  <RefreshCw size={11} className={`text-zinc-500 ${weatherLoading ? 'animate-spin' : ''}`} />
                </button>
              </>
            )}
          </div>

          {/* Right: Travel Dua, TV mode, Settings, Exit */}
          <div className="flex items-center gap-1.5 shrink-0 order-2 lg:order-3">
            {config.travelDua.enabled && config.travelDua.showButtonOnHome && (
              <button
                type="button"
                onClick={() => setDuaOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-white border transition-all hover:opacity-95"
                style={{
                  backgroundColor: `${config.accentColor}28`,
                  borderColor: `${config.accentColor}66`,
                  boxShadow: `0 0 18px -6px ${config.accentColor}`,
                }}
              >
                <BookOpenCheck size={14} />
                <span className="hidden sm:inline">{lang === 'ar' ? 'دعاء السفر' : 'Travel Dua'}</span>
              </button>
            )}
            {onToggleTvMode && (
              <button
                type="button"
                onClick={onToggleTvMode}
                title={lang === 'ar' ? 'وضع ريموت Android TV' : 'TV Remote Mode'}
                aria-label={lang === 'ar' ? 'وضع ريموت Android TV' : 'TV Remote Mode'}
                className={`p-2 rounded-xl transition-colors ${
                  isTvMode ? 'bg-blue-500/25 text-blue-200 border border-blue-400/40' : 'bg-white/[0.05] text-zinc-300 hover:bg-white/[0.1]'
                }`}
              >
                <Tv size={15} />
              </button>
            )}
            {onOpenSettings && (
              <button
                type="button"
                onClick={onOpenSettings}
                title={lang === 'ar' ? 'إعدادات الشاشة' : 'Settings'}
                aria-label={lang === 'ar' ? 'إعدادات الشاشة' : 'Settings'}
                className="p-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-zinc-300 transition-colors"
              >
                <SlidersHorizontal size={15} />
              </button>
            )}
            {fullscreenMode && onExitFullscreen && (
              <button
                type="button"
                onClick={onExitFullscreen}
                title={lang === 'ar' ? 'العودة للموقع' : 'Exit Cockpit'}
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
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-zinc-200 transition-colors"
              >
                <Maximize2 size={14} />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* ==================== 2. MAIN 3-COLUMN INSTRUMENT CLUSTER (Physical LTR) ==================== */}
      <div
        dir="ltr"
        className={`relative z-10 flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-3 px-3 md:px-4 py-2.5 ${
          compactPreview ? 'min-h-[430px]' : ''
        }`}
      >
        {/* ---- LEFT COLUMN: HUGE LUMINOUS SPEEDOMETER ---- */}
        <section
          aria-label="Speedometer cluster"
          className="lg:col-span-3 cockpit-pod rounded-3xl p-4 flex flex-col items-center justify-between relative overflow-hidden"
        >
          {/* Ambient radial corner glow */}
          <div
            className="absolute -bottom-12 -left-12 w-48 h-48 rounded-full blur-3xl opacity-35 pointer-events-none"
            style={{ backgroundColor: config.accentColor }}
          />

          <div className="w-full flex items-center justify-between text-[10px] uppercase tracking-[0.2em] text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <Compass size={12} style={{ color: config.accentColor }} />
              {lang === 'ar' ? 'عداد السرعة' : 'SPEED'}
            </span>
            <span className="font-display-num text-zinc-500">
              {gpsStatus === 'active' ? 'LIVE GPS' : 'STANDBY'}
            </span>
          </div>

          <div className="flex-1 flex items-center justify-center w-full my-1">
            {config.widgets.speedometer ? (
              <SpeedometerGauge
                style={config.speedometerStyle}
                speedKmh={speedKmh}
                accuracyMeters={gpsAccuracy}
                gpsStatus={gpsStatus}
                accentColor={config.accentColor}
                secondaryAccent={config.secondaryAccent}
                size={fullscreenMode ? 'xl' : 'lg'}
                lang={lang}
                onRequestGps={startGpsWatch}
              />
            ) : (
              <div className="text-xs text-zinc-500">{lang === 'ar' ? 'العداد مخفي' : 'Gauge hidden'}</div>
            )}
          </div>

          <div className="w-full flex items-center justify-between pt-2.5 border-t border-white/[0.07] text-[10px] text-zinc-400" dir="ltr">
            <span className="font-display-num">
              {config.prayer.latitude.toFixed(2)}°N, {config.prayer.longitude.toFixed(2)}°E
            </span>
            <span className="text-zinc-500" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
              {lang === 'ar' ? (
                <>
                  <bdi dir="ltr">GPS</bdi> مباشر فقط
                </>
              ) : (
                'GPS only'
              )}
            </span>
          </div>
        </section>

        {/* ---- CENTER STAGE: HERO CAR SHOWCASE + PRAYER TIMES ---- */}
        <section
          aria-label="Vehicle stage and prayer times"
          className="lg:col-span-5 flex flex-col gap-3 min-h-0"
        >
          {/* Hero Vehicle Display */}
          <div className="cockpit-pod rounded-3xl flex-1 min-h-[220px] relative overflow-hidden flex flex-col justify-between">
            {/* Background studio ambient light glow */}
            <div
              className="absolute inset-x-10 bottom-8 h-28 rounded-full blur-3xl animate-ambient-breathe pointer-events-none"
              style={{ backgroundColor: `${config.accentColor}55` }}
            />
            {/* Animated studio sweep sheen */}
            <div
              className="absolute inset-y-0 w-36 bg-gradient-to-r from-transparent via-white/10 to-transparent animate-studio-sweep pointer-events-none z-10"
            />

            {/* Full-bleed car visual */}
            {config.widgets.carImage && (
              <div className="absolute inset-0 flex items-center justify-center">
                {usePhoto ? (
                  <>
                    <img
                      src={heroImageUrl}
                      alt={`${carBrandName} ${carModelName}`}
                      className="w-full h-full object-cover object-center transition-all duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#050608] via-[#050608]/25 to-[#050608]/65" />
                  </>
                ) : (
                  <div
                    className="w-full h-full flex flex-col items-center justify-center p-8 relative"
                    style={{
                      background: `radial-gradient(ellipse 70% 55% at 50% 62%, ${config.accentColor}26 0%, #090C12 64%, #030406 100%)`,
                    }}
                  >
                    <div
                      className="w-full max-w-[440px] flex flex-col items-center justify-center"
                      style={{ filter: `drop-shadow(0 18px 34px rgba(0,0,0,0.85))` }}
                    >
                      <CarSilhouette
                        bodyType={carBodyType}
                        colorHex={carColorHex === '#14171D' ? '#8A94A6' : carColorHex}
                        className="w-full h-auto"
                      />
                      {/* Studio reflective floor pool */}
                      <div
                        className="w-4/5 h-3 -mt-2 rounded-full blur-md opacity-60"
                        style={{ backgroundColor: config.accentColor }}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Top car badge & quick switch trigger */}
            <div className="relative z-20 p-4 flex items-start justify-between gap-2" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
              <div dir="ltr" className={lang === 'ar' ? 'text-right' : 'text-left'}>
                {config.widgets.carName && (
                  <>
                    <div className={`flex items-center gap-2 ${lang === 'ar' ? 'justify-end' : 'justify-start'}`}>
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-white/40 shrink-0"
                        style={{ backgroundColor: carColorHex }}
                      />
                      <span className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-200">
                        {carBrandName}
                      </span>
                    </div>
                    <h1
                      className="text-2xl md:text-3xl font-bold text-white leading-tight mt-0.5 drop-shadow-md"
                      style={{ fontFamily: 'Outfit, sans-serif' }}
                    >
                      {carModelName}
                    </h1>
                    <div className="text-[11px] text-zinc-300 mt-0.5">
                      {carYear} · {carTrim}
                    </div>
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={() => setCarModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black/55 hover:bg-black/75 backdrop-blur-md border border-white/15 text-xs font-medium text-white transition-colors shrink-0"
              >
                <CarFront size={14} style={{ color: config.accentColor }} />
                <span>{lang === 'ar' ? 'تغيير السيارة' : 'Change Car'}</span>
              </button>
            </div>

            {/* Bottom studio horizon accent line */}
            <div className="relative z-20 px-4 pb-3 flex items-center justify-between text-[10px] text-zinc-300/90" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
              <span className="px-2 py-0.5 rounded-md bg-black/50 backdrop-blur-sm border border-white/10">
                {carColorName}
              </span>
              <span className="text-zinc-400">
                {usePhoto
                  ? lang === 'ar'
                    ? 'صورة تمثيلية للفئة'
                    : 'Category representative'
                  : lang === 'ar'
                    ? 'مجسم هيكل السيارة'
                    : 'Vehicle body preview'}
              </span>
            </div>
            <div
              className="absolute bottom-0 inset-x-0 h-[2px] z-20"
              style={{
                background: `linear-gradient(90deg, transparent 5%, ${config.accentColor} 50%, transparent 95%)`,
                boxShadow: `0 0 18px ${config.accentColor}`,
              }}
            />
          </div>

          {/* Prayer Times Strip (independent sleek module under the car) */}
          {config.widgets.prayerTimes && config.prayer.enabled && (
            <div
              className="cockpit-pod rounded-2xl p-3 space-y-2 shrink-0"
              dir={lang === 'ar' ? 'rtl' : 'ltr'}
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: config.accentColor, boxShadow: `0 0 8px ${config.accentColor}` }}
                  />
                  <span className="text-zinc-400">
                    {lang === 'ar' ? 'الصلاة القادمة:' : 'Next:'}
                  </span>
                  <span className="font-bold text-white">
                    {lang === 'ar' ? nextPrayer.prayer.labelAr : nextPrayer.prayer.labelEn}
                  </span>
                  <span className="text-zinc-500">·</span>
                  <span className="text-zinc-400">{config.prayer.manualCityName}</span>
                </div>
                <div
                  className="font-display-num font-bold text-xs px-2.5 py-0.5 rounded-lg bg-white/[0.06] border border-white/10"
                  style={{ color: config.accentColor }}
                >
                  {lang === 'ar' ? 'متبقي ' : ''}
                  {nextPrayer.countdown}
                </div>
              </div>

              <div className="grid grid-cols-6 gap-1.5">
                {dailyPrayers.map((p) => {
                  const isNext = nextPrayer.prayer.key === p.key;
                  return (
                    <div
                      key={p.key}
                      className={`rounded-xl py-1.5 px-1 text-center transition-all ${
                        isNext ? 'border text-white' : 'bg-white/[0.03] border border-transparent text-zinc-300'
                      }`}
                      style={
                        isNext
                          ? {
                              backgroundColor: `${config.accentColor}24`,
                              borderColor: `${config.accentColor}88`,
                              boxShadow: `0 0 18px -6px ${config.accentColor}`,
                            }
                          : undefined
                      }
                    >
                      <div className="text-[10px] opacity-80 leading-tight">
                        {lang === 'ar' ? p.labelAr : p.labelEn}
                      </div>
                      <div className="font-display-num text-xs font-semibold mt-0.5">
                        {p.formatted24}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* ---- RIGHT COLUMN: APPS & SHORTCUTS ---- */}
        <section
          aria-label="Apps and shortcuts"
          className="lg:col-span-4 cockpit-pod rounded-3xl p-4 flex flex-col gap-3 min-h-0"
          dir={lang === 'ar' ? 'rtl' : 'ltr'}
        >
          {/* Tabs + Reorder/Favorite edit mode */}
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/[0.08] shrink-0">
            <div className="flex items-center gap-1 bg-white/[0.04] p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setAppsTab('all')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors ${
                  appsTab === 'all' ? 'bg-white/15 text-white' : 'text-zinc-400 hover:text-white'
                }`}
              >
                {lang === 'ar' ? 'الكل' : 'All'}
              </button>
              <button
                type="button"
                onClick={() => setAppsTab('favorites')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors inline-flex items-center gap-1 ${
                  appsTab === 'favorites' ? 'bg-white/15 text-white' : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Star size={11} className={appsTab === 'favorites' ? 'fill-amber-400 text-amber-400' : ''} />
                <span>{lang === 'ar' ? 'المفضلة' : 'Fav'}</span>
              </button>
              {nativeInstalledApps.length > 0 && (
                <button
                  type="button"
                  onClick={() => setAppsTab('device')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors ${
                    appsTab === 'device' ? 'bg-white/15 text-white' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {lang === 'ar'
                    ? `الجهاز (${nativeInstalledApps.length})`
                    : `Device (${nativeInstalledApps.length})`}
                </button>
              )}
            </div>

            {appsTab !== 'device' && onUpdateConfig && (
              <button
                type="button"
                onClick={() => setEditingApps((v) => !v)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors ${
                  editingApps
                    ? 'bg-blue-500/25 text-blue-200 border border-blue-400/40'
                    : 'bg-white/[0.05] text-zinc-300 hover:bg-white/[0.1]'
                }`}
              >
                <Grid2x2 size={12} />
                <span>{editingApps ? (lang === 'ar' ? 'تم' : 'Done') : (lang === 'ar' ? 'ترتيب' : 'Edit')}</span>
              </button>
            )}
          </div>

          {/* Apps Grid */}
          <div className="flex-1 min-h-0 overflow-y-auto pe-1">
            {appsTab === 'device' && nativeInstalledApps.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {nativeInstalledApps.map((devApp) => (
                  <button
                    key={devApp.packageName}
                    type="button"
                    onClick={() => launchApp(undefined, devApp.packageName)}
                    className="flex flex-col items-center justify-center gap-2 p-3 rounded-2xl bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.06] transition-all"
                  >
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center text-sm font-bold text-white"
                      style={{
                        background: `linear-gradient(135deg, ${config.accentColor}66, ${config.accentColor}22)`,
                        border: `1px solid ${config.accentColor}55`,
                      }}
                    >
                      {devApp.name.slice(0, 1).toUpperCase()}
                    </div>
                    <span className="text-[11px] font-medium text-zinc-100 truncate max-w-full">
                      {devApp.name}
                    </span>
                  </button>
                ))}
              </div>
            ) : filteredApps.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-zinc-500 text-center py-8">
                {lang === 'ar'
                  ? 'لا توجد تطبيقات في المفضلة بعد. اضغط «ترتيب» لإضافة نجوم.'
                  : 'No favorite apps yet. Tap Edit to pin apps.'}
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2.5 h-full auto-rows-fr">
                {filteredApps.map((appItem, idx) => (
                  <div
                    key={appItem.id}
                    className="relative group rounded-2xl bg-white/[0.035] hover:bg-white/[0.085] border border-white/[0.06] transition-all flex items-center justify-center min-h-[104px]"
                  >
                    <button
                      type="button"
                      onClick={() => !editingApps && launchApp(appItem.webUrl, appItem.packageName)}
                      className={`w-full h-full flex flex-col items-center justify-center gap-2 focus-visible:outline-2 focus-visible:outline-blue-500 rounded-2xl ${
                        editingApps ? 'pt-8 pb-2.5 px-2' : 'p-3'
                      }`}
                    >
                      <AppIcon
                        iconKey={appItem.iconKey}
                        accent={appItem.accent}
                        shape={config.iconShape}
                        size="md"
                      />
                      <span className="text-[11px] font-medium text-zinc-100 truncate max-w-full">
                        {lang === 'ar' ? appItem.nameAr : appItem.name}
                      </span>
                    </button>

                    {appItem.favorite && !editingApps && (
                      <Star
                        size={11}
                        className="absolute top-2 start-2 fill-amber-400 text-amber-400 pointer-events-none"
                      />
                    )}

                    {editingApps && (
                      <div className="absolute inset-x-1.5 top-1.5 z-10 flex items-center justify-between gap-0.5 bg-black/80 rounded-lg p-0.5 backdrop-blur-sm border border-white/10">
                        <button
                          type="button"
                          onClick={() => toggleFavorite(appItem.id)}
                          aria-label={lang === 'ar' ? 'تفضيل' : 'Favorite'}
                          className="p-1 rounded hover:bg-white/10"
                        >
                          <Star
                            size={12}
                            className={appItem.favorite ? 'fill-amber-400 text-amber-400' : 'text-zinc-400'}
                          />
                        </button>
                        <div className="flex items-center">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveApp(appItem.id, -1)}
                            aria-label="Move up"
                            className="p-1 rounded hover:bg-white/10 disabled:opacity-30 text-zinc-300"
                          >
                            <ArrowUp size={11} />
                          </button>
                          <button
                            type="button"
                            disabled={idx === filteredApps.length - 1}
                            onClick={() => moveApp(appItem.id, 1)}
                            aria-label="Move down"
                            className="p-1 rounded hover:bg-white/10 disabled:opacity-30 text-zinc-300"
                          >
                            <ArrowDown size={11} />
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
      </div>

      {/* ==================== 3. ADHKAR AUTO-ROTATING RIBBON ==================== */}
      {config.widgets.adhkar && config.adhkar.enabled && activeAdhkar.length > 0 && (
        <div className="relative z-10 px-3 md:px-4 shrink-0">
          <div className="cockpit-bar rounded-2xl px-4 py-2 flex items-center justify-between gap-3 relative overflow-hidden">
            <div
              key={dhikrTick}
              className="absolute top-0 inset-x-0 h-[2px] opacity-60"
              style={{
                background: `linear-gradient(90deg, transparent, ${config.accentColor}, transparent)`,
              }}
            />
            <div className="flex-1 min-w-0 flex items-center gap-3">
              <span
                className="w-1.5 h-6 rounded-full shrink-0"
                style={{ backgroundColor: config.accentColor }}
              />
              <div className="min-w-0">
                <p
                  className="font-semibold leading-snug text-sm md:text-[15px] truncate sm:whitespace-normal"
                  style={{ color: config.adhkar.textColor || '#F1F3F6' }}
                >
                  {activeAdhkar.map((a) => (lang === 'ar' ? a.textAr : a.textEn)).join(' — ')}
                </p>
                <p className="text-[10px] text-zinc-400">
                  {lang === 'ar' ? activeAdhkar[0]?.sourceNote : activeAdhkar[0]?.sourceNoteEn}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => advanceAdhkar(false)}
                aria-label={lang === 'ar' ? 'الذكر التالي' : 'Next dhikr'}
                className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-zinc-200 transition-colors"
              >
                {lang === 'ar' ? <ArrowLeft size={14} /> : <ChevronRight size={14} />}
              </button>
              <button
                type="button"
                onClick={() => advanceAdhkar(true)}
                aria-label={lang === 'ar' ? 'إعادة ضبط الأذكار' : 'Reset adhkar'}
                className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-zinc-300 transition-colors"
              >
                <RotateCcw size={13} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 4. BOTTOM AUTOMOTIVE CONSOLE DOCK ==================== */}
      <footer className="relative z-10 px-3 md:px-4 py-2.5 shrink-0" dir="ltr">
        <div className="cockpit-bar rounded-2xl px-3.5 md:px-4 py-2 flex flex-wrap md:flex-nowrap items-center justify-between gap-3">
          {/* Music Player */}
          {config.widgets.music && (
            <div className="flex items-center gap-3 flex-1 min-w-[240px]">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                aria-label={lang === 'ar' ? 'إضافة ملف صوتي' : 'Add audio file'}
                className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors"
                style={{
                  backgroundColor: `${config.accentColor}26`,
                  color: config.accentColor,
                  border: `1px solid ${config.accentColor}44`,
                }}
              >
                {currentTrack ? <Music2 size={16} /> : <Upload size={15} />}
              </button>

              <div className="min-w-0 flex-1 max-w-[220px]" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
                <div className="text-xs font-semibold text-white truncate">
                  {currentTrack ? currentTrack.name : lang === 'ar' ? 'مشغل الصوت المحلي' : 'Local Audio Player'}
                </div>
                <div className="h-1 mt-1 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full transition-all duration-200"
                    style={{ width: `${progress}%`, backgroundColor: config.accentColor }}
                  />
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={tracks.length < 2}
                  onClick={() => setTrackIndex((i) => (i - 1 + tracks.length) % tracks.length)}
                  aria-label={lang === 'ar' ? 'السابق' : 'Previous'}
                  className="p-1.5 rounded-lg bg-white/[0.05] text-zinc-200 disabled:opacity-30 hover:bg-white/[0.12]"
                >
                  <SkipBack size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!currentTrack) {
                      fileInputRef.current?.click();
                      return;
                    }
                    setIsPlaying((p) => !p);
                  }}
                  aria-label={isPlaying ? (lang === 'ar' ? 'إيقاف مؤقت' : 'Pause') : (lang === 'ar' ? 'تشغيل' : 'Play')}
                  className="w-8 h-8 rounded-full flex items-center justify-center text-white transition-opacity hover:opacity-90"
                  style={{ backgroundColor: config.accentColor }}
                >
                  {isPlaying ? <Pause size={14} /> : <Play size={14} />}
                </button>
                <button
                  type="button"
                  disabled={tracks.length < 2}
                  onClick={() => setTrackIndex((i) => (i + 1) % tracks.length)}
                  aria-label={lang === 'ar' ? 'التالي' : 'Next'}
                  className="p-1.5 rounded-lg bg-white/[0.05] text-zinc-200 disabled:opacity-30 hover:bg-white/[0.12]"
                >
                  <SkipForward size={14} />
                </button>
                <label className="hidden sm:flex items-center gap-1.5 ml-2 text-zinc-400">
                  <Volume2 size={14} />
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={volume}
                    onChange={(e) => setVolume(Number(e.target.value))}
                    className="w-16 accent-blue-500"
                    aria-label={lang === 'ar' ? 'مستوى الصوت' : 'Volume'}
                  />
                </label>
              </div>
            </div>
          )}

          {/* System Shortcuts */}
          <div className="flex items-center gap-1.5 flex-wrap justify-end">
            <button
              type="button"
              onClick={openMapsNavigation}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-white transition-opacity hover:opacity-90"
              style={{ backgroundColor: config.accentColor }}
            >
              <Navigation size={13} />
              <span>{lang === 'ar' ? 'الخرائط' : 'Maps'}</span>
            </button>
            <button
              type="button"
              onClick={() => launchApp('https://www.waze.com/live-map', 'com.waze')}
              className="px-2.5 py-1.5 rounded-xl text-xs font-medium bg-white/[0.06] hover:bg-white/[0.12] text-zinc-200 transition-colors"
            >
              Waze
            </button>
            <button
              type="button"
              onClick={() => (onNavigateView ? onNavigateView('cars') : setCarModalOpen(true))}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-medium bg-white/[0.06] hover:bg-white/[0.12] text-zinc-200 transition-colors"
            >
              <CarFront size={13} />
              <span className="hidden sm:inline">{lang === 'ar' ? 'السيارات' : 'Cars'}</span>
            </button>
            {onNavigateView && (
              <>
                <button
                  type="button"
                  onClick={() => onNavigateView('themes')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-medium bg-white/[0.06] hover:bg-white/[0.12] text-zinc-200 transition-colors"
                >
                  <Palette size={13} />
                  <span className="hidden sm:inline">{lang === 'ar' ? 'الثيمات' : 'Themes'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateView('designer')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-medium bg-white/[0.06] hover:bg-white/[0.12] text-zinc-200 transition-colors"
                >
                  <Wrench size={13} />
                  <span className="hidden sm:inline">{lang === 'ar' ? 'المصمم' : 'Designer'}</span>
                </button>
              </>
            )}
          </div>
        </div>
      </footer>

      <TravelDuaModal
        open={duaOpen}
        onClose={() => setDuaOpen(false)}
        lang={lang}
        autoReadAloud={config.travelDua.autoReadAloud}
        accentColor={config.accentColor}
      />
      <QuickCarModal
        open={carModalOpen}
        onClose={() => setCarModalOpen(false)}
        lang={lang}
        accentColor={config.accentColor}
        current={config.carSelection}
        onSelect={(carSelection) => {
          onUpdateConfig?.((prev) => ({
            ...prev,
            carSelection,
            updatedAt: new Date().toISOString(),
          }));
        }}
      />
    </div>
  );
};
