"""Bake optional far representations from Blender masters, retaining rig pivots.
Run with Blender after regenerating actors or shore. No source meshes are edited.
"""
from pathlib import Path
import re
import struct
import sys

import bpy
import numpy as np

art = Path(__file__).resolve().parent
sys.path.insert(0, str(art))
from meshbank import Bank

data = art.parent / 'Content/AstraData'
out = Bank('distance')
# Ratios vary by silhouette. Preserve the lower-poly limb geometry, glowing
# keyholes, attack signals and all three distinct enemy head profiles.
ratios = dict(STower=.24, STooth=.31, SLock=.22, SMouth=.22,
              SCarve=.24, SCoffer=.22, ADiver=.35, ACrest0=.38, ACrest2=.38)


def simplify(obj, kind, raw, ratio):
    source = obj.data
    paint = source.color_attributes['Color']
    if kind >= 5:
        # The .blend has baked preview colors. Restore shader tint, mask
        # and UVs as point attributes before Blender interpolates them.
        assert len(source.vertices) == len(raw)
        paint.data.foreach_set('color', (raw[:, 24:28].astype('f') / 255).ravel())
        uv = source.attributes.new('st', 'FLOAT2', 'POINT')
        uv.data.foreach_set('vector', raw[:, 28:36].copy().view('<f4').ravel())
    mod = obj.modifiers.new('Distance', 'DECIMATE')
    mod.ratio = ratio
    mod.use_collapse_triangulate = True
    bpy.context.view_layer.update()
    reduced = obj.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
    pts = np.empty((len(reduced.vertices), 3), 'f')
    reduced.vertices.foreach_get('co', pts.ravel())
    tint = np.empty((len(pts), 4), 'f')
    reduced.color_attributes['Color'].data.foreach_get('color', tint.ravel())
    reduced.calc_loop_triangles()
    tris = np.empty((len(reduced.loop_triangles), 3), 'i')
    reduced.loop_triangles.foreach_get('vertices', tris.ravel())
    portrait = None
    if kind >= 5:
        st = np.empty((len(pts), 2), 'f')
        reduced.attributes['st'].data.foreach_get('vector', st.ravel())
        st[:, 1] = 1 - st[:, 1]
        st[tint[:, 3] < .5] = -1
        portrait = (kind - 5, st, tint[:, :3])
    name = obj.name
    before = len(source.loop_triangles)
    assert 0 < len(tris) < before, name
    finish = ('matte','metal','glow','sky','ice')[kind] if kind < 5 else 'matte'
    out.add(name, pts.tolist(), tris.tolist(), tint, finish, source.polygons[0].use_smooth, portrait)
    print(name, before, '->', len(tris), flush=True)


for label in ('shore', 'actors'):
    bpy.ops.wm.open_mainfile(filepath=str(art / (label + '.blend')), load_ui=False)
    with (data / (label + '.bank')).open('rb') as f:
        magic, count = struct.unpack('<2I', f.read(8))
        assert magic == 0x41535431
        for _ in range(count):
            k, kind, n, ni = struct.unpack('<4I', f.read(16))
            name = f.read(k).decode()
            stride = 52 if kind >= 5 else 28
            raw = np.frombuffer(f.read(n * stride), dtype='u1').reshape(n, stride)
            f.seek(4 * ni, 1)
            ratio = ratios.get(name)
            if re.fullmatch('A[0-7]_[01]', name):
                ratio = .27 if ni > 60000 else .39
                # Wisps, corneal detail and clasps are close-up embellishments.
                # Keep distant wizards at their original crowd triangle cost.
                if name[1] in '0123':
                    ratio = .228 if name[-1]=='1' else .258
            if ratio:
                simplify(bpy.data.objects[name], kind, raw, ratio)

assert ratios.keys() <= out.items.keys()
with (data / 'distance.lod').open('wb') as f:
    f.write(struct.pack('<II', magic, len(out.items)))
    for item in out.items.values():
        f.write(item)
