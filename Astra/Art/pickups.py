"""Nightward fittings, full-size in metres. Front is +Y, the hinge axis is X.
Generate with Blender in background mode. Runtime transforms in PickupArt.inl.
"""
from pathlib import Path
from math import sin,cos,pi,tau
import sys,random
from mathutils import Vector as V
sys.path.insert(0,str(Path(__file__).resolve().parent))
from meshbank import Bank
from relief import relief
from reliquary_landscape import Mesh,tone,mix

bank=Bank('pickups')
rng=random.Random(0x61ea)
rock=(.052,.068,.11);antique=(.28,.146,.052);gold=(.82,.495,.159)
bronze=(.42,.213,.071);silver=(.83,.86,.81);iron=(.11,.176,.2)
ink=(.029,.056,.081);walnut=(.235,.077,.034);bone=(.87,.679,.41)
green=(.067,.75,.58);jade=(.013,.213,.222);amber=(1,.61,.11)
blue=(.079,.495,.98);white=(1,.97,.727)

def save(m,key,kind='metal',smooth=True,wear=None):
    if wear:relief(m.v,m.f,m.c,wear,.159)
    return bank.add('PK'+key,m.v,m.f,m.c,kind,smooth)

def poly(m,pts,r,c,n=6):
    for j in range(1,len(pts)):m.line(pts[j-1],pts[j],r,c,n=n)

def disk(m,center,r,d,c,axis=0,n=40):
    def sample(u,v):
        angle,rad=u*tau,r+d*cos(v*tau)
        pos=(rad*cos(angle),d*sin(v*tau),rad*sin(angle))
        if axis:pos=(pos[1],pos[0],pos[2])
        return tuple(c0+k for c0,k in zip(center,pos)),tone(c,.84+.27*sin(v*tau))
    m.grid(n,6,sample)

def jewel(m,p,s,c,n=6):
    m.rings([(V(p)+V((0,0,z*s[2])),V((r*s[0],0,0)),V((0,r*s[1],0)),tone(c,f))
            for r,z,f in [(.03,-1,.35),(.94,-.1,.68),(1,.16,1.1),(.42,.79,1.43),(.06,1,1.19)]],n)

def frontstar(m,x,y,z,r,h,c):
    for i in range(8):
        a=i*pi*.25
        u=V((cos(a),0,sin(a)));v=V((-sin(a),0,cos(a)))
        f=.63 if i%2 else 1
        p=V((x,y,z))
        a=m.point(p+u*r*f,tone(c,.74));b=m.point(p+v*r*.17,tone(c,.64))
        d=m.point(p-v*r*.17,c);e=m.point(p+V((0,h,0)),tone(c,1.24))
        m.f.extend([(a,e,b),(d,e,a)])

# A low stone foot runs below the highest point sampled on a slope.
m=Mesh()
m.box((0,0,-.311),(1.94,1.13,.626),rock)
m.box((0,0,-.028),(2.006,1.244,.077),bronze)
m.box((0,0,.066),(1.82,1.081,.088),iron)
m.box((0,0,.129),(1.78,1.059,.059),gold)
m.box((0,0,.198),(1.73,1.016,.163),rock)
for s in [-1,1]:
    # Separate slats, edge binding and pierced metal corner bosses.
    for n in range(5):
        m.box((0,s*.463,.232+n*.112),(1.686,.071,.105),tone(walnut,rng.uniform(.8,1.34)))
        m.box((s*.823,0,.232+n*.112),(.063,.917,.104),tone(walnut,rng.uniform(.8,1.26)))
    for z in [.195,.762]:
        m.box((0,s*.497,z),(1.724,.052,.074),bronze)
        m.box((s*.845,0,z),(.063,1.019,.068),antique)
    m.line((s*.594,-.493,.82),(s*.741,-.493,.82),.042,gold)
    m.line((s*.594,-.493,.82),(s*.442,-.493,.82),.042,gold)
    for d in [-1,1]:
        for x in [.571,.789]:
            m.box((x*d,s*.515,.474),(.092,.038,.648),bronze if x>.7 else antique)
            for z in [.232,.482,.711]:
                m.orb((x*d,s*.546,z),(.029,.015,.029),gold,6,4)
        m.line((d*.405,s*.534,.48),(d*.697,s*.534,.222),.019,gold)
        m.line((d*.405,s*.534,.48),(d*.697,s*.534,.736),.019,gold)
        # Tapered brass apron curls under an inset turquoise stud.
        arch=[]
        for k in range(11):
            a=k*.43;rad=.18-k*.013
            arch.append((d*(.287+rad*cos(a)),s*.532,.42+rad*sin(a)))
        poly(m,arch,.013,gold,5)
        m.orb((d*.26,s*.538,.41),(.037,.018,.062),jade)
    disk(m,(s*.87,0,.453),.123,.025,bronze,1,18)
    m.orb((s*.89,0,.551),(.067,.067,.046),gold)
    m.box((s*.89,s*.53,.055),(.099,.091,.147),antique)
