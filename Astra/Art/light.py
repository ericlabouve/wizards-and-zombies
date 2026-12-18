"""Small shared meshes for live hazards, dials, relics and spells."""
import sys, math
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
from meshbank import Bank
import spell_relief
from math import sin,cos,pi,tau
bank=Bank("light")
colors=[(.07,.72,1.),(1.,.29,.032),(.02,.91,.27),(.43,.095,1.),(1.,.056,.015),(1.,.64,.13),(.76,1.,1.),(.02,.26,.43)]
def mesh(name,fn,n,h,col,mat='glow',smooth=True):
    v=[];f=[];c=[]
    for i in range(h+1):
        for j in range(n):
            x,y,z,l=fn(j*tau/n,i/h)
            v.append((x,y,z));c.append([a*l for a in col])
            if i<h:
                k=n*i+j;q=n*i+(j+1)%n
                f.append((k,q,q+n,k+n))
    bank.add(name,v,f,c,mat,smooth)
def lathe(name,rings,col,material='metal',n=24):
    def point(a,t):
        r,z,l=rings[round(t*(len(rings)-1))]
        return cos(a)*r,sin(a)*r,z,l*(1-.13*(int(round(a*n/tau))%2))
    mesh(name,point,n,len(rings)-1,col,material,False)
# Single-section designs keep the telegraphs and burst particles batched.
# Longitudinal beams use local Z. Rings lie on XY at the gameplay radius.
gold=(.81,.49,.185)
bronze=(.28,.12,.035)
ocean=(.013,.046,.072)
jade=(.022,.28,.26)
silver=(.88,.84,.63)

def tint(rgb,factor):
    return tuple(factor*v for v in rgb)

def mix(a,b,amount):
    return tuple(x+(y-x)*amount for x,y in zip(a,b))

def radial(a,r,z):
    return (r*cos(a),r*sin(a),z)

class Relief:
    def __init__(self):
        self.verts=[]; self.faces=[]; self.paint=[]

    def surface(self,n,h,point):
        base=len(self.verts)
        for j in range(h+1):
            for i in range(n):
                pos,col=point(i*tau/n,j)
                self.verts.append(pos)
                self.paint.append(col)
                if j<h:
                    a=base+n*j+i
                    b=base+n*j+(i+1)%n
                    self.faces.append((a,b,b+n,a+n))

    def profile(self,rows,n=48,shape=radial):
        def point(a,j):
            r,z,col=rows[j]
            return shape(a,r,z),col
        self.surface(n,len(rows)-1,point)

    def kite(self,centre,length,width,depth,col):
        # A double pyramid with a long axis along the compass bearing.
        k=len(self.verts)
        for d in (depth,tuple(-x for x in depth),length,width,
                  tuple(-x for x in length),tuple(-x for x in width)):
            self.verts.append(tuple(x+y for x,y in zip(centre,d)))
        self.paint.extend([col,col,tint(col,.74),tint(col,.31),col,tint(col,.66)])
        for i in range(4):
            a,b=k+2+i,k+2+(i+1)%4
            self.faces.extend(((k,a,b),(k+1,b,a)))

    def hoop(self,r,z,width,col,tilt=0,n=48):
        def point(a,j):
            b=j*tau/6
            x,y,h=radial(a,r+width*cos(b),width*sin(b))
            return (x,y*cos(tilt)-h*sin(tilt),z+y*sin(tilt)+h*cos(tilt)),tint(col,.73+.26*cos(b-.9))
        self.surface(n,6,point)

    def add(self,key,finish='glow',smooth=True):
        bank.add(key,self.verts,self.faces,self.paint,finish,smooth)

