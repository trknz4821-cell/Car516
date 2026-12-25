import React, { useState } from 'react';
import { Copy, Download, Play, Trash2, Upload } from 'lucide-react';
import { DriveDesignConfig } from '../../types/driveos';
import { generatePairingCode } from '../../utils/designSync';

interface AccountViewProps {
  config: DriveDesignConfig;
  localDesigns: DriveDesignConfig[];
  onLoadDesign: (design: DriveDesignConfig) => void;
  onDeleteLocalDesign: (id: string) => void;
  onImportDesign: (design: DriveDesignConfig) => void;
}

export const AccountView: React.FC<AccountViewProps> = ({
  config,
  localDesigns,
  onLoadDesign,
  onDeleteLocalDesign,
  onImportDesign,
}) => {
  const lang = config.language;
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const flash = (text: string) => {
    setError(null);
    setMessage(text);
    window.setTimeout(() => setMessage(null), 2800);
  };

  const handleCopyCode = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    flash(lang === 'ar' ? `تم نسخ رمز الربط ${code}` : `Copied pairing code ${code}`);
  };

  const handleExportActive = () => {
    try {
      const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `drive-os-design-${config.id}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      flash(lang === 'ar' ? 'تم تصدير التصميم الحالي بصيغة JSON.' : 'Exported active design JSON.');
    } catch {
      setError(lang === 'ar' ? 'تعذر تصدير الملف.' : 'Export failed.');
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as DriveDesignConfig;
      if (!parsed || !parsed.prayer || !parsed.adhkar || !Array.isArray(parsed.apps)) {
        throw new Error('invalid');
      }
      onImportDesign(parsed);
      flash(lang === 'ar' ? 'تم استيراد التصميم وتطبيقه بنجاح.' : 'Design imported and applied.');
    } catch {
      setError(
        lang === 'ar'
          ? 'ملف JSON غير صالح. تأكد من اختيار ملف تم تصديره من DRIVE OS.'
          : 'Invalid JSON file.',
      );
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-8 pb-16 max-w-5xl">
      <div className="glass-panel rounded-3xl p-6 md:p-8 flex flex-wrap items-center justify-between gap-6">
        <div className="space-y-1.5">
          <h1 className="text-3xl font-bold text-white">
            {lang === 'ar' ? 'التصاميم المحفوظة والنسخ الاحتياطي' : 'Saved Designs & Backup'}
          </h1>
          <p className="text-sm text-zinc-400">
            {lang === 'ar'
              ? 'جميع مميزات DRIVE OS مجانية ومحفوظة مباشرة على جهازك بدون الحاجة لأي حساب أو تسجيل دخول.'
              : 'All DRIVE OS features are completely free and stored locally on your device without needing any account.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportActive}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-white"
            style={{ backgroundColor: config.accentColor }}
          >
            <Download size={14} />
            <span>{lang === 'ar' ? 'تصدير JSON' : 'Export JSON'}</span>
          </button>
          <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/16 text-xs font-semibold text-white cursor-pointer">
            <Upload size={14} />
            <span>{lang === 'ar' ? 'استيراد JSON' : 'Import JSON'}</span>
            <input type="file" accept="application/json" onChange={handleImportFile} className="hidden" />
          </label>
        </div>
      </div>

      {message && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-500/12 border border-emerald-500/30 text-emerald-200 text-xs">
          {message}
        </div>
      )}
      {error && (
        <div className="px-4 py-2.5 rounded-xl bg-rose-500/12 border border-rose-500/30 text-rose-200 text-xs">
          {error}
        </div>
      )}

      <section className="space-y-4">
        <h2 className="text-xl font-bold text-white">
          {lang === 'ar'
            ? `تصاميمك المحفوظة محلياً (${localDesigns.length})`
            : `Local Saved Designs (${localDesigns.length})`}
        </h2>

        {localDesigns.length === 0 ? (
          <div className="glass-panel rounded-2xl p-8 text-center text-sm text-zinc-400">
            {lang === 'ar'
              ? 'لم تحفظ أي تصميم بعد. افتح «المصمم» واضغط «حفظ التصميم» للاحتفاظ بتصميمك هنا.'
              : 'No saved designs yet. Open Screen Designer and click Save Design.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {localDesigns.map((d) => {
              const code = generatePairingCode(d.id);
              return (
                <div key={d.id} className="glass-panel rounded-2xl p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-white">{d.name}</span>
                      <span
                        className="w-3 h-3 rounded-full border border-white/30"
                        style={{ backgroundColor: d.accentColor }}
                      />
                    </div>
                    <div className="text-xs text-zinc-400">
                      {d.carSelection
                        ? `${d.carSelection.brandName} ${d.carSelection.modelName} ${d.carSelection.year}`
                        : d.themeId}{' '}
                      · {d.speedometerStyle}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopyCode(code)}
                      className="inline-flex items-center gap-1.5 text-[11px] font-display-num text-zinc-400 hover:text-white pt-1"
                    >
                      <Copy size={12} />
                      <span>{code}</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-white/8">
                    <button
                      type="button"
                      onClick={() => onLoadDesign(d)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white"
                      style={{ backgroundColor: config.accentColor }}
                    >
                      <Play size={13} />
                      <span>{lang === 'ar' ? 'فتح التصميم' : 'Load'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteLocalDesign(d.id)}
                      aria-label={`Delete ${d.name}`}
                      className="ms-auto p-2 rounded-lg text-zinc-400 hover:text-rose-400 hover:bg-white/8"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
