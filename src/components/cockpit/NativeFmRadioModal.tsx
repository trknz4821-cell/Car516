import React, { useState } from 'react';
import {
  AlertCircle,
  ExternalLink,
  Info,
  Pause,
  Play,
  Plus,
  Radio,
  Search,
  SkipBack,
  SkipForward,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {
  formatFmFrequency,
  isValidLogoUrl,
  NativeFmHardwareState,
  NativeFmRadioApp,
  parseFmFrequencyInput,
  SavedFmFavorite,
} from '../../utils/nativeFmRadio';

interface NativeFmRadioModalProps {
  open: boolean;
  onClose: () => void;
  lang: 'ar' | 'en';
  accentColor: string;
  hasNativeBridge: boolean;
  detectedApps: NativeFmRadioApp[];
  hardwareState: NativeFmHardwareState;
  favorites: SavedFmFavorite[];
  lastSelectedId: string | null;
  commandFeedback: string | null;
  onOpenNativeApp: (pkg?: string) => void;
  onSendFmCommand: (cmd: 'toggle' | 'next' | 'prev' | 'scan') => void;
  onAddFavorite: (freqMhz: number, name: string, logoUrl?: string) => void;
  onRemoveFavorite: (id: string) => void;
  onSelectFavorite: (fav: SavedFmFavorite) => void;
}

export const NativeFmRadioModal: React.FC<NativeFmRadioModalProps> = ({
  open,
  onClose,
  lang,
  accentColor,
  hasNativeBridge,
  detectedApps,
  hardwareState,
  favorites,
  lastSelectedId,
  commandFeedback,
  onOpenNativeApp,
  onSendFmCommand,
  onAddFavorite,
  onRemoveFavorite,
  onSelectFavorite,
}) => {
  const [freqInput, setFreqInput] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [logoInput, setLogoInput] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [showDiag, setShowDiag] = useState(false);

  if (!open) return null;

  const lastFav = favorites.find((f) => f.id === lastSelectedId) || null;
  const displayFreq =
    hardwareState.frequencyMhz !== null
      ? formatFmFrequency(hardwareState.frequencyMhz)
      : lastFav
        ? formatFmFrequency(lastFav.frequencyMhz)
        : '—';
  const displayTitle =
    hardwareState.rdsStationName ||
    lastFav?.name ||
    (detectedApps[0]?.name
      ? detectedApps[0].name
      : lang === 'ar'
        ? 'راديو FM الأصلي (بدون إنترنت)'
        : 'Native OEM FM Radio');

  const handleSaveFavorite = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const freq = parseFmFrequencyInput(freqInput);
    if (freq === null) {
      setFormError(
        lang === 'ar'
          ? 'أدخل تردد FM حقيقي بين 87.5 و 108.0 MHz.'
          : 'Enter a real FM frequency between 87.5 and 108.0 MHz.',
      );
      return;
    }
    if (!isValidLogoUrl(logoInput)) {
      setFormError(
        lang === 'ar'
          ? 'رابط الشعار يجب أن يبدأ بـ https:// أو اتركه فارغاً.'
          : 'Logo URL must start with https:// or stay empty.',
      );
      return;
    }
    onAddFavorite(freq, nameInput, logoInput || undefined);
    setFreqInput('');
    setNameInput('');
    setLogoInput('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-3 md:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="native-fm-modal-title"
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
    >
      <div className="w-full max-w-4xl max-h-[92vh] rounded-3xl bg-[#090B10] border border-white/12 shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="p-5 border-b border-white/10 flex items-start justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3.5 min-w-0">
            <div
              className="w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 border border-white/15"
              style={{ backgroundColor: `${accentColor}26`, color: accentColor }}
            >
              <Radio size={28} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 id="native-fm-modal-title" className="text-xl font-bold text-white truncate">
                  {displayTitle}
                </h2>
                <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-400/30 text-emerald-200">
                  {lang === 'ar' ? 'FM أصلي · بدون إنترنت' : 'Offline FM'}
                </span>
              </div>
              <div className="flex items-center gap-3 mt-1 text-xs text-zinc-400 flex-wrap">
                <span className="font-display-num text-base font-extrabold text-white" dir="ltr">
                  {displayFreq}
                </span>
                <span>·</span>
                <span>
                  {hardwareState.rdsStationName
                    ? `RDS: ${hardwareState.rdsStationName}`
                    : lang === 'ar'
                      ? 'RDS: غير مرسل من النظام حالياً'
                      : 'RDS: Not provided by system'}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'ar' ? 'إغلاق راديو FM' : 'Close FM Radio'}
            className="p-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.16] text-white shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Tuner Hardware Controls */}
          <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-4 flex flex-wrap items-center justify-between gap-3" dir="ltr">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onSendFmCommand('prev')}
                aria-label={lang === 'ar' ? 'المحطة السابقة' : 'Previous'}
                className="p-3 rounded-xl bg-white/[0.07] hover:bg-white/[0.14] text-white"
              >
                <SkipBack size={17} />
              </button>
              <button
                type="button"
                onClick={() => onSendFmCommand('toggle')}
                aria-label={lang === 'ar' ? 'تشغيل / إيقاف FM' : 'Play/Pause FM'}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-bold text-white"
                style={{ backgroundColor: accentColor }}
              >
                {hardwareState.playing ? <Pause size={17} /> : <Play size={17} />}
                <span>{lang === 'ar' ? 'تشغيل / إيقاف' : 'Play / Pause'}</span>
              </button>
              <button
                type="button"
                onClick={() => onSendFmCommand('next')}
                aria-label={lang === 'ar' ? 'المحطة التالية' : 'Next'}
                className="p-3 rounded-xl bg-white/[0.07] hover:bg-white/[0.14] text-white"
              >
                <SkipForward size={17} />
              </button>
              <button
                type="button"
                onClick={() => onSendFmCommand('scan')}
                className="inline-flex items-center gap-1.5 px-3.5 py-3 rounded-xl bg-white/[0.07] hover:bg-white/[0.14] text-xs font-semibold text-zinc-100"
              >
                <Search size={14} />
                <span>{lang === 'ar' ? 'بحث تلقائي' : 'Seek'}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => onOpenNativeApp(detectedApps[0]?.packageName)}
              className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-emerald-600/90 hover:bg-emerald-500 text-xs font-bold text-white"
              dir={lang === 'ar' ? 'rtl' : 'ltr'}
            >
              <ExternalLink size={15} />
              <span>{lang === 'ar' ? 'فتح تطبيق الراديو الأصلي' : 'Open OEM FM App'}</span>
            </button>
          </div>

          {commandFeedback && (
            <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 px-4 py-2.5 text-xs text-amber-100 flex items-start gap-2">
              <AlertCircle size={15} className="shrink-0 mt-0.5 text-amber-300" />
              <span>{commandFeedback}</span>
            </div>
          )}

          {/* Detected Native FM Radio Apps */}
          <section className="space-y-2.5">
            <h3 className="text-sm font-bold text-white">
              {lang === 'ar'
                ? 'تطبيقات راديو FM الأصلية المكتشفة في الشاشة'
                : 'Detected Native OEM FM Radio Apps'}
            </h3>

            {!hasNativeBridge ? (
              <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-4 text-xs text-zinc-300 leading-relaxed">
                {lang === 'ar'
                  ? 'أنت تتصفح DRIVE OS من متصفح ويب. عند تثبيت ملف DRIVE-OS.apk على شاشة السيارة المستهدفة، سيقوم التطبيق تلقائياً بفحص النظام واكتشاف تطبيق الراديو الأصلي (مثل com.syu.radio أو com.microntek.radio أو com.android.fmradio) وفتحه والتحكم به دون استخدام أي بث إنترنت.'
                  : 'You are viewing DRIVE OS in a web browser. Inside DRIVE-OS.apk on the car head unit, DRIVE OS automatically discovers installed OEM FM radio packages (e.g. com.syu.radio, com.microntek.radio, com.android.fmradio).'}
              </div>
            ) : detectedApps.length === 0 ? (
              <div className="rounded-2xl bg-amber-500/10 border border-amber-500/25 p-4 text-xs text-amber-100 leading-relaxed">
                {lang === 'ar'
                  ? 'لم يُعثر على حزمة راديو FM معروفة تلقائياً في قائمة تطبيقات Android لهذا الجهاز. يمكنك فتح راديو الشاشة الأصلي من قائمة «المثبتة» أو تزويدنا باسم الحزمة (Package Name) لإضافته.'
                  : 'No known OEM FM radio package was detected automatically. Open it from Installed Apps or provide its package name for direct integration.'}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {detectedApps.map((app) => (
                  <button
                    key={app.packageName}
                    type="button"
                    onClick={() => onOpenNativeApp(app.packageName)}
                    className="rounded-2xl p-3.5 bg-white/[0.04] hover:bg-white/[0.1] border border-white/10 flex items-center gap-3 text-start transition-colors"
                  >
                    {app.iconDataUrl ? (
                      <img src={app.iconDataUrl} alt={app.name} className="w-11 h-11 rounded-xl shrink-0" />
                    ) : (
                      <span className="w-11 h-11 rounded-xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0">
                        <Radio size={20} />
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-bold text-white truncate">{app.name}</div>
                      <div className="text-[11px] font-mono text-zinc-400 truncate" dir="ltr">
                        {app.packageName}
                      </div>
                      {app.platformHint && (
                        <div className="text-[10.5px] text-zinc-500 truncate">{app.platformHint}</div>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* User-saved Real FM Favorite Frequencies (ZERO fake stations preloaded) */}
          <section className="space-y-3">
            <h3 className="text-sm font-bold text-white">
              {lang === 'ar'
                ? 'المحطات والترددات المفضلة (يحفظها المستخدم يدوياً بدون ترددات وهمية)'
                : 'Saved Favorite FM Frequencies (Real Local Frequencies)'}
            </h3>

            <form
              onSubmit={handleSaveFavorite}
              className="rounded-2xl bg-white/[0.03] border border-white/10 p-4 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
            >
              <div className="sm:col-span-3">
                <label htmlFor="fm-freq" className="text-[11px] text-zinc-400 block mb-1">
                  {lang === 'ar' ? 'التردد (MHz)' : 'Frequency (MHz)'}
                </label>
                <input
                  id="fm-freq"
                  type="text"
                  dir="ltr"
                  value={freqInput}
                  onChange={(e) => setFreqInput(e.target.value)}
                  placeholder="99.0"
                  className="w-full rounded-xl bg-black/40 border border-white/10 px-3 py-2 text-xs text-white font-display-num"
                />
              </div>
              <div className="sm:col-span-4">
                <label htmlFor="fm-name" className="text-[11px] text-zinc-400 block mb-1">
                  {lang === 'ar' ? 'اسم المحطة الحقيقي' : 'Station name'}
                </label>
                <input
                  id="fm-name"
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder={lang === 'ar' ? 'مثال: إذاعة القرآن الكريم' : 'e.g. Quran Radio'}
                  className="w-full rounded-xl bg-black/40 border border-white/10 px-3 py-2 text-xs text-white"
                />
              </div>
              <div className="sm:col-span-3">
                <label htmlFor="fm-logo" className="text-[11px] text-zinc-400 block mb-1">
                  {lang === 'ar' ? 'رابط الشعار (اختياري)' : 'Logo URL (optional)'}
                </label>
                <input
                  id="fm-logo"
                  type="text"
                  dir="ltr"
                  value={logoInput}
                  onChange={(e) => setLogoInput(e.target.value)}
                  placeholder="https://..."
                  className="w-full rounded-xl bg-black/40 border border-white/10 px-3 py-2 text-xs text-white"
                />
              </div>
              <button
                type="submit"
                className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold text-white"
                style={{ backgroundColor: accentColor }}
              >
                <Plus size={14} />
                <span>{lang === 'ar' ? 'حفظ' : 'Save'}</span>
              </button>
            </form>

            {formError && <p className="text-xs text-rose-300">{formError}</p>}

            {favorites.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/15 p-6 text-center text-xs text-zinc-400">
                {lang === 'ar'
                  ? 'لا توجد ترددات محفوظة بعد. أضف ترددات FM المحلية الحقيقية في منطقتك ليتم حفظها دون إنترنت.'
                  : 'No saved FM frequencies yet. Add your real local FM frequencies to persist them offline.'}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {favorites.map((fav) => {
                  const active = fav.id === lastSelectedId;
                  return (
                    <div
                      key={fav.id}
                      className={`rounded-2xl p-3 border flex items-center justify-between gap-2 ${
                        active ? 'bg-white/[0.1] border-white/30' : 'bg-white/[0.03] border-white/8'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectFavorite(fav)}
                        className="flex items-center gap-2.5 flex-1 min-w-0 text-start"
                      >
                        {fav.logoUrl ? (
                          <img src={fav.logoUrl} alt={fav.name} className="w-9 h-9 rounded-lg object-cover shrink-0" />
                        ) : (
                          <span className="w-9 h-9 rounded-lg bg-white/8 flex items-center justify-center text-amber-300 shrink-0">
                            <Star size={15} className="fill-amber-400 text-amber-400" />
                          </span>
                        )}
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">{fav.name}</div>
                          <div className="font-display-num text-[11px] text-zinc-400" dir="ltr">
                            {formatFmFrequency(fav.frequencyMhz)}
                          </div>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveFavorite(fav.id)}
                        aria-label={`Remove ${fav.name}`}
                        className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* OEM Technical Requirements & Diagnostics */}
          <div className="border-t border-white/10 pt-3">
            <button
              type="button"
              onClick={() => setShowDiag((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white"
            >
              <Info size={14} />
              <span>
                {lang === 'ar'
                  ? 'متطلبات التحكم المباشر بمستقبل FM وRDS حسب الشركة المصنعة'
                  : 'OEM FM Tuner & RDS Technical Requirements'}
              </span>
            </button>
            {showDiag && (
              <div className="mt-3 rounded-2xl bg-black/40 border border-white/10 p-4 text-xs text-zinc-300 space-y-2.5 leading-relaxed">
                <p>
                  {lang === 'ar'
                    ? 'لا يتيح نظام Android الرسمي للتطبيقات العادية التحكم المباشر في شريحة FM (صلاحية android.permission.ACCESS_FM_RADIO محصورة بتطبيقات النظام الموقعة من الشركة المصنعة).'
                    : 'Standard Android restricts direct FM chip control (android.permission.ACCESS_FM_RADIO is signature/privileged only for OEM system apps).'}
                </p>
                <p>
                  {lang === 'ar'
                    ? 'لتفعيل الضبط المباشر للتردد والبحث التلقائي وقراءة RDS داخل DRIVE OS على شاشتك، يلزم أحد الخيارات التالية من الشركة المصنعة للشاشة:'
                    : 'To unlock direct frequency tuning, auto-scan, and RDS readout inside DRIVE OS, your head-unit vendor must provide one of:'}
                </p>
                <ul className="list-disc list-inside text-zinc-400 space-y-1">
                  <li>
                    {lang === 'ar'
                      ? 'توثيق Broadcast Intents أو SDK الخاص بالمنصة (مثل FYT/Topway com.syu.radio أو Microntek MTCD/MTCE com.microntek.radio).'
                      : 'Vendor Broadcast Intents or SDK docs (e.g. FYT/Topway com.syu.radio or Microntek com.microntek.radio).'}
                  </li>
                  <li className="font-mono text-[11px]" dir="ltr">
                    adb shell pm list packages | grep -iE &apos;radio|fm|tuner|syu|microntek&apos;
                  </li>
                  <li className="font-mono text-[11px]" dir="ltr">
                    adb shell dumpsys package &lt;radio_package_name&gt;
                  </li>
                </ul>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