def sigil(index,hue):
    # Compass bearings remain open between the outer track and the cast radius.
    high=mix(hue,(1.,1.,1.),.15)
    rim=tint(hue,.36)
    ring=Relief()
    ring.profile([(1.016,0,rim),(1,.025,high),(.984,0,rim),(1,-.025,high),(1.016,0,rim)],72)
    ring.profile([(1.064,0,rim),(1.056,.009,hue),(1.048,0,rim),(1.056,-.009,hue),(1.064,0,rim)],72)
    for j in range(24):
        a=tau*j/24
        reach=.129 if j%6==0 else .081 if j%2==0 else .022
        ring.kite(radial(a,1.03,0),radial(a,reach,0),radial(a+pi/2,.026,0),(0,0,.034),high if j%2==0 else hue)
    ring.add('LR'+str(index))

    # A bright keel, fluted girdle and dark points make each rotating mote
    # readable on both the pale salt and the shadowed starting beach.
    mote=Relief()
    def facet(a,r,z):
        return radial(a+.31*z,r*(.85+.15*cos(4*a)),z)
    rows=[(.008,-1,rim),(.61,-.24,hue),(.77,-.14,high),
          (.74,.12,tint(hue,.13)),(.72,.15,hue),(.42,.63,tint(hue,.24)),(.008,1,high)]
    def cut(a,j):
        radius,z,col=rows[j]
        return facet(a,radius,z),tint(col,.56+.44*cos(3*a+.58*j))
    mote.surface(8,len(rows)-1,cut)
    mote.add('LD'+str(index),'glow',False)

    # Continuous axial core for adjacent path segments, with paired ribbons
    # that emerge and fold back into the core at the ends.
    beam=Relief()
    beam.surface(8,1,lambda a,j:(radial(a,.020,j-.5),high if cos(a*4)>0 else tint(hue,.56)))
    for side in (0,pi):
        def filament(a,j):
            t=j/8
            u=side+pi*1.5*t
            x,y,z=radial(u,.017+.021*sin(t*pi),t-.5)
            return (x+.005*cos(a),y+.005*sin(a),z),tint(hue,.28+.62*sin(pi*t))
        beam.surface(4,8,filament)
    beam.add('LB'+str(index))

for i,c in enumerate(colors):
    sigil(i,c)

def pearl():
    # The moving gold band is a separate spell effect. The two thin fixed
    # brass meridians surround a nacreous centre with a warm shoulder.
    body=Relief()
    def shell(a,j):
        lat=(j/18-.5)*3.138
        z=sin(lat); r=cos(lat)
        ribbon=.5+.5*sin(13*z+2.6*sin(3*a+lat))
        colour=mix((.31,.38,.63),(.96,.64,.61),ribbon)
        colour=mix(colour,(.37,.95,.78),(.5+.45*cos(2*a))*(1-abs(z)))
        gleam=max(0,.76*cos(a-.73)*r+.65*z)**22
        return radial(a,.107*r,.107*z),mix(tint(colour,.82+.17*z),(.98,1.,1.),gleam)
    body.surface(36,18,shell)
    body.hoop(.19,0,.008,gold,pi/2)
    body.hoop(.173,0,.006,gold,-.43)
    for sign in (-1,1):
        body.kite((0,0,sign*.153),(0,0,.056),(.015,0,0),(0,.015,0),gold)
        body.kite((0,0,sign*.206),(.033,0,0),(0,.012,0),(0,0,.044),gold)
    body.add('LPearl','ice')
pearl()

def resonator():
    # The rotating SCarve carries the hands. Keep its entire path above the
    # fixed enamel face, and isolate the raised bezel outside the moving rim.
    dial=Relief()
    dial.profile([(1.72,-.23,bronze),(2.08,-.14,ocean),(2.10,.026,bronze),
                  (2.085,.066,gold),(2.052,.081,silver),(2.026,.081,gold),
                  (2.01,.064,bronze),(1.91,.064,ocean),(1.892,.074,gold),
                  (1.875,.074,gold),(1.865,.036,bronze),(1.741,.031,ocean),
                  (1.67,.031,(.064,.129,.134)),(1.39,.031,ocean),
                  (1.35,.031,bronze),(1.32,.031,jade),(1.29,.031,ocean),
                  (.68,.031,(.038,.101,.115)),(.62,.031,ocean),
                  (.48,.029,bronze),(.33,.03,ocean),(.22,.035,jade),
                  (.18,.062,gold),(.143,.071,bronze),(.12,.079,jade),
                  (.052,.104,(.14,.62,.66)),(.001,.109,silver)],96)
    for j in range(72):
        a=tau*j/72
        main=j%6==0
        dial.kite(radial(a,1.96,.072),radial(a,.061 if main else .033,0),
                  radial(a+pi/2,.055 if main else .022,0),
                  (0,0,.017),(.15,.95,1.) if main else gold)
    # Two-tone compass inlay with eight long rays and eight short ones.
    for j in range(16):
        a=tau*j/16
        length=.81 if j%2==0 else .38
        dial.kite(radial(a,.488+length/2,.048),radial(a,length/2,0),
                  radial(a+pi/2,.134 if j%2==0 else .082,0),(0,0,.016),gold if j%2==0 else bronze)
    dial.add('LPlate','metal',False)
resonator()

