import { execFileSync } from 'child_process';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import JSZip from 'jszip';

export interface ParsedAndroidManifest {
  packageName: string;
  versionName: string;
  versionCode: number;
  minSdkVersion: number | null;
  targetSdkVersion: number | null;
  compileSdkVersion: number | null;
}

export interface WebBuildParity {
  matches: boolean | null;
  apkWebBundle: string | null;
  currentWebBundle: string | null;
  apkBundleSizeBytes: number | null;
  currentBundleSizeBytes: number | null;
}

export interface ReleaseEntry {
  releaseId: string;
  fileName: string; // immutable versioned file in releases/archive/
  latestAliasName: string; // human-readable download name
  version: string;
  versionCode: number;
  packageName: string;
  sizeBytes: number;
  sizeLabel: string;
  sha256: string;
  minSdkVersion: number | null;
  targetSdkVersion: number | null;
  minAndroid: string;
  targetAndroid: string;
  signed: boolean;
  signatureScheme: string;
  signerCertSha256: string | null;
  publishedAt: string;
  apkModifiedAt: string;
  apkWebBundle: string | null;
  apkWebBundleSizeBytes: number | null;
  notesAr?: string;
  notesEn?: string;
}

export interface ReleaseManifest {
  schemaVersion: 1;
  updatedAt: string;
  current: ReleaseEntry | null;
  history: ReleaseEntry[];
}

export interface VerifiedApkInspection {
  available: boolean;
  verified: boolean;
  filePath: string;
  fileName: string;
  manifest: ParsedAndroidManifest | null;
  sizeBytes: number;
  sizeLabel: string;
  sha256: string;
  signed: boolean;
  signatureScheme: string;
  signerCertSha256: string | null;
  minAndroid: string;
  targetAndroid: string;
  apkModifiedAt: string;
  apkWebBundle: string | null;
  apkWebBundleSizeBytes: number | null;
  hasManifestFile: boolean;
  hasDex: boolean;
  hasResources: boolean;
  error?: string;
}

export interface ResolvedReleaseStatus {
  available: boolean;
  verified: boolean;
  fileName: string; // immutable versioned name
  version: string;
  versionCode: number;
  packageName: string;
  sizeBytes: number;
  sizeLabel: string;
  sha256: string;
  minSdkVersion: number | null;
  targetSdkVersion: number | null;
  minAndroid: string;
  targetAndroid: string;
  signed: boolean;
  signatureScheme: string;
  updatedAt: string;
  publishedAt: string;
  downloadUrl: string; // immutable versioned API URL
  directUrl: string; // immutable versioned direct URL
  latestUrl: string; // always-latest anti-cache endpoint
  previousReleases: Array<{
    version: string;
    versionCode: number;
    fileName: string;
    sizeLabel: string;
    sha256: string;
    publishedAt: string;
  }>;
  webBuildParity: WebBuildParity;
  notesAr?: string;
  notesEn?: string;
  error?: string;
}

const ANDROID_API_LABELS: Record<number, string> = {
  21: 'Android 5.0 (API 21)+',
  22: 'Android 5.1 (API 22)+',
  23: 'Android 6.0 (API 23)+',
  24: 'Android 7.0 (API 24)+',
  25: 'Android 7.1 (API 25)+',
  26: 'Android 8.0 (API 26)+',
  27: 'Android 8.1 (API 27)+',
  28: 'Android 9.0 (API 28)+',
  29: 'Android 10 (API 29)+',
  30: 'Android 11 (API 30)+',
  31: 'Android 12 (API 31)+',
  32: 'Android 12L (API 32)+',
  33: 'Android 13 (API 33)+',
  34: 'Android 14 (API 34)',
  35: 'Android 15 (API 35)',
};

