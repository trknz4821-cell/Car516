import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Download,
  ExternalLink,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Tv,
  X,
} from 'lucide-react';
import { ApkRelease, DriveDesignConfig } from '../../types/driveos';
import { CAR_ASSETS } from '../../data/cars';

interface DownloadAndGuideViewProps {
  mode: 'download' | 'guide' | 'faq';
  config: DriveDesignConfig;
  release: ApkRelease;
  onModeChange: (mode: 'download' | 'guide' | 'faq') => void;
}

interface ApkStatusResponse {
  available: boolean;
  verified: boolean;
  fileName: string;
  version: string;
  versionCode: number;
  packageName: string;
  sizeBytes: number;
  sizeLabel: string;
  sha256: string;
  minAndroid: string;
  targetAndroid: string;
  signed: boolean;
  signatureScheme: string;
  updatedAt: string;
  downloadUrl?: string;
  directUrl?: string;
  error?: string;
}

type DownloadPhase = 'idle' | 'starting' | 'downloading' | 'completed' | 'error';

function detectIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/i.test(ua)) return true;
  if (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) return true;
  return false;
}

function formatMb(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0.00 MB';
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function hasValidApkZipMagic(bytes: Uint8Array): boolean {
  // Real APK archives begin with local file header PK\x03\x04
  return (
    bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    bytes[2] === 0x03 &&
    bytes[3] === 0x04
  );
}

const FAQ_ITEMS = [
  {
    qAr: 'هل تطبيق DRIVE OS مجاني بالكامل؟',
    qEn: 'Is DRIVE OS completely free?',
    aAr: 'نعم. تحميل تطبيق DRIVE-OS.apk واستخدام جميع مميزات الموقع والتطبيق مجاني بالكامل دون أي اشتراكات أو رسوم أو تسجيل دخول.',
    aEn: 'Yes. Downloading DRIVE-OS.apk and using every feature on both the website and Android app is completely free with no subscriptions, fees, or sign-in required.',
  },
  {
    qAr: 'هل يتم تحميل ملف APK مباشر بدون ZIP؟',
    qEn: 'Is it a direct APK download without ZIP?',
    aAr: 'نعم. عند الضغط على زر التحميل يبدأ تنزيل ملف DRIVE-OS.apk الحقيقي والموقّع مباشرة في المتصفح دون الحاجة لفك الضغط.',
    aEn: 'Yes. Tapping the download button streams the signed DRIVE-OS.apk directly in your browser with no ZIP archive to extract.',
  },
  {
    qAr: 'ماذا أفعل إذا لم يبدأ الحفظ التلقائي على شاشة السيارة؟',
    qEn: 'What if automatic save does not start on my car display?',
    aAr: 'استخدم رابط «التحميل المباشر لمتصفح Android وChrome» أسفل الزر الرئيسي ليبدأ التحميل عبر مدير التنزيلات الأصلي في Android مباشرةً.',
    aEn: 'Tap the direct download link below the primary button to trigger Android DownloadManager directly.',
  },
  {
    qAr: 'هل يعمل التطبيق بدون إنترنت؟',
    qEn: 'Does DRIVE OS work offline?',
    aAr: 'نعم. تعمل واجهة قمرة القيادة والثيمات والأذكار ودعاء السفر وراديو FM الأصلي ومواقيت الصلاة المحسوبة فلكياً والعداد عبر GPS بدون إنترنت. يتم تحديث الطقس المباشر فور توفر الاتصال.',
    aEn: 'Yes. The cockpit UI, themes, Adhkar, Travel Dua, native OEM FM radio, astronomical prayer times, and GPS speedometer all work offline. Live weather updates whenever connectivity is available.',
  },
];

export const DownloadAndGuideView: React.FC<DownloadAndGuideViewProps> = ({
  mode,
  config,
  release,
  onModeChange,
}) => {
  const lang = config.language;
  const [isIos] = useState<boolean>(() => detectIosDevice());
  const [apkStatus, setApkStatus] = useState<ApkStatusResponse | null>(null);
  const [checking, setChecking] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  const [downloadPhase, setDownloadPhase] = useState<DownloadPhase>('idle');
  const [progressPct, setProgressPct] = useState<number>(0);
  const [downloadedBytes, setDownloadedBytes] = useState<number>(0);
  const [totalBytes, setTotalBytes] = useState<number>(0);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [lastSavedFileInfo, setLastSavedFileInfo] = useState<string | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const downloadAbortRef = useRef<AbortController | null>(null);
  const revokeTimerRef = useRef<number | null>(null);

  const isEmbeddedApk =
    typeof window !== 'undefined' && window.location.hostname === 'appassets.driveos.local';

  const downloadApiUrl = apkStatus?.downloadUrl || '/api/download/apk';
  const directApkUrl = apkStatus?.directUrl || '/download/DRIVE-OS.apk';

  const checkApkStatus = useCallback(
    async (signal?: AbortSignal) => {
      if (isEmbeddedApk) return;
      setChecking(true);
      setStatusError(null);
      try {
        const res = await fetch('/api/apk-status', {
          cache: 'no-store',
          signal,
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const data = (await res.json()) as ApkStatusResponse;
        setApkStatus(data);
        if (!data.verified) {
          setStatusError(
            lang === 'ar'
              ? 'ملف DRIVE-OS.apk غير متوفر حالياً على الخادم أو لم يجتز فحص السلامة. يرجى المحاولة مجدداً بعد قليل.'
              : 'DRIVE-OS.apk is currently unavailable or failed server integrity verification.',
          );
        }
      } catch {
        if (!signal?.aborted) {
          setStatusError(
            lang === 'ar'
              ? 'تعذر التحقق من حالة الملف حالياً. تحقق من اتصال الإنترنت وأعد المحاولة.'
              : 'Could not verify APK status right now. Check your connection and try again.',
          );
        }
      } finally {
        if (!signal?.aborted) setChecking(false);
      }
    },
    [isEmbeddedApk, lang],
  );

  useEffect(() => {
    const controller = new AbortController();
    void checkApkStatus(controller.signal);
    return () => {
      controller.abort();
      downloadAbortRef.current?.abort();
      if (revokeTimerRef.current !== null) {
        window.clearTimeout(revokeTimerRef.current);
      }
    };
  }, [checkApkStatus]);

  const cancelDownload = () => {
    downloadAbortRef.current?.abort();
    downloadAbortRef.current = null;
    setDownloadPhase('idle');
    setProgressPct(0);
    setDownloadedBytes(0);
  };

  const handleDirectDownload = async () => {
    if (downloadPhase === 'starting' || downloadPhase === 'downloading') return;

    setDownloadError(null);
    setLastSavedFileInfo(null);
    setProgressPct(0);
    setDownloadedBytes(0);
    setDownloadPhase('starting');

    const controller = new AbortController();
    downloadAbortRef.current = controller;

    try {
      const response = await fetch(downloadApiUrl, {
        method: 'GET',
        cache: 'no-store',
        signal: controller.signal,
      });

      if (!response.ok) {
        let serverReason = '';
        try {
          const errJson = (await response.json()) as { error?: string };
          if (errJson?.error) serverReason = errJson.error;
        } catch {
          // ignore non-JSON error body
        }
        if (response.status === 404) {
          throw new Error(
            lang === 'ar'
              ? 'ملف DRIVE-OS.apk غير موجود على الخادم حالياً (HTTP 404). اضغط «إعادة المحاولة» أو أبلغ الدعم.'
              : 'DRIVE-OS.apk was not found on the server (HTTP 404).',
          );
        }
        if (response.status === 429) {
          throw new Error(
            lang === 'ar'
              ? 'تم إرسال طلبات تحميل كثيرة خلال دقيقة واحدة. انتظر لحظة ثم أعد المحاولة.'
              : 'Too many download requests. Please wait a moment and retry.',
          );
        }
        throw new Error(
          lang === 'ar'
            ? `فشل بدء التحميل (رمز الخادم ${response.status})${serverReason ? `: ${serverReason}` : ''}`
            : `Download failed (HTTP ${response.status})${serverReason ? `: ${serverReason}` : ''}`,
        );
      }

      const contentType = (response.headers.get('content-type') || '').toLowerCase();
      if (
        contentType.includes('text/html') ||
        contentType.includes('application/json') ||
        contentType.includes('application/zip')
      ) {
        throw new Error(
          lang === 'ar'
            ? `استجابة غير صالحة من الخادم (${contentType}) وليست ملف APK. لم يكتمل التحميل.`
            : `Unexpected content type from server (${contentType}). Expected an Android APK.`,
        );
      }

      // If browser does not support ReadableStream, fall back cleanly to native anchor download
      if (!response.body) {
        const fallback = document.createElement('a');
        fallback.href = directApkUrl;
        fallback.setAttribute('download', 'DRIVE-OS.apk');
        document.body.appendChild(fallback);
        fallback.click();
        fallback.remove();
        setDownloadPhase('completed');
        setLastSavedFileInfo(
          lang === 'ar'
            ? 'تم توجيه الطلب إلى مدير التنزيلات في المتصفح لتحميل DRIVE-OS.apk مباشرة.'
            : 'Handed off DRIVE-OS.apk directly to your browser download manager.',
        );
        return;
      }

      const headerLen = Number(response.headers.get('content-length') || 0);
      const expectedTotal =
        Number.isFinite(headerLen) && headerLen > 0
          ? headerLen
          : apkStatus?.sizeBytes || 0;
      setTotalBytes(expectedTotal);
      setDownloadPhase('downloading');

      const reader = response.body.getReader();
      const chunks: Uint8Array[] = [];
      let received = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!value || value.byteLength === 0) continue;
        chunks.push(value);
        received += value.byteLength;
        setDownloadedBytes(received);
        if (expectedTotal > 0) {
          setProgressPct(Math.min(99, Math.round((received / expectedTotal) * 100)));
        }
      }

      if (received < 1024) {
        throw new Error(
          lang === 'ar'
            ? 'تم استلام ملف فارغ أو غير مكتمل من الخادم. يرجى إعادة المحاولة.'
            : 'Received an empty or incomplete file from the server.',
        );
      }

      if (headerLen > 0 && received !== headerLen) {
        throw new Error(
          lang === 'ar'
            ? `انقطع التحميل قبل الاكتمال (${formatMb(received)} من ${formatMb(headerLen)}). أعد المحاولة.`
            : `Download interrupted (${formatMb(received)} of ${formatMb(headerLen)}). Please retry.`,
        );
      }

      // Assemble and verify real APK/ZIP signature bytes before triggering save
      const merged = new Uint8Array(received);
      let offset = 0;
      for (const chunk of chunks) {
        merged.set(chunk, offset);
        offset += chunk.byteLength;
      }

      if (!hasValidApkZipMagic(merged)) {
        throw new Error(
          lang === 'ar'
            ? 'الملف المستلم ليس حزمة APK صالحة (ترويسة الملف تالفة). يرجى إعادة المحاولة.'
            : 'Downloaded file does not have a valid APK signature.',
        );
      }

      const blob = new Blob([merged], {
        type: 'application/vnd.android.package-archive',
      });
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = 'DRIVE-OS.apk';
      link.rel = 'noopener';
      document.body.appendChild(link);
      link.click();
      link.remove();

      if (revokeTimerRef.current !== null) {
        window.clearTimeout(revokeTimerRef.current);
      }
      revokeTimerRef.current = window.setTimeout(() => {
        URL.revokeObjectURL(objectUrl);
      }, 60_000);

      setProgressPct(100);
      setDownloadPhase('completed');
      setLastSavedFileInfo(
        lang === 'ar'
          ? `اكتمل تحميل DRIVE-OS.apk (${formatMb(received)}) بنجاح. افتح الملف من إشعار التنزيل أو مجلد التنزيلات لتثبيته.`
          : `DRIVE-OS.apk (${formatMb(received)}) downloaded successfully. Open it from Downloads to install.`,
      );
    } catch (err) {
      if (controller.signal.aborted) {
        setDownloadPhase('idle');
        return;
      }
      setDownloadPhase('error');
      setDownloadError(
        err instanceof Error
          ? err.message
          : lang === 'ar'
            ? 'تعذر الاتصال بالخادم لإتمام التحميل. تحقق من الإنترنت وأعد المحاولة.'
            : 'Could not reach the server to complete download. Check your network and retry.',
      );
      void checkApkStatus();
    } finally {
      downloadAbortRef.current = null;
    }
  };

  const installSteps = [
    {
      step: '01',
      titleAr: 'التحميل المجاني المباشر لملف DRIVE-OS.apk',
      titleEn: 'Direct Free Download of DRIVE-OS.apk',
      bodyAr: 'اضغط على زر «تحميل DRIVE OS» ليبدأ تنزيل الملف مباشرة مع مؤشر التقدم دون حساب وبدون ملفات مضغوطة.',
      bodyEn: 'Tap the download button to stream DRIVE-OS.apk directly with live progress and no account or ZIP archive.',
    },
    {
      step: '02',
      titleAr: 'فتح الملف من التنزيلات',
      titleEn: 'Open From Downloads',
      bodyAr: 'اضغط على إشعار اكتمال التنزيل أو افتح مجلد التنزيلات في جهاز Android واختر DRIVE-OS.apk.',
      bodyEn: 'Tap the download notification or open Downloads and choose DRIVE-OS.apk.',
    },
    {
      step: '03',
      titleAr: 'السماح بالتثبيت',
      titleEn: 'Allow & Install',
      bodyAr: 'فعّل «السماح بتثبيت التطبيقات من هذا المصدر» إذا طلب النظام، ثم اضغط «تثبيت».',
      bodyEn: 'Enable "Install unknown apps" for your browser if prompted, then tap Install.',
    },
    {
      step: '04',
      titleAr: 'تشغيل DRIVE OS ومنح صلاحية الموقع',
      titleEn: 'Launch & Allow Location',
      bodyAr: 'افتح التطبيق، واسمح بصلاحية الموقع للسرعة الحقيقية وتحديث المدينة والطقس ومواقيت الصلاة بدقة عالية.',
      bodyEn: 'Open the app and grant location permission for accurate GPS speed, city detection, weather, and prayer times.',
    },
  ];

  const isBusy = downloadPhase === 'starting' || downloadPhase === 'downloading';

  return (
    <div className="space-y-8 pb-16">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white">
            {lang === 'ar' ? 'تحميل تطبيق DRIVE OS مجاناً' : 'Download DRIVE OS Free'}
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            {lang === 'ar'
              ? 'ملف DRIVE-OS.apk حقيقي وموقّع وجاهز للتثبيت المباشر على شاشات السيارات وأجهزة Android TV مجاناً وبدون تسجيل دخول.'
              : 'Real signed DRIVE-OS.apk ready for direct installation on Android car displays and Android TV — 100% free, no login.'}
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-white/[0.04] rounded-xl border border-white/8 w-fit">
          {(
            [
              ['download', lang === 'ar' ? 'التحميل المباشر' : 'Download APK'],
              ['guide', lang === 'ar' ? 'شرح التثبيت' : 'Setup Guide'],
              ['faq', lang === 'ar' ? 'الأسئلة الشائعة' : 'FAQ'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => onModeChange(id)}
              className={`px-4 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                mode === id ? 'bg-white/14 text-white' : 'text-zinc-400 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {mode === 'download' && (
        <div className="glass-panel rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
          {/* Preview Panel */}
          <div className="lg:col-span-5 relative min-h-[280px]">
            <img
              src={CAR_ASSETS.heroCockpit}
              alt="DRIVE OS Android display preview"
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/45 to-black/25" />
            <div className="absolute top-5 inset-x-5 flex items-center justify-between gap-2">
              <div
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-black/60 backdrop-blur-md border border-white/15"
                style={{ fontFamily: 'Outfit, sans-serif' }}
              >
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: config.accentColor }} />
                <span className="text-xs font-bold tracking-[0.16em] text-white">DRIVE OS</span>
              </div>
              {apkStatus?.verified && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/30 text-[11px] font-medium text-emerald-200 backdrop-blur-md">
                  <ShieldCheck size={13} />
                  <span>{lang === 'ar' ? 'APK موقّع وجاهز' : 'Signed APK'}</span>
                </span>
              )}
            </div>

            <div className="absolute bottom-5 inset-x-5 space-y-2">
              <div className="text-xl font-bold text-white">
                {lang === 'ar' ? 'نسخة DRIVE OS الكاملة المجانية' : 'DRIVE OS Full Free Release'}
              </div>
              <div className="text-xs text-zinc-300 font-display-num flex flex-wrap items-center gap-2" dir="ltr">
                <span>DRIVE-OS.apk</span>
                <span>·</span>
                <span>v{apkStatus?.version || release.version}</span>
                <span>·</span>
                <span>{apkStatus?.sizeLabel || release.fileSizeLabel}</span>
              </div>
              <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-zinc-300">
                <span className="inline-flex items-center gap-1">
                  <Smartphone size={13} />
                  <span dir="ltr">{apkStatus?.minAndroid || 'Android 8.0 (API 26)+'}</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <Tv size={13} />
                  <span>{lang === 'ar' ? 'يدعم Android TV' : 'Android TV'}</span>
                </span>
              </div>
            </div>
          </div>

          {/* Direct Download Actions */}
          <div className="lg:col-span-7 p-6 md:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-500/15 border border-emerald-400/30 text-xs font-bold text-emerald-200">
                <CheckCircle2 size={14} />
                <span>{lang === 'ar' ? 'مجاني بالكامل · بدون حساب أو اشتراك' : '100% Free · No Account Required'}</span>
              </div>
              <h2 className="text-2xl font-bold text-white">
                {lang === 'ar' ? 'إصدار الاستقرار وGPS الدقيق' : 'Stability & Precision GPS Release'}
              </h2>
              <p className="text-sm text-zinc-400 leading-relaxed">
                {lang === 'ar' ? release.notesAr : release.notesEn}
              </p>
            </div>

            {isEmbeddedApk ? (
              <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/25 p-5 text-sm text-emerald-100">
                {lang === 'ar'
                  ? 'أنت تشغّل تطبيق DRIVE OS المثبت محلياً بالفعل.'
                  : 'You are already running the installed DRIVE OS APK.'}
              </div>
            ) : isIos ? (
              <div className="rounded-2xl bg-amber-500/10 border border-amber-500/30 p-5 flex items-start gap-3">
                <AlertCircle size={20} className="text-amber-300 shrink-0 mt-0.5" />
                <p className="text-xs text-amber-100 leading-relaxed">
                  {lang === 'ar'
                    ? 'تم اكتشاف جهاز iPhone أو iPad. نظام iOS لا يدعم تثبيت ملفات APK الخاصة بنظام Android. افتح هذه الصفحة من شاشة السيارة أو هاتف Android لتحميل التطبيق.'
                    : 'iOS does not support Android APK installation. Open this page from an Android car screen or phone.'}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {statusError && (
                  <div className="rounded-xl bg-red-500/12 border border-red-500/30 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-red-100">
                    <div className="flex items-start gap-2">
                      <AlertCircle size={16} className="shrink-0 mt-0.5 text-red-300" />
                      <span>{statusError}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void checkApkStatus()}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white font-semibold shrink-0"
                    >
                      <RefreshCw size={13} />
                      <span>{lang === 'ar' ? 'إعادة التحقق' : 'Recheck'}</span>
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleDirectDownload()}
                    className="inline-flex items-center justify-center gap-3 px-8 py-4 rounded-2xl text-base font-bold text-white shadow-lg transition-all hover:opacity-95 active:scale-[0.99] disabled:opacity-75 w-full sm:w-auto cursor-pointer"
                    style={{ backgroundColor: config.accentColor }}
                  >
                    {isBusy || checking ? (
                      <Loader2 size={19} className="animate-spin" />
                    ) : (
                      <Download size={20} />
                    )}
                    <span>
                      {downloadPhase === 'starting'
                        ? lang === 'ar'
                          ? 'جارٍ بدء التحميل...'
                          : 'Starting download...'
                        : downloadPhase === 'downloading'
                          ? lang === 'ar'
                            ? `جارٍ التحميل... ${progressPct}%`
                            : `Downloading... ${progressPct}%`
                          : downloadPhase === 'error'
                            ? lang === 'ar'
                              ? 'إعادة محاولة تحميل DRIVE OS'
                              : 'Retry DRIVE OS Download'
                            : lang === 'ar'
                              ? 'تحميل DRIVE OS'
                              : 'Download DRIVE OS'}
                    </span>
                  </button>

                  {isBusy && (
                    <button
                      type="button"
                      onClick={cancelDownload}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-3.5 rounded-xl bg-white/8 hover:bg-white/14 border border-white/12 text-xs font-medium text-zinc-200"
                    >
                      <X size={15} />
                      <span>{lang === 'ar' ? 'إلغاء' : 'Cancel'}</span>
                    </button>
                  )}
                </div>

                {/* Live Download Progress Bar */}
                {isBusy && (
                  <div className="rounded-xl bg-white/[0.04] border border-white/10 p-3.5 space-y-2">
                    <div className="flex items-center justify-between text-xs text-zinc-300 font-display-num">
                      <span>{lang === 'ar' ? 'تقدم تنزيل DRIVE-OS.apk' : 'Downloading DRIVE-OS.apk'}</span>
                      <span dir="ltr">
                        {formatMb(downloadedBytes)}
                        {totalBytes > 0 ? ` / ${formatMb(totalBytes)} (${progressPct}%)` : ''}
                      </span>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-150"
                        style={{
                          width: `${totalBytes > 0 ? Math.max(4, progressPct) : 35}%`,
                          backgroundColor: config.accentColor,
                        }}
                      />
                    </div>
                  </div>
                )}

                {/* Real Verified Completion Message */}
                {downloadPhase === 'completed' && lastSavedFileInfo && (
                  <div
                    role="status"
                    className="rounded-xl bg-emerald-500/12 border border-emerald-500/30 p-3.5 flex items-start gap-2.5 text-xs text-emerald-100 leading-relaxed"
                  >
                    <CheckCircle2 size={17} className="shrink-0 mt-0.5 text-emerald-300" />
                    <span>{lastSavedFileInfo}</span>
                  </div>
                )}

                {/* Real Error Message + Retry */}
                {downloadPhase === 'error' && downloadError && (
                  <div
                    role="alert"
                    className="rounded-xl bg-red-500/12 border border-red-500/35 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-red-100"
                  >
                    <div className="flex items-start gap-2.5 leading-relaxed">
                      <AlertCircle size={17} className="shrink-0 mt-0.5 text-red-300" />
                      <span>{downloadError}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDirectDownload()}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-red-500/25 hover:bg-red-500/35 border border-red-400/30 text-white font-semibold shrink-0"
                    >
                      <RefreshCw size={14} />
                      <span>{lang === 'ar' ? 'إعادة المحاولة' : 'Retry'}</span>
                    </button>
                  </div>
                )}

                {/* Native Direct Anchor Fallback for Android Chrome / Head-Unit DownloadManager */}
                <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400 pt-1">
                  <span>
                    {lang === 'ar'
                      ? 'إذا لم يبدأ الحفظ تلقائياً على شاشة السيارة:'
                      : 'If auto-save does not start on your head unit:'}
                  </span>
                  <a
                    href={directApkUrl}
                    download="DRIVE-OS.apk"
                    className="inline-flex items-center gap-1 font-semibold underline underline-offset-4 hover:opacity-85 transition-opacity"
                    style={{ color: config.accentColor }}
                  >
                    <ExternalLink size={13} />
                    <span>
                      {lang === 'ar'
                        ? 'رابط التحميل المباشر (DRIVE-OS.apk)'
                        : 'Direct APK Link (DRIVE-OS.apk)'}
                    </span>
                  </a>
                </div>

                {apkStatus?.sha256 && (
                  <div className="rounded-xl bg-white/[0.03] border border-white/8 p-3.5 text-[11px] text-zinc-400 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span>{lang === 'ar' ? 'الحزمة:' : 'Package:'}</span>
                      <span className="font-mono text-zinc-200" dir="ltr">
                        {apkStatus.packageName} (v{apkStatus.version} · build {apkStatus.versionCode})
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span>SHA-256:</span>
                      <span className="font-mono text-zinc-300 break-all" dir="ltr">
                        {apkStatus.sha256}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span>{lang === 'ar' ? 'التوقيع:' : 'Signature:'}</span>
                      <span className="text-emerald-300 font-medium" dir="ltr">
                        {apkStatus.signatureScheme}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {mode === 'guide' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {installSteps.map((item) => (
            <div key={item.step} className="glass-panel rounded-2xl p-6 space-y-2.5">
              <div className="font-display-num text-xs text-zinc-400">{item.step}</div>
              <h2 className="text-lg font-bold text-white">
                {lang === 'ar' ? item.titleAr : item.titleEn}
              </h2>
              <p className="text-sm text-zinc-400 leading-relaxed">
                {lang === 'ar' ? item.bodyAr : item.bodyEn}
              </p>
            </div>
          ))}
        </div>
      )}

      {mode === 'faq' && (
        <div className="space-y-3">
          {FAQ_ITEMS.map((item, idx) => {
            const expanded = openFaq === idx;
            return (
              <div key={idx} className="glass-panel rounded-2xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenFaq(expanded ? null : idx)}
                  aria-expanded={expanded}
                  className="w-full p-5 flex items-center justify-between gap-4 text-start hover:bg-white/[0.03] transition-colors"
                >
                  <span className="font-semibold text-white text-sm md:text-base">
                    {lang === 'ar' ? item.qAr : item.qEn}
                  </span>
                  <ChevronDown
                    size={18}
                    className={`shrink-0 text-zinc-400 transition-transform ${expanded ? 'rotate-180' : ''}`}
                  />
                </button>
                {expanded && (
                  <div className="px-5 pb-5 text-sm text-zinc-300 leading-relaxed border-t border-white/8 pt-4">
                    {lang === 'ar' ? item.aAr : item.aEn}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
