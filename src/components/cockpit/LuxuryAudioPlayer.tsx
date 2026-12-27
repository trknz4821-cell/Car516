import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Headphones,
  Loader2,
  Mic,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  ShieldAlert,
  Square,
  Volume2,
  VolumeX,
  WifiOff,
} from 'lucide-react';
import {
  blobToDataUrl,
  fetchAndCacheDhikrAudio,
  getCachedIds,
  hasCachedAudio,
  prefetchAudioBatch,
} from '../../utils/audioCache';
import { driveAudioEngine } from '../../utils/driveAudioEngine';
import {
  compareRecitation,
  findActiveClauseIndex,
  HighlightClause,
  RecitationComparisonResult,
} from '../../utils/recitationMatcher';

type RepeatMode = 'off' | 'target' | 'infinite';
type PlayerMode = 'listen' | 'recite';
type ReciteStep = 'idle' | 'listening' | 'prompt' | 'recording' | 'analyzing' | 'result' | 'manual_done';

export interface LuxuryAudioPlayerProps {
  clipId: string;
  titleAr: string;
  titleEn: string;
  textAr: string;
  clauses: HighlightClause[];
  targetCount?: number;
  accentColor: string;
  lang: 'ar' | 'en';
  batchIds?: string[];
  batchLabelAr?: string;
  batchLabelEn?: string;
  canPrev?: boolean;
  canNext?: boolean;
  onPrev?: () => void;
  onNext?: () => void;
  onActiveClauseChange?: (clauseIndex: number | null) => void;
  onPlaybackActiveChange?: (playing: boolean) => void;
  compact?: boolean;
}

function formatAudioTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(reader.error || new Error('Failed to read recorded audio'));
    reader.readAsDataURL(blob);
  });
}

function pickRecorderMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported?.(mime)) return mime;
  }
  return '';
}

