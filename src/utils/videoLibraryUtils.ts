export const DRIVING_SAFETY_LOCK_SPEED_KMH = 5;

export function formatBytesCompact(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let val = bytes;
  let idx = 0;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx += 1;
  }
  return `${val >= 100 || idx === 0 ? val.toFixed(0) : val.toFixed(1)} ${units[idx]}`;
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0:00';
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function formatEtaArabic(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return 'لحظات...';
  const total = Math.ceil(seconds);
  if (total < 60) return `${total} ثانية تقريباً`;
  const m = Math.floor(total / 60);
  const s = total % 60;
  if (m < 60) return s > 0 ? `${m} د ${s} ث` : `${m} دقيقة`;
  const h = Math.floor(m / 60);
  const remM = m % 60;
  return `${h} س ${remM} د`;
}

export function formatLastSeenArabic(iso: string | null | undefined, nowMs = Date.now()): string {
  if (!iso) return 'لم يتصل بعد';
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return 'غير معروف';
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 45) return 'متصل الآن';
  if (diffSec < 120) return 'منذ دقيقة';
  if (diffSec < 3600) return `منذ ${Math.floor(diffSec / 60)} دقيقة`;
  if (diffSec < 7200) return 'منذ ساعة';
  if (diffSec < 86400) return `منذ ${Math.floor(diffSec / 3600)} ساعة`;
  return new Date(ts).toLocaleDateString('ar-SA', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function isStorageLow(totalBytes: number, availableBytes: number): boolean {
  if (!Number.isFinite(totalBytes) || totalBytes <= 0) return false;
  if (!Number.isFinite(availableBytes) || availableBytes < 0) return false;
  const pctLeft = (availableBytes / totalBytes) * 100;
  return availableBytes < 500 * 1024 * 1024 || pctLeft < 10;
}

export function isVideoLockedWhileDriving(
  speedKmh: number | null | undefined,
  drivingSafetyEnabled: boolean,
): boolean {
  if (!drivingSafetyEnabled) return false;
  if (typeof speedKmh !== 'number' || !Number.isFinite(speedKmh)) return false;
  return speedKmh >= DRIVING_SAFETY_LOCK_SPEED_KMH;
}

/**
 * Extracts real video duration in the browser before uploading (returns 0 safely on unsupported codecs).
 */
export function probeVideoDurationSec(file: File): Promise<number> {
  return new Promise((resolve) => {
    if (typeof document === 'undefined') {
      resolve(0);
      return;
    }
    const url = URL.createObjectURL(file);
    const vid = document.createElement('video');
    vid.preload = 'metadata';
    const done = (val: number) => {
      vid.removeAttribute('src');
      vid.load();
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(val) && val > 0 ? Math.round(val) : 0);
    };
    const timer = window.setTimeout(() => done(0), 3500);
    vid.onloadedmetadata = () => {
      window.clearTimeout(timer);
      done(vid.duration);
    };
    vid.onerror = () => {
      window.clearTimeout(timer);
      done(0);
    };
    vid.src = url;
  });
}

export function getVehicleSyncStatusLabel(
  status: 'uploading' | 'ready' | 'pending_car' | 'synced_car' | 'delete_pending',
  carOnline: boolean,
  lang: 'ar' | 'en',
): { text: string; tone: 'emerald' | 'sky' | 'amber' | 'rose' | 'slate' } {
  switch (status) {
    case 'synced_car':
      return {
        text: lang === 'ar' ? 'محفوظ في السيارة' : 'Saved on Car',
        tone: 'emerald',
      };
    case 'pending_car':
      return {
        text: carOnline
          ? lang === 'ar'
            ? 'جاري النقل للسيارة'
            : 'Syncing to Car'
          : lang === 'ar'
            ? 'بانتظار اتصال السيارة'
            : 'Waiting for Car',
        tone: 'sky',
      };
    case 'ready':
      return {
        text: lang === 'ar' ? 'بانتظار اتصال السيارة' : 'Queued (Car Offline)',
        tone: 'amber',
      };
    case 'delete_pending':
      return {
        text: lang === 'ar' ? 'حذف مجدول للسيارة' : 'Delete Queued',
        tone: 'rose',
      };
    default:
      return {
        text: lang === 'ar' ? 'جاري الرفع' : 'Uploading',
        tone: 'slate',
      };
  }
}
