"""Retopologize the original Stormflight mounts for the native renderer.

Source geometry comes from Tools/export-unicorns.mjs. Keep that export so
rebuilding these assets in background Blender works entirely offline. The
.blend has a wingbeat preview, the game articulates these same attachment
points in Mounts.inl using the race clock and actual airspeed.
"""
from pathlib import Path
from math import pi,tau,cos,sin
import struct,sys
import bpy
from mathutils import Vector,Quaternion
sys.path.insert(0,str(Path(__file__).resolve().parent))
from meshbank import Bank
from sky_tack import embroider
bank=Bank('mounts')
root=Path(__file__).resolve().parents[2]
source=root/'Content/Data/unicorns.bin'
segments=[]
with source.open('rb') as stream:
    for i in range(12):
        n,k,parent,x,y,z=struct.unpack('<IIi3f',stream.read(24))
        raw=list(struct.iter_unpack('<3h3b6Bx',stream.read(16*n)))
        triangles=list(struct.iter_unpack('<3H',stream.read(2*k)))
        # Each continuous tube is a closed sweep with independent indices.
        end=-1
        sections=[]
        for tri in triangles:
            if min(tri)>end:sections.append((min(tri),[]))
            sections[-1][1].append(tri)
            end=max(end,*tri)
        assert end==n-1
        segments.append((Vector((x,-z,y)),parent,raw,sections))
    assert not stream.read(1)
assert len(segments[0][-1])==93, 'Review face, mane and saddle group indices after re-export'

class Surface:
    def __init__(self):
        self.v=[];self.c=[];self.f=[]
    def add(self,p,c):
        self.v.append(p);self.c.append(c)
        return len(self.v)-1
    def curve(self,points,widths,color,n=6):
        points=list(map(Vector,points))
        for j,p in enumerate(points):
            d=(points[min(j+1,len(points)-1)]-points[max(0,j-1)]).normalized()
            if j==0:u=d.orthogonal().normalized()
            v=d.cross(u).normalized()
            u=v.cross(d)
            ids=[]
            for i in range(n):
                a=tau*i/n
                q=p+widths[j]*(cos(a)*u+sin(a)*v)
                ids.append(self.add(q,tuple(k*(.89+.11*cos(a)) for k in color)))
            if j:
                for i in range(n):
                    self.f.append((prev[i-1],prev[i],ids[i],ids[i-1]))
            else:self.f.append(tuple(reversed(ids)))
            prev=ids
        self.f.append(tuple(prev))

    def pennon(self,spine,w,dye,edge):
        # Closed ribbed vanes, with an offset rachis and a darker underside.
        last=None
        for u,spread in [(0,.17),(.21,.84),(.46,1),(.72,.78),(.84,.54),(.95,.16),(1,.013)]:
            pos=spine(u)
            tangent=(spine(u+.001)-spine(u-.001)).normalized()
            across=tangent.cross(Vector((0,0,1))).normalized()
            rows=[]
            for span,lift,c in [(-1,-.04,edge),(-.15,.27,dye),(1,.06,edge),(-.15,-.15,dye)]:
                v=pos+across*(w*spread*span)+Vector((0,0,w*spread*lift))
                rows.append(self.add(v,tuple(a*(.71+.33*u)*(.78 if lift<0 else 1)for a in c)))
            if last:
                for i in range(4):
                    self.f.append((last[i-1],last[i],rows[i],rows[i-1]))
            else:self.f.append(tuple(reversed(rows)))
            last=rows
        self.f.append(tuple(last))

