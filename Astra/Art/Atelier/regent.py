"""Moonveil regalia. Constructed independently for the male purple wizard study."""
from math import pi,tau,cos,sin,sqrt,exp
from mathutils import Vector as V
import bpy

def finish(name,c,r=.35,metal=.0,glow=0,weave=False):
    m=bpy.data.materials.new(name)
    m.use_nodes=True;m.diffuse_color=(*c,1.)
    tree=m.node_tree
    bs=tree.nodes.get('Principled BSDF')
    def setpin(k,x):bs.inputs[k].default_value=x
    setpin('Base Color',(*c,1))
    setpin('Metallic',metal)
    setpin('Roughness',r)
    if glow:
        setpin('Emission Color',(*c,1))
        setpin('Emission Strength',glow)
    if weave:
        setpin('Sheen Weight',.12)
        setpin('Specular IOR Level',.17)
        setpin('Sheen Tint',(.35,.18,.55,1))
        noise=tree.nodes.new('ShaderNodeTexNoise');noise.location=(-450,0)
        noise.inputs['Scale'].default_value=223
        noise.inputs['Detail'].default_value=2
        bump=tree.nodes.new('ShaderNodeBump');bump.location=(-180,0)
        bump.inputs['Distance'].default_value=.00065;bump.inputs['Strength'].default_value=.42
        tree.links.new(noise.outputs[0],bump.inputs['Height']);tree.links.new(bump.outputs[0],bs.inputs['Normal'])
    return m

def mesh(name,pts,faces,m,smooth=True,solid=0):
    data=bpy.data.meshes.new(name);data.from_pydata(pts,[],faces);data.update()
    obj=bpy.data.objects.new(name,data)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(m)
    for f in obj.data.polygons:f.use_smooth=smooth
    if solid:
        mod=obj.modifiers.new('Hem','SOLIDIFY');mod.thickness=solid
        bevel=obj.modifiers.new('Piping','BEVEL');bevel.width=.0015;bevel.segments=3
    return obj

def grid(name,f,n,l,material,solid=.003):
    pts=[f(i/n,j/l)for j in range(l+1)for i in range(n+1)]
    quads=[]
    for j in range(l):
        for i in range(n):
            k=i+j*(n+1)
            quads.append((k,k+1,k+n+2,k+n+1))
    return mesh(name,pts,quads,material,solid=solid)

def tube(pts,r,m,loop=False,name='Filigree',facets=2):
    data=bpy.data.curves.new(name,'CURVE')
    data.dimensions='3D';data.bevel_depth=r;data.bevel_resolution=facets
    data.resolution_u=2;data.use_fill_caps=True
    s=data.splines.new('POLY');s.points.add(len(pts)-1)
    for i,(p,q) in enumerate(zip(s.points,pts)):
        p.co=(*q[:3],1)
        if len(q)==4:p.radius=q[3]
    s.use_cyclic_u=loop
    obj=bpy.data.objects.new(name,data)
    bpy.context.collection.objects.link(obj);data.materials.append(m)
    return obj

def gem(p,scale,m,cut=False,r=0):
    import bmesh
    key=('Cabochon' if not cut else 'Prism')+' • '+m.name
    data=bpy.data.meshes.get(key)
    if data is None:
        data=bpy.data.meshes.new(key)
        bm=bmesh.new()
        if cut:bmesh.ops.create_icosphere(bm,subdivisions=1,radius=1)
        else:bmesh.ops.create_uvsphere(bm,u_segments=32,v_segments=20,radius=1)
        bm.to_mesh(data);bm.free();data.materials.append(m)
        if not cut:
            for f in data.polygons:f.use_smooth=True
    o=bpy.data.objects.new(key,data);bpy.context.collection.objects.link(o)
    o.location=p;o.scale=scale;o.rotation_euler.y=r
    return o

def circle(p,r,w,m,angle=0):
    return tube([V(p)+V((cos(tau*j/80)*cos(angle),cos(tau*j/80)*sin(angle),sin(tau*j/80)))*r for j in range(80)],w,m,True)
def curve(p,a,b,c,t):
    return V(p)*(1-t)**3+V(a)*3*t*(1-t)**2+V(b)*3*t*t*(1-t)+V(c)*t**3

