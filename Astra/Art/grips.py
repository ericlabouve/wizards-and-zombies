"""Pose the original modeled grips in Blender and bake the skin atlas per vertex."""
import bpy,sys,subprocess,json
import numpy as np
from pathlib import Path
root=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(root/'Astra/Art'))
from meshbank import Bank
bank=Bank('grips')
js="""
import {build} from 'esbuild'
import {readFileSync} from 'node:fs'
// Apply the native glove and forearm cut before building the sleeve rings.
// Never change the web character in place.
let contents=readFileSync('Web/hands.js','utf8')
for(const [before,after] of [
 ['[.63,.86,.66,.62]:[.89,1,.93,.88]','[.63,.86,.66,.86]:[.89,1,.93,1]'],
 ['skin:0xb08072','skin:0x44334c']]){
 if(!contents.includes(before))throw new Error('Update the native glove pattern for Web/hands.js')
 contents=contents.replace(before,after)
}
const {outputFiles}=await build({stdin:{contents,resolveDir:process.cwd()+'/Web'},bundle:true,platform:'node',format:'esm',write:false,loader:{'.jpg':'dataurl','.png':'dataurl'}})
const {createHands}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'))
// Native Sable wears gloves. Fit their leather to the broad hand anatomical
// profile and preserve the original wand and moon crescent transforms.
const man=createHands(1)
const data=[]
for(let i=0;i<4;i++){
 const hands=createHands(i)
 hands.root.updateMatrixWorld(true)
 for(const [j,side] of hands.root.children.entries()){
  const body=[{pts:[],tri:[]},{pts:[],tri:[]}]
  side.traverseVisible(mesh=>{
   if(!mesh.isMesh || (i===3&&mesh.name==='Nail beds'))return
   const glove=i===3&&mesh.name==='Sculpted hand'
   const mat=mesh.material,g=glove?man.root.children[j].getObjectByName('Sculpted hand').geometry:mesh.geometry,{position:p,color,uv,contactShade:ao}=g.attributes
   const {pts,tri}=body[mat.metalness>.25?1:0],base=pts.length
   const pos=side.position.clone()
   for(let k=0;k<p.count;k++){
    pos.fromBufferAttribute(p,k).applyMatrix4(mesh.matrixWorld).sub(side.position)
    const c=mat.color.clone()
    if(color&&!ao)c.multiply(mat.color.clone().fromBufferAttribute(color,k))
    if(glove)c.setRGB(.058,.033,.072)
    if(ao)c.multiplyScalar(.09+.91*ao.getX(k)**2)
    pts.push([pos.x,-pos.z,pos.y,c.r,c.g,c.b,uv?uv.getX(k):0,uv?uv.getY(k):0,["Sculpted hand","Nail beds","gem","cloth","hide","wood","metal"].indexOf(mesh.name)])
   }
   const index=k=>base+(g.index?g.index.getX(k):k),flip=mesh.matrixWorld.determinant()<0
   for(let k=0;k<(g.index?.count??p.count);k+=3)tri.push([index(k),index(k+(flip?2:1)),index(k+(flip?1:2))])
  })
  data.push(body)
 }
}
process.stdout.write(JSON.stringify(data))
"""
data=json.loads(subprocess.check_output(['node','--input-type=module','-e',js],cwd=root))
from math import sin,cos,pi,tau
from mathutils import Vector as V
from drowned import work

def atlas(path,linear=False):
    im=bpy.data.images.load(str(root/'Web/Art'/path))
    im.pack()
    if not linear:
        im.colorspace_settings.name='Non-Color'
    w,h=im.size
    pixels=np.array(im.pixels[:],dtype=np.float32).reshape((h,w,4))[:,:,:3]
    if linear:
        pixels=np.where(pixels<=.04045,pixels/12.92,((pixels+.055)/1.055)**2.4)
    def sample(uv):
        x,y=(np.clip(uv,0,1)*[w-1.001,h-1.001]).T
        i=x.astype(int)
        j=y.astype(int)
        a=(x-i)[:,None]
        b=(y-j)[:,None]
        return (pixels[j,i]*(1-a)+pixels[j,i+1]*a)*(1-b)+(pixels[j+1,i]*(1-a)+pixels[j+1,i+1]*a)*b
    return sample

skin=atlas('grasp-skin.jpg',True)
relief=atlas('grasp-relief.jpg')
grain=atlas('implement-surfaces.png')
mineral=atlas('mineral-inclusions.png')
colors=[(.05,.65,1),(1,.24,.007),(.38,.92,.056),(.65,.18,1)]
gold=(.79,.47,.16)
silver=(.63,.70,.86)
jet=(.039,.029,.061)
indigo=(.05,.13,.41)

