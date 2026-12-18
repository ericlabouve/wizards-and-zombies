#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
app="$PWD/.web-build/Astra/Astral.app"
# A local playtest update can be staged beside a running game. Prefer the
# newer binary until a subsequent build has refreshed the standard bundle.
for variant in Update FrontEnd Survival Candidate; do
    update="$PWD/.web-build/Astra/$variant/Astral.app"
    if [[ -x "$update/Contents/MacOS/Astral" && "$update/Contents/MacOS/Astral" -nt "$app/Contents/MacOS/Astral" ]]; then
        app="$update"
    fi
done
if [[ ! -x "$app/Contents/MacOS/Astral" ]]; then
    bash Astra/build.sh full
fi
open "$app" --args -windowed -ResX=1440 -ResY=830 -nosplash
