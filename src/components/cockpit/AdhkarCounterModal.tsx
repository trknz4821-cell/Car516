import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  List,
  Minus,
  Moon,
  Plus,
  RotateCcw,
  Sun,
  X,
} from 'lucide-react';
import { AdhkarTimeType, TimedDhikrItem } from '../../data/morningEveningAdhkar';
import {
  AdhkarProgressMap,
  getSectionStats,
  incrementDhikrCount,
  resetSectionProgress,
} from '../../utils/adhkarProgress';
import { splitIntoHighlightClauses } from '../../utils/recitationMatcher';
import { loadLastAdhkarIndex, saveLastAdhkarIndex } from '../../utils/smartPrefs';
import { LuxuryAudioPlayer } from './LuxuryAudioPlayer';

interface AdhkarCounterModalProps {
  open: boolean;
  section: AdhkarTimeType;
  items: TimedDhikrItem[];
  progress: AdhkarProgressMap;
  onUpdateProgress: (next: AdhkarProgressMap) => void;
  onClose: () => void;
  lang: 'ar' | 'en';
}

export const AdhkarCounterModal: React.FC<AdhkarCounterModalProps> = ({
  open,
  section,
  items,
  progress,
  onUpdateProgress,
  onClose,
  lang,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showList, setShowList] = useState(false);
  const [fontScale, setFontScale] = useState(1);
  const [activeClauseIdx, setActiveClauseIdx] = useState<number | null>(null);
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);

  const isMorning = section === 'morning';
  const themeAccent = isMorning ? '#F59E0B' : '#818CF8';
  const stats = getSectionStats(progress, items);
  const safeIndex = Math.min(Math.max(0, currentIndex), Math.max(0, items.length - 1));
  const currentItem = items[safeIndex];
  const currentCount = currentItem ? (progress.counts[currentItem.id] ?? 0) : 0;
  const isDone = currentItem ? currentCount >= currentItem.targetCount : false;

  const sectionIds = useMemo(() => items.map((it) => it.id), [items]);
  const currentClauses = useMemo(
    () => (currentItem ? splitIntoHighlightClauses(currentItem.textAr) : []),
    [currentItem],
  );

  // Smart Resume: return to exact last opened dhikr (or first incomplete item)
  useEffect(() => {
    if (!open) return;
    const savedIdx = loadLastAdhkarIndex(section);
    const firstIncomplete = items.findIndex((it) => (progress.counts[it.id] ?? 0) < it.targetCount);
    if (savedIdx !== null && savedIdx >= 0 && savedIdx < items.length) {
      setCurrentIndex(savedIdx);
    } else {
      setCurrentIndex(firstIncomplete >= 0 ? firstIncomplete : 0);
    }
    setShowList(false);
    setActiveClauseIdx(null);
    setIsAudioPlaying(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, section]);

  // Clear highlight and persist last viewed item index
  useEffect(() => {
    setActiveClauseIdx(null);
    if (open) {
      saveLastAdhkarIndex(section, safeIndex);
    }
  }, [open, section, safeIndex]);

  // TV remote / keyboard support
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft') {
        setCurrentIndex((i) => Math.min(items.length - 1, i + 1));
      } else if (e.key === 'ArrowRight') {
        setCurrentIndex((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [items.length, onClose, open]);

  if (!open || !currentItem) return null;

  const handleTap = () => {
    const { next, justCompleted } = incrementDhikrCount(progress, currentItem);
    onUpdateProgress(next);
    // Never interrupt audio playback with auto-advance
    if (justCompleted && !isAudioPlaying && safeIndex < items.length - 1) {
      window.setTimeout(() => {
        setCurrentIndex((i) => Math.min(items.length - 1, i + 1));
      }, 360);
    }
  };

  const handleReset = () => {
    onUpdateProgress(resetSectionProgress(progress, items));
    setCurrentIndex(0);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-3 md:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="adhkar-counter-title"
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
    >
      <div className="w-full max-w-4xl max-h-[94vh] rounded-3xl bg-[#090B10] border border-white/12 shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div
          className="px-5 py-3.5 border-b border-white/10 flex flex-wrap items-center justify-between gap-3 shrink-0"
          style={{
            background: isMorning
              ? 'linear-gradient(135deg, rgba(245,158,11,0.16) 0%, rgba(15,17,24,0.95) 70%)'
              : 'linear-gradient(135deg, rgba(129,140,248,0.18) 0%, rgba(15,17,24,0.95) 70%)',
          }}
        >
          <div className="flex items-center gap-3">
            <span
              className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: `${themeAccent}26`, color: themeAccent }}
            >
              {isMorning ? <Sun size={22} /> : <Moon size={22} />}
            </span>
            <div>
              <h2 id="adhkar-counter-title" className="text-lg md:text-xl font-bold text-white">
                {isMorning
                  ? lang === 'ar'
                    ? 'أذكار الصباح'
                    : 'Morning Adhkar'
                  : lang === 'ar'
                    ? 'أذكار المساء'
                    : 'Evening Adhkar'}
              </h2>
              <div className="text-xs text-zinc-300 mt-0.5 flex items-center gap-2">
                <span>
                  {lang === 'ar'
                    ? `المتبقي: ${stats.remainingItems} من ${stats.totalItems}`
                    : `Remaining: ${stats.remainingItems} of ${stats.totalItems}`}
                </span>
                <span>·</span>
                <span className="font-display-num" style={{ color: themeAccent }}>
                  {stats.percent}%
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setFontScale((s) => Math.max(0.85, Number((s - 0.1).toFixed(2))))}
              aria-label={lang === 'ar' ? 'تصغير الخط' : 'Smaller text'}
              className="p-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.14] text-zinc-200"
            >
              <Minus size={15} />
            </button>
            <button
              type="button"
              onClick={() => setFontScale((s) => Math.min(1.5, Number((s + 0.1).toFixed(2))))}
              aria-label={lang === 'ar' ? 'تكبير الخط' : 'Larger text'}
              className="p-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.14] text-zinc-200"
            >
              <Plus size={15} />
            </button>
            <button
              type="button"
              onClick={() => setShowList((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/[0.07] hover:bg-white/[0.14] text-xs font-semibold text-white"
            >
              <List size={15} />
              <span>{lang === 'ar' ? 'القائمة' : 'List'}</span>
            </button>
            <button
              type="button"
              onClick={handleReset}
              title={lang === 'ar' ? 'إعادة ضبط العدادات' : 'Reset counters'}
              aria-label={lang === 'ar' ? 'إعادة ضبط العدادات' : 'Reset counters'}
              className="p-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.14] text-zinc-200"
            >
              <RotateCcw size={15} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={lang === 'ar' ? 'إغلاق الأذكار' : 'Close Adhkar'}
              className="p-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.16] text-white"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Overall progress bar */}
        <div className="h-1.5 bg-white/[0.06] shrink-0">
          <div
            className="h-full transition-all duration-300"
            style={{ width: `${stats.percent}%`, backgroundColor: themeAccent }}
          />
        </div>

        {/* Content */}
        {showList ? (
          <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {items.map((item, idx) => {
              const cnt = progress.counts[item.id] ?? 0;
              const done = cnt >= item.targetCount;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setCurrentIndex(idx);
                    setShowList(false);
                  }}
                  className={`text-start p-3.5 rounded-2xl border transition-all flex items-center justify-between gap-3 ${
                    idx === safeIndex
                      ? 'bg-white/[0.12] border-white/25'
                      : 'bg-white/[0.03] border-white/8 hover:bg-white/[0.07]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-white truncate">
                      {idx + 1}. {lang === 'ar' ? item.titleAr : item.titleEn}
                    </div>
                    <div className="text-[11px] text-zinc-400 truncate mt-0.5">
                      {lang === 'ar' ? item.sourceAr : item.sourceEn}
                    </div>
                  </div>
                  <span
                    className="font-display-num text-xs font-bold px-2.5 py-1 rounded-xl shrink-0"
                    style={{
                      backgroundColor: done ? 'rgba(16,185,129,0.2)' : 'rgba(255,255,255,0.08)',
                      color: done ? '#34D399' : '#E5E7EB',
                    }}
                  >
                    {done ? '✓' : `${cnt}/${item.targetCount}`}
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <>
            <div className="flex-1 min-h-0 overflow-y-auto px-4 md:px-6 py-3 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2 text-xs text-zinc-400">
                <span className="font-bold text-sm" style={{ color: themeAccent }}>
                  {lang === 'ar' ? currentItem.titleAr : currentItem.titleEn}
                </span>
                <span className="font-display-num">
                  {safeIndex + 1} / {items.length}
                </span>
              </div>

              {/* Interactive Tap-to-Count Card with Synchronized Clause Highlighting */}
              <button
                type="button"
                onClick={handleTap}
                className="w-full text-right rounded-2xl p-4 md:p-5 border transition-all active:scale-[0.99] focus-visible:outline-2"
                style={{
                  backgroundColor: isDone ? 'rgba(16,185,129,0.08)' : 'rgba(255,255,255,0.035)',
                  borderColor: isDone ? 'rgba(16,185,129,0.45)' : `${themeAccent}44`,
                }}
              >
                <p
                  dir="rtl"
                  className="text-white font-semibold leading-[1.92] text-right"
                  style={{ fontSize: `${Math.round(20 * fontScale)}px` }}
                >
                  {currentClauses.map((clause) => {
                    const isHighlighted = activeClauseIdx === clause.index;
                    return (
                      <span
                        key={clause.index}
                        className="rounded-lg px-1 py-0.5 transition-colors duration-200"
                        style={
                          isHighlighted
                            ? {
                                backgroundColor: `${themeAccent}38`,
                                boxShadow: `0 0 0 1px ${themeAccent}66`,
                              }
                            : undefined
                        }
                      >
                        {clause.text}{' '}
                      </span>
                    );
                  })}
                </p>
                {lang === 'en' && (
                  <p dir="ltr" className="text-left text-xs text-zinc-300 mt-3 leading-relaxed">
                    {currentItem.textEn}
                  </p>
                )}
                <div className="mt-3 pt-2.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-400">
                  <span>{lang === 'ar' ? currentItem.virtueAr : currentItem.virtueEn}</span>
                  <span className="text-zinc-500">
                    {lang === 'ar' ? currentItem.sourceAr : currentItem.sourceEn}
                  </span>
                </div>
              </button>

              {/* All Completed Banner */}
              {stats.remainingItems === 0 && (
                <div className="rounded-2xl bg-emerald-500/12 border border-emerald-500/35 px-4 py-2.5 flex items-center justify-between gap-3 text-emerald-200 text-xs font-semibold">
                  <span className="inline-flex items-center gap-2">
                    <CheckCircle2 size={16} />
                    {lang === 'ar'
                      ? 'بارك الله فيك — أتممت جميع الأذكار المحفوظة لهذا اليوم.'
                      : 'Well done — you completed all adhkar for today.'}
                  </span>
                  <button
                    type="button"
                    onClick={handleReset}
                    className="px-3 py-1 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-xs text-white"
                  >
                    {lang === 'ar' ? 'إعادة البدء' : 'Restart'}
                  </button>
                </div>
              )}
            </div>

            {/* Pinned Luxury Audio Player + Guided Recitation (ALWAYS visible without scrolling!) */}
            <div className="shrink-0 border-t border-white/10 bg-[#06090F] px-3.5 md:px-5 py-2.5">
              <LuxuryAudioPlayer
                clipId={currentItem.id}
                titleAr={currentItem.titleAr}
                titleEn={currentItem.titleEn}
                textAr={currentItem.textAr}
                clauses={currentClauses}
                targetCount={currentItem.targetCount}
                accentColor={themeAccent}
                lang={lang}
                batchIds={sectionIds}
                batchLabelAr={isMorning ? 'حفظ أذكار الصباح دون إنترنت' : 'حفظ أذكار المساء دون إنترنت'}
                batchLabelEn={isMorning ? 'Save morning adhkar offline' : 'Save evening adhkar offline'}
                canPrev={safeIndex > 0}
                canNext={safeIndex < items.length - 1}
                onPrev={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                onNext={() => setCurrentIndex((i) => Math.min(items.length - 1, i + 1))}
                onActiveClauseChange={setActiveClauseIdx}
                onPlaybackActiveChange={setIsAudioPlaying}
                compact
              />
            </div>
          </>
        )}

        {/* Footer Controls: Prev | Big Counter Button | Next */}
        <div className="px-3 sm:px-5 py-3 border-t border-white/10 bg-black/40 flex items-center justify-between gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            disabled={safeIndex === 0}
            onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
            className="inline-flex items-center gap-1 px-2.5 sm:px-4 py-2.5 rounded-2xl bg-white/[0.07] hover:bg-white/[0.14] disabled:opacity-35 text-xs sm:text-sm font-semibold text-white whitespace-nowrap shrink-0"
          >
            {lang === 'ar' ? <ChevronRight size={17} /> : <ChevronLeft size={17} />}
            <span className="hidden sm:inline">{lang === 'ar' ? 'السابق' : 'Prev'}</span>
          </button>

          <button
            type="button"
            onClick={handleTap}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 sm:gap-3 px-4 sm:px-9 py-2.5 sm:py-3 rounded-2xl text-sm sm:text-lg font-extrabold text-black transition-transform active:scale-95 whitespace-nowrap"
            style={{
              backgroundColor: isDone ? '#10B981' : themeAccent,
              boxShadow: `0 0 24px -6px ${isDone ? '#10B981' : themeAccent}`,
            }}
          >
            <span>
              {isDone
                ? lang === 'ar'
                  ? 'مكتمل ✓'
                  : 'Done ✓'
                : lang === 'ar'
                  ? 'اضغط للتسبيح'
                  : 'Tap to Count'}
            </span>
            <span className="font-display-num bg-black/20 px-2.5 py-0.5 rounded-xl text-xs sm:text-base whitespace-nowrap">
              {currentCount} / {currentItem.targetCount}
            </span>
          </button>

          <button
            type="button"
            disabled={safeIndex >= items.length - 1}
            onClick={() => setCurrentIndex((i) => Math.min(items.length - 1, i + 1))}
            className="inline-flex items-center gap-1 px-2.5 sm:px-4 py-2.5 rounded-2xl bg-white/[0.07] hover:bg-white/[0.14] disabled:opacity-35 text-xs sm:text-sm font-semibold text-white whitespace-nowrap shrink-0"
          >
            <span className="hidden sm:inline">{lang === 'ar' ? 'التالي' : 'Next'}</span>
            {lang === 'ar' ? <ChevronLeft size={17} /> : <ChevronRight size={17} />}
          </button>
        </div>
      </div>
    </div>
  );
};
