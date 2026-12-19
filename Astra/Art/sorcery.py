"""Blender 5.3.1 • nightward spell sculptures. Run with -b --factory-startup -P.
Geometry uses forward, across, height. The exported pivots are the jaw, wing,
root, barrel and wrist hinges used in Sorcery.inl. Scene offsets are for editing.
"""
from math import pi, tau, sin, cos
from mathutils import Vector as V
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
from meshbank import Bank

bank=Bank("sorcery")
def rgb(n):
    return V([(i/255)**2.2*.53 for i in bytes.fromhex(n)])
deep,blue,aqua,white,gold,coal,fire,sun,red,stem,moss,lime,pink,dusk,ink,amethyst,lilac=map(rgb,
    '101e4b 2477ea 64ddff eefeff f7b242 261123 ff5014 ffe470 9e1621 123836 199965 a6ed50 ff4789 3c1557 120820 9b39ef e6a6ff'.split())
verts,faces,paint=[],[],[]
def save(label,finish="glow"):
    # Color enters the UE mesh pipeline in linear space. Compress the
    # luminous mids, leaving the brightest inlays for the glow shader.
    tones=[tuple(x*(.16+.39*x) for x in tint) for tint in paint] if finish=="glow" else [tuple(min(1,x*2.1) for x in tint) for tint in paint]
    obj=bank.add("FX"+label,verts,faces,tones,finish)
    i=len(bank.items)-1
    obj.location=((i%6)*4,(i//6)*4,0)
    verts.clear();faces.clear();paint.clear()

def surface(n,m,fn):
    base=len(verts)
    for i in range(m+1):
        for j in range(n):
            p,col=fn(i,j,j*tau/n)
            verts.append((p[1],p[0],p[2]))
            paint.append(tuple(col))
            if i:
                k=base+(i-1)*n+j
                h=k+1 if j+1<n else k+1-n
                faces.append((k,k+n,h+n,h))

def sweep(rows,n=8,reference=(0,0,1)):
    # Transport a local frame along each horn or vein, including steep turns.
    points=[V(r[:3]) for r in rows]
    frames=[]
    up=V(reference)
    for i,p in enumerate(points):
        t=(points[min(i+1,len(points)-1)]-points[max(0,i-1)]).normalized()
        edge=up.cross(t)
        if edge.length<.01: edge=V((0,1,0)).cross(t)
        edge.normalize()
        up=t.cross(edge).normalized()
        frames.append((edge,up))
    def point(i,j,a):
        r=rows[i]
        e,u=frames[i]
        return points[i]+e*(cos(a)*r[3])+u*(sin(a)*r[4]), r[5]*(.67+.33*sin(a))
    surface(n,len(rows)-1,point)

def bead(c,size,col,n=9):
    w,h,d=size
    def point(i,j,a):
        b=pi*(i/(n//2)-.5)
        return (c[0]+w*cos(b)*cos(a),c[1]+h*cos(b)*sin(a),c[2]+d*sin(b)),col*(.53+.47*sin(b))
    surface(n,n//2,point)

def hoop(r,thick,col,z=0,axis=False,start=0,end=tau):
    rows=[]
    for j in range(33):
        a=start+(end-start)*j/32
        p=(z,r*cos(a),r*sin(a)) if axis else (r*cos(a),r*sin(a),z)
        rows.append((*p,thick,thick,col))
    sweep(rows,6,(1,0,0) if axis else (0,0,1))

# ELARA. A compass rose with alternating points and small trident branches.
for j in range(8):
    a=j*pi/4
    for k in (-1,1):
        def rose(x,y=0):return (cos(a)*x-sin(a)*y,cos(a)*y+sin(a)*x,0)
        sweep([(*rose(.06),.02,.02,blue),(*rose(.34,.10*k),.035,.024,aqua),(*rose(.69 if j%2 else 1),.003,.005,white)],5)
        if not j%2:
            sweep([(*rose(.56),.025,.02,white),(*rose(.78,.14*k),.007,.005,aqua)],5)
hoop(.49,.016,aqua)
hoop(.43,.009,gold)
bead((0,0,0),(.15,.15,.09),white)
save("Compass")
for j in range(3):
    a=j*2.4
    x,y=cos(a),sin(a)
    h=1-.25*j
    sweep([(0,0,0,.011,.01,deep),(.09*x,.09*y,.07,.13,.18,deep),(.19*x,.19*y,h*.71,.15,.12,blue),
        (.22*x,.22*y,h*.81,.09,.08,aqua),(.31*x,.31*y,h,.003,.002,white)],6)
save("Glacier")
# Wing fan, swept like an arctic seabird.
for j in range(10):
    u=j/9
    sweep([(0,0,0,.014,.014,deep),(-.19,.25,-u*.13,.092,.058,blue),
           (-.32-u*.26,.57-u*.25,.13-u*.43,.096,.068,aqua),(-.56-u*.69,1.56-u*.91,.66-u*1.49,.002,.005,white)])
save("Aurora")
# An ice wyrm: tapered nasal bridge, inset eye and lower jaw hinge.
sweep([(-.94,0,-.09,.02,.01,deep),(-.54,0,.03,.41,.41,deep),(-.24,0,.09,.55,.52,blue),(.19,0,.08,.49,.43,aqua),
        (.58,0,0,.33,.24,blue),(1.05,0,-.02,.29,.23,aqua),(1.21,0,.07,.03,.01,white)],14)
for k in (-1,1):
    bead((.27,.418*k,.16),(.19,.074,.102),deep)
    bead((.29,.446*k,.17),(.13,.071,.064),white)
    bead((.31,.51*k,.17),(.024,.016,.056),deep)
    bead((1,.231*k,.092),(.07,.04,.054),deep)
    sweep([(.58,.29*k,.15,.004,.01,white),(.13,.46*k,.32,.121,.098,aqua),(-.39,.41*k,.51,.145,.16,blue),(-.82,.53*k,.78,.09,.085,aqua),(-1.31,.81*k,1.31,.002,.006,white)])
    for j in range(5):
        sweep([(.06,.35*k,.14-j*.09,.03,.008,deep),(-.19,.48*k,.27-j*.134,.14,.105,blue),(-.88+j*.048,(.64+j*.047)*k,.64-j*.28,.005,.007,aqua)])
        x=.41+.134*j
        sweep([(x,(.295-.02*j)*k,-.103,.062,.058,blue),(x-.032,(.278-.02*j)*k,-.315-.079*(j%2),.005,.005,white)])
for j in range(5):
    x=.32-j*.19
    sweep([(x,0,.22,.08,.12,deep),(x-.1,0,.43,.10,.127,blue),(x-.49,0,.72+.16*sin(j),.006,.005,white)])
# Armour scallops break up the dark back of the skull in the chase view.
for j in range(5):
    for k in (-1,1):
        a=j*.38
        sweep([(-.97,.051*k,.009,.001,.002,deep),(-.62,.356*k*cos(a),.291*sin(a),.076,.088,blue),
               (-.38,.53*k*cos(a),.49*sin(a),.095,.105,deep),(-.048,.538*k*cos(a),.577*sin(a),.006,.007,aqua)])
save("Wyrm","ice")
for k in (-1,1):
    bead((.31,.477*k,.17),(.133,.075,.071),white)
    bead((.32,.55*k,.17),(.019,.013,.069),deep)
    sweep([(.51,.38*k,.218,.022,.024,aqua),(.11,.557*k,.344,.018,.018,aqua),
           (-.52,.523*k,.654,.027,.026,blue),(-1.31,.81*k,1.31,.004,.004,white)])
    for j in range(5):
        sweep([(-.13,.573*k,.36-.129*j,.023,.021,blue),
               (-.88+j*.048,(.64+j*.047)*k,.64-j*.28,.005,.007,aqua)],5)
        x=.41+.134*j
        sweep([(x,(.295-.02*j)*k,-.111,.047,.051,aqua),(x-.033,(.278-.02*j)*k,-.325-.079*(j%2),.005,.005,white)])
save("Cryolight")
sweep([(-.21,0,-.11,.009,.009,deep),(.09,0,-.22,.39,.17,blue),(.71,0,-.29,.28,.11,aqua),(1.08,0,-.23,.19,.08,blue),(1.2,0,-.16,.005,.003,white)])
for k in (-1,1):
    for j in range(4):
        x=.54+j*.13
        sweep([(x,.184*k,-.279,.052,.05,aqua),(x-.047,.19*k,-.09,.005,.005,white)])
save("Jaw","ice")
# ORREN. Basalt around molten cores, flame tongues with curling satellite wakes.
for k in (-1,0,1):
    s=1-.33*abs(k)
    sweep([(0,0,0,.05,.05,red),(.04,.12*k,.21,.22*s,.19*s,sun),(.18,.27*k,.55*s,.16*s,.11*s,fire),
           (.06,.28*k,.79*s,.105*s,.067*s,fire),(-.12,.34*k,s,.02,.05,red),(-.01,.43*k,1.22*s,.003,.004,fire)])
save("Torch")
for j in range(4):
    x,y=cos(j*1.57),sin(j*1.57)
    sweep([(0,0,-.37,.03,.03,fire),(.19*x,.19*y,-.21,.234,.18,red),(.20*x,.20*y,.17,.255,.18,coal),(.14*x,.14*y,.34,.17,.126,coal),(.08*x,.08*y,.36,.011,.073,fire)],6)
    sweep([(.314*x,.314*y,-.21,.085,.044,fire),(.341*x,.341*y,.11,.028,.028,sun),(.18*x,.18*y,.327,.004,.023,red)],5)
save("Basalt")
sweep([(0,0,-.48,.01,.009,coal),(0,0,-.47,.85,.85,red),(0,0,-.29,.59,.59,coal),(0,0,.21,.42,.42,red),(0,0,.46,.33,.33,gold),(0,0,.6,.02,.02,coal)],32)
for z,r in [(-.46,.83),(-.41,.77),(-.27,.571),(.26,.41),(.39,.374)]:hoop(r,.022,gold,z)
for j in range(12):
    a=j*tau/12
    sweep([(.62*cos(a),.62*sin(a),-.31,.004,.003,sun),(.47*cos(a),.47*sin(a),-.012,.072,.09,fire),(.38*cos(a),.38*sin(a),.29,.01,.01,gold)])
save("Bell")
for k in (-1,1):
    sweep([(0,0,0,.23,.23,red),(0,.34*k,0,.33,.33,coal),(0,.56*k,0,.38,.38,fire),(0,.60*k,0,.41,.41,gold),
           (0,.92*k,0,.44,.44,coal),(0,1.04*k,0,.39,.39,fire),(0,1.06*k,0,.003,.003,sun)],8)
    for j in range(8):
        a=j*pi/4
        sweep([(.29*cos(a),.31*k,.29*sin(a),.005,.005,sun),(.39*cos(a),.62*k,.39*sin(a),.047,.047,gold),(.41*cos(a),1.01*k,.41*sin(a),.01,.01,fire)])
save("Hammer")
sweep([(-1.18,0,-.31,.004,.004,red),(-.44,0,0,.18,.21,fire),(.11,0,.075,.32,.35,gold),(.46,0,.32,.15,.24,fire),
       (.66,0,.56,.19,.176,sun),(.91,0,.49,.063,.07,gold),(.94,0,.36,.004,.004,red)],12)
for k in (-1,1):
    bead((.722,.145*k,.58),(.044,.032,.05),coal)
    sweep([(.84,.07*k,.56,.01,.01,white),(.53,.14*k,.64,.064,.055,fire),(.05,.21*k,.88,.011,.002,red)])
for j in range(-3,4):
    sweep([(-.17,0,.11,.01,.01,sun),(-.78,.064*j,-.051,.078,.097,fire),(-1.44,.144*j,.05,.112,.072,gold),(-2.31+.1*abs(j),.33*j,.381-.08*abs(j),.003,.007,red)])
save("Phoenix")
for j in range(12):
    t=j/11
    sweep([(0,0,0,.011,.012,red),(-.15,.65,.45-.32*t,.183,.111,fire),(-.11-.70*t,1.1-.33*t,.44-.61*t,.17,.076,sun),
           (-.22-1.51*t,2.18-1.26*t,.88-.97*t,.005,.004,fire)])
save("Pinion")
# IVARA. Leaves with raised gold midribs, curled tips and lighter pinnae.
sweep([(0,0,0,.01,.01,stem),(.21,0,.063,.16,.056,moss),(.51,0,.081,.233,.087,moss),
       (.83,0,.122,.143,.035,lime),(1.15,0,.34,.003,.002,lime)])
sweep([(0,0,0,.019,.021,gold),(.54,0,.156,.013,.018,lime),(1.11,0,.306,.002,.002,sun)],5)
for j in range(3):
    for k in (-1,1):
        sweep([(.23+.131*j,0,.153,.012,.012,lime),(.44+.14*j,k*.185,.118,.004,.003,lime)],4)
save("Frond")
for j in range(15):
    a=j*2.4
    x,y=cos(a),sin(a)
    h=j/14
    sweep([(0,0,0,.019,.022,stem),(.21*x,.21*y,.112,.117,.07,red),(.389*x,.389*y,.16+.24*h,.223,.107,pink),((.71-.42*h)*x,(.71-.42*h)*y,.17+h*.46,.015,.007,white)])
bead((0,0,.48),(.17,.17,.18),sun)
save("Lotus")
for j in range(8):
    a=j*pi/4
    x,y=cos(a),sin(a)
    sweep([(0,0,0,.022,.02,stem),(.11*x,.11*y,.43,.105,.105,stem),(.18*x,.18*y,.93,.081,.103,moss),(.41*x,.41*y,1.35,.032,.047,gold)])
    for k in (-1,1):
        bead((.49*x-.15*y*k,.49*y+.15*x*k,1.38+.064*k),(.27,.28,.183),lime if j%3==0 else moss)
        bead((.64*x-.16*y*k,.64*y+.16*x*k,1.29+.064*k),(.081,.076,.13),gold)
save("Arbor")
for j in range(5):
    rows=[]
    for i in range(15):
        u=i/14
        a=j*tau/5+u*5
        r=.107+.126*(1-u)+.133*sin(u*5)
        rows.append((r*cos(a),r*sin(a),u*1.64,.115,.119,stem if j%2 else moss))
        if i%2==0:
            sweep([rows[-1],((r+.139)*cos(a),(r+.139)*sin(a),u*1.64+.18,.002,.002,lime)],5)
    sweep(rows)
save("Vine","matte")
for j in range(9):
    x,y=cos(j*tau/9),sin(j*tau/9)
    sweep([(-.71,0,0,.005,.006,stem),(-.21,.41*x,.41*y,.21,.13,moss),(.35,.43*x,.43*y,.19,.136,stem),(.71,.39*x,.39*y,.113,.069,lime),(.97,.48*x,.48*y,.004,.006,gold)])
    sweep([(-.42,.33*x,.33*y,.012,.006,lime),(.28,.511*x,.511*y,.012,.021,lime),(.9,.44*x,.44*y,.004,.005,gold)],5)
for j in range(6):
    x,y=cos(j*pi/3),sin(j*pi/3)
    sweep([(.17,.19*x,.19*y,.112,.107,stem),(.97,.19*x,.19*y,.096,.095,gold),(1.18,.19*x,.19*y,.069,.062,sun),(1.25,.19*x,.19*y,.007,.006,coal)])
hoop(.306,.04,gold,1.04,True)
# A seed cone at the breech, armoured in flared, ribbed sepals.
for j in range(12):
    a=j*tau/12
    x,y=cos(a),sin(a)
    sweep([(-.8,0,0,.007,.006,stem),(-.58,.264*x,.264*y,.08,.089,stem),
           (-.27,.47*x,.47*y,.142,.11,moss),(-.106,.63*x,.63*y,.017,.01,lime)])
save("Spitter","ice")
for j in range(12):
    a=j*tau/12
    x,y=cos(a),sin(a)
    sweep([(-.82,0,0,.018,.018,gold),(-.63,.302*x,.302*y,.018,.023,lime),(-.32,.532*x,.532*y,.015,.013,lime),
           (-.106,.63*x,.63*y,.003,.004,sun)],5)
    if j%2==0:
        bead((1.17,.19*x,.19*y),(.095,.081,.08),sun)
        bead((-.54,.38*x,.38*y),(.051,.05,.05),gold)
hoop(.311,.018,lime,1.04,True)
save("Pollen")
# SABLE. Lacquered bone mask, frayed cowl and crescent horns.
bead((0,0,.07),(.52,.52,.59),dusk,16)
sweep([(.4,0,-.38,.016,.011,ink),(.47,0,-.29,.21,.12,dusk),(.48,0,.09,.27,.17,ink),(.37,0,.34,.26,.18,dusk),(.16,0,.47,.013,.012,amethyst)])
for k in (-1,1):
    sweep([(.59,k*.032,.095,.014,.012,white),(.618,k*.111,.123,.066,.052,lilac),(.527,k*.23,.21,.017,.004,amethyst)])
    sweep([(.21,.29*k,.11,.121,.133,ink),(.16,.46*k,.42,.23,.21,dusk),(-.11,.61*k,.76,.116,.126,amethyst),(-.19,.54*k,1.11,.004,.007,lilac)])
    for j in range(3):
        sweep([(.49,.071*(j+1)*k,-.04,.051,.056,amethyst),(.57,.075*(j+1)*k,-.164,.041,.043,dusk),(.58,.074*(j+1)*k,-.32-.11*(j%2),.006,.006,lilac)])
for j in range(11):
    a=j*tau/11
    x,y=cos(a),sin(a)
    sweep([(.11*x,.11*y,.52,.022,.03,dusk),(.495*x,.486*y,.36,.167,.125,amethyst if j%3==0 else dusk),(.53*x,.52*y,0,.165,.143,ink),(.47*x,.45*y,-.37,.12,.09,dusk),(.3*x-.19,.41*y,-.54-.37*x*x,.006,.003,amethyst)])
save("Mask","ice")
for k in (-1,1):
    sweep([(.62,k*.022,.085,.012,.011,lilac),(.681,k*.11,.127,.047,.036,white),(.564,k*.26,.214,.005,.009,amethyst)])
    sweep([(.21,.29*k,.11,.011,.011,dusk),(.25,.65*k,.42,.026,.029,amethyst),(-.076,.71*k,.76,.019,.02,amethyst),(-.19,.54*k,1.11,.004,.007,lilac)])
    for j in range(4):
        sweep([(.63,.061*(j+1)*k,-.016,.022,.018,amethyst),(.61,.068*(j+1)*k,-.138,.019,.017,lilac),(.58,.074*(j+1)*k,-.32-.11*(j%2),.006,.006,amethyst)],5)
save("Omen")
sweep([(-1,0,0,.01,.01,ink),(-.65,0,0,.24,.23,dusk),(.011,0,0,.10,.12,amethyst),(.25,0,.04,.211,.09,dusk),(.32,0,.03,.012,.031,ink)])
for i in range(-2,3):
    u=.113*i
    sweep([(.16,u,0,.071,.054,dusk),(.49,u*1.37,.11,.057,.078,amethyst),(.79,u*1.62,.021,.041,.062,lilac),(.97,u*1.53,-.29,.005,.015,amethyst)],6)
save("Talon")
sweep([(-.18,0,0,.01,.01,amethyst),(-.14,0,0,.016,.016,ink),(.14,0,0,.014,.014,dusk),(.19,0,0,.103,.041,amethyst),(.78,0,0,.065,.023,dusk),(1,0,0,.002,.003,lilac)],8)
for k in (-1,1):
    sweep([(.13,0,0,.03,.041,lilac),(.11,.095*k,0,.031,.029,dusk),(.25,.211*k,0,.003,.002,amethyst)])
    sweep([(.16,.09*k,0,.022,.014,lilac),(.76,.059*k,0,.009,.009,amethyst),(1,0,0,.002,.004,lilac)],5)
    for j in range(6):
        bead((.22+j*.068,0,.039*k),(.021,.009,.007),lilac)
bead((.14,0,0),(.051,.074,.064),lilac)
save("Edge")
hoop(.43,.082,lilac,0,True,pi*.4,pi*1.6)
for k in (-1,1):
    sweep([(0,0,.41*k,.09,.06,amethyst),(0,.17,.39*k,.061,.061,lilac),(0,.385,.245*k,.002,.002,white)])
save("Luna")
# The black funeral skiff of the drowned city. Inner lining and outer
# shell meet on a braided gunwale. The lanterns are a separate light pass.
def keel(i,j,a):
    u=i/32*2-1
    half=(1-u*u)**.82
    w=.62*half*cos(a)
    h=.13+.46*(cos(a)**2)+.61*(u**6)+.088*sin(a)
    return ((u*1.71,w,h), lilac if j%8==0 else (dusk if j<8 else ink))
surface(16,32,keel)
for k in (-1,1):
    sweep([(k*1.53,0,.58,.014,.018,dusk),(k*1.71,0,.83,.139,.114,amethyst),
           (k*1.83,0,1.29,.088,.064,lilac),(k*1.71,0,1.49,.004,.003,white)])
    for j in range(6):
        u=(j-2.5)*.25
        sweep([(u*1.71,0,.07,.028,.038,dusk),(u*1.71,k*.37*(1-u*u),.21,.041,.033,amethyst),
               (u*1.71,k*.65*(1-u*u),.62,.024,.027,lilac)],5)
save("Ferry","ice")
for k in (-1,1):
    bead((k*1.65,0,1.24),(.072,.072,.142),aqua)
    rows=[]
    for i in range(25):
        u=i/12-1
        rows.append((u*1.71,k*.62*(1-u*u)**.82,.622+.61*u**6,.024,.024,lilac))
    sweep(rows)
save("Lantern")
# Six-sided dark steel tiles. Concentric brass bosses catch the light
# on both sides, so the wearer sees stamped metal inside the links.
sweep([(-.097,0,0,.008,.008,red),(-.059,0,0,.327,.31,gold),(-.041,0,0,.36,.33,coal),
       (.04,0,0,.36,.33,coal),(.053,0,0,.327,.31,gold),(.092,0,0,.008,.008,red)],6)
for k in (-1,1):
    hoop(.19,.013,gold,.081*k,True)
    bead((.098*k,0,0),(.064,.063,.063),sun)
    for j in range(6):
        bead((.062*k,.286*cos(j*pi/3),.264*sin(j*pi/3)),(.014,.02,.02),gold,6)
save("Scute","ice")
# A ferryman's obol. Each side is embossed with a skull and hour marks.
sweep([(-.07,0,0,.003,.003,gold),(-.06,0,0,.37,.37,red),(-.04,0,0,.42,.42,sun),
       (.04,0,0,.42,.42,gold),(.06,0,0,.37,.37,red),(.07,0,0,.003,.003,gold)],18)
for k in (-1,1):
    hoop(.33,.014,sun,.063*k,True)
    bead((k*.076,0,.05),(.044,.172,.17),gold)
    bead((k*.076,0,-.074),(.043,.118,.139),gold)
    for j in (-1,1): bead((k*.119,j*.07,.049),(.023,.055,.064),ink)
    for j in range(12): bead((k*.071,.281*cos(j*pi/6),.281*sin(j*pi/6)),(.016,.017,.017),sun,6)
save("Obol")
sweep([(0,0,-.43,.015,.01,dusk),(0,0,-.4,.48,.48,lilac),(0,0,-.33,.49,.49,amethyst),
       (0,0,-.13,.31,.31,ink),(0,0,.21,.27,.27,dusk),(0,0,.36,.23,.23,amethyst),(0,0,.44,.01,.01,dusk)],20)
for h,rad in ((-.27,.43),(.19,.28)):hoop(rad,.021,lilac,h)
bead((0,0,-.48),(.106,.106,.128),lilac)
save("Mute")
bank.save()
