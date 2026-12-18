"""Daybreak's frozen skull and Eclipse's torn reliquary, in axial spell space.

Keep each sculpture one section. A single instance follows the head pose.
The mouth, eyes, forearms and attack all animate separately in VigilSchools.
"""
from math import cos, sin, tau, atan2, hypot


def flute(gem, path, n=5):
    # Each row is a closed, slightly keeled oval in the transverse plane.
    # Sweep from tail to tip (+Z), allowing the wide axis to twist.
    def vertex(angle,j):
        x,y,z,a,width,depth,paint=path[j]
        w=width*cos(angle)
        d=depth*sin(angle)
        shade=.71+.26*sin(angle)+.12*cos(2*angle)
        return ((x+w*cos(a)-d*sin(a),y+w*sin(a)+d*cos(a),z),
                tuple(c*shade for c in paint))
    gem.surface(n,len(path)-1,vertex)


def shroud(gem):
    # The same pose appears on smaller faces and edge-on sword fragments.
    # Keep the upper third clear of the tracking eyes and horn roots.
    orchid=(.69,.22,.97)
    night=(.015,.005,.047)
    amethyst=(.18,.042,.31)
    pewter=(.55,.38,.69)
    for i,(x,y,z) in enumerate(gem.verts):
        a=atan2(y,x)
        s=(.68+.24*max(0,1-abs(z-.2)*2.2))*(.91+.09*cos(8*a+z))
        gem.verts[i]=(x*s,y*s,z)
        rim=.5+.5*cos(a*8-2*z)
        gem.paint[i]=tuple(c+rim**6*.4*k for c,k in zip(night,amethyst))

    # Nine open slashes between the cloth strips let the background through.
    for j in range(9):
        a=j*tau/9
        def fold(t,r,z,w,d,col):
            b=a+.35*sin(t*3.9)+.26*t
            return (r*cos(b),r*sin(b),z,b,w,d,col)
        flute(gem,[
            fold(1,.83+.31*sin(4*a),-1.07+.14*cos(3*a),.009,.008,orchid),
            fold(.79,.76+.17*cos(3*a),-.78,.055,.093,amethyst),
            fold(.6,.77,-.53,.093,.19,night),
            fold(.31,.92,-.18,.14,.27,amethyst),
            fold(.19,.97,.09,.138,.30,night),
            fold(0,.8,.26,.096,.18,pewter)])
        # Swept pauldrons. A pearl seam catches light along the folded edge.
        flute(gem,[
            fold(.07,.76,-.16,.033,.013,orchid),
            fold(.02,.93,.113,.163,.25,amethyst),
            fold(0,.956,.242,.152,.30,night),
            fold(0,1.04,.306,.096,.27,pewter),
            fold(0,1.14,.447+.067*cos(a*3),.009,.007,amethyst)])
        for k in range(2):
            z=-.135-.185*k
            r=.95-.045*k
            # Flattened kite on the overlapping ribs of the cuirass.
            b=a+.31+.13*k
            gem.kite((r*cos(b),r*sin(b),z),(0,0,-.143),
                     (-.26*sin(b),.26*cos(b),0),(.088*cos(b),.088*sin(b),0),
                     orchid if k==0 else amethyst)


def dragon(gem):
    # Blender X maps to Unreal local Y, the up axis of this sloping head.
    # Tuck the side walls in immediately behind the two animated eye gems.
    silver=(.69,.94,1.)
    blue=(.043,.30,.67)
    abyss=(.009,.028,.15)
    crystal=(.14,.77,.93)
    for i,(x,y,z) in enumerate(gem.verts):
        a=atan2(y,x)
        brow=.5+.5*cos(a*10-3*z)
        gem.verts[i]=(x*(.96 if x>0 else .75),
                      y*(.89-.34*max(0,1-abs(z-.36)*3)),z)
        gem.paint[i]=tuple(c+v*(.18+.62*brow**4) for c,v in zip(abyss,blue))

    # The swept crown is deliberately asymmetric in length from root to side.
    # Negative gaps between the spines make a readable silhouette from behind.
    for j in range(-4,5):
        a=.397*j
        def scale(r,z,w,d,col):
            return (r*cos(a),r*sin(a),z,a,w,d,col)
        tip=1.48+.15*cos(j*1.87)
        flute(gem,[
            scale(tip,-1.32+.117*abs(j),.007,.01,silver),
            scale(1.19,-.91+.08*abs(j),.12,.122,crystal),
            scale(1.02,-.56,.196,.189,blue),
            scale(.89,-.375,.203,.23,silver),
            scale(.72,.046,.12,.163,abyss),
            scale(.62,.32,.01,.01,blue)],6)
        flute(gem,[
            scale(1.16,-1.08,.007,.009,crystal),
            scale(.90,-.89,.063,.106,blue),
            scale(.76,-.73,.093,.165,silver),
            scale(.45,-.49,.036,.072,abyss)],5)

    for s in (-1,1):
        # Chiselled ridge over the orbital cavity, split cheek below.
        flute(gem,[
            (.47,s*1.19,-.51,0,.01,.01,crystal),
            (.64,s*.89,-.15,0,.176,.17,blue),
            (.66,s*.64,.25,0,.109,.244,silver),
            (.58,s*.51,.48,0,.084,.162,crystal),
            (.43,s*.37,.93,0,.009,.011,blue)],7)
        for j in range(3):
            flute(gem,[
                (-.35-j*.14,s*(1.19-j*.08),-.91+j*.31,0,.009,.009,silver),
                (-.24-j*.14,s*.89,-.46+j*.31,0,.14,.12,blue),
                (-.16-j*.14,s*.78,-.26+j*.31,0,.16,.147,crystal),
                (-.15-j*.14,s*.51,.24+j*.31,0,.032,.021,abyss)],5)
    # Inlaid arrow of ice along the bridge of the nose.
    flute(gem,[(1.14,0,-.48,0,.02,.02,silver),
               (1.02,0,-.09,0,.184,.26,blue),
               (.94,0,.35,0,.15,.31,silver),
               (.79,0,.62,0,.106,.18,crystal),
               (.56,0,1.14,0,.018,.021,blue)],7)


def add(name,gem):
    if name=='LSpirit':
        shroud(gem)
    elif name=='LFrostHelm':
        dragon(gem)
