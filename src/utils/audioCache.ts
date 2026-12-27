/**
 * Permanent offline audio storage for DRIVE OS (Adhkar, Travel Dua, and Quran Surahs).
 * Primary store: IndexedDB (`driveos_offline_audio_v1`) so large MP3 recitations
 * survive app restarts, offline driving, and Android WebView cache eviction.
 * Secondary fallback: Cache API read-compatibility + in-memory Map when IDB is blocked.
 */

const IDB_NAME = 'driveos_offline_audio_v1';
const IDB_VERSION = 1;
const IDB_STORE = 'audio_files';
const LEGACY_CACHE_NAME = 'driveos-audio-v1';

// Official HTTPS backend used when running inside the bundled Android APK (`appassets.driveos.local`)
const DEFAULT_REMOTE_API_ORIGIN =
  'https://ais-pre-yt7ehb5xxay2hooqtok3w4-74082501821.europe-west2.run.app';

export interface StoredAudioMeta {
  key: string;
  kind: 'adhkar' | 'quran';
  mimeType: string;
  sizeBytes: number;
  savedAt: string;
}

interface StoredAudioRecord extends StoredAudioMeta {
  blob: Blob;
}

const memoryFallback = new Map<string, StoredAudioRecord>();
const inflightDownloads = new Map<string, Promise<{ blob: Blob; mimeType: string; fromCache: boolean }>>();

/**
 * Resolves the correct API base URL so relative `/api/audio/...` calls NEVER fail
 * inside the bundled Android WebView (`https://appassets.driveos.local`).
 */
export function resolveAudioApiUrl(pathWithQuery: string): string {
  const cleanPath = pathWithQuery.startsWith('/') ? pathWithQuery : `/${pathWithQuery}`;
  if (typeof window === 'undefined') return cleanPath;

  const envOrigin = (import.meta as unknown as { env?: Record<string, string | undefined> })?.env?.VITE_API_ORIGIN?.trim();
  if (envOrigin) {
    return `${envOrigin.replace(/\/+$/, '')}${cleanPath}`;
  }

  const host = window.location.hostname;
  if (host === 'appassets.driveos.local' || window.location.protocol === 'file:' || window.location.protocol === 'content:') {
    return `${DEFAULT_REMOTE_API_ORIGIN}${cleanPath}`;
  }
  return cleanPath;
}

export function dhikrAudioKey(id: string): string {
  return `adhkar:${id}`;
}

export function quranAudioKey(reciterId: string, surahNumber: number): string {
  return `quran:${reciterId}:${String(surahNumber).padStart(3, '0')}`;
}

export function dhikrTtsUrl(id: string, format: 'mp3' | 'wav' = 'mp3'): string {
  return resolveAudioApiUrl(`/api/audio/tts?id=${encodeURIComponent(id)}&format=${format}`);
}

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openAudioDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

function legacyCacheKeyForDhikr(id: string): string {
  return `/__driveos_audio__/${encodeURIComponent(id)}.wav`;
}

export async function getStoredAudioBlob(
  key: string,
): Promise<{ blob: Blob; mimeType: string; sizeBytes: number } | null> {
  const db = await openAudioDb();
  if (db) {
    try {
      const rec = await new Promise<StoredAudioRecord | undefined>((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const req = tx.objectStore(IDB_STORE).get(key);
        req.onsuccess = () => resolve(req.result as StoredAudioRecord | undefined);
        req.onerror = () => reject(req.error);
      });
      if (rec?.blob && rec.blob.size > 128) {
        return {
          blob: rec.blob,
          mimeType: rec.mimeType || rec.blob.type || 'audio/mpeg',
          sizeBytes: rec.sizeBytes || rec.blob.size,
        };
      }
    } catch {
      // fall through
    }
  }

  // Backward-compatible read from legacy Cache API for existing Adhkar clips
  if (key.startsWith('adhkar:') && typeof window !== 'undefined' && 'caches' in window) {
    try {
      const id = key.slice('adhkar:'.length);
      const cache = await window.caches.open(LEGACY_CACHE_NAME);
      const match = await cache.match(legacyCacheKeyForDhikr(id));
      if (match) {
        const blob = await match.blob();
        if (blob.size > 128) {
          const mime = blob.type || 'audio/wav';
          return { blob, mimeType: mime, sizeBytes: blob.size };
        }
      }
    } catch {
      // ignore
    }
  }

  const mem = memoryFallback.get(key);
  if (mem?.blob && mem.blob.size > 128) {
    return { blob: mem.blob, mimeType: mem.mimeType, sizeBytes: mem.sizeBytes };
  }
  return null;
}

