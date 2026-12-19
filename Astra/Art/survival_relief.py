"""Close range plates, bark ribs and epiphytes for the Blender boss masters.
Work in browser rest coordinates, so every attachment stays in joint space.
"""
from math import sin,cos,pi,tau
from random import Random
from mathutils import Vector as V

class Relief:
    def __init__(self):
        self.verts=[];self.tri=[];self.cols=[]
    def vert(self,pt,c,k=1):
        self.verts.append(tuple(pt));self.cols.append(tuple(x*k for x in c))
        return len(self.verts)-1
    def barb(self,base,direction,side,width,length,rise,color):
        # Layered ridge with a turned-under, darker rim, not a flat decal.
        at=V(base);out=V(side).normalized()
        lead=V(direction);lead=(lead-out.dot(lead)*out).normalized()
        right=lead.cross(out)
        upper=self.vert(at+rise*out+lead*.31*length,color,1.54)
        lower=self.vert(at+rise*.48*out-lead*.53*length,color,.82)
        mid=self.vert(at-.47*rise*out,color,.39)
        ring=[]
        for x,y,z,b in [(0,-.89,-.2,.59),(.66,-.74,-.05,.81),(1,-.3,-.08,.94),(.91,.18,.11,.85),
                        (0,1,.31,1.23),(-.91,.18,.11,.64),(-1,-.3,-.08,.78),(-.66,-.74,-.05,.7)]:
            ring.append(self.vert(at+lead*length*y+right*width*x+out*rise*z,color,b))
        for j,v in enumerate(ring):
            w=ring[(j+1)%8]
            self.tri.extend([(v,w,lower if j in (0,1,6,7) else upper),(w,v,mid)])
        self.tri.extend([(lower,ring[2],upper),(ring[6],lower,upper)])
    def tube(self,pts,radii,col,sides=6):
        frames=[]
        pts=[V(x) for x in pts]
        for i,p in enumerate(pts):
            axis=(pts[min(i+1,len(pts)-1)]-pts[max(0,i-1)]).normalized()
            if not i:a=axis.orthogonal().normalized()
            a=(a-axis.dot(a)*axis).normalized()
            b=axis.cross(a)
            frame=[]
            for k in range(sides):
                theta=k*tau/sides
                edge=(a*cos(theta)+b*sin(theta))*radii[i]
                frame.append(self.vert(p+edge,col,(.91+.18*cos(theta))*(.66+.59*i/(len(pts)-1))))
            if i:
                last=frames[-1]
                for k in range(sides):
                    j=(k+1)%sides
                    self.tri.extend([(last[k],last[j],frame[k]),(last[j],frame[j],frame[k])])
            frames.append(frame)
    def shelf(self,at,facing,r,c):
        # Concentric pigment bands on a small fan of bracket fungus.
        up=V((0,1,0));front=V(facing).normalized();right=up.cross(front)
        prev=None
        for w,z,k in [(.01,-.31,.59),(.85,-.12,.61),(1,.02,1.85),(.89,.09,1.32),(.81,.12,.76),(.60,.23,1.13),(.47,.28,.54),(.01,.34,.26)]:
            loop=[]
            for j in range(10):
                t=(j/9-.5)*3.08
                length=w*(1+.063*cos(6*t)+.04*sin(3*t))
                p=V(at)+r*(front*cos(t)*length+right*sin(t)*length+up*(z+.04*cos(5*t)))
                loop.append(self.vert(p,c,k))
                if j and prev:self.tri.extend([(prev[j-1],prev[j],loop[j]),(prev[j-1],loop[j],loop[j-1])])
            prev=loop

