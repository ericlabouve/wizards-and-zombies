#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
if [[ ! -x .web-build/Astra/Astral.app/Contents/MacOS/Astral ]]; then
    bash Astra/build.sh full
fi
open "$PWD/.web-build/Astra/Astral.app" --args -windowed -ResX=1440 -ResY=830 -nosplash
