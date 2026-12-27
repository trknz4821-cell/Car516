import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

export const PRIVATE_DATA_DIR = path.join(ROOT_DIR, 'private');
export const DB_FILE_PATH = path.join(PRIVATE_DATA_DIR, 'driveos-db.json');
export const BACKUPS_DIR = path.join(PRIVATE_DATA_DIR, 'backups');
export const LATEST_BACKUP_PATH = path.join(BACKUPS_DIR, 'driveos-db.latest.json');
export const VIDEOS_BASE_DIR = path.join(PRIVATE_DATA_DIR, 'vehicle-videos');
export const TEMP_UPLOADS_DIR = path.join(PRIVATE_DATA_DIR, 'tmp-uploads');
const MAX_ROLLING_BACKUPS = 5;

export const MAX_VIDEO_FILE_BYTES = 2 * 1024 * 1024 * 1024; // 2 GB per upload (bounded by real disk)
export const CHUNK_SIZE_BYTES = 1024 * 1024; // 1 MB chunk for resilient resumable uploads
export const PAIRING_CODE_TTL_MS = 5 * 60 * 1000; // 5 minutes
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
export const VEHICLE_ONLINE_WINDOW_MS = 45 * 1000; // 45 seconds since last heartbeat

export type VideoSyncStatus = 'uploading' | 'ready' | 'pending_car' | 'synced_car' | 'delete_pending';
export type DeviceRole = 'vehicle' | 'phone';

export interface VehicleAccountRecord {
  vehicleId: string;
  username: string;
  deviceFingerprintHash: string;
  passwordHash: string; // scrypt:N:r:p:saltHex:hashHex
  displayName: string;
  requireCarApproval: boolean;
  createdAt: string;
  updatedAt: string;
  lastSeenAt: string;
  reportedStorageTotalBytes: number;
  reportedStorageUsedBytes: number;
  reportedStorageAvailableBytes: number;
  reportedStorageSource: 'browser_quota' | 'android_internal' | 'android_external' | 'unknown';
  syncedVideoIds: string[];
  failedLoginAttempts: number;
  lockedUntilMs: number;
}

export interface LinkedDeviceRecord {
  deviceId: string;
  vehicleId: string;
  role: DeviceRole;
  label: string;
  userAgentSummary: string;
  createdAt: string;
  lastSeenAt: string;
  revokedAt: string | null;
}

export interface SessionRecord {
  tokenHash: string; // SHA-256 of raw bearer/cookie token
  vehicleId: string;
  deviceId: string;
  role: DeviceRole;
  createdAt: string;
  expiresAtMs: number;
  revokedAt: string | null;
}

export interface PairingCodeRecord {
  codeHash: string; // SHA-256 of uppercase pairing code
  vehicleId: string;
  createdAtMs: number;
  expiresAtMs: number;
  consumedAtMs: number | null;
}

export interface PendingPairingApproval {
  requestId: string;
  vehicleId: string;
  phoneLabel: string;
  userAgentSummary: string;
  createdAtMs: number;
  expiresAtMs: number;
  status: 'pending' | 'approved' | 'rejected' | 'expired';
  resolvedSessionTokenTemp?: string | null;
}

export interface VideoRecord {
  videoId: string;
  vehicleId: string;
  title: string;
  originalFileName: string;
  mimeType: string;
  extension: string;
  sizeBytes: number;
  durationSec: number;
  sha256: string;
  storageKey: string; // relative filename ONLY inside VIDEOS_BASE_DIR/<vehicleId>/
  syncStatus: VideoSyncStatus;
  carSyncedAt: string | null;
  deleteRequestedAt: string | null;
  createdAt: string;
  updatedAt: string;
  uploadedByDeviceId: string;
}

export interface UploadSessionRecord {
  uploadId: string;
  vehicleId: string;
  deviceId: string;
  title: string;
  originalFileName: string;
  claimedMimeType: string;
  totalSizeBytes: number;
  durationSec: number;
  expectedSha256: string | null;
  receivedBytes: number;
  receivedChunkIndexes: number[];
  detectedMimeType: string | null;
  detectedExtension: string | null;
  createdAtMs: number;
  expiresAtMs: number;
  completedVideoId: string | null;
}

