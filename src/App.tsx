import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { Menu, Play, X } from 'lucide-react';
import {
  ApkRelease,
  AppView,
  DhikrEntry,
  DriveDesignConfig,
  ThemePreset,
  WeatherData,
} from './types/driveos';
import { DEFAULT_APK_RELEASE, DEFAULT_DESIGN_CONFIG } from './data/defaults';
import { THEME_PRESETS } from './data/themes';
import { INITIAL_ADHKAR_LIBRARY } from './data/adhkar';
import { auth, googleProvider, testConnection } from './firebase/config';
import { persistGet, persistRemove, persistSet } from './utils/storage';
import {
  CloudDesignRecord,
  deleteCloudDhikr,
  deleteCloudTheme,
  deleteDesignFromCloud,
  fetchCloudAdhkar,
  fetchCloudReleases,
  fetchCloudThemes,
  loadUserDesignsFromCloud,
  saveDesignToCloud,
  syncUserProfile,
  upsertCloudDhikr,
  upsertCloudRelease,
  upsertCloudTheme,
} from './firebase/firestoreService';
import { HomeView } from './components/views/HomeView';
import { CarsView } from './components/views/CarsView';
import { ThemesView } from './components/views/ThemesView';
import { DesignerView } from './components/views/DesignerView';
import { LiveCockpitScreen } from './components/cockpit/LiveCockpitScreen';
import { DownloadAndGuideView } from './components/views/DownloadAndGuideView';
import { SettingsView } from './components/views/SettingsView';
import { AccountView } from './components/views/AccountView';
import { AdminView } from './components/views/AdminView';

