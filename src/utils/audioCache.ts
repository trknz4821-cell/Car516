/**
 * Persistent offline audio cache for DRIVE OS authentic Adhkar & Travel Dua clips.
 * Uses Cache API (`driveos-audio-v1`) so downloaded audio survives page reloads
 * and works cleanly offline in browsers and Android WebView. Falls back to an
 * in-memory Map if Cache API is unavailable in a restricted context.
 */

const CACHE_NAME = 'driveos-audio-v1';
const CACHE_KEY_PREFIX = '/__driveos_audio__/';

const memoryFallback = new Map<string, Blob>();
const inflightFetches = new Map<string, Promise<{ blob: Blob; fromCache: boolean }>>();

function cacheKeyForId(id: string): string {
  return `${CACHE_KEY_PREFIX}${encodeURIComponent(id)}.wav`;
}

function hasCacheStorage(): boolean {
  return typeof window !== 'undefined' && 'caches' in window && typeof window.caches.open === 'function';
}

export async function getCachedAudioBlob(id: string): Promise<Blob | null> {
  if (hasCacheStorage()) {
    try {
      const cache = await window.caches.open(CACHE_NAME);
      const match = await cache.match(cacheKeyForId(id));
      if (match) {
        const blob = await match.blob();
        if (blob.size > 44) return blob;
      }
    } catch {
      // fall through to memory fallback
    }
  }
  const mem = memoryFallback.get(id);
  return mem && mem.size > 44 ? mem : null;
}

export async function saveAudioBlob(id: string, blob: Blob): Promise<void> {
  if (!blob || blob.size <= 44) return;
  if (hasCacheStorage()) {
    try {
      const cache = await window.caches.open(CACHE_NAME);
      const response = new Response(blob, {
        status: 200,
        headers: {
          'Content-Type': blob.type || 'audio/wav',
          'Content-Length': String(blob.size),
        },
      });
      await cache.put(cacheKeyForId(id), response);
      return;
    } catch {
      // quota or restricted storage — fallback to memory for current session
    }
  }
  memoryFallback.set(id, blob);
}

export async function hasCachedAudio(id: string): Promise<boolean> {
  const blob = await getCachedAudioBlob(id);
  return Boolean(blob);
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
  if (hasCacheStorage()) {
    try {
      await window.caches.delete(CACHE_NAME);
    } catch {
      // ignore
    }
  }
}

export async function fetchAndCacheDhikrAudio(
  id: string,
  opts?: { signal?: AbortSignal; forceRefresh?: boolean },
): Promise<{ blob: Blob; fromCache: boolean }> {
  if (!opts?.forceRefresh) {
    const cached = await getCachedAudioBlob(id);
    if (cached) return { blob: cached, fromCache: true };
  }

  const existing = inflightFetches.get(id);
  if (existing && !opts?.forceRefresh) {
    return existing;
  }

  const promise = (async () => {
    const res = await fetch(`/api/audio/tts?id=${encodeURIComponent(id)}`, {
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
        // non-JSON error
      }
      throw new Error(msg);
    }

    const contentType = res.headers.get('content-type') || '';
    const blob = await res.blob();
    if (!blob || blob.size <= 44 || (!contentType.includes('audio') && !contentType.includes('octet-stream'))) {
      throw new Error('ملف الصوت المستلم غير صالح');
    }
    const typedBlob = blob.type ? blob : new Blob([blob], { type: 'audio/wav' });
    await saveAudioBlob(id, typedBlob);
    return { blob: typedBlob, fromCache: false };
  })().finally(() => {
    inflightFetches.delete(id);
  });

  inflightFetches.set(id, promise);
  return promise;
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