export interface AuditLogEntry {
  id: string;
  vehicleId: string;
  actorDeviceId: string | null;
  actorRole: DeviceRole | 'anonymous' | 'system';
  action:
    | 'vehicle_created'
    | 'vehicle_login'
    | 'login_failed'
    | 'password_changed'
    | 'pairing_code_created'
    | 'pairing_requested'
    | 'pairing_approved'
    | 'pairing_rejected'
    | 'pairing_completed'
    | 'device_revoked'
    | 'sessions_revoked_all'
    | 'video_upload_started'
    | 'video_upload_completed'
    | 'video_upload_rejected'
    | 'video_renamed'
    | 'video_deleted'
    | 'video_bulk_deleted'
    | 'video_stream_denied';
  detail: string;
  ip: string;
  timestamp: string;
}

export interface DriveOsDatabase {
  schemaVersion: number;
  vehicles: Record<string, VehicleAccountRecord>;
  usernameIndex: Record<string, string>; // lowercase username -> vehicleId
  devices: Record<string, LinkedDeviceRecord>;
  sessions: Record<string, SessionRecord>; // tokenHash -> SessionRecord
  pairingCodes: Record<string, PairingCodeRecord>; // codeHash -> PairingCodeRecord
  pendingApprovals: Record<string, PendingPairingApproval>;
  videos: Record<string, VideoRecord>;
  uploads: Record<string, UploadSessionRecord>;
  auditLogs: AuditLogEntry[];
}

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const SCRYPT_KEYLEN = 64;

function ensureDirectories() {
  fs.mkdirSync(PRIVATE_DATA_DIR, { recursive: true });
  fs.mkdirSync(BACKUPS_DIR, { recursive: true });
  fs.mkdirSync(VIDEOS_BASE_DIR, { recursive: true });
  fs.mkdirSync(TEMP_UPLOADS_DIR, { recursive: true });
}

