import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookmarkPlus,
  Check,
  Clock,
  Gauge,
  Palette,
  RotateCcw,
  Trash2,
  Wifi,
} from 'lucide-react';
import {
  applyContrastSuggestions,
  BUILT_IN_COLOR_THEMES,
  clampByte,
  CustomColorTheme,
  DEFAULT_CUSTOM_THEME,
  evaluateThemeContrast,
  getEffectiveButtonBg,
  hexToHsl,
  hexToRgb,
  hslToHex,
  isValidHex,
  normalizeHex,
  rgbToHex,
  SavedCustomTheme,
} from '../../utils/colorTheme';

type ColorFieldKey = Exclude<keyof CustomColorTheme, 'buttonUseBgColor'>;

interface ColorTokenDef {
  key: ColorFieldKey;
  ar: string;
  en: string;
  group: 'bg' | 'buttons' | 'advanced';
}

const COLOR_TOKENS: ColorTokenDef[] = [
  { key: 'bgColor', ar: 'لون الخلفية', en: 'Background Color', group: 'bg' },
  { key: 'buttonBg', ar: 'لون الأزرار', en: 'Button Fill', group: 'buttons' },
  { key: 'buttonText', ar: 'لون نص الأزرار', en: 'Button Text', group: 'buttons' },
  { key: 'buttonBorder', ar: 'لون حدود الأزرار', en: 'Button Border', group: 'buttons' },
  { key: 'iconColor', ar: 'لون الأيقونات', en: 'Icons Color', group: 'buttons' },
  { key: 'buttonPressedBg', ar: 'لون الزر عند الضغط', en: 'Pressed State', group: 'buttons' },
  { key: 'selectedBg', ar: 'لون العناصر المحددة', en: 'Selected Item', group: 'buttons' },
  { key: 'cardBg', ar: 'لون البطاقات', en: 'Card Surface', group: 'advanced' },
  { key: 'clockColor', ar: 'لون الساعة', en: 'Clock Digits', group: 'advanced' },
  { key: 'speedometerColor', ar: 'لون عداد السرعة', en: 'Speedometer', group: 'advanced' },
  { key: 'textColor', ar: 'لون النصوص الأساسية', en: 'Primary Text', group: 'advanced' },
  { key: 'numberColor', ar: 'لون الأرقام والمؤشرات الرقمية', en: 'Numbers', group: 'advanced' },
  { key: 'indicatorColor', ar: 'لون المؤشرات', en: 'Indicators', group: 'advanced' },
  { key: 'dividerColor', ar: 'لون الخطوط والفواصل', en: 'Dividers & Borders', group: 'advanced' },
  { key: 'secondaryText', ar: 'لون العناصر الثانوية', en: 'Secondary Text', group: 'advanced' },
];

interface HslColorWheelProps {
  hex: string;
  onChange: (hex: string) => void;
  size?: number;
}

/**
 * Interactive high-precision HSL Color Wheel drawn once onto a canvas with smooth touch/pointer drag.
 */
