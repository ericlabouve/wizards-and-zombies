"""Recast the authored Nightward silhouettes, portrait dyes and joint pivots
into Blender costume sections. Run from project root with Blender -b -P.
The cropped faces use a denser UV bake than the rear cloth and shoes.
"""
from pathlib import Path
import os,sys,json,subprocess,math
from math import cos,sin,pi,tau
from collections import defaultdict
import bpy
import numpy as np
from mathutils import Vector as V
root=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(root/'Astra/Art'))
os.chdir(root)
raw=r"""
import {build} from 'esbuild'
const settings={bundle:true,platform:'node',write:false,format:'esm',loader:{'.jpg':'dataurl'}}
const result=await build({...settings,stdin:{contents:"export {createExportPose} from './Web/actors.js';export {createCentaur} from './Web/centaur.js'",resolveDir:process.cwd()}})
const {createExportPose,createCentaur}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'))
let cast=[]
for(let id=0;id<8;id++){
  const actor=id===7?createCentaur():createExportPose(id)
  actor.root.updateMatrixWorld(true)
  const mesh=actor.root.children[0],joints={},parts=[]
  mesh.skeleton.pose();actor.root.updateMatrixWorld(true)
  for(const b of mesh.skeleton.bones)joints[b.name]=b.matrixWorld.elements.slice(12,15)
  if(id<4)joints.tip=actor.tip.matrixWorld.elements.slice(12,15)
  const verts=[],tris=[]
  function absorb(g,matrix,parent){
    const {position:p,color:c,uv,skinIndex:k,skinWeight:w,aGlow:l}=g.attributes
    const h=verts.length,pos=mesh.position.clone()
    for(let i=0;i<p.count;i++){
      pos.fromBufferAttribute(p,i)
      if(matrix)pos.applyMatrix4(matrix)
      const tag=parent||mesh.skeleton.bones[w.getX(i)>=w.getY(i)?k.getX(i):k.getY(i)].name
      verts.push([pos.x,pos.y,pos.z,c?c.getX(i):1,c?c.getY(i):1,c?c.getZ(i):1,
                 uv&&!matrix?uv.getX(i):-1,uv&&!matrix?uv.getY(i):-1,l?l.getX(i):0,tag])
    }
    const at=i=>h+(g.index?g.index.getX(i):i)
    // The web material is double-sided. Reorient mirrored folds for Blender.
    const norm=g.attributes.normal
    const flip=(a,b,c)=>{
      const p=verts[a],q=verts[b],r=verts[c]
      if(!norm||matrix)return false
      let x=q[0]-p[0],y=q[1]-p[1],z=q[2]-p[2],u=r[0]-p[0],v=r[1]-p[1],w=r[2]-p[2]
      return ((y*w-z*v)*norm.getX(a-h)+(z*u-x*w)*norm.getY(a-h)+(x*v-y*u)*norm.getZ(a-h))<0
    }
    for(let i=0;i<(g.index?.count??p.count);i+=3){const a=at(i),b=at(i+1),c=at(i+2);tris.push(flip(a,b,c)?[a,c,b]:[a,b,c])}
  }
  absorb(mesh.geometry,null,null)
  mesh.traverse(n=>{
    if(n===mesh||!n.isMesh||n.material.transparent||!n.visible)return
    let b=n.parent
    while(b&&!b.isBone)b=b.parent
    if(b)absorb(n.geometry,n.matrixWorld,b.name)
  })
  cast.push({joints,verts,tris})
}
process.stdout.write(JSON.stringify(cast))
"""
data=json.loads(subprocess.check_output(['node','--input-type=module','-e',raw],cwd=root))
# Blender convention +Y forward, +X right, Z up. The web rigs face +Z.
def local(v):return V((-v[0],v[2],v[1]))
names=['hips','head','arm-1','fore-1','arm1','fore1','thigh-1','shin-1','thigh1','shin1','tip','focus']
hooves=['body','head','tail','torso']+[a+b for b in ['FL','FR','HL','HR'] for a in ('upper','lower')]
anchors=[]
skeletons=[]
records=[]
for i,m in enumerate(data):
    joints={k:local(v) for k,v in m['joints'].items()}
    labels=hooves if i==7 else names
    pivots=[joints.get(x,V((0,0,0))) for x in labels]
    skeletons.append(pivots)
    anchors.append('  {'+', '.join('FVector(%.6f,%.6f,%.6f)'%(v.y,v.x,v.z) for v in pivots)+'}')
    print(i,'pivots',[(round(v.x,2),round(v.y,2),round(v.z,2))for v in pivots])
    groups={k:j for j,k in enumerate(labels)}
    groups.update({'jaw':1,'wrist-1':3,'wrist1':5,'focus':5,'tailTip':2})
    if i==7:
        for b in ['FL','FR','HL','HR']:groups['pastern'+b]=groups['lower'+b]
        for side in 'LR':
            for a in ('arm','fore'):groups[a+side]=3
    arr=np.array([v[:-1] for v in m['verts']],dtype='f')
    points=arr[:,[0,2,1]]*[-1,1,1]
    tags=np.array([groups.get(v[-1],0) for v in m['verts']])
    tris=np.array(m['tris'],np.int32)
    t=tags[tris]
    rig=np.where(t[:,1]==t[:,2],t[:,1],t[:,0])
    if i==7:
        # Rowan's single atlas is baked into his existing matte sections.
        # Give the face and tack enough samples to resolve the painting.
        for refine in ((0,1,3),(1,)):
            keep=np.isin(rig,refine)
            p=tris[keep]
            edges=np.stack((p[:,[0,1]],p[:,[1,2]],p[:,[2,0]]),axis=1)
            unique,ix=np.unique(np.sort(edges.reshape(-1,2)),axis=0,return_inverse=True)
            a,b,c=p.T
            ab,bc,ca=ix.reshape((-1,3)).T+len(arr)
            arr=np.concatenate((arr,arr[unique].mean(axis=1)))
            points=np.concatenate((points,points[unique].mean(axis=1)))
            tris=np.concatenate((tris[~keep],np.stack(((a,ab,ca),(b,bc,ab),(c,ca,bc),(ab,bc,ca))).transpose(0,2,1).reshape(-1,3)))
            rig=np.concatenate((rig[~keep],np.tile(rig[keep],4)))
    atlas='centaur' if i==7 else 'actor%d'%i
    tex=bpy.data.images.load(str(root/'Content/Data'/(atlas+'.jpg')))
    w,h=tex.size
    p=np.empty(w*h*4,dtype='f')
    tex.pixels.foreach_get(p)
    pix=p.reshape((h,w,4))
    # Blender exposes JPEG byte buffers in sRGB. Unlike the web material,
    # the native mesh bank reads linear colors directly from the point data.
    pix[:,:,:3]=np.where(pix[:,:,:3]<=.04045,pix[:,:,:3]/12.92,((pix[:,:,:3]+.055)/1.055)**2.4)
    # Atlas samples are linear. Bilinear interpolation keeps narrow gold seams
    # above their dark underpainting without flattening the face or eyelashes.
    x=np.clip(arr[:,6]*w-.5,0,w-1.0005);y=np.clip(arr[:,7]*h-.5,0,h-1.0005)
    x0=x.astype(int);y0=y.astype(int)
    u=(x-x0)[:,None];v=(y-y0)[:,None]
    dye=((1-v)*((1-u)*pix[y0,x0]+u*pix[y0,x0+1])+v*((1-u)*pix[y0+1,x0]+u*pix[y0+1,x0+1]))[:,:3]
    dye[arr[:,6]<0]=1
    colors=np.clip(arr[:,3:6]*(1+.65*arr[:,8:9])*dye*1.23,0,1)
    # Eliminate coincident triangles round the poles.
    a,b,c=points[tris].transpose((1,0,2))
    valid=np.linalg.norm(np.cross(b-a,c-a),axis=1)>1.e-11
    for j in range(12 if i==7 else 10):
        subset=tris[valid&(rig==j)]
        if len(subset)==0:
            assert i<4 and j in (6,8)
            continue
        ix,fi=np.unique(subset.ravel(),return_inverse=True)
        records.append(('A%d_%d'%(i,j),(points[ix]-np.array(pivots[j])).tolist(),fi.reshape((-1,3)).tolist(),colors[ix].tolist(),
                        (i,arr[ix,6:8],np.clip(arr[ix,3:6]*(1+.65*arr[ix,8:9])*1.15,0,1)) if i<7 else None))
    bpy.data.images.remove(tex)
