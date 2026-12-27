import { useCallback, useEffect, useRef, useState } from 'react';
import {
  type DeviceStorageEstimate,
  type LocalVideoMeta,
  computeRealStorageEstimate,
  deleteLocalVideo,
  listLocalVideosMeta,
  renameLocalVideo,
  saveVideoLocally,
} from '../utils/videoLocalStore';
import { probeVideoDurationSec } from '../utils/videoLibraryUtils';

export interface LinkedDeviceView {
  deviceId: string;
  role: 'vehicle' | 'phone';
  label: string;
  userAgentSummary: string;
  createdAt: string;
  lastSeenAt: string;
}

export interface VehicleAccountPublic {
  vehicleId: string;
  username: string;
  displayName: string;
  requireCarApproval: boolean;
  createdAt: string;
  updatedAt: string;
  lastSeenAt: string;
  online: boolean;
  videoCount: number;
  serverStorageUsedBytes: number;
  storage: {
    totalBytes: number;
    usedBytes: number;
    availableBytes: number;
    source: 'browser_quota' | 'android_internal' | 'android_external' | 'unknown';
  };
  linkedDevices: LinkedDeviceView[];
}

export interface RemoteVideoItem {
  videoId: string;
  vehicleId: string;
  title: string;
  originalFileName: string;
  mimeType: string;
  extension: string;
  sizeBytes: number;
  durationSec: number;
  sha256: string;
  syncStatus: 'uploading' | 'ready' | 'pending_car' | 'synced_car' | 'delete_pending';
  carSyncedAt: string | null;
  deleteRequestedAt: string | null;
  createdAt: string;
  updatedAt: string;
  streamUrl: string;
}

export interface PendingPairingPrompt {
  requestId: string;
  phoneLabel: string;
  userAgentSummary: string;
  createdAt: string;
  expiresAt: string;
}

export interface AuditLogItem {
  id: string;
  action: string;
  actorRole: string;
  detail: string;
  ip: string;
  timestamp: string;
}

export interface UploadProgressState {
  active: boolean;
  uploadId: string | null;
  fileName: string;
  uploadedBytes: number;
  totalBytes: number;
  pct: number;
  etaSec: number;
  error: string | null;
}

const STORAGE_VEHICLE_CRED_KEY = 'driveos_vehicle_device_creds_v1';

interface PersistedVehicleCreds {
  username: string;
  password: string;
  deviceFingerprint: string;
  vehicleId: string;
  createdAt: string;
}

