"""Stormflight. Background-mode Blender authoring for SkyBackdrop.inl.

A golden-sun storm above a glacier. Distances in metres, +Y forward. The long
causeway collapsed, leaving pieces held aloft by the same stones as the
unicorns. Choreography and the racing rails stay free of scenery.
"""
from pathlib import Path
from math import pi,tau,sin,cos,exp,sqrt
from random import Random
from mathutils import Vector,noise
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
from meshbank import Bank
from relief import relief
from mathutils.bvhtree import BVHTree

bank=Bank('skycourse')
rng=Random(211439)
U=rng.uniform
def mix(c,d,t):
    t=max(0,min(t,1))
    return tuple(a+(b-a)*t for a,b in zip(c,d))
def mult(c,k):return tuple(v*k for v in c)
def polar(a,r,h):return Vector((cos(a)*r,sin(a)*r,h))
def turbulence(v):return noise.noise(v,noise_basis='PERLIN_NEW')
def chain(v):return turbulence(v)+.51*turbulence(v*2.19)+.21*turbulence(v*4.26)+.094*turbulence(v*8.45)

p,f,c=[],[],[]
def vertex(x,tint):
    p.append(tuple(x));c.append(tint)
    return len(p)-1
def tie(a,b):
    for k in range(len(a)):f.append((a[k-1],a[k],b[k],b[k-1]))
def store(name,finish='sky',smooth=True):
    if finish=='matte':
        relief(p,f,c,'glacier',.43 if name in ('SKBridge','SKPillar','SKDebris') else 1.38)
    elif finish=='metal':
        relief(p,f,c,'bronze',.18)
    bank.add(name,p,f,c,finish,smooth)
    p.clear();f.clear();c.clear()
def column(at,profile,dye,n=10,rough=0,taper=(1,1),angle=0):
    q=Vector(at);dirs=[polar(tau*i/n+angle,U(1-rough,1+rough),0) for i in range(n)]
    for k,(z,w,brightness) in enumerate(profile):
        ring=[vertex(q+Vector((d.x*w*taper[0],d.y*w*taper[1],z)),
             mult(dye,brightness*(1+rough*sin(j*71)))) for j,d in enumerate(dirs)]
        if k:tie(prev,ring)
        else:f.append(tuple(reversed(ring)))
        prev=ring
    f.append(tuple(prev))
def tube(points,width,col,n=6,closed=False):
    points=list(map(Vector,points))
    for j,u in enumerate(points):
        d=(points[(j+1)%len(points) if closed else min(j+1,len(points)-1)]-
           points[(j-1)%len(points) if closed else max(0,j-1)]).normalized()
        if not j:a=d.orthogonal().normalized()
        b=d.cross(a).normalized()
        a=b.cross(d)
        w=width[j] if isinstance(width,list) else width
        ring=[vertex(u+w*(cos(k*tau/n)*a+sin(k*tau/n)*b),col) for k in range(n)]
        if j:tie(prev,ring)
        else:
            first=ring
            if not closed:f.append(tuple(ring[::-1]))
        prev=ring
    if closed:tie(prev,first)
    else:f.append(tuple(ring))
def ring(r,z,w,col,n=64):
    tube([polar(tau*i/n,r,z) for i in range(n)],w,col,5,True)
def box(x,y,z,w,d,h,tint):
    for k in range(2):
        top=[vertex((x+dx*w*.5,y+dy*d*.5,z+k*h),mult(tint,.47+.53*k))
             for dx,dy in ((-1,-1),(1,-1),(1,1),(-1,1))]
        if k:tie(prev,top)
        else:f.append(tuple(reversed(top)))
        prev=top
    f.append(tuple(top))
sun=Vector((-.413,.88,.236)).normalized()
gold=(.753,.394,.124)
silver=(.554,.658,.862)
jade=(.067,.514,.735)
snow=(.614,.816,.954)
stone=(.182,.216,.319)
slate=(.06,.071,.123)

