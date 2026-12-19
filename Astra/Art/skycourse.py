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
for j in range(74):
    a=-1.569+3.138*j/73
    ring0=[]
    for i in range(172):
        ray=polar(i*tau/172,cos(a),sin(a))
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
# Two continuous folded ranges. Channels in the rock faces receive snow
# according to exposure, inclination and distance from the summit.
for layer in range(2):
    n=432 if layer==0 else 368
    for j in range(22):
        t=j/21
        ring0=[]
        for i in range(n):
            a=i*tau/n
            b=a+layer*.758
            ray=polar(b,1,0)
            peak=(.57+.17*sin(11*b)+.087*cos(17*b)+.06*sin(37*b)+.06*cos(109*b))
            crest=.734+.049*sin(22*b)+.072*cos(13*b)
            hill=abs(t-crest)
            ridges=chain(ray*11+Vector((0,0,t*3)))
            # Foreshorten the nearby range and retain breathing room along
            # the flight axis. Windward slopes are sharply sunlit, the lee
            # remains blue even where the summit collects snow.
            horizon=1-.57*max(0,sin(a))**8
            z=(peak*74*horizon-31+layer*15-139*hill+8*ridges)
            r=(117+68*t+layer*66+9*ridges)
            pt=polar(a,r,z)
            col=mix((.023,.016,.095),(.173,.139,.467),.24+layer*.33+ridges*.31)
            day=exp(-3*(sun-(pt.normalized())).length)
            col=mix(col,(.766,.393,.358),day*.78)
            ice=mix((.473,.536,.774),(.99,.761,.634),.13+day*1.81)
            face=.96*sin(a*36+sin(t*7))+ridges*.46+.32*sin(76*b+5*t)
            line=(z-7)*.074+ridges*.46+.31*sin(b*214+t*29)-layer*.79
            col=mix(col,mult(ice,.54+.33*face),line)
            col=mult(col,.84+.31*face)
            ring0.append(vertex(pt*1.63,mix(col,(.253,.237,.527),(-z-5)*.021)))
        if j:tie(ring0,prev)
        prev=ring0
store('SKRidge','sky')
# Deep scalloped cloud sea and individually moving swells. A rig can look
# behind either racer without revealing the edge of the backdrop.
for j in range(57):
    ring0=[]
    for i in range(142):
        q=polar(i*tau/142,.05+j*3.5,0)
        v=chain(q*.052)
        q.z=-42+9*v
        ring0.append(vertex(q,mix((.025,.039,.155),(.347,.314,.585),v*.84+.27)))
    if j:tie(ring0,prev)
    else:f.append(tuple(ring0))
    prev=ring0
store('SKSea')
for style in range(2):
    for i in range(13):
        centre=polar(i*2.39,U(.16,1.04),U(-.22,.27))
        r=U(.26,.63)
        for j in range(8):
            a=-1.55+3.1*j/7
            ring0=[]
            for k in range(13):
                d=polar(k*tau/13,cos(a),sin(a))
                q=centre+r*d
                v=chain(q*2.3)
                q+=d*.213*v
                q.z*=.74
                lit=.5*d.dot(sun)+.5
                b=.23+q.z*.71+d.dot(sun)*.14+.119*v
                col=mix((.014,.022,.084),(.514,.443,.747) if not style else (.783,.314,.19),b)
                col=mix(col,(1,.623,.309),lit**5*max(0,d.z)*1.21)
                ring0.append(vertex(q,col))
            if j:tie(prev,ring0)
            else:f.append(tuple(ring0[::-1]))
            prev=ring0
        f.append(tuple(prev))
    store('SKCloud'+str(style))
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
bank.save()
