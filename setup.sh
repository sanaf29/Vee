#!/bin/bash
# Personal Mac install. Never overwrites an existing Desktop app.
set -euo pipefail
cd "$(dirname "$0")"
if [ "$(uname -s)" != Darwin ]; then echo "Run this setup on macOS."; exit 1; fi
if [ "$(sw_vers -productVersion | cut -d. -f1)" -lt 13 ]; then echo "Vee needs macOS 13 or newer."; exit 1; fi
if [ "$(/usr/sbin/sysctl -n hw.optional.arm64 2>/dev/null || true)" = 1 ]; then arch=arm64; else arch=x64; fi
dest="$HOME/Desktop/Vee.app"
if [ -e "$dest" ] || [ -L "$dest" ]; then echo "Vee.app already exists on your Desktop. Move it aside before installing a new copy."; exit 1; fi
if [ -d "/Applications/Visual Studio Code.app" ] || [ -d "$HOME/Applications/Visual Studio Code.app" ]; then
  /usr/bin/open -a "Visual Studio Code" . || echo "Open the Vee folder in VS Code when ready."
fi
if [ -f "offline/$arch.zip" ] && [ "${1:-}" != "--source" ]; then
  work="$(mktemp -d)"
  trap 'rm -rf "$work"' EXIT
  (cd offline && /usr/bin/shasum -a 256 -c "$arch.sha256")
  /usr/bin/ditto -x -k "offline/$arch.zip" "$work"
  bundle="$work/Vee.app"
  /usr/bin/codesign --force --deep --sign - "$bundle"
else
  if ! command -v npm >/dev/null || ! node -e 'const [a,b]=process.versions.node.split(".").map(Number);process.exit(+(a<22||(a===22&&b<12)))'; then
    echo 'Install Node.js 24 LTS with npm from https://nodejs.org/ and run setup again.'; exit 1
  fi
  npm ci --no-audit --no-fund
  npm test
  npm run package -- "$arch"
  bundle="release/Vee-darwin-$arch/Vee.app"
fi
/usr/bin/codesign --verify --deep --strict "$bundle"
/usr/bin/ditto "$bundle" "$dest"
echo "Vee is on your Desktop. Double-click the avatar to open your shortcuts."
/usr/bin/open "$dest"
