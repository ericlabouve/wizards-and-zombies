"""Three answers to the same clock. The bright hour, wreck and living river.
All additions are baked into the existing sections. Never advance shore's RNG.
"""
from math import sin, cos, tau, pi, exp
from random import Random


def sky(mesh, flare, j, x, z, r, fire, mix, pat):
    """One common terminator. Fire splits the iron star. On the moon it
    lights only the underside. A clear sun rises from the same rim at noon."""
    def point(t, radius, depth=192):
        return (x+r*radius*cos(t),depth,z+r*radius*sin(t))
    def planet(u,v):
        t=tau*u
        v=.0002+.9998*v
        px,py=v*cos(t),v*sin(t)
        dust=pat(px,py,4)+.42*pat(px,py,13)+.23*pat(px,py,24)
        if j==3:
            # Storm bands bend up and around the limb of the cold planet.
            rings=sin(32*(py+.23*px*px+.09*dust)+px*3)
            dawn=exp(-2.8*(py+1))
            c=mix('101223','383652',.27+.15*dust+.12*rings+.4*v*v)
            c=mix(c,'d17972',dawn*(.58+.21*dust+.08*rings))
            c=mix(c,'ffc799',v**32*(.07+.89*dawn))
        elif j==2:
            c=mix('0e0c12','7d3b32',.16+.2*dust+v**6*.39)
            c=mix(c,'ff7a39',v**22*(.42+.41*dust))
        else:
            c=mix('fffbeb','ffdf8e',v**5)
        return point(t,v),c
    mesh.grid(104,27,planet,rev=True,closed=True)
    mesh.f.append(tuple(range(104)))
    def rim(u,v):
        t=tau*u
        bright=exp(-3*(1+sin(t)))
        corona=.022+.11*(.5+.5*sin(12*t+sin(t*17)))**4 if j==2 else .004+.042*bright
        if j==4:corona=.14
        c=mix('fff6d4',fire,v) if j!=3 else mix('252538','ffd598',bright)
        return point(t,1+v*corona,192.05),c
    mesh.grid(160,2,rim,rev=True,closed=True)
    if j==2:
        # Split star. Secondary forks taper back into the burnt side.
        def fault(q):
            return .24*q+.052*sin(13*q)+.019*sin(48*q)+.035*cos(23*q)
        for i in range(-3,4):
            def fissure(u,v):
                y=-.966+1.932*u if i==0 else .234*i+.17*sin(i*14)*u
                X=fault(y) if i==0 else fault(.234*i)+(.27*u+.021*sin(18*u))*(1 if i%2 else -1)
                w=(.022 if i==0 else .009*(1-u))*(.7+.36*sin(38*u))
                return (x+r*(X+(2*v-1)*w),191.81,z+r*y),'ffb657'
            flare.grid(68 if i==0 else 14,1,fissure)
        flare.ring(x,191.88,z,r,.115,'ff9d48',100,True,4)
    elif j==3:
        for i in range(3):
            flare.ring(x,191.86,z,r+.08*i,.059,'ffb085',44,True,4,4.25+i*.16,.92-i*.32)
    else:
        flare.ring(x,191.88,z,r,.19,'ffedab',96,True,4)
        for i in range(12):
            a=tau*i/12
            flare.f.append(tuple(flare.pt(point(a+dt,k,191.8),c) for dt,k,c in
                                  ((-.031,1,'fff4ce'),(.031,1,'fff4ce'),(0,1.18+.33*(i%3==0),'ffe4a7'))))


