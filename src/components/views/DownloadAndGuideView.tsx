import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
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

interface PreviousReleaseSummary {
  version: string;
  versionCode: number;
  fileName: string;
  sizeLabel: string;
  sha256: string;
  publishedAt: string;
}

interface WebBuildParity {
  matches: boolean | null;
  apkWebBundle: string | null;
  currentWebBundle: string | null;
  apkBundleSizeBytes: number | null;
  currentBundleSizeBytes: number | null;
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
  minSdkVersion: number | null;
  targetSdkVersion: number | null;
  minAndroid: string;
  targetAndroid: string;
  signed: boolean;
  signatureScheme: string;
  updatedAt: string;
  publishedAt: string;
  downloadUrl: string;
  directUrl: string;
  latestUrl?: string;
  previousReleases?: PreviousReleaseSummary[];
  webBuildParity?: WebBuildParity;
  notesAr?: string;
  notesEn?: string;
  error?: string;
}

type DownloadPhase = 'idle' | 'starting' | 'downloading' | 'verifying' | 'completed' | 'error';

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

function formatReleaseDate(iso: string | undefined, lang: 'ar' | 'en'): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  try {
    return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-SA-u-ca-gregory' : 'en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return iso.slice(0, 16).replace('T', ' ');
  }
}

function hasValidApkZipMagic(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    bytes[2] === 0x03 &&
    bytes[3] === 0x04
  );
}

