"""Astra's restored riverbank. Rebuild with
Blender -b --factory-startup --python Tools/Blender/garden.py

To export sculpting changes, open Art/Astra/Garden.blend in background
mode and run this script with -- --export-only. Each plant is a parented
collection with editable branches, individual petals and material slots.
"""
from math import cos, sin, pi, tau
from random import Random
from pathlib import Path
from mathutils import Vector
import bpy
import base64
import json
import sys
import struct

root = Path(__file__).resolve().parents[2]
scene = bpy.context.scene
rng = Random(7183)
v = Vector
palette = {
    'stem': '32765d', 'leaf': '388349', 'lime': 'a3cf4d', 'frost': '7bc2a0',
    'coral': 'ec635d', 'rose': 'f994a9', 'ivory': 'fff4c1', 'orange': 'ef8219',
    'pollen': 'ffca3a', 'trunk': '55332a', 'bark': '784833', 'pine': '286039',
    'emerald': '3b9767', 'aqua': '58b590', 'lilac': 'ad75be', 'veil': 'f8bce2',
}
materials = {}


def plant(key, name, x):
    global parent, group
    group = bpy.data.collections.new(name)
    scene.collection.children.link(group)
    parent = bpy.data.objects.new(name, None)
    group.objects.link(parent)
    parent['species'] = key
    parent.empty_display_size = .03
    parent.location = (x, 0, 0)


def model(name, vertices, faces, colors):
    geo = bpy.data.meshes.new(name)
    geo.from_pydata(vertices, [], faces)
    geo.validate()
    geo.update()
    obj = bpy.data.objects.new(name, geo)
    obj.parent = parent
    group.objects.link(obj)
    slots = list(dict.fromkeys(colors))
    for name in slots:
        geo.materials.append(materials[name])
    for i, polygon in enumerate(geo.polygons):
        polygon.material_index = slots.index(colors[i % len(colors)])
        polygon.use_smooth = True
    return obj


def polar(angle, radius, z):
    return v((radius*cos(angle), radius*sin(angle), z))


def stem(name, path, radii, color='stem', count=5):
    points, faces = [], []
    for i, p in enumerate(path):
        axis = (path[min(len(path)-1, i+1)]-path[max(0, i-1)]).normalized()
        u = axis.cross(v((0, 1, 0))).normalized()
        w = axis.cross(u)
        for j in range(count):
            a = j*tau/count
            points.append(p+radii[i]*(cos(a)*u+sin(a)*w))
            k = i*count+j
            m = i*count+(j+1) % count
            if i:
                faces.append((k-count, m-count, m, k))
    model(name, points, faces, [color])


def lily():
    plant('lily', 'Sevenfold water lily', -2)
    for i in range(3):
        a = i*tau/3
        center = polar(a, .31, .024+i*.008)
        points = [center]
        for j in range(13):
            b = a+(.068+j*.072)*tau
            points.append(center+polar(b, .368+.042*sin(j*2.7), .005+.033*cos(b)))
        model('Cleft floating pad', points, [(0, j, j+1) for j in range(1, 13)], ['stem', 'leaf', 'leaf'])
    stem('Calyx', [v((0, 0, 0)), v((0, 0, .216))], [.064, .115])
    for layer in range(3):
        for j in range(7):
            a = (j+.5*layer)*tau/7
            vertices, faces, colors = [], [], []
            for k in range(5):
                t = k/4
                center = polar(a, .064+(.512-.143*layer)*t, .153+.024*layer+(.173+.137*layer)*t*t+.068*sin(t*pi))
                width = (.157-.029*layer)*(.088+sin(pi*t)**.76)
                for side in (-1, 0, 1):
                    vertices.append(center+polar(a+pi/2, side*width, .03*abs(side)*sin(pi*t)))
                if k:
                    i = k*3
                    faces.extend([(i-3, i-2, i+1, i), (i-2, i-1, i+2, i+1)])
                    shade = ['coral', 'rose', 'ivory'][min(2, layer+(k>2))]
                    colors.extend([shade, shade])
            model('Fluted petal', vertices, faces, colors)
    points = [v((0, 0, .416))]+[polar(j*tau/9, .101, .293) for j in range(9)]
    model('Seed crown', points, [(0, j+1, 1+(j+1) % 9) for j in range(9)], ['pollen', 'orange'])
    for j in range(7):
        a = j*tau/7
        stem('Anther', [polar(a, .059, .223), polar(a, .118, .407), polar(a, .123, .461)],
             [.009, .024, .004], 'pollen', 3)


def fern():
    plant('fern', 'Fountain fern', 0)
    for i in range(7):
        a = i*2.39996
        r = .42+.32*rng.random()
        h = .54+.45*rng.random()

        def at(t):
            return polar(a+.21*t*t, r*t**1.45, h*(1.69*t-.91*t*t))

        stem('Arching rachis', [at(k/5) for k in range(6)], [.015, .013, .011, .009, .006, .003], 'leaf', 3)
        for side in [-1, 1]:
            points, faces = [], []
            for j in range(7):
                t = .176+.109*j+.018*side
                base = at(t)
                reach = .107+.076*sin(pi*t)
                b = a+side*(.998-.27*t)
                points.extend([base, at(t+.093), base+polar(b, reach*.65, .061), base+polar(b, reach, .032)])
                k = len(points)-4
                faces.extend([(k, k+1, k+2), (k+1, k+3, k+2)])
            model('Paired pinnae', points, faces, ['leaf', 'frost' if i % 2 else 'lime'])


