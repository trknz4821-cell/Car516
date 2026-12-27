import crypto from 'crypto';
import express from 'express';
import path from 'path';
import fs from 'fs';
import { execFile } from 'child_process';
import { fileURLToPath } from 'url';
import JSZip from 'jszip';
import { GoogleGenAI } from '@google/genai';
import { AUDIO_CATALOG, AUDIO_CATALOG_MAP } from './src/data/audioCatalog.ts';
import { ALLOWED_RADIO_HOSTS } from './src/data/radioStations.ts';
import { cleanIcyField, parseIcyMetadataBlock, repairUtf8Mojibake } from './src/utils/radioMeta.ts';
import { buildWeatherFromOpenMeteo } from './src/utils/weatherLogic.ts';
import { registerVehicleRoutes } from './server/vehicleRoutes.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

// Durable APK storage in releases/ (outside .gitignore so deployments & shared previews keep the real APK)
const RELEASES_DIR = path.resolve(__dirname, 'releases');
const PRIVATE_DIR = path.resolve(__dirname, 'private');
const APK_FILE_NAME = 'DRIVE-OS.apk';
const RELEASES_APK_PATH = path.join(RELEASES_DIR, APK_FILE_NAME);
const PRIVATE_APK_PATH = path.join(PRIVATE_DIR, APK_FILE_NAME);
const APK_META = {
  version: '2.0.1',
  versionCode: 9,
  packageName: 'com.driveos.launcher',
  minAndroid: 'Android 5.0 (API 21)+',
  targetAndroid: 'Android 14 (API 34)',
};

function resolveApkPath(): string | null {
  if (fs.existsSync(RELEASES_APK_PATH)) return RELEASES_APK_PATH;
  if (fs.existsSync(PRIVATE_APK_PATH)) return PRIVATE_APK_PATH;
  return null;
}

interface ApkVerificationResult {
  available: boolean;
  verified: boolean;
  fileName: string;
  version: string;
  versionCode: number;
  packageName: string;
  sizeBytes: number;
  sizeLabel: string;
  sha256: string;
  minAndroid: string;
  targetAndroid: string;
  signed: boolean;
  signatureScheme: string;
  updatedAt: string;
  downloadUrl: string;
  directUrl: string;
  error?: string;
}

let cachedApkKey = '';
let cachedApkResult: ApkVerificationResult | null = null;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

function detectApkSigningBlockV2V3(buffer: Buffer): boolean {
  const minEocdOffset = Math.max(0, buffer.length - 65557);
  let eocdOffset = -1;
  for (let i = buffer.length - 22; i >= minEocdOffset; i--) {
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1 || eocdOffset + 20 > buffer.length) return false;
  const centralDirOffset = buffer.readUInt32LE(eocdOffset + 16);
  if (centralDirOffset < 32 || centralDirOffset > buffer.length) return false;
  const magic = buffer.subarray(centralDirOffset - 16, centralDirOffset).toString('ascii');
  if (magic !== 'APK Sig Block 42') return false;
  const sizeFooter = buffer.readBigUInt64LE(centralDirOffset - 24);
  const blockStart = centralDirOffset - Number(sizeFooter) - 8;
  if (blockStart < 0 || blockStart + 8 > buffer.length) return false;
  const sizeHeader = buffer.readBigUInt64LE(blockStart);
  return sizeHeader === sizeFooter;
}

