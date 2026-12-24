import React, { useState } from 'react';
import { User } from 'firebase/auth';
import { Lock, LogIn, Plus, Trash2 } from 'lucide-react';
import {
  ApkRelease,
  DhikrCategory,
  DhikrEntry,
  DriveDesignConfig,
  ThemePreset,
} from '../../types/driveos';
import { ADMIN_BOOTSTRAP_EMAIL } from '../../firebase/config';

interface AdminViewProps {
  config: DriveDesignConfig;
  user: User | null;
  themes: ThemePreset[];
  adhkarLibrary: DhikrEntry[];
  release: ApkRelease;
  onSignIn: () => Promise<void>;
  onAddTheme: (theme: ThemePreset) => Promise<void>;
  onDeleteTheme: (themeId: string) => Promise<void>;
  onAddDhikr: (entry: DhikrEntry) => Promise<void>;
  onDeleteDhikr: (id: string) => Promise<void>;
  onUpdateRelease: (rel: ApkRelease) => Promise<void>;
}

export const AdminView: React.FC<AdminViewProps> = ({
  config,
  user,
  themes,
  adhkarLibrary,
  release,
  onSignIn,
  onAddTheme,
  onDeleteTheme,
  onAddDhikr,
  onDeleteDhikr,
  onUpdateRelease,
}) => {
  const lang = config.language;
  const isAuthorizedAdmin =
    Boolean(user) &&
    Boolean(user?.emailVerified) &&
    user?.email?.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL.toLowerCase();

  const [adminTab, setAdminTab] = useState<'themes' | 'adhkar' | 'releases'>('themes');
  const [notice, setNotice] = useState<string | null>(null);

  // Add Theme form
  const [themeName, setThemeName] = useState('');
  const [themeNameAr, setThemeNameAr] = useState('');
  const [themeAccent, setThemeAccent] = useState('#3B82F6');
  const [themeCat, setThemeCat] = useState<ThemePreset['category']>('luxury');

  // Add Dhikr form
  const [dhikrAr, setDhikrAr] = useState('');
  const [dhikrSource, setDhikrSource] = useState('');
  const [dhikrCat, setDhikrCat] = useState<DhikrCategory>('general');

  // Release form
  const [relVersion, setRelVersion] = useState(release.version);
  const [relUrl, setRelUrl] = useState(release.apkDownloadUrl);
  const [relSize, setRelSize] = useState(release.fileSizeLabel);
  const [relBinary, setRelBinary] = useState(release.isBinaryAvailable);

  const flash = (text: string) => {
    setNotice(text);
    window.setTimeout(() => setNotice(null), 3000);
  };

  if (!user) {
    return (
      <div className="max-w-lg mx-auto my-12 glass-panel rounded-3xl p-8 text-center space-y-5">
        <span className="w-12 h-12 rounded-2xl bg-white/8 inline-flex items-center justify-center text-zinc-200 mx-auto">
          <Lock size={22} />
        </span>
        <h1 className="text-2xl font-bold text-white">
          {lang === 'ar' ? 'لوحة الإدارة المحمية' : 'Protected Admin Panel'}
        </h1>
        <p className="text-sm text-zinc-400 leading-relaxed">
          {lang === 'ar'
            ? 'لا يتم تخزين أي كلمات مرور في الواجهة الأمامية. يرجى تسجيل الدخول بحساب المالك الموثق عبر Firebase Auth.'
            : 'No admin passwords are stored in frontend code. Sign in with the verified owner account via Firebase Auth.'}
        </p>
        <button
          type="button"
          onClick={onSignIn}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold text-white"
          style={{ backgroundColor: config.accentColor }}
        >
          <LogIn size={16} />
          <span>{lang === 'ar' ? 'تسجيل الدخول بـ Google' : 'Sign in with Google'}</span>
        </button>
      </div>
    );
  }

  if (!isAuthorizedAdmin) {
    return (
      <div className="max-w-lg mx-auto my-12 glass-panel rounded-3xl p-8 text-center space-y-4">
        <h1 className="text-2xl font-bold text-white">
          {lang === 'ar' ? 'صلاحية غير كافية' : 'Access Denied'}
        </h1>
        <p className="text-sm text-zinc-400">
          {lang === 'ar'
            ? `الحساب الحالي (${user.email}) ليس لديه صلاحيات إدارة النظام.`
            : `Signed in as ${user.email}, which does not have admin privileges.`}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-16 max-w-5xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white">
            {lang === 'ar' ? 'لوحة تحكم المالك' : 'Owner Admin Console'}
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            {user.email} · {lang === 'ar' ? 'صلاحيات إدارة موثقة' : 'Verified admin'}
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-white/[0.04] rounded-xl border border-white/10">
          {(
            [
              ['themes', lang === 'ar' ? `الثيمات (${themes.length})` : `Themes (${themes.length})`],
              ['adhkar', lang === 'ar' ? `الأذكار (${adhkarLibrary.length})` : `Adhkar (${adhkarLibrary.length})`],
              ['releases', lang === 'ar' ? 'إصدار APK' : 'APK Release'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setAdminTab(id)}
              className={`px-4 py-2 text-xs font-medium rounded-lg ${
                adminTab === id ? 'bg-white/14 text-white' : 'text-zinc-400 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {notice && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-500/12 border border-emerald-500/30 text-emerald-200 text-xs">
          {notice}
        </div>
      )}

      {adminTab === 'themes' && (
        <div className="space-y-5">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!themeName.trim() || !themeNameAr.trim()) return;
              const created: ThemePreset = {
                id: `custom-${Date.now()}`,
                name: themeName.trim(),
                nameAr: themeNameAr.trim(),
                category: themeCat,
                inspiredBy: 'Admin template',
                accentColor: themeAccent,
                secondaryAccent: '#E2E8F0',
                wallpaperUrl: '',
                backgroundCss: '#080A0E',
                speedometerStyle: 'luxury',
                clockStyle: 'minimal',
                iconShape: 'squircle',
                isFree: true,
                popularity: 80,
                createdAt: new Date().toISOString().slice(0, 10),
                descriptionAr: 'قالب مضاف من لوحة الإدارة.',
                descriptionEn: 'Template added from Admin Panel.',
              };
              await onAddTheme(created);
              setThemeName('');
              setThemeNameAr('');
              flash(lang === 'ar' ? 'تمت إضافة الثيم وحفظه.' : 'Theme saved.');
            }}
            className="glass-panel rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
          >
            <input
              type="text"
              value={themeNameAr}
              onChange={(e) => setThemeNameAr(e.target.value)}
              placeholder={lang === 'ar' ? 'اسم الثيم بالعربية' : 'Arabic name'}
              className="rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              value={themeName}
              onChange={(e) => setThemeName(e.target.value)}
              placeholder="English Name"
              className="rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2 text-xs text-white"
            />
            <div className="flex items-center gap-2">
              <select
                value={themeCat}
                onChange={(e) => setThemeCat(e.target.value as ThemePreset['category'])}
                className="flex-1 rounded-xl bg-[#0D1016] border border-white/10 px-3 py-2 text-xs text-white"
              >
                <option value="luxury">Luxury</option>
                <option value="sport">Sport</option>
                <option value="minimal">Minimal</option>
                <option value="future">Future</option>
              </select>
              <input
                type="color"
                value={themeAccent}
                onChange={(e) => setThemeAccent(e.target.value)}
                className="w-9 h-9 rounded bg-transparent border border-white/15"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-semibold text-white"
              style={{ backgroundColor: config.accentColor }}
            >
              <Plus size={14} />
              <span>{lang === 'ar' ? 'إضافة ثيم' : 'Add Theme'}</span>
            </button>
          </form>

          <div className="glass-panel rounded-2xl divide-y divide-white/8">
            {themes.map((t) => (
              <div key={t.id} className="p-4 flex items-center justify-between gap-4 text-xs">
                <div className="flex items-center gap-3">
                  <span
                    className="w-4 h-4 rounded-full border border-white/25"
                    style={{ backgroundColor: t.accentColor }}
                  />
                  <div>
                    <div className="font-semibold text-white">{t.nameAr}</div>
                    <div className="text-zinc-400">{t.name} · {t.category}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteTheme(t.id)}
                  aria-label={`Delete theme ${t.name}`}
                  className="p-2 text-zinc-400 hover:text-rose-400"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {adminTab === 'adhkar' && (
        <div className="space-y-5">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!dhikrAr.trim() || !dhikrSource.trim()) return;
              await onAddDhikr({
                id: `dhk-${Date.now()}`,
                category: dhikrCat,
                textAr: dhikrAr.trim(),
                textEn: dhikrAr.trim(),
                sourceNote: dhikrSource.trim(),
                sourceNoteEn: dhikrSource.trim(),
              });
              setDhikrAr('');
              setDhikrSource('');
              flash(lang === 'ar' ? 'تمت إضافة الذكر مع مصدره.' : 'Dhikr added.');
            }}
            className="glass-panel rounded-2xl p-5 space-y-3"
          >
            <textarea
              value={dhikrAr}
              onChange={(e) => setDhikrAr(e.target.value)}
              rows={2}
              placeholder={lang === 'ar' ? 'نص الذكر الصحيح...' : 'Authentic Dhikr text...'}
              className="w-full rounded-xl bg-white/[0.04] border border-white/10 p-3 text-sm text-white"
            />
            <div className="flex flex-wrap gap-3">
              <input
                type="text"
                value={dhikrSource}
                onChange={(e) => setDhikrSource(e.target.value)}
                placeholder={lang === 'ar' ? 'المصدر الموثوق (مثال: صحيح مسلم)' : 'Source reference'}
                className="flex-1 min-w-[200px] rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2 text-xs text-white"
              />
              <select
                value={dhikrCat}
                onChange={(e) => setDhikrCat(e.target.value as DhikrCategory)}
                className="rounded-xl bg-[#0D1016] border border-white/10 px-3 py-2 text-xs text-white"
              >
                <option value="morning">Morning</option>
                <option value="evening">Evening</option>
                <option value="tasbeeh">Tasbeeh</option>
                <option value="istighfar">Istighfar</option>
                <option value="salawat">Salawat</option>
                <option value="general">General</option>
                <option value="home">Home</option>
              </select>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl text-xs font-semibold text-white"
                style={{ backgroundColor: config.accentColor }}
              >
                {lang === 'ar' ? 'إضافة الذكر' : 'Add Dhikr'}
              </button>
            </div>
          </form>

          <div className="glass-panel rounded-2xl divide-y divide-white/8 max-h-[420px] overflow-y-auto">
            {adhkarLibrary.map((item) => (
              <div key={item.id} className="p-4 flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm text-white leading-relaxed">{item.textAr}</p>
                  <p className="text-[11px] text-zinc-400 mt-1">
                    {item.category} · {item.sourceNote}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteDhikr(item.id)}
                  aria-label="Delete dhikr"
                  className="p-2 text-zinc-400 hover:text-rose-400 shrink-0"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {adminTab === 'releases' && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await onUpdateRelease({
              ...release,
              version: relVersion.trim(),
              apkDownloadUrl: relUrl.trim(),
              fileSizeLabel: relSize.trim(),
              isBinaryAvailable: relBinary,
              releaseDate: new Date().toISOString().slice(0, 10),
            });
            flash(lang === 'ar' ? 'تم تحديث إصدار التطبيق.' : 'Release updated.');
          }}
          className="glass-panel rounded-2xl p-6 space-y-4 max-w-2xl"
        >
          <div className="space-y-1.5">
            <label htmlFor="rel-ver" className="text-xs text-zinc-300 block">
              {lang === 'ar' ? 'رقم الإصدار' : 'Version'}
            </label>
            <input
              id="rel-ver"
              type="text"
              value={relVersion}
              onChange={(e) => setRelVersion(e.target.value)}
              className="w-full rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2 text-sm text-white font-display-num"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="rel-url" className="text-xs text-zinc-300 block">
              {lang === 'ar' ? 'رابط ملف APK المباشر أو مسار الحزمة' : 'APK Download URL'}
            </label>
            <input
              id="rel-url"
              type="text"
              value={relUrl}
              onChange={(e) => setRelUrl(e.target.value)}
              className="w-full rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2 text-sm text-white"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="rel-size" className="text-xs text-zinc-300 block">
              {lang === 'ar' ? 'وصف حجم الملف' : 'File Size Label'}
            </label>
            <input
              id="rel-size"
              type="text"
              value={relSize}
              onChange={(e) => setRelSize(e.target.value)}
              className="w-full rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2 text-sm text-white"
            />
          </div>
          <label className="flex items-center gap-2.5 text-xs text-zinc-200 cursor-pointer">
            <input
              type="checkbox"
              checked={relBinary}
              onChange={(e) => setRelBinary(e.target.checked)}
              className="w-4 h-4 accent-blue-500"
            />
            <span>
              {lang === 'ar'
                ? 'تم رفع ملف APK ثنائي موقّع (تفعيل التحميل المباشر)'
                : 'Binary signed APK uploaded (switch button to direct APK download)'}
            </span>
          </label>
          <button
            type="submit"
            className="px-6 py-2.5 rounded-xl text-sm font-semibold text-white"
            style={{ backgroundColor: config.accentColor }}
          >
            {lang === 'ar' ? 'حفظ الإصدار' : 'Publish Release'}
          </button>
        </form>
      )}
    </div>
  );
};
