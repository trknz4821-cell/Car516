export interface CustomColorTheme {
  /** Global application & cockpit background */
  bgColor: string;
  /** Surface color for cards, pods, and panels */
  cardBg: string;
  /** Button fill color (independent from bgColor unless buttonUseBgColor is true) */
  buttonBg: string;
  /** When true, buttons mirror bgColor automatically */
  buttonUseBgColor: boolean;
  /** Text inside buttons */
  buttonText: string;
  /** Border stroke around buttons */
  buttonBorder: string;
  /** Color of UI icons */
  iconColor: string;
  /** Button background while pressed/active */
  buttonPressedBg: string;
  /** Highlight fill for selected tabs/items */
  selectedBg: string;
  /** Clock digits color */
  clockColor: string;
  /** Speedometer arc & hero readout color */
  speedometerColor: string;
  /** Primary body/heading text color */
  textColor: string;
  /** Numeric metrics / counters color */
  numberColor: string;
  /** Status indicators / live highlights color */
  indicatorColor: string;
  /** Hairline borders & dividers */
  dividerColor: string;
  /** Muted/secondary text labels */
  secondaryText: string;
}

export interface SavedCustomTheme {
  id: string;
  name: string;
  theme: CustomColorTheme;
  createdAt: string;
  isBuiltIn?: boolean;
}

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface HslColor {
  h: number; // 0..360
  s: number; // 0..100
  l: number; // 0..100
}

export interface ContrastIssue {
  id: string;
  labelAr: string;
  labelEn: string;
  fgKey: keyof CustomColorTheme;
  bgKey: keyof CustomColorTheme;
  ratio: number;
  minRatio: number;
  suggestedFg: string;
}

export const DEFAULT_CUSTOM_THEME: CustomColorTheme = {
  bgColor: '#060709',
  cardBg: '#0E121A',
  buttonBg: '#161C27',
  buttonUseBgColor: false,
  buttonText: '#F1F3F6',
  buttonBorder: '#2A3344',
  iconColor: '#60A5FA',
  buttonPressedBg: '#2563EB',
  selectedBg: '#3B82F6',
  clockColor: '#F8FAFC',
  speedometerColor: '#3B82F6',
  textColor: '#F1F3F6',
  numberColor: '#F8FAFC',
  indicatorColor: '#10B981',
  dividerColor: '#1F2633',
  secondaryText: '#9CA3AF',
};

