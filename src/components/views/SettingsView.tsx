import React, { useState } from 'react';
import { LocateFixed, RotateCcw, Trash2 } from 'lucide-react';
import {
  AdhkarBgStyle,
  AdhkarPosition,
  AsrSchool,
  DhikrCategory,
  DriveDesignConfig,
  PrayerMethodId,
} from '../../types/driveos';
import { CITIES } from '../../data/cities';
import { DHIKR_CATEGORIES } from '../../data/adhkar';
import { PRAYER_METHODS } from '../../utils/prayerTimes';

interface SettingsViewProps {
  config: DriveDesignConfig;
  onUpdateConfig: (updater: (prev: DriveDesignConfig) => DriveDesignConfig) => void;
  onResetAllData: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  config,
  onUpdateConfig,
  onResetAllData,
}) => {
  const lang = config.language;
  const [gpsMessage, setGpsMessage] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const handleDetectGpsCity = () => {
    if (!('geolocation' in navigator)) {
      setGpsMessage(
        lang === 'ar' ? 'المتصفح لا يدعم تحديد الموقع.' : 'Geolocation unavailable.',
      );
      return;
    }
    setGpsMessage(lang === 'ar' ? 'جاري تحديد الموقع...' : 'Detecting location...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const tzOffset = -new Date().getTimezoneOffset() / 60;
        onUpdateConfig((prev) => ({
          ...prev,
          prayer: {
            ...prev.prayer,
            useGps: true,
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            timezoneOffsetHours: tzOffset,
            manualCityName:
              lang === 'ar'
                ? `موقع GPS (${pos.coords.latitude.toFixed(2)}, ${pos.coords.longitude.toFixed(2)})`
                : `GPS (${pos.coords.latitude.toFixed(2)}, ${pos.coords.longitude.toFixed(2)})`,
          },
        }));
        setGpsMessage(
          lang === 'ar'
            ? 'تم تحديث إحداثيات الصلاة والطقس حسب موقعك الحالي.'
            : 'Updated prayer & weather coordinates from GPS.',
        );
      },
      () => {
        setGpsMessage(
          lang === 'ar'
            ? 'تعذر الحصول على الموقع. يرجى اختيار المدينة يدوياً.'
            : 'Location permission denied. Select a city manually.',
        );
      },
    );
  };

  return (
    <div className="space-y-8 pb-16 max-w-5xl">
      <div>
        <h1 className="text-3xl font-bold text-white">
          {lang === 'ar' ? 'الإعدادات' : 'Settings'}
        </h1>
        <p className="text-sm text-zinc-400 mt-1">
          {lang === 'ar'
            ? 'جميع التغييرات تُحفظ محلياً فوراً وتنعكس على شاشة السيارة.'
            : 'All changes persist locally and immediately update the cockpit screen.'}
        </p>
      </div>

      {/* Language */}
      <section className="glass-panel rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-white">
            {lang === 'ar' ? 'اللغة والاتجاه' : 'Language & Direction'}
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            {lang === 'ar'
              ? 'دعم كامل للعربية (RTL) والإنجليزية (LTR).'
              : 'Full Arabic (RTL) and English (LTR) support.'}
          </p>
        </div>
        <div className="flex items-center gap-1 p-1 bg-white/[0.04] rounded-xl border border-white/10">
          <button
            type="button"
            onClick={() => onUpdateConfig((prev) => ({ ...prev, language: 'ar' }))}
            className={`px-4 py-2 text-xs font-medium rounded-lg ${
              lang === 'ar' ? 'bg-white/16 text-white' : 'text-zinc-400 hover:text-white'
            }`}
          >
            العربية (RTL)
          </button>
          <button
            type="button"
            onClick={() => onUpdateConfig((prev) => ({ ...prev, language: 'en' }))}
            className={`px-4 py-2 text-xs font-medium rounded-lg ${
              lang === 'en' ? 'bg-white/16 text-white' : 'text-zinc-400 hover:text-white'
            }`}
          >
            English (LTR)
          </button>
        </div>
      </section>

      {/* Travel Dua Settings (Independent Dedicated Feature) */}
      <section className="glass-panel rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-white">
              {lang === 'ar' ? 'دعاء السفر' : 'Travel Supplication (Dua)'}
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              {lang === 'ar'
                ? 'عند تشغيل الميزة يظهر زر دعاء السفر في الشاشة الرئيسية دون مقاطعة القيادة.'
                : 'Displays a calm, non-intrusive Travel Dua button on the main cockpit display.'}
            </p>
          </div>
          <label className="inline-flex items-center gap-2.5 cursor-pointer text-sm font-medium text-white">
            <span>{config.travelDua.enabled ? (lang === 'ar' ? 'تشغيل' : 'On') : lang === 'ar' ? 'إيقاف' : 'Off'}</span>
            <input
              type="checkbox"
              checked={config.travelDua.enabled}
              onChange={(e) =>
                onUpdateConfig((prev) => ({
                  ...prev,
                  travelDua: { ...prev.travelDua, enabled: e.target.checked },
                }))
              }
              className="w-5 h-5 accent-blue-500"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-white/8 text-sm">
          <label className="flex items-center justify-between py-2 px-3 rounded-xl bg-white/[0.03] cursor-pointer">
            <span className="text-zinc-200 text-xs">
              {lang === 'ar' ? 'إظهار الزر في الشاشة الرئيسية' : 'Show button on Home screen'}
            </span>
            <input
              type="checkbox"
              checked={config.travelDua.showButtonOnHome}
              onChange={(e) =>
                onUpdateConfig((prev) => ({
                  ...prev,
                  travelDua: { ...prev.travelDua, showButtonOnHome: e.target.checked },
                }))
              }
              className="w-4 h-4 accent-blue-500"
            />
          </label>
          <label className="flex items-center justify-between py-2 px-3 rounded-xl bg-white/[0.03] cursor-pointer">
            <span className="text-zinc-200 text-xs">
              {lang === 'ar' ? 'تشغيل الصوت تلقائياً عند فتح النافذة' : 'Auto-read aloud when opened'}
            </span>
            <input
              type="checkbox"
              checked={config.travelDua.autoReadAloud}
              onChange={(e) =>
                onUpdateConfig((prev) => ({
                  ...prev,
                  travelDua: { ...prev.travelDua, autoReadAloud: e.target.checked },
                }))
              }
              className="w-4 h-4 accent-blue-500"
            />
          </label>
        </div>
      </section>

      {/* Smart Adhkar Settings */}
      <section className="glass-panel rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-white">
              {lang === 'ar' ? 'نظام الأذكار الذكي' : 'Smart Adhkar System'}
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              {lang === 'ar'
                ? 'يتغير الذكر تلقائياً دون تكرار سريع ويستمر بعد إعادة التشغيل.'
                : 'Rotates automatically without immediate repeats and persists across restarts.'}
            </p>
          </div>
          <label className="inline-flex items-center gap-2.5 cursor-pointer text-sm font-medium text-white">
            <span>{config.adhkar.enabled ? (lang === 'ar' ? 'تشغيل' : 'On') : lang === 'ar' ? 'إيقاف' : 'Off'}</span>
            <input
              type="checkbox"
              checked={config.adhkar.enabled}
              onChange={(e) =>
                onUpdateConfig((prev) => ({
                  ...prev,
                  adhkar: { ...prev.adhkar, enabled: e.target.checked },
                }))
              }
              className="w-5 h-5 accent-blue-500"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-3 border-t border-white/8 text-xs">
          <div className="space-y-1.5">
            <label htmlFor="adhkar-interval" className="text-zinc-300 block">
              {lang === 'ar' ? `مدة الظهور: ${config.adhkar.intervalSeconds} ثانية` : `Interval: ${config.adhkar.intervalSeconds}s`}
            </label>
            <input
              id="adhkar-interval"
              type="range"
              min={10}
              max={120}
              step={5}
              value={config.adhkar.intervalSeconds}
              onChange={(e) =>
                onUpdateConfig((prev) => ({
                  ...prev,
                  adhkar: { ...prev.adhkar, intervalSeconds: Number(e.target.value) },
                }))
              }
              className="w-full accent-blue-500"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="adhkar-category" className="text-zinc-300 block">
              {lang === 'ar' ? 'التصنيف' : 'Category'}
            </label>
            <select
              id="adhkar-category"
              value={config.adhkar.categoryFilter}
              onChange={(e) =>
                onUpdateConfig((prev) => ({
                  ...prev,
                  adhkar: { ...prev.adhkar, categoryFilter: e.target.value as DhikrCategory | 'all' },
                }))
              }
              className="w-full rounded-xl bg-[#0D1016] border border-white/12 px-3 py-2 text-white"
            >
              {DHIKR_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {lang === 'ar' ? c.labelAr : c.labelEn}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="adhkar-pos" className="text-zinc-300 block">
              {lang === 'ar' ? 'مكان الظهور' : 'Position'}
            </label>
            <select
              id="adhkar-pos"
              value={config.adhkar.position}
              onChange={(e) =>
                onUpdateConfig((prev) => ({
                  ...prev,
                  adhkar: { ...prev.adhkar, position: e.target.value as AdhkarPosition },
                }))
              }
              className="w-full rounded-xl bg-[#0D1016] border border-white/12 px-3 py-2 text-white"
            >
              <option value="top">{lang === 'ar' ? 'أعلى الشاشة' : 'Top'}</option>
              <option value="bottom">{lang === 'ar' ? 'أسفل الشاشة' : 'Bottom'}</option>
              <option value="center">{lang === 'ar' ? 'المنتصف' : 'Center'}</option>
              <option value="side">{lang === 'ar' ? 'الجانب' : 'Side'}</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="adhkar-bg" className="text-zinc-300 block">
              {lang === 'ar' ? 'خلفية الذكر' : 'Background'}
            </label>
            <select
              id="adhkar-bg"
              value={config.adhkar.bgStyle}
              onChange={(e) =>
                onUpdateConfig((prev) => ({
                  ...prev,
                  adhkar: { ...prev.adhkar, bgStyle: e.target.value as AdhkarBgStyle },
                }))
              }
              className="w-full rounded-xl bg-[#0D1016] border border-white/12 px-3 py-2 text-white"
            >
              <option value="glass">{lang === 'ar' ? 'زجاجية' : 'Glass'}</option>
              <option value="solid">{lang === 'ar' ? 'داكنة صلبة' : 'Solid'}</option>
              <option value="gradient">{lang === 'ar' ? 'تدرج هادئ' : 'Gradient'}</option>
              <option value="transparent">{lang === 'ar' ? 'شفافة' : 'Transparent'}</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="adhkar-size" className="text-zinc-300 block">
              {lang === 'ar' ? 'حجم الخط' : 'Font Size'}
            </label>
            <select
              id="adhkar-size"
              value={config.adhkar.fontSize}
              onChange={(e) =>
                onUpdateConfig((prev) => ({
                  ...prev,
                  adhkar: {
                    ...prev.adhkar,
                    fontSize: e.target.value as DriveDesignConfig['adhkar']['fontSize'],
                  },
                }))
              }
              className="w-full rounded-xl bg-[#0D1016] border border-white/12 px-3 py-2 text-white"
            >
              <option value="sm">{lang === 'ar' ? 'صغير' : 'Small'}</option>
              <option value="md">{lang === 'ar' ? 'متوسط' : 'Medium'}</option>
              <option value="lg">{lang === 'ar' ? 'كبير' : 'Large'}</option>
              <option value="xl">{lang === 'ar' ? 'كبير جداً' : 'Extra Large'}</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="adhkar-count" className="text-zinc-300 block">
              {lang === 'ar' ? 'عدد الأذكار المعروضة' : 'Display Count'}
            </label>
            <select
              id="adhkar-count"
              value={config.adhkar.displayCount}
              onChange={(e) =>
                onUpdateConfig((prev) => ({
                  ...prev,
                  adhkar: { ...prev.adhkar, displayCount: Number(e.target.value) === 2 ? 2 : 1 },
                }))
              }
              className="w-full rounded-xl bg-[#0D1016] border border-white/12 px-3 py-2 text-white"
            >
              <option value={1}>{lang === 'ar' ? 'ذكر واحد' : '1 Dhikr'}</option>
              <option value={2}>{lang === 'ar' ? 'ذكران' : '2 Adhkar'}</option>
            </select>
          </div>

          <div className="flex items-center justify-between bg-white/[0.03] rounded-xl px-3 py-2">
            <span className="text-zinc-300">{lang === 'ar' ? 'لون الخط' : 'Text Color'}</span>
            <input
              type="color"
              value={config.adhkar.textColor}
              onChange={(e) =>
                onUpdateConfig((prev) => ({
                  ...prev,
                  adhkar: { ...prev.adhkar, textColor: e.target.value },
                }))
              }
              className="w-8 h-7 rounded bg-transparent border border-white/15 cursor-pointer"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              localStorage.removeItem('driveos_adhkar_queue_v1');
              setGpsMessage(
                lang === 'ar' ? 'تمت إعادة ضبط قائمة الأذكار.' : 'Adhkar queue reset.',
              );
            }}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-white/8 hover:bg-white/14 px-3 py-2 text-zinc-200 transition-colors"
          >
            <RotateCcw size={14} />
            <span>{lang === 'ar' ? 'إعادة ضبط قائمة الأذكار' : 'Reset Adhkar Queue'}</span>
          </button>
        </div>
      </section>

      {/* Prayer Times Settings */}
      <section className="glass-panel rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-white">
              {lang === 'ar' ? 'مواقيت الصلاة والموقع' : 'Prayer Times & Location'}
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              {lang === 'ar'
                ? 'حساب فلكي حقيقي يتحدث تلقائياً حسب المدينة أو إحداثيات GPS.'
                : 'Real astronomical calculations updated by city or live GPS coordinates.'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleDetectGpsCity}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-white"
            style={{ backgroundColor: config.accentColor }}
          >
            <LocateFixed size={14} />
            <span>{lang === 'ar' ? 'تحديد الموقع عبر GPS' : 'Use GPS Location'}</span>
          </button>
        </div>

        {gpsMessage && (
          <p className="text-xs text-blue-200 bg-blue-500/10 border border-blue-500/20 rounded-xl px-3.5 py-2">
            {gpsMessage}
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div className="space-y-1.5">
            <label htmlFor="city-select" className="text-zinc-300 block">
              {lang === 'ar' ? 'المدينة' : 'City'}
            </label>
            <select
              id="city-select"
              value={config.prayer.cityId}
              onChange={(e) => {
                const city = CITIES.find((c) => c.id === e.target.value);
                if (!city) return;
                onUpdateConfig((prev) => ({
                  ...prev,
                  prayer: {
                    ...prev.prayer,
                    useGps: false,
                    cityId: city.id,
                    manualCityName: lang === 'ar' ? city.nameAr : city.nameEn,
                    latitude: city.latitude,
                    longitude: city.longitude,
                    timezoneOffsetHours: city.timezoneOffsetHours,
                  },
                }));
              }}
              className="w-full rounded-xl bg-[#0D1016] border border-white/12 px-3 py-2 text-white"
            >
              {CITIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {lang === 'ar' ? `${c.nameAr} — ${c.countryAr}` : `${c.nameEn} — ${c.countryEn}`}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="prayer-method" className="text-zinc-300 block">
              {lang === 'ar' ? 'طريقة الحساب' : 'Calculation Method'}
            </label>
            <select
              id="prayer-method"
              value={config.prayer.method}
              onChange={(e) =>
                onUpdateConfig((prev) => ({
                  ...prev,
                  prayer: { ...prev.prayer, method: e.target.value as PrayerMethodId },
                }))
              }
              className="w-full rounded-xl bg-[#0D1016] border border-white/12 px-3 py-2 text-white"
            >
              {Object.values(PRAYER_METHODS).map((m) => (
                <option key={m.id} value={m.id}>
                  {lang === 'ar' ? m.nameAr : m.nameEn}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="asr-school" className="text-zinc-300 block">
              {lang === 'ar' ? 'مذهب العصر' : 'Asr School'}
            </label>
            <select
              id="asr-school"
              value={config.prayer.asrSchool}
              onChange={(e) =>
                onUpdateConfig((prev) => ({
                  ...prev,
                  prayer: { ...prev.prayer, asrSchool: e.target.value as AsrSchool },
                }))
              }
              className="w-full rounded-xl bg-[#0D1016] border border-white/12 px-3 py-2 text-white"
            >
              <option value="shafi">{lang === 'ar' ? 'الجمهور (الشافعي/المالكي/الحنبلي)' : 'Standard (Shafi)'}</option>
              <option value="hanafi">{lang === 'ar' ? 'الحنفي' : 'Hanafi'}</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="prayer-style" className="text-zinc-300 block">
              {lang === 'ar' ? 'تصميم العرض' : 'Display Style'}
            </label>
            <select
              id="prayer-style"
              value={config.prayer.displayStyle}
              onChange={(e) =>
                onUpdateConfig((prev) => ({
                  ...prev,
                  prayer: {
                    ...prev.prayer,
                    displayStyle: e.target.value as DriveDesignConfig['prayer']['displayStyle'],
                  },
                }))
              }
              className="w-full rounded-xl bg-[#0D1016] border border-white/12 px-3 py-2 text-white"
            >
              <option value="bar">{lang === 'ar' ? 'شريط كامل' : 'Full Bar'}</option>
              <option value="compact">{lang === 'ar' ? 'مختصر (الصلاة القادمة فقط)' : 'Compact'}</option>
            </select>
          </div>
        </div>

        {/* Manual Minute Offsets */}
        <div className="pt-3 border-t border-white/8">
          <div className="text-xs text-zinc-400 mb-3">
            {lang === 'ar' ? 'ضبط فروقات التوقيت يدوياً (بالدقائق):' : 'Manual minute adjustments:'}
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5 text-xs">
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
                <label htmlFor={`offset-${k}`} className="text-zinc-400 block">
                  {label}
                </label>
                <input
                  id={`offset-${k}`}
                  type="number"
                  min={-30}
                  max={30}
                  value={config.prayer.offsets[k]}
                  onChange={(e) =>
                    onUpdateConfig((prev) => ({
                      ...prev,
                      prayer: {
                        ...prev.prayer,
                        offsets: {
                          ...prev.prayer.offsets,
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
        </div>
      </section>

      {/* Android & TV Preferences */}
      <section className="glass-panel rounded-2xl p-6 space-y-4">
        <h2 className="text-lg font-bold text-white">
          {lang === 'ar' ? 'إعدادات Android وTV وسلامة القيادة' : 'Android, TV & Driving Safety'}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          {(
            [
              ['autoLaunchOnBoot', lang === 'ar' ? 'التشغيل التلقائي عند إقلاع الجهاز' : 'Auto-launch on boot'],
              ['tvRemoteMode', lang === 'ar' ? 'وضع ريموت Android TV (أسهم وتكبير التركيز)' : 'Android TV Remote Mode (D-Pad)'],
              ['keepScreenAwake', lang === 'ar' ? 'إبقاء الشاشة مضاءة أثناء الاستخدام' : 'Keep screen awake'],
              ['drivingSafetyMode', lang === 'ar' ? 'تفعيل وضع تقليل التشتيت أثناء القيادة' : 'Driving distraction reduction'],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="flex items-center justify-between py-3 px-4 rounded-xl bg-white/[0.03] cursor-pointer">
              <span className="text-zinc-200">{label}</span>
              <input
                type="checkbox"
                checked={config.androidPrefs[key]}
                onChange={(e) => {
                  const enabled = e.target.checked;
                  onUpdateConfig((prev) => ({
                    ...prev,
                    androidPrefs: { ...prev.androidPrefs, [key]: enabled },
                  }));
                  const bridge = (
                    window as unknown as {
                      DriveOsNative?: {
                        setAutoLaunchOnBoot?: (v: boolean) => void;
                        setKeepScreenAwake?: (v: boolean) => void;
                      };
                    }
                  ).DriveOsNative;
                  if (key === 'autoLaunchOnBoot') bridge?.setAutoLaunchOnBoot?.(enabled);
                  if (key === 'keepScreenAwake') bridge?.setKeepScreenAwake?.(enabled);
                }}
                className="w-4 h-4 accent-blue-500"
              />
            </label>
          ))}
        </div>
        {typeof window !== 'undefined' &&
          Boolean(
            (window as unknown as { DriveOsNative?: { openHomeLauncherSettings?: () => void } })
              .DriveOsNative?.openHomeLauncherSettings,
          ) && (
            <button
              type="button"
              onClick={() =>
                (
                  window as unknown as {
                    DriveOsNative?: { openHomeLauncherSettings?: () => void };
                  }
                ).DriveOsNative?.openHomeLauncherSettings?.()
              }
              className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white transition-colors"
            >
              {lang === 'ar'
                ? 'تعيين DRIVE OS كواجهة رئيسية في النظام'
                : 'Set DRIVE OS as Default Home Launcher'}
            </button>
          )}
      </section>

      {/* Danger Zone: Clear Local Data */}
      <section className="glass-panel rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4 border-rose-500/20">
        <div>
          <h2 className="text-base font-bold text-white">
            {lang === 'ar' ? 'حذف البيانات المحلية' : 'Delete Local Data'}
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            {lang === 'ar'
              ? 'يعيد التطبيق إلى الإعدادات الافتراضية ويمسح التصاميم المحفوظة محلياً.'
              : 'Resets preferences and deletes locally saved designs.'}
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
  );
};