m.box((0,0,.149),(1.64,1,.033),ink)
save(m,'Coffer','metal',True,'bronze')

# Barrel lid floats about its back hinge. Three thin inlaid rings and brass
# studs follow the curvature and remain rigidly attached during opening.
m=Mesh()
def arc(x,a,r=1):
    return (x,.493+.495*r*cos(a),.375*r*sin(a))
for k in range(11):
    left=k*pi/11+.004;right=(k+1)*pi/11-.004
    c=tone(walnut,1+.16*sin(k*5.143))
    a=V(arc(0,left));b=V(arc(0,right))
    h=(b-a)*.5
    m.rings([((a+b)*.5+V((s*.84,0,0)),h,V((0,.028*cos((left+right)*.5),.028*sin((left+right)*.5))),c)
        for s in (-1,1)],6)
    m.line(arc(-.834,left),arc(.834,left),.016,antique,n=5)
for s in [-1,1]:
    m.box((0,.493+.492*s,0),(1.766,.064,.088),bronze)
    for x,w in [(.826,.034),(.586,.054),(.216,.015)]:
        poly(m,[arc(s*x,j*pi/19,1.036) for j in range(20)],w,gold if x<.4 else bronze)
        for j in range(7):
            p=arc(s*x,(j+.2)*pi/7,1.14 if x>.26 else 1.05)
            m.orb(p,(w*.68,w*.57,w*.68),gold,6,3)
    sec=[arc(.842*s,k*pi/18) for k in range(19)]
    m.f.append(tuple(m.point(pt,tone(walnut,.7))for pt in sec[::s]))
    m.box((s*.61,.493,.034),(.079,1.02,.048),gold)
save(m,'Lid','metal',True,'bronze')
m=Mesh()
m.line((0,-.017,0),(0,.031,0),.157,antique,n=12)
disk(m,(0,.038,0),.144,.016,gold,n=24)
m.box((0,.021,-.127),(.123,.043,.214),bronze)
m.line((0,.054,-.174),(0,.061,-.174),.035,ink,n=8)
save(m,'Seal','metal')
m=Mesh()
frontstar(m,0,.045,0,.135,.031,amber)
disk(m,(0,.044,0),.092,.004,amber,n=24)
save(m,'SealG','glow')
m=Mesh()
disk(m,(0,0,0),.173,.009,amber,n=32)
frontstar(m,0,.001,0,.236,.045,white)
jewel(m,(0,0,0),(.057,.06,.124),amber)
save(m,'Compass','glow',False)

# Floating illuminated codex. The page is a separate, thin, two-sided fan.
m=Mesh();ins=Mesh()
def page(u,v,s,h=0):
    return (s*(.017+u*.347),.245*(2*v-1),.026+h+.073*sin(u*2.31)+.007*cos(v*4.1))
for s in [-1,1]:
    m.box((s*.191,0,-.038),(.391,.549,.047),iron)
    for y in [-.25,.25]:
        m.box((s*.197,y,-.009),(.37,.047,.032),gold)
    for i in range(4):
        m.grid(10,3,lambda u,v:(page(u,v if s==1 else 1-v,s,-.065+i*.021),tone(bone,.68+.102*i)))
    for v in [0,1]:
        m.grid(10,2,lambda u,k:(page(u,v,s,-.066+.064*k),tone(bone,.59+.21*k)))
    for j in range(6):
        v=.164+j*.116
        poly(m,[page(.16+.096*k,v,s,.003) for k in range(8-(j%3))],.005,ink,4)
    for side in [-1,1]:
        poly(ins,[page(.09+.1*k,.5+side*.429,s,.004) for k in range(9)],.005,amber,4)
    poly(ins,[page(.11,j*.1,s,.003) for j in range(11)],.005,amber,4)
    jewel(ins,(s*.187,0,.102),(.041,.065,.014),amber)
m.line((0,-.285,0),(0,.285,0),.033,bronze,n=10)
save(m,'Folio','matte');save(ins,'Ink','glow')
m=Mesh()
for s in [-1,1]:
    m.grid(11,4,lambda u,v:(page(u,v if s==1 else 1-v,1,-.051+s*.004),tone(bone,.98+.13*u)))
save(m,'Leaf','matte')

# Twin sanctuaries. Water glows under a kite shield at the common font,
# the relic suspends a tiny brass orrery between two curved forks instead.
m=Mesh()
m.turn((0,0,0),[(-.58,1.09,.67),(.03,1.13,1.11),(.15,1.06,.85),(.17,.83,.65),
    (.27,.77,1.),(.82,.62,.9),(.91,.76,.73),(1.0,.73,.84)],rock,12)
