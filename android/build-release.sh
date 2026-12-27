#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

echo "=== 1. Building & syncing latest web bundle into Android assets ==="
npm run android:sync -- --build

echo "=== 2. Checking Android build toolchain ==="
for tool in java gradle; do
  if ! command -v "$tool" >/dev/null 2>&1; then
    echo "ERROR: Missing required tool: $tool"
    echo "Install JDK 17 + Android SDK + Gradle (or use Android Studio / GitHub Actions workflow)."
    exit 1
  fi
done

echo "=== 3. Checking release signing configuration ==="
if [ ! -f "android/keystore.properties" ] && [ -z "${DRIVEOS_KEYSTORE_PATH:-}" ]; then
  echo "ERROR: Missing release signing credentials."
  echo "Provide android/keystore.properties (see android/keystore.properties.example)"
  echo "or set DRIVEOS_KEYSTORE_PATH, DRIVEOS_KEYSTORE_PASSWORD, DRIVEOS_KEY_ALIAS, DRIVEOS_KEY_PASSWORD."
  echo "Original certificate expected: C=SA, ST=Riyadh, L=Riyadh, O=DRIVE OS, OU=Automotive, CN=DRIVE OS"
  exit 1
fi

echo "=== 4. Compiling signed Release APK ==="
(cd android && gradle :app:assembleRelease)

UNSIGNED_OR_RELEASE="android/app/build/outputs/apk/release/app-release.apk"
if [ ! -f "$UNSIGNED_OR_RELEASE" ]; then
  echo "ERROR: Expected signed APK not found at $UNSIGNED_OR_RELEASE"
  echo "Verify signing keystore credentials so Gradle outputs app-release.apk (not app-release-unsigned.apk)."
  exit 1
fi

echo "=== 5. Publishing verified APK to website release registry ==="
npm run release:publish -- "$UNSIGNED_OR_RELEASE"
echo "DONE! Website download link now points to the newly built & verified Release APK."