export function sha256Hex(value: string | Buffer): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, SCRYPT_KEYLEN, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
  });
  return `scrypt:${SCRYPT_N}:${SCRYPT_R}:${SCRYPT_P}:${salt}:${derived.toString('hex')}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!password || !storedHash) return false;
  const parts = storedHash.split(':');
  if (parts.length !== 6 || parts[0] !== 'scrypt') return false;
  const N = Number(parts[1]);
  const r = Number(parts[2]);
  const p = Number(parts[3]);
  const salt = parts[4];
  const expectedHex = parts[5];
  if (!Number.isFinite(N) || !Number.isFinite(r) || !Number.isFinite(p) || !salt || !expectedHex) {
    return false;
  }
  try {
    const derived = crypto.scryptSync(password, salt, expectedHex.length / 2, { N, r, p });
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function generateRandomToken(byteLength = 32): string {
  return crypto.randomBytes(byteLength).toString('base64url');
}

export function generateVehicleId(): string {
  return `veh_${crypto.randomBytes(12).toString('hex')}`;
}

export function generateRandomUsername(): string {
  // Non-sequential, unpredictable human-friendly vehicle handle (e.g., DRV-7K9M-2X4P)
  const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  const pick = (len: number) =>
    Array.from(crypto.randomBytes(len))
      .map((b) => alphabet[b % alphabet.length])
      .join('');
  return `DRV-${pick(4)}-${pick(4)}`;
}

export function generateStrongPassword(): string {
  return crypto.randomBytes(18).toString('base64url');
}

export function generatePairingCode(): string {
  // 8-character unambiguous uppercase code (40 bits entropy + 5-min TTL + rate limiting)
  const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  const bytes = crypto.randomBytes(8);
  const raw = Array.from(bytes)
    .map((b) => alphabet[b % alphabet.length])
    .join('');
  return `${raw.slice(0, 4)}-${raw.slice(4, 8)}`;
}

export function normalizePairingCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function normalizeUsername(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9\-_]/g, '');
}

export function summarizeUserAgent(uaRaw: string | undefined): string {
  const ua = (uaRaw || '').slice(0, 220);
  if (!ua) return 'جهاز غير معروف';
  let os = 'جهاز';
  if (/iPhone/i.test(ua)) os = 'iPhone';
  else if (/iPad/i.test(ua)) os = 'iPad';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Macintosh/i.test(ua)) os = 'Mac';
  else if (/Linux/i.test(ua)) os = 'Linux';

  let browser = 'متصفح';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) browser = 'Chrome';
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = 'Safari';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';
  return `${os} · ${browser}`;
}

export function sanitizeDisplayText(raw: unknown, maxLen: number, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  return raw
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen);
}

/**
 * Validates REAL binary container magic bytes (never trusts file extension or client MIME alone).
 * Blocks HTML, SVG, JS, ELF, PE/EXE, ZIP/APK, PHP, and unknown payloads.
 */
export function detectVideoContainerFromMagicBytes(
  header: Buffer,
): { mimeType: string; extension: string } | null {
  if (header.length < 12) return null;

  // Reject obvious dangerous text/script/executable signatures immediately
  const asciiStart = header.subarray(0, 64).toString('latin1').trimStart().toLowerCase();
  if (
    asciiStart.startsWith('<!doctype') ||
    asciiStart.startsWith('<html') ||
    asciiStart.startsWith('<svg') ||
    asciiStart.startsWith('<script') ||
    asciiStart.startsWith('<?php') ||
    asciiStart.startsWith('#!')
  ) {
    return null;
  }
  if (header[0] === 0x4d && header[1] === 0x5a) return null; // PE/EXE
  if (header[0] === 0x7f && header[1] === 0x45 && header[2] === 0x4c && header[3] === 0x46) {
    return null; // ELF
  }
  if (header[0] === 0x50 && header[1] === 0x4b && header[2] === 0x03 && header[3] === 0x04) {
    return null; // ZIP / APK / JAR
  }

  // ISO BMFF family (MP4, M4V, MOV, 3GP): bytes 4..7 == 'ftyp'
  const boxType = header.subarray(4, 8).toString('ascii');
  if (boxType === 'ftyp') {
    const brand = header.subarray(8, 12).toString('ascii').toLowerCase();
    if (brand.startsWith('qt')) {
      return { mimeType: 'video/quicktime', extension: 'mov' };
    }
    if (brand.startsWith('3gp') || brand.startsWith('3g2')) {
      return { mimeType: 'video/3gpp', extension: '3gp' };
    }
    if (brand.startsWith('m4v')) {
      return { mimeType: 'video/x-m4v', extension: 'm4v' };
    }
    // Standard MP4 brands (isom, iso2, mp41, mp42, avc1, dash, etc.)
    return { mimeType: 'video/mp4', extension: 'mp4' };
  }

  // WebM / Matroska (MKV): EBML signature 1A 45 DF A3
  if (header[0] === 0x1a && header[1] === 0x45 && header[2] === 0xdf && header[3] === 0xa3) {
    const probeText = header.subarray(0, Math.min(header.length, 64)).toString('latin1').toLowerCase();
    if (probeText.includes('webm')) {
      return { mimeType: 'video/webm', extension: 'webm' };
    }
    return { mimeType: 'video/x-matroska', extension: 'mkv' };
  }

  // AVI: 'RIFF' .... 'AVI '
  if (
    header.subarray(0, 4).toString('ascii') === 'RIFF' &&
    header.subarray(8, 12).toString('ascii') === 'AVI '
  ) {
    return { mimeType: 'video/x-msvideo', extension: 'avi' };
  }

  // MPEG-TS sync byte 0x47 check across 188-byte packet stride (if enough bytes)
  if (header.length >= 377 && header[0] === 0x47 && header[188] === 0x47 && header[376] === 0x47) {
    return { mimeType: 'video/mp2t', extension: 'ts' };
  }

  return null;
}

/**
 * Path traversal confinement helper: verifies resolved file path remains strictly inside baseDir.
 */
export function resolveConfinedPath(baseDir: string, ...segments: string[]): string | null {
  for (const seg of segments) {
    if (!seg || seg.includes('\0') || seg.includes('..') || path.isAbsolute(seg)) {
      return null;
    }
  }
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(resolvedBase, ...segments);
  if (!resolvedTarget.startsWith(resolvedBase + path.sep)) {
    return null;
  }
  return resolvedTarget;
}

export function getVehicleVideosDir(vehicleId: string): string | null {
  if (!/^veh_[a-f0-9]{16,32}$/.test(vehicleId)) return null;
  return resolveConfinedPath(VIDEOS_BASE_DIR, vehicleId);
}

export function getVideoFilePath(vehicleId: string, storageKey: string): string | null {
  if (!/^veh_[a-f0-9]{16,32}$/.test(vehicleId)) return null;
  if (!/^vid_[a-f0-9]{16,32}\.[a-z0-9]{2,5}$/.test(storageKey)) return null;
  return resolveConfinedPath(VIDEOS_BASE_DIR, vehicleId, storageKey);
}

export function getTempUploadFilePath(uploadId: string): string | null {
  if (!/^upl_[a-f0-9]{16,32}$/.test(uploadId)) return null;
  return resolveConfinedPath(TEMP_UPLOADS_DIR, `${uploadId}.part`);
}

export function isVehicleOnline(vehicle: VehicleAccountRecord, nowMs = Date.now()): boolean {
  const seen = Date.parse(vehicle.lastSeenAt);
  if (!Number.isFinite(seen)) return false;
  return nowMs - seen <= VEHICLE_ONLINE_WINDOW_MS;
}

export function createEmptyDb(): DriveOsDatabase {
  return {
    schemaVersion: 1,
    vehicles: {},
    usernameIndex: {},
    devices: {},
    sessions: {},
    pairingCodes: {},
    pendingApprovals: {},
    videos: {},
    uploads: {},
    auditLogs: [],
  };
}

export function normalizeDatabaseObject(parsed: unknown): DriveOsDatabase | null {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
  const p = parsed as Partial<DriveOsDatabase>;
  return {
    ...createEmptyDb(),
    ...p,
    schemaVersion: typeof p.schemaVersion === 'number' && p.schemaVersion >= 1 ? p.schemaVersion : 1,
    vehicles: p.vehicles && typeof p.vehicles === 'object' ? p.vehicles : {},
    usernameIndex: p.usernameIndex && typeof p.usernameIndex === 'object' ? p.usernameIndex : {},
    devices: p.devices && typeof p.devices === 'object' ? p.devices : {},
    sessions: p.sessions && typeof p.sessions === 'object' ? p.sessions : {},
    pairingCodes: p.pairingCodes && typeof p.pairingCodes === 'object' ? p.pairingCodes : {},
    pendingApprovals:
      p.pendingApprovals && typeof p.pendingApprovals === 'object' ? p.pendingApprovals : {},
    videos: p.videos && typeof p.videos === 'object' ? p.videos : {},
    uploads: p.uploads && typeof p.uploads === 'object' ? p.uploads : {},
    auditLogs: Array.isArray(p.auditLogs) ? p.auditLogs : [],
  };
}

export function loadDatabaseWithBackupRecovery(
  dbPath: string,
  backupDir: string,
): { db: DriveOsDatabase; recoveredFromBackup: boolean; corruptPreservedPath: string | null } {
  const latestBackupPath = path.join(backupDir, 'driveos-db.latest.json');
  let corruptPreservedPath: string | null = null;

  if (fs.existsSync(dbPath)) {
    try {
      const raw = fs.readFileSync(dbPath, 'utf8');
      const normalized = normalizeDatabaseObject(JSON.parse(raw));
      if (normalized) {
        return { db: normalized, recoveredFromBackup: false, corruptPreservedPath: null };
      }
      throw new Error('Database JSON root is not a valid object');
    } catch (error) {
      // Preserve corrupt DB file for forensics instead of silently deleting/overwriting user data
      try {
        fs.mkdirSync(backupDir, { recursive: true });
        corruptPreservedPath = path.join(
          backupDir,
          `driveos-db.corrupt-${Date.now()}.json`,
        );
        fs.copyFileSync(dbPath, corruptPreservedPath);
      } catch {
        corruptPreservedPath = null;
      }
      console.error('[vehicleStore] Primary DB corrupted; attempting backup restore:', error);
    }
  }

  if (fs.existsSync(latestBackupPath)) {
    try {
      const rawBackup = fs.readFileSync(latestBackupPath, 'utf8');
      const normalizedBackup = normalizeDatabaseObject(JSON.parse(rawBackup));
      if (normalizedBackup) {
        const tmpRestore = `${dbPath}.${process.pid}.${Date.now()}.restore.tmp`;
        fs.writeFileSync(tmpRestore, JSON.stringify(normalizedBackup, null, 2), { mode: 0o600 });
        fs.renameSync(tmpRestore, dbPath);
        return { db: normalizedBackup, recoveredFromBackup: true, corruptPreservedPath };
      }
    } catch (backupErr) {
      console.error('[vehicleStore] Latest backup restore failed:', backupErr);
    }
  }

  return { db: createEmptyDb(), recoveredFromBackup: false, corruptPreservedPath };
}

export function writeDatabaseAtomicWithBackup(
  dbPath: string,
  backupDir: string,
  db: DriveOsDatabase,
): { backupPath: string } {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  fs.mkdirSync(backupDir, { recursive: true });

  const serialized = JSON.stringify(db, null, 2);
  // Sanity check that serialized output parses back cleanly before touching disk
  if (!normalizeDatabaseObject(JSON.parse(serialized))) {
    throw new Error('Refusing to persist invalid database structure');
  }

  const tmpPath = `${dbPath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, serialized, { mode: 0o600 });
  fs.renameSync(tmpPath, dbPath);

  const latestBackupPath = path.join(backupDir, 'driveos-db.latest.json');
  const tmpBackupPath = `${latestBackupPath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpBackupPath, serialized, { mode: 0o600 });
  fs.renameSync(tmpBackupPath, latestBackupPath);

  // Maintain up to MAX_ROLLING_BACKUPS dated snapshots (one per UTC day)
  const dayKey = new Date().toISOString().slice(0, 10);
  const dailyBackupPath = path.join(backupDir, `driveos-db.${dayKey}.json`);
  if (!fs.existsSync(dailyBackupPath)) {
    const tmpDaily = `${dailyBackupPath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpDaily, serialized, { mode: 0o600 });
    fs.renameSync(tmpDaily, dailyBackupPath);

    const dailyFiles = fs
      .readdirSync(backupDir)
      .filter((f) => /^driveos-db\.\d{4}-\d{2}-\d{2}\.json$/.test(f))
      .sort()
      .reverse();
    for (const stale of dailyFiles.slice(MAX_ROLLING_BACKUPS)) {
      try {
        fs.unlinkSync(path.join(backupDir, stale));
      } catch {
        // ignore stale backup cleanup error
      }
    }
  }

  return { backupPath: latestBackupPath };
}

