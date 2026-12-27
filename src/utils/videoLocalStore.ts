export interface LocalStoredVideo {
  videoId: string;
  vehicleId: string;
  title: string;
  originalFileName: string;
  mimeType: string;
  extension: string;
  sizeBytes: number;
  durationSec: number;
  sha256: string;
  savedAt: string;
  lastPositionSec: number;
  storageLocation: 'internal' | 'external_usb' | 'external_sd';
  blob: Blob;
}

export type LocalVideoMeta = Omit<LocalStoredVideo, 'blob'>;

export interface DeviceStorageEstimate {
  totalBytes: number;
  usedBytes: number;
  availableBytes: number;
  source: 'browser_quota' | 'android_internal' | 'android_external' | 'unknown';
  externalPathsAvailable: Array<{ id: string; label: string; freeBytes: number; totalBytes: number }>;
}

const DB_NAME = 'driveos_video_library_v1';
const DB_VERSION = 1;
const STORE_NAME = 'videos';

let dbPromise: Promise<IDBDatabase> | null = null;

function openVideoDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'videoId' });
        store.createIndex('byVehicle', 'vehicleId', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open video storage'));
  });
  return dbPromise;
}

/**
 * Permanently saves a verified video Blob to local device IndexedDB.
 * Survives closing the app, restarting the head unit, going offline, and app updates.
 * Never auto-deletes — only deleted by explicit user command.
 */
export async function saveVideoLocally(record: LocalStoredVideo): Promise<void> {
  const db = await openVideoDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Failed to save video locally'));
  });
}

export async function getLocalVideo(videoId: string): Promise<LocalStoredVideo | null> {
  try {
    const db = await openVideoDb();
    return await new Promise<LocalStoredVideo | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(videoId);
      req.onsuccess = () => resolve((req.result as LocalStoredVideo) || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function listLocalVideosMeta(vehicleId?: string | null): Promise<LocalVideoMeta[]> {
  try {
    const db = await openVideoDb();
    const rows = await new Promise<LocalStoredVideo[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = vehicleId ? store.index('byVehicle').getAll(vehicleId) : store.getAll();
      req.onsuccess = () => resolve((req.result as LocalStoredVideo[]) || []);
      req.onerror = () => reject(req.error);
    });
    return rows
      .map(({ blob: _blob, ...meta }) => meta)
      .sort((a, b) => Date.parse(b.savedAt) - Date.parse(a.savedAt));
  } catch {
    return [];
  }
}

export async function updateLocalVideoPosition(videoId: string, positionSec: number): Promise<void> {
  try {
    const existing = await getLocalVideo(videoId);
    if (!existing) return;
    existing.lastPositionSec = Math.max(0, Math.floor(positionSec));
    await saveVideoLocally(existing);
  } catch {
    // ignore position save failure
  }
}

export async function renameLocalVideo(videoId: string, newTitle: string): Promise<void> {
  try {
    const existing = await getLocalVideo(videoId);
    if (!existing) return;
    existing.title = newTitle;
    await saveVideoLocally(existing);
  } catch {
    // ignore rename failure
  }
}

export async function deleteLocalVideo(videoId: string): Promise<void> {
  try {
    const db = await openVideoDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(videoId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore delete failure
  }
}

export async function computeRealStorageEstimate(): Promise<DeviceStorageEstimate> {
  // Check optional Android native bridge for internal + USB/SD external storage discovery
  const native =
    typeof window !== 'undefined'
      ? (
          window as unknown as {
            DriveOsNative?: {
              getStorageInfo?: () => string;
            };
          }
        ).DriveOsNative
      : undefined;

  if (native?.getStorageInfo) {
    try {
      const parsed = JSON.parse(native.getStorageInfo()) as Partial<DeviceStorageEstimate>;
      if (typeof parsed.totalBytes === 'number' && parsed.totalBytes > 0) {
        return {
          totalBytes: parsed.totalBytes,
          usedBytes: Math.max(0, parsed.usedBytes || 0),
          availableBytes: Math.max(0, parsed.availableBytes || 0),
          source: parsed.source || 'android_internal',
          externalPathsAvailable: Array.isArray(parsed.externalPathsAvailable)
            ? parsed.externalPathsAvailable
            : [],
        };
      }
    } catch {
      // fall through to browser StorageManager
    }
  }

  if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
    try {
      const est = await navigator.storage.estimate();
      const total = typeof est.quota === 'number' ? est.quota : 0;
      const used = typeof est.usage === 'number' ? est.usage : 0;
      return {
        totalBytes: total,
        usedBytes: used,
        availableBytes: Math.max(0, total - used),
        source: 'browser_quota',
        externalPathsAvailable: [],
      };
    } catch {
      // ignore
    }
  }

  return {
    totalBytes: 0,
    usedBytes: 0,
    availableBytes: 0,
    source: 'unknown',
    externalPathsAvailable: [],
  };
}
