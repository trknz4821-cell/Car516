import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import {
  DhikrCategory,
  DhikrEntry,
  DriveDesignConfig,
  ThemePreset,
} from '../../types/driveos';

interface AdminViewProps {
  config: DriveDesignConfig;
  themes: ThemePreset[];
  adhkarLibrary: DhikrEntry[];
  onAddTheme: (theme: ThemePreset) => void;
  onDeleteTheme: (themeId: string) => void;
  onAddDhikr: (entry: DhikrEntry) => void;
  onDeleteDhikr: (id: string) => void;
}

export const AdminView: React.FC<AdminViewProps> = ({
  config,
  themes,
  adhkarLibrary,
  onAddTheme,
  onDeleteTheme,
  onAddDhikr,
  onDeleteDhikr,
}) => {
  const lang = config.language;
  const [adminTab, setAdminTab] = useState<'themes' | 'adhkar'>('themes');
  const [notice, setNotice] = useState<string | null>(null);

  const [themeName, setThemeName] = useState('');
  const [themeNameAr, setThemeNameAr] = useState('');
  const [themeAccent, setThemeAccent] = useState('#3B82F6');
  const [themeCat, setThemeCat] = useState<ThemePreset['category']>('luxury');

  const [dhikrAr, setDhikrAr] = useState('');
  const [dhikrSource, setDhikrSource] = useState('');
  const [dhikrCat, setDhikrCat] = useState<DhikrCategory>('general');

  const flash = (text: string) => {
    setNotice(text);
    window.setTimeout(() => setNotice(null), 2800);
  };

  return (
    <div className="space-y-7 pb-16 max-w-5xl">
      <div>
        <h1 className="text-3xl font-bold text-white">
          {lang === 'ar' ? 'إدارة الثيمات والأذكار' : 'Themes & Adhkar Manager'}
        </h1>
        <p className="text-xs text-zinc-400 mt-1">
          {lang === 'ar'
            ? 'أضف أو عدّل الثيمات والأذكار المخصصة محلياً على جهازك — مفتوح ومجاني بالكامل دون تسجيل دخول.'
            : 'Add or manage custom themes and Adhkar locally — completely free without sign-in.'}
        </p>
      </div>

      <div className="flex items-center gap-1.5">
        {(
          [
            ['themes', lang === 'ar' ? `الثيمات (${themes.length})` : `Themes (${themes.length})`],
            ['adhkar', lang === 'ar' ? `الأذكار (${adhkarLibrary.length})` : `Adhkar (${adhkarLibrary.length})`],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setAdminTab(id)}
            className={`px-4 py-2 text-xs font-semibold rounded-xl border transition-colors ${
              adminTab === id
                ? 'bg-white/16 text-white border-white/25'
                : 'bg-white/[0.03] text-zinc-400 border-white/8 hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {notice && (
        <div className="px-4 py-3 rounded-xl bg-emerald-500/12 border border-emerald-500/30 text-emerald-100 text-xs">
          {notice}
        </div>
      )}

      {adminTab === 'themes' && (
        <div className="space-y-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!themeName.trim() || !themeNameAr.trim()) return;
              onAddTheme({
                id: `custom-${Date.now()}`,
                name: themeName.trim(),
                nameAr: themeNameAr.trim(),
                category: themeCat,
                inspiredBy: 'Custom template',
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
                descriptionAr: 'قالب مخصص محفوظ محلياً.',
                descriptionEn: 'Custom locally saved template.',
              });
              setThemeName('');
              setThemeNameAr('');
              flash(lang === 'ar' ? 'تمت إضافة الثيم وحفظه محلياً.' : 'Theme saved locally.');
            }}
            className="glass-panel rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
          >
            <input
              type="text"
              value={themeNameAr}
              onChange={(e) => setThemeNameAr(e.target.value)}
              placeholder={lang === 'ar' ? 'الاسم بالعربية' : 'Arabic name'}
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
              <span>{lang === 'ar' ? 'إضافة ثيم' : 'Add'}</span>
            </button>
          </form>

          <div className="glass-panel rounded-2xl divide-y divide-white/8">
            {themes.map((t) => (
              <div key={t.id} className="p-4 flex items-center justify-between text-xs">
                <div className="flex items-center gap-3">
                  <span
                    className="w-4 h-4 rounded-full border border-white/25"
                    style={{ backgroundColor: t.accentColor }}
                  />
                  <span className="font-semibold text-white">{lang === 'ar' ? t.nameAr : t.name}</span>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteTheme(t.id)}
                  aria-label={`Delete ${t.name}`}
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
            onSubmit={(e) => {
              e.preventDefault();
              if (!dhikrAr.trim() || !dhikrSource.trim()) return;
              onAddDhikr({
                id: `dhk-${Date.now()}`,
                category: dhikrCat,
                textAr: dhikrAr.trim(),
                textEn: dhikrAr.trim(),
                sourceNote: dhikrSource.trim(),
                sourceNoteEn: dhikrSource.trim(),
              });
              setDhikrAr('');
              setDhikrSource('');
              flash(lang === 'ar' ? 'تمت إضافة الذكر وحفظه محلياً.' : 'Dhikr saved locally.');
            }}
            className="glass-panel rounded-2xl p-5 space-y-3"
          >
            <textarea
              value={dhikrAr}
              onChange={(e) => setDhikrAr(e.target.value)}
              rows={2}
              placeholder={lang === 'ar' ? 'نص الذكر...' : 'Dhikr text...'}
              className="w-full rounded-xl bg-white/[0.04] border border-white/10 p-3 text-sm text-white"
            />
            <div className="flex flex-wrap gap-3">
              <input
                type="text"
                value={dhikrSource}
                onChange={(e) => setDhikrSource(e.target.value)}
                placeholder={lang === 'ar' ? 'المصدر' : 'Source'}
                className="flex-1 rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2 text-xs text-white"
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
              </select>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl text-xs font-semibold text-white"
                style={{ backgroundColor: config.accentColor }}
              >
                {lang === 'ar' ? 'إضافة' : 'Add'}
              </button>
            </div>
          </form>

          <div className="glass-panel rounded-2xl divide-y divide-white/8 max-h-[380px] overflow-y-auto">
            {adhkarLibrary.map((item) => (
              <div key={item.id} className="p-4 flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm text-white">{item.textAr}</p>
                  <p className="text-[11px] text-zinc-400 mt-1">
                    {item.category} · {item.sourceNote}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteDhikr(item.id)}
                  aria-label="Delete dhikr"
                  className="p-2 text-zinc-400 hover:text-rose-400"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