const STORAGE_ACTIVE_CONFIG = 'driveos_active_config_v1';
const STORAGE_SAVED_DESIGNS = 'driveos_saved_designs_v1';
const STORAGE_FAVORITE_THEMES = 'driveos_favorite_themes_v1';
const STORAGE_LAST_WEATHER = 'driveos_last_weather_v1';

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
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#060709] text-white flex items-center justify-center p-6 text-center">
          <div className="max-w-md space-y-4">
            <h1 className="text-2xl font-bold">DRIVE OS</h1>
            <p className="text-sm text-zinc-400">
              حدث خطأ غير متوقع في واجهة التطبيق. يمكنك إعادة التحميل للمتابعة.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-xl bg-blue-600 text-sm font-semibold text-white"
            >
              إعادة تحميل الصفحة
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function DriveOsApp() {
  const [view, setView] = useState<AppView>(() => {
    const params = new URLSearchParams(window.location.search);
    if (
      params.get('view') === 'cockpit' ||
      params.get('autostart') === '1' ||
      window.location.hostname === 'appassets.driveos.local'
    ) {
      return 'cockpit';
    }
    return 'home';
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [config, setConfig] = useState<DriveDesignConfig>(() => {
    try {
      const raw = persistGet(STORAGE_ACTIVE_CONFIG);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<DriveDesignConfig>;
        if (parsed && parsed.schemaVersion && parsed.prayer && parsed.adhkar) {
          return {
            ...DEFAULT_DESIGN_CONFIG,
            ...parsed,
            widgets: { ...DEFAULT_DESIGN_CONFIG.widgets, ...(parsed.widgets || {}) },
            widgetSizes: { ...DEFAULT_DESIGN_CONFIG.widgetSizes, ...(parsed.widgetSizes || {}) },
            adhkar: { ...DEFAULT_DESIGN_CONFIG.adhkar, ...(parsed.adhkar || {}) },
            prayer: {
              ...DEFAULT_DESIGN_CONFIG.prayer,
              ...(parsed.prayer || {}),
              offsets: {
                ...DEFAULT_DESIGN_CONFIG.prayer.offsets,
                ...(parsed.prayer?.offsets || {}),
              },
            },
            travelDua: { ...DEFAULT_DESIGN_CONFIG.travelDua, ...(parsed.travelDua || {}) },
            androidPrefs: {
              ...DEFAULT_DESIGN_CONFIG.androidPrefs,
              ...(parsed.androidPrefs || {}),
            },
          };
        }
      }
    } catch {
      // ignore corrupted cache
    }
    return DEFAULT_DESIGN_CONFIG;
  });

  const [savedDesigns, setSavedDesigns] = useState<DriveDesignConfig[]>(() => {
    try {
      const raw = persistGet(STORAGE_SAVED_DESIGNS);
      if (raw) return JSON.parse(raw) as DriveDesignConfig[];
    } catch {
      // ignore
    }
    return [];
  });

  const [favoriteThemes, setFavoriteThemes] = useState<string[]>(() => {
    try {
      const raw = persistGet(STORAGE_FAVORITE_THEMES);
      if (raw) return JSON.parse(raw) as string[];
    } catch {
      // ignore
    }
    return ['mercedes-luxury', 'gold-edition'];
  });

  const [themes, setThemes] = useState<ThemePreset[]>(THEME_PRESETS);
  const [adhkarLibrary, setAdhkarLibrary] = useState<DhikrEntry[]>(INITIAL_ADHKAR_LIBRARY);
  const [release, setRelease] = useState<ApkRelease>(DEFAULT_APK_RELEASE);

  // Weather state (real Open-Meteo proxy + offline last-known cache)
  const [weather, setWeather] = useState<WeatherData | null>(() => {
    try {
      const cached = persistGet(STORAGE_LAST_WEATHER);
      if (cached) {
        const parsed = JSON.parse(cached) as WeatherData;
        return { ...parsed, isFallback: true };
      }
    } catch {
      // ignore
    }
    return null;
  });
  const [weatherLoading, setWeatherLoading] = useState(false);

  // Auth & Cloud Sync state
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [cloudDesigns, setCloudDesigns] = useState<CloudDesignRecord[]>([]);

  const lang = config.language;

  // Sync HTML dir, lang, and accent CSS variable
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.style.setProperty('--drive-accent', config.accentColor);
    document.documentElement.style.setProperty(
      '--drive-accent-glow',
      `${config.accentColor}44`,
    );
  }, [lang, config.accentColor]);

  // Persist active config & lists to localStorage + Android SharedPreferences
  useEffect(() => {
    persistSet(STORAGE_ACTIVE_CONFIG, JSON.stringify(config));
  }, [config]);

  useEffect(() => {
    persistSet(STORAGE_SAVED_DESIGNS, JSON.stringify(savedDesigns));
  }, [savedDesigns]);

  useEffect(() => {
    persistSet(STORAGE_FAVORITE_THEMES, JSON.stringify(favoriteThemes));
  }, [favoriteThemes]);

  // Boot Firebase connection check + auth listener + public catalog fetch
  useEffect(() => {
    testConnection().catch(() => {});
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        syncUserProfile(config.language, config.id).catch(() => {});
        try {
          const rows = await loadUserDesignsFromCloud();
          setCloudDesigns(rows);
        } catch {
          // graceful fallback when rules/network deny
        }
      } else {
        setCloudDesigns([]);
      }
    });

    Promise.all([fetchCloudThemes(), fetchCloudAdhkar(), fetchCloudReleases()])
      .then(([remoteThemes, remoteAdhkar, remoteReleases]) => {
        if (remoteThemes.length > 0) {
          const merged = [...THEME_PRESETS];
          for (const rt of remoteThemes) {
            if (!merged.some((t) => t.id === rt.id)) merged.push(rt);
          }
          setThemes(merged);
        }
        if (remoteAdhkar.length > 0) {
          const merged = [...INITIAL_ADHKAR_LIBRARY];
          for (const rd of remoteAdhkar) {
            if (!merged.some((a) => a.id === rd.id)) merged.push(rd);
          }
          setAdhkarLibrary(merged);
        }
        if (remoteReleases.length > 0) {
          const validApkRelease = remoteReleases.find(
            (r) =>
              r.isBinaryAvailable &&
              typeof r.apkDownloadUrl === 'string' &&
              /\.apk(\?.*)?$/i.test(r.apkDownloadUrl.trim()) &&
              !r.apkDownloadUrl.includes('android-project.zip'),
          );
          if (validApkRelease) {
            setRelease(validApkRelease);
          }
        }
      })
      .catch(() => {});

    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fetch real weather whenever coordinates change (via backend proxy or direct HTTPS in standalone APK)
  const refreshWeather = useCallback(async () => {
    const isEmbeddedApk = window.location.hostname === 'appassets.driveos.local';
    const mapWmo = (code: number) => {
      if (code === 0) return { ar: 'صحو', en: 'Clear sky' };
      if (code === 1 || code === 2) return { ar: 'غائم جزئياً', en: 'Partly cloudy' };
      if (code === 3) return { ar: 'غائم', en: 'Overcast' };
      if (code === 45 || code === 48) return { ar: 'ضباب / عالق', en: 'Fog / Mist' };
      if (code >= 51 && code <= 57) return { ar: 'رذاذ خفيف', en: 'Drizzle' };
      if (code >= 61 && code <= 65) return { ar: 'أمطار', en: 'Rain' };
      if (code >= 66 && code <= 67) return { ar: 'مطر متجمد', en: 'Freezing rain' };
      if (code >= 71 && code <= 77) return { ar: 'ثلوج', en: 'Snow' };
      if (code >= 80 && code <= 82) return { ar: 'زخات مطر', en: 'Rain showers' };
      if (code >= 95) return { ar: 'عاصفة رعدية', en: 'Thunderstorm' };
      return { ar: 'مستقر', en: 'Fair' };
    };

    const lat = encodeURIComponent(config.prayer.latitude);
    const lon = encodeURIComponent(config.prayer.longitude);

    setWeatherLoading(true);
    try {
      if (!isEmbeddedApk) {
        const res = await fetch(`/api/weather?lat=${lat}&lon=${lon}`);
        if (res.ok) {
          const data = await res.json();
          const fresh: WeatherData = {
            ...data,
            cityName: config.prayer.manualCityName,
            isFallback: false,
          };
          setWeather(fresh);
          persistSet(STORAGE_LAST_WEATHER, JSON.stringify(fresh));
          return;
        }
      }

      // Direct HTTPS fallback (used by standalone Android APK and if backend proxy fails)
      const directRes = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code&timezone=auto`,
      );
      if (!directRes.ok) throw new Error('Direct weather API failed');
      const raw = await directRes.json();
      const current = raw.current || {};
      const code = Number(current.weather_code ?? 0);
      const labels = mapWmo(code);
      const fresh: WeatherData = {
        temperatureC: Number(current.temperature_2m ?? 0),
        humidityPct: Number(current.relative_humidity_2m ?? 0),
        windKmh: Number(current.wind_speed_10m ?? 0),
        conditionCode: code,
        conditionAr: labels.ar,
        conditionEn: labels.en,
        fetchedAt: new Date().toISOString(),
        isFallback: false,
        cityName: config.prayer.manualCityName,
      };
      setWeather(fresh);
      persistSet(STORAGE_LAST_WEATHER, JSON.stringify(fresh));
    } catch {
      // Keep last cached weather marked as offline fallback
      setWeather((prev) => (prev ? { ...prev, isFallback: true } : null));
    } finally {
      setWeatherLoading(false);
    }
  }, [config.prayer.latitude, config.prayer.longitude, config.prayer.manualCityName]);

  useEffect(() => {
    refreshWeather();
  }, [refreshWeather]);

  const navigate = (next: AppView) => {
    setView(next);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const applyTheme = (theme: ThemePreset) => {
    setConfig((prev) => ({
      ...prev,
      themeId: theme.id,
      accentColor: theme.accentColor,
      secondaryAccent: theme.secondaryAccent,
      wallpaperUrl: theme.wallpaperUrl,
      speedometerStyle: theme.speedometerStyle,
      clockStyle: theme.clockStyle,
      iconShape: theme.iconShape,
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleSaveNamedDesign = (name: string) => {
    const newId = `design_${Date.now()}`;
    const saved: DriveDesignConfig = {
      ...config,
      id: newId,
      name,
      updatedAt: new Date().toISOString(),
    };
    setConfig(saved);
    setSavedDesigns((prev) => [saved, ...prev]);
    if (user) {
      saveDesignToCloud(saved)
        .then((rec) => setCloudDesigns((prev) => [rec, ...prev.filter((x) => x.id !== rec.id)]))
        .catch(() => {});
    }
  };

  const handleSignIn = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      console.error('Google Sign-In error:', error);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const handleResetAllData = () => {
    persistRemove(STORAGE_ACTIVE_CONFIG);
    persistRemove(STORAGE_SAVED_DESIGNS);
    persistRemove(STORAGE_FAVORITE_THEMES);
    persistRemove(STORAGE_LAST_WEATHER);
    persistRemove('driveos_adhkar_queue_v1');
    persistRemove('driveos_last_dhikr_v1');
    persistRemove('driveos_timed_adhkar_progress_v1');
    persistRemove('driveos_radio_last_station_v1');
    persistRemove('driveos_radio_favorites_v1');
    persistRemove('driveos_radio_volume_v1');
    setConfig(DEFAULT_DESIGN_CONFIG);
    setSavedDesigns([]);
    setFavoriteThemes(['mercedes-luxury', 'gold-edition']);
  };

  // Fullscreen live car cockpit mode
  if (view === 'cockpit') {
    return (
      <LiveCockpitScreen
        config={config}
        adhkarLibrary={adhkarLibrary}
        weather={weather}
        weatherLoading={weatherLoading}
        onRefreshWeather={refreshWeather}
        fullscreenMode
        onExitFullscreen={() => navigate('home')}
        onOpenSettings={() => navigate('settings')}
        onUpdateConfig={setConfig}
        onNavigateView={navigate}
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
    );
  }

  const navItems: Array<{ id: AppView; ar: string; en: string }> = [
    { id: 'home', ar: 'الرئيسية', en: 'Home' },
    { id: 'cars', ar: 'السيارات', en: 'Cars' },
    { id: 'designer', ar: 'المصمم', en: 'Designer' },
    { id: 'themes', ar: 'الثيمات', en: 'Themes' },
    { id: 'download', ar: 'التطبيق', en: 'App' },
  ];

  const isDownloadGroup = view === 'download' || view === 'guide' || view === 'faq';

  return (
    <div
      className={`min-h-screen bg-[#060709] text-[#F1F3F6] flex flex-col ${
        config.androidPrefs.tvRemoteMode ? 'tv-mode' : ''
      }`}
    >
      {/* Top Bar Contract: 3 clean zones — Wordmark | 5 nav links | 1 primary CTA */}
      <header className="sticky top-0 z-40 border-b border-white/8 bg-[#060709]/85 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand wordmark */}
          <button
            type="button"
            onClick={() => navigate('home')}
            className="text-lg font-bold tracking-[0.16em] text-white whitespace-nowrap shrink-0"
            style={{ fontFamily: 'Outfit, sans-serif' }}
          >
            DRIVE OS
          </button>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-7" aria-label="Primary navigation">
            {navItems.map((item) => {
              const active = item.id === 'download' ? isDownloadGroup : view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.id)}
                  className={`text-sm font-medium whitespace-nowrap shrink-0 pb-0.5 transition-colors border-b ${
                    active
                      ? 'text-white border-white'
                      : 'text-zinc-400 border-transparent hover:text-white'
                  }`}
                >
                  {lang === 'ar' ? item.ar : item.en}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action + mobile menu button */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => navigate('cockpit')}
              className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-opacity hover:opacity-95"
              style={{ backgroundColor: config.accentColor }}
            >
              <Play size={13} />
              <span>{lang === 'ar' ? 'تشغيل الشاشة' : 'Launch OS'}</span>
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

        {/* Mobile Menu Drawer */}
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
              <button type="button" onClick={() => navigate('settings')} className="px-3 py-2 rounded-lg bg-white/6 text-zinc-200">
                {lang === 'ar' ? 'الإعدادات' : 'Settings'}
              </button>
              <button type="button" onClick={() => navigate('account')} className="px-3 py-2 rounded-lg bg-white/6 text-zinc-200">
                {lang === 'ar' ? 'الحساب' : 'Account'}
              </button>
              <button type="button" onClick={() => navigate('guide')} className="px-3 py-2 rounded-lg bg-white/6 text-zinc-200">
                {lang === 'ar' ? 'شرح التثبيت' : 'Guide'}
              </button>
              <button type="button" onClick={() => navigate('admin')} className="px-3 py-2 rounded-lg bg-white/6 text-zinc-200">
                {lang === 'ar' ? 'الإدارة' : 'Admin'}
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

      {/* Main Viewport */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 md:pt-8">
        {view === 'home' && (
          <HomeView
            config={config}
            themes={themes}
            adhkarLibrary={adhkarLibrary}
            weather={weather}
            weatherLoading={weatherLoading}
            onRefreshWeather={refreshWeather}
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
            onRefreshWeather={refreshWeather}
            onUpdateConfig={setConfig}
            onSaveNamedDesign={handleSaveNamedDesign}
            onImportConfig={(imported) => setConfig(imported)}
            onLaunchCockpit={() => navigate('cockpit')}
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
            onUpdateConfig={setConfig}
            onResetAllData={handleResetAllData}
          />
        )}

        {view === 'account' && (
          <AccountView
            config={config}
            user={user}
            authReady={authReady}
            localDesigns={savedDesigns}
            cloudDesigns={cloudDesigns}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onLoadDesign={(d) => {
              setConfig(d);
              navigate('designer');
            }}
            onDeleteLocalDesign={(id) =>
              setSavedDesigns((prev) => prev.filter((d) => d.id !== id))
            }
            onSyncDesignToCloud={async (d) => {
              const rec = await saveDesignToCloud(d);
              setCloudDesigns((prev) => [rec, ...prev.filter((x) => x.id !== rec.id)]);
            }}
            onDeleteCloudDesign={async (id) => {
              await deleteDesignFromCloud(id);
              setCloudDesigns((prev) => prev.filter((c) => c.id !== id));
            }}
          />
        )}

        {view === 'admin' && (
          <AdminView
            config={config}
            user={user}
            themes={themes}
            adhkarLibrary={adhkarLibrary}
            release={release}
            onSignIn={handleSignIn}
            onAddTheme={async (theme) => {
              await upsertCloudTheme(theme);
              setThemes((prev) => [...prev, theme]);
            }}
            onDeleteTheme={async (id) => {
              await deleteCloudTheme(id).catch(() => {});
              setThemes((prev) => prev.filter((t) => t.id !== id));
            }}
            onAddDhikr={async (entry) => {
              await upsertCloudDhikr(entry);
              setAdhkarLibrary((prev) => [...prev, entry]);
            }}
            onDeleteDhikr={async (id) => {
              await deleteCloudDhikr(id).catch(() => {});
              setAdhkarLibrary((prev) => prev.filter((a) => a.id !== id));
            }}
            onUpdateRelease={async (rel) => {
              await upsertCloudRelease(rel);
              setRelease(rel);
            }}
          />
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-white/8 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-1">
            <div className="font-bold tracking-[0.16em] text-sm text-white" style={{ fontFamily: 'Outfit, sans-serif' }}>
              DRIVE OS
            </div>
            <p className="text-xs text-zinc-500">
              {lang === 'ar'
                ? 'منصة تصميم وتشغيل واجهات السيارات وشاشات العرض الذكية · جميع الحقوق محفوظة 2026'
                : 'Smart automotive cockpit design & launcher platform · © 2026 DRIVE OS'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-zinc-400">
            <button type="button" onClick={() => navigate('guide')} className="hover:text-white transition-colors">
              {lang === 'ar' ? 'شرح التثبيت' : 'Install Guide'}
            </button>
            <button type="button" onClick={() => navigate('faq')} className="hover:text-white transition-colors">
              {lang === 'ar' ? 'الأسئلة الشائعة' : 'FAQ'}
            </button>
            <button type="button" onClick={() => navigate('settings')} className="hover:text-white transition-colors">
              {lang === 'ar' ? 'الإعدادات' : 'Settings'}
            </button>
            <button type="button" onClick={() => navigate('account')} className="hover:text-white transition-colors">
              {lang === 'ar' ? 'الحساب والتصاميم' : 'Account'}
            </button>
            <button type="button" onClick={() => navigate('admin')} className="hover:text-white transition-colors">
              {lang === 'ar' ? 'الإدارة' : 'Admin'}
            </button>
            <button
              type="button"
              onClick={() =>
                setConfig((prev) => ({
                  ...prev,
                  language: prev.language === 'ar' ? 'en' : 'ar',
                }))
              }
              className="text-zinc-300 hover:text-white font-medium transition-colors"
            >
              {lang === 'ar' ? 'English' : 'العربية'}
            </button>
          </div>
        </div>
      </footer>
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
