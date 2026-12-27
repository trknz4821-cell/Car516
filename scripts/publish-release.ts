import path from 'path';
import { fileURLToPath } from 'url';
import {
  inspectApkFile,
  publishApkRelease,
  resolveLatestReleaseStatus,
} from '../server/releaseManager.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const RELEASES_DIR = path.join(ROOT, 'releases');
const DIST_DIR = path.join(ROOT, 'dist');

async function main() {
  const args = process.argv.slice(2);
  const modeVerifyOnly = args.includes('--verify');
  const allowDowngrade = args.includes('--allow-downgrade');
  const allowNewSigner = args.includes('--allow-new-signer');
  const notesArIdx = args.indexOf('--notes-ar');
  const notesEnIdx = args.indexOf('--notes-en');
  const notesAr = notesArIdx >= 0 ? args[notesArIdx + 1] : undefined;
  const notesEn = notesEnIdx >= 0 ? args[notesEnIdx + 1] : undefined;

  if (modeVerifyOnly) {
    const status = await resolveLatestReleaseStatus(RELEASES_DIR, DIST_DIR);
    console.log(JSON.stringify(status, null, 2));
    if (!status.verified) {
      process.exitCode = 1;
    }
    return;
  }

  const candidateArg = args.find(
    (a, idx) =>
      !a.startsWith('--') &&
      idx !== notesArIdx + 1 &&
      idx !== notesEnIdx + 1,
  );
  const sourceApkPath = path.resolve(candidateArg || path.join(RELEASES_DIR, 'DRIVE-OS.apk'));

  const inspected = await inspectApkFile(sourceApkPath);
  if (!inspected.verified || !inspected.manifest) {
    console.error('FAILED APK VERIFICATION:', inspected.error);
    process.exitCode = 1;
    return;
  }

  const result = await publishApkRelease({
    sourceApkPath,
    releasesDir: RELEASES_DIR,
    allowDowngrade,
    allowNewSigner,
    updateLegacyCopy: true,
    notesAr,
    notesEn,
  });

  if (!result.ok) {
    console.error('FAILED TO PUBLISH RELEASE:', result.error);
    process.exitCode = 1;
    return;
  }

  const status = await resolveLatestReleaseStatus(RELEASES_DIR, DIST_DIR);
  console.log('Published verified release:', result.entry.fileName);
  console.log(`  Version: v${result.entry.version} (build ${result.entry.versionCode})`);
  console.log(`  Package: ${result.entry.packageName}`);
  console.log(`  Size: ${result.entry.sizeLabel} (${result.entry.sizeBytes} bytes)`);
  console.log(`  SHA-256: ${result.entry.sha256}`);
  console.log(`  Signature: ${result.entry.signatureScheme}`);
  console.log(`  Signer Cert SHA-256: ${result.entry.signerCertSha256 || 'UNKNOWN'}`);
  console.log(`  Web bundle parity: ${status.webBuildParity.matches === true ? 'MATCH' : status.webBuildParity.matches === false ? `MISMATCH (APK=${status.webBuildParity.apkWebBundle}, Web=${status.webBuildParity.currentWebBundle})` : 'UNKNOWN'}`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
