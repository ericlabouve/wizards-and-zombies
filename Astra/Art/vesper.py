"""Build the Vesper Abbey masonry in Blender. Distances are in metres.
The bank is shared across all nine portals and the four cloister walls.
"""
from pathlib import Path
import random,sys
from math import sin,cos,pi
from mathutils import Vector
import bpy
import numpy as np
sys.path.insert(0,str(Path(__file__).resolve().parent))
from meshbank import Bank,root

bank=Bank("vesper")
rng=random.Random(323569)
u=rng.uniform
v,f,c,uv,w=[],[],[],[],[]
stone=(.249,.293,.35)
alloy=(.401,.237,.068)
iron=(.073,.09,.124)
def tint(a,b):
    return tuple(i*b for i in a)
def point(q,col):
    v.append(tuple(q));c.append(col)
    return len(v)-1
def face(*ps):
    f.append(tuple(ps))
def close(name,kind="matte",flat=True):
    dye=(4,np.array(uv),w) if uv else None
    obj=bank.add(name,v,f,c,kind,not flat,portrait=dye)
    if dye:
        img=bpy.data.images.load(str(root.parent/'Web/Art/foliage.png'),check_existing=True)
        img.filepath='//../../Web/Art/foliage.png'
        mat=bpy.data.materials.get('Climbing ivy')
        if not mat:
            mat=bpy.data.materials.new('Climbing ivy')
            mat.use_nodes=True
            shader=mat.node_tree.nodes.get('Principled BSDF')
            atlas=mat.node_tree.nodes.new('ShaderNodeTexImage')
            atlas.image=img
            atlas.location=(-610,300)
            for label in ('Alpha','Base Color'):
                mat.node_tree.links.new(atlas.outputs['Alpha' if label=='Alpha' else 'Color'],shader.inputs[label])
        obj.data.materials[0]=mat
    print(name,len(obj.data.loop_triangles),'triangles')
    v.clear();f.clear();c.clear();uv.clear();w.clear()
    return obj
def bridge(lo,hi):
    for i in range(len(lo)):
        face(lo[i-1],lo[i],hi[i],hi[i-1])
def finial(at,profile,col=stone,steps=6):
    prev=[]
    for h,r,t in profile:
        ring=[point(at+Vector((r*cos(i*2*pi/steps),r*sin(i*2*pi/steps),h)),tint(col,t))
             for i in range(steps)]
        if prev:bridge(prev,ring)
        else:face(*ring[::-1])
        prev=ring
    face(*prev)
def voussoir(poly,y,depth,col):
    """Chamfer individual wedge stones. Keep divisions filled in the core."""
    center=sum((Vector((x,0,z)) for x,z in poly),Vector((0,0,0)))/len(poly)
    prev=[]
    for d,k,t in [(-depth,.91,.83),(-depth+.025,1,.63),(depth-.025,1,1.1),(depth,.91,.96)]:
        ring=[point((x*k+center.x*(1-k),y+d,z*k+center.z*(1-k)),tint(col,t)) for x,z in poly]
        if prev:bridge(prev,ring)
        else:face(*ring[::-1])
        prev=ring
    face(*prev)

# A subtly warped, continuous substrate. All 13 x 13 patches join flush.
# The close masonry contours come from matching physical normal scans.
for j in range(11):
    for i in range(11):
        inside=i%10 and j%10
        p=(i*.4-2,j*.4-2,u(-.012,.005) if inside else 0.)
        point(p,tint((.62,.71,.8),u(.88,1.07)))
        if i and j:
            a=len(v)-1
            face(a-12,a-11,a,a-1)
close('SBankEWSett',flat=False).location.y=6

def arch(t):
    return 2.842*cos(t),3.145+1.003*sin(t)+.946*(1-cos(t))
def course(sign,a,off,shape=0):
    x,z=arch(a)
    return sign*(x+off*cos(a)),z+off*sin(a)+shape
for s in (-1,1):
    for i in range(11):
        a=(pi*.5/11)*i
        b=a+pi*.5/11
        k=u(-.041,.051)
        poly=[course(s,p,o) for p,o in [(a,-.171),(b,-.171),(b,.199+k),(a,.199+k)]]
        voussoir(poly,0,u(.317,.348),tint(stone,u(.66,1.27)))
    for z,x,width,h in [(0.,2.858,.256,3.15),(2.85,2.858,.347,.42),(.03,2.858,.316,.49)]:
        poly=[(s*(x+dx*width),z+dz*h) for dx,dz in [(-1,0),(1,0),(1,1),(-1,1)]]
        voussoir(poly,0,width+.111,tint(stone,.73 if z==0 else 1.1))
    for sign in (-1,1):
        finial(Vector((2.871*s,.341*sign,.04)),[(0,.117,.53),(.37,.142,.78),(.531,.082,.94),
            (2.76,.082,.99),(2.91,.16,1.24)],stone,7)
    finial(Vector((s*2.873,0,3.12)),[(0,.261,.58),(.31,.223,.81),(.357,.263,.97),(.443,.171,1.27),
        (.81,.101,1.06),(1.2,.003,1.24)])
for side in (-1,1):
    voussoir([(-.212,5.31),(-.138,4.88),(0,4.75),(.138,4.88),(.212,5.31)],.346*side,.109,tint(stone,1.41))
close("EWGothic")

# Polished keeper's seals match the shield and the front latch.
for side in (-1,1):
    for i in range(10):
        a=2*pi*i/10
        p=Vector((.123*cos(a),side*.482,5.058+.148*sin(a)))
        finial(p,[(-.036,.019,.68),(0,.031,1),(.036,.016,1.21)],alloy,5)
    finial(Vector((0,.479*side,4.997)),[(-.221,.002,.52),(.061,.116,1),(.194,.002,1.34)],alloy)
    for x in (-2.848,2.848):
        for h in (.54,2.675):
            finial(Vector((x,side*.367,h)),[(0,.124,.69),(.034,.14,1.1),(.091,.135,.98)],alloy,8)
close("EWGilt")

# The decorative leaf atlas already includes a short return of cut stone
# at the top. Round the trailing edge around the parapet on both sides.
def drape(x,y,z,width,height,heading,fold):
    phase=rng.random()
    q=Vector((x,y,z))
    right=Vector((cos(heading),sin(heading),0))
    out=Vector((-sin(heading),cos(heading),0))
    down=Vector((0,0,-1))
    for j in range(5):
        t=j*.25
        for i in range(5):
            a=i*.25
            p=q+down*(height*t)+right*((a-.5)*width+t*.073*sin(10*a+2*fold))+out*(
                fold*sin(a*6+phase+3*t)*t+.038*cos(13*a)+.036*sin(t*6))
            n=point(p,(.14,.352,.146))
            uv.append((.509+.482*a,.491-.485*t))
            w.append((.524*t*t,phase,a*.45))
            if i and j:face(n-6,n-5,n,n-1)
for s in (-1,1):
    drape(s*.128,s*.427,3.276,1.94,1.61 if s>0 else 1.9,0 if s>0 else pi,.056)
close('EWParapet',flat=False).location.y=-3
for k in range(4):
    a=k*pi*.5
    drape(-.504*sin(a),.504*cos(a),1.008,.945,.449+.077*sin(k*3.57),a,.029)
close('EWPall',flat=False).location.x=5
for s in (-1,1):
    for side in (-1,1):
        drape(2.845*s,.406*side,3.34,.733,1.191+.37*s*side,0 if side>0 else pi,.04)
close('EWSwag',flat=False)
bank.save()