export async function saveStoredAudioBlob(
  key: string,
  kind: 'adhkar' | 'quran',
  blob: Blob,
  mimeType = 'audio/mpeg',
): Promise<void> {
  if (!blob || blob.size <= 128) return;
  const typedBlob = blob.type ? blob : new Blob([blob], { type: mimeType });
  const record: StoredAudioRecord = {
    key,
    kind,
    mimeType: typedBlob.type || mimeType,
    sizeBytes: typedBlob.size,
    savedAt: new Date().toISOString(),
    blob: typedBlob,
  };

  const db = await openAudioDb();
  if (db) {
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put(record);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      return;
    } catch {
      // fall through to memory fallback (e.g., quota full)
    }
  }
  memoryFallback.set(key, record);
}

export async function deleteStoredAudio(key: string): Promise<void> {
  memoryFallback.delete(key);
  const db = await openAudioDb();
  if (db) {
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).delete(key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      // ignore
    }
  }
}

export async function listStoredAudioKeys(kind?: 'adhkar' | 'quran'): Promise<string[]> {
  const keys = new Set<string>();
  const db = await openAudioDb();
  if (db) {
    try {
      const all = await new Promise<StoredAudioRecord[]>((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const req = tx.objectStore(IDB_STORE).getAll();
        req.onsuccess = () => resolve((req.result as StoredAudioRecord[]) || []);
        req.onerror = () => reject(req.error);
      });
      for (const r of all) {
        if (!kind || r.kind === kind) keys.add(r.key);
      }
    } catch {
      // ignore
    }
  }
  for (const [k, r] of memoryFallback.entries()) {
    if (!kind || r.kind === kind) keys.add(k);
  }
  return Array.from(keys);
}

