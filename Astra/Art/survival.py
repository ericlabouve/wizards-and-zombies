"""Author the Endless landscapes in metres. +Y is north, +Z points up.
Run in Blender background mode. Gates, projectiles and plot changes are staged
by SurvivalWorld.inl using the same dimensions as Simulation.h.
"""
from pathlib import Path
import random,sys,shutil
import numpy as np
from math import pi,tau,cos,sin,hypot,sqrt,exp
from mathutils import Vector,noise
sys.path.insert(0,str(Path(__file__).resolve().parent))
from meshbank import Bank
from relief import relief
from sky_court import massif,fronds,oak_projection,oak_crown,oak_spray

bank=Bank("survival")
rng=random.Random(557131)
U=rng.uniform
def scale(c,k):return tuple(t*k for t in c)
def lerp(a,b,t):
    t=max(0,min(t,1))
    return tuple(x+(y-x)*t for x,y in zip(a,b))
def arc(a,r,z=0):return Vector((cos(a)*r,sin(a)*r,z))
def bend(t):return t*t*(3-2*t)
def rise(r):return 6*(1-bend(max(0,min(1,(r-9)/26))))
def cloud(x,y,z):return noise.noise(Vector((x,y,z)),noise_basis='PERLIN_NEW')
verts,faces,colors=[],[],[]
def save(name,kind="matte",smooth=True):
    if name.startswith(("SBankEWArcade","SBankEWPier","SBankEWSarc","EWBelfry","EWChoir","EWYoke")):
        relief(verts,faces,colors,"lime",.19 if name=="SBankEWPier" else .38)
    elif name.startswith(("EWBriar","EWYew","EWSplitAsh","EWStump","EWFerns")):
        relief(verts,faces,colors,"wood",.36 if name.startswith("EWBriar") else .59)
    elif name.startswith(("SBankEWDyke","SBankEWButte","SBankEWSpire","SBankEWCrater")):
        relief(verts,faces,colors,"basalt",.392)
    elif name in ("EWGrille","EWLock","EWMirror","EWBell","EWBrazier"):
        relief(verts,faces,colors,"bronze",.18)
    dye=oak_projection(verts,colors,trunks) if name in ('EWYew0','EWYew1','EWSplitAsh') else None
    bank.add(name,verts,faces,colors,kind,smooth,portrait=dye)
    verts.clear();faces.clear();colors.clear()
def ground(name,slot,period,tints):
    # Reserve slots only for this bank. Match imported source maps in the
    # runtime material while retaining baked preview colors in Blender.
    uv=[(x/period+16,y/period+16) for x,y,z in verts]
    bank.add(name,verts,faces,colors,portrait=(slot,np.asarray(uv),tints))
    verts.clear();faces.clear();colors.clear()
def dot(p,c):
    n=len(verts)
    verts.append(tuple(p));colors.append(c)
    return n
def connect(bot,top):
    for k in range(len(bot)):
        faces.append((bot[k-1],bot[k],top[k],top[k-1]))
def lathe(center,profile,base,n=8,stretch=(1,1),rough=0,turn=0):
    """Faceted or turned masonry, rocks, tapers. Profile (height, radius, tint)."""
    poly=[arc(tau*i/n+turn,U(1-rough,1+rough)) for i in range(n)]
    prev=[]
    for z,r,tint in profile:
        ring=[dot((center[0]+p.x*r*stretch[0],center[1]+p.y*r*stretch[1],center[2]+z),
            scale(base,tint*(1+rough*sin(i*9.7)))) for i,p in enumerate(poly)]
        if prev:connect(prev,ring)
        else:faces.append(tuple(ring[::-1]))
        prev=ring
    faces.append(tuple(prev))
def path(points,radii,c,n=6,loop=False):
    """Continuous transport of a tube's cross section through a bent stem."""
    pp=[Vector(p) for p in points]
    prev=[]
    for i,p in enumerate(pp):
        d=(pp[(i+1)%len(pp) if loop else min(i+1,len(pp)-1)]-pp[i-1 if loop else max(0,i-1)]).normalized()
        if not i:v=d.orthogonal().normalized()
        w=d.cross(v).normalized()
        v=w.cross(d).normalized()
        col=c[i] if isinstance(c,list) else c
        radius=radii[i] if isinstance(radii,list) else radii
        ring=[dot(p+(cos(tau*k/n)*v+sin(tau*k/n)*w)*radius,col) for k in range(n)]
        if not i:
            first=ring
            if not loop:faces.append(tuple(ring[::-1]))
        else:connect(prev,ring)
        prev=ring
    if loop:connect(prev,first)
    else:faces.append(tuple(prev))
def hoop(p,r,t,c,vertical=False,n=40,m=6):
    path([Vector(p)+(Vector((r*cos(tau*i/n),0,r*sin(tau*i/n))) if vertical else arc(tau*i/n,r)) for i in range(n)],t,c,m,True)
def block(p,x,y,h,c,e=.028,cap=None):
    x*=.5;y*=.5;e=min(e,x*.45,y*.45,h*.25)
    prev=[]
    for z,inset,t in [(0,e,.55),(e,0,.7),(h-e,0,1.),(h,e,1.14)]:
        u,v=x-inset,y-inset
        ring=[dot((p[0]+a,p[1]+b,p[2]+z),scale(c,t))
              for a,b in [(u-e,v),(-u+e,v),(-u,v-e),(-u,-v+e),(-u+e,-v),(u-e,-v),(u,-v+e),(u,v-e)]]
        if prev:connect(prev,ring)
        else:faces.append(tuple(ring[::-1]))
        prev=ring
    if cap:
        # These faces become the room silhouettes when the co-op camera
        # looks down. Cut the inlay directly into the coping, leaving no
        # floating decals or z-fighting as the camera widens.
        z=p[2]+h
        for shrink,sink,tint in [(.902,.016,.208),(.836,.012,.46)]:
            inner=[dot((verts[i][0]*shrink,verts[i][1]*shrink,z-sink),scale(c,tint))for i in ring]
            connect(ring,inner)
            ring=inner
        if cap=='arcade':
            # A pair of low ridges meet over the two lancets below.
            a=dot((-.56,0,z+.033),scale(c,.49))
            b=dot(( .56,0,z+.039),scale(c,.73))
            for i in range(8):
                faces.append((ring[i],ring[(i+1)%8],a if i<4 else b))
            faces.append((ring[0],a,b))
            faces.append((ring[4],b,a))
            return
        # Metal compass in a dark engraved field. North and south rays
        # extend over the end panels of the long sarcophagus.
        for r,dy,lift,base in [(.302,1,.001,iron),(.283,1,.008,scale(gold,.71)),
                               (.257,1,.004,iron),(.231,.39,.008,dusk),
                               (.218,.32,.026,scale(gold,.45))]:
            inner=[dot(arc((i+1)*pi/4,r*(1 if i%2 else dy),z+lift),
                       scale(base,1 if i<4 else .76)) for i in range(8)]
            connect(ring,inner)
            ring=inner
        peak=dot((0,0,z+.058),scale(gold,1.21))
        for i in range(8):faces.append((ring[i],ring[(i+1)%8],peak))
        return
    faces.append(tuple(ring))
