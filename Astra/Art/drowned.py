"""Salt encrusted armour and tidal relics. Coordinates in rig-local metres."""
from math import tau,pi,cos,sin,exp
from random import Random
from mathutils import Vector as V

iron=(.095,.113,.123)
deep=(.017,.026,.046)
rust=(.193,.077,.037)
brass=(.53,.277,.095)
tarnish=(.16,.29,.215)
bone=(.54,.451,.328)
kelp=(.132,.156,.053)
cloth=(.038,.047,.072)
aqua=(.12,1,.78)

def shade(c,k):
    return tuple(min(1,max(0,x*k)) for x in c)

def work(m):
    v,t,a=m
    def vertex(p,c):
        v.append(tuple(p))
        a.append(c)
        return len(v)-1
    def grid(rows,cols,f,c,loop=True,flip=False):
        last=None
        for j in range(rows+1):
            w=j/rows
            row=[]
            for i in range(cols+int(not loop)):
                u=i/cols
                row.append(vertex(f(u,w),c(u,w) if callable(c) else c))
            if last:
                for i in range(int(not loop),len(row)):
                    q=(last[i-1],last[i],row[i],row[i-1])
                    t.append(q[::-1] if flip else q)
            last=row
    def pipe(f,r,c,n=12,steps=4):
        # Carry each ring's normal forward along the path, including bends.
        up=V((0,1,0))
        def span(u,w):
            nonlocal up
            if u==0:
                h=(V(f(w+.001))-V(f(w-.001))).normalized()
                if abs(up.dot(h))>.96:up=V((1,0,0)) if abs(h.x)<.75 else V((0,0,1))
                up=(up-h*up.dot(h)).normalized()
                span.across=h.cross(up)
            return V(f(w))+(r(w) if callable(r) else r)*(cos(u*tau)*up+sin(u*tau)*span.across)
        grid(n,steps,span,lambda u,w:shade(c,.8+.2*cos(u*tau)))
    def stud(p,r,c):
        x,y,z=p
        q=[vertex((x+r*cos(i*pi/2),y+r*sin(i*pi/2),z),shade(c,.78 if i%2 else 1)) for i in range(4)]
        for s in (-1,1):
            apex=vertex((x,y,z+s*r),shade(c,1.35 if s>0 else .51))
            for j in range(4):t.append((q[(j-s)%4],q[j],apex))
    def strand(p,h,wide,seed):
        # Torn blades of bladderwrack, with sun bleached margins.
        x,y,z=p
        grid(6,2,lambda u,w:(x+wide*(u-.5)*(1.08-w*w)+.018*sin(seed+w*9),
                              y+.02*cos(w*7+seed)+u*(1-u)*.031,z-h*w),
             lambda u,w:shade(kelp if u else brass,(.48+u*.6)*(1-.51*w)),False)
    return grid,pipe,stud,strand

