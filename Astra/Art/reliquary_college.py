"""Starling College. The same court appears at golden hour and beyond the veil.

The pipe sits inside the folded folio on the reading stand. The bronze ecliptic,
glass petals and comet cores are also used when a pipe shot is infused.
"""
from math import sin,cos,pi,tau,sqrt
from random import Random
from mathutils import Vector as V
from reliquary_landscape import Mesh,tone

def college():
    rng=Random(6118)
    warm=(.756,.384,.087); brass=(.409,.179,.036)
    ivory=(.81,.652,.422); ink=(.019,.036,.101); wood=(.198,.063,.019)
    # Overlapping leaves at all three scales. An individual falling leaf has
    # an arched central vein, visible back and pairs of pointed leaflets.
    def leaf(m,p,a,l,c,detail=True):
        f=V((sin(a),cos(a),0))*l
        side=V((cos(a),-sin(a),0))*l
        p=V(p)
        def pt(u,v):return p+f*u+side*v+V((0,0,l*(.17*sin(pi*u)+.15*abs(v))))
        if not detail:
            k=len(m.v)
            for x,y,t in [(0,0,.5),(.61,-.42,.88),(1,0,1.23),(.61,.42,.91)]:m.point(pt(x,y),tone(c,t))
            m.f.extend([(k,k+1,k+2,k+3),(k+3,k+2,k+1,k)])
            return
        for q in (-1,1):
            for i in range(4):
                u=.06+.18*i
                k=len(m.v)
                for x,y,t in [(u,0,.45),(u+.12,q*.32,.95),(u+.28,q*.43,1.07),(u+.21,q*.13,.74),(u+.18,0,.65)]:m.point(pt(x,y),tone(c,t))
                m.f.extend([(k,k+1,k+2,k+3,k+4),(k+4,k+3,k+2,k+1,k)])
        m.line(pt(-.16,0),pt(.93,0),l*.017,tone(c,.43),l*.003,4)
    m=Mesh()
    leaf(m,(0,-.083,0),0,.18,(.82,.226,.041))
    m.save("RowanLeaf",smooth=False)
    m=Mesh()
    # Cream and wine tesserae, divided by brass and dark expansion seams.
    m.turn((0,0,-.23),[(0,14,.6),(.222,14,.8)],(.069,.055,.068),64)
    for j in range(-11,12):
        for i in range(-11,12):
            x=i*1.095+.54*(j%2);y=j*.94
            d=sqrt(x*x+y*y)
            if d>12:continue
            stone=(.449,.281,.18) if abs(i+j)%3 else (.312,.161,.101)
            if abs(d-6.8)<.74:stone=(.172,.042,.023)
            m.box((x,y,-.026),(1.083,.926,.062),tone(stone,rng.uniform(.78,1.12)))
    for r in (3.1,3.18,6,6.11,7.57,9.85,9.97):m.hoop((0,0,.007),r,.018,brass,96)
    for k in range(24):
        a=tau*k/24
        for i in range(3):
            m.box(((6.6+.19*i)*cos(a),(6.6+.19*i)*sin(a),.011),(.114,.114,.016),warm,a+.78)
    for j in range(620):
        d=rng.uniform(2.3,10.1);a=rng.uniform(0,tau)
        p=(d*cos(a),d*sin(a),rng.uniform(.009,.025))
        leaf(m,p,rng.uniform(0,tau),rng.uniform(.065,.213),rng.choice([(.446,.092,.011),(.824,.317,.037),(.356,.056,.016)]),False)
    m.save("CollegeCourt",smooth=False)
    m=Mesh()
    # A heavy field lectern built around three fluted colonnettes.
    m.turn((0,0,0),[(0,.29,.55),(.061,.29,1),(.083,.19,.94),(.139,.165,1.16),(.163,.149,.62),(.827,.116,.91),(.855,.167,.65),(.93,.24,1.11)],wood,18)
    for h,r in [(.067,.26),(.144,.173),(.79,.126),(.86,.177)]:m.hoop((0,0,h),r,.008,brass,18)
    for i in range(12):
        a=tau*i/12;x,y=cos(a),sin(a)
        m.line((.148*x,.148*y,.172),(.125*x,.125*y,.823),.013,brass,.009,6)
    m.box((0,0,.919),(.81,.477,.063),wood)
    m.box((0,0,.944),(.78,.458,.024),brass)
    m.box((0,0,.958),(.687,.409,.017),(.086,.015,.021))
    for side in (-1,1):
        m.grid(14,8,lambda u,v:((side*.314*u,.389*(v-.5),.986+.034*sin(u*2.74)),tone(ivory,(.71+.27*sin(u*3.61)))))
        m.box((side*.315,0,.983),(.008,.391,.029),ivory)
        for k in range(12):
            v=(k-5.5)*.026
            stop=rng.uniform(.64,.88)
            for j in range(6):
                def point(f):return (side*.314*f,v,.9878+.034*sin(f*2.74))
                m.line(point(.12+stop*j/6),point(.12+stop*(j+1)/6),.0017,ink,.0016,4)
        m.box((side*.267,.207,.974),(.087,.015,.026),warm)
    # Hanging burgundy bookmarks, fitted to the book's fore-edge.
    for s in (1,-1):
        m.box((.093*s,-.224,.851),(.037,.015,.288),(.442,.018,.043))
        m.orb((.093*s,-.241,.726),(.037,.009,.039),brass)
    m.save("Lectern")
    m=Mesh()
    # Starling's copper cupola and gold stonework sit on the blank roof of
    # the arcade. Recesses alternate bright panes with midnight glass.
    for k in range(8):
        x=k*1.76-6.16
        for side in (-1,1):
            m.box((x+side*.73,-.674,2.39),(.195,.31,4.79),ivory)
            for h in (.29,4.34,4.52):m.box((x+side*.73,-.742,h),(.32,.429,.142),brass)
        m.line((x-.67,-.734,3.81),(x,-.816,4.24),.061,warm,.045)
        m.line((x+.67,-.734,3.81),(x,-.816,4.24),.061,warm,.045)
        m.box((x,-.729,4.077),(.162,.087,.184),ink,.76)
    copper=(.082,.24,.207)
    m.turn((0,0,5),[(0,2.11,.9),(.19,2.17,.62),(.31,1.89,.93),(1.65,1.73,1),(1.9,1.9,.87)],ivory,24)
    for i in range(18):
        a=i*tau/18
        m.box((1.8*cos(a),1.8*sin(a),5.96),(.161,.398,1.06),ink,a)
    m.turn((0,0,6.87),[(0,2,.74),(.21,2.01,1),(.77,1.93,.71),(1.46,1.63,.88),(2.03,1.02,.91),(2.42,.22,1)],copper,24)
    for h,r in [(5.16,2.18),(6.86,1.97),(6.99,2.043),(9.21,.36)]:m.hoop((0,0,h),r,.064,brass,32)
    m.line((0,0,9.18),(0,0,11.92),.12,warm,.019,8)
    m.orb((0,0,9.66),(.387,.387,.387),brass)
    m.save("Cupola",smooth=False)
    # Folded daggers grow from a heart of frosted glass. The artist controls
    # the opening angle in the runtime with each petal's own pivot.
    m=Mesh()
    for i in range(6):
        a=tau*i/6;b=tau*(i+1)/6
        k=len(m.v)
        def pt(t):return (.21*cos(t),.14*sin(t),.35+.042*cos(t))
        for p,c in [((0,0,0),(.071,.063,.34)),(pt(a),(.094,.487,.99)),(pt(b),(.359,.683,.91)),((.21,0,1),(.829,.964,1))]:m.point(p,c)
        m.f.extend([(k,k+2,k+1),(k+3,k+1,k+2)])
    m.save("BloomPetal",smooth=False)
    m=Mesh()
    m.orb((0,0,0),(.104,.104,.097),(.186,.036,.011),8,4,.19)
    for i in range(7):
        a=i*tau/7
        m.line((.066*cos(a),.066*sin(a),.043),(.127*cos(a),.127*sin(a),.291+.105*sin(i*5)),.032,brass,.004,6)
    m.hoop((0,0,.037),.103,.011,warm,14)
    m.save("CometCore",smooth=False)