async function verifyLocalApk(): Promise<ApkVerificationResult & { resolvedPath: string | null }> {
  const apkPath = resolveApkPath();
  if (!apkPath) {
    return {
      resolvedPath: null,
      available: false,
      verified: false,
      fileName: APK_FILE_NAME,
      version: APK_META.version,
      versionCode: APK_META.versionCode,
      packageName: APK_META.packageName,
      sizeBytes: 0,
      sizeLabel: '0 B',
      sha256: '',
      minAndroid: APK_META.minAndroid,
      targetAndroid: APK_META.targetAndroid,
      signed: false,
      signatureScheme: '',
      updatedAt: '',
      downloadUrl: '/api/download/apk',
      directUrl: `/download/${APK_FILE_NAME}`,
      error: 'APK file not found on server',
    };
  }

  const stat = fs.statSync(apkPath);
  const cacheKey = `${apkPath}:${stat.size}:${stat.mtimeMs}`;
  if (cachedApkResult && cachedApkKey === cacheKey) {
    return { ...cachedApkResult, resolvedPath: apkPath };
  }

  try {
    const buffer = fs.readFileSync(apkPath);
    const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
    const zip = await JSZip.loadAsync(buffer);
    const hasManifest = Boolean(zip.file('AndroidManifest.xml'));
    const hasDex = Boolean(zip.file('classes.dex'));
    const hasResources = Boolean(zip.file('resources.arsc'));
    const hasV2V3Block = detectApkSigningBlockV2V3(buffer);
    const hasV1Cert = Object.keys(zip.files).some((name) =>
      /^META-INF\/.+\.(RSA|DSA|EC)$/i.test(name),
    );
    const signed = hasV2V3Block || hasV1Cert;
    const signatureScheme = hasV2V3Block
      ? 'APK Signature Scheme v2/v3'
      : hasV1Cert
        ? 'JAR Signature v1'
        : '';
    const verified = hasManifest && hasDex && hasResources && signed && stat.size > 0;
    const result: ApkVerificationResult = {
      available: stat.size > 0,
      verified,
      fileName: APK_FILE_NAME,
      version: APK_META.version,
      versionCode: APK_META.versionCode,
      packageName: APK_META.packageName,
      sizeBytes: stat.size,
      sizeLabel: formatBytes(stat.size),
      sha256,
      minAndroid: APK_META.minAndroid,
      targetAndroid: APK_META.targetAndroid,
      signed,
      signatureScheme,
      updatedAt: stat.mtime.toISOString(),
      downloadUrl: '/api/download/apk',
      directUrl: `/download/${APK_FILE_NAME}`,
      ...(verified ? {} : { error: 'APK integrity or signature check failed' }),
    };
    cachedApkKey = cacheKey;
    cachedApkResult = result;
    return { ...result, resolvedPath: apkPath };
  } catch (error) {
    return {
      resolvedPath: apkPath,
      available: false,
      verified: false,
      fileName: APK_FILE_NAME,
      version: APK_META.version,
      versionCode: APK_META.versionCode,
      packageName: APK_META.packageName,
      sizeBytes: stat.size,
      sizeLabel: formatBytes(stat.size),
      sha256: '',
      minAndroid: APK_META.minAndroid,
      targetAndroid: APK_META.targetAndroid,
      signed: false,
      signatureScheme: '',
      updatedAt: stat.mtime.toISOString(),
      downloadUrl: '/api/download/apk',
      directUrl: `/download/${APK_FILE_NAME}`,
      error: error instanceof Error ? error.message : 'Failed to inspect APK',
    };
  }
}

function getClientIp(req: express.Request): string {
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) return xff.split(',')[0].trim();
  return req.socket.remoteAddress || 'unknown';
}

// Light abuse rate limiter for free API endpoints
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  if (rateBuckets.size > 2000) {
    for (const [k, v] of rateBuckets.entries()) {
      if (v.resetAt < now) rateBuckets.delete(k);
    }
  }
  const bucket = rateBuckets.get(key);
  if (!bucket || bucket.resetAt < now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (bucket.count >= maxRequests) return false;
  bucket.count += 1;
  return true;
}

// Persistent audio cache directory for synthesized authentic Arabic voiceovers
const AUDIO_CACHE_DIR = path.resolve(__dirname, 'releases', 'audio-cache');
const AUDIO_VOICE_STYLE =
  'Deep, warm, resonant, authoritative Classical Arabic male narrator voice in a calm, dignified, serene, and luxurious prestige commercial style. Crystal-clear Modern Standard Arabic (Fusha) pronunciation honoring every diacritic (tashkeel), letter articulation point (makharij), and natural measured breath pause at punctuation. Reverent, reassuring, soothing, and unhurried—suitable for Islamic supplications and remembrances. Never robotic, never flat, never rushed, never shouting. Original vocal performance.';

const GEMINI_API_KEY = process.env.GEMINI_API_KEY?.trim() || '';
// Audio TTS & transcription require v1beta (@google/genai >= 3 defaults to v1).
const audioAi = GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: GEMINI_API_KEY,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

const ALLOWED_AUDIO_MIMES = new Set([
  'audio/webm',
  'audio/mp4',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/ogg',
  'audio/m4a',
  'audio/x-m4a',
]);

function sanitizeTtsText(verbatimArabic: string): string {
  // Replace non-spoken Quranic pause/ornament symbols with subtle breath pauses
  // while keeping EVERY Arabic word, letter, and diacritic completely intact.
  return verbatimArabic
    .replace(/\u06DD/g, '، ')
    .replace(/[\u06D6-\u06DC\u06DE-\u06ED]/g, ' ')
    .replace(/\s+،/g, '،')
    .replace(/،\s*،+/g, '،')
    .replace(/\s+/g, ' ')
    .trim();
}