export async function downloadAndStoreAudioUrl(
  key: string,
  kind: 'adhkar' | 'quran',
  url: string,
  opts?: {
    signal?: AbortSignal;
    forceRefresh?: boolean;
    onProgress?: (pct: number, loadedBytes: number, totalBytes: number) => void;
  },
): Promise<{ blob: Blob; mimeType: string; fromCache: boolean }> {
  if (!opts?.forceRefresh) {
    const cached = await getStoredAudioBlob(key);
    if (cached) {
      return { blob: cached.blob, mimeType: cached.mimeType, fromCache: true };
    }
  }

  const existing = inflightDownloads.get(key);
  if (existing && !opts?.forceRefresh) return existing;

  const task = (async () => {
    const res = await fetch(url, {
      method: 'GET',
      signal: opts?.signal,
      cache: 'no-cache',
    });

    if (!res.ok) {
      let msg = `HTTP ${res.status}`;
      try {
        const json = (await res.json()) as { error?: string; detail?: string };
        msg = json.error || json.detail || msg;
      } catch {
        // non-JSON
      }
      throw new Error(msg);
    }

    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    const totalBytes = Number(res.headers.get('content-length') || 0);

    let blob: Blob;
    if (res.body && typeof res.body.getReader === 'function' && opts?.onProgress) {
      const reader = res.body.getReader();
      const chunks: Uint8Array[] = [];
      let loadedBytes = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          chunks.push(value);
          loadedBytes += value.byteLength;
          const pct = totalBytes > 0 ? Math.min(100, Math.round((loadedBytes / totalBytes) * 100)) : 0;
          opts.onProgress(pct, loadedBytes, totalBytes);
        }
      }
      const normalizedMime = contentType.includes('mpeg') || contentType.includes('mp3')
        ? 'audio/mpeg'
        : contentType.includes('wav')
          ? 'audio/wav'
          : contentType.includes('mp4') || contentType.includes('m4a')
            ? 'audio/mp4'
            : 'audio/mpeg';
      blob = new Blob(chunks as BlobPart[], { type: normalizedMime });
    } else {
      blob = await res.blob();
    }

    if (!blob || blob.size <= 128) {
      throw new Error('ملف الصوت المستلم فارغ أو غير صالح.');
    }
    if (contentType.includes('text/html') || contentType.includes('application/json')) {
      throw new Error('الرابط لم يُعد ملفًا صوتيًا صالحًا.');
    }

    const finalMime =
      blob.type && blob.type.startsWith('audio/')
        ? blob.type
        : contentType.includes('wav')
          ? 'audio/wav'
          : 'audio/mpeg';

    await saveStoredAudioBlob(key, kind, blob, finalMime);
    return { blob, mimeType: finalMime, fromCache: false };
  })().finally(() => {
    inflightDownloads.delete(key);
  });

  inflightDownloads.set(key, task);
  return task;
}

// ---------- Convenient Adhkar/Travel Dua Compatibility Helpers ----------

export async function getCachedAudioBlob(id: string): Promise<Blob | null> {
  const hit = await getStoredAudioBlob(dhikrAudioKey(id));
  return hit ? hit.blob : null;
}

export async function hasCachedAudio(id: string): Promise<boolean> {
  return Boolean(await getStoredAudioBlob(dhikrAudioKey(id)));
}

export async function getCachedIds(ids: string[]): Promise<Set<string>> {
  const out = new Set<string>();
  await Promise.all(
    ids.map(async (id) => {
      if (await hasCachedAudio(id)) out.add(id);
    }),
  );
  return out;
}

export async function clearAudioCache(): Promise<void> {
  memoryFallback.clear();
  const keys = await listStoredAudioKeys('adhkar');
  await Promise.all(keys.map((k) => deleteStoredAudio(k)));
  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      await window.caches.delete(LEGACY_CACHE_NAME);
    } catch {
      // ignore
    }
  }
}

export async function fetchAndCacheDhikrAudio(
  id: string,
  opts?: { signal?: AbortSignal; forceRefresh?: boolean },
): Promise<{ blob: Blob; fromCache: boolean }> {
  const url = dhikrTtsUrl(id, 'mp3');
  const res = await downloadAndStoreAudioUrl(dhikrAudioKey(id), 'adhkar', url, opts);
  return { blob: res.blob, fromCache: res.fromCache };
}

export async function prefetchAudioBatch(
  ids: string[],
  onProgress: (done: number, total: number, failed: number) => void,
  signal?: AbortSignal,
): Promise<{ done: number; failed: number }> {
  const total = ids.length;
  let done = 0;
  let failed = 0;

  for (const id of ids) {
    if (signal?.aborted) break;
    try {
      await fetchAndCacheDhikrAudio(id, { signal });
      done += 1;
    } catch {
      if (signal?.aborted) break;
      failed += 1;
    }
    onProgress(done, total, failed);
  }
  return { done, failed };
}

/**
 * Helper to convert a Blob into a base64 data URI as an Android WebView fallback
 * when a head unit's WebView blocks `blob:` URLs inside `<audio>`.
 */
export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string' && reader.result.startsWith('data:')) {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to encode offline audio'));
      }
    };
    reader.onerror = () => reject(reader.error || new Error('FileReader error'));
    reader.readAsDataURL(blob);
  });
}