def tip(p,r,h,c,n=6):
    lathe(p,[(0,r*.15,.4),(.34*h,r,1),(.65*h,r*.74,1.1),(h,.012*r,1.4)],c,n)
def quad(p,q,r,s,c):
    faces.append(tuple(dot(v,c) for v in (p,q,r,s)))
iron=(.068,.086,.11);blue=(.045,.47,1);gold=(.64,.346,.109)
fire=(1,.185,.013);jade=(.099,.83,.53);ice=(.32,.71,.97)
stone=(.224,.259,.327);basalt=(.094,.073,.078);moss=(.08,.168,.079)
bark=(.125,.084,.070);dusk=(.042,.053,.082)
# Dawn beyond the abbey, copper storm on Pyre, aurora above the wood.
for ix,(horizon,mid,zenith) in enumerate([
    ((.319,.46,.68),(.063,.121,.274),(.009,.017,.071)),
    ((1,.294,.073),(.258,.047,.022),(.032,.009,.046)),
    ((.58,.69,.47),(.038,.223,.203),(.008,.014,.066))]):
    for j in range(54):
        a=-.36+1.933*j/53
        ring=[]
        for i in range(180):
            p=arc(i*tau/180,cos(a),sin(a))
            sh=cloud(3*p.x,3*p.y,9*p.z)+.47*cloud(7*p.x,7*p.y,22*p.z)+.16*cloud(34*p.x,34*p.y,45*p.z)
            col=lerp(lerp(horizon,mid,p.z*3.6),zenith,(p.z-.27)/.51)
            col=scale(col,max(.21,.79+sh*.95))
            if ix==2:
                ripple=abs(.51+.085*sin(i*tau*4/180)+.05*sin(i*tau*7/180)-p.z)
                col=lerp(col,(.124,.72,.484),.39*exp(-ripple*17)*(.91+sh))
            ring.append(dot(p*241,col))
        if j:connect(ring,prev)
        prev=ring
    save("EWVault"+str(ix),"sky")
    massif(ix,cloud,dot,faces)
    # Keep the legacy random sequence for the rest of the landscape.
    for _ in range(3*104*8):rng.random()
    # High co-op views look down behind the walls, where the playable
    # mesh ends. Continue into the existing skyline batch: harbour water
    # for Vesper, shadowed lava fields and mossy forest skirts.
    spans=(36.6,43.,52.,55.,59.,72.,94.,151.,253.) if ix==1 else (
           25.,26.,28.,31.,36.,49.,71.,130.,253.)
    low,high=[((.012,.025,.044),(.067,.135,.197)),
              ((.034,.018,.037),(.214,.063,.036)),
              ((.011,.029,.031),(.054,.134,.077))][ix]
    for side in range(4):
        for layer,d in enumerate(spans):
            row=[]
            for k in range(25):
                x,y=d,(1-k/12)*d
                for _ in range(side):x,y=-y,x
                mottling=cloud(.115*x,.112*y,7)+.64*cloud(.23*x,.37*y,9)
                ridge=sin(.883*x+1.764*y+mottling)
                colour=lerp(low,high,.34+.54*mottling+.12*ridge)
                if ix==0:
                    z=-.32+.047*ridge
                    colour=scale(colour,.71+.27*ridge)
                elif ix==1:
                    z=-.42-(layer*.28)*(1.35-mottling)
                    if ridge>.86:colour=lerp(colour,fire,.13)
                else:
                    z=-.17+(.26+max(0,layer-2)*1.71)*mottling if layer>1 else -.17
                fog=max(0,min(1,(d-31)/76))
                row.append(dot((x,y,z),lerp(colour,mid,.39*fog)))
                if k and layer:faces.append((prev[k-1],prev[k],row[k],row[k-1]))
            prev=row
    save("EWHorizon"+str(ix),"sky")
for _ in range(650):
    az=U(0,tau);e=U(.2,1.52)
    p=arc(az,225*cos(e),225*sin(e))
    d=arc(az+pi/2,U(.061,.26))
    v=p.normalized().cross(d)
    quad(p+d,p-v,p-d,p+v,scale(ice,U(.26,1)))
save("EWStars","glow")
# Lunar maria, crater chains and a cold bright limb in the clear air.
for j in range(26):
    r=.001+.999*j/25
    ring=[]
    for i in range(72):
        p=arc(i*tau/72,r,sqrt(max(0,1-r*r))*.3)
        e=cloud(3*p.x,3*p.y,1.2)+.51*cloud(9*p.x,9*p.y,1.2)+.23*cloud(18*p.x,18*p.y,1.1)
        c=lerp((.046,.084,.15),(.46,.58,.684),.381+e*.69+r**7*.39)
        ring.append(dot(p,scale(c,.74+.23*p.x)))
    if j:connect(ring,prev)
    prev=ring
