import React from 'react';
import { ArrowLeft, ArrowRight, Compass, Download, Palette, Play, ShieldCheck, Smartphone, Tv } from 'lucide-react';
import { AppView, DhikrEntry, DriveDesignConfig, ThemePreset, WeatherData } from '../../types/driveos';
import { CAR_ASSETS } from '../../data/cars';
import { LiveCockpitScreen } from '../cockpit/LiveCockpitScreen';

interface HomeViewProps {
  config: DriveDesignConfig;
  themes: ThemePreset[];
  adhkarLibrary: DhikrEntry[];
  weather: WeatherData | null;
  weatherLoading: boolean;
  weatherError?: string | null;
  onRefreshWeather: () => void;
  onNavigate: (view: AppView) => void;
  onApplyTheme: (theme: ThemePreset) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  config,
  themes,
  adhkarLibrary,
  weather,
  weatherLoading,
  weatherError = null,
  onRefreshWeather,
  onNavigate,
  onApplyTheme,
}) => {
  const lang = config.language;
  const ArrowIcon = lang === 'ar' ? ArrowLeft : ArrowRight;

  return (
    <div className="space-y-20 md:space-y-28 pb-16">
      {/* Hero Section */}
      <section className="relative overflow-hidden rounded-3xl border border-white/10 min-h-[540px] flex items-end">
        <img
          src={CAR_ASSETS.heroCockpit}
          alt="DRIVE OS panoramic OLED automotive cockpit"
          className="absolute inset-0 w-full h-full object-cover object-center"
          referrerPolicy="no-referrer"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              lang === 'ar'
                ? 'linear-gradient(270deg, rgba(6,7,9,0.94) 0%, rgba(6,7,9,0.72) 52%, rgba(6,7,9,0.28) 100%)'
                : 'linear-gradient(90deg, rgba(6,7,9,0.94) 0%, rgba(6,7,9,0.72) 52%, rgba(6,7,9,0.28) 100%)',
          }}
        />
        <div className="relative z-10 p-7 sm:p-10 md:p-14 max-w-3xl space-y-6">
          <div className="text-xs font-medium tracking-[0.18em] text-zinc-300">
            DRIVE OS · {lang === 'ar' ? 'نظام تشغيل الواجهات الذكية للسيارات' : 'Smart Automotive Display Operating System'}
          </div>
          <h1
            className="text-3xl sm:text-5xl font-bold text-white leading-[1.22] tracking-tight"
            style={{ textWrap: 'balance' }}
          >
            {lang === 'ar'
              ? 'حوّل شاشة سيارتك إلى قمرة قيادة فاخرة من المستقبل.'
              : 'Transform your car display into a luxury cockpit from the future.'}
          </h1>
          <p className="text-base md:text-lg text-zinc-300 leading-relaxed max-w-2xl">
            {lang === 'ar'
              ? 'منصة متكاملة تجمع بين محرر تصميم مباشر، نظام أذكار ذكي دائم، مواقيت صلاة فلكية حسب موقعك، دعاء السفر بصوت واضح، وتطبيق Android APK حقيقي جاهز للتثبيت المباشر على شاشات السيارات وأجهزة Android TV.'
              : 'A complete platform uniting a live cockpit designer, non-repeating smart Adhkar, astronomical prayer times by location, voiced Travel Dua, and a real signed Android APK for direct installation on head units and Android TV.'}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('designer')}
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl text-sm font-semibold text-white transition-all hover:opacity-95"
              style={{ backgroundColor: config.accentColor }}
            >
              <Palette size={17} />
              <span>{lang === 'ar' ? 'ابدأ التصميم' : 'Start Designing'}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('cars')}
              className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl text-sm font-medium bg-white/10 text-white hover:bg-white/16 border border-white/12 transition-colors"
            >
              <Compass size={17} />
              <span>{lang === 'ar' ? 'استكشف السيارات' : 'Explore Cars'}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('download')}
              className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl text-sm font-medium bg-white/[0.06] text-zinc-100 hover:text-white hover:bg-white/12 border border-white/10 transition-colors"
            >
              <Download size={17} />
              <span>{lang === 'ar' ? 'تحميل التطبيق مجاناً · APK' : 'Download Free · APK'}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Live Interactive Cockpit Showcase */}
      <section className="space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <h2 className="text-2xl md:text-3xl font-bold text-white">
              {lang === 'ar' ? 'معاينة حيّة لشاشة DRIVE OS' : 'Live Interactive Cockpit Display'}
            </h2>
            <p className="text-sm text-zinc-400">
              {lang === 'ar'
                ? 'جرّب تبديل القالب، تفعيل GPS، دعاء السفر، والعد التنازلي الفعلي للصلاة القادمة.'
                : 'Switch themes live, enable GPS speed, open Travel Dua, and watch the next prayer countdown.'}
            </p>
          </div>
          <div className="flex flex-wrap lg:flex-nowrap items-center gap-2 shrink-0">
            {themes.slice(0, 4).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => onApplyTheme(t)}
                className={`px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap transition-colors border ${
                  config.themeId === t.id
                    ? 'bg-white/14 text-white border-white/25'
                    : 'bg-white/[0.03] text-zinc-400 border-white/8 hover:text-white'
                }`}
              >
                {lang === 'ar' ? t.nameAr : t.name}
              </button>
            ))}
            <button
              type="button"
              onClick={() => onNavigate('cockpit')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white whitespace-nowrap"
              style={{ backgroundColor: config.accentColor }}
            >
              <Play size={13} />
              <span>{lang === 'ar' ? 'ملء الشاشة' : 'Fullscreen'}</span>
            </button>
          </div>
        </div>

        <LiveCockpitScreen
          config={config}
          adhkarLibrary={adhkarLibrary}
          weather={weather}
          weatherLoading={weatherLoading}
          weatherError={weatherError}
          onRefreshWeather={onRefreshWeather}
          onOpenSettings={() => onNavigate('settings')}
          compactPreview
        />
      </section>

      {/* Core Capabilities (Asymmetric Editorial Grid) */}
      <section className="space-y-8">
        <div className="space-y-2">
          <h2 className="text-2xl md:text-3xl font-bold text-white">
            {lang === 'ar' ? 'مصمم للعمل الفعلي داخل سيارتك' : 'Engineered for real automotive use'}
          </h2>
          <p className="text-sm text-zinc-400">
            {lang === 'ar'
              ? 'كل وظيفة مرتبطة بمصدر بيانات حقيقي أو إعداد محلي دائم دون أي أرقام مختلقة.'
              : 'Every module connects to real device APIs, astronomical math, or persistent local storage.'}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
          <div className="md:col-span-7 glass-panel rounded-2xl p-6 md:p-8 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="font-display-num text-xs text-zinc-400">01</div>
              <h3 className="text-xl font-bold text-white">
                {lang === 'ar' ? 'محرر واجهات تفاعلي بمعاينة فورية' : 'Real-Time Cockpit Screen Designer'}
              </h3>
              <p className="text-sm text-zinc-400 leading-relaxed">
                {lang === 'ar'
                  ? 'تحكم في شكل العداد (5 أنماط)، الساعة (4 أنماط)، الأيقونات، أحجام الأدوات، ترتيب التطبيقات بالسحب والإفلات، شاشة البداية، واحفظ عدة تصاميم مرتبطة بحسابك.'
                  : 'Customize 5 speedometer styles, 4 clock faces, icon shapes, widget sizes, drag-and-drop app ordering, splash screens, and save multiple synced designs.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('designer')}
              className="self-start inline-flex items-center gap-2 text-sm font-medium hover:opacity-85 transition-opacity"
              style={{ color: config.accentColor }}
            >
              <span>{lang === 'ar' ? 'افتح مصمم الشاشات' : 'Open Screen Designer'}</span>
              <ArrowIcon size={15} />
            </button>
          </div>

          <div className="md:col-span-5 glass-panel rounded-2xl p-6 md:p-8 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="font-display-num text-xs text-zinc-400">02</div>
              <h3 className="text-xl font-bold text-white">
                {lang === 'ar' ? 'الأذكار الذكية ومواقيت الصلاة' : 'Smart Adhkar & Prayer Times'}
              </h3>
              <p className="text-sm text-zinc-400 leading-relaxed">
                {lang === 'ar'
                  ? 'حساب فلكي دقيق حسب المدينة أو GPS مع عداد تنازلي حي، قائمة أذكار موثقة تتجدد دون تكرار، وزر مستقل لدعاء السفر الكامل من صحيح مسلم.'
                  : 'Astronomical prayer calculations by city or GPS with live countdown, non-repeating authentic Adhkar queue, and voiced Travel Dua.'}
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs text-zinc-400">
              <ShieldCheck size={14} className="text-zinc-300" />
              <span>{lang === 'ar' ? 'يعمل دون إنترنت بعد التجهيز' : 'Works offline locally'}</span>
            </div>
          </div>

          <div className="md:col-span-5 glass-panel rounded-2xl p-6 md:p-8 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="font-display-num text-xs text-zinc-400">03</div>
              <h3 className="text-xl font-bold text-white">
                {lang === 'ar' ? 'دعم Android TV وشاشات العرض' : 'Android TV & Remote Support'}
              </h3>
              <p className="text-sm text-zinc-400 leading-relaxed">
                {lang === 'ar'
                  ? 'تنقل واضح بالأسهم وزر الرجوع مع أيقونات مكبّرة وإطار تركيز بارز للمشاهدة من مسافة على الأجهزة المتوافقة.'
                  : 'Full D-pad arrow navigation, back-button handling, high-contrast focus rings, and landscape scaling for compatible TV displays.'}
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs text-zinc-400">
              <Tv size={14} className="text-zinc-300" />
              <span>LEANBACK_LAUNCHER</span>
            </div>
          </div>

          <div className="md:col-span-7 glass-panel rounded-2xl p-6 md:p-8 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="font-display-num text-xs text-zinc-400">04</div>
              <h3 className="text-xl font-bold text-white">
                {lang === 'ar' ? 'مشروع Android حقيقي مرتبط بالموقع' : 'Synced Web-to-Android Launcher'}
              </h3>
              <p className="text-sm text-zinc-400 leading-relaxed">
                {lang === 'ar'
                  ? 'صدّر تصميمك بصيغة JSON أو عبر رمز QR، وحمّل ملف DRIVE-OS.apk الموقّع مباشرة للتثبيت على شاشة السيارة أو Android TV بدون فك ضغط.'
                  : 'Sync designs via account, JSON export, or QR code, and download the signed DRIVE-OS.apk directly for installation on Android head units and Android TV.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('download')}
              className="self-start inline-flex items-center gap-2 text-sm font-medium hover:opacity-85 transition-opacity"
              style={{ color: config.accentColor }}
            >
              <Smartphone size={15} />
              <span>{lang === 'ar' ? 'صفحة تحميل التطبيق والتثبيت' : 'Go to APK Download & Setup'}</span>
              <ArrowIcon size={15} />
            </button>
          </div>
        </div>
      </section>

      {/* Featured Themes Showcase */}
      <section className="space-y-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl md:text-3xl font-bold text-white">
              {lang === 'ar' ? 'نماذج من الثيمات' : 'Curated Cockpit Themes'}
            </h2>
            <p className="text-sm text-zinc-400 mt-1">
              {lang === 'ar'
                ? 'قوالب تصميم مستوحاة من طابع السيارات الفاخرة والرياضية (ليست تصاميم رسمية للشركات).'
                : 'Design templates inspired by luxury and performance automotive aesthetics (not official OEM designs).'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('themes')}
            className="text-sm font-medium text-zinc-300 hover:text-white whitespace-nowrap inline-flex items-center gap-1.5"
          >
            <span>{lang === 'ar' ? 'عرض المعرض الكامل' : 'View all themes'}</span>
            <ArrowIcon size={14} />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {themes.slice(0, 6).map((theme) => (
            <button
              key={theme.id}
              type="button"
              onClick={() => {
                onApplyTheme(theme);
                onNavigate('designer');
              }}
              className="group text-start glass-panel rounded-2xl overflow-hidden hover:border-white/25 transition-colors flex flex-col"
            >
              <div
                className="h-36 w-full relative p-4 flex flex-col justify-between"
                style={{
                  backgroundImage: theme.wallpaperUrl
                    ? `linear-gradient(180deg, rgba(6,7,9,0.28) 0%, rgba(6,7,9,0.88) 100%), url("${theme.wallpaperUrl}")`
                    : theme.backgroundCss,
                  backgroundSize: 'cover',
                  backgroundPosition: 'center',
                }}
              >
                <div className="flex items-center justify-between text-[11px] text-zinc-300">
                  <span>{theme.speedometerStyle}</span>
                  <span
                    className="w-3 h-3 rounded-full border border-white/30"
                    style={{ backgroundColor: theme.accentColor }}
                  />
                </div>
                <div className="font-display-num text-2xl font-bold text-white">09:41</div>
              </div>
              <div className="p-5 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-white">
                    {lang === 'ar' ? theme.nameAr : theme.name}
                  </span>
                  <span className="text-xs text-zinc-500">{theme.name}</span>
                </div>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  {lang === 'ar' ? theme.descriptionAr : theme.descriptionEn}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 3-Step Usage Flow */}
      <section className="glass-panel rounded-3xl p-7 md:p-10">
        <h2 className="text-2xl font-bold text-white mb-6">
          {lang === 'ar' ? 'كيف تبدأ في 3 خطوات' : 'Three steps to launch'}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="space-y-2 border-b md:border-b-0 md:border-e border-white/10 pb-5 md:pb-0 md:pe-6">
            <div className="font-display-num text-xs text-zinc-400">01</div>
            <h3 className="font-semibold text-white">
              {lang === 'ar' ? 'اختر سيارتك' : 'Select your vehicle'}
            </h3>
            <p className="text-xs text-zinc-400 leading-relaxed">
              {lang === 'ar'
                ? 'ابحث بين أكثر من 26 شركة عالمية وحدد الموديل وسنة الصنع والفئة ولون الهيكل.'
                : 'Browse 26+ manufacturers and choose model, year, trim, and exterior paint.'}
            </p>
          </div>
          <div className="space-y-2 border-b md:border-b-0 md:border-e border-white/10 pb-5 md:pb-0 md:pe-6">
            <div className="font-display-num text-xs text-zinc-400">02</div>
            <h3 className="font-semibold text-white">
              {lang === 'ar' ? 'صمّم واجهتك' : 'Customize your cockpit'}
            </h3>
            <p className="text-xs text-zinc-400 leading-relaxed">
              {lang === 'ar'
                ? 'رتّب التطبيقات والأدوات، فعّل الأذكار ومواقيت الصلاة ودعاء السفر، واحفظ تصميمك.'
                : 'Configure gauges, apps, prayer times, Adhkar, and Travel Dua with instant preview.'}
            </p>
          </div>
          <div className="space-y-2">
            <div className="font-display-num text-xs text-zinc-400">03</div>
            <h3 className="font-semibold text-white">
              {lang === 'ar' ? 'شغّل على شاشتك' : 'Deploy to your display'}
            </h3>
            <p className="text-xs text-zinc-400 leading-relaxed">
              {lang === 'ar'
                ? 'افتح وضع العرض الكامل فوراً، أو حمّل ملف DRIVE-OS.apk الموقّع مباشرة للتثبيت على شاشتك.'
                : 'Launch fullscreen immediately, sync via QR/JSON, or download the signed DRIVE-OS.apk directly.'}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
