"""Bake scale, horn and wing relief from the four-quadrant dragon albedo.

R/G hold tangent-space normal X/Y. The spare B channel identifies the deepest
gaps between scutes for the web breath lighting. The Unreal importer retains that mask in A
and derives its packed B gloss from the surface quadrant and fissure depth.
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter


def blur(values, radius):
    pixels = Image.fromarray(np.rint(255 * values).astype(np.uint8))
    return np.asarray(pixels.filter(ImageFilter.GaussianBlur(radius)), dtype=np.float32) / 255

root = Path(__file__).resolve().parents[1] / 'Content/Data'
source = np.asarray(Image.open(root / 'dragon.jpg').convert('L'), dtype=np.float32) / 255
height, width = source.shape
result = np.zeros((height, width, 3), dtype=np.uint8)
for row, column, strength in [(0, 0, 5.4), (0, 1, 3.5), (1, 0, 2.2), (1, 1, 0)]:
    ys = slice(row * height // 2, (row + 1) * height // 2)
    xs = slice(column * width // 2, (column + 1) * width // 2)
    tile = source[ys, xs]
    soft = blur(tile, .85)
    relief = .75 * soft + .25 * blur(tile, 2.5)
    dy, dx = np.gradient(relief)
    nx, ny = -dx * strength, dy * strength
    length = np.sqrt(1 + nx * nx + ny * ny)
    result[ys, xs, 0] = np.rint(127.5 + 127.5 * nx / length)
    result[ys, xs, 1] = np.rint(127.5 + 127.5 * ny / length)
    if row == 0 and column == 0:
        pocket = np.clip((blur(soft, 7) - soft - .033) * 10, 0, 1)
        result[ys, xs, 2] = np.rint(255 * pocket ** 1.45)
Image.fromarray(result).save(root / 'dragon_normal.jpg', quality=88, subsampling=0, optimize=True)
