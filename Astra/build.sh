#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
engine="${UE_ROOT:-/Users/Shared/Epic Games/UE_5.7}/Engine"
project="$PWD/Astra/Astral.uproject"
out="$PWD/.web-build/Astra"
mkdir -p "$out"
if [[ -d /Applications/Xcode-26.6.app && -z "${DEVELOPER_DIR:-}" ]]; then
  export DEVELOPER_DIR=/Applications/Xcode-26.6.app/Contents/Developer
fi
build() {
  bash "$engine/Build/BatchFiles/Mac/Build.sh" "$1" Mac Development -project="$project" -architecture=arm64 -MaxParallelActions=5 -NoHotReloadFromIDE -legacyxcode
}
if [[ ${1:-full} == full ]]; then
  build AstralEditor
  env -u DEVELOPER_DIR "$engine/Binaries/Mac/UnrealEditor.app/Contents/MacOS/UnrealEditor" "$project" -run=cook -TargetPlatform=Mac -CookAll -unattended -NoSound -NoP4 -stdout -FullStdOutLogOutput
fi
if [[ ${1:-full} != bundle ]]; then
  build Astral
fi
if [[ ${1:-full} != bundle && ${1:-full} != code ]]; then
  bash "$engine/Build/BatchFiles/RunUAT.sh" BuildCookRun -project="$project" -noP4 -platform=Mac -architecture=arm64 -unattended -clientconfig=Development -nocompileeditor -skipbuildeditor -legacyxcode -skipcook -stage -pak -package -utf8output
fi
stage=Astra/Saved/StagedBuilds/Mac
app="$out/Astral.app"
test -s "$stage/Astral/Content/Paks/Astral-Mac.pak"
ditto Astra/Binaries/Mac/Astral.app "$app"
ditto "$stage/Astral" "$app/Contents/UE/Astral"
ditto "$stage/Engine" "$app/Contents/UE/Engine"
plutil -replace CFBundleIdentifier -string local.nightward.Astral "$app/Contents/Info.plist"
if [[ -s "Play Nightward.html" ]]; then
  ditto "Play Nightward.html" "$app/Contents/Resources/Nightward.html"
fi
codesign --force --sign - "$app"
codesign --verify --strict "$app"
echo "ASTRAL_PACKAGED $app"
