import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  ArrowRight,
  Check,
  Copy,
  KeyRound,
  LogOut,
  QrCode,
  RefreshCw,
  Shield,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import type { Language } from '../../types/driveos';
import type { UseVehicleAccountResult } from '../../hooks/useVehicleAccount';
import { formatLastSeenArabic } from '../../utils/videoLibraryUtils';

interface VehicleLinkViewProps {
  language: Language;
  vehicleAccount: UseVehicleAccountResult;
  onBack?: () => void;
  onOpenRemoteDemo?: (qrPath: string) => void;
}

export const VehicleLinkView: React.FC<VehicleLinkViewProps> = ({
  language,
  vehicleAccount,
  onBack,
}) => {
  const isAr = language === 'ar';
  const {
    vehicle,
    pendingApprovals,
    auditLogs,
    isLoading,
    error,
    ensureVehicleAccount,
    generatePairingCode,
    resolvePairingRequest,
    revokeDevice,
    logoutAll,
    updateVehicleSettings,
    changePassword,
    refreshAuditLogs,
  } = vehicleAccount;

  const [pairingInfo, setPairingInfo] = useState<{
    username: string;
    pairingCode: string;
    expiresAt: string;
    qrPath: string;
    qrDataUrl: string;
  } | null>(null);
  const [countdownSec, setCountdownSec] = useState(0);
  const [copiedKey, setCopiedKey] = useState<'user' | 'code' | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [curPass, setCurPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [passMsg, setPassMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!vehicle) {
      void ensureVehicleAccount();
    } else {
      void refreshAuditLogs();
    }
  }, [vehicle?.vehicleId, ensureVehicleAccount, refreshAuditLogs]);

  // Countdown timer for active single-use pairing code
  useEffect(() => {
    if (!pairingInfo) {
      setCountdownSec(0);
      return;
    }
    const tick = () => {
      const rem = Math.max(0, Math.floor((Date.parse(pairingInfo.expiresAt) - Date.now()) / 1000));
      setCountdownSec(rem);
    };
    tick();
    const t = window.setInterval(tick, 1000);
    return () => window.clearInterval(t);
  }, [pairingInfo]);

  const handleGenerateCode = async () => {
    setStatusMsg(null);
    const res = await generatePairingCode();
    if (!res) return;
    const fullUrl = `${window.location.origin}${res.qrPath}`;
    let qrDataUrl = '';
    try {
      qrDataUrl = await QRCode.toDataURL(fullUrl, {
        width: 280,
        margin: 2,
        color: { dark: '#060709', light: '#F8FAFC' },
      });
    } catch {
      qrDataUrl = '';
    }
    setPairingInfo({
      username: res.username,
      pairingCode: res.pairingCode,
      expiresAt: res.expiresAt,
      qrPath: res.qrPath,
      qrDataUrl,
    });
  };

  useEffect(() => {
    if (vehicle && !pairingInfo) {
      void handleGenerateCode();
    }
  }, [vehicle?.vehicleId]);

  const copyValue = async (val: string, kind: 'user' | 'code') => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedKey(kind);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // ignore clipboard refusal
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassMsg(null);
    const res = await changePassword(curPass, newPass);
    if (res.ok) {
      setCurPass('');
      setNewPass('');
      setPassMsg(isAr ? 'تم تغيير كلمة المرور وإنهاء جميع الجلسات الأخرى.' : 'Password rotated & other sessions revoked.');
    } else {
      setPassMsg(res.error || (isAr ? 'تعذر تغيير كلمة المرور.' : 'Failed to update password.'));
    }
  };

  const fmtCountdown = (sec: number) =>
    `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="mx-auto w-full max-w-6xl space-y-6 pb-16">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="mb-1 inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white"
            >
              <ArrowRight className={`h-3.5 w-3.5 ${isAr ? '' : 'rotate-180'}`} />
              {isAr ? 'العودة إلى لوحة القيادة' : 'Back to Cockpit'}
            </button>
          )}
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-blue-400/35 bg-blue-500/15">
              <QrCode className="h-5 w-5 text-blue-300" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white sm:text-2xl">
                {isAr ? 'الربط بالجوال وحساب السيارة' : 'Phone Pairing & Vehicle Account'}
              </h1>
              <p className="text-xs text-zinc-400">
                {isAr
                  ? 'حساب فريد ومستقل يُنشأ تلقائيًا لهذه السيارة مرة واحدة فقط دون أي كلمات سر مشتركة'
                  : 'Unique isolated account generated automatically once for this vehicle'}
              </p>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void handleGenerateCode()}
          disabled={!vehicle || isLoading}
          className="inline-flex items-center gap-2 rounded-xl border border-blue-400/40 bg-blue-600/90 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-blue-500 disabled:opacity-50"
        >
          <RefreshCw className="h-4 w-4" />
          {isAr ? 'توليد رمز ربط جديد' : 'New Pairing Code'}
        </button>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-400/30 bg-rose-500/10 p-4 text-xs text-rose-200">
          {error}
        </div>
      )}

      {statusMsg && (
        <div className="rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-4 text-xs text-emerald-200">
          {statusMsg}
        </div>
      )}

      {/* Pending Phone Pairing Approvals */}
      {pendingApprovals.length > 0 && (
        <section className="rounded-2xl border border-amber-400/45 bg-amber-500/10 p-5 space-y-3">
          <h2 className="text-sm font-bold text-amber-200">
            {isAr ? 'طلب موافقة ربط جوال جديد' : 'Pending Phone Pairing Approval'}
          </h2>
          {pendingApprovals.map((req) => (
            <div
              key={req.requestId}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/45 p-3.5"
            >
              <div>
                <p className="text-sm font-bold text-white">{req.phoneLabel}</p>
                <p className="text-xs text-zinc-400">{req.userAgentSummary}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await resolvePairingRequest(req.requestId, true);
                    if (ok) setStatusMsg(isAr ? 'تمت الموافقة وربط الجوال بنجاح.' : 'Phone approved & linked.');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500"
                >
                  <Check size={14} />
                  {isAr ? 'موافقة' : 'Approve'}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await resolvePairingRequest(req.requestId, false);
                    if (ok) setStatusMsg(isAr ? 'تم رفض طلب الربط.' : 'Pairing request rejected.');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600/80 px-4 py-2 text-xs font-bold text-white hover:bg-rose-500"
                >
                  <X size={14} />
                  {isAr ? 'رفض' : 'Reject'}
                </button>
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Main Grid: QR + Account Details */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* QR & One-time Code Card */}
        <section className="glass-panel rounded-3xl p-6 flex flex-col items-center text-center gap-4 lg:col-span-5">
          <div className="w-full flex items-center justify-between text-xs">
            <span className="font-bold text-white">
              {isAr ? 'امسح الرمز من جوالك' : 'Scan from your phone'}
            </span>
            <span
              className={`font-display-num rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                countdownSec > 30
                  ? 'border-blue-400/35 bg-blue-500/15 text-blue-200'
                  : 'border-rose-400/35 bg-rose-500/15 text-rose-200'
              }`}
            >
              {countdownSec > 0
                ? `${isAr ? 'ينتهي خلال' : 'Expires'} ${fmtCountdown(countdownSec)}`
                : isAr
                  ? 'منتهي'
                  : 'Expired'}
            </span>
          </div>

          <div className="flex h-60 w-60 items-center justify-center rounded-2xl border border-white/15 bg-white p-3 shadow-lg">
            {pairingInfo?.qrDataUrl && countdownSec > 0 ? (
              <img src={pairingInfo.qrDataUrl} alt="DRIVE OS QR" className="h-full w-full object-contain" />
            ) : (
              <div className="text-xs font-medium text-zinc-700 p-4">
                {isAr
                  ? 'اضغط «توليد رمز ربط جديد» لإصدار رمز QR مؤقت.'
                  : 'Click New Pairing Code to issue a fresh QR code.'}
              </div>
            )}
          </div>

          {/* Pairing Code Box */}
          <div className="w-full space-y-2 rounded-2xl border border-white/10 bg-black/40 p-3.5 text-start">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-zinc-400">
                {isAr ? 'اسم المستخدم الخاص بالسيارة' : 'Unique Vehicle Username'}
              </span>
              {vehicle && (
                <button
                  type="button"
                  onClick={() => void copyValue(vehicle.username, 'user')}
                  className="inline-flex items-center gap-1 text-[11px] text-blue-300 hover:text-blue-200"
                >
                  {copiedKey === 'user' ? <Check size={12} /> : <Copy size={12} />}
                  {copiedKey === 'user' ? (isAr ? 'تم النسخ' : 'Copied') : isAr ? 'نسخ' : 'Copy'}
                </button>
              )}
            </div>
            <p className="font-display-num text-lg font-extrabold tracking-wider text-white" dir="ltr">
              {vehicle?.username || '—'}
            </p>

            <div className="mt-2 flex items-center justify-between gap-2 border-t border-white/10 pt-2">
              <span className="text-[11px] text-zinc-400">
                {isAr ? 'رمز الربط المؤقت (استخدام واحد)' : 'Temporary Single-Use Code'}
              </span>
              {pairingInfo && (
                <button
                  type="button"
                  onClick={() => void copyValue(pairingInfo.pairingCode, 'code')}
                  className="inline-flex items-center gap-1 text-[11px] text-blue-300 hover:text-blue-200"
                >
                  {copiedKey === 'code' ? <Check size={12} /> : <Copy size={12} />}
                  {copiedKey === 'code' ? (isAr ? 'تم النسخ' : 'Copied') : isAr ? 'نسخ' : 'Copy'}
                </button>
              )}
            </div>
            <p
              data-testid="pairing-code-display"
              className="font-display-num text-2xl font-extrabold tracking-[0.2em] text-blue-300"
              dir="ltr"
            >
              {countdownSec > 0 ? pairingInfo?.pairingCode || '—' : isAr ? 'منتهي الصلاحية' : 'EXPIRED'}
            </p>
          </div>
          <p className="text-[11px] leading-relaxed text-zinc-400">
            {isAr
              ? 'ينتهي الرمز تلقائيًا بعد 5 دقائق ولا يمكن استخدامه مرتين. لا يُعرض أي رمز سري أو كلمة مرور هنا.'
              : 'Code expires automatically in 5 minutes and is strictly single-use. Passwords are never displayed.'}
          </p>
        </section>

        {/* Account Info + Linked Devices + Security Controls */}
        <div className="space-y-5 lg:col-span-7">
          <section className="glass-panel rounded-3xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Shield className="h-4 w-4 text-blue-300" />
                <h2 className="text-sm font-bold text-white">
                  {isAr ? 'بيانات حساب السيارة' : 'Vehicle Account Status'}
                </h2>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                  vehicle?.online
                    ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                    : 'border-zinc-500/40 bg-zinc-500/15 text-zinc-300'
                }`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${vehicle?.online ? 'bg-emerald-400' : 'bg-zinc-400'}`} />
                {vehicle?.online ? (isAr ? 'السيارة متصلة' : 'Online') : isAr ? 'غير متصلة' : 'Offline'}
              </span>
            </div>

            <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
              <div className="rounded-xl border border-white/10 bg-black/35 p-3">
                <dt className="text-zinc-500">{isAr ? 'معرف السيارة الفريد' : 'Unique Vehicle ID'}</dt>
                <dd className="mt-1 font-display-num text-[11.5px] font-semibold text-zinc-100 truncate" dir="ltr">
                  {vehicle?.vehicleId || '—'}
                </dd>
              </div>
              <div className="rounded-xl border border-white/10 bg-black/35 p-3">
                <dt className="text-zinc-500">{isAr ? 'تاريخ الإنشاء' : 'Created At'}</dt>
                <dd className="mt-1 font-semibold text-zinc-100">
                  {vehicle?.createdAt
                    ? new Date(vehicle.createdAt).toLocaleDateString(isAr ? 'ar-SA' : 'en-US', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      })
                    : '—'}
                </dd>
              </div>
            </dl>

            {/* Approval Toggle */}
            {vehicle && (
              <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-white/10 bg-white/[0.03] p-3.5">
                <div>
                  <p className="text-xs font-semibold text-white">
                    {isAr ? 'طلب موافقة يدوية على شاشة السيارة عند ربط جوال' : 'Require car-screen approval for new phones'}
                  </p>
                  <p className="text-[11px] text-zinc-400">
                    {isAr
                      ? 'حتى مع رمز الربط المؤقت، يظهر تنبيه موافقة أو رفض على شاشة السيارة.'
                      : 'Shows an Approve/Reject prompt on the car display before granting access.'}
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={vehicle.requireCarApproval}
                  onChange={(e) => void updateVehicleSettings({ requireCarApproval: e.target.checked })}
                  className="h-4 w-4 accent-blue-500"
                />
              </label>
            )}
          </section>

          {/* Linked Devices */}
          <section className="glass-panel rounded-3xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Smartphone className="h-4 w-4 text-blue-300" />
                <h2 className="text-sm font-bold text-white">
                  {isAr
                    ? `الأجهزة المرتبطة (${vehicle?.linkedDevices.length ?? 0})`
                    : `Linked Devices (${vehicle?.linkedDevices.length ?? 0})`}
                </h2>
              </div>
              <button
                type="button"
                onClick={async () => {
                  const ok = await logoutAll(true);
                  if (ok) {
                    setStatusMsg(
                      isAr
                        ? 'تم إلغاء جميع جلسات الجوالات المرتبطة بنجاح.'
                        : 'All linked phone sessions revoked.',
                    );
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/35 bg-rose-500/15 px-3 py-1.5 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/25"
              >
                <LogOut size={13} />
                {isAr ? 'تسجيل خروج جميع الجوالات' : 'Revoke All Phones'}
              </button>
            </div>

            <div className="space-y-2">
              {(vehicle?.linkedDevices ?? []).map((dev) => (
                <div
                  key={dev.deviceId}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/30 px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-white">
                      {dev.label}{' '}
                      <span className="text-[10px] font-normal text-blue-300">
                        ({dev.role === 'vehicle' ? (isAr ? 'شاشة السيارة' : 'Vehicle') : isAr ? 'جوال' : 'Phone'})
                      </span>
                    </p>
                    <p className="text-[11px] text-zinc-400">
                      {dev.userAgentSummary} · {formatLastSeenArabic(dev.lastSeenAt)}
                    </p>
                  </div>
                  {dev.role === 'phone' && (
                    <button
                      type="button"
                      onClick={() => void revokeDevice(dev.deviceId)}
                      className="rounded-lg border border-rose-400/30 bg-rose-500/10 p-2 text-rose-300 hover:bg-rose-500/25"
                      title={isAr ? 'إلغاء ربط هذا الجهاز' : 'Revoke device'}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>

          {/* Change Password */}
          <section className="glass-panel rounded-3xl p-5 space-y-3">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-blue-300" />
              <h2 className="text-sm font-bold text-white">
                {isAr ? 'تغيير كلمة مرور السيارة' : 'Rotate Vehicle Password'}
              </h2>
            </div>
            <form onSubmit={handlePasswordChange} className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <input
                type="password"
                required
                placeholder={isAr ? 'كلمة المرور الحالية' : 'Current password'}
                value={curPass}
                onChange={(e) => setCurPass(e.target.value)}
                className="rounded-xl border border-white/12 bg-black/50 px-3 py-2 text-xs text-white outline-none focus:border-blue-400"
              />
              <input
                type="password"
                required
                minLength={10}
                placeholder={isAr ? 'جديدة (10 أحرف على الأقل)' : 'New (min 10 chars)'}
                value={newPass}
                onChange={(e) => setNewPass(e.target.value)}
                className="rounded-xl border border-white/12 bg-black/50 px-3 py-2 text-xs text-white outline-none focus:border-blue-400"
              />
              <button
                type="submit"
                className="rounded-xl bg-white/10 px-4 py-2 text-xs font-bold text-white hover:bg-white/20"
              >
                {isAr ? 'تحديث كلمة المرور' : 'Update Password'}
              </button>
            </form>
            {passMsg && <p className="text-[11px] text-blue-200">{passMsg}</p>}
          </section>
        </div>
      </div>

      {/* Security Audit Log */}
      {auditLogs.length > 0 && (
        <section className="glass-panel rounded-3xl p-5 space-y-3">
          <h2 className="text-sm font-bold text-white">
            {isAr ? 'سجل الأمان والعمليات الأخيرة' : 'Recent Security & Activity Log'}
          </h2>
          <div className="max-h-56 overflow-y-auto divide-y divide-white/[0.06] text-xs">
            {auditLogs.slice(0, 15).map((item) => (
              <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="font-medium text-zinc-200">{item.detail}</span>
                <span className="text-[10.5px] text-zinc-500 font-display-num" dir="ltr">
                  {new Date(item.timestamp).toLocaleString(isAr ? 'ar-SA' : 'en-US')}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
