import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './config';
import { ApkRelease, DhikrEntry, DriveDesignConfig, ThemePreset } from '../types/driveos';
import { generatePairingCode } from '../utils/designSync';

export interface CloudDesignRecord {
  id: string;
  ownerId: string;
  name: string;
  themeId: string;
  pairingCode: string;
  config: DriveDesignConfig;
  updatedAtIso: string;
}

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  return cleaned || `item_${Date.now()}`;
}

export async function syncUserProfile(lang: 'ar' | 'en', activeDesignId?: string): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const path = `users/${user.uid}`;
  try {
    await setDoc(
      doc(db, 'users', user.uid),
      {
        uid: user.uid,
        displayName: (user.displayName || user.email || 'DRIVE OS User').slice(0, 120),
        photoURL: (user.photoURL || '').slice(0, 400),
        preferredLanguage: lang,
        activeDesignId: sanitizeId(activeDesignId || 'default'),
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveDesignToCloud(design: DriveDesignConfig): Promise<CloudDesignRecord> {
  const user = auth.currentUser;
  if (!user) throw new Error('Not authenticated');
  const designId = sanitizeId(design.id);
  const pairingCode = generatePairingCode(`${user.uid}_${designId}`);
  const path = `designs/${designId}`;
  try {
    await setDoc(doc(db, 'designs', designId), {
      id: designId,
      ownerId: user.uid,
      name: design.name.slice(0, 80),
      themeId: sanitizeId(design.themeId),
      pairingCode,
      config: { ...design, id: designId },
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      id: designId,
      ownerId: user.uid,
      name: design.name,
      themeId: design.themeId,
      pairingCode,
      config: { ...design, id: designId },
      updatedAtIso: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadUserDesignsFromCloud(): Promise<CloudDesignRecord[]> {
  const user = auth.currentUser;
  if (!user) return [];
  const path = 'designs';
  try {
    const q = query(collection(db, 'designs'), where('ownerId', '==', user.uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const updated = data.updatedAt?.toDate ? data.updatedAt.toDate().toISOString() : new Date().toISOString();
      return {
        id: String(data.id || d.id),
        ownerId: String(data.ownerId || user.uid),
        name: String(data.name || 'DRIVE OS Design'),
        themeId: String(data.themeId || 'mercedes-luxury'),
        pairingCode: String(data.pairingCode || generatePairingCode(d.id)),
        config: data.config as DriveDesignConfig,
        updatedAtIso: updated,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteDesignFromCloud(designId: string): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const safeId = sanitizeId(designId);
  try {
    await deleteDoc(doc(db, 'designs', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `designs/${safeId}`);
  }
}

// Public catalog reads & Admin writes
export async function fetchCloudThemes(): Promise<ThemePreset[]> {
  try {
    const q = query(collection(db, 'themes'), limit(60));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ThemePreset);
  } catch {
    return [];
  }
}

export async function upsertCloudTheme(theme: ThemePreset): Promise<void> {
  const safeId = sanitizeId(theme.id);
  try {
    await setDoc(doc(db, 'themes', safeId), {
      ...theme,
      id: safeId,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `themes/${safeId}`);
  }
}

export async function deleteCloudTheme(themeId: string): Promise<void> {
  const safeId = sanitizeId(themeId);
  try {
    await deleteDoc(doc(db, 'themes', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `themes/${safeId}`);
  }
}

export async function fetchCloudAdhkar(): Promise<DhikrEntry[]> {
  try {
    const q = query(collection(db, 'adhkar'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as DhikrEntry);
  } catch {
    return [];
  }
}

export async function upsertCloudDhikr(entry: DhikrEntry): Promise<void> {
  const safeId = sanitizeId(entry.id);
  try {
    await setDoc(doc(db, 'adhkar', safeId), {
      ...entry,
      id: safeId,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `adhkar/${safeId}`);
  }
}

export async function deleteCloudDhikr(dhikrId: string): Promise<void> {
  const safeId = sanitizeId(dhikrId);
  try {
    await deleteDoc(doc(db, 'adhkar', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `adhkar/${safeId}`);
  }
}

export async function fetchCloudReleases(): Promise<ApkRelease[]> {
  try {
    const q = query(collection(db, 'releases'), limit(20));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ApkRelease);
  } catch {
    return [];
  }
}

export async function upsertCloudRelease(release: ApkRelease): Promise<void> {
  const safeId = sanitizeId(release.id);
  try {
    await setDoc(doc(db, 'releases', safeId), {
      ...release,
      id: safeId,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `releases/${safeId}`);
  }
}
