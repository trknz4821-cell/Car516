import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Menu, Play, X } from 'lucide-react';
import {
  AppView,
  CityOption,
  DhikrEntry,
  DriveDesignConfig,
  ThemePreset,
  WeatherData,
} from './types/driveos';
import { DEFAULT_APK_RELEASE, DEFAULT_DESIGN_CONFIG, DEFAULT_REAR_CAMERA_SETTINGS } from './data/defaults';
import { THEME_PRESETS } from './data/themes';
import { INITIAL_ADHKAR_LIBRARY } from './data/adhkar';
import {
  flushPendingPersists,
  persistGet,
  persistRemove,
  persistSet,
  persistSetDebounced,
} from './utils/storage';
import { buildWeatherFromOpenMeteo } from './utils/weatherLogic';
import { LivePrayerTimings, PrayerNameKey } from './utils/prayerTimes';
import { GpsFix } from './utils/gpsEngine';
import {
  applyAutoNightTint,
  applyThemeToDocument,
  CustomColorTheme,
  DEFAULT_CUSTOM_THEME,
  hydrateCustomColorTheme,
  hydrateSavedThemes,
  SavedCustomTheme,
} from './utils/colorTheme';
import {
  DEFAULT_SMART_PREFS,
  hydrateSmartPrefs,
  isNightTimeHour,
  loadLastView,
  resolveEffectivePerformanceTier,
  saveLastView,
  STORAGE_ADHKAR_LAST_INDEX,
  STORAGE_LAST_VIEW,
} from './utils/smartPrefs';
import { useGpsLocation } from './hooks/useGpsLocation';
import { useRearCamera } from './hooks/useRearCamera';
import { useVehicleAccount } from './hooks/useVehicleAccount';
import { hydrateRearCameraSettings } from './utils/rearCameraEngine';
import { HomeView } from './components/views/HomeView';
import { CarsView } from './components/views/CarsView';
import { ThemesView } from './components/views/ThemesView';
import { DesignerView } from './components/views/DesignerView';
import { LiveCockpitScreen } from './components/cockpit/LiveCockpitScreen';
import { VideoLibraryView } from './components/cockpit/VideoLibraryView';
import { QuranPlayerModal } from './components/cockpit/QuranPlayerModal';
import { GlobalAudioMiniBar } from './components/cockpit/GlobalAudioMiniBar';
import { DownloadAndGuideView } from './components/views/DownloadAndGuideView';
import { SettingsView } from './components/views/SettingsView';
import { RearCameraSettingsView } from './components/views/RearCameraSettingsView';
import { VehicleLinkView } from './components/views/VehicleLinkView';
import { MobileControlView } from './components/views/MobileControlView';
import { AccountView } from './components/views/AccountView';
import { AdminView } from './components/views/AdminView';

const STORAGE_ACTIVE_CONFIG = 'driveos_active_config_v1';
const STORAGE_SAVED_DESIGNS = 'driveos_saved_designs_v1';
const STORAGE_FAVORITE_THEMES = 'driveos_favorite_themes_v1';
const STORAGE_CUSTOM_THEMES = 'driveos_custom_themes_v1';
const STORAGE_CUSTOM_ADHKAR = 'driveos_custom_adhkar_v1';
const STORAGE_LAST_WEATHER = 'driveos_last_weather_v1';
const STORAGE_WEATHER_BY_CITY = 'driveos_weather_cache_by_city_v1';
const STORAGE_ALADHAN_CACHE = 'driveos_aladhan_cache_v1';
const STORAGE_SAVED_COLOR_THEMES = 'driveos_saved_color_themes_v1';

function buildCoordKey(lat: number, lon: number): string {
  return `${lat.toFixed(2)},${lon.toFixed(2)}`;
}

function buildAladhanDateKey(date: Date): string {
  return `${String(date.getDate()).padStart(2, '0')}-${String(date.getMonth() + 1).padStart(2, '0')}-${date.getFullYear()}`;
}

function readWeatherCityCache(): Record<string, WeatherData> {
  try {
    const raw = persistGet(STORAGE_WEATHER_BY_CITY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed as Record<string, WeatherData>;
    }
  } catch {
    // ignore corrupted cache
  }
  return {};
}

function writeWeatherCityCache(cache: Record<string, WeatherData>) {
  const keys = Object.keys(cache);
  if (keys.length > 25) {
    keys
      .sort((a, b) => Date.parse(cache[a]?.fetchedAt || '') - Date.parse(cache[b]?.fetchedAt || ''))
      .slice(0, keys.length - 25)
      .forEach((k) => delete cache[k]);
  }
  persistSetDebounced(STORAGE_WEATHER_BY_CITY, JSON.stringify(cache), 250);
}

function readAladhanCache(): Record<string, LivePrayerTimings> {
  try {
    const raw = persistGet(STORAGE_ALADHAN_CACHE);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed as Record<string, LivePrayerTimings>;
    }
  } catch {
    // ignore corrupted cache
  }
  return {};
}

function writeAladhanCache(cache: Record<string, LivePrayerTimings>) {
  const keys = Object.keys(cache);
  if (keys.length > 30) {
    keys
      .sort((a, b) => Date.parse(cache[a]?.fetchedAt || '') - Date.parse(cache[b]?.fetchedAt || ''))
      .slice(0, keys.length - 30)
      .forEach((k) => delete cache[k]);
  }
  persistSetDebounced(STORAGE_ALADHAN_CACHE, JSON.stringify(cache), 250);
}

const ALADHAN_METHOD_MAP: Record<string, number> = {
  umm_al_qura: 4,
  mwl: 3,
  egyptian: 5,
  karachi: 1,
  isna: 2,
  gulf: 8,
};

