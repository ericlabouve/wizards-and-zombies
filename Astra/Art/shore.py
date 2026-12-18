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
import last_shores
import wake_sky
import inverted_sky
import inverted_landmarks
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
    if j == 0: return wake_sky.firmament(Mesh, pat, mix, color, R)
    if j==1:
        inverted_sky.firmament(Mesh, pat, mix, color, R)
        inverted_landmarks.torus(Mesh, mix)
        return
    dusk,deep,fire,cloud,disc=SKY[j]
    a=Mesh();stars=Mesh()
    def sweep(u,v):
        az=(u-.5)*tau
        phi=-.44+v**1.45*2.007
        x,y,z=sin(az)*cos(phi),cos(az)*cos(phi),sin(phi)
        X,Y=x/(.26+abs(z)),y/(.26+abs(z))
        vapour=pat(X,Y,2)+.46*pat(X,Y,6)+.21*pat(X,Y,16)+.14*pat(X,Y,26)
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
    a.grid(216,79,sweep,closed=True)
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
    last_shores.sky(a,stars,j,x,z,r,fire,mix,pat)
    a.shell('Vault'+str(j),'sky')
    stars.shell('Corona'+str(j),'glow')

# Both the sand stain and the raised foam follow this edge. The eastern
# and western tides break at different distances from the Pearlway.
def strand(side,y):
    return (3.86+.87*sin(.47*y+1.8*side)+.46*sin(.92*y-side)
            +.53*abs(sin(1.34*y+side+.43*sin(2.1*y)))+.122*sin(5.6*y+side))

def wash(m):
    # A narrow lip fading back under the floor. Fade sections of it out
    # completely, leaving short runs of spray and flecks on the strand.
    roll=random.Random(416).random
    for side in (-1,1):
        def foam(u,v):
            y=48*u-24
            foaminess=ease(.52+.56*sin(2.1*y+side)+.31*sin(6.4*y)+pat(side,y,4))
            w=.043+.13*foaminess
            offset,height,c=((-1,-.032,'213641'),(-.28,.008,'d3e6df'),
                           (.1,.017,'eff4e2'),(1.7,-.029,'498185'))[round(v*3)]
            d=strand(side,y)+.046*sin(21*y)+w*offset
            x=1.99*sin(.4*y)+side*d
            return (x,y,ground(x,y)+height-.026*(1-foaminess)),color(c,.16+.84*foaminess)
        m.grid(432,3,foam,rev=side>0)
        for _ in range(138):
            y0=47*roll()-23.5
            for k in range(6):
                y=y0+.57*(roll()-.5)
                d=strand(side,y)+.68*roll()**2-.075
                x=1.99*sin(.4*y)+side*d
                r=.008+.039*roll()**2
                c=mix('669597','f3ebd9',roll()**2)
                m.f.append(tuple(m.pt((x+i*r,y+j*r,ground(x+i*r,y+j*r)+.004),c)
                                 for i,j in ((-.72,-.4),(.23,-1),(.83,.36),(-.1,1.31))))

def pearlway(m):
    # The curving lips share a profile across the width of the road.
    # Closely packed samples near the leading edge catch the eclipse.
    def plate(x,y,z):
        return x+1.99*sin(.4*y),y,z
    for i in range(62):
        def valve(u,v):
            t=2*u-1
            q,z=((0,.012),(.026,.044),(.069,.05),(.27,.054),
                 (.57,.049),(.86,.035),(1,.012))[round(6*v)]
            bow=(1-t*t)*(.62+.12*sin((i+q)*.48)+.16*t)
            y=-24+(i+q)*48/62+bow
            x=1.793*t
            flute=cos(49*t+1.75*t*q+.41*i)
            phase=5.5*t+2.1*q+i*.89+1.14*sin(8*t-.55*i)
            c=mix('718fa6','c3add1',.5+.49*cos(phase))
            c=mix(c,'77ceb9',.57*ease(.53+sin(phase*1.41)))
            c=mix(c,'ffc595',.74*ease(.22+.88*cos(phase+2.1)))
            c=mix(c,'ffe6b9',.88*exp(-((q-.034)*25)**2))
            gleam=.5+.5*sin(i*7+12*t+3*flute)
            shade=(.13+.87*ease(q*35))*(1-.64*q**3)
            shade*=.77+.12*flute+.18*gleam+.24*exp(-4*t*t)
            return plate(x,y,z+.003*flute*sin(pi*q)),color(c,shade)
        m.grid(34,6,valve)
    for side in (-1,1):
        def trim(u,v):
            x,z,c=((1.786,.008,'1a232e'),(1.812,.045,'eab476'),
                   (1.84,.036,'785337'),(1.926,.034,'152839'),
                   (1.958,.046,'d2a16c'),(1.977,-.046,'2b2528'))[round(v*5)]
            return plate(side*x,48*u-24,z),c
        m.grid(240,5,trim,rev=side>0)
        for i in range(62):
            y=-24+(i+.5)*48/62
            m.bulb(side*1.884+1.99*sin(.4*y),y,.039,.035,.019,'ffd9a1',5)

