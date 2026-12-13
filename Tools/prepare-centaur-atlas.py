"""Prepare the guide's projected side, front and back photographs for a single draw."""
import json
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[1]
source = np.asarray(Image.open(ROOT / 'Web/Art/Source/rowan.jpg').convert('RGB'))
r, g, b = np.moveaxis(source.astype(np.int16), 2, 0)
chroma = (r > g+50) & (b > g+60) & (b > r*.65)
valid = ndimage.binary_erosion(~chroma, iterations=2)
nearest = ndimage.distance_transform_edt(~valid, return_indices=True, return_distances=False)
clean = source[tuple(nearest)].copy()
# Continue the coat beneath the fingers that cross it in the profile.
for y in range(494, 584):
    for x in range(541, 594):
        blend = np.clip((x-543)/10, 0, 1)*np.clip((584-y)/20, 0, 1)
        clean[y, x] = source[y, min(539, 537-(x-543)//2)]*blend + clean[y, x]*(1-blend)

# The head receives a three-view wrap. The profile contributes real cheek, ear and
# hair detail at grazing angles, where a two-view projection stretches the pixels.
sections = np.array(json.loads((ROOT / 'Web/Art/centaurProfiles.json').read_text()))[::-1]
profile = np.array([
    # Front-view row, side-view row, depth origin and radius along the profile.
    [167,144,535,13], [180,150,535,26], [195,157,534,38],
    [210,167,536,42], [237,182,539,40], [250,189,538,41],
    [262,197,541,44], [274,204,539,41], [292,216,538,40],
    [305,226,535,36], [325,233,533,31], [350,244,528,32],
    [400,266,531,37], [781,481,532,45]
])
py, col = np.indices((1024, 512))
angle = np.clip((col-2)/507, 0, 1)*np.pi*2-np.pi/2
sine, cosine = np.sin(angle), np.cos(angle)
front_radius = np.interp(py, sections[:, 0], sections[:, 1])
back_radius = np.interp(py, sections[:, 0], sections[:, 2])
tx = np.where(cosine >= 0, 883+sine*front_radius, 1300-sine*back_radius)
side_y = np.interp(py, profile[:, 0], profile[:, 1])
side_x = np.interp(py, profile[:, 0], profile[:, 2])+cosine*np.interp(py, profile[:, 0], profile[:, 3])
def sample(x, y):
    return np.stack([ndimage.map_coordinates(clean[:, :, i].astype(float), [y,x], order=1, mode='nearest') for i in range(3)], axis=-1)
weight = np.clip((.81-np.abs(cosine))/.56, 0, 1)
weight = weight**2*(3-2*weight)*np.clip((395-py)/47, 0, 1)
wrap = sample(tx, py)*(1-weight[..., None])+sample(side_x, side_y)*weight[..., None]
result = np.concatenate([clean, wrap.astype(np.uint8)], axis=1)
Image.fromarray(result).save(ROOT / 'Content/Data/centaur.jpg', quality=90, subsampling=0, optimize=True)