def rig(m,model,j,portrait):
    grid,pipe,stud,strand=work(m)
    brute=model==6
    side=1 if j in (2,3,7) else -1
    rand=Random(42*model+j)
    if j==0:
        # Suppress the warm atlas bounce beneath the colder iron and oilcloth.
        for i,(_,_,z) in enumerate(m[0][:len(portrait[2])]):
            dye=(.51,.51,.56) if z<.14 else (.73,.72,.78)
            m[2][i]=tuple(x*y for x,y in zip(m[2][i],dye))
            portrait[2][i]*=dye
        width=.309 if brute else .194
        low=.105 if brute else .066
        def belt(u,w):
            t=u*tau
            return (width*cos(t),(.267 if brute else .175)*sin(t)+.029,low+w*.066+.015*cos(t+.8))
        grid(1,24,belt,lambda u,w:shade(rust,.5+.35*w))
        for w in (0,1):pipe(lambda u:belt(u,w),.006,brass,17,3)
        for i in range(18):stud(belt((i+.5)/18,.5),.011,brass)
        # Torn two-sided apron over the original fluttering cloth panels.
        W=.217 if brute else .105
        H=.48 if brute else .31
        for s in ((-1,1) if brute else (1,)):
            def apron(u,w):
                x=2*u-1
                fringe=.16*sin(32*u)**2+.092*cos(9*u)
                y=(.28 if brute else .18)+(.135 if brute else .12)*w+.011*sin(5*pi*u+w)-x*x*.028
                z=low-H*w*(1-fringe*w**6)
                return x*W*(.78+.22*w)+.027*sin(4*w),s*y+.032,z
            grid(5 if brute else 4,19 if brute else 12,apron,lambda u,w:shade(cloth if brute else (.10,.038,.023),.78+.34*sin(u*28)+rand.random()*.49),False,s<0)
            for x in (.07,.93):
                pipe(lambda w:apron(x,w),.006,brass,8,3)
            if brute:
                def eclipse(u,r=.145):
                    x,y,z=apron(.5+r*cos(u*tau),.43+.13*sin(u*tau))
                    return x,y+s*.013,z
                pipe(eclipse,.006,brass,24)
                for i in range(12):
                    x,y,z=eclipse(i/12)
                    pipe(lambda w:(x+w*.032*cos(i*tau/12),y,z-w*.032*sin(i*tau/12)),lambda w:.008*(1.04-w),brass,1)
        if brute:
            for s in (-1,1):
                for i in range(3):
                    strand((s*(.20+.034*i),.26-.03*i,.15),rand.uniform(.21,.39),.031,rand.uniform(0,6))
            # Close-fitting cuirass. The scaled brute gets a stronger,
            # broken diagonal rope harness than the ordinary drowned.
            def jerkin(u,w):
                t=u*tau
                swell=sin(w*pi*.93)
                return (.298+.062*swell-.030*w**6)*cos(t),(.252+.078*swell+.004*w**5)*sin(t)+.059,.167+w*(.529+.029*cos(t))
            grid(6,22,jerkin,lambda u,w:shade(cloth,.49+.8*rand.random()))
            for j in (0,.12,.41,.70,.94,1):
                pipe(lambda u:jerkin(u,j),.011,rust,22)
            for s in (-1,1):
                def strap(t):
                    x,y,z=jerkin((.25 if s>0 else .75)+s*(t-.5)*(-.25),1-t)
                    return x,y+s*.011,z
                pipe(strap,.037,rust,16,7)
                for i in range(12):
                    x,y,z=strap((i+.5)/12)
                    stud((x,y+.04*s,z),.014,brass)
                for i in range(6):
                    x,y,z=jerkin(.25+s*(.14+.017*i),.91)
                    strand((x,y+.02,z),rand.uniform(.17,.35),.046,i)
        else:
            # Ribbed lacing of the flayed front, and the sloping harness.
            for s in (-1,1):
                pipe(lambda t:(s*(.033+.093*t),.14+.068*t-.038*t**6,.27+.31*t),.009,rust,10)
                for i in range(3):
                    stud((s*(.038+.024*i),.163+.026*i,.307+.067*i),.012,brass)
            for i in range(3):
                pipe(lambda t:(.17*(t-.5),.17+.021*i+.016*sin(t*pi),.313+.064*i-.028*sin(pi*t)),.006,bone,7)
    elif j==1:
        if brute:return
        for s in (-1,1):
            for i in range(5):
                strand((s*(.083-.004*i),.095-.029*i,.185),.18+rand.random()*.105,.024,i*2.1)
    elif j in (2,4):
        # Curved shoulder lames enclose the spherical joint through its swing.
        R=.145 if brute else .098
        for k in range(3 if brute else 2):
            def plate(u,w):
                t=tau*u
                size=(R*(.98+.025*k))*(1-.86*w*w if k==0 else 1-.38*w)
                x=side*(.037*k+.018*(1-w))+size*cos(t)
                return x,size*.97*sin(t),.014-.070*k+w*(R if k==0 else .11)-.042*side*cos(t)*(1-w)
            grid(3,10,plate,lambda u,w:shade(iron if k%2==0 else rust,(.67+.53*w)*rand.uniform(.64,1.3)))
            pipe(lambda u:plate(u,0),.007 if brute else .005,brass,10,3)
            for i in range(5): stud(plate(i/5,.20),.012 if brute else .009,brass)
        for i in range(4 if brute else 2):
            strand((side*(R+.01),-.059+i*.041,0),rand.uniform(.17,.29),.039,rand.uniform(0,3))
        if brute:
            for i in range(12):
                p=plate(rand.random(),rand.uniform(.2,.7))
                stud(p,rand.uniform(.009,.018),bone if i%3 else tarnish)
    elif j in (3,5,7,9):
        arm=j in (3,5)
        if arm:
            path=(.22,.075) if brute else (.18,.107)
            radius=(.102,.057) if brute else (.079,.035)
        else:
            path=(.32,.086) if brute else (.28,.028)
            radius=(.162,.112) if brute else (.078,.054)
        def wrap(u,w):
            t=tau*u
            r=(1-w)*radius[0]+w*radius[1]
            return (side*path[1]*w+r*cos(t),r*sin(t),.012-path[0]*w+.009*sin(t+w*4))
        grid(2,9,wrap,lambda u,w:shade(rust if arm else iron,.81+.29*cos(tau*u+3*w)))
        pipe(lambda t:wrap(t*2,t*.9+.05),.011 if brute else .007,kelp if brute else brass,20,3)
        pipe(lambda t:wrap(t,1),.011 if brute else .008,brass,9,3)
        if brute:
            for i in range(5):
                stud(wrap(.084*i,.75),.013,bone)