def engine(mesh, mix):
    """A spiral of cast iron vanes rises out of the chasm on two flanks.
    The open north/south axis preserves sight of the eclipse and the gate."""
    roll=Random(8821).random
    def point(t,r,z):
        return (r*cos(t),r*sin(t),z)
    for side in (0,pi):
        for i in range(30):
            t=side-.97+.063*i
            r=43+23*(1-i/30)**2
            z=-8+23*(i/30)**1.7
            width=9+4*sin(i*.31)
            def blade(u,v):
                offset,h,c=((0,0,'281f24'),(.038,.25,'ce8751'),(.08,.07,'73483c'),
                            (.91,.06,'60413e'),(.97,.25,'efad65'),(1,0,'221620'))[round(v*5)]
                return point(t+.061*u,r+offset*width,z+h+.29*u),mix(c,'1e1921',.58*(u-.36)**2)
            mesh.grid(3,5,blade,rev=True)
            for offset in (0,width):
                mesh.grid(2,1,lambda u,v:(point(t+.061*u,r+offset,z+.29*u-2.9*v),'291d25' if v else '7c4f36'))
            # Clad the underside and taper the terminal stair runs into
            # bent radial braces. This is the silhouette from the arena.
            mesh.grid(2,1,lambda u,v:(point(t+.061*u,r+width*v,z+.29*u-2.9),'452c29'))
            mesh.branch(point(t,r+width*.72,z-2.7),point(t+.054,r+.16,z-8.1),.34,.077,'945338',5)
            mesh.branch(point(t,r-.046,z+.05),point(t+.062,r-.046,z+.34),.086,.086,'f8bc71',5)
            mesh.branch(point(t,r-.07,z-.3),point(t+.055,r-.07,z-2.8),.12,.09,'a2633e',5)
            if i%4==0:
                for d in (1.6,4.1):
                    p=point(t,r+d,z-.1)
                    mesh.branch((p[0],p[1],-25),p,1.18,.61,'30232b',8)
                for k in range(3):
                    def cable(u,v):
                        a=t+u*.252
                        return point(a,r-.23-k*.14,z+u*(.4+.14*i)-(5+k*2)*sin(u*pi)-.126*v),'191522'
                    mesh.grid(14,1,cable)
            for k in range(3):
                a=t+roll()*.06
                d=roll()*.04
                h=2+roll()*9
                mesh.grid(4,1,lambda u,v:(point(a+d*u+.0024*v,r+.33*sin(4*u),z-h*u),'231921'))


def wheel(mesh, wreck, mix):
    """Aperture blades sit inside the existing bearings. The wreck loses
    the lower half, tears its exposed edge and trails severed conductors."""
    roll=Random(7733).random
    def point(t,r,y):
        return (r*cos(t),y,r*sin(t))
    for i in range(24):
        if wreck and not 2<=i<=14:continue
        a=tau*i/24
        def vane(u,v):
            r,d,c=((.653,.044,'291b27'),(.675,.059,'e4a865'),(.7,.044,'764639'),
                   (.816,.035,'905341'),(.837,.051,'f2b675'),(.86,.027,'381e27'))[round(5*v)]
            if wreck:
                taper=min(1,(i-2+u)*.59,(15-i-u)*.67)
                r=.858-(.858-r)*taper+.009*sin(i*16+37*u)
                d+=.052*(1-taper)*sin(u*8)
                c=mix(c,'8d4a41',.21)
            return point(a+.252*u+.15*(1-v),r,-d),mix(c,'35222c',.61*abs(u-.5))
        mesh.grid(6,5,vane,rev=True)
        for side in (-1,1):
            p=point(a+.128,.83,.05*side)
            mesh.branch(p,point(a+.16,.714,.058*side),.009,.004,'f8cd8d',4)
            if not wreck and i%2==0:
                mesh.branch(point(a,.62,0),point(a+.184,.5,0),.015,.002,'d09559',4)
        if wreck and i<6:
            for k in range(4):
                t=a+.05*k;d=roll()*.12;h=roll()*.27+.09
                mesh.grid(7,1,lambda u,v:(point(t+.005*v-d*u,.772-h*u,.097*sin(3*u)),'452c2a'))
        if not wreck:
            mesh.branch(point(a,1,0),point(a,1.047,0),.025,.016,'895943',5)


def river(x,y):
    return x-1.99*sin(.4*y)