# Inner faces of the sky sphere. A single baked sun direction stays aligned to
# the mountain shadowing, the airborne cloud banks, and the gradient.
for j in range(58):
    a=-1.569+3.138*j/57
    ring0=[]
    for i in range(154):
        ray=polar(i*tau/154,cos(a),sin(a))
        h=max(0,ray.z)
        delta=(ray-sun).length
        day=exp(-delta**2*2.71)
        horizon=mix((.132,.063,.334),(.98,.323,.079),day)
        base=mix(horizon,(.024,.047,.24),h*3.82)
        base=mix(base,(.008,.019,.083),(h-.18)*1.74)
        haze=chain(Vector((ray.x*4,ray.y*4,ray.z*12)))
        shroud=mix((.018,.009,.067),(.96,.47,.271),.082+.71*day-.23*h)
        lum=exp(-delta*6.7)
        v=mix(base,mult(shroud,.86-.27*haze),min(h*6.4,1)*(.38+1.76*haze))
        col=mix(v,(1,.553,.172),lum*.85+1.7*exp(-delta*18))
        col=mix(col,(.24,.236,.517),-ray.z*3.)
        ring0.append(vertex(ray*498,col))
    if j:tie(ring0,prev)
    prev=ring0
store('SKDawn')
up=Vector((0,0,1))
sx=sun.cross(up).normalized();sy=sx.cross(sun)
for i in range(80):
    a=i*tau/80;b=(i+1)*tau/80
    f.append(tuple(vertex(v,(1,.61,.216)) for v in (
         sun*454,sun*454+16.9*(sx*cos(a)+sy*sin(a)),sun*454+16.9*(sx*cos(b)+sy*sin(b)))))
tube([sun*452+26.3*(cos(i*tau/96)*sx+sin(i*tau/96)*sy) for i in range(96)],.116,(.626,.233,.061),4,True)
store('SKSol','glow')
# Two separate glacial ridgelines. Use more skyline samples toward +Y
# (the usual direction of flight) and at the broken snow line. A ridge is
# continuous in azimuth, but descends from the peaks in narrow rocky spurs.
# A storm moving in over the pass. The high banks are backlit and
# wind-scoured. On the underside, ice and violet cloud shadows collect in
# streaks around a storm-eye just above the course. This forms a lid that can
# descend on the racers without tinting any of their gameplay effects.
for j in range(26):
    t=j/25
    ring0=[]
    for k in range(202):
        a=k*tau/202
        a+=.467*cos(a)
        r=212*(1-t)+1
        v=polar(a+1.56*t,r*.034,0)
        cloud=chain(v)+.23*chain(2.79*v)
        coil=sin(a*4+t*16+cloud*2.5)
        ridge=abs(.55*cloud+.19*coil)
        fold=sin(a*9+t*21+cloud*.93)
        q=polar(a,r+9.4*cloud*(1-t),19+65*t+12*cloud-.91*fold+6*ridge+13*t**5)
        flank=exp(-1.8*(q.normalized()-sun).length)
        dark=mix((.003,.006,.026),(.048,.083,.211),.32+.29*coil+.55*ridge+.19*fold)
        tint=mix(dark,(.151,.096,.208),.19+cloud*.43)
        silver=mix((.168,.262,.53),(.93,.386,.15),flank)
        glow=(1-max(0,min(1,t*4+.25*cloud)))**3
        tint=mix(tint,silver,glow*(.39+.46*flank))
        ring0.append(vertex(q,tint))
    if j:tie(prev,ring0)
    prev=ring0
f.append(tuple(prev))
store("SKThunder")

ridge=[]
for layer,(n,rows) in enumerate(((630,21),(384,14))):
    for j in range(rows):
        t=j/(rows-1)
        ring0=[]
        for i in range(n):
            a=i*tau/n
            a+=.567*cos(a)
            u=1-t
            b=a+layer*1.732
            # The relief descends in diagonal spurs. Shift the lower
            # ridges in azimuth so they do not form parallel vertical bands.
            draped=b+u*(.47+.23*sin(b*3)+.081*cos(b*9))
            ray=polar(draped,1,0)
            crest=.38+.49*chain(ray*4.2)+.12*chain(ray*13.5)
            horizon=1-.765*max(0,sin(a))**6
            cap=-24+layer*28+max(6,28+68*crest)*horizon
            radius=188+layer*57-u*75
            spine=polar(draped,.52+radius*.00255,0)*27
            flute=chain(spine)
            gouge=abs(chain(spine*1.85))
            z=cap-(59+cap)*u+5.1*flute-6.9*gouge
            if not j:z=-142
            pt=polar(a,radius,z)
            ring0.append(vertex(pt*1.59,stone))
            ridge.append((layer,t,flute,gouge))
        if j:tie(ring0,prev)
        prev=ring0
