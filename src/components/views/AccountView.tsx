import React, { useState } from 'react';
import { User } from 'firebase/auth';
import { Cloud, Copy, LogIn, LogOut, Play, Trash2 } from 'lucide-react';
import { DriveDesignConfig } from '../../types/driveos';
import { CloudDesignRecord } from '../../firebase/firestoreService';
import { generatePairingCode } from '../../utils/designSync';

interface AccountViewProps {
  config: DriveDesignConfig;
  user: User | null;
  authReady: boolean;
  localDesigns: DriveDesignConfig[];
  cloudDesigns: CloudDesignRecord[];
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onLoadDesign: (design: DriveDesignConfig) => void;
  onDeleteLocalDesign: (id: string) => void;
  onSyncDesignToCloud: (design: DriveDesignConfig) => Promise<void>;
  onDeleteCloudDesign: (id: string) => Promise<void>;
}

export const AccountView: React.FC<AccountViewProps> = ({
  config,
  user,
  authReady,
  localDesigns,
  cloudDesigns,
  onSignIn,
  onSignOut,
  onLoadDesign,
  onDeleteLocalDesign,
  onSyncDesignToCloud,
  onDeleteCloudDesign,
}) => {
  const lang = config.language;
  const [message, setMessage] = useState<string | null>(null);

  const handleCopyCode = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setMessage(lang === 'ar' ? `تم نسخ رمز الربط ${code}` : `Copied pairing code ${code}`);
    window.setTimeout(() => setMessage(null), 2500);
  };

  return (
    <div className="space-y-8 pb-16 max-w-5xl">
      <div className="glass-panel rounded-3xl p-6 md:p-8 flex flex-wrap items-center justify-between gap-6">
        <div className="space-y-1.5">
          <h1 className="text-3xl font-bold text-white">
            {lang === 'ar' ? 'الحساب ومزامنة التصاميم' : 'Account & Cloud Sync'}
          </h1>
          <p className="text-sm text-zinc-400">
            {lang === 'ar'
              ? 'يمكنك استخدام DRIVE OS محلياً دون حساب، أو تسجيل الدخول عبر Google لمزامنة تصاميمك بين الموقع والتطبيق.'
              : 'Use DRIVE OS offline locally without an account, or sign in with Google to sync designs across devices.'}
          </p>
        </div>

        {!authReady ? (
          <span className="text-xs text-zinc-400">...</span>
        ) : user ? (
          <div className="flex items-center gap-4">
            <div className="text-end">
              <div className="text-sm font-semibold text-white">{user.displayName || user.email}</div>
              <div className="text-xs text-zinc-400">{user.email}</div>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 text-xs font-medium text-white hover:bg-white/16"
            >
              <LogOut size={14} />
              <span>{lang === 'ar' ? 'تسجيل الخروج' : 'Sign Out'}</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onSignIn}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold text-white"
            style={{ backgroundColor: config.accentColor }}
          >
            <LogIn size={16} />
            <span>{lang === 'ar' ? 'تسجيل الدخول بـ Google' : 'Sign in with Google'}</span>
          </button>
        )}
      </div>

      {message && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-500/12 border border-emerald-500/30 text-emerald-200 text-xs">
          {message}
        </div>
      )}

      {/* Local Saved Designs */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold text-white">
          {lang === 'ar' ? `تصاميمك المحفوظة محلياً (${localDesigns.length})` : `Local Saved Designs (${localDesigns.length})`}
        </h2>

        {localDesigns.length === 0 ? (
          <div className="glass-panel rounded-2xl p-8 text-center text-sm text-zinc-400">
            {lang === 'ar'
              ? 'لم تحفظ أي تصميم بعد. افتح «مصمم الشاشات» واضغط «حفظ التصميم».'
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
                    {user && (
                      <button
                        type="button"
                        onClick={async () => {
                          await onSyncDesignToCloud(d);
                          setMessage(
                            lang === 'ar' ? `تمت مزامنة «${d.name}» مع السحابة.` : `Synced "${d.name}" to cloud.`,
                          );
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-white/8 text-zinc-200 hover:bg-white/14"
                      >
                        <Cloud size={13} />
                        <span>{lang === 'ar' ? 'رفع للسحابة' : 'Sync'}</span>
                      </button>
                    )}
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

      {/* Cloud Synced Designs */}
      {user && (
        <section className="space-y-4">
          <h2 className="text-xl font-bold text-white">
            {lang === 'ar' ? `تصاميمك المتزامنة سحابياً (${cloudDesigns.length})` : `Cloud Synced Designs (${cloudDesigns.length})`}
          </h2>
          {cloudDesigns.length === 0 ? (
            <div className="glass-panel rounded-2xl p-8 text-center text-sm text-zinc-400">
              {lang === 'ar'
                ? 'لا توجد تصاميم مرفوعة في حسابك السحابي بعد.'
                : 'No designs synced to your cloud account yet.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {cloudDesigns.map((rec) => (
                <div key={rec.id} className="glass-panel rounded-2xl p-5 flex items-center justify-between gap-4">
                  <div>
                    <div className="font-bold text-white">{rec.name}</div>
                    <div className="text-xs text-zinc-400 font-display-num mt-0.5">
                      {rec.pairingCode}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onLoadDesign(rec.config)}
                      className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-white/12 text-white hover:bg-white/18"
                    >
                      {lang === 'ar' ? 'استعادة' : 'Restore'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteCloudDesign(rec.id)}
                      aria-label={`Delete cloud ${rec.name}`}
                      className="p-2 rounded-lg text-zinc-400 hover:text-rose-400"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
