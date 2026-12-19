"""Ivara under the white hawthorn. Standalone sculpt in metres, -Y forward.

All section vertices share the Blender bind frame. A piece names its pivot;
a second flag identifies living braid fibres and the beads they carry.
The character, metalwork and vegetation are drawn from analytic surfaces,
without imported models, atlases or runtime plugins.
"""
from math import sin,cos,tan,acos,asin,atan2,exp,sqrt,hypot,pi,tau
from random import Random
import bpy
from mathutils import Vector as V

JOINTS={
    'body':(0.,0.,.944),'head':(0.,.001,1.616),
    'rightUpper':(-.184,.008,1.468),'leftUpper':(.188,.005,1.465),
    'rightFore':(-.315,-.038,1.184),'leftFore':(.297,-.038,1.172),
    'rightHand':(-.485,-.254,1.122),'leftHand':(.39,-.315,1.196),
    'rightShin':(-.126,-.099,.502),'leftShin':(.128,.08,.498),
    'rightBoot':(-.146,-.082,.132),'leftBoot':(.151,.103,.131),
    'staff':(-.53,-.302,1.115),'orb':(.409,-.411,1.306),
    'tip':(-.511,-.321,1.523)
}
Z=V((0,0,1));Y=V((0,1,0));X=V((1,0,0))
rng=Random(618)
palette={};layers={}
piece='body';silk=False

def tag(label,hair=False):
    global piece,silk
    assert label in JOINTS
    piece=label;silk=hair

def sat(t):
    return min(1,max(0,t))
def ease(t):
    q=sat(t)
    return q*q*(3-2*q)
def bell(r):
    return exp(-r*r)
def mix(a,b,w):
    return tuple(x+(y-x)*w for x,y in zip(a,b))
def tone(a,f):
    return tuple(min(1,max(0,x*f))for x in a)
def xyz(x):
    return V(x[:3])
def sample(k,n):
    return [k(i/n) for i in range(n+1)]
def spline(path,t):
    """C1 interpolation of anchors with arbitrary dimension, typically x,y,z,r."""
    n=len(path)-1
    j=min(n-1,int(sat(t)*n));u=t*n-j
    return tuple(b+.5*u*(c-a+u*(2*a-5*b+4*c-d+u*(3*(b-c)+d-a)))
                 for a,b,c,d in zip(path[max(0,j-1)],path[j],path[j+1],path[min(n,j+2)]))
def trace(path,m=5):
    return sample(lambda t:spline(path,t),m*(len(path)-1))

def dye(name,c,rough=.52,metal=0.,glow=0.,sheen=0.,skin=False):
    mat=bpy.data.materials.new('Ivara • '+name)
    mat.diffuse_color=(*c,1)
    mat.use_nodes=True
    tree=mat.node_tree;bs=tree.nodes.get('Principled BSDF')
    def prop(k,v):
        if k in bs.inputs:bs.inputs[k].default_value=v
    prop('Base Color',(*c,1));prop('Roughness',rough);prop('Metallic',metal)
    prop('Sheen Weight',sheen);prop('Sheen Tint',(*mix(c,(.653,.871,.621),.26),1))
    if glow:
        prop('Emission Color',(*c,1));prop('Emission Strength',glow)
    if skin:
        prop('Subsurface Weight',.094);prop('Subsurface Scale',.005)
        prop('Subsurface Radius',(1.,.408,.265));prop('Specular IOR Level',.292)
    palette[name]=mat

def paints():
    dye('Clay',(.259,.073,.034),.46,skin=True)
    dye('Sienna',(.182,.043,.034),.51,skin=True)
    dye('Wine',(.296,.066,.059),.38,skin=True)
    dye('Dew',(.558,.264,.218),.29)
    dye('Depth',(.038,.007,.011),.59)
    dye('Kohl',(.009,.003,.006),.61)
    dye('Hair',(.026,.009,.005),.383,0,0,.026)
    dye('Espresso',(.012,.004,.005),.36,0,0,.043)
    dye('Chestnut',(.057,.018,.009),.46,0,0,.043)
    dye('Eye',(.694,.585,.464),.287)
    dye('Hazel',(.116,.641,.062),.216,.046,.225)
    dye('Pupil',(.0021,.0029,.0039),.234)
    dye('Glint',(.964,.989,.937),.21,0,1.08)
    dye('Gold',(.863,.467,.125),.314,.789)
    dye('Bronze',(.408,.169,.032),.33,.741)
    dye('Gilt',(.956,.73,.257),.281,.728)
    dye('Leaf',(.139,.397,.048),.472,0,0,.14)
    dye('Pale',(.548,.786,.086),.406,0,.138)
    dye('Bloom',(.902,.773,.508),.436,0,.04)
    dye('Pine',(.014,.084,.048),.54,0,0,.212)
    dye('Fern',(.024,.169,.079),.55,0,0,.177)
    dye('Laurel',(.034,.228,.149),.48,0,0,.158)
    dye('Lichen',(.167,.242,.074),.57,0,0,.175)
    dye('Shade',(.008,.027,.023),.55,0,0,.192)
    dye('Amber',(.234,.111,.044),.535,0,.01,.126)
    dye('Leather',(.091,.038,.018),.46)
    dye('Bark',(.045,.015,.009),.514)
    dye('Ember',(.839,.996,.364),.28,0,3.)
    dye('Crystal',(.216,.951,.061),.16,.21,.69)

def add(name,mat,vertices,faces,colors=None):
    key=piece,silk,name,mat,colors is not None
    v,f,c=layers.setdefault(key,([],[],[]))
    base=len(v)
    v.extend(vertices);f.extend(tuple(base+i for i in face)for face in faces)
    if colors is not None:c.extend(colors)
