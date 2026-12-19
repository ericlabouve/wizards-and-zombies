"""Starling duel wardrobe, in metres. Elbow to wrist is 33 cm.

The gripped hand is rigged to the pipe. Its stem, not the dancer's shoulder,
drives each curled finger. Fists share the same pigments and wrist taper.
"""
from math import cos, sin, pi, tau
from mathutils import Vector as V
from reliquary_landscape import Mesh, tone, mix

# Match the native roster and its tailored glove measurements. Aster is last.
cast=(
    ('Star',(.058,.067,.21),(.16,.84,1.),(.83,.52,.361),.845,.80),
    ('Coal',(.18,.032,.015),(1.,.31,.04),(.49,.245,.162),1.,1.),
    ('Thorn',(.023,.15,.094),(.09,1.,.41),(.531,.32,.163),.88,.83),
    ('Veil',(.106,.025,.18),(.63,.22,1.),(.51,.26,.175),.985,.961),
    ('Rival',(.125,.052,.168),(.51,.2,1.),(.416,.247,.154),1.,1.))
gold=(.72,.395,.124)
ivory=(.78,.638,.47)


def sleeve(i):
    name,dye,stone,skin,span,depth=cast[i]
    metal=mix(gold,(.664,.746,.855),(.3,0.,.09,.82)[i])
    silk=mix(dye,stone,.179)
    m=Mesh()
    # Soft diagonal plaits, each ridge travelling part of a turn between
    # the elbow and the braid where the sleeve gathers.
    profile=((-0.048,.041,.37),(-.024,.081,.57),(-.004,.099,.87),
        (.024,.103,1.2),(.045,.095,.69),(.056,.101,1.03),(.092,.092,.96),
        (.124,.088,1.16),(.134,.084,.76),(.151,.09,1.18),(.178,.078,.97),
        (.192,.073,.81),(.214,.068,.49),(.229,.065,.73))
    def tuck(u,v):
        j=round(v*(len(profile)-1))
        z,d,f=profile[j]
        a=u*tau; w=sin(v*pi)**.84
        fold=cos(10*a+6*v+1.2*cos(3*a))+sin(7*a-7*v)*.54
        r=(d+.009*w*fold)*(span*.75+.25)
        offset=w*(.008*cos(2*a+7*v)+.004*sin(4*a-11*v))
        c=silk if j in (2,9) else dye
        return (r*cos(a),r*sin(a),z+offset),tone(c,f*(.95+.36*w*fold))
    m.grid(40,len(profile)-1,tuck)
    r=.071*span
    # Rigid vamp with turned seams, pale linen, underside piping.
    m.turn((0,0,0),[(.183,r*.86,.54),(.193,r*1.113,.68),(.205,r*1.03,1.06),(.24,r*.938,.82),
                     (.26,r*.883,1),(.28,r*.835,.81),(.302,r*.793,.72)],mix(dye,silk,.41),24)
    m.turn((0,0,0),[(.266,r*.755,.52),(.289,r*.864,.92),(.296,r*.843,.79),(.312,r*.89,1.07),
                     (.318,r*.876,.89),(.318,r*.648,.37),(.293,r*.741,.21)],ivory,24)
    for z,scale,l in ((.192,1.128,1),(.201,1.08,.56),(.271,.875,.67),(.28,.849,1),(.309,.89,.46)):
        m.hoop((0,0,z),r*scale,.0047*l,metal,20)
    def knot(a,z,lift=0):
        d=(1.078-.28*((z-.194)/.099))*r+.0017+lift
        return d*cos(a),d*sin(a),z
    def embroider(a,curve,c=metal,w=.0022):
        points=[knot(a+u,v) for u,v in curve]
        for p,q in zip(points,points[1:]):m.line(p,q,w,c,n=4)
    # Constellation stars, overlapping fire scales, upright leaves and
    # crescent moon. The patterns run around the whole wrist so the viewer
    # sees them when each jab rotates palm-down.
    for j in range(5):
        a=j*tau/5
        if i==0:
            embroider(a,[(cos(k*pi/4)*(.432 if k%2==0 else .13),.236+sin(k*pi/4)*(.033 if k%2==0 else .009)) for k in range(9)])
        elif i==1:
            for z in (.211,.23,.249):
                embroider(a,[(-.55,z),(-.19,z+.006),(0,z+.02),(.19,z+.006),(.55,z)])
        elif i==2:
            embroider(a,[(-.31,.207),(-.04,.211),(.221,.227),(.316,.26),(.24,.268),(-.2,.249),(-.31,.207)])
            embroider(a,[(-.34,.205),(-.1,.224),(.231,.26)],silk,.0031)
        else:
            for start,d in ((0,.463),(.129,.317)):
                embroider(a,[(start+d*cos(t),.237+.03*sin(t)) for t in [1.19+4*j/8 for j in range(9)]])
        x,y,z=knot(a,.236,.002)
        m.orb((x,y,z),(.006,.006,.011),stone,6,4)
    m.save(name+'Cuff')


