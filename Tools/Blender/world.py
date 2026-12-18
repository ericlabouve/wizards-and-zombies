"""The shore child's keepsakes. Run from Nightward with Blender -b -t 4 -P Tools/Blender/world.py."""
import bpy, sys, math, json, base64, struct
from math import sin, cos, pi, tau, exp
from pathlib import Path
from mathutils import Vector
palette={"gilt":"c7954e","edge":"f1d598","rust":"734634","basalt":"192531","salt":"ddd8bc","tide":"41dfcb","cerulean":"255265","patina":"33655b","heart":"f18643"}
reexport='--export-only' in sys.argv
if reexport:
    names=('Dawn','Ruin','Chime','Ammonite','Escapement','Briar')
    parts={name:(3*i,bpy.data.collections[name].objects) for i,name in enumerate(names)}
else:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.name="One minute past noon"
    bpy.context.preferences.filepaths.save_version=0
    def linear(c): return tuple((a/255)**2.2 for a in bytes.fromhex(palette[c]))
    materials={}
    for k in palette:
        m=bpy.data.materials.new(k)
        m.diffuse_color=(*linear(k),1)
        m.metallic=.67 if k in ('gilt','edge','rust') else .18
        m.roughness=.36
        materials[k]=m
    parts={}
    def study(name,x):
        global components,collection
        collection=bpy.data.collections.new(name)
        scene.collection.children.link(collection)
        components=[]
        parts[name]=(x,components)
    def surface(name,c,rows,cols,func):
        verts=[];faces=[]
        for i in range(rows+1):
            for j in range(cols):
                x,y,z=func(i/rows,j*tau/cols)
                verts.append((x,-z,y))
                if i:
                    a=(i-1)*cols+j;b=(i-1)*cols+(j+1)%cols
                    faces.append((a,b,b+cols,a+cols))
        data=bpy.data.meshes.new(name)
        data.from_pydata(verts,[],faces);data.update()
        data.materials.append(materials[c])
        obj=bpy.data.objects.new(name,data)
        collection.objects.link(obj);components.append(obj)
        for f in data.polygons: f.use_smooth=True
        return obj
    def cord(name,path,rad,c='gilt',n=24,m=7):
        def sweep(t,u):
            pt=Vector(path(t));axis=(Vector(path(min(1,t+.001)))-Vector(path(max(0,t-.001)))).normalized()
            across=axis.cross(Vector((0,0,1))).normalized()
            if across.length<.01: across=Vector((1,0,0))
            up=axis.cross(across)
            return pt+(rad(t) if callable(rad) else rad)*(cos(u)*across+sin(u)*up)
        surface(name,c,n,m,sweep)
    def ring(name,r,w,z,c='gilt',start=0,end=tau,center=(0,0),n=64):
        cord(name,lambda t:(center[0]+r*cos(start+t*(end-start)),center[1]+r*sin(start+t*(end-start)),z),w,c,n)
    def gem(name,x,y,z,r,c='tide',s=1):
        surface(name,c,6,10,lambda t,a:(x+r*sin(pi*t)*cos(a),y+s*r*cos(pi*t),z+r*sin(pi*t)*sin(a)))
    def watch(broken):
        end=5.32 if broken else tau
        for r,w,z,c in [(1,.083,0,'rust'),(.972,.041,.074,'gilt'),(.89,.013,.039,'edge'),(.72,.025,.084,'patina'),(.46,.032,.1,'gilt')]:
            ring('Lathed brass',r,w,z,c,.013,end)
        for k in range(48):
            a=k*tau/48
            if a>end: continue
            def marker(t,u):
                r=.862-t*(.106 if k%4==0 else .052)
                v=.024*(1-.65*t)*cos(u)
                return (r*cos(a)-v*sin(a),r*sin(a)+v*cos(a),.046+.013*sin(u))
            surface('Twelve hours','edge' if k%4==0 else 'gilt',1,5,marker)
        for i in range(7):
            a=i*tau/7+pi*.5
            if a>end: continue
            # Nested openwork filigree, with the seven pearl memories at its tips.
            for side in (-1,1):
                def petal(t):
                    r=.16+.56*t
                    b=a+side*(.28*sin(t*pi)+.09*sin(t*tau))
                    return r*cos(b),r*sin(b),.1+.031*sin(t*tau)
                cord('Pearl cradle',petal,lambda t:.009+.014*t,'gilt',13,5)
            gem('Memory',.694*cos(a),.694*sin(a),.126,.051)
        ring('Oculus',.245,.038,.13,'edge',n=30)
        gem('Midnight',0,0,0,.228,'basalt')
        for side in (-1,1):
            cord('Eyelid',lambda t:(.244*(2*t-1),side*.103*sin(t*pi),.246),lambda t:.021*sin(t*pi)+.001,'gilt',15)
        gem('Minute',0,0,.259,.063,'heart')
    study('Dawn',0);watch(False)
    study('Ruin',3);watch(True)
    study('Chime',6)
    # Bell cast in two alloys, carrying a long worn leather tongue.
    profile=[(0,.023),(.03,.49),(.13,.52),(.25,.601),(.65,.68),(.82,.755),(.89,.94),(.995,1),(1,.898),(.893,.732),(.77,.564),(.16,.42),(.1,.02)]
    def bell(t,a):
        y,r=profile[round(t*(len(profile)-1))]
        r+=.014*cos(14*a)
        return (r*cos(a),1.21-1.69*y,r*sin(a))
    surface('Sound bow','rust',len(profile)-1,56,bell)
    for y,r in [(-.369,.98),(-.295,.95),(-.11,.767),(.81,.62),(1,.546)]:
        surface('Lip','gilt',6,44,lambda t,a:((r+.036*cos(t*tau))*cos(a),y+.033*sin(t*tau),(r+.036*cos(t*tau))*sin(a)))
    for k in range(14):
        a=k*tau/14
        cord('Flute',lambda t:((.735-.111*t)*cos(a),-.10+.93*t,(.735-.111*t)*sin(a)),lambda t:.035*sin(t*pi)+.002,'patina',6,5)
        gem('Tear',.706*cos(a),.205,.706*sin(a),.049,'tide',1.9)
    ring('Crown',.24,.068,0,'gilt',center=(0,1.34),n=24)
    cord('Tongue',lambda t:(.13*t,-t*.91,0),.058,'basalt',2)
    gem('Clapper',.13,-.89,0,.211,'gilt',1.22)
    study('Ammonite',9)
    def shell(t,u):
        a=t*2.37*tau
        r=.053*exp(3*t)
        h=.513*r*(1+.08*cos(t*78*pi)+.04*sin(u*9))
        return (r*cos(a)+h*cos(u)*cos(a),r*sin(a)+h*cos(u)*sin(a),h*sin(u))
    surface('Fossil whorl','patina',234,22,shell)
    for k in range(6,30):
        v=k/30
        cord('Baffle',lambda t:shell(v,t*tau),.004+.014*v,'salt',20,5)
        if k>14:
            p=Vector(shell(v,0));a=v*2.37*tau
            cord('Spine',lambda t:p+(.09+.126*v)*t*Vector((cos(a-t*.5),sin(a-t*.5),.21)),lambda t:.05*(1-t)+.002,'edge',8,6)
    for i in range(3):
        cord('Tendril',lambda t:(-.694-t*.62+.28*i+.22*sin(t*6+i),.63-2.2*t,.16+.23*i+.21*sin(t*3.4)),lambda t:.052*(1-t)+.002,'tide',19,6)
    study('Escapement',12)
    for a in range(32):
        def tooth(t,u):
            b=a*tau/32+.055*cos(u)
            r=.91+.163*t
            return r*sin(b),r*cos(b),.075*sin(u)
        surface('Tooth','rust',1,6,tooth)
    for r in (.95,.878,.24): ring('Wheel',r,.036,0,'gilt')
    for k in range(12):
        cord('Blade',lambda t:((.223+.68*t)*cos(k*pi/6+t*.54),(.223+.68*t)*sin(k*pi/6+t*.54),0),lambda t:.028+.033*sin(t*pi),'basalt',13,6)
        gem('Rubies',.923*sin(k*pi/6),.923*cos(k*pi/6),.06,.043,'heart')
    study('Briar',15)
    for i in range(7):
        a=i*tau/7
        def growth(t):
            r=(.09+.58*t)*(.79+.11*cos(i))
            return (r*cos(a+t),t*(.95+.48*sin(2*i)),r*sin(a+t))
        cord('Seedling',growth,lambda t:.046*(1-t)+.005,'patina',12)
        for k in range(3):
            h=.54+k*.177
            def leaf(t,u):
                b=a+(k%2)*pi
                w=sin(t*pi)
                return Vector(growth(h))+Vector((.4*t*cos(b)+.107*w*cos(u)*sin(b),.13*t+.084*w+.027*w*sin(u),.4*t*sin(b)-.107*w*cos(u)*cos(b)))
            surface('Bud','tide' if k==2 else 'gilt',7,5,leaf)
