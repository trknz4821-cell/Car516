import React, { useMemo, useState } from 'react';
import { Check, Search, X } from 'lucide-react';
import { CAR_BRANDS, CAR_MODELS } from '../../data/cars';
import { DriveDesignConfig } from '../../types/driveos';
import { CarSilhouette } from '../icons/CarSilhouette';

export type SelectedCar = NonNullable<DriveDesignConfig['carSelection']>;

interface QuickCarModalProps {
  open: boolean;
  onClose: () => void;
  lang: 'ar' | 'en';
  accentColor: string;
  current: SelectedCar | null;
  onSelect: (next: SelectedCar) => void;
}

export const QuickCarModal: React.FC<QuickCarModalProps> = ({
  open,
  onClose,
  lang,
  accentColor,
  current,
  onSelect,
}) => {
  const [selectedBrandId, setSelectedBrandId] = useState(current?.brandId || CAR_BRANDS[0]?.id || '');
  const [selectedYear, setSelectedYear] = useState<number>(current?.year || 2025);
  const [query, setQuery] = useState('');

  const yearMatch = useMemo(() => {
    const m = query.match(/\b(199\d|20[0-2]\d)\b/);
    return m ? Number(m[1]) : null;
  }, [query]);

  const textQuery = useMemo(
    () => query.replace(/\b(199\d|20[0-2]\d)\b/g, '').trim().toLowerCase(),
    [query],
  );

  const filteredBrands = useMemo(() => {
    if (!textQuery && !yearMatch) return CAR_BRANDS;
    return CAR_BRANDS.filter((b) => {
      const brandMatches =
        !textQuery || b.name.toLowerCase().includes(textQuery) || b.nameAr.includes(textQuery);
      const hasMatchingModel = CAR_MODELS.some((m) => {
        if (m.brandId !== b.id) return false;
        const okYear = !yearMatch || m.years.includes(yearMatch);
        const okText =
          !textQuery ||
          brandMatches ||
          m.name.toLowerCase().includes(textQuery) ||
          m.nameAr.includes(textQuery);
        return okYear && okText;
      });
      return hasMatchingModel;
    });
  }, [textQuery, yearMatch]);

  const models = useMemo(() => {
    if (textQuery || yearMatch) {
      return CAR_MODELS.filter((m) => {
        const brand = CAR_BRANDS.find((b) => b.id === m.brandId);
        const okYear = !yearMatch || m.years.includes(yearMatch);
        const okText =
          !textQuery ||
          m.name.toLowerCase().includes(textQuery) ||
          m.nameAr.includes(textQuery) ||
          brand?.name.toLowerCase().includes(textQuery) ||
          brand?.nameAr.includes(textQuery);
        return okYear && okText;
      });
    }
    return CAR_MODELS.filter((m) => m.brandId === selectedBrandId);
  }, [selectedBrandId, textQuery, yearMatch]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'ar' ? 'اختيار السيارة' : 'Select vehicle'}
    >
      <div
        className="w-full max-w-4xl max-h-[86vh] cockpit-pod rounded-3xl overflow-hidden flex flex-col"
        dir={lang === 'ar' ? 'rtl' : 'ltr'}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div>
            <h2 className="text-lg font-bold text-white">
              {lang === 'ar' ? 'اختر سيارتك وسنة الصنع' : 'Select Vehicle & Year'}
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              {lang === 'ar'
                ? 'ابحث بالاسم أو السنة مثل: كامري 2005 أو S-Class 2020 — تُحفظ السيارة تلقائياً.'
                : 'Search by name or year (e.g. Camry 2005 or S-Class 2020) — saved automatically.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
            className="p-2 rounded-xl bg-white/8 hover:bg-white/14 text-zinc-300"
          >
            <X size={18} />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 flex-1 min-h-0 overflow-hidden">
          {/* Brands & search */}
          <div className="md:col-span-4 border-b md:border-b-0 md:border-e border-white/10 p-3 flex flex-col gap-2 min-h-0">
            <div className="relative">
              <Search size={14} className="absolute top-1/2 -translate-y-1/2 start-3 text-zinc-500" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={lang === 'ar' ? 'ابحث: كامري 2005، BMW...' : 'Search: Camry 2005, BMW...'}
                className="w-full ps-9 pe-3 py-2 rounded-xl bg-white/[0.06] border border-white/12 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-blue-500"
              />
            </div>
            <div className="flex-1 overflow-y-auto space-y-1 max-h-40 md:max-h-none pe-1">
              {filteredBrands.map((brand) => {
                const active = brand.id === selectedBrandId && !textQuery && !yearMatch;
                return (
                  <button
                    key={brand.id}
                    type="button"
                    onClick={() => {
                      setQuery('');
                      setSelectedBrandId(brand.id);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                      active
                        ? 'text-white border border-white/20'
                        : 'text-zinc-300 hover:bg-white/[0.06] border border-transparent'
                    }`}
                    style={active ? { backgroundColor: `${accentColor}2A` } : undefined}
                  >
                    <span>{lang === 'ar' ? brand.nameAr : brand.name}</span>
                    <span className="text-[10px] text-zinc-500" dir="ltr">{brand.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Models grid */}
          <div className="md:col-span-8 p-4 flex flex-col gap-3 min-h-0 overflow-hidden">
            {/* Quick year selector */}
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/8 text-xs shrink-0">
              <span className="text-zinc-400">
                {lang === 'ar' ? 'سنة الصنع المفضلة عند الاختيار:' : 'Preferred model year:'}
              </span>
              <select
                value={yearMatch || selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                className="rounded-lg bg-[#0D1016] border border-white/12 px-3 py-1 text-white font-display-num"
              >
                {Array.from({ length: 32 }, (_, i) => 2026 - i).map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </div>

            <div className="flex-1 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3 content-start pe-1">
              {models.map((model) => {
                const brand = CAR_BRANDS.find((b) => b.id === model.brandId);
                const selected = model.id === current?.modelId;
                const defaultColor = model.colors[0];
                const pickYear =
                  yearMatch && model.years.includes(yearMatch)
                    ? yearMatch
                    : model.years.includes(selectedYear)
                      ? selectedYear
                      : model.years[0] ?? 2025;
                return (
                  <button
                    key={model.id}
                    type="button"
                    onClick={() => {
                      onSelect({
                        brandId: model.brandId,
                        brandName: brand?.name || model.brandId,
                        modelId: model.id,
                        modelName: model.name,
                        year: pickYear,
                        trim: model.trims[0]?.name || 'Standard',
                        colorHex: defaultColor?.hex || '#14171D',
                        colorName: lang === 'ar' ? defaultColor?.nameAr || 'أسود أوبسيديان' : defaultColor?.nameEn || 'Obsidian Black',
                        bodyType: model.bodyType,
                        showRepresentativeImage: Boolean(model.representativeImage),
                        representativeImageUrl: model.representativeImage || '',
                      });
                      onClose();
                    }}
                    className={`text-start rounded-2xl overflow-hidden border transition-all group ${
                      selected
                        ? 'border-blue-400 bg-white/[0.08]'
                        : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.07]'
                    }`}
                  >
                    <div className="relative h-28 bg-black overflow-hidden flex items-center justify-center p-2">
                      {model.representativeImage ? (
                        <img
                          src={model.representativeImage}
                          alt={`${brand?.name} ${model.name}`}
                          className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
                          style={{
                            maskImage: 'radial-gradient(ellipse 78% 78% at 50% 52%, black 58%, transparent 98%)',
                            WebkitMaskImage: 'radial-gradient(ellipse 78% 78% at 50% 52%, black 58%, transparent 98%)',
                          }}
                        />
                      ) : (
                        <CarSilhouette
                          bodyType={model.bodyType}
                          colorHex={defaultColor?.hex || '#9DA5B2'}
                          className="w-full max-w-[180px] h-24"
                        />
                      )}
                      {selected && (
                        <span
                          className="absolute top-2 end-2 w-6 h-6 rounded-full flex items-center justify-center text-white"
                          style={{ backgroundColor: accentColor }}
                        >
                          <Check size={13} />
                        </span>
                      )}
                    </div>
                    <div className="p-3 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-white truncate" dir="ltr">
                          {model.name}
                        </div>
                        <div className="text-[11px] text-zinc-400">
                          {lang === 'ar' ? model.nameAr : brand?.name} ·{' '}
                          <span className="font-display-num">
                            {model.years[model.years.length - 1]}–{model.years[0]}
                          </span>
                        </div>
                      </div>
                      <span className="text-[10px] font-display-num text-zinc-300 bg-white/8 px-2 py-0.5 rounded-md shrink-0">
                        {pickYear}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
