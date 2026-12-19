"""Painted ridges beyond the three survival maps and foliage for near trees.

Uses the caller's mesh sink so that all skyline geometry stays in one far
batch. Keep ambient variation separate from the random sequence for play space.
"""
from math import sin,cos,tau,pi,exp
from random import Random
from mathutils import Vector

def ray(a,r,h=0): return Vector((r*cos(a),r*sin(a),h))
def tint(c,n): return tuple(v*n for v in c)
def mix(c,d,f): return tuple(v+(w-v)*max(0,min(f,1)) for v,w in zip(c,d))

def massif(index,cloud,dot,faces):
    """Fold distant sky colour into high snow, iron crags or the tree line."""
    shadows,light,summit=[
        ((.011,.023,.068),(.123,.204,.327),(.457,.642,.847)),
        ((.033,.010,.035),(.349,.053,.019),(.805,.171,.045)),
        ((.008,.038,.042),(.053,.143,.156),(.12,.27,.204))
    ][index]
    for layer in range(3):
        segments=368
        belt=[]
        for i in range(segments):
            a=tau*i/segments
            def facet(f):
                return cloud(cos(a)*f,sin(a)*f,2.3*layer+1.27*index)
            depth=151-34*layer+6*facet(7.4)
            rift=.5*abs(facet(3.4))+.34*abs(facet(8.6))+.14*abs(facet(31))+.069*abs(facet(86))
            lift=[.325,.395,.282][index]-.069*layer
            if index==1:
                # Do not put a near ridge across the smoking cone.
                lift*=1-.71*max(0,cos(a+.327))**27
            if index==0:
                lift*=1-.41*max(0,cos(a+.386))**24
            belt.append((a,depth,lift*depth*(.37+1.66*rift),facet(13),facet(35)))
        previous=[]
        for j in range(7):
            row=[]
            for i,(a,r,h,vein,variation) in enumerate(belt):
                t=j/6
                edge=sin(t*pi)
                q=ray(a+.019*edge*vein,r-14*(1-t)+edge*3*variation,-10*(1-t)+t*h)
                facing=(belt[i-1][2]-belt[(i+1)%segments][2])*.12
                side=max(0,min(1,.52+facing*.52+vein*.46))
                level=(.33+.61*t)*(.23+side*.52+variation*.18)
                mist=.51-.215*layer+.18*(1-t)
                col=mix(shadows,light,level+mist*.65)
                crust=max(0,t-.805+.16*variation)
                if index==0:col=mix(col,summit,side*crust*1.96)
                elif index==1:col=mix(col,summit,crust*(.5+.65*vein))
                else:col=mix(col,summit,crust*side*.81)
                row.append(dot(q,col))
            if previous:
                for k in range(segments):faces.append((previous[k],previous[k-1],row[k-1],row[k]))
            previous=row

def fronds(variant,branches,dot,faces):
    rng=Random(73561+303*variant)
    u=rng.uniform
    for n,(p,r,c) in enumerate(branches):
        cold=mix((.019,.112,.06),(.064,.258,.113),u(.1,.93))
        warm=mix((.163,.364,.039),(.632,.471,.031),u(.03,.8))
        # Drooping willow tips. Edge-on leaf planes have a folded keel.
        for j in range(9):
            a=(j+u(-.21,.21))*tau/9
            d=u(.68,.96)*r
            root=p+ray(a,.49*r,u(-.18,.028)*r)
            twig=p+ray(a,d,u(-.37,.05)*r)
            low=twig+ray(a,u(.08,.33)*r,-u(.19,.54)*r)
            drape=(j+3*n)%7==1
            if drape:low.z-=u(.26,.67)
            lateral=ray(a+pi*.5,.017)
            # A fine bronze stem catches moonlight through the leaf sprays.
            wood=(.162,.088,.047)
            last=None
            for origin,width in [(root,1),(twig,.54),(low,.13)]:
                i=dot(origin+lateral*width,wood)
                k=dot(origin-lateral*width,tint(wood,.62))
                if last:faces.append((last[0],last[1],k,i))
                last=(i,k)
            for k in range(7 if drape else 4):
                f=k/(7 if drape else 4)
                q=twig.lerp(low,f)
                az=a+(-1)**k*u(.31,1.64)
                length=u(.22,.47)*r*(1-f*.42)
                length=min(.55,length)
                v=ray(az,length,-length*u(.05,.95))
                wing=ray(az+pi*.5,length*u(.17,.31),length*.086)
                center=q+.51*v
                leaf=mix(cold,c,.24)
                leaf=mix(leaf,warm,u(.06,.84) if drape else u(0,.22))
                leaf=tint(leaf,u(.63,1.24)*(1-.18*f))
                ids=[dot(at,tint(leaf,b)) for at,b in (
                    (q,.42),(center-wing,1.04),(center+Vector((0,0,length*.11)),1.31),
                    (center+wing,.66),(q+v+Vector((0,0,-length*.24)),1.37))]
                for x,y,z in ((0,1,2),(0,2,3),(2,1,4),(2,4,3)):
                    faces.append((ids[x],ids[y],ids[z]))
