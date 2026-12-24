import React, { useMemo, useState } from 'react';
import { Check, Palette, Search } from 'lucide-react';
import { CAR_BRANDS, CAR_MODELS } from '../../data/cars';
import { CarModel, DriveDesignConfig } from '../../types/driveos';
import { CarSilhouette } from '../icons/CarSilhouette';

interface CarsViewProps {
  config: DriveDesignConfig;
  onSelectCarForDesigner: (carSelection: NonNullable<DriveDesignConfig['carSelection']>) => void;
}

export const CarsView: React.FC<CarsViewProps> = ({ config, onSelectCarForDesigner }) => {
  const lang = config.language;
  const [search, setSearch] = useState('');
  const [selectedBrandId, setSelectedBrandId] = useState<string>(
    config.carSelection?.brandId || 'mercedes',
  );
  const [selectedModelId, setSelectedModelId] = useState<string>(
    config.carSelection?.modelId || 'mb-s-class',
  );
  const [selectedYear, setSelectedYear] = useState<number>(config.carSelection?.year || 2025);
  const [selectedTrim, setSelectedTrim] = useState<string>(config.carSelection?.trim || '');
  const [selectedColorId, setSelectedColorId] = useState<string>('obsidian-black');

  const filteredBrands = useMemo(() => {
    const q = search.trim().toLowerCase();
    const yearMatch = q.match(/\b(199\d|20[0-2]\d)\b/);
    const yearNum = yearMatch ? Number(yearMatch[1]) : null;
    const textQ = q.replace(/\b(199\d|20[0-2]\d)\b/g, '').trim();
    if (!textQ && !yearNum) return CAR_BRANDS;
    return CAR_BRANDS.filter((b) =>
      CAR_MODELS.some((m) => {
        if (m.brandId !== b.id) return false;
        const okYear = !yearNum || m.years.includes(yearNum);
        const okText =
          !textQ ||
          b.name.toLowerCase().includes(textQ) ||
          b.nameAr.includes(textQ) ||
          m.name.toLowerCase().includes(textQ) ||
          m.nameAr.includes(textQ);
        return okYear && okText;
      }),
    );
  }, [search]);

  const brandModels = useMemo(() => {
    const q = search.trim().toLowerCase();
    const yearMatch = q.match(/\b(199\d|20[0-2]\d)\b/);
    const yearNum = yearMatch ? Number(yearMatch[1]) : null;
    const textQ = q.replace(/\b(199\d|20[0-2]\d)\b/g, '').trim();
    const ofBrand = CAR_MODELS.filter((m) => m.brandId === selectedBrandId);
    if (!textQ && !yearNum) return ofBrand;
    const matchModels = ofBrand.filter((m) => {
      const okYear = !yearNum || m.years.includes(yearNum);
      const okText = !textQ || m.name.toLowerCase().includes(textQ) || m.nameAr.includes(textQ);
      return okYear && okText;
    });
    return matchModels.length > 0 ? matchModels : ofBrand;
  }, [selectedBrandId, search]);

  const activeBrand = CAR_BRANDS.find((b) => b.id === selectedBrandId) || CAR_BRANDS[0];
  const activeModel: CarModel =
    brandModels.find((m) => m.id === selectedModelId) || brandModels[0] || CAR_MODELS[0];

  const effectiveYear = activeModel.years.includes(selectedYear)
    ? selectedYear
    : activeModel.years[0];
  const effectiveTrim = activeModel.trims.some((t) => t.name === selectedTrim)
    ? selectedTrim
    : activeModel.trims[0].name;
  const effectiveTrimObj = activeModel.trims.find((t) => t.name === effectiveTrim);
  const activeColor =
    activeModel.colors.find((c) => c.id === selectedColorId) || activeModel.colors[0];

  const handleApplyCar = () => {
    onSelectCarForDesigner({
      brandId: activeBrand.id,
      brandName: activeBrand.name,
      modelId: activeModel.id,
      modelName: activeModel.name,
      year: effectiveYear,
      trim: effectiveTrim,
      colorHex: activeColor.hex,
      colorName: lang === 'ar' ? activeColor.nameAr : activeColor.nameEn,
      bodyType: activeModel.bodyType,
      showRepresentativeImage: Boolean(activeModel.representativeImage),
      representativeImageUrl: activeModel.representativeImage || '',
    });
  };

  return (
    <div className="space-y-8 pb-16">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2">
          <h1 className="text-3xl font-bold text-white">
            {lang === 'ar' ? 'استكشف السيارات' : 'Explore Vehicles'}
          </h1>
          <p className="text-sm text-zinc-400">
            {lang === 'ar'
              ? 'قاعدة بيانات تضم 26 شركة عالمية مع الموديلات والسنوات والفئات والألوان. تُعرض صورة تمثيلية فقط عند توفرها أو رسم هيكلي بلون السيارة دون اختلاق صور موديلات غير موثقة.'
              : 'Database covering 26+ manufacturers, models, years, trims, and paint colors. Representative imagery is labeled honestly; otherwise a paint-matched silhouette is shown.'}
          </p>
        </div>
        <div className="relative w-full md:w-80">
          <Search
            size={16}
            className={`absolute top-1/2 -translate-y-1/2 text-zinc-500 ${
              lang === 'ar' ? 'right-3.5' : 'left-3.5'
            }`}
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={lang === 'ar' ? 'ابحث باسم الشركة أو الموديل...' : 'Search brand or model...'}
            aria-label={lang === 'ar' ? 'بحث عن سيارة' : 'Search vehicle'}
            className={`w-full py-2.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-blue-500 ${
              lang === 'ar' ? 'pr-10 pl-4' : 'pl-10 pr-4'
            }`}
          />
        </div>
      </div>

      {/* Brands Grid */}
      <div className="glass-panel rounded-2xl p-5">
        <div className="text-xs font-medium text-zinc-400 mb-3">
          {lang === 'ar' ? `الشركات (${filteredBrands.length})` : `Manufacturers (${filteredBrands.length})`}
        </div>
        <div className="flex flex-wrap gap-2">
          {filteredBrands.map((brand) => {
            const selected = brand.id === activeBrand.id;
            return (
              <button
                key={brand.id}
                type="button"
                onClick={() => {
                  setSelectedBrandId(brand.id);
                  const first = CAR_MODELS.find((m) => m.brandId === brand.id);
                  if (first) {
                    setSelectedModelId(first.id);
                    setSelectedYear(first.years[0]);
                    setSelectedTrim(first.trims[0].name);
                  }
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-colors border whitespace-nowrap ${
                  selected
                    ? 'bg-white/16 text-white border-white/30'
                    : 'bg-white/[0.03] text-zinc-300 border-white/8 hover:bg-white/[0.08]'
                }`}
              >
                {lang === 'ar' ? `${brand.nameAr} · ${brand.name}` : brand.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Vehicle Configurator Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Models List */}
        <div className="lg:col-span-4 glass-panel rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-white/8 pb-3">
            <div>
              <h2 className="text-lg font-bold text-white">
                {lang === 'ar' ? activeBrand.nameAr : activeBrand.name}
              </h2>
              <p className="text-xs text-zinc-400">
                {lang === 'ar' ? activeBrand.originAr : activeBrand.origin}
              </p>
            </div>
            <span className="font-display-num text-xs text-zinc-400">
              {brandModels.length} {lang === 'ar' ? 'موديل' : 'models'}
            </span>
          </div>

          <div className="space-y-2">
            {brandModels.map((model) => {
              const isSelected = model.id === activeModel.id;
              return (
                <button
                  key={model.id}
                  type="button"
                  onClick={() => {
                    setSelectedModelId(model.id);
                    setSelectedYear(model.years[0]);
                    setSelectedTrim(model.trims[0].name);
                  }}
                  className={`w-full text-start p-3.5 rounded-xl border transition-colors flex items-center justify-between gap-2 ${
                    isSelected
                      ? 'bg-white/12 border-white/25 text-white'
                      : 'bg-white/[0.02] border-white/6 text-zinc-300 hover:bg-white/[0.06]'
                  }`}
                >
                  <div>
                    <div className="font-semibold text-sm">
                      {lang === 'ar' ? `${model.nameAr} (${model.name})` : model.name}
                    </div>
                    <div className="text-[11px] text-zinc-400 mt-0.5">
                      {model.bodyType.toUpperCase()} · {model.years[model.years.length - 1]}–{model.years[0]}
                    </div>
                  </div>
                  {isSelected && <Check size={16} style={{ color: config.accentColor }} />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Car Details & Preview */}
        <div className="lg:col-span-8 glass-panel rounded-2xl p-6 flex flex-col justify-between gap-6">
          <div className="relative rounded-2xl overflow-hidden bg-black border border-white/8 min-h-[250px] flex flex-col items-center justify-center p-6">
            {activeModel.representativeImage ? (
              <div className="w-full flex flex-col items-center justify-center gap-3">
                <img
                  src={activeModel.representativeImage}
                  alt={`${activeBrand.name} ${activeModel.name}`}
                  className="w-full max-w-md h-48 object-contain"
                  style={{
                    maskImage: 'radial-gradient(ellipse 78% 78% at 50% 52%, black 58%, transparent 98%)',
                    WebkitMaskImage: 'radial-gradient(ellipse 78% 78% at 50% 52%, black 58%, transparent 98%)',
                  }}
                />
                <div className="text-center">
                  <div className="text-xl font-bold text-white" dir="ltr">
                    {activeBrand.name} {activeModel.name} {effectiveYear}
                  </div>
                  <div className="text-xs text-zinc-400 mt-1">
                    {lang === 'ar'
                      ? `منظور خلفي تمثيلي للفئة · الفئة: ${effectiveTrim}`
                      : `Representative rear view · Trim: ${effectiveTrim}`}
                  </div>
                </div>
              </div>
            ) : (
              <div className="w-full flex flex-col items-center justify-center gap-3">
                <CarSilhouette
                  bodyType={activeModel.bodyType}
                  colorHex={activeColor.hex}
                  className="w-full max-w-md h-44"
                />
                <div className="text-center">
                  <div className="text-xl font-bold text-white">
                    {activeBrand.name} {activeModel.name} {effectiveYear}
                  </div>
                  <div className="text-xs text-zinc-400 mt-1">
                    {lang === 'ar'
                      ? 'لا تتوفر صورة مصوّرة موثقة لهذا الموديل حالياً · يعرض رسم هيكلي بلون الهيكل المختار.'
                      : 'Verified model photograph unavailable · displaying paint-matched body silhouette.'}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Year, Trim & Color Selectors */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-2">
              <label htmlFor="car-year-select" className="block text-xs font-medium text-zinc-400">
                {lang === 'ar' ? 'سنة الصنع' : 'Model Year'}
              </label>
              <select
                id="car-year-select"
                value={effectiveYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                className="w-full rounded-xl bg-[#0D1016] border border-white/12 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500"
              >
                {activeModel.years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <label htmlFor="car-trim-select" className="block text-xs font-medium text-zinc-400">
                {lang === 'ar' ? 'الفئة' : 'Trim Level'}
              </label>
              <select
                id="car-trim-select"
                value={effectiveTrim}
                onChange={(e) => setSelectedTrim(e.target.value)}
                className="w-full rounded-xl bg-[#0D1016] border border-white/12 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500"
              >
                {activeModel.trims.map((t) => (
                  <option key={t.name} value={t.name}>
                    {t.name} {t.driveType ? `· ${t.driveType}` : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Paint Swatches */}
          <div className="space-y-2.5">
            <div className="text-xs font-medium text-zinc-400">
              {lang === 'ar' ? 'لون السيارة' : 'Exterior Color'} ·{' '}
              <span className="text-zinc-200">
                {lang === 'ar' ? activeColor.nameAr : activeColor.nameEn}
              </span>
            </div>
            <div className="flex flex-wrap gap-2.5">
              {activeModel.colors.map((c) => {
                const isSelected = c.id === activeColor.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedColorId(c.id)}
                    aria-label={lang === 'ar' ? c.nameAr : c.nameEn}
                    className={`w-10 h-10 rounded-full border-2 transition-transform ${
                      isSelected ? 'scale-110 border-white' : 'border-white/20 hover:scale-105'
                    }`}
                    style={{ backgroundColor: c.hex }}
                  />
                );
              })}
            </div>
          </div>

          {/* Specs Summary & CTA */}
          <div className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-4">
            <div className="text-xs text-zinc-400 space-x-2 rtl:space-x-reverse">
              <span>{activeBrand.name}</span>
              <span>·</span>
              <span>{activeModel.name}</span>
              <span>·</span>
              <span className="font-display-num">{effectiveYear}</span>
              {effectiveTrimObj?.driveType && (
                <>
                  <span>·</span>
                  <span>{effectiveTrimObj.driveType}</span>
                </>
              )}
              {effectiveTrimObj?.screenSize && (
                <>
                  <span>·</span>
                  <span>{effectiveTrimObj.screenSize}</span>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={handleApplyCar}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold text-white transition-opacity hover:opacity-95"
              style={{ backgroundColor: config.accentColor }}
            >
              <Palette size={17} />
              <span>{lang === 'ar' ? 'تخصيص الواجهة لهذه السيارة' : 'Customize UI for this car'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