for cursed in [False,True]:
    tag='MDA' if cursed else 'MWH'
    metal=(.58,.192,.068) if cursed else (.98,.65,.247)
    jewel=(1,.047,.194) if cursed else (.123,.594,1.)
    silver=(.179,.083,.295) if cursed else (.664,.792,1)
    horn=(.031,.012,.042)
    pieces={}
    offsets={'Body':Vector((0,0,0)),'Neck':Vector((0,.931,1.975))}
    for name,(at,par,data,groups) in zip(
        ['Body','Tail','WingL','Front','Wrist','Hind','Hock','WingR'],segments):
        offsets[name]=at
        for j,(start,faces) in enumerate(groups):
            end=max(max(tri) for tri in faces)+1
            part=name
            if name=='Body':
                if 22<=j<65:part='Neck'
                if 27<=j<=29 or 42<=j<=44:part='Gaze'
                if 65<=j<88:part='Mane'
            if name=='Tail' and j%3==1:part='Silk'
            if name.startswith('Wing') and 0<j<=17:part='Fan'+name[-1]
            piece=pieces.setdefault(part,Surface())
            first=len(piece.v)-start
            for val in data[start:end]:
                x,y,z=(v/4096 for v in val[:3])
                p=Vector((x,-z,y))
                rgb=val[9:12] if cursed else val[6:9]
                # Cool occlusion at feather roots and the underside of the
                # barrel. Lift the deepest purples in the storm shade.
                bright=1.
                if name.startswith('Wing'):
                    bright=.68+.32*min(1,abs(x)*.77)
                    if 1<=j<=17:
                        u=min(1,max(0,(abs(x)-1.)*.66))
                        tint=(56,8,87) if cursed else (98,191,250)
                        if not j%3:tint=(139,42,68) if cursed else (249,202,126)
                        rgb=tuple(k+(target-k)*u*.64 for k,target in zip(rgb,tint))
                elif name=='Body' and y<1.35:
                    bright=max(.56,.91+(y-1.245)*.74)
                if cursed:bright*=1.42
                piece.add(p,tuple(v*bright/255 for v in rgb))
            piece.f.extend(tuple(i+first for i in tri) for tri in faces)
    offsets['Mane']=Vector((0,.688,1.774))
    offsets['Gaze']=Vector((0,1.184,1.979))
    offsets['Silk']=offsets['Tail']
    offsets['FanL']=offsets['WingL']
    offsets['FanR']=offsets['WingR']
    # Nape sockets, luminous stonework, and a fluted chamfron on Aster's
    # mount. Taken together the prongs frame the long central horn.
    trim=pieces['Neck']
    light=pieces['Stones']=Surface()
    offsets['Stones']=offsets['Neck']
    for s in (-1,1):
        trim.curve([(s*.14,1.065,2.044),(s*.152,1.122,2.034),(s*.095,1.226,2.016),(0,1.281,1.989)],
                   [.011,.013,.009,.006],metal)
        if cursed:
            trim.curve([(s*.104,1.04,2.022),(s*.152,1.01,2.139),(s*.195,.937,2.211),
                        (s*.239,.838,2.325),(s*.226,.76,2.47)],[.046,.056,.041,.027,.002],horn,10)
            trim.curve([(s*.144,1.064,2.12),(s*.192,.973,2.211),(s*.23,.862,2.325)],
                       [.012,.009,.002],metal,6)
            trim.curve([(s*.13,1.213,2),(s*.099,1.266,1.976),(s*.057,1.329,1.824),
                        (s*.028,1.403,1.747)],[.013,.027,.016,.001],metal,7)
        light.curve([(s*.164,1.202,1.978),(s*.169,1.187,1.982),(s*.163,1.174,1.982)],
                    [.004,.008,.002],jewel)
    light.curve([(0,1.286,1.966),(0,1.294,1.994),(0,1.267,2.036)],[.002,.021,.003],jewel)
    light.curve([(0,1.53,2.45),(0,1.571,2.506),(0,1.592,2.534)],[.009,.006,.001],jewel)
    # Long, independently flexing primary fans. Barbs catch the light along
    # alternate shafts, tapering into the vanes. Dark birds end in hooked
    # black claws, pale birds end in gold quills.
    for s,side in ((-1,'L'),(1,'R')):
        fan=pieces['Fan'+side]
        wing=pieces['Wing'+side]
        for i in range(11):
            q=i/10
            def spine(t):
                b=sin(pi*t)
                return Vector((s*(.985+.49*q+(.194+q*1.067)*t+.045*b),
                               -.133-(1.28-q*.994)*t+.076*b,
                               .309+.114*q+(.022+.14*q+.081*cos(q*tau))*t+.088*b))
            if cursed and i%2==0:
                fan.curve([spine(.78),spine(1),spine(1.08)+Vector((0,0,-.016)),
                          spine(1.115)+Vector((0,0,-.094))],[.029,.043,.026,.001],horn)
            for flip in (-1,1):
                fan.curve([spine(t)+Vector((0,0,flip*z)) for t,z in ((.26,.041),(.45,.049),(.78,.031),(.96,.009))],
                          [.007,.008,.006,.001],metal if i%2 else silver,4)
            if i%2==0:
                for k in range(4):
                    p=spine(.47+.081*k)
                    fan.curve([p+Vector((0,0,.042-.005*k)),p+Vector((s*.054,-.051,.025)),
                              p+Vector((s*.095,-.11,.008))],[.004,.004,.001],metal,4)
        # A second tier of long, overlapping salt-glass vanes defines the
        # wrists in rear view. Split quill tips read at race-camera distance.
        for i in range(8):
            q=i/7
            def barb(t):
                billow=sin(pi*t)
                return Vector((s*(1.086+.37*q+(.26+q*1.21)*t+.026*billow),
                               -.057-(1.24-q*1.035)*t-.11*billow,
                               .409+.082*q+(.079+.157*q+.052*cos(q*tau))*t+.126*billow))
            ink=(.013,.006,.035) if cursed else (.131,.426,.69)
            gleam=(.195,.099,.331) if cursed else (.62,.864,1)
            fan.pennon(barb,.112-.035*q,gleam,ink)
            fan.curve([barb(t)+Vector((0,0,z)) for t,z in ((.14,.02),(.34,.031),(.67,.027),(.91,.013),(.977,.003))],
                      [.011,.016,.012,.007,.0007],metal,4)
        # Laurel armour across the wing roots, visible on each downstroke.
        for i in range(6):
            q=i/6
            def vane(t):
                arc=sin(pi*t)
                return Vector((s*(.22+1.22*q+.38*t),-.16-.61*t+.15*q,
                               .248+.29*q+.13*arc+.04*t))
            wing.pennon(vane,.111,silver,metal)
        for i in range(9):
            t=i/9
            u=Vector((s*(.34+1.11*t),-.16+.074*cos(t*tau),.25+.279*t))
            if cursed:
                wing.curve([u,u+Vector((s*.065,0,.085)),u+Vector((s*.248,-.166,.23))],[.058,.041,.001],horn,6)
            else:
                wing.curve([u,u+Vector((s*.024,0,.042)),u+Vector((s*.044,0,.092))],[.006,.022,.003],metal)
    # Sky silk on the tail and a secondary, wind-driven mane give a second
    # frequency to the fast rear-view gallop.
    for n in range(11):
        a=tau*n/11
        strand=pieces['Silk' if n%2 else 'Tail']
        pp=[]
        for k in range(11):
            t=k*.1
            pp.append(Vector((cos(a+3*t)*(.044+.167*t),-t*(1.26+.12*sin(a*3)),
                              sin(a+3*t)*(.051+.063*t)-.24*t-.12*sin(t*pi))))
        strand.curve(pp,[.021*(1-.949*k/10) for k in range(11)],metal if n%3==0 else silver,5)
    for s in (-1,1):
        for j in range(5):
            t=j*.18
            pieces['Mane'].curve([(0,.893-.457*t,2.004-.523*t),
                (s*(.073+.09*t),.741-.403*t,2.069-.528*t),
                (s*(.154+.063*t),.61-.323*t,2.018-.524*t),
                (s*(.192+.084*t),.49-.278*t,1.972-.491*t)],
                [.012,.02,.012,.001],metal if j%2 else silver,5)
    # Paired bands and feather-shaped drops on the tail. Use the same
    # articulated socket as the heavier central lock, with no extra rig.
    for i in range(2):
        radius=.129-i*.011
        y=-.13-i*.053
        pieces['Tail'].curve([(radius*cos(t*pi/8),y,-.028+radius*.92*sin(t*pi/8)) for t in range(17)],
                             [.013]*17,metal,6)
    for s in (-1,1):
        pieces['Tail'].curve([(s*.128,-.13,-.03),(s*.156,-.289,-.09),(s*.161,-.39,-.13),
                             (s*.173,-.551,-.124)],[.021,.042,.026,.004],metal,8)
    # The legacy wake section now holds a cut crystal at the flexing tip.
    # The actual tapering air trails use one shared translucent vertex buffer.
    gem=Surface()
    gem.curve([(0,-.107,0),(0,-.039,0),(0,.047,0),(0,.165,0)],
              [.002,.047,.041,.001],jewel,6)
    bank.add(tag+'Wake',gem.v,gem.f,gem.c,'glow').hide_render=True
    bpy.data.objects[tag+'Wake'].hide_set(True)
    embroider(Surface,pieces,offsets,cursed,metal,jewel,silver)
    models={}
    for name,piece in pieces.items():
        pivot=offsets[name] if name in ('Neck','Stones','Mane','Gaze','LiveryL','LiveryR') else Vector((0,0,0))
        mesh=bank.add(tag+name,[p-pivot for p in piece.v],piece.f,piece.c,'glow' if name=='Stones' else 'matte')
        models[name]=mesh
        mesh.location=offsets[name]
        if name=='Body':mesh.location.x=3.26 if cursed else -3.26
        elif name in ('Gaze','Stones'):
            mesh.parent=models['Neck']
            mesh.location=offsets[name]-offsets['Neck']
        else:mesh.parent=models.get({'Hock':'Hind','Wrist':'Front'}.get(name,'Body'),models['Body'])
    # Mirror identical leg assemblies in the editable Blender master. Runtime
    # instances share the same section for both sides of the gallop.
    for limb,shin in [('Front','Wrist'),('Hind','Hock')]:
        a,b=models[limb].copy(),models[shin].copy()
        for mesh in (a,b):bpy.context.scene.collection.objects.link(mesh)
        a.location.x*=-1;b.parent=a
    for name in ('WingL','WingR','FanL','FanR','Tail','Silk','Neck','Mane','LiveryL','LiveryR'):
        obj=models[name]
        for frame in range(1,34,2):
            t=(frame-1)*tau/32
            if name.startswith(('Wing','Fan')):
                s=-1 if name.endswith('L') else 1
                up=.5+.5*cos(t-.06)
                def orient(p,y,r):
                    return (Quaternion((0,0,1),-y*pi/180)@Quaternion((1,0,0),p*pi/180)
                            @Quaternion((0,1,0),r*pi/180))
                stroke=sin(t)-.16*sin(2*t+.35)
                shoulder=orient(-2+4.1*up-1.3,s*6*up,-s*(5+24*stroke))
                obj.rotation_mode='QUATERNION'
                if name.startswith('Fan'):
                    wrist=Vector((s*1.22,-.119,.369))
                    fan=shoulder@orient(8.2*up+4*sin(t-.61),s*16*up,s*(11.3*cos(t-.24)+7.8*up))
                    obj.rotation_quaternion=fan
                    obj.location=offsets[name]+shoulder@wrist-fan@wrist
                    obj.keyframe_insert(data_path='location',frame=frame)
                else:obj.rotation_quaternion=shoulder
                obj.keyframe_insert(data_path='rotation_quaternion',frame=frame)
                continue
            elif name.startswith('Livery'):
                obj.rotation_euler[0]=-.64+.17*cos(t+.48)
                obj.rotation_euler[1]=.067*sin(t*2)
            elif name in ('Tail','Silk'):obj.rotation_euler[2]=.145*sin(t+int(name=='Silk'))
            else:obj.rotation_euler[0]=.051*cos(t)
            obj.keyframe_insert(data_path='rotation_euler',frame=frame)
bpy.context.scene.frame_end=32
bpy.context.scene.frame_set(1)
bank.save()