def grip(i):
    name,dye,stone,skin,span,depth=cast[i]
    m=Mesh()
    # In the lip frame, bowl centre is +.22 forward and stem runs along
    # +X with a drop of 23 mm per 10 cm. Dexter and sinister grips mirror.
    side=-1 if i==4 else 1
    w=.024*span
    def point(x,y,z):
        return V((side*y,.122+x,z-.026-.232*x))
    def arc(points,n=10):
        rings=[]
        for j,(p,d,r) in enumerate(points):
            tangent=(points[min(j+1,len(points)-1)][0]-points[max(0,j-1)][0]).normalized()
            # Parallel transport avoids creases on the inside finger joints.
            axis=V((0,1,0)) if not j else axis
            axis=(axis-tangent*tangent.dot(axis)).normalized()
            rings.append((p,axis*d,tangent.cross(axis)*d,tone(skin,r)))
        m.rings(rings,n)
    # Wrist overlaps sleeve by 3 cm. Palm tapers into the knuckles.
    rings=[]
    for z,cx,y,d,b,f in ((-.122,-.009,.05,.038,.026,.67),(-.085,0,.045,.041,.028,.78),
                (-.054,0,.038,.049,.027,.95),(-.026,0,.033,.051,.021,1),(-.004,.002,.03,.043,.011,.87)):
        rings.append((point(cx,y,z),V((0,d*span,0)),V((-b*depth,0,0)),tone(skin,f)))
    m.rings(rings,16)
    for j in range(4):
        x=(1.5-j)*w
        h=(.92,1,.96,.8)[j]
        d=w*(.512,.538,.511,.452)[j]
        path=((.041,-.036,.75,.92),(.035,-.012,.96,1),(.028,.011,1.02,1.11),
              (.015,.025,.94,.89),(-.007,.028,.95,1.02),(-.024,.018,.88,.9),
              (-.026,.001,.79,.87),(-.023,-.005,.48,.75))
        arc([(point(x,y,z*h),d*r,f)for y,z,r,f in path])
        # Raised nail plaque, with a shorter and rounder tip for the men.
        # Keep the distal joint visible around the pipe.
        plaque=point(x,-.026-d*.72,.006)
        if i in (1,3,4):
            m.orb(plaque,(.002,d*.66,.007),mix(skin,ivory,.38),8,4)
        else:
            m.box(plaque,(.002,d*1.34,.015),mix(skin,ivory,.47))
        if j==2:
            m.line(point(x,.032,-.004),point(x,.025,.014),d*1.11,gold,d*1.16,12)
            m.orb(point(x,.041,.012),(.004,.006,.006),stone,7,4)
    # Thumb under the bowl-side of the stem and across the index finger.
    arc([(point(x*span,y,z),d*span,f) for x,y,z,d,f in (
         (.024,.028,-.069,.023,.72),(.044,.009,-.051,.022,.94),(.051,-.012,-.024,.018,1.04),
         (.048,-.022,-.009,.017,.91),(.042,-.027,.004,.014,.93),(.036,-.03,.007,.007,.78))])
    m.save(name+'Grip')


def cuffs():
    for i in range(5):
        if i<4:sleeve(i)
        grip(i)