const HslColorWheel: React.FC<HslColorWheelProps> = ({ hex, onChange, size = 188 }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const draggingRef = useRef(false);
  const hsl = useMemo(() => hexToHsl(hex), [hex]);

  // Draw the static hue-saturation wheel once per size change (zero CPU churn during drag!)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const radius = size / 2;
    const img = ctx.createImageData(size, size);
    const data = img.data;

    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const dx = x - radius;
        const dy = y - radius;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist > radius) continue;
        let angle = (Math.atan2(dy, dx) * 180) / Math.PI;
        if (angle < 0) angle += 360;
        const sat = Math.min(1, dist / radius) * 100;
        const hexAt = hslToHex(angle, sat, 50);
        const rgb = hexToRgb(hexAt);
        const i = (y * size + x) * 4;
        data[i] = rgb.r;
        data[i + 1] = rgb.g;
        data[i + 2] = rgb.b;
        data[i + 3] = dist > radius - 1.2 ? Math.round((radius - dist) * 212) : 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }, [size]);

  const pickAtClientPoint = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const dx = clientX - rect.left - cx;
    const dy = clientY - rect.top - cy;
    const dist = Math.min(cx, Math.sqrt(dx * dx + dy * dy));
    let angle = (Math.atan2(dy, dx) * 180) / Math.PI;
    if (angle < 0) angle += 360;
    const sat = Math.round((dist / cx) * 100);
    onChange(hslToHex(Math.round(angle), sat, hsl.l));
  };

  // Indicator marker position
  const rad = (hsl.h * Math.PI) / 180;
  const rPct = (hsl.s / 100) * 50;
  const markerLeft = 50 + Math.cos(rad) * rPct;
  const markerTop = 50 + Math.sin(rad) * rPct;

  return (
    <div
      className="relative shrink-0 touch-none select-none cursor-crosshair rounded-full"
      style={{ width: size, height: size }}
      onPointerDown={(e) => {
        draggingRef.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        pickAtClientPoint(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (!draggingRef.current) return;
        pickAtClientPoint(e.clientX, e.clientY);
      }}
      onPointerUp={() => {
        draggingRef.current = false;
      }}
      onPointerCancel={() => {
        draggingRef.current = false;
      }}
    >
      <canvas
        ref={canvasRef}
        width={size}
        height={size}
        aria-label="Color wheel"
        className="w-full h-full rounded-full block shadow-inner"
      />
      {/* Subtle lightness veil so wheel visually tracks lightness */}
      <div
        className="pointer-events-none absolute inset-0 rounded-full"
        style={{
          backgroundColor: hsl.l < 50 ? `rgba(0,0,0,${((50 - hsl.l) / 50) * 0.72})` : `rgba(255,255,255,${((hsl.l - 50) / 50) * 0.78})`,
        }}
      />
      <span
        className="pointer-events-none absolute w-4 h-4 -ml-2 -mt-2 rounded-full border-2 border-white shadow-[0_0_0_1.5px_rgba(0,0,0,0.65)]"
        style={{
          left: `${markerLeft}%`,
          top: `${markerTop}%`,
          backgroundColor: hex,
        }}
      />
    </div>
  );
};

interface ColorThemeStudioProps {
  lang: 'ar' | 'en';
  theme: CustomColorTheme;
  savedThemes: SavedCustomTheme[];
  onChangeTheme: (next: CustomColorTheme) => void;
  onSaveNamedTheme: (name: string, theme: CustomColorTheme) => void;
  onDeleteSavedTheme: (id: string) => void;
  onResetDefaultColors: () => void;
}

