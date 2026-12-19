"""Gate heraldry and the roaming summoned breach. Blender 5.3+.
All pieces are in metres with +Y toward the visitor. The open passage below
a raised skull is at least 2.8 m high, even under the longest tooth.
"""
from pathlib import Path
from math import cos,sin,pi,tau
import sys
import bpy
from mathutils import Vector as V
sys.path.insert(0,str(Path(__file__).resolve().parent))
from meshbank import Bank
from reliquary_landscape import Mesh,tone,mix
from relief import relief

bank=Bank('portals')
ink=(.015,.024,.047);brass=(.61,.329,.093);bone=(.71,.579,.355)
iron=(.082,.108,.143);marble=(.213,.305,.363)
def save(m,key,kind='metal',wear=None,smooth=True):
    if wear:relief(m.v,m.f,m.c,wear,.179)
    return bank.add('PA'+key,m.v,m.f,m.c,kind,smooth)

def hook(m,points,widths,c,n=7):
    pts=[V(a) for a in points]
    rings=[]
    for i,p in enumerate(pts):
        axis=(pts[min(i+1,len(pts)-1)]-pts[max(0,i-1)]).normalized()
        if i==0:a=axis.orthogonal().normalized()
        a=(a-axis*a.dot(axis)).normalized()
        b=axis.cross(a)
        rings.append((p,a*widths[i],b*widths[i],tone(c,.63+.56*i/(len(pts)-1))))
    m.rings(rings,n)

def almond(m,at,tilt,s,c):
    p=V(at)
    axis=V((cos(tilt),0,sin(tilt)))
    up=V((-sin(tilt),0,cos(tilt)))
    b=V((0,1,0))
    m.rings([(p+axis*x*s[0],b*y*s[1],up*y*s[2],tone(c,h))
        for x,y,h in [(-1,.05,.72),(-.52,.67,.85),(.04,1,1),(.47,.92,1.07),(1,.03,.69)]],8)

