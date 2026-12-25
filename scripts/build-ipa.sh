#!/usr/bin/env bash
set -euo pipefail

# Flighty — Unsigned arm64 iOS IPA Builder for SideStore & LiveContainer
# Must be run on macOS with Xcode installed (or via .github/workflows/build-ipa.yml).

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
IOS_DIR="$ROOT_DIR/ios"
BUILD_DIR="$ROOT_DIR/build"
DERIVED_DATA="$BUILD_DIR/DerivedData"
PAYLOAD_DIR="$BUILD_DIR/Payload"
OUTPUT_IPA="$BUILD_DIR/Flighty.ipa"

if [[ "$(uname -s)" != "Darwin" ]]; then
  echo "Error: Compiling an iOS arm64 .ipa requires macOS with Xcode (iPhoneOS SDK)." >&2
  echo "Tip: Push this repository to GitHub to run .github/workflows/build-ipa.yml on GitHub's free macOS runner." >&2
  exit 1
fi

echo "==> [1/5] Building Flighty web bundle and syncing to ios/Flighty/web ..."
cd "$ROOT_DIR"
npm run ios:sync

echo "==> [2/5] Generating Xcode project via XcodeGen ..."
if ! command -v xcodegen >/dev/null 2>&1; then
  if command -v brew >/dev/null 2>&1; then
    brew install xcodegen
  else
    echo "Error: xcodegen not found. Install it with: brew install xcodegen" >&2
    exit 1
  fi
fi
cd "$IOS_DIR"
xcodegen generate

echo "==> [3/5] Compiling Flighty.app (arm64 Release, unsigned for SideStore / LiveContainer) ..."
rm -rf "$BUILD_DIR"
mkdir -p "$BUILD_DIR"

xcodebuild \
  -project "$IOS_DIR/Flighty.xcodeproj" \
  -scheme Flighty \
  -sdk iphoneos \
  -configuration Release \
  -derivedDataPath "$DERIVED_DATA" \
  ARCHS=arm64 \
  ONLY_ACTIVE_ARCH=NO \
  CODE_SIGN_STYLE=Manual \
  CODE_SIGNING_ALLOWED=NO \
  CODE_SIGNING_REQUIRED=NO \
  CODE_SIGN_IDENTITY="" \
  DEVELOPMENT_TEAM="" \
  clean build

APP_PATH="$DERIVED_DATA/Build/Products/Release-iphoneos/Flighty.app"
if [[ ! -d "$APP_PATH" ]]; then
  echo "Error: Compiled Flighty.app not found at $APP_PATH" >&2
  exit 1
fi

echo "==> [4/5] Stripping stale signatures and packaging Payload/Flighty.app ..."
mkdir -p "$PAYLOAD_DIR"
cp -R "$APP_PATH" "$PAYLOAD_DIR/Flighty.app"
find "$PAYLOAD_DIR/Flighty.app" -name "_CodeSignature" -type d -exec rm -rf {} + 2>/dev/null || true
rm -f "$PAYLOAD_DIR/Flighty.app/embedded.mobileprovision"

echo "==> [5/5] Creating $OUTPUT_IPA ..."
cd "$BUILD_DIR"
zip -qr "$OUTPUT_IPA" Payload

echo ""
echo "Done! SideStore & LiveContainer IPA ready at:"
echo "  $OUTPUT_IPA"
ls -lh "$OUTPUT_IPA"
