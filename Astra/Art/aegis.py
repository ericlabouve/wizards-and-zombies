"""Arcane Counter. Blender metres, +Y toward attacker. Scrub the timeline at 60 Hz."""
import sys
from pathlib import Path
from math import cos, sin, pi, tau
import bpy
sys.path.insert(0, str(Path(__file__).resolve().parent))
from meshbank import Bank

bank = Bank("aegis")
scene = bpy.context.scene
scene.render.fps = 60
scene.frame_end = 127
for label, frame in (("Unfurl",1),("Guard",25),("Release",85),("Contact",114)):
    scene.timeline_markers.new(label, frame=frame)
v, faces, colors = [], [], []
blue=(.008,.056,.23)
cyan=(.04,.58,.77)
frost=(.52,.94,1)
amber=(.94,.38,.045)
gold=(1,.79,.31)
ink=(.045,.014,.1)
def save(name):
    obj=bank.add("Aegis"+name,v,faces,[tuple(x*.42 for x in c) for c in colors],"glow",False)
    v.clear()
    faces.clear()
    colors.clear()
    return obj

def polar(r,a,d):
    return (cos(a)*r,d,sin(a)*r)

def ribbon(n,path,dye):
    # Hollow swept prism with a thin central highlight and faceted sides.
    base=len(v)
    for i in range(n+1):
        t=i/n
        r,a,d,w=path(t)
        for j,(dr,dd) in enumerate(((1,0),(0,.55),(-1,0),(0,-.55))):
            v.append(polar(r+dr*w,a,d+dd*w))
            colors.append(dye[j])
            if i:
                k=base+4*i+j
                l=base+4*i+(j+1)%4
                faces.append((k-4,l-4,l,k))

def jewel(r,a,d,length,width,depth,paint):
    base=len(v)
    for sign in (-1,1):
        v.append(polar(r,a,d+sign*depth))
        colors.append(paint[1])
    for j in range(4):
        u=j*pi/2
        x,z=length*cos(u),width*sin(u)
        v.append(((r+x)*cos(a)-z*sin(a),d,(r+x)*sin(a)+z*cos(a)))
        colors.append(paint[0] if j%2 else paint[2])
        i,k=base+2+j,base+2+(j+1)%4
        faces.extend([(base,i,k),(base+1,k,i)])

# Each vane is a separate part. The gold inlay follows the sweep of the glass.
step=tau/12
for offset,w,d,paint in ((0,.057,0,(blue,cyan,blue,cyan)),(.054,.009,.008,(amber,gold,amber,gold)),(-.038,.006,.014,(blue,frost,cyan,frost))):
    ribbon(22,lambda t:(.23+.64*t+offset*sin(pi*t),-.88*(1-t)**2+.12*t,
                       .17*(1-t)+d,w*sin(pi*t)**.68+.0004),paint)
ribbon(16,lambda t:(.87+.014*sin(pi*t),step*(t-.5),0,.022*sin(pi*t)+.002),(amber,gold,amber,gold))
for i in range(5):
    jewel(.94,step*(i-2)/5,-.003,.043 if i==2 else .016,.007,.01,(amber,gold,amber))
jewel(.91,0,0,.143,.057,.038,(amber,gold,amber))
jewel(.92,0,-.036,.087,.031,.024,(blue,frost,cyan))
jewel(.92,0,.036,.087,.031,.024,(blue,frost,cyan))
wing=save("Vane")
for r,w in ((.98,.006),(.747,.009),(.37,.008)):
    ribbon(22,lambda t:(r,step*(t-.5),.015,w),(blue,frost,cyan,frost))
for sign in (-1,1):
    ribbon(16,lambda t:(.64+sign*.056*sin(pi*t),step*(t-.5),.06,.008*sin(pi*t)+.001),
           (amber,gold,amber,gold))
jewel(.64,0,.06,.036,.019,.015,(cyan,frost,cyan))
rim=save("Lace")
for i in range(8):
    jewel(.162,i*pi/4,.16,.182 if i%2==0 else .093,.048,.07,(amber,gold,amber))
ribbon(60,lambda t:(.224,t*tau,.17,.014),(blue,frost,cyan,frost))
jewel(0,0,.16,.112,.112,.136,(blue,frost,cyan))
heart=save("Rose")
for i in range(4):
    jewel(.42,i*pi/2,0,.58 if i%2 else .36,.095,.076,(gold,frost,amber))
spark=save("Glint")
jewel(0,0,0,1,.34,.32,(blue,frost,cyan))
chip=save("Shard")

# Key a normalised path so the same choreography works at melee and boss range.
rig=bpy.data.objects.new("Parry choreography",None)
scene.collection.objects.link(rig)
fields=("scaleRadius","spin","flare","travel","tumble")
for frame,values in (
    (1,(.035,-.95,0,0,0)),(12,(1.065,-.37,0,0,0)),(25,(1,0,0,0,0)),
    (85,(1,step*3,0,0,0)),(89,(.90,1.66,-.07,0,0)),
    (95,(.91,1.95,.48,.095,.48)),(103,(.61,2.68,.53,.55,2.32)),
    (111,(.18,3.42,.09,.957,4.35)),(114,(.023,3.65,.02,1,5)),(127,(0,4,0,1,6))):
    for key,val in zip(fields,values):
        rig[key]=float(val)
        rig.keyframe_insert(data_path='["'+key+'"]',frame=frame)
for layer in rig.animation_data.action.layers:
    for strip in layer.strips:
        for bag in strip.channelbags:
            for curve in bag.fcurves:
                for k in curve.keyframe_points:
                    if k.co.x==25:k.interpolation='LINEAR'

def copies(master,count):
    yield master
    for i in range(1,count):
        o=master.copy()
        scene.collection.objects.link(o)
        yield o
vanes=list(copies(wing,12))
arches=list(copies(rim,12))
chips=list(copies(chip,36))
stars=list(copies(spark,20))
samples=[]
def pose(o,point,angle,s,tilt=0):
    o.location=point
    o.rotation_euler=(tilt,-angle,0)
    o.scale=(max(.0001,s),)*3
    for key in ('location','rotation_euler','scale'):
        o.keyframe_insert(data_path=key,frame=scene.frame_current)

for frame in range(1,128):
    scene.frame_set(frame)
    values=[rig[key] for key in fields]
    samples.append('    {'+', '.join(f'{x:.6f}f' for x in values)+'},')
    scale,spin,flare,u,turn=values
    pose(heart,(0,u*4,0),spin,scale)
    for i in range(12):
        a=i*step+spin
        pose(vanes[i],polar(flare,a,u*4),a,scale,turn*(1 if i%2 else -1))
        pose(arches[i],polar(flare,i*step-spin,u*4),i*step-spin,scale,turn)
    for i,o in enumerate(chips):
        a=i*2.4+spin
        pose(o,polar((.46+i%5*.14)*(scale+flare),a,u*4),a+turn,.11*max(0,sin(u*pi)))
    for i,o in enumerate(stars):
        t=(frame-114)/13 if frame>=114 else (frame-39-i%3)%21/21
        pose(o,polar(.68+t*.93,i*2.4+spin,u*4),i,.075*sin(t*pi) if frame>39 else 0)
out=Path(__file__).resolve().parents[1]/"Source/Astral/AegisMotion.inl"
out.write_text("// Generated by Astra/Art/aegis.py at 60 Hz. Radius, spin, flare, travel, tumble.\n"+"\n".join(samples)+"\n")
scene.frame_set(55)
bank.save()
