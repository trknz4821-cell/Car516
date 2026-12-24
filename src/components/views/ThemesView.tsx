import React, { useMemo, useState } from 'react';
import { Check, Heart, Search } from 'lucide-react';
import { DriveDesignConfig, ThemePreset } from '../../types/driveos';

interface ThemesViewProps {
  config: DriveDesignConfig;
  themes: ThemePreset[];
  favorites: string[];
  onToggleFavorite: (themeId: string) => void;
  onApplyTheme: (theme: ThemePreset) => void;
}

export const ThemesView: React.FC<ThemesViewProps> = ({
  config,
  themes,
  favorites,
  onToggleFavorite,
  onApplyTheme,
}) => {
  const lang = config.language;
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'all' | 'luxury' | 'sport' | 'minimal' | 'future' | 'favorites'>('all');
  const [sortBy, setSortBy] = useState<'popular' | 'newest'>('popular');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return themes
      .filter((t) => {
        if (category === 'favorites') return favorites.includes(t.id);
        if (category !== 'all' && t.category !== category) return false;
        if (!q) return true;
        return (
          t.name.toLowerCase().includes(q) ||
          t.nameAr.includes(q) ||
          t.descriptionAr.includes(q) ||
          t.descriptionEn.toLowerCase().includes(q)
        );
      })
      .sort((a, b) =>
        sortBy === 'popular'
          ? b.popularity - a.popularity
          : b.createdAt.localeCompare(a.createdAt),
      );
  }, [themes, category, search, sortBy, favorites]);

  const tabs: Array<{ id: typeof category; ar: string; en: string }> = [
    { id: 'all', ar: 'الكل', en: 'All' },
    { id: 'luxury', ar: 'فاخر', en: 'Luxury' },
    { id: 'sport', ar: 'رياضي', en: 'Sport' },
    { id: 'minimal', ar: 'بسيط', en: 'Minimal' },
    { id: 'future', ar: 'مستقبلي', en: 'Future' },
    { id: 'favorites', ar: `المفضلة (${favorites.length})`, en: `Favorites (${favorites.length})` },
  ];

  return (
    <div className="space-y-8 pb-16">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2">
          <h1 className="text-3xl font-bold text-white">
            {lang === 'ar' ? 'معرض الثيمات والخلفيات' : 'Theme & Wallpaper Gallery'}
          </h1>
          <p className="text-sm text-zinc-400">
            {lang === 'ar'
              ? 'جميع الأسماء قوالب تصميم مستوحاة من طابع السيارات وليست منتجات رسمية للشركات المصنّعة.'
              : 'All template names are design inspirations and not official manufacturer products.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search
              size={15}
              className={`absolute top-1/2 -translate-y-1/2 text-zinc-500 ${
                lang === 'ar' ? 'right-3' : 'left-3'
              }`}
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={lang === 'ar' ? 'ابحث عن ثيم...' : 'Search theme...'}
              className={`py-2 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-blue-500 ${
                lang === 'ar' ? 'pr-9 pl-4' : 'pl-9 pr-4'
              }`}
            />
          </div>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'popular' | 'newest')}
            aria-label={lang === 'ar' ? 'ترتيب الثيمات' : 'Sort themes'}
            className="rounded-xl bg-[#0D1016] border border-white/10 px-3.5 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
          >
            <option value="popular">{lang === 'ar' ? 'الأكثر استخداماً' : 'Most Popular'}</option>
            <option value="newest">{lang === 'ar' ? 'الأحدث' : 'Newest'}</option>
          </select>
        </div>
      </div>

      {/* Interactive Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-white/[0.04] rounded-xl w-fit border border-white/8">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setCategory(tab.id)}
            className={`px-4 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              category === tab.id
                ? 'bg-white/14 text-white'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            {lang === 'ar' ? tab.ar : tab.en}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="glass-panel rounded-2xl p-12 text-center space-y-2">
          <p className="text-white font-semibold">
            {lang === 'ar' ? 'لا توجد ثيمات مطابقة' : 'No matching themes found'}
          </p>
          <p className="text-xs text-zinc-400">
            {lang === 'ar' ? 'جرّب تغيير التصنيف أو مسح عبارة البحث.' : 'Try selecting another category or clearing your search.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((theme) => {
            const isActive = config.themeId === theme.id;
            const isFav = favorites.includes(theme.id);
            return (
              <div
                key={theme.id}
                className={`glass-panel rounded-2xl overflow-hidden flex flex-col justify-between transition-colors ${
                  isActive ? 'border-white/30' : ''
                }`}
              >
                <div>
                  <div
                    className="h-40 w-full relative p-4 flex flex-col justify-between"
                    style={{
                      backgroundImage: theme.wallpaperUrl
                        ? `linear-gradient(180deg, rgba(6,7,9,0.22) 0%, rgba(6,7,9,0.88) 100%), url("${theme.wallpaperUrl}")`
                        : theme.backgroundCss,
                      backgroundSize: 'cover',
                      backgroundPosition: 'center',
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] text-zinc-200">{theme.name}</span>
                      <button
                        type="button"
                        onClick={() => onToggleFavorite(theme.id)}
                        aria-label={isFav ? 'Remove favorite' : 'Add favorite'}
                        className={`p-2 rounded-lg bg-black/45 transition-colors ${
                          isFav ? 'text-rose-400' : 'text-zinc-300 hover:text-white'
                        }`}
                      >
                        <Heart size={15} fill={isFav ? 'currentColor' : 'none'} />
                      </button>
                    </div>
                    <div className="flex items-end justify-between">
                      <div className="font-display-num text-3xl font-bold text-white">21:08</div>
                      <span
                        className="w-4 h-4 rounded-full border border-white/40"
                        style={{ backgroundColor: theme.accentColor }}
                      />
                    </div>
                  </div>
                  <div className="p-5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="font-bold text-white text-base">
                        {lang === 'ar' ? theme.nameAr : theme.name}
                      </h2>
                      <span className="text-xs text-zinc-400">
                        {theme.isFree ? (lang === 'ar' ? 'مجاني' : 'Free') : 'Pro'}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-400 leading-relaxed">
                      {lang === 'ar' ? theme.descriptionAr : theme.descriptionEn}
                    </p>
                    <div className="text-[11px] text-zinc-500 pt-1">
                      {theme.speedometerStyle} · {theme.clockStyle} · {theme.iconShape}
                    </div>
                  </div>
                </div>
                <div className="px-5 pb-5">
                  <button
                    type="button"
                    onClick={() => onApplyTheme(theme)}
                    className={`w-full py-2.5 px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors ${
                      isActive
                        ? 'bg-white/14 text-white border border-white/20'
                        : 'text-white hover:opacity-95'
                    }`}
                    style={!isActive ? { backgroundColor: theme.accentColor } : undefined}
                  >
                    {isActive ? <Check size={14} /> : null}
                    <span>
                      {isActive
                        ? lang === 'ar'
                          ? 'مفعّل حالياً'
                          : 'Active Theme'
                        : lang === 'ar'
                          ? 'تطبيق الثيم'
                          : 'Apply Theme'}
                    </span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
