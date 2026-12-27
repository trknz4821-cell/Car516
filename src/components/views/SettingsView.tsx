import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CarFront,
  Clock,
  Eye,
  EyeOff,
  Gauge,
  Grid2x2,
  LocateFixed,
  MapPin,
  Plus,
  RotateCcw,
  Star,
  Trash2,
} from 'lucide-react';
import {
  AsrSchool,
  CityOption,
  DhikrCategory,
  DriveDesignConfig,
  PrayerMethodId,
} from '../../types/driveos';
import { CITIES } from '../../data/cities';
import { DHIKR_CATEGORIES } from '../../data/adhkar';
import { CAR_ASSETS, CAR_BRANDS, CAR_MODELS } from '../../data/cars';
import { PRAYER_METHODS } from '../../utils/prayerTimes';
import { findNearestCity } from '../../utils/weatherLogic';
import { persistRemove } from '../../utils/storage';
import { AppIcon } from '../icons/AppIcon';
import { CitySearchModal } from '../cockpit/CitySearchModal';
import { GpsLocationState } from '../../hooks/useGpsLocation';
import { getGpsStatusMeta } from '../../utils/gpsEngine';
import { UseRearCameraResult } from '../../hooks/useRearCamera';
import { DEFAULT_REAR_CAMERA_SETTINGS } from '../../data/defaults';
import { RearCameraSettingsView } from './RearCameraSettingsView';
import { ColorThemeStudio } from '../settings/ColorThemeStudio';
import {
  CustomColorTheme,
  DEFAULT_CUSTOM_THEME,
  SavedCustomTheme,
} from '../../utils/colorTheme';
import { DEFAULT_SMART_PREFS, PerformanceTier } from '../../utils/smartPrefs';

interface SettingsViewProps {
  config: DriveDesignConfig;
  gpsState?: GpsLocationState;
  rearCamera?: UseRearCameraResult;
  onUpdateConfig: (updater: (prev: DriveDesignConfig) => DriveDesignConfig) => void;
  onResetAllData: () => void;
  savedColorThemes?: SavedCustomTheme[];
  onChangeCustomColors?: (next: CustomColorTheme) => void;
  onSaveNamedColorTheme?: (name: string, theme: CustomColorTheme) => void;
  onDeleteSavedColorTheme?: (id: string) => void;
  onResetDefaultColors?: () => void;
}

const ACCENT_OPTIONS = ['#3B82F6', '#D4AF37', '#10B981', '#EF4444', '#A855F7', '#06B6D4'];