save("EWMoon","glow")
# Vesper Abbey. Mortared pavement and subtly broken, individually bevelled
# slate flags. A 4 m patch is instanced rather than repeating its geometry.
block((0,0,-.27),51,51,.245,dusk)
save("SFloorEWGrout")
for i in range(4):
    for j in range(5):
        x,y=i-1.5,j*.8-1.6
        c=scale(lerp(stone,(.126,.171,.203),U(.14,1)),U(.68,1.12))
        h=U(-.007,.009)
        for k,(z,inset,tint) in enumerate([(-.029,0,.34),(h,.021,1)]):
            a,b=.493-inset,.393-inset
            ring=[dot((x+dx,y+dy,z),scale(c,tint)) for dx,dy in [(a,b),(-a,b),(-a,-b),(a,-b)]]
            if k:connect(prev,ring)
            prev=ring
        # Split the rim. The sloping bevel must not average into the top
        # plane when baking smooth, UV-bearing meshes for the native bank.
        faces.append(tuple(dot(verts[v],colors[v]) for v in ring))
ground("SBankEWPaving",4,4,[scale(col,4.17) for col in colors])
for r in (1,1.091,2.3,2.36,2.57):
    hoop((0,0,0),r,.018,gold,n=80)
for i in range(16):
    a=tau*i/16
    path([arc(a-.19,1.088),arc(a,2.3 if i%2==0 else 1.73),arc(a+.19,1.088)],.021,gold,5)
    for j in range(4):
        b=a+j*tau/64
        path([arc(b,2.36),arc(b,2.563 if j==0 else 2.45)],.018,gold,4)
save("EWCompass","metal")
# Caldera mesh, radial tesselation matches the simulation. At eruption only the
# central plug is removed, keeping the edge fixed through the cinematic.
for name,lo,hi,n in [('SFloorEWBasalt',5.2,55,81),('SFloorEWPlug',.01,5.2,13)]:
    for j in range(n):
        r=lo+(hi-lo)*j/(n-1)
        ring=[]
        for i in range(144):
            q=arc(tau*i/144,r,rise(r))
            val=cloud(q.x*.21,q.y*.21,0)+cloud(q.x,q.y,2)*.32
            c=lerp((.067,.048,.058),(.265,.18,.137),.52+val)
            ring.append(dot(q,c))
        if j:connect(ring,prev)
        elif lo<1:faces.append(tuple(ring))
        prev=ring
    ground(name,5,5.9,[scale(col,3.22) for col in colors])
for i in range(23):
    a=tau*i/23
    r=5.21
    steps=[]
    for k in range(rng.randint(12,43)):
        a+=U(-.43,.43)/r
        steps.append(arc(a,r,rise(r)+.021))
        r+=U(.35,.73)
    path(steps,[U(.046,.102)*(1-j/len(steps)) for j in range(len(steps))],
         [lerp(fire,(.88,.029,.001),U(.1,1)) for p in steps],4)
    for j in range(2,len(steps)-4,5):
        p=steps[j]
        w=arc(a+U(-1.4,1.4),1.25)
        pts=[p,p+w*.43+arc(a+.4,.26),p+w]
        path([(q.x,q.y,rise(hypot(q.x,q.y))+.026) for q in pts],[.035,.024,.004],fire,4)
save("EWLava","glow")
lathe((0,0,0),[(0,5,.26),(.39,4.4,.4),(1.2,5.2,.75),(1.5,5.23,1)],basalt,52)
# Face inward into the crater.
faces[:]=[tuple(reversed(f)) for f in faces]
save("SBankEWCrater")
for i in range(42):
    lathe(arc(tau*i/42,5.23,-.24),[(0,.61,.4),(.32,.5,.75),(U(.45,.9),.33,1)],basalt,6,rough=.26,turn=i)
save("EWRim","matte",False)
lathe((0,0,0),[(-.24,5,.5),(.01,4.85,.64)],fire,56)
for i in range(7):hoop((0,0,.011),i*.65+.52,U(.025,.07),lerp(fire,(1,.54,.04),U(0,1)),n=42,m=4)
save("EWPool","glow")
# Woodland floor uses mossy hummocks and islands of wood sorrel.
# The same worn shortcuts as Web/outdoorSoil.js. Use piecewise segments
# for a baked wear mask so play does not involve a per-frame path search.
trails=[
 [(-1,21),(-1,15),(1.3,9),(.3,3),(-1.7,-1),(-3,-7),(-5.5,-12),(-6,-15.5)],
 [(-19,4),(-15.8,3.3),(-9,3.8),(-4.7,4.2),(.3,3),(3.5,4.7),(5.2,8.2),(8,10),(13,10),(17,9)],
 [(-1,19),(-8,19),(-16,15),(-16.7,10.5),(-14.5,4),(-15.3,-2),(-16,-7),(-17,-12),(-14,-18),(-5.8,-15.6),(1,-16.5),(8,-15),(15.8,-14),(17.2,-8),(15,0),(16.4,4.2),(17,9),(13.6,16.6),(8,19),(-1,19)]]
def wear(x,z):
    d=5
    for path0 in trails:
        for (u,v),(a,b) in zip(path0,path0[1:]):
            dx,dz=a-u,b-v
            t=max(0,min(1,((x-u)*dx+(z-v)*dz)/(dx*dx+dz*dz)))
            d=min(d,hypot(x-u-t*dx,z-v-t*dz))
    return 1-bend(max(0,min(1,(d+.23*sin(x*1.23+z*.65)+.13*sin(z*1.91-x*.53)-.29)/1.34)))
for j in range(91):
    row=[]
    for i in range(91):
        x,y=(i-45)*.58,(j-45)*.58
        t=cloud(x*.13,y*.13,0)*.69+.28*cloud(x*.45,y*.45,0)+.4
        row.append(dot((x,y,-.014+.026*cloud(x,y,0)),lerp(lerp((.046,.059,.047),(.079,.207,.089),t),(.263,.213,.179),wear(x,-y))))
        if i and j:faces.append((prev[i-1],prev[i],row[i],row[i-1]))
    prev=row
ground("SFloorEWGlade",6,4.6,[scale(col,3.78) for col in colors])
for i in range(70):
    x,y=U(-1.5,1.5),U(-1.5,1.5)
    c=lerp((.043,.174,.089),(.41,.46,.114),U(.04,.77))
    for k in range(4):
        a=k*pi/2+i
        p=Vector((x,y,-.04))
        d=arc(a+pi/2,U(.012,.041))
        faces.append((dot(p-d,scale(c,.27)),dot(p+d,scale(c,.29)),dot(p+arc(a,U(.064,.27),U(.13,.34)),c)))
