import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckSquare,
  Edit3,
  Film,
  HardDrive,
  LogOut,
  RefreshCw,
  Search,
  Smartphone,
  Square,
  Trash2,
  Upload,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import type { Language } from '../../types/driveos';
import type { UseVehicleAccountResult } from '../../hooks/useVehicleAccount';
import {
  formatBytesCompact,
  formatDuration,
  formatEtaArabic,
  formatLastSeenArabic,
  getVehicleSyncStatusLabel,
  isStorageLow,
} from '../../utils/videoLibraryUtils';

interface MobileControlViewProps {
  language: Language;
  vehicleAccount: UseVehicleAccountResult;
  initialUsername?: string;
  initialCode?: string;
}

export const MobileControlView: React.FC<MobileControlViewProps> = ({
  language,
  vehicleAccount,
  initialUsername = '',
  initialCode = '',
}) => {
  const isAr = language === 'ar';
  const {
    role,
    vehicle,
    videos,
    videosTotal,
    videosHasMore,
    uploadState,
    refreshVideos,
    requestPhonePairing,
    pollPairingApproval,
    uploadVideoFile,
    cancelUpload,
    renameVideo,
    deleteVideo,
    bulkDeleteVideos,
    logout,
  } = vehicleAccount;

  // Pairing form state
  const [username, setUsername] = useState(initialUsername);
  const [pairingCode, setPairingCode] = useState(initialCode);
  const [phoneLabel, setPhoneLabel] = useState(
    /iPhone/i.test(navigator.userAgent)
      ? 'iPhone مالك السيارة'
      : /Android/i.test(navigator.userAgent)
        ? 'جوال Android'
        : 'جهاز تحكم الجوال',
  );
  const [pairFeedback, setPairFeedback] = useState<{ kind: 'info' | 'error' | 'ok'; text: string } | null>(
    null,
  );
  const [pairingBusy, setPairingBusy] = useState(false);
  const [pendingPoll, setPendingPoll] = useState<{ requestId: string; pollSecret: string } | null>(
    null,
  );

  // Dashboard state
  const [searchQ, setSearchQ] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (initialUsername) setUsername(initialUsername);
    if (initialCode) setPairingCode(initialCode);
  }, [initialUsername, initialCode]);

  // Poll approval status when car requires manual approval
  useEffect(() => {
    if (!pendingPoll) return;
    const timer = window.setInterval(async () => {
      const status = await pollPairingApproval(pendingPoll.requestId, pendingPoll.pollSecret);
      if (status === 'paired') {
        setPendingPoll(null);
        setPairFeedback({ kind: 'ok', text: isAr ? 'تم ربط الجوال بالسيارة بنجاح.' : 'Phone paired!' });
      } else if (status === 'rejected') {
        setPendingPoll(null);
        setPairFeedback({ kind: 'error', text: isAr ? 'تم رفض الطلب من شاشة السيارة.' : 'Request rejected on car.' });
      } else if (status === 'expired') {
        setPendingPoll(null);
        setPairFeedback({ kind: 'error', text: isAr ? 'انتهت صلاحية طلب الربط.' : 'Request expired.' });
      }
    }, 2000);
    return () => window.clearInterval(timer);
  }, [pendingPoll, pollPairingApproval, isAr]);

  const handlePairSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pairingBusy) return;
    setPairingBusy(true);
    setPairFeedback(null);
    try {
      const res = await requestPhonePairing({
        username: username.trim(),
        pairingCode: pairingCode.trim(),
        phoneLabel: phoneLabel.trim() || 'جوال مالك السيارة',
      });
      if (res.status === 'paired') {
        setPairFeedback({ kind: 'ok', text: res.message || 'تم الربط بنجاح.' });
      } else if (res.status === 'pending_approval' && res.requestId && res.pollSecret) {
        setPendingPoll({ requestId: res.requestId, pollSecret: res.pollSecret });
        setPairFeedback({
          kind: 'info',
          text:
            res.message ||
            (isAr ? 'بانتظار الموافقة من شاشة السيارة...' : 'Waiting for car-screen approval...'),
        });
      } else {
        setPairFeedback({ kind: 'error', text: res.message || 'فشل الربط.' });
      }
    } finally {
      setPairingBusy(false);
    }
  };

  // Debounced server search
  useEffect(() => {
    if (!vehicle) return;
    const t = window.setTimeout(() => {
      void refreshVideos({ q: searchQ.trim() || undefined });
    }, 260);
    return () => window.clearTimeout(t);
  }, [searchQ, vehicle?.vehicleId, refreshVideos]);

  const storageLow = useMemo(
    () =>
      vehicle ? isStorageLow(vehicle.storage.totalBytes, vehicle.storage.availableBytes) : false,
    [vehicle],
  );

  const usedPct = useMemo(() => {
    if (!vehicle || vehicle.storage.totalBytes <= 0) return 0;
    return Math.min(100, Math.round((vehicle.storage.usedBytes / vehicle.storage.totalBytes) * 100));
  }, [vehicle]);

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setActionNotice(null);
    const res = await uploadVideoFile(file);
    if (res.message) setActionNotice(res.message);
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0 || busyAction) return;
    setBusyAction(true);
    try {
      const res = await bulkDeleteVideos(selectedIds);
      setSelectedIds([]);
      if (res.message) setActionNotice(res.message);
    } finally {
      setBusyAction(false);
    }
  };

  // ==================== UNPAIRED VIEW: SECURE PAIRING FORM ====================
  if (!vehicle || !role) {
    return (
      <div dir={isAr ? 'rtl' : 'ltr'} className="mx-auto flex w-full max-w-md flex-col gap-5 py-8 px-4">
        <div className="text-center space-y-2">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-blue-400/35 bg-blue-500/15">
            <Smartphone className="h-7 w-7 text-blue-300" />
          </div>
          <h1 className="text-2xl font-bold text-white">
            {isAr ? 'ربط الجوال بشاشة السيارة' : 'Pair Phone with Car Display'}
          </h1>
          <p className="text-xs leading-relaxed text-zinc-400">
            {isAr
              ? 'افتح قسم «الربط بالجوال» في شاشة السيارة وامسح رمز QR أو أدخل اسم المستخدم ورمز الربط المؤقت.'
              : 'Open Phone Pairing on your car display and enter its username and temporary code.'}
          </p>
        </div>

        <form onSubmit={handlePairSubmit} className="glass-panel rounded-3xl p-6 space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-zinc-200">
              {isAr ? 'اسم المستخدم الخاص بالسيارة' : 'Vehicle Username'}
            </label>
            <input
              type="text"
              required
              dir="ltr"
              placeholder="DRV-XXXX-XXXX"
              value={username}
              onChange={(e) => setUsername(e.target.value.toUpperCase())}
              className="w-full rounded-xl border border-white/15 bg-black/50 px-3.5 py-3 font-display-num text-sm text-white outline-none focus:border-blue-400"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-zinc-200">
              {isAr ? 'رمز الربط المؤقت (استخدام واحد)' : 'Temporary Single-Use Code'}
            </label>
            <input
              type="text"
              required
              dir="ltr"
              placeholder="XXXX-XXXX"
              value={pairingCode}
              onChange={(e) => setPairingCode(e.target.value.toUpperCase())}
              className="w-full rounded-xl border border-white/15 bg-black/50 px-3.5 py-3 font-display-num text-base tracking-widest text-blue-200 outline-none focus:border-blue-400"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-zinc-200">
              {isAr ? 'اسم هذا الجوال' : 'Device Name'}
            </label>
            <input
              type="text"
              maxLength={60}
              value={phoneLabel}
              onChange={(e) => setPhoneLabel(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-black/50 px-3.5 py-2.5 text-xs text-white outline-none focus:border-blue-400"
            />
          </div>

          {pairFeedback && (
            <div
              className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                pairFeedback.kind === 'error'
                  ? 'border-rose-400/35 bg-rose-500/15 text-rose-200'
                  : pairFeedback.kind === 'ok'
                    ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200'
                    : 'border-blue-400/35 bg-blue-500/15 text-blue-200'
              }`}
            >
              {pairFeedback.text}
            </div>
          )}

          <button
            type="submit"
            disabled={pairingBusy || Boolean(pendingPoll)}
            className="w-full rounded-xl bg-blue-600 py-3 text-sm font-bold text-white transition hover:bg-blue-500 disabled:opacity-50"
          >
            {pendingPoll
              ? isAr
                ? 'بانتظار موافقة شاشة السيارة...'
                : 'Waiting for Car Approval...'
              : pairingBusy
                ? isAr
                  ? 'جاري التحقق الآمن...'
                  : 'Authenticating...'
                : isAr
                  ? 'ربط الجوال الآن'
                  : 'Connect Phone Now'}
          </button>
        </form>
      </div>
    );
  }

  // ==================== PAIRED VIEW: MOBILE REMOTE VIDEO DASHBOARD ====================
  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="mx-auto w-full max-w-5xl space-y-5 pb-16">
      {/* Header Status */}
      <section className="glass-panel rounded-3xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-white">{vehicle.displayName}</h1>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                  vehicle.online
                    ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                    : 'border-amber-400/40 bg-amber-500/15 text-amber-200'
                }`}
              >
                {vehicle.online ? <Wifi size={12} /> : <WifiOff size={12} />}
                {vehicle.online ? (isAr ? 'السيارة متصلة' : 'Car Online') : isAr ? 'السيارة غير متصلة' : 'Car Offline'}
              </span>
            </div>
            <p className="mt-1 text-xs text-zinc-400">
              <span className="font-display-num text-zinc-300" dir="ltr">
                {vehicle.username}
              </span>{' '}
              · {isAr ? 'آخر اتصال:' : 'Last seen:'} {formatLastSeenArabic(vehicle.lastSeenAt)}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void refreshVideos({ q: searchQ.trim() || undefined })}
              className="rounded-xl border border-white/15 bg-white/5 p-2.5 text-zinc-200 hover:bg-white/15"
              title={isAr ? 'تحديث القائمة' : 'Refresh'}
            >
              <RefreshCw size={15} />
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/20"
            >
              <LogOut size={14} />
              <span>{isAr ? 'فصل الجوال' : 'Disconnect'}</span>
            </button>
          </div>
        </div>

        {/* Honest Offline Warning */}
        {!vehicle.online && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-amber-400/30 bg-amber-500/10 px-4 py-3 text-xs leading-relaxed text-amber-100">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
            <span>
              {isAr
                ? 'شاشة السيارة غير متصلة الآن. أي فيديو ترفعه سيُحفظ بأمان بانتظار اتصالها، وأي أمر حذف سيُجدول ولن يُدّعى اكتماله على السيارة قبل عودة الاتصال.'
                : 'Your car display is offline. Uploads wait safely on the server and deletions are queued honestly until reconnect.'}
            </span>
          </div>
        )}

        {/* Storage Quota Card */}
        <div className="rounded-2xl border border-white/10 bg-black/35 p-3.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-zinc-200">
              <HardDrive size={14} className="text-blue-300" />
              {isAr ? 'تخزين السيارة المبلّغ' : 'Reported Vehicle Storage'}
            </span>
            {vehicle.storage.totalBytes > 0 ? (
              <span className="inline-flex items-center gap-1.5 font-display-num text-[11px] text-zinc-300">
                <span dir="ltr">
                  {formatBytesCompact(vehicle.storage.usedBytes)} / {formatBytesCompact(vehicle.storage.totalBytes)}
                </span>
                <span className="text-zinc-500">·</span>
                <span>
                  {isAr ? 'متبقي' : 'free'}{' '}
                  <span dir="ltr">{formatBytesCompact(vehicle.storage.availableBytes)}</span>
                </span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 font-display-num text-[11px] text-zinc-300">
                <span dir="ltr">{formatBytesCompact(vehicle.serverStorageUsedBytes)}</span>
                <span>{isAr ? 'مستخدم على الخادم' : 'server queue'}</span>
              </span>
            )}
          </div>
          {vehicle.storage.totalBytes > 0 && (
            <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className={`h-full rounded-full transition-all ${storageLow ? 'bg-amber-400' : 'bg-blue-500'}`}
                style={{ width: `${usedPct}%` }}
              />
            </div>
          )}
          {storageLow && (
            <p className="text-[11px] text-amber-300">
              {isAr
                ? 'تحذير: مساحة التخزين المتبقية في شاشة السيارة منخفضة. لن تُحذف الفيديوهات تلقائيًا.'
                : 'Warning: Car storage is getting low. Saved videos are never auto-deleted.'}
            </p>
          )}
        </div>
      </section>

      {/* Upload Bar */}
      <section className="glass-panel rounded-3xl p-5 space-y-3">
        <input
          ref={fileInputRef}
          type="file"
          accept="video/mp4,video/quicktime,video/webm,video/x-matroska,video/x-msvideo,video/3gpp,video/x-m4v,.mp4,.mov,.webm,.mkv,.avi,.m4v,.3gp"
          className="hidden"
          onChange={handleFilePick}
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-white">
              {isAr ? 'إضافة فيديو جديد إلى السيارة' : 'Upload Video to Car'}
            </h2>
            <p className="text-[11px] text-zinc-400">
              {isAr
                ? 'رفع مجزأ قابل للاستكمال مع فحص بصمة الملف الحقيقية قبل الحفظ.'
                : 'Resumable chunked upload with real binary container validation.'}
            </p>
          </div>
          <button
            type="button"
            disabled={uploadState.active}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-blue-500 disabled:opacity-50"
          >
            <Upload size={15} />
            {uploadState.active
              ? isAr
                ? 'جاري الرفع...'
                : 'Uploading...'
              : isAr
                ? 'اختيار فيديو من الجوال'
                : 'Choose Video'}
          </button>
        </div>

        {uploadState.active && (
          <div className="rounded-2xl border border-blue-400/30 bg-blue-500/10 p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="truncate font-semibold text-white">{uploadState.fileName}</span>
              <button
                type="button"
                onClick={() => void cancelUpload()}
                className="inline-flex items-center gap-1 rounded-lg bg-rose-500/20 px-2.5 py-1 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/30"
              >
                <X size={12} />
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-blue-400 transition-all"
                style={{ width: `${uploadState.pct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-blue-100 font-display-num">
              <span>
                {uploadState.pct}% · {formatBytesCompact(uploadState.uploadedBytes)} /{' '}
                {formatBytesCompact(uploadState.totalBytes)}
              </span>
              <span>{formatEtaArabic(uploadState.etaSec)}</span>
            </div>
          </div>
        )}

        {uploadState.error && (
          <p className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
            {uploadState.error}
          </p>
        )}

        {actionNotice && (
          <p className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-100">
            {actionNotice}
          </p>
        )}
      </section>

      {/* Search + Multi-Select Bulk Delete Toolbar */}
      <section className="glass-panel rounded-3xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search size={15} className="pointer-events-none absolute top-1/2 -translate-y-1/2 start-3 text-zinc-400" />
            <input
              type="search"
              placeholder={isAr ? 'ابحث باسم الفيديو...' : 'Search videos...'}
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              className="w-full rounded-xl border border-white/12 bg-black/50 py-2.5 ps-9 pe-3 text-xs text-white outline-none focus:border-blue-400"
            />
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="text-zinc-400">
              {isAr ? `${videosTotal} فيديو` : `${videosTotal} videos`}
            </span>
            {selectedIds.length > 0 && (
              <button
                type="button"
                disabled={busyAction}
                onClick={() => void handleBulkDelete()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 font-bold text-white hover:bg-rose-500 disabled:opacity-50"
              >
                <Trash2 size={14} />
                {isAr ? `حذف المحدد (${selectedIds.length})` : `Delete (${selectedIds.length})`}
              </button>
            )}
          </div>
        </div>

        {/* Video Rows */}
        {videos.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-12 text-center text-zinc-400">
            <Film size={28} className="opacity-40" />
            <p className="text-xs">
              {isAr ? 'لا توجد فيديوهات في مكتبة هذه السيارة بعد.' : 'No videos in this vehicle library yet.'}
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {videos.map((v) => {
              const checked = selectedIds.includes(v.videoId);
              const badge = getVehicleSyncStatusLabel(v.syncStatus, vehicle.online, language);
              return (
                <div
                  key={v.videoId}
                  className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-3 transition ${
                    checked ? 'border-blue-400/50 bg-blue-500/10' : 'border-white/10 bg-black/30'
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <button
                      type="button"
                      onClick={() => toggleSelect(v.videoId)}
                      className="shrink-0 text-zinc-300 hover:text-white"
                      aria-label={isAr ? 'تحديد الفيديو' : 'Select video'}
                    >
                      {checked ? <CheckSquare size={18} className="text-blue-400" /> : <Square size={18} />}
                    </button>

                    <div className="min-w-0 flex-1">
                      {editingId === v.videoId ? (
                        <form
                          className="flex items-center gap-2"
                          onSubmit={async (e) => {
                            e.preventDefault();
                            if (await renameVideo(v.videoId, editingTitle)) setEditingId(null);
                          }}
                        >
                          <input
                            type="text"
                            required
                            value={editingTitle}
                            onChange={(e) => setEditingTitle(e.target.value)}
                            className="w-full rounded-lg border border-blue-400/50 bg-black/60 px-2.5 py-1 text-xs text-white"
                          />
                          <button type="submit" className="rounded-lg bg-blue-600 px-2.5 py-1 text-[11px] font-bold text-white">
                            {isAr ? 'حفظ' : 'Save'}
                          </button>
                        </form>
                      ) : (
                        <p className="truncate text-sm font-bold text-white">{v.title}</p>
                      )}
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-zinc-400">
                        <span className="font-display-num" dir="ltr">
                          {formatBytesCompact(v.sizeBytes)}
                        </span>
                        <span>·</span>
                        <span className="font-display-num" dir="ltr">
                          {formatDuration(v.durationSec)}
                        </span>
                        <span>·</span>
                        <span
                          className={
                            badge.tone === 'emerald'
                              ? 'text-emerald-300'
                              : badge.tone === 'amber'
                                ? 'text-amber-300'
                                : badge.tone === 'rose'
                                  ? 'text-rose-300'
                                  : 'text-sky-300'
                          }
                        >
                          {badge.text}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(v.videoId);
                        setEditingTitle(v.title);
                      }}
                      className="rounded-xl border border-white/10 bg-white/5 p-2 text-zinc-300 hover:bg-white/15"
                      title={isAr ? 'إعادة تسمية' : 'Rename'}
                    >
                      <Edit3 size={14} />
                    </button>
                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={async () => {
                        setBusyAction(true);
                        try {
                          const res = await deleteVideo(v.videoId);
                          if (res.message) setActionNotice(res.message);
                        } finally {
                          setBusyAction(false);
                        }
                      }}
                      className="rounded-xl border border-rose-400/25 bg-rose-500/10 p-2 text-rose-300 hover:bg-rose-500/25 disabled:opacity-50"
                      title={isAr ? 'حذف الفيديو' : 'Delete video'}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {videosHasMore && (
          <div className="pt-2 text-center">
            <button
              type="button"
              onClick={() =>
                void refreshVideos({ q: searchQ.trim() || undefined, append: true, offset: videos.length })
              }
              className="rounded-xl border border-white/15 bg-white/5 px-5 py-2 text-xs font-semibold text-zinc-200 hover:bg-white/15"
            >
              {isAr ? 'تحميل المزيد' : 'Load More'}
            </button>
          </div>
        )}
      </section>
    </div>
  );
};