(root/'Astra/Source/Astral/ActorBind.inl').write_text('// Generated by Astra/Art/actors.py from game rig origins in metres.\n'+',\n'.join(anchors)+'\n')
print('Parts:',len(records),flush=True)
from meshbank import Bank
from body import fit_costume
from visage import visage
from regalia import adorn, outfit_rowan
from tailor import tailor_boot, sleeve, articulation
from drowned import rig, bell, salt_boot, soldier
bank=Bank('actors')
ink=(.015,.018,.038)
copper=(.31,.103,.038)
gold=(.9,.495,.168)
brass=(.48,.228,.056)
glass=(.08,.89,.73)
blue=(.03,.26,.38)
red=(.72,.073,.035)
white=(.88,1.,.91)
school=[(.16,.84,1.),(1.,.31,.04),(.09,1.,.41),(.63,.22,1.)]
cloth=[(.058,.067,.21),(.18,.032,.015),(.023,.15,.094),(.106,.025,.18),(.12,.032,.02),(.064,.11,.172),(.19,.103,.08),(.088,.059,.025)]
def shade(c,amount):return tuple(min(1,max(0,x*amount)) for x in c)
def begin():return [],[],[]
def patch(m,n,h,f,c,reverse=False):
    v,t,a=m
    b=len(v)
    for j in range(h+1):
        for i in range(n+1):
            u=i/n;w=j/h
            v.append(f(u,w))
            a.append(c(u,w) if callable(c) else c)
            if i*j:
                k=len(v)-1
                q=(k-n-2,k-n-1,k,k-1)
                t.append(q[::-1] if reverse else q)
