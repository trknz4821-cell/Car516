import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type express from 'express';
import {
  CHUNK_SIZE_BYTES,
  MAX_VIDEO_FILE_BYTES,
  PAIRING_CODE_TTL_MS,
  SESSION_TTL_MS,
  type LinkedDeviceRecord,
  type SessionRecord,
  type UploadSessionRecord,
  type VehicleAccountRecord,
  type VideoRecord,
  detectVideoContainerFromMagicBytes,
  generatePairingCode,
  generateRandomToken,
  generateStrongPassword,
  generateVehicleId,
  generateRandomUsername,
  getTempUploadFilePath,
  getVehicleVideosDir,
  getVideoFilePath,
  hashPassword,
  isVehicleOnline,
  normalizePairingCode,
  normalizeUsername,
  sanitizeDisplayText,
  sha256Hex,
  summarizeUserAgent,
  vehicleStore,
  verifyPassword,
} from './vehicleStore.ts';

const SESSION_COOKIE_NAME = 'driveos_session';
const APPROVAL_POLL_TOKENS = new Map<string, string>(); // requestId -> pollSecretHash

// SSE subscribers grouped strictly by vehicleId
interface SseSubscriber {
  res: express.Response;
  deviceId: string;
  role: 'vehicle' | 'phone';
}
const sseSubscribers = new Map<string, Set<SseSubscriber>>();

function emitVehicleEvent(vehicleId: string, event: string, payload: unknown): void {
  const subs = sseSubscribers.get(vehicleId);
  if (!subs || subs.size === 0) return;
  const serialized = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const sub of Array.from(subs)) {
    try {
      sub.res.write(serialized);
    } catch {
      subs.delete(sub);
    }
  }
}

function getClientIp(req: express.Request): string {
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) return xff.split(',')[0].trim();
  return req.socket.remoteAddress || 'unknown';
}

// Rate limiting with progressive backoff on repeated failures
const rateMap = new Map<string, { count: number; resetAt: number }>();
const backoffMap = new Map<string, { failures: number; blockedUntil: number }>();

