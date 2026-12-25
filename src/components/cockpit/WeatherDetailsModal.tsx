import React, { useEffect } from 'react';
import {
  AlertTriangle,
  CloudRain,
  Droplets,
  MapPin,
  RefreshCw,
  Thermometer,
  Umbrella,
  Wind,
  X,
} from 'lucide-react';
import { WeatherData } from '../../types/driveos';
import { formatHourLabel, formatLastUpdated, isWeatherStale } from '../../utils/weatherLogic';
import { WeatherIcon } from './WeatherIcon';

interface WeatherDetailsModalProps {
  open: boolean;
  onClose: () => void;
  lang: 'ar' | 'en';
  accentColor: string;
  cityName: string;
  latitude: number;
  longitude: number;
  weather: WeatherData | null;
  weatherLoading: boolean;
  weatherError: string | null;
  onRefresh: () => void;
  onChangeCity: () => void;
}

export const WeatherDetailsModal: React.FC<WeatherDetailsModalProps> = ({
  open,
  onClose,
  lang,
  accentColor,
  cityName,
  latitude,
  longitude,
  weather,
  weatherLoading,
  weatherError,
  onRefresh,
  onChangeCity,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, onClose]);

  if (!open) return null;

  const isStale = weather ? weather.isFallback || isWeatherStale(weather.fetchedAt) : false;

  const severityLabel = (sev?: WeatherData['rainSeverity']) => {
    if (sev === 'storm') return lang === 'ar' ? 'عاصفة رعدية' : 'Thunderstorm';
    if (sev === 'heavy') return lang === 'ar' ? 'غزيرة' : 'Heavy';
    if (sev === 'moderate') return lang === 'ar' ? 'متوسطة' : 'Moderate';
    return lang === 'ar' ? 'خفيفة' : 'Light';
  };

  const formatDayLabel = (dateIso: string, idx: number) => {
    if (idx === 0) return lang === 'ar' ? 'اليوم' : 'Today';
    const d = new Date(`${dateIso}T12:00:00`);
    if (Number.isNaN(d.getTime())) return dateIso;
    return d.toLocaleDateString(lang === 'ar' ? 'ar-SA' : 'en-US', {
      weekday: 'short',
      day: 'numeric',
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={lang === 'ar' ? 'تفاصيل الطقس والأمطار' : 'Weather & Rain Details'}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-3xl bg-[#090C12] border border-white/12 shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <MapPin size={16} style={{ color: accentColor }} />
              <h2 className="text-lg font-extrabold text-white truncate">{cityName}</h2>
              <span className="font-display-num text-[11px] text-zinc-500 hidden sm:inline" dir="ltr">
                ({latitude.toFixed(3)}, {longitude.toFixed(3)})
              </span>
            </div>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              {weather ? formatLastUpdated(weather.fetchedAt, lang) : lang === 'ar' ? 'لا توجد قراءة بعد' : 'No reading yet'}
              {isStale && (
                <span className="text-amber-300 ms-2 font-semibold">
                  {lang === 'ar' ? '· بيانات محفوظة / قديمة' : '· Cached / stale'}
                </span>
              )}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onChangeCity}
              className="px-3 py-1.5 rounded-xl bg-white/[0.07] hover:bg-white/[0.14] text-xs font-semibold text-white"
            >
              {lang === 'ar' ? 'تغيير المدينة' : 'Change City'}
            </button>
            <button
              type="button"
              onClick={onRefresh}
              disabled={weatherLoading}
              aria-label={lang === 'ar' ? 'تحديث الطقس' : 'Refresh weather'}
              className="p-2 rounded-xl bg-white/[0.07] hover:bg-white/[0.14] text-zinc-200 disabled:opacity-50"
            >
              <RefreshCw size={15} className={weatherLoading ? 'animate-spin' : ''} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
              className="p-2 rounded-xl bg-white/[0.07] hover:bg-white/[0.14] text-zinc-200"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-4">
          {weatherError && (
            <div className="rounded-2xl bg-rose-500/12 border border-rose-400/30 px-4 py-3 text-xs text-rose-200 flex items-center gap-2">
              <AlertTriangle size={15} className="shrink-0" />
              <span>{weatherError}</span>
            </div>
          )}

          {!weather ? (
            <div className="py-12 text-center space-y-2">
              <div className="text-sm text-zinc-300 font-semibold">
                {weatherLoading
                  ? lang === 'ar'
                    ? 'جاري جلب حالة الطقس الحقيقية...'
                    : 'Loading real weather data...'
                  : lang === 'ar'
                    ? 'تعذر تحميل بيانات الطقس حالياً.'
                    : 'Weather data is currently unavailable.'}
              </div>
              <p className="text-xs text-zinc-500">
                {lang === 'ar'
                  ? 'لا يعرض النظام أي درجات حرارة وهمية عند انقطاع الاتصال.'
                  : 'DRIVE OS never shows fabricated temperatures when offline.'}
              </p>
            </div>
          ) : (
            <>
              {/* Severe Weather Alert Banner */}
              {weather.weatherAlert && (
                <div
                  className={`rounded-2xl border px-4 py-3 flex items-start gap-3 ${
                    weather.weatherAlert.level === 'warning'
                      ? 'bg-rose-500/15 border-rose-400/45 text-rose-100'
                      : 'bg-amber-500/15 border-amber-400/40 text-amber-100'
                  }`}
                >
                  <AlertTriangle size={18} className="shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <div className="text-sm font-extrabold">
                      {lang === 'ar' ? weather.weatherAlert.titleAr : weather.weatherAlert.titleEn}
                    </div>
                    <div className="text-xs opacity-90 mt-0.5">
                      {lang === 'ar' ? weather.weatherAlert.detailAr : weather.weatherAlert.detailEn}
                    </div>
                  </div>
                </div>
              )}

              {/* Hero Current Weather */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                <div className="md:col-span-6 rounded-2xl bg-white/[0.04] border border-white/10 p-4 flex items-center justify-between gap-4">
                  <div>
                    <div className="font-display-num text-5xl font-extrabold text-white leading-none inline-block" dir="ltr">
                      {Math.round(weather.temperatureC)}°
                    </div>
                    <div className="text-sm font-bold text-zinc-200 mt-1.5">
                      {lang === 'ar' ? weather.conditionAr : weather.conditionEn}
                    </div>
                    <div className="text-xs text-zinc-400 mt-1 flex items-center gap-1.5">
                      <Thermometer size={13} />
                      <span>
                        {lang === 'ar' ? 'المحسوسة ' : 'Feels like '}
                        <span className="font-display-num" dir="ltr">
                          {Math.round(weather.apparentTemperatureC ?? weather.temperatureC)}°
                        </span>
                      </span>
                    </div>
                  </div>
                  <WeatherIcon
                    conditionCode={weather.conditionCode}
                    isDay={weather.isDay}
                    size={58}
                    accentColor={accentColor}
                  />
                </div>

                <div className="md:col-span-6 grid grid-cols-2 gap-2.5">
                  <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-3.5 flex flex-col justify-between">
                    <div className="text-xs text-zinc-400 flex items-center gap-1.5">
                      <Droplets size={14} className="text-sky-300" />
                      <span>{lang === 'ar' ? 'الرطوبة' : 'Humidity'}</span>
                    </div>
                    <div className="font-display-num text-2xl font-bold text-white mt-2">
                      {Math.round(weather.humidityPct)}%
                    </div>
                  </div>
                  <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-3.5 flex flex-col justify-between">
                    <div className="text-xs text-zinc-400 flex items-center gap-1.5">
                      <Wind size={14} className="text-emerald-300" />
                      <span>{lang === 'ar' ? 'الرياح' : 'Wind'}</span>
                    </div>
                    <div className="font-display-num text-2xl font-bold text-white mt-2" dir="ltr">
                      {Math.round(weather.windKmh)} <span className="text-xs text-zinc-400">km/h</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Dedicated Rain Status Card (Strictly Distinguishing Now vs Expected vs Dry) */}
              <div
                className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 ${
                  weather.rainState === 'now'
                    ? 'bg-sky-500/18 border-sky-400/45 text-sky-100'
                    : weather.rainState === 'expected'
                      ? 'bg-indigo-500/15 border-indigo-400/35 text-indigo-100'
                      : 'bg-white/[0.03] border-white/10 text-zinc-200'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                      weather.rainState === 'now'
                        ? 'bg-sky-500/25 text-sky-300'
                        : weather.rainState === 'expected'
                          ? 'bg-indigo-500/25 text-indigo-300'
                          : 'bg-white/[0.06] text-zinc-400'
                    }`}
                  >
                    {weather.rainState === 'now' ? <CloudRain size={22} /> : <Umbrella size={22} />}
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-extrabold">
                      {weather.rainState === 'now'
                        ? lang === 'ar'
                          ? `أمطار الآن (${severityLabel(weather.rainSeverity)})`
                          : `Raining Now (${severityLabel(weather.rainSeverity)})`
                        : weather.rainState === 'expected'
                          ? lang === 'ar'
                            ? `أمطار متوقعة الساعة ${formatHourLabel(weather.expectedRainTimeIso || '')}`
                            : `Rain Expected at ${formatHourLabel(weather.expectedRainTimeIso || '')}`
                          : lang === 'ar'
                            ? 'لا توجد أمطار حالياً أو متوقعة قريباً'
                            : 'No rain currently or expected soon'}
                    </div>
                    <div className="text-xs opacity-85 mt-0.5">
                      {weather.rainState === 'now'
                        ? lang === 'ar'
                          ? `كمية الهطول المرصودة الآن: ${(weather.precipitationMm ?? weather.expectedRainMm ?? 0).toFixed(1)} مم`
                          : `Observed precipitation now: ${(weather.precipitationMm ?? weather.expectedRainMm ?? 0).toFixed(1)} mm`
                        : weather.rainState === 'expected'
                          ? lang === 'ar'
                            ? `نسبة الاحتمال: ${weather.expectedRainProbabilityPct ?? 0}% · الكمية المتوقعة: ${(weather.expectedRainMm ?? 0).toFixed(1)} مم/س`
                            : `Probability: ${weather.expectedRainProbabilityPct ?? 0}% · Expected: ${(weather.expectedRainMm ?? 0).toFixed(1)} mm/h`
                          : lang === 'ar'
                            ? 'الأجواء جافة خلال الـ 24 ساعة القادمة حسب آخر تحديث.'
                            : 'Dry conditions expected over the next 24 hours.'}
                    </div>
                  </div>
                </div>
                {weather.rainState !== 'none' && weather.expectedRainProbabilityPct !== undefined && (
                  <div className="font-display-num text-2xl font-extrabold shrink-0">
                    {weather.expectedRainProbabilityPct}%
                  </div>
                )}
              </div>

              {/* 24-Hour Hourly Forecast */}
              {weather.hourly && weather.hourly.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-bold text-zinc-300">
                    {lang === 'ar' ? 'توقعات الساعات القادمة (24 ساعة)' : 'Next 24 Hours'}
                  </h3>
                  <div className="flex gap-2 overflow-x-auto pb-2">
                    {weather.hourly.slice(0, 24).map((h) => (
                      <div
                        key={h.timeIso}
                        className={`shrink-0 w-[74px] rounded-2xl p-2.5 border text-center flex flex-col items-center gap-1.5 ${
                          h.precipitationMm >= 0.2 || h.rainProbabilityPct >= 35
                            ? 'bg-sky-500/12 border-sky-400/30'
                            : 'bg-white/[0.03] border-white/[0.07]'
                        }`}
                      >
                        <span className="font-display-num text-[10.5px] text-zinc-400" dir="ltr">
                          {h.label}
                        </span>
                        <WeatherIcon conditionCode={h.conditionCode} isDay={h.isDay} size={20} />
                        <span className="font-display-num text-sm font-bold text-white">
                          {Math.round(h.temperatureC)}°
                        </span>
                        <span
                          className={`font-display-num text-[10px] font-semibold ${
                            h.rainProbabilityPct >= 35 ? 'text-sky-300' : 'text-zinc-500'
                          }`}
                        >
                          {h.rainProbabilityPct}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 7-Day Daily Forecast */}
              {weather.daily && weather.daily.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-bold text-zinc-300">
                    {lang === 'ar' ? 'توقعات الأيام القادمة (7 أيام)' : '7-Day Forecast'}
                  </h3>
                  <div className="grid grid-cols-1 gap-1.5">
                    {weather.daily.map((d, idx) => (
                      <div
                        key={d.dateIso}
                        className="rounded-xl bg-white/[0.03] border border-white/[0.06] px-3.5 py-2 flex items-center justify-between gap-3 text-xs"
                      >
                        <span className="font-bold text-zinc-200 w-24 shrink-0">
                          {formatDayLabel(d.dateIso, idx)}
                        </span>
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <WeatherIcon conditionCode={d.conditionCode} isDay size={17} />
                          <span className="text-zinc-300 truncate">
                            {lang === 'ar' ? d.conditionAr : d.conditionEn}
                          </span>
                        </div>
                        <span
                          className={`font-display-num text-[11px] font-semibold shrink-0 w-12 text-center ${
                            d.rainProbabilityPct >= 30 ? 'text-sky-300' : 'text-zinc-500'
                          }`}
                        >
                          {d.rainProbabilityPct}%
                        </span>
                        <div className="font-display-num flex items-center gap-2 shrink-0 w-16 justify-end" dir="ltr">
                          <span className="text-white font-bold">{Math.round(d.tempMaxC)}°</span>
                          <span className="text-zinc-500">{Math.round(d.tempMinC)}°</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Honest Source Attribution */}
              <div className="rounded-xl bg-white/[0.025] border border-white/[0.07] px-3.5 py-2.5 text-[11px] text-zinc-400 leading-relaxed">
                {lang === 'ar'
                  ? `المصدر: ${weather.source || 'Open-Meteo (ECMWF/ICON)'} وفق الإحداثيات الدقيقة للمدينة. ملاحظة: الربط المباشر مع المركز الوطني للأرصاد (NCM) يتطلب اعتماداً ومفاتيح API رسمية للجهة.`
                  : `Source: ${weather.source || 'Open-Meteo (ECMWF/ICON)'} using exact city coordinates. Note: Direct Saudi NCM API access requires official institutional credentials.`}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