def build():
    pewter=finish('Moon silver',(.51,.49,.58),.275,.89)
    dark=finish('Oxidised silver',(.073,.059,.106),.33,.73)
    gilt=finish('Pale gold',(.66,.375,.158),.25,.82)
    velvet=finish('Weft • black iris',(.032,.008,.074),.59,weave=True)
    purple=finish('Weft • mulberry',(.073,.012,.16),.54,weave=True)
    lining=finish('Weft • plum shadow',(.016,.005,.045),.60,weave=True)
    knot=finish('Silk embroidery',(.31,.166,.393),.37,.49)
    moon=finish('Star pearl',(.60,.48,1),.21,.21,1.55)
    glow=finish('Moonfire',(.293,.052,.88),.27,.24,1.13)
    wood=finish('Blackthorn',(.028,.008,.036),.365,.19)
    def mantle(u,v,off=0):
        # Centre back to either front lapel. Deep folds taper above the arms.
        a=(u-.5)*(tau-.159-.42*v)
        x=sin(a);y=cos(a)
        shoulder=abs(x)**2
        drape=(.005+.009*v)*sin(13*a+v*.92)+.006*sin(8*a+1.5*v)
        outer=.105+(.226+.062*shoulder)*sin(v*pi*.5)**.71+off+drape
        depth=.098+(.104+.101*shoulder**1.3)*sin(v*pi*.5)**.72+off+drape
        z=1.606+.036*y-v*(.218+.046*shoulder+.196*max(0,y)**3)
        z+=.06*shoulder**3*sin(pi*v)**2+.013*sin(3*a+1.15*v)*v+.018*abs(sin(6*a))*v**6
        return V((outer*x,depth*y+.008,z))
    grid('Mantle • rippled velvet',mantle,200,44,velvet,.005)
    for v,w,m in [(1,.0031,pewter),(.968,.0015,knot),(.89,.0011,knot),(.875,.0015,gilt)]:
        tube([mantle(j/250,v,.002)for j in range(251)],w,m)
    for i in range(44):
        tube([mantle((i+t/16)/44,.929+.028*sin(tau*t/16),.002)for t in range(17)],.00079,knot)
        if i%2==0:gem(mantle((i+.5)/44,.929,.004),(.003,)*3,pewter,True)
    for u in [0,1]:
        tube([mantle(u,j/40,.001)for j in range(41)],.0025,pewter)
    # Downturned hood and bias folds rolling up behind the jaw.
    def fold(u,v,off=0):
        a=(u-.5)*tau
        h=.014*sin(3*a-2.1*v)+.012*cos(2*a+3.15*v)
        radius=.083+.061*sin(pi*v)+.012*sin(3.9*pi*v+.9*sin(a))+off
        return V((radius*sin(a)*(1+.31*v),radius*cos(a)+.016,
                  1.653+.021*cos(a)+h-v*(.081+.006*cos(a))))
    grid('Hood • bias folds',fold,120,54,purple,.0045)
    for v,w,m in [(0,.0035,dark),(.025,.0017,pewter),(.535,.0013,knot),(.99,.002,gilt)]:
        tube([fold(j/120,v,.002)for j in range(120)],w,m,True)
    # A central moonstone gathers the folds.
    clasp=V((0,-.131,1.556))
    gem(clasp,(.023,.013,.028),dark)
    circle(clasp+V((0,-.011,0)),.020,.0028,gilt)
    gem(clasp+V((0,-.023,0)),(.009,.007,.019),moon,True)
    # Star chart on the cape. Thin tracery rises from the broad lower edge.
    for i in range(11):
        c=(i+.5)/11
        if i==5:continue
        for sign in (-1,1):
            tube([mantle(c+sign*.031*sin(pi*j/27)**1.6,.827-.374*j/27,.002) for j in range(28)],.00115,knot)
        gem(mantle(c,.64,.005),(.006,.006,.017),gilt,True)
        gem(mantle(c,.458,.005),(.004,)*3,pewter)
    # The emblem is sewn to the cape rather than floating in a flat
    # decal plane. A sickle moon eclipses the silver compass rose.
    def stitch(dx,dz,extra=.003):
        return mantle(.5+dx*.45,.561-dz*2.6,extra)
    for r,metal,w in [(.108,pewter,.0022),(.103,gilt,.0012),(.086,knot,.0017)]:
        tube([stitch(r*cos(tau*j/108),r*sin(tau*j/108)) for j in range(108)],w,metal,True)
    for j in range(24):
        a=tau*j/24
        r=.097 if j%3 else .129
        tube([stitch(.092*cos(a),.092*sin(a)),stitch(r*cos(a),r*sin(a))],.0011,pewter)
        if j%3==0:gem(stitch(r*cos(a),r*sin(a),.006),(.004,)*3,gilt)
    tube([(*stitch(.073*cos(.99+4.30*j/70),.073*sin(.99+4.30*j/70),.006),.035+sin(pi*j/70)**1.55)for j in range(71)],.014,pewter)
    for i in range(8):
        a=tau*i/8+.21
        span=.046 if i%2==0 else .028
        tube([(*stitch(.016+span*cos(a)*j/8,span*sin(a)*j/8,.006),1-j*.12)for j in range(9)],.0043,gilt)
    gem(stitch(.016,0,.011),(.011,.009,.016),moon,True)
    # Embroidered constellations rise from the jewel panels.
    for i in range(11):
        if i==5:continue
        c=(i+.5)/11
        for side in (-1,1):
            trace=[]
            for j in range(22):
                t=j/21
                trace.append((*mantle(c+side*(.042-.018*t+.006*sin(7*t)),.719-.48*t,.002),1-.96*t))
            tube(trace,.0012,knot)
            gem(mantle(c+.042*side,.719,.004),(.003,)*3,gilt,True)
    for s in (-1,1):
        p=V((s*.153,-.193,1.445))
        gem(p,(.036,.012,.036),dark)
        circle(p+V((0,-.011,0)),.03,.0038,pewter)
        circle(p+V((0,-.012,0)),.023,.0014,gilt)
        gem(p+V((0,-.019,0)),(.013,.009,.022),glow,True)
        for j in range(8):
            a=tau*j/8
            gem(p+V((.030*cos(a),-.014,.03*sin(a))),(.0025,)*3,moon)
    for j in range(2):
        for k in range(33):
            t=k/32
            a=(t-.5)*2
            p=V((.15*a,-.214-.006*sin(pi*t),1.431-(.064+.035*j)*sin(pi*t)))
            tube([p+V((.0068*cos(q),.0033*sin(q)*(k%2),.0035*sin(q))) for q in [i*tau/12 for i in range(12)]],.00105,gilt if j else pewter,True,facets=1)
    cloak=set(bpy.context.scene.objects)
    center=V((-.485,-.225,1.933))
    tube([(-.485,-.225,z,r)for z,r in [(0,.7),(.07,.78),(.68,.95),(.9,1.),(1.04,1.),(1.40,.84),(1.72,1.),(1.811,1.12)]],.0186,wood,name='Blackthorn • staff')
    for i in range(4):
        tube([(-.485+(.016+.002*cos(10*t))*sin(9*t+i*pi/2),-.225+(.016+.002*cos(10*t))*cos(9*t+i*pi/2),t)for t in [.025+j*.014 for j in range(128)]],.00165,pewter if i%2 else gilt)
    for h in (0,.048,.834,.849,1.06,1.074,1.584,1.601,1.727,1.752,1.787,1.804,1.814):
        gem((-.485,-.225,h+.007),(.022,.022,.0075),pewter if h not in (.048,1.074,1.752)else gilt)
    for i in range(3):
        for sign in (-1,1):
            p=center+V((0,0,-.304+.040*i))
            a=center+V((sign*.012,0,-.088))
            b=center+V((sign*(.184-i*.025),.008*i,-.162+i*.049))
            c=center+V((sign*(.086-i*.03),0,.074-i*.06))
            tube([(*curve(p,a,b,c,t/48),.05+1.1*sin(pi*t/48)**.77)for t in range(49)],.014-.002*i,pewter if i!=1 else gilt)
    gem((-.485,-.225,1.810),(.026,.026,.048),dark)
    gem((-.485,-.251,1.805),(.012,.012,.028),glow,True)
    for k in range(6):
        a=k*tau/6
        tube([(-.485+cos(a)*.021,-.225+sin(a)*.021,1.786),
              (-.485+cos(a)*.028,-.225+sin(a)*.028,1.818),
              (-.485+cos(a)*.010,-.225+sin(a)*.010,1.849)],.0021,gilt)
    circle(center,.083,.0065,dark)
    circle(center,.081,.0027,gilt)
    circle(center,.068,.002,pewter,.52)
    for j in range(16):
        a=tau*j/16
        p=center+V((cos(a),0,sin(a)))*.084
        gem(p,(.005,.005,.013 if j%4 else .025),pewter,True,pi/2-a)
        gem(p+V((0,-.006,0)),(.0027,)*3,moon,True)
    gem(center+V((0,-.006,0)),(.029,.023,.063),glow,True)
    gem(center+V((0,-.024,0)),(.012,.007,.038),moon,True)
    for sign in (-1,1):
        tube([(*curve(center+V((sign*.07,0,.02)),center+V((sign*.098,0,.102)),center+V((sign*.016,0,.105)),center+V((sign*.046,0,.162)),t/38),(.03+sin(pi*t/38)**.6))for t in range(39)],.009,gilt)
    gem(center+V((0,0,.134)),(.012,.009,.035),moon,True)
    staff=set(bpy.context.scene.objects)-cloak
    for o in staff:o["piece"]="staff"
    orb=V((.49,-.42,1.38))
    # A captured eclipse floats just above the open palm.
    gem(orb,(.079,)*3,dark)
    circle(orb,.081,.004,moon)
    circle(orb,.088,.0016,glow)
    for j in range(4):
        tube([(*(orb+V((.139*cos(a),.093*sin(a),.045*sin(a+.9*j)))),.025+.91*sin(pi*i/54)**.68) for i in range(55) for a in [1.8*j+i*.094]],.00225,glow if j%2 else moon)
    for j in range(25):
        a=j*2.39996;r=.104+.05*(sin(j*87)+1)*.5
        gem(orb+V((r*cos(a),r*sin(a),.09*cos(j*1.51))),(.0025,.0025,.0065 if j%5 else .015),moon,True)
    for i,p in enumerate((orb,center)):
        l=bpy.data.lights.new('Veil radiance','POINT');l.energy=3 if i==0 else 1.1
        l.color=(.43,.11,1);l.shadow_soft_size=.09
        o=bpy.data.objects.new(l.name,l);bpy.context.collection.objects.link(o)
        o.location=p+V((0,-.065,-.035))
    for o in set(bpy.context.scene.objects)-staff-cloak:o['piece']='orb'