function safeAudioCachePath(id: string, ext: 'wav' | 'mp3' = 'wav'): string {
  const safeId = id.replace(/[^a-zA-Z0-9_-]/g, '');
  return path.join(AUDIO_CACHE_DIR, `${safeId}.${ext}`);
}

function hasValidWavHeader(buf: Buffer): boolean {
  return (
    buf.length > 44 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WAVE'
  );
}

const mp3TranscodeInFlight = new Map<string, Promise<string | null>>();

function ensureMp3FromWav(id: string, wavPath: string): Promise<string | null> {
  const mp3Path = safeAudioCachePath(id, 'mp3');
  try {
    if (fs.existsSync(mp3Path) && fs.statSync(mp3Path).size > 256) {
      return Promise.resolve(mp3Path);
    }
  } catch {
    // proceed to transcode
  }

  const inflight = mp3TranscodeInFlight.get(id);
  if (inflight) return inflight;

  const task = new Promise<string | null>((resolve) => {
    fs.mkdirSync(AUDIO_CACHE_DIR, { recursive: true });
    const tmpPath = `${mp3Path}.${process.pid}.${Date.now()}.tmp.mp3`;
    execFile(
      'ffmpeg',
      ['-y', '-loglevel', 'error', '-i', wavPath, '-vn', '-ar', '44100', '-ac', '1', '-codec:a', 'libmp3lame', '-b:a', '96k', tmpPath],
      { timeout: 25_000 },
      (err) => {
        if (err) {
          try { fs.rmSync(tmpPath, { force: true }); } catch { /* ignore */ }
          resolve(null);
          return;
        }
        try {
          if (fs.existsSync(tmpPath) && fs.statSync(tmpPath).size > 256) {
            fs.renameSync(tmpPath, mp3Path);
            resolve(mp3Path);
            return;
          }
          fs.rmSync(tmpPath, { force: true });
        } catch {
          // ignore
        }
        resolve(null);
      },
    );
  }).finally(() => {
    mp3TranscodeInFlight.delete(id);
  });

  mp3TranscodeInFlight.set(id, task);
  return task;
}

const ttsInFlight = new Map<string, Promise<{ wavBuffer: Buffer; modelUsed: string }>>();

