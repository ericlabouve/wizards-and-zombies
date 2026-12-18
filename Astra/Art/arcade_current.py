"""Reflected current in the Inverted Sea. The path runs in both directions.

Match the Pearl Arcade circuit in Tools/verify-orrery-escape.cpp. Floor paint
and existing filament strips share this curve. No extra triangles or lights.
"""
from bisect import bisect_right
from math import cos, sin, hypot, pi

# Metres in simulation X,Z. Blender north is positive Y.
ROUTE=((0,9),(0,0),(1,-9),(0,-16),(2,-19),(7,-19),(8,-14),(8,-5),
       (9,0),(17,0),(19,3),(19,8),(14,11),(8,11),(3,9))


def corners():
    # Round off each corner without overshooting a turn at a narrow inlet.
    def shoulder(a,b):
        dx,dy=b[0]-a[0],a[1]-b[1]
        t=min(.4,1.54/hypot(dx,dy))
        return a[0]+t*dx,-a[1]+t*dy
    for i,p in enumerate(ROUTE):
        x,y=shoulder(p,ROUTE[i-1])
        X,Y=shoulder(p,ROUTE[(i+1)%len(ROUTE)])
        for j in range(6):
            u=j/5
            yield ((1-u)**2*x+2*u*(1-u)*p[0]+u*u*X,
                   (1-u)**2*y-2*u*(1-u)*p[1]+u*u*Y)


def course():
    knots=list(corners())
    lengths=[0.]
    edges=[]
    for (x,y),(X,Y) in zip(knots,knots[1:]+knots[:1]):
        d=hypot(X-x,Y-y)
        lengths.append(lengths[-1]+d)
        edges.append((x,y,(X-x)/d,(Y-y)/d,d))
    return lengths,edges


LENGTHS,EDGES=course()


def depth(x,y):
    # Clipped distance for the shallow stain in the seabed paint.
    nearest=1.6**2
    for X,Y,dx,dy,length in EDGES:
        a,b=x-X,y-Y
        t=a*dx+b*dy
        if t<0:d=a*a+b*b
        elif t>length:d=(a-dx*length)**2+(b-dy*length)**2
        else:d=(a*dy-b*dx)**2
        if d<nearest:nearest=d
    return nearest**.5


def point(d):
    d%=LENGTHS[-1]
    i=bisect_right(LENGTHS,d)-1
    x,y,dx,dy,_=EDGES[i]
    t=d-LENGTHS[i]
    return x+t*dx,y+t*dy


def lace(i,u,angle):
    # 63 main strokes and 62 tributaries. Short pearly fans interrupt the
    # blue streaks in pairs, like a line of shell fragments washed ashore.
    side=1 if i%2 else -1
    k=i//2
    shell=k%7==3
    center=(k+.3)*LENGTHS[-1]/63
    if shell:
        # A partly unfurled spiral, rather than pointed ends. Keep the
        # opening staggered so the pair reads as shells on the current.
        turn=u*1.37*pi-.74*pi
        radius=.38-.22*u
        d=center+.12*side+radius*sin(turn)
        drift=.43+radius*cos(turn)
        width=.104+.022*sin(pi*u)
        palette=('497790','ffedcc' if round(11*u)%2 else 'abc9d8','41617a')
    else:
        reach=(1.53+.28*cos(k*3.22+side))*(1 if side<0 else .74)
        d=center+.16*side*sin(1.4*k)+(u-.5)*reach
        drift=.43+.12*sin(1.66*d)+.11*cos(3.4*u+angle)
        width=.071 if side<0 else .048
        palette=('0e3951','72dffe' if side<0 else '51aacd','225a76')
    x,y=point(d)
    x0,y0=point(d-.22)
    x1,y1=point(d+.22)
    mag=hypot(x1-x0,y1-y0)
    dx,dy=(x1-x0)/mag,(y1-y0)/mag
    X,Y=x-side*dy*drift,y+side*dx*drift
    if shell:
        tx=1.37*pi*radius*cos(turn)-.22*sin(turn)
        ty=side*(-1.37*pi*radius*sin(turn)-.22*cos(turn))
        mag=hypot(tx,ty)
        dx,dy=(dx*tx-dy*ty)/mag,(dy*tx+dx*ty)/mag
    return X,Y,dx,dy,width,palette
