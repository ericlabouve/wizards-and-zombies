#!/bin/bash
# Prepare the source atlases for glade.py. Includes no network fetches.
set -eu
cd "$(dirname "$0")/../.."
out=.web-build/Glade
mkdir -p "$out"
sips -s format png Web/Art/woodland-crown-01.webp --out "$out/GladeOak.png"
sips -s format png Web/Art/woodland-crown-02.webp --out "$out/GladePine.png"
cp Web/Art/foliage.png "$out/GladeFern.png"
for atlas in "$out"/*.png; do
  sips -g hasAlpha "$atlas" | grep -q 'hasAlpha: yes'
done
