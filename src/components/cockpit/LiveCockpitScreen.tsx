import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Battery,
  BookOpenCheck,
  ChevronRight,
  CloudSun,
  ExternalLink,
  Folder,
  Maximize2,
  Minimize2,
  Music2,
  Navigation,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Tv,
  Upload,
  Volume2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  DhikrEntry,
  DriveDesignConfig,
  WeatherData,
} from '../../types/driveos';
import {
  calculatePrayerTimes,
  getNextPrayer,
} from '../../utils/prayerTimes';
import {
  AdhkarQueueState,
  createInitialQueueState,
  filterAdhkarByCategory,
  pickDisplayBatch,
} from '../../utils/adhkarEngine';
import { SpeedometerGauge } from './SpeedometerGauge';
import { ClockDisplay } from './ClockDisplay';
import { AppIcon } from '../icons/AppIcon';
import { CarSilhouette } from '../icons/CarSilhouette';
import { TravelDuaModal } from './TravelDuaModal';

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
  compactPreview?: boolean;
}

const ADHKAR_QUEUE_STORAGE_KEY = 'driveos_adhkar_queue_v1';

interface LocalTrack {
  name: string;
  artist: string;
  url: string;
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
  compactPreview = false,
}) => {
  const lang = config.language;
  const [now, setNow] = useState(() => new Date());
  const [speedKmh, setSpeedKmh] = useState<number | null>(null);
  const [gpsAccuracy, setGpsAccuracy] = useState<number | null>(null);
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'active' | 'denied' | 'unavailable'>('idle');
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [batteryLevel, setBatteryLevel] = useState<number | null>(null);
  const [duaOpen, setDuaOpen] = useState(false);
  const [activeFolderId, setActiveFolderId] = useState<string | null>(null);
  const [showSplash, setShowSplash] = useState(fullscreenMode && config.splashEnabled);
  const [nativeInstalledApps, setNativeInstalledApps] = useState<Array<{ name: string; packageName: string }>>([]);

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
            (item): item is { name: string; packageName: string } =>
              Boolean(item && typeof item.name === 'string' && typeof item.packageName === 'string'),
          ),
        );
      }
    } catch {
      // ignore malformed bridge response
    }
  }, []);

  // Music player state (real local audio files only — zero fake songs)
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
    const initial = pickDisplayBatch(
      filteredPool,
      createInitialQueueState(),
      config.adhkar.displayCount,
      config.adhkar.orderMode,
    );
    return initial.entries;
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
    try {
      localStorage.setItem(ADHKAR_QUEUE_STORAGE_KEY, JSON.stringify(result.nextState));
    } catch {
      // ignore
    }
  };

  // Pick a fresh non-repeating dhikr on mount / config change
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

  // Splash dismissal
  useEffect(() => {
    if (!showSplash) return;
    const t = window.setTimeout(() => setShowSplash(false), 1200);
    return () => window.clearTimeout(t);
  }, [showSplash]);

  // Live 1s clock & prayer countdown tick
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

  // Real battery status when browser exposes Battery Status API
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

  // Real GPS speed watcher (only requested on explicit click or full-screen GPS permission)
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
        // coords.speed is meters/sec; null if device does not report speed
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

  // Audio playback controls
  const currentTrack = tracks[trackIndex] ?? null;
  const handleAudioUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    const added = files.map((file) => ({
      name: file.name.replace(/\.[^.]+$/, ''),
      artist: lang === 'ar' ? 'ملف صوتي محلي' : 'Local Audio File',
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
    if (currentTrack && isPlaying) {
      audio.play().catch(() => setIsPlaying(false));
    } else {
      audio.pause();
    }
  }, [currentTrack, isPlaying, volume]);

  // Prayer calculations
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

  // Visible apps & folders
  const visibleApps = config.apps.filter((a) => a.visible);
  const displayedApps = activeFolderId
    ? visibleApps.filter((a) => a.folderId === activeFolderId)
    : visibleApps;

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
      const launched = bridge.launchPackage(packageName);
      if (launched) return;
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
    const lat = config.prayer.latitude;
    const lon = config.prayer.longitude;
    launchApp(
      `https://www.google.com/maps/@${lat},${lon},13z`,
      'com.google.android.apps.maps',
    );
  };

  // Adhkar styling
  const adhkarFontClass =
    config.adhkar.fontSize === 'sm'
      ? 'text-xs'
      : config.adhkar.fontSize === 'lg'
        ? 'text-base md:text-lg'
        : config.adhkar.fontSize === 'xl'
          ? 'text-lg md:text-xl'
          : 'text-sm md:text-base';

  const adhkarBgClass =
    config.adhkar.bgStyle === 'solid'
      ? 'bg-[#101319] border border-white/10'
      : config.adhkar.bgStyle === 'transparent'
        ? 'bg-transparent'
        : config.adhkar.bgStyle === 'gradient'
          ? 'bg-gradient-to-l from-white/8 via-[#101319]/80 to-white/5 border border-white/10'
          : 'glass-subtle';

  const renderAdhkarBar = () => {
    if (!config.widgets.adhkar || !config.adhkar.enabled || activeAdhkar.length === 0) return null;
    return (
      <div className={`${adhkarBgClass} rounded-2xl px-4 py-2.5 flex items-center justify-between gap-4`}>
        <div className="space-y-1.5 flex-1 min-w-0">
          {activeAdhkar.map((item) => (
            <div key={item.id}>
              <p
                className={`${adhkarFontClass} font-medium leading-relaxed`}
                style={{ color: config.adhkar.textColor }}
              >
                {lang === 'ar' ? item.textAr : item.textEn}
              </p>
              <p className="text-[11px] text-zinc-400 mt-0.5">
                {lang === 'ar' ? item.sourceNote : item.sourceNoteEn}
                {item.repeatLabel ? ` · ${item.repeatLabel}` : ''}
              </p>
            </div>
          ))}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => advanceAdhkar(false)}
            aria-label={lang === 'ar' ? 'الذكر التالي' : 'Next Dhikr'}
            className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <ChevronRight size={16} className={lang === 'ar' ? 'rotate-180' : ''} />
          </button>
          <button
            type="button"
            onClick={() => advanceAdhkar(true)}
            aria-label={lang === 'ar' ? 'إعادة ضبط قائمة الأذكار' : 'Reset Adhkar queue'}
            className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <RotateCcw size={14} />
          </button>
        </div>
      </div>
    );
  };

  const renderPrayerWidget = () => {
    if (!config.widgets.prayerTimes || !config.prayer.enabled) return null;
    const sizeText =
      config.prayer.fontSize === 'sm'
        ? 'text-xs'
        : config.prayer.fontSize === 'lg'
          ? 'text-base'
          : 'text-sm';

    return (
      <div className="glass-subtle rounded-2xl p-3">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/8">
          <div className="flex items-center gap-2">
            <span className="text-xs text-zinc-400">
              {lang === 'ar' ? 'الصلاة القادمة:' : 'Next prayer:'}
            </span>
            <span className={`${sizeText} font-bold text-white`}>
              {lang === 'ar' ? nextPrayer.prayer.labelAr : nextPrayer.prayer.labelEn}
            </span>
            <span className="text-xs text-zinc-500">·</span>
            <span className="text-xs text-zinc-400">{config.prayer.manualCityName}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-zinc-400">
              {lang === 'ar' ? 'متبقي:' : 'In:'}
            </span>
            <span
              className="font-display-num text-base font-bold"
              style={{ color: config.accentColor }}
            >
              {nextPrayer.countdown}
            </span>
          </div>
        </div>

        {config.prayer.displayStyle !== 'compact' && (
          <div className="mt-2 grid grid-cols-3 sm:grid-cols-6 gap-2">
            {dailyPrayers.map((p) => {
              const isNext = p.key === nextPrayer.prayer.key;
              return (
                <div
                  key={p.key}
                  className={`rounded-xl px-2 py-1.5 text-center transition-colors ${
                    isNext
                      ? 'bg-white/10 border border-white/20'
                      : 'bg-white/[0.03] border border-transparent'
                  }`}
                >
                  <div className="text-[11px] text-zinc-400">
                    {lang === 'ar' ? p.labelAr : p.labelEn}
                  </div>
                  <div className="font-display-num text-xs font-semibold text-white mt-0.5">
                    {p.formatted24}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  if (showSplash) {
    return (
      <div
        className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#060709]"
        onClick={() => setShowSplash(false)}
      >
        <div
          className="text-4xl md:text-6xl font-bold tracking-[0.22em] text-white"
          style={{ fontFamily: 'Outfit, sans-serif' }}
        >
          {config.splashTitle || 'DRIVE OS'}
        </div>
        <div className="mt-3 text-sm text-zinc-400">{config.splashSubtitle}</div>
        <div className="mt-6 w-32 h-0.5 rounded-full overflow-hidden bg-white/10">
          <div
            className="h-full w-2/3 animate-pulse"
            style={{ backgroundColor: config.accentColor }}
          />
        </div>
      </div>
    );
  }

  return (
    <div
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      className={`${
        fullscreenMode ? 'min-h-screen w-full px-4 py-3 md:px-6 md:py-4' : compactPreview ? 'p-4 md:p-5 rounded-2xl' : 'p-4 md:p-5 rounded-2xl'
      } ${config.androidPrefs.tvRemoteMode ? 'tv-mode' : ''} relative overflow-hidden border border-white/10 flex flex-col gap-3`}
      style={{
        backgroundColor: '#07090D',
        backgroundImage: config.wallpaperUrl
          ? `linear-gradient(180deg, rgba(6,7,9,0.68) 0%, rgba(6,7,9,0.88) 100%), url("${config.wallpaperUrl}")`
          : `radial-gradient(circle at 18% 12%, ${config.accentColor}22, transparent 48%), radial-gradient(circle at 85% 90%, ${config.secondaryAccent}14, transparent 45%), #07090D`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
    >
      {/* Hidden audio element for real local audio files */}
      <audio
        ref={audioRef}
        src={currentTrack?.url}
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          if (el.duration > 0) setProgress((el.currentTime / el.duration) * 100);
        }}
        onEnded={() => {
          if (tracks.length > 1) setTrackIndex((idx) => (idx + 1) % tracks.length);
          else setIsPlaying(false);
        }}
      />
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*"
        multiple
        className="hidden"
        onChange={handleAudioUpload}
      />

      {/* Cockpit Top Status Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-2.5">
        <div className="flex items-center gap-3">
          {fullscreenMode && onExitFullscreen && (
            <button
              type="button"
              onClick={onExitFullscreen}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white/8 text-zinc-200 hover:bg-white/14 transition-colors"
            >
              <ArrowLeft size={14} className={lang === 'ar' ? 'rotate-180' : ''} />
              <span>{lang === 'ar' ? 'العودة للموقع' : 'Exit Cockpit'}</span>
            </button>
          )}
          <span className="font-semibold tracking-[0.14em] text-sm text-white" style={{ fontFamily: 'Outfit, sans-serif' }}>
            DRIVE OS
          </span>
          {config.widgets.carName && config.carSelection && (
            <>
              <span className="text-zinc-600">·</span>
              <span className="text-xs text-zinc-300">
                {config.carSelection.brandName} {config.carSelection.modelName} {config.carSelection.year}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-3 text-xs text-zinc-300">
          {config.travelDua.enabled && config.travelDua.showButtonOnHome && (
            <button
              type="button"
              onClick={() => setDuaOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium text-white transition-colors"
              style={{
                backgroundColor: `${config.accentColor}26`,
                border: `1px solid ${config.accentColor}55`,
              }}
            >
              <BookOpenCheck size={14} />
              <span>{lang === 'ar' ? 'دعاء السفر' : 'Travel Dua'}</span>
            </button>
          )}
          {config.widgets.connectivity && (
            <span className="inline-flex items-center gap-1 text-zinc-300">
              {isOnline ? <Wifi size={14} /> : <WifiOff size={14} className="text-amber-400" />}
              <span className="hidden sm:inline">
                {isOnline ? (lang === 'ar' ? 'متصل' : 'Online') : lang === 'ar' ? 'دون إنترنت' : 'Offline'}
              </span>
            </span>
          )}
          {config.widgets.battery && batteryLevel !== null && (
            <span className="inline-flex items-center gap-1 font-display-num text-zinc-300">
              <Battery size={14} />
              <span>{batteryLevel}%</span>
            </span>
          )}
          {onToggleTvMode && (
            <button
              type="button"
              onClick={onToggleTvMode}
              title={lang === 'ar' ? 'وضع ريموت Android TV' : 'Android TV Remote Mode'}
              aria-label={lang === 'ar' ? 'وضع ريموت Android TV' : 'Android TV Remote Mode'}
              className={`p-1.5 rounded-lg transition-colors ${
                config.androidPrefs.tvRemoteMode
                  ? 'bg-white/20 text-white'
                  : 'text-zinc-400 hover:text-white hover:bg-white/10'
              }`}
            >
              <Tv size={15} />
            </button>
          )}
          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label={lang === 'ar' ? 'إعدادات الشاشة' : 'Cockpit Settings'}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
            >
              <SlidersHorizontal size={15} />
            </button>
          )}
          {fullscreenMode && (
            <button
              type="button"
              onClick={() => {
                if (!document.fullscreenElement) {
                  document.documentElement.requestFullscreen?.().catch(() => {});
                } else {
                  document.exitFullscreen?.().catch(() => {});
                }
              }}
              aria-label={lang === 'ar' ? 'ملء الشاشة' : 'Toggle Fullscreen'}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
            >
              {document.fullscreenElement ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            </button>
          )}
        </div>
      </div>

      {/* Optional top Adhkar position */}
      {config.adhkar.position === 'top' && renderAdhkarBar()}

      {/* Main Dashboard Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch flex-1">
        {/* Left / Start Zone: Clock, Weather & Car */}
        <div className="lg:col-span-4 flex flex-col gap-3">
          {config.widgets.clock && (
            <div className="glass-subtle rounded-2xl p-3.5 md:p-4">
              <ClockDisplay
                now={now}
                style={config.clockStyle}
                size={config.widgetSizes.clock}
                showDate={config.widgets.date}
                showHijri={config.widgets.hijriDate}
                accentColor={config.accentColor}
                lang={lang}
              />
            </div>
          )}

          {config.widgets.weather && (
            <div className="glass-subtle rounded-2xl p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="p-2.5 rounded-xl bg-white/8 text-zinc-200">
                  <CloudSun size={22} />
                </span>
                <div>
                  <div className="flex items-baseline gap-2">
                    <span className="font-display-num text-2xl font-bold text-white">
                      {weather ? `${Math.round(weather.temperatureC)}°C` : '--'}
                    </span>
                    <span className="text-xs text-zinc-400">
                      {weather ? (lang === 'ar' ? weather.conditionAr : weather.conditionEn) : weatherLoading ? (lang === 'ar' ? 'جاري التحديث...' : 'Loading...') : (lang === 'ar' ? 'غير متاح' : 'Unavailable')}
                    </span>
                  </div>
                  <div className="text-[11px] text-zinc-400 mt-0.5">
                    {config.prayer.manualCityName}
                    {weather
                      ? ` · ${lang === 'ar' ? 'رطوبة' : 'Hum'} ${weather.humidityPct}% · ${weather.windKmh} km/h`
                      : ''}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onRefreshWeather}
                aria-label={lang === 'ar' ? 'تحديث الطقس' : 'Refresh weather'}
                className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
              >
                <RefreshCw size={15} className={weatherLoading ? 'animate-spin' : ''} />
              </button>
            </div>
          )}

          {config.widgets.carImage && config.carSelection && (
            <div className="glass-subtle rounded-2xl p-4 flex flex-col justify-between flex-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-zinc-300 font-medium">
                  {config.carSelection.brandName} · {config.carSelection.modelName}
                </span>
                <span className="inline-flex items-center gap-1.5 text-[11px] text-zinc-400">
                  <span
                    className="w-2.5 h-2.5 rounded-full border border-white/30"
                    style={{ backgroundColor: config.carSelection.colorHex }}
                  />
                  {config.carSelection.trim}
                </span>
              </div>
              {config.carSelection.showRepresentativeImage &&
              config.carSelection.representativeImageUrl ? (
                <div className="mt-2 relative rounded-xl overflow-hidden bg-[#0A0C10]">
                  <img
                    src={config.carSelection.representativeImageUrl}
                    alt={`${config.carSelection.brandName} ${config.carSelection.modelName}`}
                    className="w-full h-24 object-cover"
                    referrerPolicy="no-referrer"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-2.5 py-1.5 text-[10px] text-zinc-300">
                    {lang === 'ar' ? 'صورة تمثيلية للفئة' : 'Representative category view'}
                  </div>
                </div>
              ) : (
                <div className="mt-2 flex items-center justify-center">
                  <CarSilhouette
                    bodyType={config.carSelection.bodyType}
                    colorHex={config.carSelection.colorHex}
                    className="w-full h-28"
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Center Zone: Speedometer + Center Adhkar / Prayer */}
        <div className="lg:col-span-4 flex flex-col gap-4 justify-center">
          {config.widgets.speedometer && (
            <div className="flex flex-col items-center justify-center glass-subtle rounded-2xl p-4 flex-1">
              <SpeedometerGauge
                style={config.speedometerStyle}
                speedKmh={speedKmh}
                accuracyMeters={gpsAccuracy}
                gpsStatus={gpsStatus}
                accentColor={config.accentColor}
                secondaryAccent={config.secondaryAccent}
                size={config.widgetSizes.speedometer}
                lang={lang}
                onRequestGps={startGpsWatch}
              />
              <p className="mt-1 text-[10px] text-zinc-500 text-center">
                {lang === 'ar'
                  ? 'قراءة السرعة عبر GPS فقط وليست متصلة بـ OBD-II.'
                  : 'Speed derived from device GPS only (no OBD-II link).'}
              </p>
            </div>
          )}

          {config.adhkar.position === 'center' && renderAdhkarBar()}
        </div>

        {/* Right / End Zone: Music + Maps */}
        <div className="lg:col-span-4 flex flex-col gap-4">
          {config.widgets.music && (
            <div className="glass-subtle rounded-2xl p-4 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-11 h-11 rounded-xl inline-flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: `${config.accentColor}22`,
                      color: config.accentColor,
                    }}
                  >
                    <Music2 size={20} />
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white truncate">
                      {currentTrack
                        ? currentTrack.name
                        : lang === 'ar'
                          ? 'مشغل الصوت المحلي'
                          : 'Local Audio Player'}
                    </div>
                    <div className="text-xs text-zinc-400 truncate">
                      {currentTrack
                        ? currentTrack.artist
                        : lang === 'ar'
                          ? 'اختر ملفاً صوتياً للتشغيل'
                          : 'Choose a local audio file'}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  aria-label={lang === 'ar' ? 'إضافة ملف صوتي' : 'Add audio file'}
                  className="p-2 rounded-lg text-zinc-300 bg-white/8 hover:bg-white/14 transition-colors shrink-0"
                >
                  <Upload size={15} />
                </button>
              </div>

              <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full transition-all duration-200"
                  style={{ width: `${progress}%`, backgroundColor: config.accentColor }}
                />
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={tracks.length < 2}
                    onClick={() => setTrackIndex((i) => (i - 1 + tracks.length) % tracks.length)}
                    aria-label={lang === 'ar' ? 'السابق' : 'Previous track'}
                    className="p-2 rounded-lg text-zinc-300 hover:bg-white/10 disabled:opacity-35 transition-colors"
                  >
                    <SkipBack size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!currentTrack) fileInputRef.current?.click();
                      else setIsPlaying((p) => !p);
                    }}
                    aria-label={isPlaying ? (lang === 'ar' ? 'إيقاف مؤقت' : 'Pause') : lang === 'ar' ? 'تشغيل' : 'Play'}
                    className="p-2.5 rounded-xl text-white transition-colors"
                    style={{ backgroundColor: config.accentColor }}
                  >
                    {isPlaying ? <Pause size={16} /> : <Play size={16} />}
                  </button>
                  <button
                    type="button"
                    disabled={tracks.length < 2}
                    onClick={() => setTrackIndex((i) => (i + 1) % tracks.length)}
                    aria-label={lang === 'ar' ? 'التالي' : 'Next track'}
                    className="p-2 rounded-lg text-zinc-300 hover:bg-white/10 disabled:opacity-35 transition-colors"
                  >
                    <SkipForward size={16} />
                  </button>
                </div>

                <label className="flex items-center gap-1.5 text-zinc-400">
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

          {config.widgets.maps && (
            <div className="glass-subtle rounded-2xl p-4 flex flex-col justify-between gap-3 flex-1">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Navigation size={18} style={{ color: config.accentColor }} />
                  <span className="text-sm font-semibold text-white">
                    {lang === 'ar' ? 'الخرائط والملاحة' : 'Maps & Navigation'}
                  </span>
                </div>
                <span className="font-display-num text-[11px] text-zinc-400">
                  {config.prayer.latitude.toFixed(2)}, {config.prayer.longitude.toFixed(2)}
                </span>
              </div>
              <p className="text-xs text-zinc-400 leading-relaxed">
                {lang === 'ar'
                  ? 'افتح تطبيق الملاحة مباشرة بالاعتماد على موقعك الحالي دون بيانات مرورية مختلقة.'
                  : 'Launch real external navigation using your selected coordinates without fabricated traffic.'}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={openMapsNavigation}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold text-white transition-colors"
                  style={{ backgroundColor: config.accentColor }}
                >
                  <ExternalLink size={14} />
                  <span>{lang === 'ar' ? 'فتح خرائط Google' : 'Open Google Maps'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => launchApp('https://www.waze.com/live-map', 'com.waze')}
                  className="px-3 py-2.5 rounded-xl text-xs font-medium bg-white/8 text-zinc-200 hover:bg-white/14 transition-colors"
                >
                  Waze
                </button>
              </div>
            </div>
          )}

          {config.adhkar.position === 'side' && renderAdhkarBar()}
        </div>
      </div>

      {/* Prayer Times Strip */}
      {renderPrayerWidget()}

      {/* Bottom Adhkar Position */}
      {config.adhkar.position === 'bottom' && renderAdhkarBar()}

      {/* Apps Launcher Dock / Folder Bar */}
      {config.widgets.quickActions && (
        <div className="glass-subtle rounded-2xl px-3.5 py-2.5">
          {config.folders.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 mb-2 pb-1.5 border-b border-white/8">
              <button
                type="button"
                onClick={() => setActiveFolderId(null)}
                className={`px-3 py-1 text-xs font-medium rounded-lg transition-colors ${
                  activeFolderId === null
                    ? 'bg-white/15 text-white'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {lang === 'ar' ? 'كل التطبيقات' : 'All Apps'}
              </button>
              {config.folders.map((folder) => (
                <button
                  key={folder.id}
                  type="button"
                  onClick={() => setActiveFolderId(folder.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-lg transition-colors ${
                    activeFolderId === folder.id
                      ? 'bg-white/15 text-white'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <Folder size={13} />
                  <span>{lang === 'ar' ? folder.nameAr : folder.nameEn}</span>
                </button>
              ))}
              {nativeInstalledApps.length > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveFolderId('__device_apps__')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-lg transition-colors ${
                    activeFolderId === '__device_apps__'
                      ? 'bg-white/15 text-white'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <Folder size={13} />
                  <span>{lang === 'ar' ? `تطبيقات الجهاز (${nativeInstalledApps.length})` : `Device Apps (${nativeInstalledApps.length})`}</span>
                </button>
              )}
            </div>
          )}

          {activeFolderId === '__device_apps__' && nativeInstalledApps.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2 max-h-40 overflow-y-auto pr-1">
              {nativeInstalledApps.map((devApp) => (
                <button
                  key={devApp.packageName}
                  type="button"
                  onClick={() => launchApp(undefined, devApp.packageName)}
                  className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/[0.04] hover:bg-white/10 text-start transition-colors focus-visible:outline-2 focus-visible:outline-blue-500"
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: config.accentColor }}
                  />
                  <span className="text-[11px] font-medium text-zinc-100 truncate">
                    {devApp.name}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <div
              className={`grid ${
                config.menuLayout === 'grid-minimal'
                  ? 'grid-cols-3 sm:grid-cols-5 md:grid-cols-6'
                  : 'grid-cols-3 sm:grid-cols-5 md:grid-cols-9'
              } gap-2.5`}
            >
              {displayedApps.map((appItem) => (
                <button
                  key={appItem.id}
                  type="button"
                  onClick={() => launchApp(appItem.webUrl, appItem.packageName)}
                  className="flex flex-col items-center gap-1.5 p-2 rounded-xl hover:bg-white/8 transition-colors focus-visible:outline-2 focus-visible:outline-blue-500"
                >
                  <AppIcon
                    iconKey={appItem.iconKey}
                    accent={appItem.accent}
                    shape={config.iconShape}
                    size={compactPreview ? 'sm' : 'md'}
                  />
                  <span className="text-[11px] font-medium text-zinc-200 truncate max-w-full">
                    {lang === 'ar' ? appItem.nameAr : appItem.name}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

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