def font():
    bowl=Relief()
    # Faceted basalt foot beneath an abalone cup, with bright brass rolled lips.
    def flute(a,r,z):
        return radial(a,r*(1+.037*cos(16*a)),z)
    bowl.profile([(.492,0,ocean),(.49,.069,(.082,.108,.126)),
                  (.468,.082,gold),(.411,.087,bronze),(.373,.15,ocean),
                  (.307,.51,(.053,.104,.113)),(.33,.544,gold),
                  (.341,.567,bronze)],64,flute)
    bowl.profile([(.313,.53,bronze),(.345,.592,gold),(.48,.654,bronze),
                  (.563,.785,ocean),(.589,.874,bronze),(.623,.894,gold),
                  (.619,.926,silver),(.512,.925,gold),(.492,.901,bronze),
                  (.485,.886,jade)],64)
    for k in range(24):
        # Scallop tiles reflect different colours as they curl toward the rim.
        a=k*tau/24
        def tile(u,j):
            t=j/8
            ang=a+.127*sin(u)*(.04+.96*sin(pi*t)**.68)
            r=.37+.224*sin(t*1.56)+.034*cos(u)*sin(t*pi)
            z=.60+.287*t+.006*cos(u)*sin(pi*t)
            color=mix((.025,.19,.19),(.75,.49,.45),.47+.44*cos(k*2.3+3*u+t*5))
            return radial(ang,r,z),tint(color,.64+.36*cos(u))
        bowl.surface(10,8,tile)
    for k in range(8):
        a=tau*(k+.5)/8
        # Pendant brass ribs and sea-glass drops.
        for radius,z,height,width,col in [(.565,.751,.18,.05,gold),
                                          (.58,.566,.069,.022,jade),(.37,.326,.276,.024,bronze)]:
            bowl.kite(radial(a,radius,z),radial(a+pi/2,width,0),
                      (0,0,height),radial(a,.85*width,0),col)
    def water(a,j):
        r=.486*(1-.998*j/20)
        wave=.5+.5*sin(39*r+3*a)
        return radial(a,r,.887+.007*wave-.054*(1-r/.486)**5),mix(ocean,(.025,.52,.54),wave**3)
    bowl.surface(64,20,water)
    bowl.hoop(.331,1.235,.013,gold,.24)
    bowl.hoop(.384,1.235,.011,gold,pi/2)
    for sign in (-1,1):
        bowl.kite((.334*sign,0,1.235),(.054,0,0),(0,.026,0),(0,0,.026),silver)
    bowl.kite((0,0,1.62),(.061,0,0),(0,.025,0),(0,0,.078),gold)
    bowl.add('LFont','metal')
font()
lathe('LChest',[(.65,0,.4),(.73,.1,.7),(.71,.18,.45),(.65,.23,.16),(.68,.55,.18),(.72,.61,.75),(.72,.68,.98),(.7,.72,.16),(.68,.75,.62),(.63,.88,.4),(.5,1.,.68),(.07,1.02,.45)],gold,n=8)
# Wind-cut mantles and hanging veils on the seven witnesses.
def mantle(a,t):
    fold=.068*cos(13*a+t*1.6)+.038*sin(28*a+3*t)+.089*sin(5*a)
    r=.27+.43*(1-t)**2+.13*sin(t*pi)+.22*t**8+fold*(1.17-.65*t)
    return (.89*r*cos(a),.83*r*sin(a)-.22*(1-t)**3,
        1.53*t+(.12*sin(5*a)+.06*cos(14*a))*(1-t)**5, (.61+.24*t+2.2*fold))
mesh('LVeil',mantle,96,13,(.037,.046,.085),'matte')
def hood(a,t):
    r=.43*(1-t*t)**.5*(1+.067*cos(8*a))
    return (r*cos(a),r*sin(a)+.08-.17*t,t*.6+1.47,.63+.26*cos(a*7))
mesh('LHood',hood,48,21,(.05,.066,.115),'matte')
mesh('LHollow',lambda a,t:(.224*cos(a)*sin(pi*t),.466+.055*sin(a)*sin(pi*t),1.67-.294*cos(pi*t),.92),32,18,(.002,.003,.007),'matte')
# The lanterns sit in open cages so the pearl light remains visible
# against the eclipsed moon. A matching chain of teeth hangs on each collar.
crook=Relief()
crook.profile([(.022,-1,bronze),(.026,-.87,gold),(.019,.14,ocean),(.033,.18,gold),
    (.019,.21,bronze),(.023,.74,bronze),(.062,.78,gold),(.085,.82,bronze),(.042,.88,gold)],12)
for k in range(4):
    a=tau*k/4
    def prong(v,j):
        t=j/14
        angle=a+.8*t
        x,y,_=radial(angle,.026+.132*sin(t*pi),0)
        return (x+.015*cos(v),y+.015*sin(v),.82+.38*t),mix(bronze,silver,.5+.5*sin(3*t+v))
    crook.surface(6,14,prong)