async function computeSha256Hex(bytes: Uint8Array): Promise<string | null> {
  if (typeof crypto === 'undefined' || !crypto.subtle) return null;
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const digest = await crypto.subtle.digest('SHA-256', copy.buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

const FAQ_ITEMS = [
  {
    qAr: 'هل تطبيق DRIVE OS مجاني بالكامل؟',
    qEn: 'Is DRIVE OS completely free?',
    aAr: 'نعم. تحميل تطبيق DRIVE OS واستخدام جميع مميزات الموقع والتطبيق مجاني بالكامل دون أي اشتراكات أو رسوم أو تسجيل دخول.',
    aEn: 'Yes. Downloading DRIVE OS and using every feature on both the website and Android app is completely free with no subscriptions, fees, or sign-in required.',
  },
  {
    qAr: 'كيف أضمن أنني أحمّل أحدث إصدار وليس نسخة قديمة؟',
    qEn: 'How do I know I am downloading the latest release?',
    aAr: 'يرتبط زر التحميل مباشرةً بملف إصدار يحمل رقم النسخة ورقم Build وبصمة SHA-256 الفعلية من سجل الإصدارات على الخادم مع تعطيل التخزين المؤقت (no-store)، ويتم التحقق من البصمة الرقمية تلقائياً بعد التحميل قبل حفظ الملف.',
    aEn: 'The download button points to a versioned, immutable release filename tied to the server release manifest with anti-cache headers on status checks, and your browser verifies the SHA-256 checksum before saving.',
  },
  {
    qAr: 'ماذا أفعل إذا لم يبدأ الحفظ التلقائي على شاشة السيارة؟',
    qEn: 'What if automatic save does not start on my car display?',
    aAr: 'استخدم رابط «التحميل المباشر بالإصدار» أسفل الزر الرئيسي ليبدأ التحميل عبر مدير التنزيلات الأصلي في Android مباشرةً.',
    aEn: 'Tap the versioned direct download link below the primary button to trigger Android DownloadManager directly.',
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
  const [copiedLink, setCopiedLink] = useState(false);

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

  const hasVerifiedRelease = Boolean(apkStatus?.verified && apkStatus.downloadUrl);
  const versionedFileName = apkStatus?.fileName || 'DRIVE-OS.apk';
  const versionedApiUrl = apkStatus?.downloadUrl || '';
  const versionedDirectUrl = apkStatus?.directUrl || '';
  const webParity = apkStatus?.webBuildParity;
  const hasWebParityMismatch = webParity?.matches === false;

  const checkApkStatus = useCallback(
    async (signal?: AbortSignal): Promise<ApkStatusResponse | null> => {
      if (isEmbeddedApk) return null;
      setChecking(true);
      setStatusError(null);
      try {
        const res = await fetch(`/api/release/latest?t=${Date.now()}`, {
          cache: 'no-store',
          headers: { 'Cache-Control': 'no-cache' },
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
              ? `أحدث إصدار APK غير متاح حالياً أو لم يجتز فحص السلامة (${data.error || 'خطأ تحقق'}). لن يتم توجيهك إلى نسخة قديمة.`
              : `Latest APK release is unavailable or failed verification (${data.error || 'check failed'}). You will not be redirected to an older release.`,
          );
        }
        return data;
      } catch {
        if (!signal?.aborted) {
          setStatusError(
            lang === 'ar'
              ? 'تعذر التحقق من أحدث إصدار على الخادم حالياً. تحقق من اتصال الإنترنت وأعد المحاولة.'
              : 'Could not verify the latest release on the server. Check your connection and retry.',
          );
        }
        return null;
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

  const handleCopyDirectLink = async () => {
    if (!versionedDirectUrl || typeof window === 'undefined') return;
    const fullUrl = new URL(versionedDirectUrl, window.location.origin).toString();
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      // Fallback: ignore if clipboard API denied
    }
  };

  const handleDirectDownload = async () => {
    if (
      downloadPhase === 'starting' ||
      downloadPhase === 'downloading' ||
      downloadPhase === 'verifying'
    ) {
      return;
    }

    setDownloadError(null);
    setLastSavedFileInfo(null);
    setProgressPct(0);
    setDownloadedBytes(0);
    setDownloadPhase('starting');

    const controller = new AbortController();
    downloadAbortRef.current = controller;

    try {
      // Always re-fetch latest release manifest right before downloading so a stale open tab never pulls an old APK
      const freshStatus = await checkApkStatus(controller.signal);
      if (controller.signal.aborted) return;

      if (!freshStatus?.verified || !freshStatus.downloadUrl || !freshStatus.sha256) {
        throw new Error(
          lang === 'ar'
            ? 'لا يوجد إصدار APK موثّق ومتاح للتحميل حالياً. لن يتم تحويلك إلى نسخة قديمة.'
            : 'No verified APK release is currently available. Refusing to fall back to an older version.',
        );
      }

      const targetUrl = freshStatus.downloadUrl;
      const targetFileName = freshStatus.fileName;

      const response = await fetch(targetUrl, {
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
          // ignore non-JSON body
        }
        throw new Error(
          lang === 'ar'
            ? `فشل تحميل الإصدار v${freshStatus.version} (رمز الخادم ${response.status})${serverReason ? `: ${serverReason}` : ''}`
            : `Failed to download v${freshStatus.version} (HTTP ${response.status})${serverReason ? `: ${serverReason}` : ''}`,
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
            ? `استجابة غير صالحة من الخادم (${contentType}) وليست ملف APK.`
            : `Unexpected content type from server (${contentType}). Expected an Android APK.`,
        );
      }

      const serverSha = (response.headers.get('x-apk-sha256') || freshStatus.sha256).toLowerCase();
      const serverVersion = response.headers.get('x-apk-version') || freshStatus.version;
      const serverBuild = response.headers.get('x-apk-version-code') || String(freshStatus.versionCode);

      if (!response.body) {
        const fallback = document.createElement('a');
        fallback.href = freshStatus.directUrl || targetUrl;
        fallback.setAttribute('download', targetFileName);
        document.body.appendChild(fallback);
        fallback.click();
        fallback.remove();
        setDownloadPhase('completed');
        setLastSavedFileInfo(
          lang === 'ar'
            ? `تم توجيه الإصدار v${serverVersion} (Build ${serverBuild}) — ${targetFileName} إلى مدير التنزيلات.`
            : `Handed off v${serverVersion} (Build ${serverBuild}) — ${targetFileName} to your download manager.`,
        );
        return;
      }

      const headerLen = Number(response.headers.get('content-length') || 0);
      const expectedTotal =
        Number.isFinite(headerLen) && headerLen > 0 ? headerLen : freshStatus.sizeBytes;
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

      if (received < 1024 || (expectedTotal > 0 && received !== expectedTotal)) {
        throw new Error(
          lang === 'ar'
            ? `انقطع التحميل قبل الاكتمال (${formatMb(received)} من ${formatMb(expectedTotal)}). يرجى إعادة المحاولة.`
            : `Download incomplete (${formatMb(received)} of ${formatMb(expectedTotal)}). Please retry.`,
        );
      }

      setDownloadPhase('verifying');
      const merged = new Uint8Array(received);
      let offset = 0;
      for (const chunk of chunks) {
        merged.set(chunk, offset);
        offset += chunk.byteLength;
      }

      if (!hasValidApkZipMagic(merged)) {
        throw new Error(
          lang === 'ar'
            ? 'الملف المستلم ليس حزمة APK صالحة (ترويسة الملف تالفة).'
            : 'Downloaded file does not have a valid APK header.',
        );
      }

      const downloadedSha = await computeSha256Hex(merged);
      if (downloadedSha && serverSha && downloadedSha !== serverSha) {
        throw new Error(
          lang === 'ar'
            ? 'بصمة الملف المنزّل لا تطابق بصمة الإصدار الرسمي (SHA-256). تم إلغاء الحفظ لحمايتك.'
            : 'Downloaded file SHA-256 did not match the official release checksum. Save aborted.',
        );
      }

      const blob = new Blob([merged], {
        type: 'application/vnd.android.package-archive',
      });
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = targetFileName;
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
          ? `اكتمل تحميل وتحقق ${targetFileName} — الإصدار v${serverVersion} (Build ${serverBuild} · ${formatMb(received)} · SHA-256: ${serverSha.slice(0, 12)}…) بنجاح.`
          : `Downloaded & verified ${targetFileName} — v${serverVersion} (Build ${serverBuild} · ${formatMb(received)} · SHA-256: ${serverSha.slice(0, 12)}…).`,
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
            ? 'تعذر إتمام تحميل أحدث إصدار. تحقق من الإنترنت وأعد المحاولة.'
            : 'Could not complete downloading the latest release. Check your network and retry.',
      );
    } finally {
      downloadAbortRef.current = null;
    }
  };

  const installSteps = [
    {
      step: '01',
      titleAr: 'التحميل المجاني المباشر لأحدث إصدار موثّق',
      titleEn: 'Direct Free Download of the Verified Release',
      bodyAr: 'اضغط على زر «تحميل DRIVE OS» ليتم التحقق من رقم الإصدار والبصمة الرقمية SHA-256 ثم حفظ ملف APK باسم يحتوي رقم النسخة ورقم Build.',
      bodyEn: 'Tap Download to verify the latest version and SHA-256 checksum, then save the versioned APK file directly.',
    },
    {
      step: '02',
      titleAr: 'فتح الملف من التنزيلات',
      titleEn: 'Open From Downloads',
      bodyAr: 'اضغط على إشعار اكتمال التنزيل أو افتح مجلد التنزيلات في جهاز Android واختر أحدث ملف DRIVE-OS-v…apk.',
      bodyEn: 'Tap the download notification or open Downloads and select the newest DRIVE-OS-v…apk file.',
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

  const isBusy =
    downloadPhase === 'starting' ||
    downloadPhase === 'downloading' ||
    downloadPhase === 'verifying';

  return (
    <div className="space-y-8 pb-16">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white">
            {lang === 'ar' ? 'تحميل تطبيق DRIVE OS مجاناً' : 'Download DRIVE OS Free'}
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            {lang === 'ar'
              ? 'رابط تحميل مرتبط دائماً بأحدث إصدار APK موقّع ومتحقق منه عبر AndroidManifest.xml وSHA-256 مع تعطيل التخزين المؤقت.'
              : 'Always linked to the latest verified signed APK via release manifest, AndroidManifest.xml parsing, and SHA-256 checks.'}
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
                  <span>{lang === 'ar' ? 'APK موقّع ومتحقق' : 'Verified Signed APK'}</span>
                </span>
              )}
            </div>

            <div className="absolute bottom-5 inset-x-5 space-y-2">
              <div className="text-xl font-bold text-white">
                {lang === 'ar' ? 'أحدث إصدار منشور من الخادم' : 'Latest Published Release'}
              </div>
              <div className="text-xs text-zinc-300 font-display-num flex flex-wrap items-center gap-2" dir="ltr">
                <span>
                  {apkStatus?.verified
                    ? `v${apkStatus.version} (Build ${apkStatus.versionCode})`
                    : lang === 'ar'
                      ? 'جارٍ التحقق...'
                      : 'Checking...'}
                </span>
                <span>·</span>
                <span>{apkStatus?.verified ? apkStatus.sizeLabel : '—'}</span>
              </div>
              <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-zinc-300">
                <span className="inline-flex items-center gap-1">
                  <Smartphone size={13} />
                  <span dir="ltr">
                    {apkStatus?.verified ? apkStatus.minAndroid : '—'}
                  </span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <Tv size={13} />
                  <span>{lang === 'ar' ? 'يدعم Android TV' : 'Android TV'}</span>
                </span>
              </div>
            </div>
          </div>

          {/* Direct Download Actions & Live Release Verification */}
          <div className="lg:col-span-7 p-6 md:p-8 flex flex-col justify-between gap-5">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-500/15 border border-emerald-400/30 text-xs font-bold text-emerald-200">
                <CheckCircle2 size={14} />
                <span>{lang === 'ar' ? 'مجاني بالكامل · بدون حساب أو اشتراك' : '100% Free · No Account Required'}</span>
              </div>
              <h2 className="text-2xl font-bold text-white">
                {apkStatus?.verified
                  ? lang === 'ar'
                    ? `الإصدار الحالي: v${apkStatus.version} (Build ${apkStatus.versionCode})`
                    : `Current Release: v${apkStatus.version} (Build ${apkStatus.versionCode})`
                  : lang === 'ar'
                    ? 'التحقق من أحدث إصدار...'
                    : 'Verifying Latest Release...'}
              </h2>
              <p className="text-sm text-zinc-400 leading-relaxed">
                {lang === 'ar'
                  ? apkStatus?.notesAr || release.notesAr
                  : apkStatus?.notesEn || release.notesEn}
              </p>

              {/* Live verified release metadata grid */}
              <div
                data-testid="release-metadata-grid"
                className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1"
              >
                <div className="rounded-xl bg-white/[0.04] border border-white/8 px-3 py-2.5">
                  <div className="text-[10.5px] text-zinc-400">
                    {lang === 'ar' ? 'رقم الإصدار' : 'Version'}
                  </div>
                  <div className="font-display-num text-sm font-bold text-white mt-0.5" dir="ltr">
                    {apkStatus?.verified ? `v${apkStatus.version}` : '—'}
                  </div>
                </div>
                <div className="rounded-xl bg-white/[0.04] border border-white/8 px-3 py-2.5">
                  <div className="text-[10.5px] text-zinc-400">
                    {lang === 'ar' ? 'رقم Build' : 'Build'}
                  </div>
                  <div className="font-display-num text-sm font-bold text-white mt-0.5" dir="ltr">
                    {apkStatus?.verified ? apkStatus.versionCode : '—'}
                  </div>
                </div>
                <div className="rounded-xl bg-white/[0.04] border border-white/8 px-3 py-2.5">
                  <div className="text-[10.5px] text-zinc-400">
                    {lang === 'ar' ? 'حجم APK' : 'APK Size'}
                  </div>
                  <div className="font-display-num text-sm font-bold text-white mt-0.5" dir="ltr">
                    {apkStatus?.verified ? apkStatus.sizeLabel : '—'}
                  </div>
                </div>
                <div className="rounded-xl bg-white/[0.04] border border-white/8 px-3 py-2.5">
                  <div className="text-[10.5px] text-zinc-400">
                    {lang === 'ar' ? 'آخر تحديث' : 'Last Updated'}
                  </div>
                  <div className="text-[11px] font-semibold text-white mt-0.5 truncate">
                    {apkStatus?.verified
                      ? formatReleaseDate(apkStatus.publishedAt || apkStatus.updatedAt, lang)
                      : '—'}
                  </div>
                </div>
              </div>

              {/* Honest warning when the published signed APK binary bundles an older web build */}
              {hasWebParityMismatch && (
                <div
                  data-testid="apk-web-parity-warning"
                  role="alert"
                  className="rounded-xl bg-amber-500/12 border border-amber-400/35 p-3.5 flex items-start gap-2.5 text-xs text-amber-100 leading-relaxed"
                >
                  <AlertTriangle size={17} className="shrink-0 mt-0.5 text-amber-300" />
                  <div className="space-y-1">
                    <div className="font-bold text-amber-200">
                      {lang === 'ar'
                        ? 'تنبيه تقني: ملف APK المنشور حالياً أقدم من تحديثات الموقع'
                        : 'Notice: Published APK binary predates the latest website build'}
                    </div>
                    <p className="text-amber-100/90">
                      {lang === 'ar'
                        ? `ملف APK الموقّع الحالي (v${apkStatus?.version} · Build ${apkStatus?.versionCode}) يحتوي على حزمة الويب (${webParity?.apkWebBundle}) بينما نسخة الموقع الحالية هي (${webParity?.currentWebBundle}). لبث التحديثات الجديدة داخل APK يجب إعادة بناء الحزمة وتوقيعها بمشروع Android ومفتاح التوقيع الأصلي ثم نشرها عبر أمر npm run release:publish.`
                        : `The signed APK on disk (v${apkStatus?.version} · Build ${apkStatus?.versionCode}) bundles (${webParity?.apkWebBundle}), while the live website build is (${webParity?.currentWebBundle}). Rebuild and re-sign from the original Android project and keystore, then publish with npm run release:publish.`}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {isEmbeddedApk ? (
              <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/25 p-5 text-sm text-emerald-100">
                {lang === 'ar'
                  ? 'أنت تشغّل تطبيق DRIVE OS المثبت محلياً بالفعل.'
                  : 'You are already running the installed DRIVE OS APK.'}
              </div>
            ) : isIos ? (
              <div className="space-y-3">
                <div className="rounded-2xl bg-amber-500/10 border border-amber-500/30 p-4 flex items-start gap-3">
                  <AlertCircle size={20} className="text-amber-300 shrink-0 mt-0.5" />
                  <p className="text-xs text-amber-100 leading-relaxed">
                    {lang === 'ar'
                      ? 'تم اكتشاف جهاز iPhone أو iPad (Safari). نظام iOS لا يدعم تثبيت ملفات APK الخاصة بنظام Android. انسخ رابط الإصدار المحدّث أدناه وافتحه من شاشة السيارة أو هاتف Android لتحميل التطبيق.'
                      : 'Detected iPhone/iPad (Safari). iOS does not install Android APK files. Copy the versioned release link below and open it on your Android car screen or phone.'}
                  </p>
                </div>
                {hasVerifiedRelease && (
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => void handleCopyDirectLink()}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/16 border border-white/15 text-xs font-semibold text-white"
                    >
                      {copiedLink ? <Check size={14} className="text-emerald-300" /> : <Copy size={14} />}
                      <span>
                        {copiedLink
                          ? lang === 'ar'
                            ? 'تم نسخ الرابط'
                            : 'Link copied'
                          : lang === 'ar'
                            ? `نسخ رابط الإصدار v${apkStatus?.version}`
                            : `Copy v${apkStatus?.version} link`}
                      </span>
                    </button>
                    <a
                      data-testid="direct-versioned-link"
                      href={versionedDirectUrl}
                      download={versionedFileName}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold underline underline-offset-4"
                      style={{ color: config.accentColor }}
                    >
                      <ExternalLink size={13} />
                      <span dir="ltr">{versionedFileName}</span>
                    </a>
                  </div>
                )}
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
                    data-testid="primary-download-btn"
                    disabled={isBusy || checking || !hasVerifiedRelease}
                    onClick={() => void handleDirectDownload()}
                    className="inline-flex items-center justify-center gap-3 px-7 py-4 rounded-2xl text-base font-bold text-white shadow-lg transition-all hover:opacity-95 active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed w-full sm:w-auto cursor-pointer"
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
                          ? 'جارٍ التحقق من أحدث إصدار...'
                          : 'Checking latest release...'
                        : downloadPhase === 'downloading'
                          ? lang === 'ar'
                            ? `جارٍ التحميل... ${progressPct}%`
                            : `Downloading... ${progressPct}%`
                          : downloadPhase === 'verifying'
                            ? lang === 'ar'
                              ? 'جارٍ التحقق من بصمة SHA-256...'
                              : 'Verifying SHA-256...'
                            : !hasVerifiedRelease
                              ? lang === 'ar'
                                ? 'الإصدار غير متاح حالياً'
                                : 'Release unavailable'
                              : downloadPhase === 'error'
                                ? lang === 'ar'
                                  ? `إعادة المحاولة (v${apkStatus?.version})`
                                  : `Retry Download (v${apkStatus?.version})`
                                : lang === 'ar'
                                  ? `تحميل DRIVE OS (v${apkStatus?.version} · Build ${apkStatus?.versionCode})`
                                  : `Download DRIVE OS (v${apkStatus?.version} · Build ${apkStatus?.versionCode})`}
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

                  {hasVerifiedRelease && !isBusy && (
                    <button
                      type="button"
                      onClick={() => void handleCopyDirectLink()}
                      className="inline-flex items-center gap-1.5 px-4 py-3.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-zinc-200"
                    >
                      {copiedLink ? <Check size={14} className="text-emerald-300" /> : <Copy size={14} />}
                      <span>
                        {copiedLink
                          ? lang === 'ar'
                            ? 'تم النسخ'
                            : 'Copied'
                          : lang === 'ar'
                            ? 'نسخ رابط الإصدار'
                            : 'Copy link'}
                      </span>
                    </button>
                  )}
                </div>

                {/* Live Download Progress Bar */}
                {isBusy && (
                  <div className="rounded-xl bg-white/[0.04] border border-white/10 p-3.5 space-y-2">
                    <div className="flex items-center justify-between text-xs text-zinc-300 font-display-num">
                      <span dir="ltr">{versionedFileName}</span>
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
                    data-testid="download-complete-banner"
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

                {/* Versioned Direct Anchor Fallback for Android Chrome / Head-Unit DownloadManager */}
                {hasVerifiedRelease && (
                  <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400 pt-1">
                    <span>
                      {lang === 'ar'
                        ? 'إذا لم يبدأ الحفظ تلقائياً على شاشة السيارة:'
                        : 'If auto-save does not start on your head unit:'}
                    </span>
                    <a
                      data-testid="direct-versioned-link"
                      href={versionedDirectUrl}
                      download={versionedFileName}
                      className="inline-flex items-center gap-1 font-semibold underline underline-offset-4 hover:opacity-85 transition-opacity"
                      style={{ color: config.accentColor }}
                    >
                      <ExternalLink size={13} />
                      <span dir="ltr">{versionedFileName}</span>
                    </a>
                  </div>
                )}
              </div>
            )}

            {/* Official binary verification details (always displayed across Android/Desktop/iOS) */}
            {apkStatus?.sha256 && (
              <div className="rounded-xl bg-white/[0.03] border border-white/8 p-3.5 text-[11px] text-zinc-400 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>{lang === 'ar' ? 'ملف التحميل الرسمي:' : 'Release file:'}</span>
                  <span className="font-mono text-zinc-200 break-all" dir="ltr">
                    {apkStatus.fileName}
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>{lang === 'ar' ? 'الحزمة والإصدار:' : 'Package & Version:'}</span>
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
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>{lang === 'ar' ? 'توافق النظام:' : 'Compatibility:'}</span>
                  <span className="font-mono text-zinc-300" dir="ltr">
                    {apkStatus.minAndroid} → {apkStatus.targetAndroid}
                  </span>
                </div>
                {apkStatus.previousReleases && apkStatus.previousReleases.length > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/8">
                    <span>{lang === 'ar' ? 'النسخ الاحتياطية المؤرشفة:' : 'Archived backups:'}</span>
                    <span className="text-zinc-300">
                      {lang === 'ar'
                        ? `${apkStatus.previousReleases.length} إصدار سابق محفوظ احتياطياً (غير افتراضي)`
                        : `${apkStatus.previousReleases.length} previous version(s) kept as backup`}
                    </span>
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
