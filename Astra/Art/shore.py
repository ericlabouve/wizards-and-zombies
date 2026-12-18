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
            def ridge(u,v):
                t=tau*u
                h=abs(9+22*pat(t,l,.93)+11*pat(t,l,7.3)+4*pat(t,l,29))
                h*=(.57 if j==3 else 1)*(1-.78*exp(-36*cos(t)**2))
                r=l+v*16+3*pat(t,l+v,14)
                return (r*cos(t),r*sin(t),-7+v*(9+h)+pat(t,v,12)),mix(dark,light,.04+.16*v+.07*R())
            a.grid(380,6,ridge,True,True)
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
        lip=.081*max(0,sin(21*theta+.67*cos(phi)))**3+.012*sin(69*theta)
        radius=R0*4.7*(1+lip)
        q=R0*7.33+radius*cos(phi)
        c=mix('1d242e','cfad83',max(.04,min(1,lip*6.3+.15*pat(u,v,34)+.08)))
        return (q*cos(theta),radius*sin(phi),q*sin(theta)),c
    shell.grid(478,26,ammonite)
    # Cap the broken tube with a polished dark opening.
    def aperture(u,v):
        a1,_=ammonite(1,u);c,s=cos(1.96+tau*2.17),sin(1.96+tau*2.17)
        return (7.33*c*(1-v)+a1[0]*v,a1[1]*v,7.33*s*(1-v)+a1[2]*v),mix('101426','c69465',v**18)
    shell.grid(26,8,aperture)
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

