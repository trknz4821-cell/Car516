import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Download,
  Film,
  HardDrive,
  Play,
  QrCode,
  RefreshCw,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import type { Language } from '../../types/driveos';
import type { UseVehicleAccountResult } from '../../hooks/useVehicleAccount';
import {
  formatBytesCompact,
  formatDuration,
  formatEtaArabic,
  isStorageLow,
} from '../../utils/videoLibraryUtils';
import {
  type PlayableVideoDescriptor,
  VideoPlayerModal,
} from './VideoPlayerModal';

interface VideoLibraryViewProps {
  language: Language;
  vehicleAccount: UseVehicleAccountResult;
  speedKmh: number | null;
  drivingSafetyEnabled: boolean;
  onBack?: () => void;
  onOpenPairing?: () => void;
}

export const VideoLibraryView: React.FC<VideoLibraryViewProps> = ({
  language,
  vehicleAccount,
  speedKmh,
  drivingSafetyEnabled,
  onBack,
  onOpenPairing,
}) => {
  const isAr = language === 'ar';
  const {
    vehicle,
    videos,
    localVideos,
    deviceStorage,
    syncingVideoIds,
    uploadState,
    refreshVideos,
    refreshLocalVideos,
    syncVideoToLocal,
    uploadVideoFile,
    deleteVideo,
    removeLocalVideoOnly,
  } = vehicleAccount;

  const [searchQ, setSearchQ] = useState('');
  const [playerOpen, setPlayerOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [storageChoice, setStorageChoice] = useState('internal');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Merge permanently saved offline IndexedDB videos + any remote server videos waiting to download
  const mergedItems = useMemo(() => {
    const localIds = new Set(localVideos.map((l) => l.videoId));
    const offlineList = localVideos.map((l) => ({
      videoId: l.videoId,
      title: l.title,
      sizeBytes: l.sizeBytes,
      durationSec: l.durationSec,
      mimeType: l.mimeType,
      isOfflineSaved: true,
      lastPositionSec: l.lastPositionSec,
      remoteRef: videos.find((v) => v.videoId === l.videoId) || null,
    }));
    const pendingRemote = videos
      .filter((v) => !localIds.has(v.videoId))
      .map((v) => ({
        videoId: v.videoId,
        title: v.title,
        sizeBytes: v.sizeBytes,
        durationSec: v.durationSec,
        mimeType: v.mimeType,
        isOfflineSaved: false,
        lastPositionSec: 0,
        remoteRef: v,
      }));
    const q = searchQ.trim().toLowerCase();
    return [...offlineList, ...pendingRemote].filter(
      (item) => !q || item.title.toLowerCase().includes(q),
    );
  }, [localVideos, videos, searchQ]);

  const playlist: PlayableVideoDescriptor[] = useMemo(
    () =>
      mergedItems.map((it) => ({
        videoId: it.videoId,
        title: it.title,
        durationSec: it.durationSec,
        mimeType: it.mimeType,
        streamUrl: it.remoteRef?.streamUrl,
      })),
    [mergedItems],
  );

  const lowSpace = isStorageLow(deviceStorage.totalBytes, deviceStorage.availableBytes);
  const usedPct =
    deviceStorage.totalBytes > 0
      ? Math.min(100, Math.round((deviceStorage.usedBytes / deviceStorage.totalBytes) * 100))
      : 0;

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
              <Film className="h-5 w-5 text-blue-300" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white sm:text-2xl">
                {isAr ? 'مكتبة الفيديوهات – VIDEO LIBRARY' : 'VIDEO LIBRARY'}
              </h1>
              <p className="text-xs text-zinc-400">
                {isAr
                  ? 'تخزين محلي دائم يعمل بدون إنترنت ولا يُحذف تلقائيًا أبدًا'
                  : 'Permanent offline local storage — videos are never auto-deleted'}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="video/mp4,video/quicktime,video/webm,video/x-matroska,video/x-msvideo,.mp4,.mov,.webm,.mkv,.avi"
            className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) await uploadVideoFile(f);
            }}
          />
          {onOpenPairing && (
            <button
              type="button"
              onClick={onOpenPairing}
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/15"
            >
              <QrCode size={15} />
              {isAr ? 'الربط بالجوال' : 'Pair Phone'}
            </button>
          )}
          {vehicle && (
            <button
              type="button"
              disabled={uploadState.active}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-500 disabled:opacity-50"
            >
              <Upload size={15} />
              {isAr ? 'إضافة فيديو' : 'Add Video'}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              void refreshLocalVideos();
              void refreshVideos();
            }}
            className="rounded-xl border border-white/15 bg-white/5 p-2.5 text-zinc-200 hover:bg-white/15"
            title={isAr ? 'تحديث المكتبة' : 'Refresh'}
          >
            <RefreshCw size={15} />
          </button>
        </div>
      </div>

      {/* Real Storage Capacity Bar */}
      <section className="glass-panel rounded-3xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 font-bold text-white">
            <HardDrive size={16} className="text-blue-300" />
            <span>{isAr ? 'مساحة التخزين المتاحة فعليًا' : 'Real Available Device Storage'}</span>
          </div>
          {deviceStorage.totalBytes > 0 ? (
            <span className="inline-flex items-center gap-2 font-display-num text-zinc-300">
              <span dir="ltr">
                {formatBytesCompact(deviceStorage.usedBytes)} / {formatBytesCompact(deviceStorage.totalBytes)}
              </span>
              <span className="text-zinc-500">·</span>
              <span>
                {isAr ? 'متبقي' : 'free'}{' '}
                <span dir="ltr">{formatBytesCompact(deviceStorage.availableBytes)}</span>
              </span>
            </span>
          ) : (
            <span className="font-display-num text-zinc-400">
              {isAr ? 'غير متوفر من المتصفح' : 'Unavailable'}
            </span>
          )}
        </div>

        {deviceStorage.totalBytes > 0 && (
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className={`h-full rounded-full transition-all ${lowSpace ? 'bg-amber-400' : 'bg-blue-500'}`}
              style={{ width: `${usedPct}%` }}
            />
          </div>
        )}

        {deviceStorage.externalPathsAvailable.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
            <span className="text-zinc-400">{isAr ? 'مكان الحفظ:' : 'Storage location:'}</span>
            <select
              value={storageChoice}
              onChange={(e) => setStorageChoice(e.target.value)}
              className="rounded-xl border border-white/15 bg-black/50 px-3 py-1.5 text-white"
            >
              <option value="internal">{isAr ? 'الذاكرة الداخلية للشاشة' : 'Internal Head-Unit Storage'}</option>
              {deviceStorage.externalPathsAvailable.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label} ({formatBytesCompact(p.freeBytes)})
                </option>
              ))}
            </select>
          </div>
        )}

        {lowSpace && (
          <div className="flex items-center gap-2 rounded-xl border border-amber-400/35 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-200">
            <AlertTriangle size={15} />
            <span>
              {isAr
                ? 'تنبيه: المساحة المتبقية قاربت على الامتلاء. لن يحذف النظام أي فيديو تلقائيًا.'
                : 'Warning: Storage is running low. DRIVE OS never auto-deletes saved videos.'}
            </span>
          </div>
        )}
      </section>

      {uploadState.active && (
        <section className="rounded-2xl border border-blue-400/35 bg-blue-500/10 p-4 space-y-2">
          <div className="flex items-center justify-between text-xs text-white">
            <span className="truncate font-semibold">{uploadState.fileName}</span>
            <span className="font-display-num">
              {uploadState.pct}% · {formatEtaArabic(uploadState.etaSec)}
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-white/10">
            <div className="h-full bg-blue-400 transition-all" style={{ width: `${uploadState.pct}%` }} />
          </div>
        </section>
      )}

      {/* Search Bar */}
      <div className="relative">
        <Search size={16} className="pointer-events-none absolute top-1/2 -translate-y-1/2 start-3.5 text-zinc-400" />
        <input
          type="search"
          placeholder={isAr ? 'ابحث في مكتبة الفيديوهات...' : 'Search video library...'}
          value={searchQ}
          onChange={(e) => setSearchQ(e.target.value)}
          className="w-full rounded-2xl border border-white/12 bg-black/50 py-3 ps-10 pe-4 text-sm text-white outline-none focus:border-blue-400"
        />
      </div>

      {/* Videos Grid */}
      {mergedItems.length === 0 ? (
        <div className="glass-panel flex flex-col items-center justify-center gap-3 rounded-3xl py-16 text-center">
          <Film size={36} className="text-zinc-500" />
          <p className="text-sm font-semibold text-zinc-300">
            {isAr ? 'لا توجد فيديوهات محفوظة حتى الآن' : 'No saved videos yet'}
          </p>
          <p className="max-w-sm text-xs text-zinc-500">
            {isAr
              ? 'اربط جوالك بشاشة السيارة لرفع الفيديوهات عن بُعد وحفظها للعرض الدائم بدون إنترنت.'
              : 'Pair your phone to send videos directly for permanent offline playback.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {mergedItems.map((item, idx) => {
            const isSyncing = syncingVideoIds.includes(item.videoId);
            return (
              <div
                key={item.videoId}
                className="glass-panel flex flex-col justify-between overflow-hidden rounded-3xl border border-white/10"
              >
                <button
                  type="button"
                  onClick={() => {
                    setActiveIndex(idx);
                    setPlayerOpen(true);
                  }}
                  className="group relative flex aspect-video w-full items-center justify-center bg-gradient-to-br from-[#0F172A] via-[#090D16] to-[#050608] text-white"
                >
                  <div className="flex h-14 w-14 items-center justify-center rounded-full border border-blue-400/50 bg-blue-600/25 transition group-hover:scale-105 group-hover:bg-blue-600/45">
                    <Play size={22} className="fill-white text-white" />
                  </div>
                  <span
                    className={`absolute top-3 start-3 rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold ${
                      item.isOfflineSaved
                        ? 'border-emerald-400/40 bg-emerald-500/20 text-emerald-200'
                        : 'border-sky-400/40 bg-sky-500/20 text-sky-200'
                    }`}
                  >
                    {item.isOfflineSaved
                      ? isAr
                        ? 'محفوظ دون إنترنت'
                        : 'Offline Ready'
                      : isAr
                        ? 'متاح للتنزيل'
                        : 'Cloud Ready'}
                  </span>
                  {item.durationSec > 0 && (
                    <span
                      className="font-display-num absolute bottom-2.5 end-2.5 rounded-lg bg-black/75 px-2 py-0.5 text-[11px] font-semibold text-white"
                      dir="ltr"
                    >
                      {formatDuration(item.durationSec)}
                    </span>
                  )}
                </button>

                <div className="flex flex-col gap-3 p-4">
                  <div>
                    <h3 className="truncate text-sm font-bold text-white">{item.title}</h3>
                    <p className="mt-0.5 text-[11px] text-zinc-400 font-display-num" dir="ltr">
                      {formatBytesCompact(item.sizeBytes)}
                      {item.lastPositionSec > 5
                        ? ` · ${isAr ? 'استكمال' : 'Resume'} ${formatDuration(item.lastPositionSec)}`
                        : ''}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-3">
                    {!item.isOfflineSaved && item.remoteRef ? (
                      <button
                        type="button"
                        disabled={isSyncing}
                        onClick={() => void syncVideoToLocal(item.remoteRef!)}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-blue-600/90 px-3 py-2 text-xs font-bold text-white hover:bg-blue-500 disabled:opacity-50"
                      >
                        <Download size={14} />
                        {isSyncing
                          ? isAr
                            ? 'جاري الحفظ...'
                            : 'Saving...'
                          : isAr
                            ? 'حفظ دون إنترنت'
                            : 'Save Offline'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveIndex(idx);
                          setPlayerOpen(true);
                        }}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-white/10 px-3 py-2 text-xs font-bold text-white hover:bg-white/20"
                      >
                        <Play size={14} />
                        {isAr ? 'تشغيل الآن' : 'Play'}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        void (item.remoteRef
                          ? deleteVideo(item.videoId)
                          : removeLocalVideoOnly(item.videoId))
                      }
                      className="rounded-xl border border-rose-400/25 bg-rose-500/10 p-2 text-rose-300 hover:bg-rose-500/25"
                      title={isAr ? 'حذف الفيديو' : 'Delete'}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <VideoPlayerModal
        open={playerOpen}
        language={language}
        playlist={playlist}
        activeIndex={activeIndex}
        speedKmh={speedKmh}
        drivingSafetyEnabled={drivingSafetyEnabled}
        onChangeIndex={setActiveIndex}
        onClose={() => setPlayerOpen(false)}
      />
    </div>
  );
};
