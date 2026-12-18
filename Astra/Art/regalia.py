"""Blender costume relief. All inserts share the existing joint and draw call.
Coordinates below are centimetres in the joint's local XZ plane. Trace the
unmodified garment once so the embroidery follows its changing pleat depth.
"""
from math import pi, sin, cos, tau
from mathutils import Vector
from mathutils.bvhtree import BVHTree

gold=(.94,.51,.105)
flax=(1,.81,.39)
amber=(1,.19,.016)
jade=(.025,.57,.21)
ivory=(.98,.93,.69)
silver=(.61,.69,.91)
azure=(.08,.71,1)
violet=(.66,.19,1)

def tint(c,k):
    return tuple(min(1,b*k) for b in c)

def adorn(m,w,head,portrait):
    verts,faces,colors=m
    garment=BVHTree.FromPolygons(verts,faces)
    front=False
    offset=0
    def depth(x,z):
        direction=1 if front else -1
        p=garment.ray_cast((x*.01,direction,z*.01),(0,-direction,0))[0]
        return p.y*100 if p is not None else None

    def stitch(x,z,dy=0):
        z+=offset
        y=depth(x,z)
        if y is None: return None
        return Vector((x,y+(1 if front else -1)*dy,z))

    def vertex(p,c):
        verts.append(tuple(p*.01))
        colors.append(c)
        return len(verts)-1

    def cord(path,r,c,n=5):
        # Use the local tangent and a fixed front axis to avoid twist.
        last=None
        for k,p in enumerate(path):
            if p is None:
                last=None
                continue
            q=path[k+1] if k+1<len(path) else None
            b=path[k-1] if k else None
            h=((q or p)-(b or p)).normalized()
            u=Vector((h.z,0,-h.x)).normalized()
            if not u.length: continue
            v=h.cross(u)
            ring=[vertex(p+r*(u*cos(tau*i/n)+v*sin(tau*i/n)),tint(c,.76+.24*cos(tau*i/n))) for i in range(n)]
            if last and abs(p.y-b.y)<6:
                for i in range(n): faces.append((last[i-1],last[i],ring[i],ring[i-1]))
            last=ring

    def line(f,r,c,n=24,lift=.4):
        cord([stitch(*f(i/n),lift) for i in range(n+1)],r,c)

    def orbit(x,z,a,b,r,c,lift=.5):
        line(lambda t:(x+a*cos(t*tau),z+b*sin(t*tau)),r,c,44,lift)

    def gem(x,z,a,b,c,lift=.9,star=False,y=None):
        p=stitch(x,z,lift) if y is None else Vector((x,y,z))
        if p is None:return
        d=1 if front else -1
        tip=vertex(p+Vector((0,d*a*.8,0)),tint(c,1.5))
        low=vertex(p-Vector((0,d*a*.95,0)),tint(c,.45))
        rim=[]
        for i in range(8):
            r=.25 if star and i%2 else 1
            rim.append(vertex(p+Vector((a*r*cos(i*pi/4),0,b*r*sin(i*pi/4))),tint(c,.5+.5*(i%2))))
        if front: rim.reverse()
        for i in range(8):
            faces.extend(((rim[i-1],rim[i],tip),(rim[i],rim[i-1],low)))

    def leaf(x,z,dx,dz,width,c,bend=0,lift=.7,y=None):
        # Folded blade with a ridge and two tapering margins.
        prev=None
        for k in range(9):
            t=k/8
            q=sin(pi*t)
            p=stitch(x+dx*t+bend*q,z+dz*t,lift) if y is None else Vector((x+dx*t+bend*q,y,z+dz*t))
            if p is None:
                prev=None
                continue
            if prev and abs(prev[1]-p.y)>4:
                prev=None
            u=Vector((dz,0,-dx)).normalized()*width*(.02+q**.75)
            row=[vertex(p-u,tint(c,.42+.44*t)),vertex(p+Vector((0,(1 if front else -1)*width*q*.65,0)),tint(c,1.6)),vertex(p+u,tint(c,.22+.54*t))]
            if prev:
                for i in (0,1):
                    f=(prev[0][i],row[i],row[i+1],prev[0][i+1])
                    faces.append(f if front else f[::-1])
            prev=(row,p.y)

    if head:
        if w==0:
            # Cool pinpricks across the bent, indigo crown.
            for x,z in [(-5,31),(1,37),(6,43),(10,45),(16,43),(20,40)]:
                gem(x,z,1.8,2.8,flax,.45,True)
            line(lambda t:(-6+26*t,31+13*sin(t*2.54)),.23,gold)
            gem(0,26,2.3,3.5,azure)
        elif w==1:
            for s in (-1,1):
                for i in range(3):
                    leaf(s*(9+i*2),11-i*2,s*(6+i),13-i*2,1.7,gold if i!=1 else amber,s*2,y=-6+i)
        elif w==2:
            for s in (-1,1):
                for i in range(3):
                    x=s*(13+3*i)
                    z=22+3*i
                    leaf(x,z,s*(5+i),8-i,2.15,jade,s*2,y=1)
                    leaf(x,z,s*(8+i),2-i,1.4,gold,s,y=1)
                gem(s*23,21,1.25,3,jade,y=1)
                cord([Vector((s*23,1,27)),Vector((s*23,1,21))],.33,gold)
        else:
            for s in (-1,1):
                line(lambda t:(s*(1+15*t),26-20*t*t),.45,silver)
                for i in range(3):
                    gem(s*(4+i*4),21-i*4,1,2.4,violet,.7,True)
            gem(0,16,2.5,5,silver)
            gem(0,16,1.7,4,violet,2)
        return

    # Pleated silk over the outer hip. Shape the trains independently of
    # the arm joints, leaving the wrists clear of their sweep at full stride.
    silk=((.044,.062,.24),(.22,.019,.021),(.027,.112,.054),(.10,.026,.16))[w]
    trim=gold if w!=3 else silver
    for s in (-1,1):
        def train(u,t):
            flare=(20,18,24,21)[w]
            sweep=(3,1,2,6)[w]*sin(2*pi*t + s*.2)
            point=(4,10,16,14)[w]*sin(u*pi)
            x=s*(14+12*u+(flare+5*u)*t**1.4+sweep)
            y=-13-(25 if w in (0,2) else 18)*sin(t*2.1)-6*t+12*u+sin(3*pi*u+5*t)*1.8
            z=42-t*(110-17*u+point)+(5*sin(2*pi*u)*t*t if w==3 else 0)
            return Vector((x,y,z))
        prev=None
        for j in range(25):
            t=j/24
            row=[]
            for i in range(13):
                u=i/12
                k=.72+.26*cos(3*pi*u+5*t)+.25*t
                row.append(vertex(train(u,t),tint(silk,k)))
            if prev:
                for i in range(12):
                    f=(prev[i],row[i],row[i+1],prev[i+1])
                    faces.append(f if s==1 else f[::-1])
            prev=row
        for u in (1,.83):
            cord([train(u,j/32) for j in range(33)],.5 if u==1 else .22,trim)
        for t in (1,.94):
            cord([train(i/24,t) for i in range(25)],.5 if t==1 else .25,trim)
        for i in range(8):
            x,y,z=train(.915,.37+i*.075)
            gem(x,z,1.05,1.65,flax if w!=3 else silver,star=w in (0,3),y=y-.4)
    # Two facing borders on each split skirt, tracing the flare of the hem.
    metal=trim
    outer=(35,34,36,29)[w]
    end=(-47,-56,-43,-61)[w]
    for s in (-1,1):
        for i in range(2):
            line(lambda t:(s*(5+3*i+(outer-10)*t**1.36),-7+(end+7)*t),.48 if i==0 else .23,metal,42)
        for j in range(6):
            t=.36+.112*j
            x=s*(6.5+(outer-10)*t**1.36)
            z=-7+(end+7)*t
            if w==0:
                gem(x,z,1.9,3,flax,.75,True)
            elif w==1:
                leaf(x,z,2*s,8,1.1,amber,s)
            elif w==2:
                leaf(x,z,5*s,4,1.45,jade,s)
            else:
                gem(x,z,1,1.7,violet)
    if w==0:
        offset=15
        # Astrolabe, cardinal jewels and double chain swags.
        for radius,r in [(11,.72),(14,.31)]:
            orbit(0,14,radius,radius,r,gold)
        for i in range(16):
            angle=tau*i/16
            gem(14*cos(angle),14+14*sin(angle),1.25 if i%4 else 2,1.4 if i%4 else 2,flax if i%4 else azure)
        gem(0,14,3.4,4.6,gold,1)
        gem(0,14,2.4,3.6,azure,3)
        for s in (-1,1):
            for j in range(2):
                line(lambda t:(s*(12+14*t),13+22*t-(9+j*4)*sin(t*pi)),.36,flax)
        for z,r in [(-4,1),(-9,1.3),(-16,2.5)]:
            gem(0,z,r,2*r,azure if r>2 else flax)
        line(lambda t:(0,1-17*t),.3,gold)
    elif w==1:
        # Bring the baked pale mantle into the same garnet family as his silk.
        for i,(x,y,z) in enumerate(verts[:len(portrait[2])]):
            r,g,b=colors[i]
            if z>-.17 and b>g*.74 and r>b*.58 and (z>.30 or y<-.1):
                dye=(.31,.025,.035)
                colors[i]=tuple(v*k for v,k in zip(colors[i],dye))
                portrait[2][i]*=dye
        offset=13
        orbit(0,19,26,21,.63,gold)
        for j in range(13):
            a=(j-6)*.231
            leaf(26*sin(a),19+21*cos(a),7*sin(a),7*cos(a),1.38,amber if j%2 else flax,1)
        for s in (-1,1):
            for i in range(5):
                leaf(s*(12+i*2),10-i*2,s*(13-2*i),12-i,1.25,gold if i%2 else amber,s*2,1)
        gem(0,15,2.3,4,amber,1.6)
    elif w==2:
        for s in (-1,1):
            line(lambda t:(s*(6+15*sin(t*pi)),48-55*t),.68,gold,46)
            for i in range(9):
                t=.1+.085*i
                x=s*(6+15*sin(t*pi))
                z=48-55*t
                leaf(x,z,(-1)**i*s*7,7,2,jade,s)
                if i in (1,5):
                    for j in range(5):
                        a=tau*j/5
                        leaf(x,z,4*cos(a),4*sin(a),1.55,ivory,0,1.6)
                    gem(x,z,1.7,1.65,gold,2.1)
        gem(0,16,3,6,gold)
        gem(0,16,2,5,jade,2)
    else:
        offset=26
        orbit(0,-7,13,13,.52,silver)
        for i in range(11):
            a=tau*i/11
            gem(13*cos(a),-7+13*sin(a),1.35,2,violet)
        for s in (-1,1):
            line(lambda t:(s*(10+16*t),4+12*t-6*sin(t*pi)),.47,silver)
            for i in range(4):
                leaf(s*(12+4*i),4+2*i,s*2,-17+i,1.6,(.26,.12,.57),s*3)
                gem(s*(14+4*i),-13+3*i,1.2,2,silver)
        gem(-2,-7,3,5,violet,1.8,True)
        gem(0,-26,2.4,5,silver)
        gem(0,-26,1.5,4,violet,2)

    # Filigree at the collar and front hem, following the original open seams.
    offset=0
    front=True
    for s in (-1,1):
        for j in range(7):
            t=.32+j*.104
            x=s*(9+21*t*t)
            z=-4-54*t
            if w==0:
                gem(x,z,1.7,2.9,flax,.6,True)
            elif w==1:
                leaf(x,z,2*s,7,1.25,gold,s)
            elif w==2:
                leaf(x,z,5*s,4,1.25,gold,s)
            else:
                gem(x,z,1.25,2.15,silver,.5,True)
        if w==1:
            for j in range(2):
                line(lambda t:(s*(12+t*23),51-t*8+3*sin(t*pi)+j*5),.42,gold,28)
                for i in range(6):
                    t=(i+1)/7
                    leaf(s*(12+t*23),51-t*8+3*sin(t*pi)+j*5,3*s,3,1,flax,s)
            for i in range(5):
                gem(s*13,20+4.75*i,1.3,2.05,gold)
        if w==2:
            for i in range(4):
                leaf(s*(11+4*i),39-i*3,7*s,7,2.2,gold,s)
        if w==3:
            line(lambda t:(s*(4+8*t),33-25*t),.32,gold)
            for i in range(5):
                gem(s*(5+1.5*i),34-4*i,1,1.9,violet)
    if w==3:
        orbit(0,13,4,4,.63,gold)
        gem(0,13,2.7,3.2,violet)