const SAFE_VERSIONED_APK_RE = /^DRIVE-OS-v[0-9A-Za-z._-]+-b\d+-[a-f0-9]{8}\.apk$/;

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function formatApiLevelLabel(api: number | null, isTarget = false): string {
  if (!api || !Number.isFinite(api)) return isTarget ? 'Unknown' : 'Android';
  const base = ANDROID_API_LABELS[api];
  if (base) {
    return isTarget ? base.replace(/\+$/, '') : base;
  }
  return isTarget ? `Android API ${api}` : `Android API ${api}+`;
}

export function sanitizeVersionToken(version: string): string {
  const cleaned = String(version || '')
    .trim()
    .replace(/[^0-9A-Za-z._-]/g, '-');
  return cleaned || '0.0.0';
}

export function buildVersionedApkFileName(
  version: string,
  versionCode: number,
  sha256: string,
): string {
  const safeVer = sanitizeVersionToken(version);
  const safeBuild = Math.max(0, Math.floor(Number(versionCode) || 0));
  const shortSha = String(sha256 || '').toLowerCase().slice(0, 8).padEnd(8, '0');
  return `DRIVE-OS-v${safeVer}-b${safeBuild}-${shortSha}.apk`;
}

export function isSafeVersionedApkFileName(fileName: string): boolean {
  if (!fileName || fileName.includes('/') || fileName.includes('\\') || fileName.includes('..')) {
    return false;
  }
  return SAFE_VERSIONED_APK_RE.test(fileName);
}

export function resolveConfinedArchivePath(archiveDir: string, fileName: string): string | null {
  if (!isSafeVersionedApkFileName(fileName)) return null;
  const resolvedBase = path.resolve(archiveDir);
  const target = path.resolve(resolvedBase, fileName);
  if (!target.startsWith(`${resolvedBase}${path.sep}`)) return null;
  return target;
}