# Per-vertex sun visibility for the distant range. Unlit sky materials
# avoid per-pixel shadow or texture work on these distant silhouettes.
surface=BVHTree.FromPolygons(p,f)
peaks=[Vector(q) for q in p]
normals=[Vector((0,0,0)) for q in p]
for face in f:
    a,b,d,e=(peaks[v] for v in face)
    n=(d-a).cross(e-b).normalized()
    if n.z<0:n=-n
    for i in face:normals[i]+=n
for i,(layer,t,flute,gouge) in enumerate(ridge):
    pt=peaks[i]
    n=normals[i].normalized()
    upness=max(0,n.z)
    shade=max(0,n.dot(sun))
    if shade>0 and surface.ray_cast(pt+sun*.38+n*.19,sun,162)[0] is not None:shade*=.18
    glint=exp(-3.6*(sun-pt.normalized()).length)
    snowLine=(pt.z-24-layer*17)*.011+.61*upness+.23*flute-.48*gouge+.13*t
    dust=min(1,max(0,(snowLine-.433)*3.49))
    facet=min(1,max(0,shade*2.19+.36*glint+.11*flute))
    blue=mix((.009,.012,.053),(.044,.063,.179),.36+flute*.44+.26*upness)
    rock=mix(blue,(.38,.131,.119),facet)
    alpineIce=mix((.159,.231,.453),(1,.799,.531),facet)
    # Striated bands run across each cliff and appear again on the
    # glacier below. Deep broken ice catches cool sky even in shadow.
    band=sin(pt.z*.31+pt.y*.109+pt.x*.014+flute*.68)
    frost=mix(rock,alpineIce,dust)
    frost=mult(frost,1+.171*band)
    frost=mix(frost,(.122,.206,.422),max(0,band)**3*.21)
    # A thin, broken line of sunset catches wind-borne snow on the crest.
    rim=max(0,(t-.96)*25)*(.08+.58*glint+.72*facet+.27*flute)
    frost=mix(frost,(1,.692,.357),rim)
    fog=min(1,max(0,(-pt.z+17)/73))**1.16
    dusk=mix((.151,.138,.366),(.588,.313,.311),glint)
    shade=mix(dusk,(.814,.466,.301),glint*.54)
    c[i]=mix(frost,shade,.35*layer+.6*fog)
# Asymmetric alpine faces across the near pass. Every face has a summit
# and radiating ridges with broken quartz shelves below the snow line.
# Shading is baked using the cross product of adjacent terrain samples to
# reveal the relief without per-frame dynamic lighting or fog wash.
for ix,(bearing,crest,width,dist,roll) in enumerate([
     (-.25,21,.18,241,-.31),(.28,33,.171,224,.23),
     (-.434,49,.19,208,-.14),(.522,58,.23,211,.22),
     (-.81,78,.34,199,.18),(.94,93,.38,197,-.23),
     (-1.42,80,.49,192,-.21),(1.56,88,.48,194,.07)]):
    cols,rows=47,15
    coord={}
    for j in range(rows):
        t=j/(rows-1)
        ring0=[]
        for k in range(cols):
            u=2*k/(cols-1)-1
            az=pi/2+bearing+width*(u+roll*t)
            x=4*u+ix*11.7
            source=Vector((x,t*2.6,ix*.491))
            erode=chain(source)
            spur=.61*abs(chain(source*2.2))+.13*abs(chain(source*6.9))
            band=sin(t*27+u*2.67+1.41*erode)
            peak=crest-(.74*crest+28)*abs(u)**.93+8.6*erode-10*spur
            z=peak-(peak+57)*(1-t)+4.6*erode+2.56*band
            if k==0 or k==cols-1 or j==0:z=-120
            q=polar(az,dist+35*t-9*spur-3.8*erode+4.13*abs(u),z)
            idx=vertex(q,stone)
            coord[k,j]=(idx,q,erode,band,spur)
            ring0.append(idx)
        if j:
            for k in range(1,cols):f.append((prev[k-1],prev[k],ring0[k],ring0[k-1]))
        prev=ring0
    for (k,j),(idx,q,erode,band,spur) in coord.items():
        dx=coord[min(cols-1,k+1),j][1]-coord[max(0,k-1),j][1]
        dy=coord[k,min(rows-1,j+1)][1]-coord[k,max(0,j-1)][1]
        norm=dy.cross(dx).normalized()
        if norm.z<0:norm=-norm
        glint=exp(-2.1*(q.normalized()-sun).length)
        sunward=max(0,norm.dot(sun))
        edge=(j==rows-1)
        slope=max(0,norm.z)
        snowmask=slope*1.22+q.z*.009+.28*erode-.72*spur+.32*edge+.08*band
        powder=mix((.22,.297,.536),(1,.667,.396),sunward+.3*glint)
        dark=mix((.009,.019,.067),(.084,.116,.239),.27+.23*erode+.28*band+.44*slope)
        facet=mix(dark,(.347,.187,.164),.61*sunward+.23*glint)
        color=mix(facet,powder,(snowmask-.682)*3.81)
        mist=mix((.07,.097,.236),(.426,.218,.257),glint)
        c[idx]=mix(color,mist,.076+(dist-192)*.004+.41*max(0,1-j/11))