def outfit_rowan(m,j):
    """Raised saddlework and woven mantle around the guide's painted atlas."""
    from drowned import work
    grid,pipe,stud,_=work(m)
    teal=(.014,.158,.134)
    leather=(.148,.055,.042)
    bronze=(.524,.304,.091)
    dark=(.026,.012,.021)
    # The embossed borders are part of their parent mesh, including the
    # individual leg sections. No geometry crosses a moving joint.
    if j==0:
        for s in (-1,1):
            def blanket(u,w):
                y=-.50+u*.976
                z=-.159+.50*w+.028*cos(tau*u)-.025*sin(u*pi)*sin(w*pi)
                x=.349-.32*(z-.048)**2-.032*cos(u*pi)+.008*sin(26*u)
                return (s*x,y,z)
            grid(12,28,blanket,lambda u,w:tint(teal,.48+.21*cos(u*26)+.21*w),False,s<0)
            for v in (.015,.087,.903,.98):
                pipe(lambda u:blanket(u,v),.0065 if v!=.015 else .011,bronze,26)
            for v in (.012,.054,.95,.99):
                pipe(lambda w:blanket(v,w),.006,bronze,12)
            for i in range(19):
                u=.07+.046*i
                x,y,z=blanket(u,.16+.055*sin(i*.6))
                stud((x+s*.003,y,z),.013 if i%2 else .02,bronze)
                pipe(lambda t:(x,y+.017*sin(pi*t),z-.068-.049*t),.004,bronze,4)
            # Thick seat padding and two independent suspension straps.
            def skirt(u,w):
                x=s*(.141+.050*sin(u*pi)+w*.183)
                y=-.36+u*.80
                z=.351-.075*w+.052*cos(tau*u)-.032*sin(w*pi)
                return x,y,z
            grid(7,27,skirt,lambda u,w:tint(leather,.56+.37*w+.12*sin(9*u)),False,s>0)
            for v in (.83,.99):
                pipe(lambda u:skirt(u,v),.009,bronze if v==.83 else leather,22)
            for u in (.207,.776):
                def strap(t):
                    x,y,z=skirt(u,.88)
                    return (s*(.358+.038*(u-.2)+.027*sin(t*pi)),y-.026*t,z-.435*t)
                pipe(strap,.021,leather,10,8)
                x,y,z=strap(.39)
                pipe(lambda t:(x+s*.02,y+.038*cos(t*tau),z+.052*sin(t*tau)),.009,bronze,15)
                for i in range(4):
                    x,y,z=strap(.59+.105*i)
                    stud((x+s*.019,y,z),.008,bronze)
            # The folded knee rolls join the seat's rim to the blanket.
            def roll(u,w):
                x=.125+.203*w
                y=-.367+u*.785
                z=.33+.068*cos(tau*u)-.045*w+.041*sin(pi*w)
                return (s*x,y,z)
            grid(8,29,roll,lambda u,w:tint(leather,.6+.42*w),False,s>0)
            for w in (.076,.93):
                pipe(lambda t:roll(t,w),.008,bronze,26)
            for h in (.065,.088):
                pipe(lambda t:(s*(.312-.17*t*t),.54+.55*t,.188-.18*t+h),.011,leather,15)
    if j==1:
        # A low diadem frames his two antler stems.
        for h in (.196,.209):
            pipe(lambda t:(.109*cos(t*tau),.011+.115*sin(t*tau),h+.012*cos(4*pi*t)),.005,bronze,28)
        stud((0,.131,.19),.018,gold)
        stud((0,.143,.19),.012,jade)
        for s in (-1,1):
            for n in range(3):
                def branch(t):
                    return (s*(.087+.028*n+.039*sin(t*2.5)),.018-.027*t,.274+.017*n+t*(.145-.038*n))
                pipe(branch,lambda t:.008*(1.03-t),bronze,9,5)
    if j==3:
        # Cape folds are deeper behind the shoulders. The braid sits over
        # the high central fold so it remains legible from the rider's view.
        def cape(u,w):
            a=tau*u
            r=(.143+.219*(1-w)**.66+.009*sin(16*a+w))
            return r*cos(a),(.154+.069*(1-w))*sin(a),.448+.231*w+.083*cos(a)**2-.058*max(0,sin(a))
        grid(10,64,cape,lambda u,w:tint(teal,.56+.22*cos(tau*u*16+w)+.21*w))
        for w in (.02,.21,.95):
            pipe(lambda u:cape(u,w),.006,bronze,70)
        for i in range(26):
            stud(cape(i/26,.109),.012,bronze)
        for s in (-1,1):
            stud((s*.148,.153,.573),.042,bronze)
            stud((s*.148,.175,.573),.024,gold)
            pipe(lambda t:(s*(.15-.147*t),.153+.06*t,.573-.144*t),.007,bronze)
        for n in range(3):
            def plait(t):
                a=tau*(t*5+n/3)
                return (.025*cos(a),-.09-.137*min(1,t*4)+.016*sin(a),.79-.658*t)
            pipe(plait,lambda t:.022*(1.22-.52*t),tint(dark,1+.9*n),63,6)
        for z in (.55,.24):
            pipe(lambda t:(.046*cos(t*tau),-.226+.047*sin(t*tau),z),.012,bronze,14)
        def coat(u,w):
            a=tau*u
            return (.229-.038*sin(w*pi))*cos(a),(.187-.021*sin(w*pi))*sin(a),.017+w*.489-.053*max(0,sin(a))*(1-w)
        grid(9,32,coat,lambda u,w:tint((.025,.061,.106),.66+.38*w+.19*cos(18*pi*u)))
        for w in (0,.076,.261,.35):
            pipe(lambda u:coat(u,w),.014 if w>.2 else .007,leather if w>.2 else bronze,32)
        for i in range(3):
            z=.18+.071*i
            pipe(lambda t:(-.064+.128*t,.17,z),.011,leather,6)
            stud((0,.177,z),.016,gold)
        for s in (-1,1):
            def guard(u,w):
                a=u*tau
                return s*(.334-.037*w)+(.052+.009*w)*cos(a),(.047+.012*w)*sin(a),.051+.222*w
            grid(4,16,guard,lambda u,w:tint(leather,.78+.23*sin(u*tau*6)+.29*w))
            for w in (0,.087,.91,1):
                pipe(lambda u:guard(u,w),.007,bronze,16)
            for i in range(3):
                pipe(lambda t:guard(i/3+.35*t,.09+.82*t),.0043,bronze,15)
    if j in (5,7,9,11):
        s=1 if j in (5,9) else -1
        def greave(u,w):
            a=tau*u
            return (s*.007+(.055+.007*w)*cos(a),
                    -.015-(.088-.044*w if j>=8 else 0)+.081*sin(a),-.239+.123*w)
        grid(4,16,greave,lambda u,w:tint(leather,.44+.53*w+.16*sin(u*tau*4)))
        for h in (.016,.949):
            pipe(lambda t:greave(t,h),.006,bronze,16)
        for i in range(5):
            stud(greave(i/5,.45),.007,gold)