def willow():
    plant('willow', 'Amethyst willow', 2)
    fork = v((-.032, .035, .387))
    stem('Twisting bole', [v((0, 0, 0)), v((.03, -.009, .089)), v((.041, 0, .143)),
         v((.037, .017, .208)), v((.027, .037, .244)), v((.002, .047, .322)), fork],
         [.094, .065, .057, .049, .042, .039, .041], 'trunk', 8)
    for i in range(7):
        a = tau*i/7
        stem('Buttress', [v((.038, 0, .17)), polar(a, .104, .039), polar(a, .192, .002)],
             [.051, .023, .006], 'trunk')
    for i in range(10):
        a, h, d = 2.39996*i, .57+.04*i, .437-.033*i
        tip = polar(a, d, h)
        joint = polar(a+.09, d*.47, .43+.019*i)
        stem('Bough', [fork, joint, joint.lerp(tip, .61)+v((0, 0, .037)), tip], [.029, .021, .012, .006], 'bark')
        # Each tuft has a dark underside, a lighter mantle, then a
        # pair of hanging flower racemes that move with the shoot.
        for k in range(4):
            b = a+k*1.57
            center = tip+polar(b, .088, k*.032)
            r = .115+.061*rng.random()
            points = [center+polar(b, .046, .123), center-v((0, 0, .074))]
            faces, colors = [], []
            for j in range(7):
                points.append(center+polar(j*tau/7, r*(.76+.52*rng.random()), .035*rng.random()))
                q, s = 2+j, 2+(j+1) % 7
                faces.extend([(0, q, s), (1, s, q)])
                colors.extend(['emerald' if j % 2 else 'aqua', 'pine'])
            model('Crown', points, faces, colors)
            # A fan of curved blades breaks up the angular shoulders.
            leaflets, fan = [], []
            for j in range(7):
                pivot = points[2+j]
                heading = j*tau/7
                foot = pivot.lerp(points[0], .37)
                idx = len(leaflets)
                leaflets.extend([foot, pivot+polar(heading-.63, .046, -.019),
                                  pivot+polar(heading+.63, .046, -.013),
                                  pivot+polar(heading, .081, -.098)])
                fan.extend([(idx, idx+1, idx+2), (idx+1, idx+3, idx+2)])
            model('Willow leaf skirts', leaflets, fan, ['emerald', 'aqua', 'emerald', 'pine'])
            for m in range(2):
                p = center+polar(b+.38*m, .71*r, .021)
                length = .141+.235*rng.random()
                points, faces = [], []
                for j in range(6):
                    t = j/5
                    w = .019*(1-t*.74)
                    q = p+polar(b, .047*sin(t*pi)+.016*t, -t*length)
                    points.extend([q+polar(b+pi/2, -w, 0), q+polar(b+pi/2, w, .007)])
                    if j:
                        n = j*2
                        faces.append((n-2, n-1, n+1, n))
                model('Pendant blossom', points, faces, ['pine', 'emerald', 'lilac', 'lilac', 'veil'])
                flowers, petals = [], []
                for j in range(3, 6):
                    q = points[2*j]
                    r = .023-.003*(j-3)
                    for n in range(3):
                        a2 = n*tau/3+j
                        idx = len(flowers)
                        flowers.extend([q+v((0, 0, .026)), q+polar(a2, r, -.002),
                                        q+polar(a2+.77, r, -.013)])
                        petals.append((idx, idx+1, idx+2))
                model('Pea flowers', flowers, petals, ['lilac', 'veil', 'rose'])


def export():
    parts = {}
    graph = bpy.context.evaluated_depsgraph_get()
    for stand in sorted((o for o in scene.objects if 'species' in o), key=lambda o:o.name):
        lookup, faces = {}, []
        for child in sorted(stand.children, key=lambda o:o.name):
            if child.hide_render:
                continue
            obj = child.evaluated_get(graph)
            data = obj.to_mesh()
            transform = stand.matrix_world.inverted() @ obj.matrix_world
            data.calc_loop_triangles()
            for tri in data.loop_triangles:
                rgb = data.materials[tri.material_index].diffuse_color
                color = tuple(round(max(0, min(1, x))**(1/2.2)*255) for x in rgb[:3])
                for index in tri.vertices:
                    x, y, z = transform @ data.vertices[index].co
                    point = tuple(round(c*16384) for c in (x, z, -y))+color
                    faces.append(lookup.setdefault(point, len(lookup)))
            obj.to_mesh_clear()
        payload = bytearray(struct.pack('<H', len(lookup)))
        for point in lookup:
            payload.extend(struct.pack('<hhhBBB', *point))
        payload.extend(struct.pack('<%dH' % len(faces), *faces))
        parts[stand['species']] = base64.b64encode(payload).decode()
        print(stand.name, len(faces)//3, 'triangles')
    assert set(parts) == {'willow', 'lily', 'fern'}
    (root/'Web/Art/Garden.json').write_text(json.dumps(parts, separators=(',', ':'))+'\n')


if '--export-only' not in sys.argv:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.name = 'Astra • the restored riverbank'
    for name, shade in palette.items():
        mat = bpy.data.materials.new(name)
        mat.diffuse_color = tuple((x/255)**2.2 for x in bytes.fromhex(shade))+(1,)
        materials[name] = mat
    lily()
    fern()
    willow()
    for area in bpy.context.screen.areas:
        if area.type == 'VIEW_3D':
            area.spaces.active.shading.color_type = 'MATERIAL'
            area.spaces.active.region_3d.view_distance = 6.24
    bpy.context.preferences.filepaths.save_version = 0
    bpy.context.preferences.filepaths.file_preview_type = 'NONE'
    bpy.ops.wm.save_as_mainfile(filepath=str(root/'Art/Astra/Garden.blend'), compress=True)
export()
