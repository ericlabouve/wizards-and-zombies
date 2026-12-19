"""The Starling fields and the old rowan in Aster's memory."""
from math import cos,sin,tau,pi,sqrt
from mathutils import Vector as V
from random import Random
from reliquary_landscape import Mesh,mix,tone,hill

up=V((0,0,1))
wood=(.188,.082,.025)
gilt=(.493,.221,.037)
stone=(.484,.441,.33)
jade=(.061,.242,.038)
gold=(.913,.273,.023)

def leaves(m,rng,origin,width,height,base,count):
    # Make a loose crown with tinted undersides and folded, pointed sprays
    # on its perimeter. Leave daylight through the small branches.
    r=rng.uniform
    m.orb(origin,(width*.71,width*.67,height*.65),tone(base,.59),6,4,.239)
    for i in range(count):
        a=2.39996*i
        z=r(-.77,.91)
        radial=V((cos(a),sin(a),0))
        across=V((-sin(a),cos(a),0))
        p=V(origin)+radial*(width*sqrt(1-z*z)*r(.44,.92))+up*z*height
        size=r(.19,.41)*width
        direction=radial*size+up*height*r(-.33,.29)
        span=across*size*.66
        c=tone(base,(.88+.43*z)*r(.81,1.26))
        k=m.point(p-direction,tone(c,.48))
        m.point(p-span,tone(c,.81))
        m.point(p+direction+up*.06,tone(c,1.46))
        m.point(p+span,tone(c,1.16))
        m.point(p+up*size*.38,tone(c,1.12))
        for j in range(4):m.f.append((k+j,k+(j+1)%4,k+4))
        m.f.append((k+3,k+2,k+1,k))