store('SKRidge','sky')
# Deep scalloped cloud sea and individually moving swells. A rig can look
# behind either racer without revealing the edge of the backdrop.
for j in range(42):
    ring0=[]
    for i in range(142):
        q=polar(i*tau/142,.05+j*4.83,0)
        v=chain(q*.052)
        q.z=-42+13*v
        ring0.append(vertex(q,mix((.025,.039,.155),(.347,.314,.585),v*.84+.27)))
    if j:tie(ring0,prev)
    else:f.append(tuple(ring0))
    prev=ring0
store('SKSea')
# A few large billows carry smaller curls. Bake their mutual shadow
# and warm forward scattering once. Keep the bank close to its authored
# orientation in play, so that the same side catches the sunlight.
cloud_seed=rng.getstate()
for style in range(2):
    cloud=[]
    for i in range(19):
        centre=polar(i*2.39,U(.16,.93),U(-.12,.29))
        if i<4:
            r=U(.39,.64); steps,slices=10,14
        else:
            r=U(.142,.307);steps,slices=6,8
            centre.z+=.18
        for j in range(steps):
            a=-1.55+3.1*j/(steps-1)
            ring0=[]
            for k in range(slices):
                d=polar(k*tau/slices,cos(a),sin(a))
                q=centre+r*d
                v=chain(q*3.11)
                q+=d*r*(.41*v+.157*chain(q*7.68))
                q.z*=.83
                cloud.append((q,d,v))
                ring0.append(vertex(q,stone))
            if j:tie(prev,ring0)
            else:f.append(tuple(ring0[::-1]))
            prev=ring0
        f.append(tuple(prev))
    surface=BVHTree.FromPolygons(p,f)
    for j,(point,d,v) in enumerate(cloud):
        visibility=0
        for ray in (sun,(sun+sx*.17).normalized(),(sun-sx*.19+sy*.11).normalized()):
            dist=surface.ray_cast(point+ray*.066,ray,1.6)[3]
            visibility+=1/3 if dist is None else .13*dist
        light=max(0,d.dot(sun)+.04+.16*v)
        air=max(0,min(1,.255+point.z*.73+.21*d.z+.17*v))
        blue=mix((.007,.009,.052),(.163,.192,.394) if not style else (.183,.066,.165),air)
        shade=mult(blue,.69+.51*visibility)
        bubble=mix(shade,(.966,.616,.371),visibility*(.17*d.z+light*.83))
        c[j]=mix(bubble,(1,.831,.642),visibility*(light**2+.156*max(0,d.z)))
    store('SKCloud'+str(style))
# Preserve the seed of the rocks and architecture independently of
# later edits to the cloud silhouette.
rng.setstate(cloud_seed)
for _ in range(2*13*3):rng.random()
# Prayer slates, snowbound pillars and an inlaid compass rose form the
# foreground. The top stays level at Z=0 for hoof placement in cutscenes.
column((0,0,0),[(-28,.5,.22),(-15,5,.34),(-3.04,12.8,.54),(-1.24,13.34,.86),
                   (-.71,13.57,1),(-.027,13.12,1.3)],stone,40,rough=.011)
