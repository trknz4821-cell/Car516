/**
 * Unified single-channel audio engine for DRIVE OS.
 *
 * Guarantees:
 * - Only ONE audio source plays at any time across Adhkar, Travel Dua, Quran, and Radio.
 * - Automatically binds to native Android Media3/ExoPlayer via `window.DriveOsNative`
 *   when exposed by the head-unit APK wrapper.
 * - Otherwise uses a single persistent HTMLAudioElement playing universal 44.1kHz MP3
 *   with IndexedDB offline support, MediaSession steering-wheel controls,
 *   resume-position persistence, and honest Arabic error messages.
 */

import { blobToDataUrl, getStoredAudioBlob } from './audioCache';

export type DriveAudioKind = 'adhkar' | 'travel' | 'quran' | 'radio';

export interface DriveAudioTrack {
  id: string;
  kind: DriveAudioKind;
  titleAr: string;
  titleEn: string;
  subtitleAr?: string;
  subtitleEn?: string;
  streamUrl: string;
  storageKey?: string;
  mimeType?: string;
  resumeKey?: string;
  startAtSec?: number;
}

export interface DriveAudioSnapshot {
  track: DriveAudioTrack | null;
  status: 'idle' | 'loading' | 'playing' | 'paused' | 'ended' | 'error';
  sourceMode: 'none' | 'offline' | 'stream' | 'native';
  currentTimeSec: number;
  durationSec: number;
  volume: number;
  muted: boolean;
  errorMessage: string | null;
  repeatOne: boolean;
}

export interface DriveOsNativeAudioBridge {
  playAudio?: (url: string, title?: string, subtitle?: string, startMs?: number) => boolean;
  pauseAudio?: () => boolean;
  resumeAudio?: () => boolean;
  stopAudio?: () => boolean;
  seekAudio?: (positionMs: number) => boolean;
  setAudioVolume?: (volume: number) => boolean;
  getAudioState?: () => string;
}

type AudioFocusStopper = () => void;
type SnapshotListener = (snap: DriveAudioSnapshot) => void;

const RESUME_STORAGE_KEY = 'driveos_audio_resume_positions_v1';
const VOLUME_STORAGE_KEY = 'driveos_audio_volume_v1';

function getNativeAudioBridge(): DriveOsNativeAudioBridge | null {
  if (typeof window === 'undefined') return null;
  const native = (window as unknown as { DriveOsNative?: DriveOsNativeAudioBridge }).DriveOsNative;
  if (native && typeof native.playAudio === 'function') return native;
  return null;
}

