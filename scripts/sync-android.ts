import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT, 'dist');
const ANDROID_WWW_DIR = path.join(ROOT, 'android', 'app', 'src', 'main', 'assets', 'www');
const ANDROID_BUILD_GRADLE = path.join(ROOT, 'android', 'app', 'build.gradle');
const PARITY_META_FILE = path.join(ANDROID_WWW_DIR, '.driveos-sync-meta.json');

function getMainBundleInfo(dir: string): { fileName: string; sizeBytes: number } | null {
  const assetsDir = path.join(dir, 'assets');
  if (!fs.existsSync(assetsDir)) return null;
  const jsFiles = fs
    .readdirSync(assetsDir)
    .filter((f) => /^index-.*\.js$/.test(f))
    .map((f) => ({ fileName: f, sizeBytes: fs.statSync(path.join(assetsDir, f)).size }))
    .sort((a, b) => b.sizeBytes - a.sizeBytes);
  return jsFiles[0] || null;
}

function readAndroidVersion(): { applicationId: string; versionName: string; versionCode: number } {
  const raw = fs.readFileSync(ANDROID_BUILD_GRADLE, 'utf8');
  const appId = raw.match(/applicationId\s+["']([^"']+)["']/)?.[1] || 'unknown';
  const versionName = raw.match(/versionName\s+["']([^"']+)["']/)?.[1] || 'unknown';
  const versionCode = Number(raw.match(/versionCode\s+(\d+)/)?.[1] || 0);
  return { applicationId: appId, versionName, versionCode };
}

function main() {
  const shouldBuild = process.argv.includes('--build');
  if (shouldBuild || !fs.existsSync(path.join(DIST_DIR, 'index.html'))) {
    console.log('[android:sync] Running npm run build...');
    execSync('npm run build', { cwd: ROOT, stdio: 'inherit' });
  }

  if (!fs.existsSync(path.join(DIST_DIR, 'index.html'))) {
    console.error('[android:sync] ERROR: dist/index.html missing after build.');
    process.exit(1);
  }

  // Wipe old assets/www completely so stale hashed JS/CSS bundles never remain in the APK
  fs.rmSync(ANDROID_WWW_DIR, { recursive: true, force: true });
  fs.mkdirSync(ANDROID_WWW_DIR, { recursive: true });
  fs.cpSync(DIST_DIR, ANDROID_WWW_DIR, { recursive: true, force: true });

  const distBundle = getMainBundleInfo(DIST_DIR);
  const androidBundle = getMainBundleInfo(ANDROID_WWW_DIR);
  if (!distBundle || !androidBundle || distBundle.fileName !== androidBundle.fileName) {
    console.error('[android:sync] ERROR: Web bundle parity check failed after copy.');
    process.exit(1);
  }

  const ver = readAndroidVersion();
  const meta = {
    syncedAt: new Date().toISOString(),
    applicationId: ver.applicationId,
    versionName: ver.versionName,
    versionCode: ver.versionCode,
    webBundle: androidBundle.fileName,
    webBundleSizeBytes: androidBundle.sizeBytes,
  };
  fs.writeFileSync(PARITY_META_FILE, JSON.stringify(meta, null, 2));

  console.log('[android:sync] Synced latest web build into android/app/src/main/assets/www/');
  console.log(`  Package: ${ver.applicationId}`);
  console.log(`  Android Version: v${ver.versionName} (build ${ver.versionCode})`);
  console.log(`  Web Bundle: ${androidBundle.fileName} (${androidBundle.sizeBytes} bytes)`);
  console.log('  Parity: MATCH');
}

main();
