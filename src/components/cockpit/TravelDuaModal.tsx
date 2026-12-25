import React, { useMemo, useState } from 'react';
import { Minus, Plus, X } from 'lucide-react';
import { TRAVEL_DUA_AUTHENTIC } from '../../data/adhkar';
import { TRAVEL_AUDIO_IDS } from '../../data/audioCatalog';
import { splitIntoHighlightClauses } from '../../utils/recitationMatcher';
import { LuxuryAudioPlayer } from './LuxuryAudioPlayer';

interface TravelDuaModalProps {
  open: boolean;
  onClose: () => void;
  lang: 'ar' | 'en';
  autoReadAloud?: boolean;
  accentColor: string;
}

export const TravelDuaModal: React.FC<TravelDuaModalProps> = ({
  open,
  onClose,
  lang,
  accentColor,
}) => {
  const [fontScale, setFontScale] = useState<number>(1);
  const [activeClip, setActiveClip] = useState<'travel-dua' | 'travel-dua-return'>('travel-dua');
  const [activeClauseIdx, setActiveClauseIdx] = useState<number | null>(null);

  const mainClauses = useMemo(
    () => splitIntoHighlightClauses(TRAVEL_DUA_AUTHENTIC.fullTextAr),
    [],
  );
  const returnClauses = useMemo(
    () => splitIntoHighlightClauses(TRAVEL_DUA_AUTHENTIC.returnTextAr),
    [],
  );

  if (!open) return null;

  const isReturn = activeClip === 'travel-dua-return';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-2.5 md:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="travel-dua-title"
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
    >
      <div className="w-full max-w-4xl max-h-[94vh] rounded-3xl bg-[#090C12] border border-white/12 shadow-2xl overflow-hidden flex flex-col">
        {/* Compact Header */}
        <div
          className="px-4 md:px-5 py-3 border-b border-white/10 flex flex-wrap items-center justify-between gap-2.5 shrink-0"
          style={{
            background: `linear-gradient(135deg, ${accentColor}26 0%, rgba(12,15,22,0.96) 72%)`,
          }}
        >
          <div className="flex flex-wrap items-center gap-3 min-w-0">
            <div>
              <h2 id="travel-dua-title" className="text-lg md:text-xl font-extrabold text-white leading-tight">
                {lang === 'ar' ? TRAVEL_DUA_AUTHENTIC.titleAr : TRAVEL_DUA_AUTHENTIC.titleEn}
              </h2>
              <p className="text-[11px] text-zinc-300 mt-0.5">
                {lang === 'ar' ? TRAVEL_DUA_AUTHENTIC.sourceAr : TRAVEL_DUA_AUTHENTIC.sourceEn}
              </p>
            </div>

            {/* Switcher between Travel Dua and Return Dua */}
            <div className="inline-flex items-center gap-1 bg-black/35 p-1 rounded-xl border border-white/10">
              <button
                type="button"
                onClick={() => {
                  setActiveClip('travel-dua');
                  setActiveClauseIdx(null);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  !isReturn ? 'bg-white/18 text-white' : 'text-zinc-400 hover:text-white'
                }`}
              >
                {lang === 'ar' ? 'دعاء السفر' : 'Travel'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveClip('travel-dua-return');
                  setActiveClauseIdx(null);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  isReturn ? 'bg-white/18 text-white' : 'text-zinc-400 hover:text-white'
                }`}
              >
                {lang === 'ar' ? 'عند الرجوع' : 'Return'}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setFontScale((s) => Math.max(0.85, Number((s - 0.15).toFixed(2))))}
              aria-label={lang === 'ar' ? 'تصغير الخط' : 'Decrease font size'}
              className="w-9 h-9 rounded-xl bg-white/[0.06] text-zinc-200 hover:bg-white/[0.14] inline-flex items-center justify-center transition-colors"
            >
              <Minus size={15} />
            </button>
            <span className="font-display-num text-xs text-zinc-300 min-w-[38px] text-center">
              {Math.round(fontScale * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setFontScale((s) => Math.min(1.5, Number((s + 0.15).toFixed(2))))}
              aria-label={lang === 'ar' ? 'تكبير الخط' : 'Increase font size'}
              className="w-9 h-9 rounded-xl bg-white/[0.06] text-zinc-200 hover:bg-white/[0.14] inline-flex items-center justify-center transition-colors"
            >
              <Plus size={15} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={lang === 'ar' ? 'إغلاق دعاء السفر' : 'Close Travel Dua'}
              className="w-9 h-9 rounded-xl text-zinc-300 hover:text-white bg-white/[0.08] hover:bg-white/[0.16] inline-flex items-center justify-center transition-colors"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Scrollable Authentic Text Body (compact so player + full text show above fold!) */}
        <div className="flex-1 min-h-0 overflow-y-auto px-4 md:px-5 py-3.5 space-y-3">
          {!isReturn ? (
            <div dir="rtl" className="rounded-2xl p-4 md:p-5 bg-white/[0.035] border border-white/12">
              <p
                className="leading-[1.98] text-white font-semibold text-right"
                style={{ fontSize: `${Math.round(21 * fontScale)}px` }}
              >
                {mainClauses.map((clause) => {
                  const isHighlighted = activeClauseIdx === clause.index;
                  return (
                    <span
                      key={clause.index}
                      className={`rounded-lg px-1 py-0.5 transition-colors duration-200 ${
                        isHighlighted ? 'text-white font-bold' : ''
                      }`}
                      style={
                        isHighlighted
                          ? {
                              backgroundColor: `${accentColor}38`,
                              boxShadow: `0 0 0 1px ${accentColor}66`,
                            }
                          : undefined
                      }
                    >
                      {clause.text}{' '}
                    </span>
                  );
                })}
              </p>
            </div>
          ) : (
            <div dir="rtl" className="rounded-2xl p-5 bg-white/[0.035] border border-white/12">
              <p className="text-xs text-zinc-400 mb-2">
                {lang === 'ar' ? 'يُقال عند الرجوع من السفر:' : 'Recited upon returning from travel:'}
              </p>
              <p
                className="text-white font-semibold text-right leading-[2.05]"
                style={{ fontSize: `${Math.round(24 * fontScale)}px` }}
              >
                {returnClauses.map((clause) => {
                  const isHighlighted = activeClauseIdx === clause.index;
                  return (
                    <span
                      key={clause.index}
                      className="rounded-lg px-1 py-0.5 transition-colors duration-200"
                      style={
                        isHighlighted
                          ? {
                              backgroundColor: `${accentColor}38`,
                              boxShadow: `0 0 0 1px ${accentColor}66`,
                            }
                          : undefined
                      }
                    >
                      {clause.text}{' '}
                    </span>
                  );
                })}
              </p>
            </div>
          )}

          {lang === 'en' && !isReturn && (
            <div className="pt-2 border-t border-white/10 space-y-1.5 text-xs text-zinc-300 leading-relaxed" dir="ltr">
              <p className="italic text-zinc-400">{TRAVEL_DUA_AUTHENTIC.transliterationEn}</p>
              <p>{TRAVEL_DUA_AUTHENTIC.meaningEn}</p>
            </div>
          )}
        </div>

        {/* Pinned Bottom Audio Player (ALWAYS visible on car screens without scrolling!) */}
        <div className="shrink-0 border-t border-white/10 bg-[#06090F] px-3.5 md:px-5 py-3">
          <LuxuryAudioPlayer
            clipId={activeClip}
            titleAr={isReturn ? 'دعاء الرجوع من السفر' : TRAVEL_DUA_AUTHENTIC.titleAr}
            titleEn={isReturn ? 'Return from Travel' : TRAVEL_DUA_AUTHENTIC.titleEn}
            textAr={isReturn ? TRAVEL_DUA_AUTHENTIC.returnTextAr : TRAVEL_DUA_AUTHENTIC.fullTextAr}
            clauses={isReturn ? returnClauses : mainClauses}
            targetCount={1}
            accentColor={accentColor}
            lang={lang}
            batchIds={TRAVEL_AUDIO_IDS}
            batchLabelAr="حفظ دعاء السفر دون إنترنت"
            batchLabelEn="Save travel dua offline"
            onActiveClauseChange={setActiveClauseIdx}
            compact
          />
        </div>
      </div>
    </div>
  );
};