export const BUILT_IN_COLOR_THEMES: SavedCustomTheme[] = [
  {
    id: 'builtin-obsidian-sapphire',
    name: 'أوبسيديان ياقوتي (الافتراضي)',
    isBuiltIn: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    theme: { ...DEFAULT_CUSTOM_THEME },
  },
  {
    id: 'builtin-champagne-gold',
    name: 'الذهبي الملكي',
    isBuiltIn: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    theme: {
      bgColor: '#090806',
      cardBg: '#14110C',
      buttonBg: '#1E1911',
      buttonUseBgColor: false,
      buttonText: '#FBF5E6',
      buttonBorder: '#473A22',
      iconColor: '#D4AF37',
      buttonPressedBg: '#B88D1B',
      selectedBg: '#D4AF37',
      clockColor: '#FFF7DF',
      speedometerColor: '#D4AF37',
      textColor: '#FAF4E8',
      numberColor: '#F4D47A',
      indicatorColor: '#D4AF37',
      dividerColor: '#2E261A',
      secondaryText: '#B7AA92',
    },
  },
  {
    id: 'builtin-emerald-grand',
    name: 'الزمردي الفاخر',
    isBuiltIn: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    theme: {
      bgColor: '#050908',
      cardBg: '#0B1613',
      buttonBg: '#11221D',
      buttonUseBgColor: false,
      buttonText: '#ECFDF5',
      buttonBorder: '#1F4238',
      iconColor: '#34D399',
      buttonPressedBg: '#059669',
      selectedBg: '#10B981',
      clockColor: '#ECFDF5',
      speedometerColor: '#10B981',
      textColor: '#F0FDF9',
      numberColor: '#A7F3D0',
      indicatorColor: '#34D399',
      dividerColor: '#1A312B',
      secondaryText: '#94B8AE',
    },
  },
  {
    id: 'builtin-track-crimson',
    name: 'سباق كربون أحمر',
    isBuiltIn: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    theme: {
      bgColor: '#080506',
      cardBg: '#150C0E',
      buttonBg: '#201114',
      buttonUseBgColor: false,
      buttonText: '#FEF2F2',
      buttonBorder: '#471F26',
      iconColor: '#FB7185',
      buttonPressedBg: '#BE123C',
      selectedBg: '#E11D48',
      clockColor: '#FFF1F2',
      speedometerColor: '#F43F5E',
      textColor: '#FFF5F5',
      numberColor: '#FECDD3',
      indicatorColor: '#FB7185',
      dividerColor: '#32181E',
      secondaryText: '#BFA0A6',
    },
  },
  {
    id: 'builtin-daylight-titanium',
    name: 'تيتانيوم نهاري',
    isBuiltIn: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    theme: {
      bgColor: '#EDF1F6',
      cardBg: '#FFFFFF',
      buttonBg: '#E2E8F0',
      buttonUseBgColor: false,
      buttonText: '#0F172A',
      buttonBorder: '#CBD5E1',
      iconColor: '#2563EB',
      buttonPressedBg: '#1D4ED8',
      selectedBg: '#2563EB',
      clockColor: '#0F172A',
      speedometerColor: '#2563EB',
      textColor: '#0F172A',
      numberColor: '#1E293B',
      indicatorColor: '#059669',
      dividerColor: '#CBD5E1',
      secondaryText: '#475569',
    },
  },
];

export function clampByte(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(255, Math.round(value)));
}

export function isValidHex(input: string): boolean {
  if (typeof input !== 'string') return false;
  return /^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(input.trim());
}

export function normalizeHex(input: string, fallback = '#000000'): string {
  if (typeof input !== 'string') return fallback;
  const cleaned = input.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    const r = cleaned[0] + cleaned[0];
    const g = cleaned[1] + cleaned[1];
    const b = cleaned[2] + cleaned[2];
    return `#${r}${g}${b}`.toUpperCase();
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return `#${cleaned}`.toUpperCase();
  }
  return fallback;
}

export function hexToRgb(hex: string): RgbColor {
  const safe = normalizeHex(hex, '#000000').slice(1);
  return {
    r: parseInt(safe.slice(0, 2), 16),
    g: parseInt(safe.slice(2, 4), 16),
    b: parseInt(safe.slice(4, 6), 16),
  };
}

export function rgbToHex(r: number, g: number, b: number): string {
  const rr = clampByte(r).toString(16).padStart(2, '0');
  const gg = clampByte(g).toString(16).padStart(2, '0');
  const bb = clampByte(b).toString(16).padStart(2, '0');
  return `#${rr}${gg}${bb}`.toUpperCase();
}