for i in range(28):
    q=arc(U(0,tau),U(.24,1.63),.023)
    d=arc(i,.056)
    u=arc(i+pi/2,.125)
    quad(q+d,q+u,q-d,q-u,lerp(bark,gold,U(.12,.8)))
save("EWGrass")
# Vesper masonry. The long lintel sits over a pair of blind lancet niches.
def lancet(x,y,z,w,h,c,thick):
    path([(x+u*w,y,z+v*h) for u,v in [(-1,0),(-1,.62),(-.87,.79),(-.58,.91),(0,1),(.58,.91),(.87,.79),(1,.62),(1,0)]],thick,c)
block((0,0,-.12),2.04,.61,3.18,scale(stone,.5))
for h,w in [(.1,.79),(.34,.75),(2.91,.74),(3.08,.81)]:block((0,0,h),2.035,w,.15,stone,cap="arcade" if h>3 else None)
for s in (-1,1):
    for a in (-.499,.499):
        lancet(a,s*.311,.45,.43,2.32,stone,.073)
        lancet(a,s*.314,.45,.32,2.15,scale(stone,.68),.04)
        block((a,s*.31,.52),.055,.12,2.04,scale(stone,.72))
save("SBankEWArcade","matte",False)
for z,w,h,col in [(-.22,1,.34,.8),(.12,.93,.08,1),(.2,.856,.08,.93),(.28,.82,.53,.66),(.81,.88,.12,1),(.93,.95,.07,1.1)]:
    block((0,0,z),w,w,h,scale(stone,col),.034,cap="compass" if z>.9 else None)
for i in range(4):
    a=i*pi/2
    lathe(arc(a+pi/4,.494,.24),[(0,.11,.55),(.08,.097,1),(.51,.075,.82),(.6,.117,1)],stone)
for s in (-1,1):
    for axis in (0,1):
        for a in (-.184,0,.184):
            points=[(a+u*.076,.41*s,.334+.42*v) for u,v in [(-1,0),(-1,.62),(-.74,.84),(0,1),(.74,.84),(1,.62),(1,0)]]
            path([(y,x,z) if axis else (x,y,z) for x,y,z in points],.014,scale(stone,.89),5)
save("SBankEWPier","matte",False)
block((0,0,-.05),.916,.86,.95,stone)
block((0,0,.12),1,.94,.1,scale(stone,.8))
block((0,0,.85),1,1,.15,scale(stone,1.1),cap="compass")
for s in [-1,1]:
    for a in [-.325,0,.325]:lancet(a,.427*s,.25,.117,.54,scale(stone,.74),.016)
save("SBankEWSarc","matte",False)
# Silhouettes of the ruined bell towers, a broken procession beyond the walls.
block((0,0,-1),4,4,10,dusk)
for z in (2.9,8.9,9.24,13.41):
    block((0,0,z),4.36,4.36,.29,scale(stone,.64))
for s in (-1,1):
    for v in (-1,1):
        block((s*1.69,v*1.69,0),.77,.77,14,scale(stone,.53))
        tip((s*1.69,v*1.69,13.4),.62,4,stone,5)
    lancet(0,1.71*s,9.32,1.45,4.17,stone,.25)
    for k in range(2):lancet(0,s*2,1+4*k,.79,3.78,scale(stone,.75),.12)
lathe((0,0,13.6),[(0,3,.66),(.9,2.7,.92),(6,.8,1),(10,.08,1.2)],dusk,4,turn=pi/4)
lathe((0,0,10.4),[(0,1,.65),(.22,.95,1),(.55,.72,.81),(1.63,.58,.66),(1.88,.31,1)],gold,14)
save("EWBelfry","matte",False)
for s in (-1,1):
    for k in range(2):
        for a in (-.245,.245):
            path([(a,2.018*s,1.2+4*k),(a,2.018*s,3.9+4*k)],[.137,.114],scale(gold,.58))
save("EWWindows","glow")
# Basalt glass, iron pyrite outcrops and luminous obsidian seams.
def shard(p,r,h,a,c):
    lathe(p,[(-.54,r*.87,.46),(.12*h,r,1),(.71*h,.87*r,.58),(.95*h,r*.73,.81),
             (h,r*.64,1.4)],c,6,rough=.2,turn=a)
for k in range(4):
    x=(k-1.5)*.5
    shard((x,U(-.05,.05),0),.334,U(2.85,3.63),k,lerp(iron,basalt,U(.02,.81)))
    for s in (-1,1):shard((x,s*.188,0),.162,U(1.3,3.14),s*k,scale(basalt,U(.8,1.44)))
save("SBankEWDyke","matte",False)
for i in range(6):
    x=(i-2.5)*.32
    shard((x,0,0),.321,U(2.71,3.94),i,lerp(basalt,iron,U(0,1)))
    for s in (-1,1):shard((x,s*.192,0),.187,U(.76,2.61),i,scale(basalt,U(.68,1.21)))
save("SBankEWButte","matte",False)
for side in [-1,1]:
    for i in range(3):
        x=i*.65-.57
        path([(x+U(-.053,.053),side*.361,j*.34) for j in range(7)],
             [.018,.023,.024,.013,.012,.022,.002],(.54,.036,.002),4)
save("EWFissures","glow")
# A fire mountain on the northern horizon.
for j,(r,z,c) in enumerate([(26,-3,.13),(17,9,.22),(11,15,.28),(5.28,26,1)]):
    ring=[]
    for i in range(74):
        a=tau*i/74
        ring.append(dot(arc(a,r*(1+.113*cos(a*15)+U(-.043,.043)),z+U(-.7,.7)),scale((.436,.072,.016),c*U(.83,1))))
    if j:connect(prev,ring)
    prev=ring
save("EWVolcano","sky",False)
for i in range(17):
    a=tau*i/17
    path([arc(a+U(-.04,.04),r*1.142,z) for r,z in ((5.28,26),(7,23),(9,19),(11,15),(14,12),(17,9),(22,4))],
        [.27,.18,.17,.079,.163,.084,.03],(.62,.033,.003),5)