class VehicleDatabaseStore {
  private db: DriveOsDatabase = createEmptyDb();
  private loaded = false;

  load(): DriveOsDatabase {
    ensureDirectories();
    if (this.loaded) return this.db;
    const { db, recoveredFromBackup, corruptPreservedPath } = loadDatabaseWithBackupRecovery(
      DB_FILE_PATH,
      BACKUPS_DIR,
    );
    this.db = db;
    if (recoveredFromBackup) {
      console.warn(
        `[vehicleStore] Recovered database from backup${corruptPreservedPath ? ` (corrupt copy saved to ${corruptPreservedPath})` : ''}.`,
      );
    }
    this.loaded = true;
    this.pruneExpired();
    // Ensure a fresh backup snapshot exists right after loading a valid populated database
    if (Object.keys(this.db.vehicles).length > 0 && !fs.existsSync(LATEST_BACKUP_PATH)) {
      try {
        writeDatabaseAtomicWithBackup(DB_FILE_PATH, BACKUPS_DIR, this.db);
      } catch {
        // non-fatal
      }
    }
    return this.db;
  }

  get data(): DriveOsDatabase {
    if (!this.loaded) this.load();
    return this.db;
  }

  save(): void {
    ensureDirectories();
    writeDatabaseAtomicWithBackup(DB_FILE_PATH, BACKUPS_DIR, this.db);
  }

