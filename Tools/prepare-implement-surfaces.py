"""Pack reusable tangents and material variation for the first-person implements."""
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

root = Path(__file__).resolve().parents[1]
art = root / 'Web/Art'
size = 128
atlas = np.empty((size * 2, size * 2, 4), dtype=np.uint8)
# Timber and iron come from the arena's CC0 material scans. The two garment
# patches come from the original wardrobe photographs already packed for play.
sources = [
    (root / 'Content/Data/actor0.jpg', (184, 1012, 238, 1088), .54, .87),
    (root / 'Content/Data/actor1.jpg', (229, 227, 280, 243), .76, .66),
    (art / 'elder-bark.jpg', (165, 210, 518, 801), .91, .55),
    (art / 'rusty-iron.jpg', (260, 187, 650, 529), .63, .38)
]
for i, (file, crop, strength, roughness) in enumerate(sources):
    patch = Image.open(file).convert('L').crop(crop).resize((61, 61), Image.Resampling.LANCZOS)
    a = np.asarray(patch, dtype=np.float32) / 255
    base = np.asarray(patch.filter(ImageFilter.GaussianBlur(4)), dtype=np.float32) / 255
    signal = .63 * (a - base) + .37 * (a - np.mean(a))
    signal /= max(np.std(signal), .014)
    signal = np.pad(np.block([[signal, signal[:, ::-1]], [signal[::-1], signal[::-1, ::-1]]]), 3, mode='wrap')
    y, x = np.indices(signal.shape)
    if i == 0:
        # Short alternating warp and weft follow the measured nap of the wool.
        signal += .72 * np.sin(x * np.pi / 2) * np.cos(y * np.pi / 2)
    dy, dx = np.gradient(signal)
    nx, ny = -.46 * strength * dx, .46 * strength * dy
    mag = np.sqrt(1 + nx * nx + ny * ny)
    rgba = np.stack([.5 + .5 * nx / mag, .5 + .5 * ny / mag,
                     np.clip(.59 + .125 * signal, .12, .97),
                     np.clip(roughness - .050 * signal, .13, 1)], axis=2)
    top, left = (i // 2) * size, (i % 2) * size
    atlas[top:top+size, left:left+size] = np.rint(255 * rgba)
Image.fromarray(atlas).save(art / 'implement-surfaces.png', optimize=True)

# The crystalline inclusions come from the centers of the four original foci.
# Mirror the tiny mineral samples into seamless tiles without including a cage.
crystals = Image.new('L', (128, 128))
for i, box in enumerate([(165, 88, 177, 99), (161, 119, 178, 134),
                         (149, 134, 161, 154), (183, 108, 198, 118)]):
    src = Image.open(root / f'Content/Data/grip{i}.png').convert('L')
    cut = src.crop(tuple(2 * n for n in box)).resize((32, 32), Image.Resampling.LANCZOS)
    a = np.asarray(cut, dtype=np.float32)
    low, high = np.percentile(a, [3, 97])
    a = np.clip((a - low) / max(1, high - low), 0, 1)
    patch = np.block([[a, a[:, ::-1]], [a[::-1], a[::-1, ::-1]]])
    crystals.paste(Image.fromarray(np.rint(255 * patch).astype(np.uint8)), ((i % 2) * 64, (i // 2) * 64))
crystals.save(art / 'mineral-inclusions.png', optimize=True)
