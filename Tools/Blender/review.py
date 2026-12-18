"""Import staged game geometry to check scale and topology with Blender.
Preserves the game poses as static review meshes. The browser owns rigging,
custom materials, particles and shader displacement. No source is overwritten.
"""
import bpy, json, math, pathlib
import numpy as np
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
root=pathlib.Path('.web-build/studies')
names=['','Bell Prior','Sirocco','Asterion','Syzygy','Astronomer','Last Hour and Rime','','Ink Regent','Glass Newt']
stages=['The Salt Wake','Inverted Sea','The Dead Engine','Astra’s World']
data=[]
for path in sorted(root.glob('*.json')):
    zone=path.stem.startswith('zone')
    if zone:
        i=int(path.stem[-1])
        name=stages[i]
        offset=(90*(i%2),110+90*(i//2),0)
    else:
        i,cycle=map(int,path.stem.split('-'))
        name=names[i]+(' • Returned' if cycle else ' • Living')
        offset=((i-1)*19,cycle*20,0)
    coll=bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(coll)
    valid=0;dropped=0;total=0
    lo=np.full(3,np.inf);hi=-lo
    for label,v,f in json.loads(path.read_text()):
        points=np.asarray(v,dtype=np.float32).reshape((-1,3))/10000
        indices=np.asarray(f,dtype=np.int32).reshape((-1,3))
        assert np.all(np.isfinite(points)) and indices.min()>=0 and indices.max()<len(points),label
        total+=len(indices)
        # Hidden cast pieces and effect strips collapse to points on purpose.
        a,b,c=points[indices].transpose(1,0,2)
        area=np.linalg.norm(np.cross(b-a,c-a),axis=1)
        active=indices[area>1.e-10]
        dropped+=len(indices)-len(active)
        if not len(active): continue
        ids,mapped=np.unique(active.ravel(),return_inverse=True)
        geo=bpy.data.meshes.new(label or name)
        geo.from_pydata(points[ids].tolist(),[],mapped.reshape((-1,3)).tolist())
        geo.validate(verbose=False);geo.update()
        obj=bpy.data.objects.new(label or name,geo)
        coll.objects.link(obj)
        obj.location=offset
        valid+=len(geo.polygons)
        lo=np.minimum(lo,np.min(points[ids],axis=0));hi=np.maximum(hi,np.max(points[ids],axis=0))
    assert valid>0
    size=(hi-lo).round(2).tolist()
    data.append(dict(label=name,source=total,visible=valid,collapsed=dropped,bounds=size))
    print(name,valid,'faces',size,flush=True)
assert len(data)==20
(root/'report.txt').write_text(json.dumps(data,indent=2))
bpy.ops.wm.save_as_mainfile(filepath=str((root/'Review.blend').resolve()),compress=True)