export function hexToHsl(hex: string): HslColor {
  const { r, g, b } = hexToRgb(hex);
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;
  const l = (max + min) / 2;

  let h = 0;
  let s = 0;

  if (delta !== 0) {
    s = delta / (1 - Math.abs(2 * l - 1));
    if (max === rn) {
      h = 60 * (((gn - bn) / delta) % 6);
    } else if (max === gn) {
      h = 60 * ((bn - rn) / delta + 2);
    } else {
      h = 60 * ((rn - gn) / delta + 4);
    }
  }
  if (h < 0) h += 360;

  return {
    h: Math.round(h) % 360,
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

export function hslToHex(h: number, s: number, l: number): string {
  const hn = ((h % 360) + 360) % 360;
  const sn = Math.max(0, Math.min(100, s)) / 100;
  const ln = Math.max(0, Math.min(100, l)) / 100;

  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
  const m = ln - c / 2;

  let r = 0;
  let g = 0;
  let b = 0;

  if (hn < 60) {
    r = c; g = x; b = 0;
  } else if (hn < 120) {
    r = x; g = c; b = 0;
  } else if (hn < 180) {
    r = 0; g = c; b = x;
  } else if (hn < 240) {
    r = 0; g = x; b = c;
  } else if (hn < 300) {
    r = x; g = 0; b = c;
  } else {
    r = c; g = 0; b = x;
  }

  return rgbToHex((r + m) * 255, (g + m) * 255, (b + m) * 255);
}

export function hexWithAlpha(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  const a = Math.max(0, Math.min(1, alpha));
  return `rgba(${r}, ${g}, ${b}, ${Number(a.toFixed(3))})`;
}

export function mixHex(hexA: string, hexB: string, ratioB: number): string {
  const t = Math.max(0, Math.min(1, ratioB));
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  return rgbToHex(
    a.r + (b.r - a.r) * t,
    a.g + (b.g - a.g) * t,
    a.b + (b.b - a.b) * t,
  );
}

export function relativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function isLightColor(hex: string): boolean {
  return relativeLuminance(hex) > 0.45;
}

export function contrastRatio(fgHex: string, bgHex: string): number {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

export function suggestReadableForeground(bgHex: string): string {
  return isLightColor(bgHex) ? '#0F172A' : '#F8FAFC';
}

export function getEffectiveButtonBg(theme: CustomColorTheme): string {
  return theme.buttonUseBgColor ? theme.bgColor : theme.buttonBg;
}

export function evaluateThemeContrast(theme: CustomColorTheme): ContrastIssue[] {
  const effectiveBtnBg = getEffectiveButtonBg(theme);
  const checks: Array<{
    id: string;
    labelAr: string;
    labelEn: string;
    fgKey: keyof CustomColorTheme;
    bgKey: keyof CustomColorTheme;
    fg: string;
    bg: string;
    minRatio: number;
  }> = [
    {
      id: 'text-on-bg',
      labelAr: 'تباين النصوص على الخلفية',
      labelEn: 'Text on background',
      fgKey: 'textColor',
      bgKey: 'bgColor',
      fg: theme.textColor,
      bg: theme.bgColor,
      minRatio: 4.5,
    },
    {
      id: 'text-on-card',
      labelAr: 'تباين النصوص على البطاقات',
      labelEn: 'Text on cards',
      fgKey: 'textColor',
      bgKey: 'cardBg',
      fg: theme.textColor,
      bg: theme.cardBg,
      minRatio: 4.5,
    },
    {
      id: 'btn-text-on-btn',
      labelAr: 'تباين نص الأزرار على لون الزر',
      labelEn: 'Button text on button fill',
      fgKey: 'buttonText',
      bgKey: 'buttonBg',
      fg: theme.buttonText,
      bg: effectiveBtnBg,
      minRatio: 4.5,
    },
    {
      id: 'clock-on-card',
      labelAr: 'وضوح لون الساعة على البطاقة',
      labelEn: 'Clock legibility on card',
      fgKey: 'clockColor',
      bgKey: 'cardBg',
      fg: theme.clockColor,
      bg: theme.cardBg,
      minRatio: 3.0,
    },
    {
      id: 'speed-on-card',
      labelAr: 'وضوح عداد السرعة على البطاقة',
      labelEn: 'Speedometer legibility',
      fgKey: 'speedometerColor',
      bgKey: 'cardBg',
      fg: theme.speedometerColor,
      bg: theme.cardBg,
      minRatio: 3.0,
    },
    {
      id: 'numbers-on-card',
      labelAr: 'وضوح الأرقام على البطاقات',
      labelEn: 'Numbers on cards',
      fgKey: 'numberColor',
      bgKey: 'cardBg',
      fg: theme.numberColor,
      bg: theme.cardBg,
      minRatio: 3.5,
    },
  ];

  const issues: ContrastIssue[] = [];
  for (const c of checks) {
    const ratio = contrastRatio(c.fg, c.bg);
    if (ratio < c.minRatio) {
      issues.push({
        id: c.id,
        labelAr: c.labelAr,
        labelEn: c.labelEn,
        fgKey: c.fgKey,
        bgKey: c.bgKey,
        ratio,
        minRatio: c.minRatio,
        suggestedFg: suggestReadableForeground(c.bg),
      });
    }
  }
  return issues;
}

export function applyContrastSuggestions(
  theme: CustomColorTheme,
  issues: ContrastIssue[],
): CustomColorTheme {
  const next = { ...theme };
  for (const issue of issues) {
    if (issue.fgKey !== 'buttonUseBgColor') {
      next[issue.fgKey] = issue.suggestedFg;
    }
  }
  return next;
}

export function hydrateCustomColorTheme(raw: unknown): CustomColorTheme {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_CUSTOM_THEME };
  const obj = raw as Partial<Record<keyof CustomColorTheme, unknown>>;
  const pick = (key: keyof CustomColorTheme, fallback: string) =>
    typeof obj[key] === 'string' && isValidHex(obj[key] as string)
      ? normalizeHex(obj[key] as string, fallback)
      : fallback;

  return {
    bgColor: pick('bgColor', DEFAULT_CUSTOM_THEME.bgColor),
    cardBg: pick('cardBg', DEFAULT_CUSTOM_THEME.cardBg),
    buttonBg: pick('buttonBg', DEFAULT_CUSTOM_THEME.buttonBg),
    buttonUseBgColor:
      typeof obj.buttonUseBgColor === 'boolean'
        ? obj.buttonUseBgColor
        : DEFAULT_CUSTOM_THEME.buttonUseBgColor,
    buttonText: pick('buttonText', DEFAULT_CUSTOM_THEME.buttonText),
    buttonBorder: pick('buttonBorder', DEFAULT_CUSTOM_THEME.buttonBorder),
    iconColor: pick('iconColor', DEFAULT_CUSTOM_THEME.iconColor),
    buttonPressedBg: pick('buttonPressedBg', DEFAULT_CUSTOM_THEME.buttonPressedBg),
    selectedBg: pick('selectedBg', DEFAULT_CUSTOM_THEME.selectedBg),
    clockColor: pick('clockColor', DEFAULT_CUSTOM_THEME.clockColor),
    speedometerColor: pick('speedometerColor', DEFAULT_CUSTOM_THEME.speedometerColor),
    textColor: pick('textColor', DEFAULT_CUSTOM_THEME.textColor),
    numberColor: pick('numberColor', DEFAULT_CUSTOM_THEME.numberColor),
    indicatorColor: pick('indicatorColor', DEFAULT_CUSTOM_THEME.indicatorColor),
    dividerColor: pick('dividerColor', DEFAULT_CUSTOM_THEME.dividerColor),
    secondaryText: pick('secondaryText', DEFAULT_CUSTOM_THEME.secondaryText),
  };
}

export function hydrateSavedThemes(raw: string | null | undefined): SavedCustomTheme[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
      .map((x, idx) => ({
        id: typeof x.id === 'string' && x.id.trim() ? x.id : `custom-theme-${idx}`,
        name: typeof x.name === 'string' && x.name.trim() ? x.name.trim() : `ثيم مخصص ${idx + 1}`,
        theme: hydrateCustomColorTheme(x.theme),
        createdAt: typeof x.createdAt === 'string' ? x.createdAt : new Date().toISOString(),
        isBuiltIn: false,
      }));
  } catch {
    return [];
  }
}

/**
 * Generates CSS custom properties for instant, zero-re-render theme propagation across all views.
 */
export function buildThemeCssVars(theme: CustomColorTheme): Record<string, string> {
  const effectiveBtnBg = getEffectiveButtonBg(theme);
  const light = isLightColor(theme.bgColor);
  const cardTop = light ? mixHex(theme.cardBg, '#FFFFFF', 0.15) : mixHex(theme.cardBg, '#FFFFFF', 0.03);
  const cardBottom = light ? mixHex(theme.cardBg, '#000000', 0.03) : mixHex(theme.cardBg, '#000000', 0.18);

  return {
    '--drive-bg': theme.bgColor,
    '--drive-bg-subtle': light ? mixHex(theme.bgColor, '#000000', 0.04) : mixHex(theme.bgColor, '#FFFFFF', 0.04),
    '--drive-card-bg': theme.cardBg,
    '--drive-card-top': hexWithAlpha(cardTop, light ? 0.94 : 0.84),
    '--drive-card-bottom': hexWithAlpha(cardBottom, light ? 0.98 : 0.9),
    '--drive-surface': hexWithAlpha(theme.cardBg, light ? 0.92 : 0.8),
    '--drive-btn-bg': effectiveBtnBg,
    '--drive-btn-bg-soft': hexWithAlpha(effectiveBtnBg, 0.86),
    '--drive-btn-text': theme.buttonText,
    '--drive-btn-border': theme.buttonBorder,
    '--drive-btn-pressed': theme.buttonPressedBg,
    '--drive-selected-bg': theme.selectedBg,
    '--drive-selected-soft': hexWithAlpha(theme.selectedBg, 0.2),
    '--drive-icon': theme.iconColor,
    '--drive-clock': theme.clockColor,
    '--drive-speed': theme.speedometerColor,
    '--drive-speed-glow': hexWithAlpha(theme.speedometerColor, 0.4),
    '--drive-text': theme.textColor,
    '--drive-text-secondary': theme.secondaryText,
    '--drive-number': theme.numberColor,
    '--drive-indicator': theme.indicatorColor,
    '--drive-divider': theme.dividerColor,
    '--drive-border': hexWithAlpha(theme.dividerColor, light ? 0.8 : 0.72),
    '--drive-accent': theme.selectedBg,
    '--drive-accent-soft': hexWithAlpha(theme.selectedBg, 0.16),
    '--drive-accent-glow': hexWithAlpha(theme.selectedBg, 0.34),
    '--drive-color-scheme': light ? 'light' : 'dark',
  };
}

/**
 * Applies smart auto-night dimming softly if enabled during night hours without discarding user's hues.
 */
export function applyAutoNightTint(
  baseTheme: CustomColorTheme,
  isNightTime: boolean,
  autoNightEnabled: boolean,
): CustomColorTheme {
  if (!autoNightEnabled || !isNightTime) return baseTheme;
  if (!isLightColor(baseTheme.bgColor)) return baseTheme;
  // Convert a bright daytime theme smoothly into an eye-safe dark cabin version while keeping its hue
  const accentHsl = hexToHsl(baseTheme.selectedBg);
  return {
    ...baseTheme,
    bgColor: hslToHex(accentHsl.h, Math.min(28, accentHsl.s), 4),
    cardBg: hslToHex(accentHsl.h, Math.min(24, accentHsl.s), 9),
    buttonBg: hslToHex(accentHsl.h, Math.min(24, accentHsl.s), 13),
    buttonText: '#F1F5F9',
    buttonBorder: hslToHex(accentHsl.h, Math.min(22, accentHsl.s), 22),
    textColor: '#F1F5F9',
    numberColor: '#F8FAFC',
    clockColor: '#F8FAFC',
    dividerColor: hslToHex(accentHsl.h, Math.min(20, accentHsl.s), 18),
    secondaryText: '#94A3B8',
  };
}

export function applyThemeToDocument(theme: CustomColorTheme): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const vars = buildThemeCssVars(theme);
  for (const [k, v] of Object.entries(vars)) {
    if (k === '--drive-color-scheme') {
      root.style.colorScheme = v;
    } else {
      root.style.setProperty(k, v);
    }
  }
  root.dataset.themeTone = isLightColor(theme.bgColor) ? 'light' : 'dark';
}
