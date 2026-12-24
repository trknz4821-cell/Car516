// Unified persistent storage layer mirroring localStorage and Android SharedPreferences
// Ensures settings survive app close, screen power-off, and WebView cache clears.

interface DriveOsNativeStorage {
  savePersistentValue?: (key: string, value: string) => void;
  loadPersistentValue?: (key: string) => string | null;
  removePersistentValue?: (key: string) => void;
}

function getNativeBridge(): DriveOsNativeStorage | undefined {
  if (typeof window === 'undefined') return undefined;
  return (window as unknown as { DriveOsNative?: DriveOsNativeStorage }).DriveOsNative;
}

export function persistSet(key: string, value: string): void {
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

export function persistGet(key: string): string | null {
  try {
    const bridge = getNativeBridge();
    if (bridge?.loadPersistentValue) {
      const nativeVal = bridge.loadPersistentValue(key);
      if (nativeVal !== null && nativeVal !== undefined && nativeVal !== '') {
        // Keep localStorage in sync if WebView cache was cleared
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
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function persistRemove(key: string): void {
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