# One indexed buffer per assembly. Rebuild normals from the smoothed surface
# after quantization. Coordinates are local, in metres, Y up.
out={}
for label,(x,objects) in parts.items():
    pos=bytearray();face=bytearray();colors=bytearray()
    for obj in objects:
        if obj.type!='MESH': continue
        transform=obj.matrix_world.copy()
        if reexport: transform.translation-=Vector((x,0,0))
        mesh=obj.data;mesh.calc_loop_triangles()
        c=mesh.materials[0].name;start=len(pos)//6
        for v in mesh.vertices:
            p=transform @ v.co if reexport else v.co
            pos+=struct.pack('<hhh',*[round(n*10000) for n in (p.x,p.z,-p.y)])
            colors+=bytes.fromhex(palette[c])
        for tri in mesh.loop_triangles:
            face+=struct.pack('<HHH',*[start+n for n in tri.vertices])
        if not reexport: obj.location.x=x
    out[label]=[base64.b64encode(buf).decode() for buf in (pos,face,colors)]
    print(label,len(pos)//6,len(face)//6)
Path('Web/Art/Noon.json').write_text(json.dumps(out,indent=1)+'\n')
if not reexport:
    Path('Art/Astra').mkdir(exist_ok=True,parents=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(Path('Art/Astra/Noon.blend').resolve()),compress=True)