save("EWRivers","glow")
for k in range(2):
    for j in range(10):
        a=tau*j/10
        shard(arc(a,.367,0),U(.139,.164),U(.245,.77) if k else U(.3,.63),a,scale(basalt,U(.7,1.49)))
    shard((0,0,0),.342,1.06,0,basalt)
    for j in range(5):
        shard(arc(tau*j/5,.144,0),.203,U(.58,1),j,scale(iron,.87))
    save("SBankEWSpire"+str(k),"matte",False)
for i in range(6):
    path([arc(i+r*.16,r,h) for h,r in [(0,.53),(.31,.51),(.48,.42),(.68,.32),(.91,.28)]],[.01,.023,.012,.021,.006],fire,4)
save("EWEmbers","glow")
# The wood is a living barrier of thorn, split wood and moss. The wall is
# backed by a dense two-sided core so the player never mistakes holes for exits.
def sprig(p,a,length,c,pitch=0):
    d=arc(a,length,length*pitch);b=arc(a+pi*.5,length*.24)
    tip=p+d;axis=p+d*.47+Vector((0,0,.18*length))
    ids=[dot(v,scale(c,k)) for v,k in [(p,.5),(axis-b,.91),(axis,1.22),(axis+b,.78),(tip,1.07)]]
    for i,j,k in [(0,2,3),(0,1,2),(2,4,3),(2,1,4)]:
        faces.append((ids[i],ids[j],ids[k]))
def mossFrond(p,r,c):
    for k in range(6):
        a=tau*k/6+.29
        sprig(p,a,r*U(.33,1.04),scale(c,U(.62,1.42)),U(-.25,.86))
def canopy(p,r,c):
    for j in range(4):
        ring=[]
        for i in range(9):
            a=tau*i/9
            rr=[.13,.91,.75,.091][j]*r*U(.65,1.2)
            ring.append(dot(p+arc(a,rr,(-.47+j*.29+U(-.13,.13))*r),scale(c,(.26+j*.35)*U(.49,1.26))))
        if j:connect(prev,ring)
        else:faces.append(tuple(ring[::-1]))
        prev=ring
    faces.append(tuple(ring))
    for i in range(7):
        a=tau*i/7
        sprig(p+arc(a,.41*r,U(-.13,.18)*r),a,r*U(.29,.86),scale(c,U(.76,1.68)),U(-.32,.28))
for variant in range(3):
    block((0,0,-.1),2.03,.345,2.98,scale(bark,.47))
    for i in range(7):
        a=.88*i+variant*3.4
        col=lerp((.046,.032,.057),(.28,.126,.063),U(.07,1))
        for side in (-1,1):
            pp=[(.321*i-.94+.105*sin(a+j*.91),side*(.194+.033*cos(j+a)),j*.488-.13) for j in range(8)]
            path(pp,[.161,.145,.131,.142,.103,.137,.105,.012],col,5)
            if i%2==variant%2:
                path([pp[5],(.298*i-.87,.294*side,2.87),(.285*i-.83,.417*side,U(3.29,4.12))],
                     [.096,.102,.003],scale(col,1.43),5)
    for side in (-1,1):
        for k in range(3):
            path([(j*.25-1,.331*side,.439+k*.931+.24*sin(j*.71+variant+k)) for j in range(9)],.061,bark,4)
        for k in range(4):
            p=Vector((k*.49-.76,.302*side,U(.08,.55)))
            mossFrond(p,.39,lerp(moss,(.27,.49,.062),U(.3,.94)))
        for k in range(2+variant):
            a=k*1.49-1
            x=sin(a)*.686
            p=Vector((x,.226*side,U(2.69,3.27)))
            canopy(p,U(.454,.746),lerp(moss,(.36,.38,.051),U(.17,.85)))
            for j in range(3):
                length=U(.36,1.13)
                q=p+Vector((U(-.32,.32),.155*side,0))
                path([q,q+Vector((.023,.073*side,-length*.4)),q+Vector((.06,.12*side,-length))],
                    [.025,.046,.007],(.15,.244,.068),4)
    save("EWBriar"+str(variant),"matte",False)