def ball(m,p,r,c,n=12,h=7):
    def xyz(u,v):
        t=tau*u;b=(v-.5)*pi
        return (p[0]+r[0]*cos(t)*cos(b),p[1]+r[1]*sin(t)*cos(b),p[2]+r[2]*sin(b))
    patch(m,n,h,xyz,lambda u,v:shade(c,.64+.42*v))
def hoop(m,p,r,thick,c,vertical=False,arc=1,offset=0,n=32):
    def xyz(u,v):
        t=tau*(u*arc+offset);a=tau*v
        R=r+thick*cos(a);z=thick*sin(a)
        y=R*sin(t)
        return (p[0]+R*cos(t),p[1]+(-z if vertical else y),p[2]+(y if vertical else z))
    patch(m,n,6,xyz,lambda u,v:shade(c,.75+.25*cos(v*tau)))
def add(name,m,finish='matte'):
    if name.startswith('ARay'):
        # Merge the shared latitude poles on small riding-ray ornaments.
        # Preserve coincident vertices if their paint differs at a seam.
        verts,faces,paint=m
        lookup={}; points=[]; pigment=[]; remap=[]; polygons=[]
        for pos,c in zip(verts,paint):
            key=tuple(round(v,7) for v in (*pos,*c))
            if key not in lookup:
                lookup[key]=len(points)
                points.append(pos);pigment.append(c)
            remap.append(lookup[key])
        for face in faces:
            corners=tuple(dict.fromkeys(remap[i] for i in face))
            if len(corners)>=3:polygons.append(corners)
        m=points,polygons,pigment
    return bank.add(name,*m,finish=finish)
