import React, { useEffect, useRef } from 'react';
import {
  AlertTriangle,
  CameraOff,
  ExternalLink,
  FlipHorizontal2,
  Maximize2,
  Minimize2,
  RefreshCw,
  Settings2,
  ShieldAlert,
  Video,
  X,
} from 'lucide-react';
import type { Language, RearCameraDisplayMode, RearCameraSettings } from '../../types/driveos';
import type { UseRearCameraResult } from '../../hooks/useRearCamera';
import {
  REAR_CAMERA_STATUS_LABELS,
  UNSUPPORTED_CONTINUOUS_MESSAGE_AR,
  UNSUPPORTED_CONTINUOUS_MESSAGE_EN,
} from '../../utils/rearCameraEngine';

interface RearCameraOverlayProps {
  language: Language;
  settings: RearCameraSettings;
  camera: UseRearCameraResult;
  onUpdateSettings: (patch: Partial<RearCameraSettings>) => void;
  onOpenSettings: () => void;
}

const TONE_CLASSES: Record<
  'emerald' | 'amber' | 'slate' | 'sky' | 'rose',
  { badge: string; border: string; icon: string }
> = {
  emerald: {
    badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/35',
    border: 'border-emerald-400/30',
    icon: 'text-emerald-300',
  },
  amber: {
    badge: 'bg-amber-500/15 text-amber-200 border-amber-400/35',
    border: 'border-amber-400/35',
    icon: 'text-amber-300',
  },
  sky: {
    badge: 'bg-sky-500/15 text-sky-200 border-sky-400/35',
    border: 'border-sky-400/35',
    icon: 'text-sky-300',
  },
  rose: {
    badge: 'bg-rose-500/15 text-rose-200 border-rose-400/35',
    border: 'border-rose-400/35',
    icon: 'text-rose-300',
  },
  slate: {
    badge: 'bg-white/10 text-zinc-200 border-white/20',
    border: 'border-white/15',
    icon: 'text-zinc-300',
  },
};