function readPersistedCreds(): PersistedVehicleCreds | null {
  try {
    const raw = localStorage.getItem(STORAGE_VEHICLE_CRED_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedVehicleCreds>;
    if (parsed.username && parsed.password && parsed.vehicleId && parsed.deviceFingerprint) {
      return parsed as PersistedVehicleCreds;
    }
  } catch {
    // ignore corrupt storage
  }
  return null;
}

function writePersistedCreds(creds: PersistedVehicleCreds): void {
  try {
    localStorage.setItem(STORAGE_VEHICLE_CRED_KEY, JSON.stringify(creds));
  } catch {
    // ignore quota error
  }
}

function generateDeviceFingerprint(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function apiJson<T>(url: string, init: RequestInit = {}): Promise<{ ok: boolean; status: number; data: T }> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'DRIVE-OS',
    ...(init.headers as Record<string, string> | undefined),
  };
  if (init.body && typeof init.body === 'string' && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  const resp = await fetch(url, {
    ...init,
    credentials: 'include',
    headers,
  });
  let data: unknown = {};
  try {
    data = await resp.json();
  } catch {
    data = {};
  }
  return { ok: resp.ok, status: resp.status, data: data as T };
}

export interface UseVehicleAccountResult {
  role: 'vehicle' | 'phone' | null;
  currentDeviceId: string | null;
  vehicle: VehicleAccountPublic | null;
  pendingApprovals: PendingPairingPrompt[];
  videos: RemoteVideoItem[];
  videosTotal: number;
  videosHasMore: boolean;
  localVideos: LocalVideoMeta[];
  deviceStorage: DeviceStorageEstimate;
  auditLogs: AuditLogItem[];
  isLoading: boolean;
  syncingVideoIds: string[];
  uploadState: UploadProgressState;
  error: string | null;
  ensureVehicleAccount: () => Promise<boolean>;
  refreshSession: () => Promise<boolean>;
  refreshVideos: (opts?: { q?: string; append?: boolean; offset?: number }) => Promise<void>;
  refreshLocalVideos: () => Promise<void>;
  refreshAuditLogs: () => Promise<void>;
  generatePairingCode: () => Promise<{
    username: string;
    pairingCode: string;
    expiresAt: string;
    ttlSeconds: number;
    qrPath: string;
  } | null>;
  requestPhonePairing: (params: {
    username: string;
    pairingCode: string;
    phoneLabel: string;
  }) => Promise<{ status: 'paired' | 'pending_approval' | 'error'; requestId?: string; pollSecret?: string; message?: string }>;
  pollPairingApproval: (requestId: string, pollSecret: string) => Promise<'pending' | 'paired' | 'rejected' | 'expired'>;
  resolvePairingRequest: (requestId: string, approve: boolean) => Promise<boolean>;
  revokeDevice: (deviceId: string) => Promise<boolean>;
  logoutAll: (keepCurrentVehicle?: boolean) => Promise<boolean>;
  logout: () => Promise<void>;
  updateVehicleSettings: (patch: { displayName?: string; requireCarApproval?: boolean }) => Promise<boolean>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<{ ok: boolean; error?: string }>;
  uploadVideoFile: (file: File, customTitle?: string) => Promise<{ ok: boolean; message?: string; carOnline?: boolean }>;
  cancelUpload: () => Promise<void>;
  renameVideo: (videoId: string, title: string) => Promise<boolean>;
  deleteVideo: (videoId: string) => Promise<{ ok: boolean; status?: string; message?: string }>;
  bulkDeleteVideos: (videoIds: string[]) => Promise<{ ok: boolean; message?: string }>;
  syncVideoToLocal: (video: RemoteVideoItem) => Promise<boolean>;
  removeLocalVideoOnly: (videoId: string) => Promise<void>;
}

export function useVehicleAccount(): UseVehicleAccountResult {
  const [role, setRole] = useState<'vehicle' | 'phone' | null>(null);
  const [currentDeviceId, setCurrentDeviceId] = useState<string | null>(null);
  const [vehicle, setVehicle] = useState<VehicleAccountPublic | null>(null);
  const [pendingApprovals, setPendingApprovals] = useState<PendingPairingPrompt[]>([]);
  const [videos, setVideos] = useState<RemoteVideoItem[]>([]);
  const [videosTotal, setVideosTotal] = useState(0);
  const [videosHasMore, setVideosHasMore] = useState(false);
  const [localVideos, setLocalVideos] = useState<LocalVideoMeta[]>([]);
  const [deviceStorage, setDeviceStorage] = useState<DeviceStorageEstimate>({
    totalBytes: 0,
    usedBytes: 0,
    availableBytes: 0,
    source: 'unknown',
    externalPathsAvailable: [],
  });
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [syncingVideoIds, setSyncingVideoIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [uploadState, setUploadState] = useState<UploadProgressState>({
    active: false,
    uploadId: null,
    fileName: '',
    uploadedBytes: 0,
    totalBytes: 0,
    pct: 0,
    etaSec: 0,
    error: null,
  });

  const uploadAbortRef = useRef<AbortController | null>(null);
  const activeUploadIdRef = useRef<string | null>(null);
  const syncedSetRef = useRef<Set<string>>(new Set());
  const roleRef = useRef<'vehicle' | 'phone' | null>(null);
  const vehicleIdRef = useRef<string | null>(null);
  roleRef.current = role;
  vehicleIdRef.current = vehicle?.vehicleId ?? null;

  const refreshLocalVideos = useCallback(async () => {
    const est = await computeRealStorageEstimate();
    setDeviceStorage(est);
    const list = await listLocalVideosMeta(vehicleIdRef.current || undefined);
    setLocalVideos(list);
    syncedSetRef.current = new Set(list.map((v) => v.videoId));
  }, []);

  const refreshSession = useCallback(async (): Promise<boolean> => {
    try {
      const { ok, data } = await apiJson<{
        ok: boolean;
        authenticated?: boolean;
        role?: 'vehicle' | 'phone';
        currentDeviceId?: string;
        vehicle?: VehicleAccountPublic;
        pendingApprovals?: PendingPairingPrompt[];
      }>('/api/vehicle/session-status');
      if (!ok || !data.ok || !data.authenticated || !data.role || !data.currentDeviceId || !data.vehicle) {
        return false;
      }
      setRole(data.role);
      setCurrentDeviceId(data.currentDeviceId);
      setVehicle(data.vehicle);
      setPendingApprovals(data.pendingApprovals || []);
      setError(null);
      return true;
    } catch {
      return false;
    }
  }, []);

  const refreshVideos = useCallback(async (opts?: { q?: string; append?: boolean; offset?: number }) => {
    try {
      const q = opts?.q ? `&q=${encodeURIComponent(opts.q)}` : '';
      const offset = opts?.offset ?? 0;
      const { ok, data } = await apiJson<{
        ok: boolean;
        total: number;
        hasMore: boolean;
        carOnline: boolean;
        lastSeenAt: string;
        items: RemoteVideoItem[];
      }>(`/api/vehicle/videos?limit=30&offset=${offset}${q}`);
      if (!ok || !data.ok) return;
      setVideos((prev) => {
        if (!opts?.append) return data.items;
        const map = new Map<string, RemoteVideoItem>();
        for (const item of prev) map.set(item.videoId, item);
        for (const item of data.items) map.set(item.videoId, item);
        return Array.from(map.values());
      });
      setVideosTotal(data.total);
      setVideosHasMore(data.hasMore);
      setVehicle((prev) =>
        prev ? { ...prev, online: data.carOnline, lastSeenAt: data.lastSeenAt } : prev,
      );
    } catch {
      // Offline gracefully preserves cached/local videos
    }
  }, []);

  const refreshAuditLogs = useCallback(async () => {
    try {
      const { ok, data } = await apiJson<{ ok: boolean; items: AuditLogItem[] }>('/api/vehicle/audit');
      if (ok && data.ok) setAuditLogs(data.items);
    } catch {
      // ignore offline
    }
  }, []);

  const syncVideoToLocal = useCallback(
    async (video: RemoteVideoItem): Promise<boolean> => {
      if (syncedSetRef.current.has(video.videoId)) return true;
      setSyncingVideoIds((prev) => (prev.includes(video.videoId) ? prev : [...prev, video.videoId]));
      try {
        const resp = await fetch(video.streamUrl, { credentials: 'include' });
        if (!resp.ok) return false;
        const blob = await resp.blob();
        if (blob.size !== video.sizeBytes) {
          return false;
        }
        await saveVideoLocally({
          videoId: video.videoId,
          vehicleId: video.vehicleId,
          title: video.title,
          originalFileName: video.originalFileName,
          mimeType: video.mimeType,
          extension: video.extension,
          sizeBytes: video.sizeBytes,
          durationSec: video.durationSec,
          sha256: video.sha256,
          savedAt: new Date().toISOString(),
          lastPositionSec: 0,
          storageLocation: 'internal',
          blob,
        });
        await refreshLocalVideos();
        if (roleRef.current === 'vehicle') {
          await apiJson(`/api/vehicle/videos/${encodeURIComponent(video.videoId)}/ack-synced`, {
            method: 'POST',
          });
        }
        return true;
      } catch {
        return false;
      } finally {
        setSyncingVideoIds((prev) => prev.filter((id) => id !== video.videoId));
      }
    },
    [refreshLocalVideos],
  );

  // Auto-provision ONE unique random vehicle account on first launch (NEVER regenerated on reopen/restart)
  const ensureVehicleAccount = useCallback(async (): Promise<boolean> => {
    setIsLoading(true);
    setError(null);
    try {
      // 1) Check existing live session cookie first
      const hasSession = await refreshSession();
      if (hasSession) {
        await Promise.all([refreshVideos(), refreshLocalVideos()]);
        return true;
      }

      // 2) Re-authenticate using persisted vehicle credentials (never creates duplicate accounts!)
      const creds = readPersistedCreds();
      if (creds) {
        const loginResp = await apiJson<{
          ok: boolean;
          vehicle: VehicleAccountPublic;
          device: { deviceId: string };
          error?: string;
        }>('/api/vehicle/login', {
          method: 'POST',
          body: JSON.stringify({
            username: creds.username,
            password: creds.password,
            deviceLabel: 'شاشة السيارة الرئيسية',
          }),
        });
        if (loginResp.ok && loginResp.data.ok) {
          setRole('vehicle');
          setCurrentDeviceId(loginResp.data.device.deviceId);
          setVehicle(loginResp.data.vehicle);
          await Promise.all([refreshVideos(), refreshLocalVideos()]);
          return true;
        }
      }

      // 3) Truly first run: create one unique random account for this vehicle
      const fp = creds?.deviceFingerprint || generateDeviceFingerprint();
      const provResp = await apiJson<{
        ok: boolean;
        vehicle: VehicleAccountPublic;
        device: { deviceId: string };
        initialCredentials?: { username: string; password: string };
        error?: string;
      }>('/api/vehicle/provision', {
        method: 'POST',
        body: JSON.stringify({
          deviceFingerprint: fp,
          displayName: 'سيارة DRIVE OS',
          deviceLabel: 'شاشة السيارة الرئيسية',
        }),
      });
      if (!provResp.ok || !provResp.data.ok || !provResp.data.initialCredentials) {
        setError(provResp.data.error || 'تعذر إنشاء حساب السيارة الآن.');
        return false;
      }

      writePersistedCreds({
        vehicleId: provResp.data.vehicle.vehicleId,
        username: provResp.data.initialCredentials.username,
        password: provResp.data.initialCredentials.password,
        deviceFingerprint: fp,
        createdAt: provResp.data.vehicle.createdAt,
      });
      setRole('vehicle');
      setCurrentDeviceId(provResp.data.device.deviceId);
      setVehicle(provResp.data.vehicle);
      await Promise.all([refreshVideos(), refreshLocalVideos()]);
      return true;
    } catch {
      setError('لا يوجد اتصال بالخادم حاليًا — الفيديوهات المحفوظة محليًا تظل متاحة دون إنترنت.');
      await refreshLocalVideos();
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [refreshLocalVideos, refreshSession, refreshVideos]);

  // Initial load: check existing session + load local offline videos immediately
  useEffect(() => {
    void refreshLocalVideos();
    void refreshSession().then((ok) => {
      if (ok) void refreshVideos();
    });
  }, [refreshLocalVideos, refreshSession, refreshVideos]);

  // Heartbeat loop for vehicle screens (keeps online status & storage real, fetches queued deletes)
  useEffect(() => {
    if (role !== 'vehicle' || !vehicle?.vehicleId) return;

    const sendBeat = async () => {
      try {
        const est = await computeRealStorageEstimate();
        setDeviceStorage(est);
        const { ok, data } = await apiJson<{ ok: boolean; pendingDeleteVideoIds?: string[] }>(
          '/api/vehicle/heartbeat',
          {
            method: 'POST',
            body: JSON.stringify({
              storage: {
                totalBytes: est.totalBytes,
                usedBytes: est.usedBytes,
                availableBytes: est.availableBytes,
                source: est.source,
              },
              syncedVideoIds: Array.from(syncedSetRef.current),
            }),
          },
        );
        if (ok && Array.isArray(data.pendingDeleteVideoIds) && data.pendingDeleteVideoIds.length > 0) {
          for (const vidId of data.pendingDeleteVideoIds) {
            await deleteLocalVideo(vidId);
            await apiJson(`/api/vehicle/videos/${encodeURIComponent(vidId)}?force=1`, {
              method: 'DELETE',
            });
          }
          await Promise.all([refreshLocalVideos(), refreshVideos()]);
        }
      } catch {
        // Offline silently continues
      }
    };

    void sendBeat();
    const timer = window.setInterval(() => void sendBeat(), 18_000);
    return () => window.clearInterval(timer);
  }, [role, vehicle?.vehicleId, refreshLocalVideos, refreshVideos]);

  // Real-time Server-Sent Events subscription
  useEffect(() => {
    if (!vehicle?.vehicleId || !role) return;

    const es = new EventSource('/api/vehicle/events', { withCredentials: true });
    es.addEventListener('heartbeat', (ev) => {
      try {
        const data = JSON.parse((ev as MessageEvent).data);
        setVehicle((prev) =>
          prev
            ? {
                ...prev,
                online: Boolean(data.online),
                lastSeenAt: data.lastSeenAt || prev.lastSeenAt,
                storage: data.storage || prev.storage,
              }
            : prev,
        );
      } catch {
        // ignore
      }
    });
    es.addEventListener('pairing_request', (ev) => {
      try {
        const reqItem = JSON.parse((ev as MessageEvent).data) as PendingPairingPrompt;
        setPendingApprovals((prev) => [
          reqItem,
          ...prev.filter((p) => p.requestId !== reqItem.requestId),
        ]);
      } catch {
        // ignore
      }
    });
    es.addEventListener('pairing_resolved', () => void refreshSession());
    es.addEventListener('device_linked', () => void refreshSession());
    es.addEventListener('device_revoked', () => void refreshSession());
    es.addEventListener('vehicle_updated', (ev) => {
      try {
        const updated = JSON.parse((ev as MessageEvent).data) as VehicleAccountPublic;
        setVehicle(updated);
      } catch {
        void refreshSession();
      }
    });
    es.addEventListener('video_added', (ev) => {
      try {
        const payload = JSON.parse((ev as MessageEvent).data) as { video: RemoteVideoItem };
        if (payload.video) {
          setVideos((prev) => [
            payload.video,
            ...prev.filter((v) => v.videoId !== payload.video.videoId),
          ]);
          if (roleRef.current === 'vehicle') {
            void syncVideoToLocal(payload.video);
          }
        }
      } catch {
        void refreshVideos();
      }
    });
    es.addEventListener('video_updated', (ev) => {
      try {
        const payload = JSON.parse((ev as MessageEvent).data) as { video: RemoteVideoItem };
        if (payload.video) {
          setVideos((prev) =>
            prev.map((v) => (v.videoId === payload.video.videoId ? payload.video : v)),
          );
          if (roleRef.current === 'vehicle') {
            if (payload.video.syncStatus === 'delete_pending') {
              void deleteLocalVideo(payload.video.videoId)
                .then(() =>
                  apiJson(`/api/vehicle/videos/${encodeURIComponent(payload.video.videoId)}?force=1`, {
                    method: 'DELETE',
                  }),
                )
                .then(() => Promise.all([refreshLocalVideos(), refreshVideos()]));
            } else {
              void renameLocalVideo(payload.video.videoId, payload.video.title).then(() =>
                refreshLocalVideos(),
              );
            }
          }
        }
      } catch {
        void refreshVideos();
      }
    });
    es.addEventListener('video_deleted', (ev) => {
      try {
        const payload = JSON.parse((ev as MessageEvent).data) as { videoId: string };
        setVideos((prev) => prev.filter((v) => v.videoId !== payload.videoId));
        if (roleRef.current === 'vehicle' && payload.videoId) {
          void deleteLocalVideo(payload.videoId).then(() => refreshLocalVideos());
        }
      } catch {
        void refreshVideos();
      }
    });

    return () => es.close();
  }, [vehicle?.vehicleId, role, refreshLocalVideos, refreshSession, refreshVideos, syncVideoToLocal]);

  const generatePairingCode = useCallback(async () => {
    const { ok, data } = await apiJson<{
      ok: boolean;
      username: string;
      pairingCode: string;
      expiresAt: string;
      ttlSeconds: number;
      qrPath: string;
      error?: string;
    }>('/api/vehicle/pairing/code', { method: 'POST' });
    if (!ok || !data.ok) {
      setError(data.error || 'تعذر إنشاء رمز الربط.');
      return null;
    }
    return data;
  }, []);

  const requestPhonePairing = useCallback(
    async (params: { username: string; pairingCode: string; phoneLabel: string }) => {
      const { ok, data } = await apiJson<{
        ok: boolean;
        status?: 'paired' | 'pending_approval';
        requestId?: string;
        pollSecret?: string;
        vehicle?: VehicleAccountPublic;
        device?: { deviceId: string };
        message?: string;
        error?: string;
      }>('/api/vehicle/pairing/request', {
        method: 'POST',
        body: JSON.stringify(params),
      });
      if (!ok || !data.ok) {
        return { status: 'error' as const, message: data.error || 'فشل ربط الجوال.' };
      }
      if (data.status === 'paired' && data.vehicle) {
        setRole('phone');
        setVehicle(data.vehicle);
        setCurrentDeviceId(data.device?.deviceId ?? null);
        await refreshVideos();
        return { status: 'paired' as const, message: 'تم ربط الجوال بالسيارة بنجاح.' };
      }
      return {
        status: 'pending_approval' as const,
        requestId: data.requestId,
        pollSecret: data.pollSecret,
        message: data.message,
      };
    },
    [refreshVideos],
  );

  const pollPairingApproval = useCallback(
    async (requestId: string, pollSecret: string): Promise<'pending' | 'paired' | 'rejected' | 'expired'> => {
      const { ok, data } = await apiJson<{
        ok: boolean;
        status?: 'pending' | 'paired' | 'rejected' | 'expired';
        vehicle?: VehicleAccountPublic;
      }>(`/api/vehicle/pairing/status/${encodeURIComponent(requestId)}`, {
        headers: { 'X-Poll-Secret': pollSecret },
      });
      if (!ok || !data.ok) return 'expired';
      if (data.status === 'paired' && data.vehicle) {
        setRole('phone');
        setVehicle(data.vehicle);
        await refreshSession();
        await refreshVideos();
        return 'paired';
      }
      return data.status || 'pending';
    },
    [refreshSession, refreshVideos],
  );

  const resolvePairingRequest = useCallback(
    async (requestId: string, approve: boolean): Promise<boolean> => {
      const { ok, data } = await apiJson<{ ok: boolean; vehicle?: VehicleAccountPublic }>(
        '/api/vehicle/pairing/resolve',
        {
          method: 'POST',
          body: JSON.stringify({ requestId, approve }),
        },
      );
      if (ok) {
        setPendingApprovals((prev) => prev.filter((p) => p.requestId !== requestId));
        if (data.vehicle) setVehicle(data.vehicle);
      }
      return ok;
    },
    [],
  );

  const revokeDevice = useCallback(async (deviceId: string): Promise<boolean> => {
    const { ok, data } = await apiJson<{ ok: boolean; vehicle?: VehicleAccountPublic }>(
      `/api/vehicle/devices/${encodeURIComponent(deviceId)}`,
      { method: 'DELETE' },
    );
    if (ok && data.vehicle) setVehicle(data.vehicle);
    return ok;
  }, []);

  const logoutAll = useCallback(async (keepCurrentVehicle = false): Promise<boolean> => {
    const { ok, data } = await apiJson<{ ok: boolean; vehicle?: VehicleAccountPublic }>(
      '/api/vehicle/logout-all',
      {
        method: 'POST',
        body: JSON.stringify({ keepCurrentVehicleSession: keepCurrentVehicle }),
      },
    );
    if (!ok) return false;
    if (!keepCurrentVehicle) {
      setRole(null);
      setVehicle(null);
      setCurrentDeviceId(null);
      setVideos([]);
    } else if (data.vehicle) {
      setVehicle(data.vehicle);
    }
    return true;
  }, []);

  const logout = useCallback(async () => {
    await apiJson('/api/vehicle/logout', { method: 'POST' });
    setRole(null);
    setVehicle(null);
    setCurrentDeviceId(null);
    setVideos([]);
  }, []);

  const updateVehicleSettings = useCallback(
    async (patch: { displayName?: string; requireCarApproval?: boolean }) => {
      const { ok, data } = await apiJson<{ ok: boolean; vehicle?: VehicleAccountPublic }>(
        '/api/vehicle/settings',
        { method: 'PATCH', body: JSON.stringify(patch) },
      );
      if (ok && data.vehicle) setVehicle(data.vehicle);
      return ok;
    },
    [],
  );

  const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    const { ok, data } = await apiJson<{ ok: boolean; error?: string }>(
      '/api/vehicle/change-password',
      { method: 'POST', body: JSON.stringify({ currentPassword, newPassword }) },
    );
    if (ok) {
      const creds = readPersistedCreds();
      if (creds) {
        writePersistedCreds({ ...creds, password: newPassword });
      }
      return { ok: true };
    }
    return { ok: false, error: data.error || 'تعذر تغيير كلمة المرور.' };
  }, []);

  const uploadVideoFile = useCallback(
    async (file: File, customTitle?: string) => {
      if (uploadState.active) {
        return { ok: false, message: 'هناك عملية رفع جارية بالفعل.' };
      }

      const abort = new AbortController();
      uploadAbortRef.current = abort;
      const startedAt = Date.now();
      setUploadState({
        active: true,
        uploadId: null,
        fileName: file.name,
        uploadedBytes: 0,
        totalBytes: file.size,
        pct: 0,
        etaSec: 0,
        error: null,
      });

      try {
        const durationSec = await probeVideoDurationSec(file);
        const initResp = await apiJson<{
          ok: boolean;
          uploadId: string;
          chunkSizeBytes: number;
          totalChunks: number;
          error?: string;
        }>('/api/vehicle/videos/upload/init', {
          method: 'POST',
          signal: abort.signal,
          body: JSON.stringify({
            title: customTitle || file.name.replace(/\.[a-z0-9]{2,5}$/i, ''),
            originalFileName: file.name,
            mimeType: file.type || 'video/mp4',
            totalSizeBytes: file.size,
            durationSec,
          }),
        });
        if (!initResp.ok || !initResp.data.ok) {
          throw new Error(initResp.data.error || 'تعذر بدء رفع الفيديو.');
        }

        const { uploadId, chunkSizeBytes, totalChunks } = initResp.data;
        activeUploadIdRef.current = uploadId;
        setUploadState((prev) => ({ ...prev, uploadId }));

        let uploadedBytes = 0;
        for (let i = 0; i < totalChunks; i++) {
          if (abort.signal.aborted) throw new Error('تم إلغاء عملية الرفع.');
          const start = i * chunkSizeBytes;
          const end = Math.min(file.size, start + chunkSizeBytes);
          const chunk = file.slice(start, end);

          const chunkResp = await fetch(
            `/api/vehicle/videos/upload/${encodeURIComponent(uploadId)}/chunk?index=${i}`,
            {
              method: 'PUT',
              credentials: 'include',
              signal: abort.signal,
              headers: {
                'Content-Type': 'application/octet-stream',
                'X-Requested-With': 'DRIVE-OS',
              },
              body: chunk,
            },
          );
          if (!chunkResp.ok) {
            let errMsg = 'فشل رفع جزء من الفيديو.';
            try {
              const ej = (await chunkResp.json()) as { error?: string };
              if (ej.error) errMsg = ej.error;
            } catch {
              // ignore
            }
            throw new Error(errMsg);
          }

          uploadedBytes = end;
          const elapsedSec = Math.max(0.2, (Date.now() - startedAt) / 1000);
          const speedBps = uploadedBytes / elapsedSec;
          const remainingBytes = Math.max(0, file.size - uploadedBytes);
          setUploadState({
            active: true,
            uploadId,
            fileName: file.name,
            uploadedBytes,
            totalBytes: file.size,
            pct: Math.min(99, Math.round((uploadedBytes / file.size) * 100)),
            etaSec: speedBps > 0 ? remainingBytes / speedBps : 0,
            error: null,
          });
        }

        const completeResp = await apiJson<{
          ok: boolean;
          carOnline?: boolean;
          video?: RemoteVideoItem;
          message?: string;
          error?: string;
        }>(`/api/vehicle/videos/upload/${encodeURIComponent(uploadId)}/complete`, {
          method: 'POST',
          signal: abort.signal,
        });
        if (!completeResp.ok || !completeResp.data.ok || !completeResp.data.video) {
          throw new Error(completeResp.data.error || 'فشل التحقق من اكتمال الملف.');
        }

        // If uploaded directly from the car screen, store the Blob offline right away too!
        if (roleRef.current === 'vehicle') {
          await saveVideoLocally({
            videoId: completeResp.data.video.videoId,
            vehicleId: completeResp.data.video.vehicleId,
            title: completeResp.data.video.title,
            originalFileName: completeResp.data.video.originalFileName,
            mimeType: completeResp.data.video.mimeType,
            extension: completeResp.data.video.extension,
            sizeBytes: completeResp.data.video.sizeBytes,
            durationSec: completeResp.data.video.durationSec,
            sha256: completeResp.data.video.sha256,
            savedAt: new Date().toISOString(),
            lastPositionSec: 0,
            storageLocation: 'internal',
            blob: file,
          });
          await refreshLocalVideos();
        }

        setVideos((prev) => [
          completeResp.data.video!,
          ...prev.filter((v) => v.videoId !== completeResp.data.video!.videoId),
        ]);
        activeUploadIdRef.current = null;
        setUploadState({
          active: false,
          uploadId: null,
          fileName: '',
          uploadedBytes: 0,
          totalBytes: 0,
          pct: 100,
          etaSec: 0,
          error: null,
        });
        return {
          ok: true,
          carOnline: completeResp.data.carOnline,
          message: completeResp.data.message,
        };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'تعذر رفع الفيديو.';
        activeUploadIdRef.current = null;
        setUploadState((prev) => ({
          ...prev,
          active: false,
          error: msg,
        }));
        return { ok: false, message: msg };
      } finally {
        uploadAbortRef.current = null;
      }
    },
    [refreshLocalVideos, uploadState.active],
  );

  const cancelUpload = useCallback(async () => {
    uploadAbortRef.current?.abort();
    const id = activeUploadIdRef.current;
    activeUploadIdRef.current = null;
    if (id) {
      await apiJson(`/api/vehicle/videos/upload/${encodeURIComponent(id)}`, { method: 'DELETE' });
    }
    setUploadState({
      active: false,
      uploadId: null,
      fileName: '',
      uploadedBytes: 0,
      totalBytes: 0,
      pct: 0,
      etaSec: 0,
      error: null,
    });
  }, []);

  const renameVideo = useCallback(async (videoId: string, title: string): Promise<boolean> => {
    const { ok, data } = await apiJson<{ ok: boolean; video?: RemoteVideoItem }>(
      `/api/vehicle/videos/${encodeURIComponent(videoId)}`,
      { method: 'PATCH', body: JSON.stringify({ title }) },
    );
    if (ok && data.video) {
      setVideos((prev) => prev.map((v) => (v.videoId === videoId ? data.video! : v)));
      await renameLocalVideo(videoId, data.video.title);
      await refreshLocalVideos();
      return true;
    }
    return false;
  }, [refreshLocalVideos]);

  const deleteVideo = useCallback(
    async (videoId: string) => {
      const { ok, data } = await apiJson<{
        ok: boolean;
        status?: string;
        message?: string;
        error?: string;
      }>(`/api/vehicle/videos/${encodeURIComponent(videoId)}`, { method: 'DELETE' });
      if (!ok) return { ok: false, message: data.error || 'تعذر حذف الفيديو.' };
      if (data.status === 'deleted') {
        setVideos((prev) => prev.filter((v) => v.videoId !== videoId));
        await deleteLocalVideo(videoId);
        await refreshLocalVideos();
      } else {
        await refreshVideos();
      }
      return { ok: true, status: data.status, message: data.message };
    },
    [refreshLocalVideos, refreshVideos],
  );

  const bulkDeleteVideos = useCallback(
    async (videoIds: string[]) => {
      const { ok, data } = await apiJson<{
        ok: boolean;
        deleted?: string[];
        pending?: string[];
        message?: string;
        error?: string;
      }>('/api/vehicle/videos/bulk-delete', {
        method: 'POST',
        body: JSON.stringify({ videoIds }),
      });
      if (!ok) return { ok: false, message: data.error || 'فشل الحذف الجماعي.' };
      if (Array.isArray(data.deleted)) {
        for (const id of data.deleted) await deleteLocalVideo(id);
        await refreshLocalVideos();
      }
      await refreshVideos();
      return { ok: true, message: data.message };
    },
    [refreshLocalVideos, refreshVideos],
  );

  const removeLocalVideoOnly = useCallback(
    async (videoId: string) => {
      await deleteLocalVideo(videoId);
      await refreshLocalVideos();
    },
    [refreshLocalVideos],
  );

  return {
    role,
    currentDeviceId,
    vehicle,
    pendingApprovals,
    videos,
    videosTotal,
    videosHasMore,
    localVideos,
    deviceStorage,
    auditLogs,
    isLoading,
    syncingVideoIds,
    uploadState,
    error,
    ensureVehicleAccount,
    refreshSession,
    refreshVideos,
    refreshLocalVideos,
    refreshAuditLogs,
    generatePairingCode,
    requestPhonePairing,
    pollPairingApproval,
    resolvePairingRequest,
    revokeDevice,
    logoutAll,
    logout,
    updateVehicleSettings,
    changePassword,
    uploadVideoFile,
    cancelUpload,
    renameVideo,
    deleteVideo,
    bulkDeleteVideos,
    syncVideoToLocal,
    removeLocalVideoOnly,
  };
}