def walls():
    # Low sea wall with overlapping blue-black scales and sweeping brass fins.
    a=Mesh()
    a.box(0,0,.29,1,.68,1.56,'172f3d')
    for z,c,w in ((.1,'976533',.82),(.22,'10202a',.86),(.94,'866342',.82),(1.04,'d4ac68',.78)):
        a.box(0,0,z,1,w,.085,c)
    for s in (-1,1):
        for i in range(3):
            x=(i-1)*.33
            for k in (-1,1):
                def scale(u,v):
                    return (x+k*.154*(.08+.92*sin(v*pi*.72))*u,s*(.349+.092*(1-u*u)*sin(pi*v)),.265+.64*v),mix('15505b','b6af8b',v**7+.18*(1-u))
                a.grid(3,6,scale)
        for i in range(2):
            x=i*.5-.25
            a.branch((x,0,1),(x+.23*s,0,1.6),.065,.033,'b28b55')
            a.branch((x+.23*s,0,1.6),(x+.08*s,0,2.08),.04,.008,'d9bd84')
    a.ring(0,0,1.83,.21,.038,'cfad72',16,True)
    a.shell('Fence','metal',False)
    a=Mesh();m=Mesh()
    for r,b,z,h,c in [(.52,.489,-.32,.71,'28414a'),(.49,.395,.42,.14,'e2ad63'),(.391,.32,.56,1.68,'334455'),(.37,.42,2.24,.13,'b68e58'),(.433,.062,2.37,.364,'4f7168')]:
        a.band(0,0,z,r,b,h,c,24,.042)
    for i in range(9):
        t=i*tau/9;a.branch((.439*cos(t),.439*sin(t),.45),(.36*cos(t),.36*sin(t),2.26),.043,.044,'bd915d')
    m.bulb(0,0,2.8,.146,.209,'ffd88a',9)
    a.shell('Tower','metal');m.shell('Light','glow')
    a=Mesh()
    # Crown of Noon. Each rib splits into a pointed pair of woven spines.
    a.band(0,0,-.28,.13,.056,2.7,'633f29')
    for h,r in ((.14,.158),(.26,.142),(1.83,.105),(2.33,.09)):
        a.band(0,0,h,r,r*.9,.065,'e9bb74')
    for s in (-1,1):
        a.box(0,0,.18+s*.11,1,.112,.061,'bd8548')
        a.grid(8,23,lambda u,v:((s*.515*sin(v*pi)+(.047-.029*v)*cos(tau*u),
                    .08*cos(v*pi)+(.047-.029*v)*sin(tau*u),.13+v*2.22),mix('765433','e3c78c',v)))
        a.branch((0,0,2.21),(.24*s,0,2.64),.073,.003,'97cbbe')
    a.band(0,0,2.4,.14,.002,.63,'ffcb79',6,.035)
    a.shell('Tooth','metal')
    a=Mesh();g=Mesh()
    for r,w,c in ((.38,.09,'304450'),(.48,.045,'dea358'),(.592,.027,'af935b'),(.81,.032,'ffd996')):
        a.ring(0,0,0,r,w,c,64,True)
    a.bulb(0,0,0,.438,.438,'132030',40)
    for i in range(48):
        t=i*tau/48;dx,dy=cos(t),sin(t)
        length=1.28 if i%12==0 else .98 if i%3==0 else .78
        a.branch((dx*.61,0,dy*.61),(dx*length,0,dy*length),.052,.006,'e9b768',6)
        if not i%3:g.bulb(dx*.819,0,dy*.819,.044,.044,'92f8ff',8)
    for s in (-1,1):
        a.ring(0,s*.36,0,.272,.043,'be9556',40,True)
        g.ring(0,s*.389,0,.245,.016,'ffd06e',48,True)
        g.branch((0,s*.5,-.215),(0,s*.5,0),.005,.095,'9efaff')
        g.branch((0,s*.5,0),(0,s*.5,.215),.095,.005,'fffbdc')
    a.shell('Lock','metal')
    g.shell('Key','glow')
    # A sea chest built of lacquered ribs, brass straps and a clasp around a living pearl.
    a=Mesh();g=Mesh()
    for i in range(7):
        a.box(0,0,.085+i*.09,1.48,.88,.083,'283a44' if i%2 else '324b54')
    for z in (.04,.18,.58,.654):
        a.box(0,0,z,1.55,.95,.05,'d0a264')
    for i in range(17):
        t=i*pi/17
        def slat(u,v):
            phi=t+pi*.955*v/17
            return (1.48*(u-.5),.442*cos(phi),.68+.36*sin(phi)),mix('154249','7ba1a1',.15+.39*sin(16*u+phi)+.32*sin(phi))
        a.grid(20,2,slat)
    for x in (-.74,-.48,0,.48,.74):
        for s in (-1,1):
            a.box(x,.454*s,.345,.082,.045,.63,'b68a51')
            for z in (.27,.48,.78):
                a.bulb(x,.484*s,z,.027,.027,'fee3a6',7)
        a.grid(12,32,lambda u,v:((x+.048*sin(tau*u),(.453+.028*cos(tau*u))*cos(pi*v),.68+(.37+.028*cos(tau*u))*sin(pi*v)),'e3bc73'))
        if abs(x)>.7:
            a.grid(28,3,lambda u,v:((x,.441*v*cos(pi*u),.67+.36*v*sin(pi*u)),'273a42'))
    for s in (-1,1):
        a.ring(0,s*.49,.592,.18,.047,'d7b875',36,True)
        g.bulb(0,s*.505,.592,.117,.117,'46e6ea',24)
    a.shell('Coffer','metal',False);g.shell('Clasp','glow')
    a=Mesh()
    for i in range(60):
        t=i*tau/60
        r=1.41 if i%5==0 else 1.59
        a.branch((r*cos(t),r*sin(t),.064),(1.72*cos(t),1.72*sin(t),.064),.039,.011,'e4b66b')
    for i in range(8):
        t=i*tau/8
        for s in (-1,1):
            a.branch((.48*cos(t+.38*s),.48*sin(t+.38*s),.089),(1.31*cos(t),1.31*sin(t),.089),.071,.006,'ffdd98')
    for r in (.22,.31,.52,1.37,1.76,1.84):
        a.ring(0,0,.084,r,.018,'c19458',84)
    a.shell('Carve','metal')
    a=Mesh()
    a.box(0,-1.53,.265,2.68,3,1.42,'0c2535')
    for i in range(16):
        x=2.8*(i/15-.5)
        a.band(x,-.063,-.2,.102,.081,1.29,'a2ad98',7)
    for s in (-1,1):
        for i in range(10):
            y=-.214-.289*i;h=1.01+sin(pi*i/10)*.25+.01*i
            a.branch((s*1.161,y,.27),(s*1.36,y-.075,h),.232,.161,'679293',7)
            a.bulb(s*1.36,y-.075,h,.156,.102,'e5ce91',6)
    for i in range(18):
        x=(i/17-.5)*2.62
        a.branch((x,-2.84,.84),(x*1.05,-3.058,1.24+.49*sin(pi*i/17)),.114,.066,'e6d4a7',7)
    a.ring(0,-1.46,1,.986,.051,'b38a56',36)
    a.shell('Mouth','ice')
    a=Mesh()
    a.ring(0,-1.46,1,.91,.054,'42dcea',34)
    a.ring(0,-1.46,1,.438,.027,'abfcf7',36)
    a.shell('Well','glow')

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