def bell(shell,light):
    """Cast bronze bell with a green-lit slit. The complete optical insert
    belongs to AToll so the existing native wind-up animates it as one."""
    grid,pipe,stud,strand=work(shell)
    glow,_,_,_=work(light)
    rand=Random(11)
    def wall(u,z,extra=0):
        r=.22-.16*z+.052*exp(-10*z)-.112*max(0,z/.441)**6+extra
        return r*cos(u*tau),.056+r*sin(u*tau),z
    def wear(u,w):
        c=rand.choice([iron,iron,iron,rust,tarnish])
        return shade(c,rand.uniform(.25,.99))
    grid(19,44,lambda u,w:wall(u,.515*w-.074),wear)
    # Distinct relief above the dome and below the tidal slit.
    for z,r in [(-.064,.016),(-.039,.006),(.061,.012),(.179,.013),(.285,.006),(.329,.012),(.39,.013)]:
        pipe(lambda u:wall(u,z),r,brass,36,6)
    for i in range(24):
        u=i/24
        for z in (-.014,.218,.306):
            stud(wall(u,z,.005),.012 if z!=.218 else .008,brass)
        if i%3==0:
            pipe(lambda w:wall(u,.2+.18*w),.006,iron,9)
        if i%2==0:
            pipe(lambda w:wall(u+.018*sin(pi*w),.234+.05*w,.003),.004,brass,7)
    # Recessed grill shields the head mesh, even when viewed from below.
    grid(3,20,lambda u,w:wall(.115+.27*u,.059+.121*w,.009),deep,False)
    for i in range(13):
        u=.128+i*.244/12
        pipe(lambda w:wall(u,.062+.114*w,.018),.007 if i%3 else .011,iron,3,5)
    # Thin tapered bars emerge through the grate as the toll charges.
    # Account for uniform scale around the head pivot during the warning.
    for i in range(12):
        a=.138+i*.244/12
        glow(4,4,lambda u,w:wall(a+(u-.5)*.007*sin(pi*w+.01),.075+.081*w,.012),
             lambda u,w:shade(aqua,.2+.8*sin(pi*w)),False)
    def link(p,slope,r,turn):
        tangent=V(slope).normalized()
        up=V((0,1,0)).cross(tangent).normalized()
        cross=tangent.cross(up)
        d=up*cos(turn)+cross*sin(turn)
        pipe(lambda u:V(p)+r*(tangent*1.7*cos(u*tau)+d*sin(u*tau)),r*.28,iron,11)
    pipe(lambda t:(.064*cos(t*tau),.056,.493+.072*sin(t*tau)),.016,brass,22,7)
    for s in (-1,1):
        for j in range(9):
            w=j/8
            p=(s*(.017+.297*w**.81),.067+.064*w,.565-.667*w**1.33)
            link(p,(s*(1.1-.74*w),.08,-.36-1.16*w),.032,(j%2)*1.52+.3)
        for j in range(17):
            u=(.05+rand.random()*.094)*s+.25
            z=rand.uniform(-.061,.047)
            p=wall(u,z,.008)
            r=rand.uniform(.009,.026)
            stud(p,r,bone if j%2 else tarnish)
            if j%5==1: strand(p,.17*rand.uniform(.4,1.2),.024,j)
    for j in range(4):
        link((0,.408,-.073-.048*j),(0,0,1),.021,j*1.57+.16)
    grid(8,16,lambda u,w:(.062*(1-w*w)*cos(tau*u),.408+.062*(1-w*w)*sin(tau*u),-.309+.094*w),wear)
    pipe(lambda u:(.06*cos(tau*u),.408+.06*sin(tau*u),-.306),.009,brass,18)
    stud((0,.408,-.315),.036,iron)
