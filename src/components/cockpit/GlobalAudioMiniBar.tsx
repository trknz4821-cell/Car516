import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Loader2,
  Pause,
  Play,
  Volume2,
  VolumeX,
  WifiOff,
  X,
} from 'lucide-react';
import { driveAudioEngine, DriveAudioSnapshot } from '../../utils/driveAudioEngine';

interface GlobalAudioMiniBarProps {
  lang: 'ar' | 'en';
  onOpenQuran?: () => void;
}

function formatMiniTime(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '00:00';
  const total = Math.floor(sec);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * Persistent bottom audio mini-player so Quran & long recitations continue
 * playing seamlessly when navigating across all DRIVE OS pages.
 */
export const GlobalAudioMiniBar: React.FC<GlobalAudioMiniBarProps> = ({
  lang,
  onOpenQuran,
}) => {
  const isAr = lang === 'ar';
  const [snap, setSnap] = useState<DriveAudioSnapshot>(() => driveAudioEngine.getSnapshot());

  useEffect(() => {
    return driveAudioEngine.subscribe((next) => setSnap(next));
  }, []);

  if (!snap.track || snap.status === 'idle') return null;

  const pct =
    snap.durationSec > 0 ? Math.min(100, (snap.currentTimeSec / snap.durationSec) * 100) : 0;

  return (
    <div
      className="fixed bottom-3 inset-x-3 md:inset-x-auto md:left-1/2 md:-translate-x-1/2 md:w-[min(640px,92vw)] z-40 rounded-2xl border backdrop-blur-xl shadow-2xl overflow-hidden"
      style={{
        backgroundColor: 'var(--drive-card-bottom)',
        borderColor: 'var(--drive-border)',
        color: 'var(--drive-text)',
      }}
      dir={isAr ? 'rtl' : 'ltr'}
    >
      <div className="h-1 w-full bg-white/10">
        <div
          className="h-full transition-[width] duration-150"
          style={{ width: `${pct}%`, backgroundColor: 'var(--drive-indicator)' }}
        />
      </div>

      <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            if (snap.track?.kind === 'quran') onOpenQuran?.();
          }}
          className="flex items-center gap-2.5 min-w-0 flex-1 text-start"
        >
          <span
            className="w-9 h-9 rounded-xl border flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'var(--drive-accent-soft)',
              color: 'var(--drive-icon)',
              borderColor: 'var(--drive-border)',
            }}
          >
            <BookOpen size={17} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="text-xs sm:text-sm font-extrabold truncate" style={{ color: 'var(--drive-text)' }}>
                {isAr ? snap.track.titleAr : snap.track.titleEn}
              </span>
              {snap.sourceMode === 'offline' && (
                <WifiOff size={11} className="shrink-0" style={{ color: 'var(--drive-indicator)' }} />
              )}
            </div>
            <div
              className="text-[10.5px] truncate flex items-center gap-2"
              style={{ color: 'var(--drive-text-secondary)' }}
            >
              <span>{isAr ? snap.track.subtitleAr : snap.track.subtitleEn}</span>
              <span className="font-display-num" dir="ltr" style={{ color: 'var(--drive-number)' }}>
                {formatMiniTime(snap.currentTimeSec)}
                {snap.durationSec > 0 ? ` / ${formatMiniTime(snap.durationSec)}` : ''}
              </span>
            </div>
          </div>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => driveAudioEngine.toggleMute()}
            aria-label={isAr ? 'كتم الصوت' : 'Mute'}
            className="w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-zinc-200 inline-flex items-center justify-center"
          >
            {snap.muted || snap.volume === 0 ? <VolumeX size={15} /> : <Volume2 size={15} />}
          </button>

          <button
            type="button"
            onClick={() => driveAudioEngine.togglePlayPause()}
            aria-label={snap.status === 'playing' ? (isAr ? 'إيقاف مؤقت' : 'Pause') : isAr ? 'استكمال' : 'Play'}
            className="w-9 h-9 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black inline-flex items-center justify-center"
          >
            {snap.status === 'loading' ? (
              <Loader2 size={16} className="animate-spin" />
            ) : snap.status === 'playing' ? (
              <Pause size={16} className="fill-current" />
            ) : (
              <Play size={16} className="fill-current" />
            )}
          </button>

          <button
            type="button"
            onClick={() => driveAudioEngine.stop(true)}
            aria-label={isAr ? 'إيقاف وإغلاق المشغّل' : 'Close player'}
            className="w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-rose-500/20 text-zinc-300 hover:text-rose-200 inline-flex items-center justify-center"
          >
            <X size={15} />
          </button>
        </div>
      </div>
    </div>
  );
};
