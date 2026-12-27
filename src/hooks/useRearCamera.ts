import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { RearCameraSettings } from '../types/driveos';
import {
  type NativeRearCameraBridge,
  type RearCameraCapabilityReport,
  type WebVideoDeviceInput,
  classifyRearCameraSupport,
  detectEnvironmentFromUA,
  parseNativeProbeResult,
  resolveEffectiveDisplayState,
  selectPreferredRearDevice,
} from '../utils/rearCameraEngine';

declare global {
  interface Window {
    DriveOsNative?: NativeRearCameraBridge & Record<string, unknown>;
  }
}

export interface UseRearCameraOptions {
  settings: RearCameraSettings;
  onUpdateSettings: (patch: Partial<RearCameraSettings>) => void;
  /** True when user is on cockpit or camera settings so we don't spin up camera on marketing home unnecessarily */
  activeSurface: 'cockpit' | 'camera_settings' | 'other';
}

export interface UseRearCameraResult {
  report: RearCameraCapabilityReport | null;
  stream: MediaStream | null;
  isScanning: boolean;
  isStarting: boolean;
  streamActive: boolean;
  streamDisconnected: boolean;
  reverseGearActive: boolean;
  lastError: string | null;
  scanCapabilities: () => Promise<RearCameraCapabilityReport>;
  startStream: (overrideDeviceId?: string | null) => Promise<boolean>;
  stopStream: (reason?: 'user' | 'reverse' | 'disconnect' | 'unmount') => void;
  launchNativeCameraApp: () => boolean;
  effectiveDisplay: ReturnType<typeof resolveEffectiveDisplayState>;
}

function getNativeBridge(): NativeRearCameraBridge | null {
  if (typeof window === 'undefined') return null;
  return window.DriveOsNative ?? null;
}

