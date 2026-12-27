import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  CameraOff,
  CheckCircle2,
  Cpu,
  ExternalLink,
  EyeOff,
  FlipHorizontal2,
  Info,
  Maximize2,
  Minimize2,
  RefreshCw,
  ShieldCheck,
  Video,
} from 'lucide-react';
import type { Language, RearCameraDisplayMode, RearCameraSettings } from '../../types/driveos';
import type { UseRearCameraResult } from '../../hooks/useRearCamera';
import {
  REAR_CAMERA_STATUS_LABELS,
  UNSUPPORTED_CONTINUOUS_MESSAGE_AR,
  UNSUPPORTED_CONTINUOUS_MESSAGE_EN,
} from '../../utils/rearCameraEngine';

interface RearCameraSettingsViewProps {
  language: Language;
  settings: RearCameraSettings;
  camera: UseRearCameraResult;
  onUpdateSettings: (patch: Partial<RearCameraSettings>) => void;
  /** Optional back handler when rendered as a standalone page */
  onBack?: () => void;
  /** Compact mode when embedded inside SettingsView tab */
  embedded?: boolean;
}

const STATUS_STYLE: Record<
  'emerald' | 'amber' | 'slate' | 'sky' | 'rose',
  { pill: string; card: string; icon: string }
> = {
  emerald: {
    pill: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/35',
    card: 'border-emerald-400/30 bg-emerald-500/5',
    icon: 'text-emerald-300',
  },
  amber: {
    pill: 'bg-amber-500/15 text-amber-200 border-amber-400/35',
    card: 'border-amber-400/30 bg-amber-500/5',
    icon: 'text-amber-300',
  },
  sky: {
    pill: 'bg-sky-500/15 text-sky-200 border-sky-400/35',
    card: 'border-sky-400/30 bg-sky-500/5',
    icon: 'text-sky-300',
  },
  rose: {
    pill: 'bg-rose-500/15 text-rose-200 border-rose-400/35',
    card: 'border-rose-400/30 bg-rose-500/5',
    icon: 'text-rose-300',
  },
  slate: {
    pill: 'bg-white/10 text-zinc-200 border-white/20',
    card: 'border-white/15 bg-white/[0.03]',
    icon: 'text-zinc-300',
  },
};