crook.kite((0,0,1.23),(.049,0,0),(0,.049,0),(0,0,.12),gold)
crook.add('LStaff','metal')
mantleRing=Relief()
mantleRing.profile([(.41,1.26,bronze),(.55,1.42,gold),(.56,1.44,silver),
                    (.54,1.46,ocean),(.375,1.55,bronze),(.33,1.58,gold)],48)
for j in range(24):
    a=tau*j/24
    drop=.066+.13*(j%3==0)+.08*cos(a*4)**4
    mantleRing.kite(radial(a,.49,1.39-drop*.57),radial(a,.055,drop),
                     radial(a+pi/2,.057,0),radial(a,.021,-.024),gold if j%3==0 else bronze)
    mantleRing.kite(radial(a,.56,1.43),radial(a,0,.034),radial(a+pi/2,.026,0),radial(a,.018,0),jade)
# Clavicle-to-waist chains with a recessed hourglass pendant.
for sign in (-1,1):
    for j in range(17):
        t=j/16
        mantleRing.kite((sign*.33*(1-t),.414+.063*sin(pi*t),1.41-.44*t),
            (.021,0,0),(0,.018,0),(0,0,.033),silver if j%4==0 else gold)
for sign in (-1,1):
    mantleRing.kite((0,.442,.904+.068*sign),(.078,0,0),(0,.036,0),(0,0,.093),gold)
mantleRing.add('LCollar','metal',False)

# Spell-specific components retain the axial joint space of the spell poses.
# Rods align with local Z. Tiny inlays are painted into the same instance.
for name,col,crest in [('LBark',(.18,.07,.024),(.49,.31,.09)),('LOnyx',(.011,.004,.026),(.20,.041,.29)),
                       ('LStem',(.025,.17,.072),(.42,.68,.11)),('LAlloy',(.109,.21,.34),(.66,.91,1.))]:
    b=Relief()
    def fluteSpell(a,j):
        t=j/8
        u=a+.85*t
        r=(1-.44*t)*(.89+.11*sin(5*a))
        return radial(u,r,t-.5),mix(col,crest,(.52+.46*sin(5*a))**3)
    b.surface(15,8,fluteSpell)
    b.profile([(.001,-.5,col),(.86,-.5,col),(.87,-.47,crest)],15)
    b.profile([(.46,.46,crest),(.49,.5,col),(.001,.5,col)],15)
    b.add(name,'metal' if name=='LAlloy' else 'matte')
for name,col,crest in [('LSpirit',(.009,.003,.028),(.38,.11,.68)),('LFrostHelm',(.031,.15,.41),(.5,.91,1.)),
                        ('LCoal',(.031,.012,.04),(1.,.16,.018)),('LBud',(.006,.113,.069),(.47,.79,.13))]:
    gem=Relief()
    def scalePoint(a,j):
        t=j/10
        plate=(.5+.5*cos(6*a))**2
        r=.004+sin(pi*t)**.61*(.85+.15*plate)
        return radial(a+.53*t,r,2*t-1),mix(col,crest,.06+.86*plate*(.27+.7*t))
    gem.surface(24,10,scalePoint)
    # Sable's blade and smaller masks use the plain underlayer.
    if name=='LSpirit':gem.add('LObsidian','matte')
    spell_relief.add(name,gem)
    gem.add(name,'ice' if name=='LFrostHelm' else 'matte')
for name,col,tip in [('LFrond',(.016,.23,.057),(.45,1.,.22)),('LPetal',(.42,.027,.14),(1.,.63,.48)),
                     ('LCinder',(.94,.058,.002),(1.,.82,.079))]:
    blade=Relief()
    def petal(a,j):
        t=j/9
        fire=name=='LCinder'
        r=.005+sin(pi*t)**.73*((1.36-t) if fire else (.71+.67*t))
        return (cos(a)*r+.29*sin(t*tau)*fire,.29*sin(a)*r+.47*t*t,2*t-1),mix(col,tip,.55*t+.44*abs(sin(a))**4)
    blade.surface(10,9,petal)
    blade.add(name,'glow')

