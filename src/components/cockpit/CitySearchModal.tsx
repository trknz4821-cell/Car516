import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, LocateFixed, MapPin, Search, X } from 'lucide-react';
import { CityOption } from '../../types/driveos';
import { CITIES, SAUDI_REGIONS } from '../../data/cities';
import { findNearestCity, searchCities } from '../../utils/weatherLogic';

interface CitySearchModalProps {
  open: boolean;
  onClose: () => void;
  lang: 'ar' | 'en';
  accentColor: string;
  currentCityId: string;
  currentCityName: string;
  onSelectCity: (city: CityOption, isGps?: boolean) => void;
}

export const CitySearchModal: React.FC<CitySearchModalProps> = ({
  open,
  onClose,
  lang,
  accentColor,
  currentCityId,
  currentCityName,
  onSelectCity,
}) => {
  const [query, setQuery] = useState('');
  const [selectedRegion, setSelectedRegion] = useState<string>('الكل');
  const [remoteResults, setRemoteResults] = useState<CityOption[]>([]);
  const [remoteLoading, setRemoteLoading] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setGpsError(null);
    const t = window.setTimeout(() => inputRef.current?.focus(), 60);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [open, onClose]);

  const regionFilteredCities = useMemo(() => {
    if (selectedRegion === 'الكل') return CITIES;
    return CITIES.filter((c) => c.regionAr === selectedRegion);
  }, [selectedRegion]);

  const localResults = useMemo(
    () => searchCities(query, regionFilteredCities, query.trim() ? 35 : 40),
    [query, regionFilteredCities],
  );

  // Live remote geocoding fallback for unlisted Saudi villages / districts / towns
  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (trimmed.length < 2 || localResults.length >= 6) {
      setRemoteResults([]);
      setRemoteLoading(false);
      return;
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setRemoteResults([]);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setRemoteLoading(true);
      try {
        const isEmbeddedApk = window.location.hostname === 'appassets.driveos.local';
        if (!isEmbeddedApk) {
          const res = await fetch(
            `/api/geocode?q=${encodeURIComponent(trimmed)}&lang=${lang}`,
            { signal: controller.signal },
          );
          if (res.ok) {
            const json = (await res.json()) as { results?: CityOption[] };
            setRemoteResults(Array.isArray(json.results) ? json.results : []);
            return;
          }
        }
        const directRes = await fetch(
          `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(trimmed)}&count=6&language=${lang}&format=json`,
          { signal: controller.signal },
        );
        if (directRes.ok) {
          const json = (await directRes.json()) as {
            results?: Array<{
              id?: number;
              name?: string;
              admin1?: string;
              country?: string;
              country_code?: string;
              latitude?: number;
              longitude?: number;
            }>;
          };
          const mapped: CityOption[] = (json.results || [])
            .filter((r) => typeof r.latitude === 'number' && typeof r.longitude === 'number' && r.name)
            .sort((a, b) => (a.country_code === 'SA' ? -1 : b.country_code === 'SA' ? 1 : 0))
            .map((r) => ({
              id: `geo_${r.id ?? `${r.latitude}_${r.longitude}`}`,
              nameAr: r.name!,
              nameEn: r.name!,
              regionAr: r.admin1 || '',
              regionEn: r.admin1 || '',
              countryAr: r.country_code === 'SA' ? 'السعودية' : r.country || '',
              countryEn: r.country || '',
              latitude: Number(r.latitude!.toFixed(4)),
              longitude: Number(r.longitude!.toFixed(4)),
              timezoneOffsetHours: -new Date().getTimezoneOffset() / 60,
            }));
          setRemoteResults(mapped);
        }
      } catch {
        setRemoteResults([]);
      } finally {
        setRemoteLoading(false);
      }
    }, 350);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, query, localResults.length, lang]);

  const handleGpsDetect = () => {
    setGpsError(null);
    const nativeBridge = (
      window as unknown as {
        DriveOsNative?: {
          isLocationEnabled?: () => boolean;
          hasLocationPermission?: () => boolean;
          requestLocationPermission?: () => void;
          openLocationSettings?: () => void;
        };
      }
    ).DriveOsNative;

    if (nativeBridge?.isLocationEnabled && !nativeBridge.isLocationEnabled()) {
      setGpsError(
        lang === 'ar'
          ? 'تعذر تحديد الموقع: خدمة الموقع مغلقة في إعدادات الجهاز. فعّل GPS ثم أعد المحاولة.'
          : 'Unable to determine location: GPS is disabled on this device.',
      );
      return;
    }

    if (nativeBridge?.hasLocationPermission && !nativeBridge.hasLocationPermission()) {
      nativeBridge.requestLocationPermission?.();
      setGpsError(
        lang === 'ar'
          ? 'يرجى الموافقة على صلاحية الموقع لتحديد مدينتك ومواقيت الصلاة والطقس بدقة.'
          : 'Please grant location permission to detect your city accurately.',
      );
      return;
    }

    if (!('geolocation' in navigator)) {
      setGpsError(
        lang === 'ar' ? 'تعذر تحديد الموقع: الجهاز لا يدعم GPS.' : 'Geolocation is not supported.',
      );
      return;
    }

    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsLoading(false);
        const ageMs = pos.timestamp ? Date.now() - pos.timestamp : 0;
        if (ageMs > 30_000) {
          setGpsError(
            lang === 'ar'
              ? 'الإشارة التي تم استقبالها قديمة. تحقّق من تغطية GPS ثم أعد المحاولة.'
              : 'Received location fix is stale. Retry with a clearer GPS signal.',
          );
          return;
        }
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lon = Number(pos.coords.longitude.toFixed(5));
        const nearest = findNearestCity(lat, lon, CITIES);
        const tzOffset = -new Date().getTimezoneOffset() / 60;

        if (nearest && nearest.distanceKm <= 45) {
          onSelectCity(
            {
              ...nearest.city,
              latitude: lat,
              longitude: lon,
              timezoneOffsetHours: nearest.city.countryEn === 'Saudi Arabia' ? 3 : tzOffset,
            },
            true,
          );
        } else {
          onSelectCity(
            {
              id: `gps_${lat.toFixed(2)}_${lon.toFixed(2)}`,
              nameAr: nearest ? `${nearest.city.nameAr} (قريب)` : 'موقع GPS',
              nameEn: nearest ? `${nearest.city.nameEn} (Nearby)` : 'GPS Location',
              countryAr: nearest?.city.countryAr || '',
              countryEn: nearest?.city.countryEn || '',
              latitude: lat,
              longitude: lon,
              timezoneOffsetHours: tzOffset,
            },
            true,
          );
        }
        onClose();
      },
      (err) => {
        setGpsLoading(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGpsError(
            lang === 'ar'
              ? 'تم رفض صلاحية الموقع. اسمح بها من إعدادات التطبيق لتحديث المدينة تلقائياً، أو اختر المدينة بالبحث.'
              : 'Location permission denied. Allow it in settings or pick a city below.',
          );
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          setGpsError(
            lang === 'ar'
              ? 'تعذر تحديد الموقع حالياً. تأكد من تشغيل GPS بالخارج أو اختر المدينة يدوياً.'
              : 'GPS position unavailable right now. Pick a city manually.',
          );
        } else {
          setGpsError(
            lang === 'ar'
              ? 'انتهت مهلة البحث عن إشارة GPS. يمكنك المحاولة مجدداً أو اختيار المدينة بالبحث.'
              : 'GPS lookup timed out. Retry or pick a city manually.',
          );
        }
      },
      { enableHighAccuracy: true, timeout: 14_000, maximumAge: 0 },
    );
  };

  if (!open) return null;

  const combinedRemote = remoteResults.filter(
    (r) =>
      !localResults.some(
        (l) =>
          Math.abs(l.latitude - r.latitude) < 0.05 && Math.abs(l.longitude - r.longitude) < 0.05,
      ),
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={lang === 'ar' ? 'اختيار المدينة السعودية' : 'Select City'}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-3xl bg-[#090C12] border border-white/12 shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
              <MapPin size={18} style={{ color: accentColor }} />
              <span>{lang === 'ar' ? 'اختر المدينة للطقس ومواقيت الصلاة' : 'Select City'}</span>
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5 truncate">
              {lang === 'ar'
                ? `المدينة الحالية: ${currentCityName} · تشمل جميع مناطق المملكة (13 منطقة)`
                : `Current: ${currentCityName} · Covers all 13 Saudi regions`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
            className="p-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-zinc-300"
          >
            <X size={18} />
          </button>
        </div>

        {/* Search Input + GPS Button */}
        <div className="px-5 pt-4 pb-3 space-y-3 shrink-0">
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search
                size={16}
                className="text-zinc-400 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none"
              />
              <input
                ref={inputRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  lang === 'ar'
                    ? 'ابحث باسم المدينة (مثلاً: الطائف، الهدا، الشفا، أبها، ينبع)...'
                    : 'Search city (e.g. Taif, Al Hada, Al Shafa, Abha)...'
                }
                className="w-full rounded-2xl bg-white/[0.05] border border-white/12 ps-10 pe-4 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/30"
              />
            </div>
            <button
              type="button"
              onClick={handleGpsDetect}
              disabled={gpsLoading}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold text-white shrink-0 disabled:opacity-60 transition-opacity hover:opacity-95"
              style={{ backgroundColor: accentColor }}
            >
              {gpsLoading ? <Loader2 size={15} className="animate-spin" /> : <LocateFixed size={15} />}
              <span>{lang === 'ar' ? 'تحديد موقعي (GPS)' : 'Use GPS'}</span>
            </button>
          </div>

          {gpsError && (
            <div className="text-xs text-amber-200 bg-amber-500/12 border border-amber-400/25 rounded-xl px-3.5 py-2">
              {gpsError}
            </div>
          )}

          {/* Region Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            {SAUDI_REGIONS.map((reg) => {
              const active = selectedRegion === reg;
              return (
                <button
                  key={reg}
                  type="button"
                  onClick={() => setSelectedRegion(reg)}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors border ${
                    active
                      ? 'text-white border-white/30 bg-white/15'
                      : 'text-zinc-400 border-white/8 bg-white/[0.03] hover:text-white'
                  }`}
                >
                  {reg === 'الكل' && lang === 'en' ? 'All' : reg}
                </button>
              );
            })}
          </div>
        </div>

        {/* Results Grid */}
        <div className="flex-1 min-h-0 overflow-y-auto px-5 pb-5 space-y-4">
          {localResults.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {localResults.map((city) => {
                const isSelected = city.id === currentCityId;
                return (
                  <button
                    key={city.id}
                    type="button"
                    onClick={() => {
                      onSelectCity(city, false);
                      onClose();
                    }}
                    className={`rounded-2xl px-3.5 py-2.5 border text-start flex items-center justify-between gap-2 transition-colors ${
                      isSelected
                        ? 'bg-white/[0.13] border-white/30 text-white'
                        : 'bg-white/[0.03] border-white/[0.07] text-zinc-200 hover:bg-white/[0.09]'
                    }`}
                    style={isSelected ? { borderColor: `${accentColor}AA` } : undefined}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white truncate">
                        {lang === 'ar' ? city.nameAr : city.nameEn}
                      </div>
                      <div className="text-[11px] text-zinc-400 truncate">
                        {lang === 'ar'
                          ? `${city.regionAr || city.countryAr}`
                          : `${city.regionEn || city.countryEn}`}
                      </div>
                    </div>
                    <span
                      className="font-display-num text-[10px] text-zinc-500 shrink-0"
                      dir="ltr"
                    >
                      {city.latitude.toFixed(2)}, {city.longitude.toFixed(2)}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : !remoteLoading && combinedRemote.length === 0 ? (
            <div className="py-10 text-center text-sm text-zinc-400">
              {lang === 'ar'
                ? 'لم يتم العثور على مدينة مطابقة. جرّب كتابة الاسم بشكل مختلف أو استخدم GPS.'
                : 'No matching city found. Try another spelling or use GPS.'}
            </div>
          ) : null}

          {remoteLoading && (
            <div className="flex items-center justify-center gap-2 text-xs text-zinc-400 py-2">
              <Loader2 size={14} className="animate-spin" />
              <span>
                {lang === 'ar'
                  ? 'جاري البحث عن القرى والمراكز عبر الإنترنت...'
                  : 'Searching additional towns online...'}
              </span>
            </div>
          )}

          {combinedRemote.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-white/8">
              <div className="text-[11px] font-semibold text-zinc-400">
                {lang === 'ar' ? 'نتائج إضافية عبر البحث الجغرافي' : 'Additional geocoding results'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {combinedRemote.map((city) => (
                  <button
                    key={city.id}
                    type="button"
                    onClick={() => {
                      onSelectCity(city, false);
                      onClose();
                    }}
                    className="rounded-2xl px-3.5 py-2.5 border border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.09] text-start flex items-center justify-between gap-2 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white truncate">
                        {lang === 'ar' ? city.nameAr : city.nameEn}
                      </div>
                      <div className="text-[11px] text-zinc-400 truncate">
                        {[city.regionAr || city.regionEn, city.countryAr || city.countryEn]
                          .filter(Boolean)
                          .join(' · ')}
                      </div>
                    </div>
                    <span className="font-display-num text-[10px] text-zinc-500 shrink-0" dir="ltr">
                      {city.latitude.toFixed(2)}, {city.longitude.toFixed(2)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