def drowned_shelf(x,y,w,n,t,grain,ripple):
    # Threads of reflected sky follow the black current. The pale, broken
    # shelves beside it enclose shallow pools, all on the same walkable bed.
    d=abs(w)-2.51-.34*sin(1.23*y+.54*w)-.49*t-.36*n
    flow=sin(6.3*w+1.6*t+1.2*sin(.69*y+.28*w)+.42*grain)
    stream=mix('09171e','24414a',ease(.47+.45*flow+.29*n))
    stream=mix(stream,'7ea9aa',.29*ease((flow+.39*grain-.92)*5))
    salt=mix('48595a','b5b4a6',ease(.62+.74*n+.28*grain+.42*t))
    fissure=sin(2.15*x+.66*y+2*n)+.68*sin(2.83*y-1.3*x+1.4*t)
    salt=color(salt,.66+.34*ease(abs(fissure)*3))
    pool=min(hypot((x-cx)/a,(y-cy)/b) for cx,cy,a,b in
             ((8,-6,4.6,3.5),(-10,8,5.2,4),(-8,-13,3.3,5),(14,13,5.8,4.7)))
    rim=min(d,3.6*(pool-1)+.56*n+.31*grain)
    water=mix('09232d','26938a',ease(.94-pool+.26*ripple+.55*t))
    water=mix(water,'8ecfc4',.32*ease(4*(ripple+.34*grain-.85)))
    c=mix(stream,water,ease(d+.38))
    c=mix(c,salt,ease((rim+.09)*2.6))
    return mix(c,'d4e1d1',.58*ease(1-abs(rim-.33)*3))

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
            d=abs(w)-strand(1 if w>0 else -1,y)
            # Black sand, receding wash and broken teal wavelets.
            sand=mix('111922','564a48',ease(.48+.52*n+.28*t))
            sea=mix('0d2230','30717a',ease(.51+.62*t+.47*n+.36*texture))
            c=mix(sand,sea,ease(.53+d+.24*grain))
            c=mix(c,'82babb',.52*ease(1-abs(d-.16+.17*n)*2.2))
            swell=sin(2.9*d+.8*sin(1.72*y)+2.8*n)
            c=mix(c,'92bfbd',.34*ease((swell+.51*grain-.83)*4)*ease(d))
            # The warm broken reflection narrows into the path.
            glint=exp(-.095*x*x)*ease((ripple+.82*grain-.89)*3.3)
            c=mix(c,'f8b088',glint*.37)
            light*=.35+.65*ease((abs(w)-1.92)*2.8)
        elif j==1:
            c=drowned_shelf(x,y,w,n,t,grain,ripple)
            light=.63+.31*light
        elif j==2:
            r=hypot(x,y)
            # Hammered bronze plates. Cool oxidation settles in curved joins.
            k=sin(r*7+3*t)*.084
            phase=atan2(y,x)*12-r*.74
            wear=ease(.43+.42*t+.4*n+k+.14*cos(phase))
            c=mix('241e29','98513a',wear)
            c=mix(c,'4a6262',ease(.16+.84*n+.16*grain))
            c=mix(c,'e9b480',.55*ease(4.2*(cos(phase)-.78))*ease(.55+grain))
            c=mix(c,'ffbd7b',.48*exp(-.104*x*x)*ease(.49+grain))
            light=.55+.43*light
        elif j==3:
            d=abs(w)+.18*sin(4*y)+.21*grain
            fleck=pat(x,y*2,.84)+.32*pat(x,y,2.6)
            lake=mix('233352','6590a6',ease(.37+.21*t+.19*fleck+.24*grain))
            salt=mix('898ba6','f9eae0',ease(.55+.63*n+.32*t))
            c=mix(lake,salt,ease((d-1.02)*1.68))
            c=mix(c,'f6cda2',.61*exp(-.82*w*w)*ease(.17+.67*fleck))
            light=.67+.33*light
        else:
            d=abs(w)+.26*n+.17*grain
            bankcolor=mix('205132','99c653',ease(.46+t+.48*n))
            bankcolor=mix(bankcolor,'dfd4ac',ease((2.82-d)*.86))
            fleck=pat(x,y*2,.84)+.32*pat(x,y,2.6)
            current=mix('0f3f4c','80acac',ease(.41+.23*fleck+.15*grain+.21*n))
            c=mix(current,bankcolor,ease((d-1.24)*2.5))
            c=mix(c,'fff1bb',.67*exp(-1.41*(w+.21)**2)*ease(.14+.79*fleck+.31*grain))
        # Keep the tread within a boot sole of the movement surface. Leave
        # more clearance under the old relief and on the two earlier coasts.
        relief=(.027,.042,.007,.024,.034)[j]
        offset=.018 if j<2 else .006
        return (x,y,z-offset+relief*texture),color(c,light)
    a.grid(144,144,patch)
    if j==0:wash(a)
    a.shell('Floor'+str(j),('ice','ice','metal','matte','matte')[j])
    if j==0:
        pearlway(seams)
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
    if j==2:last_shores.fault_lines(seams,mix)
    if j in (3,4):last_shores.margins(seams,j==4,mix,pat)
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
                if j==1:
                    # Stagger reflected filaments on either side of the path.
                    side=1 if i%2 else -1
                    y=-24+48*(i//2+.5)/63-length*.5
                    reach=(1.52,.64,1.63,.94,1.44)[i%5]+.12*sin(x)
                if j==0:
                    side=1 if x>0 else -1
                    reach=.36+3.8*(abs(x)/22)**2
                    y-=length*.5
                for step in range(n+1):
                    t=step/n;g=width*(.08+sin(t*pi))*(.65+.98*R())
                    turn=angle+(.55*R()-.28)*(2 if j==3 else 1)+.66*sin(t*4)
                    if j==0:
                        # Dropped crescents of lace parallel to the wet edge.
                        y+=length/n
                        d=strand(side,y)+reach*(1-.79*sin(t*pi))+.115*sin(turn)
                        x=1.99*sin(.4*y)+side*d
                        dx,dy=0,1
                        g*=.72
                    elif j==1:
                        y+=length/n
                        x=1.99*sin(.4*y)+side*(reach+.16*sin(.9*y+angle)+.035*sin(turn))
                        dx,dy=0,1
                        g*=.49
                    else:
                        dx,dy=cos(turn),sin(turn)
                        x+=dx*length/n; y+=dy*length/n
                    palette=('56858b','dae4d6','77a3ab') if j==0 else accents
                    if j==1:
                        palette=('16333e','55cfca' if reach>1.2 else '537b81','1a3740')
                    for h,c in enumerate(palette):
                        w=g*(h-1)
                        ridge=.007+(.014+.021*R() if h==1 else 0)
                        if j==3:
                            ridge-=.079*ease(2.3-abs(x-1.99*sin(.4*y)))
                            c=('9698b2','ede4d7','abb0bd')[h]
                        m.pt((x-dy*w,y+dx*w,ridge),color(c,.72+.36*R()))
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
                            m.pt((x+dx*k+sign*w*(1-k*.476),y+dy*k,k*.36*h-.03),('102b31','296666','97b5a9')[k])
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

def breaker(t,v,l,strata):
    # A concave wall of water. The final five rows roll back over the
    # rising face, catching a broken ribbon of light under the lip.
    roll=max(0,3*v-2)*2.64
    face=min(1,1.5*v)
    swell=strata(5)+.47*strata(13)
    flume=strata(39,2)+.39*strata(107,5)
    spray=strata(153,19)
    opening=ease((abs(cos(t))-.09)*3.2)
    size=(.13+.87*opening)*(.75 if l==55 else 1.14)
    height=size*max(9,22+11*swell+3*flume)
    reach=size*(5.7+2.1*swell+flume)
    r=l-11*(1-face)**2+3*swell+1.4*flume-reach*(1-cos(roll))
    z=-6+face*(6+height)+reach*sin(roll)+size*(.35+v*v)*spray
    streak=ease(.29+.85*flume+.32*spray)
    c=mix('082128','278781',.09+.79*streak+.11*v)
    c=mix(c,'92d9c5',ease(.15+flume+.5*spray)*(.13+.42*v))
    foam=ease(6*(v-.78+.11*flume+.13*spray))
    c=mix(c,'dfefe3',foam*ease(.59+.39*flume+.54*spray))
    c=mix(c,'52797a',.24 if l==78 else .04)
    t+=.14*v*v*sin(3*t+l)
    return (r*cos(t),r*sin(t),z),c

def outliers(j):
    a=Mesh();m=Mesh()
    dark,light=[('14242a','bec9c3'),('103942','9edde3'),('241823','d57547'),('666881','ffdcb3'),('418456','90d974')][j]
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
            z=edge-v*36
            furnace=.26+.46*v+.19*sin(31*p)**4+.22*k
            return (x,y,z),mix('160f1a','ff7031',ease(furnace))
        else:
            n=.53+sin(1.22*y+.39*x+2*k)*.145+k
            high=(1,2,1,4,1)[j]
            z=edge+min(1,7*v)*(.21+(n-.79)*high)-2*v
            w=min(1,.105+.72*ease((n-.86)*2)+.13*k+.21*v)
        if j==0:
            ridge=cos(.82*(r-d)+1.7*k+1.18*sin(12*p))
            swell=ease(6*v)
            z+=swell*(.48*ridge+.45*ridge**5)
            c=mix('10242d','3e7473',ease(.41+.35*k+.28*ridge))
            c=mix(c,'cbdad3',swell*ease(4*(ridge-.79+.26*k))*.74)
            return (x,y,z),mix(c,'db9471',.43*exp(-.008*x*x)*ease(.38+ridge+2*k))
        if j==1:
            wave=cos(.71*(r-d)+1.45*sin(10*p)+1.2*k)
            surge=ease(7*v)
            z=edge+surge*(.57*wave+.53*wave**7+.42*k)-v
            c=mix('0c292e','347c78',ease(.48+.39*wave+.52*k))
            return (x,y,z),mix(c,'b9dcd3',.67*surge*ease((wave+.35*k-.86)*5))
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
                # Leave clearings for the hanging chains.
                continue
            distort=1-.76*exp(-42*x*x)
            x,y=x*r,y*r
            height*=distort
            if j==0:height*=.62+.23*sin(t*8)
            if j==1:height*=.36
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
                if j==1:return breaker(t,v,l,strata)
                mantle=strata(4,1.5)
                fold=strata(23,2.5)
                cut=abs(strata(62,5)+.22*strata(124,10))
                seam=strata(97,22)
                crest=14+14*mantle+7*strata(11,1)+4.8*fold-3*cut+1.4*seam
                gap=1-.84*exp(-28*x*x)
                crest*=gap*(.56 if j==3 else 1.)*(.87 if l==55 else 1.22)
                if j==0:
                    # A drowned headland, with lower shelves facing the eclipse.
                    crest*=.48+.13*ease(.54+2*mantle)
                r=l+v*16+5*mantle+2*fold+1.2*cut
                z=-7+v*(9+crest)+.23*seam
                cap=ease((v-.83+.092*fold+.075*seam+.046*mantle)*6)
                flute=.43+.23*fold-.55*cut+.11*seam
                mist=.09 if l==78 else .026
                tint=mist+.16*max(0,flute)+(.34 if j in (0,3) else .14)*cap*max(.13,flute+.25)
                if j==0:
                    c=mix('17232d','635e62',ease(.24+flute*.62))
                    c=mix(c,'d0a48d',cap*.17*max(0,flute+.31))
                    return (r*x,r*y,z),mix(c,'968489',mist*1.8)
                if j==3:
                    c=mix('89768a','f6e4d8',ease(.35+.39*flute+.49*cap))
                    return (r*x,r*y,z),mix(c,'d3bfd1',.24+mist)
                c=mix('255450','85b568',ease(.36+.51*flute+.32*cap))
                return (r*x,r*y,z),mix(c,'cdd6c5',.13+mist+.23*v)
            a.grid(768 if j<3 else 582,15,ridge,True,True)
            # Preserve the deterministic distribution of the later groups.
            for _ in range(381*7):R()
    if j==2:last_shores.engine(m,mix)
    if j in (3,4):last_shores.horizon(a,j==4,mix)
    a.shell('Surf'+str(j),'ice' if j<2 else 'matte')
    if j==1:inverted_landmarks.bastion(m, mix)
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
            # Ribbed brass carriage shoulders, contained inside collision.
            for side in (-1,1):
                for k in range(max(1,int(w/.57))):
                    dx=w*((k+.5)/max(1,int(w/.57))-.5)
                    m.box(x+dx,y+side*(h*.5-.045),.393,.092,.115,.73,'9f7047')
                for k in range(max(1,int(h/.57))):
                    dy=h*((k+.5)/max(1,int(h/.57))-.5)
                    m.box(x+side*(w*.5-.045),y+dy,.393,.115,.092,.73,'9f7047')
            m.ring(x,y,.933,.285*min(w,h),.018,'cea575',20,sides=4)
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
                    if j==1:
                        # Scoured bone rising out of dark shale. Keep each
                        # rib inside its shoal and turn its tip seaward.
                        top=-.55+dz*(.55+crest)+.17*R()-.215*cos(t)*dz*(1-v**14)
                        side=1 if x>0 else -1
                        scale*=1-.32*dz**3
                        X=px+cos(t)*w/nx*scale+side*(.19*dz**3-.07)
                        Y=py+sin(t)*h/ny*scale-.13*(dz-.5)
                        c=mix('0b1c25','365052',ease(.36+layer+.36*v))
                        c=mix(c,'498d87',.54*exp(-13*(top-.09)**2))
                        c=mix(c,'bbb497',ease((v-.55+.22*layer)*2.9)*ease(.52+.66*layer+.19*cos(3*t)))
                        return (X,Y,top),color(c,.59+.45*v)
                    if j==0:
                        # Dark waterline and bands of iron in the split basalt.
                        # Keep the same footprint and summit profile as the shoal.
                        top=-.55+dz*(.55+crest)+.17*R()-.215*cos(t)*dz*(1-v**14)
                        seam=sin(8*top+px+.35*py+1.1*cos(t))
                        scale*=.97+.06*seam
                        X=px+cos(t)*w/nx*scale+.13*(dz-.5)
                        Y=py+sin(t)*h/ny*scale-.13*(dz-.5)
                        c=mix('101b23','59616b',ease(.18+layer+.41*v))
                        c=mix(c,'b38565',.38*ease((seam-.78)*5)*ease(v*2))
                        c=mix(c,'437579',.43*exp(-18*(top-.045)**2))
                        c=mix(c,'c3bba5',.32*ease(6*(v-.75))*ease(.36+layer))
                        return (X,Y,top),color(c,.56+.47*v)
                    # Crystalline salt shelves. Wind has scoured the same
                    # rose strata into all of the banks at this elevation.
                    top=-.55+dz*(.55+crest)+.17*R()-.215*cos(t)*dz*(1-v**14)
                    stripe=sin(10*top+.91*px+.19*py+.39*cos(t))
                    scale*=.91+.06*stripe
                    c=mix('515975','cac6da',ease(.14+.69*dz+.38*layer))
                    c=mix(c,'c89289',.61*ease(4*(stripe-.56)))
                    c=mix(c,'fff5e2',ease(4*(v-.54+.32*layer)))
                    # Wind shears the summit toward the old wreck.
                    lee=.21*dz*dz*min(1,w/nx)
                    return (px+cos(t)*w/nx*scale+lee,py+sin(t)*h/ny*scale-.13*(dz-.5),top),c
                start=len(a.v)
                a.grid(8,6,rock,closed=True)
                a.f.append(tuple(start+48+k for k in range(8)))
    obj=m if j==2 else a
    obj.bed()
    obj.shell('Bank'+str(j),'metal' if j==2 else 'matte',j<2)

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
        last_shores.wheel(hoop,fractured,mix)
        hoop.shell('Hull' if fractured else 'Wheel','metal')
    inverted_landmarks.ray(Mesh, mix)
    wake_sky.belfry(Mesh, turn, mix)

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

for j in range(5):
    firmament(j); floor(j); outliers(j)
    if j<4:banks(j)
monuments()
walls()
last_shores.grove(Mesh,mix,pat)
bank.save()