export const RearCameraOverlay: React.FC<RearCameraOverlayProps> = ({
  language,
  settings,
  camera,
  onUpdateSettings,
  onOpenSettings,
}) => {
  const isAr = language === 'ar';
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const { report, stream, isScanning, isStarting, effectiveDisplay } = camera;

  // Bind ONLY real MediaStream tracks to <video>. Never simulate or display fake frames.
  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (effectiveDisplay.shouldMountVideo && stream) {
      if (el.srcObject !== stream) {
        el.srcObject = stream;
      }
      void el.play().catch(() => {
        // Ignore autoplay rejection; user can click start explicitly
      });
    } else if (el.srcObject) {
      el.srcObject = null;
    }
  }, [effectiveDisplay.shouldMountVideo, stream]);

  if (settings.displayMode === 'hidden') return null;

  const isFullscreen = settings.displayMode === 'fullscreen';
  const status = report?.status ?? 'no_video_source';
  const meta = REAR_CAMERA_STATUS_LABELS[status];
  const tone = TONE_CLASSES[meta.tone];

  const setMode = (displayMode: RearCameraDisplayMode) => {
    onUpdateSettings({
      displayMode,
      enabled: displayMode === 'hidden' ? settings.enabled : true,
    });
  };

  const handleClose = () => {
    camera.stopStream('user');
    onUpdateSettings({ displayMode: 'hidden' });
  };

  const containerClasses = isFullscreen
    ? 'fixed inset-0 z-[70] flex flex-col bg-[#04060A]/96 backdrop-blur-xl'
    : `fixed bottom-4 ${isAr ? 'left-4 sm:left-5' : 'right-4 sm:right-5'} z-[60] w-[min(92vw,380px)] rounded-2xl border ${tone.border} bg-[#070B12]/94 shadow-[0_24px_60px_rgba(0,0,0,0.72)] backdrop-blur-xl overflow-hidden`;

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      data-testid="rear-camera-overlay"
      data-display-mode={settings.displayMode}
      className={containerClasses}
      role="region"
      aria-label={isAr ? 'الكاميرا الخلفية المستمرة' : 'Always On Rear Camera'}
    >
      {/* Header Bar */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-black/50 px-3.5 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/5">
            {effectiveDisplay.reversePriorityActive ? (
              <ShieldAlert className="h-4 w-4 text-amber-300" />
            ) : effectiveDisplay.shouldMountVideo ? (
              <Video className="h-4 w-4 text-emerald-300" />
            ) : (
              <CameraOff className={`h-4 w-4 ${tone.icon}`} />
            )}
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-white">
              {isAr ? 'الكاميرا الخلفية المستمرة' : 'Always On Rear Camera'}
            </p>
            <div className="flex items-center gap-1.5">
              {effectiveDisplay.shouldMountVideo && (
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
              )}
              <span className="truncate text-[10px] text-zinc-400">
                {effectiveDisplay.reversePriorityActive
                  ? isAr
                    ? 'أولوية وضع الرجوع (R)'
                    : 'Reverse (R) priority'
                  : effectiveDisplay.shouldMountVideo
                    ? isAr
                      ? 'بث حقيقي مباشر'
                      : 'Live hardware feed'
                    : isAr
                      ? meta.ar
                      : meta.en}
              </span>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {effectiveDisplay.shouldMountVideo && (
            <button
              type="button"
              onClick={() => onUpdateSettings({ mirrorHorizontal: !settings.mirrorHorizontal })}
              title={isAr ? 'عكس الصورة أفقياً' : 'Mirror horizontally'}
              className={`rounded-lg border px-2 py-1.5 text-xs transition ${
                settings.mirrorHorizontal
                  ? 'border-sky-400/40 bg-sky-500/20 text-sky-200'
                  : 'border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10'
              }`}
            >
              <FlipHorizontal2 className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setMode(isFullscreen ? 'mini' : 'fullscreen')}
            title={
              isFullscreen
                ? isAr
                  ? 'عرض مصغر'
                  : 'Minimized view'
                : isAr
                  ? 'عرض كامل'
                  : 'Fullscreen view'
            }
            className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-zinc-200 transition hover:bg-white/10"
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            title={isAr ? 'إعدادات الكاميرا' : 'Camera settings'}
            className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-zinc-200 transition hover:bg-white/10"
          >
            <Settings2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleClose}
            title={isAr ? 'إخفاء الكاميرا' : 'Hide camera'}
            className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-zinc-200 transition hover:border-rose-400/40 hover:bg-rose-500/20 hover:text-rose-200"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Body */}
      <div
        className={`relative flex-1 ${isFullscreen ? 'min-h-0' : 'min-h-[210px]'} flex flex-col justify-center bg-[#030509]`}
      >
        {/* 1) Reverse Gear (R) Safety Priority State */}
        {effectiveDisplay.reversePriorityActive ? (
          <div className="flex flex-col items-center justify-center gap-3 p-6 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-400/40 bg-amber-500/15">
              <ShieldAlert className="h-6 w-6 text-amber-300" />
            </div>
            <h3 className="text-sm font-bold text-amber-200">
              {isAr
                ? 'تم إعطاء الأولوية لكاميرا الرجوع الأصلية (R)'
                : 'Factory Reverse Camera (R) Priority Active'}
            </h3>
            <p className="max-w-md text-xs leading-relaxed text-zinc-300">
              {isAr
                ? 'تم إيقاف بث DRIVE OS مؤقتًا حتى لا يتعارض مع نظام كاميرا الرجوع الأصلي في سيارتك. سيعود تلقائيًا عند الخروج من وضع R.'
                : 'DRIVE OS paused its preview to avoid interfering with your factory reverse system.'}
            </p>
          </div>
        ) : effectiveDisplay.shouldMountVideo ? (
          /* 2) Genuine Live Video Stream Only */
          <div className="relative h-full w-full flex-1 bg-black">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className={`h-full w-full object-contain ${settings.mirrorHorizontal ? '-scale-x-100' : ''}`}
            />
            {settings.showGuideLines && (
              <svg
                className="pointer-events-none absolute inset-0 h-full w-full opacity-55"
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <line x1="20" y1="98" x2="36" y2="55" stroke="#ef4444" strokeWidth="0.6" />
                <line x1="80" y1="98" x2="64" y2="55" stroke="#ef4444" strokeWidth="0.6" />
                <line x1="25" y1="84" x2="75" y2="84" stroke="#f59e0b" strokeWidth="0.4" />
                <line x1="31" y1="70" x2="69" y2="70" stroke="#22c55e" strokeWidth="0.4" />
              </svg>
            )}
            <div className="pointer-events-none absolute bottom-2.5 inset-x-3 flex items-center justify-between text-[10px]">
              <span className="rounded-md border border-emerald-400/35 bg-black/70 px-2 py-0.5 text-emerald-300 backdrop-blur">
                {isAr ? 'بث حقيقي متصل' : 'Real feed connected'}
              </span>
              {settings.showGuideLines && (
                <span className="rounded-md border border-white/15 bg-black/70 px-2 py-0.5 text-zinc-300 backdrop-blur">
                  {isAr ? 'خطوط إرشادية تقريبية فقط' : 'Advisory guides only'}
                </span>
              )}
            </div>
          </div>
        ) : (
          /* 3) Honest Status Card — ZERO fake camera / static image */
          <div className="flex flex-col items-center justify-center gap-3 p-5 text-center">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${tone.badge}`}
            >
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              {isAr ? meta.ar : meta.en}
            </span>

            <p className="max-w-md text-xs leading-relaxed text-zinc-100">
              {effectiveDisplay.showDisconnectedNotice
                ? isAr
                  ? effectiveDisplay.noticeAr
                  : effectiveDisplay.noticeEn
                : report?.fallbackMessageAr
                  ? isAr
                    ? report.fallbackMessageAr
                    : report.fallbackMessageEn
                  : isAr
                    ? UNSUPPORTED_CONTINUOUS_MESSAGE_AR
                    : UNSUPPORTED_CONTINUOUS_MESSAGE_EN}
            </p>

            {report?.canAttemptStream && !effectiveDisplay.reversePriorityActive ? (
              <button
                type="button"
                disabled={isStarting}
                onClick={() => void camera.startStream(settings.selectedDeviceId)}
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/20 px-4 py-2 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/30 disabled:opacity-50"
              >
                <Video className="h-3.5 w-3.5" />
                {isStarting
                  ? isAr
                    ? 'جاري تشغيل الكاميرا...'
                    : 'Starting camera...'
                  : isAr
                    ? 'تشغيل البث المباشر'
                    : 'Start Live Feed'}
              </button>
            ) : (
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={isScanning}
                  onClick={() => void camera.scanCapabilities()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-[11px] font-semibold text-white transition hover:bg-white/15 disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isScanning ? 'animate-spin' : ''}`} />
                  {isAr ? 'إعادة فحص الكاميرا' : 'Rescan Camera'}
                </button>
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/30 bg-sky-500/15 px-3.5 py-2 text-[11px] font-semibold text-sky-200 transition hover:bg-sky-500/25"
                >
                  <Settings2 className="h-3.5 w-3.5" />
                  {isAr ? 'إعدادات التوافق' : 'Compatibility'}
                </button>
                {report?.nativeCameraPackage && (
                  <button
                    type="button"
                    onClick={() => camera.launchNativeCameraApp()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/30 bg-amber-500/15 px-3.5 py-2 text-[11px] font-semibold text-amber-200 transition hover:bg-amber-500/25"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    {isAr ? 'فتح تطبيق الكاميرا الأصلي' : 'Open OEM Camera'}
                  </button>
                )}
              </div>
            )}

            {camera.lastError && (
              <p className="max-w-sm rounded-lg border border-rose-400/25 bg-rose-500/10 px-3 py-1.5 text-[11px] text-rose-200">
                {camera.lastError}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Footer Quick Controls in Fullscreen */}
      {isFullscreen && (
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-black/75 px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setMode('mini')}
              className="rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-white/15"
            >
              {isAr ? 'تصغير داخل الشاشة' : 'Minimize to Dock'}
            </button>
            <button
              type="button"
              onClick={() => onUpdateSettings({ showGuideLines: !settings.showGuideLines })}
              className={`rounded-xl border px-3.5 py-2 text-xs font-medium transition ${
                settings.showGuideLines
                  ? 'border-amber-400/40 bg-amber-500/20 text-amber-200'
                  : 'border-white/15 bg-white/5 text-zinc-300 hover:bg-white/10'
              }`}
            >
              {isAr ? 'خطوط إرشادية تقريبية' : 'Advisory Guide Lines'}
            </button>
            <button
              type="button"
              disabled={isScanning}
              onClick={() => void camera.scanCapabilities()}
              className="rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-medium text-zinc-200 transition hover:bg-white/10 disabled:opacity-50"
            >
              {isAr ? 'إعادة فحص الكاميرا' : 'Rescan'}
            </button>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="rounded-xl border border-rose-400/35 bg-rose-500/20 px-4 py-2 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/30"
          >
            {isAr ? 'إخفاء الكاميرا' : 'Hide Camera'}
          </button>
        </div>
      )}
    </div>
  );
};
