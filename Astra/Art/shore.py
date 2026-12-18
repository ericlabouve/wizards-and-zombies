"""Astra's World. Sculpt four consecutive horizons and the world after the clock.
Run with Blender from Nightward. All lengths are metres. Player +north is Blender +Y.
"""
from pathlib import Path
from functools import lru_cache
import sys, json, random
from math import sin,cos,tau,pi,exp,sqrt,atan2,hypot
from mathutils import noise,Vector
sys.path.insert(0,str(Path(__file__).resolve().parent))
from meshbank import Bank
bank=Bank('shore')
root=Path(__file__).resolve().parents[2]
ledges=json.loads((root/'Web/orreryShoals.json').read_text())
rng=random.Random(994)
R=rng.random
def ease(x):
    x=max(0,min(1,x))
    return x*x*(3.-2*x)
def ground(x,y):
    quay=ease((-y-11)/7)
    return 3.12*ease((y-1)/12)-1.14*quay+(1.24*ease((-7-x)/7)-.76*ease((x-7)/7))*(1-quay)
@lru_cache(None)
def dye(h):
    return tuple((c/255)**2.2 for c in bytes.fromhex(h))
def color(c,light=1):
    a=dye(c) if isinstance(c,str) else c
    return tuple(min(1,max(0,light*n)) for n in a)
def mix(c,d,k):
    a=dye(c) if isinstance(c,str) else c
    b=dye(d) if isinstance(d,str) else d
    return tuple(i+(j-i)*k for i,j in zip(a,b))
def pat(x,y,s=1):
    return noise.noise((s*x,s*y,7.87),noise_basis='PERLIN_ORIGINAL')