for variant in range(3):
    if variant==2:state=rng.getstate()
    trunks=[]
    path([(0,0,-.45),(.04,0,.42),(-.05,-.02,1.1),(.03,.03,2.14),
        (-.15,.11,3.84),(.23,.14,4.82),(.23,.01,5.79)],
        [1.32,1.15,.91,.89,.63,.39,.06],bark,12)
    for i in range(21):
        a=tau*i/21
        phase=U(.12,.7)*(1 if variant else -1)
        ridges=[arc(a,U(1.37,1.65),-.04),arc(a,1.04,.52),arc(a+phase,.85,1.34),arc(a+phase*1.31,.752,2.29),arc(a+phase*2,.49,3.94)]
        tint=lerp((.073,.041,.034),(.297,.142,.063),U(.1,.98))
        radii=[.09,.245,.193,.181,.117]
        # Catmull-Rom cambium around the twisted root. Subdivide along
        # the grain before baking dye to avoid the old straight pipe look.
        thick=[]
        width=[]
        for j in range(4):
            a0,a1,a2,a3=ridges[max(0,j-1)],ridges[j],ridges[j+1],ridges[min(j+2,4)]
            for k in range(3):
                f=k/3
                q=a1+f*.5*((a2-a0)+f*(2*a0-5*a1+4*a2-a3+f*(3*(a1-a2)+a3-a0)))
                ridge=.011*sin(16.24*f+2.6*i+j)
                thick.append(q+arc(a,ridge))
                width.append(((1-f)*radii[j]+f*radii[j+1])*(1+.067*sin(j*3.6+i*1.94+f*1.97)))
        path(thick+[ridges[-1]],width+[radii[-1]],tint,7)
        path([p*1.144+Vector((0,0,-p.z*.144)) for p in ridges],[.01,.082,.042,.035,.006],
             moss if i%2==0 else scale(tint,1.35),5)
    trunks.append((0,len(verts)))
    if variant==2:
        # Ash at Briar Hollow. A lean lightning-split crown leaves the tall
        # Warden visible past the trunk without moving the obstacle footprint.
        for i in range(8):
            a=i*tau/8
            h=U(2.87,4.37)
            twig=arc(a+.32,1.29,h+1.31)
            path([arc(a,.31,h),arc(a,.87,h+.47),twig,arc(a-.1,1.36,h+1.82)],
                [.29,.22,.109,.034],scale(bark,U(.72,1.21)))
            path([twig,arc(a+.57,1.53,h+1.46),arc(a+.79,1.73,h+1.83)],
                [.102,.051,.006],scale(bark,.97))
        for i in range(19):
            z=1.02+i*.14
            a=i*.72
            lathe(arc(a,1.06-.136*z,z),[(0,.112,.31),(.083,.244,.62),(.122,.22,1),(.166,.079,.88)],
                (.47,.29,.114),8,(1.1,.83),.051,a)
        save("EWSplitAsh")
        rng.setstate(state)
        continue
    branches=[]
    for i in range(8):
        a=tau*i/8
        h=U(2.27,4.1)
        branch_begin=len(verts)
        stem=[arc(a,.38,h),arc(a+.2,1.23,h+.74),arc(a-.12,1.39,h+1.32),arc(a-.3,2.37,h+1.69),arc(a,3.12,h+U(2,2.6))]
        path(stem,[.39,.34,.26,.17,.024],scale(bark,U(.62,1.36)))
        twig=arc(a+.31,2.82,h+2.44)
        path([stem[2],arc(a+.34,2.1,h+1.55),twig],[.23,.144,.029],scale(bark,.93))
        trunks.append((branch_begin,len(verts)))
        for p in (stem[-1],twig,stem[3]):
            crown=(p,U(.75,1.61),lerp((.019,.125,.061),(.317,.354,.071),U(.05,.66)))
            oak_crown(*crown,variant*100+len(branches),dot,faces)
            for _ in range(136):rng.random() # preserve following branch locations
            branches.append(crown)
        if i%2==0:
            p=stem[3]
            for k in range(4):
                q=p+arc(a+k,.344)
                path([q,q+Vector((.11,.16,-.716)),q+Vector((-.03,.02,-U(.82,1.5)))],[.04,.036,.002],moss,5)
    save("EWYew"+str(variant))
    fronds(variant,branches,dot,faces)
    for k,crown in enumerate(branches):oak_spray(*crown,variant*100+k,dot,faces)
    save("EWDiadem"+str(variant))
for i in range(17):
    a=i*tau/17
    for j in range(4):
        p=arc(a+.051*j,1.289+U(-.15,.12),U(.025,.2))
        mossFrond(p,.493,lerp(moss,(.59,.282,.033),U(.14,.64)))
save("EWFerns","matte",False)
for i in range(18):
    a=i*tau/18
    p=arc(a,1.42,U(.16,.67))
    path([arc(a,1.24,0),p],[.045,.019],(.039,.053,.056))
    lathe(p,[(0,.142,.56),(.084,.123,.77),(.196,.015,.31)],lerp((.006,.28,.182),(.079,.043,.285),U(0,1)),7)
save("EWSpores","glow")
lathe((0,0,-.15),[(0,.52,.34),(.49,.48,.8),(.8,.43,1.2),(1.07,.393,1)],bark,9,rough=.19)
for i in range(8):canopy(arc(i,.288,.96),.22,moss)
save("EWStump")
# A portcullis with a bronze chain and a runic padlock on both faces.
for j in range(2):
    block(((j-.5)*.236,0,-.095),.076,.13,2.94,iron)
    tip(((j-.5)*.236,0,2.68),.149,.56,gold,5)
for z in (.37,1.383,2.49):
    block((0,0,z),.518,.216,.15,iron)
    for s in (-1,1):tip((0,s*.113,z+.018),.048,.11,gold,5)
save("EWGrille","metal",False)
for s in (-1,1):
    y=s*.137
    block((0,y,-.29),.61,.116,.54,gold,.086)
    path([(.194*cos(k*pi/12),y,.22+.26*sin(k*pi/12)) for k in range(13)],.046,gold)
    hoop((0,y*s*s,.0),.479,.054,gold,True,16)
    for t in (-1,1):path([(t*.27,y,0),(t*.53,y,.17),(t*.93,y,.42),(t*1.42,y,.67),(t*2.49,y,1.1)],.053,gold,5)
save("EWLock","metal")
for s in (-1,1):
    y=s*.208
    path([(0,y,-.16),(0,y,-.032)],[.068,.023],fire,6)
    tip((0,y,-.031),.088,.159,fire)
    hoop((0,y,0),.42,.017,fire,True,16)
save("EWKey","glow")
# Recessed glass and a gilded, asymmetrically faceted surround.
for r,t,c in [(1.82,.104,iron),(1.92,.062,gold),(2.1,.071,gold)]:hoop((0,0,0),r,t,c,True,64)
for i in range(24):
    a=tau*i/24
    p=Vector((cos(a),0,sin(a)))
    path([p*1.9,p*2.08,p*(2.54 if i%3==0 else 2.22)],[.126,.093,.012],gold)
lathe((0,0,-.17),[(-.25,.04,.19),(-.185,.11,.46)],iron)
save("EWMirror","metal")
for j in range(48):
    a=j*tau/48;b=(j+1)*tau/48
    faces.append((dot((0,-.17,0),(.077,.092,.13)),dot((cos(b)*1.86,0,sin(b)*1.86),dusk),dot((cos(a)*1.86,0,sin(a)*1.86),dusk)))
save("EWGlass","metal")
for i,c in enumerate([(.11,.27,1),(.81,.09,.74),(.061,.59,1),(.83,.29,.034),(.13,1,.54)]):
    points=[];rads=[];tints=[]
    for j in range(42):
        t=j/41;r=.04+1.727*t;a=tau*(i/5+t*1.39)
        points.append((r*cos(a),.06+.045*sin(13*t),r*sin(a)))
        rads.append(.017+.102*sin(pi*t));tints.append(lerp(ice,c,t**.4))
    path(points,rads,tints,5)
