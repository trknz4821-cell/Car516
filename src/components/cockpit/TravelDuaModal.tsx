import React, { useEffect, useState } from 'react';
import { Minus, Plus, RotateCcw, Square, Volume2, X } from 'lucide-react';
import { TRAVEL_DUA_AUTHENTIC } from '../../data/adhkar';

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
  autoReadAloud = false,
  accentColor,
}) => {
  const [speaking, setSpeaking] = useState(false);
  const [speechNote, setSpeechNote] = useState<string | null>(null);
  const [fontScale, setFontScale] = useState<number>(1);

  const stopSpeech = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  };

  const playSpeech = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setSpeechNote(
        lang === 'ar'
          ? 'هذا المتصفح لا يدعم قراءة الصوت تلقائياً.'
          : 'This browser does not support speech synthesis.',
      );
      return;
    }
    stopSpeech();
    setSpeechNote(null);
    const utterance = new SpeechSynthesisUtterance(TRAVEL_DUA_AUTHENTIC.fullTextAr);
    utterance.lang = 'ar-SA';
    utterance.rate = 0.88;
    const voices = window.speechSynthesis.getVoices();
    const arabicVoice = voices.find((v) => v.lang.toLowerCase().startsWith('ar'));
    if (arabicVoice) {
      utterance.voice = arabicVoice;
    } else {
      setSpeechNote(
        lang === 'ar'
          ? 'لم يُعثر على صوت عربي مثبت في النظام؛ سيتم استخدام الصوت الافتراضي.'
          : 'No Arabic TTS voice detected on this device; using default voice.',
      );
    }
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  useEffect(() => {
    if (open && autoReadAloud) {
      playSpeech();
    }
    if (!open) {
      stopSpeech();
    }
    return () => stopSpeech();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="travel-dua-title"
    >
      <div className="glass-panel rounded-2xl max-w-2xl w-full p-6 md:p-8 shadow-2xl animate-fade-up">
        <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <h2 id="travel-dua-title" className="text-2xl font-bold text-white">
              {lang === 'ar' ? TRAVEL_DUA_AUTHENTIC.titleAr : TRAVEL_DUA_AUTHENTIC.titleEn}
            </h2>
            <p className="mt-1 text-xs text-zinc-400">
              {lang === 'ar' ? TRAVEL_DUA_AUTHENTIC.sourceAr : TRAVEL_DUA_AUTHENTIC.sourceEn}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setFontScale((s) => Math.max(0.85, Number((s - 0.15).toFixed(2))))}
              aria-label={lang === 'ar' ? 'تصغير الخط' : 'Decrease font size'}
              className="p-2 rounded-lg bg-white/[0.06] text-zinc-200 hover:bg-white/[0.14] transition-colors"
            >
              <Minus size={16} />
            </button>
            <span className="font-display-num text-xs text-zinc-300 min-w-[42px] text-center">
              {Math.round(fontScale * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setFontScale((s) => Math.min(1.75, Number((s + 0.15).toFixed(2))))}
              aria-label={lang === 'ar' ? 'تكبير الخط' : 'Increase font size'}
              className="p-2 rounded-lg bg-white/[0.06] text-zinc-200 hover:bg-white/[0.14] transition-colors"
            >
              <Plus size={16} />
            </button>
            <button
              type="button"
              onClick={() => {
                stopSpeech();
                onClose();
              }}
              aria-label={lang === 'ar' ? 'إغلاق دعاء السفر' : 'Close Travel Dua'}
              className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        <div className="mt-6 space-y-5 max-h-[60vh] overflow-y-auto pe-1">
          <p
            dir="rtl"
            className="leading-[2.1] text-white font-semibold text-right transition-all"
            style={{ fontSize: `${Math.round(24 * fontScale)}px` }}
          >
            {TRAVEL_DUA_AUTHENTIC.fullTextAr}
          </p>

          <div className="pt-4 border-t border-white/10">
            <p className="text-xs text-zinc-400 mb-1">
              {lang === 'ar' ? 'عند الرجوع من السفر:' : 'Upon returning from travel:'}
            </p>
            <p dir="rtl" className="text-lg text-zinc-200 font-medium text-right">
              {TRAVEL_DUA_AUTHENTIC.returnTextAr}
            </p>
          </div>

          {lang === 'en' && (
            <div className="pt-4 border-t border-white/10 space-y-2 text-sm text-zinc-300 leading-relaxed">
              <p className="italic text-zinc-400">{TRAVEL_DUA_AUTHENTIC.transliterationEn}</p>
              <p>{TRAVEL_DUA_AUTHENTIC.meaningEn}</p>
            </div>
          )}

          {speechNote && (
            <p className="text-xs text-amber-300/90 bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-2">
              {speechNote}
            </p>
          )}
        </div>

        <div className="mt-6 pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {!speaking ? (
              <button
                type="button"
                onClick={playSpeech}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white transition-colors"
                style={{ backgroundColor: accentColor }}
              >
                <Volume2 size={18} />
                <span>{lang === 'ar' ? 'استماع للدعاء' : 'Listen'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={stopSpeech}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-white/15 text-white hover:bg-white/20 transition-colors"
              >
                <Square size={16} />
                <span>{lang === 'ar' ? 'إيقاف الصوت' : 'Stop'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={playSpeech}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium bg-white/8 text-zinc-200 hover:bg-white/14 transition-colors"
            >
              <RotateCcw size={16} />
              <span>{lang === 'ar' ? 'إعادة التشغيل' : 'Replay'}</span>
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              stopSpeech();
              onClose();
            }}
            className="px-4 py-2.5 rounded-xl text-sm font-medium text-zinc-300 hover:text-white hover:bg-white/10 transition-colors"
          >
            {lang === 'ar' ? 'إغلاق' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
};