def margins(mesh, healed, mix, pat):
    """Paired banks of a fossil river. Water replaces the ice at dawn."""
    roll=Random(4181).random
    for sign in (-1,1):
        def lip(u,v):
            y=u*48-24
            bulge=.14*sin(4*y)+.24*pat(sign,y,2)+.05*sin(y*24)
            dr,z,c=((-1,-.05,'214556'),(-.58,.018,'487484'),(-.36,.043,'bccdc6'),
                    (-.28,.059,'fff4dc'),(.02,.044,'b79d99'),(1,-.036,'978c9f'))[round(5*v)]
            x=sign*(1.64+.43*dr+bulge)-river(0,y)
            if healed:
                c=mix(c,'629444',max(0,2*v-1))
            return (x,y,z+.039*pat(sign,y,5)),c
        mesh.grid(325,5,lip,rev=sign>0)
        for i in range(144):
            y=45*roll()-22.5
            w=.021+.088*roll()
            x=sign*(1.51+.55*roll())-river(0,y)
            c=mix('899299','eee3c6',roll())
            mesh.band(x,y,-.04,w,w*.58,w+.092,c,5)
            mesh.f.append(tuple(range(len(mesh.v)-6,len(mesh.v)-1)))
    for i in range(190):
        y=47*roll()-23.5
        x=2.27*roll()-1.14
        span=.11+.85*roll()
        def glint(u,v):
            t=y+span*u
            p=x-river(0,t)+.13*sin(3*t+i)+.04*v*sin(pi*u)
            return (p,t,.01+.012*cos(6*t)),mix('6197a0','ffe1b2',sin(pi*u)**4)
        mesh.grid(7,1,glint,True)


def grove(Mesh,mix,pat):
    """Low-cost repeated tree. Silver limbs, mossy buttresses and leaf fans
    follow one sweep of wind. Dense detail lives in the single meadow mesh."""
    roll=Random(324).random
    tree,leaf,meadow=Mesh(),Mesh(),Mesh()
    def bark(u,v):
        t=tau*u+.92*v
        r=.45-.29*v+.32*(1-v)**8+.05*sin(6*t-8*v)
        c=mix('3d372e','c2ac81',.47+.31*sin(5*t+u*8)+.19*sin(14*t))
        return (.91*v*v+.16*sin(v*5)+r*cos(t),r*sin(t),-.43+6.81*v),mix(c,'566e31',.7*(1-v)**5)
    tree.grid(12,8,bark,closed=True)
    for k in range(7):
        t=tau*k/7
        x,y=cos(t),sin(t)
        tree.branch((.12,0,1.53),(.83*x,.83*y,.42),.278,.203,'655538',6)
        tree.branch((.83*x,.83*y,.42),(1.85*x,1.85*y,-.19),.23,.03,'738037',5)
    for i in range(9):
        t=2.4*i
        z=2.39+i*.398
        x,y=cos(t),sin(t)
        d=2.29-.1*i
        mid=(.46+x*d*.58,y*d*.58,z+.32)
        p=(.57+x*d,y*d,z+1.03)
        tree.branch((.19+.045*i,0,z-.45),mid,.216,.151,'907353',6)
        tree.branch(mid,p,.167,.067,'a39774',5)
        tree.branch(mid,(p[0]-.63*y,p[1]+.63*x,p[2]-.26),.116,.024,'7d7455',4)
        tint=mix('2d7339','b9cc49',.056*i+.42*roll())
        def tuft(u,v):
            a=tau*u
            r=(1.7-.045*i)*(.78+.44*roll())*sin(.02+(pi-.04)*v)**.67
            return (p[0]+r*cos(a)+v*.27,p[1]+r*sin(a),p[2]+(v-.5)*1.96+.38*roll()),mix('123d32',tint,.22+.6*v+.18*roll())
        leaf.grid(10,5,tuft,closed=True)
        for n in range(24):
            a=n*tau/24
            h=p[2]-.63+.97*roll()
            d=1.24-.03*i+.34*roll()
            b=.27+.33*roll()
            leaf.f.append(tuple(leaf.pt((p[0]+(d+k*b)*cos(a+angle),p[1]+(d+k*b)*sin(a+angle),h+q),
                                        mix('1a522c',tint,w)) for k,angle,q,w in
                               ((-.49,0,.31,.2),(.27,-.11,.13,.56),(1,0,-.13,.98),(.47,.09,.17,.77))))
    tree.shell('Trunk')
    leaf.shell('Leaf',smooth=False)
    for i in range(1940):
        x=roll()*48-24;y=roll()*48-24
        dist=abs(river(x,y))
        if dist<1.84:continue
        tint=mix('55973f','c9d763',.48+.46*pat(x,y,.21))
        h=.136+.285*roll()
        for k in range(5):
            a=tau*k/5+.36*roll()
            dx,dy=cos(a),sin(a)
            meadow.f.append(tuple(meadow.pt((x+h*(dx*r-dy*w),y+h*(dy*r+dx*w),z*h),mix('184334',tint,c))
                                  for w,r,z,c in ((-.1,0,-.13,0),(.1,0,-.13,0),(.13,.38,.69,.64),(0,.94,.84,1))))
        if i%7==0 or dist<2.7:
            meadow.branch((x,y,0),(x,y,h),.018,.013,'518544',3)
            for k in range(5):
                a=2*pi*k/5
                meadow.f.append(tuple(meadow.pt((x+r*cos(a+q),y+r*sin(a+q),h+.39*r),c) for q,r,c in
                          ((0,0,'ffc64e'),(-.51,.082,'ffead2'),(0,.118,'fffcf6'),(.51,.082,'ffedd9'))))
    meadow.bed()
    meadow.shell('Sprouts')