hoop((0,.068,0),1.776,.031,ice,True,64)
save("EWPortal","glow")
# The avalanche warnings and the fiery wake of thrown projectiles.
for k in range(2):
    lathe((0,0,-.58),[(0,.13,.6),(.22,.54,.33),(.62,.65,.93),(.97,.51,1.4),(1.15,.19,.55)],
          basalt,7,rough=.34,turn=k)
    save("EWBomb"+str(k),"matte",False)
for i in range(7):
    path([arc(i+.2*j,.61-.09*abs(j-2),j*.254-.49) for j in range(5)],.057,fire,4)
save("EWHot","glow")
for i in range(5):
    a=tau*i/5
    path([arc(a,.23,0),arc(a+.15,.3,.48),arc(a+.4,.14,1.31),arc(a+.29,.15,U(1.5,2.56))],
         [.34,.31,.136,.013],[ (1,.67,.047),fire,fire,(1,.042,.007)],6)
save("EWFlare","glow")
hoop((0,0,0),1,.035,fire,m=4)
for i in range(8):
    a=tau*i/8
    path([arc(a-.11,.83),arc(a,.68),arc(a+.11,.83)],.03,fire,4)
save("EWAlert","glow")
for name,color in [('EWCandle',(1,.423,.082)),('EWWisp',jade),('EWAsh',fire)]:
    tip((0,0,0),.061,.16,color,5)
    save(name,"glow")
lathe((0,0,-.11),[(0,.16,.6),(.1,.258,.98),(.41,.141,.73),(1.16,.078,.91),(1.39,.342,1.3),(1.52,.36,.8)],iron,8)
for j in range(8):
    a=tau*j/8
    path([arc(a,.12,1.12),arc(a,.31,1.29),arc(a,.38,1.74)],[.056,.07,.015],gold)
save("EWBrazier","metal")
# Fast occluded silhouettes, no decorative twigs on the far side of a room.
block((0,0,-.11),2.025,.49,3.08,bark)
for i in range(6):
    x=i*.312-.81
    path([(x,0,0),(x+.14,.11,1.24),(x-.11,-.12,2.71),(x+.11,0,U(3.16,3.82))],
         [.203,.248,.237,.014],scale(bark,U(.8,1.36)),4)
for j in range(3):canopy(Vector((j*.59-.61,0,3.15)),U(.46,.73),moss)
save("EWBriarFar","matte",False)
path([(0,0,-.16),(.1,.06,1.1),(-.09,.21,3.3),(0,.18,5.7)],[1.3,.83,.75,.26],bark,8)
for i in range(7):
    a=i*tau/7
    p=arc(a,U(1.76,2.68),U(4.39,6.02))
    path([arc(a,.3,2.81),arc(a,1.56,3.84),p],[.38,.27,.071],bark,4)
    oak_crown(p,U(1.21,1.75),lerp(moss,(.253,.298,.047),U(.07,.69)),240+i,dot,faces,True)
    for _ in range(136):rng.random()
oak_crown(Vector((0,0,5.92)),1.7,(.16,.234,.052),249,dot,faces,True)
for _ in range(136):rng.random()
save("EWYewFar")
# The moonwell is a knee-low, walkable spring. Flat stones form its bank.
for i in range(25):
    a=tau*i/25
    p=Vector((1.65*cos(a),2.88*sin(a),0))
    lathe(p,[(-.08,.29,.44),(.052,.27,.76),(.171,.236,1.12)],stone,6,rough=.24)
    if i%3==0:mossFrond(p,.55,moss)
for i in range(5):
    q=Vector((.685,.179*(i-2),1.71-.15*abs(i-2)))
    path([(.734,0,.03),(.717,.06,.64),(.592,.1,1.159),q],[.082,.104,.087,.019],bark)
    tip(q,.056,.234,gold)
path([(.715,.04,1.13),(.47,.073,.874),(.294,.092,.829)],[.18,.079,.088],gold)
save("EWSpring")
lathe((0,0,0),[(.013,1,.49),(.041,1,.94)],(.059,.309,.367),48,stretch=(1.69,2.88))
save("EWTide","ice")
path([(.289,.09,.82),(.273,.09,.44),(.24,.092,.07)],[.038,.031,.044],(.061,.345,.289))
save("EWStream","glow")
hoop((0,0,0),1,.019,(.066,.199,.144),False,33,4)
save("EWRipple","glow")
# Amber sulfur and witchglass identify opposite flanks of Pyre at speed.
for name,tint in [("EWAmber",(.638,.162,.019)),("EWWitch",(.182,.023,.643))]:
    for j in range(7):
        a=tau*j/7
        path([arc(a,.08,0),arc(a,.185,.32),arc(a,.347,U(.48,1.39))],[.118,.137,.006],
            [scale(tint,.07),scale(tint,.49),tint],5)
    save(name,"glow",False)
# Bell Court and the northern choir. Open tracery lets the skyline through.
for side in (-1,1):
    x=side*3.62
    block((x,0,-.41),1.05,1.72,11.34,stone)
    block((x,0,10.82),1.26,1.83,.27,stone)
    tip((x,0,10.92),.58,3.19,iron)
    block((side*5.25,0,-.42),.71,1.13,6.06,stone)
    path([(side*5.25,0,5.31),(x,0,8.41)],.46,stone)
    path([(x,0,10.68),(0,0,13.8)],.327,stone)
hoop((0,0,9.45),2.6,.185,stone,True,32)
hoop((0,0,9.45),2.37,.053,gold,True,32)
hoop((0,0,9.45),.47,.087,gold,True,32)
petals=[]
for i in range(8):
    a=i*tau/8
    petal=[Vector((sin(a+d)*r,0,9.45+cos(a+d)*r)) for d,r in
        [(0,.47),(-.26,1.3),(-.19,1.91),(0,2.29),(.19,1.91),(.26,1.3)]]
    path(petal,.071,stone,5,True)
    petals.append(petal)