export const SettingsView: React.FC<SettingsViewProps> = ({
  config,
  gpsState,
  rearCamera,
  onUpdateConfig,
  onResetAllData,
  savedColorThemes = [],
  onChangeCustomColors,
  onSaveNamedColorTheme,
  onDeleteSavedColorTheme,
  onResetDefaultColors,
}) => {
  const lang = config.language;
  const [gpsMessage, setGpsMessage] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [newAppName, setNewAppName] = useState('');
  const [newAppUrl, setNewAppUrl] = useState('');
  const [cityModalOpen, setCityModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<
    'colors' | 'display' | 'clock' | 'car' | 'apps' | 'gps' | 'camera' | 'prayer' | 'adhkar' | 'android'
  >('colors');

  const nativeBridge =
    typeof window !== 'undefined'
      ? (
          window as unknown as {
            DriveOsNative?: {
              setAutoLaunchOnBoot?: (v: boolean) => void;
              setKeepScreenAwake?: (v: boolean) => void;
              openHomeLauncherSettings?: () => void;
              openLocationSettings?: () => void;
              isLocationEnabled?: () => boolean;
            };
          }
        ).DriveOsNative
      : undefined;

  const handleDetectGpsCity = () => {
    if (gpsState) {
      setGpsMessage(lang === 'ar' ? 'جارٍ تحديد الموقع بدقة عالية...' : 'Locating with high accuracy...');
      gpsState.requestOneShot((city, fix) => {
        const name = lang === 'ar' ? city.nameAr : city.nameEn;
        onUpdateConfig((prev) => ({
          ...prev,
          prayer: {
            ...prev.prayer,
            useGps: true,
            cityId: city.id,
            latitude: city.latitude,
            longitude: city.longitude,
            timezoneOffsetHours: city.timezoneOffsetHours,
            manualCityName: name,
          },
          updatedAt: new Date().toISOString(),
        }));
        const accPart =
          typeof fix.accuracyM === 'number' && Number.isFinite(fix.accuracyM)
            ? lang === 'ar'
              ? ` · الدقة ±${Math.round(fix.accuracyM)} م`
              : ` · ±${Math.round(fix.accuracyM)} m`
            : '';
        setGpsMessage(
          lang === 'ar'
            ? `تم تحديد الموقع: ${name} (${city.latitude.toFixed(4)}, ${city.longitude.toFixed(4)})${accPart}`
            : `Location locked: ${name} (${city.latitude.toFixed(4)}, ${city.longitude.toFixed(4)})${accPart}`,
        );
      });
      return;
    }
    if (nativeBridge?.isLocationEnabled && !nativeBridge.isLocationEnabled()) {
      setGpsMessage(
        lang === 'ar'
          ? 'تعذر تحديد الموقع: خدمة الموقع مغلقة في إعدادات Android.'
          : 'Location is disabled in Android system settings.',
      );
      return;
    }
    if (!('geolocation' in navigator)) {
      setGpsMessage(lang === 'ar' ? 'تعذر تحديد الموقع: الجهاز لا يدعم GPS.' : 'Geolocation unavailable.');
      return;
    }
    setGpsMessage(lang === 'ar' ? 'جارٍ تحديد الموقع...' : 'Locating...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lon = Number(pos.coords.longitude.toFixed(5));
        const nearest = findNearestCity(lat, lon, CITIES);
        const tzOffset =
          nearest && nearest.city.countryEn === 'Saudi Arabia' && nearest.distanceKm <= 100
            ? 3
            : -new Date().getTimezoneOffset() / 60;
        const resolvedName =
          nearest && nearest.distanceKm <= 45
            ? lang === 'ar'
              ? nearest.city.nameAr
              : nearest.city.nameEn
            : nearest
              ? lang === 'ar'
                ? `${nearest.city.nameAr} (قريب)`
                : `${nearest.city.nameEn} (Nearby)`
              : lang === 'ar'
                ? 'موقع GPS'
                : 'GPS Location';
        onUpdateConfig((prev) => ({
          ...prev,
          prayer: {
            ...prev.prayer,
            useGps: true,
            cityId: nearest && nearest.distanceKm <= 45 ? nearest.city.id : `gps_${lat.toFixed(2)}_${lon.toFixed(2)}`,
            latitude: lat,
            longitude: lon,
            timezoneOffsetHours: tzOffset,
            manualCityName: resolvedName,
          },
          updatedAt: new Date().toISOString(),
        }));
        const accPart =
          typeof pos.coords.accuracy === 'number' && Number.isFinite(pos.coords.accuracy)
            ? lang === 'ar'
              ? ` · الدقة ±${Math.round(pos.coords.accuracy)} م`
              : ` · ±${Math.round(pos.coords.accuracy)} m`
            : '';
        setGpsMessage(
          lang === 'ar'
            ? `تم تحديث الموقع إلى ${resolvedName} (${lat.toFixed(4)}, ${lon.toFixed(4)})${accPart}`
            : `Updated location to ${resolvedName} (${lat.toFixed(4)}, ${lon.toFixed(4)})${accPart}`,
        );
      },
      () => {
        setGpsMessage(
          lang === 'ar'
            ? 'تعذر تحديد الموقع. يرجى اختيار المدينة يدوياً أو منح صلاحية الموقع.'
            : 'Location denied. Pick a city manually or allow permission.',
        );
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 14_000 },
    );
  };

  const handleAddApp = () => {
    const cleanName = newAppName.trim();
    const cleanUrl = newAppUrl.trim();
    if (!cleanName) return;
    const normalizedUrl = cleanUrl
      ? /^https?:\/\//i.test(cleanUrl)
        ? cleanUrl
        : `https://${cleanUrl}`
      : undefined;
    onUpdateConfig((prev) => ({
      ...prev,
      apps: [
        ...prev.apps,
        {
          id: `custom-${Date.now()}`,
          name: cleanName,
          nameAr: cleanName,
          packageName: '',
          webUrl: normalizedUrl,
          iconKey: 'chrome',
          accent: prev.accentColor,
          favorite: false,
          folderId: null,
          visible: true,
        },
      ],
      updatedAt: new Date().toISOString(),
    }));
    setNewAppName('');
    setNewAppUrl('');
  };

  const moveApp = (appId: string, dir: -1 | 1) => {
    onUpdateConfig((prev) => {
      const list = [...prev.apps];
      const idx = list.findIndex((a) => a.id === appId);
      const nextIdx = idx + dir;
      if (idx < 0 || nextIdx < 0 || nextIdx >= list.length) return prev;
      [list[idx], list[nextIdx]] = [list[nextIdx], list[idx]];
      return { ...prev, apps: list, updatedAt: new Date().toISOString() };
    });
  };

  const selectedBrandId = config.carSelection?.brandId || 'mercedes';
  const brandModels = CAR_MODELS.filter((m) => m.brandId === selectedBrandId);
  const selectedModel =
    brandModels.find((m) => m.id === config.carSelection?.modelId) || brandModels[0] || CAR_MODELS[0];

  const tabs: Array<{ id: typeof activeTab; ar: string; en: string }> = [
    { id: 'colors', ar: 'الألوان والثيمات', en: 'Colors' },
    { id: 'display', ar: 'العرض', en: 'Display' },
    { id: 'clock', ar: 'الساعة', en: 'Clock' },
    { id: 'car', ar: 'السيارة', en: 'Vehicle' },
    { id: 'apps', ar: 'التطبيقات', en: 'Apps' },
    { id: 'gps', ar: 'GPS', en: 'GPS' },
    { id: 'camera', ar: 'الكاميرا الخلفية', en: 'Rear Camera' },
    { id: 'prayer', ar: 'الصلاة', en: 'Prayer' },
    { id: 'adhkar', ar: 'الأذكار ودعاء السفر', en: 'Adhkar & Dua' },
    { id: 'android', ar: 'الأداء والذكاء', en: 'System & Smart' },
  ];

  return (
    <div className="space-y-6 pb-16 max-w-5xl">
      <div>
        <h1 className="text-3xl font-bold text-white">
          {lang === 'ar' ? 'إعدادات DRIVE OS' : 'DRIVE OS Settings'}
        </h1>
        <p className="text-sm text-zinc-400 mt-1">
          {lang === 'ar'
            ? 'تُحفظ جميع الإعدادات تلقائياً داخل ذاكرة الجهاز الدائمة وتستمر بعد إغلاق التطبيق أو إعادة تشغيل الشاشة.'
            : 'Every setting saves automatically to persistent device storage across restarts.'}
        </p>
      </div>

      {/* Category Navigation Bar */}
      <div className="flex flex-wrap gap-1.5 p-1.5 rounded-2xl bg-white/[0.04] border border-white/10">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
              activeTab === tab.id
                ? 'text-white shadow-sm'
                : 'text-zinc-400 hover:text-white hover:bg-white/[0.06]'
            }`}
            style={activeTab === tab.id ? { backgroundColor: config.accentColor } : undefined}
          >
            {lang === 'ar' ? tab.ar : tab.en}
          </button>
        ))}
      </div>

      {/* ==================== FULL CUSTOM COLOR STUDIO ==================== */}
      {activeTab === 'colors' && (
        <section className="glass-panel rounded-2xl p-5 sm:p-6">
          <ColorThemeStudio
            lang={lang}
            theme={config.customColors || DEFAULT_CUSTOM_THEME}
            savedThemes={savedColorThemes}
            onChangeTheme={(next) => {
              if (onChangeCustomColors) {
                onChangeCustomColors(next);
              } else {
                onUpdateConfig((p) => ({
                  ...p,
                  accentColor: next.selectedBg,
                  customColors: next,
                  updatedAt: new Date().toISOString(),
                }));
              }
            }}
            onSaveNamedTheme={(name, theme) => onSaveNamedColorTheme?.(name, theme)}
            onDeleteSavedTheme={(id) => onDeleteSavedColorTheme?.(id)}
            onResetDefaultColors={() => {
              if (onResetDefaultColors) {
                onResetDefaultColors();
              } else {
                onUpdateConfig((p) => ({
                  ...p,
                  customColors: { ...DEFAULT_CUSTOM_THEME },
                  updatedAt: new Date().toISOString(),
                }));
              }
            }}
          />
        </section>
      )}

      {/* ==================== DISPLAY & LANGUAGE ==================== */}
      {activeTab === 'display' && (
        <section className="glass-panel rounded-2xl p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-white/8">
            <div>
              <h2 className="text-lg font-bold text-white">
                {lang === 'ar' ? 'اللغة والاتجاه' : 'Language & Direction'}
              </h2>
            </div>
            <div className="flex items-center gap-1 p-1 bg-white/[0.04] rounded-xl border border-white/10">
              <button
                type="button"
                onClick={() => onUpdateConfig((p) => ({ ...p, language: 'ar' }))}
                className={`px-4 py-2 text-xs font-semibold rounded-lg ${
                  lang === 'ar' ? 'bg-white/18 text-white' : 'text-zinc-400'
                }`}
              >
                العربية (RTL)
              </button>
              <button
                type="button"
                onClick={() => onUpdateConfig((p) => ({ ...p, language: 'en' }))}
                className={`px-4 py-2 text-xs font-semibold rounded-lg ${
                  lang === 'en' ? 'bg-white/18 text-white' : 'text-zinc-400'
                }`}
              >
                English (LTR)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 text-xs">
            <div className="space-y-2">
              <div className="text-zinc-300 font-medium">
                {lang === 'ar' ? 'حجم العناصر والخطوط' : 'UI Element Scale'}
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    ['compact', lang === 'ar' ? 'مدمج' : 'Compact'],
                    ['normal', lang === 'ar' ? 'متوسط' : 'Normal'],
                    ['large', lang === 'ar' ? 'كبير' : 'Large'],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => onUpdateConfig((p) => ({ ...p, uiScale: val }))}
                    className={`py-2.5 rounded-xl border font-semibold ${
                      config.uiScale === val
                        ? 'bg-white/15 border-white/30 text-white'
                        : 'bg-white/[0.03] border-white/10 text-zinc-400'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-zinc-300 font-medium">
                {lang === 'ar' ? 'توزيع اليمين واليسار' : 'Split Layout Side'}
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => onUpdateConfig((p) => ({ ...p, splitLayout: 'speed-left' }))}
                  className={`py-2.5 rounded-xl border font-semibold ${
                    config.splitLayout === 'speed-left'
                      ? 'bg-white/15 border-white/30 text-white'
                      : 'bg-white/[0.03] border-white/10 text-zinc-400'
                  }`}
                >
                  {lang === 'ar' ? 'العداد يساراً' : 'Speed Left'}
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateConfig((p) => ({ ...p, splitLayout: 'speed-right' }))}
                  className={`py-2.5 rounded-xl border font-semibold ${
                    config.splitLayout === 'speed-right'
                      ? 'bg-white/15 border-white/30 text-white'
                      : 'bg-white/[0.03] border-white/10 text-zinc-400'
                  }`}
                >
                  {lang === 'ar' ? 'العداد يميناً' : 'Speed Right'}
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs text-zinc-300 font-medium">
              {lang === 'ar' ? 'لون الإضاءة المحيطية' : 'Ambient Accent Color'}
            </div>
            <div className="flex flex-wrap gap-2.5">
              {ACCENT_OPTIONS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => onUpdateConfig((p) => ({ ...p, accentColor: hex }))}
                  aria-label={hex}
                  className={`w-10 h-10 rounded-full border-2 transition-transform ${
                    config.accentColor === hex ? 'scale-110 border-white' : 'border-white/20'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-2 border-t border-white/8">
            <label className="flex items-center justify-between p-3.5 rounded-xl bg-white/[0.04] cursor-pointer">
              <span className="text-zinc-200 font-medium">
                {lang === 'ar' ? 'الوضع الليلي الداكن (مريح للعين ليلاً)' : 'Night Dark Mode'}
              </span>
              <input
                type="checkbox"
                checked={config.nightMode}
                onChange={(e) => onUpdateConfig((p) => ({ ...p, nightMode: e.target.checked }))}
                className="w-4 h-4 accent-blue-500"
              />
            </label>
            <div className="flex items-center justify-between p-3.5 rounded-xl bg-white/[0.04]">
              <span className="text-zinc-200 font-medium">
                {lang === 'ar' ? 'الخلفية' : 'Background'}
              </span>
              <select
                value={config.wallpaperUrl}
                onChange={(e) => onUpdateConfig((p) => ({ ...p, wallpaperUrl: e.target.value }))}
                className="rounded-lg bg-[#0D1016] border border-white/12 px-2.5 py-1 text-white"
              >
                <option value={CAR_ASSETS.carbonWallpaper}>{lang === 'ar' ? 'كربون داكن' : 'Carbon'}</option>
                <option value={CAR_ASSETS.horizonWallpaper}>{lang === 'ar' ? 'أفق ليلي' : 'Horizon'}</option>
                <option value="">{lang === 'ar' ? 'أسود صافي' : 'Pure Black'}</option>
              </select>
            </div>
          </div>
        </section>
      )}

      {/* ==================== CLOCK (12h / 24h) ==================== */}
      {activeTab === 'clock' && (
        <section className="glass-panel rounded-2xl p-6 space-y-5">
          <div className="flex items-center gap-2">
            <Clock size={20} style={{ color: config.accentColor }} />
            <h2 className="text-lg font-bold text-white">
              {lang === 'ar' ? 'إعدادات الساعة والتاريخ' : 'Clock & Date Settings'}
            </h2>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => onUpdateConfig((p) => ({ ...p, clockFormat: '12h' }))}
              className={`p-4 rounded-2xl border text-center transition-all ${
                config.clockFormat === '12h'
                  ? 'border-blue-400 bg-blue-500/15 text-white'
                  : 'border-white/10 bg-white/[0.03] text-zinc-400 hover:bg-white/[0.07]'
              }`}
            >
              <div className="text-2xl font-bold font-display-num" dir="ltr">05:30 PM</div>
              <div className="text-xs mt-1 font-semibold">
                {lang === 'ar' ? 'نظام 12 ساعة (ص / م)' : '12-Hour (AM / PM)'}
              </div>
            </button>

            <button
              type="button"
              onClick={() => onUpdateConfig((p) => ({ ...p, clockFormat: '24h' }))}
              className={`p-4 rounded-2xl border text-center transition-all ${
                config.clockFormat === '24h'
                  ? 'border-blue-400 bg-blue-500/15 text-white'
                  : 'border-white/10 bg-white/[0.03] text-zinc-400 hover:bg-white/[0.07]'
              }`}
            >
              <div className="text-2xl font-bold font-display-num" dir="ltr">17:30</div>
              <div className="text-xs mt-1 font-semibold">
                {lang === 'ar' ? 'نظام 24 ساعة' : '24-Hour Format'}
              </div>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-2 border-t border-white/8">
            <label className="flex items-center justify-between p-3.5 rounded-xl bg-white/[0.04] cursor-pointer">
              <span className="text-zinc-200">{lang === 'ar' ? 'إظهار التاريخ الميلادي' : 'Show Gregorian Date'}</span>
              <input
                type="checkbox"
                checked={config.widgets.date}
                onChange={(e) =>
                  onUpdateConfig((p) => ({ ...p, widgets: { ...p.widgets, date: e.target.checked } }))
                }
                className="w-4 h-4 accent-blue-500"
              />
            </label>
            <label className="flex items-center justify-between p-3.5 rounded-xl bg-white/[0.04] cursor-pointer">
              <span className="text-zinc-200">{lang === 'ar' ? 'إظهار التاريخ الهجري' : 'Show Hijri Date'}</span>
              <input
                type="checkbox"
                checked={config.widgets.hijriDate}
                onChange={(e) =>
                  onUpdateConfig((p) => ({ ...p, widgets: { ...p.widgets, hijriDate: e.target.checked } }))
                }
                className="w-4 h-4 accent-blue-500"
              />
            </label>
          </div>
        </section>
      )}

      {/* ==================== VEHICLE SETTINGS ==================== */}
      {activeTab === 'car' && (
        <section className="glass-panel rounded-2xl p-6 space-y-5">
          <div className="flex items-center gap-2">
            <CarFront size={20} style={{ color: config.accentColor }} />
            <h2 className="text-lg font-bold text-white">
              {lang === 'ar' ? 'إعدادات السيارة (القديمة والحديثة 1995–2026)' : 'Vehicle Settings (1995–2026)'}
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            <div className="space-y-1.5">
              <label className="text-zinc-400 block">{lang === 'ar' ? 'الشركة' : 'Brand'}</label>
              <select
                value={selectedBrandId}
                onChange={(e) => {
                  const brand = CAR_BRANDS.find((b) => b.id === e.target.value);
                  const first = CAR_MODELS.find((m) => m.brandId === e.target.value);
                  if (!brand || !first) return;
                  onUpdateConfig((p) => ({
                    ...p,
                    carSelection: {
                      brandId: brand.id,
                      brandName: brand.name,
                      modelId: first.id,
                      modelName: first.name,
                      year: first.years[0] ?? 2025,
                      trim: first.trims[0]?.name || 'Standard',
                      colorHex: first.colors[0]?.hex || '#14171D',
                      colorName: lang === 'ar' ? first.colors[0]?.nameAr || '' : first.colors[0]?.nameEn || '',
                      bodyType: first.bodyType,
                      showRepresentativeImage: Boolean(first.representativeImage),
                      representativeImageUrl: first.representativeImage || '',
                    },
                  }));
                }}
                className="w-full rounded-xl bg-[#0D1016] border border-white/12 px-3 py-2 text-white"
              >
                {CAR_BRANDS.map((b) => (
                  <option key={b.id} value={b.id}>
                    {lang === 'ar' ? `${b.nameAr} (${b.name})` : b.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-zinc-400 block">{lang === 'ar' ? 'الموديل' : 'Model'}</label>
              <select
                value={selectedModel.id}
                onChange={(e) => {
                  const model = CAR_MODELS.find((m) => m.id === e.target.value);
                  const brand = CAR_BRANDS.find((b) => b.id === selectedBrandId);
                  if (!model || !brand) return;
                  onUpdateConfig((p) => ({
                    ...p,
                    carSelection: {
                      brandId: brand.id,
                      brandName: brand.name,
                      modelId: model.id,
                      modelName: model.name,
                      year: model.years[0] ?? 2025,
                      trim: model.trims[0]?.name || 'Standard',
                      colorHex: p.carSelection?.colorHex || '#14171D',
                      colorName: p.carSelection?.colorName || 'Obsidian Black',
                      bodyType: model.bodyType,
                      showRepresentativeImage: Boolean(model.representativeImage),
                      representativeImageUrl: model.representativeImage || '',
                    },
                  }));
                }}
                className="w-full rounded-xl bg-[#0D1016] border border-white/12 px-3 py-2 text-white"
              >
                {brandModels.map((m) => (
                  <option key={m.id} value={m.id}>
                    {lang === 'ar' ? `${m.nameAr} (${m.name})` : m.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-zinc-400 block">{lang === 'ar' ? 'سنة الصنع' : 'Year'}</label>
              <select
                value={config.carSelection?.year || selectedModel.years[0]}
                onChange={(e) =>
                  onUpdateConfig((p) =>
                    p.carSelection
                      ? { ...p, carSelection: { ...p.carSelection, year: Number(e.target.value) } }
                      : p,
                  )
                }
                className="w-full rounded-xl bg-[#0D1016] border border-white/12 px-3 py-2 text-white font-display-num"
              >
                {selectedModel.years.map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-zinc-400 block">{lang === 'ar' ? 'اللون' : 'Color'}</label>
              <select
                value={config.carSelection?.colorHex || '#14171D'}
                onChange={(e) => {
                  const found = selectedModel.colors.find((c) => c.hex === e.target.value);
                  onUpdateConfig((p) =>
                    p.carSelection
                      ? {
                          ...p,
                          carSelection: {
                            ...p.carSelection,
                            colorHex: e.target.value,
                            colorName: found ? (lang === 'ar' ? found.nameAr : found.nameEn) : e.target.value,
                          },
                        }
                      : p,
                  );
                }}
                className="w-full rounded-xl bg-[#0D1016] border border-white/12 px-3 py-2 text-white"
              >
                {selectedModel.colors.map((c) => (
                  <option key={c.id} value={c.hex}>
                    {lang === 'ar' ? c.nameAr : c.nameEn}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <label className="flex items-center justify-between p-3.5 rounded-xl bg-white/[0.04] text-xs cursor-pointer">
            <span className="text-zinc-200">
              {lang === 'ar' ? 'إظهار السيارة من الخلف في الشاشة الرئيسية' : 'Show rear-view car on cockpit'}
            </span>
            <input
              type="checkbox"
              checked={config.widgets.carImage}
              onChange={(e) =>
                onUpdateConfig((p) => ({ ...p, widgets: { ...p.widgets, carImage: e.target.checked } }))
              }
              className="w-4 h-4 accent-blue-500"
            />
          </label>
        </section>
      )}

      {/* ==================== APPS MANAGEMENT ==================== */}
      {activeTab === 'apps' && (
        <section className="glass-panel rounded-2xl p-6 space-y-5">
          <div className="flex items-center gap-2">
            <Grid2x2 size={20} style={{ color: config.accentColor }} />
            <h2 className="text-lg font-bold text-white">
              {lang === 'ar' ? 'إدارة التطبيقات (إضافة / إخفاء / ترتيب / مفضلة)' : 'Manage Apps'}
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs pb-4 border-b border-white/8">
            <input
              type="text"
              value={newAppName}
              onChange={(e) => setNewAppName(e.target.value)}
              placeholder={lang === 'ar' ? 'اسم التطبيق...' : 'App name...'}
              className="rounded-xl bg-white/[0.05] border border-white/12 px-3 py-2 text-white"
            />
            <input
              type="text"
              value={newAppUrl}
              onChange={(e) => setNewAppUrl(e.target.value)}
              placeholder={lang === 'ar' ? 'الرابط (اختياري)...' : 'URL (optional)...'}
              className="rounded-xl bg-white/[0.05] border border-white/12 px-3 py-2 text-white"
              dir="ltr"
            />
            <button
              type="button"
              onClick={handleAddApp}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 font-semibold text-white"
              style={{ backgroundColor: config.accentColor }}
            >
              <Plus size={14} />
              <span>{lang === 'ar' ? 'إضافة تطبيق' : 'Add App'}</span>
            </button>
          </div>

          <div className="space-y-2">
            {config.apps.map((app, idx) => (
              <div
                key={app.id}
                className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-white/[0.03] border border-white/8"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <AppIcon
                    iconKey={app.iconKey}
                    accent={app.accent}
                    shape={config.iconShape}
                    size="sm"
                    iconDataUrl={app.iconDataUrl}
                    label={lang === 'ar' ? app.nameAr : app.name}
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white truncate">
                      {lang === 'ar' ? app.nameAr : app.name}
                    </div>
                    <div className="text-[11px] text-zinc-500 truncate" dir="ltr">
                      {app.packageName || app.webUrl || ''}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateConfig((p) => ({
                        ...p,
                        apps: p.apps.map((a) => (a.id === app.id ? { ...a, favorite: !a.favorite } : a)),
                      }))
                    }
                    className="p-2 rounded-lg hover:bg-white/10"
                    aria-label="Favorite"
                  >
                    <Star size={14} className={app.favorite ? 'fill-amber-400 text-amber-400' : 'text-zinc-500'} />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateConfig((p) => ({
                        ...p,
                        apps: p.apps.map((a) => (a.id === app.id ? { ...a, visible: !a.visible } : a)),
                      }))
                    }
                    className="p-2 rounded-lg hover:bg-white/10 text-zinc-300"
                    aria-label="Toggle visibility"
                  >
                    {app.visible ? <Eye size={14} /> : <EyeOff size={14} className="text-rose-400" />}
                  </button>
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveApp(app.id, -1)}
                    className="p-2 rounded-lg hover:bg-white/10 disabled:opacity-30 text-zinc-300"
                    aria-label="Move up"
                  >
                    <ArrowUp size={14} />
                  </button>
                  <button
                    type="button"
                    disabled={idx === config.apps.length - 1}
                    onClick={() => moveApp(app.id, 1)}
                    className="p-2 rounded-lg hover:bg-white/10 disabled:opacity-30 text-zinc-300"
                    aria-label="Move down"
                  >
                    <ArrowDown size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ==================== GPS SETTINGS ==================== */}
      {activeTab === 'gps' && (
        <section className="glass-panel rounded-2xl p-6 space-y-5">
          <div className="flex items-center gap-2">
            <Gauge size={20} style={{ color: config.accentColor }} />
            <h2 className="text-lg font-bold text-white">
              {lang === 'ar' ? 'إعدادات GPS وعداد السرعة' : 'GPS & Speedometer Settings'}
            </h2>
          </div>

          <label className="flex items-center justify-between p-4 rounded-2xl bg-white/[0.04] border border-white/10 cursor-pointer">
            <div>
              <div className="text-sm font-bold text-white">
                {lang === 'ar' ? 'تفعيل قراءة GPS للسرعة تلقائياً' : 'Auto-enable GPS speedometer'}
              </div>
              <div className="text-xs text-zinc-400 mt-0.5">
                {lang === 'ar'
                  ? 'يُحفظ اختيارك دائماً عند إغلاق التطبيق أو إعادة تشغيل الشاشة. لا يعرض التطبيق أي سرعة وهمية.'
                  : 'Your preference persists across restarts. No simulated speed is ever shown.'}
              </div>
            </div>
            <input
              type="checkbox"
              checked={config.gpsEnabled}
              onChange={(e) => onUpdateConfig((p) => ({ ...p, gpsEnabled: e.target.checked }))}
              className="w-5 h-5 accent-blue-500"
            />
          </label>

          {gpsState && (() => {
            const meta = getGpsStatusMeta(gpsState.status, gpsState.accuracyM, lang);
            return (
              <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2.5">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: meta.color }} />
                  <span className="font-bold text-white">{meta.label}</span>
                  {meta.refining && gpsState.status === 'active' && (
                    <span className="text-amber-300">
                      {lang === 'ar' ? '· جارٍ تحسين الدقة...' : '· Refining accuracy...'}
                    </span>
                  )}
                </div>
                {gpsState.fix && (
                  <span className="font-display-num text-zinc-400" dir="ltr">
                    {gpsState.fix.latitude.toFixed(5)}, {gpsState.fix.longitude.toFixed(5)}
                  </span>
                )}
              </div>
            );
          })()}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleDetectGpsCity}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-white"
              style={{ backgroundColor: config.accentColor }}
            >
              <LocateFixed size={14} />
              <span>{lang === 'ar' ? 'تحديث موقع الصلاة والطقس عبر GPS' : 'Update city from GPS'}</span>
            </button>
            <button
              type="button"
              onClick={() => setCityModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white"
            >
              <MapPin size={14} />
              <span>{lang === 'ar' ? 'اختيار المدينة يدوياً' : 'Pick City Manually'}</span>
            </button>
            {nativeBridge?.openLocationSettings && (
              <button
                type="button"
                onClick={() => nativeBridge.openLocationSettings?.()}
                className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white"
              >
                {lang === 'ar' ? 'فتح إعدادات الموقع في Android' : 'Open Android Location Settings'}
              </button>
            )}
          </div>
          {gpsMessage && (
            <p className="text-xs text-blue-200 bg-blue-500/10 border border-blue-500/20 rounded-xl px-3.5 py-2">
              {gpsMessage}
            </p>
          )}
        </section>
      )}

      {/* ==================== PRAYER SETTINGS ==================== */}
      {activeTab === 'prayer' && (
        <section className="glass-panel rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-white">
                {lang === 'ar' ? 'مواقيت الصلاة والموقع (تعمل بدون إنترنت)' : 'Prayer Times (Offline Ready)'}
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                {lang === 'ar'
                  ? 'يتم حفظ آخر موقع وإعدادات الحساب محلياً لحساب المواقيت فلكياً دون حاجة للإنترنت.'
                  : 'Saves coordinates locally and computes astronomical times offline.'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleDetectGpsCity}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-white"
              style={{ backgroundColor: config.accentColor }}
            >
              <LocateFixed size={14} />
              <span>{lang === 'ar' ? 'تحديد الموقع عبر GPS' : 'Detect GPS'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            <div className="space-y-1.5">
              <label className="text-zinc-300 block">{lang === 'ar' ? 'المدينة (100+ مدينة سعودية)' : 'City (100+ Saudi cities)'}</label>
              <button
                type="button"
                onClick={() => setCityModalOpen(true)}
                className="w-full rounded-xl bg-[#0D1016] border border-white/15 hover:border-white/30 px-3 py-2 text-white flex items-center justify-between gap-2 text-start transition-colors"
              >
                <span className="truncate font-semibold">{config.prayer.manualCityName}</span>
                <MapPin size={14} style={{ color: config.accentColor }} className="shrink-0" />
              </button>
              <div className="font-display-num text-[10px] text-zinc-500" dir="ltr">
                {config.prayer.latitude.toFixed(4)}, {config.prayer.longitude.toFixed(4)}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-zinc-300 block">{lang === 'ar' ? 'طريقة الحساب' : 'Method'}</label>
              <select
                value={config.prayer.method}
                onChange={(e) =>
                  onUpdateConfig((p) => ({
                    ...p,
                    prayer: { ...p.prayer, method: e.target.value as PrayerMethodId },
                  }))
                }
                className="w-full rounded-xl bg-[#0D1016] border border-white/12 px-3 py-2 text-white"
              >
                {Object.values(PRAYER_METHODS).map((m) => (
                  <option key={m.id} value={m.id}>{lang === 'ar' ? m.nameAr : m.nameEn}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-zinc-300 block">{lang === 'ar' ? 'مذهب العصر' : 'Asr School'}</label>
              <select
                value={config.prayer.asrSchool}
                onChange={(e) =>
                  onUpdateConfig((p) => ({
                    ...p,
                    prayer: { ...p.prayer, asrSchool: e.target.value as AsrSchool },
                  }))
                }
                className="w-full rounded-xl bg-[#0D1016] border border-white/12 px-3 py-2 text-white"
              >
                <option value="shafi">{lang === 'ar' ? 'الجمهور' : 'Standard'}</option>
                <option value="hanafi">{lang === 'ar' ? 'الحنفي' : 'Hanafi'}</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-zinc-300 block">{lang === 'ar' ? 'حجم خط الصلاة القادمة' : 'Font Size'}</label>
              <select
                value={config.prayer.fontSize}
                onChange={(e) =>
                  onUpdateConfig((p) => ({
                    ...p,
                    prayer: {
                      ...p.prayer,
                      fontSize: e.target.value as DriveDesignConfig['prayer']['fontSize'],
                    },
                  }))
                }
                className="w-full rounded-xl bg-[#0D1016] border border-white/12 px-3 py-2 text-white"
              >
                <option value="sm">{lang === 'ar' ? 'متوسط' : 'Medium'}</option>
                <option value="md">{lang === 'ar' ? 'كبير' : 'Large'}</option>
                <option value="lg">{lang === 'ar' ? 'كبير جداً' : 'Extra Large'}</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5 text-xs pt-3 border-t border-white/8">
            {(
              [
                ['fajr', lang === 'ar' ? 'الفجر' : 'Fajr'],
                ['sunrise', lang === 'ar' ? 'الشروق' : 'Sunrise'],
                ['dhuhr', lang === 'ar' ? 'الظهر' : 'Dhuhr'],
                ['asr', lang === 'ar' ? 'العصر' : 'Asr'],
                ['maghrib', lang === 'ar' ? 'المغرب' : 'Maghrib'],
                ['isha', lang === 'ar' ? 'العشاء' : 'Isha'],
              ] as const
            ).map(([k, label]) => (
              <div key={k} className="space-y-1">
                <label className="text-zinc-400 block">{label}</label>
                <input
                  type="number"
                  min={-30}
                  max={30}
                  value={config.prayer.offsets[k]}
                  onChange={(e) =>
                    onUpdateConfig((p) => ({
                      ...p,
                      prayer: {
                        ...p.prayer,
                        offsets: {
                          ...p.prayer.offsets,
                          [k]: Math.max(-30, Math.min(30, Number(e.target.value) || 0)),
                        },
                      },
                    }))
                  }
                  className="w-full rounded-lg bg-white/[0.04] border border-white/10 px-2.5 py-1.5 text-white font-display-num"
                />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ==================== ADHKAR & TRAVEL DUA ==================== */}
      {activeTab === 'adhkar' && (
        <div className="space-y-5">
          <section className="glass-panel rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">
                {lang === 'ar' ? 'الأذكار اليومية' : 'Daily Adhkar'}
              </h2>
              <input
                type="checkbox"
                checked={config.adhkar.enabled}
                onChange={(e) =>
                  onUpdateConfig((p) => ({ ...p, adhkar: { ...p.adhkar, enabled: e.target.checked } }))
                }
                className="w-5 h-5 accent-blue-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div className="space-y-1.5">
                <label className="text-zinc-300 block">
                  {lang === 'ar' ? `مدة التغيير: ${config.adhkar.intervalSeconds} ثانية` : `Interval: ${config.adhkar.intervalSeconds}s`}
                </label>
                <input
                  type="range"
                  min={10}
                  max={120}
                  step={5}
                  value={config.adhkar.intervalSeconds}
                  onChange={(e) =>
                    onUpdateConfig((p) => ({
                      ...p,
                      adhkar: { ...p.adhkar, intervalSeconds: Number(e.target.value) },
                    }))
                  }
                  className="w-full accent-blue-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-zinc-300 block">{lang === 'ar' ? 'التصنيف' : 'Category'}</label>
                <select
                  value={config.adhkar.categoryFilter}
                  onChange={(e) =>
                    onUpdateConfig((p) => ({
                      ...p,
                      adhkar: { ...p.adhkar, categoryFilter: e.target.value as DhikrCategory | 'all' },
                    }))
                  }
                  className="w-full rounded-xl bg-[#0D1016] border border-white/12 px-3 py-2 text-white"
                >
                  {DHIKR_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>{lang === 'ar' ? c.labelAr : c.labelEn}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-zinc-300 block">{lang === 'ar' ? 'حجم الخط' : 'Font Size'}</label>
                <select
                  value={config.adhkar.fontSize}
                  onChange={(e) =>
                    onUpdateConfig((p) => ({
                      ...p,
                      adhkar: {
                        ...p.adhkar,
                        fontSize: e.target.value as DriveDesignConfig['adhkar']['fontSize'],
                      },
                    }))
                  }
                  className="w-full rounded-xl bg-[#0D1016] border border-white/12 px-3 py-2 text-white"
                >
                  <option value="sm">{lang === 'ar' ? 'صغير' : 'Small'}</option>
                  <option value="md">{lang === 'ar' ? 'متوسط' : 'Medium'}</option>
                  <option value="lg">{lang === 'ar' ? 'كبير' : 'Large'}</option>
                  <option value="xl">{lang === 'ar' ? 'كبير جداً' : 'XL'}</option>
                </select>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                persistRemove('driveos_adhkar_queue_v1');
                persistRemove('driveos_last_dhikr_v1');
                setGpsMessage(lang === 'ar' ? 'تمت إعادة ضبط قائمة الأذكار.' : 'Adhkar reset.');
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-white/8 hover:bg-white/14 px-4 py-2 text-xs text-zinc-200"
            >
              <RotateCcw size={13} />
              <span>{lang === 'ar' ? 'إعادة ضبط الأذكار' : 'Reset Queue'}</span>
            </button>
          </section>

          <section className="glass-panel rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">
                {lang === 'ar' ? 'دعاء السفر' : 'Travel Dua'}
              </h2>
              <input
                type="checkbox"
                checked={config.travelDua.enabled}
                onChange={(e) =>
                  onUpdateConfig((p) => ({ ...p, travelDua: { ...p.travelDua, enabled: e.target.checked } }))
                }
                className="w-5 h-5 accent-blue-500"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="flex items-center justify-between p-3.5 rounded-xl bg-white/[0.04] cursor-pointer">
                <span className="text-zinc-200">{lang === 'ar' ? 'إظهار الزر في الشاشة الرئيسية' : 'Show button on home'}</span>
                <input
                  type="checkbox"
                  checked={config.travelDua.showButtonOnHome}
                  onChange={(e) =>
                    onUpdateConfig((p) => ({
                      ...p,
                      travelDua: { ...p.travelDua, showButtonOnHome: e.target.checked },
                    }))
                  }
                  className="w-4 h-4 accent-blue-500"
                />
              </label>
              <label className="flex items-center justify-between p-3.5 rounded-xl bg-white/[0.04] cursor-pointer">
                <span className="text-zinc-200">{lang === 'ar' ? 'قراءة صوتية تلقائية عند الفتح' : 'Auto-read aloud'}</span>
                <input
                  type="checkbox"
                  checked={config.travelDua.autoReadAloud}
                  onChange={(e) =>
                    onUpdateConfig((p) => ({
                      ...p,
                      travelDua: { ...p.travelDua, autoReadAloud: e.target.checked },
                    }))
                  }
                  className="w-4 h-4 accent-blue-500"
                />
              </label>
            </div>
          </section>
        </div>
      )}

      {/* ==================== ANDROID / SYSTEM / RESET ==================== */}
      {activeTab === 'android' && (
        <div className="space-y-5">
          <section className="glass-panel rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-bold text-white">
              {lang === 'ar' ? 'إعدادات Android وTV وسلامة القيادة' : 'Android, TV & Safety'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {(
                [
                  ['autoLaunchOnBoot', lang === 'ar' ? 'التشغيل التلقائي عند تشغيل الشاشة' : 'Auto-launch on boot'],
                  ['tvRemoteMode', lang === 'ar' ? 'وضع ريموت Android TV (D-Pad)' : 'TV Remote Mode'],
                  ['keepScreenAwake', lang === 'ar' ? 'إبقاء الشاشة مضاءة أثناء القيادة' : 'Keep screen awake'],
                  ['drivingSafetyMode', lang === 'ar' ? 'تقليل التشتيت أثناء القيادة' : 'Driving safety mode'],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="flex items-center justify-between py-3 px-4 rounded-xl bg-white/[0.04] cursor-pointer">
                  <span className="text-zinc-200">{label}</span>
                  <input
                    type="checkbox"
                    checked={config.androidPrefs[key]}
                    onChange={(e) => {
                      const val = e.target.checked;
                      onUpdateConfig((p) => ({
                        ...p,
                        androidPrefs: { ...p.androidPrefs, [key]: val },
                      }));
                      if (key === 'autoLaunchOnBoot') nativeBridge?.setAutoLaunchOnBoot?.(val);
                      if (key === 'keepScreenAwake') nativeBridge?.setKeepScreenAwake?.(val);
                    }}
                    className="w-4 h-4 accent-blue-500"
                  />
                </label>
              ))}
            </div>
            {nativeBridge?.openHomeLauncherSettings && (
              <button
                type="button"
                onClick={() => nativeBridge.openHomeLauncherSettings?.()}
                className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white"
              >
                {lang === 'ar' ? 'تعيين DRIVE OS كواجهة رئيسية في Android' : 'Set as Default Launcher'}
              </button>
            )}
          </section>

          <section className="glass-panel rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-bold" style={{ color: 'var(--drive-text)' }}>
              {lang === 'ar' ? 'الإضافات الذكية وأداء الشاشة' : 'Smart Additions & Performance'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {(
                [
                  ['autoNightMode', lang === 'ar' ? 'الوضع الليلي الذكي التلقائي حسب الوقت' : 'Smart Auto Night Mode'],
                  ['rememberLastView', lang === 'ar' ? 'استعادة آخر صفحة عند فتح التطبيق' : 'Restore Last Visited Page'],
                  ['hideUnsupportedFeatures', lang === 'ar' ? 'إخفاء أزرار الميزات غير المدعومة على الجهاز' : 'Hide Unsupported Hardware Controls'],
                ] as const
              ).map(([key, label]) => {
                const sp = config.smartPrefs || DEFAULT_SMART_PREFS;
                return (
                  <label key={key} className="flex items-center justify-between py-3 px-4 rounded-xl bg-white/[0.04] cursor-pointer">
                    <span style={{ color: 'var(--drive-text)' }}>{label}</span>
                    <input
                      type="checkbox"
                      checked={sp[key]}
                      onChange={(e) =>
                        onUpdateConfig((p) => ({
                          ...p,
                          smartPrefs: {
                            ...DEFAULT_SMART_PREFS,
                            ...(p.smartPrefs || {}),
                            [key]: e.target.checked,
                          },
                          updatedAt: new Date().toISOString(),
                        }))
                      }
                      className="w-4 h-4 accent-blue-500"
                    />
                  </label>
                );
              })}

              <div className="flex items-center justify-between py-2.5 px-4 rounded-xl bg-white/[0.04]">
                <span style={{ color: 'var(--drive-text)' }}>
                  {lang === 'ar' ? 'مستوى أداء الشاشة' : 'Performance Mode'}
                </span>
                <select
                  value={config.smartPrefs?.performanceMode || 'auto'}
                  onChange={(e) =>
                    onUpdateConfig((p) => ({
                      ...p,
                      smartPrefs: {
                        ...DEFAULT_SMART_PREFS,
                        ...(p.smartPrefs || {}),
                        performanceMode: e.target.value as PerformanceTier,
                      },
                      updatedAt: new Date().toISOString(),
                    }))
                  }
                  className="rounded-lg bg-[#0D1016] border border-white/15 px-2.5 py-1 text-white"
                >
                  <option value="auto">{lang === 'ar' ? 'تلقائي حسب الجهاز' : 'Auto'}</option>
                  <option value="high">{lang === 'ar' ? 'فائق (شاشات قوية)' : 'High'}</option>
                  <option value="balanced">{lang === 'ar' ? 'متوازن' : 'Balanced'}</option>
                  <option value="lite">{lang === 'ar' ? 'خفيف (شاشات ضعيفة)' : 'Lite'}</option>
                </select>
              </div>
            </div>
          </section>

          <section className="glass-panel rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4 border-rose-500/20">
            <div>
              <h2 className="text-base font-bold text-white">
                {lang === 'ar' ? 'إعادة ضبط البيانات المحلية' : 'Delete Local Data'}
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                {lang === 'ar'
                  ? 'يعيد التطبيق إلى الإعدادات الافتراضية ويمسح الاختيارات المحفوظة.'
                  : 'Resets preferences and deletes saved local data.'}
              </p>
            </div>
            {!confirmClear ? (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-rose-500/15 text-rose-200 hover:bg-rose-500/25 border border-rose-500/30"
              >
                <Trash2 size={14} />
                <span>{lang === 'ar' ? 'حذف البيانات' : 'Clear Data'}</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onResetAllData();
                    setConfirmClear(false);
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-rose-600 text-white"
                >
                  {lang === 'ar' ? 'تأكيد الحذف' : 'Confirm Reset'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="px-3 py-2 rounded-xl text-xs text-zinc-300 hover:bg-white/10"
                >
                  {lang === 'ar' ? 'إلغاء' : 'Cancel'}
                </button>
              </div>
            )}
          </section>
        </div>
      )}

      {activeTab === 'camera' && rearCamera && (
        <RearCameraSettingsView
          language={lang}
          settings={{
            ...DEFAULT_REAR_CAMERA_SETTINGS,
            ...(config.rearCamera || {}),
          }}
          camera={rearCamera}
          embedded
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
        />
      )}

      <CitySearchModal
        open={cityModalOpen}
        onClose={() => setCityModalOpen(false)}
        lang={lang}
        accentColor={config.accentColor}
        currentCityId={config.prayer.cityId}
        currentCityName={config.prayer.manualCityName}
        onSelectCity={(city: CityOption, isGps = false) =>
          onUpdateConfig((prev) => ({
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
          }))
        }
      />
    </div>
  );
};
