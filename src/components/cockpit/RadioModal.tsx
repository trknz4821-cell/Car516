import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Loader2,
  Pause,
  Play,
  Radio,
  Search,
  SkipBack,
  SkipForward,
  Star,
  Volume2,
  WifiOff,
  X,
} from 'lucide-react';
import { RADIO_CATEGORIES, RadioCategory, RadioStation } from '../../data/radioStations';
import { filterRadioStations } from '../../utils/radioMeta';
import { LiveRadioMeta, RadioPlayState } from '../../hooks/useRadioPlayer';

interface RadioModalProps {
  open: boolean;
  onClose: () => void;
  lang: 'ar' | 'en';
  accentColor: string;
  isOnline: boolean;
  stations: RadioStation[];
  currentStation: RadioStation;
  playState: RadioPlayState;
  errorMessageAr: string | null;
  errorMessageEn: string | null;
  liveMeta: LiveRadioMeta | null;
  favoriteIds: string[];
  volume: number;
  onVolumeChange: (v: number) => void;
  onToggleFavorite: (id: string) => void;
  onPlayStation: (station: RadioStation) => void;
  onTogglePlay: () => void;
  onStepStation: (delta: 1 | -1) => void;
}

export const RadioModal: React.FC<RadioModalProps> = ({
  open,
  onClose,
  lang,
  accentColor,
  isOnline,
  stations,
  currentStation,
  playState,
  errorMessageAr,
  errorMessageEn,
  liveMeta,
  favoriteIds,
  volume,
  onVolumeChange,
  onToggleFavorite,
  onPlayStation,
  onTogglePlay,
  onStepStation,
}) => {
  const [category, setCategory] = useState<RadioCategory>('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(
    () => filterRadioStations(stations, category, query, favoriteIds),
    [stations, category, query, favoriteIds],
  );

  if (!open) return null;

  const isPlaying = playState === 'playing';
  const isLoading = playState === 'loading';
  const errorText = lang === 'ar' ? errorMessageAr : errorMessageEn;
  const activeMetaTitle = liveMeta?.streamTitle || liveMeta?.stationName || '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-3 md:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="radio-modal-title"
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
    >
      <div className="w-full max-w-5xl h-[90vh] max-h-[820px] rounded-3xl bg-[#090B10] border border-white/12 shadow-2xl overflow-hidden flex flex-col">
        {/* Header & Active Player */}
        <div className="p-4 md:p-5 border-b border-white/10 bg-gradient-to-l from-white/[0.04] via-transparent to-transparent space-y-3 shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-12 h-12 rounded-2xl flex items-center justify-center overflow-hidden shrink-0 border border-white/15"
                style={{ backgroundColor: `${currentStation.badgeColor}28`, color: currentStation.badgeColor }}
              >
                {currentStation.logoUrl ? (
                  <img
                    src={currentStation.logoUrl}
                    alt={currentStation.nameAr}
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
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 id="radio-modal-title" className="text-lg md:text-xl font-bold text-white truncate">
                    {lang === 'ar' ? currentStation.nameAr : currentStation.nameEn}
                  </h2>
                  {currentStation.frequency && (
                    <span
                      dir="ltr"
                      className="font-display-num text-xs px-2 py-0.5 rounded-lg bg-white/10 text-zinc-200 inline-block"
                    >
                      {currentStation.frequency}
                    </span>
                  )}
                </div>
                <p className="text-xs text-zinc-400 truncate mt-0.5">
                  {activeMetaTitle
                    ? `${lang === 'ar' ? 'يُبث الآن:' : 'Now playing:'} ${activeMetaTitle}`
                    : lang === 'ar'
                      ? `${currentStation.descriptionAr} · ${
                          isPlaying ? 'لا يرسل البث اسم البرنامج حالياً' : 'بث مباشر عبر الإنترنت'
                        }`
                      : `${currentStation.descriptionEn} · ${
                          isPlaying ? 'No live program metadata provided' : 'Live internet stream'
                        }`}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label={lang === 'ar' ? 'إغلاق الراديو' : 'Close Radio'}
              className="p-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.16] text-white shrink-0"
            >
              <X size={18} />
            </button>
          </div>

          {/* Offline / Error Banner */}
          {!isOnline && (
            <div className="rounded-xl bg-amber-500/12 border border-amber-500/35 px-3.5 py-2 flex items-center gap-2 text-xs text-amber-200">
              <WifiOff size={15} className="shrink-0" />
              <span>
                {lang === 'ar'
                  ? 'راديو الإنترنت يحتاج اتصالاً بالإنترنت لتشغيل المحطات. بقية مزايا DRIVE OS تعمل دون إنترنت.'
                  : 'Internet Radio requires an active internet connection. Other DRIVE OS features remain available offline.'}
              </span>
            </div>
          )}

          {errorText && isOnline && (
            <div className="rounded-xl bg-rose-500/12 border border-rose-500/35 px-3.5 py-2 flex items-center gap-2 text-xs text-rose-200">
              <AlertCircle size={15} className="shrink-0" />
              <span>{errorText}</span>
            </div>
          )}

          {/* Playback Controls Row */}
          <div className="flex flex-wrap items-center justify-between gap-3" dir="ltr">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onStepStation(-1)}
                aria-label={lang === 'ar' ? 'المحطة السابقة' : 'Previous station'}
                className="p-2.5 rounded-xl bg-white/[0.07] hover:bg-white/[0.14] text-white"
              >
                <SkipBack size={16} />
              </button>
              <button
                type="button"
                onClick={onTogglePlay}
                aria-label={isPlaying ? (lang === 'ar' ? 'إيقاف' : 'Pause') : lang === 'ar' ? 'تشغيل' : 'Play'}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white transition-opacity hover:opacity-95"
                style={{ backgroundColor: accentColor }}
              >
                {isLoading ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : isPlaying ? (
                  <Pause size={16} />
                ) : (
                  <Play size={16} />
                )}
                <span>
                  {isLoading
                    ? lang === 'ar'
                      ? 'جاري الاتصال...'
                      : 'Connecting...'
                    : isPlaying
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
                onClick={() => onStepStation(1)}
                aria-label={lang === 'ar' ? 'المحطة التالية' : 'Next station'}
                className="p-2.5 rounded-xl bg-white/[0.07] hover:bg-white/[0.14] text-white"
              >
                <SkipForward size={16} />
              </button>
            </div>

            <div className="flex items-center gap-3">
              <label className="flex items-center gap-2 text-zinc-300 text-xs">
                <Volume2 size={15} />
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={volume}
                  onChange={(e) => onVolumeChange(Number(e.target.value))}
                  aria-label={lang === 'ar' ? 'مستوى الصوت' : 'Volume'}
                  className="w-28 accent-blue-500"
                />
                <span className="font-display-num w-8">{Math.round(volume * 100)}%</span>
              </label>

              <button
                type="button"
                onClick={() => onToggleFavorite(currentStation.id)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/[0.07] hover:bg-white/[0.14] text-xs font-semibold text-zinc-100"
              >
                <Star
                  size={14}
                  className={
                    favoriteIds.includes(currentStation.id)
                      ? 'fill-amber-400 text-amber-400'
                      : 'text-zinc-400'
                  }
                />
                <span>{lang === 'ar' ? 'المفضلة' : 'Favorite'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Search & Category Tabs */}
        <div className="px-4 md:px-5 py-3 border-b border-white/8 flex flex-col md:flex-row md:items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
            {RADIO_CATEGORIES.map((cat) => {
              const active = cat.id === category;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors border ${
                    active
                      ? 'bg-white/16 text-white border-white/25'
                      : 'bg-white/[0.03] text-zinc-400 border-white/6 hover:text-white hover:bg-white/[0.08]'
                  }`}
                >
                  {lang === 'ar' ? cat.labelAr : cat.labelEn}
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:w-72 shrink-0">
            <Search size={14} className="absolute top-1/2 -translate-y-1/2 start-3 text-zinc-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={lang === 'ar' ? 'ابحث باسم المحطة أو الدولة...' : 'Search station or country...'}
              aria-label={lang === 'ar' ? 'بحث في المحطات' : 'Search radio stations'}
              className="w-full ps-9 pe-3 py-2 rounded-xl bg-white/[0.05] border border-white/10 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-blue-500"
            />
          </div>
        </div>

        {/* Stations Grid */}
        <div className="flex-1 overflow-y-auto p-4 md:p-5">
          {filtered.length === 0 ? (
            <div className="h-48 flex items-center justify-center text-sm text-zinc-500">
              {lang === 'ar' ? 'لا توجد محطات مطابقة للبحث.' : 'No matching stations found.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filtered.map((station) => {
                const isSelected = station.id === currentStation.id;
                const isFav = favoriteIds.includes(station.id);
                return (
                  <div
                    key={station.id}
                    className={`rounded-2xl p-3 border transition-all flex items-center justify-between gap-2.5 ${
                      isSelected
                        ? 'bg-white/[0.1] border-white/30'
                        : 'bg-white/[0.03] border-white/8 hover:bg-white/[0.07]'
                    }`}
                    style={
                      isSelected
                        ? { borderColor: `${accentColor}99`, boxShadow: `0 0 18px -8px ${accentColor}` }
                        : undefined
                    }
                  >
                    <button
                      type="button"
                      onClick={() => onPlayStation(station)}
                      className="flex items-center gap-3 flex-1 min-w-0 text-start"
                    >
                      <span
                        className="w-11 h-11 rounded-xl flex items-center justify-center overflow-hidden shrink-0"
                        style={{ backgroundColor: `${station.badgeColor}28`, color: station.badgeColor }}
                      >
                        {station.logoUrl ? (
                          <img
                            src={station.logoUrl}
                            alt={station.nameAr}
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              e.currentTarget.style.display = 'none';
                            }}
                          />
                        ) : (
                          <Radio size={20} />
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-white truncate">
                          {lang === 'ar' ? station.nameAr : station.nameEn}
                        </div>
                        <div className="text-[11px] text-zinc-400 truncate mt-0.5">
                          {lang === 'ar' ? station.countryAr : station.countryEn}
                          {station.frequency ? (
                            <>
                              {' · '}
                              <span dir="ltr" className="inline-block">
                                {station.frequency}
                              </span>
                            </>
                          ) : null}
                          {' · '}
                          <span className="uppercase">{station.format}</span>
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => onToggleFavorite(station.id)}
                      aria-label={
                        lang === 'ar'
                          ? `${isFav ? 'إزالة من المفضلة' : 'إضافة للمفضلة'}: ${station.nameAr}`
                          : `Toggle favorite ${station.nameEn}`
                      }
                      className="p-2 rounded-xl hover:bg-white/10 shrink-0"
                    >
                      <Star
                        size={15}
                        className={isFav ? 'fill-amber-400 text-amber-400' : 'text-zinc-500'}
                      />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer note */}
        <div className="px-5 py-2.5 border-t border-white/8 text-[11px] text-zinc-400 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <span>
            {lang === 'ar'
              ? `${filtered.length} محطة إذاعية مباشرة · راديو الإنترنت يحتاج اتصالاً بالإنترنت`
              : `${filtered.length} live stations · Internet connection required`}
          </span>
          <span>
            {lang === 'ar'
              ? 'البيانات الوصفية (إن توفرت) تُقرأ مباشرة من البث دون أي أسماء وهمية'
              : 'Live metadata shown only when broadcast provides it'}
          </span>
        </div>
      </div>
    </div>
  );
};
