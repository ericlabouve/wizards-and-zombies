#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
root="$PWD/.web-build/Astra"
# New playtest builds may be staged in a named folder while a previous
# version is running. The signature covers both the binary and its assets.
latest_build() {
    local bundle candidate="" stamp
    for bundle in "$root/Astral.app" "$root"/*/Astral.app; do
        stamp="$bundle/Contents/_CodeSignature/CodeResources"
        [[ -x "$bundle/Contents/MacOS/Astral" && -s "$stamp" ]] || continue
        [[ -s "$bundle/Contents/UE/Astral/Content/Paks/Astral-Mac.pak" ]] || continue
        [[ -z "$candidate" || "$stamp" -nt "$candidate/Contents/_CodeSignature/CodeResources" ]] || continue
        [[ $(/usr/bin/plutil -extract CFBundleIdentifier raw "$bundle/Contents/Info.plist" 2>/dev/null) == local.nightward.Astral ]] || continue
        /usr/bin/codesign --verify --strict "$bundle" 2>/dev/null || continue
        candidate="$bundle"
    done
    [[ -n "$candidate" ]] || return 1
    printf '%s\n' "$candidate"
}
if ! app=$(latest_build); then
    if [[ $# -gt 0 ]]; then
        echo "No complete local build was found. Run Astra/Play.command from the Nightward project to build the game." >&2
        exit 1
    fi
    bash Astra/build.sh full
    app=$(latest_build)
fi
if [[ ${1:-} == --print-app ]]; then printf '%s\n' "$app"; exit 0; fi
# Only the local launcher makes this owner's approved God Mode library
# available. A missing Node installation or invalid file never blocks play.
library=""
node=$(PATH="/opt/homebrew/bin:/usr/local/bin:$PATH" command -v node || true)
if [[ -x "$node" ]] && mkdir -p -m 700 "$HOME/.nightward" &&
    "$node" Astra/Art/local-spells.mjs && [[ -s "$HOME/.nightward/native-spells.json" ]]; then
    library="$HOME/.nightward/native-spells.json"
fi
# The optional helper asks for access only when dictation is requested.
voice=$(bash Astra/Voice/build.sh) || voice=""
/usr/bin/open --env "NIGHTWARD_LOCAL_SPELLS=$library" --env "NIGHTWARD_VOICE_APP=$voice" "$app" --args -windowed -ResX=1440 -ResY=830 -nosplash