for r,z,d,c in [(1.09,.084,.031,bronze),(.88,.18,.038,gold),(.743,.274,.047,bronze),
        (.69,.819,.042,antique),(.741,.93,.028,gold)]:
    m.hoop((0,0,z),r,d,c,24)
for j in range(12):
    a=j*tau/12
    radial=V((cos(a),sin(a),0));across=V((-sin(a),cos(a),0))
    def pt(d,h,x=0):return V((0,0,h))+radial*d+across*x
    m.line(pt(.829,.19),pt(.653,.88),.061,bronze,.021)
    m.line(pt(.662,.52),pt(.782,.33,.108),.024,gold,.011)
    m.line(pt(.662,.52),pt(.782,.33,-.108),.024,gold,.011)
    jewel(m,pt(.813,.37),(.067,.067,.18),jade)
    m.line(pt(.711,.759),pt(.779,1.037),.047,gold,.009)
save(m,'Pedestal','metal',True,'bronze')
m=Mesh()
m.turn((0,0,0),[(.944,.48,.61),(1.08,.59,.89),(1.226,.798,1.13),(1.248,.731,.98),(1.14,.543,.61)],silver,36)
m.hoop((0,0,1.221),.784,.033,bronze)
m.hoop((0,0,1.132),.699,.027,jade)
save(m,'Basin','metal')
m=Mesh()
m.turn((0,0,0),[(1.184,.657,.61),(1.206,.71,.4),(1.21,.58,.91),(1.206,.39,.61),(1.214,.01,1.)],green,32)
for j in range(12):
    a=tau*j/12
    m.line((cos(a)*.34,sin(a)*.34,1.226),(cos(a+.06)*.54,sin(a+.06)*.54,1.221),.012,silver,.002)
save(m,'Water','glow')
m=Mesh()
for s in [-1,1]:
    pts=[(s*(.132+.402*sin(1.65*t)),0,1.+.73*t) for t in (0,.16,.31,.48,.63,.78,.94,1)]
    poly(m,pts,.049,bronze)
    m.orb(pts[-1],(.103,.081,.08),gold,10,5)
    m.line(pts[-1],(s*.34,0,1.73),.032,gold)
    for j in range(1,7):
        m.orb(pts[j],(.052,.055,.047),tone(gold,.76+j*.043))
m.hoop((0,0,1.0),.61,.029,gold)
for j in range(24):
    a=j*tau/24
    m.line((.47*cos(a),.47*sin(a),1.022),(.57*cos(a),.57*sin(a),1.022),.012,bronze)
save(m,'Fork','metal')
m=Mesh()
disk(m,(0,0,0),.405,.026,gold)
for j in range(16):
    a=j*tau/16
    m.line((.366*cos(a),0,.366*sin(a)),(.443*cos(a),0,.443*sin(a)),.012,amber)
m.hoop((0,0,0),.301,.021,bronze)
save(m,'Orbit','metal')
m=Mesh()
disk(m,(0,0,0),.245,.014,amber,1)
m.orb((0,0,0),(.126,.126,.126),amber,16,9)
for j in range(8):
    a=tau*j/8
    m.line((.097*cos(a),.097*sin(a),0),(.208*cos(a),.208*sin(a),0),.037,white,.004)
save(m,'Sun','glow')
m=Mesh()
outline=[(0,.343),(.095,.261),(.253,.239),(.236,.059),(.204,-.074),(.124,-.207),(0,-.343),(-.124,-.207),(-.204,-.074),(-.236,.059),(-.253,.239),(-.095,.261)]
for d in [-1,1]:
    last=None
    for k,y,c in [(1,0,iron),(1,.029,silver),(.937,.041,white),(.83,.039,jade),(.36,.076,green),(.02,.081,jade)]:
        row=[m.point((x*k,y*d,z*k),tone(c,1+z*.56)) for x,z in outline]
        if last:
            for i in range(len(row)):
                m.f.append((last[i-1],last[i],row[i],row[i-1])[::d])
        last=row
    frontstar(m,0,d*.095,0,.176,d*.019,silver)
save(m,'Shield','glow',False)

# A ribbon of woven warding. One instance per remaining fifth of the seal.
m=Mesh()
for j in range(6):
    x=(j-2.5)*.44
    for s in [-1,1]:
        poly(m,[(x-.22,0,0),(x,.026,.159*s),(x+.22,0,0)],.015,green,5)
    jewel(m,(x,.029,0),(.031,.027,.071),blue)
    m.line((x-.154,0,0),(x+.154,0,0),.008,green)
