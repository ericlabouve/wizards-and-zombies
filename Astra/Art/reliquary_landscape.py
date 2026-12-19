"""Sculpted silhouettes, landmark kits and backgrounds for the Adventure maps."""
from math import cos,sin,pi,tau,sqrt,exp,hypot
from mathutils import Vector as V
import random
import numpy as np

class Mesh:
    def __init__(self):
        self.v=[]; self.f=[]; self.c=[]
    def point(self,p,c):
        self.v.append(tuple(p))
        self.c.append(c)
        return len(self.v)-1
    def grid(self,n,m,f):
        base=len(self.v)
        for j in range(m+1):
            for i in range(n+1):
                k=self.point(*f(i/n,j/m))
                if i and j:self.f.append((k-n-2,k-n-1,k,k-1))
    def rings(self,rings,n,phase=0):
        last=None
        for centre,u,v,c in rings:
            k=len(self.v)
            for i in range(n):
                a=i*tau/n+phase
                self.point(centre+u*cos(a)+v*sin(a),c)
                nxt=(i+1)%n
                if last is not None:self.f.append((last+i,last+nxt,k+nxt,k+i))
            if last is None:self.f.append(tuple(range(k+n-1,k-1,-1)))
            last=k
        self.f.append(tuple(range(last,last+n)))
    def turn(self,p,steps,c,n=12):
        self.rings([(V(p)+V((0,0,h)),V((r,0,0)),V((0,r,0)),tone(c,f))for h,r,f in steps],n)
    def orb(self,p,s,c,n=8,b=5,rough=0):
        k=len(self.v)
        self.turn((0,0,0),[(sin(a),max(.005,cos(a)),.67+.38*sin(a)+.1*cos(a)) for a in [pi*(j/b-.5) for j in range(b+1)]],c,n)
        for i in range(k,len(self.v)):
            d=1+rough*sin(i*3.7+cos(i*1.3))
            self.v[i]=tuple(o+u*l*d for o,u,l in zip(p,self.v[i],s))
    def line(self,a,b,r,c,end=None,n=6):
        v=V(b)-V(a)
        u=v.orthogonal().normalized()
        w=v.normalized().cross(u)
        e=r if end is None else end
        self.rings([(V(a),u*r,w*r,tone(c,.78)),(V(b),u*e,w*e,c)],n)
    def box(self,p,s,c,ang=0,chip=0):
        a,b,h=[x*.5 for x in s]
        k=len(self.v)
        for z,f in ((-h,.56),(h,1.12)):
            for x,y in ((-a,-b),(a,-b),(a,b),(-a,b)):
                self.point((p[0]+x*cos(ang)-y*sin(ang),p[1]+x*sin(ang)+y*cos(ang),p[2]+z+chip*sin(len(self.v)*.73)),tone(c,f))
        for row in ((3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)):
            self.f.append(tuple(k+i for i in row))
    def hoop(self,p,r,d,c,n=40):
        self.grid(n,6,lambda u,v:((p[0]+(r+d*cos(v*tau))*cos(u*tau),p[1]+(r+d*cos(v*tau))*sin(u*tau),p[2]+d*sin(v*tau)),tone(c,.8+.2*sin(v*tau))))
    def save(self,name,finish='matte',smooth=True):
        obj=bank.add('R'+name,self.v,self.f,self.c,finish,smooth)
        obj.hide_set(True)