for i in range(47):
    a=i*tau/47
    h=U(5.,23.)
    column(polar(a,11.73,-.19),[(-h,.24,.21),(-.54*h,1.53,.47),(-1,2,1),
             (-.07,1.54,1.36),(.08,1.24,1.8)],stone,7,rough=.21,angle=a)
store('SBankSKLedge','matte',False)
for j,(lo,hi,n) in enumerate([(.014,2.37,16),(2.4,5.3,24),(5.33,7.84,32),(7.87,10.2,40),(10.23,13.1,48)]):
    for k in range(n):
        tint=mult(silver,U(.56,.876))
        a=tau*(k+.017)/n;b=tau*(k+.983)/n
        for r in (lo,hi):
            line=[vertex(polar(a+(b-a)*u/4,r,-.002),tint) for u in range(5)]
            if r>lo:
                for i in range(4):f.append((prev[i],line[i],line[i+1],prev[i+1]))
            prev=line
store('SFloorSKAltar','ice')
for r in (2.37,5.31,7.86,8.06,10.22,11.84):ring(r,.006,.027,gold,96)
for i in range(32):
    a=i*tau/32
    tube([polar(a-.085,2.4,.011),polar(a,5.23 if i%4 else 7.74,.011),polar(a+.085,2.4,.011)],.034,gold,5)
    tube([polar(a,8.08,.011),polar(a,9.55 if i%4 else 10.11,.011)],.061,gold,4)
store('SKFiligree','metal')
for r in (2.29,7.978):ring(r,.018,.017,jade,96)
store('SKCircles','glow')
column((0,0,0),[(-.41,.89,.31),(.21,.93,.72),(.48,.757,1),
        (3.74,.426,1),(4.08,.564,1.19),(4.26,.62,1.16)],stone,8)
for z,r in ((.14,.94),(.52,.81),(.66,.78),(3.71,.545),(4.12,.62),(4.22,.68)):
    column((0,0,z),[(0,r,.7),(.091,r,1)],gold,8)
for i in range(8):
    a=tau*i/8
    tube([polar(a,.746,.47),polar(a,.47,3.79)],[.041,.016],gold,4)
    tube([polar(a,.43,4.16),polar(a,.66,4.394),polar(a,.521,5.61)],[.12,.131,.008],gold)
store('SKPillar','matte',False)
column((0,0,4.41),[(0,.031,.41),(.78,.44,.82),(1.76,.011,1.44)],jade,7)
ring(.57,5.07,.024,snow,24)
store('SKBeacon','glow')
# Aster's last retreat. Keep the front of the wall at forward = 12 m.
for i in range(23):
    x=(i-11)*1.16
    h=U(7,20)-abs(x)*.16
    column((x,1.98+U(.16,.53),0),[(-8,.87,.23),(0,2.03,.85),(.8*h,1.37,1.12),
                (h,1.23,1.74)],stone,8,rough=.14)
    column((x,.807,0),[(-1,.72,.63),(U(2.3,6.1),.673,1.4)],slate,6,rough=.15)
    for k in range(3):
        r=U(.17,.72)
        column((x+U(-.5,.5),U(-1.13,-.17),0),[(-.31,r,.41),(.36*r,r,1),
               (r,.753*r,1.73)],stone,6,rough=.28)
store("SBankSKBluff","matte",False)
# Honey-coloured mineral strands split the shaded rock behind Aster.
for s in (-1,1):
    for i in range(6):
        x=s*(1.36+i*1.61)
        tube([(x+U(-.19,.19),-.09+U(-.13,.03),j*.56+.26) for j in range(8)],
             [.013,.031,.029,.016,.026,.025,.014,.002],(.171,.063,.018),5)
    for i in range(7):
        x=s*U(1.35,5.6)
        tube([(x,-.56,.05),(x+s*.071,-.584,.33),(x+s*.18,-.65,U(.44,1.29))],
             [.097,.137,.002],(.044,.139,.241),5)
store('SKGlints','glow')
# Split basalt tapers into wind-sculpted snowy teeth. These are free-flying
# islands with no cut wall facing the camera.
for i in range(14):
    a=tau*i/14
    h=U(2.76,9.55)
    column(polar(a,U(2.35,5.54),0),[(-U(9,17),.035,.26),(-1,2.22,.47),
            (.62*h,1.71,.81),(h,.213,1.74)],stone,7,rough=.262,angle=a)
