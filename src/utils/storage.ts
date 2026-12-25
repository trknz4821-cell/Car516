// Unified persistent storage layer mirroring localStorage and Android SharedPreferences
// Debounced writes prevent UI jank on sliders/rapid edits while flushing on hide/unload.

interface DriveOsNativeStorage {
  savePersistentValue?: (key: string, value: string) => void;
  loadPersistentValue?: (key: string) => string | null;
  removePersistentValue?: (key: string) => void;
}

function getNativeBridge(): DriveOsNativeStorage | undefined {
  if (typeof window === 'undefined') return undefined;
  return (window as unknown as { DriveOsNative?: DriveOsNativeStorage }).DriveOsNative;
}

const pendingWrites = new Map<string, { value: string; timer: number }>();
const lastWrittenValue = new Map<string, string>();
let lifecycleHooksAttached = false;

function writeNow(key: string, value: string): void {
  if (lastWrittenValue.get(key) === value) return;
  lastWrittenValue.set(key, value);
  try {
    localStorage.setItem(key, value);
  } catch {
    // ignore storage quota errors
  }
  try {
    const bridge = getNativeBridge();
    bridge?.savePersistentValue?.(key, value);
  } catch {
    // ignore bridge errors on desktop browsers
  }
}

export function flushPendingPersists(): void {
  pendingWrites.forEach((entry, key) => {
    window.clearTimeout(entry.timer);
    writeNow(key, entry.value);
  });
  pendingWrites.clear();
}

function ensureLifecycleHooks(): void {
  if (lifecycleHooksAttached || typeof window === 'undefined') return;
  lifecycleHooksAttached = true;
  window.addEventListener('pagehide', flushPendingPersists);
  window.addEventListener('beforeunload', flushPendingPersists);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      flushPendingPersists();
    }
  });
}

export function persistSet(key: string, value: string): void {
  const existing = pendingWrites.get(key);
  if (existing) {
    window.clearTimeout(existing.timer);
    pendingWrites.delete(key);
  }
  writeNow(key, value);
}

export function persistSetDebounced(key: string, value: string, delayMs = 260): void {
  if (typeof window === 'undefined') return;
  ensureLifecycleHooks();
  const existing = pendingWrites.get(key);
  if (existing) {
    window.clearTimeout(existing.timer);
  }
  const timer = window.setTimeout(() => {
    pendingWrites.delete(key);
    writeNow(key, value);
  }, delayMs);
  pendingWrites.set(key, { value, timer });
}

export function persistGet(key: string): string | null {
  try {
    const bridge = getNativeBridge();
    if (bridge?.loadPersistentValue) {
      const nativeVal = bridge.loadPersistentValue(key);
      if (nativeVal !== null && nativeVal !== undefined && nativeVal !== '') {
        lastWrittenValue.set(key, nativeVal);
        try {
          if (localStorage.getItem(key) !== nativeVal) {
            localStorage.setItem(key, nativeVal);
          }
        } catch {
          // ignore
        }
        return nativeVal;
      }
    }
  } catch {
    // fallback to localStorage
  }
  try {
    const val = localStorage.getItem(key);
    if (val !== null) lastWrittenValue.set(key, val);
    return val;
  } catch {
    return null;
  }
}

export function persistRemove(key: string): void {
  const existing = pendingWrites.get(key);
  if (existing) {
    window.clearTimeout(existing.timer);
    pendingWrites.delete(key);
  }
  lastWrittenValue.delete(key);
  try {
    localStorage.removeItem(key);
  } catch {
    // ignore
  }
  try {
    getNativeBridge()?.removePersistentValue?.(key);
  } catch {
    // ignore
  }
}
