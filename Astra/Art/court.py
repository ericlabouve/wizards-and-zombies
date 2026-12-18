"""Astra's World / the two courts. Generate with:
node --experimental-default-type=module Astra/Art/court.mjs
Blender -b --factory-startup --python-exit-code 1 --python Astra/Art/court.py

Pose-matched rigid pieces from the original sculpture rigs. Paint contact
shadows, enamel crazing, salt patina and fired glazes into the vertex bank.
The Blender master separates each automaton for inspection in the viewport.
"""
import sys, json
from pathlib import Path
import bpy
import numpy as np
root=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(root/'Astra/Art'))
from meshbank import Bank
from court_relief import embellish

bank=Bank('court')
data=root/'.web-build/courtBank'
manifest=json.loads((data/'list.json').read_text())
labels=['','Bell Prior','Sirocco','Asterion','Sun','Last Astronomer','Last Hour','Moon','Ink Regent','Glass Newt','Nacre']
def exposure(v):
    """Ten orthographic depth sweeps to bake occlusion into each moving part."""
    v=v-v.mean(axis=0)
    dim=416
    scale=(dim*.49)/max(np.sqrt((v*v).sum(axis=1)).max(),.1)
    p=v*scale
    score=np.zeros(len(v))
    for i in range(10):
        y=.9-i*.2
        r=np.sqrt(1-y*y)
        n=np.array([np.sin(2.4*i)*r,np.cos(2.4*i)*r,y])
        a=np.cross(n,[0,0,1])/r
        b=np.cross(n,a)
        u=((p*a).sum(axis=1)+dim/2).astype('i')
        w=((p*b).sum(axis=1)+dim/2).astype('i')
        pix=u+dim*w
        z=(p*n).sum(axis=1)
        buf=np.full(dim*dim,-9999.)
        np.maximum.at(buf,pix,z)
        buf=buf.reshape(dim,dim)
        for axis in (0,1):
            buf=np.maximum(buf,np.maximum(np.roll(buf,1,axis),np.roll(buf,-1,axis)))
        score+=np.minimum(1,np.maximum(0,(buf.ravel()[pix]-z-1.5)*.20))
    return np.clip(1.45-.118*score,.52,1.13)
def enamel(raw,exposed,id,risen,lit):
    x,y,z=raw[:,:3].T
    rgb=raw[:,3].astype('u4')
    pigment=np.stack(((rgb>>16)&255,(rgb>>8)&255,rgb&255),1)/255.
    tint=pigment**2.16
    kind=raw[:,5]
    swirl=np.sin(5*x+np.cos(z*4)*2+y*2)
    lines=np.sin(14*x+swirl*5+z*3)
    grit=(np.cos(x*47+y*52+z*123)+np.sin(x*146+y*76-z*86))*.5
    if lit:return np.clip(tint*(.86+.13*grit[:,None])+.03,0,1)
    grain=(1+.08*swirl+.10*lines+.135*grit)[:,None]
    patina=np.clip((lines+grit*.8-.67)*.68,0,.57)
    if id in (1,5,6):
        w=patina*(kind==1)
        tint=tint*(1-w[:,None])+np.array([.031,.154,.126])*w[:,None]
        rim=np.clip((tint.sum(axis=1)-.6)*.48,0,.34)*(kind==1)
        tint+=np.array([.98,.55,.21])*rim[:,None]
    if id in (2,4,7):
        veins=(.5+.5*np.sin(x*22+z*4+swirl*1.5))**9
        tint+=veins[:,None]*(kind==11)[:,None]*np.array([.18,.34,.39])
    if id==8:
        china=(kind==2)
        ink=(np.cos(z*29+np.sin(x*13)*2)+np.sin(y*18-z*5)+.18*grit>1.02)&china
        # Dark cobalt field, ivory islands and gilt ceramic repairs.
        tint[china]=np.array([.012,.031,.16])
        tint[ink]=np.array([.78,.79,.66])
        tint[(grit>.89)&china]=np.array([1,.57,.067])
    if id==3:
        speckle=np.maximum(0,grit)**7
        tint+=np.array([.103,.35,.56])*speckle[:,None]
    if id==10:
        # Night blue chartwork, a warm throat and pale blue flank markings.
        skin=(kind<=3)
        tone=np.clip(.5+.54*y+.09*swirl,.0,1.)
        tint[skin]=(np.array([.035,.096,.227])*tone[:,None]+np.array([.31,.70,.71])*(1-tone[:,None]))[skin]
        foam=(np.cos(z*11+x*2.16+np.sin(5*y))+.4*grit>1.09)&skin
        tint[foam]+=np.array([.3,.37,.184])
        lines_of_light=(np.sin(z*1.77+np.cos(x*4.38+y)+y*3.)>.965)&skin
        tint[lines_of_light]+=np.array([.33,.19,.041])
        tint[(grit>.93)&skin]+=np.array([.49,.60,.67])
    if id==9:
        # Deepen the root of the coral fan and light its nacreous lip.
        tip=np.clip((abs(x)-.51)*1.17-z*.17,0.,1.)
        fan=(kind==13)|(kind==10)
        tint[fan]=(np.array([.23,.012,.032])+
                   tip[:,None]**3*np.array([.72,.107,.082]))[fan]
        rim=np.maximum(0,np.cos(22*x+13*z+swirl))**5
        tint+=np.array([.046,.12,.218])*rim[:,None]*(kind<=2)[:,None]
        tint+=np.array([.42,.10,.081])*(kind==13)[:,None]*np.maximum(0,lines[:,None])
    if risen:
        # White salts and small green efflorescences outlining the old wounds.
        salt=np.clip((lines+grit+swirl-1.31)*1.1,0,1)
        tint+=np.array([.041,.24,.19])*salt[:,None]
    return np.clip(tint*grain*exposed[:,None]*1.20+np.array([.009,.009,.015]),0,1)

