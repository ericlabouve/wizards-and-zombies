"""Sculpt the five cascades beyond Mount Pyre's edge and bake the controls
for the crust, heated vents and directional paths. Run through Blender."""
from pathlib import Path
from math import sin,cos,tau
from random import Random
import sys
import numpy as np
sys.path.insert(0,str(Path(__file__).resolve().parent))
from meshbank import root,Bank
from pyre_fields import bake
from pyre_vista import bake as vista
bake(root.parent/'.web-build'/'Pyre')
vista(root.parent/'.web-build'/'Pyre')

bank=Bank('pyre')
rng=Random(9041)
v,f,uv=[],[],[]
def point(x,y,z,u,t):
    uv.append((u,t));v.append((x,y,z))
    return len(v)-1

def save(name,hot):
    tone=(1,.148,.019) if hot else (.103,.074,.079)
    colors=[tone for i in v]
    dye=(4,np.asarray(uv),colors) if hot else None
    m=bank.add(name,v,f,colors,'glow' if hot else 'matte',hot,portrait=dye)
    print(name,len(m.data.loop_triangles))
    v.clear();f.clear();uv.clear()

# Orient each curtain into its own bed. The pegs extend to the bedrock.
hanging=[(-15,-36,3.8,12,False),(17,-36,2.9,14,False),(.4,-36,2.1,9,False),
         (-36,-6,2.8,11,True),(-36,26,1.6,6,True)]
for x,z,width,height,west in hanging:
    for i in range(-4,5):
        slide=width*i*.295
        tall=height*(1.03-.025*abs(i)+.091*sin(i*5+x))
        radius=.298*width
        a=rng.random()*tau
        base=i in (-2,2)
        rings=[]
        for j,(t,r) in enumerate([(-.04,1.16),(.63,1.01),(.95,.92),(1,.76)]):
            ring=[]
            for k in range(6):
                theta=a+tau*k/6
                u=slide+radius*r*cos(theta)
                w=-.26*width+radius*r*sin(theta)+(.171*width if abs(i)>2 else -.17*width)
                h=tall*t+(.34*cos(theta) if j>1 else 0)
                ring.append(point(x+(w if west else u),-z-(u if west else w),h,0,0))
            if j:
                for k in range(6):f.append((rings[-1][k-1],rings[-1][k],ring[k],ring[k-1]))
            rings.append(ring)
        f.append(tuple(ring[::-1]))
save("EWPipes",False)
for x,z,width,height,west in hanging:
    for j in range(17):
        t=j/16
        for i in range(13):
            a=i/12
            across=(a-.5)*width*(.77+.18*t+.48*(1-t)**8)
            w=.57+1.37*(1-t)**8+.14*cos(3*a+t*7+x)+.21*sin(t*6)-.68*t
            h=t*height*(1+.029*sin(8*a))-.03
            n=point(x+(w if west else across),-z-(across if west else w),h,a,t)
            if j and i:f.append((n-14,n-1,n,n-13))
save("EWCascade",True)
for i in range(80):
    a=tau*i/80;x=cos(a);y=sin(a)
    point(4.98*x,4.98*y,0,.5+.5*x,.5+.5*y)
f.append(tuple(range(80)))
save("EWBoil",True)
bank.save()
