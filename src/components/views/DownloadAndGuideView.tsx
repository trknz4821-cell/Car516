import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Download,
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
}

function detectIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/i.test(ua)) return true;
  if (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) return true;
  return false;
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
    qAr: 'كيف يعمل GPS وتحديد المدينة؟',
    qEn: 'How does GPS and city detection work?',
    aAr: 'يستخدم التطبيق خدمات الموقع الأصلية في Android لدمج GPS والشبكة بأعلى دقة متاحة، ويعرض دقة التحديد بالمتر ويرفض الإحداثيات القديمة. عند انتقال السيارة لمدينة أخرى تتحدث المدينة والطقس ومواقيت الصلاة تلقائياً، كما يمكنك اختيار المدينة يدوياً في أي وقت.',
    aEn: 'The app uses native Android Location Services to fuse GPS and network providers at highest available accuracy, shows accuracy in meters, rejects stale fixes, and automatically updates city, weather, and prayer times when moving between cities. Manual city selection is always available.',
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
  const [downloadStarted, setDownloadStarted] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const isEmbeddedApk =
    typeof window !== 'undefined' && window.location.hostname === 'appassets.driveos.local';

  useEffect(() => {
    if (isEmbeddedApk) return;
    const controller = new AbortController();
    setChecking(true);
    fetch('/api/apk-status', { cache: 'no-store', signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: ApkStatusResponse | null) => {
        setApkStatus(data);
        setStatusError(null);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setStatusError(
            lang === 'ar'
              ? 'تعذر التحقق من حالة الملف حالياً. يمكنك إعادة المحاولة.'
              : 'Could not check APK status right now.',
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setChecking(false);
      });
    return () => controller.abort();
  }, [isEmbeddedApk, lang]);

  const handleDirectDownload = () => {
    setStatusError(null);
    setDownloadStarted(true);
    const link = document.createElement('a');
    link.href = '/api/download/apk';
    link.setAttribute('download', 'DRIVE-OS.apk');
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const installSteps = [
    {
      step: '01',
      titleAr: 'التحميل المجاني المباشر لملف DRIVE-OS.apk',
      titleEn: 'Direct Free Download of DRIVE-OS.apk',
      bodyAr: 'اضغط على زر «تحميل DRIVE OS APK مجاناً» ليبدأ تنزيل الملف مباشرة في المتصفح بدون حساب وبدون ملفات مضغوطة.',
      bodyEn: 'Tap the free download button to stream DRIVE-OS.apk directly in your browser without any account or ZIP file.',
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
                  <div className="rounded-xl bg-amber-500/12 border border-amber-500/30 p-3 text-xs text-amber-100">
                    {statusError}
                  </div>
                )}

                <button
                  type="button"
                  disabled={checking || (apkStatus !== null && !apkStatus.verified)}
                  onClick={handleDirectDownload}
                  className="inline-flex items-center justify-center gap-3 px-8 py-4 rounded-2xl text-base font-bold text-white shadow-lg transition-all hover:opacity-95 disabled:opacity-50 w-full sm:w-auto"
                  style={{ backgroundColor: config.accentColor }}
                >
                  {checking ? <Loader2 size={18} className="animate-spin" /> : <Download size={20} />}
                  <span>
                    {lang === 'ar' ? 'تحميل DRIVE OS APK مجاناً' : 'Download DRIVE-OS.apk Free'}
                  </span>
                </button>

                {downloadStarted && (
                  <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/25 p-3.5 text-xs text-emerald-100">
                    {lang === 'ar'
                      ? 'بدأ تنزيل ملف DRIVE-OS.apk مباشرة في المتصفح. بعد اكتماله اضغط عليه للتثبيت.'
                      : 'Direct download of DRIVE-OS.apk started. Tap the completed file to install.'}
                  </div>
                )}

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