# Runtime motion keys use relative rotations (signed 16-bit quaternion)
# and translations in 1/1024 m. No file IO on tick, no dynamic allocations.
offset=0
ranges=[]
pieces=[]
frames=[]
for id in range(1,11):
    for risen in range(1 if id==10 else 2):
        parts=[line for line in manifest if line[:2]==[id,risen]]
        group=bpy.data.collections.new(labels[id]+(' / Revenant' if risen else ' / Living'))
        bpy.context.scene.collection.children.link(group)
        raw=[np.fromfile(data/(key+'.xyz'),dtype='<f4').reshape(-1,6) for _,_,key,_,_ in parts]
        exp=exposure(np.concatenate(raw)[:,[0,2,1]])
        ranges.append('{%d,%d,%d},'%(len(pieces),len(parts),offset))
        offset+=len(parts)*16*6
        frames.append((data/f'{id}{risen}.inl').read_text())
        for (_,_,key,bone,lit),points in zip(parts,raw):
            pieces.append('{"%s",%d},'%(key,bone))
            colors=enamel(points,exp[:len(points)],id,risen,lit)
            exp=exp[len(points):]
            verts=points[:,[0,2,1]]
            faces=np.fromfile(data/(key+'.idx'),dtype='<u4').reshape(-1,3)[:,::-1]
            # Preserve outward normals after swapping the Y and Z axes.
            finish='glow' if lit else 'ice' if id in (2,3,4,7,9,10) else 'metal' if (id in (1,5,6) and bone in (1,3,4,6,41,43,113,114,115)) else 'matte'
            v,f,c=embellish(id,risen,bone,lit,points,verts.tolist(),faces.tolist(),colors)
            obj=bank.add(key,v,f,c,finish)
            group.objects.link(obj)
            bpy.context.scene.collection.objects.unlink(obj)
            obj.location=((id-1)%3*14.,(id-1)//3*13.+risen*42.,2.5 if id in (2,4,7) else 0.)
            if id==10:obj.location=(53.,16.,7.)
            if id==1 and bone==5:
                a,q,v=json.loads((data/f'shaft{risen}.json').read_text())
                obj.location.x+=a['x']
                obj.location.y+=a['z']
                obj.location.z+=a['y']
                obj.rotation_mode='QUATERNION'
                obj.rotation_quaternion=(q[3],-q[0],-q[2],-q[1])
                obj.scale=(v['x'],v['z'],v['y'])
            obj['guardian']=labels[id]
            obj['bone']=bone
            obj['second_crossing']=bool(risen)

# Each link is an elliptical rod, 0.19 m long, 0.108 m wide, cast in gold.
def ring(name,R,S,r,color,n=24):
    verts=[];colors=[];faces=[]
    for i in range(n):
        t=i*2*np.pi/n
        for j in range(8):
            a=j*2*np.pi/8
            # Fluted, blackened bronze with two forged reinforcing cuffs.
            cuff=abs(np.sin(t))>.93
            w=r*(1+.12*np.sin(a*3+6*t)+.21*cuff)
            verts.append(((S+w*np.cos(a))*np.sin(t),(R+w*np.cos(a))*np.cos(t),w*np.sin(a)))
            colors.append(np.array([.86,.92,1.] if cuff else color)*(.73+.27*np.cos(4*t+a)))
            a0=i*8+j;b0=((i+1)%n)*8+j
            faces.append((a0,i*8+(j+1)%8,((i+1)%n)*8+(j+1)%8,b0))
    bank.add(name,verts,faces,colors,'metal')
ring('CLink',.076,.042,.015,[.97,.53,.135])
bank.add('CSpray',[(.5,0,0),(0,.5,0),(-.5,0,0),(0,-.5,0),(0,0,1),(0,0,-1)],
         [(i,(i+1)%4,4) for i in range(4)]+[((i+1)%4,i,5) for i in range(4)],
         [[.17,.68,1.],[.57,1.,1.],[.49,.77,.99],[.36,.73,.9],[1.,.84,.49],[.17,.78,.91]],'glow')
bank.save()
dest=root/'Astra/Source/Astral/CourtMotion.inl'
content=['// Generated by Astra/Art/court.py','static constexpr FCourtRig Rigs[]={',*ranges,'};',
         'static constexpr FCourtPart Parts[]={',*pieces,'};',
         'static constexpr FCourtKey Motion[]={',*frames,'};']
assert offset==sum(len(k.splitlines()) for k in frames)
dest.write_text('\n'.join(content)+'\n')
print('COURT_READY',offset,'animation keys',len(pieces),'attachments')
