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
  EyeOff,
  Grid2x2,
  MapPin,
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
import { persistGet, persistSet } from '../../utils/storage';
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
const LAST_DHIKR_STORAGE_KEY = 'driveos_last_dhikr_v1';

interface LocalTrack {
  name: string;
  artist: string;
  url: string;
}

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
  const is12h = config.clockFormat === '12h';
  const [now, setNow] = useState(() => new Date());
  const [speedKmh, setSpeedKmh] = useState<number | null>(null);
  const [gpsAccuracy, setGpsAccuracy] = useState<number | null>(null);
  const [gpsStatus, setGpsStatus] = useState<
    'idle' | 'searching' | 'active' | 'lost' | 'denied' | 'disabled' | 'unavailable'
  >('idle');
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

  // Load real installed apps WITH their real launcher icons when running inside Android APK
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
      // ignore malformed JSON from bridge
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

  // Persistent non-repeating Adhkar queue + last shown dhikr
  const filteredPool = useMemo(
    () => filterAdhkarByCategory(adhkarLibrary, config.adhkar.categoryFilter),
    [adhkarLibrary, config.adhkar.categoryFilter],
  );
  const [queueState, setQueueState] = useState<AdhkarQueueState>(() => {
    try {
      const raw = persistGet(ADHKAR_QUEUE_STORAGE_KEY);
      if (raw) return JSON.parse(raw) as AdhkarQueueState;
    } catch {
      // ignore
    }
    return createInitialQueueState();
  });
  const [activeAdhkar, setActiveAdhkar] = useState<DhikrEntry[]>(() => {
    try {
      const lastRaw = persistGet(LAST_DHIKR_STORAGE_KEY);
      if (lastRaw) {
        const parsed = JSON.parse(lastRaw) as DhikrEntry[];
        if (Array.isArray(parsed) && parsed.length > 0 && parsed[0]?.textAr) return parsed;
      }
    } catch {
      // ignore
    }
    if (filteredPool.length === 0) return [];
    return pickDisplayBatch(
      filteredPool,
      createInitialQueueState(),
      config.adhkar.displayCount,
      config.adhkar.orderMode,
    ).entries;
  });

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
    persistSet(ADHKAR_QUEUE_STORAGE_KEY, JSON.stringify(result.nextState));
    persistSet(LAST_DHIKR_STORAGE_KEY, JSON.stringify(result.entries));
  };

  useEffect(() => {
    if (activeAdhkar.length === 0 && filteredPool.length > 0) {
      advanceAdhkar(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config.adhkar.categoryFilter, config.adhkar.displayCount, config.adhkar.orderMode, adhkarLibrary.length]);

  useEffect(() => {
    if (!config.adhkar.enabled || !config.widgets.adhkar) return;
    const ms = Math.max(8, config.adhkar.intervalSeconds) * 1000;
    const id = window.setInterval(() => advanceAdhkar(false), ms);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config.adhkar.enabled, config.adhkar.intervalSeconds, config.widgets.adhkar, queueState, filteredPool]);

  // Brief splash dismissal
  useEffect(() => {
    if (!showSplash) return;
    const t = window.setTimeout(() => setShowSplash(false), 900);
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

  // Persistent Real GPS Speed Watcher (saves user preference + auto-restores on boot!)
  const watchIdRef = useRef<number | null>(null);
  const stopGpsWatch = (persistOff = false) => {
    if (watchIdRef.current !== null && 'geolocation' in navigator) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setSpeedKmh(null);
    setGpsAccuracy(null);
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
        setGpsAccuracy(pos.coords.accuracy ?? null);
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

  // Auto-restore GPS reading when user previously enabled GPS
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
    if (audioRef.current) audioRef.current.volume = volume;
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

  // Real astronomical prayer times (works 100% offline using saved city/GPS coords!)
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

  const openMapsNavigation = () => {
    launchApp(
      `https://www.google.com/maps/@${config.prayer.latitude},${config.prayer.longitude},13z`,
      'com.google.android.apps.maps',
    );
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

  // Format Clock honoring user's persistent 12h AM/PM vs 24h setting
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

  // Apps filtered
  const visibleApps = config.apps.filter((a) => a.visible);
  const filteredApps = appsTab === 'favorites' ? visibleApps.filter((a) => a.favorite) : visibleApps;

  // Dynamic isolated REAR-VIEW car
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
  const speedOnRight = config.splitLayout === 'speed-right';
  const scaleClass =
    config.uiScale === 'large'
      ? 'text-[106%]'
      : config.uiScale === 'compact'
        ? 'text-[95%]'
        : '';

  const prayerFontClass =
    config.prayer.fontSize === 'lg'
      ? 'text-3xl md:text-4xl'
      : config.prayer.fontSize === 'sm'
        ? 'text-xl md:text-2xl'
        : 'text-2xl md:text-3xl';

  const dhikrFontClass =
    config.adhkar.fontSize === 'xl'
      ? 'text-lg md:text-xl'
      : config.adhkar.fontSize === 'lg'
        ? 'text-base md:text-lg'
        : config.adhkar.fontSize === 'sm'
          ? 'text-xs md:text-sm'
          : 'text-sm md:text-[15.5px]';

  const gpsShortBadge =
    gpsStatus === 'active'
      ? { color: '#10B981', text: lang === 'ar' ? 'GPS يعمل' : 'GPS Active' }
      : gpsStatus === 'searching'
        ? { color: '#F59E0B', text: lang === 'ar' ? 'GPS بحث' : 'GPS Searching' }
        : gpsStatus === 'disabled'
          ? { color: '#EF4444', text: lang === 'ar' ? 'GPS مغلق بالنظام' : 'GPS Off (System)' }
          : gpsStatus === 'lost'
            ? { color: '#EF4444', text: lang === 'ar' ? 'انقطع GPS' : 'GPS Lost' }
            : gpsStatus === 'denied'
              ? { color: '#EF4444', text: lang === 'ar' ? 'GPS بلا إذن' : 'GPS Denied' }
              : { color: '#64748B', text: lang === 'ar' ? 'GPS متوقف' : 'GPS Off' };

  return (
    <div
      className={`relative cockpit-shell text-[#F1F3F6] select-none overflow-x-hidden ${scaleClass} ${
        fullscreenMode
          ? 'min-h-screen lg:h-screen w-full lg:overflow-hidden flex flex-col'
          : 'rounded-[28px] border border-white/10 overflow-hidden shadow-2xl flex flex-col'
      } ${isTvMode ? 'tv-mode' : ''} ${config.nightMode ? '' : 'brightness-110'}`}
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
    >
      {/* Hidden HTML5 Audio element */}
      <audio
        ref={audioRef}
        src={currentTrack?.url}
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          if (el.duration) setProgress((el.currentTime / el.duration) * 100);
        }}
        onEnded={() => {
          if (tracks.length > 1) setTrackIndex((i) => (i + 1) % tracks.length);
          else setIsPlaying(false);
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

      {/* Ambient Dark Carbon Studio Lighting */}
      {config.wallpaperUrl && (
        <div
          className="absolute inset-0 bg-cover bg-center opacity-20 pointer-events-none"
          style={{ backgroundImage: `url(${config.wallpaperUrl})` }}
        />
      )}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: `radial-gradient(ellipse 68% 58% at 50% 42%, ${config.accentColor}1E 0%, rgba(4,5,8,0.9) 62%, #020305 100%)`,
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

      {/* ==================== 1. COMPACT TOP STATUS BAR ==================== */}
      <header className="relative z-10 px-3 md:px-4 pt-2 shrink-0" dir="ltr">
        <div className="cockpit-bar rounded-2xl px-3.5 md:px-4 py-1.5 flex flex-wrap lg:flex-nowrap items-center justify-between gap-3">
          {/* Brand + Connection + GPS Badge */}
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

            <span className="hidden sm:inline-block h-4 w-[1px] bg-white/15" />

            <button
              type="button"
              onClick={handleGpsButtonClick}
              className="hidden sm:inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] text-[11px] font-medium text-zinc-200 transition-colors"
              dir={lang === 'ar' ? 'rtl' : 'ltr'}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: gpsShortBadge.color }}
              />
              <span>{gpsShortBadge.text}</span>
            </button>

            <span className="hidden md:inline-flex items-center gap-1 text-[11px] text-zinc-300">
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
                    ? 'بدون إنترنت'
                    : 'Offline'}
              </span>
            </span>

            {batteryLevel !== null && (
              <span className="hidden xl:inline-flex items-center gap-1 font-display-num text-[11px] text-zinc-300">
                <Battery size={13} className="text-zinc-400" />
                {batteryLevel}%
              </span>
            )}
          </div>

          {/* Center Mini Clock & Dates */}
          {config.widgets.clock && (
            <div className="hidden lg:flex items-center gap-5 shrink-0" dir="ltr">
              <div className="font-display-num text-xl font-bold text-white leading-none flex items-baseline gap-1.5 pe-1">
                <span>
                  {displayHour}
                  <span style={{ color: config.accentColor }}>:</span>
                  {displayMin}
                </span>
                {amPmLabel && (
                  <span className="text-xs font-semibold" style={{ color: config.accentColor }}>
                    {amPmLabel}
                  </span>
                )}
              </div>
              {(config.widgets.hijriDate || config.widgets.date) && (
                <div
                  className="text-[11px] text-zinc-300 border-l border-white/15 pl-4 whitespace-nowrap"
                  dir={lang === 'ar' ? 'rtl' : 'ltr'}
                >
                  {config.widgets.hijriDate ? hijriStr : ''}
                  {config.widgets.hijriDate && config.widgets.date ? '  ·  ' : ''}
                  {config.widgets.date ? gregStr : ''}
                </div>
              )}
            </div>
          )}

          {/* Actions: Travel Dua, TV Remote, Settings, Portal */}
          <div className="flex items-center gap-1.5 shrink-0">
            {config.travelDua.enabled && config.travelDua.showButtonOnHome && (
              <button
                type="button"
                onClick={() => setDuaOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-white border transition-opacity hover:opacity-95"
                style={{
                  backgroundColor: `${config.accentColor}2A`,
                  borderColor: `${config.accentColor}66`,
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
                title={lang === 'ar' ? 'وضع ريموت TV' : 'TV Remote Mode'}
                aria-label={lang === 'ar' ? 'وضع ريموت TV' : 'TV Remote Mode'}
                className={`p-2 rounded-xl transition-colors ${
                  isTvMode ? 'bg-blue-500/25 text-blue-200 border border-blue-400/40' : 'bg-white/[0.06] text-zinc-300 hover:bg-white/[0.12]'
                }`}
              >
                <Tv size={15} />
              </button>
            )}
            {onOpenSettings && (
              <button
                type="button"
                onClick={onOpenSettings}
                title={lang === 'ar' ? 'الإعدادات' : 'Settings'}
                aria-label={lang === 'ar' ? 'الإعدادات' : 'Settings'}
                className="p-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-zinc-200 transition-colors"
              >
                <SlidersHorizontal size={15} />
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

      {/* ==================== 2. UNIFIED LEFT / RIGHT SPLIT COCKPIT ==================== */}
      <div
        dir="ltr"
        className={`relative z-10 flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-3 px-3 md:px-4 py-2.5 ${
          compactPreview ? 'min-h-[470px]' : ''
        }`}
      >
        {/* ========== LEFT SIDE: SPEEDOMETER + CLOCK/WEATHER + BIG PRAYER ========== */}
        <section
          aria-label="Speed, clock, weather and prayer"
          className={`lg:col-span-5 flex flex-col gap-2.5 min-h-0 ${
            speedOnRight ? 'lg:order-2' : 'lg:order-1'
          }`}
        >
          {/* Large Speedometer Pod */}
          <div className="cockpit-pod rounded-3xl px-4 py-3 flex-1 min-h-[210px] flex flex-col items-center justify-between relative overflow-hidden">
            <div
              className="absolute -bottom-14 -left-14 w-52 h-52 rounded-full blur-3xl opacity-30 pointer-events-none"
              style={{ backgroundColor: config.accentColor }}
            />
            <div className="w-full flex items-center justify-between text-xs font-medium text-zinc-300" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
              <span className="inline-flex items-center gap-1.5">
                <Compass size={14} style={{ color: config.accentColor }} />
                <span>{lang === 'ar' ? 'عداد السرعة المباشر' : 'LIVE SPEEDOMETER'}</span>
              </span>
              <span
                className="inline-flex items-center gap-1.5 text-[11px] font-semibold"
                style={{ color: gpsShortBadge.color }}
              >
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: gpsShortBadge.color }} />
                {gpsShortBadge.text}
              </span>
            </div>

            <div className="flex-1 flex items-center justify-center w-full">
              {config.widgets.speedometer ? (
                <SpeedometerGauge
                  style={config.speedometerStyle}
                  speedKmh={speedKmh}
                  accuracyMeters={gpsAccuracy}
                  gpsStatus={gpsStatus}
                  accentColor={config.accentColor}
                  secondaryAccent={config.secondaryAccent}
                  size={fullscreenMode ? 'lg' : 'md'}
                  lang={lang}
                  onRequestGps={handleGpsButtonClick}
                />
              ) : (
                <span className="text-sm text-zinc-500">
                  {lang === 'ar' ? 'العداد مخفي من الإعدادات' : 'Speedometer hidden'}
                </span>
              )}
            </div>

            <div className="w-full flex items-center justify-between pt-2 border-t border-white/[0.08] text-[11px] text-zinc-400" dir="ltr">
              <span className="font-display-num inline-flex items-center gap-1">
                <MapPin size={11} style={{ color: config.accentColor }} />
                {config.prayer.latitude.toFixed(2)}°N, {config.prayer.longitude.toFixed(2)}°E
              </span>
              <span dir={lang === 'ar' ? 'rtl' : 'ltr'}>
                {gpsStatus === 'disabled'
                  ? lang === 'ar'
                    ? 'افتح إعدادات الموقع في الجهاز'
                    : 'Open device Location'
                  : config.gpsEnabled
                    ? lang === 'ar'
                      ? 'GPS محفوظ تلقائياً'
                      : 'GPS auto-saved'
                    : lang === 'ar'
                      ? 'اضغط للتفعيل وحفظ الحالة'
                      : 'Tap to enable & save'}
              </span>
            </div>
          </div>

          {/* Clock + Weather Duo Row */}
          <div className="grid grid-cols-12 gap-2.5 shrink-0" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
            {/* Big Clock Card */}
            {config.widgets.clock && (
              <div className="col-span-7 cockpit-pod rounded-2xl px-4 py-2.5 flex flex-col justify-center">
                <div className="flex items-baseline gap-1.5 font-display-num leading-none" dir="ltr">
                  <span className="text-3xl md:text-4xl font-bold text-white tracking-tight">
                    {displayHour}
                    <span style={{ color: config.accentColor }}>:</span>
                    {displayMin}
                  </span>
                  <span className="text-sm font-medium text-zinc-400">{displaySec}</span>
                  {amPmLabel && (
                    <span className="text-sm font-bold ms-1" style={{ color: config.accentColor }}>
                      {amPmLabel}
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-zinc-300 mt-1 truncate">
                  {config.widgets.hijriDate && <span className="font-semibold text-zinc-100">{hijriStr}</span>}
                  {config.widgets.hijriDate && config.widgets.date ? ' · ' : ''}
                  {config.widgets.date && <span className="text-zinc-400">{gregStr}</span>}
                </div>
              </div>
            )}

            {/* Weather Card (shows cached reading offline clearly!) */}
            {config.widgets.weather && (
              <button
                type="button"
                onClick={onRefreshWeather}
                className={`${config.widgets.clock ? 'col-span-5' : 'col-span-12'} cockpit-pod rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2 hover:bg-white/[0.06] transition-colors text-start`}
              >
                <div className="min-w-0">
                  <div className="flex items-baseline gap-1.5">
                    <span className="font-display-num text-2xl md:text-3xl font-bold text-white leading-none">
                      {weather ? `${Math.round(weather.temperatureC)}°` : '—'}
                    </span>
                    <span className="text-[11px] text-zinc-300 truncate">
                      {config.prayer.manualCityName}
                    </span>
                  </div>
                  <div className="text-[10.5px] text-zinc-400 mt-1 truncate">
                    {weatherLoading
                      ? lang === 'ar'
                        ? 'جاري التحديث...'
                        : 'Updating...'
                      : weather
                        ? `${lang === 'ar' ? weather.conditionAr : weather.conditionEn}${
                            weather.isFallback ? (lang === 'ar' ? ' (محفوظ)' : ' (cached)') : ''
                          }`
                        : lang === 'ar'
                          ? 'غير متصل'
                          : 'Offline'}
                  </div>
                </div>
                <div className="flex flex-col items-center gap-1 shrink-0">
                  <CloudSun size={22} style={{ color: config.accentColor }} />
                  <RefreshCw size={10} className={`text-zinc-500 ${weatherLoading ? 'animate-spin' : ''}`} />
                </div>
              </button>
            )}
          </div>

          {/* BIG Prominent Prayer Times & Countdown Card */}
          {config.widgets.prayerTimes && config.prayer.enabled && (
            <div className="cockpit-pod rounded-3xl p-3.5 space-y-2.5 shrink-0" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[11px] font-medium text-zinc-400">
                    {lang === 'ar' ? 'الصلاة القادمة' : 'Next Prayer'} · {config.prayer.manualCityName}
                    {!isOnline && (
                      <span className="text-amber-300 ms-1.5">
                        ({lang === 'ar' ? 'حساب محلي' : 'offline'})
                      </span>
                    )}
                  </div>
                  <div className={`${prayerFontClass} font-extrabold text-white leading-tight mt-0.5`}>
                    {lang === 'ar' ? nextPrayer.prayer.labelAr : nextPrayer.prayer.labelEn}
                  </div>
                </div>

                <div className="text-end shrink-0">
                  <div className="text-[11px] font-medium text-zinc-400">
                    {lang === 'ar' ? 'الوقت المتبقي' : 'Remaining'}
                  </div>
                  <div
                    className={`${prayerFontClass} font-display-num font-extrabold leading-tight`}
                    dir="ltr"
                    style={{
                      color: config.accentColor,
                      textShadow: `0 0 22px ${config.accentColor}55`,
                    }}
                  >
                    {nextPrayer.countdown}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-6 gap-1.5">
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
                      className={`rounded-xl py-1.5 px-1 text-center transition-all ${
                        isNext ? 'border text-white' : 'bg-white/[0.035] border border-transparent text-zinc-200'
                      }`}
                      style={
                        isNext
                          ? {
                              backgroundColor: `${config.accentColor}2A`,
                              borderColor: `${config.accentColor}99`,
                              boxShadow: `0 0 18px -6px ${config.accentColor}`,
                            }
                          : undefined
                      }
                    >
                      <div className="text-[11px] font-semibold opacity-90 leading-tight">
                        {lang === 'ar' ? p.labelAr : p.labelEn}
                      </div>
                      <div className="font-display-num text-xs font-bold mt-0.5 whitespace-nowrap">
                        {formattedTime.replace(/\s*(ص|م|AM|PM)/, '')}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* ========== RIGHT SIDE: REAR-VIEW CAR + INTEGRATED DHIKR + REAL APPS + MUSIC ========== */}
        <section
          aria-label="Vehicle, adhkar, apps and media"
          className={`lg:col-span-7 flex flex-col gap-2.5 min-h-0 ${
            speedOnRight ? 'lg:order-1' : 'lg:order-2'
          }`}
        >
          {/* Top Half: Pure Floating Rear-View Car + Integrated Daily Dhikr */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 flex-1 min-h-0" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
            {/* Isolated Rear-View Car Stage (ZERO background scenery!) */}
            <div className="md:col-span-7 bg-black border border-white/10 rounded-3xl relative overflow-hidden min-h-[210px] flex flex-col justify-between p-3">
              {/* Crisp bottom-edge accent hairline only (zero glow box behind the car JPEG) */}
              <div
                className="absolute inset-x-10 bottom-0 h-[2px] opacity-85 pointer-events-none"
                style={{
                  background: `linear-gradient(90deg, transparent 0%, ${config.accentColor} 50%, transparent 100%)`,
                  boxShadow: `0 0 18px ${config.accentColor}`,
                }}
              />

              {/* Car identity & switcher */}
              <div className="relative z-10 flex items-start justify-between gap-2 shrink-0">
                <div dir="ltr" className={lang === 'ar' ? 'text-right' : 'text-left'}>
                  <div className={`flex items-center gap-1.5 ${lang === 'ar' ? 'justify-end' : 'justify-start'}`}>
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-white/40 shrink-0"
                      style={{ backgroundColor: carColorHex }}
                    />
                    <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-300">
                      {carBrandName}
                    </span>
                  </div>
                  <h1
                    className="text-xl md:text-2xl font-bold text-white leading-tight"
                    style={{ fontFamily: 'Outfit, sans-serif' }}
                  >
                    {carModelName}
                  </h1>
                  <div className="text-[11px] text-zinc-400">
                    {carYear} · {carTrim}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setCarModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/15 text-xs font-medium text-white transition-colors shrink-0"
                >
                  <CarFront size={14} style={{ color: config.accentColor }} />
                  <span>{lang === 'ar' ? 'تغيير السيارة' : 'Change Car'}</span>
                </button>
              </div>

              {/* Centered Rear View Car (seamlessly masked onto pure black void) */}
              {config.widgets.carImage && (
                <div className="relative z-10 flex-1 flex items-center justify-center my-0.5 min-h-[116px] max-h-[380px] overflow-hidden">
                  {usePhoto ? (
                    <img
                      src={heroImageUrl}
                      alt={`${carBrandName} ${carModelName} rear view`}
                      className="max-h-full max-w-[94%] object-contain select-none"
                      style={{
                        maskImage: 'radial-gradient(ellipse 78% 78% at 50% 52%, black 58%, transparent 98%)',
                        WebkitMaskImage: 'radial-gradient(ellipse 78% 78% at 50% 52%, black 58%, transparent 98%)',
                      }}
                    />
                  ) : (
                    <CarSilhouette
                      bodyType={carBodyType}
                      colorHex={carColorHex}
                      className="w-full max-w-[330px] h-full"
                    />
                  )}
                </div>
              )}

              <div className="relative z-10 flex items-center justify-between text-[10px] text-zinc-400 shrink-0">
                <span>{carColorName}</span>
                <span>
                  {usePhoto
                    ? lang === 'ar'
                      ? 'منظور خلفي تمثيلي للفئة'
                      : 'Rear view category render'
                    : lang === 'ar'
                      ? 'مجسم خلفي بلون السيارة'
                      : 'Paint-matched rear view'}
                </span>
              </div>
            </div>

            {/* INTEGRATED Daily Dhikr Card (right inside main dashboard, NOT bottom strip!) */}
            {config.widgets.adhkar && config.adhkar.enabled && (
              <div className="md:col-span-5 cockpit-pod rounded-3xl p-3.5 flex flex-col justify-between gap-2 min-h-[210px] overflow-hidden">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-1.5 h-5 rounded-full"
                      style={{ backgroundColor: config.accentColor }}
                    />
                    <span className="text-xs font-bold text-zinc-200">
                      {lang === 'ar' ? 'الذكر اليومي' : 'Daily Dhikr'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => advanceAdhkar(false)}
                      aria-label={lang === 'ar' ? 'الذكر التالي' : 'Next dhikr'}
                      className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] text-zinc-200 transition-colors"
                    >
                      {lang === 'ar' ? <ArrowLeft size={14} /> : <ChevronRight size={14} />}
                    </button>
                    <button
                      type="button"
                      onClick={() => advanceAdhkar(true)}
                      aria-label={lang === 'ar' ? 'إعادة ضبط' : 'Reset adhkar'}
                      className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] text-zinc-300 transition-colors"
                    >
                      <RotateCcw size={13} />
                    </button>
                  </div>
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto flex items-start md:items-center pe-1">
                  <p
                    className={`${dhikrFontClass} font-bold leading-snug`}
                    style={{ color: config.adhkar.textColor || '#F1F3F6' }}
                  >
                    {activeAdhkar.length > 0
                      ? activeAdhkar.map((a) => (lang === 'ar' ? a.textAr : a.textEn)).join(' — ')
                      : lang === 'ar'
                        ? 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، سُبْحَانَ اللَّهِ الْعَظِيمِ'
                        : 'SubhanAllah wa bihamdihi'}
                  </p>
                </div>

                <div className="text-[11px] text-zinc-400 border-t border-white/[0.08] pt-1.5 truncate shrink-0">
                  {activeAdhkar[0]
                    ? lang === 'ar'
                      ? activeAdhkar[0].sourceNote
                      : activeAdhkar[0].sourceNoteEn
                    : ''}
                </div>
              </div>
            )}
          </div>

          {/* Middle Section: Real-Logo Apps & Shortcuts Grid */}
          <div
            className="cockpit-pod rounded-3xl p-3 shrink-0 flex flex-col gap-2"
            dir={lang === 'ar' ? 'rtl' : 'ltr'}
          >
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-white/[0.08] shrink-0">
              <div className="flex items-center gap-1 bg-white/[0.05] p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setAppsTab('all')}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                    appsTab === 'all' ? 'bg-white/18 text-white' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {lang === 'ar' ? 'التطبيقات' : 'Apps'}
                </button>
                <button
                  type="button"
                  onClick={() => setAppsTab('favorites')}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1 ${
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
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                      appsTab === 'device' ? 'bg-white/18 text-white' : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {lang === 'ar'
                      ? `المثبتة (${nativeInstalledApps.length})`
                      : `Installed (${nativeInstalledApps.length})`}
                  </button>
                )}
              </div>

              {appsTab !== 'device' && onUpdateConfig && (
                <button
                  type="button"
                  onClick={() => setEditingApps((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                    editingApps
                      ? 'bg-blue-500/25 text-blue-200 border border-blue-400/40'
                      : 'bg-white/[0.06] text-zinc-200 hover:bg-white/[0.12]'
                  }`}
                >
                  <Grid2x2 size={13} />
                  <span>{editingApps ? (lang === 'ar' ? 'تم' : 'Done') : (lang === 'ar' ? 'ترتيب وإخفاء' : 'Edit')}</span>
                </button>
              )}
            </div>

            <div className="pe-0.5">
              {appsTab === 'device' && nativeInstalledApps.length > 0 ? (
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2 max-h-[260px] overflow-y-auto pe-1">
                  {nativeInstalledApps.map((devApp) => (
                    <button
                      key={devApp.packageName}
                      type="button"
                      onClick={() => launchApp(undefined, devApp.packageName)}
                      className="flex flex-col items-center justify-center gap-1.5 p-2 rounded-2xl bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.06] transition-all min-h-[74px]"
                    >
                      <AppIcon
                        iconKey="chrome"
                        accent={config.accentColor}
                        shape={config.iconShape}
                        size="md"
                        iconDataUrl={devApp.iconDataUrl}
                        label={devApp.name}
                      />
                      <span className="text-[11px] font-semibold text-zinc-100 truncate max-w-full">
                        {devApp.name}
                      </span>
                    </button>
                  ))}
                </div>
              ) : filteredApps.length === 0 ? (
                <div className="h-full flex items-center justify-center text-xs text-zinc-500 py-6">
                  {lang === 'ar'
                    ? 'لا توجد تطبيقات في هذه القائمة. يمكنك إظهارها من الإعدادات.'
                    : 'No apps here. Unhide apps in Settings.'}
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2">
                  {filteredApps.map((appItem, idx) => (
                    <div
                      key={appItem.id}
                      className="relative group rounded-2xl bg-white/[0.035] hover:bg-white/[0.09] border border-white/[0.07] transition-all flex items-center justify-center min-h-[68px]"
                    >
                      <button
                        type="button"
                        onClick={() => !editingApps && launchApp(appItem.webUrl, appItem.packageName)}
                        className={`w-full h-full flex flex-col items-center justify-center gap-1 rounded-2xl focus-visible:outline-2 focus-visible:outline-blue-500 ${
                          editingApps ? 'pt-7 pb-1 px-1.5' : 'px-2 py-1.5'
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
                        <span className="text-xs font-semibold text-zinc-100 truncate max-w-full">
                          {lang === 'ar' ? appItem.nameAr : appItem.name}
                        </span>
                      </button>

                      {appItem.favorite && !editingApps && (
                        <Star
                          size={12}
                          className="absolute top-2 start-2 fill-amber-400 text-amber-400 pointer-events-none"
                        />
                      )}

                      {editingApps && (
                        <div className="absolute inset-x-1 top-1 z-10 flex items-center justify-between bg-black/85 rounded-lg p-0.5 border border-white/10">
                          <button
                            type="button"
                            onClick={() => toggleFavorite(appItem.id)}
                            aria-label={lang === 'ar' ? 'تفضيل' : 'Favorite'}
                            className="p-1 rounded hover:bg-white/15"
                          >
                            <Star
                              size={11}
                              className={appItem.favorite ? 'fill-amber-400 text-amber-400' : 'text-zinc-400'}
                            />
                          </button>
                          <div className="flex items-center">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => moveApp(appItem.id, -1)}
                              aria-label="Move up"
                              className="p-0.5 rounded hover:bg-white/15 disabled:opacity-30 text-zinc-200"
                            >
                              <ArrowUp size={11} />
                            </button>
                            <button
                              type="button"
                              disabled={idx === filteredApps.length - 1}
                              onClick={() => moveApp(appItem.id, 1)}
                              aria-label="Move down"
                              className="p-0.5 rounded hover:bg-white/15 disabled:opacity-30 text-zinc-200"
                            >
                              <ArrowDown size={11} />
                            </button>
                            <button
                              type="button"
                              onClick={() => hideApp(appItem.id)}
                              aria-label={lang === 'ar' ? 'إخفاء' : 'Hide'}
                              className="p-0.5 rounded hover:bg-rose-500/30 text-rose-300"
                            >
                              <EyeOff size={11} />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Bottom Right: Compact Music Player + Quick Shortcuts */}
          <div className="cockpit-bar rounded-2xl px-3.5 py-2 flex flex-wrap md:flex-nowrap items-center justify-between gap-3 shrink-0" dir="ltr">
            {config.widgets.music && (
              <div className="flex items-center gap-2.5 flex-1 min-w-[210px]">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  aria-label={lang === 'ar' ? 'إضافة ملف صوتي' : 'Add audio'}
                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: `${config.accentColor}26`,
                    color: config.accentColor,
                    border: `1px solid ${config.accentColor}44`,
                  }}
                >
                  {currentTrack ? <Music2 size={16} /> : <Upload size={15} />}
                </button>
                <div className="min-w-0 flex-1 max-w-[180px]" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
                  <div className="text-xs font-semibold text-white truncate">
                    {currentTrack ? currentTrack.name : lang === 'ar' ? 'مشغل الموسيقى' : 'Music Player'}
                  </div>
                  <div className="h-1 mt-1 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full transition-all duration-200"
                      style={{ width: `${progress}%`, backgroundColor: config.accentColor }}
                    />
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={tracks.length < 2}
                    onClick={() => setTrackIndex((i) => (i - 1 + tracks.length) % tracks.length)}
                    aria-label="Previous"
                    className="p-1.5 rounded-lg bg-white/[0.06] text-zinc-200 disabled:opacity-30"
                  >
                    <SkipBack size={13} />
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
                    aria-label={isPlaying ? 'Pause' : 'Play'}
                    className="w-8 h-8 rounded-full flex items-center justify-center text-white"
                    style={{ backgroundColor: config.accentColor }}
                  >
                    {isPlaying ? <Pause size={13} /> : <Play size={13} />}
                  </button>
                  <button
                    type="button"
                    disabled={tracks.length < 2}
                    onClick={() => setTrackIndex((i) => (i + 1) % tracks.length)}
                    aria-label="Next"
                    className="p-1.5 rounded-lg bg-white/[0.06] text-zinc-200 disabled:opacity-30"
                  >
                    <SkipForward size={13} />
                  </button>
                  <label className="hidden sm:flex items-center gap-1 ml-1 text-zinc-400">
                    <Volume2 size={13} />
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={volume}
                      onChange={(e) => setVolume(Number(e.target.value))}
                      className="w-14 accent-blue-500"
                      aria-label="Volume"
                    />
                  </label>
                </div>
              </div>
            )}

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={openMapsNavigation}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-white"
                style={{ backgroundColor: config.accentColor }}
              >
                <Navigation size={13} />
                <span>{lang === 'ar' ? 'الخرائط' : 'Maps'}</span>
              </button>
              {onNavigateView && (
                <>
                  <button
                    type="button"
                    onClick={() => onNavigateView('cars')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-medium bg-white/[0.07] hover:bg-white/[0.14] text-zinc-100"
                  >
                    <CarFront size={13} />
                    <span className="hidden sm:inline">{lang === 'ar' ? 'السيارات' : 'Cars'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigateView('themes')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-medium bg-white/[0.07] hover:bg-white/[0.14] text-zinc-100"
                  >
                    <Palette size={13} />
                    <span className="hidden sm:inline">{lang === 'ar' ? 'الثيمات' : 'Themes'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigateView('designer')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-medium bg-white/[0.07] hover:bg-white/[0.14] text-zinc-100"
                  >
                    <Wrench size={13} />
                    <span className="hidden sm:inline">{lang === 'ar' ? 'المصمم' : 'Designer'}</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </section>
      </div>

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