def position(i):
    return V(((3-i%4*2.15),-4*(i//4),0))
features_origins=[]
for name,v,t,a,portrait in records:
    i,j=map(int,name[1:].split('_'))
    piv=skeletons[i][j]
    m=v,t,a
    if i<4 and j in (7,9):
        m,boot,shoe_dye,length=tailor_boot(m,portrait,j,piv.z,cloth[i],gold,patch,ball)
        bank.add('AShoe%d_%d'%(i,(j-7)//2),*boot,portrait=shoe_dye).location=position(i)+piv-V((0,0,length))
        portrait=None
    if 4<=i<7 and j in (7,9):
        m,portrait,boot,shoe_dye,length=salt_boot(m,portrait,piv.z,ball)
        bank.add('ABoot%d_%d'%(i,(j-7)//2),*boot,portrait=shoe_dye).location=position(i)+piv-V((0,0,length))
    if i<4 and j==1:
        portrait,features=visage(m,portrait)
        origins=[]
        for label,feature in features:
            z=max(point[2] for point in feature[0])
            origins.append('%.8ff'%z)
            centre=V((0,0,z))
            vertices=[V(point)-centre for point in feature[0]]
            organ=add(f'A{label}{i}',(vertices,feature[1],feature[2]))
            organ.location=position(i)+piv+centre
            organ.hide_render=organ.hide_viewport=True
        features_origins.append("    {"+", ".join(origins)+"},")
    # Collared overlapping joints keep the shoulders, elbows, knees and neck
    # joined through the full gait. Knee cuffs are recessed inside the boots.
    if i<7:
        if j in (2,4,3,5,7,9,1):
            r=(.071 if j==1 else .08 if j in (2,4) else .06 if j in (3,5) else .068)
            r*=1.42 if i==6 else 1.13 if i==1 else 1.
            if i<4:
                if j in (3,5,7,9):
                    ball(m,(0,0,0),(r,r,r*1.23),shade(cloth[i],.24))
                    articulation(m,i,j,patch,cloth[i],gold)
                else:
                    ball(m,(0,0,0),(r,r,r*1.23),cloth[i])
            else:
                # Covered interior caps, outside patches carry the fine detail.
                ball(m,(0,0,0),(r,r,r*1.1),(.074,.044,.032),7,4)
        if j==0 and i<4:
            ball(m,(0,0,.14),(.146,.12,.22),cloth[i])
    elif j in (1,5,7,9,11):
        ball(m,(0,0,0),(.071,.08,.093),cloth[i])
    if i<4 and j in (3,5): portrait=sleeve(m,i,j,portrait,cloth[i],school[i],gold)
    if i < 4 and j in (0,1): adorn(m,i,j,portrait)
    if i < 4: fit_costume(m,i,j,skeletons[i])
    if i in (4,5,6): rig(m,i,j,portrait)
    if i==7: outfit_rowan(m,j)
    bank.add(name,*m,portrait=portrait).location=position(i)+piv
(root/'Astra/Source/Astral/BlinkBind.inl').write_text('// Generated by Astra/Art/actors.py. Upper lid and mouth seam offsets in metres.\n'+'\n'.join(features_origins)+'\n')
# Full legs inside the tailored wizard robes. At rest, the fabric covers most
# of these sections. During a jump and when the saddle is occupied they show.
for i in range(4):
    for j in (6,8):
        m=begin()
        vector=skeletons[i][j+1]-skeletons[i][j]
        ball(m,vector*.51,(.084,.089,-vector.z*.62),shade(cloth[i],.26))
        add(f'A{i}_{j}',m).location=position(i)+skeletons[i][j]
    # Inset jewel and a floating gyroscope of orbiting celestial fragments.
    m=begin()
    ball(m,(0,0,0),(.027,.029,.045),school[i])
    for j in range(4+i):
        a=tau*j/(4+i);r=.058
        ball(m,(r*cos(a),r*sin(a),.017*sin(3*a)),(.006,.006,.011),school[i],6,4)
    add('AWisp%d'%i,m,'glow').location=position(i)+skeletons[i][10]
    m=begin()
    hoop(m,(0,0,0),.11,.0045,gold,True)
    hoop(m,(0,0,0),.105,.0035,gold)
    for j in range(8):
        a=tau*j/8
        ball(m,(.113*cos(a),0,.113*sin(a)),(.009,.01,.012),school[i],6,4)
    add('AOrbit%d'%i,m,'metal').location=position(i)+skeletons[i][11]
# Star Pilgrims carry the broken astrolabe, Comet Couriers trail tattered
# pennants, Bell Divers wear deep-sea brass with a visible striker.
for i in range(3):
    anchor=position(i+4)+skeletons[i+4][1]
    m=begin();emit=begin()
    z=[.148,.143,.153][i]
    hoop(m,(0,.04,z),.119,.016,brass)
    if i==0:
        for side in (0,1):
            hoop(m,(0,-.065,z),.21,.016,brass,True,.347,side*.5-.135)
            hoop(m,(0,-.068,z),.236,.006,gold,True,.334,side*.5-.13)
            for a in range(4):
                t=tau*(side*.5-.112+.09*a)
                ball(m,(.23*cos(t),-.06,z+.23*sin(t)),(.021,.012,.021),gold,8,4)
        ball(emit,(0,.15,z+.04),(.014,.018,.027),glass)
    elif i==1:
        for s in (-1,1):
            for j in range(5):
                x=s*(.086+j*.011)
                sweep=(.24-.022*j)
                def fan(u,v):
                    return x+s*v*.055, .045-v*sweep,z-.02*j+v*(.235-.049*j)+.038*u*(1-v)
                patch(m,2,8,fan,lambda u,v:shade(red if u<.8 else gold,.6+v*.71),s<0)
            ball(emit,(.084*s,.119,z),(.015,.031,.009),(1,.23,.035),8,4)
    else:
        for s in (-1,1):
            ball(m,(s*.16,.01,.14),(.04,.047,.087),brass)
            hoop(m,(s*.174,.02,.155),.054,.011,gold,True)
        hoop(m,(0,.022,.177),.149,.016,gold)
    for s in (-1,1):
        ball(emit,(.033*s,.19 if i<2 else .233,.122 if i<2 else .154),(.014,.017,.011),glass if i!=1 else (1.,.27,.03),8,4)
    add('ACrest%d'%i,m,'metal').location=anchor
    add('AEyes%d'%i,emit,'glow').location=anchor
m=begin()
emit=begin()
bell(m,emit)
helmOrigin=position(6)+V((1.1,0,1.63))
add('ADiver',m,'metal').location=helmOrigin
add('AToll',emit,'glow').location=helmOrigin
# Ray nose, spined wings, whip tail and dorsal constellation.
m=begin()
ball(m,(0,-.036,-.029),(.409,.97,.114),blue,28,10)
for s in (-1,1):
    ball(m,(s*.222,.619,.053),(.051,.127,.048),gold)
    ball(m,(s*.222,.69,.088),(.023,.06,.025),ink)
    hoop(m,(0,0,.053),.22,.009,gold,False,.37,s*.466)
for i in range(12):
    ball(m,(0,.36-.098*i,.082-.00065*i*i),(.031,.043,.017),gold,8,4)
# Paired curled cephalic fins cup the mouth, with pale undersides.
for s in (-1,1):
    def horn(u,t):
        radius=.008+.104*(1-t)**.58
        return (s*(.19+.14*sin(t*pi)+.068*t)+radius*cos(tau*u),
                .51+.69*t,.046+.146*t**3+.61*radius*sin(tau*u))
    patch(m,12,16,horn,lambda u,t:gold if t>.92 else (glass if u<.09 else shade(blue,.56+.44*sin(tau*u))),True)
    for j in range(5):
        ball(m,(s*(.31-.023*j),.26+.089*j,.054),(.021,.046,.014),glass,8,4)
add('ARay',m).location=(0,-7,1)
for s in (-1,1):
    m=begin()
    def wing(u,v):
        # arc from shoulder to trailing horn
        return s*(.15+u*1.45),.78-u*.925-v*(1.46-u*1.423)+.13*sin(u*pi*2),.19*u*u+.044*sin(v*pi)+.013*sin(v*12+u*14)
    def pattern(u,v):
        if v<.06 or v>.945:return gold
        if abs(.5+sin(u*24)*.12-v)<.033:return glass
        return shade((.038,.26,.356),.7+.22*sin(32*u)+.19*cos(12*v))
    patch(m,42,25,wing,pattern,s>0)
    # Scalloped trailing silks with copper ribs and a paired ocellus.
    for i in range(8):
        start=.06+i*.093
        def pennant(u,v):
            x,y,z=wing(start+u*.088,.94)
            return x+s*.11*v,y-v*(.062+.19*sin(pi*u)**.7)*(1-start),z-.075*v*v
        patch(m,8,5,pennant,lambda u,v:gold if v>.94 else shade((.046,.22,.32),.6+.3*cos(v*6+u*4)),s>0)
        def rib(u,v):
            x,y,z=wing(start+.004*u+.019*sin(v*pi),v)
            return x,y,z+.006
        patch(m,1,22,rib,lambda u,v:shade(gold,.4+.55*v),s>0)
    for i in range(3):
        x,y,z=wing(.4+i*.149,.33)
        ball(m,(x,y,z+.009),(.064-i*.011,.053-i*.009,.021),ink,12,5)
        ball(m,(x,y,z+.022),(.041-i*.01,.038-i*.009,.013),glass,10,5)
    for i in range(12):
        x,y,z=wing(.09+.064*i,.25+.096*sin(i))
        ball(m,(x,y,z+.003),(.014,.013,.008),glass,6,4)
    add('ARayR' if s>0 else 'ARayL',m).location=(0,-7,1)
m=begin()
patch(m,9,28,lambda u,v:((.043-.037*v)*cos(u*tau),-.73-v*1.36,.134*v+(.048-.041*v)*sin(u*tau)),lambda u,v:gold if int(v*19)%3==0 else blue)
ball(m,(0,-2.09,.136),(.023,.13,.032),glass)
for sign in (-1,1):
    def streamer(u,t):
        return (sign*(.006+.152*u*sin(pi*t)**1.6+.104*t*t),-1.48-.96*t,.08+.153*t+.064*sin(5*t+u))
    patch(m,6,21,streamer,lambda u,t:gold if u>.96 else shade(glass,.49+.26*sin(8*t+u)),sign>0)
add('ARayTail',m).location=(0,-7,1)
# Two halves share a bind point at the shoulder. The bottom edge drops
# away along the cracked seam when the guard has taken enough damage.
for broken,key in enumerate(('AGorget','AFallplate')):
    m=begin()
    soldier(m,broken)
    bank.add(key,*m,finish='metal').location=position(4)+skeletons[4][2]
bank.save()