def tone(c,f):return tuple(max(.001,min(1,t*f))for t in c)
def mix(c,c2,t):return tuple(a+(b-a)*t for a,b in zip(c,c2))
def clamp(a):return max(0,min(1,a))
def hill(x,z):return .29*sin(.223*x+.123*z)+.16*cos(.363*z-.087*x)+.075*sin(.51*x-.3*z)
def landscapes(out,root):
    global bank
    bank=out
    rng=random.Random(32244)
    r=rng.uniform
    gilt=(.72,.38,.102); ivory=(.82,.702,.51); wood=(.265,.107,.042); brass=(.37,.215,.091)
    leaf=(.154,.395,.092); mint=(.19,1,.75); violet=(.52,.165,1); amber=(1,.49,.076)
    rock=(.205,.224,.268); basalt=(.084,.117,.155); fog=(.49,.616,.666); blue=(.02,.357,.623)
    # The skylines are painted directly on the outward slope of a hemisphere.
    # Gradients and cloud fields run off the equator to conceal the edge of the world.
    for i,name in enumerate(('Day','Night','BlueHour')):
        low,high,cloud=[((1,.694,.32),(.042,.304,.6),(1,.88,.61)),((.385,.15,.275),(.023,.024,.096),(.442,.204,.407)),((.96,.43,.178),(.075,.14,.39),(.84,.37,.324))][i]
        def sky(u,v):
            a=tau*u; b=(v-.28)*2.18
            x=cos(a)*cos(b); y=sin(a)*cos(b); z=sin(b)
            cast=clamp(.55*sin(17*x+cos(9*y)+6*z)+.4*sin(21*y+19*z)+.4*cos(34*z+4*y)+.2*sin(42*x+12*y))
            cast*=clamp(1-abs(z-.35)*2.4)
            c=mix(low,high,clamp(z*1.6)**.68)
            return (x*156,y*156,z*156),mix(c,cloud,cast*.78)
        m=Mesh();m.grid(100,34,sky);m.save(name,'sky')
        m=Mesh()
        for j in range(3):
            def ridge(u,v):
                a=u*tau;d=40+j*20+1.8*v+cos(17*a)
                h=(5+5*j+3.8*cos(a*8+j)+1.8*sin(19*a+j)+2.3*cos(27*a-j)+.83*sin(64*a+j)+.57*cos(114*a))
                c=mix((.042,.156,.149) if i==0 else (.059,.056,.134),low,.08+.127*j)
                return (sin(a)*d,cos(a)*d,-13+(13+h)*v),mix(tone(c,.79+.30*cos(42*a)),cloud,clamp((v-.89)*9)*(.18 if i==0 else .61))
            m.grid(178,5,ridge)
        m.save(name+'Ridge','sky')
    m=Mesh();m.orb((0,0,0),(1,1,1),(1,.82,.45),24,12);m.save('Sun','glow')
    m=Mesh()
    for j in range(220):
        a=r(0,tau);h=r(.08,1.42);d=129
        x,y,z=sin(a)*d*cos(h),cos(a)*d*cos(h),d*sin(h)
        s=r(.035,.24)
        m.line((x,y,z-s),(x,y,z+s),s*.45,ivory,.01,4)
    m.save('Stars','glow')
    m=Mesh()
    def road(x,z):
        # Distance to the switchback across the four meadow quadrants.
        return min(hypot(x+12+.085*z+1.3*sin(.34*z),z-min(24,max(z,-12))),
                   hypot(x-min(13,max(-12,x)),z+12+sin(.49*x)),
                   hypot(x-13-.099*z-1.3*sin(.33*z),z-max(z,-12)))
    def grass(u,v):
        x=u*52-26;z=26-v*52
        d=road(x,z)
        c=mix((.072,.214,.064),(.4,.532,.119),.48+.22*sin(.82*x+.76*z)+.18*cos(1.4*z-.55*x)+r(-.1,.1))
        c=mix(c,(.632,.4,.18),clamp((2.05-d+r(-.42,.42))*.78))
        return (x,-z,hill(x,z)-.012),tone(c,r(.81,1.15))
    # Continue the playfield beyond the hedges. The overhead camera can
    # see the roots of the trees outside the walking area. Append four
    # cheap skirts to the existing draw rather than copying the meadow.
    def border(mesh,meadow):
        span=(25.56,25.92,26.,26.9,29.,32.,38.,48.,72.,111.) if meadow else (24.4,25.,26.,30.,64.,118.)
        for side in range(4):
            def edge(u,v):
                k=round(v*(len(span)-1))
                d=span[k]
                x,y=d,(1.-2*u)*d
                for _ in range(side):x,y=-y,x
                patch=.5+.27*cos(.819*x-.72*y)+.23*sin(.48*x+.42*y)
                if meadow:
                    apron=clamp((d-26)/12)
                    lift=hill(x,-y)+(-.33 if not k else -.064 if k==1 else .005)
                    lift+=(1.66*patch-.39)*apron+.028*max(0,d-38)
                    c=mix((.045,.121,.039),(.314,.487,.119),patch)
                    return (x,y,lift),tone(c,1.-.61*clamp((d-26)/11))
                return (x,y,-.052-.05*k-.32*max(0,k-1)),tone((.021,.032,.039),(.63+.5*patch)/(1+k*.56))
            mesh.grid(64 if meadow else 16,len(span)-1,edge)
    m.grid(126,126,grass);border(m,True);m.save('Meadow')
    m=Mesh()
    for i in range(3100):
        x=r(-24,24);z=r(-24,24);h=hill(x,z)-.033
        if road(x,z)<1.5:continue
        a=r(0,tau);sz=r(.067,.25)
        c=rng.choice((leaf,(.258,.432,.133),(.513,.582,.145)))
        for j in range(2):
            a+=1.73
            k=m.point((x-.09*cos(a),-z-.09*sin(a),h),tone(c,.35))
            m.point((x+.09*cos(a),-z+.09*sin(a),h),tone(c,.46))
            m.point((x+.15*cos(a),-z+.15*sin(a),h+sz),tone(c,1.69))
            m.f.append((k,k+1,k+2))
    m.save('Thatch')
    m=Mesh()
    for i in range(12):
        x,y=r(-.74,.74),r(-.74,.74);h=r(.17,.49)
        m.line((x,y,-.12),(x+.11,y,h),.013,leaf,.006,4)
        c=rng.choice((ivory,(.22,.181,.81),(.84,.189,.07),(1,.629,.07)))
        for j in range(5):
            a=j*tau/5;k=m.point((x+.11,y,h),amber)
            m.point((x+.11+.081*cos(a),y+.081*sin(a),h+.05),c)
            m.point((x+.11+.081*cos(a+.95),y+.081*sin(a+.95),h+.04),c)
            m.f.append((k,k+1,k+2))
    m.save('Poppies')
    # Orchard, alders and split-rail hawthorn hedges.
    for i,name in enumerate(('Oak','Autumn','Fir','Hedge')):
        m=Mesh()
        if i==3:
            for j in range(3):
                m.box((j*1.48-1.48,0,1),(.162,.17,2.54),wood)
                for sign in [-1,1]:
                    m.box((0,sign*.32,j*.54+.41),(3,.106,.12),wood,chip=.06)
                for q in range(5):
                    m.orb((j*1.38-1.38+r(-.4,.4),r(-.21,.21),r(.35,2)),(r(.53,1.14),r(.35,.57),r(.45,1.1)),tone(leaf,r(.42,1.17)),7,4,.18)
        else:
            m.turn((0,0,0),[(-.8,.55,.36),(.35,.34,.6),(2.4,.239,.82),(5,.08,1)],wood,8)
            for j in range(11 if i==2 else 19):
                a=2.37*j;h=1.7+(.344 if i==2 else .188)*j
                d=(1-j/(12 if i==2 else 21))**.52*(2.08 if i==2 else 2.54)
                pos=(d*cos(a),d*sin(a),h+r(.3,.79))
                m.line((0,0,h-.63),pos,.098,wood,.032)
                c=tone([leaf,(.804,.291,.053),(.046,.187,.136)][i],r(.56,1.12))
                if i==2:
                    # Wind-torn branches break the regular cone silhouette.
                    for u in range(5):
                        yaw=a+u*1.2566
                        spread=r(.82,1.22)*d
                        end=(spread*cos(yaw),spread*sin(yaw),h-.35+r(-.17,.32))
                        centre=V(end)*.64+V((0,0,h*.36+.12))
                        m.line((0,0,h+.49),end,.27,tone(c,.62),.014,5)
                        m.orb(centre,(.21+.24*d,.26+.2*d,.41),tone(c,r(.73,1.32)),5,3,.24)
                else:m.orb(pos,(1.52,1.33,1.12),c,9,5,.17)
        m.save(name)
    m=Mesh();m.box((0,0,.162),(2.19,.28,.324),wood)
    for i in range(23):
        x=r(-1,1);d=r(.36,.72)
        m.line((x,0,.3),(x+.04,.01,d),.012,leaf,.009,4)
        m.orb((x+.04,.01,d),(.061,.067,.074),rng.choice((ivory,amber,blue)),5,3)
    m.save('Planter')
    m=Mesh();m.orb((0,0,0),(.103,.214,.082),blue);m.orb((0,.134,.065),(.094,.116,.082),(.029,.738,.78))
    m.orb((0,.108,-.015),(.079,.122,.056),amber)
    m.line((0,.17,.059),(0,.371,.04),.046,wood,.004)
    for s in (-1,1):m.line((0,-.11,0),(s*.064,-.349,.032),.063,blue,.017)
    m.save('Kingfisher')
    m=Mesh()
    for j in range(8):
        m.line((0,0,0),(.425-j*.029,.122-j*.056,.014*cos(j)),.046,mix(blue,ivory,j/10),.013)
    m.save('Pinion')
    # Vault floor. Worn tile relief and turquoise pools.
    m=Mesh()
    for i in range(32):
        for j in range(32):
            x=(i-15.5)*1.5;y=(j-15.5)*1.5
            c=tone(basalt,r(.74,1.33))
            k=len(m.v)
            for dx,dy in [(-1,-1),(1,-1),(1,1),(-1,1)]:
                m.point((x+dx*.744,y+dy*.744,r(-.015,-.002)),tone(c,r(.81,1.25)))
            m.f.append((k,k+1,k+2,k+3))
    m.box((0,0,-.177),(50,50,.3),(.016,.023,.032));border(m,False);m.save('VaultFloor',smooth=False)
    m=Mesh()
    for j in range(9):
        h=r(-.014,-.004)
        m.orb((r(-2,2),r(-1,1),h),(r(.51,1.6),r(.304,.89),.024),(.043,.183,.201),12,4,.11)
    m.save('Pool','ice')
    m=Mesh()
    for j in range(12):
        for k in range(3):
            m.box((k-1,0,.285+j*.58),(.99,.81,.569),tone(rock,r(.55,1.07)),chip=.016)
            for s in [-1,1]:
                if rng.random()>.6:m.box((k-1,.409*s,.28+j*.58),(.94,.13,.53),tone(basalt,r(1,1.58)),chip=.04)
    for h in (.12,.52,3.62,5.712,6.32):m.box((0,0,h),(3,.98,.116),brass)
    m.save('Brick',smooth=False)
    m=Mesh()
    m.turn((0,0,0),[(0,.86,.8),(.33,.86,1),(.38,.72,.55),(.48,.7,.8),(.86,.56,1),(4.11,.48,.94),(4.38,.65,.71),(4.52,.71,1),(4.98,.78,.68),(5.5,.97,.82)],rock,12)
    for k in range(12):
        a=k*tau/12
        m.line((.52*sin(a),.52*cos(a),.65),(.48*sin(a),.48*cos(a),4.39),.076,basalt,.063)
    for z in (.47,.65,4.4,4.85):m.hoop((0,0,z),.71,.06,gilt,12)
    m.save('Column')
    m=Mesh()
    for j in range(20):
        a=(j+.5)*pi/20
        m.box((2.44*cos(a),0,3.22+2.44*sin(a)),(.53,.92,.365),tone(rock,r(.83,1.32)))
        m.line((2.17*cos(a-.081),-.47,3.22+2.17*sin(a-.081)),(2.17*cos(a+.081),-.47,3.22+2.17*sin(a+.081)),.059,gilt)
    for s in (-1,1):
        m.box((2.41*s,0,1.6),(.52,.91,3.48),rock)
        for h in (.22,.51,2.87,3.13):m.box((2.41*s,0,h),(.75,1.14,.164),brass)
    m.save('Arc')
    m=Mesh()
    for j in range(15):
        x=(j-7)*.297;h=3.12+sqrt(max(0,2.2**2-x*x))
        m.line((x,0,0),(x,0,h),.061,basalt)
        m.line((x,0,.16),(x,0,.022),.127,gilt,.005)
    for z in (.45,1.97,3.09):m.box((0,0,z),(4.51,.22,.155),brass)
    for s in (-1,1):
        m.line((0,0,2.13),(s*1.96,0,.48),.093,gilt)
        m.line((0,0,2.13),(s*1.96,0,3.08),.093,gilt)
    m.save('Seal','metal')
    m=Mesh()
    for j in range(18):
        x,y=r(-2.1,2.1),r(-1.9,1.9)
        m.line((x,y,.84),(x+r(-.31,.31),y+r(-.25,.25),r(-2.12,-.65)),r(.38,1),tone(basalt,r(.61,1.24)),.018)
    m.save('Fangs')
    m=Mesh();m.box((0,0,0),(58,58,1),(.03,.043,.073));m.save('Ceiling','sky')
    for name,s,h in [('Sarcophagus',(2.2,4.2),1.22),('Desk',(2.63,1.31),.96),('Chest',(1.18,.82),.86)]:
        m=Mesh();w,d=s;c=basalt if name=='Sarcophagus' else wood
        for z,f,t in ((.112,1.06,.217),(h*.5,.96,h*.87),(h-.04,1.06,.11),(h+.08,1.02,.12)):
            m.box((0,0,z),(w*f,d*f,t),tone(c,r(.75,1.54)))
        for sign in (-1,1):m.box((w*.32*sign,0,h+.11),(.067,d*1.06,.14),gilt)
        if name=='Desk':
            for j in range(9):m.box((r(-.79,.79),r(-.26,.26),h+.161+.018*j),(.33,.489,.027),ivory,r(-.4,.4))
        if name=='Sarcophagus':
            m.orb((0,1,1.42),(.39,.4,.38),rock)
            m.orb((0,-.22,1.41),(.53,1.19,.33),rock)
        if name=='Chest':m.box((0,.482,.6),(.21,.071,.3),gilt)
        m.save(name)
    m=Mesh()
    for j in range(36):
        x,y,z=r(-1.12,1.12),r(-1.63,1.63),r(.21,2)
        m.orb((x,y,z),(.235,.27,.28),ivory,7,4)
        for s in (-1,1):m.orb((x+.09*s,y-.214,z),(.078,.066,.081),basalt,5,3)
        m.line((x,y,z-.21),(x+r(-.64,.64),y+.18,z-.38),.052,ivory)
    m.save('Skulls')
    m=Mesh()
    for j in range(3):m.hoop((0,0,0),1-.093*j,.036,brass if j==1 else gilt)
    for j in range(16):
        a=tau*j/16
        m.line((.83*cos(a),.83*sin(a),0),(1.142*cos(a),1.142*sin(a),0),.058,ivory,.004)
    m.save('Armillary','metal')
    m=Mesh();m.turn((0,0,0),[(-.32,.38,.6),(0,.51,.91),(.13,.46,1),(.21,.58,1.23),(.45,.29,1),(.54,.33,.83),(1.11,.25,1.1),(1.22,.38,.8),(1.35,.54,1)],rock,9)
    m.hoop((0,0,1.27),.47,.051,gilt,9);m.save('Brazier')
    m=Mesh()
    for k in range(8):
        a=k*2.4;x=.294*cos(a);y=.294*sin(a)
        m.line((x,y,0),(x+.071,y,r(.31,.89)),.129,amber,.013)
    m.save('Fire','glow')
    m=Mesh()
    def plateau(u,v):
        a=tau*u
        d=v*(17+(.66*cos(a*9)+.53*sin(21*a))*v**8)
        c=mix((.091,.087,.127),(.264,.255,.27),clamp(.45+.29*sin(5*d+cos(5*a))+.17*cos(6*a)+r(-.12,.12)))
        c=mix(c,fog,clamp(v**8*(.87+.42*cos(7*a))))
        return (d*sin(a),-d*cos(a),-.027+.021*cos(9*d+3*a)+max(0,v-.93)**2*45),c
    m.grid(140,44,plateau)
    m.turn((0,0,0),[(-25,6,.32),(-5,14,.65),(-2,17,.81),(-.25,16.6,1)],basalt,34)
    m.save('Summit')
    m=Mesh()
    for j in range(6):
        x,y=r(-1.4,1.3),r(-1.1,1.3);h=r(.52,2.84)
        m.turn((x,y,0),[(-1,.98,.42),(.26,1.1,.8),(.55*h,.84,.84),(.81*h,.82,1.24),(.96*h,.56,.96),(h,.49,1.38)],tone(rock,r(.61,1.19)),7)
        m.orb((x,y,h*.97),(.63,.59,h*.069),fog,8,4,.21)
    m.save('Crags')
    # Etched planetary quadrants set flush with the frost. A fine seam marks
    # the actual playable perimeter so that collision and scenery agree.
    m=Mesh()
    bronze=(.47,.268,.107)
    for d,width in [(1.53,.027),(1.73,.018),(4.57,.022),(4.69,.046),(6.3,.033),(7.15,.022)]:
        m.hoop((0,0,.015),d,width,bronze,96)
    for i in range(32):
        a=tau*i/32
        def radial(d,yaw=0):
            return (d*cos(a+yaw),d*sin(a+yaw),.017)
        m.line(radial(4.67),radial(4.93 if i%4==0 else 4.78),.025,bronze,.012,4)
        if i%4==0:
            for sign in [-1,1]:
                m.line(radial(1.71,sign*.17),radial(3.86),.033,brass,.012,4)
                m.line(radial(5.6),radial(6.3,sign*.068),.024,brass,.012,4)
            m.orb(radial(4.26),(.084,.084,.031),gilt,7,3)
            m.line(radial(.04),radial(1.31),.038,brass,.007,4)
    for sign in [-1,1]:
        for j in range(12):
            m.box((sign*6.93,j*.88-4.84,.021),(.065,.73,.032),bronze)
        for j in range(16):
            m.box((j*.88-6.6,sign*5.29,.021),(.73,.065,.032),bronze)
    m.save('Orbits','metal')
    # Reusable coloured emission meshes. Their pivots and radii are in metres.
    for name,c in [('Amethyst',violet),('Jade',mint),('Honey',amber),('Scarlet',(1,.056,.017))]:
        m=Mesh()
        m.turn((0,0,0),[(-1,.022,.64),(-.17,.64,.65),(.25,.53,1),(1,.018,1.38)],c,6)
        m.save(name,'glow')
        m=Mesh();m.hoop((0,0,0),1,.022,c,56);m.save(name+'Ring','glow')
    m=Mesh();m.orb((0,0,0),(1,1,.063),(.025,.006,.056),32,8);m.save('Doorway','sky')
    m=Mesh();m.box((0,0,.5),(1,1,1),(.03,.026,.04));m.save('Dark',smooth=False)
    # Keep the phial opaque enough to reveal its heel, narrow lip and the
    # fingers surrounding it, even under the frontal dialogue fill light.
    m=Mesh()
    m.turn((0,0,0),[(-.079,.034,.24),(-.069,.052,.54),(-.042,.064,.81),(.002,.07,.94),
                     (.033,.057,1),(.056,.029,1.36),(.071,.021,.79),(.136,.016,1)],(.011,.27,.124),16)
    for z,d in [(-.073,.044),(-.056,.060),(.031,.059),(.068,.023),(.134,.021),(.141,.022)]:
        m.hoop((0,0,z),d,.004,gilt,16)
    for j in range(6):
        t=tau*j/6
        m.line((.052*sin(t),.052*cos(t),-.063),(.071*sin(t),.071*cos(t),-.013),.0034,brass,.0022)
        m.line((.071*sin(t),.071*cos(t),-.013),(.056*sin(t),.056*cos(t),.033),.0022,gilt,.0039)
        m.orb((.07*sin(t),.07*cos(t),-.013),(.006,.006,.009),mint,7,4)
    m.save('Potion','metal')
    # Hand thrown dark briar with a carved brass heel. Local +X aims along
    # the stem. Let a visible bowl, rim and coals catch the warm shot light.
    m=Mesh()
    ebony=(.081,.034,.021)
    m.line((0,0,0),(.044,0,-.008),.009,ebony,.012,10)
    m.line((.044,0,-.008),(.214,0,-.049),.013,wood,.02,10)
    for x in [.05,.15,.17]:
        z=.003-.232*x
        m.line((x,0,z),(x+.011,0,z-.003),.016+.027*x,brass,.017+.027*x,10)
    m.turn((.22,0,-.071),[(-.045,.018,.43),(-.039,.035,.68),(.011,.048,.92),(.083,.057,1.14),(.119,.065,.87),(.13,.061,1)],wood,18)
    for z,d in [(-.092,.041),(-.064,.05),(.041,.063),(.056,.064)]:
        m.hoop((.22,0,z),d,.0049,gilt,18)
    for j in range(12):
        a=tau*j/12
        def pt(d,z):return (.22+d*cos(a),d*sin(a),z)
        m.line(pt(.05,-.056),pt(.062,.031),.005,brass,.003,6)
    m.orb((.22,0,.06),(.056,.056,.008),ebony,14,4)
    m.save('Pipe')
    m=Mesh()
    for i in range(13):
        a=tau*i/13;d=.009+.032*(.5+.5*sin(i*3.84))
        m.orb((.22+cos(a)*d,d*sin(a),.067),(.012,.009,.004),(.9,.095+.067*cos(i),.012),6,3)
    m.save('Coal','glow')
    # The Last Draw. Comet ember, frost bloom and the boxers' hands.
    m=Mesh()
    for i in range(6):
        a=tau*i/6;x,y=.31*cos(a),.31*sin(a)
        m.orb((x,y,.21*cos(a*5)),(.54,.64,.59),tone(fog,r(.75,1.24)),7,4,.13)
    m.save('Puff')
    m=Mesh()
    for i in range(6):
        a=tau*i/6;x,y=cos(a),sin(a)
        m.line((0,0,0),(x,y,.2),.143,(.8,.38,1),.022,6)
        m.line((x,y,.2),(1.6*x,1.6*y,.58),.153,(.055,.86,.99),.003,5)
    m.save('IceBloom','glow')
    m=Mesh()
    # Sleeves and hands are separate so the duel hides the casting staff
    # throughout the boxing scene. Rings are raised above the knuckles.
    # Fitted sleeves with a turned linen cuff, three rows of piping and a
    # moving wrist. The back of each hand is a continuous tapered surface.
    m.turn((0,0,0),[(-.023,.071,.56),(.03,.102,.91),(.068,.109,.92),(.083,.103,.7),(.141,.09,.92),(.183,.083,.74),(.213,.09,.97),(.269,.069,.86),(.297,.065,.73)],(.126,.071,.179),18)
    for z,d in [(.071,.109),(.193,.087),(.205,.089),(.266,.07)]:
        m.hoop((0,0,z),d,.005,gilt,18)
    m.turn((0,0,.269),[(0,.064,.59),(.017,.071,.88),(.036,.069,1),(.043,.073,1.03)],(.61,.541,.45),18)
    for i in range(12):
        a=tau*i/12
        m.line((.105*cos(a),.105*sin(a),.074),(.086*cos(a),.086*sin(a),.191),.0024,brass,.0024,4)
    m.save('Cuff')
    for side in [-1,1]:
        m=Mesh();skin=(.467,.215,.126)
        def hand(u,v,t):return V((side*u,v,t))
        rings=[]
        for h,w,d,off,shade in [(-.08,.044,.021,.014,.86),(-.061,.051,.027,.013,1),(-.023,.052,.029,.006,.89),(.015,.046,.029,0,.96),(.046,.042,.033,0,.72),(.063,.041,.030,0,.84)]:
            rings.append((V((0,off,h)),V((w,0,0)),V((0,d,0)),tone(skin,shade)))
        m.rings(rings,15)
        # Each digit curls over the palm. Loft a closed cross-section along
        # the full arc to avoid gaps or a row of spherical knuckles.
        for i in range(4):
            x=(i-1.5)*.0256
            length=[.84,.96,1,.955][i]
            w=[.0118,.0131,.0139,.0134][i]
            rings=[]
            for y,z,angle,g,shade in [(.03,-.022,0,.78,.84),(.032,-.063,0,1.02,1),(.026,-.082,.62,1.04,1.12),(.01,-.089,1.35,.99,.93),(-.016,-.084,1.74,.86,.82),(-.028,-.079,2.25,1.04,.97),(-.036,-.064,2.84,.96,.91),(-.035,-.044,3,.9,.79),(-.032,-.031,3.29,.71,.93),(-.03,-.028,3.36,.26,.63)]:
                rings.append((hand(x,y,z*length),V((-w*g,0,0)),V((0,w*g*cos(angle),-w*g*sin(angle))),tone(skin,shade)))
            m.rings(rings,10)
            m.line(hand(x*.67,.024,.034),hand(x,.038,-.068*length),.004,tone(skin,.86),.006,7)
            if i==1:
                m.line(hand(x,.001,-.086),hand(x,-.011,-.084),.0146,brass,.0148,12)
                m.orb(hand(x,-.004,-.097),(.008,.008,.006),gilt,8,5)
        m.orb(hand(.031,-.02,.009),(.022,.024,.043),skin,12,6)
        m.line(hand(.038,-.028,.01),hand(.037,-.049,-.037),.0175,skin,.0166,10)
        m.orb(hand(.037,-.049,-.037),(.0168,.016,.017),tone(skin,.95),10,6)
        m.line(hand(.037,-.049,-.037),hand(.008,-.052,-.058),.0164,skin,.0137,10)
        m.orb(hand(.008,-.052,-.058),(.014,.0138,.0137),skin,10,6)
        m.orb(hand(.014,-.064,-.052),(.0105,.0026,.009),(.613,.336,.207),10,4)
        m.save('FistL' if side<0 else 'FistR')
    # Scuffed oxblood gauntlet. Local -Z points toward the fingertips so
    # the exact same bank section can be worn, thrown and dropped flat.
    m=Mesh(); leather=(.171,.034,.027); piping=(.628,.31,.108)
    rings=[]
    for h,w,d,y,shade in [(-.083,.045,.025,-.01,.53),(-.068,.057,.036,-.004,.89),(-.031,.063,.036,.002,1.2),(.014,.053,.033,.002,.79),(.039,.047,.029,0,.92),(.046,.049,.031,0,.81)]:
        rings.append((V((0,y,h)),V((w,0,0)),V((0,d,0)),tone(leather,shade)))
    m.rings(rings,14)
    for digit in range(4):
        f=(digit-1.5);w=[.012,.014,.015,.014][digit]; x=f*.028
        length=[.061,.079,.084,.072][digit]; rings=[]
        for u,shade,g in [(0,.76,.89),(.2,1.16,1),(.36,.61,.88),(.48,1.26,.96),(.76,.79,.86),(.92,.98,.75),(1,.67,.42),(1.02,.67,.12)]:
            rings.append((V((x+.006*f*u,-.034*u*u,-.061-length*u)),V((-w*g,0,0)),V((0,w*g*1.31,-w*g*.43*u)),tone(leather,shade)))
        m.rings(rings,9)
        m.orb((x,.028,-.054),(.011,.005,.012),brass,7,4)
        m.line((x*.69,.031,.012),(x,.037,-.04),.0022,piping,.0015,5)
    m.line((.043,-.01,.017),(.081,-.025,-.029),.022,leather,.017,9)
    m.line((.081,-.025,-.029),(.084,-.036,-.052),.017,tone(leather,.93),.014,9)
    m.orb((.084,-.036,-.052),(.014,.013,.013),leather,8,4)
    m.turn((0,0,.018),[(0,.047,.6),(.01,.058,.8),(.026,.055,1),(.055,.063,.86),(.078,.078,1),(.086,.079,.56),(.086,.066,.36),(.061,.058,.19)],leather,16)
    for z,w in [(.027,.058),(.072,.065),(.098,.078)]:m.hoop((0,0,z),w,.0036,piping,16)
    for j in range(3):
        for sign in [-1,1]:
            m.line((sign*.014,.054+j*.003,.03+j*.012),(-sign*.014,.057+j*.003,.042+j*.012),.0021,brass,.0021,5)
    m.save('Glove')
    m=Mesh()
    for j in range(8):
        x=j*1.76-6.16
        m.box((x,0,2.32),(1.73,1.24,4.7),tone(ivory,r(.62,.87)))
        m.box((x,-.651,2.67),(1.13,.121,2.31),wood)
        for k in range(3):m.box((x+(k-1)*.36,-.728,2.67),(.274,.062,2.2),blue)
        for h in (1.5,2.69,3.8,4.56):m.box((x,-.753,h),(1.51,.16,.124),brass)
    for s in [-1,1]:
        m.turn((s*6.92,0,0),[(0,1.3,.66),(.49,1.3,.9),(.54,1.06,1),(6.31,1.06,.93),(6.62,1.34,1.13)],ivory,9)
        m.turn((s*6.92,0,6.62),[(0,1.43,.74),(3.53,.026,1.4)],(.11,.236,.316),9)
        m.line((s*6.92,0,10.13),(s*6.92,0,11.21),.065,gilt,.009)
    m.box((0,0,4.9),(14,1.78,.5),wood)
    m.save('College',smooth=False)
    m=Mesh()
    for i in range(11):
        x=(i-5)*.55
        m.box((x,0,2.04),(.533,.164,4.16),tone(wood,r(.67,1.21)))
        for h in (.26,3.82):m.box((x,0,h),(.564,.291,.098),brass)
    for i in range(5):m.box((0,0,.79+i*.62),(6.26,.694,.063),brass)
    for i in range(106):
        x=-2.9+(i%21)*.283;h=.86+.62*(i//21)
        m.box((x,.26,h+.236),(.206,.36,r(.336,.526)),rng.choice((brass,ivory,blue,leaf,wood)))
        m.box((x,.459,h+.264),(.196,.031,.036),gilt)
    m.save('Library',smooth=False)
    # The vestibule's drowned saints guard an orrery. The pointed recesses
    # and chains are shallow relief, entirely on the wall side of the collision.
    m=Mesh()
    for j in range(36):
        a=tau*(j+.5)/36
        def pt(d,off=0,depth=-.03):return (d*cos(a+off),depth,d*sin(a+off))
        m.line(pt(1.735,-.095),pt(1.735,.095),.093,rock,.093,8)
        m.line(pt(1.535,-.093,-.14),pt(1.535,.093,-.14),.031,gilt,.031,6)
        m.line(pt(1.73,0,-.16),pt(1.88,0,-.16),.036,gilt,.026,6)
        if j%3==0:
            for s in [-1,1]:m.line(pt(1.53),pt(.82,.203*s),.043,brass,.066)
            m.line(pt(.76),pt(.572),.07,gilt,.012)
    for s in [-1,1]:
        x=s*2.88
        m.box((x,.05,.12),(1.61,.23,4.26),basalt)
        for k in range(2):
            m.box((x+.80*(k*2-1),-.14,.12),(.104,.201,4.24),rock)
            m.box((x,-.103,2.21*(k*2-1)+.12),(1.82,.243,.162),brass)
        # Helmet, folded robes and crossed hands, all carved into the niche.
        m.orb((x,-.20,1.16),(.39,.24,.47),rock,12,7,.08)
        m.orb((x,-.43,1.11),(.21,.126,.275),ivory)
        m.turn((x,-.18,-.19),[(-1.63,.69,.69),(-1.26,.52,.93),(-.41,.409,.68),(.36,.46,.86),(.88,.59,1.14),(1.11,.29,.92)],basalt,12)
        for hand in [-1,1]:
            m.line((x+.42*hand,-.27,.63),(x+.37*hand,-.52,.11),.174,rock,.158,8)
            m.line((x+.37*hand,-.52,.11),(x-.134*hand,-.58,.39),.123,rock,.097,8)
            m.orb((x-.13*hand,-.563,.41),(.074,.086,.126),ivory)
            m.line((x+.28*hand,-.45,1.29),(x+.075*hand,-.57,1.52),.065,gilt,.016)
        for h in [-1.92,-1.76,1.93]:m.box((x,-.291,h),(1.63,.71,.142),rock)
    m.save('Saints')
    m=Mesh()
    for j in range(12):
        a=tau*j/12
        m.line((1.34*cos(a),-.073,1.34*sin(a)),(1.13*cos(a),-.073,1.13*sin(a)),.034,mint,.009)
    m.save('RuneClock','glow')
    m=Mesh()
    for j in range(6):
        x,y=r(-.36,.36),r(-.265,.265)
        h=r(.13,.41)
        m.turn((x,y,0),[(0,.067,.78),(h,.064,1.36)],ivory,7)
        m.line((x,y,h),(x,y,h+.069),.014,wood,.002)
    m.save('Candles')
    # Aster's corneal inserts. Local X across, Y out of the socket. The orbital
    # pivots are exported from the web sculpture alongside the body skeleton.
    m=Mesh()
    def eye(u,v):
        x=2*u-1; z=2*v-1;curve=1-x*x
        return (.014*x,.0018*curve-.0058*x*x-.002*z*z,z*.00472*curve**.66),tone((.69,.634,.543),.72-.23*z)
    m.grid(16,6,eye);m.save('Sclera')
    m=Mesh()
    m.orb((0,.00151,0),(.0051,.00147,.00495),(.04,.022,.031),14,7)
    m.orb((0,.00199,0),(.00431,.00138,.00429),(.237,.381,.304),14,8)
    m.orb((0,.00274,0),(.00252,.001,.00281),(.004,.003,.008),12,7)
    m.orb((.00173,.00365,.0015),(.0009,.00057,.00096),(.92,1,.94),8,5)
    m.save('Iris')
    m=Mesh()
    def lid(u,v):
        x=2*u-1;z=2*v-1;curve=1-x*x
        return (.0158*x,.00425*curve-.007*x*x-.001*z*z,z*.0057*curve**.69),tone((.336,.149,.104),.83+.3*z)
    m.grid(16,5,lid);m.save('Blink')
    m=Mesh()
    for j in range(4):
        for k in range(7):
            def tip(u):
                return (.036*(u-.5),-.002*cos(2*pi*u)-.001*j,.0043*sin(pi*u)-.0022*u+.0012*j)
            m.line(tip(k/7),tip((k+1)/7),.0013,tone((.289,.215,.194),.78+j*.17),.0011,5)
    m.save('Brow')
    # Tapered strands in small sweeps break the large flat locks on the temples.
    m=Mesh()
    for side in [-1,1]:
        for strand in range(38):
            pitch=r(0,1);bend=r(0,1);drop=r(.073,.13)
            def hair(t):
                x=.069+.04*pitch+.016*sin(pi*t)+.006*sin(6*t+bend)
                y=.091-.063*pitch-.035*t+.009*cos(4.1*t+pitch)
                z=.197-drop*t+.007*sin(t*4+pitch)
                return (side*x-.015,y,z)
            c=mix((.122,.094,.092),(.615,.567,.52),bend)
            for j in range(7):m.line(hair(j/7),hair((j+1)/7),.0021*(1-j/7),c,.00192*(1-j/7),4)
    m.save('Sideburn')
