import crypto from 'crypto';
import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import JSZip from 'jszip';
import { ALLOWED_RADIO_HOSTS } from './src/data/radioStations.ts';
import { cleanIcyField, parseIcyMetadataBlock, repairUtf8Mojibake } from './src/utils/radioMeta.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

const APK_FILE_NAME = 'DRIVE-OS.apk';
const APK_PATH = path.resolve(__dirname, 'releases', APK_FILE_NAME);
const APK_DOWNLOAD_ROUTE = `/download/${APK_FILE_NAME}`;
const APK_META = {
  version: '1.4.0',
  versionCode: 5,
  packageName: 'com.driveos.launcher',
  minAndroid: 'Android 8.0 (API 26)+',
  targetAndroid: 'Android 14 (API 34)',
};

interface ApkVerificationResult {
  available: boolean;
  verified: boolean;
  fileName: string;
  downloadUrl: string;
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
  // Locate ZIP End of Central Directory (EOCD) record (signature 0x06054b50)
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

async function verifyLocalApk(): Promise<ApkVerificationResult> {
  if (!fs.existsSync(APK_PATH)) {
    return {
      available: false,
      verified: false,
      fileName: APK_FILE_NAME,
      downloadUrl: APK_DOWNLOAD_ROUTE,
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
      error: 'APK file not found on server',
    };
  }

  const stat = fs.statSync(APK_PATH);
  const cacheKey = `${stat.size}:${stat.mtimeMs}`;
  if (cachedApkResult && cachedApkKey === cacheKey) {
    return cachedApkResult;
  }

  try {
    const buffer = fs.readFileSync(APK_PATH);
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
      downloadUrl: APK_DOWNLOAD_ROUTE,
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
      ...(verified ? {} : { error: 'APK integrity or signature check failed' }),
    };

    cachedApkKey = cacheKey;
    cachedApkResult = result;
    return result;
  } catch (error) {
    return {
      available: false,
      verified: false,
      fileName: APK_FILE_NAME,
      downloadUrl: APK_DOWNLOAD_ROUTE,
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
      error: error instanceof Error ? error.message : 'Failed to inspect APK',
    };
  }
}

// WMO weather code translations
function mapWmoWeather(code: number): { ar: string; en: string } {
  if (code === 0) return { ar: 'صحو', en: 'Clear sky' };
  if (code === 1 || code === 2) return { ar: 'غائم جزئياً', en: 'Partly cloudy' };
  if (code === 3) return { ar: 'غائم', en: 'Overcast' };
  if (code === 45 || code === 48) return { ar: 'ضباب / عالق', en: 'Fog / Mist' };
  if (code >= 51 && code <= 57) return { ar: 'رذاذ خفيف', en: 'Drizzle' };
  if (code >= 61 && code <= 65) return { ar: 'أمطار', en: 'Rain' };
  if (code >= 66 && code <= 67) return { ar: 'مطر متجمد', en: 'Freezing rain' };
  if (code >= 71 && code <= 77) return { ar: 'ثلوج', en: 'Snow' };
  if (code >= 80 && code <= 82) return { ar: 'زخات مطر', en: 'Rain showers' };
  if (code >= 95) return { ar: 'عاصفة رعدية', en: 'Thunderstorm' };
  return { ar: 'مستقر', en: 'Fair' };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'DRIVE OS API', timestamp: new Date().toISOString() });
  });

  // Real Open-Meteo weather proxy
  app.get('/api/weather', async (req, res) => {
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
      res.status(400).json({ error: 'Invalid coordinates' });
      return;
    }
    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code&timezone=auto`;
      const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
      if (!response.ok) {
        throw new Error(`Weather API responded with ${response.status}`);
      }
      const data = await response.json();
      const current = data.current || {};
      const code = Number(current.weather_code ?? 0);
      const labels = mapWmoWeather(code);
      res.json({
        temperatureC: Number(current.temperature_2m ?? 0),
        humidityPct: Number(current.relative_humidity_2m ?? 0),
        windKmh: Number(current.wind_speed_10m ?? 0),
        conditionCode: code,
        conditionAr: labels.ar,
        conditionEn: labels.en,
        fetchedAt: new Date().toISOString(),
        isFallback: false,
      });
    } catch (error) {
      res.status(502).json({
        error: 'Weather service unavailable',
        detail: error instanceof Error ? error.message : 'Network error',
      });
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
        headers: {
          'User-Agent': 'DRIVE-OS/1.4',
          'Icy-MetaData': '1',
        },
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

      const stationName = repairUtf8Mojibake(cleanIcyField(rawIcyName));
      const genre = repairUtf8Mojibake(cleanIcyField(rawIcyGenre));

      res.setHeader('Cache-Control', 'no-store');
      res.json({
        ok: true,
        reachable: true,
        contentType,
        stationName,
        streamTitle,
        genre,
        fetchedAt: new Date().toISOString(),
      });
    } catch {
      res.json({ ok: false, stationName: '', streamTitle: '', genre: '', contentType: '', reachable: false });
    } finally {
      clearTimeout(timer);
    }
  });

  // Verified APK metadata endpoint (real file check, size, SHA-256, signature status)
  app.get('/api/apk-status', async (_req, res) => {
    const status = await verifyLocalApk();
    res.setHeader('Cache-Control', 'no-store');
    res.json(status);
  });

  // Direct signed Android APK binary download (never ZIP)
  const serveSignedApk: express.RequestHandler = async (_req, res) => {
    const status = await verifyLocalApk();
    if (!status.verified) {
      res.status(404).json({
        error: 'Verified DRIVE-OS.apk is not currently available.',
        detail: status.error || 'Integrity check failed',
      });
      return;
    }

    res.sendFile(
      APK_PATH,
      {
        acceptRanges: true,
        headers: {
          'Content-Type': 'application/vnd.android.package-archive',
          'Content-Disposition': `attachment; filename="${APK_FILE_NAME}"`,
          'X-Content-Type-Options': 'nosniff',
          'Cache-Control': 'public, max-age=300',
        },
      },
      (err) => {
        if (err && !res.headersSent) {
          res.status(500).json({ error: 'Failed to stream DRIVE-OS.apk' });
        }
      },
    );
  };

  app.get('/download/DRIVE-OS.apk', serveSignedApk);
  app.get('/api/download/DRIVE-OS.apk', serveSignedApk);

  // Deprecated ZIP endpoint — never serve ZIP as app download
  const zipDeprecated: express.RequestHandler = (_req, res) => {
    res.status(410).json({
      error: 'ZIP download has been replaced with a direct signed APK.',
      downloadUrl: APK_DOWNLOAD_ROUTE,
    });
  };
  app.get('/api/android-project.zip', zipDeprecated);
  app.post('/api/android-project.zip', zipDeprecated);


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
    console.log(`DRIVE OS server listening on http://localhost:${PORT}`);
  });
}

startServer();
