"""Read-only comparison of the current game master, never used in the new mesh."""
from pathlib import Path
import bpy,struct,numpy as np
from mathutils import Vector
from math import pi

def build():
    art=Path(__file__).resolve().parents[1]
    with bpy.data.libraries.load(str(art/'actors.blend'),link=False) as (catalog,take):
        take.objects=[name for name in catalog.objects if name.startswith(('A3_','AShoe3_'))]
    models={o.name:o for o in take.objects}
    for o in take.objects:
        bpy.context.collection.objects.link(o)
        o.location=Vector((-3.45,0,0))-o.location+Vector((0,0,2*o.location.z))
        o.rotation_euler.z=pi
    atlas=bpy.data.images.load(str(art.parents[1]/'Content/Data/actor3.jpg'))
    with open(art.parent/'Content/AstraData/actors.bank','rb') as f:
        magic,n=struct.unpack('<II',f.read(8))
        for i in range(n):
            m,kind,nv,ni=struct.unpack('<4I',f.read(16))
            name=f.read(m).decode()
            data=f.read(nv*(52 if kind>=5 else 28))
            f.seek(ni*4,1)
            if name not in models or kind<5:continue
            obj=models[name]
            raw=np.frombuffer(data,dtype='u1').reshape((nv,-1))
            colors=raw[:,24:28].astype('f')/255
            obj.data.color_attributes['Color'].data.foreach_set('color',colors.ravel())
            mat=obj.data.materials[0].copy()
            node=mat.node_tree.nodes.new
            link=mat.node_tree.links.new
            sh=mat.node_tree.nodes['Principled BSDF'];sh.inputs['Roughness'].default_value=.57
            tint=node('ShaderNodeVertexColor');tint.layer_name="Color"
            tex=node('ShaderNodeTexImage');tex.image=atlas
            mask=node('ShaderNodeMixRGB');mask.blend_type='MULTIPLY'
            link(tint.outputs['Alpha'],mask.inputs[0])
            link(tint.outputs['Color'],mask.inputs[1])
            link(tex.outputs[0],mask.inputs[2])
            link(mask.outputs[0],sh.inputs['Base Color'])
            obj.data.materials[0]=mat