def commit():
    scene=bpy.context.scene
    painted={}
    for (joint,hair,name,finish,paint),(verts,faces,colors)in layers.items():
        label='Ivara • '+name
        data=bpy.data.meshes.new(label)
        data.from_pydata(verts,[],faces);data.update()
        mat=palette[finish]
        if paint:
            if finish not in painted:
                ink=mat.copy();ink.name=mat.name+' • glaze'
                node=ink.node_tree.nodes.new('ShaderNodeVertexColor')
                node.layer_name='Color';node.location=(-415,83)
                ink.node_tree.links.new(node.outputs['Color'],ink.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
                painted[finish]=ink
            mat=painted[finish]
            attribute=data.color_attributes.new(name='Color',domain='POINT',type='FLOAT_COLOR')
            attribute.data.foreach_set('color',[v for rgb in colors for v in (*rgb,1)])
        data.materials.append(mat)
        data.polygons.foreach_set('use_smooth',[True]*len(data.polygons))
        obj=bpy.data.objects.new(label,data)
        obj['piece']=joint
        if hair:obj['hair']=True
        scene.collection.objects.link(obj)
    layers.clear()

def grid(name,mat,fn,n,m,loop=False,flip=False,tint=False,caps=False):
    v=[];f=[];c=[]
    w=n if loop else n+1
    for j in range(m+1):
        for k in range(w):
            point=fn(k/n,j/m)
            if tint:
                pos,col=point;c.append(col)
            else:pos=point
            v.append(tuple(pos))
            a=w*j+k;b=w*j+(k+1)%w
            if j and k<n:
                q=(a-w,b-w,b,a);f.append(q[::-1]if flip else q)
    if caps:
        f.extend((tuple(range(w-1,-1,-1)),tuple(range(m*w,(m+1)*w))))
    add(name,mat,v,f,c if tint else None)

def gem(name,mat,point,dims,n=12,b=8,frame=None):
    x,y,z=dims
    ax,ay,az=frame if frame else (X,Y,Z)
    p=V(point)
    def fn(u,t):
        a=u*tau;e=(t-.5)*(pi-.074)
        return p+ax*x*cos(a)*cos(e)+ay*y*sin(a)*cos(e)+az*z*sin(e)
    grid(name,mat,fn,n,b,True,caps=True)

def cord(name,mat,path,r=.001,n=6,aspect=1.,ref=(0,-1,0)):
    """Seam with a transported cross section and optional per-knot width."""
    pts=[xyz(p)for p in path]
    seed=V(ref);rings=[];last=len(path)-1
    for k,p in enumerate(pts):
        tg=(pts[min(last,k+1)]-pts[max(0,k-1)]).normalized()
        seed=(seed-tg*seed.dot(tg)).normalized()
        if seed.length<.1:seed=tg.orthogonal().normalized()
        radius=r*max(.009,path[k][3]if len(path[k])>3 else 1.)
        rings.append((p,seed*radius,tg.cross(seed)*radius*aspect))
    def shape(u,t):
        p,a,b=rings[round(t*last)]
        return p+a*cos(tau*u)+b*sin(tau*u)
    grid(name,mat,shape,n,last,True,caps=True)

def line(name,mat,contour,r,n=6,count=38):
    cord(name,mat,sample(contour,count),r,n)

def disc(name,mat,p,rx,rz,r,n=36):
    line(name,mat,lambda t:V(p)+X*(rx*cos(tau*t))+Z*(rz*sin(tau*t)),r,7,n)

# Face contours in millimetres. Positive local y points forward on paper.
def face(x,y,z):
    return V((x*.001,-y*.001,1.768+z*.001))

def cheeks():
    table=[(-113,5,61,-34),(-111,21,81,-27),(-104,31,91,-14),(-96,41,93,4),
           (-83,54,91,36),(-66,64,94,56),(-47,74,90,69),(-29,80,89,78),
           (-11,83,89,86),(8,82,90,94),(25,82,94,100),(43,84,91,103),
           (69,85,85,103),(91,79,73,98),(111,65,59,84),(125,44,38,64),
           (134,21,16,36),(136,3,-4,13)]
    # Resample irregular profile in real vertical distance, preserving
    # small transitions at eyelids, nostril, brow and corner of the jaw.
    def section(z):
        j=0
        while j<len(table)-2 and table[j+1][0]<z:j+=1
        a=table[j];b=table[j+1]
        u=sat((z-a[0])/(b[0]-a[0]))
        prev=table[max(0,j-1)];nxt=table[min(len(table)-1,j+2)]
        v=(b[0]-a[0])*(1-u)*u
        return [a[k]+(b[k]-a[k])*ease(u)+v*((1-u)*(b[k]-prev[k])/(b[0]-prev[0])
             -u*(nxt[k]-a[k])/(nxt[0]-a[0])) for k in (1,2,3)]
    def sculpt(x,z):
        a=abs(x)
        # Broad angles of brow ridge, cheeks and orbital fat pads.
        brow=bell((a-37)/28)*bell((z-26)/14)
        orbit=bell((a-36)/20.5)*bell((z-7)/12.6)
        cheek=bell((a-47)/26)*bell((z+14)/18)
        ridge=bell(x/12.8)*bell((z+10)/30)
        tip=bell(x/13.44)*bell((z+30)/11.8)
        wing=bell((a-13.1)/6.7)*bell((z+35.23)/5.93)
        philtrum=(1.71*bell((a-4)/2.86)-1.08*bell(x/1.8))*bell((z+44)/6)
        mouth=bell(x/26)*bell((z+56)/17)
        chin=bell(x/21)*bell((z+96)/11)
        outward=7.13*brow-6.37*orbit+5.17*cheek+11.5*ridge+17.2*tip+8.7*wing+philtrum+5.78*mouth+3.12*chin
        tint=mix((.191,.054,.024),(.371,.142,.067),.27+.18*brow+.21*cheek+.17*tip)
        tint=mix(tint,(.339,.068,.039),.32*cheek+.08*tip+.114*mouth)
        tint=mix(tint,(.083,.016,.014),.65*orbit+.16*wing)
        return outward,tint
    def at(x,z):
        span,a,b=section(z)
        v=max(.0001,1-(x/span)**2)
        cy=(a-b)*.5;d=(a+b)*.5
        return cy+d*v**.388+sculpt(x,z)[0]*v**.48
    def surface(u,t):
        # Allocate more samples around the eyes, mouth and nose than on
        # the covered back of the skull.
        a=(u-.5)*tau
        a-=.57*sin(a)
        z=-113+249*t
        half,front,back=section(z)
        x=half*sin(a);lo=(front-back)*.5;d=(front+back)*.5
        v=cos(a)
        if v<0:return face(x,lo+d*v,z),(.196,.062,.031)
        extra,c=sculpt(x,z)
        y=lo+d*v**.776+extra*v**.96
        return face(x,y,z),tone(c,.758+.242*v)
    grid('Cedar • portrait','Clay',surface,192,167,True,tint=True,caps=True)
    return at


def features(depth):
    def p(x,z,q=0):return face(x,depth(x,z)+q,z)
    for sign in (-1,1):
        # The wet surface of each eye is bounded by two independently
        # sculpted almond arcs. Shape the painted iris around the curved cornea.
        def lens(u,t,r=0):
            x=33.6+(u-.5)*34.1
            tilt=3.33*(u-.5)
            z=6.27+tilt+(-5.54+12.97*t)*max(.00001,sin(pi*u))**.728
            bulge=sin(u*pi)**.638*(2.18+3.97*sin(t*pi))
            return p(sign*x,z,1.82+r+bulge)
        def enamel(u,v):
            point=lens(u,v)
            x=abs(point.x)*1000-32.83
            z=(point.z-1.768)*1000-7.95
            q=hypot(x,z)
            c=mix((.671,.538,.411),(.396,.242,.151),.31*bell((u-.02)/.184))
            if q<8.29:
                a=atan2(z,x)
                ray=.83+.124*cos(39*a+q)+.12*sin(26*a-q*.28)
                c=mix((.014,.059,.011),(.18,.41,.064),bell((q-4.92)/2.6)*ray)
                c=mix(c,(.014,.032,.002),ease((q-6.81)/.94))
                c=mix(c,(.003,.008,.001),1-ease((q-3.39)/.87))
            return point,tone(c,1-.767*ease((v-.67)/.33))
        grid('Nettle • cornea','Eye',enamel,56,27,False,sign<0,True)
        for top in (False,True):
            def eyelid(u,t):
                point=lens(u,1 if top else 0)
                x=point.x*1000;z=(point.z-1.768)*1000
                swell=max(.001,sin(pi*u))**.44
                z+=(1 if top else -1)*t*(7 if top else 5.71)*swell
                pos=point.lerp(p(x,z,-.34),t)
                pos.y-=.00151*swell*sin(pi*t)
                c=mix((.093,.023,.014)if top else(.242,.049,.032),(.282,.104,.051),t)
                return pos,c
            grid('Kajal • lid','Clay',eyelid,32,6,False,(sign<0)==top,True)
            line('Kajal • liner','Kohl' if top else 'Sienna',
                lambda t:(*lens(t,1 if top else 0,.27),.42+.65*sin(.82*t*pi)),.00119 if top else .00064,7,33)
        for j in range(16):
            u=.124+j*.854/15
            root=lens(u,1,.5);q=(.63+u*.471)*rng.uniform(.76,1.18)
            cord('Lashes','Kohl',[(*root,1),(*(root+V((.0019*sign*u,-.0023,.00018))),.69),
                (*(root+V((.0036*sign*u,-.0039,.0033))*q),.058)],.00059,5)
        for x,v,d in ((.5-.067*sign,.694,1.17),(.5+.094*sign,.349,.51)):
            gem('Pearled gleam','Glint',lens(x,v,.59),(.001*d,.00051,.001*d),8,5)
        # Tapered expressive brow with a feathered inner slope.
        def brow(t):
            x=14.2+45.81*t
            z=20.1+8.15*sin(t*pi*.958)-1.6*t*t+sign*1.32
            return x,z,sin(t*pi)**.43+1.33*(1-t)
        def mask(u,t):
            x,z,w=brow(u)
            return p(sign*x,z+(t-.5)*4.18*w,.89+.58*sin(t*pi))
        grid('Brows','Espresso',mask,25,4,False,sign<0)
        for i in range(38):
            u=i*.932/38
            x,z,w=brow(u)
            a=rng.uniform(-.465,.464)*w
            b=mask(u,.5+a/w)
            end=mask(u+.057,.5+a/w*.56+.132)
            cord('Brow wisps','Hair',[(*b,.87),(*(b.lerp(end,.474)-Y*.00078),.66),(*end,.03)],.00042,4)
        # Warm nostril recess, flush with the sculpted ala.
        grid('Nostril','Depth',lambda u,v:p(sign*(3.7+10.56*u),-38.4+1.52*sin(u*pi)
             +(v-.501)*2.87*sin(u*pi)+.736*u,.212),23,4,False,sign<0)
    for upper in (1,-1):
        def lip(u,t):
            x=52.72*(u-.5)
            a=min(1,abs(x)/26.36)
            seal=-57.1+.953*a-.644*bell((a-.474)/.202)+.677*bell(a/.18)
            delta=upper*((6.24+2.84*bell((a-.284)/.215))if upper>0 else 9.68)*(1-a**1.89)
            z=seal+delta*t
            ridge=(2.85 if upper>0 else 3.97)*sin(pi*t)**.825
            lifted=(1-t)*4.91+ridge
            c=mix((.099,.016,.014),(.381,.102,.081),sin(t*pi)*(.384 if upper>0 else .823))
            return p(x,z,lifted*(1-a*a)+.31),c
        grid('Petal • lip','Wine',lip,52,10,False,upper<0,True)
        if upper>0:line('Quiet mouth','Depth',lambda t:(*lip(t,0)[0],sin(t*pi)**.57),.00067,7)
    for sign in (-1,1):
        for j in range(24):
            x=rng.uniform(22,60);z=rng.gauss(-12,3.75)
            r=rng.uniform(.19,.614)*.001
            gem('Copper freckles','Sienna',p(x*sign,z,.19),(r,r*.71,r*.96),6,3)

def neck_ears():
    tag('body')
    profile=[(1.343,.138,.12,-.013),(1.414,.116,.109,-.011),(1.471,.095,.084,-.008),
             (1.512,.074,.077,-.003),(1.524,.068,.067,0),
             (1.55,.061,.053,0),(1.606,.048,.049,.002),(1.638,.049,.048,.002),
             (1.679,.058,.057,.004),(1.722,.057,.06,.003)]
    def throat(u,v):
        z,w,d,dy=spline(profile,v)
        a=(u-.5)*tau
        tendon=bell((abs(a)-.368-.46*v)/.18)
        line=(1-.73*ease((v-.55)/.4))*tendon*.0043
        point=V(((w+line)*sin(a),dy-(d+line)*cos(a),z))
        return point,tone((.208,.068,.026),.86+.11*tendon-.214*ease((v-.58)*3.3))
    grid('Throat','Clay',throat,56,32,True,tint=True,caps=True)
    tag('head')
    for sign in (-1,1):
        def shell(u,t):
            # Paired shell surfaces meet along the helix. Angle the tips
            # away from the cheekbones, leaving a clean profile for hair.
            x=73+74*u
            a0=-32+76*u**1.56
            a1=16+34*u-6*u*u
            depth=7.8+3.31*sin(u*pi)-28*u**1.49
            return face(sign*x,depth+4*t,a0+t*(a1-a0))
        def inner(u,t):
            p=shell(u,t)
            b=sin(pi*t)*sin(pi*u)
            p.y+=b*.011
            return p,mix((.256,.091,.051),(.081,.018,.012),b)
        grid('Pinna','Clay',inner,26,14,False,sign<0,True)
        grid('Pinna','Sienna',lambda u,t:shell(u,t)+Y*(.004+.008*sin(pi*t)),24,10,False,sign>0)
        for t in (0,1):
            line('Helix','Clay',lambda u:(*shell(u,t),.26+.92*(1-u)**.59),.00431,8,30)
        path=[(0,-.006,0),(.11,-.009,.59),(.35,-.005,.67),(.674,.001,.8),(.82,-.002,.78)]
        cord('Inner ear','Clay',[(*(shell(u,v)+Y*h),1-.72*u)for u,h,v in trace(path,6)],.0034,7)
        lobe=shell(.133,.096)+V((sign*.002,-.005,-.004))
        gem('Lobe','Clay',lobe,(.011,.01,.012),14)
        gem('Thorn earring','Gold',lobe-Y*.011,(.0042,.003,.0045))
        disc('Ringlet','Gilt',lobe-Z*.008,.006,.011,.0014,19)
        c=lobe-Z*.028
        for way in (-1,1):
            cord('Earring','Gold',[c+V((0,0,.012)),c+V((way*.007,0,-.001)),c+V((0,0,-.016))],.00154)
        gem('Jade drops','Pale',c,(.0033,.003,.007),8,5)

def braid(path,r,turns,beads=(),detail=1):
    """Plait three flattened locks round a transported figure-eight."""
    n=max(18,round(turns*(10 if detail else 7)))
    points=[xyz(spline(path,j/n))for j in range(n+1)]
    seed=V((.272,-1,0))
    sweep=[]
    for j,p in enumerate(points):
        tg=(points[min(n,j+1)]-points[max(0,j-1)]).normalized()
        seed=(seed-tg*seed.dot(tg)).normalized()
        a=j/n
        size=r*(.69+.31*ease(a*8))*(1-.986*ease((a-.772)*4.55))
        sweep.append((p,seed,tg.cross(seed),tg,size))
    for i in range(3):
        strand=[]
        for j,(p,a,b,t,size) in enumerate(sweep):
            step=tau*(j/n*turns+i/3)
            where=p+size*(a*.424*sin(step*2)+b*.682*cos(step))
            strand.append((*where,size*.532))
        cord('Silk plaits',('Espresso','Hair','Chestnut'if detail else 'Hair')[i],strand,1,6 if detail else 4)
    for j in beads:
        p,a,b,t,size=sweep[round(j*n)]
        for q,w,finish in ((-.61,.132,'Gilt'),(0,.61,'Bronze'),(.61,.132,'Gold')):
            path=[p+t*(size*((q-w)+2*w*u))for u in (0,1)]
            cord('Hair cuffs',finish,path,size*(1.243 if q else 1.2),14)
        gem('Bead','Gilt',p-Y*size,(size*.307,size*.313,size*.29),8,5)

def plaits():
    tag('head',True)
    def crown(a,t,r=0):
        f=cos(a)
        h=.593*max(0,f)**1.86-.208*max(0,-f)+.014*sin(5*a)-.064*bell(a/.129)
        b=h+(pi*.5-h)*t
        x=(.095+r)*cos(b)*sin(a)
        y=.007-(.115+r)*cos(b)*f
        z=1.777+(.145+r)*sin(b)
        return V((x,y,z))
    grid('Hairline','Espresso',lambda u,v:crown((u-.5)*tau,v),73,30,True)
    # Mini braids drawn back from the widow's peak.
    for sign in (-1,1):
        for j in range(25):
            step=j/25
            path=[crown(sign*(.01+1.577*step+.666*t),t*.83,.002+.003*step)for t in [k/7 for k in range(8)]]
            cord('Parting',('Espresso','Hair','Chestnut')[j%3],[(*p,.42+.578*sin(.16+pi*t/8))for t,p in enumerate(path)],.0042,6)
        for j in range(4):
            q=j/3
            path=[crown(sign*(.013+1.5*t),.052+(.144+q*.428)*t,.005+.007*q)for t in [k/9 for k in range(10)]]
            path.extend([crown(1.794*sign,.144+q*.423,.002),crown(2.09*sign,.111+q*.36,.008),
                         crown(2.29*sign,.1+q*.327,.011),
                         (sign*.079,.112,1.739),(sign*.097,.14,1.683)])
            braid(path,.0107,8,beads=(.558,)if j==2 else (),detail=0)
        # Soft coils behind ears flow down the back. Keep these out past
        # the shoulder line of the hood and break up the silhouette.
        for j in range(5):
            q=j/4;rot=sign*(1.638+1.381*q)
            start=crown(rot,.626)
            x=sign*(.112-.091*q)
            end=1.119+.191*q+(.062 if sign<0 else 0)+.076*sin(5*j)
            path=[start,crown(rot,.343,.008),crown(rot,.257,.021),
                  (x,.151+.029*q,1.819-.032*(1-q)),
                  (x+.023,.211+.029*q,1.742),(x+.052,.23+.043*q,1.621),
                  (x+.131,.266+.061*q,1.536),(x+.213,.273+.112*q,1.396),
                  (x+.206,.281+.089*q,end+.111),(x+.272,.305+.094*q,end)]
            braid(path,.0217+q*.0034,9+q*2,(.719,.767)if j%2 else (),1 if j in (1,3) else 0)
        # Forelock follows the face and spills over the cowl. Two much
        # shorter locs rest beneath it and frame the earring.
        for j in range(3):
            path=[crown(sign*.064,.032+j*.09,.008),crown(sign*.515,.092+j*.09,.015),
                  crown(sign*.854,.13+j*.112,.015),(.081*sign,-.051,1.808+j*.009),
                  (.086*sign,-.056,1.74+j*.011),(.103*sign,-.074,1.659+j*.023),
                  ((.141+j*.029)*sign,-.123,1.628),((.153+j*.028)*sign,-.191,1.529+j*.023)]
            if sign<0:
                path.extend([((.175+j*.024)*sign,-.212,1.39+j*.039),
                    ((.209+j*.018)*sign,-.215,1.282+j*.036),((.242+j*.025)*sign,-.196,1.192+j*.041)])
            else:
                path.extend([((.218+j*.015)*sign,-.192,1.401+j*.026),
                    ((.255+j*.016)*sign,-.177,1.377+j*.037)])
            braid(path,.013-j*.0011,10+j*.8,(.573,.81)if j!=1 else (.688,),1)

def leaf(a,b,w,normal=-Y,dye='Gold',fine=False,curl=0.):
    """Folded pointed leaf with raised midrib and a painted underside."""
    a,b=V(a),V(b)
    v=(b-a).normalized()
    axis=V(normal).cross(v).normalized()
    if axis.length<.5:axis=v.orthogonal().normalized()
    out=v.cross(axis)
    base=palette[dye].diffuse_color[:3]
    def surface(u,t):
        phase=t*pi
        s=(u-.5)*2
        width=w*max(.025,sin(phase)**.804)*(.96+.113*cos(phase*9)*(.62 if fine else 0))
        ridge=(.27*(1-abs(s))-.11*s*s+.38*t)*width+.232*w*t*t
        curve=(curl*w*(t-t*t)*3.4)
        return (a+(b-a)*t+out*ridge+axis*(width*s+curve),
                tone(base,.62+.28*t+.147*s+.224*(1-abs(s))))
    grid('Lanceolate',dye,surface,4,10 if fine else 5,False,True,True)
    if fine:
        def ven(x,t):
            return surface(x,t)[0]+out*.00028
        line('Midribs','Gilt',lambda t:(*ven(.5,t),1-.88*t),min(.00118,w*.119),4,10)
        for k in (0,1,2):
            for i in (-1,1):
                cord('Veins','Gilt',[(*ven(.5,.21+k*.17),1),(*ven(.5+i*.42,.4+k*.17),.168)],w*.045,4)

def bloom(p,normal,r,phase=0,petals=5):
    p=V(p);normal=V(normal).normalized()
    a=normal.orthogonal().normalized();b=normal.cross(a)
    for k in range(petals):
        theta=tau*k/petals+phase
        along=a*cos(theta)+b*sin(theta)
        across=normal.cross(along)
        def blossom(u,t):
            s=u*2-1
            w=.427*(.019+sin(pi*t**1.39)**.53)
            tip=.159*t+.31*t*t-.153*t**4
            height=tip+.138*s*s*w+.028*sin(3.12*s+phase)*w
            pos=p+r*(along*(.054+.881*t)+normal*height+across*s*w)
            return pos,mix((.631,.423,.122),(.939,.847,.661),ease(t*1.855))
        grid('Five petals','Bloom',blossom,5,8,False,True,True)
    gem('Hawthorn','Gilt',p+normal*r*.161,(r*.212,)*3,8,4)
    for k in range(7):
        d=a*cos(k*tau/7)+b*sin(k*tau/7)
        tip=p+r*(normal*(.245+.047*sin(k*2.4))+d*.265)
        cord('Stamens','Gold',[(p+normal*r*.118),tip],r*.0171,4)
        gem('Pollen','Pale',tip,(r*.042,)*3,5,4)

def hart():
    tag('head')
    # Asymmetric growing antlers. Sweep a pair of fine gold ridges over
    # the carved heartwood core, narrowing to one continuous tip.
    def prong(path,w):
        pts=trace(path,6)
        cord('Heartwood','Bronze',pts,w,12)
        for k in range(3):
            side=k*tau/3
            ridge=[]
            for j,p in enumerate(pts):
                q=j/(len(pts)-1)
                axis=(xyz(pts[min(len(pts)-1,j+1)])-xyz(pts[max(0,j-1)])).normalized()
                across=axis.cross(Y).normalized()
                t=side+q*2.1
                loc=xyz(p)+(Y*sin(t)+across*cos(t))*(p[3]*w*.952)
                ridge.append((*loc,.254*p[3]))
            cord('Antler ridges','Gold' if k else 'Gilt',ridge,w,5)
    for s in (-1,1):
        def g(x,y,z):
            return V((s*x,y,z+.013*(s-1)*(z-1.862)))
        trunk=[(.076,-.068,1.842,1.04),(.106,-.056,1.879,.93),(.13,-.032,1.923,.77),
               (.129,.006,1.96,.591),(.15,.024,1.999,.391),(.176,.018,2.021,.194),(.178,.008,2.037,.011)]
        prong([(*g(*p[:3]),p[3]) for p in trunk],.0168)
        branches=[
            [(.096,-.062,1.871,1),(.137,-.083,1.903,.76),(.19,-.11,1.911,.5),(.233,-.131,1.899,.07)],
            [(.121,-.038,1.907,1),(.166,-.036,1.939,.842),(.177,-.034,1.977,.47),(.171,-.055,2.004,.012)],
            [(.126,-.018,1.931,.91),(.108,-.033,1.962,.656),(.081,-.062,1.976,.34),(.068,-.084,1.991,.036)],
            [(.134,.01,1.973,.85),(.117,.014,1.996,.582),(.101,.004,2.028,.241),(.107,-.007,2.052,.031)],
            [(.168,-.036,1.946,.773),(.192,-.026,1.957,.598),(.212,-.035,1.981,.15),(.21,-.041,1.991,.012)],
            [(.153,-.094,1.906,.55),(.181,-.104,1.924,.312),(.186,-.114,1.941,.018)]]
        for k,path in enumerate(branches):
            prong([(*g(*p[:3]),p[3]) for p in path],.0115-.00065*k)
        # Leaves and the white hawthorn are bedded in the same temple.
        temple=g(.101,-.077,1.869)
        for j in range(8):
            a=j*tau/8
            end=temple+g(.054*cos(a),.017*sin(3*a),.05*sin(a)+.009)
            end.z-=.046 if s<0 else 0
            leaf(temple,end,.011,-Y,'Leaf'if j%3 else 'Gold',True,s*.433)
        bloom(temple-Y*.014,-Y*.82+s*X*.379+Z*.07,.026,.14*s,6)
        bloom(g(.147,-.107,1.904),-Y+Z*.43,.013,.4)
        leaf(g(.175,-.117,1.906),g(.219,-.153,1.94),.009,-Y,'Leaf',True)
        leaf(g(.192,-.115,1.908),g(.235,-.117,1.881),.01,-Y,'Gold',True)
        # Crossing bands of filigree with an inverted central cusp.
        def arc(u):
            return V((s*.107*sin(1.246*u),-.116+.038*u*u-.005*sin(pi*u),
                      1.843+.046*sin(u*pi*.737)-.013*u))
        for k in range(2):
            line('Laurel','Gold',lambda t:arc(t)+V((0,.0024*sin(38*t),.00365*cos(38*t)))*(1-2*k),.00236,7,56)
        for j in range(5):
            u=.216+.147*j
            a=arc(u)
            leaf(a,arc(u+.147)+Z*.009,.00431,-Y,'Gilt',False,.21)
        for j in range(3):
            p=arc(.28+j*.22)
            gem('Circlet','Gilt',p-Y*.0028,(.0033,.0022,.0033),9,5)
    p=V((0,-.117,1.842))
    gem('Night seed','Gold',p,(.007,.004,.01),10,6)
    gem('Bright seed','Pale',p-Y*.003,(.004,.003,.007),8,6)

def profile(rows,z):
    j=0
    while j<len(rows)-2 and rows[j+1][0]<z:j+=1
    a=rows[j];b=rows[j+1];t=sat((z-a[0])/(b[0]-a[0]))
    before=rows[max(0,j-1)];after=rows[min(len(rows)-1,j+2)]
    w=t*(1-t)*(b[0]-a[0])
    return tuple((1-ease(t))*a[k]+ease(t)*b[k]+w*((1-t)*(b[k]-before[k])/(b[0]-before[0])
              -t*(after[k]-a[k])/(after[0]-a[0])) for k in range(1,len(a)))

def brooch(at,r):
    p=V(at)
    def pin(u,v,d=0):return p+r*V((u,-d,v))
    gem('River oak','Bark',p,(r,.18*r,r),26,12)
    for q,w,col,d in ((1.012,.071,'Bronze',.081),(.943,.044,'Gold',.148),(.893,.018,'Gilt',.162)):
        disc('Medallion',col,p-Y*d*r,q*r,q*r,w*r,54)
    # Shield device. Trunk splits once on the outbound arc and again
    # toward the rim. Roots diverge into the reverse arc of the medallion.
    def limb(seq,width,col='Gold'):
        cord('World tree',col,[(*pin(u,v,.21),a)for u,v,a in trace(seq,5)],width*r,7)
    limb([(-.054,-.661,1.26),(.01,-.34,1.),(-.083,-.071,.76),(.065,.349,.62),(.17,.613,.46),(.098,.88,.099)],.124)
    for sign in (-1,1):
        for j in range(3):
            z=-.31+.231*j
            limb([(-.021,z,1.1),(.258*sign,z+.116,.813),(.51*sign,.024+.18*j,.519),
                  ((.896-.164*j)*sign,.009+.341*j,.109)],.066)
            limb([(.243*sign,z+.1,.986),(.29*sign,z+.36,.686),(.173*sign,z+.548,.102)],.036,'Gilt')
            start=pin(.413*sign,z+.299,.234)
            leaf(start,start+V((.206*sign,.003,.167))*r,.06*r,-Y,'Gilt')
        for j in range(2):
            limb([(0,-.421,1.),(.19*sign,-.58,.849),(.333*sign,-.61+j*.147,.514),
                  ((.533+.231*j)*sign,-.691+j*.299,.1)],.079)
    for j in range(21):
        a=tau*j/21
        gem('Pearly studs','Gilt',pin(.968*cos(a),.968*sin(a),.18),(.026*r,)*3,6,4)

def gown():
    tag('body')
    # The bodice is cut on the bias. Alternating seams gather toward the
    # acorn clasp, straighten near the ribcage, then overlap the belt.
    base=[(.795,.194,.128,.009),(.875,.206,.138,.001),(.939,.189,.129,0),
          (1.019,.15,.112,0),(1.084,.127,.093,.004),(1.146,.121,.091,.001),
          (1.213,.133,.104,0),(1.256,.146,.119,-.003),(1.32,.162,.15,-.009),
          (1.38,.173,.137,-.009),(1.449,.205,.102,-.003),(1.486,.194,.086,0),
          (1.515,.124,.066,.002),(1.528,.071,.052,0)]
    def bodice(a,z,d=0):
        w,r,b=profile(base,z)
        under=bell((z-1.33)/.088)*bell(a/.841)
        crease=.0043*cos(22*a+20*(z-1.14)+2*sin(13*z))+.0028*cos(37*a-16*z)
        q=crease+d
        return V(((w+q)*sin(a),b-(r+q)*cos(a)-under*.012*(1.5*sin(3*a)**2-.412),z))
    def wrap(u,t):
        a=(u-.5)*tau
        z=.795+.727*t-.183*bell(a/.432)*t**5
        dye=.864+.189*cos(a*14+t*12)+.157*sin(a*21-t*15)
        return bodice(a,z),tone((.021,.149,.075),dye)
    grid('Gathered damask','Fern',wrap,92,37,True,tint=True)
    tag('body')
    for s in (-1,1):
        for j in range(5):
            k=j*.265
            def pleat(u,t,extra=0):
                z=1.043+.323*t+.084*k*t
                a=s*((.107+.355*j+.162*u)*(1-t*.512)+.105*sin(t*pi)-.057*t)
                return bodice(a,z,.009+.005*sin(pi*u)+.003*t+extra)
            grid('Sprig velvet','Pine' if j%2 else 'Fern',pleat,6,23,False,s<0)
            line('Stem stitch','Bronze',lambda t:pleat(0,t,.001),.00123,5,35)
        def yoke(u,t,q=0):
            z=1.338+.177*t-.094*(1-t)*u+.032*sin(pi*t)*u
            a=s*(.027+t*.612+u*(.966+.255*t))
            return bodice(a,z,.012+.011*sin(pi*u)+.011*sin(t*pi)+q)
        grid('Crossed delphinium','Pine',yoke,28,24,False,s<0)
        for u,w,c in ((0,.0031,'Gold'),(.068,.00113,'Gilt'),(.88,.002,'Lichen')):
            line('Braid',c,lambda t:yoke(u,t,.001),w,7,42)
        for u in (.244,.341,.74):
            line('Braid','Fern',lambda t:yoke(u,t,.001),.0032,6,41)
        # Leather petal wings behind the brooch.
        def wing(u,t):
            a=s*(.082+1.082*t)
            dz=sin(t*pi)**.69
            z=1.333+.039*t+.079*u*dz-.033*sin(pi*t)
            return bodice(a,z,.026+.021*dz+.006*sin(pi*u))
        grid('Oakheart','Leather',wing,12,17,False,s>0)
        for u in (.047,.82,.978):
            line('Wing braid','Gold'if u!=.82 else 'Bronze',lambda t:wing(u,t),.00181,5,32)
        for k in range(3):
            a=.166+.146*k
            start=bodice(a*s,1.317-.026*k,.021)
            leaf(start,start+V((s*.022,-.036,-.06)),.014,-Y,'Gold' if k!=2 else 'Bronze',True,-s*.44)
    brooch((.004,-.188,1.342),.047)
    # Two branches of the double chain disappear under the folded collar.
    for sign in (-1,1):
        cord('Neck strand','Bronze',trace([(sign*.058,-.02,1.583),(sign*.057,-.065,1.532),
             (sign*.042,-.104,1.48),(0,-.131,1.441)],8),.00257,6)
    gem('Sunstone','Gold',(0,-.136,1.436),(.006,.004,.017))
    # Bark-bound crescent waistband, gently dipped in front.
    def belt(a,t,d=0):
        z=1.016+.128*t-.011*cos(a)+.026*sin(a-.2+t*.242)
        w,r,h=profile(base,z)
        q=.026+d+.0053*sin(24*t+1.84*sin(a))
        return V(((w+q)*sin(a),h-(r+q)*cos(a),z))
    grid('Root belt','Leather',lambda u,t:belt(u*tau,t),88,21,True)
    for j in range(5):
        t=.083+j*.209
        for n in (-1,1):
            line('Twine','Bronze'if n==-1 else 'Amber',lambda u:belt(u*tau,t+.019*n*sin(u*tau*24),.0035),.0025,5,191)
    brooch((.015,-.197,1.049),.052)
    for s in (-1,1):
        line('Clasp edge','Gold',lambda t:belt(s*.48,.1+t*.8,.003),.0019,6,29)
        for k in range(4):
            gem('Oak tacks','Gold',belt(s*.48,.185+k*.21,.006),(.0038,)*3,7,4)

def leaves_of_the_train():
    tag('body')
    # In the back, eight inverted leaves overlap a shadow layer. Keep the
    # central two petals longer and broader. A narrow split leaves room for
    # the lifted right knee when she runs.
    def coat(a,t,q=0,offset=0):
        drift=t*t*(1.1-.46*cos(a))
        d=.012+.017*t
        fold=d*(.626*sin(14*a-6*t)+.386*sin(26*a+5*t))+.026*t*t*sin(5*a-2*t)
        w=.12+.229*t+.061*ease(t*8)+fold+q
        r=.084+.23*t+.029*ease(t*8)+fold+q
        h=1.057-(.896-.095*cos(a)+.031*sin(3*a-1))*t+offset
        return V((w*sin(a)+.077*drift,r*(-cos(a))+.188*drift-.028*ease(t*7),h))
    grid('Underskirt','Shade',lambda u,t:coat((u-.5)*tau,t,-.014,.036*t),104,28,True,True)
    for j in range(-6,6):
        angle=j*tau/12+.03
        def petal(u,t,q=0):
            v=2*u-1
            a=angle+.371*v*(1-.082*t)+.116*sin(t*3)
            scallop=t**4*.121*abs(v)**.93
            radius=.025+.012*sin(u*pi)+.006*cos(4*pi*u)+.008*ease(t*4)
            return coat(a,t,q+radius,scallop)
        mat=['Pine','Fern','Shade','Laurel'][j%4]
        grid('Outer skirts',mat,petal,15,23,False,True)
        for u in (.086,.921):
            line('Oak piping','Bronze',lambda t:petal(u,t,.0018),.00194,5,36)
        line('Hem leaves','Gold',lambda t:petal(t,.998,.002),.00297,6,40)
        # Each train panel bears a tapered golden fern. The curving
        # stalk and ribs stay registered to the pleat under wind.
        radial=V((sin(angle),-cos(angle),.261)).normalized()
        def shoot(t,q=0):
            u=.5+.106*sin(t*tau-1.36+j*.489)
            h=.188+.725*t
            return petal(u,h,.006+q)
        if j not in (-1,0,1):
            line('Filigree','Gold',lambda t:(*shoot(t),.246+.81*t),.00261,6,38)
            for k in range(8):
                a=.137+.091*k
                sign=1-2*(k%2)
                src=shoot(a)
                dst=petal(.5+sign*(.194+.122*a),.271+.724*a,.009)
                leaf(src,dst,.0101+.0074*a,radial,'Gold' if k%3 else 'Bronze',k%3==0,sign*.33)
            leaf(shoot(.896),petal(.5,.958,.004),.021,radial,'Gold',True)
            if j%2:
                bloom(shoot(.654,.008),radial,.0286,.66*j)
            if j%3==0:
                bloom(shoot(.323,.008),radial,.021,.873)
        elif not j:
            for side in (-1,1):
                def hanger(t):
                    h=.183+.692*t
                    return petal(.5+side*.192*sin(pi*t),h,.088*(1-t)**8+.018)
                line('Suspended branch','Bronze',hanger,.00294,6,41)
                for k in range(6):
                    a=.202+.12*k
                    leaf(hanger(a),hanger(a+.088)+V((.024*side,-.013,.011)),.0129,-Y,'Gilt',True)
            bloom(shoot(.86,.018),-Y,.026)
    for s in (-1,1):
        # Crossing panels of bark-silk open under the belt.
        for j in range(2):
            def split(u,t,q=0):
                arc=.018+.21*u+.22*j+t*(.205+.197*j)+.181*t*t
                v=(1-abs(u-.5)*2)
                h=t*(.73+j*.126)+v*(.105*t*t)
                return coat(s*arc,h,.041+.016*ease(h*5)+.013*sin(pi*u)+.008*(1-j)+q,-.014)
            grid('Spalted silk','Leather'if j else 'Amber',split,8,42,False,s>0)
            for u in (.042,.874,.973):
                line('Raised grain','Gold' if u>.924 else 'Bronze',lambda t:split(u,t,.0018),.00198,6,47)
        def knot(u,t,q=0):
            a=s*(t*.983+.218*u)
            return coat(a,.039+.232*t+.053*u,.065+.014*sin(u*pi)+q)
        grid('Split sash','Leather',knot,11,28,False,s<0)
        line('Goldleaf','Gilt',lambda t:knot(.07,t,.00142),.00217,6,43)
        line('Goldleaf','Bronze',lambda t:knot(.91,t,.00142),.00284,6,42)

def shoulder():
    tag('body')
    # The cowl unfurls behind the ears. Its lining stands clear of the
    # brows; two mantles meet the upper edge of the arm on each side.
    def hood(u,t,q=0):
        a=(u-.5)*(tau-1.56-.21*t)
        r=.111+.074*sin(t*pi*.78)+.009*sin(10*t+2*sin(a*2))+q
        d=.103+.079*sin(t*pi*.78)+q
        z=1.492+t*(.188+.118*cos(a))+.01*sin(5*a+t*4)-.041*t
        return V((sin(a)*r,cos(a)*d+.027,z))
    grid('Hawthorn hood','Pine',hood,68,22,False,True)
    for t,m,w in ((1.,'Gold',.004),(.953,'Gilt',.0015),(.85,'Lichen',.0039)):
        line('Velvet binding',m,lambda u:hood(u,t,.0014),w,7,120)
    for j in (0,1):
        def cape(u,t,q=0):
            a=(u-.5)*(tau-.877-.136*j-.678*t)
            crest=sin(a)**2
            d=.016*(1-j)+.025*t*cos(7*a)+.013*sin(15*a-2*t)*t+q
            w=.118+(.266+.011*j)*sin(.476*pi*t)**.687+d*.5
            y=.086+.123*sin(t*pi*.5)+d*.482
            z=1.611+.067*cos(a)-(.336+j*.098+.095*cos(a))*t+.029*cos(5*a)*t*t
            return V((w*sin(a),y*cos(a),z))
        grid('Double mantle','Pine'if j else 'Fern',cape,119,26)
        for v,w,m in ((.993,.0032,'Gold'),(.964,.0011,'Gilt'),(.886,.0017,'Bronze')):
            line('Purl',m,lambda u:cape(u,v,.0034),w,6,184)
        for u in (.002,.998):
            line('Purl','Gold',lambda v:cape(u,v,.003),.0036,6,46)
        # A botanical pattern converges behind the hood.
        if not j:
            for side in (-1,1):
                def stem(t):
                    return cape(.5+side*(.041+.239*t),.831-.176*sin(1.16*pi*t),.011)
                line('Hawthorn inlay','Gold',stem,.00201,6,46)
                for k in range(8):
                    a=.071+.104*k
                    p=stem(a)
                    direction=(p-V((0,0,p.z))).normalized()
                    leaf(p,stem(a+.07)+Z*.046*(1-2*(k%2)),.013,direction,'Gold',k%3==1)
        # Filigree on the front sweep and down each arm.
        for s in (-1,1):
            for n in range(6):
                t=.742-.061*sin(n)
                a=.5+s*(.485-.046*n)
                p=cape(a,t,.014)
                b=cape(a-.031*s,t-.043,.015)
                normal=V((s*.651,-.7,.43))
                leaf(p,b,.013,normal,'Gold'if n%2 else 'Bronze',True,.141)

def sleeves():
    for sign in (-1,1):
        left=sign>0
        side='left' if left else 'right'
        shoulder=V(JOINTS[side+'Upper'])
        elbow=V(JOINTS[side+'Fore'])
        wrist=V(JOINTS[side+'Hand'])
        arm=(elbow-shoulder).normalized()
        fore=(wrist-elbow).normalized()
        def armframe(direction):
            away=sign*X
            outward=(away-direction*away.dot(direction)).normalized()
            return outward,direction.cross(outward)
        a,b=armframe(arm);c,d=armframe(fore)
        tag(side+'Upper')
        def upper(u,t,r=0):
            angle=u*tau
            line=shoulder.lerp(elbow,-.118+t*1.236)
            fold=.007*cos(7*angle+4*t)+.004*cos(11*angle-4*t)
            catch=sin(21*t+1.08*sin(4*angle))
            dia=.081+.012*sin(5*t)-.017*ease((t-.76)/.25)+fold+.0061*catch+r
            return line+dia*(a*cos(angle)+b*sin(angle))
        grid('Oversleeve','Pine',upper,46,22,True)
        for j in range(4):
            def lobe(u,t):
                k=(u-.5)*2
                end=.68+.104*cos(j*3+1.8*sign)
                q=.072+t*end-.106*t*t*abs(k)
                return upper(.25*j+.163*k,q,.01+.013*(1-k*k)+.009*sin(t*pi*.53))
            grid('Velvet flutes','Pine' if j%2 else 'Fern',lobe,10,15)
            line('Scalloped trim','Gold',lambda u:lobe(u,.998),.00189,5,21)
            line('Raised stem','Lichen',lambda t:lobe(.5,t),.00234,5,21)
        tag(side+'Fore')
        gem('Bent sleeve','Pine',elbow,(.068,.078,.074),16,10)
        # The bell hangs beneath the elbow. Locate gravity along the most
        # downward radial axis of each bent forearm, independent of yaw.
        down=(-Z+fore*fore.dot(Z)).normalized()
        across=fore.cross(down)
        def linen(u,t):
            angle=u*tau
            centre=elbow.lerp(wrist,-.05+1.074*t)
            dia=.066-.038*ease(t)+.005*cos(9*angle+6*t)*sin(pi*t)
            return centre+(c*cos(angle)+d*sin(angle))*dia
        grid('Under sleeve','Leather',linen,24,14,True,caps=True)
        def bellarm(u,t,r=0):
            angle=tau*u
            height=ease(.5+.5*cos(angle))**1.45
            ripple=.0086*sin(8*angle+5*t)*sin(t*1.86)+.0046*sin(13*angle-8*t)
            dia=.061+.021*bell((t-.19)/.17)-.021*ease(t*.92)+.01*t*t+.046*height*t*t+ripple+r
            bias=max(0,t)**1.91
            centre=elbow.lerp(wrist,.054+.926*t-.278*bias*height)
            away=(down*cos(angle)+across*sin(angle))*dia
            return centre+away-Z*(.247*bias*height)+sign*X*(.046*bias*height)
        grid('Draped bell','Fern',bellarm,52,25,True)
        grid('Sleeve shadow','Shade',lambda u,t:bellarm(u,.467+.533*t,-.005),38,12,True,True)
        for ref,m,w in ((1,'Gold',.00316),(.955,'Gilt',.00162),(.828,'Bronze',.00216),(.797,'Lichen',.00276)):
            line('Braided band',m,lambda u:bellarm(u,ref,.00213),w,6,72)
        for j in range(8):
            u=j/8
            line('Dart','Lichen',lambda t:bellarm(u+.018*sin(t*5),t*.8,.00218),.00152,5,26)
            p=bellarm(u,.901,.003);end=bellarm(u-.027,.958,.005)
            leaf(p,end,.0051,across*sin(tau*u)+down*cos(tau*u),'Gold')
        for t in (.83,.96):
            cord('Glove binding','Gold',[(elbow.lerp(wrist,t-.021)),(elbow.lerp(wrist,t+.014))],.037,17)

def hands():
    # Left hand cups the seed. The taper follows the knuckle rather than
    # the fingertip. Each nail is embedded into its terminal phalanx.
    tag('leftHand')
    cord('Cup','Clay',trace([(.387,-.282,1.185,.024),(.39,-.318,1.193,.029),
         (.401,-.354,1.221,.036),(.414,-.393,1.227,.044),
         (.414,-.419,1.226,.038),(.413,-.44,1.23,.029)],4),1,17,.58,(1,0,0))
    def polish(point,tangent,front,w,h):
        v=V(tangent).normalized()
        u=v.cross(V(front)).normalized()
        if u.length<.1:return
        n=u.cross(v)
        def nail(a,t):
            x=(a-.5)*2
            return point+n*(.00038-.0016*x*x)+u*w*x*(.93+.07*sin(pi*t))+v*((t-.51)*h-.002*x*x)
        grid('Nail','Dew',nail,6,6)
    for j in range(4):
        x=.416+(j-1.5)*.018
        q=.954-.062*j
        w=(.0096,.0099,.009,.00773)[j]
        y=-.478+.004*(j-1.24)**2
        path=[(x,-.408,1.227,1.37),(x,-.439,1.229,1.16),
             (x+.004*j,-.466+.004*j,1.245,1.03),(x+.003*j,y,1.265,.947),
             (x-.004,y+.001,1.273+q*.014,.819),(x-.007,y+.005,1.276+.015*q,.279)]
        cord('Curled hand','Clay',trace(path,4),w,10)
        polish(xyz(path[-2])-Y*.0071,xyz(path[-1])-xyz(path[-3]),-Y,w*.64,.013)
        if j==0:
            v0=xyz(path[1])
            cord('Willow ring','Gold',[v0+Y*.004,v0-Y*.0031],.01241,15)
            gem('Ring stone','Pale',v0-Z*.011,(.004,.005,.003))
    thumb=[(.403,-.37,1.218,.02),(.378,-.373,1.237,.017),(.354,-.389,1.251,.013),
           (.346,-.41,1.269,.0105),(.349,-.417,1.279,.004)]
    cord('Thumb','Clay',trace(thumb,5),1,13)
    polish(xyz(thumb[-2])-X*.00871,xyz(thumb[-1])-xyz(thumb[-3]),-X,.007,.014)
    # Right hand wraps the wand with a relaxed index finger.
    tag('rightHand')
    cord('Palm','Clay',trace([(-.459,-.224,1.128,.024),(-.485,-.254,1.122,.031),
        (-.505,-.275,1.12,.039),(-.533,-.279,1.117,.043),(-.549,-.285,1.114,.029)],4),1,14,.643,(0,0,1))
    centre=V(JOINTS['staff'])
    for j in range(4):
        h=1.086+.0189*j;w=(.00852,.00941,.0099,.0096)[j]
        path=[(-.54,-.276,h,.996),(-.556,-.292,h,1.18),(-.555,-.313,h,1.17),
            (-.542,-.329,h-.002,1.065),(-.52,-.329,h-.003,.962),
            (-.509,-.32,h-.006,.894),(-.505,-.313,h-.007,.335)]
        cord('Grasp','Clay',trace(path,4),w,10,1,(0,0,1))
        polish(xyz(path[-2])+V((.005,-.004,0)),xyz(path[-1])-xyz(path[-3]),V((.8,-.8,0)),.0058,.013)
        if j==1:
            cord('Ring','Gilt',[(-.537,-.326,h-.001),(-.531,-.331,h-.002)],.01244,14)
            gem('Cabochon','Leaf',(-.533,-.341,h-.001),(.00451,.00411,.00512))
    thumb=[(-.502,-.265,1.128,.021),(-.496,-.286,1.14,.018),
           (-.495,-.315,1.153,.015),(-.51,-.335,1.153,.012),(-.524,-.338,1.149,.004)]
    cord('Gripping thumb','Clay',trace(thumb),1,12)
    polish(xyz(thumb[-2])-Y*.00987,xyz(thumb[-1])-xyz(thumb[-3]),-Y,.00694,.015)

def boots():
    for i in (-1,1):
        side='left' if i>0 else 'right'
        knee=V(JOINTS[side+'Shin']);ankle=V(JOINTS[side+'Boot'])
        tag('body')
        cord(side+'Thigh','Shade',trace([(*(knee-Z*.038),.059),(*knee,.068),(.105*i,.036*i,.738,.091),
           (.091*i,.012*i,.902,.09),(.086*i,0,.945,.078)]),1,14,1.116)
        tag(side+'Shin')
        def position(t):return ankle.lerp(knee,t)
        cord('Stocking','Shade',trace([(*ankle,.051),(*position(.75),.066),(*knee,.069),
             (*(knee+Z*.063),.061)]),1,14)
        cord('Buskin','Leather',trace([(*position(-.145),.049),(*position(.093),.056),
             (*position(.202),.05),(*position(.59),.07),
             (*position(.829),.073),(*position(.886),.082),(*position(.973),.078)]),1,18)
        for t,d in ((.137,.058),(.244,.057),(.861,.082),(.934,.084)):
            cord('Turnback','Bronze'if t<.9 else 'Gold',[position(t-.011),position(t+.011)],d,17)
        for s in (-1,1):
            line('Boot ties','Amber',lambda t:position(.236+t*.55)+V((sin(t*.97*tau*s),-cos(t*.97*tau),0))*(.055+.018*t),.0034,5,29)
        tag(side+'Boot')
        def toe(offset,z):return V((ankle.x-i*offset*.167,ankle.y+offset,z))
        cord('Shoe','Leather',trace([(*toe(.039,.082),.046),(*toe(.018,.088),.059),
             (*toe(-.019,.082),.063),(*toe(-.091,.068),.047),(*toe(-.158,.059),.041),
             (*toe(-.19,.05),.032),(*toe(-.206,.07),.005)]),1,17,1.17,(0,0,1))
        def sole(u,t):
            a=tau*u
            w=.062+.007*cos(3*a)
            return toe(-.067-.14*cos(a),.001+.028*t+.014*bell((cos(a)+.092)/.43)*(1-t))+X*w*sin(a)
        grid('Sole','Bark',sole,32,4,True,caps=True)
        line('Braid','Bronze',lambda t:toe(-.072,.048)+V((.072*cos(t*tau),.135*sin(t*tau),.003*cos(t*3*tau))),.00276,6,36)
        leaf(toe(-.073,.123),toe(-.159,.101),.018,-Y+Z,'Bronze',True)
        gem('Button','Gold',toe(-.091,.122),(.008,.006,.008))


def seed(p,scale,lean):
    # A lucid green seed with two translucent-looking internal highlights
    # painted into the facets. Golden scales leapfrog around its surface.
    p=V(p)
    def point(a,t,q=0):
        z=(t-.43)*.139
        radius=.0541*max(.009,sin(pi*t))**.719*(1.117-.36*t)+q
        x=radius*cos(a)+lean*z
        return p+V((x,radius*.861*sin(a),z))*scale
    def facet(u,t):
        a=u*tau
        gleam=.533+.143*sin(9*a+5*t)+.162*cos(7*a-12*t)
        c=mix((.017,.153,.012),(.625,.996,.064),gleam*bell((t-.64)/.369))
        c=mix(c,(.861,.991,.841),.93*bell((u-.716)/.056)*bell((t-.642)/.319))
        return point(a,t),c
    grid('The living seed','Hazel',facet,21,14,True,tint=True,caps=True)
    for j in range(6):
        s=j*tau/6
        line('Scales','Gold',lambda t:(*point(s+t*.86,t,.0021),.58+.53*bell((t-.216)/.234)),.0029*scale,6,18)
        for k in range(4):
            t=.153+.188*k
            a=s+t*.858
            line('Scales','Gilt',lambda u:(*point(a+.443*u,t+.119*u,.00189),1-u*.84),.00181*scale,4,5)
            gem('Pollen','Ember',point(a,t,.0047),(.00193*scale,)*3,6,4)
    gem('Star seed','Ember',p+Z*.079*scale+X*.078*lean*scale,(.0042*scale,)*3,8,5)

def wand():
    tag('staff')
    grip=V(JOINTS['staff']);tip=V(JOINTS['tip'])
    def stem(t):
        v=sin(t*9)*.013+.016*t
        return grip+V((v,-.013*t,.417*t))
    cord('Ashwood','Leather',[(*stem(t),.714+.215*sin(7*t+.42))for t in
         [-.384+1.296*j/61 for j in range(62)]],.0178,11)
    # Braided twigs close tightly around the grip. Flare to a living
    # calyx near the tip. Every part disappears with the weapon mesh.
    for j in range(5):
        a=j*tau/5
        def shoot(t):
            b=a+9*t
            r=.013*(.54+.41*ease((abs(t)-.052)*15))+.0311*ease((t-.413)*3.09)
            return stem(t)+V((r*cos(b),r*sin(b),.022*sin(t*9+a)*ease(t*6)))
        line('Wand','Bronze'if j%2 else 'Gold',lambda t:
            (*shoot(-.39+t*1.38),.74+.192*sin(t*7)-.516*t**4),.0051,7,45)
        line('Calyx','Bronze',lambda u:shoot(.763+.218*u).lerp(tip+V((.064*cos(a),.057*sin(a),.007)),u),.0037,6,11)
        a0=shoot(.83)
        leaf(a0,tip+V((.073*cos(a),.053*sin(a),.014)),.016,
             V((cos(a),sin(a),-.26)),'Gold',True,.426)
    seed(tip,.907,.113)
    for s in (-1,1):
        path=[stem(.24),stem(.433)+X*(s*.064),stem(.668)+X*(s*.082),
               tip+X*(s*.069),tip+Z*(.081+.036*s)+X*(s*.091),
               tip+Z*(.138+.034*s)+X*(s*.034)]
        cord('Briar','Leaf',[(*p,1-j/38)for j,p in enumerate(trace(path,7))],.0061,7)
        for j in range(6):
            q=.169+.136*j
            origin=xyz(spline(path,q))
            dest=origin+X*(s*(.025+.035*(j%2)))+Y*(.015*sin(j))+Z*(.035*(-1 if j%2 else 1))
            leaf(origin,dest,.011,-Y,'Gold'if j in(2,5)else 'Leaf',True,.51)
        bloom(path[1]-Y*.014,-Y,.022)
        bloom(path[4]-Y*.015,-Y,.016)
    cord('Crown root','Gold',[(*stem(-.384),.89),(*stem(-.45),.113)],.012,9)
    tag('orb')
    pos=V(JOINTS['orb'])
    seed(pos,1.116,.157)
    for j in range(2):
        def trail(t):
            a=j*pi+t*tau
            return pos+V((.099*cos(a),.091*sin(a),.037*sin(a+.844*j)+.084*(t-.5)))
        line('Heartseed','Gilt',lambda t:(*trail(t),.22+.82*sin(pi*t)),.00157,5,38)
        for k in range(4):
            gem('Motes','Ember',trail(.16+.193*k),(.003,)*3,7,4)
        leaf(trail(.67),trail(.713)+Z*.024,.006,-Y,'Pale')


def build():
    rng.seed(618)
    paints();tag('head')
    depth=cheeks()
    features(depth)
    neck_ears();plaits();hart();gown();leaves_of_the_train();shoulder()
    sleeves();hands();boots();wand()
    commit()