export const ColorThemeStudio: React.FC<ColorThemeStudioProps> = ({
  lang,
  theme,
  savedThemes,
  onChangeTheme,
  onSaveNamedTheme,
  onDeleteSavedTheme,
  onResetDefaultColors,
}) => {
  const isAr = lang === 'ar';
  const [activeKey, setActiveKey] = useState<ColorFieldKey>('bgColor');
  const [groupTab, setGroupTab] = useState<'bg' | 'buttons' | 'advanced'>('bg');
  const [hexDraft, setHexDraft] = useState(theme.bgColor);
  const [themeNameInput, setThemeNameInput] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const activeHex =
    activeKey === 'buttonBg' && theme.buttonUseBgColor ? theme.bgColor : theme[activeKey];
  const activeRgb = useMemo(() => hexToRgb(activeHex), [activeHex]);
  const activeHsl = useMemo(() => hexToHsl(activeHex), [activeHex]);
  const contrastIssues = useMemo(() => evaluateThemeContrast(theme), [theme]);
  const effectiveBtnBg = getEffectiveButtonBg(theme);

  useEffect(() => {
    setHexDraft(activeHex);
  }, [activeHex]);

  const setColor = (key: ColorFieldKey, value: string) => {
    const safe = normalizeHex(value, theme[key]);
    if (key === 'buttonBg' && theme.buttonUseBgColor) {
      onChangeTheme({ ...theme, buttonUseBgColor: false, buttonBg: safe });
    } else {
      onChangeTheme({ ...theme, [key]: safe });
    }
  };

  const handleGroupSwitch = (g: 'bg' | 'buttons' | 'advanced') => {
    setGroupTab(g);
    const first = COLOR_TOKENS.find((t) => t.group === g);
    if (first) setActiveKey(first.key);
  };

  const handleSaveTheme = () => {
    const clean = themeNameInput.trim();
    if (!clean) {
      setFeedback(isAr ? 'اكتب اسماً للثيم أولاً قبل الحفظ.' : 'Enter a theme name first.');
      return;
    }
    onSaveNamedTheme(clean, theme);
    setThemeNameInput('');
    setFeedback(isAr ? `تم حفظ الثيم «${clean}» بنجاح.` : `Saved theme "${clean}".`);
    window.setTimeout(() => setFeedback(null), 3200);
  };

  const visibleTokens = COLOR_TOKENS.filter((t) => t.group === groupTab);
  const activeMeta = COLOR_TOKENS.find((t) => t.key === activeKey) || COLOR_TOKENS[0];
  const allThemes = [...BUILT_IN_COLOR_THEMES, ...savedThemes];

  return (
    <div className="space-y-5" dir={isAr ? 'rtl' : 'ltr'}>
      {/* Header + Restore Default */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span
            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: `${theme.selectedBg}26`, color: theme.iconColor }}
          >
            <Palette size={19} />
          </span>
          <div>
            <h2 className="text-lg font-extrabold" style={{ color: theme.textColor }}>
              {isAr ? 'استوديو تخصيص الألوان بالكامل' : 'Full Color Theme Studio'}
            </h2>
            <p className="text-xs" style={{ color: theme.secondaryText }}>
              {isAr
                ? 'تتطبق الألوان فوراً في المعاينة المباشرة وتُحفظ تلقائياً بعد إعادة تشغيل الشاشة.'
                : 'Changes apply live immediately and persist automatically across restarts.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          data-testid="reset-colors-btn"
          onClick={() => {
            onResetDefaultColors();
            setFeedback(isAr ? 'تمت استعادة الألوان الافتراضية.' : 'Restored default colors.');
            window.setTimeout(() => setFeedback(null), 2600);
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors"
          style={{
            backgroundColor: effectiveBtnBg,
            color: theme.buttonText,
            borderColor: theme.buttonBorder,
          }}
        >
          <RotateCcw size={13} />
          <span>{isAr ? 'استعادة الألوان الافتراضية' : 'Restore Defaults'}</span>
        </button>
      </div>

      {feedback && (
        <div
          role="status"
          className="px-3.5 py-2 rounded-xl text-xs font-semibold border flex items-center gap-2"
          style={{
            backgroundColor: `${theme.indicatorColor}1A`,
            borderColor: `${theme.indicatorColor}55`,
            color: theme.textColor,
          }}
        >
          <Check size={14} style={{ color: theme.indicatorColor }} />
          <span>{feedback}</span>
        </div>
      )}

      {/* Main Split: Live Mini Preview + Picker Wheel + Tokens */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left / Start: Token groups + Color Wheel + HEX/RGB */}
        <div
          className="lg:col-span-7 rounded-2xl p-4 sm:p-5 border space-y-4"
          style={{ backgroundColor: theme.cardBg, borderColor: theme.dividerColor }}
        >
          {/* Section tabs */}
          <div
            className="grid grid-cols-3 gap-1 p-1 rounded-xl border"
            style={{ backgroundColor: theme.bgColor, borderColor: theme.dividerColor }}
          >
            {(
              [
                ['bg', isAr ? 'الخلفية' : 'Background'],
                ['buttons', isAr ? 'الأزرار والأيقونات' : 'Buttons & Icons'],
                ['advanced', isAr ? 'تخصيص متقدم' : 'Advanced'],
              ] as const
            ).map(([gid, label]) => (
              <button
                key={gid}
                type="button"
                onClick={() => handleGroupSwitch(gid)}
                className="py-2 rounded-lg text-xs font-bold transition-colors"
                style={
                  groupTab === gid
                    ? { backgroundColor: theme.selectedBg, color: theme.buttonText }
                    : { color: theme.secondaryText }
                }
              >
                {label}
              </button>
            ))}
          </div>

          {/* Independent button background toggle */}
          {groupTab === 'buttons' && (
            <label
              className="flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-xs cursor-pointer"
              style={{ borderColor: theme.dividerColor, backgroundColor: theme.bgColor }}
            >
              <span className="font-semibold" style={{ color: theme.textColor }}>
                {isAr ? 'استخدام نفس لون الخلفية للأزرار' : 'Use same color as background for buttons'}
              </span>
              <input
                type="checkbox"
                checked={theme.buttonUseBgColor}
                onChange={(e) =>
                  onChangeTheme({ ...theme, buttonUseBgColor: e.target.checked })
                }
                className="w-4 h-4 accent-blue-500"
              />
            </label>
          )}

          {/* Token selector chips */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {visibleTokens.map((tok) => {
              const swatch =
                tok.key === 'buttonBg' && theme.buttonUseBgColor ? theme.bgColor : theme[tok.key];
              const isSelected = activeKey === tok.key;
              return (
                <button
                  key={tok.key}
                  type="button"
                  data-testid={`color-token-${tok.key}`}
                  onClick={() => setActiveKey(tok.key)}
                  className="flex items-center gap-2 px-2.5 py-2 rounded-xl border text-start transition-all"
                  style={{
                    backgroundColor: isSelected ? `${theme.selectedBg}24` : theme.bgColor,
                    borderColor: isSelected ? theme.selectedBg : theme.dividerColor,
                  }}
                >
                  <span
                    className="w-6 h-6 rounded-lg border shrink-0 shadow-sm"
                    style={{ backgroundColor: swatch, borderColor: 'rgba(128,128,128,0.4)' }}
                  />
                  <div className="min-w-0">
                    <div
                      className="text-[11px] font-bold truncate"
                      style={{ color: theme.textColor }}
                    >
                      {isAr ? tok.ar : tok.en}
                    </div>
                    <div
                      className="text-[9.5px] font-display-num uppercase"
                      style={{ color: theme.secondaryText }}
                      dir="ltr"
                    >
                      {swatch}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Interactive Wheel + Precision Sliders + Manual HEX & RGB */}
          <div
            className="pt-4 border-t flex flex-col sm:flex-row items-center gap-5"
            style={{ borderColor: theme.dividerColor }}
          >
            <HslColorWheel
              hex={activeHex}
              onChange={(hex) => setColor(activeKey, hex)}
              size={184}
            />

            <div className="flex-1 w-full space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold" style={{ color: theme.textColor }}>
                  {isAr ? activeMeta.ar : activeMeta.en}
                </span>
                <div className="flex items-center gap-2">
                  <span
                    className="w-6 h-6 rounded-md border"
                    style={{ backgroundColor: activeHex, borderColor: theme.dividerColor }}
                  />
                  <input
                    type="color"
                    aria-label={isAr ? `منتقي لون ${activeMeta.ar}` : `Pick ${activeMeta.en}`}
                    value={activeHex}
                    onChange={(e) => setColor(activeKey, e.target.value)}
                    className="w-8 h-7 rounded cursor-pointer border-0 bg-transparent p-0"
                  />
                </div>
              </div>

              {/* Lightness fine slider */}
              <div className="space-y-1">
                <div className="flex justify-between text-[10.5px]" style={{ color: theme.secondaryText }}>
                  <span>{isAr ? 'الإضاءة / الدرجة الدقيقة' : 'Lightness / Fine Shade'}</span>
                  <span className="font-display-num" dir="ltr">{activeHsl.l}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={activeHsl.l}
                  onChange={(e) =>
                    setColor(activeKey, hslToHex(activeHsl.h, activeHsl.s, Number(e.target.value)))
                  }
                  className="w-full h-2.5 rounded-full appearance-none cursor-pointer"
                  style={{
                    background: `linear-gradient(90deg, #000000 0%, ${hslToHex(activeHsl.h, activeHsl.s, 50)} 50%, #FFFFFF 100%)`,
                  }}
                />
              </div>

              {/* Saturation slider */}
              <div className="space-y-1">
                <div className="flex justify-between text-[10.5px]" style={{ color: theme.secondaryText }}>
                  <span>{isAr ? 'التشبّع اللوني' : 'Saturation'}</span>
                  <span className="font-display-num" dir="ltr">{activeHsl.s}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={activeHsl.s}
                  onChange={(e) =>
                    setColor(activeKey, hslToHex(activeHsl.h, Number(e.target.value), activeHsl.l))
                  }
                  className="w-full h-2.5 rounded-full appearance-none cursor-pointer"
                  style={{
                    background: `linear-gradient(90deg, ${hslToHex(activeHsl.h, 0, activeHsl.l)} 0%, ${hslToHex(activeHsl.h, 100, activeHsl.l)} 100%)`,
                  }}
                />
              </div>

              {/* Manual HEX + RGB inputs */}
              <div className="grid grid-cols-4 gap-2 pt-1 text-[11px]" dir="ltr">
                <div className="col-span-4 sm:col-span-1 space-y-0.5">
                  <label className="text-[10px] font-semibold block" style={{ color: theme.secondaryText }}>
                    HEX
                  </label>
                  <input
                    type="text"
                    data-testid="color-hex-input"
                    value={hexDraft}
                    maxLength={7}
                    onChange={(e) => {
                      const val = e.target.value;
                      setHexDraft(val);
                      if (isValidHex(val)) setColor(activeKey, val);
                    }}
                    className="w-full rounded-lg border px-2 py-1.5 font-display-num text-xs"
                    style={{
                      backgroundColor: theme.bgColor,
                      color: theme.textColor,
                      borderColor: isValidHex(hexDraft) ? theme.dividerColor : '#EF4444',
                    }}
                  />
                </div>
                {(
                  [
                    ['r', 'R', activeRgb.r],
                    ['g', 'G', activeRgb.g],
                    ['b', 'B', activeRgb.b],
                  ] as const
                ).map(([ch, label, val]) => (
                  <div key={ch} className="space-y-0.5">
                    <label className="text-[10px] font-semibold block" style={{ color: theme.secondaryText }}>
                      {label}
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={255}
                      data-testid={`color-rgb-${ch}`}
                      value={val}
                      onChange={(e) => {
                        const nextV = clampByte(Number(e.target.value));
                        const rgb = { ...activeRgb, [ch]: nextV };
                        setColor(activeKey, rgbToHex(rgb.r, rgb.g, rgb.b));
                      }}
                      className="w-full rounded-lg border px-2 py-1.5 font-display-num text-xs"
                      style={{
                        backgroundColor: theme.bgColor,
                        color: theme.textColor,
                        borderColor: theme.dividerColor,
                      }}
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Right / End: Live Cockpit Preview + Contrast Warning + Saved Themes */}
        <div className="lg:col-span-5 space-y-4">
          {/* Live Interactive Preview Box */}
          <div
            data-testid="color-live-preview"
            className="rounded-2xl p-4 border space-y-3"
            style={{ backgroundColor: theme.bgColor, borderColor: theme.dividerColor }}
          >
            <div className="flex items-center justify-between text-[11px] font-bold">
              <span style={{ color: theme.textColor }}>
                {isAr ? 'معاينة مباشرة للواجهة' : 'Live Preview'}
              </span>
              <span className="inline-flex items-center gap-1.5" style={{ color: theme.indicatorColor }}>
                <Wifi size={12} />
                {isAr ? 'متصل' : 'Online'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div
                className="rounded-xl p-3 border text-center"
                style={{ backgroundColor: theme.cardBg, borderColor: theme.dividerColor }}
              >
                <Gauge size={16} className="mx-auto mb-1" style={{ color: theme.speedometerColor }} />
                <div
                  className="font-display-num text-2xl font-extrabold leading-none"
                  style={{ color: theme.speedometerColor }}
                >
                  118
                </div>
                <div className="text-[10px] mt-1" style={{ color: theme.secondaryText }}>
                  {isAr ? 'كم/س' : 'KM/H'}
                </div>
              </div>
              <div
                className="rounded-xl p-3 border text-center flex flex-col justify-center"
                style={{ backgroundColor: theme.cardBg, borderColor: theme.dividerColor }}
              >
                <Clock size={14} className="mx-auto mb-1" style={{ color: theme.iconColor }} />
                <div
                  className="font-display-num text-xl font-bold leading-none"
                  style={{ color: theme.clockColor }}
                  dir="ltr"
                >
                  09:42
                </div>
                <div className="text-[10px] mt-1 font-display-num" style={{ color: theme.numberColor }}>
                  {isAr ? 'متبقي 00:41' : 'Left 00:41'}
                </div>
              </div>
            </div>

            <div
              className="border-t pt-2.5 flex items-center gap-2"
              style={{ borderColor: theme.dividerColor }}
            >
              <button
                type="button"
                className="flex-1 py-2 rounded-xl text-xs font-bold border"
                style={{
                  backgroundColor: effectiveBtnBg,
                  color: theme.buttonText,
                  borderColor: theme.buttonBorder,
                }}
              >
                {isAr ? 'زر عادي' : 'Button'}
              </button>
              <button
                type="button"
                className="flex-1 py-2 rounded-xl text-xs font-bold border"
                style={{
                  backgroundColor: theme.selectedBg,
                  color: theme.buttonText,
                  borderColor: theme.selectedBg,
                }}
              >
                {isAr ? 'عنصر محدد' : 'Selected'}
              </button>
              <button
                type="button"
                className="flex-1 py-2 rounded-xl text-xs font-bold border"
                style={{
                  backgroundColor: theme.buttonPressedBg,
                  color: theme.buttonText,
                  borderColor: theme.buttonBorder,
                }}
              >
                {isAr ? 'عند الضغط' : 'Pressed'}
              </button>
            </div>
          </div>

          {/* Contrast Warning (non-blocking suggestion) */}
          {contrastIssues.length > 0 && (
            <div
              role="alert"
              data-testid="contrast-warning"
              className="rounded-2xl p-3.5 border border-amber-400/45 bg-amber-500/12 space-y-2 text-xs"
            >
              <div className="flex items-start gap-2 text-amber-200 font-bold">
                <AlertTriangle size={16} className="shrink-0 mt-0.5" />
                <span>
                  {isAr
                    ? 'تنبيه وضوح القراءة: بعض الألوان المختارة ذات تباين منخفض أثناء القيادة.'
                    : 'Contrast warning: some selected colors may be hard to read while driving.'}
                </span>
              </div>
              <ul className="space-y-1 text-[11px] text-amber-100/90 ps-6 list-disc">
                {contrastIssues.slice(0, 3).map((issue) => (
                  <li key={issue.id}>
                    {isAr ? issue.labelAr : issue.labelEn} ({issue.ratio}:1)
                  </li>
                ))}
              </ul>
              <button
                type="button"
                data-testid="fix-contrast-btn"
                onClick={() => onChangeTheme(applyContrastSuggestions(theme, contrastIssues))}
                className="w-full py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs transition-colors"
              >
                {isAr ? 'تحسين التباين المقترح بنقرة واحدة' : 'Apply Readable Contrast Suggestion'}
              </button>
            </div>
          )}

          {/* Save Named Custom Theme */}
          <div
            className="rounded-2xl p-4 border space-y-3"
            style={{ backgroundColor: theme.cardBg, borderColor: theme.dividerColor }}
          >
            <div className="text-xs font-extrabold" style={{ color: theme.textColor }}>
              {isAr ? 'حفظ التصميم كثيم باسم مخصص' : 'Save Current Colors as Named Theme'}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                data-testid="save-theme-name-input"
                value={themeNameInput}
                onChange={(e) => setThemeNameInput(e.target.value)}
                placeholder={isAr ? 'مثال: تصميم الليل الخاص...' : 'e.g. Night Blue...'}
                className="flex-1 min-w-0 rounded-xl border px-3 py-2 text-xs"
                style={{
                  backgroundColor: theme.bgColor,
                  color: theme.textColor,
                  borderColor: theme.dividerColor,
                }}
              />
              <button
                type="button"
                data-testid="save-theme-btn"
                onClick={handleSaveTheme}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold shrink-0"
                style={{ backgroundColor: theme.selectedBg, color: theme.buttonText }}
              >
                <BookmarkPlus size={14} />
                <span>{isAr ? 'حفظ' : 'Save'}</span>
              </button>
            </div>

            <div className="space-y-1.5 max-h-44 overflow-y-auto pt-1">
              {allThemes.map((preset) => (
                <div
                  key={preset.id}
                  className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border"
                  style={{ backgroundColor: theme.bgColor, borderColor: theme.dividerColor }}
                >
                  <button
                    type="button"
                    onClick={() => onChangeTheme(preset.theme)}
                    className="flex items-center gap-2 min-w-0 flex-1 text-start"
                  >
                    <span className="flex -space-x-1 shrink-0" dir="ltr">
                      {[preset.theme.bgColor, preset.theme.cardBg, preset.theme.selectedBg].map((c, idx) => (
                        <span
                          key={idx}
                          className="w-4 h-4 rounded-full border border-white/30"
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </span>
                    <span className="text-xs font-semibold truncate" style={{ color: theme.textColor }}>
                      {preset.name}
                    </span>
                  </button>
                  {!preset.isBuiltIn && (
                    <button
                      type="button"
                      onClick={() => onDeleteSavedTheme(preset.id)}
                      aria-label={isAr ? `حذف ${preset.name}` : `Delete ${preset.name}`}
                      className="p-1.5 rounded-lg hover:bg-rose-500/20 text-rose-400 shrink-0"
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
