"""Probe wizard neck overlap after baking the native near and distance meshes.

Run with Blender's bundled Python (includes NumPy). Optionally pass the rig
export directory containing actors.bank, distance.lod and ActorBind.inl.
"""
from itertools import product
from pathlib import Path
import re
import struct
import sys

import numpy as np

ASTRA = Path(__file__).resolve().parents[1]


def sections(path):
    data = path.read_bytes()
    magic, count = struct.unpack_from('<II', data)
    assert magic == 0x41535431
    offset = 8
    for _ in range(count):
        size, kind, n, indices = struct.unpack_from('<4I', data, offset)
        offset += 16
        key = data[offset:offset + size].decode()
        offset += size
        stride = 13 if kind >= 5 else 7
        if re.fullmatch(r'A[0-3]_[01]', key):
            verts = np.frombuffer(data, '<f4', n * stride, offset).reshape(n, stride)
            faces = np.frombuffer(data, '<u4', indices, offset + n * stride * 4).reshape(-1, 3)
            if kind >= 5:
                # Ignore loose hair so braids cannot cover up a missing neck.
                faces = faces[np.max(verts[:, 7][faces], axis=1) >= -.5]
            yield key, verts[faces, :3] * 10.  # exported cm to mm
        offset += (n * stride + indices) * 4
    assert offset == len(data)


def rotation(pitch, yaw, roll):
    angles = np.deg2rad([pitch, yaw, roll])
    a, b, c = np.sin(angles)
    d, e, f = np.cos(angles)
    return (np.array([[e, -b, 0], [b, e, 0], [0, 0, 1]]) @
            np.array([[d, 0, -a], [0, 1, 0], [a, 0, d]]) @
            np.array([[1, 0, 0], [0, f, c], [0, -c, f]]))


def edges(tris):
    near = tris[(np.linalg.norm(tris, axis=-1) < 177).any(axis=1)]
    return np.stack([near, near[:, [1, 2, 0]]], axis=2).reshape(-1, 2, 3)


def heights(edge, side):
    # Slice the model sagittally at midline and either side of the spine.
    a, b = edge[:, 0], edge[:, 1]
    keep = (a[:, 1]-side) * (b[:, 1]-side) <= 0
    a, b = a[keep], b[keep]
    t = np.clip((side-a[:, 1]) / (b[:, 1]-a[:, 1]+1e-15), 0, 1)
    point = a + (b-a) * t[:, None]
    return point[np.abs(point[:, 0]) < 76, 2]


def probe(rig=None):
    directory = rig or ASTRA/'Content/AstraData'
    bindings = (rig or ASTRA/'Source/Astral')/'ActorBind.inl'
    rows = bindings.read_text().splitlines()[1:5]
    stances = list(product((-9, 0, 8, 12, 18), (-29, -14, 0, 14, 29), (-2, 2)))
    for name in ('actors.bank', 'distance.lod'):
        parts = dict(sections(directory/name))
        for model, row in enumerate(rows):
            # The pelvis and torso affect both pieces equally. Measure only
            # the head's relative rotation, with the origin at the neck.
            hip, neck = [np.fromstring(v, sep=',') for v in re.findall(r'FVector\(([^)]+)\)', row)[:2]]
            body = edges(parts[f'A{model}_0'] - (neck-hip)*1000.)
            head = edges(parts[f'A{model}_1'])
            overlap = []
            for side in (0, 12, -12):
                top = np.max(heights(body, side), initial=-np.inf)
                for angles in stances:
                    bottom = np.min(heights(head @ rotation(*angles).T, side), initial=np.inf)
                    overlap.append((top-bottom, side, angles))
            gap, side, angles = min(overlap)
            print(f'{name} A{model}: {len(overlap)} probes, minimum vertical overlap {gap:.1f} mm')
            assert gap > 5, f'{name} A{model}: missing neck at {side} mm, pitch/yaw/roll {angles}'


if __name__ == '__main__':
    probe(Path(sys.argv[1]) if len(sys.argv) > 1 else None)
