"""Blender authoring for Aster's airborne thunderheads. Run with --background --python.
The cell stays inside one gameplay radius. A low shelf, rising towers and
smaller rolling lobes form one readable mass lit from within by ionized rain.
"""
from pathlib import Path
from math import sin, cos, tau, pi, exp
from random import Random
from mathutils import Vector, noise
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
from meshbank import Bank

bank=Bank('stormcell')
rng=Random(3956)
sun=Vector((-.35,-.44,.84)).normalized()
def mix(a,b,x):
    t=max(0,min(x,1))
    return tuple(k+(v-k)*t for k,v in zip(a,b))

def thunderhead(name,parts):
    points=[];faces=[];colors=[]
    for center,axes,n in parts:
        offset=Vector(center)
        rings=[]
        seed=Vector((rng.uniform(0,17),rng.uniform(-8,0),rng.uniform(-1,3)))
        for lat in range(n//2+1):
            ring=[]
            v=2*pi*(lat/n-.25)
            for lon in range(n):
                u=tau*lon/n
                d=Vector((sin(u)*cos(v),-cos(u)*cos(v),sin(v)))
                g=seed+d*1.1
                fold=noise.noise(g)+.36*noise.noise(2.8*g)+.14*noise.noise(6*g)
                q=offset+Vector(tuple(a*b for a,b in zip(d,axes)))*(1+.21*fold)
                if q.length>1:q.normalize()
                ring.append(len(points))
                points.append(tuple(q))
                # A dark purple occlusion band separates the mint upper edge
                # from the yellow-green electrical discharge on the underside.
                light=max(0,d.dot(sun))
                lit=mix((.009,.006,.031),(.031,.136,.135),.46+q.z*.82+.23*fold)
                lit=mix(lit,(.31,.71,.48),light**3*.8)
                lit=mix(lit,(.59,.98,.08),exp(-((q.z+.32)*5.6)**2)*(.36+.5*fold+.18*d.x))
                lit=mix(lit,(.065,.47,.28),max(0,-d.z)**4*.8)
                colors.append(lit)
            if rings:
                last=rings[-1]
                for k in range(n):faces.append((last[k-1],last[k],ring[k],ring[k-1]))
            rings.append(ring)
    bank.add(name,points,faces,colors,'sky',True)

base=[((0,0,-.19),(.93,.82,.4),24),((-.18,0,.24),(.57,.60,.64),20),
      ((.19,-.05,.35),(.41,.5,.56),16),((.51,-.12,.12),(.39,.41,.49),16)]
for i in range(11):
    a=tau*i/11
    w=rng.uniform(.27,.39)
    base.append(((.62*sin(a),.52*cos(a),rng.uniform(-.23,.18)),(w,w,w*1.1),12))
thunderhead('TempestShelf',base)
thunderhead('TempestRoll',[((-.14,0,0),(.66,.73,.68),14),((.34,-.13,.06),(.57,.48,.61),14)])
bank.save()
