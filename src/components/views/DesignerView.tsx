import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  ArrowDown,
  ArrowUp,
  Download,
  Eye,
  EyeOff,
  Play,
  Plus,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  AppShortcut,
  ClockStyle,
  DhikrEntry,
  DriveDesignConfig,
  IconShape,
  SpeedometerStyle,
  WeatherData,
  WidgetSize,
} from '../../types/driveos';
import { CAR_ASSETS } from '../../data/cars';
import { LiveCockpitScreen } from '../cockpit/LiveCockpitScreen';
import {
  generatePairingCode,
  parseDesignConfigJson,
  serializeDesignConfig,
} from '../../utils/designSync';

import { ColorThemeStudio } from '../settings/ColorThemeStudio';
import {
  CustomColorTheme,
  DEFAULT_CUSTOM_THEME,
  SavedCustomTheme,
} from '../../utils/colorTheme';

interface DesignerViewProps {
  config: DriveDesignConfig;
  adhkarLibrary: DhikrEntry[];
  weather: WeatherData | null;
  weatherLoading: boolean;
  onRefreshWeather: () => void;
  onUpdateConfig: (updater: (prev: DriveDesignConfig) => DriveDesignConfig) => void;
  onSaveNamedDesign: (name: string) => void;
  onImportConfig: (cfg: DriveDesignConfig) => void;
  onLaunchCockpit: () => void;
  savedColorThemes?: SavedCustomTheme[];
  onChangeCustomColors?: (next: CustomColorTheme) => void;
  onSaveNamedColorTheme?: (name: string, theme: CustomColorTheme) => void;
  onDeleteSavedColorTheme?: (id: string) => void;
  onResetDefaultColors?: () => void;
}

const ACCENT_PALETTE = [
  { hex: '#3B82F6', label: 'Sapphire' },
  { hex: '#38BDF8', label: 'Electric Blue' },
  { hex: '#D4AF37', label: 'Champagne Gold' },
  { hex: '#E11D48', label: 'Track Red' },
  { hex: '#10B981', label: 'Emerald' },
  { hex: '#E5E7EB', label: 'Machined Silver' },
];