save("EWChoir")
for i,petal in enumerate(petals):
    mid=sum(petal,Vector((0,0,0)))/6
    for j in range(6):
        pigment=[(.003,.093,.324),(.37,.021,.008),(.042,.009,.318),(.31,.108,.013)]
        tint=scale(pigment[i%4],.52+((i*31+j*7)%6)*.097)
        faces.append(tuple(dot(q,tint) for q in (petal[j],petal[j-1],mid)))
save("EWRose","glow")
lathe((0,0,0),[(-1.71,.82,.67),(-1.62,.84,.98),(-1.55,.79,1.18),
    (-1.44,.688,.59),(-.61,.51,.83),(-.47,.446,.92),(-.33,.24,1),(-.08,.118,.73)],gold,22)
hoop((0,0,-1.34),.661,.038,iron,False,24)
tip((0,0,-1.98),.182,.64,iron)
save("EWBell","metal")
for side in (-1,1):block((side*1.24,0,0),.27,.36,2.67,iron)
block((0,0,2.56),3,.37,.26,iron)
save("EWYoke")
bank.save()
root=Path(__file__).resolve().parents[2]
for name in ("abbey-floor","forest-schist","forest-floor","tree-bark"):
    shutil.copyfile(root/"Web/Art"/(name+".jpg"),root/"Astra/Content/AstraData"/(name+".jpg"))


# The room layouts do not change with the viewpoint. Author a cheaper twin
# of repeated masonry, trees and ironwork, with the same material, pivot and
# shadow policy as the original. Existing FBatch switches with hysteresis.
def export_distances():
    import bpy,struct
    ratios={
        "SBankEWArcade":.2368,"SBankEWPier":.3219,"SBankEWSarc":.2886,
        "EWBelfry":.3132,"EWBrazier":.3393,
        "SBankEWDyke":.2697,"SBankEWButte":.2697,
        "SBankEWSpire0":.36,"SBankEWSpire1":.3132,
        "EWBriar0":.2784,"EWBriar1":.32,"EWBriar2":.2784,
        "EWYew0":.29,"EWYew1":.29,
        "EWGrille":.2368,"EWLock":.3393,"EWKey":.51,"EWMirror":.3626,
    }

    def islands(mesh):
        # Verify each original disconnected carved part survives. A blind
        # polycount target alone can delete a small finial or a thin bar.
        sets=list(range(len(mesh.vertices)))
        def parent(i):
            while i!=sets[i]:
                sets[i]=sets[sets[i]]
                i=sets[i]
            return i
        for a,b in [e.vertices[:] for e in mesh.edges]:
            sets[parent(a)]=parent(b)
        used=set(v for poly in mesh.polygons for v in poly.vertices)
        return len({parent(v) for v in used})

    # Sampling only outer bounds misses a collapsed internal molding.
    # Probe both meshes in local metres and require both the broad (95%)
    # surface and worst sampled deviation to remain inside tolerance.
    limits={
        "SBankEWArcade":(.031,.046),"SBankEWPier":(.017,.025),
        "SBankEWSarc":(.017,.025),"EWBelfry":(.078,.113),
        "EWBrazier":(.032,.056),"SBankEWDyke":(.043,.061),
        "SBankEWButte":(.045,.085),"SBankEWSpire1":(.032,.052),
        "EWGrille":(.018,.022),"EWLock":(.022,.032),"EWMirror":(.017,.026),
    }
    def within_tolerance(src,test,tolerance):
        from mathutils.bvhtree import BVHTree
        def distances(a,b):
            tree=BVHTree.FromPolygons([v.co for v in b.vertices],[tuple(f.vertices) for f in b.polygons])
            points=[v.co for v in a.vertices]+[f.center for f in a.polygons]
            return np.asarray([tree.find_nearest(v)[3] for v in points])
        for d in (distances(src,test),distances(test,src)):
            if d.max()>tolerance[1] or np.percentile(d,95)>tolerance[0]:return False
        return True

    original=bank.items
    bank.items={}
    for name,ratio in ratios.items():
        obj=bpy.data.objects[name]
        count=islands(obj.data)
        src=np.array([tuple(v.co) for v in obj.data.vertices])
        size=np.ptp(src,axis=0)
        obj.data.calc_loop_triangles()
        before=len(obj.data.loop_triangles)
        mod=obj.modifiers.new('Far silhouette','DECIMATE')
        mod.use_collapse_triangulate=True
        if name in ("SBankEWPier","SBankEWSarc","SBankEWArcade"):
            # Preserve the heraldic inlay across the distance switch. The
            # cheaper model can give up fluting before its engraved face.
            level=3.19 if name=="SBankEWArcade" else .96
            group=obj.vertex_groups.new(name="Relief")
            group.add([v.index for v in obj.data.vertices if v.co.z<level],1,'REPLACE')
            mod.vertex_group=group.name
            mod.vertex_group_factor=45
        else:group=None
        while ratio<1.:
            mod.ratio=ratio
            bpy.context.view_layer.update()
            reduced=obj.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
            pos=np.array([tuple(v.co) for v in reduced.vertices])
            delta=np.maximum(abs(pos.min(axis=0)-src.min(axis=0)),abs(pos.max(axis=0)-src.max(axis=0)))
            if islands(reduced)==count and (delta < size*.033+.008).all():
                if name not in limits or within_tolerance(obj.data,reduced,limits[name]):break
            ratio+=.035
        else:raise RuntimeError("Unsafe distance mesh: "+name)
        reduced.calc_loop_triangles()
        indices=[tuple(t.vertices) for t in reduced.loop_triangles]
        paint=[tuple(v.color) for v in reduced.color_attributes['Color'].data]
        kind=struct.unpack_from('<I',original[name],4)[0]
        finish=('matte','metal','glow','sky','ice')[kind] if kind<5 else 'matte'
        assert 0<len(indices)<before
        smooth=obj.data.polygons[0].use_smooth
        bank.add(name,pos.tolist(),indices,paint,finish,smooth)
        print(name,before,'->',len(indices),'parts',count)
        obj.modifiers.remove(mod)
        if group:obj.vertex_groups.remove(group)
    with (root/'Astra/Content/AstraData/survival.lod').open('wb') as f:
        f.write(struct.pack('<II',0x41535431,len(bank.items)))
        for blob in bank.items.values():f.write(blob)
    bank.items=original
export_distances()