# Use one authored skinned crest per setting. The family resemblance to
# the guardian, its deep sockets, serrated teeth and long horns remain legible
# against the sky while the rods and side bindings reflect the gate's origin.
for i,(main,trim,heat,accent) in enumerate([
    ((.611,.346,.098),(.35,.18,.042),(1,.526,.083),(.863,.783,.566)),
    ((.233,.121,.087),(.091,.071,.079),(1,.109,.023),(.615,.298,.109)),
    ((.651,.549,.37),(.142,.076,.047),(.163,.89,.298),(.29,.42,.14))]):
    m=Mesh();g=Mesh()
    # Long bone crossbar, forked toward the retaining walls.
    for side in [-1,1]:
        hook(m,[(0,.052,.081),(side*.59,.014,.017),(side*1.43,.034,-.29),
             (side*2.04,.054,-.54),(side*2.56,.05,-.819)],
             [.191,.193,.21,.16,.11],trim,10)
        hook(m,[(side*.36,.17,.04),(side*.75,.22,.14),
             (side*1.51,.21,-.31),(side*2.55,.094,-.73)],
             [.13,.08,.062,.027],main)
        for n in range(4):
            x=side*(.815+n*.395);z=-.18-.152*n
            p=V((x,.088,z))
            hook(m,[p,p+V((0,.031,-.165)),p+V((-side*.033,.016,-.376)),
                 p+V((-side*.115,-.052,-.527-.10*cos(n*1.98)))],[.14,.119,.078,.009],bone,7)
            if i==0 and n==0:
                for k in range(2):
                    x1=side*(2.37+.162*k)
                    m.line((x1,0,-1.06),(x1,0,-.213),.053,main)
                    hook(m,[(x1,0,-.219),(x1,0,.054),(x1+side*.06,.02,.179)],[.091,.04,.009],accent)
            elif i==1 and n==0:
                for k in range(3):
                    m.line((side*2.18,.181,-.637+k*.093),(side*2.64,.181,-.834+k*.12),.029,iron)
            elif i==2:
                hook(m,[p,p+V((side*.11,.026,.071)),p+V((side*.29,.024,.264))],[.041,.073,.004],accent)
            g.line((x-.087,.228,z+.029),(x+.087,.228,z-.029),.019,heat)
        # Connect both crest ends to the architecturally distinct socket
        # along the jamb. Keep the inner edge outside the simulation opening.
        x=2.63*side
        if i==0:
            m.turn((x,.067,0),[(-5.6,.093,.49),(-1.17,.093,.69),(-.884,.186,.94),(-.79,.148,1.09),
                              (-.613,.214,.85),(-.46,.14,.73),(-.16,.055,.93)],main,8)
            for j in range(5):
                a=-.89-.143*j
                m.orb((x,.27,a),(.047 if j%2 else .081,.047,.103),trim,7,4)
            hook(g,[(x,.29,-.49),(x,.29,-.347),(x+.047,.277,-.143)],[.079,.046,.004],heat,6)
        elif i==1:
            m.box((x,.087,-2.65),(.247,.333,4.81),iron)
            for j in range(4):
                r=.153+j*.017
                m.turn((x,.061,.10-j*.193),[(-.14,r,.7),(-.089,r+.045,1.06),(-.04,r,.5)],main,8)
            for j in range(7):
                g.box((x,.268,-.88-.192*j),(.214,.041,.057),heat)
            hook(m,[(x,.067,.018),(x,.065,.181),(x,.064,.327)],[.119,.094,.01],main)
        else:
            hook(m,[(x,.069,-4.89),(x+.031*side,.087,-2.02),(x,.074,-1.01),(x-.041*side,.016,-.541),(x+.06*side,.014,.22)],
                [.083,.091,.172,.129,.006],trim,7)
            for j in range(5):
                a=-.91-.36*j
                hook(m,[(x,.117,a),(x-.074*side,.227,a+.13),(x-.166*side,.22,a+.28)],[.026,.061,.002],accent,6)
                m.orb((x,.219,a),(.038,.045,.047),main)
    # Continuous cheekbone-to-snout shell and a slightly unhinged jaw.
    m.rings([(V((0,y,z)),V((-w,0,0)),V((0,0,h)),tone(main,b))for y,z,w,h,b in [
        (-.13,.041,.43,.296,.43),(.16,.14,.56,.395,.86),(.38,.08,.508,.342,1.),
        (.614,.025,.332,.259,.82),(.83,-.09,.31,.179,.73),(.91,-.139,.272,.137,.88)]],12)
    m.rings([(V((0,y,z)),V((-w,0,0)),V((0,0,h)),tone(main,b))for y,z,w,h,b in [
        (.036,-.206,.362,.14,.41),(.35,-.336,.344,.117,.58),(.71,-.479,.227,.076,.74),(.812,-.48,.19,.067,.89)]],9)
    for side in [-1,1]:
        s=side
        m.orb((s*.338,.484,.026),(.218,.173,.154),ink,10,5)
        almond(g,(s*.342,.635,.048),s*.39,(.159,.056,.066),heat)
        almond(g,(s*.33,.677,.055),s*.41,(.089,.024,.026),(.92,.909,.67))
        m.line((s*.334,.69,.069),(s*.337,.691,.028),.012,ink)
        hook(m,[(s*.115,.641,.128),(s*.314,.624,.181),(s*.471,.511,.239),
            (s*.682,.28,.321)],[.061,.087,.143,.013],main)
        hook(m,[(s*.199,.613,-.083),(s*.371,.562,-.108),(s*.596,.384,-.136),
            (s*.771,.163,-.108)],[.046,.081,.096,.014],trim)
        hook(m,[(s*.34,.21,.261),(s*.586,.152,.528),(s*.781,.012,.667),
            (s*.869,-.009,.87),(s*.814,-.04,1.15+.1*i)],[.187,.134,.081,.044,.001],main,10)
        for k in range(3):
            p=V((s*(.396+.09*k),.214,.316+.1*k))
            m.line(p,p+V((s*.049,-.012,.054)),.17-.019*k,trim,.163-.024*k,8)
        for k in range(4):
            x=s*(.25+.025*cos(k*2));y=.47+k*.132;h=-.217-.01*k
            hook(m,[(x,y,h),(x,y+.01,h-.104),(x-s*.044,y-.039,h-.179-(.095 if k==3 else 0))],
                 [.056,.032,.004],bone,6)
        m.orb((s*.147,.897,-.117),(.081,.034,.039),ink,7,4)
    for j in range(4):
        p=V((0,.048+j*.123,.482-j*.064))
        hook(m,[p,p+V((0,-.031,.072)),p+V((0,-.13,.179))],[.126,.08,.005],accent)
    for j in range(3):
        y=.298+j*.153
        hook(m,[(-.136,y,.309-.062*j),(0,y+.12,.344-.09*j),(.136,y,.309-.062*j)],
             [.018,.043,.018],trim)
    face=save(m,'Crest'+str(i),'metal','bronze')
    eyes=save(g,'Eyes'+str(i),'glow')
    face.location=eyes.location=(0,0,1.83+2.92*i)

# A dragon lair's moving portal rests on a low tapered foundation.
m=Mesh()
m.turn((0,0,0),[(-.412,1.047,.38),(-.13,1.15,.49),(.03,1.078,.91),(.043,.96,.77)],iron,24)
for j in range(12):
    a=tau*j/12
    m.turn((1.013*cos(a),1.013*sin(a),0),[(-.048,.144,.43),(.08,.119,.91),(.129+.034*(j%3),.101,1.14)],marble,5)
m.hoop((0,0,.063),.923,.031,brass)
save(m,'Breach','metal','basalt').location=(0,2,0)
m=Mesh()
for j in range(12):
    a=tau*j/12
    m.line((.609*cos(a),.609*sin(a),0),(.802*cos(a),.802*sin(a),0),.022,(.278,.41,.99),.007)
    m.line((.774*cos(a),.774*sin(a),0),(.702*cos(a+.086),.702*sin(a+.086),0),.012,(.125,.76,.958))
m.hoop((0,0,0),.816,.015,(.516,.164,.99))
save(m,'Marks','glow').location=(0,2,.1)
from lair import treasury, furnace, nursery
treasury(save)
furnace(save)
nursery(save,hook)
bank.save()
