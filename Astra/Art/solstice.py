"""The observatory on the rim of the clouds, and its counterpart deep in
the reliquary. All measurements are metres. Blender + Unreal share +Z up.
"""
from pathlib import Path
from math import sin,cos,pi,tau,exp
from random import Random
import sys
from mathutils import Vector
sys.path.insert(0,str(Path(__file__).resolve().parent))
from meshbank import Bank
from reliquary_landscape import Mesh,tone,mix

bank=Bank('solstice')
rng=Random(2425)
u=rng.uniform
stone=(.17,.26,.46)
ice=(.76,.88,.98)
silver=(.49,.56,.66)
gold=(.735,.451,.178)
brass=(.424,.252,.099)
patina=(.093,.157,.203)
glow=(.128,.62,.86)
m=Mesh()
def send(name,material='matte',smooth=True):
    global m
    obj=bank.add('SL'+name,m.v,m.f,m.c,material,smooth)
    print(name,len(obj.data.loop_triangles))
    m=Mesh()
    return obj

# Frost-heaved shelves. A leaning seam runs through adjacent strata, but
# slab edges never align vertically all the way from the base to the cap.
for variant in range(2):
    for j in range(9):
        hero=j<4
        x=(j%4-1.5)*1.43+u(-.34,.34)
        y=(.392 if hero else -.82)+u(-.4,.4)
        width=u(.98,1.68) if hero else u(.67,1.16)
        depth=u(.76,1.12)
        size=(1.91+1.26*(1-abs(x)/3)) if hero else .74
        h=size*u(.64,1.21)
        spin=u(-.34,.37)
        shear=u(-.38,-.12) if variant else u(.25,.48)
        lean=u(-.23,.19)
        previous=None
        jitter=[u(.83,1.14) for _ in range(10)]
        for k,(t,r) in enumerate([(-.42,1.1),(.157,1.),(.43,.93),(.47,.83),(.5,.88),(.859,.76),(.96,.689),(1,.36),(1.026,.11)]):
            loop=[]
            for i in range(10):
                a=spin+tau*i/10
                radius=r*jitter[i]*u(.91,1.08)
                dx=width*radius*cos(a);dy=depth*radius*sin(a)
                z=t*h+dx*.304+dy*lean+u(-.051,.051)
                c=mix(tone(stone,u(.74,1.11)),ice,max(0,min(1,(t-.84)*8.1)))
                loop.append(m.point((x+dx+t*h*shear,y+dy+t*lean,z),c))
                if previous is not None:m.f.append((previous[i],previous[(i+1)%10],loop[0]+(i+1)%10,loop[-1]))
            if previous is None:m.f.append(tuple(reversed(loop)))
            previous=loop
        m.f.append(tuple(previous))
    send('Shelf'+str(variant)).location=(8*variant-4,1,0)

# The north pillar supports a broken meridian. Sight through its empty
# center to the horizon; do not put a luminous disk behind the speakers.
m.turn((0,0,0),[(-.4,1.098,.63),(.24,1.126,1),(.34,.95,1),(.52,.93,.72),
       (2.03,.56,1),(2.18,.79,.94),(2.42,.811,1),(2.48,.724,1)],stone,12)
for s in (-1,1):
    for j in range(7):
        angle=(.619 if s>0 else .56)*j/7
        # Solid, chiseled blocks, broken on the windward side.
        p=lambda f:(s*2.72*sin(angle+f),0,4.85-2.72*cos(angle+f))
        m.line(p(-.004),p(.084),.305,tone(stone,u(.63,1)),.282,8)
    m.line((0,0,.4),(s*1.939,0,2.271),.26,stone,.114)
send('Meridian').location=(0,6,0)

# Inlay and crown. In Blender the plate faces -Y and the rolling dial lies
# in X/Z, so in the engine the front faces the players on UE -X.
def rim(radius,start,span,r,tint,depth=0,n=44):
    m.grid(n,6,lambda k,j:(((radius+r*cos(j*tau))*cos(start+span*k), depth+r*sin(j*tau),
                          (radius+r*cos(j*tau))*sin(start+span*k)),tone(tint,.73+.27*cos(tau*j))))

def on(a,r,y=0):return (r*cos(a),y,r*sin(a))
for sign in (-1,1):
    begin=-pi*.5 if sign>0 else pi*.896
    span=.786*pi if sign>0 else .61*pi
    for d,r,c in [(2.82,.038,gold),(2.745,.077,patina),(2.655,.023,brass)]:
        rim(d,begin,span,r,c)
    for j in range(27):
        a=begin+span*j/26
        d=2.443 if j%5==0 else 2.55
        m.line(on(a,d),on(a,2.682),.016,brass,.026,5)
        if j%5==0:
            m.line(on(a,2.805),on(a,3.074),.068,gold,.003,5)
            m.orb(on(a,d,.009),(.065,.065,.065),gold,6,3)
send('Crown','metal').location=(0,6,4.85)
for r,w,t in [(1.27,.036,gold),(1.2,.064,patina),(.92,.018,brass)]:
    rim(r,0,tau,w,t)
for j in range(24):
    a=tau*j/24
    m.line(on(a,1.18),on(a,1.047 if j%3 else .94),.021,brass,.013,4)
    if j%3==0:
        m.line(on(a,1.28),on(a,1.55),.061,gold,.003,5)
        m.orb(on(a,.92),(.067,.066,.067),gold,6,3)
dial=send('Dial','metal')
dial.location=(0,6,4.85)
for j in range(8):
    a=tau*j/8
    m.orb(on(a,1.23,-.071),(.043,.052,.045),glow,6,3)
dots=send('Dots','glow')
dots.location=(0,6,4.85)
for ob in [dial,dots]:
    for frame,yaw in [(1,0),(721,tau)]:
        ob.rotation_euler[1]=yaw
        ob.keyframe_insert('rotation_euler',frame=frame)

# The same astronomical instrument appears as a wall sconce in the
# Lantern Gallery. Its metalwork catches a pool of light from a votive.
m.box((0,0,0),(.32,.265,4.97),patina)
for r,w,c in [(1.876,.04,brass),(1.82,.082,patina),(1.731,.02,gold),(1.28,.041,gold)]:
    rim(r,0,tau,w,c,-.195)
for j in range(12):
    a=tau*j/12
    for sign in (-1,1):
        m.line(on(a+.19*sign,1.745,-.208),on(a,1.28,-.208),.023,brass,.035,4)
        m.line(on(a+.121*sign,.474,-.208),on(a,1.27 if j%3==0 else .92,-.208),.061,gold,.012,5)
    m.orb(on(a,1.818,-.276),(.073,.082,.077),gold,6,3)
m.turn((0,-.39,-2.68),[(.03,.33,.61),(.11,.48,1),(.21,.38,.77),(.51,.63,1)],brass,14)
send('Tablet','metal').location=(-8,0,3)
for i in range(12):
    a=tau*i/12
    m.orb(on(a,1.58,-.212),(.054,.055,.049),(.931,.55,.206),6,3)
m.line((0,-.23,-.71),(0,-.23,0),.019,(.77,.31,.115),.256,6)
m.line((0,-.23,0),(0,-.23,.71),.256,(.92,.54,.176),.019,6)
send('Sparks','glow').location=(-8,0,3)

bank.save()
