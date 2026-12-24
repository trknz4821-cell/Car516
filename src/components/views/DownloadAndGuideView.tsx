import React, { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  Download,
  ExternalLink,
  Info,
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

const FAQ_ITEMS = [
  {
    qAr: 'هل ملف التحميل هنا APK جاهز أم مشروع Android Studio؟',
    qEn: 'Is the download a binary APK or an Android Studio project?',
    aAr: 'بيئة الاستضافة الحالية لا تضم أدوات Android SDK / Gradle لبناء ملف APK ثنائي موقّع، لذلك نوفر لك مشروع Android Studio (Kotlin/Gradle) كاملاً وجاهزاً للبناء بنقرة واحدة مع دمج إعدادات تصميمك الحالي داخله. إذا قام مدير المنصة برفع رابط APK ثنائي من لوحة الإدارة، سيتحول الزر تلقائياً لتحميله مباشرة.',
    aEn: 'This cloud host does not ship Android SDK / Gradle to compile a signed binary APK. Instead, we generate a real, buildable Kotlin/Gradle Android Studio project preloaded with your current design. Once an admin attaches a signed binary APK URL in the Admin Panel, the button switches to direct APK download.',
  },
  {
    qAr: 'هل يعمل DRIVE OS على كل شاشات السيارات وAndroid TV؟',
    qEn: 'Does DRIVE OS work on every car screen and Android TV?',
    aAr: 'يعمل على شاشات السيارات بنظام Android (9.0+) وأجهزة Android Automotive وAndroid TV التي تسمح بتثبيت تطبيقات خارجية. لا يمكن تثبيت ملفات APK على الشاشات المغلقة التي لا تعمل بنظام Android (مثل بعض أنظمة المصنع الأصلية دون وسيط).',
    aEn: 'It supports Android 9.0+ head units, compatible Android Automotive displays, and Android TV devices that allow app installation. Closed proprietary OEM head units without Android cannot install APKs.',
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
  const [downloading, setDownloading] = useState(false);
  const [downloadNote, setDownloadNote] = useState<string | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const handleDownloadProjectWithConfig = async () => {
    if (release.isBinaryAvailable && release.apkDownloadUrl.startsWith('http')) {
      window.open(release.apkDownloadUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    setDownloading(true);
    setDownloadNote(null);
    try {
      const response = await fetch('/api/android-project.zip', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ config }),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `DRIVE_OS_Android_v${release.version}.zip`;
      a.click();
      URL.revokeObjectURL(url);
      setDownloadNote(
        lang === 'ar'
          ? 'تم تحميل مشروع Android Studio متضمناً تصميمك الحالي (assets/driveos-config.json).'
          : 'Downloaded Android Studio project preloaded with your current design.',
      );
    } catch {
      setDownloadNote(
        lang === 'ar'
          ? 'تعذر إنشاء الحزمة حالياً. يرجى إعادة المحاولة.'
          : 'Could not generate project archive. Please retry.',
      );
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-8 pb-16">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white">
            {lang === 'ar' ? 'تطبيق DRIVE OS ودليل التثبيت' : 'DRIVE OS App & Setup Guide'}
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            {lang === 'ar'
              ? 'متوافق مع شاشات Android الأفقية وأجهزة Android TV الداعمة للتثبيت.'
              : 'Built for landscape Android head units and compatible Android TV devices.'}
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
            <div className="lg:col-span-5 relative min-h-[260px]">
              <img
                src={CAR_ASSETS.heroCockpit}
                alt="DRIVE OS Android display preview"
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
              <div className="absolute bottom-5 inset-x-5">
                <div className="font-semibold text-xl text-white" style={{ fontFamily: 'Outfit, sans-serif' }}>
                  DRIVE OS Launcher
                </div>
                <div className="text-xs text-zinc-300 mt-1 font-display-num">
                  v{release.version} · {release.releaseDate}
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 p-6 md:p-8 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-300">
                  <span>{lang === 'ar' ? 'الإصدار:' : 'Version:'} <strong className="font-display-num text-white">{release.version}</strong></span>
                  <span className="text-zinc-600">·</span>
                  <span>{release.releaseDate}</span>
                  <span className="text-zinc-600">·</span>
                  <span>{release.fileSizeLabel}</span>
                </div>

                <p className="text-sm text-zinc-300 leading-relaxed">
                  {lang === 'ar' ? release.notesAr : release.notesEn}
                </p>

                {!release.isBinaryAvailable && (
                  <div className="flex items-start gap-3 p-4 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-100 leading-relaxed">
                    <Info size={16} className="shrink-0 mt-0.5 text-amber-300" />
                    <div>
                      {lang === 'ar'
                        ? 'ملاحظة شفافية: لا يتم تقديم ملف APK فارغ أو وهمي. الزر أدناه يُنشئ لك حزمة مشروع Android Studio حقيقية تحتوي على MainActivity.kt وBootReceiver.kt وAndroidManifest.xml وإعدادات تصميمك الحالي لبناء APK موقّع فوراً على جهازك.'
                        : 'Transparency note: We never ship a fake or empty APK. The button below generates a real Kotlin/Gradle Android Studio project containing MainActivity.kt, BootReceiver.kt, AndroidManifest.xml, and your embedded design JSON ready to compile into a signed APK.'}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-zinc-300">
                  <div className="flex items-center gap-2">
                    <Smartphone size={15} className="text-zinc-400" />
                    <span>{release.minAndroid}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Tv size={15} className="text-zinc-400" />
                    <span>{lang === 'ar' ? 'يدعم الريموت والأسهم (D-Pad)' : 'Supports D-Pad & Remote'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <ShieldCheck size={15} className="text-zinc-400" />
                    <span>{lang === 'ar' ? 'إقلاع تلقائي اختياري BOOT_COMPLETED' : 'Optional boot auto-launch'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 size={15} className="text-zinc-400" />
                    <span>{lang === 'ar' ? 'عرض التطبيقات المثبتة فعلياً' : 'Real PackageManager apps'}</span>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={downloading}
                    onClick={handleDownloadProjectWithConfig}
                    className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl text-sm font-semibold text-white transition-opacity hover:opacity-95 disabled:opacity-60"
                    style={{ backgroundColor: config.accentColor }}
                  >
                    <Download size={17} />
                    <span>
                      {release.isBinaryAvailable
                        ? lang === 'ar'
                          ? `تحميل APK (${release.version})`
                          : `Download APK (${release.version})`
                        : downloading
                          ? lang === 'ar'
                            ? 'جاري تجهيز مشروع Android...'
                            : 'Generating project...'
                          : lang === 'ar'
                            ? 'تحميل مشروع Android APK (.zip)'
                            : 'Download Android APK Project (.zip)'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onModeChange('guide')}
                    className="inline-flex items-center gap-1.5 px-4 py-3.5 rounded-xl text-sm font-medium bg-white/8 text-zinc-200 hover:bg-white/14"
                  >
                    <ExternalLink size={15} />
                    <span>{lang === 'ar' ? 'خطوات البناء والتثبيت' : 'Build & Install Steps'}</span>
                  </button>
                </div>
                {downloadNote && (
                  <p className="text-xs text-emerald-300">{downloadNote}</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {mode === 'guide' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {[
            {
              step: '01',
              titleAr: 'بناء ملف APK من Android Studio',
              titleEn: 'Build the APK in Android Studio',
              bodyAr:
                'بعد تحميل حزمة ZIP، فك الضغط وافتح مجلد DRIVE_OS_Android داخل Android Studio. انتظر اكتمال مزامنة Gradle ثم اختر Build → Build APK(s) للحصول على app-debug.apk أو Generate Signed APK لإصدار موقّع.',
              bodyEn:
                'Extract the downloaded ZIP and open DRIVE_OS_Android in Android Studio. Let Gradle sync, then choose Build → Build APK(s) for testing or Generate Signed Bundle/APK for production.',
            },
            {
              step: '02',
              titleAr: 'التثبيت على شاشة السيارة أو Android TV',
              titleEn: 'Install on Car Display or Android TV',
              bodyAr:
                'انقل ملف APK عبر USB أو ADB إلى الشاشة المتوافقة، فعّل خيار «تثبيت التطبيقات من مصادر غير معروفة» لتطبيق مدير الملفات، ثم افتح الملف وأكمل التثبيت.',
              bodyEn:
                'Transfer the APK via USB or ADB to your compatible Android display, allow unknown app sources for your file manager, and tap to install.',
            },
            {
              step: '03',
              titleAr: 'منح الصلاحيات عند الحاجة فقط',
              titleEn: 'Grant Permissions Only When Needed',
              bodyAr:
                'اسمح بصلاحية الموقع لحساب مواقيت الصلاة والطقس وسرعة GPS بدقة. التطبيق لا يطلب صلاحيات غير ضرورية ولا يشارك موقعك مع أي طرف خارجي.',
              bodyEn:
                'Grant location permission to power GPS speed, local prayer times, and weather. No unnecessary permissions are requested.',
            },
            {
              step: '04',
              titleAr: 'تعيين DRIVE OS كواجهة رئيسية والتشغيل التلقائي',
              titleEn: 'Default Launcher & Boot Auto-Launch',
              bodyAr:
                'على الأجهزة التي تسمح بتغيير اللانشر، افتح إعدادات التطبيقات الافتراضية واختر DRIVE OS كتطبيق شاشة رئيسية. يتضمن المشروع مستقبل BOOT_COMPLETED للعودة عند تشغيل الشاشة. بالنسبة لأحداث ACC فهي تعتمد على دعم الشركة المصنّعة للشاشة.',
              bodyEn:
                'On devices allowing home app replacement, select DRIVE OS under Default Home App. BootReceiver supports auto-launch after boot. ACC power events depend on specific head-unit hardware support.',
            },
          ].map((item) => (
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