export function detectApkSigningBlockV2V3(buffer: Buffer): boolean {
  const minEocdOffset = Math.max(0, buffer.length - 65557);
  let eocdOffset = -1;
  for (let i = buffer.length - 22; i >= minEocdOffset; i -= 1) {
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

export function extractSignerCertSha256FromPkcs7(derBytes: Buffer): string | null {
  try {
    const pemOut = execFileSync('openssl', ['pkcs7', '-inform', 'DER', '-print_certs'], {
      input: derBytes,
      timeout: 5000,
    });
    const derCert = execFileSync('openssl', ['x509', '-outform', 'DER'], {
      input: pemOut,
      timeout: 5000,
    });
    return crypto.createHash('sha256').update(derCert).digest('hex');
  } catch {
    return null;
  }
}

/**
 * Parses Android binary XML (AXML) AndroidManifest.xml without needing aapt/java.
 * Extracts genuine package, versionName, versionCode, minSdkVersion, targetSdkVersion.
 */
export function parseBinaryAndroidManifest(axml: Buffer): ParsedAndroidManifest | null {
  if (!Buffer.isBuffer(axml) || axml.length < 36) return null;
  // RES_XML_TYPE = 0x0003
  if (axml.readUInt16LE(0) !== 0x0003) return null;
  const headerSize = axml.readUInt16LE(2);
  if (headerSize < 8 || headerSize + 28 > axml.length) return null;

  // Expect RES_STRING_POOL_TYPE = 0x0001
  const poolType = axml.readUInt16LE(headerSize);
  const poolSize = axml.readUInt32LE(headerSize + 4);
  if (poolType !== 0x0001 || headerSize + poolSize > axml.length) return null;

  const stringCount = axml.readUInt32LE(headerSize + 8);
  const flags = axml.readUInt32LE(headerSize + 16);
  const stringsStart = axml.readUInt32LE(headerSize + 20);
  const isUtf8 = Boolean(flags & 0x100);
  const offsetsBase = headerSize + 28;
  const poolDataBase = headerSize + stringsStart;

  const strings: string[] = [];
  for (let i = 0; i < stringCount; i += 1) {
    const offPos = offsetsBase + i * 4;
    if (offPos + 4 > axml.length) break;
    const strOffset = axml.readUInt32LE(offPos);
    const pos = poolDataBase + strOffset;
    if (pos >= axml.length) {
      strings.push('');
      continue;
    }
    if (isUtf8) {
      let p = pos;
      let u16Len = axml[p++];
      if (u16Len & 0x80) p += 1;
      let byteLen = axml[p++];
      if (byteLen & 0x80) {
        if (p >= axml.length) {
          strings.push('');
          continue;
        }
        byteLen = ((byteLen & 0x7f) << 8) | axml[p++];
      }
      strings.push(axml.subarray(p, Math.min(axml.length, p + byteLen)).toString('utf8'));
    } else {
      if (pos + 2 > axml.length) {
        strings.push('');
        continue;
      }
      let charLen = axml.readUInt16LE(pos);
      let p = pos + 2;
      if (charLen & 0x8000) {
        if (p + 2 > axml.length) {
          strings.push('');
          continue;
        }
        charLen = ((charLen & 0x7fff) << 16) | axml.readUInt16LE(p);
        p += 2;
      }
      strings.push(axml.subarray(p, Math.min(axml.length, p + charLen * 2)).toString('utf16le'));
    }
  }

  let packageName = '';
  let versionName = '';
  let versionCode = 0;
  let minSdkVersion: number | null = null;
  let targetSdkVersion: number | null = null;
  let compileSdkVersion: number | null = null;

  let offset = headerSize + poolSize;
  while (offset + 8 <= axml.length) {
    const chunkType = axml.readUInt16LE(offset);
    const chunkSize = axml.readUInt32LE(offset + 4);
    if (chunkSize < 8 || offset + chunkSize > axml.length) break;

    if (chunkType === 0x0102 && chunkSize >= 36) {
      // RES_XML_START_ELEMENT_TYPE
      const nameIdx = axml.readInt32LE(offset + 20);
      const tagName = strings[nameIdx] || '';
      if (tagName === 'manifest' || tagName === 'uses-sdk') {
        const attrStart = axml.readUInt16LE(offset + 24);
        const attrSize = axml.readUInt16LE(offset + 26);
        const attrCount = axml.readUInt16LE(offset + 28);
        for (let a = 0; a < attrCount; a += 1) {
          const ap = offset + 16 + attrStart + a * attrSize;
          if (ap + 20 > offset + chunkSize) break;
          const attrNameIdx = axml.readInt32LE(ap + 4);
          const attrName = strings[attrNameIdx] || '';
          const rawValueIdx = axml.readInt32LE(ap + 8);
          const valueType = axml.readUInt8(ap + 15);
          const valueData = axml.readInt32LE(ap + 16);

          const strVal =
            rawValueIdx >= 0 && rawValueIdx < strings.length
              ? strings[rawValueIdx]
              : valueType === 0x03 && valueData >= 0 && valueData < strings.length
                ? strings[valueData]
                : '';

          if (tagName === 'manifest') {
            if (attrName === 'package' && strVal) packageName = strVal;
            if (attrName === 'versionName' && strVal) versionName = strVal;
            if (attrName === 'versionCode' && Number.isFinite(valueData)) versionCode = valueData;
            if (attrName === 'compileSdkVersion' && Number.isFinite(valueData)) {
              compileSdkVersion = valueData;
            }
          } else if (tagName === 'uses-sdk') {
            if (attrName === 'minSdkVersion' && Number.isFinite(valueData)) minSdkVersion = valueData;
            if (attrName === 'targetSdkVersion' && Number.isFinite(valueData)) {
              targetSdkVersion = valueData;
            }
          }
        }
      }
    }
    offset += chunkSize;
  }

  if (!packageName || !versionName || versionCode <= 0) {
    return null;
  }

  return {
    packageName,
    versionName,
    versionCode,
    minSdkVersion,
    targetSdkVersion,
    compileSdkVersion,
  };
}

function extractMainJsBundleFromHtml(html: string): string | null {
  const m = html.match(/src=["']\/?assets\/(index-[A-Za-z0-9_-]+\.js)["']/i);
  return m ? m[1] : null;
}

export function detectCurrentWebBuildBundle(distDir: string): {
  fileName: string | null;
  sizeBytes: number | null;
} {
  try {
    const indexPath = path.join(distDir, 'index.html');
    if (!fs.existsSync(indexPath)) return { fileName: null, sizeBytes: null };
    const html = fs.readFileSync(indexPath, 'utf8');
    const fileName = extractMainJsBundleFromHtml(html);
    if (!fileName) return { fileName: null, sizeBytes: null };
    const bundlePath = path.join(distDir, 'assets', fileName);
    const sizeBytes = fs.existsSync(bundlePath) ? fs.statSync(bundlePath).size : null;
    return { fileName, sizeBytes };
  } catch {
    return { fileName: null, sizeBytes: null };
  }
}

export async function inspectApkFile(filePath: string): Promise<VerifiedApkInspection> {
  const resolved = path.resolve(filePath);
  const fileName = path.basename(resolved);
  if (!fs.existsSync(resolved)) {
    return {
      available: false,
      verified: false,
      filePath: resolved,
      fileName,
      manifest: null,
      sizeBytes: 0,
      sizeLabel: '0 B',
      sha256: '',
      signed: false,
      signatureScheme: '',
      signerCertSha256: null,
      minAndroid: 'Unknown',
      targetAndroid: 'Unknown',
      apkModifiedAt: '',
      apkWebBundle: null,
      apkWebBundleSizeBytes: null,
      hasManifestFile: false,
      hasDex: false,
      hasResources: false,
      error: `APK file not found: ${resolved}`,
    };
  }

  const stat = fs.statSync(resolved);
  if (!stat.isFile() || stat.size < 1024) {
    return {
      available: false,
      verified: false,
      filePath: resolved,
      fileName,
      manifest: null,
      sizeBytes: stat.size,
      sizeLabel: formatBytes(stat.size),
      sha256: '',
      signed: false,
      signatureScheme: '',
      signerCertSha256: null,
      minAndroid: 'Unknown',
      targetAndroid: 'Unknown',
      apkModifiedAt: stat.mtime.toISOString(),
      apkWebBundle: null,
      apkWebBundleSizeBytes: null,
      hasManifestFile: false,
      hasDex: false,
      hasResources: false,
      error: 'APK file is empty or too small to be valid.',
    };
  }

  try {
    const buffer = fs.readFileSync(resolved);
    const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
    const zip = await JSZip.loadAsync(buffer);
    const manifestEntry = zip.file('AndroidManifest.xml');
    const hasManifestFile = Boolean(manifestEntry);
    const hasDex = Boolean(zip.file('classes.dex'));
    const hasResources = Boolean(zip.file('resources.arsc'));
    const hasV2V3Block = detectApkSigningBlockV2V3(buffer);
    const v1CertName = Object.keys(zip.files).find((name) =>
      /^META-INF\/.+\.(RSA|DSA|EC)$/i.test(name),
    );
    const hasV1Cert = Boolean(v1CertName);
    let signerCertSha256: string | null = null;
    if (v1CertName) {
      const certEntry = zip.file(v1CertName);
      if (certEntry) {
        const certDer = await certEntry.async('nodebuffer');
        signerCertSha256 = extractSignerCertSha256FromPkcs7(certDer);
      }
    }
    const signed = hasV2V3Block || hasV1Cert;
    const signatureScheme = hasV2V3Block
      ? hasV1Cert
        ? 'APK Signature Scheme v2/v3 + v1'
        : 'APK Signature Scheme v2/v3'
      : hasV1Cert
        ? 'JAR Signature v1'
        : '';

    let manifest: ParsedAndroidManifest | null = null;
    if (manifestEntry) {
      const manifestBuf = await manifestEntry.async('nodebuffer');
      manifest = parseBinaryAndroidManifest(manifestBuf);
    }

    let apkWebBundle: string | null = null;
    let apkWebBundleSizeBytes: number | null = null;
    const wwwIndex = zip.file('assets/www/index.html');
    if (wwwIndex) {
      const html = await wwwIndex.async('string');
      apkWebBundle = extractMainJsBundleFromHtml(html);
      if (apkWebBundle) {
        const jsFile = zip.file(`assets/www/assets/${apkWebBundle}`);
        if (jsFile) {
          const jsBuf = await jsFile.async('nodebuffer');
          apkWebBundleSizeBytes = jsBuf.length;
        }
      }
    }

    const verified = Boolean(hasManifestFile && hasDex && hasResources && signed && manifest);
    const error = !hasManifestFile
      ? 'AndroidManifest.xml missing from APK'
      : !hasDex
        ? 'classes.dex missing from APK'
        : !hasResources
          ? 'resources.arsc missing from APK'
          : !signed
            ? 'APK is unsigned'
            : !manifest
              ? 'Could not parse package/versionCode/versionName from binary AndroidManifest.xml'
              : undefined;

    return {
      available: true,
      verified,
      filePath: resolved,
      fileName,
      manifest,
      sizeBytes: stat.size,
      sizeLabel: formatBytes(stat.size),
      sha256,
      signed,
      signatureScheme,
      signerCertSha256,
      minAndroid: formatApiLevelLabel(manifest?.minSdkVersion ?? null, false),
      targetAndroid: formatApiLevelLabel(manifest?.targetSdkVersion ?? null, true),
      apkModifiedAt: stat.mtime.toISOString(),
      apkWebBundle,
      apkWebBundleSizeBytes,
      hasManifestFile,
      hasDex,
      hasResources,
      ...(error ? { error } : {}),
    };
  } catch (err) {
    return {
      available: false,
      verified: false,
      filePath: resolved,
      fileName,
      manifest: null,
      sizeBytes: stat.size,
      sizeLabel: formatBytes(stat.size),
      sha256: '',
      signed: false,
      signatureScheme: '',
      signerCertSha256: null,
      minAndroid: 'Unknown',
      targetAndroid: 'Unknown',
      apkModifiedAt: stat.mtime.toISOString(),
      apkWebBundle: null,
      apkWebBundleSizeBytes: null,
      hasManifestFile: false,
      hasDex: false,
      hasResources: false,
      error: err instanceof Error ? err.message : 'Failed to parse APK archive',
    };
  }
}

export function getReleasePaths(releasesDir: string) {
  const base = path.resolve(releasesDir);
  return {
    releasesDir: base,
    archiveDir: path.join(base, 'archive'),
    manifestPath: path.join(base, 'release-manifest.json'),
    legacyApkPath: path.join(base, 'DRIVE-OS.apk'),
  };
}

export function loadReleaseManifest(releasesDir: string): ReleaseManifest | null {
  const { manifestPath } = getReleasePaths(releasesDir);
  try {
    if (!fs.existsSync(manifestPath)) return null;
    const raw = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as Partial<ReleaseManifest>;
    if (!raw || raw.schemaVersion !== 1) return null;
    return {
      schemaVersion: 1,
      updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : '',
      current: raw.current && typeof raw.current === 'object' ? raw.current : null,
      history: Array.isArray(raw.history) ? raw.history : [],
    };
  } catch {
    return null;
  }
}

function writeManifestAtomic(manifestPath: string, manifest: ReleaseManifest): void {
  const dir = path.dirname(manifestPath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = `${manifestPath}.tmp.${process.pid}.${Date.now()}`;
  fs.writeFileSync(tmpPath, JSON.stringify(manifest, null, 2), 'utf8');
  fs.renameSync(tmpPath, manifestPath);
}

/**
 * Verifies a candidate APK, copies it atomically into releases/archive/<versionedName>,
 * re-hashes the archived copy to verify byte-for-byte integrity, preserves previous releases
 * in history[] as backups, and ONLY THEN atomically flips release-manifest.json.
 */
export async function publishApkRelease(options: {
  sourceApkPath: string;
  releasesDir: string;
  notesAr?: string;
  notesEn?: string;
  allowDowngrade?: boolean;
  allowNewSigner?: boolean;
  updateLegacyCopy?: boolean;
}): Promise<{ ok: true; entry: ReleaseEntry; manifest: ReleaseManifest } | { ok: false; error: string }> {
  const inspection = await inspectApkFile(options.sourceApkPath);
  if (!inspection.verified || !inspection.manifest) {
    return {
      ok: false,
      error: inspection.error || 'Candidate APK failed integrity or signature verification.',
    };
  }

  const paths = getReleasePaths(options.releasesDir);
  const existing = loadReleaseManifest(options.releasesDir) || {
    schemaVersion: 1 as const,
    updatedAt: new Date().toISOString(),
    current: null,
    history: [],
  };

  if (existing.current) {
    if (
      existing.current.packageName &&
      inspection.manifest.packageName !== existing.current.packageName
    ) {
      return {
        ok: false,
        error: `Refused package mismatch: candidate package "${inspection.manifest.packageName}" does not match "${existing.current.packageName}".`,
      };
    }
    if (
      !options.allowDowngrade &&
      inspection.manifest.versionCode < existing.current.versionCode
    ) {
      return {
        ok: false,
        error: `Refused downgrade: candidate build ${inspection.manifest.versionCode} is older than active build ${existing.current.versionCode}.`,
      };
    }
    if (
      !options.allowNewSigner &&
      existing.current.signerCertSha256 &&
      inspection.signerCertSha256 &&
      inspection.signerCertSha256 !== existing.current.signerCertSha256
    ) {
      return {
        ok: false,
        error: `Refused signing key mismatch: candidate cert SHA-256 (${inspection.signerCertSha256}) does not match original release cert (${existing.current.signerCertSha256}). Installing it would fail over v${existing.current.version} (INSTALL_FAILED_UPDATE_INCOMPATIBLE).`,
      };
    }
  }

  const versionedName = buildVersionedApkFileName(
    inspection.manifest.versionName,
    inspection.manifest.versionCode,
    inspection.sha256,
  );
  const destPath = resolveConfinedArchivePath(paths.archiveDir, versionedName);
  if (!destPath) {
    return { ok: false, error: `Invalid versioned release filename: ${versionedName}` };
  }

  fs.mkdirSync(paths.archiveDir, { recursive: true });
  const tmpDest = `${destPath}.tmp.${process.pid}.${Date.now()}`;
  fs.copyFileSync(inspection.filePath, tmpDest);

  const copiedBuf = fs.readFileSync(tmpDest);
  const copiedSha = crypto.createHash('sha256').update(copiedBuf).digest('hex');
  if (copiedSha !== inspection.sha256 || copiedBuf.length !== inspection.sizeBytes) {
    try {
      fs.unlinkSync(tmpDest);
    } catch {
      // ignore cleanup error
    }
    return { ok: false, error: 'Checksum mismatch after copying APK into release archive.' };
  }

  fs.renameSync(tmpDest, destPath);

  if (options.updateLegacyCopy && path.resolve(inspection.filePath) !== path.resolve(paths.legacyApkPath)) {
    const tmpLegacy = `${paths.legacyApkPath}.tmp.${process.pid}.${Date.now()}`;
    fs.copyFileSync(destPath, tmpLegacy);
    fs.renameSync(tmpLegacy, paths.legacyApkPath);
  }

  const nowIso = new Date().toISOString();
  const entry: ReleaseEntry = {
    releaseId: `v${sanitizeVersionToken(inspection.manifest.versionName)}-b${inspection.manifest.versionCode}`,
    fileName: versionedName,
    latestAliasName: versionedName,
    version: inspection.manifest.versionName,
    versionCode: inspection.manifest.versionCode,
    packageName: inspection.manifest.packageName,
    sizeBytes: inspection.sizeBytes,
    sizeLabel: inspection.sizeLabel,
    sha256: inspection.sha256,
    minSdkVersion: inspection.manifest.minSdkVersion,
    targetSdkVersion: inspection.manifest.targetSdkVersion,
    minAndroid: inspection.minAndroid,
    targetAndroid: inspection.targetAndroid,
    signed: inspection.signed,
    signatureScheme: inspection.signatureScheme,
    signerCertSha256: inspection.signerCertSha256,
    publishedAt:
      existing.current?.sha256 === inspection.sha256
        ? existing.current.publishedAt
        : nowIso,
    apkModifiedAt: inspection.apkModifiedAt,
    apkWebBundle: inspection.apkWebBundle,
    apkWebBundleSizeBytes: inspection.apkWebBundleSizeBytes,
    ...(options.notesAr ? { notesAr: options.notesAr } : {}),
    ...(options.notesEn ? { notesEn: options.notesEn } : {}),
  };

  // Preserve previous releases as backups (deduplicated by sha256)
  const nextHistory: ReleaseEntry[] = [...existing.history];
  if (existing.current && existing.current.sha256 !== entry.sha256) {
    if (!nextHistory.some((h) => h.sha256 === existing.current!.sha256)) {
      nextHistory.unshift(existing.current);
    }
  }

  const nextManifest: ReleaseManifest = {
    schemaVersion: 1,
    updatedAt: nowIso,
    current: entry,
    history: nextHistory.filter((h) => h.sha256 !== entry.sha256),
  };

  writeManifestAtomic(paths.manifestPath, nextManifest);
  return { ok: true, entry, manifest: nextManifest };
}

/**
 * Ensures the release registry is initialized from the real on-disk APK if no manifest exists yet.
 * Never fabricates a release or overwrites a valid newer manifest with an older file.
 */
export async function ensureReleaseManifestBootstrapped(releasesDir: string): Promise<void> {
  const paths = getReleasePaths(releasesDir);
  const manifest = loadReleaseManifest(releasesDir);
  if (manifest?.current) {
    const activePath = resolveConfinedArchivePath(paths.archiveDir, manifest.current.fileName);
    if (activePath && fs.existsSync(activePath)) return;
  }
  if (fs.existsSync(paths.legacyApkPath)) {
    await publishApkRelease({
      sourceApkPath: paths.legacyApkPath,
      releasesDir,
      updateLegacyCopy: false,
      notesAr:
        'إصدار موقّع مسجّل تلقائياً من الحزمة الفعلية الموجودة على الخادم مع التحقق من البصمة الرقمية SHA-256 وملف AndroidManifest.xml.',
      notesEn:
        'Signed release registered automatically from the verified APK binary on disk with SHA-256 and AndroidManifest.xml checks.',
    });
  }
}

export async function resolveLatestReleaseStatus(
  releasesDir: string,
  distDir: string,
): Promise<ResolvedReleaseStatus & { resolvedPath: string | null }> {
  const paths = getReleasePaths(releasesDir);
  const webBuild = detectCurrentWebBuildBundle(distDir);
  const manifest = loadReleaseManifest(releasesDir);

  if (!manifest?.current) {
    return {
      resolvedPath: null,
      available: false,
      verified: false,
      fileName: 'DRIVE-OS.apk',
      version: '0.0.0',
      versionCode: 0,
      packageName: 'com.driveos.launcher',
      sizeBytes: 0,
      sizeLabel: '0 B',
      sha256: '',
      minSdkVersion: null,
      targetSdkVersion: null,
      minAndroid: 'Unknown',
      targetAndroid: 'Unknown',
      signed: false,
      signatureScheme: '',
      updatedAt: '',
      publishedAt: '',
      downloadUrl: '',
      directUrl: '',
      latestUrl: '/api/download/apk',
      previousReleases: [],
      webBuildParity: {
        matches: null,
        apkWebBundle: null,
        currentWebBundle: webBuild.fileName,
        apkBundleSizeBytes: null,
        currentBundleSizeBytes: webBuild.sizeBytes,
      },
      error: 'No verified APK release is currently published. Run npm run release:publish.',
    };
  }

  const current = manifest.current;
  const archivedPath = resolveConfinedArchivePath(paths.archiveDir, current.fileName);
  if (!archivedPath || !fs.existsSync(archivedPath)) {
    return {
      resolvedPath: null,
      available: false,
      verified: false,
      fileName: current.fileName,
      version: current.version,
      versionCode: current.versionCode,
      packageName: current.packageName,
      sizeBytes: 0,
      sizeLabel: '0 B',
      sha256: '',
      minSdkVersion: current.minSdkVersion,
      targetSdkVersion: current.targetSdkVersion,
      minAndroid: current.minAndroid,
      targetAndroid: current.targetAndroid,
      signed: false,
      signatureScheme: '',
      updatedAt: manifest.updatedAt,
      publishedAt: current.publishedAt,
      downloadUrl: '',
      directUrl: '',
      latestUrl: '/api/download/apk',
      previousReleases: [],
      webBuildParity: {
        matches: null,
        apkWebBundle: current.apkWebBundle,
        currentWebBundle: webBuild.fileName,
        apkBundleSizeBytes: current.apkWebBundleSizeBytes,
        currentBundleSizeBytes: webBuild.sizeBytes,
      },
      error: `Published release binary ${current.fileName} is missing from archive.`,
    };
  }

  const stat = fs.statSync(archivedPath);
  const actualSha = crypto
    .createHash('sha256')
    .update(fs.readFileSync(archivedPath))
    .digest('hex');

  const integrityOk =
    stat.size === current.sizeBytes &&
    actualSha.toLowerCase() === current.sha256.toLowerCase() &&
    current.signed;

  const parityMatches =
    current.apkWebBundle && webBuild.fileName
      ? current.apkWebBundle === webBuild.fileName
      : null;

  return {
    resolvedPath: integrityOk ? archivedPath : null,
    available: stat.size > 0,
    verified: integrityOk,
    fileName: current.fileName,
    version: current.version,
    versionCode: current.versionCode,
    packageName: current.packageName,
    sizeBytes: stat.size,
    sizeLabel: formatBytes(stat.size),
    sha256: actualSha,
    minSdkVersion: current.minSdkVersion,
    targetSdkVersion: current.targetSdkVersion,
    minAndroid: current.minAndroid,
    targetAndroid: current.targetAndroid,
    signed: current.signed,
    signatureScheme: current.signatureScheme,
    updatedAt: current.apkModifiedAt || manifest.updatedAt,
    publishedAt: current.publishedAt || manifest.updatedAt,
    downloadUrl: `/api/download/release/${current.fileName}`,
    directUrl: `/download/releases/${current.fileName}`,
    latestUrl: '/api/download/apk',
    previousReleases: manifest.history.slice(0, 5).map((h) => ({
      version: h.version,
      versionCode: h.versionCode,
      fileName: h.fileName,
      sizeLabel: h.sizeLabel,
      sha256: h.sha256,
      publishedAt: h.publishedAt,
    })),
    webBuildParity: {
      matches: parityMatches,
      apkWebBundle: current.apkWebBundle,
      currentWebBundle: webBuild.fileName,
      apkBundleSizeBytes: current.apkWebBundleSizeBytes,
      currentBundleSizeBytes: webBuild.sizeBytes,
    },
    ...(current.notesAr ? { notesAr: current.notesAr } : {}),
    ...(current.notesEn ? { notesEn: current.notesEn } : {}),
    ...(integrityOk
      ? {}
      : { error: 'Published APK failed SHA-256 or file-size verification against release manifest.' }),
  };
}