def fault_lines(m, mix):
    # Brass plate rivets, incised date notches and broad oil stains
    # follow the same axes as the animated hands.
    for i in range(6):
        r=1.06+i*3.32
        for k in range(12):
            t=tau*k/12+.12*i
            for side in (-1,1):
                a=t+.11*side
                m.band(r*cos(a),r*sin(a),-.021,.063,.046,.056,'a77441',6)
                m.f.append(tuple(range(len(m.v)-7,len(m.v)-1)))
            def inlay(u,v):
                a=t+.11+u*.29
                d=r+.07+v*.126
                c=mix('312731','bca079',.24+.22*sin(u*29+i+k))
                return (d*cos(a),d*sin(a),.024),c
            m.grid(12,1,inlay,rev=True)


def horizon(mesh, healed, mix):
    """At the edge of the map a torn clock arc disappears into the dunes.
    At noon it reappears as an ivy-draped brass armillary, in the same place."""
    roll=Random(394).random
    x,y,z=13,32,4
    if not healed:
        # A low arc of debris from the impact, under the shoulder of the hull.
        for i in range(22):
            a=.07+.093*i
            r=7.2+.8*roll()
            X=x+cos(a)*r;Z=z+sin(a)*r-2.8
            def plate(u,v):
                s=a+.086*u
                return (x+(r-v)*cos(s),y+v*1.7,z+(r-v)*sin(s)-2.8),mix('7c4a44','db9774',v)
            mesh.grid(3,1,plate)
            mesh.branch((X,y,Z),(X+.15,y-.32,Z-.72-roll()),.107,.052,'69413b',5)
        # Conical scree around the base is buried below the apron, even
        # where the wind scoops out the drifts.
        for n in range(38):
            t=roll()*tau
            r=5+roll()*7
            size=.31+.63*roll()
            mesh.band(x+r*cos(t),y+r*sin(t),-5,size,.024,8.4+roll(), 'be9b91',5)
        return
    # Keep the spring of the old engine in the landscape, now feeding water.
    mesh.bulb(x,y,z+4,3.37,3.37,'b68a46',22)
    mesh.ring(x,y,z+4,3.42,.192,'f2d37c',32)
    for turn in (0,.85,-1.16):
        def arm(u,v):
            a=u*tau
            r=7.2+.22*cos(tau*v)
            return (x+r*cos(a)*cos(turn)-.22*sin(tau*v)*sin(turn),
                    y+r*cos(a)*sin(turn)+.22*sin(tau*v)*cos(turn),
                    z+4+r*sin(a)),mix('815134','ecd47c',.5+.42*sin(a*7))
        mesh.grid(64,6,arm,closed=True)
    for i in range(5):
        X=x-7.2+i*3.6
        mesh.band(X,y,-4,1.32,.88,9,'9a9a7e',9)
        mesh.band(X,y,4.5,1.06,1.38,.81,'f0e4c7',10)
        mesh.bulb(X,y,5.22,2.32,.86,'638c38')
        for k in range(6):
            dx=X-.95+.34*k
            h=roll()*4
            mesh.branch((dx,y-1.49,5.37),(dx+.18,y-1.83,5-h),.25,.03,'779c33',4)
    for k in range(6):
        def brook(u,v):
            return (x-1.96+k*.64+.52*u+.097*sin(v*12+k),
                    y-1.43-1.32*v,z+1-6*v*v),mix('5eacaf','f6ffee',.53+.36*sin(v*13+k))
        mesh.grid(1,8,brook)
