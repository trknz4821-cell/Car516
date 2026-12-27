import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  FastForward,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Rewind,
  ShieldAlert,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { Language } from '../../types/driveos';
import { getLocalVideo, updateLocalVideoPosition } from '../../utils/videoLocalStore';
import {
  DRIVING_SAFETY_LOCK_SPEED_KMH,
  formatDuration,
  isVideoLockedWhileDriving,
} from '../../utils/videoLibraryUtils';

export interface PlayableVideoDescriptor {
  videoId: string;
  title: string;
  durationSec: number;
  mimeType: string;
  streamUrl?: string;
}

interface VideoPlayerModalProps {
  open: boolean;
  language: Language;
  playlist: PlayableVideoDescriptor[];
  activeIndex: number;
  speedKmh: number | null;
  drivingSafetyEnabled: boolean;
  onChangeIndex: (index: number) => void;
  onClose: () => void;
}

export const VideoPlayerModal: React.FC<VideoPlayerModalProps> = ({
  open,
  language,
  playlist,
  activeIndex,
  speedKmh,
  drivingSafetyEnabled,
  onChangeIndex,
  onClose,
}) => {
  const isAr = language === 'ar';
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);

  const [srcUrl, setSrcUrl] = useState<string | null>(null);
  const [sourceKind, setSourceKind] = useState<'offline' | 'stream' | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [playerError, setPlayerError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const activeItem = playlist[activeIndex] ?? null;
  const lockedForDriving = isVideoLockedWhileDriving(speedKmh, drivingSafetyEnabled);

  // Load video from permanent IndexedDB offline storage FIRST (zero internet needed!)
  useEffect(() => {
    if (!open || !activeItem) return;
    let cancelled = false;
    setLoading(true);
    setPlayerError(null);
    setIsPlaying(false);

    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }

    const load = async () => {
      const localRec = await getLocalVideo(activeItem.videoId);
      if (cancelled) return;
      if (localRec?.blob) {
        const url = URL.createObjectURL(localRec.blob);
        objectUrlRef.current = url;
        setSrcUrl(url);
        setSourceKind('offline');
        setCurrentTime(localRec.lastPositionSec || 0);
        setLoading(false);
        return;
      }
      if (activeItem.streamUrl) {
        setSrcUrl(activeItem.streamUrl);
        setSourceKind('stream');
        setCurrentTime(0);
        setLoading(false);
        return;
      }
      setPlayerError(
        isAr
          ? 'ملف الفيديو غير محفوظ محليًا ولا يتوفر اتصال بالبث الآن.'
          : 'Video is not cached offline and no stream is available.',
      );
      setLoading(false);
    };
    void load();

    return () => {
      cancelled = true;
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, [open, activeItem?.videoId, activeItem?.streamUrl, isAr]);

  // Immediately pause video whenever driving safety lock activates!
  useEffect(() => {
    if (lockedForDriving && videoRef.current && !videoRef.current.paused) {
      videoRef.current.pause();
      setIsPlaying(false);
    }
  }, [lockedForDriving]);

  // Save watch position periodically so user resumes right where they stopped
  useEffect(() => {
    if (!open || !activeItem || !isPlaying) return;
    const timer = window.setInterval(() => {
      if (videoRef.current && videoRef.current.currentTime > 1) {
        void updateLocalVideoPosition(activeItem.videoId, videoRef.current.currentTime);
      }
    }, 3000);
    return () => window.clearInterval(timer);
  }, [open, activeItem?.videoId, isPlaying]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  if (!open || !activeItem) return null;

  const togglePlay = () => {
    if (lockedForDriving) return;
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      void el.play().catch(() => {
        setPlayerError(
          isAr
            ? 'تعذر تشغيل هذا الملف. قد تكون الصيغة غير مدعومة على هذا الجهاز.'
            : 'Unable to play this video format on this device.',
        );
      });
    } else {
      el.pause();
    }
  };

  const seekBy = (delta: number) => {
    const el = videoRef.current;
    if (!el) return;
    const next = Math.max(0, Math.min(el.duration || duration || 0, el.currentTime + delta));
    el.currentTime = next;
    setCurrentTime(next);
  };

  const handleClose = () => {
    if (videoRef.current && videoRef.current.currentTime > 1) {
      void updateLocalVideoPosition(activeItem.videoId, videoRef.current.currentTime);
    }
    onClose();
  };

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await containerRef.current?.requestFullscreen?.();
      }
    } catch {
      // ignore unsupported fullscreen API
    }
  };

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/92 p-2 sm:p-5 backdrop-blur-xl"
      role="dialog"
      aria-modal="true"
      aria-label={activeItem.title}
    >
      <div
        ref={containerRef}
        className="flex h-full max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-white/12 bg-[#06080D] shadow-2xl"
      >
        {/* Top Bar */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 bg-black/60 px-4 py-3">
          <div className="min-w-0">
            <h2 className="truncate text-sm font-bold text-white sm:text-base">{activeItem.title}</h2>
            <p className="text-[11px] text-zinc-400">
              {sourceKind === 'offline'
                ? isAr
                  ? 'يعمل محليًا بدون إنترنت'
                  : 'Playing offline from local storage'
                : isAr
                  ? 'بث محمي من حساب السيارة'
                  : 'Protected vehicle stream'}
              {duration > 0 ? ` · ${formatDuration(duration)}` : ''}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              className="rounded-xl border border-white/10 bg-white/5 p-2 text-zinc-200 hover:bg-white/15"
              title={isAr ? 'ملء الشاشة' : 'Fullscreen'}
            >
              {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
            </button>
            <button
              type="button"
              onClick={handleClose}
              className="rounded-xl border border-white/10 bg-white/5 p-2 text-zinc-200 hover:border-rose-400/40 hover:bg-rose-500/20"
              title={isAr ? 'إغلاق' : 'Close'}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Video Stage */}
        <div className="relative flex flex-1 min-h-[240px] items-center justify-center bg-black overflow-hidden">
          {srcUrl && !playerError && (
            <video
              ref={videoRef}
              src={srcUrl}
              playsInline
              muted={muted}
              className={`h-full w-full object-contain transition-opacity ${lockedForDriving ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
              onClick={togglePlay}
              onLoadedMetadata={(e) => {
                const el = e.currentTarget;
                setDuration(el.duration || activeItem.durationSec || 0);
                if (currentTime > 2 && currentTime < (el.duration || 0) - 3) {
                  el.currentTime = currentTime;
                }
                el.volume = volume;
              }}
              onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
              onEnded={() => {
                void updateLocalVideoPosition(activeItem.videoId, 0);
                if (activeIndex < playlist.length - 1) onChangeIndex(activeIndex + 1);
              }}
              onError={() => {
                setPlayerError(
                  isAr
                    ? 'ملف الفيديو تالف أو صيغته غير مدعومة على مشغل هذا الجهاز (يفضّل MP4 H.264/AAC).'
                    : 'Video file is corrupt or codec is unsupported on this device (prefer MP4 H.264/AAC).',
                );
              }}
            />
          )}

          {/* Strict Driving Safety Overlay */}
          {lockedForDriving && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 bg-[#05070C]/98 p-6 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-amber-400/40 bg-amber-500/15">
                <ShieldAlert className="h-8 w-8 text-amber-300" />
              </div>
              <h3 className="text-lg font-extrabold text-amber-200">
                {isAr ? 'تم إيقاف عرض الفيديو أثناء القيادة' : 'Video Locked While Vehicle Is Moving'}
              </h3>
              <p className="max-w-md text-xs leading-relaxed text-zinc-300">
                {isAr
                  ? `للسلامة المرورية، يتوقف عرض الفيديو تلقائيًا عندما تتجاوز سرعة السيارة ${DRIVING_SAFETY_LOCK_SPEED_KMH} كم/س. السرعة الحالية: ${Math.round(speedKmh || 0)} كم/س. أوقف السيارة للمتابعة.`
                  : `For road safety, video playback pauses automatically above ${DRIVING_SAFETY_LOCK_SPEED_KMH} km/h. Current speed: ${Math.round(speedKmh || 0)} km/h.`}
              </p>
            </div>
          )}

          {loading && !playerError && !lockedForDriving && (
            <div className="absolute text-xs text-zinc-400">
              {isAr ? 'جاري تجهيز الفيديو...' : 'Loading video...'}
            </div>
          )}

          {playerError && !lockedForDriving && (
            <div className="flex flex-col items-center gap-3 p-6 text-center">
              <AlertTriangle className="h-9 w-9 text-rose-400" />
              <p className="max-w-md text-sm text-rose-200">{playerError}</p>
            </div>
          )}
        </div>

        {/* Transport Controls */}
        <div className="shrink-0 space-y-2.5 border-t border-white/10 bg-[#0A0E16] px-4 py-3.5" dir="ltr">
          {/* Seek Bar */}
          <div className="flex items-center gap-3 text-[11px] text-zinc-300 font-display-num">
            <span>{formatDuration(currentTime)}</span>
            <input
              type="range"
              min={0}
              max={Math.max(1, duration || activeItem.durationSec || 1)}
              step={0.5}
              value={Math.min(currentTime, duration || activeItem.durationSec || 1)}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (videoRef.current) videoRef.current.currentTime = v;
                setCurrentTime(v);
              }}
              className="h-1.5 flex-1 cursor-pointer accent-blue-500"
            />
            <span>{formatDuration(duration || activeItem.durationSec || 0)}</span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={activeIndex <= 0}
                onClick={() => onChangeIndex(activeIndex - 1)}
                className="rounded-xl bg-white/[0.06] p-2.5 text-white hover:bg-white/[0.14] disabled:opacity-30"
                title={isAr ? 'الفيديو السابق' : 'Previous'}
              >
                <SkipBack size={16} />
              </button>
              <button
                type="button"
                onClick={() => seekBy(-10)}
                className="rounded-xl bg-white/[0.06] p-2.5 text-white hover:bg-white/[0.14]"
                title="-10s"
              >
                <Rewind size={16} />
              </button>
              <button
                type="button"
                disabled={lockedForDriving || Boolean(playerError)}
                onClick={togglePlay}
                className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-600 text-white hover:bg-blue-500 disabled:opacity-40"
                title={isPlaying ? (isAr ? 'إيقاف مؤقت' : 'Pause') : isAr ? 'تشغيل' : 'Play'}
              >
                {isPlaying ? <Pause size={18} /> : <Play size={18} />}
              </button>
              <button
                type="button"
                onClick={() => seekBy(10)}
                className="rounded-xl bg-white/[0.06] p-2.5 text-white hover:bg-white/[0.14]"
                title="+10s"
              >
                <FastForward size={16} />
              </button>
              <button
                type="button"
                disabled={activeIndex >= playlist.length - 1}
                onClick={() => onChangeIndex(activeIndex + 1)}
                className="rounded-xl bg-white/[0.06] p-2.5 text-white hover:bg-white/[0.14] disabled:opacity-30"
                title={isAr ? 'الفيديو التالي' : 'Next'}
              >
                <SkipForward size={16} />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                className="rounded-xl bg-white/[0.06] p-2 text-zinc-200 hover:bg-white/[0.14]"
              >
                {muted || volume === 0 ? <VolumeX size={16} /> : <Volume2 size={16} />}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={muted ? 0 : volume}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setVolume(v);
                  setMuted(v === 0);
                  if (videoRef.current) videoRef.current.volume = v;
                }}
                className="w-24 accent-blue-500"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