  audit(entry: Omit<AuditLogEntry, 'id' | 'timestamp'>): void {
    const record: AuditLogEntry = {
      id: `aud_${crypto.randomBytes(8).toString('hex')}`,
      timestamp: new Date().toISOString(),
      ...entry,
    };
    this.data.auditLogs.unshift(record);
    if (this.data.auditLogs.length > 2000) {
      this.data.auditLogs.length = 2000;
    }
  }

  pruneExpired(): void {
    const now = Date.now();
    // Clean expired pairing codes
    for (const [k, rec] of Object.entries(this.data.pairingCodes)) {
      if (rec.expiresAtMs + 60_000 < now || (rec.consumedAtMs && rec.consumedAtMs + 3600_000 < now)) {
        delete this.data.pairingCodes[k];
      }
    }
    // Clean expired pending approvals
    for (const [k, req] of Object.entries(this.data.pendingApprovals)) {
      if (req.status === 'pending' && req.expiresAtMs < now) {
        req.status = 'expired';
      }
      if (req.expiresAtMs + 3600_000 < now) {
        delete this.data.pendingApprovals[k];
      }
    }
    // Clean stale abandoned uploads (older than 24 hours)
    for (const [id, up] of Object.entries(this.data.uploads)) {
      if (up.expiresAtMs < now) {
        const tmpFile = getTempUploadFilePath(id);
        if (tmpFile && fs.existsSync(tmpFile)) {
          try {
            fs.unlinkSync(tmpFile);
          } catch {
            // ignore cleanup failure
          }
        }
        delete this.data.uploads[id];
      }
    }
  }
}

export const vehicleStore = new VehicleDatabaseStore();