def armature(dragon,theme):
    sets={}
    def bone(i):
        if i not in sets:sets[i]=Relief()
        return sets[i]
    rnd=Random(1108+theme)
    if dragon:
        hide=[(.087,.217,.336),(.29,.055,.016),(.057,.188,.089),(.017,.223,.63)][theme]
        vein=[(.31,.56,.72),(.81,.231,.031),(.19,.52,.23),(.14,.84,1.)][theme]
        bronze=[(.69,.44,.169),(.53,.338,.117),(.42,.364,.116),(.42,.493,.97)][theme]
        # Staggered scutes follow the ellipse at each cross-section. At flex
        # boundaries keep tips free to overlap as throat and hips articulate.
        body=[(-1.48,1.86,.61,.55),(-1.19,1.91,.72,.66),(-.83,1.90,.70,.70),(-.39,1.98,.76,.80),
              (-.04,2.04,.77,.85),(.22,2.10,.67,.77),(.41,2.16,.50,.60)]
        for ring in range(14):
            z=-1.42+.128*ring
            for (z0,y0,r0,h0),(z1,y1,r1,h1) in zip(body,body[1:]):
                if z0<=z<=z1:
                    f=(z-z0)/(z1-z0)
                    y=y0+(y1-y0)*f;r=r0+(r1-r0)*f;h=h0+(h1-h0)*f
                    slope=((y1-y0)+(h1-h0))/(z1-z0)
                    break
            for j in range(17):
                t=(j+.5*(ring%2))*pi/16
                n=(cos(t),sin(t),-slope*sin(t))
                base=V((r*cos(t),y+h*sin(t),z))
                c=vein if j in (4,12) and ring%3==0 else bronze if j in (7,9) else hide
                bone(0).barb(base,(.12*cos(t),0,-1),n,.084,.11,.045,c)
        for s in [-1,1]:
            first=8 if s<0 else 14
            for front in [False,True]:
                limb=bone(first+(2 if front else 4))
                for j in range(6):
                    u=j/5
                    x,y,z=(.586+.142*u,2.07-.59*u,.266-.242*u) if front else (.613+.213*u,1.877-.523*u,-1.136+.126*u)
                    radius=.24-.073*u if front else .294+.05*sin(u*pi)-.059*u
                    for k in range(-3,4):
                        a=(k+(j%2)*.42)*.456
                        out=V((s*cos(a),.16,sin(a)))
                        at=V((s*x,y,z))+radius*out
                        limb.barb(at,(0,-1,-.25),out,.079 if front else .091,.113,.043,bronze if k==1 and j<2 else hide)
            for j,(z,y,r) in enumerate([(.53,2.32,.428),(.65,2.46,.387),(.77,2.64,.349),(.89,2.80,.302),(1.01,2.92,.285),(1.13,2.99,.285)]):
                for k in range(-2,4):
                    t=k*.35+.16*(j%2)
                    out=V((s*cos(t),sin(t),-sin(t)*.91))
                    at=V((s*r*cos(t),y+r*sin(t),z))
                    bone(1 if j<3 else 2).barb(at,(0,-.71,-1),out,.07,.106,.042,vein if k==0 else hide)
            head=bone(3)
            # Paired cheek guards, gold brows and tapering nasal scutes.
            for j in range(6):
                z=1.56+.105*j
                for k in range(2):
                    x=[.392,.378,.338,.288,.257,.233][j]-.012*k
                    head.barb((s*x,3.086-.053*k,z),(-.15*s,-.33,-1),(s,-.39,-.1),.037,.078,.024,bronze if not k else hide)
            for j in range(5):
                x=.21+j*.045
                head.barb((s*x,3.342-.032*j,1.76-j*.065),(.28*s,.08,-1),
                          (.58*s,.94,.3),.07,.14,.054,vein if not j%2 else hide)
            for j in range(3):
                x=.226+j*.031
                head.tube([(s*x,3.26,1.59),(s*(x+.11),3.399+j*.03,1.38),(s*(x+.19),3.439+j*.04,1.1-j*.145)],
                          [.071,.055,.001],bronze if j==1 else hide)
            # Long, arc-shaped crests identify the element in silhouette.
            if theme==3:
                # The storm guardian carries a trident of translucent-looking
                # swept crests. Their bases spring directly from the brow.
                for j in range(3):
                    horn=[(s*.27,3.26-j*.071,1.61-j*.072),(s*(.52+j*.087),3.57-j*.071,1.48-j*.097),
                          (s*(.56+j*.171),3.71-j*.11,1.24-j*.116),(s*(.80+j*.159),4.11-j*.141,.82-j*.19)]
                    head.tube(horn,[.102,.094,.068,.002],vein if j%2 else bronze,7)
                for j in range(5):
                    t=j/4
                    head.barb((s*(.12+.197*t),3.382-.047*t,1.65-.207*t),(.25*s,1.,-.14),
                              (.6*s,.29,1.),.083,.192+.092*t,.069,vein)
            elif theme==0:
                head.tube([(s*.29,3.32,1.58),(s*.44,3.56,1.53),(s*.59,3.72,1.4),(s*.68,3.93,1.38),(s*.62,4.008,1.51)],
                          [.085,.064,.055,.033,.002],bronze,9)
            elif theme==1:
                for j in range(3):
                    head.tube([(s*.26,3.19,1.59-j*.14),(s*(.56+j*.108),3.36,1.31-j*.13),
                              (s*(.76+j*.114),3.37+j*.12,1.19-j*.13)], [.098,.06,.002],hide,7)
            else:
                for j in range(4):
                    head.barb((s*(.405+.041*j),3.433+j*.064,1.12-j*.12),(.86*s,1,-.6),(0,.29,1),
                              .072,.227,.031,vein)
            # Ringed elbow sockets and layered scales protect the wing bone.
            for j in range(13):
                u=j/12
                knuckles=[V((s*x,y,z)) for x,y,z in [(.43,2.38,-.06),(.84,2.60,-.05),(1.36,2.91,-.14),
                          (1.71,3.07,-.28),(2.05,3.45,-.14),(2.49,3.82,.04)]]
                k=min(4,int(u*5))
                pt=knuckles[k].lerp(knuckles[k+1],u*5-k)
                for k in range(2):
                    n=V((.24*s,.47 if not k else -.21,.79))
                    bone(first).barb(pt+n*(.145-.071*u),(s,.74,-.07),n,.103,.162,.05,bronze if j in (1,10) else hide)
        return sets
    wood=[(.19,.074,.028),(.136,.081,.036),(.151,.051,.043),(.086,.033,.045)][theme]
    gold=[(.433,.203,.072),(.344,.239,.112),(.438,.173,.082),(.286,.073,.026)][theme]
    fungus=[(.65,.287,.032),(.248,.547,.248),(.706,.15,.227),(.711,.095,.021)][theme]
    moss=[(.234,.398,.054),(.066,.353,.108),(.327,.138,.272),(.397,.062,.063)][theme]
    trunk=bone(1)
    # Helical ribs, lichen colonies and a hollow knot on the rear of the trunk.
    for j in range(27):
        pts=[]
        for y,r,depth in [(1.57,.56,.44),(1.94,.49,.49),(2.21,.50,.51),(2.6,.646,.53),(2.91,.69,.492),(3.28,.369,.32)]:
            t=j*tau/27+.17*sin(6*y+j*.51)
            pts.append((cos(t)*r,y,sin(t)*depth-.056))
        trunk.tube(pts,[.014,.054,.051,.071,.052,.009],gold if j%5==0 else wood,5)
    for i in range(5):
        r=.077+.041*i
        trunk.tube([(.96*r*cos(j*tau/18),2.7+1.42*r*sin(j*tau/18),-.602-.022*sin(j*tau/18)-r*.29) for j in range(19)],
                   [.027]*19,gold if i%2 else wood,5)
    for side in [-1,1]:
        for j in range(6):
            p=V((side*(.28+.022*j),2.37+j*.128,-.501+.036*sin(6*j)))
            if j%2==0:trunk.shelf(p,(side*.74,0,-.86),.151+rnd.random()*.095,fungus)
            for n in range(5):
                m=V((side*.68,.35,-.93))
                trunk.barb(p+V((rnd.uniform(-.076,.076),rnd.uniform(-.044,.044),-.03)),
                           (rnd.uniform(-.5,.5),1,.34),m,.055,.134,.04,moss)
        shoulder=bone(5 if side<0 else 9)
        for j in range(11):
            a=j*tau/11
            point=V((side*.847+.326*cos(a),3+.071*cos(3*a),.311*sin(a)))
            shoulder.barb(point,(side*.38,-1,0),(cos(a),.33,sin(a)),.105,.26,.091,wood if j%3 else gold)
            for k in range(3):
                shoulder.barb(point+V((0,k*.064,0)),(side*rnd.uniform(.1,.8),1,.28),
                              (cos(a),.32,sin(a)),.067,.146,.033,moss)
        for j in range(3):
            shoulder.shelf((side*(1.14-.037*j),2.96-j*.124,-.121),(.7*side,0,-.51),.15-j*.016,fungus)
        face=bone(2)
        for j in range(7):
            x=.23+.026*j
            face.barb((side*x,3.526+.035*j,.532-.032*j),(.28*side,-1,-.46),(side,.29,.72),.053,.104,.034,wood if j%3 else gold)
        elbow=bone(6 if side<0 else 10)
        for j in range(7):
            angle=j*tau/7
            elbow.tube([(side*1.081+.16*cos(angle),2.079,-.06+.16*sin(angle)),
                        (side*1.181+.29*cos(angle+.31),1.87,.075+.29*sin(angle+.31)),
                        (side*1.162+.211*cos(angle+.43),1.62,.214+.189*sin(angle+.43)),
                        (side*1.154+.11*cos(angle+.59),1.31,.32+.145*sin(angle+.59))],
                       [.003,.044,.038,.003],gold if j%2 else wood,5)
    return sets
