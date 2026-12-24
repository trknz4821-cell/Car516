import React, { useMemo, useState } from 'react';
import { Check, Search, X } from 'lucide-react';
import { CAR_ASSETS, CAR_BRANDS, CAR_MODELS } from '../../data/cars';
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

export const getBodyRepresentativeImage = (bodyType: SelectedCar['bodyType']): string => {
  if (bodyType === 'suv' || bodyType === 'truck') return CAR_ASSETS.suvCategory;
  if (bodyType === 'coupe' || bodyType === 'electric') return CAR_ASSETS.coupeCategory;
  return CAR_ASSETS.sedanCategory;
};

export const QuickCarModal: React.FC<QuickCarModalProps> = ({
  open,
  onClose,
  lang,
  accentColor,
  current,
  onSelect,
}) => {
  const [selectedBrandId, setSelectedBrandId] = useState(current?.brandId || CAR_BRANDS[0]?.id || '');
  const [query, setQuery] = useState('');

  const filteredBrands = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return CAR_BRANDS;
    return CAR_BRANDS.filter(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        b.nameAr.includes(q),
    );
  }, [query]);

  const models = useMemo(
    () => CAR_MODELS.filter((m) => m.brandId === selectedBrandId),
    [selectedBrandId],
  );

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'ar' ? 'اختيار السيارة' : 'Select vehicle'}
    >
      <div
        className="w-full max-w-4xl max-h-[85vh] cockpit-pod rounded-3xl overflow-hidden flex flex-col"
        dir={lang === 'ar' ? 'rtl' : 'ltr'}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div>
            <h2 className="text-lg font-bold text-white">
              {lang === 'ar' ? 'اختر سيارتك للشاشة الرئيسية' : 'Select Your Vehicle'}
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              {lang === 'ar'
                ? 'تتحدث صورة السيارة والتفاصيل في منتصف الشاشة فوراً.'
                : 'The center hero stage updates immediately with your selection.'}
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
          {/* Brands column */}
          <div className="md:col-span-4 border-b md:border-b-0 md:border-e border-white/10 p-3 flex flex-col gap-2 min-h-0">
            <div className="relative">
              <Search size={14} className="absolute top-1/2 -translate-y-1/2 start-3 text-zinc-500" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={lang === 'ar' ? 'ابحث عن الشركة...' : 'Search brand...'}
                className="w-full ps-9 pe-3 py-2 rounded-xl bg-white/[0.05] border border-white/10 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-blue-500"
              />
            </div>
            <div className="flex-1 overflow-y-auto space-y-1 max-h-40 md:max-h-none pe-1">
              {filteredBrands.map((brand) => {
                const active = brand.id === selectedBrandId;
                return (
                  <button
                    key={brand.id}
                    type="button"
                    onClick={() => setSelectedBrandId(brand.id)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                      active
                        ? 'text-white border border-white/20'
                        : 'text-zinc-300 hover:bg-white/[0.06] border border-transparent'
                    }`}
                    style={active ? { backgroundColor: `${accentColor}2A` } : undefined}
                  >
                    <span>{lang === 'ar' ? brand.nameAr : brand.name}</span>
                    <span className="text-[10px] text-zinc-500">{brand.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Models grid */}
          <div className="md:col-span-8 p-4 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3 content-start">
            {models.map((model) => {
              const brand = CAR_BRANDS.find((b) => b.id === model.brandId);
              const imgUrl = model.representativeImage || getBodyRepresentativeImage(model.bodyType);
              const selected = model.id === current?.modelId;
              const defaultColor = model.colors[0];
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
                      year: model.years[0] ?? 2025,
                      trim: model.trims[0]?.name || 'Standard',
                      colorHex: defaultColor?.hex || '#14171D',
                      colorName: defaultColor?.nameEn || 'Obsidian Black',
                      bodyType: model.bodyType,
                      showRepresentativeImage: Boolean(model.representativeImage),
                      representativeImageUrl: model.representativeImage || '',
                    });
                    onClose();
                  }}
                  className={`text-start rounded-2xl overflow-hidden border transition-all group ${
                    selected
                      ? 'border-blue-400 bg-white/[0.07]'
                      : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.06]'
                  }`}
                >
                  <div className="relative h-28 bg-black overflow-hidden">
                    {model.representativeImage ? (
                      <img
                        src={imgUrl}
                        alt={`${brand?.name} ${model.name}`}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center p-4 bg-gradient-to-b from-zinc-900 to-black">
                        <CarSilhouette
                          bodyType={model.bodyType}
                          colorHex={defaultColor?.hex || '#9DA5B2'}
                          className="w-full max-w-[190px] h-auto"
                        />
                      </div>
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
                    <div>
                      <div className="text-sm font-bold text-white">{model.name}</div>
                      <div className="text-[11px] text-zinc-400">
                        {lang === 'ar' ? model.nameAr : brand?.name} · {model.years[0]}
                      </div>
                    </div>
                    <span className="text-[10px] uppercase tracking-wider text-zinc-500">
                      {model.bodyType}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