function fetchWithTimeout(url: string, timeoutMs: number, externalSignal?: AbortSignal): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  const onAbort = () => controller.abort();
  externalSignal?.addEventListener('abort', onAbort, { once: true });
  return fetch(url, { signal: controller.signal }).finally(() => {
    window.clearTimeout(timer);
    externalSignal?.removeEventListener('abort', onAbort);
  });
}

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message };
  }
  handleResetAndReload = () => {
    try {
      persistRemove(STORAGE_ACTIVE_CONFIG);
      persistRemove(STORAGE_WEATHER_BY_CITY);
      persistRemove(STORAGE_ALADHAN_CACHE);
    } catch {
      // ignore
    }
    window.location.reload();
  };
  render() {
    if (this.state.hasError) {
      return (
        <div
          className="min-h-screen bg-[#060709] text-white flex items-center justify-center p-6 text-center"
          dir="rtl"
        >
          <div className="max-w-md space-y-4 rounded-3xl border border-white/10 bg-[#0D1118] p-8">
            <h1 className="text-2xl font-bold tracking-wider">DRIVE OS</h1>
            <p className="text-sm text-zinc-300 leading-relaxed">
              حدث خطأ غير متوقع في واجهة التطبيق. يمكنك إعادة التشغيل فوراً دون فقدان نظامك.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-5 py-2.5 rounded-xl bg-blue-600 text-sm font-semibold text-white"
              >
                إعادة التشغيل
              </button>
              <button
                type="button"
                onClick={this.handleResetAndReload}
                className="px-4 py-2.5 rounded-xl bg-white/10 text-xs font-medium text-zinc-200"
              >
                إصلاح الإعدادات المؤقتة
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function DriveOsApp() {
  const [qrParams] = useState<{ username: string; code: string }>(() => {
    const params = new URLSearchParams(window.location.search);
    return {
      username: params.get('u') || '',
      code: params.get('c') || '',
    };
  });

  const [view, setView] = useState<AppView>(() => {
    const params = new URLSearchParams(window.location.search);
    const v = params.get('view');
    if (v === 'remote') return 'remote';
    if (v === 'pair') return 'pair';
    if (v === 'videos') return 'videos';
    if (v === 'designer') return 'designer';
    if (v === 'settings') return 'settings';
    if (v === 'themes') return 'themes';
    if (v === 'cars') return 'cars';
    if (v === 'download' || v === 'guide' || v === 'faq') return v;
    if (
      v === 'cockpit' ||
      params.get('autostart') === '1' ||
      window.location.hostname === 'appassets.driveos.local'
    ) {
      return 'cockpit';
    }
    // Smart restore: reopen last visited page if enabled in saved preferences
    try {
      const rawCfg = persistGet(STORAGE_ACTIVE_CONFIG);
      if (rawCfg) {
        const parsed = JSON.parse(rawCfg) as Partial<DriveDesignConfig>;
        if (parsed?.smartPrefs?.rememberLastView) {
          const last = loadLastView();
          if (last) return last;
        }
      }
    } catch {
      // ignore corrupted config
    }
    return 'home';
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [quranOpen, setQuranOpen] = useState(false);

  const [config, setConfig] = useState<DriveDesignConfig>(() => {
    try {
      const raw = persistGet(STORAGE_ACTIVE_CONFIG);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<DriveDesignConfig>;
        if (parsed && parsed.schemaVersion && parsed.prayer && parsed.adhkar) {
          const lat = Number(parsed.prayer.latitude);
          const lon = Number(parsed.prayer.longitude);
          return {
            ...DEFAULT_DESIGN_CONFIG,
            ...parsed,
            apps: Array.isArray(parsed.apps) && parsed.apps.length > 0 ? parsed.apps : DEFAULT_DESIGN_CONFIG.apps,
            widgets: { ...DEFAULT_DESIGN_CONFIG.widgets, ...(parsed.widgets || {}) },
            widgetSizes: { ...DEFAULT_DESIGN_CONFIG.widgetSizes, ...(parsed.widgetSizes || {}) },
            adhkar: { ...DEFAULT_DESIGN_CONFIG.adhkar, ...(parsed.adhkar || {}) },
            prayer: {
              ...DEFAULT_DESIGN_CONFIG.prayer,
              ...(parsed.prayer || {}),
              latitude: Number.isFinite(lat) ? lat : DEFAULT_DESIGN_CONFIG.prayer.latitude,
              longitude: Number.isFinite(lon) ? lon : DEFAULT_DESIGN_CONFIG.prayer.longitude,
              offsets: {
                ...DEFAULT_DESIGN_CONFIG.prayer.offsets,
                ...(parsed.prayer?.offsets || {}),
              },
            },
            travelDua: { ...DEFAULT_DESIGN_CONFIG.travelDua, ...(parsed.travelDua || {}) },
            rearCamera: hydrateRearCameraSettings(parsed.rearCamera, DEFAULT_REAR_CAMERA_SETTINGS),
            customColors: hydrateCustomColorTheme(parsed.customColors),
            smartPrefs: hydrateSmartPrefs(parsed.smartPrefs),
            androidPrefs: {
              ...DEFAULT_DESIGN_CONFIG.androidPrefs,
              ...(parsed.androidPrefs || {}),
            },
          };
        }
      }
    } catch {
      // ignore corrupted cache and safely fall back to defaults
    }
    return DEFAULT_DESIGN_CONFIG;
  });

  const [savedDesigns, setSavedDesigns] = useState<DriveDesignConfig[]>(() => {
    try {
      const raw = persistGet(STORAGE_SAVED_DESIGNS);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed as DriveDesignConfig[];
      }
    } catch {
      // ignore
    }
    return [];
  });

  const [favoriteThemes, setFavoriteThemes] = useState<string[]>(() => {
    try {
      const raw = persistGet(STORAGE_FAVORITE_THEMES);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed as string[];
      }
    } catch {
      // ignore
    }
    return ['mercedes-luxury', 'gold-edition'];
  });

  const [themes, setThemes] = useState<ThemePreset[]>(() => {
    try {
      const raw = persistGet(STORAGE_CUSTOM_THEMES);
      if (raw) {
        const custom = JSON.parse(raw) as ThemePreset[];
        if (Array.isArray(custom) && custom.length > 0) {
          return [...THEME_PRESETS, ...custom.filter((c) => !THEME_PRESETS.some((p) => p.id === c.id))];
        }
      }
    } catch {
      // ignore
    }
    return THEME_PRESETS;
  });

  const [savedColorThemes, setSavedColorThemes] = useState<SavedCustomTheme[]>(() =>
    hydrateSavedThemes(persistGet(STORAGE_SAVED_COLOR_THEMES)),
  );
  const [nightTick, setNightTick] = useState(0);

  const [adhkarLibrary, setAdhkarLibrary] = useState<DhikrEntry[]>(() => {
    try {
      const raw = persistGet(STORAGE_CUSTOM_ADHKAR);
      if (raw) {
        const custom = JSON.parse(raw) as DhikrEntry[];
        if (Array.isArray(custom) && custom.length > 0) {
          return [
            ...INITIAL_ADHKAR_LIBRARY,
            ...custom.filter((c) => !INITIAL_ADHKAR_LIBRARY.some((p) => p.id === c.id)),
          ];
        }
      }
    } catch {
      // ignore
    }
    return INITIAL_ADHKAR_LIBRARY;
  });

  const release = DEFAULT_APK_RELEASE;

  // Weather state (real Open-Meteo + per-coordinate offline cache so city switches never mix cities)
  const [weather, setWeather] = useState<WeatherData | null>(() => {
    const cKey = buildCoordKey(config.prayer.latitude, config.prayer.longitude);
    const cityCache = readWeatherCityCache();
    if (cityCache[cKey]) {
      return { ...cityCache[cKey], isFallback: true };
    }
    return null;
  });
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState<string | null>(null);
  const [livePrayerTimings, setLivePrayerTimings] = useState<LivePrayerTimings | null>(() => {
    const cKey = buildCoordKey(config.prayer.latitude, config.prayer.longitude);
    const dateKey = buildAladhanDateKey(new Date());
    const cacheKey = `${cKey},${dateKey},${config.prayer.method},${config.prayer.asrSchool}`;
    const cache = readAladhanCache();
    return cache[cacheKey] || null;
  });

  const weatherAbortRef = useRef<AbortController | null>(null);
  const prayerAbortRef = useRef<AbortController | null>(null);
  const weatherSeqRef = useRef(0);
  const prayerSeqRef = useRef(0);

  const isEmbeddedApk =
    typeof window !== 'undefined' && window.location.hostname === 'appassets.driveos.local';
  const lang = config.language;

  // Prevent unhandled promise rejections from ever crashing or blanking the UI
  useEffect(() => {
    const onUnhandled = (e: PromiseRejectionEvent) => {
      e.preventDefault();
    };
    window.addEventListener('unhandledrejection', onUnhandled);
    return () => {
      window.removeEventListener('unhandledrejection', onUnhandled);
      flushPendingPersists();
    };
  }, []);

  // Unified high-accuracy GPS controller across the entire app (no duplicate background watchers!)
  const handleGpsCityResolved = useCallback(
    (city: CityOption, _fix: GpsFix) => {
      setConfig((prev) => ({
        ...prev,
        prayer: {
          ...prev.prayer,
          useGps: true,
          cityId: city.id,
          manualCityName: prev.language === 'ar' ? city.nameAr : city.nameEn,
          latitude: city.latitude,
          longitude: city.longitude,
          timezoneOffsetHours: city.timezoneOffsetHours,
        },
        updatedAt: new Date().toISOString(),
      }));
    },
    [],
  );

  const gpsState = useGpsLocation({
    enabled: config.gpsEnabled,
    syncCityToGps: config.gpsEnabled && config.prayer.useGps,
    currentLat: config.prayer.latitude,
    currentLon: config.prayer.longitude,
    onCityResolved: handleGpsCityResolved,
  });

  const handleUpdateRearCameraSettings = useCallback(
    (patch: Partial<NonNullable<DriveDesignConfig['rearCamera']>>) => {
      setConfig((prev) => ({
        ...prev,
        rearCamera: {
          ...DEFAULT_REAR_CAMERA_SETTINGS,
          ...(prev.rearCamera || {}),
          ...patch,
        },
        updatedAt: new Date().toISOString(),
      }));
    },
    [],
  );

  const rearCameraState = useRearCamera({
    settings: {
      ...DEFAULT_REAR_CAMERA_SETTINGS,
      ...(config.rearCamera || {}),
    },
    onUpdateSettings: handleUpdateRearCameraSettings,
    activeSurface:
      view === 'cockpit' ? 'cockpit' : view === 'camera' || view === 'settings' ? 'camera_settings' : 'other',
  });

  const vehicleAccount = useVehicleAccount();
  const autoProvisionAttemptedRef = useRef(false);

  // Automatically create one unique cryptographic vehicle account on first launch inside cockpit/pair/videos
  useEffect(() => {
    if (
      (view === 'cockpit' || view === 'pair' || view === 'videos') &&
      !vehicleAccount.vehicle &&
      !autoProvisionAttemptedRef.current
    ) {
      autoProvisionAttemptedRef.current = true;
      void vehicleAccount.ensureVehicleAccount();
    }
  }, [view, vehicleAccount]);

  // Re-evaluate auto-night mode gently once per minute when enabled
  useEffect(() => {
    if (!config.smartPrefs?.autoNightMode) return undefined;
    const id = window.setInterval(() => setNightTick((n) => n + 1), 60_000);
    return () => window.clearInterval(id);
  }, [config.smartPrefs?.autoNightMode]);

  // Sync HTML dir, lang, full custom color theme variables, and adaptive performance tier
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    const baseColors = hydrateCustomColorTheme(config.customColors);
    const sp = hydrateSmartPrefs(config.smartPrefs);
    const isNight = isNightTimeHour(new Date(), sp.nightStartHour, sp.nightEndHour);
    const effective = applyAutoNightTint(baseColors, isNight, sp.autoNightMode);
    applyThemeToDocument(effective);
    // Keep legacy accent vars synced with custom theme selected/accent color
    document.documentElement.style.setProperty('--drive-accent', effective.selectedBg || config.accentColor);
    document.documentElement.style.setProperty('--drive-accent-glow', `${effective.selectedBg || config.accentColor}55`);

    const navAny = navigator as Navigator & { deviceMemory?: number };
    const tier = resolveEffectivePerformanceTier(
      sp.performanceMode,
      navigator.hardwareConcurrency,
      navAny.deviceMemory,
    );
    document.documentElement.classList.remove('perf-lite', 'perf-balanced', 'perf-high');
    document.documentElement.classList.add(`perf-${tier}`);
  }, [lang, config.accentColor, config.customColors, config.smartPrefs, nightTick]);

  // Persist last visited view when rememberLastView is enabled
  useEffect(() => {
    if (config.smartPrefs?.rememberLastView) {
      saveLastView(view);
    }
  }, [view, config.smartPrefs?.rememberLastView]);

  // Persist custom named color themes safely
  useEffect(() => {
    persistSetDebounced(STORAGE_SAVED_COLOR_THEMES, JSON.stringify(savedColorThemes), 240);
  }, [savedColorThemes]);

  // Debounced non-blocking persistence (flushes cleanly on hide/unload)
  useEffect(() => {
    persistSetDebounced(STORAGE_ACTIVE_CONFIG, JSON.stringify(config), 260);
  }, [config]);

  useEffect(() => {
    persistSetDebounced(STORAGE_SAVED_DESIGNS, JSON.stringify(savedDesigns), 260);
  }, [savedDesigns]);

  useEffect(() => {
    persistSetDebounced(STORAGE_FAVORITE_THEMES, JSON.stringify(favoriteThemes), 260);
  }, [favoriteThemes]);

  // Fetch real hyper-local weather with AbortController + sequence guard to prevent race conditions
  const refreshWeather = useCallback(
    async (force = false) => {
      const latNum = config.prayer.latitude;
      const lonNum = config.prayer.longitude;
      const cityName = config.prayer.manualCityName;
      const coordKey = buildCoordKey(latNum, lonNum);

      // Cancel any previous in-flight weather request immediately
      weatherAbortRef.current?.abort();
      const controller = new AbortController();
      weatherAbortRef.current = controller;
      const seq = ++weatherSeqRef.current;

      const cityCache = readWeatherCityCache();
      const cachedForCity = cityCache[coordKey];
      setWeather((prev) => {
        if (prev && prev.latitude !== undefined && prev.longitude !== undefined) {
          if (buildCoordKey(prev.latitude, prev.longitude) === coordKey) {
            return { ...prev, cityName };
          }
        }
        return cachedForCity ? { ...cachedForCity, cityName, isFallback: true } : null;
      });
      setWeatherError(null);

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setWeatherLoading(false);
        setWeatherError(
          config.language === 'ar'
            ? 'لا يوجد اتصال بالإنترنت لتحديث الطقس حالياً.'
            : 'No internet connection to update weather right now.',
        );
        return;
      }

      const lat = encodeURIComponent(latNum);
      const lon = encodeURIComponent(lonNum);
      const cityParam = encodeURIComponent(cityName);

      setWeatherLoading(true);
      try {
        if (!isEmbeddedApk) {
          const res = await fetchWithTimeout(
            `/api/weather?lat=${lat}&lon=${lon}&city=${cityParam}${force ? '&force=1' : ''}`,
            10_000,
            controller.signal,
          );
          if (seq !== weatherSeqRef.current) return;
          if (res.ok) {
            const data = (await res.json()) as WeatherData;
            if (seq !== weatherSeqRef.current) return;
            const fresh: WeatherData = {
              ...data,
              latitude: latNum,
              longitude: lonNum,
              cityName,
              isFallback: false,
            };
            setWeather(fresh);
            setWeatherError(null);
            const nextCache = readWeatherCityCache();
            nextCache[coordKey] = fresh;
            writeWeatherCityCache(nextCache);
            persistSetDebounced(STORAGE_LAST_WEATHER, JSON.stringify(fresh), 300);
            return;
          }
        }

        // Direct HTTPS fallback (used by standalone Android APK and if backend proxy is unavailable)
        const directUrl =
          `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
          `&current=temperature_2m,apparent_temperature,relative_humidity_2m,is_day,precipitation,rain,showers,weather_code,wind_speed_10m` +
          `&hourly=temperature_2m,precipitation_probability,precipitation,rain,showers,weather_code,is_day` +
          `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max` +
          `&forecast_days=7&timezone=auto`;
        const directRes = await fetchWithTimeout(directUrl, 10_000, controller.signal);
        if (seq !== weatherSeqRef.current) return;
        if (!directRes.ok) throw new Error('Direct weather API failed');
        const raw = (await directRes.json()) as Record<string, unknown>;
        if (seq !== weatherSeqRef.current) return;
        const fresh = buildWeatherFromOpenMeteo(raw, cityName, latNum, lonNum);
        setWeather(fresh);
        setWeatherError(null);
        const nextCache = readWeatherCityCache();
        nextCache[coordKey] = fresh;
        writeWeatherCityCache(nextCache);
        persistSetDebounced(STORAGE_LAST_WEATHER, JSON.stringify(fresh), 300);
      } catch {
        if (controller.signal.aborted || seq !== weatherSeqRef.current) return;
        setWeather((prev) =>
          prev &&
          prev.latitude !== undefined &&
          prev.longitude !== undefined &&
          buildCoordKey(prev.latitude, prev.longitude) === coordKey
            ? { ...prev, isFallback: true }
            : cachedForCity
              ? { ...cachedForCity, cityName, isFallback: true }
              : null,
        );
        setWeatherError(
          config.language === 'ar'
            ? 'تعذّر تحديث الطقس من المصدر الآن. تحقّق من الاتصال أو أعد المحاولة.'
            : 'Unable to fetch live weather right now. Check connection and retry.',
        );
      } finally {
        if (seq === weatherSeqRef.current) {
          setWeatherLoading(false);
        }
      }
    },
    [
      config.prayer.latitude,
      config.prayer.longitude,
      config.prayer.manualCityName,
      config.language,
      isEmbeddedApk,
    ],
  );

  // Sync live AlAdhan prayer times with AbortController + local cache + instant offline math fallback
  const refreshPrayerTimings = useCallback(async () => {
    const latNum = config.prayer.latitude;
    const lonNum = config.prayer.longitude;
    const coordKey = buildCoordKey(latNum, lonNum);
    const dateKey = buildAladhanDateKey(new Date());
    const cacheKey = `${coordKey},${dateKey},${config.prayer.method},${config.prayer.asrSchool}`;

    const cache = readAladhanCache();
    if (cache[cacheKey]) {
      setLivePrayerTimings(cache[cacheKey]);
      return;
    }

    setLivePrayerTimings((prev) =>
      prev &&
      prev.coordKey === coordKey &&
      prev.dateKey === dateKey &&
      prev.method === config.prayer.method &&
      prev.asrSchool === config.prayer.asrSchool
        ? prev
        : null,
    );

    if (typeof navigator !== 'undefined' && !navigator.onLine) return;

    prayerAbortRef.current?.abort();
    const controller = new AbortController();
    prayerAbortRef.current = controller;
    const seq = ++prayerSeqRef.current;

    try {
      if (!isEmbeddedApk) {
        const res = await fetchWithTimeout(
          `/api/prayer-times?lat=${encodeURIComponent(latNum)}&lon=${encodeURIComponent(lonNum)}&method=${encodeURIComponent(config.prayer.method)}&school=${encodeURIComponent(config.prayer.asrSchool)}&date=${encodeURIComponent(dateKey)}`,
          9_000,
          controller.signal,
        );
        if (seq !== prayerSeqRef.current) return;
        if (res.ok) {
          const json = (await res.json()) as {
            source?: string;
            methodName?: string;
            timezone?: string;
            timings?: Record<PrayerNameKey, string>;
            fetchedAt?: string;
          };
          if (json.timings?.fajr && json.timings?.maghrib) {
            const entry: LivePrayerTimings = {
              source: json.source || 'AlAdhan API',
              methodName: json.methodName,
              timezone: json.timezone,
              dateKey,
              coordKey,
              method: config.prayer.method,
              asrSchool: config.prayer.asrSchool,
              timings: json.timings,
              fetchedAt: json.fetchedAt || new Date().toISOString(),
            };
            setLivePrayerTimings(entry);
            const nextCache = readAladhanCache();
            nextCache[cacheKey] = entry;
            writeAladhanCache(nextCache);
            return;
          }
        }
      }

      const aladhanMethod = ALADHAN_METHOD_MAP[config.prayer.method] ?? 4;
      const schoolParam = config.prayer.asrSchool === 'hanafi' ? 1 : 0;
      const directRes = await fetchWithTimeout(
        `https://api.aladhan.com/v1/timings/${dateKey}?latitude=${encodeURIComponent(latNum)}&longitude=${encodeURIComponent(lonNum)}&method=${aladhanMethod}&school=${schoolParam}`,
        9_000,
        controller.signal,
      );
      if (seq !== prayerSeqRef.current || !directRes.ok) return;
      const json = (await directRes.json()) as {
        data?: {
          timings?: Record<string, string>;
          meta?: { timezone?: string; method?: { name?: string } };
        };
      };
      const t = json?.data?.timings;
      if (!t?.Fajr || !t?.Dhuhr || !t?.Asr || !t?.Maghrib || !t?.Isha) return;
      const clean = (v?: string) => (v || '').split(' ')[0].trim();
      const entry: LivePrayerTimings = {
        source: 'AlAdhan API',
        methodName: json?.data?.meta?.method?.name,
        timezone: json?.data?.meta?.timezone,
        dateKey,
        coordKey,
        method: config.prayer.method,
        asrSchool: config.prayer.asrSchool,
        timings: {
          fajr: clean(t.Fajr),
          sunrise: clean(t.Sunrise),
          dhuhr: clean(t.Dhuhr),
          asr: clean(t.Asr),
          maghrib: clean(t.Maghrib),
          isha: clean(t.Isha),
        },
        fetchedAt: new Date().toISOString(),
      };
      setLivePrayerTimings(entry);
      const nextCache = readAladhanCache();
      nextCache[cacheKey] = entry;
      writeAladhanCache(nextCache);
    } catch {
      // Offline astronomical prayer math handles fallback transparently
    }
  }, [
    config.prayer.latitude,
    config.prayer.longitude,
    config.prayer.method,
    config.prayer.asrSchool,
    isEmbeddedApk,
  ]);

  useEffect(() => {
    refreshWeather(false);
    refreshPrayerTimings();
    return () => {
      weatherAbortRef.current?.abort();
      prayerAbortRef.current?.abort();
    };
  }, [refreshWeather, refreshPrayerTimings]);

  // Auto-refresh on connectivity recovery + gentle 15-min visible-tab interval
  useEffect(() => {
    const onOnline = () => {
      refreshWeather(false);
      refreshPrayerTimings();
    };
    window.addEventListener('online', onOnline);
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        refreshWeather(false);
        refreshPrayerTimings();
      }
    }, 15 * 60_000);
    return () => {
      window.removeEventListener('online', onOnline);
      window.clearInterval(id);
    };
  }, [refreshWeather, refreshPrayerTimings]);

  const navigate = (next: AppView) => {
    setView(next);
    setMobileMenuOpen(false);
    window.scrollTo(0, 0);
  };

  const applyTheme = (theme: ThemePreset) => {
    setConfig((prev) => {
      const base = hydrateCustomColorTheme(prev.customColors);
      return {
        ...prev,
        themeId: theme.id,
        accentColor: theme.accentColor,
        secondaryAccent: theme.secondaryAccent,
        wallpaperUrl: theme.wallpaperUrl,
        speedometerStyle: theme.speedometerStyle,
        clockStyle: theme.clockStyle,
        iconShape: theme.iconShape,
        customColors: {
          ...base,
          selectedBg: theme.accentColor,
          speedometerColor: theme.accentColor,
          iconColor: theme.accentColor,
          buttonPressedBg: theme.accentColor,
        },
        updatedAt: new Date().toISOString(),
      };
    });
  };

  const handleChangeCustomColors = useCallback((nextColors: CustomColorTheme) => {
    setConfig((prev) => ({
      ...prev,
      accentColor: nextColors.selectedBg,
      speedometerStyle: prev.speedometerStyle,
      customColors: nextColors,
      updatedAt: new Date().toISOString(),
    }));
  }, []);

  const handleSaveNamedColorTheme = useCallback((name: string, themeColors: CustomColorTheme) => {
    const entry: SavedCustomTheme = {
      id: `ctheme_${Date.now()}`,
      name,
      theme: { ...themeColors },
      createdAt: new Date().toISOString(),
      isBuiltIn: false,
    };
    setSavedColorThemes((prev) => [entry, ...prev]);
  }, []);

  const handleDeleteSavedColorTheme = useCallback((id: string) => {
    setSavedColorThemes((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const handleResetDefaultColors = useCallback(() => {
    setConfig((prev) => ({
      ...prev,
      accentColor: DEFAULT_DESIGN_CONFIG.accentColor,
      secondaryAccent: DEFAULT_DESIGN_CONFIG.secondaryAccent,
      customColors: { ...DEFAULT_CUSTOM_THEME },
      updatedAt: new Date().toISOString(),
    }));
  }, []);

  const handleSaveNamedDesign = (name: string) => {
    const saved: DriveDesignConfig = {
      ...config,
      id: `design_${Date.now()}`,
      name,
      updatedAt: new Date().toISOString(),
    };
    setConfig(saved);
    setSavedDesigns((prev) => [saved, ...prev]);
  };

  const handleAddCustomTheme = (theme: ThemePreset) => {
    setThemes((prev) => {
      const next = [...prev, theme];
      const customOnly = next.filter((t) => !THEME_PRESETS.some((p) => p.id === t.id));
      persistSet(STORAGE_CUSTOM_THEMES, JSON.stringify(customOnly));
      return next;
    });
  };

  const handleDeleteTheme = (id: string) => {
    setThemes((prev) => {
      const next = prev.filter((t) => t.id !== id);
      const customOnly = next.filter((t) => !THEME_PRESETS.some((p) => p.id === t.id));
      persistSet(STORAGE_CUSTOM_THEMES, JSON.stringify(customOnly));
      return next;
    });
  };

  const handleAddCustomDhikr = (entry: DhikrEntry) => {
    setAdhkarLibrary((prev) => {
      const next = [...prev, entry];
      const customOnly = next.filter((a) => !INITIAL_ADHKAR_LIBRARY.some((p) => p.id === a.id));
      persistSet(STORAGE_CUSTOM_ADHKAR, JSON.stringify(customOnly));
      return next;
    });
  };

  const handleDeleteDhikr = (id: string) => {
    setAdhkarLibrary((prev) => {
      const next = prev.filter((a) => a.id !== id);
      const customOnly = next.filter((a) => !INITIAL_ADHKAR_LIBRARY.some((p) => p.id === a.id));
      persistSet(STORAGE_CUSTOM_ADHKAR, JSON.stringify(customOnly));
      return next;
    });
  };

  const handleResetAllData = () => {
    persistRemove(STORAGE_ACTIVE_CONFIG);
    persistRemove(STORAGE_SAVED_DESIGNS);
    persistRemove(STORAGE_FAVORITE_THEMES);
    persistRemove(STORAGE_CUSTOM_THEMES);
    persistRemove(STORAGE_CUSTOM_ADHKAR);
    persistRemove(STORAGE_LAST_WEATHER);
    persistRemove(STORAGE_WEATHER_BY_CITY);
    persistRemove(STORAGE_ALADHAN_CACHE);
    persistRemove('driveos_adhkar_queue_v1');
    persistRemove('driveos_last_dhikr_v1');
    persistRemove('driveos_timed_adhkar_progress_v1');
    persistRemove('driveos_radio_last_station_v1');
    persistRemove('driveos_radio_favorites_v1');
    persistRemove('driveos_radio_volume_v1');
    persistRemove('driveos_native_fm_favorites_v1');
    persistRemove('driveos_native_fm_last_id_v1');
    persistRemove('driveos_audio_resume_positions_v1');
    persistRemove(STORAGE_ADHKAR_LAST_INDEX);
    persistRemove(STORAGE_LAST_VIEW);
    persistRemove(STORAGE_SAVED_COLOR_THEMES);
    setConfig({
      ...DEFAULT_DESIGN_CONFIG,
      customColors: { ...DEFAULT_CUSTOM_THEME },
      smartPrefs: { ...DEFAULT_SMART_PREFS },
    });
    setSavedDesigns([]);
    setSavedColorThemes([]);
    setFavoriteThemes(['mercedes-luxury', 'gold-edition']);
    setThemes(THEME_PRESETS);
    setAdhkarLibrary(INITIAL_ADHKAR_LIBRARY);
  };

  // Fullscreen live car cockpit mode (100% open & free on both web and APK!)
  if (view === 'cockpit') {
    return (
      <>
        <LiveCockpitScreen
          config={config}
          adhkarLibrary={adhkarLibrary}
          weather={weather}
          weatherLoading={weatherLoading}
          weatherError={weatherError}
          livePrayerTimings={livePrayerTimings}
          gpsState={gpsState}
          rearCamera={rearCameraState}
          onRefreshWeather={() => refreshWeather(true)}
          fullscreenMode
          onExitFullscreen={() => navigate('home')}
          onOpenSettings={() => navigate('settings')}
          onUpdateConfig={setConfig}
          onNavigateView={navigate}
          onOpenQuran={() => setQuranOpen(true)}
          onToggleTvMode={() =>
            setConfig((prev) => ({
              ...prev,
              androidPrefs: {
                ...prev.androidPrefs,
                tvRemoteMode: !prev.androidPrefs.tvRemoteMode,
              },
            }))
          }
        />
        <QuranPlayerModal
          open={quranOpen}
          onClose={() => setQuranOpen(false)}
          lang={lang}
          accentColor={config.accentColor}
        />
        <GlobalAudioMiniBar lang={lang} onOpenQuran={() => setQuranOpen(true)} />
      </>
    );
  }

  const navItems: Array<{ id: AppView; ar: string; en: string }> = [
    { id: 'home', ar: 'الرئيسية', en: 'Home' },
    { id: 'cars', ar: 'السيارات', en: 'Cars' },
    { id: 'designer', ar: 'المصمم', en: 'Designer' },
    { id: 'themes', ar: 'الثيمات', en: 'Themes' },
    { id: 'remote', ar: 'التحكم بالجوال', en: 'Remote' },
    { id: 'download', ar: 'التطبيق', en: 'App' },
  ];

  const isDownloadGroup = view === 'download' || view === 'guide' || view === 'faq';

  return (
    <div
      className={`min-h-screen flex flex-col ${
        config.androidPrefs.tvRemoteMode ? 'tv-mode' : ''
      }`}
      style={{ backgroundColor: 'var(--drive-bg)', color: 'var(--drive-text)' }}
    >
      {/* Clean Top Bar: Wordmark | 5 nav links | Free Launch CTA */}
      <header
        className="sticky top-0 z-40 border-b backdrop-blur-xl"
        style={{
          backgroundColor: 'var(--drive-card-bottom)',
          borderColor: 'var(--drive-divider)',
        }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => navigate('home')}
            className="text-lg font-bold tracking-[0.16em] whitespace-nowrap shrink-0"
            style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--drive-text)' }}
          >
            DRIVE OS
          </button>

          <nav className="hidden md:flex items-center gap-7" aria-label="Primary navigation">
            {navItems.map((item) => {
              const active = item.id === 'download' ? isDownloadGroup : view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.id)}
                  className="text-sm font-medium whitespace-nowrap shrink-0 pb-0.5 transition-opacity hover:opacity-100 border-b"
                  style={{
                    color: active ? 'var(--drive-text)' : 'var(--drive-text-secondary)',
                    borderColor: active ? 'var(--drive-selected-bg)' : 'transparent',
                    opacity: active ? 1 : 0.9,
                  }}
                >
                  {lang === 'ar' ? item.ar : item.en}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => navigate('settings')}
              className="hidden sm:inline-flex items-center px-3 py-2 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 transition-opacity hover:opacity-90"
              style={{
                backgroundColor: 'var(--drive-btn-bg)',
                borderColor: 'var(--drive-btn-border)',
                color: 'var(--drive-btn-text)',
              }}
            >
              {lang === 'ar' ? 'الإعدادات' : 'Settings'}
            </button>

            <button
              type="button"
              data-testid="quick-return-cockpit-btn"
              onClick={() => navigate('cockpit')}
              className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-opacity hover:opacity-95"
              style={{
                backgroundColor: 'var(--drive-selected-bg)',
                color: 'var(--drive-btn-text)',
              }}
            >
              <Play size={13} />
              <span>
                {view === 'home'
                  ? lang === 'ar' ? 'تشغيل الشاشة' : 'Launch OS'
                  : lang === 'ar' ? 'لوحة القيادة' : 'Cockpit'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={lang === 'ar' ? 'فتح القائمة' : 'Toggle menu'}
              className="md:hidden p-2 rounded-lg text-zinc-300 hover:bg-white/10"
            >
              {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-white/10 bg-[#090B0F] px-4 py-4 space-y-2">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`block w-full text-start px-3 py-2.5 rounded-lg text-sm font-medium ${
                  view === item.id ? 'bg-white/12 text-white' : 'text-zinc-300 hover:bg-white/6'
                }`}
              >
                {lang === 'ar' ? item.ar : item.en}
              </button>
            ))}
            <div className="border-t border-white/8 pt-2 grid grid-cols-2 gap-2 text-xs">
              <button type="button" onClick={() => navigate('videos')} className="px-3 py-2 rounded-lg bg-white/6 text-zinc-200">
                {lang === 'ar' ? 'مكتبة الفيديوهات' : 'Videos'}
              </button>
              <button type="button" onClick={() => navigate('pair')} className="px-3 py-2 rounded-lg bg-white/6 text-zinc-200">
                {lang === 'ar' ? 'الربط بالجوال' : 'Pair Phone'}
              </button>
              <button type="button" onClick={() => navigate('settings')} className="px-3 py-2 rounded-lg bg-white/6 text-zinc-200">
                {lang === 'ar' ? 'الإعدادات' : 'Settings'}
              </button>
              <button type="button" onClick={() => navigate('account')} className="px-3 py-2 rounded-lg bg-white/6 text-zinc-200">
                {lang === 'ar' ? 'التصاميم' : 'Designs'}
              </button>
              <button type="button" onClick={() => navigate('guide')} className="px-3 py-2 rounded-lg bg-white/6 text-zinc-200">
                {lang === 'ar' ? 'شرح التثبيت' : 'Guide'}
              </button>
              <button type="button" onClick={() => navigate('admin')} className="px-3 py-2 rounded-lg bg-white/6 text-zinc-200">
                {lang === 'ar' ? 'المحتوى' : 'Content'}
              </button>
            </div>
            <button
              type="button"
              onClick={() => navigate('cockpit')}
              className="w-full mt-2 py-2.5 rounded-xl text-sm font-semibold text-white"
              style={{ backgroundColor: config.accentColor }}
            >
              {lang === 'ar' ? 'تشغيل شاشة السيارة' : 'Launch Cockpit'}
            </button>
          </div>
        )}
      </header>

      {/* Main Viewport — 100% open without login or payment gates */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 md:pt-8">
        {view === 'home' && (
          <HomeView
            config={config}
            themes={themes}
            adhkarLibrary={adhkarLibrary}
            weather={weather}
            weatherLoading={weatherLoading}
            weatherError={weatherError}
            onRefreshWeather={() => refreshWeather(true)}
            onNavigate={navigate}
            onApplyTheme={applyTheme}
          />
        )}

        {view === 'cars' && (
          <CarsView
            config={config}
            onSelectCarForDesigner={(carSelection) => {
              setConfig((prev) => ({
                ...prev,
                carSelection,
                updatedAt: new Date().toISOString(),
              }));
              navigate('designer');
            }}
          />
        )}

        {view === 'themes' && (
          <ThemesView
            config={config}
            themes={themes}
            favorites={favoriteThemes}
            onToggleFavorite={(themeId) =>
              setFavoriteThemes((prev) =>
                prev.includes(themeId) ? prev.filter((id) => id !== themeId) : [...prev, themeId],
              )
            }
            onApplyTheme={(theme) => applyTheme(theme)}
          />
        )}

        {view === 'designer' && (
          <DesignerView
            config={config}
            adhkarLibrary={adhkarLibrary}
            weather={weather}
            weatherLoading={weatherLoading}
            onRefreshWeather={() => refreshWeather(true)}
            onUpdateConfig={setConfig}
            onSaveNamedDesign={handleSaveNamedDesign}
            onImportConfig={(imported) => setConfig(imported)}
            onLaunchCockpit={() => navigate('cockpit')}
            savedColorThemes={savedColorThemes}
            onChangeCustomColors={handleChangeCustomColors}
            onSaveNamedColorTheme={handleSaveNamedColorTheme}
            onDeleteSavedColorTheme={handleDeleteSavedColorTheme}
            onResetDefaultColors={handleResetDefaultColors}
          />
        )}

        {isDownloadGroup && (
          <DownloadAndGuideView
            mode={view as 'download' | 'guide' | 'faq'}
            config={config}
            release={release}
            onModeChange={(m) => navigate(m)}
          />
        )}

        {view === 'settings' && (
          <SettingsView
            config={config}
            gpsState={gpsState}
            rearCamera={rearCameraState}
            onUpdateConfig={setConfig}
            onResetAllData={handleResetAllData}
            savedColorThemes={savedColorThemes}
            onChangeCustomColors={handleChangeCustomColors}
            onSaveNamedColorTheme={handleSaveNamedColorTheme}
            onDeleteSavedColorTheme={handleDeleteSavedColorTheme}
            onResetDefaultColors={handleResetDefaultColors}
          />
        )}

        {view === 'camera' && (
          <RearCameraSettingsView
            language={lang}
            settings={{
              ...DEFAULT_REAR_CAMERA_SETTINGS,
              ...(config.rearCamera || {}),
            }}
            camera={rearCameraState}
            onUpdateSettings={handleUpdateRearCameraSettings}
            onBack={() => navigate('cockpit')}
          />
        )}

        {view === 'pair' && (
          <VehicleLinkView
            language={lang}
            vehicleAccount={vehicleAccount}
            onBack={() => navigate('cockpit')}
          />
        )}

        {view === 'remote' && (
          <MobileControlView
            language={lang}
            vehicleAccount={vehicleAccount}
            initialUsername={qrParams.username}
            initialCode={qrParams.code}
          />
        )}

        {view === 'videos' && (
          <VideoLibraryView
            language={lang}
            vehicleAccount={vehicleAccount}
            speedKmh={gpsState.speedKmh}
            drivingSafetyEnabled={config.androidPrefs.drivingSafetyMode}
            onBack={() => navigate('cockpit')}
            onOpenPairing={() => navigate('pair')}
          />
        )}

        {view === 'account' && (
          <AccountView
            config={config}
            localDesigns={savedDesigns}
            onLoadDesign={(d) => {
              setConfig(d);
              navigate('designer');
            }}
            onDeleteLocalDesign={(id) =>
              setSavedDesigns((prev) => prev.filter((d) => d.id !== id))
            }
            onImportDesign={(d) => {
              setConfig(d);
              setSavedDesigns((prev) => [d, ...prev.filter((x) => x.id !== d.id)]);
            }}
          />
        )}

        {view === 'admin' && (
          <AdminView
            config={config}
            themes={themes}
            adhkarLibrary={adhkarLibrary}
            onAddTheme={handleAddCustomTheme}
            onDeleteTheme={handleDeleteTheme}
            onAddDhikr={handleAddCustomDhikr}
            onDeleteDhikr={handleDeleteDhikr}
          />
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t mt-auto" style={{ borderColor: 'var(--drive-divider)' }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-1">
            <div
              className="font-bold tracking-[0.16em] text-sm"
              style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--drive-text)' }}
            >
              DRIVE OS
            </div>
            <p className="text-xs" style={{ color: 'var(--drive-text-secondary)' }}>
              {lang === 'ar'
                ? 'منصة مجانية بالكامل لتصميم وتشغيل واجهات السيارات وشاشات العرض الذكية · 2026'
                : 'Free smart automotive cockpit design & launcher platform · © 2026 DRIVE OS'}
            </p>
          </div>

          <div
            className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs"
            style={{ color: 'var(--drive-text-secondary)' }}
          >
            <button type="button" onClick={() => navigate('videos')} className="hover:opacity-100 opacity-85 transition-opacity">
              {lang === 'ar' ? 'مكتبة الفيديوهات' : 'Video Library'}
            </button>
            <button type="button" onClick={() => navigate('pair')} className="hover:opacity-100 opacity-85 transition-opacity">
              {lang === 'ar' ? 'الربط بالجوال' : 'Pair Phone'}
            </button>
            <button type="button" onClick={() => navigate('remote')} className="hover:opacity-100 opacity-85 transition-opacity">
              {lang === 'ar' ? 'لوحة الجوال' : 'Mobile Remote'}
            </button>
            <button type="button" onClick={() => navigate('guide')} className="hover:opacity-100 opacity-85 transition-opacity">
              {lang === 'ar' ? 'شرح التثبيت' : 'Install Guide'}
            </button>
            <button type="button" onClick={() => navigate('faq')} className="hover:opacity-100 opacity-85 transition-opacity">
              {lang === 'ar' ? 'الأسئلة الشائعة' : 'FAQ'}
            </button>
            <button type="button" onClick={() => navigate('settings')} className="hover:opacity-100 opacity-85 transition-opacity">
              {lang === 'ar' ? 'الإعدادات' : 'Settings'}
            </button>
            <button type="button" onClick={() => navigate('account')} className="hover:opacity-100 opacity-85 transition-opacity">
              {lang === 'ar' ? 'التصاميم المحفوظة' : 'Saved Designs'}
            </button>
            <button type="button" onClick={() => navigate('admin')} className="hover:opacity-100 opacity-85 transition-opacity">
              {lang === 'ar' ? 'إدارة المحتوى' : 'Content'}
            </button>
            <button
              type="button"
              onClick={() =>
                setConfig((prev) => ({
                  ...prev,
                  language: prev.language === 'ar' ? 'en' : 'ar',
                }))
              }
              className="font-semibold hover:opacity-80 transition-opacity"
              style={{ color: 'var(--drive-text)' }}
            >
              {lang === 'ar' ? 'English' : 'العربية'}
            </button>
          </div>
        </div>
      </footer>
      <QuranPlayerModal
        open={quranOpen}
        onClose={() => setQuranOpen(false)}
        lang={lang}
        accentColor={config.accentColor}
      />
      <GlobalAudioMiniBar lang={lang} onOpenQuran={() => setQuranOpen(true)} />
    </div>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <DriveOsApp />
    </AppErrorBoundary>
  );
}