class Mesh:
    def __init__(self):
        self.v=[];self.c=[];self.f=[]
    def pt(self,v,c):
        self.v.append(tuple(v));self.c.append(color(c))
        return len(self.v)-1
    def grid(self,w,h,fn,rev=False,closed=False):
        start=len(self.v)
        for j in range(h+1):
            for i in range(w+1):
                p,c=fn(i/w,j/h)
                if not closed or i<w:self.pt(p,c)
        stride=w if closed else w+1
        for j in range(h):
            for i in range(w):
                a=start+j*stride+i;b=a+stride
                step=1 if i+1<stride else 1-stride
                self.f.append((a,b,b+step,a+step) if rev else (a,a+step,b+step,b))
    def shell(self,name,finish='matte',smooth=True):
        print(name,len(self.v),len(self.f),flush=True)
        bank.add('S'+name,self.v,self.f,self.c,finish=finish,smooth=smooth)
    def box(self,x,y,z,w,d,h,c,angle=0):
        ca,sa=cos(angle),sin(angle)
        s=len(self.v)
        for l in (-1,1):
            for i,j in ((-1,-1),(1,-1),(1,1),(-1,1)):
                self.pt((x+.5*(i*w*ca-j*d*sa),y+.5*(j*d*ca+i*w*sa),z+.5*h*l),color(c,.82+.18*l))
        for q in ((0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)):
            self.f.append(tuple(i+s for i in q))
    def bulb(self,x,y,z,r,h,c,n=8):
        self.grid(n,max(4,n//2),lambda u,v:((x+r*cos(tau*u)*sin(.01+v*(pi-.02)),y+r*sin(tau*u)*sin(.01+v*(pi-.02)),z-h*cos(pi*v)),color(c,.52+.48*v)))
    def band(self,x,y,z,r,b,h,c,n=12,flute=0):
        self.grid(n,1,lambda u,v:((x+cos(tau*u)*(r+(b-r)*v+flute*cos(pi*u*n)),y+sin(tau*u)*(r+(b-r)*v+flute*cos(pi*u*n)),z+h*v),color(c,.77+.23*v)))
    def ring(self,x,y,z,r,w,c,n=32,vertical=False,sides=6,start=0,span=tau):
        def section(u,v):
            a=start+span*u;b=v*tau
            X,Y,Z=(r+w*cos(b))*cos(a),(r+w*cos(b))*sin(a),w*sin(b)
            return ((x+X,y-Z,z+Y) if vertical else (x+X,y+Y,z+Z)),color(c,.81+.19*sin(a*3))
        self.grid(n,sides,section)
    def branch(self,p,q,r,b,col,n=7):
        start=Vector(p);end=Vector(q);d=(end-start).normalized()
        a=d.orthogonal().normalized();k=d.cross(a)
        self.grid(n,1,lambda u,v:(start+(end-start)*v+(a*cos(tau*u)+k*sin(tau*u))*(r+(b-r)*v),color(col,.67+.33*v)))
    def bed(self):
        self.v=[(x,y,z+ground(x,y)) for x,y,z in self.v]

# The five atmospheric palettes describe the arc across the horizon, zenith, warm rim, cloud cover and celestial disc.
SKY=[
 ('584f5d','0b1222','fdac74','243549','181124'),
 ('316574','07202a','acfef6','195262','082333'),
 ('643843','110f21','ff975b','462633','241823'),
 ('b78588','131627','ffbc98','5e667f','18273f'),
 ('ffe6aa','2d6593','ffe6ae','eaf4ee','fff9cc')]
def firmament(j):
    dusk,deep,fire,cloud,disc=SKY[j]
    a=Mesh();stars=Mesh()
    def sweep(u,v):
        az=(u-.5)*tau
        phi=-.44+v**1.45*2.007
        x,y,z=sin(az)*cos(phi),cos(az)*cos(phi),sin(phi)
        X,Y=x/(.26+abs(z)),y/(.26+abs(z))
        vapour=pat(X,Y,2)+.46*pat(X,Y,6)+.21*pat(X,Y,16)+.14*pat(X,Y,26)
        if j==1:vapour+=.23*sin(29*az+5*z+3*vapour)
        w=.21+.77*ease(3.5*z)+.23*vapour
        c=mix(dusk,deep,min(1,max(0,w)))
        c=mix(c,cloud,.8*ease(.38+1.9*vapour))
        spread=(x*x+(y-.98)**2+(z-.21)**2)
        scatter=exp(-5*spread)
        if j!=4:
            density=ease(.36+1.48*vapour+.21*sin(44*z+6*X+3*vapour))
            aurora=exp(-280*(z-.23-.065*sin(9*X+1.17+3*Y)-.085*vapour)**2)
            c=mix(c,fire,(.047+.12*max(vapour,0))*scatter+.13*exp(-190*(z-.037)**2))
            c=mix(c,deep,density*.83)
            c=mix(c,fire,.088*aurora*(1-density))
            c=color(c,.61+.45*(1-density))
        else:c=mix(c,fire,.26*scatter)
        c=mix(c,fire,(.83 if j!=3 else .19)*exp(-141*spread))
        return (260*x,260*y,260*z),c
    a.grid(338,117,sweep,closed=True)
    if j!=4:
        for _ in range(480):
            t=R()*tau;f=.08+R()*1.39;v=R()**4
            x,y,z=215*cos(t)*cos(f),215*sin(t)*cos(f),215*sin(f)
            s=.043+v*.19
            a.f.append(tuple(a.pt((x+dx*cos(t),y-dx*sin(t),z+dz),mix(cloud,'f7fff8',.23+.74*v)) for dx,dz in [(-s,0),(0,-s),(s,0),(0,s)]))
    # Eclipse corona against the cloud bank. On the White Strand a huge dark planet eclipses the smaller star.
    x=(-57 if j==3 else 0)
    r=42 if j==3 else (11 if j==4 else 12)
    z=58 if j==3 else 45
    def body(u,v):
        sh=.14+.74*(.5+.5*cos(u*tau+1.04))**3
        sh*=.74+.41*pat(v*cos(u*tau),v*sin(u*tau),8)
        return (x+r*v*cos(u*tau),192,z+r*v*sin(u*tau)),mix(disc,fire,sh*(v**14)*.49)
    a.grid(84,8,body)
    a.grid(84,3,lambda u,v:((x+r*(1+.065*v)*cos(u*tau),192.005,z+r*(1+.065*v)*sin(u*tau)),mix('fffadb',fire,v)))
    a.shell('Vault'+str(j),'sky')
    stars.ring(x,191.89,z,r*1.002,.10 if j==3 else .21,fire,96,True)
    stars.shell('Corona'+str(j),'glow')
    if j==1:
        # Curving illuminated ribs on the inverted surface.
        f=Mesh()
        for i in range(24):
            r=4+i*3.21
            f.grid(65,2,lambda u,v:(((r+v*.89)*cos(tau*u),(r+v*.89)*sin(tau*u),18+r*.21+2*sin(u*9*tau+r*.28)),mix('143d52','5ba7b5',.32+.24*sin(tau*u*5)+.20*sin(u*tau*7+v*3))))
        f.shell('Torus','sky')

# Floor inlaid with mother-of-pearl, inverted surf, brass sectors, salt or grass.
def floor(j):
    a=Mesh();seams=Mesh()
    def patch(u,v):
        x=48.02*(u-.5);y=48.02*(v-.5)
        # Jitter intermediate vertices to break up axis-aligned sampling of tendrils.
        if 0<u<1 and 0<v<1:
            x+=.18*(R()-.5);y+=.18*(R()-.5)
        n=pat(x,y,.31)+.42*pat(x,y,1.59)
        grain=pat(x,y,1.38)+.48*pat(x,y,2.8)
        ripple=sin(5.6*y+1.5*sin(2.4*x)+3*n)
        low=sin(3.96*x+3*n-y*.82)
        texture=grain*.64+ripple*.18+low*.14
        t=pat(x,y,.097)
        w=x-1.99*sin(.40*y)
        z=ground(x,y)
        light=.88+.39*n+.21*t+R()*.13+.57*texture
        if j==0:
            h=abs(sin(.33*x+.1*y+1.2*t))+.11*n
            base=mix('101925','47454a',.57+.32*n)
            c=mix('102736',base,ease((h-.36)*4))
            c=mix(c,'b0d5c2',ease(1-abs(h-.435)*5)*(.46+.26*n))
        elif j==1:
            d=abs(w+2*t+1.6*sin(x*.36)*cos(y*.44))
            c=mix('0a293b','62959a',ease((d-1.3)*.84))
            c=mix(c,'b2ead9',ease(.43+2*n+.42*t)*.39)
        elif j==2:
            r=hypot(x,y)
            k=sin(r*7+3*t)*.084
            c=mix('30202a','925445',.47+k+.22*n+.13*t)
        elif j==3:
            d=min(abs(w*1.4+1.45*t+sin(y*.16)*3),abs(y+.46*x+4+2*sin(x*.29)+1.6*t))
            c=mix('23334e','999ab8',ease((d-.34)*.58))
            c=mix(c,'ecdccd',ease(.43+1.21*n+.48*t)*.74)
            c=mix(c,'fff0dc',ease(1-abs(d-1.65)*1.45)*.52)
            c=mix(c,'5e5c79',ease((.17-abs(sin(.74*x-.25*y+1.55*t+n))) * 5)*.61)
        else:
            c=mix('17473b','8bb64c',ease(.54+t+.26*n))
            c=mix('267b8c',c,ease(abs(w)-1.35))
        relief=(.027,.042,.007,.039,.065)[j]
        return (x,y,z-.018+relief*texture),color(c,light)
    a.grid(144,144,patch)
    a.shell('Floor'+str(j),('ice','matte','metal','matte','matte')[j])
    if j==0:
        # Pearlway. Each course is a fan of fluted, overlapping shell scales.
        def plate(x,y,z):
            return x+1.99*sin(.4*y),y,z
        for i in range(62):
            for k in range(-3,4):
                def tile(u,v):
                    x=(k+.98*(u-.5))*.515
                    y=-24+(i+.983*v)*48/62+.26*cos(x*1.6)+.042*sin(u*pi)
                    rim=min(u,v,1-u,1-v)
                    wave=.5+.5*cos(12*pi*u+.46*v)
                    base=mix('143741','6899a3',.48+.23*sin(19*k+37*i)+.11*wave)
                    sheen=mix(base,'dfba83',.82*exp(-42*rim)+.14*wave)
                    return plate(x,y,.028+.035*ease(rim*10)+.006*wave),color(sheen,.67+.37*v)
                seams.grid(8,5,tile)
        for sign in (-1,1):
            for off,r,col in [(1.806,.045,'b39464'),(1.86,.08,'0e1d28'),(1.958,.022,'d1ae6b')]:
                seams.grid(250,1,lambda u,v:(plate(sign*(off+v*r),48*u-24,.044),col))
        for i in range(32):
            y=-23.25+i*1.5
            for sign in (-1,1):
                for k in range(2):
                    x=sign*(1.902+.036*k)+1.99*sin(.4*y)
                    seams.bulb(x,y,.052,.046-k*.019,.024,'e6c48e',6)
    elif j==2:
        for k,r in enumerate([3.7,7.45,14.6,20.9]):
            for i in range(3):
                track=r+.072*i*i
                seams.grid(288,1,lambda u,v:((cos(tau*u)*(track+v*.066),sin(tau*u)*(track+v*.066),.021),('ffcb87','83513f','d59355')[i]))
            for i in range(120):
                angle=tau*i/120;dx,dy=cos(angle),sin(angle)
                seams.box(dx*(r+.53),dy*(r+.53),.013,.29 if i%5 else .46,.075,.047,'e1aa6d',angle)
            for i in range(19):
                ang=tau*i/19;dx,dy=cos(ang),sin(ang)
                seams.grid(22,1,lambda u,v:((dx*(r-3.07+2.98*u)-dy*v*.058,dy*(r-3.07+2.98*u)+dx*v*.058,.014),'1d1c29'))
    else:
        for _ in range(355):
            x,y=R()*48-24,R()*48-24;s=.026+.105*R()**3
            c=('92a68c','a0e8eb','73403c','efdbb4','99c858')[j]
            start=len(seams.v)
            for dx,dy,z in [(s,0,0),(0,s*.68,0),(-s,0,0),(0,-s*.68,0),(0,0,s*.88)]:
                seams.pt((x+dx,y+dy,z),color(c,.72+R()*.33))
            seams.f.extend([(start+i,start+(i+1)%4,start+4) for i in range(4)])
    dress(j,seams)
    seams.bed()
    seams.shell('Line'+str(j),'metal' if j in (0,2) else 'matte',True)


def dress(j,m):
    # Shallow relief catches the backlight. Each shore has different currents.
    if j in (0,1,3):
        accents=[('192f3d','789e9d','d4c69f'),('112e3d','487d79','9ceece'),None,
                 ('343852','7f7794','e9c8ba')][j]
        for i in range(125):
            x,y=R()*44-22,R()*44-22
            angle=.26+pat(x,y,.29)*3
            if j==3: angle+=i%3*2*pi/3
            length=1.61+R()*2.6
            width=(.019+.07*R())*(1.36 if j!=3 else .74)
            n=11 if j!=3 else 8
            def trace(x,y,angle,length,width,n):
                start=len(m.v)
                for step in range(n+1):
                    t=step/n;g=width*(.08+sin(t*pi))*(.65+.98*R())
                    turn=angle+(.55*R()-.28)*(2 if j==3 else 1)+.66*sin(t*4)
                    dx,dy=cos(turn),sin(turn)
                    x+=dx*length/n; y+=dy*length/n
                    for h,c in enumerate(accents):
                        w=g*(h-1)
                        m.pt((x-dy*w,y+dx*w,.007+(.014+.021*R() if h==1 else 0)),color(c,.72+.36*R()))
                    if step:
                        a=start+(step-1)*3
                        m.f.extend([(a,a+3,a+4,a+1),(a+1,a+4,a+5,a+2)])
                    if step==n//2 and j==3 and n>5:
                        split=(x,y,turn+.71,.61*length,width*.71,4)
                if j==3 and n>5:trace(*split)
            trace(x,y,angle,length,width,n)
        for i in range(159):
            x,y=R()*46-23,R()*46-23
            if abs(x-1.99*sin(.4*y))<2.1: continue
            for t in range(7):
                x+=.29*(R()-.5); y+=.53*(R()-.5)
                h=(.1+.69*R()**2)*(.48 if j==3 else 1)
                w=.035+.089*R()
                # Blackshore shell fragments, fronds in the drowned court, shards in the salt.
                if j==1:
                    dx,dy=.14*R()-.018,.124*R()-.036
                    a=len(m.v)
                    for k in range(3):
                        for sign in (-1,1):
                            m.pt((x+dx*k+sign*w*(1-k*.476),y+dy*k,k*.5*h-.03),('133844','268477','7fd6b3')[k])
                    m.f.extend([(a,a+1,a+3,a+2),(a+2,a+3,a+5,a+4)])
                else:
                    a=len(m.v)
                    for k in range(4):
                        t=tau*k/4
                        m.pt((x+cos(t)*w,y+sin(t)*w,-.017),accents[k%2])
                    m.pt((x+w*1.38,y+.67*w,h*(.34 if j==0 else 1)),accents[2])
                    for k in range(4):
                        m.f.append((a+k,a+(k+1)%4,a+4))
    elif j==2:
        for i in range(7):
            r=1.06+i*3.32
            for k in range(12):
                t=tau*k/12+.12*i
                m.grid(18,1,lambda u,v:((cos(t+u*.446)*(r+.02*v),sin(t+u*.446)*(r+.02*v),.017),'d7a666'))
                dx,dy=cos(t),sin(t)
                m.grid(12,1,lambda u,v:((dx*(r+u*3.29)-dy*v*.035,dy*(r+u*3.29)+dx*v*.035,.011),'231c29'))
                for side in (-1,1):
                    m.grid(7,1,lambda u,v:((dx*(r+u*.82)-dy*side*(u*.42+v*.047),dy*(r+u*.82)+dx*side*(u*.42+v*.047),.015),'cea36b'))
    else:
        for i in range(360):
            x,y=R()*47-23.5,R()*47-23.5
            if abs(x-1.99*sin(.4*y))<1.65:continue
            for k in range(4):
                t=tau*k/4;u=.095+.21*R()
                m.f.append(tuple(m.pt((x+cos(t+r)*d,y+sin(t+r)*d,h),c) for r,d,h,c in
                    [(0,0,-.021,'285637'),(-.36,u,.069,'4f8b45'),(.039,u*1.82,.176,'aacf5a'),(.32,u,.079,'78a448')]))

def outliers(j):
    a=Mesh();m=Mesh()
    dark,light=[('132436','c3dbd9'),('103942','9edde3'),('241823','d57547'),('666881','ffdcb3'),('418456','90d974')][j]
    # Polar apron with a square inner coastline. Match the same sloping shore lip as the playable patch.
    def apron(u,v):
        p=u*tau
        dx,dy=cos(p),sin(p)
        d=23.96/max(abs(dx),abs(dy))
        r=d+v*v*126
        x,y=r*dx,r*dy
        k=pat(x,y,.092)+.37*pat(x,y,.48)
        edge=ground(d*dx,d*dy)-.09
        if j==2:
            z=edge-v*36;w=.67*(.49+.37*sin(31*p)**4)
        else:
            n=.53+sin(1.22*y+.39*x+2*k)*.145+k
            high=(1,2,1,4,1)[j]
            z=edge+min(1,7*v)*(.21+(n-.79)*high)-2*v
            w=min(1,.105+.72*ease((n-.86)*2)+.13*k+.21*v)
        return (x,y,z),mix(dark,light,w)
    a.grid(152,41,apron,closed=True)
    for k in range(116):
        t=tau*k/116
        x=cos(t);y=sin(t);r=(28+R()*14)/max(abs(x),abs(y))
        height=(2+6*R()**2)*(1 if j!=3 else .45)
        if j==2:
            w=1.1+R()*2
            m.band(r*x,r*y,-19,w,w*.8,14+height,'613f43',8)
            m.band(r*x,r*y,height-5,w*.85,.02,.8,'d9a072',8)
        else:
            if j==1 and k%9==0 and abs(x)>.26:
                x,y=x*r,y*r
                for l in range(9):
                    m.ring(x,y,l*4.2,1.55,.28,'2d3c42',12,True)
                    m.branch((x,y,l*4.2+1.47),(x,y,l*4.2+2.75),.31,.31,'516468',6)
                continue
            distort=1-.76*exp(-42*x*x)
            x,y=x*r,y*r
            height*=distort
            radius=1.8+R()*2.6
            def crag(u,v):
                s=radius*(1-.56*v-.28*v**6)*(.79+.19*sin(u*tau*3)+.24*R())
                return (x+s*cos(tau*u)-v*1.6,y+s*sin(tau*u),-5+(6+height)*v+v*.44*sin(u*3*tau)),mix(dark,light,v**7*(.09+.19*R()))
            a.grid(8,3,crag,closed=True)
            a.f.append(tuple(range(len(a.v)-8,len(a.v))))
    if j!=2:
        for l in [55,78]:
            # Eroded cirques. Sample on a circle so the crest is continuous
            # at the join. Keep a saddle open underneath the eclipse.
            def ridge(u,v):
                t=tau*u
                x,y=cos(t),sin(t)
                q=l*.179
                def strata(f,z=0):
                    return noise.noise((x*f+q,y*f-q,v*z+q),noise_basis='PERLIN_ORIGINAL')
                mantle=strata(4,1.5)
                fold=strata(23,2.5)
                cut=abs(strata(62,5)+.22*strata(124,10))
                seam=strata(97,22)
                crest=14+14*mantle+7*strata(11,1)+4.8*fold-3*cut+1.4*seam
                gap=1-.84*exp(-28*x*x)
                crest*=gap*(.56 if j==3 else 1.)*(.87 if l==55 else 1.22)
                r=l+v*16+5*mantle+2*fold+1.2*cut
                z=-7+v*(9+crest)+.23*seam
                cap=ease((v-.83+.092*fold+.075*seam+.046*mantle)*6)
                flute=.43+.23*fold-.55*cut+.11*seam
                mist=.09 if l==78 else .026
                tint=mist+.16*max(0,flute)+(.34 if j in (0,3) else .14)*cap*max(.13,flute+.25)
                return (r*x,r*y,z),mix(dark,light,tint)
            a.grid(768,15,ridge,True,True)
            # Preserve the deterministic distribution of the later groups.
            for _ in range(381*7):R()
    a.shell('Surf'+str(j),'ice' if j<2 else 'matte')
    if len(m.f):m.shell('Bastion'+str(j),'metal')

def banks(j):
    a=Mesh();m=Mesh()
    dark,light=[('243440','687785'),('163544','79cec9'),('261c28','c4895d'),('545a7c','fff0d6')][j]
    for x,z,w,h in ledges[j]:
        y=-z
        if j==2:
            for u,s,c in [(-.46,1.18,'422d34'),(.72,.105,'bf874f'),(.825,.1,'4f4143')]:
                m.box(x,y,u+s*.5,w,h,s,c)
            for s in (-1,1):
                m.box(x+s*(w/2-.13),y,.929,.055,h-.24,.02,'d8a255')
                m.box(x,y+s*(h/2-.13),.929,w-.24,.055,.02,'d8a255')
                for d in (-1,1):
                    m.bulb(x+s*(w/2-.23),y+d*(h/2-.23),.943,.058,.039,'e7ae6c',5)
            continue
        nx,ny=max(1,round(w/.85)),max(1,round(h/.85))
        for i in range(nx):
            for k in range(ny):
                px=x+((i+.5)/nx-.5)*w;py=y+((k+.5)/ny-.5)*h
                crest=.82+pat(px,py,.39)*.46+.91*R()
                def rock(u,v):
                    t=u*tau+pi/4
                    scale=(.675+.18*R())*min(1,.012+(1-v)*4.65)
                    dz=min(1.0,1.235*v)
                    layer=.174*sin(18*v+1.21*cos(t)+px*.61)+.148*R()+.16*sin(4*t+px)
                    return (px+cos(t)*w/nx*scale+.13*(dz-.5),py+sin(t)*h/ny*scale-.13*(dz-.5),
                            -.55+dz*(.55+crest)+.17*R()-.215*cos(t)*dz*(1-v**14)),mix(dark,light,ease(.08+layer+.74*v**2))
                start=len(a.v)
                a.grid(8,6,rock,closed=True)
                a.f.append(tuple(start+48+k for k in range(8)))
    obj=m if j==2 else a
    obj.bed()
    obj.shell('Bank'+str(j),'metal' if j==2 else 'matte',j!=2)

def monuments():
    # One immense ribbed shell, split by the black tide.
    shell=Mesh()
    def ammonite(u,v):
        theta=1.96+u*tau*2.17
        phi=v*tau
        R0=exp(2.8*(u-1))
        # Chamber sutures bend around the whorl, coarser at the open lip.
        phase=17*theta+.96*cos(phi)+.31*sin(phi*4)+.13*sin(7*theta)
        lip=.115*max(0,sin(phase))**2+.017*sin(phase*3.04)
        lip+=.035*pat(theta,cos(phi)+sin(phi),3)+.014*sin(29*phi+theta)
        radius=R0*4.7*(1+lip)
        q=R0*7.33+radius*cos(phi)
        c=mix('262230','dfb480',max(.013,min(1,lip*6.48+.24*pat(u,v,34)+.12)))
        c=mix(c,'66a49c',max(0,.31*sin(phi*7+theta)+.16*pat(theta,phi,9)))
        return (q*cos(theta),radius*sin(phi),q*sin(theta)),c
    shell.grid(476,30,ammonite,rev=True,closed=False)
    # Cap the broken tube with a polished dark opening.
    def aperture(u,v):
        a1,_=ammonite(1,u);c,s=cos(1.96+tau*2.17),sin(1.96+tau*2.17)
        return (7.33*c*(1-v)+a1[0]*v,a1[1]*v,7.33*s*(1-v)+a1[2]*v),mix('101426','c69465',v**18)
    shell.grid(30,8,aperture,rev=True)
    # Mineral spines grow on individual ribs. Keep the exposed skyline
    # jagged at distance instead of drawing hundreds of tiny teeth.
    for i in range(24):
        t=.57+.018*i
        u=(round((1.96+t*tau*2.17)*17/tau)+.178)*tau/17
        u=(u-1.96)/(tau*2.17)
        if u>1:continue
        for side in (-1,1):
            p,_=ammonite(u,side*.084)
            normal=Vector((p[0],0,p[2])).normalized()
            h=.82*exp(2.8*(u-1))*(1+.17*sin(19*i))
            q=Vector(p)+h*(normal*.55+Vector((0,side*.38,0)))
            tip=q+h*(normal*.28+Vector((normal.z*.23,side*.14,-normal.x*.23)))
            shell.branch(p,q,.286*h,.143*h,'966444',7)
            shell.branch(q,tip,.149*h,.012*h,'ffd198',7)
    for j in range(2):
        def lip(u,v):
            k=1-.004*j-.0025*v
            p,_=ammonite(k,u)
            t=1.96+k*tau*2.17
            outward=Vector((cos(t)*cos(tau*u),sin(tau*u),sin(t)*cos(tau*u)))
            return Vector(p)+outward*(.018+.074*sin(pi*v)),mix('aa734b','ffe5bf',v)
        shell.grid(30,2,lip,rev=True)
    shell.shell('Fossil','metal')
    # Brass clockwork arcs on the dead world and its wreck.
    for fractured in (False,True):
        hoop=Mesh()
        for k,r in enumerate((1,.93,.866,.635)):
            start=.35+k*.29 if fractured else 0;span=4.21+k*.09 if fractured else tau
            hoop.ring(0,0,0,r,.024 if k==0 else .013,('c1854c','583330','e1ae74','976047')[k],96,True,6,start,span)
        for i in range(96):
            t=i*tau/96
            if fractured and not .55<t<4.29:continue
            r=.915 if i%8 else .809
            hoop.branch((cos(t)*.983,0,sin(t)*.983),(cos(t)*r,0,sin(t)*r),.009,.006,'bc864d',5)
            if i%8==0:
                hoop.branch((cos(t)*.899,0,sin(t)*.899),(cos(t)*.622,0,sin(t)*.622),.021,.012,'674448',7)
                hoop.bulb(cos(t)*.903,0,sin(t)*.903,.038,.038,'ffce93',7)
        hoop.shell('Hull' if fractured else 'Wheel','metal')
    ray=Mesh()
    def wings(u,v):
        x=(u-.5)*2;t=abs(x);w=1-t**.9
        y=(.48-v)*2.3*w+sin(t*pi)*.54-t*.82
        z=.32*t*t+.37*w*sin(v*pi)
        return (x*2.6,y,z),mix('133141','7fc8c9',.41+.34*sin(27*v+8*t)+.16*t)
    ray.grid(28,12,wings)
    ray.branch((0,-.2,.19),(.21,-3.52,-.45),.203,.01,'42888d')
    ray.shell('Ray','ice')
    # Sunken watchtowers, each still carrying its oil lamp.
    a=Mesh();m=Mesh()
    for r,b,z,h,c in [(2.71,2.13,-5,8,'132436'),(2.14,1.43,3,1,'b87f4b'),(1.38,1.15,4,4,'26313e'),(1.4,.045,8,2.7,'d69a5e')]:
        a.band(0,0,z,r,b,h,c,28,.14)
    for i in range(9):
        x,y=cos(tau*i/9),sin(tau*i/9)
        a.branch((x*1.88,y*1.88,3),(x*1.24,y*1.24,8),.29,.14,'b6824e')
    m.band(0,0,4.4,1.38,1.29,3.21,'ffa44c',16)
    a.shell('Belfry','metal');m.shell('Lamp','glow')

# Tideworks castings. Studies/tideworks.png and Studies/relics.png share a
# vocabulary of moon phases, hooked fins, black basalt and oxidised gold.
gold,light,bronze='d89a4f','ffe2a1','835032'
iron,night,jade='34444d','132337','207f7d'

def turn(a,profile,n=16,x=0,y=0,flute=0):
    # radius, elevation, metal. Join the profile so chamfers catch highlights.
    def surf(u,v):
        r,z,c=profile[round(v*(len(profile)-1))]
        r+=min(.8*r,flute)*cos(tau*u*n/2)
        return (x+r*cos(tau*u),y+r*sin(tau*u),z),c
    a.grid(n,len(profile)-1,surf,closed=True)

def jewel(a,x,y,z,r,c=light):
    # Octahedral rivet. No UV sphere on repeated gate modules.
    ids=[a.pt((x+r*i,y+r*j,z+r*k),color(c,.82+.18*k)) for i,j,k in
          [(1,0,0),(0,1,0),(-1,0,0),(0,-1,0),(0,0,1),(0,0,-1)]]
    for i in range(4):
        l,h=ids[i],ids[(i+1)%4]
        a.f.extend([(l,h,ids[4]),(h,l,ids[5])])

def tooth(a,p,q,w,d):
    # Hammered triangular ray with a raised ridge. d is the outward normal.
    v=Vector(q)-Vector(p)
    b=v.cross(Vector(d)).normalized()*w
    idx=[a.pt(o,c) for o,c in [(Vector(p)-b,bronze),(Vector(p)+b,gold),
        (q,light),(Vector(p)+Vector(d)*.68*w,light)]]
    a.f.extend([(idx[0],idx[1],idx[3]),(idx[2],idx[0],idx[3]),(idx[1],idx[2],idx[3])])

def seawall():
    a=Mesh()
    # Abutting modules are only 1.2m wide. Keep a clean waterline under the
    # overlapping nacre tiles and a single sweeping hook above each join.
    for x,w,z,c in [(-.31,.38,.54,iron),(.025,.28,.6,'24303d'),(.36,.37,.55,'1d2938')]:
        a.box(x,0,(z-.49)/2,w,.79,z+.49,c)
    a.box(0,0,1.008,1,.36,1.16,night)
    for z,w,h,c in [(.49,.82,.077,bronze),(.563,.59,.048,gold),(1.55,.49,.063,gold),(1.587,.445,.023,light)]:
        a.box(0,0,z,1,w,h,c)
    for s in (-1,1):
        for j in range(3):
            for i in range(3):
                x=(i-1)*.299
                def tile(u,v):
                    t=u*2-1
                    lip=.182*(1-t*t)**.66
                    z=.697+j*.306+v*(.255 if j==2 else .31)-lip*(1-v)
                    y=.197+.016*(1-v)+.037*(1-t*t)*(1-v)
                    c=('37494d','293f44','3a494b','314548')[(i+j*3)%4]
                    c=mix(c,'866646',.04+.035*sin(42*x+7*v+j+t*10))
                    return (x+.148*t,s*y,z),mix(c,night,.75*v+.22*abs(t))
                a.grid(4,2,tile,rev=s>0)
                a.grid(4,1,lambda u,v:((tile(u,0)[0][0],tile(u,0)[0][1]+s*.002,
                        tile(u,0)[0][2]+.018*v),bronze if v else night),rev=s>0)
        a.ring(0,s*.42,.34,.075,.016,bronze,9,True,3)
        a.box(0,s*.42,.465,.075,.034,.143,bronze)
        for k in (-1,1):
            jewel(a,.374*k,s*.41,.486,.027)
        jewel(a,0,s*.42,.417,.033)
    # Dorsal blade, with an oxidised central strip bordered in brass.
    profile=[(.5,.49,.081,.31),(.5,1.53,.077,.27),(.52,1.73,.078,.2),
             (.595,1.92,.065,.138),(.715,2.033,.038,.08),(.84,2.07,.002,.002)]
    def blade(u,v):
        x,z,w,d=profile[round(v*5)]
        i,j,c=[(-1,0,gold),(-.75,-1,light),(-.48,-1.05,bronze),(0,-1.13,night),
            (.55,-1.05,bronze),(.76,-1,light),(1,0,gold),(.76,1,light),(.48,1.05,bronze),
            (0,1.13,night),(-.48,1.05,bronze),(-.75,1,light)][round(u*12)%12]
        return (x+w*i,j*d,z),c
    a.grid(12,5,blade,closed=True)
    for s in (-1,1):
        for i in range(4):
            jewel(a,.5,s*(.34-.011*i),.71+.236*i,.034,gold)
    a.shell('Fence','matte',False)

def lighthouse():
    a=Mesh();m=Mesh()
    turn(a,[(.506,-.32,night),(.489,.12,iron),(.505,.15,gold),(.501,.175,bronze),(.47,.31,iron),(.421,.352,bronze),(.401,.365,gold),
            (.397,.4,night),(.261,2.28,iron),(.289,2.31,gold),(.372,2.35,bronze),
            (.377,2.39,light),(.2,2.43,night),(.02,2.43,iron)],24,flute=.021)
    for i in range(12):
        t=i*tau/12;x,y=cos(t),sin(t)
        a.branch((x*.407,y*.407,.36),(x*.271,y*.271,2.29),.054,.035,night,6)
        if i%3==0:
            a.branch((x*.457,y*.457,.36),(x*.304,y*.304,2.29),.024,.012,gold,6)
            for j in range(5):
                z=1.48+j*.16;r=.393-.012*j
                jewel(a,x*r,y*r,z,.052-.005*j,light)
            for j in range(6):
                u=j/6;r=.34+.143*sin(2.5*u);r2=.34+.143*sin(2.5*(u+1/6))
                a.branch((x*r,y*r,2.35+.5*u),(x*r2,y*r2,2.35+.5*(u+1/6)),.038*(1-u),.038*(1-u-1/6)+.002,gold,5)
        a.branch((x*.24,y*.24,2.4),(x*.21,y*.21,2.72),.02,.012,bronze,6)
    m.band(0,0,2.385,.215,.177,.338,'ffb35d',12)
    # Faceted witchlight plume, anchored to the beacon cap.
    def fire(u,v):
        w=.093*(1-v)**.9+.001
        return (.084*sin(6*v)*v+w*cos(tau*u),w*sin(tau*u),2.847+.215*v),mix('0c8898','9bffdc',1-v)
    m.grid(7,6,fire,closed=True)
    for j in range(4):
        t=j*pi/2;x,y=cos(t),sin(t)
        a.branch((x*.364,y*.364,.15),(x*.346,y*.346,.435),.154,.109,iron,6)
        a.branch((x*.354,y*.354,.435),(x*.287,y*.287,.511),.109,.025,gold,6)
        jewel(a,x*.46,y*.46,.412,.047,gold)
    turn(a,[(.31,2.703,gold),(.315,2.728,light),(.224,2.75,bronze),(.062,2.87,night),
            (.019,2.89,gold)],24,flute=.015)
    a.shell('Tower','metal',False);m.shell('Light','glow')

def sealed_gate():
    a=Mesh()
    turn(a,[(.11,-.28,night),(.118,.238,bronze),(.161,.263,light),(.151,.344,bronze),
        (.097,.369,gold),(.078,1.32,night),(.114,1.37,gold),(.13,1.53,gold),
        (.086,1.61,bronze),(.062,2.405,night),(.119,2.461,light),(.114,2.52,gold),
        (.061,2.57,iron),(.193,2.68,bronze),(.01,2.997,light)],12,flute=.011)
    for z in (.31,1.455):
        a.box(0,0,z,1.06,.104,.092,bronze)
        a.box(0,0,z+.045,1.068,.117,.019,light)
        for s in (-1,1):
            jewel(a,0,s*.137,z,.065)
            a.branch((s*.08,0,z+.305),(s*.46,0,z+.035),.058,.016,gold,6)
            a.branch((s*.11,0,z-.18),(s*.46,0,z-.034),.052,.016,gold,6)
    for s in (-1,1):
        a.branch((0,s*.08,.353),(0,s*.059,2.5),.019,.013,gold,6)
        a.branch((0,0,2.293),(.37*s,0,2.745),.049,.004,'deb165',6)
    a.shell('Tooth','metal')
    a=Mesh();g=Mesh()
    a.branch((0,-.127,0),(0,.127,0),.752,.752,iron,64)
    for s in (-1,1):
        def dial(u,v):
            t=tau*u;r=.001+.722*v
            return (r*cos(t),s*(.129+.054*(1-v)),r*sin(t)),mix('ae7039','52332c',v**.5+.1*sin(12*t))
        a.grid(48,4,dial,rev=s<0,closed=True)
        for r,w,c in ((.185,.027,gold),(.34,.008,gold),(.459,.015,bronze),(.631,.009,gold),
                    (.718,.042,gold),(.787,.023,light)):
            a.ring(0,s*(.19-.052*r),0,r,w,c,40,True,4)
        for i in range(48):
            t=i*tau/48;x,z=cos(t),sin(t)
            def pos(r,h=.153):return (x*r,s*h,z*r)
            a.branch(pos(.541 if i%4==0 else .593),pos(.646),.01,.008,light,4)
            if i%2:continue
            end=1.274 if i%12==0 else 1.09 if i%4==0 else .934
            tooth(a,pos(.736,.13),pos(end,.024),.077,(0,s,0))
            jewel(a,*pos(.689,.179),.026,light)
        for i in range(9):
            t=pi*(.42+i*.15)
            r=.062+.012*sin(pi*i/8)
            p=(.535*cos(t),s*.165,.535*sin(t))
            a.bulb(*p,r,.95*r,'243347',8)
            a.ring(p[0],p[1],p[2],r,.009,light,10,True,3)
            # Waxing to waning across the engraved brass dial.
            if i:
                def phase(u,v):
                    d=pi*(.02+.96*u);k=.5*(1-cos(i*pi/8))
                    return (p[0]+s*r*sin(d)*(1-1.96*k*v),s*(.166+r),p[2]+r*cos(d)),light
                a.grid(8,1,phase,rev=s<0)
        tooth(a,(0,s*.258,0),(.616*s,s*.251,.438),.064,(0,s,0))
        a.branch((0,s*.16,0),(0,s*.281,0),.157,.117,gold,18)
        g.bulb(0,s*.252,0,.117,.117,'68ffea',14)
        g.ring(0,s*.201,0,.235,.011,'ffcc6a',36,True,5)
    a.shell('Lock','metal');g.shell('Key','glow')

def compass():
    # SCarve rotates freely over LPlate. The moving game-state marks run
    # from radius 1.57 to 1.91, at .12 m. Leave this annulus clear.
    a=Mesh()
    for r,w,c in [(.569,.017,gold),(.741,.016,bronze),
                  (1.17,.019,gold),(1.35,.013,light),(1.482,.024,bronze)]:
        a.ring(0,0,.071,r,w,c,64,sides=5)
    for i in range(60):
        t=i*tau/60;x,y=cos(t),sin(t)
        if i%5:a.branch((1.35*x,1.35*y,.072),(1.458*x,1.458*y,.072),.014,.009,gold,4)
        else:
            jewel(a,1.391*x,1.391*y,.071,.048)
            for sign in (-1,1):
                q=t+.092*sign
                a.branch((1.356*x,1.356*y,.079),(1.15*cos(q),1.15*sin(q),.079),.022,.009,gold,4)
    # A mechanical moon train rides over LPlate's fixed compass points.
    # The opposite half carries the counterweight and an open flight of stars.
    def train(u,v):
        t=pi*(1+u)
        r=.957+(.069+.129*sin(u*pi))*cos(v*tau)
        return (r*cos(t),r*sin(t),.074+.015*sin(v*tau)),mix(gold,bronze,.2+.19*cos(41*t))
    a.grid(48,6,train)
    for i in range(1,10):
        t=i*pi/10
        x,y=.957*cos(t),.957*sin(t)
        r=.072+.023*(i%2)
        for k in range(4):
            tooth(a,(x,y,.076),(x+r*cos(k*pi/2),y+r*sin(k*pi/2),.076),.019,(0,0,1))
    for i in range(13):
        t=pi*(1+i/12)
        r=.051+.052*sin(i*pi/12)
        x,y=cos(t),sin(t)
        a.bulb(.957*x,.957*y,.094,r,.01,night,10)
        a.ring(.957*x,.957*y,.101,r,.011,gold,12,sides=4)
        if 0<i<12:
            def moon(u,v):
                q=pi*(.02+.96*u);k=1-cos(pi*i/6)
                return (.957*x+r*(1 if i<=6 else -1)*sin(q)*(1-.98*k*v),
                        .957*y+r*cos(q),.107),light if v else gold
            a.grid(10,1,moon,rev=i<=6)
    a.shell('Carve','metal')

def treasure():
    a=Mesh();g=Mesh()
    # Split timber courses. The dark bands at each end form shadow seams.
    a.box(0,0,.362,1.448,.81,.664,'111a26')
    for j in range(6):
        for s in (-1,1):
            def board(u,v):
                x=u*1.5-.75;z=.045+j*.102+.099*v
                grain=pat(x*.49,z,40)+.34*sin(v*41+x*.6)+.16*sin(9*x+v*29)
                base=mix(night,'5a5355',.35+.29*grain)
                return (x,s*(.437+.003*grain),z),color(base,.42+.75*sin(v*pi)**.5)
            a.grid(16,5,board,rev=s>0)
    for z in (.061,.602,.672):
        a.box(0,0,z,1.55,.95,.048,bronze)
        a.box(0,0,z+.018,1.562,.958,.013,gold)
    for i in range(14):
        def slat(u,v):
            t=pi*(i+.979*v)/14
            grain=pat(u*.47,t,12)
            return (1.49*(u-.5),.442*cos(t),.68+.36*sin(t)),mix(night,'635e57',.319+grain*.27+.113*sin(v*29))
        a.grid(17,3,slat,rev=True)
    for x in (-.744,-.431,.431,.744):
        for s in (-1,1):
            a.box(x,.456*s,.35,.091,.057,.651,bronze)
            for k in (-1,1):
                a.box(x+.039*k,.483*s,.35,.013,.014,.651,gold)
            for z in (.136,.292,.448,.63):jewel(a,x,.487*s,z,.028)
        def strap(u,v):
            t=pi*v;w=cos(tau*u)
            return (x+.047*sin(tau*u),(.449+.026*w)*cos(t),.68+(.371+.026*w)*sin(t)),mix('865439',light,1-abs(w))
        a.grid(8,24,strap,rev=True,closed=True)
        for i in range(9):
            t=pi*(i+.5)/9
            jewel(a,x,.474*cos(t),.68+.397*sin(t),.025,light)
        if abs(x)>.7:
            a.grid(28,3,lambda u,v:((x,.447*(v+.001)*cos(pi*u),.676+.365*(v+.001)*sin(pi*u)),iron),rev=x>0)
            a.box(x,0,.35,.027,.862,.634,iron)
            a.branch((x,0,.533),(x*1.08,0,.533),.141,.081,gold,10)
            a.grid(20,6,lambda u,v:((x*1.074+.024*sin(tau*v),(.116+.024*cos(tau*v))*cos(tau*u),
                                      .424+(.116+.024*cos(tau*v))*sin(tau*u)),bronze),rev=x<0)
    for s in (-1,1):
        for k in (-1,1):
            x=k*.586
            a.ring(x,s*.454,.39,.076,.018,gold,16,True,5,.225*pi if k==1 else 1.225*pi,1.55*pi)
            for i in range(2):
                def wave(u,v):
                    t=pi*(.35+2.1*u)
                    r=(.089-.081*u)*(.64+.36*v)
                    return (k*(.142+.176*i+r*cos(t)),s*.465,.203+r*sin(t)),mix(jade,gold,v**3)
                a.grid(21,3,wave,rev=k*s<0)
        a.bulb(0,s*.46,.594,.184,.184,night,16)
        for k in (-1,1):
            # Salt crystals at the feet and on the end straps.
            for j in range(18):
                x=k*(.728-.16*(1+sin(2.39*j)))
                z=.106+.016*cos(2.26*j)+.089*(j%4==0)
                jewel(a,x,s*.486,z,.013+.017*(1+sin(6.4*j)),('dbc9a5','a19289','adaea4')[j%3])
        for i in range(20):
            t=i*tau/20;r=.387 if i%5==0 else .287 if i%2==0 else .235
            tooth(a,(.151*cos(t),s*.507,.594+.151*sin(t)),(r*cos(t),s*.5,.594+r*sin(t)),.033,(0,s,0))
        a.ring(0,s*.55,.594,.159,.027,gold,36,True)
        a.ring(0,s*.589,.594,.123,.011,light,32,True)
        def pearl(u,v):
            t=tau*u;q=pi*(v*.998+.001)
            return (.126*sin(q)*cos(t),s*.552+.126*sin(q)*sin(t),.594-.126*cos(q)),mix('34b6ba','ffdcc0',.5+.42*sin(q*2+t*3))
        g.grid(24,12,pearl,closed=True)
    a.shell('Coffer','metal',False);g.shell('Clasp','glow')

def breach():
    # The original sill has a 2.68 x 3 metre collision block. Silhouette
    # points curl inwards above the spawn plane, leaving its centre empty.
    a=Mesh();g=Mesh()
    a.box(0,-1.53,.232,2.68,3,1.35,'0c2230')
    for z,r,c in ((.899,1.01,bronze),(.846,1.035,iron)):
        a.ring(0,-1.46,z,r,.034,c,36,sides=5)
    for i in range(14):
        x=2.64*((i+.5)/14-.5)
        h=.953+.069*abs(x)+.053*sin(i*2.5)
        turn(a,[(.132,-.25,night),(.124,.4+.09*sin(i),iron),(.106,h-.067,night),(.094,h,'777370'),(.001,h+.018,iron)],6,x,-.068)
        if i%3==0:
            a.box(x,.058,h-.151,.079,.033,.246,bronze)
            jewel(a,x,.075,h-.219,.032,gold)
        for j in range(3):
            jewel(a,x+.073*sin(i+j*3),.058,.168+.061*cos(2*i+j),.047,'857767')
    for s in (-1,1):
        for i in range(8):
            y=-.266-.349*i;h=.917+sin(pi*i/8)*.092+.053*sin(i*2.53)
            turn(a,[(.24,-.22,night),(.224,h-.086,iron),(.189,h,'93816c'),(.001,h+.009,iron)],7,s*1.197,y)
        for j in range(3):
            y=-.41-.98*j
            def tusk(u,v):
                t=tau*u
                q=1.318*v**1.48
                r=.228*(1-v)**.79+.002
                A=1.244+.051*v-(.575+.084*j)*v**2.46+r*cos(t)*cos(q)
                z=.689+(.907+.119*j)*sin(1.37*v)+r*cos(t)*sin(q)
                vein=.72*v+.134*sin(t*5+v)+.052*sin(t*15+v*3)+pat(sin(t),v,8)*.38
                return (s*A,y+.102*v+r*sin(t),z),mix('664937','f2d9ae',max(.06,min(1,.235+vein)))
            a.grid(12,11,tusk,rev=s<0,closed=True)
            for n in range(8):
                t=tau*n/8
                x=s*(1.279+.123*cos(t));b=y+.184*sin(t)
                z=.953+.066*sin(t*3)+j*.085
                turn(a,[(.093,z-.161,bronze),(.051,z+.029,'d7b786'),(.032,z+.037,light),(.023,z+.013,night)],6,x,b)
    for i in range(11):
        x=(i/10-.5)*2.38;h=1.072+.534*sin(pi*i/10)**2+.066*sin(7*i)
        turn(a,[(.173,.427,night),(.129,h-.098,iron),(.08,h,'827561'),(.003,h+.051,iron)],6,x,-2.904)
    for r in (.524,.719,.981):
        a.ring(0,-1.46,.926,r,.022,bronze,36,sides=4)
    for i in range(12):
        t=tau*i/12
        a.branch((.73*cos(t),-1.46+.73*sin(t),.924),(.956*cos(t),-1.46+.956*sin(t),.924),.031,.011,gold,4)
        jewel(g,.595*cos(t),-1.46+.595*sin(t),.958,.046,'90fff1')
    g.ring(0,-1.46,.962,.89,.019,'38b9a9',40,sides=5)
    for s in (-1,1):
        for i in range(9):
            t=pi*i/9
            g.ring(0,-1.46,.94,.435,.021,'40f8d5',6,sides=4,start=t+pi*s/2,span=.21)
    a.shell('Mouth','ice',False);g.shell('Well','glow')

def walls():
    seawall()
    lighthouse()
    sealed_gate()
    compass()
    treasure()
    breach()

def forest():
    tree=Mesh();leaves=Mesh()
    tree.band(0,0,-.34,.49,.195,6.72,'714633',13,.064)
    def foliage(x,y,z,r,c):
        def branch(u,v):
            k=sin(pi*v+.014-.028*v)**.71
            return (x+r*cos(tau*u)*k*(.72+.59*R()),y+r*sin(tau*u)*k*(.77+.45*R()),z+r*(v-.5)*1.32+R()*.14),color(c,.23+.79*R()+.53*v)
        leaves.grid(13,6,branch,closed=True)
        for i in range(21):
            a=tau*i/21;d=r*(.72+.24*R());q=z+r*(R()-.49)*.84
            u,v=x+d*cos(a),y+d*sin(a)
            leaves.f.append(tuple(leaves.pt(p,color(c,.61+R())) for p in [(u,v,q-.24),(u+.23*cos(a-1),v+.23*sin(a-1),q+.21),(u+.29*cos(a),v+.29*sin(a),q+.29),(u+.21*cos(a+1),v+.21*sin(a+1),q+.17)]))
    for i in range(8):
        t=2.38*i;q=2.64+.345*i
        p=(1.69*cos(t),1.69*sin(t),q+1.07)
        tree.branch((0,0,q-.98),p,.228,.081,'654132',7)
        foliage(*p,1.53-.061*i,('439751','67ac4a','2d7d58','549e4d')[i%4])
    foliage(0,0,6.8,1.96,'88c54d')
    tree.shell('Trunk');leaves.shell('Leaf')
    a=Mesh()
    for i in range(2220):
        x=R()*52-26;y=R()*52-26
        if abs(x-1.99*sin(.4*y))<1.54:continue
        h=.19+.29*R()
        c=mix('62954b','bbdb62',R())
        for j in range(3):
            t=R()*tau
            dx,dy=.035*cos(t),.035*sin(t)
            a.f.append(tuple(a.pt(v,col) for v,col in [((x-dx,y-dy,0),'254830'),((x+dx,y+dy,0),'4c9347'),((x+dy*5,y+dx*6,h*R()+.112),c)]))
        if i%8==0:
            a.bulb(x,y,h,.087,.082,('ff8892','ffb763','f9efc9')[i%3],5)
    a.bed()
    a.shell('Sprouts')

for j in range(5):
    firmament(j); floor(j); outliers(j)
    if j<4:banks(j)
monuments()
walls()
forest()
bank.save()
