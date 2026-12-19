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
    from identity import neckline
    neckline(m,w,head,portrait)
    verts,faces,colors=m
    if not head and w==1:
        # Fold the high red collar down under the nape. In the authored
        # scan it cuts through long locks when Orren turns to either side.
        for i,(x,y,z) in enumerate(verts):
            t=min(1,max(0,(z-.69)*8.2))*min(1,max(0,-(y+.04)*18))
            t=t*t*(3-2*t)
            verts[i]=(x,y+.055*t,z-.048*t)
    if not head and w!=1:
        from visage import smooth,schools,pigment
        from groom import groups
        retint=set()
        skin=pigment(schools[w][4])
        clavicle=(.70794,.75445,.73365,.69)[w]
        for i,(x,y,z) in enumerate(verts[:len(portrait[2])]):
            h=z-clavicle
            t=smooth(-.071,-.039,h)*smooth(.047,.085,y)*smooth(.069,.029,abs(x))
            if t<.001:continue
            sine=cos(179*(x+h*.08))
            light=.46+(.16+.059*sine)*smooth(.009,-.034,h)
            colors[i]=tuple(Vector(colors[i]).lerp(skin*light,t))
            retint.add(i)
    if head and w==2:
        # Pleat the back of Ivara's cowl beneath her flowering braids.
        for i,(x,y,z) in enumerate(verts[:len(portrait[2])]):
            if y<-.00001 and z<.236 and abs(x)<.204:
                t=min(1,-y*24)*min(1,max(0,(.227-z)*19))
                q=cos(145*x/(1-.93*z)+2*z)
                verts[i]=(x,y-.009*t*q*min(1,max(0,z*20)),z)
                colors[i]=tuple(col*(1-t)+base*(.73+.29*q)*t for col,base in zip(colors[i],(.021,.126,.082)))
        portrait[2][:]=colors[:len(portrait[2])]
    if not head and w==2:
        for i,(x,y,z) in enumerate(verts[:len(portrait[2])]):
            t=min(1,max(0,(z-.659)*23))*min(1,max(0,(-y+.016)*29))
            if not t:continue
            q=cos(145*x/(1-.93*(z-.73365))+2*(z-.73365))
            colors[i]=tuple(col*(1-t)+base*(.73+.29*q)*t for col,base in zip(colors[i],(.021,.126,.082)))
            retint.add(i)
    if not head and w!=1:
        # Keep UV islands intact. Splitting the vertex mask mid-triangle
        # samples an unrelated part of the atlas across the jawline.
        for island in groups(m,len(portrait[2])):
            if not retint.isdisjoint(island):
                for k in island:
                    portrait[2][k]=colors[k]
                    portrait[1][k]=-1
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
        if w!=1:
            # A narrow school-coloured gorget turns with the neck. Its
            # rounded edge overlaps the moving seam above the scarf.
            silk=((.046,.047,.182),(),(.034,.128,.064),(.089,.019,.166))[w]
            trim=gold if w!=3 else silver
            rows=[]
            for j in range(9):
                t=j/8
                q=sin(pi*t)
                row=[]
                for i in range(41):
                    a=tau*i/40
                    x=(5.93,0,5.89,5.57)[w]*cos(a)
                    y=sin(a)*((7.1,0,6.68,6.5)[w]+.76*(1-t))
                    z=2.57-.44*sin(a)**2-(3.18+.52*sin(a)**3)*t
                    taper=1+.072*t+.015*q
                    pos=Vector((x*taper,y,z))
                    tone=tint(silk,.67+.36*cos(11*t)+.16*sin(18*a))
                    row.append(vertex(pos,trim if j in (0,8)else tone))
                if rows:
                    prev=rows[-1]
                    for i in range(40):
                        faces.append((prev[i],row[i],row[i+1],prev[i+1]))
                rows.append(row)
            for i in range(-2,3):
                gem(i*1.4-.51,.44,.48 if i else .9,.78 if i else 1.25,
                    trim if i else (azure,amber,jade,violet)[w],y=(7.71,0,7.29,7.1)[w]-.14*i*i,star=w==0)
            # Soft rolled lining behind the opening of each hood. Let it
            # overlap the shoulder so the outer shell stays opaque at yaw.
            lining=((.068,.062,.123),(),(.027,.105,.056),(.097,.025,.134))[w]
            # One continuous bias-cut fold around the back, wrapping
            # towards the collar. Its free margin tucks inside the robe.
            def lining_at(a,t,rim=0):
                fold=sin(t*pi)**2
                x=(13.6,0,19.7,18.0)[w]*sin(a)
                x*=.916+.14*t+.044*fold
                z=4.35-10.9*t+1.22*cos(2*a+t)
                y=-(12.1,0,12.36,11.3)[w]*cos(a)-1.6+1.34*sin(2*abs(a))
                if w==2:
                    bud=cos(6*a)
                    z=2.91-8.7*t-2.66*cos(a*2)+1.1*bud
                    x*=.965-.047*max(0,cos(a))
                    y+=.54*cos(a)-.21*bud-.24*fold
                return Vector((x+rim*sin(a),y-rim*cos(a),z))
            last=[]
            for j in range(9):
                t=j/8
                row=[]
                for i in range(57):
                    a=2.69*(i/28-1)
                    fold=sin(t*pi)**2
                    color=tint(lining,.58+.33*fold+.26*cos(7*abs(a)-1.31*t))
                    row.append(vertex(lining_at(a,t),color))
                if last:
                    for i in range(len(row)-1):
                        faces.append((last[i],row[i],row[i+1],last[i+1]))
                last=row
            if w==2:
                # Join the cut between the hood and her antlers with a
                # tapered side gusset, finishing in fine gold piping.
                for side in (-1,1):
                    last=[]
                    edge=[]
                    for index,reach in enumerate((19.5,19.2,18.1,16.98,15.7,14.7,13.8,12.8,12.12,11.5,10.8,9.4,7.31,3.66)):
                        t=index/13
                        row=[]
                        for k in range(11):
                            u=k/10
                            z=index*2-3
                            x=side*(reach-1.56*(2*u-1)**2+.21*sin(pi*u))
                            y=-4+8*u+1.13*t
                            p=Vector((x,y,z))
                            tone=tint((.034,.169,.079),.82+.28*cos(3*pi*u))
                            row.append(vertex(p,tone))
                            if k==5: edge.append(p+Vector((.14*side,0,0)))
                        if last:
                            for k in range(10):
                                q=last[k],last[k+1],row[k+1],row[k]
                                faces.append(q if side>0 else q[::-1])
                        last=row
                    cord(edge[2:13],.145,gold)
                for v,r in ((.22,.133),(.70,.109)):
                    cord([lining_at(1.72*(j/27-1),v,.23) for j in range(55)],r,gold)
                for side in (-1,1):
                    for j in range(5):
                        t=j/5
                        def ridge(v):return lining_at(side*(.14+1.37*t+.27*v),.53+.143*sin(2*pi*v),.28)
                        cord([ridge(k/9) for k in range(10)],.084,flax)
                gem(0,-1.95,1.81,2.83,gold,y=-14)
                gem(0,-1.95,1.29,2.12,jade,y=-14.85)
        # Paired ear cuffs catch the rim light just above the hanging curls.
        if w!=3:
            for s in (-1,1):
                x,z,y=((8.94,11.65,10.42),(9.36,9.61,8.11),(9.43,9.75,10.1))[w]
                x=s*x+(-.62,-1.58,.15)[w]
                gem(x,z,.49,.52,gold,y=y)
                cord([Vector((x,y,z)),Vector((x+s*.23,y+.47,z-1.82))],.086,flax)
                gem(x+s*.23,z-1.96,.49,.84,(azure,amber,jade)[w],y=y+.46,star=w==0)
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
                # Paired bracts trail from the headpiece. The taller
                # central stalk forks around the silver seed.
                line(lambda t:(s*(1.2+10*t),22-19*t*t),.2,gold,19)
                for i in range(5):
                    t=(i+1)/6
                    x,z=s*(1.1+10*t),22-19*t*t
                    leaf(x,z,s*3.75,-5.25,1.36,(.065,.331,.106),s*1.03,lift=.63)
                    leaf(x,z,-s*1.7,-5.4,1.22,(.019,.24,.15),-.69*s,lift=.51)
                gem(s*23,21,1.25,3,jade,y=1)
                cord([Vector((s*23,1,27)),Vector((s*23,1,21))],.33,gold)
            line(lambda t:(0,20-16*t),.18,gold,16)
            gem(0,13,1.6,3.8,gold,1.11)
            gem(0,13,1.22,2.9,jade,2.15)
            for i in range(3):gem(0,8-i*2,.43,.58,ivory)
        else:
            for s in (-1,1):
                line(lambda t:(s*(1+15*t),26-20*t*t),.45,silver)
                for i in range(3):
                    gem(s*(4+i*4),21-i*4,1,2.4,violet,.7,True)
                line(lambda t:(s*(1.2+12*t),24-18*t*t),.16,(.52,.31,.66),20)
                line(lambda t:(s*(4*sin(pi*t)),15-13*t),.14,silver,18)
            line(lambda t:(0,27-26*t),.22,silver,18)
            gem(0,4,.91,1.91,violet,.54,True)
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
        # The trailing scales of her leather cowl overlap the seam and
        # sit above the collar, beneath the raised antler ornament.
        for i in range(-6,7):
            x=i*2.53
            z=64.01+abs(i)*.22
            leaf(x,z,.14*i,-6.38+abs(i)*.45,1.79,(.038,.206,.077),lift=.72)
        line(lambda t:(-15.1+30.2*t,64.09+1.29*abs(2*t-1)),.31,gold,26)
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
    # Wrapped underscarf with bias-cut ridges. A single front-panel silhouette
    # traced on the moving torso to keep the neckline independent of head yaw.
    clavicle=(70.794,75.445,73.365,69)[w]
    if w==3:
        # Soft standing collar below Sable's hood. The lining hides
        # the cut around the joint even when she bows and turns.
        for side in (-1,1):
            prev=None
            edge=[]
            for j in range(11):
                t=j/10
                row=[]
                for k in range(20):
                    u=k/19
                    x=side*(2.57+u*9.71+.72*t)
                    z=clavicle-3.65+t*(4.96+2.63*u)+.85*sin(pi*u)*(t-.29)+2.66*t*u*u
                    y=5.04+4.27*sin(pi*u*.82)-1.27*t*t+.12*sin(pi*t)-.55*u
                    y+=.23*sin(t*9+u*5)
                    point=Vector((x,y,z))
                    dye=tint((.077,.033,.129),.51+.46*t+.22*sin(t*12+u*6))
                    row.append(vertex(point,dye))
                    if j==8:edge.append(point+Vector((0,.09,0)))
                if prev:
                    for k in range(19):
                        quad=(prev[k],row[k],row[k+1],prev[k+1])
                        faces.append(quad if side>0 else quad[::-1])
                prev=row
            cord(edge,.076,silver)
    def band(u,t):
        a=2*u-1
        x=a*((8.7,11.4,9.8,8.4)[w]+(1.6,4.0,3.2,.97)[w]*t)
        z=clavicle-((3.81,3.8,4.1,3.07)[w]+(10.7,11.25,9.92,7.6)[w]*t)*(1-.68*a*a)+.22*sin(5*a+3*t)-.54
        ridge=.5+.5*sin((5*t-.15*a+.11*a*a)*pi)
        point=stitch(x,z,.64+.26*ridge)
        return point,ridge
    last=None
    for j in range(17):
        row=[]
        t=j/16
        for i in range(25):
            p,r=band(i/24,t)
            row.append(vertex(p,tint(silk,.53+.74*r+.13*cos(6*t))) if p else None)
        if last:
            for i in range(24):
                quad=last[i],last[i+1],row[i+1],row[i]
                if None not in quad:faces.append(quad)
        last=row
    for t,r in ((0,.24),(.87,.14),(1,.31)):
        cord([band(i/24,t)[0] for i in range(25)],r,trim,4)
    z=clavicle-(9.2,9.3,8.7,6.65)[w]
    support=max(p.y for p in (band(.5,t)[0] for t in (.45,.54,.63)) if p)
    gem(0,z,1.83,2.65,trim,y=support+.12)
    gem(0,z,1.36,2.07,(azure,amber,jade,violet)[w],y=support+1.25)
    for s in (-1,1):
        for i in range(4):
            p,_=band(.5+s*(i+1)*.086,.53)
            if p:gem(p.x,p.z,.44,.84,trim,y=p.y+.37,star=w in(0,3))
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