for s in [-1,1]:m.line((1.33*s,0,-.175),(1.33*s,0,.175),.024,white)
save(m,'Lattice','glow')

# The token and the glass orb each stay a single cheap instanced draw.
m=Mesh()
jewel(m,(0,0,0),(.096,.076,.187),(.02,.965,.638),6)
for s in [-1,1]:
    m.line((0,.065*s,-.026),(.069,0,.036),.008,white,n=4)
    m.line((0,.065*s,-.026),(-.069,0,.036),.008,white,n=4)
save(m,'Shard','glow',False)
m=Mesh()
def orb(u,v):
    a=tau*u;b=pi*(v-.5);x=cos(a)*cos(b);y=sin(a)*cos(b);z=sin(b)
    c=mix((.016,.082,.462),blue,.49-.47*z)
    edge=max(0,1-abs(y))**3
    light=max(0,.326*x-.734*y+.595*z)**15+max(0,-.326*x+.734*y+.595*z)**15
    return (x*.105,y*.105,z*.105),mix(c,(.79,1.,1.),min(1,.45*edge+light))
m.grid(12,8,orb)
save(m,'Mana','glow')


# The studio and hinge animation belong only to the editable master.
import bpy
from math import radians
from mathutils import Vector
scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.samples=8
scene.cycles.max_bounces=3
scene.render.resolution_x=1184
scene.render.resolution_y=588
scene.render.resolution_percentage=100
scene.world=bpy.data.worlds.new("Twilight")
scene.world.color=(.08,.145,.24)
scene.render.fps=30
scene.frame_start=1
scene.frame_end=80
for obj in list(bpy.data.objects):
    key=obj.name[2:]
    if key in ('Coffer','Lid','Seal','SealG','Ink','Folio','Leaf','Compass'):
        obj.location=(0,0,0)
        if key=='Lid':obj.location=(0,-.493,.82)
        if key in ('Seal','SealG'):obj.location=(0,.56,.69)
        if key=='Compass':obj.location=(0,0,1.66)
        for frame,opened,pages in [(1,0,0),(6,.09,0),(16,1,.25),(27,1,1),(40,1,1),(49,.77,.25),(60,0,0),(80,0,0)]:
            if key=='Lid':obj.rotation_euler.x=radians(73)*opened
            if key in ('Seal','SealG'):obj.rotation_euler.x=-radians(64)*min(1,opened*6)
            if key in ('Folio','Ink','Leaf'):
                obj.location=(0,.21*pages,.84+.72*pages+(.037 if key=='Leaf'else 0))
                obj.rotation_euler.x=radians(-17)*pages
                if key=='Leaf':obj.rotation_euler.y=-3.14*min(1,max(0,(frame-15)/23))
                obj.scale=(.53+.47*pages,)*3
            if key=='Compass':obj.scale=(max(.0001,1-min(1,4*opened)),)*3
            for channel in ('location','rotation_euler','scale'):obj.keyframe_insert(data_path=channel,frame=frame)
    if key=='Pedestal':
        obj.location=(-2.45,0,0)
        other=obj.copy();scene.collection.objects.link(other);other.location=(2.45,0,0)
    if key in ('Basin','Water'):obj.location=(2.45,0,0)
    if key in ('Shield',):obj.location=(2.45,0,1.79)
    if key in ('Fork',):obj.location=(-2.45,0,0)
    if key in ('Orbit','Sun'):obj.location=(-2.45,0,1.73)
    if key=='Shard':obj.location=(.19,1.04,.31)
    if key=='Mana':obj.location=(-.19,1.08,.24)
    if key=='Lattice':
        obj.location=(6.2,0,.3)
        for i in range(4):
            copy=obj.copy();scene.collection.objects.link(copy);copy.location.z+=(i+1)*.35
scene.frame_set(27)
bpy.ops.mesh.primitive_plane_add(size=100); obj=bpy.context.object
obj.name='Studio ground'
m=bpy.data.materials.new("Floor");m.diffuse_color=(.046,.039,.064,1);obj.data.materials.append(m)
for color,location,lum in [((1,.82,.6),(4,5,5),540),((.41,.69,1),(-4,-3,3),460),((1,.16,.07),(1,-4,4),220)]:
    bpy.ops.object.light_add(type='AREA',location=location)
    lamp=bpy.context.object
    lamp.rotation_euler=(-lamp.location).to_track_quat('-Z','Y').to_euler()
    lamp.data.energy=lum;lamp.data.size=4;lamp.data.color=color
bpy.ops.object.camera_add(location=(1.6,10,4.4))
c=bpy.context.object
c.data.lens=47
scene.camera=c
c.rotation_euler=(Vector((0,.1,1.05))-c.location).to_track_quat('-Z','Y').to_euler()

bank.save()