column((0,0,0),[(-11,.42,.5),(-3,6,.69),(8,3.62,.91),(12,1.77,1.56),
                   (15,.083,2.62)],stone,7,rough=.21)
store("SBankSKCrown","matte",False)
column((0,0,0),[(10,2.44,.65),(11.9,1.87,.88),(15.1,.101,1.24)],snow,7,rough=.23)
for i in range(12):
    x=U(-4.,4.)
    column((x,-3.12,0),[(-U(3,10),.07,.74),(.4,.727,1),(U(4,9),.043,1.19)],silver,5,rough=.316)
store("SKIce","ice",False)

# Broken oath bridges and levitating sections of the upper citadel.
for i in range(14):
    a=tau*i/14
    drop=U(6,16)
    column(polar(a,4.61,0),[(-drop,.06,.28),(-drop*.47,1.11,.65),(-.51,1.73,1),
                    (-.14,1.51,1.76)],stone,6,rough=.14)
column((0,0,0),[(-8,.87,.26),(-1,6.039,.77),(-.42,6.37,1),(0,6.29,1.47)],stone,20)
for i in range(7):
    column(polar(tau*i/7,4.27,0),[(0,.71,.63),(U(1.2,4.44),.54,1.23)],stone,8)
for z in (-.41,.03):ring(6.21,z,.087,gold,24)
store('SKIsle','matte',False)
for j in range(6):
    y=1.84*j
    box(0,y,-.64,4.7,1.816,.71,stone)
    for s in (-1,1):
        box(s*2.07,y,.04,.41,1.86,.23,gold)
        column((s*2.11,y,0),[(-U(2.36,6.28),.036,.23),(-.61,.498,.61),(.44,.37,1)],slate,6)
        if j%3!=2:box(s*2.06,y,.11,.37,.71,U(.88,1.47),stone)
for s in (-1,1):
    tube([(s*1.35,j*1.48,-.46-.091*j*j) for j in range(7)],.22,gold,6)
store('SKBridge','matte',False)
for i in range(7):
    r=U(.21,.74)
    column((U(-1.2,1.2),U(-1.2,1.2),U(-.52,.52)),[(-r,r*.46,.3),(.11*r,r,1),(.68*r,.69*r,1.31)],
           stone,5,rough=.26,angle=i)
store('SKDebris','matte',False)
# A solitary winged watchtower. Broken arcs suspended from the lens line
# up into a giant astrolabe as riders pass underneath the islands.
for i in range(5):
    a=tau*i/5
    column(polar(a,2.06,0),[(0,.814,.51),(5.22,.56,1),(5.54,.74,1.21)],stone,7)
    tube([polar(a,2.06,5.29),polar(a,2.38,6.24),polar(a,1.34,8.27)],[.34,.391,.023],gold,6)
column((0,0,0),[(0,2,.31),(7.02,1.16,.66),(8.22,1.48,1)],slate,10)
for z,r in [(1.61,2.522),(5.62,2.248),(7.16,1.62),(8.11,1.73)]:ring(r,z,.128,gold,24)
for side in (-1,1):
    for k in range(5):
        x=side*(.31+k*.42)
        tube([(x,0,6.22),(x*1.57,.22,8.25),(side*(6.84-k*.46),.13,13.6-k*.92)],
             [.29,.52,.016],gold,6)
store('SKWatch','matte',False)
column((0,0,8.74),[(0,.017,.51),(1.68,1.24,.86),(4.37,.018,1.18)],jade,8)
for i in range(5):tube([polar(i*tau/5,2.71,1.31),polar(i*tau/5,2.58,4.91)],.077,jade,4)
store('SKLens','glow')
tube([(cos(tau*i/56)*3.21,0,sin(tau*i/56)*3.21) for i in range(56)],.114,gold,6,True)
for i in range(16):
    a=i*tau/16
    d=Vector((cos(a),0,sin(a)))
    tube([d*3.11,d*3.29,d*(4.01 if i%4 else 4.47)],[.084,.234,.008],gold,5)
