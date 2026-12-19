"""Create editable wizard guide curves and sample their rest paths for Unreal.
Blender -b --factory-startup -P Astra/Art/tresses.py creates the master.
Blender -b Astra/Art/tresses.blend -P Astra/Art/tresses.py -- export
re-exports artist edits. Guide controls in centimetres, bind space in metres.
"""
from pathlib import Path
import bpy, math, sys
from mathutils import Vector

ART = Path(__file__).resolve().parent
dest = ART.parent/'Source/Astral/TressBind.inl'
# Coordinates from actors.blend in head space. Forward, lateral, up.
# Elara's ringlets open outward in alternating arcs beneath the brim.
guides = [
(0, 23, [(-9,-6,8),(-16,-10,1),(-22,-9,-8),(-24,-14,-17),(-29,-11,-28),(-32,-15,-36),(-31,-11,-46),(-33,-13,-51)]),
(0, 18, [(-8,-7,6),(-14,-13,0),(-15,-17,-7),(-21,-19,-12),(-22,-23,-21),(-28,-21,-28),(-29,-26,-39)]),
(0, 23, [(-9,-4,9),(-17,-3,2),(-23,-5,-6),(-28,-2,-13),(-30,-6,-21),(-33,-4,-29),(-35,-7,-36)]),
(0, 24, [(-9,2,7),(-17,5,2),(-24,3,-6),(-26,8,-15),(-31,6,-25),(-33,10,-33),(-36,8,-39),(-35,11,-46)]),
(0, 19, [(-8,8,7),(-14,13,-1),(-22,15,-8),(-24,19,-16),(-27,16,-24),(-30,20,-32),(-33,19,-41)]),
(0, 15, [(-7,8,6),(-10,15,-1),(-15,20,-10),(-18,26,-13),(-21,25,-19),(-22,29,-24),(-27,29,-28)]),
(0, 10, [(-9,-9,3),(-13,-15,0),(-10,-22,-7),(-14,-30,-9),(-19,-33,-13),(-20,-37,-12)]),
# Two pairs of plaits tucked out from the seams below the floral crown.
(2, 21, [(2,-11,6),(-2,-17,3),(-12,-20,1),(-22,-20,-2),(-26,-22,-12),(-33,-17,-21),(-39,-15,-34),(-39,-16,-50)]),
(2, 13, [(4,-11,6),(-4,-19,2),(-13,-23,-1),(-23,-25,-6),(-28,-26,-16),(-37,-22,-25),(-38,-21,-42)]),
(2, 21, [(2,11,6),(-2,17,3),(-12,20,1),(-22,20,-2),(-27,21,-12),(-32,17,-21),(-39,15,-34),(-40,17,-51)]),
(2, 13, [(4,11,6),(-4,19,2),(-13,23,-1),(-23,25,-6),(-28,26,-16),(-37,22,-25),(-38,21,-42)]),
# Sable's violet waves spill over one edge of the hood.
(3, 25, [(8,12,7),(6,19,1),(2,23,-4),(-6,29,-6),(-12,31,-14),(-21,26,-19),(-26,24,-29),(-30,19,-38),(-33,22,-47)]),
(3, 17, [(10,12,7),(9,19,2),(6,26,-5),(-2,34,-8),(-11,36,-15),(-17,31,-20),(-21,28,-30),(-26,30,-36)]),
(3, 13, [(6,13,6),(3,19,0),(-4,23,-6),(-12,26,-10),(-20,23,-15),(-26,16,-22),(-29,17,-33)]),
(3, 9, [(9,-12,4),(6,-17,0),(2,-20,-5),(-4,-26,-7),(-10,-30,-12),(-14,-27,-19),(-19,-25,-25)]),
]

if 'export' not in sys.argv:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for j,(model,mm,path) in enumerate(guides):
        name=f'Lock{j:02}'
        curve=bpy.data.curves.new(name,'CURVE')
        curve.dimensions='3D'
        curve.bevel_depth=mm*.001
        curve.bevel_resolution=3
        obj=bpy.data.objects.new(name,curve)
        bpy.context.collection.objects.link(obj)
        obj['school']=model
        obj.location=(model*1.05,0,(1.68084,1.65215,1.67835,1.5548)[model])
        obj.color={0:(.79,.75,.65,1),2:(.105,.049,.03,1),3:(.54,.38,.64,1)}[model]
        spline=curve.splines.new('BEZIER')
        spline.bezier_points.add(len(path)-1)
        for i,((x,y,z),p) in enumerate(zip(path,spline.bezier_points)):
            p.co=Vector((y,x,z))*.01
            p.handle_right_type=p.handle_left_type='AUTO'
            p.radius=1-(i/(len(path)-1))**(8 if model==2 else 2)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(ART/'tresses.blend'))

from mathutils.geometry import interpolate_bezier
bpy.context.view_layer.update()
lines=['// Sampled by Astra/Art/tresses.py. Local metres from head joint.']
for obj in sorted(bpy.context.scene.objects,key=lambda o:o.name):
    if 'school' not in obj:continue
    bp=obj.data.splines[0].bezier_points
    pts=[bp[0].co]
    for p,q in zip(bp,bp[1:]):
        pts+=interpolate_bezier(p.co,p.handle_right,q.handle_left,q.co,32)[1:]
    lengths=[0.]
    for p,q in zip(pts,pts[1:]):lengths.append(lengths[-1]+(q-p).length)
    samples=[]
    for step in range(13):
        d=lengths[-1]*step/12
        j=next((k for k in range(1,len(pts)) if lengths[k]>=d),len(pts)-1)
        at=pts[j-1].lerp(pts[j],(d-lengths[j-1])/(lengths[j]-lengths[j-1]))
        samples.append(f'FVector({at.y:.6f},{at.x:.6f},{at.z:.6f})')
    lines.append('    {%d,%.4ff,{%s}},'%(obj['school'],obj.data.bevel_depth,','.join(samples)))
dest.write_text('\n'.join(lines)+'\n')