export const LuxuryAudioPlayer: React.FC<LuxuryAudioPlayerProps> = ({
  clipId,
  titleAr,
  titleEn,
  textAr,
  clauses,
  targetCount = 1,
  accentColor,
  lang,
  batchIds,
  batchLabelAr,
  batchLabelEn,
  canPrev = false,
  canNext = false,
  onPrev,
  onNext,
  onActiveClauseChange,
  onPlaybackActiveChange,
  compact = false,
}) => {
  const isAr = lang === 'ar';

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const loadedClipIdRef = useRef<string | null>(null);
  const fetchAbortRef = useRef<AbortController | null>(null);
  const batchAbortRef = useRef<AbortController | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);
  const repeatRemainingRef = useRef<number>(0);
  const loadedBlobRef = useRef<Blob | null>(null);
  const usedDataUrlFallbackRef = useRef<boolean>(false);

  const [mode, setMode] = useState<PlayerMode>('listen');
  const [isLoading, setIsLoading] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.95);
  const [muted, setMuted] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('off');
  const [isCached, setIsCached] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  // Batch offline caching state
  const [batchCachedCount, setBatchCachedCount] = useState(0);
  const [batchDownloading, setBatchDownloading] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{ done: number; total: number; failed: number } | null>(null);

  // Recite / Tasmee state
  const [reciteStep, setReciteStep] = useState<ReciteStep>('idle');
  const [micConsent, setMicConsent] = useState(false);
  const [reciteSeconds, setReciteSeconds] = useState(0);
  const [comparison, setComparison] = useState<RecitationComparisonResult | null>(null);
  const [reciteNote, setReciteNote] = useState<string | null>(null);

  const canRepeatTarget = targetCount > 1;

  const stopRecordingResources = useCallback(() => {
    if (recordTimerRef.current !== null) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    recorderRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  }, []);

  const stopAudio = useCallback(
    (clearHighlight = true) => {
      fetchAbortRef.current?.abort();
      fetchAbortRef.current = null;
      const el = audioRef.current;
      if (el) {
        el.pause();
        try {
          el.currentTime = 0;
        } catch {
          // ignore
        }
      }
      setIsPlaying(false);
      setIsLoading(false);
      setCurrentTime(0);
      if (clearHighlight) onActiveClauseChange?.(null);
      onPlaybackActiveChange?.(false);
      driveAudioEngine.releaseExternalFocus('luxury-audio-player');
    },
    [onActiveClauseChange, onPlaybackActiveChange],
  );

  // Participate in single-channel global audio focus (never overlap Quran or Radio)
  useEffect(() => {
    const unregister = driveAudioEngine.registerExternalSource('luxury-audio-player', () => {
      stopAudio(false);
    });
    return () => {
      unregister();
    };
  }, [stopAudio]);

  // Cleanup everything on unmount
  useEffect(() => {
    return () => {
      fetchAbortRef.current?.abort();
      batchAbortRef.current?.abort();
      stopRecordingResources();
      loadedBlobRef.current = null;
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, [stopRecordingResources]);

  // Reset cleanly when switching to a different dhikr/dua (NO autoplay!)
  useEffect(() => {
    stopAudio(true);
    stopRecordingResources();
    setErrorMsg(null);
    setStatusNote(null);
    setReciteStep('idle');
    setComparison(null);
    setReciteNote(null);
    setReciteSeconds(0);
    setDuration(0);
    loadedClipIdRef.current = null;
    repeatRemainingRef.current = 0;

    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.removeAttribute('src');
      audioRef.current.load();
    }

    let alive = true;
    hasCachedAudio(clipId).then((hit) => {
      if (alive) setIsCached(hit);
    });
    return () => {
      alive = false;
    };
  }, [clipId, stopAudio, stopRecordingResources]);

  // Refresh offline batch cache count
  useEffect(() => {
    if (!batchIds || batchIds.length === 0) return;
    let alive = true;
    getCachedIds(batchIds).then((set) => {
      if (alive) setBatchCachedCount(set.size);
    });
    return () => {
      alive = false;
    };
  }, [batchIds, isCached]);

  // Keep element volume/mute in sync
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.volume = Math.max(0, Math.min(1, volume));
    el.muted = muted;
  }, [volume, muted]);

  const ensureLoaded = useCallback(async (): Promise<HTMLAudioElement> => {
    const el = audioRef.current;
    if (!el) throw new Error('مشغل الصوت غير جاهز');

    if (loadedClipIdRef.current === clipId && (objectUrlRef.current || el.src)) {
      return el;
    }

    fetchAbortRef.current?.abort();
    const ac = new AbortController();
    fetchAbortRef.current = ac;

    setIsLoading(true);
    setErrorMsg(null);
    usedDataUrlFallbackRef.current = false;

    try {
      const { blob, fromCache } = await fetchAndCacheDhikrAudio(clipId, { signal: ac.signal });
      if (ac.signal.aborted) throw new Error('ABORTED');

      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
      loadedBlobRef.current = blob;
      const nextUrl = URL.createObjectURL(blob);
      objectUrlRef.current = nextUrl;
      loadedClipIdRef.current = clipId;
      setIsCached(true);
      setStatusNote(
        fromCache
          ? isAr
            ? 'يعمل الآن من التخزين المحلي دون إنترنت'
            : 'Playing offline from local storage'
          : isAr
            ? 'تم حفظ الصوت بصيغة MP3 محلياً للعمل دون إنترنت'
            : 'Saved offline as MP3 for future playback',
      );

      el.src = nextUrl;
      el.volume = Math.max(0, Math.min(1, volume));
      el.muted = muted;
      return el;
    } finally {
      if (fetchAbortRef.current === ac) {
        fetchAbortRef.current = null;
      }
      setIsLoading(false);
    }
  }, [clipId, isAr, muted, volume]);

  const startPlayback = useCallback(
    async (opts?: { fromStart?: boolean; forRecitePrompt?: boolean }) => {
      setErrorMsg(null);
      driveAudioEngine.claimExternalFocus('luxury-audio-player');
      try {
        const el = await ensureLoaded();
        if (opts?.fromStart) {
          el.currentTime = 0;
          setCurrentTime(0);
        }
        if (opts?.forRecitePrompt) {
          repeatRemainingRef.current = 0;
          setReciteStep('listening');
        } else if (repeatMode === 'target' && targetCount > 1 && (opts?.fromStart || currentTime === 0)) {
          repeatRemainingRef.current = targetCount - 1;
        }
        await el.play();
        setIsPlaying(true);
        onPlaybackActiveChange?.(true);
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        const errName = err instanceof Error ? err.name : '';
        if (msg === 'ABORTED' || errName === 'AbortError' || /abort/i.test(msg)) return;

        // Automatic fallback for older Android WebViews that refuse `blob:` URLs inside `<audio>`
        if (loadedBlobRef.current && !usedDataUrlFallbackRef.current && audioRef.current) {
          usedDataUrlFallbackRef.current = true;
          try {
            const dataUrl = await blobToDataUrl(loadedBlobRef.current);
            audioRef.current.src = dataUrl;
            await audioRef.current.play();
            setIsPlaying(true);
            setErrorMsg(null);
            onPlaybackActiveChange?.(true);
            return;
          } catch {
            // fall through to honest message
          }
        }

        setIsPlaying(false);
        onPlaybackActiveChange?.(false);
        if (opts?.forRecitePrompt) {
          setReciteStep('prompt');
          setReciteNote(
            isAr
              ? 'تعذّر تشغيل التسجيل الصوتي حالياً. يمكنك قراءة النص وترديده في وضع التسميع اليدوي.'
              : 'Audio could not play right now. You may recite using manual self-check.',
          );
        } else {
          const isOfflineNow = typeof navigator !== 'undefined' && !navigator.onLine;
          setErrorMsg(
            isOfflineNow
              ? isAr
                ? 'هذا المقطع غير محفوظ محلياً بعد ويتطلب اتصالاً بالإنترنت لتنزيله لأول مرة.'
                : 'This clip is not saved offline yet. Connect to download it once.'
              : errName === 'NotAllowedError'
                ? isAr
                  ? 'اضغط زر تشغيل مرة أخرى لبدء الصوت.'
                  : 'Tap Play again to start audio.'
                : isAr
                  ? 'تعذّر تشغيل الملف الصوتي حالياً. تحقق من الاتصال وأعد المحاولة.'
                  : 'Could not load or play audio right now. Check connection and retry.',
          );
        }
      }
    },
    [currentTime, ensureLoaded, isAr, onPlaybackActiveChange, repeatMode, targetCount],
  );

  const handleTogglePlay = () => {
    const el = audioRef.current;
    if (isPlaying && el) {
      el.pause();
      setIsPlaying(false);
      onPlaybackActiveChange?.(false);
      return;
    }
    if (el && loadedClipIdRef.current === clipId && el.currentTime > 0 && el.currentTime < (el.duration || Infinity)) {
      el.play()
        .then(() => {
          setIsPlaying(true);
          onPlaybackActiveChange?.(true);
        })
        .catch(() => {
          startPlayback({ fromStart: true });
        });
      return;
    }
    startPlayback({ fromStart: true });
  };

  const handleReplay = () => {
    startPlayback({ fromStart: true });
  };

  const handleSeek = (ratio: number) => {
    const el = audioRef.current;
    if (!el || !Number.isFinite(el.duration) || el.duration <= 0) return;
    const clamped = Math.max(0, Math.min(1, ratio));
    const nextTime = clamped * el.duration;
    el.currentTime = nextTime;
    setCurrentTime(nextTime);
    onActiveClauseChange?.(findActiveClauseIndex(clauses, clamped));
  };

  const cycleRepeatMode = () => {
    setRepeatMode((prev) => {
      if (prev === 'off') return canRepeatTarget ? 'target' : 'infinite';
      if (prev === 'target') return 'infinite';
      return 'off';
    });
  };

  const handleAudioEnded = () => {
    const el = audioRef.current;

    if (mode === 'recite' && reciteStep === 'listening') {
      setIsPlaying(false);
      onPlaybackActiveChange?.(false);
      onActiveClauseChange?.(null);
      setReciteStep('prompt');
      return;
    }

    if (repeatMode === 'infinite' && el) {
      el.currentTime = 0;
      el.play().catch(() => {
        setIsPlaying(false);
        onPlaybackActiveChange?.(false);
      });
      return;
    }

    if (repeatMode === 'target' && repeatRemainingRef.current > 0 && el) {
      repeatRemainingRef.current -= 1;
      el.currentTime = 0;
      el.play().catch(() => {
        setIsPlaying(false);
        onPlaybackActiveChange?.(false);
      });
      return;
    }

    setIsPlaying(false);
    setCurrentTime(duration);
    onActiveClauseChange?.(null);
    onPlaybackActiveChange?.(false);
  };

  const handleBatchDownload = async () => {
    if (!batchIds || batchIds.length === 0) return;
    if (batchDownloading) {
      batchAbortRef.current?.abort();
      setBatchDownloading(false);
      return;
    }
    const ac = new AbortController();
    batchAbortRef.current = ac;
    setBatchDownloading(true);
    setErrorMsg(null);
    setBatchProgress({ done: 0, total: batchIds.length, failed: 0 });
    const result = await prefetchAudioBatch(
      batchIds,
      (done, total, failed) => setBatchProgress({ done, total, failed }),
      ac.signal,
    );
    setBatchDownloading(false);
    batchAbortRef.current = null;
    const set = await getCachedIds(batchIds);
    setBatchCachedCount(set.size);
    setIsCached(set.has(clipId));
    if (result.failed > 0 && result.done === 0) {
      setErrorMsg(
        isAr
          ? 'تعذّر تحميل الملفات الصوتية حالياً. تحقق من الاتصال بالإنترنت وحالة خدمة الصوت.'
          : 'Could not download audio files right now. Check connection and TTS service status.',
      );
    } else if (result.failed > 0) {
      setStatusNote(
        isAr
          ? `تم حفظ ${result.done} ملف وتعذّر ${result.failed}.`
          : `Saved ${result.done} clips (${result.failed} failed).`,
      );
    } else {
      setStatusNote(
        isAr
          ? 'تم حفظ جميع المقاطع للاستماع دون إنترنت.'
          : 'All clips cached for offline listening.',
      );
    }
  };

  // Start guided Recite flow: plays authentic male voice first, then pauses & prompts
  const startGuidedRecite = () => {
    setMode('recite');
    setComparison(null);
    setReciteNote(null);
    startPlayback({ fromStart: true, forRecitePrompt: true });
  };

  const analyzeRecordedBlob = async (blob: Blob, mimeType: string) => {
    setReciteStep('analyzing');
    setReciteNote(null);
    try {
      const base64 = await blobToBase64(blob);
      const res = await fetch('/api/audio/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64: base64,
          mimeType: mimeType || 'audio/webm',
          expectedId: clipId,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; transcript?: string; error?: string };
      if (!res.ok || !json.ok || typeof json.transcript !== 'string') {
        throw new Error(json.error || 'TRANSCRIBE_UNAVAILABLE');
      }
      if (!json.transcript.trim()) {
        setReciteStep('prompt');
        setReciteNote(
          isAr
            ? 'لم يُسمع صوت واضح في التسجيل. حاول التحدث بالقرب من الميكروفون أو استخدم التسميع اليدوي.'
            : 'No clear Arabic speech was detected. Try again closer to the mic or use manual mode.',
        );
        return;
      }
      const result = compareRecitation(textAr, json.transcript);
      setComparison(result);
      setReciteStep('result');
    } catch {
      setReciteStep('prompt');
      setReciteNote(
        isAr
          ? 'التحقق الآلي من النطق غير متاح حالياً (قد تكون دون إنترنت أو الخدمة غير متوفرة). يمكنك المتابعة عبر التسميع اليدوي.'
          : 'Automatic speech checking is currently unavailable. Please continue using manual self-check.',
      );
    }
  };

  const startVoiceRecording = async () => {
    setReciteNote(null);
    if (!micConsent) {
      setReciteNote(
        isAr
          ? 'يرجى تأكيد موافقتك على استخدام الميكروفون أولاً.'
          : 'Please confirm microphone consent before recording.',
      );
      return;
    }
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function' ||
      typeof MediaRecorder === 'undefined'
    ) {
      setReciteNote(
        isAr
          ? 'تسجيل الميكروفون غير متاح في هذه الشاشة حالياً. يمكنك الاستماع بحرية أو استخدام التسميع اليدوي بأمان.'
          : 'Microphone recording is unavailable on this screen. Listening and manual self-check work normally.',
      );
      return;
    }

    stopAudio(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeType = pickRecorderMimeType();
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      recorderRef.current = recorder;
      chunksRef.current = [];
      setReciteSeconds(0);
      setReciteStep('recording');

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        const finalMime = recorder.mimeType || mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: finalMime });
        stopRecordingResources();
        if (blob.size > 512) {
          analyzeRecordedBlob(blob, finalMime);
        } else {
          setReciteStep('prompt');
          setReciteNote(
            isAr
              ? 'التسجيل قصير جداً. اضغط ابدأ التسجيل وترديد الذكر ثم أوقفه.'
              : 'Recording was too short. Try recording again.',
          );
        }
      };

      recorder.start();
      recordTimerRef.current = window.setInterval(() => {
        setReciteSeconds((sec) => {
          if (sec >= 44) {
            // Auto-stop at 45s safety cap
            if (recorderRef.current && recorderRef.current.state === 'recording') {
              recorderRef.current.stop();
            }
            return 45;
          }
          return sec + 1;
        });
      }, 1000);
    } catch {
      stopRecordingResources();
      setReciteStep('prompt');
      setReciteNote(
        isAr
          ? 'لم يُمنح إذن الميكروفون أو تعذّر الوصول إليه. يمكنك التسميع يدوياً دون تسجيل.'
          : 'Microphone permission denied or unavailable. Use manual self-check instead.',
      );
    }
  };

  const stopVoiceRecording = () => {
    if (recorderRef.current && recorderRef.current.state === 'recording') {
      recorderRef.current.stop();
    } else {
      stopRecordingResources();
      setReciteStep('prompt');
    }
  };

  const switchMode = (nextMode: PlayerMode) => {
    if (nextMode === mode) return;
    stopAudio(true);
    stopRecordingResources();
    setMode(nextMode);
    setReciteStep('idle');
    setComparison(null);
    setReciteNote(null);
    setErrorMsg(null);
  };

  const progressPct = useMemo(
    () => (duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0),
    [currentTime, duration],
  );

  const repeatLabel =
    repeatMode === 'off'
      ? isAr
        ? 'مرة واحدة'
        : 'Once'
      : repeatMode === 'target'
        ? isAr
          ? `تكرار ×${targetCount}`
          : `Repeat ×${targetCount}`
        : isAr
          ? 'تكرار مستمر'
          : 'Loop';

  return (
    <div
      className={`rounded-2xl border border-white/12 bg-[#070A10]/95 shadow-xl overflow-hidden ${
        compact ? 'px-3.5 py-2.5' : 'p-4 md:p-5'
      }`}
      dir={isAr ? 'rtl' : 'ltr'}
    >
      {/* Hidden HTMLAudioElement driving universal MP3 playback (with WebView fallback) */}
      <audio
        ref={audioRef}
        preload="none"
        playsInline
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          setCurrentTime(el.currentTime);
          if (Number.isFinite(el.duration) && el.duration > 0) {
            setDuration(el.duration);
            const ratio = el.currentTime / el.duration;
            onActiveClauseChange?.(findActiveClauseIndex(clauses, ratio));
          }
        }}
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setDuration(d);
        }}
        onEnded={handleAudioEnded}
        onPause={() => {
          setIsPlaying(false);
          onPlaybackActiveChange?.(false);
        }}
        onPlay={() => {
          setIsPlaying(true);
          onPlaybackActiveChange?.(true);
        }}
        onError={() => {
          // Auto-retry once with base64 data URI for older Android WebViews rejecting blob: URLs
          const el = audioRef.current;
          if (loadedBlobRef.current && !usedDataUrlFallbackRef.current && el) {
            usedDataUrlFallbackRef.current = true;
            void blobToDataUrl(loadedBlobRef.current)
              .then((dataUrl) => {
                el.src = dataUrl;
                return el.play();
              })
              .then(() => {
                setIsPlaying(true);
                setErrorMsg(null);
                onPlaybackActiveChange?.(true);
              })
              .catch(() => {
                setIsPlaying(false);
                setIsLoading(false);
                onPlaybackActiveChange?.(false);
                setErrorMsg(
                  isAr
                    ? 'تعذّر تشغيل هذا المقطع الصوتي على الجهاز. جرّب إعادة التشغيل.'
                    : 'Could not decode audio file on this device.',
                );
              });
            return;
          }
          setIsPlaying(false);
          setIsLoading(false);
          onPlaybackActiveChange?.(false);
          setErrorMsg(
            isAr
              ? 'تعذّر تشغيل هذا المقطع الصوتي. تحقق من الاتصال أو أعد المحاولة.'
              : 'Could not play audio file. Check connection and retry.',
          );
        }}
      />

      {/* Primary Dual Action Buttons: Listen | Recite */}
      <div className={`flex flex-wrap items-center justify-between gap-2 border-b border-white/10 ${compact ? 'pb-2' : 'pb-3'}`}>
        <div className="grid grid-cols-2 gap-1.5 w-full sm:w-auto sm:min-w-[260px]">
          <button
            type="button"
            onClick={() => switchMode('listen')}
            className={`${compact ? 'min-h-[42px]' : 'min-h-[48px]'} px-4 rounded-xl text-sm font-extrabold inline-flex items-center justify-center gap-2 transition-all border ${
              mode === 'listen'
                ? 'text-white shadow-lg'
                : 'bg-white/[0.04] border-white/10 text-zinc-300 hover:bg-white/[0.09]'
            }`}
            style={
              mode === 'listen'
                ? {
                    backgroundColor: `${accentColor}2E`,
                    borderColor: `${accentColor}AA`,
                    boxShadow: `0 0 20px -8px ${accentColor}`,
                  }
                : undefined
            }
          >
            <Headphones size={17} />
            <span>{isAr ? 'استماع' : 'Listen'}</span>
          </button>

          <button
            type="button"
            onClick={() => switchMode('recite')}
            className={`${compact ? 'min-h-[42px]' : 'min-h-[48px]'} px-4 rounded-xl text-sm font-extrabold inline-flex items-center justify-center gap-2 transition-all border ${
              mode === 'recite'
                ? 'text-white shadow-lg'
                : 'bg-white/[0.04] border-white/10 text-zinc-300 hover:bg-white/[0.09]'
            }`}
            style={
              mode === 'recite'
                ? {
                    backgroundColor: 'rgba(16,185,129,0.22)',
                    borderColor: 'rgba(52,211,153,0.7)',
                    boxShadow: '0 0 20px -8px rgba(16,185,129,0.8)',
                  }
                : undefined
            }
          >
            <Mic size={17} />
            <span>{isAr ? 'تسميع' : 'Recite'}</span>
          </button>
        </div>

        {/* Active Title & Offline Badge */}
        <div className="flex items-center gap-2 min-w-0">
          <div className="text-start min-w-0">
            <div className="text-xs font-bold text-zinc-200 truncate">
              {isAr ? titleAr : titleEn}
            </div>
            <div className="text-[11px] text-zinc-400 flex items-center gap-1.5 mt-0.5">
              {isCached ? (
                <span className="inline-flex items-center gap-1 text-emerald-300 font-semibold">
                  <WifiOff size={11} />
                  <span>{isAr ? 'محفوظ دون إنترنت' : 'Offline Ready'}</span>
                </span>
              ) : (
                <span>{isAr ? 'صوت رجالي فصيح · عند الطلب' : 'Arabic Male Voiceover'}</span>
              )}
            </div>
          </div>

          {batchIds && batchIds.length > 0 && (
            <button
              type="button"
              onClick={handleBatchDownload}
              className="min-h-[38px] px-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-[11px] font-bold text-zinc-100 inline-flex items-center gap-1.5 shrink-0"
              title={
                isAr
                  ? batchLabelAr || 'تحميل جميع المقاطع دون إنترنت'
                  : batchLabelEn || 'Download all for offline use'
              }
            >
              {batchDownloading ? (
                <Loader2 size={14} className="animate-spin text-amber-300" />
              ) : (
                <Download size={14} style={{ color: accentColor }} />
              )}
              <span className="hidden md:inline">
                {batchDownloading && batchProgress
                  ? `${batchProgress.done}/${batchProgress.total}`
                  : batchCachedCount >= batchIds.length
                    ? isAr
                      ? 'محفوظ بالكامل'
                      : 'All Cached'
                    : isAr
                      ? `حفظ الكل (${batchCachedCount}/${batchIds.length})`
                      : `Save All (${batchCachedCount}/${batchIds.length})`}
              </span>
              <span className="md:hidden font-display-num">
                {batchDownloading && batchProgress
                  ? `${batchProgress.done}/${batchProgress.total}`
                  : `${batchCachedCount}/${batchIds.length}`}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Mode 1: Luxury Audio Player (LISTEN) */}
      {mode === 'listen' && (
        <div className={compact ? 'pt-2.5 space-y-2' : 'pt-3.5 space-y-3'}>
          {/* Interactive Progress / Seek Bar */}
          <div className="space-y-1">
            <div
              role="slider"
              tabIndex={0}
              aria-label={isAr ? 'شريط التقدم الصوتي' : 'Audio progress'}
              aria-valuemin={0}
              aria-valuemax={Math.round(duration)}
              aria-valuenow={Math.round(currentTime)}
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const ratio = isAr
                  ? (rect.right - e.clientX) / rect.width
                  : (e.clientX - rect.left) / rect.width;
                handleSeek(ratio);
              }}
              onKeyDown={(e) => {
                if (duration <= 0) return;
                if (e.key === 'ArrowRight') handleSeek((currentTime + (isAr ? -5 : 5)) / duration);
                if (e.key === 'ArrowLeft') handleSeek((currentTime + (isAr ? 5 : -5)) / duration);
              }}
              className="relative h-2.5 rounded-full bg-white/10 cursor-pointer overflow-hidden touch-none"
            >
              <div
                className="h-full rounded-full transition-[width] duration-150"
                style={{
                  width: `${progressPct}%`,
                  background: `linear-gradient(90deg, ${accentColor}, ${accentColor}CC)`,
                }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-zinc-400 font-display-num" dir="ltr">
              <span>{formatAudioTime(currentTime)}</span>
              <span>{formatAudioTime(duration)}</span>
            </div>
          </div>

          {/* Primary Large Car Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {onPrev && (
                <button
                  type="button"
                  disabled={!canPrev}
                  onClick={onPrev}
                  aria-label={isAr ? 'الذكر السابق' : 'Previous'}
                  className="w-10 h-10 rounded-xl bg-white/[0.06] hover:bg-white/[0.14] disabled:opacity-30 text-white inline-flex items-center justify-center transition-colors"
                >
                  {isAr ? <ChevronRight size={19} /> : <ChevronLeft size={19} />}
                </button>
              )}

              <button
                type="button"
                onClick={handleTogglePlay}
                disabled={isLoading}
                aria-label={isPlaying ? (isAr ? 'إيقاف مؤقت' : 'Pause') : isAr ? 'تشغيل' : 'Play'}
                className={`min-w-[128px] ${compact ? 'h-11' : 'h-12'} px-5 rounded-xl text-sm md:text-base font-extrabold text-black inline-flex items-center justify-center gap-2 transition-transform active:scale-95 disabled:opacity-70`}
                style={{
                  backgroundColor: accentColor,
                  boxShadow: `0 0 24px -8px ${accentColor}`,
                }}
              >
                {isLoading ? (
                  <>
                    <Loader2 size={18} className="animate-spin" />
                    <span>{isAr ? 'جاري التحميل' : 'Loading'}</span>
                  </>
                ) : isPlaying ? (
                  <>
                    <Pause size={18} className="fill-current" />
                    <span>{isAr ? 'إيقاف' : 'Pause'}</span>
                  </>
                ) : (
                  <>
                    <Play size={18} className="fill-current" />
                    <span>{isAr ? 'تشغيل' : 'Play'}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleReplay}
                disabled={isLoading}
                title={isAr ? 'إعادة من البداية' : 'Replay'}
                aria-label={isAr ? 'إعادة من البداية' : 'Replay'}
                className="w-10 h-10 rounded-xl bg-white/[0.06] hover:bg-white/[0.14] text-zinc-100 inline-flex items-center justify-center transition-colors"
              >
                <RotateCcw size={17} />
              </button>

              {onNext && (
                <button
                  type="button"
                  disabled={!canNext}
                  onClick={onNext}
                  aria-label={isAr ? 'الذكر التالي' : 'Next'}
                  className="w-10 h-10 rounded-xl bg-white/[0.06] hover:bg-white/[0.14] disabled:opacity-30 text-white inline-flex items-center justify-center transition-colors"
                >
                  {isAr ? <ChevronLeft size={19} /> : <ChevronRight size={19} />}
                </button>
              )}
            </div>

            {/* Repeat & Volume Controls */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={cycleRepeatMode}
                className={`h-10 px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 border transition-colors ${
                  repeatMode !== 'off'
                    ? 'bg-white/14 border-white/25 text-white'
                    : 'bg-white/[0.04] border-white/10 text-zinc-300 hover:bg-white/[0.1]'
                }`}
              >
                <Repeat size={14} style={repeatMode !== 'off' ? { color: accentColor } : undefined} />
                <span>{repeatLabel}</span>
              </button>

              <div className="flex items-center gap-1.5 bg-white/[0.04] border border-white/10 rounded-xl px-2.5 h-10">
                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  aria-label={muted ? (isAr ? 'إلغاء الكتم' : 'Unmute') : isAr ? 'كتم الصوت' : 'Mute'}
                  className="text-zinc-200 hover:text-white"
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
                    if (v > 0 && muted) setMuted(false);
                  }}
                  aria-label={isAr ? 'مستوى الصوت' : 'Volume'}
                  className="w-20 accent-amber-400 cursor-pointer"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Mode 2: Guided Recitation (TASMEE) */}
      {mode === 'recite' && (
        <div className="pt-3.5 space-y-3.5">
          {/* Calm Car Safety Reminder */}
          <div className="rounded-2xl bg-amber-500/10 border border-amber-400/30 px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-amber-100 leading-relaxed">
            <ShieldAlert size={16} className="text-amber-300 shrink-0 mt-0.5" />
            <span>
              {isAr
                ? 'سلامتك أولاً: استخدم وضع التسميع قبل القيادة أو عند التوقف التام. أثناء القيادة يُنصح بالاكتفاء بوضع الاستماع.'
                : 'Safety first: use Recite mode when parked. While driving, please use simple Listen mode only.'}
            </span>
          </div>

          {reciteStep === 'idle' && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-zinc-300 leading-relaxed max-w-md">
                {isAr
                  ? 'سيُقرأ عليك الذكر أو الدعاء أولاً بصوتٍ واضح، ثم يتوقف الصوت تلقائياً ليتيح لك الترديد بهدوء.'
                  : 'The authentic clip will play first in the male narrator voice, then pause so you can repeat it calmly.'}
              </div>
              <button
                type="button"
                onClick={startGuidedRecite}
                className="min-h-[48px] px-5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-black text-sm font-extrabold inline-flex items-center gap-2 transition-colors"
              >
                <Play size={18} className="fill-current" />
                <span>{isAr ? 'ابدأ التسميع (استمع ثم ردّد)' : 'Start Recitation'}</span>
              </button>
            </div>
          )}

          {reciteStep === 'listening' && (
            <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-sm font-bold text-white">
                <Loader2 size={18} className={isLoading ? 'animate-spin' : 'hidden'} />
                <Headphones size={18} className={isLoading ? 'hidden' : 'text-emerald-300'} />
                <span>
                  {isLoading
                    ? isAr
                      ? 'جاري تجهيز الصوت...'
                      : 'Preparing audio...'
                    : isAr
                      ? 'الخطوة ١: أنصت جيداً للقراءة...'
                      : 'Step 1: Listen carefully...'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  stopAudio(true);
                  setReciteStep('prompt');
                }}
                className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/18 text-xs font-bold text-white"
              >
                {isAr ? 'تخطٍ للترديد الآن' : 'Skip to Repeat'}
              </button>
            </div>
          )}

          {reciteStep === 'prompt' && (
            <div className="rounded-2xl bg-emerald-500/8 border border-emerald-400/35 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-extrabold text-emerald-200">
                  {isAr ? 'الخطوة ٢: دورك الآن — ردّد الذكر بصوتك' : 'Step 2: Your turn — repeat aloud'}
                </div>
                <button
                  type="button"
                  onClick={() => startPlayback({ fromStart: true, forRecitePrompt: true })}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-200 hover:text-white"
                >
                  <RotateCcw size={13} />
                  <span>{isAr ? 'إعادة الاستماع' : 'Listen again'}</span>
                </button>
              </div>

              <label className="flex items-center gap-2 text-xs text-zinc-200 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={micConsent}
                  onChange={(e) => setMicConsent(e.target.checked)}
                  className="w-4 h-4 accent-emerald-400 rounded"
                />
                <span>
                  {isAr
                    ? 'أوافق على تسجيل صوتي مؤقتاً لإجراء مقارنة نصية (لا يُحفظ التسجيل على الخادم).'
                    : 'I consent to temporary microphone recording for text comparison (not stored).'}
                </span>
              </label>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={!micConsent}
                  onClick={startVoiceRecording}
                  className="min-h-[46px] px-4 rounded-2xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-black text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 transition-colors"
                >
                  <Mic size={16} />
                  <span>{isAr ? 'تسجيل صوتي والمقارنة الآلية' : 'Record & Compare'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setReciteStep('manual_done');
                    setReciteNote(null);
                  }}
                  className="min-h-[46px] px-4 rounded-2xl bg-white/[0.08] hover:bg-white/[0.15] border border-white/15 text-xs sm:text-sm font-bold text-white inline-flex items-center gap-2"
                >
                  <CheckCircle2 size={16} className="text-emerald-300" />
                  <span>{isAr ? 'تسميع يدوي (تم الترديد بنفسي)' : 'Manual Self-Check'}</span>
                </button>
              </div>
            </div>
          )}

          {reciteStep === 'recording' && (
            <div className="rounded-2xl bg-rose-500/12 border border-rose-400/45 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="w-3.5 h-3.5 rounded-full bg-rose-500 animate-pulse shrink-0" />
                <div>
                  <div className="text-sm font-extrabold text-rose-100">
                    {isAr ? 'جاري التسجيل... ردّد الآن' : 'Recording... speak now'}
                  </div>
                  <div className="text-xs text-rose-200 font-display-num" dir="ltr">
                    {formatAudioTime(reciteSeconds)} / 00:45
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={stopVoiceRecording}
                className="min-h-[46px] px-5 rounded-2xl bg-rose-500 hover:bg-rose-400 text-white text-sm font-extrabold inline-flex items-center gap-2"
              >
                <Square size={15} className="fill-current" />
                <span>{isAr ? 'إيقاف وتحليل' : 'Stop & Compare'}</span>
              </button>
            </div>
          )}

          {reciteStep === 'analyzing' && (
            <div className="rounded-2xl bg-white/[0.05] border border-white/12 p-4 flex items-center gap-3 text-sm font-bold text-zinc-100">
              <Loader2 size={18} className="animate-spin text-emerald-300" />
              <span>
                {isAr
                  ? 'جاري تحويل صوتك إلى نص ومطابقة الكلمات مع النص الأصلي...'
                  : 'Transcribing and comparing your words...'}
              </span>
            </div>
          )}

          {reciteStep === 'manual_done' && (
            <div className="rounded-2xl bg-emerald-500/10 border border-emerald-400/35 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-sm font-bold text-emerald-200">
                <CheckCircle2 size={18} />
                <span>
                  {isAr
                    ? 'بارك الله فيك — تم التسميع الذاتي بنجاح (تأكيد يدوي دون تقييم نطق آلي).'
                    : 'Manual self-check completed (no automated pronunciation grade).'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setReciteStep('idle');
                  setComparison(null);
                }}
                className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/18 text-xs font-bold text-white"
              >
                {isAr ? 'إعادة التسميع' : 'Retry'}
              </button>
            </div>
          )}

          {reciteStep === 'result' && comparison && (
            <div className="rounded-2xl bg-white/[0.04] border border-white/12 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`font-display-num text-xl font-extrabold px-3 py-1 rounded-xl ${
                      comparison.grade === 'excellent'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : comparison.grade === 'good'
                          ? 'bg-amber-500/20 text-amber-200'
                          : 'bg-rose-500/20 text-rose-200'
                    }`}
                  >
                    {comparison.accuracyPct}%
                  </span>
                  <div className="text-xs text-zinc-200 font-bold">
                    {isAr
                      ? `مطابقة ${comparison.matchedCount} من ${comparison.expectedCount} كلمة (مقارنة نصية لتقريب التسميع)`
                      : `Matched ${comparison.matchedCount}/${comparison.expectedCount} words (text match)`}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setReciteStep('prompt');
                    setComparison(null);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/18 text-xs font-bold text-white inline-flex items-center gap-1"
                >
                  <RotateCcw size={13} />
                  <span>{isAr ? 'إعادة المحاولة' : 'Try Again'}</span>
                </button>
              </div>

              <div dir="rtl" className="flex flex-wrap gap-1.5 leading-loose">
                {comparison.tokens.map((tok, idx) => (
                  <span
                    key={`${tok.normalized}-${idx}`}
                    className={`px-2 py-0.5 rounded-lg text-base font-semibold border ${
                      tok.status === 'matched'
                        ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-100'
                        : 'bg-rose-500/18 border-rose-400/45 text-rose-100 underline decoration-rose-400/70'
                    }`}
                  >
                    {tok.word}
                  </span>
                ))}
              </div>

              <div className="text-[11px] text-zinc-400 pt-1 border-t border-white/10">
                {isAr ? `النص الملتقط: «${comparison.spokenTranscript}»` : `Detected: "${comparison.spokenTranscript}"`}
              </div>
            </div>
          )}

          {reciteNote && (
            <div className="rounded-xl bg-amber-500/10 border border-amber-400/30 px-3 py-2 text-xs text-amber-200 flex items-start gap-2">
              <AlertCircle size={15} className="shrink-0 mt-0.5" />
              <span>{reciteNote}</span>
            </div>
          )}
        </div>
      )}

      {/* Honest Error / Status Feedback */}
      {errorMsg && (
        <div className="mt-3 rounded-xl bg-rose-500/12 border border-rose-400/35 px-3 py-2 text-xs text-rose-100 flex items-start gap-2">
          <AlertCircle size={15} className="shrink-0 mt-0.5 text-rose-300" />
          <span>{errorMsg}</span>
        </div>
      )}
      {!errorMsg && statusNote && (
        <div className="mt-2.5 text-[11px] text-zinc-400 flex items-center gap-1.5">
          <CheckCircle2 size={12} className="text-emerald-400 shrink-0" />
          <span>{statusNote}</span>
        </div>
      )}
    </div>
  );
};