def bake(v,t,id):
    # Keep the original silhouette and articulated grip. New surface samples
    # only interpolate adjacent points within the skin's own UV islands.
    sel=v[:,8]==0
    inside=sel[t].all(axis=1)
    p=t[inside]
    edges=np.stack((p[:,[0,1]],p[:,[1,2]],p[:,[2,0]]),axis=1)
    unique,mapping=np.unique(np.sort(edges.reshape(-1,2)),axis=0,return_inverse=True)
    a,b,c=p.T
    ab,bc,ca=mapping.reshape((-1,3)).T+len(v)
    v=np.concatenate((v,v[unique].mean(axis=1)))
    t=np.concatenate((t[~inside],np.stack(((a,ab,ca),(b,bc,ab),(c,ca,bc),(ab,bc,ca))).transpose(0,2,1).reshape(-1,3)))
    for kind in range(7):
        sel=v[:,8]==kind
        uv=v[sel,6:8]
        if kind==0 and id==3:
            # Tile the tanned-hide grain at a finer scale than the grip wrap.
            surface=grain((131+np.mod(uv*3.4,1)*122)/256)
            v[sel,3:6]*=np.clip(.92+1.66*(surface[:,2:3]-.59),.54,1.42)
        elif kind==0:
            # Linear diffuse + pores. Don't double tint with the old vertex
            # pigment, the fitted maps already account for the knuckles.
            pore=relief(uv)
            detail=np.clip(1+(pore[:,1:2]-.5)*1.12,.83,1.17)
            v[sel,3:6]*=(skin(uv)*.83+[.127,.071,.048])*detail*[1.03,.97,.69,.92][id]
        elif kind==1:
            v[sel,3:6]*=(.37*skin(uv)+[.63,.61,.67])*[1,.85,.79,.94][id]
        elif kind==2:
            inclusions=mineral((np.mod(uv*[2,1.1],1)*.948+.026+[id%2,1-id//2])*.5)[:,0:1]
            heart=np.maximum(0,1-abs(uv[:,1:2]-.5)*2)
            v[sel,3:6]=v[sel,3:6]*(.92+inclusions*1.4)+np.asarray(colors[id])*(.14+heart*inclusions*1.2)
        else:
            tile=[(0,1),(1,1),(0,0),(1,0)][kind-3]
            surface=grain((np.asarray(tile)*128+3+np.mod(uv,1)*122)/256)
            v[sel,3:6]*=np.clip(.97+1.46*(surface[:,2:3]-.59),.34,1.6)
    return v,t

def engraving(body,j):
    # Each workshop is drawn in millimetres around the actual implement axis.
    right=j%2
    id=j//2
    hue=colors[id]
    trim=[gold,(.57,.26,.092),(.46,.54,.41),silver][id]
    up=V((-.516,.37,.786) if right else (-.005,.175,.977)).normalized()
    x=up.cross(V((0,-1,0))).normalized()
    toward=x.cross(up)
    def local(p):
        return (x*p[0]+up*p[1]+toward*p[2])*.001
    def pipe(k,f,r,c,n=20):
        work(body[k])[1](lambda t:local(f(t)),.001*r,c,n,6)
    def cabochon(k,p,r,c):
        work(body[k])[2](local(p),.001*r,c)
    def rim(h,r,c=trim,width=.8):
        pipe(1,lambda t:(r*cos(tau*t),h,r*sin(tau*t)),width,c,30)
    def leaf(p,d,w,c):
        def sample(u,t):
            b=sin(t*pi)
            v=V((d[1],-d[0],0)).normalized()
            return local(V(p)+V(d)*t+v*((u-.5)*2*w*b)+V((0,0,(1-abs(2*u-1))*w*b*.6)))
        work(body[0])[0](7,2,sample,lambda u,t:tuple(q*(.65+.4*t+.48*sin(pi*u)) for q in c),False)
    def halo(h,r,c,z,wire=.85):
        pipe(1,lambda t:(r*cos(t*tau),h+r*sin(t*tau),z),wire,c,30)
    if right:
        # Preserve the existing tapered profile, with a distinct bezel and
        # inlaid ribs following the natural bend in each shaft.
        if id==2:
            for s in (-1,1):
                for i in range(3):
                    h=95+53*i+s*8
                    pipe(0,lambda t:(s*7*t,h,9*t),1.4,(.13,.29,.076),3)
                    leaf((s*6,h,8-i*2),(s*(19-3*i),24-6*i,-1),4-i*.5,(.083,.28,.046))
                    pipe(1,lambda t:(s*(6+(19-3*i)*t),h+(24-6*i)*t,9-i*2-t),.56,gold,6)
            for h in (85,90):rim(h,16,trim,1.15)
        else:
            for i in range(3 if id!=3 else 2):
                for s in (-1,1):
                    def strand(t):
                        a=tau*(t*(1.23 if id==0 else 1.84)+i/3)*s
                        r=14.8-11.6*t
                        return r*cos(a),74+t*209,r*sin(a)
                    pipe(1,strand,.84 if s==-1 else 1.08,trim if s>0 else gold if id==0 else jet,40)
            for h,r in ((82,14),(85,14),(138,11.9),(141,11.9),(284,4.8)):
                rim(h,r)
            # Gem is inset into a raised metal leaf, on the player-facing
            # side of the wand, well past the thumb and index finger.
            for s in (-1,1):
                pipe(1,lambda t:(s*10*sin(t*pi),83+53*t,15+3*sin(t*pi)-3*t),1.9,trim)
                leaf((0,85,13),(s*8,29,1),4,indigo if id==0 else (.5,.06,.008) if id==1 else jet)
            cabochon(0,(0,109,15),8.3,hue)
            for i in (-1,1):cabochon(1,(0,109+i*14,15),2.3,gold)
        # Claws at the crystal tip stop short of the cast origin at 315 mm.
        for i in range(4):
            a=i*tau/4
            pipe(1,lambda t:((4+2*sin(t*pi))*cos(a),288+t*17,(4+2*sin(t*pi))*sin(a)),.82,trim,8)
        return
    # Place the core inside a narrow, faceted setting. Its highlights follow
    # the centre of each crystal instead of illuminating the entire grip.
    if id in (0,3):
        z=26 if id==0 else 22
        for i in range(8):
            a=tau*i/8
            r=(17 if i%2==0 else 8) if id==0 else (13 if i%2==0 else 6)
            leaf((0,139,z),(r*cos(a),r*sin(a),-2),2.5,(.57,.91,1) if id==0 else (.92,.52,1))
        cabochon(1,(0,139,z+1),4.5,trim)
        cabochon(0,(0,139,z+3),3.5,(.88,.98,1))
    rim(-63,12.5)
    rim(-66,10.5)
    if id==0:
        # Starcaller's meridian, equatorial scale and radial sight pins.
        halo(139,50,gold,0,1.25)
        for i in range(16):
            a=i*tau/16
            p=(54*cos(a),139+52*sin(a),13*sin(a))
            cabochon(1,p,2 if i%4 else 4,gold)
            if i%4==0:cabochon(0,(p[0],p[1],p[2]+2),2,hue)
        for i in range(24):
            a=i*tau/24
            pipe(1,lambda t:((51+5*t)*cos(a),139+(20+2*t)*sin(a),(49+5*t)*sin(a)),.58,gold,2)
        for s in (-1,1):
            pipe(1,lambda t:(s*63*sin(t*1.58),75+62*(1-cos(t*1.58)),0),2.1,gold)
            cabochon(1,(s*61,139,0),6,trim)
            cabochon(0,(s*61,139,5),3,hue)
        cabochon(0,(0,-78,0),9,indigo)
    elif id==1:
        # Ember cage: pierced ogee ribs and a nested tongue of fire.
        for i in range(6):
            a=i*tau/6
            for s in (-1,1):
                def arch(t):
                    theta=a+pi/6*s*t*t
                    return 36*cos(theta),132+32*t,36*sin(theta)
                pipe(1,arch,1.5,trim)
            cabochon(1,(36*cos(a),128,36*sin(a)),3.7,gold)
        for h,r in [(93,34),(164,35),(171,29),(180,19)]:
            rim(h,r,trim,1.35)
        for j in range(5):
            a=tau*j/5
            leaf((12*cos(a),98,10+10*sin(a)),(9*cos(a),34+j*4,-10),6,(1,.21+.12*j,.008))
        for i in range(12):
            a=i*tau/12
            cabochon(1,(32*cos(a),88,32*sin(a)),2.2,gold)
    elif id==2:
        # Copper stamens and a living willow cup around the kernel.
        for i in range(8):
            a=tau*i/8
            leaf((22*cos(a),87,22*sin(a)),(21*cos(a),24+8*(i%2),17*sin(a)),7,(.09,.31,.065))
            pipe(1,lambda t:((27+14*t)*cos(a),88+24*t,(27+14*t)*sin(a)),.74,gold,9)
            cabochon(1,(41*cos(a),112,41*sin(a)),2,trim)
        for s in (-1,1):
            leaf((0,172,0),(s*21,-9,8),4,(.08,.31,.043))
        cabochon(0,(0,180,6),6,hue)
    else:
        # Moon phases picked out against a recessed violet crescent.
        def arc(t,r):
            a=pi*(.25+1.5*t)
            rad=56-r*max(0,sin(pi*t))**.8
            return rad*cos(a),139+rad*sin(a),4
        # The original local left grasp reflects its X axis.
        def crescent(t,r):
            x,h,z=arc(t,r)
            return -x,h,z
        for r in (2,16):
            pipe(1,lambda t:crescent(t,r),.93,trim,36)
        for i in range(11):
            p=crescent((i+1)/12,9)
            cabochon(0,p,2 if i%2 else 3,hue if i%2 else indigo)
        for h in (85,194):
            halo(h,6,trim,4)
            cabochon(0,(0,h,6),5,hue)
        pipe(1,lambda t:(0,-78-17*t,0),.92,silver)
        cabochon(0,(0,-96,0),5,hue)

for j,pair in enumerate(data):
    body=[]
    for mesh in pair:
        v,t=bake(np.asarray(mesh['pts']),np.asarray(mesh['tri']),j//2)
        body.append((v[:,:3].tolist(),t.tolist(),v[:,3:6].tolist()))
    engraving(body,j)
    for k,m in enumerate(body):
        obj=bank.add(f'Grip{j}{k}',*m,finish='metal' if k else 'matte')
        obj.location=((j%2)*.64,(j//2)*.78,0)
bank.save()
