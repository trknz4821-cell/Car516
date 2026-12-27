import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Download,
  Loader2,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Search,
  Trash2,
  Volume2,
  VolumeX,
  WifiOff,
  X,
} from 'lucide-react';
import {
  buildQuranSurahUrl,
  QURAN_RECITERS,
  QURAN_SURAHS,
  QuranSurah,
} from '../../data/quranCatalog';
import {
  deleteStoredAudio,
  downloadAndStoreAudioUrl,
  listStoredAudioKeys,
  quranAudioKey,
} from '../../utils/audioCache';
import {
  driveAudioEngine,
  DriveAudioSnapshot,
  getSavedResumeSec,
  hasNativeAudioPlayerBridge,
  loadResumePositions,
} from '../../utils/driveAudioEngine';

interface QuranPlayerModalProps {
  open: boolean;
  onClose: () => void;
  lang: 'ar' | 'en';
  accentColor: string;
}

const RECITER_PREF_KEY = 'driveos_quran_reciter_v1';

function formatLongTime(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '00:00';
  const total = Math.floor(sec);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const QuranPlayerModal: React.FC<QuranPlayerModalProps> = ({
  open,
  onClose,
  lang,
  accentColor,
}) => {
  const isAr = lang === 'ar';
  const [reciterId, setReciterId] = useState<string>(() => {
    try {
      const saved = window.localStorage.getItem(RECITER_PREF_KEY);
      if (saved && QURAN_RECITERS.some((r) => r.id === saved)) return saved;
    } catch {
      // ignore
    }
    return QURAN_RECITERS[0].id;
  });
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'offline'>('all');
  const [offlineKeys, setOfflineKeys] = useState<Set<string>>(new Set());
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);
  const [downloadPct, setDownloadPct] = useState<number>(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [snap, setSnap] = useState<DriveAudioSnapshot>(() => driveAudioEngine.getSnapshot());
  const [resumeMap, setResumeMap] = useState(() => loadResumePositions());
  const dlAbortRef = useRef<AbortController | null>(null);

  const activeReciter = useMemo(
    () => QURAN_RECITERS.find((r) => r.id === reciterId) || QURAN_RECITERS[0],
    [reciterId],
  );

  const isQuranActive = snap.track?.kind === 'quran';
  const activeSurahNum = useMemo(() => {
    if (!isQuranActive || !snap.track) return null;
    const match = snap.track.id.match(/^quran:[^:]+:(\d{3})$/);
    return match ? Number(match[1]) : null;
  }, [isQuranActive, snap.track]);

  useEffect(() => {
    const unsub = driveAudioEngine.subscribe((next) => {
      setSnap(next);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!open) return;
    setResumeMap(loadResumePositions());
    void listStoredAudioKeys('quran').then((keys) => setOfflineKeys(new Set(keys)));
  }, [open, snap.track?.id]);

  // Register next/prev transport handlers when a Quran Surah is loaded
  useEffect(() => {
    if (!isQuranActive || !activeSurahNum) return;
    const playByNumber = (num: number) => {
      const clamped = Math.max(1, Math.min(114, num));
      const surah = QURAN_SURAHS.find((s) => s.number === clamped);
      if (surah) void startSurah(surah, false);
    };
    driveAudioEngine.setTransportHandlers({
      onNext: activeSurahNum < 114 ? () => playByNumber(activeSurahNum + 1) : null,
      onPrev: activeSurahNum > 1 ? () => playByNumber(activeSurahNum - 1) : null,
      onEnded: activeSurahNum < 114 ? () => playByNumber(activeSurahNum + 1) : null,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isQuranActive, activeSurahNum, reciterId]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const handleReciterChange = (nextId: string) => {
    setReciterId(nextId);
    try {
      window.localStorage.setItem(RECITER_PREF_KEY, nextId);
    } catch {
      // ignore
    }
  };

  const startSurah = async (surah: QuranSurah, forceFromStart = false) => {
    setNotice(null);
    const key = quranAudioKey(reciterId, surah.number);
    const url = buildQuranSurahUrl(reciterId, surah.number);
    const startAtSec = forceFromStart ? 0 : getSavedResumeSec(key);

    await driveAudioEngine.play({
      id: key,
      kind: 'quran',
      titleAr: `سورة ${surah.nameAr}`,
      titleEn: `Surah ${surah.nameEn}`,
      subtitleAr: activeReciter.nameAr,
      subtitleEn: activeReciter.nameEn,
      streamUrl: url,
      storageKey: key,
      mimeType: 'audio/mpeg',
      resumeKey: key,
      startAtSec,
    });
  };

  const handleDownloadSurah = async (surah: QuranSurah) => {
    const key = quranAudioKey(reciterId, surah.number);
    if (downloadingKey === key) {
      dlAbortRef.current?.abort();
      setDownloadingKey(null);
      setDownloadPct(0);
      return;
    }
    setNotice(null);
    const ac = new AbortController();
    dlAbortRef.current = ac;
    setDownloadingKey(key);
    setDownloadPct(0);
    try {
      await downloadAndStoreAudioUrl(key, 'quran', buildQuranSurahUrl(reciterId, surah.number), {
        signal: ac.signal,
        onProgress: (pct) => setDownloadPct(pct),
      });
      setOfflineKeys((prev) => new Set([...prev, key]));
      setNotice(
        isAr
          ? `تم حفظ سورة ${surah.nameAr} محليًا للعمل دون إنترنت.`
          : `Saved Surah ${surah.nameEn} for offline listening.`,
      );
    } catch (err) {
      if (!ac.signal.aborted) {
        setNotice(
          err instanceof Error && err.message
            ? err.message
            : isAr
              ? 'تعذّر تحميل السورة. تأكد من الاتصال بالإنترنت.'
              : 'Could not download Surah. Check your connection.',
        );
      }
    } finally {
      if (dlAbortRef.current === ac) dlAbortRef.current = null;
      setDownloadingKey(null);
      setDownloadPct(0);
    }
  };

  const handleRemoveOffline = async (surah: QuranSurah) => {
    const key = quranAudioKey(reciterId, surah.number);
    await deleteStoredAudio(key);
    setOfflineKeys((prev) => {
      const next = new Set(prev);
      next.delete(key);
      return next;
    });
  };

  const filteredSurahs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return QURAN_SURAHS.filter((s) => {
      if (filterMode === 'offline' && !offlineKeys.has(quranAudioKey(reciterId, s.number))) {
        return false;
      }
      if (!q) return true;
      return (
        s.nameAr.includes(q) ||
        s.nameEn.toLowerCase().includes(q) ||
        String(s.number) === q
      );
    });
  }, [search, filterMode, offlineKeys, reciterId]);

  if (!open) return null;

  const progressPct =
    isQuranActive && snap.durationSec > 0
      ? Math.min(100, (snap.currentTimeSec / snap.durationSec) * 100)
      : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-2.5 md:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quran-player-title"
      dir={isAr ? 'rtl' : 'ltr'}
    >
      <div className="w-full max-w-4xl max-h-[92vh] rounded-3xl bg-[#090C12] border border-white/12 shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div
          className="px-4 md:px-6 py-3.5 border-b border-white/10 flex items-center justify-between gap-3 shrink-0"
          style={{
            background: `linear-gradient(135deg, ${accentColor}26 0%, rgba(10,14,22,0.96) 72%)`,
          }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 border border-emerald-400/35 text-emerald-300 flex items-center justify-center shrink-0">
              <BookOpen size={20} />
            </div>
            <div className="min-w-0">
              <h2 id="quran-player-title" className="text-lg md:text-xl font-extrabold text-white truncate">
                {isAr ? 'القرآن الكريم — استماع وتحميل دون إنترنت' : 'Holy Quran Player'}
              </h2>
              <p className="text-[11px] text-zinc-300 truncate">
                {hasNativeAudioPlayerBridge()
                  ? isAr
                    ? 'متصل بمشغل الصوت الأصلي في شاشة السيارة'
                    : 'Connected to native Android audio engine'
                  : isAr
                    ? 'تلاوات مرخّصة بجودة MP3 مع حفظ آخر موضع تشغيل والتشغيل المستمر'
                    : 'Licensed MP3 recitations with auto-resume & offline downloads'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق (يستمر الصوت بالخلفية)' : 'Minimize'}
            className="w-10 h-10 rounded-xl bg-white/[0.08] hover:bg-white/[0.16] text-zinc-200 hover:text-white inline-flex items-center justify-center shrink-0"
            title={isAr ? 'يستمر التشغيل عند الإغلاق' : 'Playback continues in background'}
          >
            <X size={18} />
          </button>
        </div>

        {/* Active Now-Playing Deck */}
        {isQuranActive && snap.track && (
          <div className="px-4 md:px-6 py-3.5 bg-white/[0.03] border-b border-white/10 space-y-2.5 shrink-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-base font-extrabold text-white truncate">
                    {isAr ? snap.track.titleAr : snap.track.titleEn}
                  </span>
                  {snap.sourceMode === 'offline' && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 text-[10.5px] font-bold">
                      <WifiOff size={10} />
                      <span>{isAr ? 'محلي' : 'Offline'}</span>
                    </span>
                  )}
                </div>
                <div className="text-xs text-zinc-400">
                  {isAr ? snap.track.subtitleAr : snap.track.subtitleEn}
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => driveAudioEngine.seekRelative(-15)}
                  className="px-2.5 h-9 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-xs font-bold text-zinc-200"
                >
                  {isAr ? '-15ث' : '-15s'}
                </button>
                <button
                  type="button"
                  disabled={!activeSurahNum || activeSurahNum <= 1}
                  onClick={() => {
                    if (!activeSurahNum || activeSurahNum <= 1) return;
                    const prev = QURAN_SURAHS.find((s) => s.number === activeSurahNum - 1);
                    if (prev) void startSurah(prev, false);
                  }}
                  aria-label={isAr ? 'السورة السابقة' : 'Previous Surah'}
                  className="w-9 h-9 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] disabled:opacity-30 text-white inline-flex items-center justify-center"
                >
                  {isAr ? <ChevronRight size={17} /> : <ChevronLeft size={17} />}
                </button>
                <button
                  type="button"
                  onClick={() => driveAudioEngine.togglePlayPause()}
                  className="min-w-[110px] h-10 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-sm font-extrabold inline-flex items-center justify-center gap-1.5"
                >
                  {snap.status === 'loading' ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : snap.status === 'playing' ? (
                    <>
                      <Pause size={16} className="fill-current" />
                      <span>{isAr ? 'إيقاف' : 'Pause'}</span>
                    </>
                  ) : (
                    <>
                      <Play size={16} className="fill-current" />
                      <span>{isAr ? 'استكمال' : 'Resume'}</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  disabled={!activeSurahNum || activeSurahNum >= 114}
                  onClick={() => {
                    if (!activeSurahNum || activeSurahNum >= 114) return;
                    const next = QURAN_SURAHS.find((s) => s.number === activeSurahNum + 1);
                    if (next) void startSurah(next, false);
                  }}
                  aria-label={isAr ? 'السورة التالية' : 'Next Surah'}
                  className="w-9 h-9 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] disabled:opacity-30 text-white inline-flex items-center justify-center"
                >
                  {isAr ? <ChevronLeft size={17} /> : <ChevronRight size={17} />}
                </button>
                <button
                  type="button"
                  onClick={() => driveAudioEngine.seekRelative(15)}
                  className="px-2.5 h-9 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-xs font-bold text-zinc-200"
                >
                  {isAr ? '+15ث' : '+15s'}
                </button>
                <button
                  type="button"
                  onClick={() => driveAudioEngine.seek(0)}
                  aria-label={isAr ? 'إعادة من البداية' : 'Restart'}
                  className="w-9 h-9 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-zinc-200 inline-flex items-center justify-center"
                >
                  <RotateCcw size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => driveAudioEngine.toggleRepeatOne()}
                  aria-label={isAr ? 'تكرار السورة' : 'Repeat Surah'}
                  className={`w-9 h-9 rounded-xl border inline-flex items-center justify-center ${
                    snap.repeatOne
                      ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                      : 'bg-white/[0.04] border-white/10 text-zinc-400'
                  }`}
                >
                  <Repeat size={15} />
                </button>
              </div>
            </div>

            {/* Seek Bar + Volume */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex-1 min-w-[200px] space-y-1">
                <div
                  role="slider"
                  tabIndex={0}
                  aria-label={isAr ? 'شريط التقدم' : 'Seek bar'}
                  aria-valuemin={0}
                  aria-valuemax={Math.round(snap.durationSec)}
                  aria-valuenow={Math.round(snap.currentTimeSec)}
                  onClick={(e) => {
                    if (snap.durationSec <= 0) return;
                    const rect = e.currentTarget.getBoundingClientRect();
                    const ratio = isAr
                      ? (rect.right - e.clientX) / rect.width
                      : (e.clientX - rect.left) / rect.width;
                    driveAudioEngine.seek(Math.max(0, Math.min(1, ratio)) * snap.durationSec);
                  }}
                  className="h-2.5 rounded-full bg-white/10 cursor-pointer overflow-hidden"
                >
                  <div
                    className="h-full rounded-full bg-emerald-400 transition-[width] duration-150"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <div className="flex justify-between text-[11px] font-display-num text-zinc-400" dir="ltr">
                  <span>{formatLongTime(snap.currentTimeSec)}</span>
                  <span>{formatLongTime(snap.durationSec)}</span>
                </div>
              </div>

              <div className="flex items-center gap-1.5 bg-white/[0.04] border border-white/10 rounded-xl px-2.5 h-9 shrink-0">
                <button
                  type="button"
                  onClick={() => driveAudioEngine.toggleMute()}
                  className="text-zinc-200 hover:text-white"
                  aria-label={isAr ? 'كتم الصوت' : 'Mute'}
                >
                  {snap.muted || snap.volume === 0 ? <VolumeX size={15} /> : <Volume2 size={15} />}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={snap.muted ? 0 : snap.volume}
                  onChange={(e) => driveAudioEngine.setVolume(Number(e.target.value))}
                  aria-label={isAr ? 'مستوى الصوت' : 'Volume'}
                  className="w-20 accent-emerald-400 cursor-pointer"
                />
              </div>
            </div>

            {snap.errorMessage && (
              <div className="rounded-xl bg-rose-500/12 border border-rose-400/35 px-3 py-2 text-xs text-rose-100 flex items-center gap-2">
                <AlertCircle size={15} className="shrink-0 text-rose-300" />
                <span>{snap.errorMessage}</span>
              </div>
            )}
          </div>
        )}

        {/* Reciter Picker + Search + Offline Filter */}
        <div className="px-4 md:px-6 py-3 border-b border-white/10 space-y-2.5 shrink-0">
          <div className="flex flex-wrap gap-1.5">
            {QURAN_RECITERS.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => handleReciterChange(r.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                  reciterId === r.id
                    ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-100'
                    : 'bg-white/[0.04] border-white/10 text-zinc-300 hover:bg-white/[0.09]'
                }`}
              >
                {isAr ? r.nameAr : r.nameEn}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search size={15} className="absolute top-1/2 -translate-y-1/2 start-3 text-zinc-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={isAr ? 'ابحث باسم السورة أو رقمها...' : 'Search Surah name or number...'}
                className="w-full ps-9 pe-3 py-2 rounded-xl bg-black/45 border border-white/10 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-emerald-400/50"
              />
            </div>

            <div className="flex items-center gap-1 bg-white/[0.05] p-1 rounded-xl shrink-0">
              <button
                type="button"
                onClick={() => setFilterMode('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                  filterMode === 'all' ? 'bg-white/18 text-white' : 'text-zinc-400'
                }`}
              >
                {isAr ? 'الكل (114)' : 'All (114)'}
              </button>
              <button
                type="button"
                onClick={() => setFilterMode('offline')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 ${
                  filterMode === 'offline' ? 'bg-emerald-500/25 text-emerald-200' : 'text-zinc-400'
                }`}
              >
                <WifiOff size={12} />
                <span>{isAr ? 'المحفوظة' : 'Offline'}</span>
              </button>
            </div>
          </div>

          {notice && (
            <div className="rounded-xl bg-blue-500/12 border border-blue-400/30 px-3 py-1.5 text-xs text-blue-100">
              {notice}
            </div>
          )}
        </div>

        {/* 114 Surahs List */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3 md:p-4">
          {filteredSurahs.length === 0 ? (
            <div className="py-12 text-center text-sm text-zinc-400">
              {filterMode === 'offline'
                ? isAr
                  ? 'لا توجد سور محمّلة دون إنترنت لهذا القارئ بعد. اضغط زر التحميل بجانب أي سورة.'
                  : 'No offline Surahs downloaded for this reciter yet.'
                : isAr
                  ? 'لم يتم العثور على سورة مطابقة.'
                  : 'No matching Surah found.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {filteredSurahs.map((surah) => {
                const key = quranAudioKey(reciterId, surah.number);
                const isOffline = offlineKeys.has(key);
                const isDl = downloadingKey === key;
                const isCurrent = isQuranActive && snap.track?.id === key;
                const savedPos = resumeMap[key]?.timeSec || 0;

                return (
                  <div
                    key={surah.number}
                    className={`rounded-2xl border p-2.5 flex items-center justify-between gap-2 transition-colors ${
                      isCurrent
                        ? 'bg-emerald-500/14 border-emerald-400/50'
                        : 'bg-white/[0.03] border-white/[0.08] hover:bg-white/[0.07]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (isCurrent) {
                          driveAudioEngine.togglePlayPause();
                        } else {
                          void startSurah(surah, false);
                        }
                      }}
                      className="flex-1 min-w-0 flex items-center gap-3 text-start"
                    >
                      <span className="w-9 h-9 rounded-xl bg-white/[0.06] text-xs font-display-num font-bold text-zinc-200 flex items-center justify-center shrink-0">
                        {isCurrent && snap.status === 'playing' ? (
                          <Pause size={15} className="text-emerald-300 fill-current" />
                        ) : (
                          surah.number
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-bold text-white truncate">
                          {isAr ? `سورة ${surah.nameAr}` : surah.nameEn}
                        </div>
                        <div className="text-[11px] text-zinc-400 flex flex-wrap items-center gap-1.5">
                          <span>
                            {surah.ayahs} {isAr ? 'آية' : 'ayahs'} ·{' '}
                            {surah.revelation === 'meccan'
                              ? isAr
                                ? 'مكية'
                                : 'Meccan'
                              : isAr
                                ? 'مدنية'
                                : 'Medinan'}
                          </span>
                          {savedPos >= 5 && (
                            <span className="text-emerald-300 font-semibold font-display-num">
                              · {isAr ? `استكمال ${formatLongTime(savedPos)}` : `Resume ${formatLongTime(savedPos)}`}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      {isOffline ? (
                        <button
                          type="button"
                          onClick={() => void handleRemoveOffline(surah)}
                          title={isAr ? 'حذف النسخة المحلية' : 'Remove offline copy'}
                          aria-label={isAr ? 'حذف النسخة المحلية' : 'Remove offline copy'}
                          className="px-2 h-8 rounded-lg bg-emerald-500/15 text-emerald-300 hover:bg-rose-500/20 hover:text-rose-200 inline-flex items-center gap-1 text-[10.5px] font-bold transition-colors"
                        >
                          <WifiOff size={12} />
                          <Trash2 size={11} />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleDownloadSurah(surah)}
                          title={isAr ? 'تنزيل للعمل دون إنترنت' : 'Download for offline'}
                          aria-label={isAr ? 'تنزيل للعمل دون إنترنت' : 'Download for offline'}
                          className="px-2.5 h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] text-zinc-200 inline-flex items-center gap-1 text-[11px] font-bold"
                        >
                          {isDl ? (
                            <>
                              <Loader2 size={12} className="animate-spin text-emerald-300" />
                              <span className="font-display-num">{downloadPct}%</span>
                            </>
                          ) : (
                            <Download size={13} />
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