function checkRate(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  if (rateMap.size > 5000) {
    for (const [k, v] of rateMap.entries()) {
      if (v.resetAt < now) rateMap.delete(k);
    }
  }
  const b = rateMap.get(key);
  if (!b || b.resetAt < now) {
    rateMap.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (b.count >= max) return false;
  b.count += 1;
  return true;
}

function checkBackoff(key: string): number {
  const rec = backoffMap.get(key);
  if (!rec) return 0;
  const remaining = rec.blockedUntil - Date.now();
  return remaining > 0 ? remaining : 0;
}

function recordAuthFailure(key: string): number {
  const prev = backoffMap.get(key)?.failures ?? 0;
  const next = prev + 1;
  // Progressive delay starting after 3 failed attempts: 2s, 4s, 8s, 16s, 30s, 60s... up to 5 min
  const delayMs = next >= 3 ? Math.min(300_000, Math.pow(2, next - 2) * 1000) : 0;
  backoffMap.set(key, { failures: next, blockedUntil: Date.now() + delayMs });
  return delayMs;
}

function clearAuthFailures(key: string): void {
  backoffMap.delete(key);
}

function parseCookies(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

function setSessionCookie(req: express.Request, res: express.Response, rawToken: string): void {
  const maxAgeSec = Math.floor(SESSION_TTL_MS / 1000);
  const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'http').toLowerCase();
  const isSecureContext = proto.includes('https') || req.secure;
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(rawToken)}`,
    'Path=/',
    `Max-Age=${maxAgeSec}`,
    'HttpOnly',
  ];
  if (isSecureContext) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(req: express.Request, res: express.Response): void {
  const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'http').toLowerCase();
  const isSecureContext = proto.includes('https') || req.secure;
  const parts = [`${SESSION_COOKIE_NAME}=`, 'Path=/', 'Max-Age=0', 'HttpOnly'];
  if (isSecureContext) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function extractRawToken(req: express.Request): { token: string | null; viaCookie: boolean } {
  const auth = req.headers.authorization;
  if (typeof auth === 'string' && auth.startsWith('Bearer ')) {
    const t = auth.slice(7).trim();
    if (t) return { token: t, viaCookie: false };
  }
  const cookies = parseCookies(req.headers.cookie);
  if (cookies[SESSION_COOKIE_NAME]) {
    return { token: cookies[SESSION_COOKIE_NAME], viaCookie: true };
  }
  return { token: null, viaCookie: false };
}

function verifyCsrfIfCookieMutating(req: express.Request): boolean {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return true;
  const requestedWith = req.headers['x-requested-with'];
  if (requestedWith === 'DRIVE-OS') return true;

  const origin = req.headers.origin;
  if (typeof origin === 'string' && origin.trim()) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      const expectedHost = String(req.headers['x-forwarded-host'] || req.headers.host || '')
        .split(',')[0]
        .trim()
        .toLowerCase();
      if (originHost && expectedHost && originHost === expectedHost) return true;
    } catch {
      return false;
    }
    return false;
  }
  return true;
}

interface AuthenticatedContext {
  session: SessionRecord;
  vehicle: VehicleAccountRecord;
  device: LinkedDeviceRecord;
  viaCookie: boolean;
}

function authenticateRequest(req: express.Request): AuthenticatedContext | null {
  const { token, viaCookie } = extractRawToken(req);
  if (!token) return null;
  const tokenHash = sha256Hex(token);
  const db = vehicleStore.data;
  const session = db.sessions[tokenHash];
  if (!session || session.revokedAt || session.expiresAtMs < Date.now()) {
    return null;
  }
  const vehicle = db.vehicles[session.vehicleId];
  const device = db.devices[session.deviceId];
  if (!vehicle || !device || device.revokedAt) {
    return null;
  }
  return { session, vehicle, device, viaCookie };
}

function createSessionForDevice(
  vehicleId: string,
  deviceId: string,
  role: 'vehicle' | 'phone',
): string {
  const rawToken = generateRandomToken(32);
  const tokenHash = sha256Hex(rawToken);
  const now = new Date();
  vehicleStore.data.sessions[tokenHash] = {
    tokenHash,
    vehicleId,
    deviceId,
    role,
    createdAt: now.toISOString(),
    expiresAtMs: now.getTime() + SESSION_TTL_MS,
    revokedAt: null,
  };
  return rawToken;
}

function serializeVehiclePublic(vehicle: VehicleAccountRecord) {
  const online = isVehicleOnline(vehicle);
  const db = vehicleStore.data;
  const videos = Object.values(db.videos).filter((v) => v.vehicleId === vehicle.vehicleId);
  const serverStorageUsedBytes = videos.reduce((sum, v) => sum + v.sizeBytes, 0);
  const linkedDevices = Object.values(db.devices)
    .filter((d) => d.vehicleId === vehicle.vehicleId && !d.revokedAt)
    .sort((a, b) => Date.parse(b.lastSeenAt) - Date.parse(a.lastSeenAt));

  return {
    vehicleId: vehicle.vehicleId,
    username: vehicle.username,
    displayName: vehicle.displayName,
    requireCarApproval: vehicle.requireCarApproval,
    createdAt: vehicle.createdAt,
    updatedAt: vehicle.updatedAt,
    lastSeenAt: vehicle.lastSeenAt,
    online,
    videoCount: videos.length,
    serverStorageUsedBytes,
    storage: {
      totalBytes: vehicle.reportedStorageTotalBytes,
      usedBytes: vehicle.reportedStorageUsedBytes,
      availableBytes: vehicle.reportedStorageAvailableBytes,
      source: vehicle.reportedStorageSource,
    },
    linkedDevices: linkedDevices.map((d) => ({
      deviceId: d.deviceId,
      role: d.role,
      label: d.label,
      userAgentSummary: d.userAgentSummary,
      createdAt: d.createdAt,
      lastSeenAt: d.lastSeenAt,
    })),
  };
}

function serializeVideo(v: VideoRecord) {
  return {
    videoId: v.videoId,
    vehicleId: v.vehicleId,
    title: v.title,
    originalFileName: v.originalFileName,
    mimeType: v.mimeType,
    extension: v.extension,
    sizeBytes: v.sizeBytes,
    durationSec: v.durationSec,
    sha256: v.sha256,
    syncStatus: v.syncStatus,
    carSyncedAt: v.carSyncedAt,
    deleteRequestedAt: v.deleteRequestedAt,
    createdAt: v.createdAt,
    updatedAt: v.updatedAt,
    streamUrl: `/api/vehicle/videos/${encodeURIComponent(v.videoId)}/stream`,
  };
}

function removeVideoFileQuietly(vehicleId: string, storageKey: string): void {
  const filePath = getVideoFilePath(vehicleId, storageKey);
  if (!filePath) return;
  try {
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  } catch {
    // ignore unlink failure
  }
}

export function registerVehicleRoutes(app: express.Express): void {
  vehicleStore.load();

  // Security headers for all /api/vehicle/* responses
  app.use('/api/vehicle', (_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  // Guard helper inside route handlers
  const requireAuth = (
    req: express.Request,
    res: express.Response,
    opts?: { role?: 'vehicle' | 'phone'; checkVehicleParam?: string },
  ): AuthenticatedContext | null => {
    const ctx = authenticateRequest(req);
    if (!ctx) {
      res.status(401).json({ ok: false, error: 'يلزم تسجيل الدخول أو ربط الجهاز أولًا.' });
      return null;
    }
    if (ctx.viaCookie && !verifyCsrfIfCookieMutating(req)) {
      res.status(403).json({ ok: false, error: 'تم رفض الطلب لحماية الجلسة (CSRF).' });
      return null;
    }
    // Cross-vehicle isolation check: reject any attempt to spoof vehicleId in query or body
    const suppliedVehicleId =
      (typeof req.body?.vehicleId === 'string' && req.body.vehicleId.trim()) ||
      (typeof req.query?.vehicleId === 'string' && req.query.vehicleId.trim()) ||
      opts?.checkVehicleParam ||
      '';
    if (suppliedVehicleId && suppliedVehicleId !== ctx.vehicle.vehicleId) {
      vehicleStore.audit({
        vehicleId: ctx.vehicle.vehicleId,
        actorDeviceId: ctx.device.deviceId,
        actorRole: ctx.session.role,
        action: 'video_stream_denied',
        detail: `Blocked cross-vehicle access attempt targeting ${suppliedVehicleId}`,
        ip: getClientIp(req),
      });
      vehicleStore.save();
      res.status(403).json({ ok: false, error: 'غير مصرح بالوصول إلى بيانات سيارة أخرى.' });
      return null;
    }
    if (opts?.role && ctx.session.role !== opts.role) {
      res.status(403).json({ ok: false, error: 'هذا الإجراء متاح من شاشة السيارة فقط.' });
      return null;
    }
    ctx.device.lastSeenAt = new Date().toISOString();
    return ctx;
  };

  // ==================== 1. AUTO-PROVISION UNIQUE VEHICLE ACCOUNT ====================
  app.post('/api/vehicle/provision', (req, res) => {
    const ip = getClientIp(req);
    if (!checkRate(`prov:${ip}`, 15, 60_000)) {
      res.status(429).json({ ok: false, error: 'محاولات كثيرة. انتظر دقيقة وحاول مجددًا.' });
      return;
    }

    const rawFingerprint =
      typeof req.body?.deviceFingerprint === 'string' ? req.body.deviceFingerprint.trim() : '';
    const displayName = sanitizeDisplayText(req.body?.displayName, 60, 'سيارة DRIVE OS');
    const db = vehicleStore.data;

    // Never recreate account if client sends an existing valid fingerprint without creds?
    // Safety: refuse to silently hand over an existing account using only fingerprint.
    if (rawFingerprint && rawFingerprint.length >= 16) {
      const fpHash = sha256Hex(rawFingerprint);
      const existing = Object.values(db.vehicles).find((v) => v.deviceFingerprintHash === fpHash);
      if (existing) {
        res.status(409).json({
          ok: false,
          code: 'VEHICLE_ALREADY_EXISTS',
          error: 'تم إنشاء حساب لهذه السيارة مسبقًا. استخدم بيانات الدخول المحفوظة.',
        });
        return;
      }
    }

    // Generate cryptographically unique, non-sequential vehicle identity
    let vehicleId = generateVehicleId();
    while (db.vehicles[vehicleId]) vehicleId = generateVehicleId();

    let username = generateRandomUsername();
    while (db.usernameIndex[username.toLowerCase()]) username = generateRandomUsername();

    const plainPassword = generateStrongPassword();
    const passwordHash = hashPassword(plainPassword);
    const nowIso = new Date().toISOString();
    const deviceId = `dev_${crypto.randomBytes(10).toString('hex')}`;
    const fingerprintHash = sha256Hex(rawFingerprint || generateRandomToken(24));

    const vehicle: VehicleAccountRecord = {
      vehicleId,
      username,
      deviceFingerprintHash: fingerprintHash,
      passwordHash,
      displayName,
      requireCarApproval: false,
      createdAt: nowIso,
      updatedAt: nowIso,
      lastSeenAt: nowIso,
      reportedStorageTotalBytes: 0,
      reportedStorageUsedBytes: 0,
      reportedStorageAvailableBytes: 0,
      reportedStorageSource: 'unknown',
      syncedVideoIds: [],
      failedLoginAttempts: 0,
      lockedUntilMs: 0,
    };

    const device: LinkedDeviceRecord = {
      deviceId,
      vehicleId,
      role: 'vehicle',
      label: sanitizeDisplayText(req.body?.deviceLabel, 60, 'شاشة السيارة الرئيسية'),
      userAgentSummary: summarizeUserAgent(req.headers['user-agent']),
      createdAt: nowIso,
      lastSeenAt: nowIso,
      revokedAt: null,
    };

    db.vehicles[vehicleId] = vehicle;
    db.usernameIndex[username.toLowerCase()] = vehicleId;
    db.devices[deviceId] = device;
    const rawToken = createSessionForDevice(vehicleId, deviceId, 'vehicle');

    // Create confined video folder for this vehicle
    const vidDir = getVehicleVideosDir(vehicleId);
    if (vidDir) fs.mkdirSync(vidDir, { recursive: true });

    vehicleStore.audit({
      vehicleId,
      actorDeviceId: deviceId,
      actorRole: 'vehicle',
      action: 'vehicle_created',
      detail: `Created unique vehicle account ${username}`,
      ip,
    });
    vehicleStore.save();

    setSessionCookie(req, res, rawToken);
    res.status(201).json({
      ok: true,
      vehicle: serializeVehiclePublic(vehicle),
      device: {
        deviceId: device.deviceId,
        role: device.role,
        label: device.label,
      },
      // Returned ONCE on initial creation so the head unit stores it securely for re-auth
      initialCredentials: {
        username,
        password: plainPassword,
      },
    });
  });

  // ==================== 2. VEHICLE LOGIN (scrypt + rate limit + backoff) ====================
  app.post('/api/vehicle/login', (req, res) => {
    const ip = getClientIp(req);
    const rawUser = normalizeUsername(typeof req.body?.username === 'string' ? req.body.username : '');
    const rawPass = typeof req.body?.password === 'string' ? req.body.password : '';
    const backoffKey = `login:${ip}:${rawUser || 'unknown'}`;

    const waitMs = checkBackoff(backoffKey);
    if (waitMs > 0 || !checkRate(`login:${ip}`, 20, 60_000)) {
      res.setHeader('Retry-After', String(Math.max(1, Math.ceil(waitMs / 1000))));
      res.status(429).json({
        ok: false,
        error: 'تم إيقاف المحاولات مؤقتًا لحماية الحساب. حاول بعد قليل.',
        retryAfterSec: Math.max(1, Math.ceil(waitMs / 1000)),
      });
      return;
    }

    if (!rawUser || !rawPass) {
      res.status(400).json({ ok: false, error: 'أدخل اسم المستخدم وكلمة المرور.' });
      return;
    }

    const db = vehicleStore.data;
    const vehicleId = db.usernameIndex[rawUser.toLowerCase()];
    const vehicle = vehicleId ? db.vehicles[vehicleId] : undefined;

    if (!vehicle || !verifyPassword(rawPass, vehicle.passwordHash)) {
      const delayMs = recordAuthFailure(backoffKey);
      if (vehicle) {
        vehicle.failedLoginAttempts += 1;
        vehicleStore.audit({
          vehicleId: vehicle.vehicleId,
          actorDeviceId: null,
          actorRole: 'anonymous',
          action: 'login_failed',
          detail: `Failed login attempt (backoff ${Math.round(delayMs / 1000)}s)`,
          ip,
        });
        vehicleStore.save();
      }
      res.status(401).json({
        ok: false,
        error: 'بيانات الدخول غير صحيحة.',
        ...(delayMs > 0 ? { retryAfterSec: Math.ceil(delayMs / 1000) } : {}),
      });
      return;
    }

    clearAuthFailures(backoffKey);
    const nowIso = new Date().toISOString();
    vehicle.failedLoginAttempts = 0;
    vehicle.lastSeenAt = nowIso;

    const deviceId = `dev_${crypto.randomBytes(10).toString('hex')}`;
    const device: LinkedDeviceRecord = {
      deviceId,
      vehicleId: vehicle.vehicleId,
      role: 'vehicle',
      label: sanitizeDisplayText(req.body?.deviceLabel, 60, 'شاشة السيارة'),
      userAgentSummary: summarizeUserAgent(req.headers['user-agent']),
      createdAt: nowIso,
      lastSeenAt: nowIso,
      revokedAt: null,
    };
    db.devices[deviceId] = device;
    const rawToken = createSessionForDevice(vehicle.vehicleId, deviceId, 'vehicle');

    vehicleStore.audit({
      vehicleId: vehicle.vehicleId,
      actorDeviceId: deviceId,
      actorRole: 'vehicle',
      action: 'vehicle_login',
      detail: 'Vehicle screen authenticated',
      ip,
    });
    vehicleStore.save();

    setSessionCookie(req, res, rawToken);
    res.json({
      ok: true,
      vehicle: serializeVehiclePublic(vehicle),
      device: {
        deviceId: device.deviceId,
        role: device.role,
        label: device.label,
      },
    });
  });

  // ==================== 3. SESSION INFO, SETTINGS, PASSWORD, LOGOUT ====================
  // Public session probe returning 200 { authenticated: false } so unauthenticated pages do not trigger browser 401 console errors
  app.get('/api/vehicle/session-status', (req, res) => {
    const ctx = authenticateRequest(req);
    if (!ctx) {
      res.setHeader('Cache-Control', 'no-store');
      res.json({ ok: true, authenticated: false });
      return;
    }
    const pendingApprovals =
      ctx.session.role === 'vehicle'
        ? Object.values(vehicleStore.data.pendingApprovals)
            .filter(
              (p) =>
                p.vehicleId === ctx.vehicle.vehicleId &&
                p.status === 'pending' &&
                p.expiresAtMs > Date.now(),
            )
            .map((p) => ({
              requestId: p.requestId,
              phoneLabel: p.phoneLabel,
              userAgentSummary: p.userAgentSummary,
              createdAt: new Date(p.createdAtMs).toISOString(),
              expiresAt: new Date(p.expiresAtMs).toISOString(),
            }))
        : [];
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      authenticated: true,
      role: ctx.session.role,
      currentDeviceId: ctx.device.deviceId,
      vehicle: serializeVehiclePublic(ctx.vehicle),
      pendingApprovals,
    });
  });

  app.get('/api/vehicle/me', (req, res) => {
    const ctx = requireAuth(req, res);
    if (!ctx) return;

    const pendingApprovals =
      ctx.session.role === 'vehicle'
        ? Object.values(vehicleStore.data.pendingApprovals)
            .filter(
              (p) =>
                p.vehicleId === ctx.vehicle.vehicleId &&
                p.status === 'pending' &&
                p.expiresAtMs > Date.now(),
            )
            .map((p) => ({
              requestId: p.requestId,
              phoneLabel: p.phoneLabel,
              userAgentSummary: p.userAgentSummary,
              createdAt: new Date(p.createdAtMs).toISOString(),
              expiresAt: new Date(p.expiresAtMs).toISOString(),
            }))
        : [];

    res.json({
      ok: true,
      role: ctx.session.role,
      currentDeviceId: ctx.device.deviceId,
      vehicle: serializeVehiclePublic(ctx.vehicle),
      pendingApprovals,
    });
  });

  app.patch('/api/vehicle/settings', (req, res) => {
    const ctx = requireAuth(req, res);
    if (!ctx) return;

    if (typeof req.body?.displayName === 'string') {
      const cleaned = sanitizeDisplayText(req.body.displayName, 60);
      if (cleaned) ctx.vehicle.displayName = cleaned;
    }
    if (typeof req.body?.requireCarApproval === 'boolean' && ctx.session.role === 'vehicle') {
      ctx.vehicle.requireCarApproval = req.body.requireCarApproval;
    }
    ctx.vehicle.updatedAt = new Date().toISOString();
    vehicleStore.save();
    emitVehicleEvent(ctx.vehicle.vehicleId, 'vehicle_updated', serializeVehiclePublic(ctx.vehicle));
    res.json({ ok: true, vehicle: serializeVehiclePublic(ctx.vehicle) });
  });

  app.post('/api/vehicle/change-password', (req, res) => {
    const ctx = requireAuth(req, res, { role: 'vehicle' });
    if (!ctx) return;

    const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    if (newPassword.length < 10) {
      res.status(400).json({ ok: false, error: 'كلمة المرور الجديدة يجب أن تكون 10 أحرف على الأقل.' });
      return;
    }
    if (!verifyPassword(currentPassword, ctx.vehicle.passwordHash)) {
      res.status(401).json({ ok: false, error: 'كلمة المرور الحالية غير صحيحة.' });
      return;
    }

    ctx.vehicle.passwordHash = hashPassword(newPassword);
    ctx.vehicle.updatedAt = new Date().toISOString();

    // Revoke all OTHER sessions on password rotation
    const nowIso = new Date().toISOString();
    for (const s of Object.values(vehicleStore.data.sessions)) {
      if (s.vehicleId === ctx.vehicle.vehicleId && s.tokenHash !== ctx.session.tokenHash && !s.revokedAt) {
        s.revokedAt = nowIso;
      }
    }
    vehicleStore.audit({
      vehicleId: ctx.vehicle.vehicleId,
      actorDeviceId: ctx.device.deviceId,
      actorRole: 'vehicle',
      action: 'password_changed',
      detail: 'Vehicle password rotated and other sessions revoked',
      ip: getClientIp(req),
    });
    vehicleStore.save();
    emitVehicleEvent(ctx.vehicle.vehicleId, 'device_revoked', { scope: 'others' });
    res.json({ ok: true });
  });

  app.post('/api/vehicle/logout', (req, res) => {
    const ctx = authenticateRequest(req);
    if (ctx && (!ctx.viaCookie || verifyCsrfIfCookieMutating(req))) {
      ctx.session.revokedAt = new Date().toISOString();
      vehicleStore.save();
    }
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  app.post('/api/vehicle/logout-all', (req, res) => {
    const ctx = requireAuth(req, res);
    if (!ctx) return;

    const keepCurrent = ctx.session.role === 'vehicle' && Boolean(req.body?.keepCurrentVehicleSession);
    const nowIso = new Date().toISOString();
    for (const s of Object.values(vehicleStore.data.sessions)) {
      if (s.vehicleId !== ctx.vehicle.vehicleId || s.revokedAt) continue;
      if (keepCurrent && s.tokenHash === ctx.session.tokenHash) continue;
      s.revokedAt = nowIso;
    }
    for (const d of Object.values(vehicleStore.data.devices)) {
      if (d.vehicleId !== ctx.vehicle.vehicleId || d.revokedAt) continue;
      if (keepCurrent && d.deviceId === ctx.device.deviceId) continue;
      if (d.role === 'phone' || !keepCurrent) d.revokedAt = nowIso;
    }
    vehicleStore.audit({
      vehicleId: ctx.vehicle.vehicleId,
      actorDeviceId: ctx.device.deviceId,
      actorRole: ctx.session.role,
      action: 'sessions_revoked_all',
      detail: keepCurrent ? 'Revoked all phone/other sessions' : 'Revoked all vehicle & phone sessions',
      ip: getClientIp(req),
    });
    vehicleStore.save();
    emitVehicleEvent(ctx.vehicle.vehicleId, 'device_revoked', { scope: keepCurrent ? 'phones' : 'all' });

    if (!keepCurrent) {
      clearSessionCookie(req, res);
    }
    res.json({ ok: true, vehicle: serializeVehiclePublic(ctx.vehicle) });
  });

  // ==================== 4. HEARTBEAT & REAL-TIME SSE EVENTS ====================
  app.post('/api/vehicle/heartbeat', (req, res) => {
    const ctx = requireAuth(req, res, { role: 'vehicle' });
    if (!ctx) return;

    const nowIso = new Date().toISOString();
    ctx.vehicle.lastSeenAt = nowIso;

    const s = req.body?.storage;
    if (s && typeof s === 'object') {
      if (typeof s.totalBytes === 'number' && Number.isFinite(s.totalBytes) && s.totalBytes >= 0) {
        ctx.vehicle.reportedStorageTotalBytes = Math.round(s.totalBytes);
      }
      if (typeof s.usedBytes === 'number' && Number.isFinite(s.usedBytes) && s.usedBytes >= 0) {
        ctx.vehicle.reportedStorageUsedBytes = Math.round(s.usedBytes);
      }
      if (typeof s.availableBytes === 'number' && Number.isFinite(s.availableBytes) && s.availableBytes >= 0) {
        ctx.vehicle.reportedStorageAvailableBytes = Math.round(s.availableBytes);
      }
      if (
        s.source === 'browser_quota' ||
        s.source === 'android_internal' ||
        s.source === 'android_external'
      ) {
        ctx.vehicle.reportedStorageSource = s.source;
      }
    }

    if (Array.isArray(req.body?.syncedVideoIds)) {
      const cleanIds = req.body.syncedVideoIds
        .filter((id: unknown): id is string => typeof id === 'string' && /^vid_[a-f0-9]+$/.test(id))
        .slice(0, 5000);
      ctx.vehicle.syncedVideoIds = cleanIds;
      const syncedSet = new Set(cleanIds);

      for (const v of Object.values(vehicleStore.data.videos)) {
        if (v.vehicleId !== ctx.vehicle.vehicleId) continue;
        if (syncedSet.has(v.videoId) && v.syncStatus === 'pending_car') {
          v.syncStatus = 'synced_car';
          v.carSyncedAt = nowIso;
          v.updatedAt = nowIso;
        }
      }
    }

    vehicleStore.save();
    const pendingDeleteVideoIds = Object.values(vehicleStore.data.videos)
      .filter((v) => v.vehicleId === ctx.vehicle.vehicleId && v.syncStatus === 'delete_pending')
      .map((v) => v.videoId);

    emitVehicleEvent(ctx.vehicle.vehicleId, 'heartbeat', {
      online: true,
      lastSeenAt: nowIso,
      storage: {
        totalBytes: ctx.vehicle.reportedStorageTotalBytes,
        usedBytes: ctx.vehicle.reportedStorageUsedBytes,
        availableBytes: ctx.vehicle.reportedStorageAvailableBytes,
        source: ctx.vehicle.reportedStorageSource,
      },
    });

    res.json({ ok: true, serverTime: nowIso, pendingDeleteVideoIds });
  });

  app.get('/api/vehicle/events', (req, res) => {
    const ctx = authenticateRequest(req);
    if (!ctx) {
      res.status(401).json({ ok: false, error: 'Unauthorized' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const sub: SseSubscriber = {
      res,
      deviceId: ctx.device.deviceId,
      role: ctx.session.role,
    };
    let set = sseSubscribers.get(ctx.vehicle.vehicleId);
    if (!set) {
      set = new Set();
      sseSubscribers.set(ctx.vehicle.vehicleId, set);
    }
    set.add(sub);

    res.write(`event: connected\ndata: ${JSON.stringify({ ok: true, role: ctx.session.role })}\n\n`);
    const keepAlive = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(keepAlive);
      }
    }, 20_000);

    req.on('close', () => {
      clearInterval(keepAlive);
      sseSubscribers.get(ctx.vehicle.vehicleId)?.delete(sub);
    });
  });

  // ==================== 5. PHONE PAIRING (ONE-TIME CODE + QR + OPTIONAL APPROVAL) ====================
  app.post('/api/vehicle/pairing/code', (req, res) => {
    const ctx = requireAuth(req, res, { role: 'vehicle' });
    if (!ctx) return;

    const db = vehicleStore.data;
    const now = Date.now();

    // Invalidate previous unused pairing codes for this vehicle
    for (const rec of Object.values(db.pairingCodes)) {
      if (rec.vehicleId === ctx.vehicle.vehicleId && !rec.consumedAtMs) {
        rec.consumedAtMs = now;
      }
    }

    const code = generatePairingCode();
    const codeHash = sha256Hex(normalizePairingCode(code));
    const expiresAtMs = now + PAIRING_CODE_TTL_MS;

    db.pairingCodes[codeHash] = {
      codeHash,
      vehicleId: ctx.vehicle.vehicleId,
      createdAtMs: now,
      expiresAtMs,
      consumedAtMs: null,
    };

    vehicleStore.audit({
      vehicleId: ctx.vehicle.vehicleId,
      actorDeviceId: ctx.device.deviceId,
      actorRole: 'vehicle',
      action: 'pairing_code_created',
      detail: 'Generated new 5-minute single-use pairing code',
      ip: getClientIp(req),
    });
    vehicleStore.save();

    res.json({
      ok: true,
      username: ctx.vehicle.username,
      pairingCode: code,
      expiresAt: new Date(expiresAtMs).toISOString(),
      ttlSeconds: Math.floor(PAIRING_CODE_TTL_MS / 1000),
      qrPath: `/?view=remote&u=${encodeURIComponent(ctx.vehicle.username)}&c=${encodeURIComponent(code)}`,
    });
  });

  app.post('/api/vehicle/pairing/request', (req, res) => {
    const ip = getClientIp(req);
    const rawUser = normalizeUsername(typeof req.body?.username === 'string' ? req.body.username : '');
    const rawCode = normalizePairingCode(typeof req.body?.pairingCode === 'string' ? req.body.pairingCode : '');
    const phoneLabel = sanitizeDisplayText(req.body?.phoneLabel, 60, 'هاتف مالك السيارة');
    const key = `pair:${ip}:${rawUser || 'unknown'}`;

    const waitMs = checkBackoff(key);
    if (waitMs > 0 || !checkRate(`pair:${ip}`, 15, 60_000)) {
      res.setHeader('Retry-After', String(Math.max(1, Math.ceil(waitMs / 1000))));
      res.status(429).json({
        ok: false,
        error: 'تم تجاوز حد محاولات الربط. انتظر قليلًا ثم حاول مجددًا.',
        retryAfterSec: Math.max(1, Math.ceil(waitMs / 1000)),
      });
      return;
    }

    if (!rawUser || rawCode.length < 6) {
      res.status(400).json({ ok: false, error: 'أدخل اسم المستخدم ورمز الربط المؤقت كاملًا.' });
      return;
    }

    const db = vehicleStore.data;
    const vehicleId = db.usernameIndex[rawUser.toLowerCase()];
    const vehicle = vehicleId ? db.vehicles[vehicleId] : undefined;
    const codeHash = sha256Hex(rawCode);
    const codeRec = db.pairingCodes[codeHash];
    const now = Date.now();

    if (
      !vehicle ||
      !codeRec ||
      codeRec.vehicleId !== vehicle.vehicleId ||
      codeRec.consumedAtMs !== null ||
      codeRec.expiresAtMs < now
    ) {
      const delayMs = recordAuthFailure(key);
      if (vehicle) {
        vehicleStore.audit({
          vehicleId: vehicle.vehicleId,
          actorDeviceId: null,
          actorRole: 'anonymous',
          action: 'login_failed',
          detail: 'Invalid, expired, or reused pairing code rejected',
          ip,
        });
        vehicleStore.save();
      }
      res.status(401).json({
        ok: false,
        error: 'رمز الربط غير صحيح أو منتهي الصلاحية أو استُخدم سابقًا.',
        ...(delayMs > 0 ? { retryAfterSec: Math.ceil(delayMs / 1000) } : {}),
      });
      return;
    }

    // Consume pairing code ATOMICALLY so it can NEVER be used again
    codeRec.consumedAtMs = now;
    clearAuthFailures(key);

    const uaSummary = summarizeUserAgent(req.headers['user-agent']);

    if (vehicle.requireCarApproval) {
      const requestId = `preq_${crypto.randomBytes(10).toString('hex')}`;
      const pollSecret = generateRandomToken(24);
      APPROVAL_POLL_TOKENS.set(requestId, sha256Hex(pollSecret));
      db.pendingApprovals[requestId] = {
        requestId,
        vehicleId: vehicle.vehicleId,
        phoneLabel,
        userAgentSummary: uaSummary,
        createdAtMs: now,
        expiresAtMs: now + PAIRING_CODE_TTL_MS,
        status: 'pending',
        resolvedSessionTokenTemp: null,
      };
      vehicleStore.audit({
        vehicleId: vehicle.vehicleId,
        actorDeviceId: null,
        actorRole: 'anonymous',
        action: 'pairing_requested',
        detail: `Phone approval requested: ${phoneLabel}`,
        ip,
      });
      vehicleStore.save();
      emitVehicleEvent(vehicle.vehicleId, 'pairing_request', {
        requestId,
        phoneLabel,
        userAgentSummary: uaSummary,
        expiresAt: new Date(now + PAIRING_CODE_TTL_MS).toISOString(),
      });
      res.status(202).json({
        ok: true,
        status: 'pending_approval',
        requestId,
        pollSecret,
        message: 'تم إرسال طلب الربط إلى شاشة السيارة. يرجى الموافقة من الشاشة.',
      });
      return;
    }

    // Direct pairing after verified one-time cryptographic code
    const nowIso = new Date().toISOString();
    const deviceId = `dev_${crypto.randomBytes(10).toString('hex')}`;
    const device: LinkedDeviceRecord = {
      deviceId,
      vehicleId: vehicle.vehicleId,
      role: 'phone',
      label: phoneLabel,
      userAgentSummary: uaSummary,
      createdAt: nowIso,
      lastSeenAt: nowIso,
      revokedAt: null,
    };
    db.devices[deviceId] = device;
    const rawToken = createSessionForDevice(vehicle.vehicleId, deviceId, 'phone');

    vehicleStore.audit({
      vehicleId: vehicle.vehicleId,
      actorDeviceId: deviceId,
      actorRole: 'phone',
      action: 'pairing_completed',
      detail: `Linked phone device: ${phoneLabel} (${uaSummary})`,
      ip,
    });
    vehicleStore.save();

    emitVehicleEvent(vehicle.vehicleId, 'device_linked', {
      deviceId: device.deviceId,
      label: device.label,
      userAgentSummary: device.userAgentSummary,
      createdAt: device.createdAt,
    });

    setSessionCookie(req, res, rawToken);
    res.json({
      ok: true,
      status: 'paired',
      vehicle: serializeVehiclePublic(vehicle),
      device: { deviceId: device.deviceId, label: device.label, role: 'phone' },
    });
  });

  app.get('/api/vehicle/pairing/status/:requestId', (req, res) => {
    const { requestId } = req.params;
    const pollSecret = typeof req.headers['x-poll-secret'] === 'string' ? req.headers['x-poll-secret'] : '';
    const expectedHash = APPROVAL_POLL_TOKENS.get(requestId);
    if (!expectedHash || !pollSecret || sha256Hex(pollSecret) !== expectedHash) {
      res.status(403).json({ ok: false, error: 'Unauthorized poll secret' });
      return;
    }

    const reqRec = vehicleStore.data.pendingApprovals[requestId];
    if (!reqRec) {
      res.status(404).json({ ok: false, error: 'طلب الربط غير موجود أو انتهت صلاحيته.' });
      return;
    }
    if (reqRec.status === 'pending' && reqRec.expiresAtMs < Date.now()) {
      reqRec.status = 'expired';
      vehicleStore.save();
    }
    if (reqRec.status === 'approved' && reqRec.resolvedSessionTokenTemp) {
      const token = reqRec.resolvedSessionTokenTemp;
      reqRec.resolvedSessionTokenTemp = null;
      APPROVAL_POLL_TOKENS.delete(requestId);
      vehicleStore.save();
      setSessionCookie(req, res, token);
      const vehicle = vehicleStore.data.vehicles[reqRec.vehicleId];
      res.json({
        ok: true,
        status: 'paired',
        vehicle: vehicle ? serializeVehiclePublic(vehicle) : null,
      });
      return;
    }
    res.json({ ok: true, status: reqRec.status });
  });

  app.post('/api/vehicle/pairing/resolve', (req, res) => {
    const ctx = requireAuth(req, res, { role: 'vehicle' });
    if (!ctx) return;

    const requestId = typeof req.body?.requestId === 'string' ? req.body.requestId.trim() : '';
    const approve = Boolean(req.body?.approve);
    const reqRec = vehicleStore.data.pendingApprovals[requestId];
    if (!reqRec || reqRec.vehicleId !== ctx.vehicle.vehicleId || reqRec.status !== 'pending') {
      res.status(404).json({ ok: false, error: 'طلب الربط غير صالح أو تم التعامل معه.' });
      return;
    }

    if (!approve) {
      reqRec.status = 'rejected';
      APPROVAL_POLL_TOKENS.delete(requestId);
      vehicleStore.audit({
        vehicleId: ctx.vehicle.vehicleId,
        actorDeviceId: ctx.device.deviceId,
        actorRole: 'vehicle',
        action: 'pairing_rejected',
        detail: `Rejected phone request: ${reqRec.phoneLabel}`,
        ip: getClientIp(req),
      });
      vehicleStore.save();
      emitVehicleEvent(ctx.vehicle.vehicleId, 'pairing_resolved', { requestId, status: 'rejected' });
      res.json({ ok: true, status: 'rejected' });
      return;
    }

    const nowIso = new Date().toISOString();
    const deviceId = `dev_${crypto.randomBytes(10).toString('hex')}`;
    const device: LinkedDeviceRecord = {
      deviceId,
      vehicleId: ctx.vehicle.vehicleId,
      role: 'phone',
      label: reqRec.phoneLabel,
      userAgentSummary: reqRec.userAgentSummary,
      createdAt: nowIso,
      lastSeenAt: nowIso,
      revokedAt: null,
    };
    vehicleStore.data.devices[deviceId] = device;
    const rawToken = createSessionForDevice(ctx.vehicle.vehicleId, deviceId, 'phone');
    reqRec.status = 'approved';
    reqRec.resolvedSessionTokenTemp = rawToken;

    vehicleStore.audit({
      vehicleId: ctx.vehicle.vehicleId,
      actorDeviceId: ctx.device.deviceId,
      actorRole: 'vehicle',
      action: 'pairing_approved',
      detail: `Approved phone device: ${reqRec.phoneLabel}`,
      ip: getClientIp(req),
    });
    vehicleStore.save();
    emitVehicleEvent(ctx.vehicle.vehicleId, 'pairing_resolved', {
      requestId,
      status: 'approved',
      deviceId,
    });
    res.json({ ok: true, status: 'approved', vehicle: serializeVehiclePublic(ctx.vehicle) });
  });

  app.delete('/api/vehicle/devices/:deviceId', (req, res) => {
    const ctx = requireAuth(req, res);
    if (!ctx) return;

    const targetId = req.params.deviceId;
    const dev = vehicleStore.data.devices[targetId];
    if (!dev || dev.vehicleId !== ctx.vehicle.vehicleId) {
      res.status(404).json({ ok: false, error: 'الجهاز غير موجود.' });
      return;
    }

    const nowIso = new Date().toISOString();
    dev.revokedAt = nowIso;
    for (const s of Object.values(vehicleStore.data.sessions)) {
      if (s.deviceId === targetId && !s.revokedAt) s.revokedAt = nowIso;
    }

    vehicleStore.audit({
      vehicleId: ctx.vehicle.vehicleId,
      actorDeviceId: ctx.device.deviceId,
      actorRole: ctx.session.role,
      action: 'device_revoked',
      detail: `Revoked device ${dev.label} (${dev.deviceId})`,
      ip: getClientIp(req),
    });
    vehicleStore.save();
    emitVehicleEvent(ctx.vehicle.vehicleId, 'device_revoked', { deviceId: targetId });
    res.json({ ok: true, vehicle: serializeVehiclePublic(ctx.vehicle) });
  });

  // ==================== 6. VIDEO LIBRARY (LIST, SEARCH, CHUNKED UPLOAD, RANGE STREAM, DELETE) ====================
  app.get('/api/vehicle/videos', (req, res) => {
    const ctx = requireAuth(req, res);
    if (!ctx) return;

    const q = sanitizeDisplayText(req.query.q, 80).toLowerCase();
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 30));
    const offset = Math.max(0, Number(req.query.offset) || 0);

    const all = Object.values(vehicleStore.data.videos)
      .filter((v) => v.vehicleId === ctx.vehicle.vehicleId)
      .filter((v) => !q || v.title.toLowerCase().includes(q) || v.originalFileName.toLowerCase().includes(q))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

    const slice = all.slice(offset, offset + limit).map(serializeVideo);
    res.json({
      ok: true,
      total: all.length,
      offset,
      limit,
      hasMore: offset + limit < all.length,
      carOnline: isVehicleOnline(ctx.vehicle),
      lastSeenAt: ctx.vehicle.lastSeenAt,
      items: slice,
    });
  });

  // Step 1: Initialize resumable chunked upload
  app.post('/api/vehicle/videos/upload/init', (req, res) => {
    const ctx = requireAuth(req, res);
    if (!ctx) return;

    const ip = getClientIp(req);
    if (!checkRate(`upl_init:${ctx.vehicle.vehicleId}:${ip}`, 40, 60_000)) {
      res.status(429).json({ ok: false, error: 'طلبات رفع كثيرة جدًا. انتظر قليلًا.' });
      return;
    }

    const totalSizeBytes = Math.round(Number(req.body?.totalSizeBytes));
    const durationSec = Math.max(0, Math.min(86_400, Number(req.body?.durationSec) || 0));
    const originalFileName = sanitizeDisplayText(req.body?.originalFileName, 140, 'video.mp4');
    const title = sanitizeDisplayText(
      req.body?.title,
      100,
      originalFileName.replace(/\.[a-z0-9]{2,5}$/i, ''),
    );
    const claimedMimeType = sanitizeDisplayText(req.body?.mimeType, 80, 'video/mp4').toLowerCase();
    const expectedSha256 =
      typeof req.body?.sha256 === 'string' && /^[a-f0-9]{64}$/i.test(req.body.sha256)
        ? req.body.sha256.toLowerCase()
        : null;

    if (!Number.isFinite(totalSizeBytes) || totalSizeBytes < 64 || totalSizeBytes > MAX_VIDEO_FILE_BYTES) {
      res.status(400).json({
        ok: false,
        error: `حجم الملف غير صالح (الحد الأقصى ${(MAX_VIDEO_FILE_BYTES / (1024 * 1024 * 1024)).toFixed(1)} جيجابايت للرفع الواحد).`,
      });
      return;
    }

    // Reject obviously disallowed extensions early (server STILL checks true magic bytes on chunk 0!)
    if (/\.(exe|msi|apk|sh|bat|cmd|js|mjs|html|htm|svg|php|py|jar|zip)$/i.test(originalFileName)) {
      vehicleStore.audit({
        vehicleId: ctx.vehicle.vehicleId,
        actorDeviceId: ctx.device.deviceId,
        actorRole: ctx.session.role,
        action: 'video_upload_rejected',
        detail: `Rejected disallowed extension: ${originalFileName}`,
        ip,
      });
      vehicleStore.save();
      res.status(400).json({ ok: false, error: 'نوع الملف غير مسموح به. ارفع ملف فيديو صالحًا فقط.' });
      return;
    }

    const uploadId = `upl_${crypto.randomBytes(12).toString('hex')}`;
    const tmpFile = getTempUploadFilePath(uploadId);
    if (!tmpFile) {
      res.status(500).json({ ok: false, error: 'فشل إنشاء مساحة الرفع المؤقتة.' });
      return;
    }
    fs.writeFileSync(tmpFile, Buffer.alloc(0));

    const rec: UploadSessionRecord = {
      uploadId,
      vehicleId: ctx.vehicle.vehicleId,
      deviceId: ctx.device.deviceId,
      title: title || 'فيديو جديد',
      originalFileName,
      claimedMimeType,
      totalSizeBytes,
      durationSec,
      expectedSha256,
      receivedBytes: 0,
      receivedChunkIndexes: [],
      detectedMimeType: null,
      detectedExtension: null,
      createdAtMs: Date.now(),
      expiresAtMs: Date.now() + 24 * 3600_000,
      completedVideoId: null,
    };
    vehicleStore.data.uploads[uploadId] = rec;

    vehicleStore.audit({
      vehicleId: ctx.vehicle.vehicleId,
      actorDeviceId: ctx.device.deviceId,
      actorRole: ctx.session.role,
      action: 'video_upload_started',
      detail: `Started upload ${uploadId} (${totalSizeBytes} B)`,
      ip,
    });
    vehicleStore.save();

    res.status(201).json({
      ok: true,
      uploadId,
      chunkSizeBytes: CHUNK_SIZE_BYTES,
      totalChunks: Math.ceil(totalSizeBytes / CHUNK_SIZE_BYTES),
    });
  });

  // Check upload progress for resuming after network drop
  app.get('/api/vehicle/videos/upload/:uploadId/status', (req, res) => {
    const ctx = requireAuth(req, res);
    if (!ctx) return;

    const up = vehicleStore.data.uploads[req.params.uploadId];
    if (!up || up.vehicleId !== ctx.vehicle.vehicleId) {
      res.status(404).json({ ok: false, error: 'جلسة الرفع غير موجودة.' });
      return;
    }
    res.json({
      ok: true,
      uploadId: up.uploadId,
      totalSizeBytes: up.totalSizeBytes,
      receivedBytes: up.receivedBytes,
      receivedChunkIndexes: up.receivedChunkIndexes,
      completedVideoId: up.completedVideoId,
    });
  });

  // Step 2: Upload binary chunk (validates true magic bytes on chunk 0!)
  app.put(
    '/api/vehicle/videos/upload/:uploadId/chunk',
    (req, res, next) => {
      const chunks: Buffer[] = [];
      let total = 0;
      const maxChunk = CHUNK_SIZE_BYTES + 256 * 1024;
      req.on('data', (d: Buffer) => {
        total += d.length;
        if (total > maxChunk) {
          res.status(413).json({ ok: false, error: 'حجم الجزء أكبر من المسموح.' });
          req.destroy();
          return;
        }
        chunks.push(d);
      });
      req.on('end', () => {
        if (!res.headersSent) {
          (req as express.Request & { rawChunkBuffer?: Buffer }).rawChunkBuffer = Buffer.concat(chunks);
          next();
        }
      });
      req.on('error', () => {
        if (!res.headersSent) res.status(400).json({ ok: false, error: 'تعذر استلام بيانات الجزء.' });
      });
    },
    (req, res) => {
      const ctx = requireAuth(req, res);
      if (!ctx) return;

      const up = vehicleStore.data.uploads[req.params.uploadId];
      if (!up || up.vehicleId !== ctx.vehicle.vehicleId) {
        res.status(404).json({ ok: false, error: 'جلسة الرفع غير موجودة.' });
        return;
      }
      if (up.completedVideoId) {
        res.status(409).json({ ok: false, error: 'تم إكمال هذه الجلسة مسبقًا.' });
        return;
      }

      const chunkIndex = Number(req.query.index);
      const maxChunks = Math.ceil(up.totalSizeBytes / CHUNK_SIZE_BYTES);
      if (!Number.isInteger(chunkIndex) || chunkIndex < 0 || chunkIndex >= maxChunks) {
        res.status(400).json({ ok: false, error: 'رقم الجزء غير صالح.' });
        return;
      }

      const buf = (req as express.Request & { rawChunkBuffer?: Buffer }).rawChunkBuffer;
      if (!buf || buf.length === 0) {
        res.status(400).json({ ok: false, error: 'الجزء المرسل فارغ.' });
        return;
      }

      const tmpFile = getTempUploadFilePath(up.uploadId);
      if (!tmpFile) {
        res.status(500).json({ ok: false, error: 'مسار رفع غير آمن.' });
        return;
      }

      // Strictly inspect REAL magic bytes on chunk 0
      if (chunkIndex === 0) {
        const detected = detectVideoContainerFromMagicBytes(buf);
        if (!detected) {
          try {
            if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
          } catch {
            // ignore
          }
          delete vehicleStore.data.uploads[up.uploadId];
          vehicleStore.audit({
            vehicleId: ctx.vehicle.vehicleId,
            actorDeviceId: ctx.device.deviceId,
            actorRole: ctx.session.role,
            action: 'video_upload_rejected',
            detail: `Rejected invalid magic bytes for ${up.originalFileName}`,
            ip: getClientIp(req),
          });
          vehicleStore.save();
          res.status(415).json({
            ok: false,
            error: 'تم رفض الملف: المحتوى الفعلي ليس فيديو صالحًا (فحص البصمة الثنائية فشل).',
          });
          return;
        }
        up.detectedMimeType = detected.mimeType;
        up.detectedExtension = detected.extension;
      }

      // Write chunk at exact offset for idempotent safe retry & resume
      const offset = chunkIndex * CHUNK_SIZE_BYTES;
      if (offset + buf.length > up.totalSizeBytes) {
        res.status(400).json({ ok: false, error: 'البيانات تتجاوز الحجم المعلن للملف.' });
        return;
      }

      const fd = fs.openSync(tmpFile, fs.existsSync(tmpFile) ? 'r+' : 'w+');
      try {
        fs.writeSync(fd, buf, 0, buf.length, offset);
      } finally {
        fs.closeSync(fd);
      }

      if (!up.receivedChunkIndexes.includes(chunkIndex)) {
        up.receivedChunkIndexes.push(chunkIndex);
        up.receivedChunkIndexes.sort((a, b) => a - b);
        up.receivedBytes += buf.length;
      }
      vehicleStore.save();

      res.json({
        ok: true,
        chunkIndex,
        receivedBytes: up.receivedBytes,
        totalSizeBytes: up.totalSizeBytes,
      });
    },
  );

  // Step 3: Verify completeness + SHA-256 + commit to private per-vehicle storage
  app.post('/api/vehicle/videos/upload/:uploadId/complete', (req, res) => {
    const ctx = requireAuth(req, res);
    if (!ctx) return;

    const up = vehicleStore.data.uploads[req.params.uploadId];
    if (!up || up.vehicleId !== ctx.vehicle.vehicleId) {
      res.status(404).json({ ok: false, error: 'جلسة الرفع غير موجودة.' });
      return;
    }

    const totalChunks = Math.ceil(up.totalSizeBytes / CHUNK_SIZE_BYTES);
    if (up.receivedChunkIndexes.length < totalChunks || !up.detectedMimeType || !up.detectedExtension) {
      res.status(400).json({
        ok: false,
        error: 'عملية النقل لم تكتمل بعد. لا يُضاف الفيديو قبل اكتمال التحقق من جميع الأجزاء.',
      });
      return;
    }

    const tmpFile = getTempUploadFilePath(up.uploadId);
    if (!tmpFile || !fs.existsSync(tmpFile)) {
      res.status(404).json({ ok: false, error: 'الملف المؤقت غير موجود.' });
      return;
    }

    const stat = fs.statSync(tmpFile);
    if (stat.size !== up.totalSizeBytes) {
      res.status(400).json({
        ok: false,
        error: 'فشل التحقق من سلامة الملف (عدم تطابق الحجم).',
      });
      return;
    }

    // Re-check SHA-256 integrity hash
    const hash = crypto.createHash('sha256');
    const fd = fs.openSync(tmpFile, 'r');
    const ioBuf = Buffer.alloc(64 * 1024);
    try {
      let bytesRead = 0;
      while ((bytesRead = fs.readSync(fd, ioBuf, 0, ioBuf.length, null)) > 0) {
        hash.update(bytesRead === ioBuf.length ? ioBuf : ioBuf.subarray(0, bytesRead));
      }
    } finally {
      fs.closeSync(fd);
    }
    const serverSha256 = hash.digest('hex');

    if (up.expectedSha256 && up.expectedSha256 !== serverSha256) {
      try {
        fs.unlinkSync(tmpFile);
      } catch {
        // ignore
      }
      delete vehicleStore.data.uploads[up.uploadId];
      vehicleStore.save();
      res.status(400).json({ ok: false, error: 'فشل التحقق من بصمة الملف (SHA-256). أعد الرفع.' });
      return;
    }

    const videoId = `vid_${crypto.randomBytes(12).toString('hex')}`;
    const storageKey = `${videoId}.${up.detectedExtension}`;
    const vehDir = getVehicleVideosDir(ctx.vehicle.vehicleId);
    const destPath = getVideoFilePath(ctx.vehicle.vehicleId, storageKey);
    if (!vehDir || !destPath) {
      res.status(500).json({ ok: false, error: 'فشل تأمين مسار التخزين.' });
      return;
    }

    fs.mkdirSync(vehDir, { recursive: true });
    fs.renameSync(tmpFile, destPath);
    try {
      fs.chmodSync(destPath, 0o600);
    } catch {
      // ignore on platforms without POSIX chmod
    }

    const nowIso = new Date().toISOString();
    const carOnline = isVehicleOnline(ctx.vehicle);
    const video: VideoRecord = {
      videoId,
      vehicleId: ctx.vehicle.vehicleId,
      title: up.title,
      originalFileName: up.originalFileName,
      mimeType: up.detectedMimeType,
      extension: up.detectedExtension,
      sizeBytes: up.totalSizeBytes,
      durationSec: up.durationSec,
      sha256: serverSha256,
      storageKey,
      syncStatus: ctx.session.role === 'vehicle' ? 'synced_car' : carOnline ? 'pending_car' : 'ready',
      carSyncedAt: ctx.session.role === 'vehicle' ? nowIso : null,
      deleteRequestedAt: null,
      createdAt: nowIso,
      updatedAt: nowIso,
      uploadedByDeviceId: ctx.device.deviceId,
    };

    vehicleStore.data.videos[videoId] = video;
    up.completedVideoId = videoId;
    delete vehicleStore.data.uploads[up.uploadId];

    vehicleStore.audit({
      vehicleId: ctx.vehicle.vehicleId,
      actorDeviceId: ctx.device.deviceId,
      actorRole: ctx.session.role,
      action: 'video_upload_completed',
      detail: `Committed verified ${video.mimeType} (${video.sizeBytes} B) ${videoId}`,
      ip: getClientIp(req),
    });
    vehicleStore.save();

    const serialized = serializeVideo(video);
    emitVehicleEvent(ctx.vehicle.vehicleId, 'video_added', { video: serialized, carOnline });

    res.status(201).json({
      ok: true,
      carOnline,
      video: serialized,
      message: carOnline
        ? 'تم التحقق من الملف وإرساله تلقائيًا إلى شاشة السيارة المتصلة.'
        : 'تم حفظ الملف مؤقتًا على الخادم. السيارة غير متصلة الآن — سيصل تلقائيًا عند عودة الاتصال.',
    });
  });

  // Cancel active upload and delete temp file immediately
  app.delete('/api/vehicle/videos/upload/:uploadId', (req, res) => {
    const ctx = requireAuth(req, res);
    if (!ctx) return;

    const up = vehicleStore.data.uploads[req.params.uploadId];
    if (!up || up.vehicleId !== ctx.vehicle.vehicleId) {
      res.status(404).json({ ok: false, error: 'جلسة الرفع غير موجودة.' });
      return;
    }
    const tmpFile = getTempUploadFilePath(up.uploadId);
    if (tmpFile && fs.existsSync(tmpFile)) {
      try {
        fs.unlinkSync(tmpFile);
      } catch {
        // ignore
      }
    }
    delete vehicleStore.data.uploads[up.uploadId];
    vehicleStore.save();
    res.json({ ok: true });
  });

  // Authenticated, ownership-checked video streaming (HTTP Range support)
  app.get('/api/vehicle/videos/:videoId/stream', (req, res) => {
    const ctx = authenticateRequest(req);
    if (!ctx) {
      res.status(401).json({ ok: false, error: 'غير مصرح. يلزم تسجيل الدخول.' });
      return;
    }

    const video = vehicleStore.data.videos[req.params.videoId];
    if (!video) {
      res.status(404).json({ ok: false, error: 'الفيديو غير موجود.' });
      return;
    }
    if (video.vehicleId !== ctx.vehicle.vehicleId) {
      vehicleStore.audit({
        vehicleId: ctx.vehicle.vehicleId,
        actorDeviceId: ctx.device.deviceId,
        actorRole: ctx.session.role,
        action: 'video_stream_denied',
        detail: `Denied cross-vehicle stream attempt for ${video.videoId}`,
        ip: getClientIp(req),
      });
      vehicleStore.save();
      res.status(403).json({ ok: false, error: 'لا تملك صلاحية الوصول إلى فيديو سيارة أخرى.' });
      return;
    }

    const filePath = getVideoFilePath(video.vehicleId, video.storageKey);
    if (!filePath || !fs.existsSync(filePath)) {
      res.status(404).json({ ok: false, error: 'ملف الفيديو غير متوفر على الخادم.' });
      return;
    }

    res.setHeader('Content-Type', video.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Video-SHA256', video.sha256);
    res.sendFile(filePath, { acceptRanges: true, dotfiles: 'ignore' });
  });

  // Rename video
  app.patch('/api/vehicle/videos/:videoId', (req, res) => {
    const ctx = requireAuth(req, res);
    if (!ctx) return;

    const video = vehicleStore.data.videos[req.params.videoId];
    if (!video) {
      res.status(404).json({ ok: false, error: 'الفيديو غير موجود.' });
      return;
    }
    if (video.vehicleId !== ctx.vehicle.vehicleId) {
      res.status(403).json({ ok: false, error: 'غير مصرح بتعديل فيديو سيارة أخرى.' });
      return;
    }

    const newTitle = sanitizeDisplayText(req.body?.title, 100);
    if (!newTitle) {
      res.status(400).json({ ok: false, error: 'اسم الفيديو لا يمكن أن يكون فارغًا.' });
      return;
    }
    video.title = newTitle;
    video.updatedAt = new Date().toISOString();

    vehicleStore.audit({
      vehicleId: ctx.vehicle.vehicleId,
      actorDeviceId: ctx.device.deviceId,
      actorRole: ctx.session.role,
      action: 'video_renamed',
      detail: `Renamed ${video.videoId} to "${newTitle}"`,
      ip: getClientIp(req),
    });
    vehicleStore.save();
    const serialized = serializeVideo(video);
    emitVehicleEvent(ctx.vehicle.vehicleId, 'video_updated', { video: serialized });
    res.json({ ok: true, video: serialized });
  });

  // Confirm vehicle permanently saved video offline
  app.post('/api/vehicle/videos/:videoId/ack-synced', (req, res) => {
    const ctx = requireAuth(req, res, { role: 'vehicle' });
    if (!ctx) return;

    const video = vehicleStore.data.videos[req.params.videoId];
    if (!video || video.vehicleId !== ctx.vehicle.vehicleId) {
      res.status(404).json({ ok: false, error: 'الفيديو غير موجود.' });
      return;
    }
    const nowIso = new Date().toISOString();
    video.syncStatus = 'synced_car';
    video.carSyncedAt = nowIso;
    video.updatedAt = nowIso;
    if (!ctx.vehicle.syncedVideoIds.includes(video.videoId)) {
      ctx.vehicle.syncedVideoIds.push(video.videoId);
    }
    vehicleStore.save();
    emitVehicleEvent(ctx.vehicle.vehicleId, 'video_updated', { video: serializeVideo(video) });
    res.json({ ok: true, video: serializeVideo(video) });
  });

  // Delete single video (honest offline handling!)
  app.delete('/api/vehicle/videos/:videoId', (req, res) => {
    const ctx = requireAuth(req, res);
    if (!ctx) return;

    const video = vehicleStore.data.videos[req.params.videoId];
    if (!video) {
      res.status(404).json({ ok: false, error: 'الفيديو غير موجود.' });
      return;
    }
    if (video.vehicleId !== ctx.vehicle.vehicleId) {
      res.status(403).json({ ok: false, error: 'غير مصرح بحذف فيديو سيارة أخرى.' });
      return;
    }

    const carOnline = isVehicleOnline(ctx.vehicle);
    const hardDeleteNow = ctx.session.role === 'vehicle' || carOnline || req.query.force === '1';

    if (hardDeleteNow) {
      removeVideoFileQuietly(video.vehicleId, video.storageKey);
      delete vehicleStore.data.videos[video.videoId];
      ctx.vehicle.syncedVideoIds = ctx.vehicle.syncedVideoIds.filter((id) => id !== video.videoId);
      vehicleStore.audit({
        vehicleId: ctx.vehicle.vehicleId,
        actorDeviceId: ctx.device.deviceId,
        actorRole: ctx.session.role,
        action: 'video_deleted',
        detail: `Deleted video ${video.videoId} (${video.title})`,
        ip: getClientIp(req),
      });
      vehicleStore.save();
      emitVehicleEvent(ctx.vehicle.vehicleId, 'video_deleted', {
        videoId: video.videoId,
        carOnline,
      });
      res.json({
        ok: true,
        videoId: video.videoId,
        carOnline,
        status: 'deleted',
        message: carOnline
          ? 'تم حذف الفيديو وإرسال أمر الحذف للسيارة المتصلة.'
          : 'تم حذف النسخة من الخادم.',
      });
      return;
    }

    // Car is offline: mark honestly as delete_pending so car removes its local copy on reconnect
    video.syncStatus = 'delete_pending';
    video.deleteRequestedAt = new Date().toISOString();
    video.updatedAt = video.deleteRequestedAt;
    vehicleStore.audit({
      vehicleId: ctx.vehicle.vehicleId,
      actorDeviceId: ctx.device.deviceId,
      actorRole: ctx.session.role,
      action: 'video_deleted',
      detail: `Queued delete_pending for ${video.videoId} (vehicle offline)`,
      ip: getClientIp(req),
    });
    vehicleStore.save();
    emitVehicleEvent(ctx.vehicle.vehicleId, 'video_updated', { video: serializeVideo(video) });
    res.json({
      ok: true,
      videoId: video.videoId,
      carOnline: false,
      status: 'delete_pending',
      message: 'السيارة غير متصلة الآن. تم جدولة حذف الفيديو وسيُنفذ فور عودة الاتصال بالسيارة.',
    });
  });

  // Bulk delete selected videos
  app.post('/api/vehicle/videos/bulk-delete', (req, res) => {
    const ctx = requireAuth(req, res);
    if (!ctx) return;

    const rawIds = Array.isArray(req.body?.videoIds) ? req.body.videoIds : [];
    const ids: string[] = Array.from(
      new Set<string>(rawIds.filter((id: unknown): id is string => typeof id === 'string' && /^vid_[a-f0-9]+$/.test(id))),
    ).slice(0, 100);

    if (ids.length === 0) {
      res.status(400).json({ ok: false, error: 'اختر فيديو واحدًا على الأقل للحذف.' });
      return;
    }

    const carOnline = isVehicleOnline(ctx.vehicle);
    const deleted: string[] = [];
    const pending: string[] = [];
    const denied: string[] = [];

    for (const id of ids) {
      const video = vehicleStore.data.videos[id];
      if (!video) continue;
      if (video.vehicleId !== ctx.vehicle.vehicleId) {
        denied.push(id);
        continue;
      }
      if (ctx.session.role === 'vehicle' || carOnline) {
        removeVideoFileQuietly(video.vehicleId, video.storageKey);
        delete vehicleStore.data.videos[id];
        ctx.vehicle.syncedVideoIds = ctx.vehicle.syncedVideoIds.filter((x) => x !== id);
        deleted.push(id);
        emitVehicleEvent(ctx.vehicle.vehicleId, 'video_deleted', { videoId: id, carOnline });
      } else {
        video.syncStatus = 'delete_pending';
        video.deleteRequestedAt = new Date().toISOString();
        video.updatedAt = video.deleteRequestedAt;
        pending.push(id);
        emitVehicleEvent(ctx.vehicle.vehicleId, 'video_updated', { video: serializeVideo(video) });
      }
    }

    vehicleStore.audit({
      vehicleId: ctx.vehicle.vehicleId,
      actorDeviceId: ctx.device.deviceId,
      actorRole: ctx.session.role,
      action: 'video_bulk_deleted',
      detail: `Bulk delete: ${deleted.length} deleted, ${pending.length} pending, ${denied.length} denied`,
      ip: getClientIp(req),
    });
    vehicleStore.save();

    res.json({
      ok: true,
      carOnline,
      deleted,
      pending,
      denied,
      message: carOnline
        ? `تم حذف ${deleted.length} فيديو وإبلاغ السيارة المتصلة.`
        : `السيارة غير متصلة الآن — تم جدولة حذف ${pending.length} فيديو عند عودة الاتصال.`,
    });
  });

  // Security audit log strictly scoped to this vehicle
  app.get('/api/vehicle/audit', (req, res) => {
    const ctx = requireAuth(req, res);
    if (!ctx) return;

    const entries = vehicleStore.data.auditLogs
      .filter((a) => a.vehicleId === ctx.vehicle.vehicleId)
      .slice(0, 60);

    res.json({ ok: true, items: entries });
  });
}