export const DesignerView: React.FC<DesignerViewProps> = ({
  config,
  adhkarLibrary,
  weather,
  weatherLoading,
  onRefreshWeather,
  onUpdateConfig,
  onSaveNamedDesign,
  onImportConfig,
  onLaunchCockpit,
  savedColorThemes = [],
  onChangeCustomColors,
  onSaveNamedColorTheme,
  onDeleteSavedColorTheme,
  onResetDefaultColors,
}) => {
  const lang = config.language;
  const [tab, setTab] = useState<'colors' | 'style' | 'widgets' | 'apps' | 'sync'>('colors');
  const [designNameInput, setDesignNameInput] = useState(config.name);
  const [statusMessage, setStatusMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [newAppName, setNewAppName] = useState('');
  const [newAppUrl, setNewAppUrl] = useState('');
  const [newAppPkg, setNewAppPkg] = useState('');
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const importRef = useRef<HTMLInputElement | null>(null);

  const pairingCode = generatePairingCode(config.id);

  useEffect(() => {
    setDesignNameInput(config.name);
  }, [config.name]);

  useEffect(() => {
    const sharePayload = JSON.stringify({
      type: 'DRIVE_OS_PAIR',
      code: pairingCode,
      name: config.name,
      themeId: config.themeId,
      accentColor: config.accentColor,
    });
    QRCode.toDataURL(sharePayload, {
      width: 196,
      margin: 2,
      color: { dark: '#FFFFFF', light: '#0B0E14' },
    })
      .then(setQrDataUrl)
      .catch(() => {});
  }, [pairingCode, config.name, config.themeId, config.accentColor]);

  const showNotice = (type: 'ok' | 'err', text: string) => {
    setStatusMessage({ type, text });
    window.setTimeout(() => setStatusMessage(null), 3500);
  };

  const handleSave = () => {
    const trimmed = designNameInput.trim();
    if (!trimmed) {
      showNotice('err', lang === 'ar' ? 'يرجى كتابة اسم للتصميم.' : 'Please enter a design name.');
      return;
    }
    onSaveNamedDesign(trimmed);
    showNotice('ok', lang === 'ar' ? `تم حفظ التصميم «${trimmed}».` : `Saved "${trimmed}".`);
  };

  const handleExportJson = () => {
    const blob = new Blob([serializeDesignConfig(config)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `driveos-${config.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showNotice('ok', lang === 'ar' ? 'تم تصدير ملف الإعدادات JSON.' : 'Exported JSON config.');
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseDesignConfigJson(String(reader.result || ''));
      if (!parsed.ok) {
        showNotice('err', parsed.error);
      } else {
        onImportConfig(parsed.data);
        showNotice('ok', lang === 'ar' ? 'تم استيراد التصميم وتطبيقه بنجاح.' : 'Design imported successfully.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const moveApp = (from: number, to: number) => {
    if (to < 0 || to >= config.apps.length || from === to) return;
    onUpdateConfig((prev) => {
      const copy = [...prev.apps];
      const [moved] = copy.splice(from, 1);
      copy.splice(to, 0, moved);
      return { ...prev, apps: copy };
    });
  };

  const handleAddApp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAppName.trim()) return;
    const newItem: AppShortcut = {
      id: `app-${Date.now()}`,
      name: newAppName.trim(),
      nameAr: newAppName.trim(),
      packageName: newAppPkg.trim() || 'com.custom.app',
      webUrl: newAppUrl.trim() || undefined,
      iconKey: 'chrome',
      accent: config.accentColor,
      favorite: false,
      folderId: null,
      visible: true,
    };
    onUpdateConfig((prev) => ({ ...prev, apps: [...prev.apps, newItem] }));
    setNewAppName('');
    setNewAppUrl('');
    setNewAppPkg('');
  };

  const widgetLabels: Array<{ key: keyof DriveDesignConfig['widgets']; ar: string; en: string }> = [
    { key: 'speedometer', ar: 'عداد السرعة (GPS)', en: 'Speedometer (GPS)' },
    { key: 'clock', ar: 'الساعة الكبيرة', en: 'Main Clock' },
    { key: 'date', ar: 'التاريخ الميلادي', en: 'Gregorian Date' },
    { key: 'hijriDate', ar: 'التاريخ الهجري', en: 'Hijri Date' },
    { key: 'carName', ar: 'اسم السيارة', en: 'Car Name' },
    { key: 'carImage', ar: 'صورة / هيكل السيارة', en: 'Car Image / Silhouette' },
    { key: 'weather', ar: 'الطقس الحالي', en: 'Weather' },
    { key: 'prayerTimes', ar: 'مواقيت الصلاة', en: 'Prayer Times' },
    { key: 'adhkar', ar: 'نظام الأذكار الذكي', en: 'Smart Adhkar' },
    { key: 'music', ar: 'مشغل الموسيقى', en: 'Music Player' },
    { key: 'maps', ar: 'الخرائط والملاحة', en: 'Maps & Navigation' },
    { key: 'connectivity', ar: 'حالة الاتصال', en: 'Connectivity' },
    { key: 'battery', ar: 'مستوى البطارية', en: 'Battery Level' },
    { key: 'quickActions', ar: 'شريط التطبيقات', en: 'App Launcher Dock' },
  ];

  return (
    <div className="space-y-6 pb-16">
      {/* Designer Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white">
            {lang === 'ar' ? 'مصمم واجهة السيارة' : 'Cockpit Screen Designer'}
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            {lang === 'ar'
              ? 'كل تعديل يظهر فوراً في المعاينة المباشرة قبل نقله إلى شاشة سيارتك.'
              : 'Every change updates the Live Preview immediately before deploying to your display.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onLaunchCockpit}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white"
            style={{ backgroundColor: config.accentColor }}
          >
            <Play size={15} />
            <span>{lang === 'ar' ? 'تشغيل ملء الشاشة' : 'Launch Cockpit'}</span>
          </button>
        </div>
      </div>

      {statusMessage && (
        <div
          role="status"
          className={`px-4 py-2.5 rounded-xl text-sm border ${
            statusMessage.type === 'ok'
              ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-200'
              : 'bg-rose-500/12 border-rose-500/30 text-rose-200'
          }`}
        >
          {statusMessage.text}
        </div>
      )}

      {/* Designer Workspace Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Controls Panel */}
        <aside className="xl:col-span-4 glass-panel rounded-2xl p-5 space-y-5">
          <div className="grid grid-cols-5 gap-1 p-1 bg-white/[0.04] rounded-xl border border-white/8">
            {(
              [
                ['colors', lang === 'ar' ? 'الألوان' : 'Colors'],
                ['style', lang === 'ar' ? 'المظهر' : 'Style'],
                ['widgets', lang === 'ar' ? 'الأدوات' : 'Widgets'],
                ['apps', lang === 'ar' ? 'التطبيقات' : 'Apps'],
                ['sync', lang === 'ar' ? 'الحفظ' : 'Save'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`py-2 text-[11px] font-medium rounded-lg transition-colors whitespace-nowrap ${
                  tab === id ? 'bg-white/14 text-white' : 'text-zinc-400 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === 'colors' && (
            <div className="text-xs space-y-3">
              <p className="text-zinc-300 leading-relaxed">
                {lang === 'ar'
                  ? 'يمكنك تعديل كل لون (الخلفية، الأزرار، البطاقات، الساعة، العداد، النصوص، الفواصل) من استوديو الألوان الكامل أسفل الصفحة مع معاينة مباشرة فورية.'
                  : 'Use the full Color Theme Studio below to customize every surface live alongside the cockpit preview.'}
              </p>
              <a
                href="#designer-color-studio"
                className="inline-flex items-center justify-center w-full py-2.5 rounded-xl font-bold text-white"
                style={{ backgroundColor: config.accentColor }}
              >
                {lang === 'ar' ? 'فتح استوديو الألوان الكامل ↓' : 'Open Full Color Studio ↓'}
              </a>
            </div>
          )}

          {tab === 'style' && (
            <div className="space-y-5">
              {/* Accent */}
              <div className="space-y-2">
                <div className="text-xs font-medium text-zinc-300">
                  {lang === 'ar' ? 'اللون الأساسي للواجهة' : 'Accent Color'}
                </div>
                <div className="flex flex-wrap gap-2">
                  {ACCENT_PALETTE.map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      onClick={() => onUpdateConfig((prev) => ({ ...prev, accentColor: c.hex }))}
                      aria-label={c.label}
                      className={`w-8 h-8 rounded-full border-2 transition-transform ${
                        config.accentColor.toUpperCase() === c.hex.toUpperCase()
                          ? 'scale-110 border-white'
                          : 'border-white/20'
                      }`}
                      style={{ backgroundColor: c.hex }}
                    />
                  ))}
                  <input
                    type="color"
                    value={config.accentColor}
                    onChange={(e) => onUpdateConfig((prev) => ({ ...prev, accentColor: e.target.value }))}
                    aria-label={lang === 'ar' ? 'لون مخصص' : 'Custom color'}
                    className="w-8 h-8 rounded-full bg-transparent border border-white/20 cursor-pointer"
                  />
                </div>
              </div>

              {/* Wallpaper */}
              <div className="space-y-2">
                <div className="text-xs font-medium text-zinc-300">
                  {lang === 'ar' ? 'خلفية الشاشة' : 'Wallpaper'}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { label: lang === 'ar' ? 'أسود نقي' : 'Obsidian', url: '' },
                    { label: lang === 'ar' ? 'كربون' : 'Carbon', url: CAR_ASSETS.carbonWallpaper },
                    { label: lang === 'ar' ? 'أفق ليلي' : 'Horizon', url: CAR_ASSETS.horizonWallpaper },
                  ].map((w) => (
                    <button
                      key={w.label}
                      type="button"
                      onClick={() => onUpdateConfig((prev) => ({ ...prev, wallpaperUrl: w.url }))}
                      className={`h-14 rounded-xl border text-[11px] font-medium text-white flex items-end justify-center pb-1.5 transition-colors ${
                        config.wallpaperUrl === w.url ? 'border-white' : 'border-white/12'
                      }`}
                      style={{
                        backgroundColor: '#0A0C10',
                        backgroundImage: w.url ? `url("${w.url}")` : undefined,
                        backgroundSize: 'cover',
                        backgroundPosition: 'center',
                      }}
                    >
                      {w.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Speedometer Style */}
              <div className="space-y-2">
                <div className="text-xs font-medium text-zinc-300">
                  {lang === 'ar' ? 'شكل عداد السرعة' : 'Speedometer Style'}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {(
                    [
                      ['radial', lang === 'ar' ? 'دائري' : 'Radial'],
                      ['digital', lang === 'ar' ? 'رقمي' : 'Digital'],
                      ['sport', lang === 'ar' ? 'رياضي' : 'Sport'],
                      ['futuristic', lang === 'ar' ? 'مستقبلي' : 'Futuristic'],
                      ['luxury', lang === 'ar' ? 'فاخر' : 'Luxury'],
                    ] as Array<[SpeedometerStyle, string]>
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => onUpdateConfig((prev) => ({ ...prev, speedometerStyle: val }))}
                      className={`py-2 px-3 rounded-xl text-xs font-medium border transition-colors ${
                        config.speedometerStyle === val
                          ? 'bg-white/14 border-white/30 text-white'
                          : 'bg-white/[0.03] border-white/8 text-zinc-400 hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Clock Style */}
              <div className="space-y-2">
                <div className="text-xs font-medium text-zinc-300">
                  {lang === 'ar' ? 'شكل الساعة' : 'Clock Style'}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      ['minimal', lang === 'ar' ? 'بسيطة' : 'Minimal'],
                      ['split', lang === 'ar' ? 'مقسّمة' : 'Split Flip'],
                      ['digital-bold', lang === 'ar' ? 'رقمية عريضة' : 'Bold Digital'],
                      ['editorial', lang === 'ar' ? 'فاخرة رفيعة' : 'Editorial'],
                    ] as Array<[ClockStyle, string]>
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => onUpdateConfig((prev) => ({ ...prev, clockStyle: val }))}
                      className={`py-2 px-3 rounded-xl text-xs font-medium border transition-colors ${
                        config.clockStyle === val
                          ? 'bg-white/14 border-white/30 text-white'
                          : 'bg-white/[0.03] border-white/8 text-zinc-400 hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Icon Shape & Splash */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label htmlFor="icon-shape-select" className="text-xs text-zinc-300 block">
                    {lang === 'ar' ? 'شكل الأيقونات' : 'Icon Shape'}
                  </label>
                  <select
                    id="icon-shape-select"
                    value={config.iconShape}
                    onChange={(e) =>
                      onUpdateConfig((prev) => ({ ...prev, iconShape: e.target.value as IconShape }))
                    }
                    className="w-full rounded-xl bg-[#0D1016] border border-white/12 px-3 py-2 text-xs text-white"
                  >
                    <option value="squircle">Squircle</option>
                    <option value="circle">{lang === 'ar' ? 'دائري' : 'Circle'}</option>
                    <option value="sharp">{lang === 'ar' ? 'زوايا حادة' : 'Sharp'}</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="menu-layout-select" className="text-xs text-zinc-300 block">
                    {lang === 'ar' ? 'تخطيط القوائم' : 'Menu Layout'}
                  </label>
                  <select
                    id="menu-layout-select"
                    value={config.menuLayout}
                    onChange={(e) =>
                      onUpdateConfig((prev) => ({
                        ...prev,
                        menuLayout: e.target.value as DriveDesignConfig['menuLayout'],
                      }))
                    }
                    className="w-full rounded-xl bg-[#0D1016] border border-white/12 px-3 py-2 text-xs text-white"
                  >
                    <option value="dock-bottom">{lang === 'ar' ? 'شريط سفلي' : 'Bottom Dock'}</option>
                    <option value="grid-minimal">{lang === 'ar' ? 'شبكة واسعة' : 'Spacious Grid'}</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-white/8">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-zinc-300">
                    {lang === 'ar' ? 'شاشة البداية' : 'Splash Screen'}
                  </span>
                  <input
                    type="checkbox"
                    checked={config.splashEnabled}
                    onChange={(e) =>
                      onUpdateConfig((prev) => ({ ...prev, splashEnabled: e.target.checked }))
                    }
                    aria-label={lang === 'ar' ? 'تفعيل شاشة البداية' : 'Enable splash screen'}
                    className="accent-blue-500 w-4 h-4"
                  />
                </div>
                <input
                  type="text"
                  value={config.splashTitle}
                  onChange={(e) =>
                    onUpdateConfig((prev) => ({ ...prev, splashTitle: e.target.value }))
                  }
                  placeholder="DRIVE OS"
                  className="w-full rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2 text-xs text-white"
                />
                <input
                  type="text"
                  value={config.splashSubtitle}
                  onChange={(e) =>
                    onUpdateConfig((prev) => ({ ...prev, splashSubtitle: e.target.value }))
                  }
                  placeholder={lang === 'ar' ? 'رسالة الترحيب' : 'Subtitle'}
                  className="w-full rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2 text-xs text-white"
                />
              </div>
            </div>
          )}

          {tab === 'widgets' && (
            <div className="space-y-4">
              <div className="space-y-1.5 max-h-[340px] overflow-y-auto pe-1">
                {widgetLabels.map((w) => (
                  <label
                    key={w.key}
                    className="flex items-center justify-between py-2 px-3 rounded-xl bg-white/[0.03] hover:bg-white/[0.06] cursor-pointer text-xs text-zinc-200"
                  >
                    <span>{lang === 'ar' ? w.ar : w.en}</span>
                    <input
                      type="checkbox"
                      checked={config.widgets[w.key]}
                      onChange={(e) =>
                        onUpdateConfig((prev) => ({
                          ...prev,
                          widgets: { ...prev.widgets, [w.key]: e.target.checked },
                        }))
                      }
                      className="accent-blue-500 w-4 h-4"
                    />
                  </label>
                ))}
              </div>

              <div className="pt-3 border-t border-white/10 space-y-2.5">
                <div className="text-xs font-medium text-zinc-300">
                  {lang === 'ar' ? 'أحجام الأدوات الرئيسية' : 'Widget Sizes'}
                </div>
                {(
                  [
                    ['speedometer', lang === 'ar' ? 'عداد السرعة' : 'Speedometer'],
                    ['clock', lang === 'ar' ? 'الساعة' : 'Clock'],
                  ] as const
                ).map(([key, label]) => (
                  <div key={key} className="flex items-center justify-between text-xs">
                    <span className="text-zinc-400">{label}</span>
                    <div className="flex items-center gap-1">
                      {(['sm', 'md', 'lg'] as WidgetSize[]).map((sz) => (
                        <button
                          key={sz}
                          type="button"
                          onClick={() =>
                            onUpdateConfig((prev) => ({
                              ...prev,
                              widgetSizes: { ...prev.widgetSizes, [key]: sz },
                            }))
                          }
                          className={`px-2.5 py-1 rounded-md text-[11px] font-medium ${
                            config.widgetSizes[key] === sz
                              ? 'bg-white/18 text-white'
                              : 'bg-white/[0.04] text-zinc-400'
                          }`}
                        >
                          {sz.toUpperCase()}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'apps' && (
            <div className="space-y-4">
              <p className="text-[11px] text-zinc-400">
                {lang === 'ar'
                  ? 'اسحب وأفلت التطبيقات لإعادة الترتيب، أو استخدم الأسهم. داخل تطبيق Android تظهر التطبيقات المثبتة فعلياً على الجهاز.'
                  : 'Drag and drop apps or use arrows to reorder. Inside the Android app, real installed packages appear automatically.'}
              </p>

              <div className="space-y-1.5 max-h-[260px] overflow-y-auto pe-1">
                {config.apps.map((item, idx) => (
                  <div
                    key={item.id}
                    draggable
                    onDragStart={() => setDragIdx(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (dragIdx !== null) moveApp(dragIdx, idx);
                      setDragIdx(null);
                    }}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white/[0.03] border border-white/8 text-xs cursor-move"
                  >
                    <span className="truncate font-medium text-white">
                      {lang === 'ar' ? item.nameAr : item.name}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => moveApp(idx, idx - 1)}
                        disabled={idx === 0}
                        aria-label={`Move ${item.name} up`}
                        className="p-1 text-zinc-400 hover:text-white disabled:opacity-30"
                      >
                        <ArrowUp size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveApp(idx, idx + 1)}
                        disabled={idx === config.apps.length - 1}
                        aria-label={`Move ${item.name} down`}
                        className="p-1 text-zinc-400 hover:text-white disabled:opacity-30"
                      >
                        <ArrowDown size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateConfig((prev) => ({
                            ...prev,
                            apps: prev.apps.map((a) =>
                              a.id === item.id ? { ...a, visible: !a.visible } : a,
                            ),
                          }))
                        }
                        aria-label={`Toggle ${item.name} visibility`}
                        className="p-1 text-zinc-400 hover:text-white"
                      >
                        {item.visible ? <Eye size={13} /> : <EyeOff size={13} />}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateConfig((prev) => ({
                            ...prev,
                            apps: prev.apps.filter((a) => a.id !== item.id),
                          }))
                        }
                        aria-label={`Delete ${item.name}`}
                        className="p-1 text-zinc-400 hover:text-rose-400"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <form onSubmit={handleAddApp} className="space-y-2 pt-3 border-t border-white/10">
                <div className="text-xs font-medium text-zinc-300">
                  {lang === 'ar' ? 'إضافة تطبيق مخصص' : 'Add Custom App'}
                </div>
                <input
                  type="text"
                  value={newAppName}
                  onChange={(e) => setNewAppName(e.target.value)}
                  placeholder={lang === 'ar' ? 'اسم التطبيق' : 'App name'}
                  className="w-full rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2 text-xs text-white"
                />
                <input
                  type="text"
                  value={newAppPkg}
                  onChange={(e) => setNewAppPkg(e.target.value)}
                  placeholder="Android package (e.g. com.waze)"
                  className="w-full rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2 text-xs text-white"
                />
                <input
                  type="url"
                  value={newAppUrl}
                  onChange={(e) => setNewAppUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2 text-xs text-white"
                />
                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-white/10 text-xs font-medium text-white hover:bg-white/16 transition-colors"
                >
                  <Plus size={14} />
                  <span>{lang === 'ar' ? 'إضافة إلى الشاشة' : 'Add Shortcut'}</span>
                </button>
              </form>
            </div>
          )}

          {tab === 'sync' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <label htmlFor="design-save-name" className="text-xs font-medium text-zinc-300 block">
                  {lang === 'ar' ? 'اسم التصميم للحفظ' : 'Design Name'}
                </label>
                <input
                  id="design-save-name"
                  type="text"
                  value={designNameInput}
                  onChange={(e) => setDesignNameInput(e.target.value)}
                  className="w-full rounded-xl bg-white/[0.04] border border-white/12 px-3 py-2.5 text-sm text-white"
                />
                <button
                  type="button"
                  onClick={handleSave}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold text-white"
                  style={{ backgroundColor: config.accentColor }}
                >
                  <Save size={16} />
                  <span>{lang === 'ar' ? 'حفظ التصميم' : 'Save Design'}</span>
                </button>
              </div>

              <div className="pt-3 border-t border-white/10 flex gap-2">
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-white/8 text-xs font-medium text-white hover:bg-white/14"
                >
                  <Download size={14} />
                  <span>{lang === 'ar' ? 'تصدير JSON' : 'Export JSON'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => importRef.current?.click()}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-white/8 text-xs font-medium text-white hover:bg-white/14"
                >
                  <Upload size={14} />
                  <span>{lang === 'ar' ? 'استيراد JSON' : 'Import JSON'}</span>
                </button>
                <input
                  ref={importRef}
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={handleImportJson}
                />
              </div>

              <div className="pt-3 border-t border-white/10 text-center space-y-2">
                <div className="text-xs text-zinc-400">
                  {lang === 'ar' ? 'رمز QR لربط الشاشة بالموقع' : 'QR Pairing Code'}
                </div>
                {qrDataUrl && (
                  <img
                    src={qrDataUrl}
                    alt="DRIVE OS QR pairing code"
                    className="mx-auto rounded-xl border border-white/10"
                  />
                )}
                <div className="font-display-num text-sm font-semibold text-white tracking-wider">
                  {pairingCode}
                </div>
              </div>
            </div>
          )}
        </aside>

        {/* Live Preview Canvas */}
        <div className="xl:col-span-8 space-y-2">
          <div className="flex items-center justify-between text-xs text-zinc-400 px-1">
            <span>{lang === 'ar' ? 'معاينة مباشرة (Live Preview)' : 'Live Preview'}</span>
            <span className="font-display-num">
              {config.speedometerStyle} · {config.clockStyle}
            </span>
          </div>
          <LiveCockpitScreen
            config={config}
            adhkarLibrary={adhkarLibrary}
            weather={weather}
            weatherLoading={weatherLoading}
            onRefreshWeather={onRefreshWeather}
          />
        </div>
      </div>

      {/* Full-Width Interactive Color Theme Studio inside Designer */}
      <section id="designer-color-studio" className="glass-panel rounded-2xl p-5 sm:p-6">
        <ColorThemeStudio
          lang={lang}
          theme={config.customColors || DEFAULT_CUSTOM_THEME}
          savedThemes={savedColorThemes}
          onChangeTheme={(next) => {
            if (onChangeCustomColors) {
              onChangeCustomColors(next);
            } else {
              onUpdateConfig((p) => ({
                ...p,
                accentColor: next.selectedBg,
                customColors: next,
                updatedAt: new Date().toISOString(),
              }));
            }
          }}
          onSaveNamedTheme={(name, theme) => onSaveNamedColorTheme?.(name, theme)}
          onDeleteSavedTheme={(id) => onDeleteSavedColorTheme?.(id)}
          onResetDefaultColors={() => {
            if (onResetDefaultColors) {
              onResetDefaultColors();
            } else {
              onUpdateConfig((p) => ({
                ...p,
                customColors: { ...DEFAULT_CUSTOM_THEME },
                updatedAt: new Date().toISOString(),
              }));
            }
          }}
        />
      </section>
    </div>
  );
};