export const RearCameraSettingsView: React.FC<RearCameraSettingsViewProps> = ({
  language,
  settings,
  camera,
  onUpdateSettings,
  onBack,
  embedded = false,
}) => {
  const isAr = language === 'ar';
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const [checkTimestamp, setCheckTimestamp] = useState<string | null>(null);

  const { report, stream, isScanning, isStarting, streamActive, reverseGearActive } = camera;
  const status = report?.status ?? 'no_video_source';
  const statusMeta = REAR_CAMERA_STATUS_LABELS[status];
  const tone = STATUS_STYLE[statusMeta.tone];

  useEffect(() => {
    const el = previewVideoRef.current;
    if (!el) return;
    if (streamActive && stream && !(settings.respectReverseGear && reverseGearActive)) {
      if (el.srcObject !== stream) {
        el.srcObject = stream;
      }
      void el.play().catch(() => {
        // Ignore browser autoplay rejection
      });
    } else if (el.srcObject) {
      el.srcObject = null;
    }
  }, [reverseGearActive, settings.respectReverseGear, stream, streamActive]);

  const handleRunCompatibilityCheck = async () => {
    const res = await camera.scanCapabilities();
    setCheckTimestamp(res.scannedAt);
  };

  const handleDisplayMode = async (mode: RearCameraDisplayMode) => {
    if (mode === 'hidden') {
      camera.stopStream('user');
      onUpdateSettings({ displayMode: 'hidden' });
      return;
    }
    onUpdateSettings({ enabled: true, displayMode: mode });
    if (report?.canAttemptStream && !streamActive) {
      await camera.startStream(settings.selectedDeviceId);
    }
  };

  const matrixBadge = (state: 'detected' | 'available_via_adapter' | 'reverse_only' | 'not_detected') => {
    switch (state) {
      case 'detected':
        return {
          cls: 'border-emerald-400/35 bg-emerald-500/15 text-emerald-300',
          label: isAr ? 'متوفر' : 'Detected',
        };
      case 'reverse_only':
        return {
          cls: 'border-amber-400/35 bg-amber-500/15 text-amber-200',
          label: isAr ? 'رجوع فقط R' : 'Reverse R only',
        };
      case 'available_via_adapter':
        return {
          cls: 'border-sky-400/35 bg-sky-500/15 text-sky-200',
          label: isAr ? 'بمحول خارجي' : 'Adapter path',
        };
      default:
        return {
          cls: 'border-white/15 bg-white/5 text-zinc-400',
          label: isAr ? 'غير مكتشف' : 'Not detected',
        };
    }
  };

  const platformLabel = (platform?: string, androidVersion?: string | null) => {
    if (platform === 'android') {
      return androidVersion ? `Android ${androidVersion}` : 'Android';
    }
    if (platform === 'ios') return 'iOS';
    if (platform === 'desktop') return isAr ? 'كمبيوتر مكتبي' : 'Desktop Browser';
    return isAr ? 'غير محدد' : 'Unknown';
  };

  const allStatuses: Array<{
    id: keyof typeof REAR_CAMERA_STATUS_LABELS;
    ar: string;
    en: string;
  }> = [
    { id: 'supported_active', ar: 'مدعومة وتعمل', en: 'Supported & Active' },
    {
      id: 'detected_reverse_only',
      ar: 'الكاميرا مكتشفة ولكن لا يمكن تشغيلها باستمرار',
      en: 'Detected (Reverse R only)',
    },
    { id: 'no_video_source', ar: 'لم يتم العثور على مصدر فيديو', en: 'No video source detected' },
    { id: 'needs_adapter', ar: 'تحتاج إلى وحدة أو واجهة متوافقة', en: 'Requires compatible adapter' },
    { id: 'unsupported', ar: 'غير مدعومة على هذه الشاشة', en: 'Unsupported on this display' },
  ];

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      data-testid="rear-camera-settings"
      className={embedded ? 'space-y-6' : 'mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6'}
    >
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          {onBack && !embedded && (
            <button
              type="button"
              onClick={onBack}
              className="mb-2 inline-flex items-center gap-1.5 text-xs text-zinc-400 transition hover:text-white"
            >
              <ArrowRight className={`h-3.5 w-3.5 ${isAr ? '' : 'rotate-180'}`} />
              {isAr ? 'العودة إلى لوحة القيادة' : 'Back to Cockpit'}
            </button>
          )}
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-sky-400/30 bg-sky-500/15">
              <Camera className="h-5 w-5 text-sky-300" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white sm:text-2xl">
                {isAr ? 'الكاميرا الخلفية المستمرة' : 'Always On Rear Camera'}
              </h1>
              <p className="text-xs text-zinc-400">
                {isAr
                  ? 'فحص تلقائي حقيقي لإمكانيات الشاشة ومصادر الفيديو بدون أي كاميرا وهمية'
                  : 'Automatic hardware capability detection with zero fake video feeds'}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isScanning}
            onClick={() => void handleRunCompatibilityCheck()}
            data-testid="btn-check-compatibility"
            className="inline-flex items-center gap-2 rounded-xl border border-sky-400/35 bg-sky-500/20 px-4 py-2.5 text-xs font-semibold text-sky-100 transition hover:bg-sky-500/30 disabled:opacity-50"
          >
            <ShieldCheck className="h-4 w-4" />
            {isAr ? 'فحص التوافق' : 'Check Compatibility'}
          </button>
          <button
            type="button"
            disabled={isScanning}
            onClick={() => void camera.scanCapabilities()}
            data-testid="btn-rescan-camera"
            className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-white/15 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${isScanning ? 'animate-spin' : ''}`} />
            {isAr ? 'إعادة فحص الكاميرا' : 'Rescan Camera'}
          </button>
        </div>
      </div>

      {/* Primary Status Card */}
      <section className={`rounded-2xl border p-5 sm:p-6 ${tone.card}`}>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 flex-1 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span
                data-testid="rear-camera-status-badge"
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${tone.pill}`}
              >
                {status === 'supported_active' ? (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                ) : (
                  <AlertTriangle className="h-3.5 w-3.5" />
                )}
                {isAr ? statusMeta.ar : statusMeta.en}
              </span>
              {reverseGearActive && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/20 px-3 py-1 text-xs font-semibold text-amber-200">
                  {isAr ? 'وضع الرجوع R نشط الآن' : 'Reverse gear R active'}
                </span>
              )}
              {checkTimestamp && (
                <span className="text-[11px] text-zinc-400">
                  {isAr ? 'آخر فحص:' : 'Last scan:'}{' '}
                  {new Date(checkTimestamp).toLocaleTimeString(isAr ? 'ar-SA' : 'en-US')}
                </span>
              )}
            </div>

            <h2 className="text-base font-bold text-white">
              {isAr
                ? report?.headlineAr || 'جاري فحص إمكانيات الشاشة...'
                : report?.headlineEn || 'Scanning display capabilities...'}
            </h2>

            {/* Exact requested Arabic fallback message whenever unsupported */}
            {status !== 'supported_active' && (
              <div
                data-testid="rear-camera-fallback-message"
                className="w-full rounded-xl border border-amber-400/30 bg-black/45 p-4 text-sm font-medium leading-relaxed text-amber-100"
              >
                {isAr
                  ? report?.fallbackMessageAr || UNSUPPORTED_CONTINUOUS_MESSAGE_AR
                  : report?.fallbackMessageEn || UNSUPPORTED_CONTINUOUS_MESSAGE_EN}
              </div>
            )}

            <p className="text-xs leading-relaxed text-zinc-300">
              {isAr ? report?.detailAr : report?.detailEn}
            </p>

            {report?.adapterGuidanceAr && (
              <div className="flex w-full items-start gap-2.5 rounded-xl border border-sky-400/25 bg-sky-500/10 p-3.5 text-xs leading-relaxed text-sky-100">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-300" />
                <span>{isAr ? report.adapterGuidanceAr : report.adapterGuidanceEn}</span>
              </div>
            )}

            {camera.lastError && (
              <div className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
                {camera.lastError}
              </div>
            )}
          </div>

          {(report?.canAttemptStream || report?.nativeCameraPackage) && (
            <div className="flex shrink-0 flex-col gap-2 lg:w-56">
              {report?.canAttemptStream ? (
                streamActive ? (
                  <button
                    type="button"
                    onClick={() => camera.stopStream('user')}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-rose-400/35 bg-rose-500/20 px-4 py-2.5 text-xs font-semibold text-rose-100 transition hover:bg-rose-500/30"
                  >
                    <CameraOff className="h-4 w-4" />
                    {isAr ? 'إيقاف البث' : 'Stop Stream'}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={isStarting}
                    onClick={() => void camera.startStream(settings.selectedDeviceId)}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/20 px-4 py-2.5 text-xs font-semibold text-emerald-100 transition hover:bg-emerald-500/30 disabled:opacity-50"
                  >
                    <Video className="h-4 w-4" />
                    {isStarting
                      ? isAr
                        ? 'جاري الاتصال...'
                        : 'Connecting...'
                      : isAr
                        ? 'تشغيل البث الحقيقي'
                        : 'Start Real Feed'}
                  </button>
                )
              ) : null}

              {report?.nativeCameraPackage && (
                <button
                  type="button"
                  onClick={() => camera.launchNativeCameraApp()}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-400/35 bg-amber-500/15 px-4 py-2.5 text-xs font-semibold text-amber-100 transition hover:bg-amber-500/25"
                >
                  <ExternalLink className="h-4 w-4" />
                  {isAr ? 'فتح تطبيق الكاميرا الأصلي' : 'Open OEM Camera App'}
                </button>
              )}
            </div>
          )}
        </div>

        {/* All 5 Status Legend */}
        <div className="mt-5 flex flex-wrap gap-2 border-t border-white/10 pt-4">
          {allStatuses.map((s) => {
            const active = s.id === status;
            return (
              <span
                key={s.id}
                className={`rounded-lg border px-2.5 py-1 text-[11px] transition ${
                  active
                    ? `${STATUS_STYLE[REAR_CAMERA_STATUS_LABELS[s.id].tone].pill} font-semibold`
                    : 'border-white/10 bg-black/25 text-zinc-500'
                }`}
              >
                {isAr ? s.ar : s.en}
              </span>
            );
          })}
        </div>
      </section>

      {/* Main Grid: Controls + Preview */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Controls Panel */}
        <section className="space-y-4 rounded-2xl border border-white/10 bg-[#0B1018]/80 p-5 lg:col-span-7">
          <h3 className="text-sm font-bold text-white">
            {isAr ? 'إعدادات العرض والتشغيل' : 'Playback & Display Settings'}
          </h3>

          {/* Toggle 1: Auto Start */}
          <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-white/10 bg-white/[0.02] p-3.5 transition hover:border-white/20">
            <div>
              <p className="text-xs font-semibold text-white">
                {isAr ? 'تشغيل الكاميرا تلقائيًا' : 'Auto-start camera'}
              </p>
              <p className="text-[11px] text-zinc-400">
                {isAr
                  ? 'يعيد فحص الكاميرا ويبدأ البث عند فتح DRIVE OS إذا كان المصدر متاحًا ومدعومًا.'
                  : 'Re-checks and opens the feed on launch only if compatible hardware is available.'}
              </p>
            </div>
            <input
              type="checkbox"
              checked={settings.autoStart}
              onChange={(e) =>
                onUpdateSettings({ autoStart: e.target.checked, enabled: e.target.checked || settings.enabled })
              }
              className="h-4 w-4 accent-sky-500"
            />
          </label>

          {/* Toggle 2: Continuous Mode */}
          <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-white/10 bg-white/[0.02] p-3.5 transition hover:border-white/20">
            <div>
              <p className="text-xs font-semibold text-white">
                {isAr ? 'عرض مستمر' : 'Continuous display'}
              </p>
              <p className="text-[11px] text-zinc-400">
                {isAr
                  ? 'يحافظ على عرض البث أثناء استخدام DRIVE OS دون اشتراط وضع الرجوع (R) عند دعم الشاشة.'
                  : 'Keeps the camera visible inside DRIVE OS outside Reverse gear (R) when hardware permits.'}
              </p>
            </div>
            <input
              type="checkbox"
              checked={settings.continuousMode}
              onChange={(e) =>
                onUpdateSettings({
                  continuousMode: e.target.checked,
                  enabled: e.target.checked || settings.enabled,
                  displayMode:
                    e.target.checked && settings.displayMode === 'hidden'
                      ? 'mini'
                      : settings.displayMode,
                })
              }
              className="h-4 w-4 accent-sky-500"
            />
          </label>

          {/* Display Mode Selector: Mini / Fullscreen / Hidden */}
          <div className="space-y-2 pt-1">
            <p className="text-xs font-semibold text-zinc-200">
              {isAr ? 'وضع عرض الكاميرا داخل لوحة القيادة' : 'Cockpit Display Mode'}
            </p>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                data-testid="btn-mode-mini"
                onClick={() => void handleDisplayMode('mini')}
                className={`flex flex-col items-center gap-1.5 rounded-xl border px-3 py-3 text-xs font-semibold transition ${
                  settings.displayMode === 'mini'
                    ? 'border-sky-400/50 bg-sky-500/20 text-sky-100'
                    : 'border-white/10 bg-white/[0.03] text-zinc-300 hover:bg-white/[0.07]'
                }`}
              >
                <Minimize2 className="h-4 w-4" />
                {isAr ? 'عرض مصغر' : 'Minimized'}
              </button>
              <button
                type="button"
                data-testid="btn-mode-fullscreen"
                onClick={() => void handleDisplayMode('fullscreen')}
                className={`flex flex-col items-center gap-1.5 rounded-xl border px-3 py-3 text-xs font-semibold transition ${
                  settings.displayMode === 'fullscreen'
                    ? 'border-sky-400/50 bg-sky-500/20 text-sky-100'
                    : 'border-white/10 bg-white/[0.03] text-zinc-300 hover:bg-white/[0.07]'
                }`}
              >
                <Maximize2 className="h-4 w-4" />
                {isAr ? 'عرض كامل' : 'Fullscreen'}
              </button>
              <button
                type="button"
                data-testid="btn-mode-hidden"
                onClick={() => void handleDisplayMode('hidden')}
                className={`flex flex-col items-center gap-1.5 rounded-xl border px-3 py-3 text-xs font-semibold transition ${
                  settings.displayMode === 'hidden'
                    ? 'border-rose-400/45 bg-rose-500/20 text-rose-100'
                    : 'border-white/10 bg-white/[0.03] text-zinc-300 hover:bg-white/[0.07]'
                }`}
              >
                <EyeOff className="h-4 w-4" />
                {isAr ? 'إخفاء الكاميرا' : 'Hide Camera'}
              </button>
            </div>
          </div>

          {/* Safety & Visual Toggles */}
          <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-2">
            <label className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-amber-400/25 bg-amber-500/5 p-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-amber-100">
                  {isAr ? 'أولوية وضع الرجوع (R)' : 'Reverse (R) priority'}
                </p>
                <p className="text-[10px] text-amber-200/75">
                  {isAr ? 'إيقاف تلقائي لصالح الكاميرا الأصلية' : 'Yields to OEM reverse camera'}
                </p>
              </div>
              <input
                type="checkbox"
                checked={settings.respectReverseGear}
                onChange={(e) => onUpdateSettings({ respectReverseGear: e.target.checked })}
                className="h-4 w-4 shrink-0 accent-amber-400"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.02] p-3">
              <div className="flex items-center gap-2 min-w-0">
                <FlipHorizontal2 className="h-4 w-4 shrink-0 text-zinc-300" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white">
                    {isAr ? 'عكس الصورة (مرآة)' : 'Mirror image'}
                  </p>
                  <p className="text-[10px] text-zinc-400">
                    {isAr ? 'مفيد للكاميرات الخلفية' : 'Helpful for rear views'}
                  </p>
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.mirrorHorizontal}
                onChange={(e) => onUpdateSettings({ mirrorHorizontal: e.target.checked })}
                className="h-4 w-4 shrink-0 accent-sky-500"
              />
            </label>
          </div>

          {/* Detected Real Video Sources Selector */}
          <div className="space-y-2 border-t border-white/10 pt-4">
            <p className="text-xs font-semibold text-zinc-200">
              {isAr ? 'مصادر الفيديو المكتشفة فعليًا' : 'Detected Hardware Video Sources'}
            </p>
            {report && report.sources.length > 0 ? (
              <select
                value={settings.selectedDeviceId ?? ''}
                onChange={(e) =>
                  onUpdateSettings({ selectedDeviceId: e.target.value || null })
                }
                className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2.5 text-xs text-white outline-none focus:border-sky-400"
              >
                <option value="">
                  {isAr ? 'اختيار تلقائي لأفضل مصدر متاح' : 'Auto-select best rear source'}
                </option>
                {report.sources.map((src) => (
                  <option key={src.id} value={src.id}>
                    {src.label} ({src.origin === 'native' ? 'Android Native' : 'MediaDevices'})
                  </option>
                ))}
              </select>
            ) : (
              <p className="rounded-xl border border-white/10 bg-black/30 px-3.5 py-2.5 text-xs text-zinc-400">
                {isAr
                  ? 'لم يبلّغ النظام عن أي مصدر فيديو متصل حاليًا.'
                  : 'No connected video input source reported by the system.'}
              </p>
            )}
          </div>
        </section>

        {/* Live Preview + Auto-detected Device Summary */}
        <section className="space-y-4 lg:col-span-5">
          {/* Honest Preview Box */}
          <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#05080E]">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
              <span className="text-xs font-semibold text-zinc-200">
                {isAr ? 'معاينة البث الحقيقي' : 'Real Feed Preview'}
              </span>
              <span
                className={`h-2 w-2 rounded-full ${streamActive ? 'bg-emerald-400 animate-pulse' : 'bg-zinc-600'}`}
              />
            </div>
            <div className="relative flex aspect-video w-full items-center justify-center bg-black">
              {streamActive && !(settings.respectReverseGear && reverseGearActive) ? (
                <video
                  ref={previewVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className={`h-full w-full object-contain ${settings.mirrorHorizontal ? '-scale-x-100' : ''}`}
                />
              ) : (
                <div className="flex flex-col items-center gap-2.5 p-5 text-center">
                  <CameraOff className={`h-7 w-7 ${tone.icon}`} />
                  <p className="max-w-xs text-xs leading-relaxed text-zinc-300">
                    {reverseGearActive && settings.respectReverseGear
                      ? isAr
                        ? 'تم إيقاف المعاينة لإعطاء الأولوية لكاميرا الرجوع (R).'
                        : 'Preview paused for factory Reverse camera (R).'
                      : isAr
                        ? 'لا يوجد بث كاميرا فعلي متصل حاليًا. لا يعرض DRIVE OS أي صورة وهمية.'
                        : 'No real camera stream is active. DRIVE OS never shows fake video.'}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Auto-detected Device Environment (NO manual model/version inputs!) */}
          <div className="rounded-2xl border border-white/10 bg-[#0B1018]/80 p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-sky-300" />
              <h3 className="text-xs font-bold text-white">
                {isAr ? 'معلومات الجهاز المكتشفة تلقائيًا' : 'Auto-Detected Device Info'}
              </h3>
            </div>
            <dl className="grid grid-cols-2 gap-2.5 text-[11px]">
              <div className="rounded-xl border border-white/10 bg-black/30 p-2.5">
                <dt className="text-zinc-500">{isAr ? 'النظام' : 'Platform'}</dt>
                <dd className="mt-0.5 font-semibold text-zinc-100">
                  {platformLabel(report?.env.platform, report?.env.androidVersion)}
                </dd>
              </div>
              <div className="rounded-xl border border-white/10 bg-black/30 p-2.5">
                <dt className="text-zinc-500">{isAr ? 'بيئة التشغيل' : 'Runtime'}</dt>
                <dd className="mt-0.5 font-semibold text-zinc-100">
                  {report?.env.isWebView
                    ? 'Android WebView'
                    : isAr
                      ? 'متصفح ويب'
                      : 'Web Browser'}
                </dd>
              </div>
              <div className="rounded-xl border border-white/10 bg-black/30 p-2.5">
                <dt className="text-zinc-500">{isAr ? 'جسر الشاشة الأصلي' : 'OEM Native Bridge'}</dt>
                <dd className="mt-0.5 font-semibold text-zinc-100">
                  {report?.env.hasNativeBridge
                    ? isAr
                      ? 'متصل (DriveOsNative)'
                      : 'Connected'
                    : isAr
                      ? 'غير متوفر'
                      : 'Not exposed'}
                </dd>
              </div>
              <div className="rounded-xl border border-white/10 bg-black/30 p-2.5">
                <dt className="text-zinc-500">{isAr ? 'اتصال آمن للكاميرا' : 'Secure Context'}</dt>
                <dd className="mt-0.5 font-semibold text-zinc-100">
                  {report?.env.isSecureContext ? 'HTTPS / Local' : 'HTTP'}
                </dd>
              </div>
            </dl>
          </div>
        </section>
      </div>

      {/* Honest Compatibility Matrix */}
      <section className="rounded-2xl border border-white/10 bg-[#0B1018]/80 p-5 space-y-4">
        <div>
          <h3 className="text-sm font-bold text-white">
            {isAr ? 'تحليل توافق أنواع الكاميرات والشاشات' : 'Camera & Head-Unit Compatibility Breakdown'}
          </h3>
          <p className="mt-1 text-xs text-zinc-400">
            {isAr
              ? 'لا يفترض DRIVE OS دعم جميع شاشات Android ولا يتجاوز قيود الشركة المصنّعة. يتم تحديد الحالة التالية من إمكانيات النظام الحقيقية.'
              : 'DRIVE OS never assumes all Android head units support video input and never bypasses OEM safety restrictions.'}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {(report?.matrix ?? []).map((item) => {
            const badge = matrixBadge(item.state);
            return (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-2 rounded-xl border border-white/10 bg-black/30 p-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-semibold text-white">
                    {isAr ? item.labelAr : item.labelEn}
                  </p>
                  <span
                    className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium ${badge.cls}`}
                  >
                    {badge.label}
                  </span>
                </div>
                <p className="text-[11px] leading-relaxed text-zinc-400">
                  {isAr ? item.detailAr : item.detailEn}
                </p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