def orchard():
    rng=Random(1401)
    r=rng.uniform
    for index,name in enumerate(('Oak','Autumn')):
        m=Mesh()
        # Taper the fluted trunk and splay its root buttresses into the soil.
        def trunk(u,v):
            a=tau*u;h=v*5.72-.73
            d=(.41-.29*v+.37*max(0,1-v*4)**2)*(.99+.14*cos(9*a+v*4)+.093*sin(3*a+v*3))
            return (.23*sin(v*6)+d*cos(a),.23*v*v+d*sin(a),h),tone(wood,.6+.28*cos(9*a+v*4)+.1*sin(3*a))
        m.grid(36,11,trunk)
        for j in range(8):
            a=j*2.39
            m.line((.15,.016,.92),(1.14*cos(a),1.14*sin(a),-.103),.21,tone(wood,.78),.046)
        for j in range(15):
            a=j*2.3999+r(-.25,.25)
            v=j/15
            b=V((cos(a),sin(a),0));t=V((-sin(a),cos(a),0))
            h=1.43+v*3.38
            p=V((.23*sin((h+.73)*1.0489),.23*((h+.73)/5.72)**2,h))
            q=p+b*(.81-.49*v)+up*r(.56,.89)
            tip=q+b*((1-v)**.59*r(.69,1.34))+t*r(-.27,.29)+up*r(.23,.84)
            m.line(p,q,.161-.072*v,wood,.112-.046*v,7)
            m.line(q,tip,.113-.043*v,wood,.038,6)
            hue=gold if index else jade
            for sign in [-1,1]:
                limb=tip+t*sign*r(.23,.67)+up*r(.25,.84)
                twig=tip.lerp(q,.22)
                m.line(twig,limb,.055,wood,.015,5)
                c=mix(hue,(.957,.637,.052) if index else (.38,.519,.063),r(.02,.36)+v*.233)
                leaves(m,rng,limb,r(.68,1.24),r(.47,.88),tone(c,.69+.49*v),19)
        m.save(name)
    m=Mesh()
    for j in range(3):
        m.box((j*1.48-1.48,0,1),(.162,.17,2.54),wood)
        for sign in [-1,1]:m.box((0,sign*.26,j*.54+.41),(3,.106,.12),wood,chip=.024)
    for q in range(10):
        x=(q%5)*.65-1.3
        h=.53+q//5*1+r(-.17,.23)
        c=mix((.047,.177,.019),(.32,.456,.077),q//5*.24+r(0,.32))
        leaves(m,rng,(x,r(-.15,.15),h),.76,.81,c,10)
    # Dark-berry clusters and cream hawthorn blossoms.
    for j in range(20):
        x=r(-1.42,1.42);h=r(.83,1.86)
        m.orb((x,(-1 if j%2 else 1)*.54,h),(.047,.042,.056),(.863,.673,.39) if j%3 else (.082,.016,.034),4,3)
    m.save("Hedge")

def brook(root):
    # The same spline drives stones, reeds, the shallow stream and animated
    # surface. Gameplay remains walkable across its full width.
    rng=Random(440)
    r=rng.uniform
    path=[V(p) for p in [(3.8,-23.7),(4.32,-18.2),(6.1,-15.39),(7.47,-11.4),(9.36,-8.79),(14.08,-7.62),(18.66,-8.28),(24.3,-6.06)]]
    def sample(u):
        u=max(0,min(1,u))*7
        k=min(int(u),6);f=u-k
        a,b,c,d=path[max(k-1,0)],path[k],path[k+1],path[min(k+2,7)]
        return b+(c-a+(a*2-b*5+c*4-d+(d-a+(b-c)*3)*f)*f)*(f*.5)
    sections=[]
    for i in range(91):
        p=sample(i/90);d=(sample(i/90+.001)-sample(i/90-.001)).normalized()
        across=V((d.y,-d.x))*(.63+.16*sin(i*.13)+.053*cos(i*.71))
        sections.append((p,across))
    lines=['// Kingfisher Brook, generated with the bank by reliquary_orchard.py.']
    for p,b in sections:lines.append('    {{%.6ff,%.6ff},{%.6ff,%.6ff}},'%(p.x,p.y,b.x,b.y))
    (root/'Astra/Source/Astral/BrookBind.inl').write_text('\n'.join(lines)+'\n')
    m=Mesh()
    def across(u,v):
        p,n=sections[round(90*v)]
        x,z=p+n*(2*u-1)
        c=mix((.012,.103,.095),(.276,.313,.12),abs(2*u-1)**2)
        return (x,-z,hill(x,z)+.002),tone(c,r(.71,1.21))
    m.grid(8,90,across)
    for i,(p,b) in enumerate(sections):
        for sign in [-1,1]:
            x,z=p+b*sign*r(.89,1.09)
            h=hill(x,z)
            if i%4==0:m.orb((x,-z,h+.024),(r(.164,.36),r(.111,.27),r(.051,.141)),tone(stone,r(.45,.89)),7,4,.196)
            if i%5!=1 or abs(z+11.1)<1.:continue
            for j in range(9):
                p0=V((x+r(-.16,.16),-z+r(-.16,.16),h-.08))
                p1=p0+V((.017,r(-.06,.06),r(.29,.83)))
                m.line(p0,p1,.015,(.293,.418,.063),.003,4)
                if j%4==0:m.line(p1,p1+up*.09,.027,(.44,.174,.011),.022,5)
    for x,z,w in [(6.55,-11.18,.73),(7.23,-10.98,.69),(7.91,-10.85,.69),(8.55,-10.67,.55)]:
        m.orb((x,-z,hill(x,z)+.038),(w*.487,.37,.092),stone,8,4,.13)
    m.save("Brook")
    m=Mesh()
    for i in range(26):
        x=-23.3+i*.89;z=12+.12*sin(i*1.91)
        p=(x,-z,hill(x,z))
        m.orb(p,(.33,.162,.065),tone(stone,r(.67,1.08)),7,3,.14)
        if i%5==0 and abs(x+14)>1.7:
            m.turn(p,[(-.14,.176,.65),(.113,.176,.81),(.347,.123,1),(.39,.171,1.15),(.515,.093,.84)],stone,7)
            m.hoop((x,-z,p[2]+.27),.139,.014,gilt,7)
    m.save("Ward")

def descent():
    # The approach faces +z. Each deeper ring of tapered voussoirs frames a
    # smaller pool of lantern light, creating a stair within the dark portal.
    rng=Random(933)
    m=Mesh()
    for j in range(5):
        depth=.2-.517*j
        scale=1-j*.11
        for i in range(15):
            k=len(m.v)
            c=tone(stone,rng.uniform(.69,1.12)*(.99-.183*j))
            for edge in (depth-.24,depth+.241):
                for a,d in [((i+.023)*pi/15,1.555),((i+.023)*pi/15,2.21),
                             ((i+.977)*pi/15,2.21),((i+.977)*pi/15,1.555)]:
                    m.point((d*cos(a)*scale,edge,(1.98+d*sin(a))*scale),tone(c,1 if d>2 or edge>depth else .55))
            for row in ((3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)):
                m.f.append(tuple(k+t for t in row))
        for side in (-1,1):
            for row in range(6):
                m.box((side*1.929*scale,depth,(row+.5)*.335*scale-.028),(.76*scale,.493,.33*scale),
                      tone(stone,rng.uniform(.61,.96)*(.99-.191*j)),chip=.008)
        m.box((0,depth,.092-.035*j),(3.17*scale,.514,.061),tone(stone,.68-.102*j))
    for side in (-1,1):
        for row in range(9 if side<0 else 5):
            for half in (-1,1):
                if side<0 and row==8 and half==1:continue
                m.box((side*2.18+half*.32,-.433,2.17+row*.338),(.628,1.81,.332),tone(stone,rng.uniform(.62,.97)),chip=.014)
        for h in (.15,1.865,2.037):m.box((side*2.15,-.434,h),(1.36,1.977,.149),stone)
        for k in range(6):
            x=side*(2.47-.121*k)
            for i in range(7-k%3):
                p=V((x+.08*sin(i),.53,3.63+.17*k-.354*i))
                leaves(m,rng,p,.17,.311,tone(jade,rng.uniform(.87,1.75)),5)
        x=2.214*side
        m.line((x,.47,2.13),(x,.996,2.44),.035,gilt,.031)
        m.line((x,.996,2.44),(x,.996,2.147),.024,gilt)
        m.turn((x,.996,1.671),[(0,.226,.57),(.071,.228,1),(.129,.14,.72)],gilt,8)
        m.turn((x,.996,2.017),[(0,.249,.61),(.148,.074,1)],gilt,8)
        for k in range(4):
            a=tau*(k+.5)/4
            x1=x+.181*cos(a);y1=.996+.181*sin(a)
            m.line((x1,y1,1.72),(x1,y1,2.038),.013,gilt)
    m.save("Descent",smooth=False)
