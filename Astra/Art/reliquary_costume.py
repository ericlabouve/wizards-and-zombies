"""Detail pieces fitted in Blender's local head, jaw and shoulder spaces."""
from math import sin,cos,pi,tau
from random import Random
from mathutils import Vector as V
from reliquary_landscape import Mesh,tone,mix

def finish():
    rng=Random(1729)
    r=rng.uniform
    # One tapered fibre per continuous path. A shallow blade instead of a
    # cylinder gives the highlights of a clump of hair at conversation distance.
    def lock(m,points,c,width,thickness=.48):
        a,b,d,e=map(V,points)
        def pos(t):
            s=1-t
            return a*(s*s*s)+b*(3*s*s*t)+d*(3*s*t*t)+e*(t*t*t)
        rows=[]
        seed=V((1,.26,.43))
        for j in range(10):
            u=j/9
            f=(pos(u+.005)-pos(u-.005)).normalized()
            seed=(seed-f.dot(seed)*f).normalized()
            radius=width*(.075+.925*(1-u)**.56)*(.83+.31*sin(5*u))
            rows.append((pos(u),seed*radius,f.cross(seed)*(radius*thickness),tone(c,.78+.27*sin(u*5+.6))))
        m.rings(rows,5)
    for side in (-1,1):
        m=Mesh()
        # Pivot the two sweeps around the hairline. Joint rotation will
        # move the tapered tips several times farther than the root.
        pivot=V((-.015+side*.083,.002,.211))
        for i in range(54):
            q=r(0,1)
            drift=r(-.014,.014)
            x=-.015+side*.11
            shell=r(.001,.011)
            path=((x-side*.039,.048-.108*q,.202+drift),
                  (x+side*(.044+shell),.075-.16*q,.202+drift),
                  (x+side*(.018+shell),.095-.144*q,.051+drift),
                  (x+side*(.020-.047*q),.015-.139*q,.052+q*.016+drift))
            lock(m,path,mix((.112,.086,.103),(.575,.504,.44),r(0,1)),r(.0013,.0058))
        for i in range(23):
            q=r(0,1)
            # Roll hair away from the widow's peak and across the part.
            path=((-0.034+q*.034,.078-.12*q,.228+.023*cos(q*pi)),
                  (-.029+side*.103,.149-.19*q,.302-.009*q),
                  (-.015+side*.137,.084-.16*q,.218+.011*q),
                  (-.015+side*.133,.002-.11*q,.136+r(-.04,.03)))
            lock(m,path,mix((.127,.096,.105),(.847,.765,.636),r(0,1)),r(.002,.0066))
        # The nape should trail a little farther than the temples. These
        # broad curls lie under the fine blades and catch the rim light.
        for i in range(14):
            q=i/13
            path=((-0.015+side*(.021+.064*q),-.05,.206),
                  (-0.015+side*(.056+.092*q),-.163,.2),
                  (-0.015+side*(.012+.112*q),-.155,.068),
                  (-0.015+side*(.057+.074*q),-.117-.059*q,.008+.019*cos(q*tau)))
            lock(m,path,mix((.079,.063,.067),(.544,.489,.398),r(.08,.94)),r(.0038,.0097))
        m.v=[tuple(V(v)-pivot)for v in m.v]
        m.save('WavesR' if side>0 else 'WavesL')
    m=Mesh()
    for i in range(92):
        x=r(-1,1);q=abs(x)
        start=V((-.016+x*.053,.103-.038*q*q,-.053+.023*q*q))
        length=r(.042,.062)
        tip=V((-.016+x*.037,.094-.031*q*q,-.055-length*(1-q*.48)))
        tip.y+=r(-.011,.011)
        lock(m,(start,start+V((0,.029,-.006)),tip+V((x*.005,.017,.005)),tip),
            mix((.045,.034,.041),(.42,.373,.324),r(.04,.91)),r(.001,.0037))
    m.save('Stubble')
    # Velvet upper lip shadows the newly opened jaw. The short moustache
    # follows the skull while the beard moves with the jaw.
    m=Mesh()
    for s in (-1,1):
        for j in range(27):
            k=j/26
            a=V((-.016+s*.004,.117,.085+.009*k))
            b=a+V((s*.016,.017,.002))
            d=V((-.016+s*.039,.124-.014*k,.087-.014*k))
            end=V((-.016+s*(.035+.013*k),.103-.009*k,.057+r(.001,.013)))
            lock(m,(a,b,d,end),mix((.041,.022,.026),(.428,.368,.304),r(.02,.83)),r(.00089,.002))
    m.save('Whiskers')
    # Weighted mantle pendants break the empty space between elbow and torso.
    m=Mesh()
    for k in range(3):
        centre=(0,0,-.026*k)
        m.orb(centre,(.012,.012,.016),(.529,.258,.083),8,4)
    m.orb((0,0,-.086),(.023,.020,.038),(.289,.057,.396),6,3)
    for side in (-1,1):
        m.line((0,0,-.055),(.021*side,0,-.086),.0044,(.59,.318,.093))
        m.line((.021*side,0,-.086),(0,0,-.138),.0044,(.76,.449,.19),.001)
    m.save('Pendant','metal')

    # Interior, arch of teeth and lower lip. Aster’s upper teeth sit on
    # the skull, the lower teeth hinge with his mandible while speaking.
    for lower in (False,True):
        m=Mesh()
        if not lower:
            m.orb((-.016,.107,.0735),(.039,.007,.009),(.052,.013,.018),16,6)
        else:
            m.orb((-.015,.097,-.042),(.033,.006,.005),(.182,.057,.042),16,6)
        for tooth in range(10):
            x=(tooth-4.5)*.0063
            d=.011*(x/.032)**2
            size=.0071-.0016*abs(x/.032)
            point=(-.016+x,(.105 if lower else .117)-d,(-.039 if lower else .072)+r(-.00045,.00045))
            m.box(point,(size,.0045,.0047 if lower else .006),tone((.72,.617,.458),r(.68,.96)),-x*19)
        m.save('LowerLip' if lower else 'Teeth')

    # The nine keys of the Pale Tribunal grow from a burnished band when
    # the second draught takes effect. One mesh plus one emissive inlay.
    band=Mesh();embers=Mesh()
    bronze=(.655,.328,.086);gold=(.956,.611,.208)
    band.hoop((-.017,0,.225),.151,.011,bronze,54)
    band.hoop((-.017,0,.239),.153,.0055,gold,54)
    for j in range(9):
        a=tau*j/9
        ray=V((sin(a),cos(a),0));across=V((cos(a),-sin(a),0));up=V((0,0,1))
        centre=V((-.017,0,.218+.009*cos(2*a)))+ray*.155
        def key(x,z):return centre+across*x+(up+ray*.24)*(z*(1.16 if j%3==0 else .92))
        band.line(key(0,0),key(0,.072),.012,bronze,.008,6)
        for i in (0,1):
            band.line(key(0,.04+i*.015),key(.026+i*.013,.04+i*.015),.0063,gold,.0048,5)
        for i in range(14):
            def loop(t):return key(.033*sin(t),.105+.04*cos(t))
            band.line(loop(tau*i/14),loop(tau*(i+1)/14),.0067,bronze if i%2 else gold,None,5)
        embers.orb(key(0,.105),(.008,.008,.015),(1,.436,.049),6,3)
        band.line(key(0,.143),key(0,.197),.011,gold,.001,6)
        embers.orb(key(0,.195),(.004,.004,.006),(1,.699,.226),6,3)
    band.save('CrownKeys','metal')
    embers.save('CrownCoals','glow')
