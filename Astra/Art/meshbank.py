"""Blender mesh master plus compact in-game vertex/index stream, in metres."""
from pathlib import Path
import struct, bpy, numpy as np
root=Path(__file__).resolve().parents[1]
class Bank:
    def __init__(self, label):
        self.label=label
        self.items={}
        bpy.ops.wm.read_factory_settings(use_empty=True)
    def add(self,name,vertices,faces,colors,finish='matte',smooth=True):
        if name in self.items: raise ValueError(name)
        kind=('matte','metal','glow','sky','ice').index(finish)
        m=bpy.data.meshes.new(name)
        m.from_pydata(vertices,[],faces)
        m.validate()
        m.update()
        if smooth: m.polygons.foreach_set('use_smooth',np.ones(len(m.polygons),dtype=bool))
        col=np.ones((len(m.vertices),4),dtype=np.float32)
        col[:,:3]=np.asarray(colors,dtype=np.float32)[:,:3]
        att=m.color_attributes.new(name="Color",type="FLOAT_COLOR",domain="POINT")
        att.data.foreach_set("color",col.ravel())
        mat=bpy.data.materials.get(finish)
        if mat is None:
            mat=bpy.data.materials.new(finish)
            mat.use_nodes=True
            sh=mat.node_tree.nodes.get("Principled BSDF")
            vc=mat.node_tree.nodes.new('ShaderNodeVertexColor')
            vc.layer_name="Color"
            mat.node_tree.links.new(vc.outputs[0],sh.inputs['Base Color'])
            sh.inputs['Metallic'].default_value=.79 if finish=='metal' else .12
            sh.inputs['Roughness'].default_value=[.43,.27,.28,.8,.19][kind]
            if kind in (2,3):
                mat.node_tree.links.new(vc.outputs[0],sh.inputs['Emission Color'])
                sh.inputs['Emission Strength'].default_value=3 if kind==2 else 1
        m.materials.append(mat)
        obj=bpy.data.objects.new(name,m)
        bpy.context.scene.collection.objects.link(obj)
        m.calc_loop_triangles()
        idx=np.empty(len(m.loop_triangles)*3,dtype=np.int32)
        m.loop_triangles.foreach_get('vertices',idx)
        v=np.array(vertices,dtype=np.float32)
        if smooth:
            n=np.empty_like(v)
            m.vertices.foreach_get('normal',n.ravel())
        else:
            n=np.empty((len(m.loop_triangles),3),dtype=np.float32)
            m.loop_triangles.foreach_get('normal',n.ravel())
            n=np.repeat(n,3,axis=0)
            v=v[idx];col=col[idx]
            idx=np.arange(len(idx),dtype=np.int32)
        if len(idx)==0 or not np.isfinite(v).all(): raise ValueError(name)
        data=np.empty((len(v),7),dtype='<f4')
        data[:,:3]=v[:,[1,0,2]]*100
        data[:,3:6]=n[:,[1,0,2]]
        data[:,6:].view(np.uint8)[:]=np.rint(np.clip(col,0,1)*255)
        key=name.encode('ascii')
        self.items[name]=struct.pack('<IIII',len(key),kind,len(v),len(idx))+key+data.tobytes()+idx.tobytes()
        return obj
    def save(self):
        folder=root/'Content/AstraData'
        folder.mkdir(exist_ok=True,parents=True)
        with (folder/(self.label+'.bank')).open('wb') as f:
            f.write(struct.pack('<II',0x41535431,len(self.items)))
            for data in self.items.values():f.write(data)
        bpy.context.preferences.filepaths.save_version=0
        bpy.ops.wm.save_as_mainfile(filepath=str(root/'Art'/(self.label+'.blend')),compress=True)
        print("ASTRA SAVED",self.label,len(self.items))