store('SKAstrolabe','metal')
for j in range(2):
    pts=[Vector((U(-2.1,2.1)+i*.45,U(-.91,.91),39-i*2.87)) for i in range(16)]
    tube(pts,[.189*(1-i/17) for i in range(16)],(.574,.634,1),4)
    for i in (3,6,7,9,12):
        d=1 if i%2 else -1
        tube([pts[i]+Vector((k*d*1.47,U(-.3,.3),U(-1,1)-2*k)) for k in range(5)],
            [.096,.078,.053,.032,.004],(.331,.348,.816),4)
    store('SKFork'+str(j),'glow')
# Carved open snowflake lens and ceremonial pylons for the broken road.
for i in range(12):
    a=tau*i/12
    tube([polar(a,0,11.05),polar(a,2.68,11.05)],[.04,.12],gold,5)
    for side in (-1,1):
        tube([polar(a,1.45,11.05),polar(a+side*.246,2.07,11.05)],[.061,.081],gold,5)
store('SKCompass','metal')

# The vanished road is marked by a succession of free-standing sextants.
# Keep the central opening clear of the entire bounding box of a wingbeat,
# including max height, clipped rail, bank, and a dragon slot ahead.
radius=15.7
def arc(a,side,y=0,k=0):
    return Vector((side*(radius+k)*cos(a),y,5.7+(10.38+k)*sin(a)))
brass=(.481,.195,.047)
for side in (-1,1):
    x=side*radius
    column((x,0,0),[(-7.1,.03,.64),(-2.29,.786,.91),(-1.83,.684,.57),(-.39,.57,.77),
                      (.48,.882,.84),(.96,.623,.66),(5.38,.557,.98),(5.67,.798,1.18),
                      (5.74,.852,1.24),(7.61,.38,.83),(9.4,.04,1.2)],slate,8,.061)
    for h,w in [(-2.23,.81),(-1.86,.733),(-.71,.637),(.38,.879),(.6,.811),(5.175,.64),(5.43,.745),(5.75,.871)]:
        column((x,0,h),[(0,w,.62),(.112,w*1.02,1.26)],gold,8)
    for s in (-1,1):
        tube([(x+s*.45,-.447,.27),(x+s*.34,-.35,3.94),(x+s*.44,-.4,5.78)],.078,brass,4)
        tube([(x+s*.34,-.35,4.91),(x+s*1.54,-.23,6.19),(x+s*.127,-.37,7.69)],.073,gold,4)
    for k in range(13):
        a=k*pi/26
        b=(k+1)*pi/26
        middle=.5*(a+b)
        tube([arc(a,side),arc(middle,side),arc(b,side)],[.223,.258,.223],gold,7)
        tube([arc(a,side,0,.69),arc(b,side,0,.69)],.074,brass,6)
        tube([arc(a,side,0,-.246),arc(a,side,0,.671)],.098,brass,6)
        tube([arc(middle,side,0,.77),arc(middle,side,0,1.53 if k%3==0 else 1.08)],[.152,.009],gold,4)
    # Ivy-leaf-shaped clasps flank the star of the college.
    for k in range(4):
        tube([(0,-.26,16.12),(side*(k*.94+2.54),-.28,16.35+.35*k),
              (side*(k*1.62+2.72),-.19,16.49+.703*k)],[.048,.264,.003],gold,5)
for radius0,width in [(1.42,.122),(1.154,.048)]:
    tube([(radius0*cos(i*tau/48),-.38,16.11+radius0*sin(i*tau/48)) for i in range(48)],width,gold,7,True)
column((0,-.42,16.13),[(-2.02,.008,1),(-.71,.314,.75),(.8,.27,1),(2.75,.004,1.17)],gold,6)
store("SKSextant","metal",False)
for side in (-1,1):
    x=side*radius
    column((x,-.531,2.9),[(-2.1,.02,.41),(.5,.211,1),(2.2,.007,.86)],jade,5)
    column((x,-.558,6.35),[(-.82,.029,.61),(0,.382,1),(.815,.018,.81)],snow,5)
    tube([arc(i*pi/52,side,-.223) for i in range(27)],.074,jade,5)
    for i in range(5):
        t=i*pi/10
        tube([arc(t,side,-.142,.277),arc(t,side,-.142,.636)],.047,snow,5)
column((0,-.74,16.1),[(-1.07,.018,.67),(.03,.616,1),(1.15,.017,.67)],(.99,.593,.219),7)
store("SKMeridian","glow",False)
bank.save()
