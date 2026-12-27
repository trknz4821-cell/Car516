import { useCallback, useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';
import { RadioStation, VERIFIED_RADIO_STATIONS } from '../data/radioStations';
import { persistGet, persistSet } from '../utils/storage';
import { driveAudioEngine } from '../utils/driveAudioEngine';

const STORAGE_RADIO_LAST_STATION = 'driveos_radio_last_station_v1';
const STORAGE_RADIO_FAVORITES = 'driveos_radio_favorites_v1';
const STORAGE_RADIO_VOLUME = 'driveos_radio_volume_v1';

export interface LiveRadioMeta {
  stationName: string;
  streamTitle: string;
  genre: string;
  fetchedAt: string;
}

export type RadioPlayState = 'stopped' | 'loading' | 'playing' | 'error' | 'offline';

export function useRadioPlayer(isOnline: boolean) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);

  const [stationId, setStationId] = useState<string>(() => {
    const saved = persistGet(STORAGE_RADIO_LAST_STATION);
    if (saved && VERIFIED_RADIO_STATIONS.some((s) => s.id === saved)) return saved;
    return VERIFIED_RADIO_STATIONS[0].id;
  });

  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => {
    try {
      const raw = persistGet(STORAGE_RADIO_FAVORITES);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed.filter((x): x is string => typeof x === 'string');
      }
    } catch {
      // ignore
    }
    return ['sa-quran-sba', 'sa-riyadh-fm', 'news-bbc-ar'];
  });

  const [volume, setVolumeState] = useState<number>(() => {
    const raw = persistGet(STORAGE_RADIO_VOLUME);
    if (raw !== null && raw.trim() !== '') {
      const num = Number(raw);
      if (Number.isFinite(num) && num >= 0 && num <= 1) return num;
    }
    return 0.8;
  });

  const [playState, setPlayState] = useState<RadioPlayState>('stopped');
  const [errorMessageAr, setErrorMessageAr] = useState<string | null>(null);
  const [errorMessageEn, setErrorMessageEn] = useState<string | null>(null);
  const [liveMeta, setLiveMeta] = useState<LiveRadioMeta | null>(null);

  const currentStation: RadioStation =
    VERIFIED_RADIO_STATIONS.find((s) => s.id === stationId) || VERIFIED_RADIO_STATIONS[0];

  const setVolume = useCallback((next: number) => {
    const clamped = Math.max(0, Math.min(1, next));
    setVolumeState(clamped);
    persistSet(STORAGE_RADIO_VOLUME, String(clamped));
    if (audioRef.current) {
      audioRef.current.volume = clamped;
    }
  }, []);

  const toggleFavorite = useCallback((id: string) => {
    setFavoriteIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      persistSet(STORAGE_RADIO_FAVORITES, JSON.stringify(next));
      return next;
    });
  }, []);

  const destroyHls = useCallback(() => {
    if (hlsRef.current) {
      try {
        hlsRef.current.destroy();
      } catch {
        // ignore
      }
      hlsRef.current = null;
    }
  }, []);

  const stop = useCallback(() => {
    destroyHls();
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    }
    setPlayState('stopped');
    setErrorMessageAr(null);
    setErrorMessageEn(null);
    driveAudioEngine.releaseExternalFocus('radio-player');
  }, [destroyHls]);

  useEffect(() => {
    const unregister = driveAudioEngine.registerExternalSource('radio-player', () => {
      stop();
    });
    return () => {
      unregister();
    };
  }, [stop]);

  const fetchMeta = useCallback(async (station: RadioStation) => {
    if (!station.supportsIcy) {
      setLiveMeta(null);
      return;
    }
    const isEmbeddedApk =
      typeof window !== 'undefined' && window.location.hostname === 'appassets.driveos.local';
    if (isEmbeddedApk) {
      setLiveMeta(null);
      return;
    }
    try {
      const res = await fetch(`/api/radio/meta?url=${encodeURIComponent(station.streamUrl)}`);
      if (!res.ok) return;
      const data = await res.json();
      if (data && data.ok && (data.streamTitle || data.stationName || data.genre)) {
        setLiveMeta({
          stationName: String(data.stationName || ''),
          streamTitle: String(data.streamTitle || ''),
          genre: String(data.genre || ''),
          fetchedAt: String(data.fetchedAt || new Date().toISOString()),
        });
      } else {
        setLiveMeta(null);
      }
    } catch {
      setLiveMeta(null);
    }
  }, []);

  const playStation = useCallback(
    async (station: RadioStation) => {
      setStationId(station.id);
      persistSet(STORAGE_RADIO_LAST_STATION, station.id);
      setLiveMeta(null);
      setErrorMessageAr(null);
      setErrorMessageEn(null);

      if (!isOnline) {
        stop();
        setPlayState('offline');
        setErrorMessageAr('راديو الإنترنت يحتاج اتصالاً بالإنترنت لتشغيل البث المباشر.');
        setErrorMessageEn('Internet Radio requires an active internet connection.');
        return;
      }

      driveAudioEngine.claimExternalFocus('radio-player');

      if (!audioRef.current) {
        audioRef.current = new Audio();
        audioRef.current.preload = 'none';
      }
      const audio = audioRef.current;
      audio.volume = volume;
      destroyHls();
      setPlayState('loading');

      audio.onplaying = () => {
        setPlayState('playing');
        setErrorMessageAr(null);
        setErrorMessageEn(null);
      };
      audio.onwaiting = () => {
        setPlayState('loading');
      };
      audio.onerror = () => {
        setPlayState('error');
        setErrorMessageAr('تعذّر تشغيل هذه المحطة حالياً. يمكنك اختيار محطة أخرى.');
        setErrorMessageEn('Unable to play this station right now. Try another station.');
      };

      const url = station.streamUrl;
      const isHls = station.format === 'hls' || url.toLowerCase().includes('.m3u8');

      try {
        if (isHls) {
          if (audio.canPlayType('application/vnd.apple.mpegurl')) {
            audio.src = url;
            await audio.play();
          } else if (Hls.isSupported()) {
            const hls = new Hls({
              enableWorker: true,
              lowLatencyMode: false,
              maxBufferLength: 15,
            });
            hlsRef.current = hls;
            hls.on(Hls.Events.ERROR, (_event, data) => {
              if (data.fatal) {
                destroyHls();
                setPlayState('error');
                setErrorMessageAr('تعذّر تحميل بث HLS لهذه المحطة. جرّب محطة أخرى.');
                setErrorMessageEn('Could not load HLS broadcast. Try another station.');
              }
            });
            hls.on(Hls.Events.MANIFEST_PARSED, () => {
              audio.play().catch(() => {
                setPlayState('error');
                setErrorMessageAr('اضغط تشغيل مرة أخرى لبدء الصوت في المتصفح.');
                setErrorMessageEn('Tap play again to start audio playback.');
              });
            });
            hls.loadSource(url);
            hls.attachMedia(audio);
          } else {
            throw new Error('HLS unsupported');
          }
        } else {
          audio.src = url;
          await audio.play();
        }
        fetchMeta(station);
      } catch {
        setPlayState('error');
        setErrorMessageAr('تعذّر بدء البث لهذه المحطة حالياً. يمكنك تجربة محطة بديلة.');
        setErrorMessageEn('Could not start stream. You can switch to another station.');
      }
    },
    [destroyHls, fetchMeta, isOnline, stop, volume],
  );

  const togglePlay = useCallback(() => {
    if (playState === 'playing' || playState === 'loading') {
      stop();
    } else {
      playStation(currentStation);
    }
  }, [currentStation, playState, playStation, stop]);

  const stepStation = useCallback(
    (delta: 1 | -1) => {
      const idx = VERIFIED_RADIO_STATIONS.findIndex((s) => s.id === stationId);
      const nextIdx = (idx + delta + VERIFIED_RADIO_STATIONS.length) % VERIFIED_RADIO_STATIONS.length;
      const next = VERIFIED_RADIO_STATIONS[nextIdx];
      if (playState === 'playing' || playState === 'loading') {
        playStation(next);
      } else {
        setStationId(next.id);
        persistSet(STORAGE_RADIO_LAST_STATION, next.id);
        setLiveMeta(null);
        setErrorMessageAr(null);
        setErrorMessageEn(null);
      }
    },
    [playState, playStation, stationId],
  );

  // Stop gracefully when device goes offline
  useEffect(() => {
    if (!isOnline && (playState === 'playing' || playState === 'loading')) {
      stop();
      setPlayState('offline');
      setErrorMessageAr('انقطع الاتصال بالإنترنت — توقف راديو الإنترنت مؤقتاً.');
      setErrorMessageEn('Connection lost — Internet Radio paused.');
    }
  }, [isOnline, playState, stop]);

  // Refresh ICY metadata periodically while playing
  useEffect(() => {
    if (playState !== 'playing' || !currentStation.supportsIcy || !isOnline) return;
    const id = window.setInterval(() => fetchMeta(currentStation), 25000);
    return () => window.clearInterval(id);
  }, [currentStation, fetchMeta, isOnline, playState]);

  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      destroyHls();
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.removeAttribute('src');
        audioRef.current = null;
      }
    };
  }, [destroyHls]);

  return {
    stations: VERIFIED_RADIO_STATIONS,
    currentStation,
    playState,
    errorMessageAr,
    errorMessageEn,
    liveMeta,
    favoriteIds,
    volume,
    setVolume,
    toggleFavorite,
    playStation,
    togglePlay,
    stop,
    stepStation,
  };
}
