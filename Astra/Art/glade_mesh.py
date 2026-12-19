"""Author the scanned oak and layered branch rigs in Blender 5.3.

The two reduced Island Tree scans and foliage are already in Web/Art.
World positions, panel bounds, and growth curve follow Web/woodlandTrees.js.
See Web/Art/Sources.md for the existing asset provenance.
"""
from pathlib import Path
from math import sin,cos,exp,tau
from base64 import b64decode
import json,sys,shutil
import bpy
import numpy as np
from mathutils import Vector
sys.path.insert(0,str(Path(__file__).resolve().parent))
from meshbank import Bank,root

bank=Bank('glade')
art=root.parent/'Web/Art'
trees=json.loads((art/'woodland-trees.json').read_text())
def unpack(tree,key,t,width):
    return np.frombuffer(b64decode(tree[key]),dtype=t).reshape((-1,width))

def crown_y(y):
    return .76*y+.24*(1-np.exp(-6*y))/.99752125

def cm(a):
    return (float(a[0]),-float(a[2]),float(a[1]))

def appearance(obj,source,mask):
    # A portable preview that resolves straight to the original web asset.
    image=bpy.data.images.load(str(art/source),check_existing=True)
    image.filepath='//../../Web/Art/'+source
    material=bpy.data.materials.new(obj.name+' dye')
    material.use_nodes=True
    bsdf=material.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Roughness'].default_value=.79
    node=material.node_tree.nodes.new('ShaderNodeTexImage')
    node.image=image
    node.location=(-640,260)
    material.node_tree.links.new(node.outputs['Color'],bsdf.inputs['Base Color'])
    if mask:material.node_tree.links.new(node.outputs['Alpha'],bsdf.inputs['Alpha'])
    obj.data.materials[0]=material

def save(name,v,f,uv,move,file,mask=True):
    assert len(move)==len(uv)==len(v)
    obj=bank.add(name,v,f,[(.25,.33,.17)]*len(v),portrait=(4,np.array(uv),move))
    appearance(obj,file,mask)
    return obj

for ix,tree in enumerate(trees):
    # Keep the crown's original projection. Correct the roots for the
    # wider gameplay footprint and preserve broad, walkable sight lines.
    suffix=f'0{ix+1}'
    width=9.67 if ix==0 else 8.53
    def coord(x,y,z):
        k=1+.35*max(0,1-y/.28)**2
        return cm((x*width*k,crown_y(y)*8.49-.11,z*width*k))
    p=unpack(tree,'positions','<i2',3).astype(float)/32767
    uv=unpack(tree,'uv','<u2',2).astype(float)/65535
    f=unpack(tree,'indices','<u2',3)
    colors=[(.74,.741,.661)]*len(p)
    trunk=save('EWIsland'+str(ix),[coord(*q) for q in p],f.tolist(),uv,colors,
        f'woodland-bark-{suffix}.jpg',False)
    trunk.location.x=ix*13
    v,f,uv,move=[],[],[],[]
    for x,y,z,w,h,dx,dz,u0,v0,u1,v1 in tree['panels']:
        n=len(v)
        for s,t,u,b in ((-1,-1,u0,v0),(1,-1,u1,v0),(1,1,u1,v1),(-1,1,u0,v1)):
            point=coord(x+s*.5*w*dx,y+t*.5*h,z+s*.5*w*dz)
            v.append(point)
            uv.append((u,b))
            motion=min(1.,.1+.94*max(0.,y-.191)+.22*t)
            move.append((max(.032,motion),(.24*x+.12*y+.23*z)%1,
                (.52*y+.19*z-.29*x)%1))
        f.extend([(n,n+1,n+2),(n,n+2,n+3)])
    crown=save('EWLeaves'+str(ix),v,f,uv,move,f'woodland-crown-{suffix}.webp')
    crown.location.x=ix*13
    shutil.copyfile(art/f'woodland-bark-{suffix}.jpg',root/'Content/AstraData'/f'woodland-bark-{suffix}.jpg')

# Young ferns encircle the roots. Curve each frond out and over
# rather than using a vertical standing card.
v,f,uv,move=[],[],[],[]
for j in range(13):
    a=tau*j/13
    outward=Vector((cos(a),sin(a),0))
    across=Vector((-sin(a),cos(a),0))
    length=.49+.121*cos(2.48*j)
    for k in range(5):
        t=k*.25
        root=outward*(.88+.23*sin(j*3)+length*t*t)
        root.z=.014+length*(1.91*t-1.24*t*t)
        n=len(v)
        for sign in (-1,1):
            v.append(tuple(root+across*(sign*.89*length)))
            uv.append((.245+.231*sign,.018+.462*t))
            move.append((.66*t,j*.076,((j*23)%13)*.076))
        if k:f.append((n-2,n-1,n+1,n))
save("EWIvy",v,f,uv,move,"foliage.png")
bank.save()