# The drops share a colour language with the drowned court, but stay separate
# from the spell motes and the seven story pearls. Dimensions are in metres.
# One emissive section per pickup keeps crowded waves in two instance batches.
def shard():
    # A slanting fracture, icy outer ridges and a deep, uneven turquoise core.
    # Small split faces carry the flash of the cut without a second glass shell.
    rims=[(-.125,.027,-.029),(-.06,.046,-.011),(.013,.071,.001),
          (.085,.054,.013),(.119,.032,.029)]
    rings=[]
    for i,(z,r,shift) in enumerate(rims):
        row=[]
        for j in range(8):
            a=tau*j/8+.08*sin(i*4+j)
            rough=r*(1+.13*cos(7*i+3*j))
            row.append((shift+rough*cos(a),.73*rough*sin(a),
                        z+.011*sin(j*1.9+i)-.018*cos(a+i*.45)))
        rings.append(row)
    v=[]; faces=[]; paint=[]
    palette=[(.08,.63,.51),(.006,.25,.20),(.002,.092,.095),
             (.001,.018,.027),(.012,.112,.088),(.18,.61,.50),(.48,.88,.79)]
    def cut(points,levels,i,j):
        base=len(v)
        v.extend(points)
        faces.append((base,base+1,base+2))
        # Glancing reflections of the sun along a few chipped edges.
        gain=.39+.61*(.5+.5*cos(4*j-1.4*i))
        for k,level in enumerate(levels):
            colour=palette[level]
            if (j+3*i)%11==1 and k==0:
                colour=(.91,.65,.31)
            elif (j+5*i+k)%9==2:
                colour=(.08,.72,.54)
            paint.append(tuple(x*gain for x in colour))
    for j in range(8):
        a=(j+1)%8
        cut([(-.052,-.006,-.18),rings[0][a],rings[0][j]],(0,1,1),0,j)
        for i,(lo,hi) in enumerate(zip(rings,rings[1:]),1):
            cut([lo[j],lo[a],hi[j]],(i,i,i+1),i,j)
            cut([lo[a],hi[a],hi[j]],(i,i+1,i+1),i,j+2)
        cut([rings[-1][j],rings[-1][a],(.055,.012,.18)],(5,5,6),5,j)
    bank.add('LShard',v,faces,paint,'glow',False)

def mana():
    # Sweep two breaking wave crests around the glass. Warp the meridians
    # themselves to follow the current so the foam stays crisp on a small mesh.
    v=[(0.,0.,-.09)]
    paint=[(.14,.83,.93)]
    faces=[]
    n=24
    for i in range(1,9):
        latitude=pi*(i/9-.5)
        for j in range(n):
            angle=tau*j/n+.225*i+.13*sin(latitude*3)
            theta=latitude+.14*sin(3*angle-3*latitude)*cos(latitude)
            z=sin(theta)
            r=cos(theta)
            v.append((.09*r*cos(angle),.09*r*sin(angle),.09*z))
            crest=j%12
            wave=(.72,.12,.015,.065,.008,.012,.04,.005,.0,.025,.008,.17)[crest]
            foam=wave*(.68+.32*cos(6*theta+j*.51))
            glint=max(0,cos(angle-.52)*r*.7+z*.714)**28
            glow=max(0,-z)**3*(.63+.31*cos(angle*5+theta))
            paint.append((.002+.33*foam+.94*glint+.055*glow,
                          .013+.63*foam+.67*glint+.51*glow,
                          .043+.91*foam+.55*glint+.75*glow))
    v.append((0.,0.,.09))
    paint.append((.028,.14,.31))
    for j in range(n):
        a=1+j
        b=1+(j+1)%n
        faces.append((0,b,a))
        for i in range(7):
            faces.append((a,b,b+n,a+n))
            a+=n
            b+=n
        faces.append((a,b,len(v)-1))
    # Pinpricks of starlight caught in the rotating surface. Bury the tips
    # just beneath the sphere so they read as inlays from all viewing angles.
    for k in range(10):
        a=k*2.4
        tilt=.9*sin(1.7*k+.64)
        normal=(cos(a)*cos(tilt),sin(a)*cos(tilt),sin(tilt))
        tangent=(-sin(a),cos(a),0.)
        up=(-cos(a)*sin(tilt),-sin(a)*sin(tilt),cos(tilt))
        centre=len(v)
        v.append(tuple(.0918*x for x in normal))
        paint.append((1.,.85,.53) if k%3==0 else (.72,.97,1.))
        size=.008 if k%3==0 else .0045
        for corner in range(8):
            offset=corner*pi/4
            radius=size if corner%2==0 else size*.25
            v.append(tuple(.088*x+radius*(.8*u*cos(offset)+w*sin(offset))
                           for x,u,w in zip(normal,tangent,up)))
            paint.append((.18,.44,.58))
            faces.append((centre,centre+1+corner,centre+1+(corner+1)%8))
    bank.add('LMana',v,faces,paint,'glow')

shard()
mana()
bank.save()