async function synthesizeAuthenticArabicWav(id: string, textAr: string): Promise<{ wavBuffer: Buffer; modelUsed: string }> {
  if (!audioAi) {
    const err = new Error('Voice synthesis service is not configured on the server.');
    (err as Error & { statusCode?: number; code?: string }).statusCode = 503;
    (err as Error & { statusCode?: number; code?: string }).code = 'TTS_NOT_CONFIGURED';
    throw err;
  }

  const spokenText = sanitizeTtsText(textAr);
  const attempts: Array<{ model: string; run: () => Promise<Buffer | null> }> = [
    {
      model: 'gemini-3.8-flash-lite-tts',
      run: async () => {
        const interaction = await audioAi.interactions.create({
          model: 'gemini-3.8-flash-lite-tts',
          input: [
            {
              type: 'text',
              text: spokenText,
              annotations: [
                {
                  type: 'speech_metadata',
                  style: AUDIO_VOICE_STYLE,
                },
              ],
            },
          ],
          response_format: { type: 'audio' },
          generation_config: {
            speech_config: [
              {
                language: 'ar-SA',
                voice: 'Charon',
              },
            ],
          },
          store: false,
        });
        const data = interaction.output_audio?.data;
        return data ? Buffer.from(data, 'base64') : null;
      },
    },
    {
      model: 'gemini-3.8-flash-tts',
      run: async () => {
        const interaction = await audioAi.interactions.create({
          model: 'gemini-3.8-flash-tts',
          input: [
            {
              type: 'text',
              text: `Narrator: ${spokenText}`,
              annotations: [
                {
                  type: 'speech_metadata',
                  speaker: 'Narrator',
                  style: AUDIO_VOICE_STYLE,
                },
              ],
            },
          ],
          response_format: { type: 'audio' },
          generation_config: {
            speech_config: {
              speakers: [{ speaker: 'Narrator', voice: 'Charon' }],
            },
          },
          store: false,
        });
        const data = interaction.output_audio?.data;
        return data ? Buffer.from(data, 'base64') : null;
      },
    },
  ];

  let lastError: unknown = null;
  for (const attempt of attempts) {
    try {
      const buf = await attempt.run();
      if (buf && hasValidWavHeader(buf)) {
        fs.mkdirSync(AUDIO_CACHE_DIR, { recursive: true });
        const target = safeAudioCachePath(id);
        const tmp = `${target}.${process.pid}.${Date.now()}.tmp`;
        fs.writeFileSync(tmp, buf);
        fs.renameSync(tmp, target);
        return { wavBuffer: buf, modelUsed: attempt.model };
      }
      lastError = new Error(`Model ${attempt.model} returned invalid or empty audio`);
    } catch (error) {
      lastError = error;
      const msg = error instanceof Error ? error.message : String(error);
      // Do not retry on explicit auth/quota errors
      if (/401|403|api key|quota|429/i.test(msg)) {
        break;
      }
    }
  }

  const finalMsg = lastError instanceof Error ? lastError.message : 'Speech synthesis failed';
  const err = new Error(finalMsg);
  const statusMatch = /\b(400|401|403|404|429|500|502|503)\b/.exec(finalMsg);
  (err as Error & { statusCode?: number }).statusCode = statusMatch ? Number(statusMatch[1]) : 502;
  throw err;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  const defaultJsonParser = express.json({ limit: '1mb' });
  app.use((req, res, next) => {
    if (
      req.path === '/api/audio/transcribe' ||
      (req.path.startsWith('/api/vehicle/videos/upload/') && req.path.endsWith('/chunk'))
    ) {
      next();
      return;
    }
    defaultJsonParser(req, res, next);
  });

  // Register unique vehicle accounts, QR pairing, SSE events, and private chunked video routes
  registerVehicleRoutes(app);

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'DRIVE OS API',
      version: APK_META.version,
      free: true,
      timestamp: new Date().toISOString(),
    });
  });

  // Verified APK metadata endpoint (100% free platform)
  app.get('/api/apk-status', async (_req, res) => {
    const { resolvedPath: _ignored, ...status } = await verifyLocalApk();
    res.setHeader('Cache-Control', 'no-store');
    res.json(status);
  });

  // FREE DIRECT APK DOWNLOAD — zero login, zero payment, zero ZIP, supports GET + HEAD + Range
  const streamFreeApk: express.RequestHandler = async (req, res) => {
    if (req.method !== 'HEAD') {
      const ip = getClientIp(req);
      if (!checkRateLimit(`apk:${ip}`, 40, 60_000)) {
        res.status(429).json({
          error: 'Too many download requests. Please try again in a minute.',
        });
        return;
      }
    }
    const status = await verifyLocalApk();
    if (!status.verified || !status.resolvedPath) {
      res.status(404).json({
        error: status.error || 'DRIVE-OS.apk is not available right now.',
      });
      return;
    }

    res.setHeader('Content-Type', 'application/vnd.android.package-archive');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${APK_FILE_NAME}"; filename*=UTF-8''${APK_FILE_NAME}`,
    );
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'no-cache, must-revalidate');
    res.setHeader('X-APK-SHA256', status.sha256);
    res.setHeader('X-APK-Version', status.version);
    res.setHeader(
      'Access-Control-Expose-Headers',
      'Content-Disposition, Content-Length, X-APK-SHA256, X-APK-Version',
    );

    if (req.method === 'HEAD') {
      res.setHeader('Content-Length', String(status.sizeBytes));
      res.status(200).end();
      return;
    }

    res.sendFile(
      status.resolvedPath,
      {
        acceptRanges: true,
        dotfiles: 'ignore',
      },
      (err) => {
        if (err && !res.headersSent) {
          res.status(500).json({ error: 'Failed to stream DRIVE-OS.apk' });
        }
      },
    );
  };

  for (const route of [
    '/api/download/apk',
    '/api/download/DRIVE-OS.apk',
    '/download/DRIVE-OS.apk',
    '/DRIVE-OS.apk',
  ]) {
    app.get(route, streamFreeApk);
    app.head(route, streamFreeApk);
  }

  // In-memory short-lived caches + in-flight deduplication to stop redundant upstream requests
  const weatherCache = new Map<string, { expiresAt: number; payload: unknown }>();
  const weatherInFlight = new Map<string, Promise<unknown>>();
  const prayerCache = new Map<string, { expiresAt: number; payload: unknown }>();
  const prayerInFlight = new Map<string, Promise<unknown>>();

  // Real Open-Meteo hyper-local weather proxy (current + feels-like + rain + alerts + 24h hourly + 7d daily)
  app.get('/api/weather', async (req, res) => {
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);
    const cityName = typeof req.query.city === 'string' ? req.query.city.trim().slice(0, 80) : '';
    const force = req.query.force === '1';
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
      res.status(400).json({ error: 'Invalid coordinates' });
      return;
    }
    const cacheKey = `${lat.toFixed(2)},${lon.toFixed(2)}`;
    if (!force) {
      const hit = weatherCache.get(cacheKey);
      if (hit && hit.expiresAt > Date.now()) {
        res.json({ ...(hit.payload as Record<string, unknown>), cityName });
        return;
      }
    }

    try {
      let pending = weatherInFlight.get(cacheKey);
      if (!pending || force) {
        const url =
          `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}` +
          `&current=temperature_2m,apparent_temperature,relative_humidity_2m,is_day,precipitation,rain,showers,weather_code,wind_speed_10m` +
          `&hourly=temperature_2m,precipitation_probability,precipitation,rain,showers,weather_code,is_day` +
          `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max` +
          `&forecast_days=7&timezone=auto`;
        pending = (async () => {
          const response = await fetch(url, { signal: AbortSignal.timeout(9000) });
          if (!response.ok) throw new Error(`Weather API responded with ${response.status}`);
          const raw = (await response.json()) as Record<string, unknown>;
          const payload = buildWeatherFromOpenMeteo(raw, cityName, lat, lon);
          weatherCache.set(cacheKey, { expiresAt: Date.now() + 5 * 60_000, payload });
          if (weatherCache.size > 200) {
            const oldest = weatherCache.keys().next().value;
            if (oldest) weatherCache.delete(oldest);
          }
          return payload;
        })().finally(() => {
          weatherInFlight.delete(cacheKey);
        });
        weatherInFlight.set(cacheKey, pending);
      }

      const payload = (await pending) as Record<string, unknown>;
      res.json({ ...payload, cityName });
    } catch (error) {
      res.status(502).json({
        error: 'Weather service unavailable',
        detail: error instanceof Error ? error.message : 'Network error',
      });
    }
  });

  // Live AlAdhan prayer times proxy (Umm Al-Qura method=4 default for Saudi Arabia)
  app.get('/api/prayer-times', async (req, res) => {
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);
    const methodId = typeof req.query.method === 'string' ? req.query.method.trim() : 'umm_al_qura';
    const schoolParam = req.query.school === 'hanafi' ? 1 : 0;
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
      res.status(400).json({ error: 'Invalid coordinates' });
      return;
    }
    const methodMap: Record<string, number> = {
      umm_al_qura: 4,
      mwl: 3,
      egyptian: 5,
      karachi: 1,
      isna: 2,
      gulf: 8,
    };
    const aladhanMethod = methodMap[methodId] ?? 4;
    const rawDate =
      typeof req.query.date === 'string' && /^\d{2}-\d{2}-\d{4}$/.test(req.query.date)
        ? req.query.date
        : (() => {
            const now = new Date();
            return `${String(now.getDate()).padStart(2, '0')}-${String(now.getMonth() + 1).padStart(2, '0')}-${now.getFullYear()}`;
          })();
    const cacheKey = `${lat.toFixed(2)},${lon.toFixed(2)},${rawDate},${aladhanMethod},${schoolParam}`;
    const hit = prayerCache.get(cacheKey);
    if (hit && hit.expiresAt > Date.now()) {
      res.json(hit.payload);
      return;
    }

    try {
      let pending = prayerInFlight.get(cacheKey);
      if (!pending) {
        const url = `https://api.aladhan.com/v1/timings/${rawDate}?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&method=${aladhanMethod}&school=${schoolParam}`;
        pending = (async () => {
          const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
          if (!response.ok) throw new Error(`AlAdhan responded with ${response.status}`);
          const json = (await response.json()) as {
            data?: {
              timings?: Record<string, string>;
              meta?: { timezone?: string; method?: { id?: number; name?: string } };
            };
          };
          const t = json?.data?.timings;
          if (!t || !t.Fajr || !t.Dhuhr || !t.Asr || !t.Maghrib || !t.Isha) {
            throw new Error('Incomplete prayer timings payload');
          }
          const cleanTime = (v: string | undefined) => (v || '').split(' ')[0].trim();
          const payload = {
            ok: true,
            source: 'AlAdhan API',
            methodId: aladhanMethod,
            methodName: json?.data?.meta?.method?.name || 'Umm Al-Qura University, Makkah',
            timezone: json?.data?.meta?.timezone || 'Asia/Riyadh',
            date: rawDate,
            timings: {
              fajr: cleanTime(t.Fajr),
              sunrise: cleanTime(t.Sunrise),
              dhuhr: cleanTime(t.Dhuhr),
              asr: cleanTime(t.Asr),
              maghrib: cleanTime(t.Maghrib),
              isha: cleanTime(t.Isha),
            },
            fetchedAt: new Date().toISOString(),
          };
          prayerCache.set(cacheKey, { expiresAt: Date.now() + 6 * 3600_000, payload });
          if (prayerCache.size > 300) {
            const oldest = prayerCache.keys().next().value;
            if (oldest) prayerCache.delete(oldest);
          }
          return payload;
        })().finally(() => {
          prayerInFlight.delete(cacheKey);
        });
        prayerInFlight.set(cacheKey, pending);
      }

      const payload = await pending;
      res.json(payload);
    } catch (error) {
      res.status(502).json({
        error: 'AlAdhan service unavailable',
        detail: error instanceof Error ? error.message : 'Network error',
      });
    }
  });

  // Live Geocoding proxy (Open-Meteo Geocoding) for unlisted Saudi villages, districts, or international cities
  app.get('/api/geocode', async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 80) : '';
    const lang = req.query.lang === 'en' ? 'en' : 'ar';
    if (q.length < 2) {
      res.json({ results: [] });
      return;
    }
    try {
      const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=8&language=${lang}&format=json`;
      const response = await fetch(url, { signal: AbortSignal.timeout(7000) });
      if (!response.ok) throw new Error(`Geocoding responded with ${response.status}`);
      const json = (await response.json()) as {
        results?: Array<{
          id?: number;
          name?: string;
          admin1?: string;
          country?: string;
          country_code?: string;
          latitude?: number;
          longitude?: number;
        }>;
      };
      const results = (json.results || [])
        .filter((r) => typeof r.latitude === 'number' && typeof r.longitude === 'number' && r.name)
        .sort((a, b) => (a.country_code === 'SA' ? -1 : b.country_code === 'SA' ? 1 : 0))
        .map((r) => ({
          id: `geo_${r.id ?? `${r.latitude}_${r.longitude}`}`,
          nameAr: r.name!,
          nameEn: r.name!,
          regionAr: r.admin1 || '',
          regionEn: r.admin1 || '',
          countryAr: r.country_code === 'SA' ? 'السعودية' : r.country || '',
          countryEn: r.country || '',
          latitude: Number(r.latitude!.toFixed(4)),
          longitude: Number(r.longitude!.toFixed(4)),
          timezoneOffsetHours: 3,
        }));
      res.json({ results });
    } catch {
      res.json({ results: [] });
    }
  });

  // Safe HTTPS ICY metadata inspector for allowlisted live radio stations only
  app.get('/api/radio/meta', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      res.status(400).json({ error: 'Invalid stream URL' });
      return;
    }
    if (parsed.protocol !== 'https:' || !ALLOWED_RADIO_HOSTS.has(parsed.hostname.toLowerCase())) {
      res.status(403).json({ error: 'Host not in verified radio allowlist' });
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    try {
      const response = await fetch(parsed.toString(), {
        headers: { 'User-Agent': 'DRIVE-OS/2.0', 'Icy-MetaData': '1' },
        signal: controller.signal,
      });
      if (!response.ok) {
        res.json({ ok: false, stationName: '', streamTitle: '', genre: '', contentType: '', reachable: false });
        return;
      }
      const contentType = response.headers.get('content-type') || '';
      const rawIcyName = response.headers.get('icy-name');
      const rawIcyGenre = response.headers.get('icy-genre');
      const metaInt = Number(response.headers.get('icy-metaint') || 0);
      let streamTitle = '';
      if (metaInt > 0 && metaInt <= 131072 && response.body) {
        const reader = response.body.getReader();
        const chunks: Uint8Array[] = [];
        let collected = 0;
        const maxNeeded = metaInt + 1 + 4080;
        while (collected < maxNeeded) {
          const { value, done } = await reader.read();
          if (done || !value) break;
          chunks.push(value);
          collected += value.byteLength;
          if (collected >= metaInt + 1) {
            const merged = Buffer.concat(chunks);
            const metaLen = merged[metaInt] * 16;
            if (metaLen === 0 || collected >= metaInt + 1 + metaLen) {
              if (metaLen > 0) {
                const rawMeta = merged.subarray(metaInt + 1, metaInt + 1 + metaLen).toString('utf8');
                streamTitle = repairUtf8Mojibake(parseIcyMetadataBlock(rawMeta));
              }
              break;
            }
          }
        }
        reader.cancel().catch(() => {});
      }
      res.setHeader('Cache-Control', 'no-store');
      res.json({
        ok: true,
        reachable: true,
        contentType,
        stationName: repairUtf8Mojibake(cleanIcyField(rawIcyName)),
        streamTitle,
        genre: repairUtf8Mojibake(cleanIcyField(rawIcyGenre)),
        fetchedAt: new Date().toISOString(),
      });
    } catch {
      res.json({ ok: false, stationName: '', streamTitle: '', genre: '', contentType: '', reachable: false });
    } finally {
      clearTimeout(timer);
    }
  });

  // Catalog of authentic Arabic audio clips (Travel Dua + Morning & Evening Adhkar)
  app.get('/api/audio/catalog', (_req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    const items = AUDIO_CATALOG.map((entry) => {
      const mp3Path = safeAudioCachePath(entry.id, 'mp3');
      const wavPath = safeAudioCachePath(entry.id, 'wav');
      let cached = false;
      let sizeBytes = 0;
      let format: 'mp3' | 'wav' | null = null;
      try {
        if (fs.existsSync(mp3Path)) {
          const stat = fs.statSync(mp3Path);
          if (stat.size > 256) {
            cached = true;
            sizeBytes = stat.size;
            format = 'mp3';
          }
        }
        if (!cached && fs.existsSync(wavPath)) {
          const stat = fs.statSync(wavPath);
          if (stat.size > 44) {
            cached = true;
            sizeBytes = stat.size;
            format = 'wav';
          }
        }
      } catch {
        // ignore stat errors
      }
      return {
        id: entry.id,
        section: entry.section,
        titleAr: entry.titleAr,
        titleEn: entry.titleEn,
        cached,
        format,
        sizeBytes,
      };
    });
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      engineAvailable: Boolean(audioAi),
      defaultFormat: 'mp3',
      totalItems: items.length,
      cachedItems: items.filter((it) => it.cached).length,
      items,
    });
  });

  // Allowlisted authentic Arabic male voiceover TTS endpoint serving universal MP3 (44.1kHz) by default
  app.options('/api/audio/tts', (_req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Range, Content-Type');
    res.status(204).end();
  });

  app.get('/api/audio/tts', async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Expose-Headers', 'Content-Length, Content-Range, Accept-Ranges, X-Audio-Format, X-Audio-Source');

    const id = typeof req.query.id === 'string' ? req.query.id.trim() : '';
    const requestedFormat = req.query.format === 'wav' ? 'wav' : 'mp3';
    const entry = AUDIO_CATALOG_MAP.get(id);
    if (!entry) {
      res.status(404).json({ ok: false, error: 'معرّف الذكر أو الدعاء غير معتمد.' });
      return;
    }

    const sendAudioFile = (filePath: string, mime: string, fmt: string, source: string) => {
      res.setHeader('Content-Type', mime);
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.setHeader('X-Audio-Format', fmt);
      res.setHeader('X-Audio-Source', source);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.sendFile(filePath, { acceptRanges: true, dotfiles: 'ignore' });
    };

    const mp3CachePath = safeAudioCachePath(entry.id, 'mp3');
    const wavCachePath = safeAudioCachePath(entry.id, 'wav');

    // Fast path: serve existing universal MP3 directly (with byte-range seeking)
    try {
      if (requestedFormat === 'mp3' && fs.existsSync(mp3CachePath) && fs.statSync(mp3CachePath).size > 256) {
        sendAudioFile(mp3CachePath, 'audio/mpeg', 'mp3', 'cache');
        return;
      }
      if (fs.existsSync(wavCachePath) && fs.statSync(wavCachePath).size > 44) {
        if (requestedFormat === 'mp3') {
          const converted = await ensureMp3FromWav(entry.id, wavCachePath);
          if (converted) {
            sendAudioFile(converted, 'audio/mpeg', 'mp3', 'cache');
            return;
          }
        }
        sendAudioFile(wavCachePath, 'audio/wav', 'wav', 'cache');
        return;
      }
    } catch {
      // continue to generation
    }

    const ip = getClientIp(req);
    if (!checkRateLimit(`tts:${ip}`, 35, 60_000)) {
      res.status(429).json({
        ok: false,
        error: 'تم تجاوز حد طلبات توليد الصوت مؤقتاً. حاول بعد دقيقة.',
      });
      return;
    }

    try {
      let pending = ttsInFlight.get(entry.id);
      if (!pending) {
        pending = synthesizeAuthenticArabicWav(entry.id, entry.textAr).finally(() => {
          ttsInFlight.delete(entry.id);
        });
        ttsInFlight.set(entry.id, pending);
      }
      const { wavBuffer, modelUsed } = await pending;
      res.setHeader('X-Audio-Model', modelUsed);

      if (requestedFormat === 'mp3') {
        const converted = await ensureMp3FromWav(entry.id, wavCachePath);
        if (converted) {
          sendAudioFile(converted, 'audio/mpeg', 'mp3', 'generated');
          return;
        }
      }

      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Content-Length', String(wavBuffer.length));
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.setHeader('X-Audio-Format', 'wav');
      res.setHeader('X-Audio-Source', 'generated');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.status(200).send(wavBuffer);
    } catch (error) {
      const errObj = error as Error & { statusCode?: number; code?: string };
      const status = errObj.statusCode && errObj.statusCode >= 400 && errObj.statusCode < 600
        ? errObj.statusCode
        : 502;
      console.error(`[audio/tts] failed for ${entry.id}:`, errObj.message);
      res.status(status).json({
        ok: false,
        code: errObj.code || 'TTS_FAILED',
        error:
          status === 503
            ? 'خدمة الصوت الفاخر غير مهيأة حالياً على الخادم.'
            : 'تعذّر توليد التسجيل الصوتي الآن. حاول مرة أخرى لاحقاً.',
        detail: errObj.message,
      });
    }
  });

  // Arabic speech transcription endpoint for user-consented recitation comparison
  app.post(
    '/api/audio/transcribe',
    express.json({ limit: '6mb' }),
    async (req, res) => {
      if (!audioAi) {
        res.status(503).json({
          ok: false,
          code: 'STT_NOT_CONFIGURED',
          error: 'خدمة التسميع الآلي غير متوفرة حالياً.',
        });
        return;
      }

      const ip = getClientIp(req);
      if (!checkRateLimit(`stt:${ip}`, 20, 60_000)) {
        res.status(429).json({
          ok: false,
          error: 'تم تجاوز حد طلبات التسميع مؤقتاً. حاول بعد دقيقة.',
        });
        return;
      }

      const body = req.body as {
        audioBase64?: unknown;
        mimeType?: unknown;
        expectedId?: unknown;
      };
      const rawBase64 = typeof body?.audioBase64 === 'string' ? body.audioBase64.trim() : '';
      const rawMime = typeof body?.mimeType === 'string' ? body.mimeType.split(';')[0].trim().toLowerCase() : 'audio/webm';
      const expectedId = typeof body?.expectedId === 'string' ? body.expectedId.trim() : '';

      if (!rawBase64) {
        res.status(400).json({ ok: false, error: 'الملف الصوتي فارغ.' });
        return;
      }
      if (!ALLOWED_AUDIO_MIMES.has(rawMime)) {
        res.status(400).json({ ok: false, error: 'صيغة الصوت غير مدعومة.' });
        return;
      }
      if (expectedId && !AUDIO_CATALOG_MAP.has(expectedId)) {
        res.status(400).json({ ok: false, error: 'معرّف الذكر غير صالح.' });
        return;
      }

      const approxBytes = Math.floor((rawBase64.length * 3) / 4);
      if (approxBytes > 4.5 * 1024 * 1024 || approxBytes < 512) {
        res.status(400).json({ ok: false, error: 'حجم التسجيل غير مناسب.' });
        return;
      }

      try {
        const interaction = await audioAi.interactions.create({
          model: 'gemini-3.5-transcribe',
          input: [
            {
              type: 'audio',
              data: rawBase64,
              mime_type: rawMime,
            },
            {
              type: 'text',
              text: 'Transcribe the spoken Arabic words verbatim in Arabic script only, with no commentary, no translation, and no formatting.',
            },
          ],
          store: false,
        });
        const transcript = (interaction.output_text || '').trim();
        res.json({
          ok: true,
          transcript,
          engine: 'gemini-3.5-transcribe',
        });
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'Transcription failed';
        console.error('[audio/transcribe] failed:', msg);
        res.status(502).json({
          ok: false,
          code: 'STT_FAILED',
          error: 'تعذّر تحليل التسجيل الصوتي حالياً.',
          detail: msg,
        });
      }
    },
  );

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build missing. Run npm run build.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`DRIVE OS v${APK_META.version} server listening on http://localhost:${PORT}`);
  });
}

startServer();
