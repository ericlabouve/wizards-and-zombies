#!/bin/bash
set -eu
cd "$(dirname "$0")/../.."
app="$PWD/.web-build/Nightward Voice.app"
bin="$app/Contents/MacOS/NightwardVoice"
if [[ ! -x "$bin" || Astra/Voice/main.swift -nt "$bin" || Astra/Voice/Info.plist -nt "$bin" || Astra/Voice/build.sh -nt "$bin" ]] ||
    ! /usr/bin/codesign --verify --strict "$app" 2>/dev/null; then
    mkdir -p "$app/Contents/MacOS"
    cp Astra/Voice/Info.plist "$app/Contents/Info.plist"
    /usr/bin/xcrun swiftc -swift-version 5 -module-cache-path "$PWD/.web-build/.swift-cache" Astra/Voice/main.swift -o "$bin"
    /usr/bin/codesign --force --sign - "$app"
    /usr/bin/codesign --verify --strict "$app"
fi
printf '%s\n' "$app"