export function useRearCamera({
  settings,
  onUpdateSettings,
  activeSurface,
}: UseRearCameraOptions): UseRearCameraResult {
  const [report, setReport] = useState<RearCameraCapabilityReport | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [streamDisconnected, setStreamDisconnected] = useState(false);
  const [reverseGearActive, setReverseGearActive] = useState(false);
  const [permissionState, setPermissionState] = useState<'unknown' | 'granted' | 'denied'>(
    'unknown'
  );
  const [lastError, setLastError] = useState<string | null>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const autoStartAttemptedRef = useRef(false);

  const stopStream = useCallback(
    (reason: 'user' | 'reverse' | 'disconnect' | 'unmount' = 'user') => {
      const current = streamRef.current;
      if (current) {
        for (const track of current.getTracks()) {
          try {
            track.onended = null;
            track.stop();
          } catch {
            // Safe teardown
          }
        }
        streamRef.current = null;
      }
      setStream(null);
      if (reason === 'disconnect') {
        setStreamDisconnected(true);
      } else if (reason === 'user') {
        setStreamDisconnected(false);
      }
    },
    []
  );

  const scanCapabilities = useCallback(async (): Promise<RearCameraCapabilityReport> => {
    setIsScanning(true);
    try {
      const bridge = getNativeBridge();
      const hasNativeBridge = Boolean(
        bridge &&
          (typeof bridge.getRearCameraCapabilities === 'function' ||
            typeof bridge.discoverRearCameras === 'function')
      );

      let nativeProbe = null;
      if (bridge && typeof bridge.getRearCameraCapabilities === 'function') {
        try {
          nativeProbe = parseNativeProbeResult(bridge.getRearCameraCapabilities());
        } catch {
          nativeProbe = null;
        }
      }

      if (bridge && typeof bridge.discoverRearCameras === 'function') {
        try {
          const extra = bridge.discoverRearCameras();
          const parsedExtra = typeof extra === 'string' ? JSON.parse(extra) : extra;
          if (Array.isArray(parsedExtra)) {
            nativeProbe = {
              ...(nativeProbe ?? { available: true }),
              available: true,
              sources: parsedExtra,
            };
          }
        } catch {
          // Ignore malformed native payload
        }
      }

      if (bridge && typeof bridge.isReverseGearActive === 'function') {
        try {
          const isRev = Boolean(bridge.isReverseGearActive());
          setReverseGearActive(isRev);
          if (nativeProbe) {
            nativeProbe = { ...nativeProbe, reverseGearActive: isRev };
          }
        } catch {
          // Ignore bridge read failure
        }
      }

      const hasMediaDevicesApi =
        typeof navigator !== 'undefined' &&
        Boolean(navigator.mediaDevices) &&
        typeof navigator.mediaDevices.enumerateDevices === 'function';

      const env = detectEnvironmentFromUA(
        typeof navigator !== 'undefined' ? navigator.userAgent : '',
        typeof window !== 'undefined' ? Boolean(window.isSecureContext) : false,
        hasMediaDevicesApi,
        hasNativeBridge
      );

      let webVideoDevices: WebVideoDeviceInput[] = [];
      if (hasMediaDevicesApi) {
        try {
          const allDevices = await navigator.mediaDevices.enumerateDevices();
          webVideoDevices = allDevices
            .filter((d) => d.kind === 'videoinput')
            .map((d) => ({ deviceId: d.deviceId, label: d.label }));
        } catch {
          webVideoDevices = [];
        }
      }

      const nextReport = classifyRearCameraSupport({
        env,
        nativeProbe,
        webVideoDevices,
        permissionState,
        streamActive: Boolean(streamRef.current),
        streamDisconnected,
      });

      setReport(nextReport);
      setLastError(null);
      return nextReport;
    } finally {
      setIsScanning(false);
    }
  }, [permissionState, streamDisconnected]);

  const startStream = useCallback(
    async (overrideDeviceId?: string | null): Promise<boolean> => {
      if (settings.respectReverseGear && reverseGearActive) {
        stopStream('reverse');
        return false;
      }

      setIsStarting(true);
      setLastError(null);
      setStreamDisconnected(false);

      try {
        const latestReport = await scanCapabilities();
        if (!latestReport.canAttemptStream) {
          stopStream('user');
          return false;
        }

        if (
          typeof navigator === 'undefined' ||
          !navigator.mediaDevices ||
          typeof navigator.mediaDevices.getUserMedia !== 'function'
        ) {
          stopStream('user');
          setLastError('واجهة بث الفيديو غير متاحة على هذا الجهاز.');
          return false;
        }

        const preferredId = overrideDeviceId ?? settings.selectedDeviceId;
        const chosen = selectPreferredRearDevice(latestReport.sources, preferredId);

        const videoConstraints: MediaTrackConstraints = chosen && chosen.id && chosen.origin === 'web'
          ? {
              deviceId: { ideal: chosen.id },
              width: { ideal: 1280 },
              height: { ideal: 720 },
              frameRate: { ideal: 30, max: 30 },
            }
          : {
              facingMode: { ideal: 'environment' },
              width: { ideal: 1280 },
              height: { ideal: 720 },
              frameRate: { ideal: 30, max: 30 },
            };

        const mediaStream = await navigator.mediaDevices.getUserMedia({
          video: videoConstraints,
          audio: false,
        });

        // Stop any previous stream before attaching the new one
        stopStream('user');

        const tracks = mediaStream.getVideoTracks();
        if (tracks.length === 0) {
          for (const t of mediaStream.getTracks()) t.stop();
          setStreamDisconnected(true);
          return false;
        }

        // Watch for runtime disconnects (cable unplug / OEM takeover / camera lost)
        for (const track of tracks) {
          track.onended = () => {
            if (streamRef.current === mediaStream) {
              stopStream('disconnect');
              void scanCapabilities();
            }
          };
        }

        streamRef.current = mediaStream;
        setStream(mediaStream);
        setPermissionState('granted');
        setStreamDisconnected(false);

        // Re-scan once permission is granted so real device labels appear
        void scanCapabilities();
        return true;
      } catch (err) {
        stopStream('user');
        const domErr = err as DOMException | undefined;
        if (domErr?.name === 'NotAllowedError' || domErr?.name === 'PermissionDeniedError') {
          setPermissionState('denied');
          setLastError('تم رفض إذن الكاميرا من المتصفح أو نظام الشاشة.');
        } else if (domErr?.name === 'NotFoundError' || domErr?.name === 'DevicesNotFoundError') {
          setLastError('لم يتم العثور على مصدر فيديو متصل.');
        } else if (domErr?.name === 'NotReadableError' || domErr?.name === 'TrackStartError') {
          setLastError('مصدر الفيديو مستخدم حاليًا بواسطة تطبيق آخر أو نظام الرجوع.');
        } else {
          setLastError('تعذر بدء بث الكاميرا الحقيقي على هذا الجهاز.');
        }
        await scanCapabilities();
        return false;
      } finally {
        setIsStarting(false);
      }
    },
    [reverseGearActive, scanCapabilities, settings.respectReverseGear, settings.selectedDeviceId, stopStream]
  );

  const launchNativeCameraApp = useCallback((): boolean => {
    const bridge = getNativeBridge();
    if (bridge && typeof bridge.launchNativeCameraApp === 'function') {
      try {
        return Boolean(bridge.launchNativeCameraApp(report?.nativeCameraPackage ?? undefined));
      } catch {
        return false;
      }
    }
    return false;
  }, [report?.nativeCameraPackage]);

  // Initial scan on camera settings or when rear camera is enabled on cockpit
  useEffect(() => {
    if (activeSurface === 'camera_settings' || settings.enabled || settings.displayMode !== 'hidden') {
      void scanCapabilities();
    }
  }, [activeSurface, settings.enabled, settings.displayMode, scanCapabilities]);

  // Listen to hardware hot-plug / unplug events
  useEffect(() => {
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.addEventListener !== 'function'
    ) {
      return;
    }

    const handleDeviceChange = () => {
      void scanCapabilities().then((latest) => {
        if (streamRef.current && latest.sources.length === 0) {
          stopStream('disconnect');
        }
      });
    };

    navigator.mediaDevices.addEventListener('devicechange', handleDeviceChange);
    return () => {
      navigator.mediaDevices.removeEventListener('devicechange', handleDeviceChange);
    };
  }, [scanCapabilities, stopStream]);

  // Poll native Reverse gear (R) status ONLY when native bridge actually exposes it
  useEffect(() => {
    const bridge = getNativeBridge();
    if (!bridge || typeof bridge.isReverseGearActive !== 'function') return;

    const timer = window.setInterval(() => {
      try {
        const active = Boolean(bridge.isReverseGearActive?.());
        setReverseGearActive(active);
        if (active && settings.respectReverseGear && streamRef.current) {
          stopStream('reverse');
        }
      } catch {
        // Ignore bridge errors
      }
    }, 350);

    return () => window.clearInterval(timer);
  }, [settings.respectReverseGear, stopStream]);

  // If user hides camera or activates reverse priority, release the stream immediately
  useEffect(() => {
    if (settings.displayMode === 'hidden' && streamRef.current) {
      stopStream('user');
    } else if (settings.respectReverseGear && reverseGearActive && streamRef.current) {
      stopStream('reverse');
    }
  }, [settings.displayMode, settings.respectReverseGear, reverseGearActive, stopStream]);

  // Optional auto-start on app restart/cockpit entry (only when user explicitly enabled autoStart)
  useEffect(() => {
    if (
      autoStartAttemptedRef.current ||
      !settings.enabled ||
      !settings.autoStart ||
      settings.displayMode === 'hidden' ||
      activeSurface !== 'cockpit' ||
      !report
    ) {
      return;
    }

    autoStartAttemptedRef.current = true;
    if (report.canAttemptStream && !(settings.respectReverseGear && reverseGearActive)) {
      void startStream(settings.selectedDeviceId);
    }
  }, [
    activeSurface,
    report,
    reverseGearActive,
    settings.autoStart,
    settings.displayMode,
    settings.enabled,
    settings.respectReverseGear,
    settings.selectedDeviceId,
    startStream,
  ]);

  // Clean up tracks on full unmount
  useEffect(() => {
    return () => {
      stopStream('unmount');
    };
  }, [stopStream]);

  const effectiveDisplay = useMemo(
    () =>
      resolveEffectiveDisplayState({
        settings,
        supportStatus: report?.status ?? 'no_video_source',
        reverseGearActive,
        streamActive: Boolean(stream),
        streamDisconnected,
      }),
    [report?.status, reverseGearActive, settings, stream, streamDisconnected]
  );

  // Suppress unused warning while keeping API ready for future native toggle helpers
  void onUpdateSettings;

  return {
    report,
    stream,
    isScanning,
    isStarting,
    streamActive: Boolean(stream),
    streamDisconnected,
    reverseGearActive,
    lastError,
    scanCapabilities,
    startStream,
    stopStream,
    launchNativeCameraApp,
    effectiveDisplay,
  };
}
