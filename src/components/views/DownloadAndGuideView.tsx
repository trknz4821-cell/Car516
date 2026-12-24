import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Download,
  ExternalLink,
  Loader2,
  ShieldCheck,
  Smartphone,
  Tv,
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
  downloadUrl: string;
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
  error?: string;
}

type DownloadUiState = 'idle' | 'started';

function detectIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/i.test(ua)) return true;
  if (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) return true;
  return false;
}

function isExternalApkUrl(url: string | undefined): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  return /^https:\/\/.+\.apk(\?.*)?$/i.test(trimmed) && !trimmed.includes('android-project.zip');
}

const FAQ_ITEMS = [
  {
    qAr: 'هل يتم تحميل تطبيق DRIVE OS كملف APK مباشر بدون فك ضغط؟',
    qEn: 'Does DRIVE OS download as a direct APK without unzipping?',
    aAr: 'نعم. عند الضغط على زر «تحميل التطبيق الآن» يبدأ المتصفح فوراً بتنزيل ملف DRIVE-OS.apk الحقيقي والموقّع رقمياً مباشرة إلى مجلد التنزيلات، دون أي ملفات مضغوطة ZIP أو خطوات فك ضغط.',
    aEn: 'Yes. Clicking Download App Now immediately downloads the signed DRIVE-OS.apk directly to your browser Downloads folder with no ZIP archives or unzipping required.',
  },
  {
    qAr: 'لماذا لا أستطيع تحميل ملف APK على جهاز iPhone أو iPad؟',
    qEn: 'Why can’t I install the APK on iPhone or iPad?',
    aAr: 'نظام iOS من Apple لا يدعم تثبيت ملفات Android APK. تطبيق DRIVE OS APK مخصص لشاشات السيارات وأجهزة Android TV وهواتف Android المتوافقة فقط.',
    aEn: 'Apple iOS does not support installing Android APK files. DRIVE OS APK is built exclusively for Android car displays, Android TV, and compatible Android phones.',
  },
  {
    qAr: 'هل يعمل DRIVE OS على كل شاشات السيارات وAndroid TV؟',
    qEn: 'Does DRIVE OS work on every car screen and Android TV?',
    aAr: 'يعمل على شاشات السيارات بنظام Android (8.0+) وأجهزة Android Automotive وAndroid TV التي تسمح بتثبيت تطبيقات خارجية. لا يمكن تثبيت ملفات APK على الشاشات المغلقة التي لا تعمل بنظام Android.',
    aEn: 'It supports Android 8.0+ head units, compatible Android Automotive displays, and Android TV devices that allow app installation. Closed proprietary OEM head units without Android cannot install APKs.',
  },
  {
    qAr: 'كيف يتم حساب سرعة السيارة؟ وهل يتصل بـ OBD-II؟',
    qEn: 'How is speed calculated? Does it connect to OBD-II?',
    aAr: 'تعتمد قراءة السرعة حصرياً على حساس GPS في الجهاز عند منح الإذن، مع إظهار دقة الإشارة. لا ندّعي الاتصال بحساسات السيارة أو منفذ OBD-II إلا عند إضافة ربط عتادي مخصص.',
    aEn: 'Speed is read exclusively from device GPS when permission is granted, with accuracy displayed. We never claim OBD-II or CAN-bus connectivity without dedicated hardware integration.',
  },
  {
    qAr: 'هل تعمل الأذكار ومواقيت الصلاة دون إنترنت؟',
    qEn: 'Do Adhkar and prayer times work offline?',
    aAr: 'نعم. تُحسب مواقيت الصلاة محلياً بمعادلات فلكية دقيقة وتُخزن مكتبة الأذكار وقائمة الانتظار محلياً على جهازك دون الحاجة لاتصال دائم بالإنترنت.',
    aEn: 'Yes. Prayer times are computed locally via astronomical equations and the Adhkar library and queue state are persisted locally without requiring internet access.',
  },
  {
    qAr: 'كيف أعود للواجهة الأصلية بعد تعيين DRIVE OS كواجهة رئيسية؟',
    qEn: 'How do I return to my stock launcher?',
    aAr: 'من إعدادات Android ← التطبيقات ← التطبيقات الافتراضية ← تطبيق الشاشة الرئيسية، يمكنك التبديل فوراً بين DRIVE OS وواجهة جهازك الأصلية في أي وقت.',
    aEn: 'Open Android Settings → Apps → Default Apps → Home App to switch instantly back to your original launcher at any time.',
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
  const [checkingApk, setCheckingApk] = useState(true);
  const [downloadState, setDownloadState] = useState<DownloadUiState>('idle');
  const [isEmbeddedApk] = useState<boolean>(
    () => typeof window !== 'undefined' && window.location.hostname === 'appassets.driveos.local',
  );
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    if (isEmbeddedApk) {
      setCheckingApk(false);
      return;
    }
    let active = true;
    setCheckingApk(true);
    fetch('/api/apk-status', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((data: ApkStatusResponse) => {
        if (active) setApkStatus(data);
      })
      .catch(() => {
        if (active) setApkStatus(null);
      })
      .finally(() => {
        if (active) setCheckingApk(false);
      });
    return () => {
      active = false;
    };
  }, [isEmbeddedApk]);

  const hasExternalApk = isExternalApkUrl(release.apkDownloadUrl);
  const localVerified = Boolean(apkStatus?.available && apkStatus?.verified);
  const canDownload = localVerified || hasExternalApk;
  const directApkUrl = hasExternalApk
    ? release.apkDownloadUrl.trim()
    : apkStatus?.downloadUrl || '/download/DRIVE-OS.apk';

  const displayVersion = hasExternalApk
    ? release.version
    : apkStatus?.version || release.version;
  const displaySize = hasExternalApk
    ? release.fileSizeLabel
    : apkStatus?.sizeLabel || release.fileSizeLabel;
  const displayMinAndroid = apkStatus?.minAndroid || release.minAndroid;
  const displayShaShort = apkStatus?.sha256 ? `${apkStatus.sha256.slice(0, 12)}…` : '';

  const installSteps = [
    {
      step: '01',
      titleAr: 'تحميل ملف DRIVE-OS.apk',
      titleEn: 'Download DRIVE-OS.apk',
      bodyAr: 'اضغط على زر «تحميل التطبيق الآن» وانتظر اكتمال شريط التنزيل في المتصفح (Chrome أو Samsung Internet أو أي متصفح Android متوافق).',
      bodyEn: 'Tap Download App Now and wait for the native browser download bar to complete in Chrome, Samsung Internet, or any compatible Android browser.',
    },
    {
      step: '02',
      titleAr: 'فتح الملف من التنزيلات',
      titleEn: 'Open From Downloads',
      bodyAr: 'بعد اكتمال التنزيل، اضغط على إشعار الاكتمال أو افتح مجلد التنزيلات في جهازك ثم اختر الملف DRIVE-OS.apk.',
      bodyEn: 'Once complete, tap the download notification or open your device Downloads folder and select DRIVE-OS.apk.',
    },
    {
      step: '03',
      titleAr: 'السماح بالتثبيت وتثبيت التطبيق',
      titleEn: 'Allow & Install',
      bodyAr: 'إذا طلب النظام الإذن، فعّل خيار «السماح بتثبيت التطبيقات من هذا المصدر» للمتصفح، ثم اضغط «تثبيت» لتظهر أيقونة DRIVE OS على جهازك.',
      bodyEn: 'If prompted, allow "Install unknown apps" for your browser, then tap Install to add DRIVE OS to your device.',
    },
    {
      step: '04',
      titleAr: 'تشغيل التطبيق ومنح الصلاحيات',
      titleEn: 'Launch & Configure',
      bodyAr: 'افتح تطبيق DRIVE OS، واسمح بصلاحية الموقع لحساب سرعة GPS ومواقيت الصلاة والطقس بدقة، ويمكنك تعيينه كواجهة رئيسية من إعدادات Android.',
      bodyEn: 'Open DRIVE OS, allow location permission for GPS speed, prayer times, and weather, and optionally select it as your Home launcher in Android settings.',
    },
  ];

  return (
    <div className="space-y-8 pb-16">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white">
            {lang === 'ar' ? 'تطبيق DRIVE OS ودليل التثبيت' : 'DRIVE OS App & Setup Guide'}
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            {lang === 'ar'
              ? 'تنزيل مباشر لملف DRIVE-OS.apk الموقّع لشاشات Android الأفقية وأجهزة Android TV.'
              : 'Direct download of the signed DRIVE-OS.apk for landscape Android head units and Android TV.'}
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-white/[0.04] rounded-xl border border-white/8 w-fit">
          {(
            [
              ['download', lang === 'ar' ? 'تحميل APK' : 'Download'],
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
        <div className="space-y-6">
          <div className="glass-panel rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
            {/* App visual preview */}
            <div className="lg:col-span-5 relative min-h-[280px]">
              <img
                src={CAR_ASSETS.heroCockpit}
                alt="DRIVE OS Android display preview"
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-black/20" />
              <div className="absolute top-5 inset-x-5 flex items-center justify-between">
                <div
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-black/55 backdrop-blur-md border border-white/15"
                  style={{ fontFamily: 'Outfit, sans-serif' }}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: config.accentColor }}
                  />
                  <span className="text-xs font-bold tracking-[0.16em] text-white">DRIVE OS</span>
                </div>
                {localVerified && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/30 text-[11px] font-medium text-emerald-200 backdrop-blur-md">
                    <ShieldCheck size={13} />
                    <span>{lang === 'ar' ? 'APK موقّع' : 'Signed APK'}</span>
                  </span>
                )}
              </div>
              <div className="absolute bottom-5 inset-x-5">
                <div
                  className="font-semibold text-2xl text-white"
                  style={{ fontFamily: 'Outfit, sans-serif' }}
                >
                  DRIVE-OS.apk
                </div>
                <div className="text-xs text-zinc-300 mt-1 font-display-num flex flex-wrap items-center gap-2" dir="ltr">
                  <span>v{displayVersion}</span>
                  <span className="text-zinc-500">·</span>
                  <span>{displaySize}</span>
                  {apkStatus?.packageName && (
                    <>
                      <span className="text-zinc-500">·</span>
                      <span className="text-zinc-400">{apkStatus.packageName}</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Download controls & metadata */}
            <div className="lg:col-span-7 p-6 md:p-8 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-300">
                  <span>
                    {lang === 'ar' ? 'الإصدار:' : 'Version:'}{' '}
                    <strong className="font-display-num text-white inline-block" dir="ltr">{displayVersion}</strong>
                  </span>
                  <span className="text-zinc-600">·</span>
                  <span>
                    {lang === 'ar' ? 'الحجم الفعلي:' : 'File size:'}{' '}
                    <strong className="font-display-num text-white inline-block" dir="ltr">{displaySize}</strong>
                  </span>
                  <span className="text-zinc-600">·</span>
                  <span className="font-display-num inline-block" dir="ltr">{release.releaseDate}</span>
                </div>

                <p className="text-sm text-zinc-300 leading-relaxed">
                  {lang === 'ar' ? release.notesAr : release.notesEn}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-zinc-300">
                  <div className="flex items-center gap-2">
                    <Smartphone size={15} className="text-zinc-400 shrink-0" />
                    <span dir="ltr">{displayMinAndroid}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Tv size={15} className="text-zinc-400 shrink-0" />
                    <span>{lang === 'ar' ? 'يدعم الريموت والأسهم (D-Pad)' : 'Supports D-Pad & Remote'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <ShieldCheck size={15} className="text-zinc-400 shrink-0" />
                    <span>
                      {apkStatus?.signatureScheme
                        ? lang === 'ar'
                          ? `توقيع رقمي متحقق (${apkStatus.signatureScheme})`
                          : `Verified (${apkStatus.signatureScheme})`
                        : lang === 'ar'
                          ? 'توقيع رقمي جاهز للتثبيت'
                          : 'Digitally signed APK'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 size={15} className="text-zinc-400 shrink-0" />
                    <span>
                      {lang === 'ar'
                        ? 'تثبيت مباشر بدون فك ضغط'
                        : 'Direct install, no unzipping'}
                    </span>
                  </div>
                </div>

                {displayShaShort && (
                  <div className="text-[11px] text-zinc-500 font-mono">
                    <span dir="ltr" className="inline-block">
                      SHA-256: <span className="text-zinc-400">{displayShaShort}</span>
                    </span>
                  </div>
                )}
              </div>

              {/* Action area: iOS warning vs Verified direct APK download */}
              <div className="space-y-4">
                {isEmbeddedApk ? (
                  <div className="flex items-start gap-3 p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-100 leading-relaxed">
                    <CheckCircle2 size={17} className="shrink-0 mt-0.5 text-emerald-300" />
                    <span>
                      {lang === 'ar'
                        ? `أنت تستخدم تطبيق DRIVE OS المثبت حالياً (الإصدار ${displayVersion}) وتعمل جميع الملفات والواجهات محلياً دون الحاجة لاتصال دائم بالإنترنت.`
                        : `You are running the installed DRIVE OS app (v${displayVersion}) with all UI assets bundled locally for instant offline launch.`}
                    </span>
                  </div>
                ) : isIos ? (
                  <div className="rounded-2xl bg-amber-500/10 border border-amber-500/30 p-5 space-y-2.5">
                    <div className="flex items-start gap-3">
                      <AlertCircle size={20} className="text-amber-300 shrink-0 mt-0.5" />
                      <div className="space-y-1.5">
                        <div className="text-sm font-bold text-amber-100">
                          {lang === 'ar'
                            ? 'تطبيق DRIVE OS مخصص لأجهزة Android'
                            : 'DRIVE OS APK is for Android devices'}
                        </div>
                        <p className="text-xs text-amber-100/85 leading-relaxed">
                          {lang === 'ar'
                            ? 'تم اكتشاف أنك تستخدم جهاز iPhone أو iPad. نظام iOS لا يدعم تثبيت ملفات APK الخاصة بنظام Android، لذلك تم تعطيل تنزيل الملف على هذا الجهاز. لتحميل وتثبيت التطبيق، افتح هذه الصفحة من شاشة السيارة أو هاتف يعمل بنظام Android باستخدام Chrome أو Samsung Internet.'
                            : 'It looks like you are using an iPhone or iPad. Apple iOS does not support installing Android APK files, so APK download is disabled on this device. Open this page on an Android car display or Android phone using Chrome or Samsung Internet to install DRIVE-OS.apk.'}
                        </p>
                      </div>
                    </div>
                  </div>
                ) : checkingApk && !hasExternalApk ? (
                  <div className="inline-flex items-center gap-2.5 px-6 py-4 rounded-xl bg-white/8 text-sm text-zinc-300">
                    <Loader2 size={18} className="animate-spin" />
                    <span>
                      {lang === 'ar'
                        ? 'جاري التحقق من سلامة ملف DRIVE-OS.apk...'
                        : 'Verifying DRIVE-OS.apk integrity...'}
                    </span>
                  </div>
                ) : !canDownload ? (
                  <div className="flex items-start gap-3 p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-100 leading-relaxed">
                    <AlertCircle size={17} className="shrink-0 mt-0.5 text-red-300" />
                    <span>
                      {lang === 'ar'
                        ? 'ملف DRIVE-OS.apk غير متاح أو لم يجتز فحص السلامة حالياً. يرجى المحاولة لاحقاً.'
                        : 'DRIVE-OS.apk is currently unavailable or failed verification. Please try again later.'}
                    </span>
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                    <a
                      href={directApkUrl}
                      download="DRIVE-OS.apk"
                      onClick={() => setDownloadState('started')}
                      className="inline-flex items-center justify-center gap-3 px-8 py-4 rounded-2xl text-base font-bold text-white shadow-lg transition-all hover:opacity-95 active:scale-[0.99]"
                      style={{ backgroundColor: config.accentColor }}
                    >
                      <Download size={20} />
                      <span>
                        {lang === 'ar' ? 'تحميل التطبيق الآن' : 'Download App Now'}
                      </span>
                      <span
                        className="text-xs font-medium text-white/80 font-display-num"
                        style={{ fontFamily: 'Outfit, sans-serif' }}
                      >
                        DRIVE-OS.apk
                      </span>
                    </a>
                    <button
                      type="button"
                      onClick={() => onModeChange('guide')}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-4 rounded-2xl text-sm font-medium bg-white/8 text-zinc-200 hover:bg-white/14 transition-colors"
                    >
                      <ExternalLink size={15} />
                      <span>{lang === 'ar' ? 'شرح التثبيت' : 'Install Guide'}</span>
                    </button>
                  </div>
                )}

                {!isIos && canDownload && downloadState === 'started' && (
                  <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-200 leading-relaxed">
                    <CheckCircle2 size={16} className="shrink-0 mt-0.5 text-emerald-300" />
                    <span>
                      {lang === 'ar'
                        ? 'بدأ تنزيل ملف DRIVE-OS.apk مباشرة من الخادم. راقب شريط تقدم التنزيل في المتصفح، وعند اكتماله اضغط على الملف في التنزيلات لتظهر شاشة تثبيت Android.'
                        : 'DRIVE-OS.apk download has started directly from the server. Track progress in your browser, then tap the file in Downloads to launch the Android installer.'}
                    </span>
                  </div>
                )}

                {!isIos && canDownload && downloadState === 'idle' && (
                  <p className="text-xs text-zinc-400">
                    {lang === 'ar'
                      ? 'الحالة: ملف DRIVE-OS.apk جاهز ومتحقق من توقيعه للتنزيل المباشر عبر Google Chrome و Samsung Internet ومتصفحات Android المتوافقة.'
                      : 'Status: Verified & signed DRIVE-OS.apk ready for direct download on Google Chrome, Samsung Internet, and compatible Android browsers.'}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Inline post-download instructions */}
          <div className="glass-panel rounded-3xl p-6 md:p-7 space-y-5">
            <h2 className="text-lg font-bold text-white">
              {lang === 'ar' ? 'تعليمات التثبيت بعد التنزيل' : 'Post-Download Installation Steps'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {installSteps.map((item) => (
                <div
                  key={item.step}
                  className="rounded-2xl bg-white/[0.03] border border-white/8 p-4 space-y-2"
                >
                  <div className="font-display-num text-xs text-zinc-400">{item.step}</div>
                  <h3 className="text-sm font-bold text-white">
                    {lang === 'ar' ? item.titleAr : item.titleEn}
                  </h3>
                  <p className="text-xs text-zinc-400 leading-relaxed">
                    {lang === 'ar' ? item.bodyAr : item.bodyEn}
                  </p>
                </div>
              ))}
            </div>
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
                    className={`shrink-0 text-zinc-400 transition-transform ${
                      expanded ? 'rotate-180' : ''
                    }`}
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