export function loadResumePositions(): Record<string, { timeSec: number; durationSec: number; updatedAt: string }> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(RESUME_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveResumePosition(resumeKey: string, timeSec: number, durationSec: number): void {
  if (typeof window === 'undefined' || !resumeKey) return;
  if (!Number.isFinite(timeSec) || timeSec < 0) return;
  try {
    const all = loadResumePositions();
    if (durationSec > 0 && durationSec - timeSec < 4) {
      delete all[resumeKey];
    } else {
      all[resumeKey] = {
        timeSec: Math.floor(timeSec),
        durationSec: Math.floor(durationSec > 0 ? durationSec : 0),
        updatedAt: new Date().toISOString(),
      };
    }
    window.localStorage.setItem(RESUME_STORAGE_KEY, JSON.stringify(all));
  } catch {
    // ignore storage quota errors
  }
}

export function getSavedResumeSec(resumeKey: string | undefined): number {
  if (!resumeKey) return 0;
  const entry = loadResumePositions()[resumeKey];
  return entry && Number.isFinite(entry.timeSec) && entry.timeSec > 0 ? entry.timeSec : 0;
}

function readInitialVolume(): number {
  if (typeof window === 'undefined') return 0.95;
  try {
    const raw = Number(window.localStorage.getItem(VOLUME_STORAGE_KEY));
    if (Number.isFinite(raw) && raw >= 0 && raw <= 1) return raw;
  } catch {
    // ignore
  }
  return 0.95;
}

class DriveAudioCoordinator {
  private audioEl: HTMLAudioElement | null = null;
  private activeObjectUrl: string | null = null;
  private listeners = new Set<SnapshotListener>();
  private externalStoppers = new Map<string, AudioFocusStopper>();
  private activeOwnerId: string | null = null;
  private onEndedCallback: (() => void) | null = null;
  private onNextCallback: (() => void) | null = null;
  private onPrevCallback: (() => void) | null = null;
  private playSeq = 0;
  private lastResumeSaveMs = 0;
  private usedDataUrlFallback = false;
  private cachedBlobForFallback: Blob | null = null;

  private state: DriveAudioSnapshot = {
    track: null,
    status: 'idle',
    sourceMode: 'none',
    currentTimeSec: 0,
    durationSec: 0,
    volume: readInitialVolume(),
    muted: false,
    errorMessage: null,
    repeatOne: false,
  };

  /**
   * Register an external audio controller (e.g., useRadioPlayer or LuxuryAudioPlayer)
   * so only ONE audio source can ever play at the same time in DRIVE OS.
   */
  public registerExternalSource(ownerId: string, stopFn: AudioFocusStopper): () => void {
    this.externalStoppers.set(ownerId, stopFn);
    return () => {
      if (this.externalStoppers.get(ownerId) === stopFn) {
        this.externalStoppers.delete(ownerId);
      }
      if (this.activeOwnerId === ownerId) {
        this.activeOwnerId = null;
      }
    };
  }

  /**
   * Called by any external audio player right before starting playback.
   * Pauses/stops the unified engine and all other registered sources immediately.
   */
  public claimExternalFocus(ownerId: string): void {
    if (this.state.status === 'playing' || this.state.status === 'loading') {
      this.stop(true);
    }
    for (const [id, stopFn] of this.externalStoppers.entries()) {
      if (id !== ownerId) {
        try {
          stopFn();
        } catch {
          // ignore
        }
      }
    }
    this.activeOwnerId = ownerId;
  }

  public releaseExternalFocus(ownerId: string): void {
    if (this.activeOwnerId === ownerId) {
      this.activeOwnerId = null;
    }
  }

  private stopAllExternalSources(): void {
    for (const stopFn of this.externalStoppers.values()) {
      try {
        stopFn();
      } catch {
        // ignore
      }
    }
    this.activeOwnerId = null;
  }

  public subscribe(listener: SnapshotListener): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public getSnapshot(): DriveAudioSnapshot {
    return this.state;
  }

  private emit(patch: Partial<DriveAudioSnapshot>): void {
    this.state = { ...this.state, ...patch };
    for (const l of this.listeners) {
      try {
        l(this.state);
      } catch {
        // never break audio loop on UI error
      }
    }
    this.syncMediaSession();
  }

  public setTransportHandlers(handlers: {
    onEnded?: (() => void) | null;
    onNext?: (() => void) | null;
    onPrev?: (() => void) | null;
  }): void {
    if ('onEnded' in handlers) this.onEndedCallback = handlers.onEnded ?? null;
    if ('onNext' in handlers) this.onNextCallback = handlers.onNext ?? null;
    if ('onPrev' in handlers) this.onPrevCallback = handlers.onPrev ?? null;
    this.syncMediaSession();
  }

  private ensureElement(): HTMLAudioElement {
    if (this.audioEl) return this.audioEl;
    if (typeof document === 'undefined') {
      throw new Error('Audio element unavailable outside browser');
    }

    const el = document.createElement('audio');
    el.preload = 'auto';
    el.setAttribute('playsinline', '');
    el.setAttribute('webkit-playsinline', '');
    el.volume = this.state.volume;
    el.muted = this.state.muted;

    el.addEventListener('timeupdate', () => {
      const cur = Number.isFinite(el.currentTime) ? el.currentTime : 0;
      const dur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : this.state.durationSec;
      this.emit({ currentTimeSec: cur, durationSec: dur });

      if (this.state.track?.resumeKey && Date.now() - this.lastResumeSaveMs > 2500) {
        this.lastResumeSaveMs = Date.now();
        saveResumePosition(this.state.track.resumeKey, cur, dur);
      }
    });

    el.addEventListener('loadedmetadata', () => {
      const dur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : 0;
      this.emit({ durationSec: dur });
      const targetStart = this.state.track?.startAtSec;
      if (targetStart && targetStart > 0 && dur > 0 && targetStart < dur - 2) {
        try {
          el.currentTime = targetStart;
          this.emit({ currentTimeSec: targetStart });
        } catch {
          // ignore seek errors before buffered
        }
      }
    });

    el.addEventListener('playing', () => {
      this.emit({ status: 'playing', errorMessage: null });
    });

    el.addEventListener('waiting', () => {
      if (this.state.status === 'playing') {
        this.emit({ status: 'loading' });
      }
    });

    el.addEventListener('pause', () => {
      if (this.state.track?.resumeKey && Number.isFinite(el.currentTime)) {
        saveResumePosition(this.state.track.resumeKey, el.currentTime, el.duration || 0);
      }
      if (this.state.status === 'playing' || this.state.status === 'loading') {
        this.emit({ status: 'paused' });
      }
    });

    el.addEventListener('ended', () => {
      if (this.state.track?.resumeKey) {
        saveResumePosition(this.state.track.resumeKey, 0, el.duration || 0);
      }
      if (this.state.repeatOne && this.state.track) {
        el.currentTime = 0;
        el.play().catch(() => this.emit({ status: 'paused' }));
        return;
      }
      this.emit({ status: 'ended', currentTimeSec: this.state.durationSec });
      this.onEndedCallback?.();
    });

    el.addEventListener('error', () => {
      void this.handlePlaybackElementError();
    });

    this.audioEl = el;
    this.setupNativeAudioListener();
    return el;
  }

  private setupNativeAudioListener(): void {
    if (typeof window === 'undefined') return;
    const w = window as unknown as {
      __onDriveOsNativeAudioState?: (payload: string | Record<string, unknown>) => void;
    };
    if (w.__onDriveOsNativeAudioState) return;

    w.__onDriveOsNativeAudioState = (payload) => {
      try {
        const data = typeof payload === 'string' ? JSON.parse(payload) : payload;
        if (!data || typeof data !== 'object') return;
        const status = data.status as DriveAudioSnapshot['status'] | undefined;
        const posSec = Number(data.positionMs) / 1000;
        const durSec = Number(data.durationMs) / 1000;
        this.emit({
          ...(status ? { status } : {}),
          ...(Number.isFinite(posSec) && posSec >= 0 ? { currentTimeSec: posSec } : {}),
          ...(Number.isFinite(durSec) && durSec > 0 ? { durationSec: durSec } : {}),
          ...(typeof data.error === 'string' && data.error ? { errorMessage: data.error } : {}),
        });
        if (status === 'ended') {
          this.onEndedCallback?.();
        }
      } catch {
        // ignore malformed native event
      }
    };
  }

  private async handlePlaybackElementError(): Promise<void> {
    const seq = this.playSeq;
    const el = this.audioEl;
    if (!el || !this.state.track) return;

    // Fallback 1: On certain older Android WebViews, `blob:` audio URLs fail to decode.
    // Retry immediately with a `data:audio/mpeg;base64,...` URI from the cached Blob!
    if (this.cachedBlobForFallback && !this.usedDataUrlFallback && this.cachedBlobForFallback.size <= 8 * 1024 * 1024) {
      this.usedDataUrlFallback = true;
      try {
        const dataUrl = await blobToDataUrl(this.cachedBlobForFallback);
        if (seq !== this.playSeq) return;
        el.src = dataUrl;
        await el.play();
        return;
      } catch {
        // continue to honest error message
      }
    }

    const offline = typeof navigator !== 'undefined' && !navigator.onLine;
    const message = offline
      ? 'لا يوجد اتصال بالإنترنت وهذا المقطع غير محفوظ محليًا بعد. قم بتحميله للاستماع دون إنترنت.'
      : 'تعذّر تشغيل هذا الملف الصوتي على الجهاز حاليًا. اضغط إعادة المحاولة أو تأكد من الاتصال.';
    this.emit({ status: 'error', errorMessage: message });
  }

  private syncMediaSession(): void {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      const ms = navigator.mediaSession;
      if (!this.state.track) {
        ms.playbackState = 'none';
        return;
      }
      if (typeof MediaMetadata !== 'undefined') {
        ms.metadata = new MediaMetadata({
          title: this.state.track.titleAr,
          artist: this.state.track.subtitleAr || 'DRIVE OS',
          album: this.state.track.kind === 'quran' ? 'القرآن الكريم' : 'DRIVE OS',
        });
      }
      ms.playbackState =
        this.state.status === 'playing'
          ? 'playing'
          : this.state.status === 'paused'
            ? 'paused'
            : 'none';

      ms.setActionHandler('play', () => this.resume());
      ms.setActionHandler('pause', () => this.pause());
      ms.setActionHandler('stop', () => this.stop());
      ms.setActionHandler('seekbackward', () => this.seekRelative(-15));
      ms.setActionHandler('seekforward', () => this.seekRelative(15));
      ms.setActionHandler('previoustrack', this.onPrevCallback ? () => this.onPrevCallback?.() : null);
      ms.setActionHandler('nexttrack', this.onNextCallback ? () => this.onNextCallback?.() : null);
    } catch {
      // ignore unsupported MediaSession actions
    }
  }

  private revokeObjectUrl(): void {
    if (this.activeObjectUrl) {
      URL.revokeObjectURL(this.activeObjectUrl);
      this.activeObjectUrl = null;
    }
  }

  public async play(track: DriveAudioTrack): Promise<void> {
    const seq = ++this.playSeq;
    this.stopAllExternalSources();
    this.usedDataUrlFallback = false;
    this.cachedBlobForFallback = null;

    const resumeSec =
      typeof track.startAtSec === 'number'
        ? track.startAtSec
        : track.resumeKey
          ? getSavedResumeSec(track.resumeKey)
          : 0;

    const preparedTrack: DriveAudioTrack = {
      ...track,
      startAtSec: resumeSec > 0 ? resumeSec : 0,
    };

    // 1. Prefer Native Android Media3/ExoPlayer bridge when installed inside head-unit APK
    const native = getNativeAudioBridge();
    if (native?.playAudio) {
      this.emit({
        track: preparedTrack,
        status: 'loading',
        sourceMode: 'native',
        currentTimeSec: resumeSec,
        durationSec: 0,
        errorMessage: null,
      });
      const ok = native.playAudio(
        track.streamUrl,
        track.titleAr,
        track.subtitleAr || 'DRIVE OS',
        Math.round(resumeSec * 1000),
      );
      if (ok) {
        native.setAudioVolume?.(this.state.muted ? 0 : this.state.volume);
        this.emit({ status: 'playing' });
        return;
      }
      // Fall through cleanly if native player declined
    }

    const el = this.ensureElement();
    this.emit({
      track: preparedTrack,
      status: 'loading',
      sourceMode: 'stream',
      currentTimeSec: resumeSec,
      durationSec: 0,
      errorMessage: null,
    });

    // 2. Check IndexedDB offline storage first (fast, 100% offline!)
    let sourceUrl = track.streamUrl;
    let sourceMode: DriveAudioSnapshot['sourceMode'] = 'stream';
    if (track.storageKey) {
      const cached = await getStoredAudioBlob(track.storageKey);
      if (seq !== this.playSeq) return;
      if (cached) {
        this.revokeObjectUrl();
        this.cachedBlobForFallback = cached.blob;
        this.activeObjectUrl = URL.createObjectURL(cached.blob);
        sourceUrl = this.activeObjectUrl;
        sourceMode = 'offline';
      }
    }

    if (sourceMode === 'stream' && typeof navigator !== 'undefined' && !navigator.onLine) {
      this.emit({
        status: 'error',
        sourceMode: 'none',
        errorMessage: 'أنت غير متصل بالإنترنت وهذا المقطع غير محمّل محليًا بعد. قم بتنزيله أولًا للاستماع دون إنترنت.',
      });
      return;
    }

    if (sourceMode === 'stream') {
      this.revokeObjectUrl();
    }

    this.emit({ sourceMode });
    el.volume = this.state.muted ? 0 : this.state.volume;
    el.muted = this.state.muted;
    el.src = sourceUrl;

    try {
      await el.play();
      if (seq !== this.playSeq) return;
      this.emit({ status: 'playing', errorMessage: null });
    } catch (err) {
      if (seq !== this.playSeq) return;
      const errName = err instanceof Error ? err.name : '';
      if (errName === 'AbortError') return;
      if (sourceMode === 'offline') {
        await this.handlePlaybackElementError();
      } else {
        this.emit({
          status: 'error',
          errorMessage:
            errName === 'NotAllowedError'
              ? 'اضغط زر التشغيل مرة أخرى للسماح ببدء الصوت.'
              : 'تعذّر تشغيل هذا المقطع حاليًا. تحقق من الاتصال بالإنترنت وأعد المحاولة.',
        });
      }
    }
  }

  public pause(): void {
    const native = getNativeAudioBridge();
    if (this.state.sourceMode === 'native' && native?.pauseAudio) {
      native.pauseAudio();
      this.emit({ status: 'paused' });
      return;
    }
    if (this.audioEl) {
      this.audioEl.pause();
    }
    this.emit({ status: 'paused' });
  }

  public async resume(): Promise<void> {
    if (!this.state.track) return;
    this.stopAllExternalSources();

    const native = getNativeAudioBridge();
    if (this.state.sourceMode === 'native' && native?.resumeAudio) {
      native.resumeAudio();
      this.emit({ status: 'playing' });
      return;
    }

    if (this.audioEl && this.audioEl.src) {
      try {
        await this.audioEl.play();
        this.emit({ status: 'playing', errorMessage: null });
      } catch {
        await this.play(this.state.track);
      }
      return;
    }
    await this.play(this.state.track);
  }

  public togglePlayPause(): void {
    if (this.state.status === 'playing' || this.state.status === 'loading') {
      this.pause();
    } else if (this.state.track) {
      void this.resume();
    }
  }

  public seek(seconds: number): void {
    const dur = this.state.durationSec;
    const target = Math.max(0, dur > 0 ? Math.min(dur, seconds) : seconds);

    const native = getNativeAudioBridge();
    if (this.state.sourceMode === 'native' && native?.seekAudio) {
      native.seekAudio(Math.round(target * 1000));
      this.emit({ currentTimeSec: target });
      return;
    }
    if (this.audioEl && Number.isFinite(target)) {
      try {
        this.audioEl.currentTime = target;
      } catch {
        // ignore
      }
      this.emit({ currentTimeSec: target });
      if (this.state.track?.resumeKey) {
        saveResumePosition(this.state.track.resumeKey, target, dur);
      }
    }
  }

  public seekRelative(deltaSec: number): void {
    this.seek(this.state.currentTimeSec + deltaSec);
  }

  public setVolume(nextVolume: number): void {
    const v = Math.max(0, Math.min(1, nextVolume));
    try {
      if (typeof window !== 'undefined') window.localStorage.setItem(VOLUME_STORAGE_KEY, String(v));
    } catch {
      // ignore
    }
    const native = getNativeAudioBridge();
    if (this.state.sourceMode === 'native' && native?.setAudioVolume) {
      native.setAudioVolume(v);
    }
    if (this.audioEl) {
      this.audioEl.volume = v;
      if (v > 0 && this.state.muted) this.audioEl.muted = false;
    }
    this.emit({ volume: v, muted: v === 0 ? true : false });
  }

  public toggleMute(): void {
    const nextMuted = !this.state.muted;
    const native = getNativeAudioBridge();
    if (this.state.sourceMode === 'native' && native?.setAudioVolume) {
      native.setAudioVolume(nextMuted ? 0 : this.state.volume);
    }
    if (this.audioEl) {
      this.audioEl.muted = nextMuted;
    }
    this.emit({ muted: nextMuted });
  }

  public toggleRepeatOne(): void {
    this.emit({ repeatOne: !this.state.repeatOne });
  }

  public stop(clearTrack = false): void {
    this.playSeq += 1;
    const native = getNativeAudioBridge();
    if (this.state.sourceMode === 'native' && native?.stopAudio) {
      native.stopAudio();
    }
    if (this.audioEl) {
      if (this.state.track?.resumeKey && Number.isFinite(this.audioEl.currentTime)) {
        saveResumePosition(this.state.track.resumeKey, this.audioEl.currentTime, this.audioEl.duration || 0);
      }
      this.audioEl.pause();
      this.audioEl.removeAttribute('src');
      this.audioEl.load();
    }
    this.revokeObjectUrl();
    this.cachedBlobForFallback = null;
    this.usedDataUrlFallback = false;

    if (clearTrack) {
      this.emit({
        track: null,
        status: 'idle',
        sourceMode: 'none',
        currentTimeSec: 0,
        durationSec: 0,
        errorMessage: null,
      });
    } else {
      this.emit({ status: 'paused', currentTimeSec: 0 });
    }
  }
}

export const driveAudioEngine = new DriveAudioCoordinator();

export function hasNativeAudioPlayerBridge(): boolean {
  return Boolean(getNativeAudioBridge());
}
