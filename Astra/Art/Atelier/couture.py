"""Couture study. +X is the summoner's left, -Y is front."""
from math import sin,cos,tau,pi,sqrt
import bpy
from mathutils import Vector as V

JOINTS={
    'body':(0.,0.,.963),'head':(0.,0.,1.616),
    'rightUpper':(-.201,0.,1.477),'leftUpper':(.201,0.,1.477),
    'rightFore':(-.356,-.047,1.202),'leftFore':(.356,-.047,1.202),
    'rightHand':(-.453,-.190,.992),'leftHand':(.456,-.341,1.190),
    'rightShin':(-.129,-.065,.545),'leftShin':(.129,.053,.545),
    'rightBoot':(-.142,-.059,.144),'leftBoot':(.142,.059,.144),
    'staff':(-.485,-.225,.965),'orb':(.49,-.42,1.38)
}
_piece='body'
def tag(piece):
    global _piece
    if piece not in JOINTS:raise KeyError(piece)
    _piece=piece

def cloth(name,c,rough=.52,metal=0,sheen=.2):
    m=bpy.data.materials.new('Dress '+name)
    m.use_nodes=True; m.diffuse_color=(*c,1)
    bs=m.node_tree.nodes.get('Principled BSDF')
    for key,value in [('Base Color',(*c,1)),('Roughness',rough),('Metallic',metal),('Sheen Weight',sheen)]:
        if key in bs.inputs:bs.inputs[key].default_value=value
    return m

def mesh(name,verts,faces,mat,sub=0,solid=0):
    data=bpy.data.meshes.new('Dress '+name)
    data.from_pydata(verts,[],faces); data.update()
    obj=bpy.data.objects.new('Dress '+name,data)
    bpy.context.scene.collection.objects.link(obj);data.materials.append(mat)
    for face in data.polygons:face.use_smooth=True
    if sub:
        mod=obj.modifiers.new('Soft edges','SUBSURF');mod.levels=sub;mod.render_levels=sub
    if solid:
        mod=obj.modifiers.new('Lining','SOLIDIFY');mod.thickness=solid
    obj["piece"]=_piece
    return obj

def loft(name,section,mat,n=32,sub=1):
    verts=[];faces=[]
    for j,(point,axis,cross) in enumerate(section):
        for k in range(n):
            a=k*tau/n
            verts.append(V(point)+V(axis)*cos(a)+V(cross)*sin(a))
            idx=n*j+k;b=n*j+(k+1)%n
            if j:faces.append((idx-n,b-n,b,idx))
    faces.extend((tuple(reversed(range(n))),tuple(range((len(section)-1)*n,len(section)*n))))
    return mesh(name,verts,faces,mat,sub)
def lathe(name,profile,mat,n=32,sub=1):
    return loft(name,[((x,y,z),(w,0,0),(0,d,0))for x,y,z,w,d in profile],mat,n,sub)
def axis(name,path,mat,n=14,sub=1,ref=(1,0,0)):
    points=[V(q[0]) for q in path]
    a=V(ref);rows=[]
    for j,(p,w,d) in enumerate(path):
        tangent=(points[min(len(points)-1,j+1)]-points[max(0,j-1)]).normalized()
        a=(a-tangent*a.dot(tangent)).normalized()
        if a.length<.01:a=tangent.orthogonal().normalized()
        rows.append((p,a*w,tangent.cross(a)*d))
    return loft(name,rows,mat,n,sub)
def grid(name,f,material,n=44,m=22,solid=.002,sub=1):
    faces=[];v=[]
    for j in range(m+1):
        for i in range(n+1):
            k=len(v);v.append(f(i/n,j/m))
            if i and j:faces.append((k-n-2,k-n-1,k,k-1))
    return mesh(name,v,faces,material,sub,solid)
def thread(path,w,mat,cyclic=False):
    data=bpy.data.curves.new('Braid','CURVE')
    data.dimensions='3D';data.bevel_depth=w;data.bevel_resolution=1;data.resolution_u=2
    spline=data.splines.new('POLY')
    spline.points.add(len(path)-1)
    for p,q in zip(spline.points,path):p.co=(*q,1)
    spline.use_cyclic_u=cyclic
    obj=bpy.data.objects.new('Braid',data);bpy.context.scene.collection.objects.link(obj);data.materials.append(mat)
    obj["piece"]=_piece
    return obj
def ball(p,size,m):
    x,y,z=p;a,b,c=size
    return lathe('Button',[(x,y,z+c*sin(t),a*cos(t),b*cos(t)) for t in [-1.55,-1.2,-.62,0,.62,1.2,1.55]],m,14)
def jacquard():
    """Repeat prepared in linear space. Smooth tapered knots and counted
    stitches are procedural, so the source has no external dependencies."""
    import numpy as np
    n=768
    y,x=np.mgrid[0:n,0:n]/float(n)
    tile=np.zeros((n,n))
    def pintuck(d,w=1,ink=1):
        np.maximum(tile,np.exp(-np.square(d/(.005*w)))*ink,out=tile)
    for phase in (0,.5):
        u=(x+phase+.5)%1-.5
        v=(y+phase+.5)%1-.5
        # Diamond ogees intersect at double-height knots, with a celeste
        # star, mirrored ivy and a tiny bloom between successive repeats.
        d=np.abs(u)+np.abs(v)-.495
        pintuck(d,1.33,.74)
        pintuck(d+.037,1,.46)
        pintuck(np.hypot(u,v)-.039,1.64,.85)
        for i in (-1,1):
            h=i*v-.175
            leaf=u*u/.0038+h*h/.0115
            pintuck((leaf-1)*.033,1.1,.73)
            d=np.abs(u)-.013-.15*np.sin(v*pi/.326)**2
            pintuck(np.hypot((d-.001)*.46,np.maximum(np.abs(v)-.286,0)),.94,.53)
            pintuck(np.hypot(u,v-.37*i)-.013,1.,.92)
        for i in (-1,1):
            a=u*i-.234
            for sign in (-1,1):
                b=v*sign-.07
                d=(a*.8+b*.6)**2/.008+(b*.8-a*.6)**2/.0016
                pintuck((d-1)*.023,1.24,.83)
            pintuck(np.hypot(a-.102,v)-.021,1.02,.85)
    tile*=.89+.11*np.cos(94*tau*x+43*tau*y)
    values=np.empty((n,n,4),dtype=np.float32)
    values[:,:,:3]=tile[:,:,None];values[:,:,3]=1.
    img=bpy.data.images.new('Moon lily jacquard',width=n,height=n,float_buffer=False)
    img.colorspace_settings.name='Non-Color'
    img.pixels.foreach_set(values.ravel());img.update();img.pack()
    return img

def textile(m,repeat=None,r=.0,scale=5.,grain=.13):
    tree=m.node_tree
    bs=tree.nodes.get('Principled BSDF')
    def node(typ,x,y):
        a=tree.nodes.new('ShaderNode'+typ)
        a.location=(x,y)
        return a
    def connect(a,b):
        tree.links.new(a,b)
    co=node('TexCoord',-1100,250)
    coord=co.outputs['Object']
    # Actual metre scale keeps the weave the same size on the sleeves,
    # tails and wallet regardless of the contour of the parent mesh.
    noise=node('TexNoise',-823,-179)
    connect(coord,noise.inputs['Vector'])
    noise.inputs['Scale'].default_value=441 if not repeat else 927
    noise.inputs['Detail'].default_value=2
    bump=node('Bump',-280,-225)
    bump.inputs['Strength'].default_value=grain
    bump.inputs['Distance'].default_value=.00074
    connect(noise.outputs['Fac'],bump.inputs['Height'])
    connect(bump.outputs['Normal'],bs.inputs['Normal'])
    base=bs.inputs['Base Color'].default_value[:]
    color=node('MixRGB',-300,196)
    color.inputs[1].default_value=tuple(v*.59 for v in base[:3])+(1.,)
    color.inputs[2].default_value=tuple(v*1.27 for v in base[:3])+(1.,)
    connect(noise.outputs['Fac'],color.inputs[0])
    connect(color.outputs[0],bs.inputs['Base Color'])
    # Warp-rich brocade, printed in the same dye and catching light
    # differently when seen at an angle.
    if repeat:
        scalevec=node('VectorMath',-851,453)
        scalevec.operation='MULTIPLY'
        scalevec.inputs[1].default_value=(scale,scale,.765*scale)
        connect(coord,scalevec.inputs[0])
        image=node('TexImage',-640,462)
        image.projection='BOX';image.projection_blend=.369;image.image=repeat
        connect(scalevec.outputs[0],image.inputs[0])
        pattern=node('MixRGB',-103,360)
        connect(image.outputs[0],pattern.inputs[0]);connect(color.outputs[0],pattern.inputs[1])
        pattern.inputs[2].default_value=tuple(min(1,v*(1.57+r)+r*.023)for v in base[:3])+(1.,)
        connect(pattern.outputs[0],bs.inputs['Base Color'])
        ridge=node('Bump',-501,-329)
        ridge.inputs['Distance'].default_value=.00043
        ridge.inputs['Strength'].default_value=.485
        connect(image.outputs[0],ridge.inputs['Height'])
        connect(ridge.outputs[0],bump.inputs['Normal'])

def build():
    tag('body')
    plum=cloth('Damask',(.072,.012,.122))
    coal=cloth('Charcoal',(.017,.009,.032))
    silk=cloth('Silk',(.129,.025,.241),.41,0,.33)
    trim=cloth('Grey silver',(.575,.604,.748),.27,.83,0)
    hide=cloth('Kid leather',(.034,.013,.011),.47,0,.03)
    welt=cloth('Calf',(.089,.035,.02),.38,0,.035)
    dark=cloth('Sole',(.008,.005,.004),.4,0,.01)
    repeat=jacquard()
    textile(plum,repeat,.695,6.892)
    textile(coal,repeat,.317,4.642)
    textile(silk,repeat,.853,8.11)
    textile(welt,grain=.22)
    textile(hide,grain=.226)
    def body(rows):return [(0,y,z,w,d)for z,w,d,y in rows]
    dusk=cloth('Mist',(.244,.111,.313),.45,.18,.12)
    threadbare=cloth('Mauve braid',(.457,.213,.556),.44,.27,.19)
    spun=cloth('Woven silver',(.297,.328,.452),.37,.48,.14)
    violet=cloth('Spinel',(.181,.023,.419),.22,.51,0)
    wrought=cloth('Hammered steel',(.099,.084,.143),.39,.72,0)
    # Bust and peplum. The two inverse-dyed fronts part at the third knot.
    rows=[(.801,.179,.124,.008),(.849,.185,.127,.008),(.948,.183,.126,.006),
          (1.032,.155,.112,0),(1.116,.144,.101,0),(1.214,.15,.112,-.001),
          (1.308,.179,.128,-.004),(1.405,.214,.137,-.004),(1.46,.224,.123,-.002),
          (1.505,.239,.1,0),(1.543,.133,.077,0),(1.558,.073,.062,0)]
    lathe('Doublet',body(rows),plum,44,2)
    def ease(q):
        q=max(0,min(1,q))
        return q*q*(3-2*q)
    def profile(z):
        for j,(b,w,d,e) in enumerate(rows[1:]):
            if z<=b:
                a,r,s,h=rows[j];u=(z-a)/(b-a)
                return r+(w-r)*u,s+(d-s)*u,h+(e-h)*u
        return .07,.06,0
    def on(a,z,r=0):
        w,d,h=profile(z)
        return V(((w+r)*sin(a),-(d+r)*cos(a)+h,z))
    for i in (-1,1):
        def front(u,t,q=0):
            z=1.038+.478*t
            edge=.158+.44*t+.122*sin(4.8*t)
            a=i*(edge+1.36*u)
            r=.006+q+.006*sin(21*u+2.7*t)*sin(pi*t)**2+.002*sin(6*t+37*u)
            return on(a,z,r)
        grid('Black silk tab',front,coal,48,58)
        def lapel(u,t,q=0):
            z=1.048+.46*t
            a=i*(.035+.53*t+.058*sin(4.8*t)+u*(.237+.18*sin(pi*t)))
            r=.014+q+.0029*sin(pi*u)+.002*sin(4*pi*t+u)
            return on(a,z,r)
        grid('Turnback',lapel,silk,12,42)
        for u,r,mat in ((0,.002,trim),(.14,.00085,spun),(.944,.00165,trim)):
            thread([lapel(u,j/72,.0013)for j in range(73)],r,mat)
        for k in range(11):
            for sign in (-1,1):
                thread([lapel(.53+.245*sign*sin(pi*j/13),.033+.075*(k+j/13),.0014)
                        for j in range(14)],.00082,threadbare)
        for u in (.339,.429,.718):
            thread([front(u,j/68,.001) for j in range(69)],.0016,dusk)
    lathe('Choker',body([(1.472,.112,.093,0),(1.52,.102,.089,0),(1.573,.081,.078,0),(1.585,.083,.079,0)]),coal)
    for z,r,d in [(1.58,.083,.08),(1.569,.084,.081),(1.536,.095,.086)]:
        thread([V((r*sin(tau*j/60),-d*cos(tau*j/60),z))for j in range(60)],.00162,trim,True)
    for j in range(6):
        z=1.175+.056*j
        thread([on(0,z-.02,.01),on(0,z+.03,.01)],.00105,dusk)
        p=on(0,z,.011)
        ball(p,(.008,.007,.008),trim)
        for sign in (-1,1):
            length=.06+.042*j
            thread([on(sign*length*k/18,z-.006*sin(k*pi/18),.011)for k in range(19)],.0023,spun)
            thread([on(sign*length*k/18,z+.006*sin(k*pi/18),.011)for k in range(19)],.0023,dusk)
    # Jasmine-purple silk wrapped around the hips. Rotate the folds across
    # the front to give the cloth a tension point at the knot.
    def wrap(u,t,q=0):
        a=u*tau
        z=.958+.147*t-.052*sin(a+.42*t)-.033*cos(a)
        w,d,h=profile(z)
        r=.031+q+.008*sin(7.8*pi*t-1.68*sin(a))+.004*cos(13*pi*t+3*a)
        zone=(z-1.011-.025*sin(a-.24))/.057
        tension=ease((zone+.4)/.46)*(1-ease((zone-.927)/.465))
        r-=tension*.022
        return ((w+r)*sin(a),-(d+r*1.06)*cos(a)+h,z)
    grid('Sash',wrap,silk,96,46)
    for t,r,mat in ((.02,.00191,trim),(.06,.0012,threadbare),(.963,.00141,spun),(.991,.0018,trim)):
        thread([wrap(j/112,t,.001)for j in range(112)],r,mat,True)
    def belt(u,t,q=0):
        a=u*tau
        z=1.011+.057*t+.025*sin(a-.24)
        w=.194-.02*t+.007*cos(a)-.013*sin(a)
        return ((w+q)*sin(a),-(.183-.018*t+q)*cos(a)+.006,z)
    grid('Waist belt',belt,hide,88,6,.007)
    for t in (.051,.953):thread([belt(j/128,t,.002)for j in range(128)],.0021,welt,True)
    for k in range(45):
        for t in (.134,.871):thread([belt((k+j)/45,t,.001)for j in (0,.25,.56)],.00071,spun)
    for k in (-.403,-.293,-.187,-.098,.098,.187,.293,.403):
        grid('Harness tab',lambda u,t:belt(k+(u-.5)*.015,t,.006),welt,5,7,.008)
        for j in (.18,.825):ball(belt(k,j,.01),(.004,.004,.004),trim)
    def crescent(pos,r):
        p=V(pos)
        ball(p,(r,r*.21,r),wrought)
        for d,m in [(1,trim),(.872,spun),(.74,trim)]:
            thread([p+V((d*cos(tau*j/48),-.183,d*sin(tau*j/48)))*r for j in range(48)],r*.035,m,True)
        path=[]
        for j in range(32):
            u=j/31
            a=.705+u*4.39
            d=r*(.018+.161*sin(pi*u)**.69)
            path.append((p+V((.523*cos(a),-.239,.51*sin(a)))*r,d,d*.39))
        axis('Crescent',path,trim,9,1,(0,0,1))
        pos=p+V((.254,-.232,-.069))*r
        ball(pos,(r*.14,r*.111,r*.16),violet)
        for i in range(4):
            d=V((cos(i*pi*.5),0,sin(i*pi*.5)))
            thread([pos+d*.152*r,pos+d*(.32 if i%2 else .275)*r],.00168,trim)
    crescent((.003,-.177,1.032),.041)
    # Front fall deliberately overlaps darker panels only in the top fold.
    def fall(u,t,q=0):
        x=.102-.082*u+.163*t**2+.016*sin(6*t)
        y=-.11-.026*u-.012*sin(21*u-5*t)*t-.148*t+.026*t*t-.096*ease(t*6)-q
        z=1.027-.505*t+.077*u*t+.117*abs(u-.518)*t
        return V((x,y,z))
    grid('Sash fall',fall,silk,42,28,.003)
    for u in (.01,.058,.93,.99):
        thread([fall(u,j/54,.0016) for j in range(55)],.00173,trim if u in (.01,.99) else threadbare)
    for t in (.918,.981):thread([fall(j/48,t,.0015) for j in range(49)],.0018,trim)
    # A split tabard. Both leaves start at the same waistband, but the
    # longer velvet leaf hangs closer to the leg beneath the shorter silk.
    def tabard(u,v,q=0):
        t=u*2-1
        x=(.112+.031*v)*t-.081*v*v
        z=.974-(.404-.079*(t*t)**.44)*v
        y=-.13-.087*v+.056*t*t+.019*t*v-.012*v*sin(11*u+v)-q
        return V((x,y,z))
    def panel(u,v,q=0):
        t=u*2-1
        x=(.085+.012*v)*t-.032*v*v
        z=.977-(.313-.084*(t*t)**.54)*v
        y=-.148-.076*v+.039*t*t+.005*t-.007*v*sin(18*u+4*v)-q
        return V((x,y,z))
    for surface,mat in ((tabard,coal),(panel,plum)):
        grid('Front fall',surface,mat,52,32,-.003)
        for t in (.874,.899,.983):
            thread([surface(j/60,t,.002)for j in range(61)],.0018,trim if t>.97 else spun)
        for u in (.011,.034,.966,.989):
            thread([surface(u,j/41,.0017)for j in range(42)],.0014,spun)
    # The moon lily is embroidered into each lap of the two folds. The
    # stem is picked out in silver, with stitched leaves tapering around it.
    for sign in (-1,1):
        for k in range(3):
            for way in (-1,1):
                path=[]
                for j in range(31):
                    t=j/30
                    x=.5+sign*(t*(.355-k*.091)+way*.064*sin(pi*t))
                    path.append(panel(x,.736-t*(.183+.112*k)+.03*sin(t*pi),.003))
                thread(path,.00126 if k else .0017,spun if k<2 else threadbare)
        thread([panel(.5+.031*sign*sin(k*pi/23),.317+.42*k/23,.003)for k in range(24)],.0019,trim)
    ball(panel(.5,.751,.003),(.005,.0038,.009),trim)
    for h in (.311,.235):
        ball(panel(.5,h,.004),(.003,.003,.007),threadbare)
    # A small draped knot catches the free end just beneath the buckle.
    def gather(u,t,r=0):
        x=.071+.021*u+.032*cos(tau*t)
        y=-.159+.047*(u-.82)+.031*sin(tau*t)-.012*sin(pi*u)
        z=1.022-.074*u+.008*sin(tau*t)+.004*sin(12*u+3*tau*t)
        return V((x,y,z))
    grid('Gathered sash',gather,silk,18,35,.003)
    for u in (.039,.879):
        thread([gather(u,j/48)for j in range(48)],.00159,spun,True)
    coats={}
    for i in (-1,1):
        sideName='right' if i<0 else 'left'
        x=i*.142;y=i*.059
        lathe('Breeches',[(x,y,.38,.062,.065),(x,y,.47,.083,.081),(x*.91,y,.534,.072,.069),
          (x*.91,y-.006,.545,.082,.079),(x*.902,y-.009,.56,.078,.081),(x*.881,y-.008,.565,.073,.071),
          (x*.875,y-.005,.586,.081,.077),(x*.829,y*.747,.62,.076,.087),
          (x*.72,y*.4,.812,.09,.113),(x*.54,y*.2,.947,.094,.097),(x*.44,0,1.005,.084,.08)],coal)
        tag(sideName+'Boot')
        def boot(p):
            u,o,z=p
            a=i*(.158+.12*i)
            return V((x+u*cos(a)-o*sin(a),y+u*sin(a)+o*cos(a),z))
        def foot(name,rows,mat):
            return loft(name,[(boot((0,o,z)),boot((w,o,z))-boot((0,o,z)),
                               boot((0,o+d,z))-boot((0,o,z)))for o,z,w,d in rows],mat,36)
        # Joined heel and toe. Draw a narrow instep and a defined heel
        # along the last using cross sections normal to the sole.
        def shoe(u,z,scale=1):
            a=tau*u
            q=cos(a)
            o=-.076-.149*q
            w=sin(a)*(.062+.009*sin(2.9*q)+.01*cos(q*6.7))
            return boot((w*scale,o*scale,z))
        grid('Stacked sole',lambda u,t:shoe(u,.018+.033*t,1.055+.008*sin(pi*t)),dark,64,6,.003)
        for h,d,mat in ((.018,.003,dark),(.022,.002,dark),(.045,.003,welt),(.049,.0021,hide)):
            thread([shoe(k/94,h,1.056)for k in range(94)],d,mat,True)
        foot('Heel',[(.021,.001,.054,.053),(.021,.002,.057,.055),(.021,.026,.057,.055),(.021,.032,.055,.055)],dark)
        # A single forefoot sole follows the last, narrowing under the arch.
        # The vamp and the outsole use matching perimeter samples.
        faces=[];points=[]
        for j,(h,scale) in enumerate(((.001,.981),(.002,1.),(.012,1.006),(.021,1.0))):
            for k in range(72):
                u=k/72
                z=h+ease((.15-cos(tau*u))/.42)*(.019-h*.88)
                points.append(shoe(u,z,scale))
                if j:
                    a=k+72*j;b=(k+1)%72+72*j;faces.append((a-72,b-72,b,a))
        faces.append(tuple(reversed(range(72))))
        faces.append(tuple(range(216,288)))
        mesh('Forefoot welt',points,faces,dark,1)
        def vamp(u,t):
            a=u*tau
            bottom=shoe(u,.043)
            top=boot((.054*sin(a),-.066*cos(a),.143))
            v=bottom.lerp(top,ease((t-.22)/.793))
            return V((v.x,v.y,.044+.107*t-.023*sin(t*pi)*cos(a)))
        grid('Vamp',vamp,hide,72,16,.003)
        # The curved stitching joins calf and toe without read-through.
        for offset in (0,.026):
            thread([vamp(q,.401+offset+.176*cos(q*tau))+V((0,0,.00152))
                    for q in [(j-41)/132 for j in range(83)]],.00106,welt)
        for side in (-1,1):
            thread([vamp(side*(.171-.118*ease(t)),.28+.271*t)+V((0,0,.0021))
                   for t in [j/33 for j in range(34)]],.00124,welt)
        tag(sideName+'Shin')
        foot('Cut boot',[(-.011,.087,.043,.057),(-.006,.122,.052,.072),(-.007,.141,.061,.081),
              (0,.153,.057,.067),(-.006,.161,.061,.073),(.003,.177,.058,.067),
              (-.003,.19,.059,.068),(0,.203,.052,.057),(.001,.304,.065,.073),
              (.006,.379,.075,.082),(.002,.435,.076,.077),(0,.499,.087,.089),(.002,.513,.077,.078)],hide)
        def shaft(a,z,r=0):
            size=.055+.026*ease((z-.198)/.174)+.005*ease((z-.39)/.12)+r
            return boot((sin(a)*size,-cos(a)*(size+.004),z))
        # Turned cuff with a higher front, leather guard and welted bindings.
        def cuff(u,t,r=0):
            a=tau*u
            z=.419+.094*t+.023*cos(a+.5*i)+.016*cos(2*a)*t
            return shaft(a,z,.011+.005*cos(t*pi*2)+r)
        grid('Turned boot cuff',cuff,welt,56,12,.006)
        for t,w,m in ((.01,.003,hide),(.073,.0016,spun),(.92,.0027,hide),(.981,.002,spun)):
            thread([cuff(k/78,t,.002)for k in range(78)],w,m,True)
        def guard(u,t,d=0):
            a=.85*(u-.5)*(1.6+sin(t*pi*.59))
            z=.157+.276*t-.033*sin(u*pi)*t
            return shaft(a,z,.007+d+.016*(1-ease(t*6)))
        grid('Reinforced boot',guard,hide,22,17,.005)
        for u in (.03,.92,.981):
            thread([guard(u,k/43,.0014) for k in range(44)],.0016,welt)
        for t in (.016,.045):
            thread([guard(k/51,t,.0014)for k in range(52)],.0017,welt)
        for z,slant in ((.207,-.02),(.258,.024),(.386,-.026)):
            def strap(u,t,d=0):
                a=tau*u
                h=z+.018*t+slant*sin(a*i)
                return shaft(a,h,.012+d)
            grid('Strap',strap,welt,44,5,.003)
            for t in (.109,.915):
                thread([strap(k/66,t,.002)for k in range(66)],.00114,hide,True)
            thread([strap(i*j,k,.003)for j,k in ((.061,-.17),(.114,-.17),(.114,1.16),(.061,1.16))],.00227,spun,True)
        for q in (-1,1):
            thread([guard(.5+q*(.173*sin(pi*k/28)),.326+.441*k/28,.003)
                    for k in range(29)],.00113,spun)
            thread([guard(.5+q*(.061*sin(pi*k/28)),.492+.229*k/28,.003)
                    for k in range(29)],.00122,welt)
        ball(guard(.5,.716,.004),(.0048,.0042,.0074),trim)
        ball(guard(.5,.587,.004),(.0031,.0033,.0042),trim)
        ball(cuff(.012,.43,.003),(.011,.006,.012),trim)
        tag("body")
        def skirt(u,t,gap=0,i=i):
            a=.144+(.862-.142*i)*t**1.32+(pi-.144-(.862-.142*i)*t**1.32)*u
            r=.034*sin(a*11.5-2.3*t)*t+.016*t*sin(a*19+5*t)+.004*sin(39*a-8*t)+gap
            # Keep a quieter patch beneath the astrolabe. Most of the
            # gathering belongs at the waist, the corners and the hem.
            chart=1-ease((pi-a-.438)/.579)
            soft=chart*(1-ease((t-.374)/.369))
            r=r*(1-soft*.817)+gap*soft*.817
            x=i*(.168+.312*t+r)*sin(a)
            y=-(.122+.345*t+r)*cos(a)+.205*t*t+.076*i*t*(1-t)*(1-ease((u-.702)/.298))
            h=1.015-(.848-.118*(1-u)**2-.056*sin(4*a+.6)*(1-soft*.81)-i*.036*(1-u))*t
            return x,y,h
        coats[i]=skirt
        grid('Long coat',skirt,coal if i<0 else plum,144,30,-.007*i)
        def flounce(u,t,r=0):
            return skirt(u*.09,t,r+.005)
        grid('Folded over',flounce,plum if i<0 else coal,18,36,-.002*i)
        for u,mat in ((.011,trim),(.165,spun),(.84,threadbare),(.975,trim)):
            thread([flounce(u,j/71,.002)for j in range(72)],.00195 if u in (.011,.975) else .001,mat)
        for t in (.947,.956,.989):
            thread([skirt(j/220,t,.009 if j<=22 else .003)for j in range(221)],.00175 if t>.96 else .00125,trim)
        for k in range(7):
            for sign in (-1,1):
                thread([flounce(.513+.267*sign*sin(j*pi/17),.13+(j/17+k)*.116,.002)
                    for j in range(18)],.00123,dusk if k<4 else spun)
        for k in range(5):
            thread([skirt(.165+k*.153,j/76,.002) for j in range(77)],.0016,dusk)
        # Tailored sleeve. The shoulder, elbow and wrist have independent
        # bends, so silk compresses on the inside of the lifted arm.
        elbow=V((i*.356,-.047,1.202))
        wrist=V((.456,-.341,1.19)if i>0 else(-.453,-.19,.992))
        shoulder=V((i*.201,0,1.477))
        fore=(wrist-elbow).normalized()
        humerus=(elbow-shoulder).normalized()
        outward=V((i,0,0))
        def frame(t):
            p=shoulder.lerp(elbow,t) if t<1 else elbow.lerp(wrist,t-1)
            p+=(fore-humerus)*.013*(1-ease(abs(t-1)*5.2))
            normal=humerus.lerp(fore,ease((t-.75)/.42)).normalized()
            side=(outward-normal*outward.dot(normal)).normalized()
            cross=normal.cross(side)*(-i)
            return p,side,cross
        def sleeve(u,t,q=0):
            a=tau*u
            t=-.13+1.647*t
            radius=(.041+.048*ease((t+.13)*4.7)-.021*ease((t-.402)/.39)
                   +.009*sin(11.2*t)*sin(t*pi)*.28-.022*ease((t-1.29)*6))
            # Sharp arcing wrinkles form on the inner elbow. Long bias
            # folds from the upper arm gathering reach the leather strap.
            wrinkle=.57*sin(29*t+1.6*sin(a+.6))+.43*sin(37*t-2.64*cos(a-.57))
            gather=(ease((t-.45)*2.2)-ease((t-1.26)*4.7))
            fold=.64*sin(8*a+2*t)+.36*cos(13*a-6*t)
            radius+=gather*(.0086+.013*wrinkle+.008*fold)+.005*fold+q
            p,side,cross=frame(t)
            return p+(side*cos(a)+cross*sin(a))*radius
        # Tuck one layer under the next and back the elbow with a soft
        # inset so a hooked strike never pulls an open ring into view.
        tag(sideName+'Fore')
        ball(elbow,(.076,.071,.069),plum)
        grid('Gathered satin',lambda u,v:sleeve(u,.645+.355*v,-.008*(1-ease(v*4.79))),plum,62,27,-.002*i)
        tag(sideName+'Upper')
        grid('Gathered satin',lambda u,v:sleeve(u,.708*v),plum,62,53,-.002*i)
        for angle in (.21,.274,.72,.784):
            thread([sleeve(angle+.011*sin(k*.35),k/69,.0028)for k in range(49)],.00131,dusk)
        # Scarlet-lined armband with a slant seam, tucked beneath mantle.
        def braid(u,t,q=0):
            return sleeve(u,.389+.081*t+.025*cos(tau*u+2),q+.007)
        grid('Gathered braid',braid,silk,62,9,-.002*i)
        for t in (.026,.942):
            thread([braid(k/88,t,.002)for k in range(88)],.00174,spun,True)
        tag(sideName+"Fore")
        def bracer(u,t,q=0):
            a=tau*u
            delta=.344+.707*t+.043*cos(a+.6)*(1-t)+.02*sin(2*a)*t
            p,side,cross=frame(1+delta)
            r=.079-.034*ease(.959*t+.015)-.006*sin(t*pi)+q
            r+=.0015*sin(26*t+.82*sin(a*2))
            return p+(side*cos(a)+cross*sin(a)*.944)*r
        grid('Embossed bracer',bracer,hide,56,32,-.004*i)
        for t,w in ((.045,.071),(.164,.054),(.848,.099)):
            def edge(u,v,q=0):
                return bracer(u,t+(v-.5)*w,.005+.0018*sin(v*pi)+q)
            grid('Bracer welt',edge,welt,64,6,-.003*i)
            for j in (.054,.891):thread([edge(k/90,j,.0021)for k in range(90)],.00156,trim,True)
            for a in (.02,.223,.524,.772):
                ball(edge(a,.504,.0016),(.004,)*3,trim)
        for k in range(5):
            a=.052+k*.2
            for sign in (-1,1):
                thread([bracer(a+.051*sign*sin(pi*j/29),.207+.58*j/29,.00253)for j in range(30)],.0016,spun)
            thread([bracer(a,.244+.508*j/37,.00238)for j in range(38)],.00133,welt)
            ball(bracer(a,.476,.00302),(.0058,)*3,trim)
        # Fingertip-side cuff has a rolled inset so the glove joins into
        # leather, not the fabric of the shirtsleeve.
        def rim(u,v):
            return bracer(u,.918+.091*v,.0032+.0017*sin(pi*v))
        grid('Glove cuff',rim,hide,52,7,-.011*i)
        thread([bracer(k/80,.962,.005)for k in range(80)],.0019,welt,True)
    tag("body")
    # Constellation mantle. Work in the developed pattern of the skirt,
    # anchored at its centre seam. Each line is fitted to the bias folds.
    electrum=cloth('Antique star gold',(.598,.348,.16),.32,.79,.016)
    pearl=cloth('Seed pearls',(.677,.576,.816),.21,.4,.16)
    pearl.node_tree.nodes.get('Principled BSDF').inputs['Emission Color'].default_value=(.452,.274,.804,1.)
    pearl.node_tree.nodes.get('Principled BSDF').inputs['Emission Strength'].default_value=.21
    def seat(a,t,q=.003):
        side=1 if a>=0 else -1
        end=pi-.144-(.862-.142*side)*t**1.32
        return V(coats[side](1-abs(a)/end,t,q))
    def stitch(path,w,mat,alt=.003):
        thread([seat(a,t,alt) for a,t in path],w,mat)
    def trace(f,w,m,n=108,s=.003):
        stitch([f(j/n)for j in range(n+1)],w,m,s)
    def sky_gem(a,t,r,material):
        p=seat(a,t,.004)
        ball(p,(r,r,r*1.11),material)
    def sparkle(a,t,r,aspect=1,lining=trim):
        # Filled embroidery takes the same bend as the cloth, including
        # the tips of the elongated stars on the fluted lower hem.
        radius=.169+.32*t
        pts=[seat(a,t,.0065)]
        for j in range(8):
            u=j*pi/4
            d=r if j%2==0 else .242*r
            pts.append(seat(a+cos(u)*d/radius,t+sin(u)*d*aspect/.81,.005))
        mesh('Morning star',pts,[(0,1+k,1+(k+1)%8)for k in range(8)],lining,0,.0014)
        if r>.013:
            sky_gem(a,t,r*.219,pearl)
            for sign in (-1,1):sky_gem(a,t+sign*r*aspect*1.48,r*.087,electrum)
    # A cutwork astrolabe hung on a circlet of silver. Offset the interior
    # moon and star to keep each one's silhouette legible across the seam.
    centre=.332
    def orbital(phi,r=1,phase=0):
        t=centre+.116*r*sin(phi)
        return phase+(.0991*r*cos(phi))/(.171+.316*t),t
    for r,w,mat in ((1.13,.00121,spun),(1.,.00239,electrum),(.937,.00126,trim),(.754,.00115,spun)):
        trace(lambda u:orbital(u*tau,r),w,mat,156)
    for j in range(24):
        a=j*tau/24
        d=1.119 if not j%3 else 1.071
        stitch([orbital(a,.99),orbital(a,d)],.00154,trim)
        if not j%3:sky_gem(*orbital(a,1.12),.00374,pearl)
    for k in range(8):
        a0=pi*(.136+.25*k)
        sky_gem(*orbital(a0,.833),.00291,electrum)
    for sign in (-1,1):
        def cres(u):
            theta=1.118+u*4.05
            a,t=orbital(theta,.59)
            return a-.04+(.077*sin(pi*u)if sign>0 else 0),t
        trace(cres,.00263,trim,54)
        trace(lambda u:(sign*.077*(1-u)+(.034*sign)*sin(pi*u),.018+.184*u),.00182,trim)
    sparkle(.047,centre,.033,1.26,electrum)
    sparkle(0,.194,.012,1.57,pearl)
    sparkle(0,.47,.016,1.21,pearl)
    # Long descending arcs map the hanging constellations. The paths meet
    # at different points, like separations in the trailing pleats.
    for side in (-1,1):
        def petal(s):
            return side*(.026+.84*s**.73),.483+.351*s**1.73
        def upper(s):
            return side*(.334+.532*s**.94),.271+.563*s**1.74
        trace(petal,.00183,electrum,125)
        trace(upper,.00156,trim,120)
        trace(lambda s:(side*(.39+.772*s),.303+.459*s**1.875),.00141,spun,85)
        trace(lambda s:(side*(.04+.982*s**.67),.501+.398*s**1.4),.00115,spun)
        trace(lambda s:(side*(.087+.625*s**.69),.891-.172*sin(s*pi)),.00115,spun)
        for j in range(3):
            q=.223+.286*j
            a,t=petal(q)
            sparkle(a,t,.012 if j!=1 else .016,1.24,trim)
        for j in range(16):
            q=(j+.25)/16
            a,t=upper(q)
            if j in (3,10,15):sparkle(a,t,.0167,1.71,electrum)
            else:sky_gem(a,t,.00294,pearl if j%2 else trim)
        # Crescent arc across the far corner, into a bright plummet.
        for q in (0,1):
            trace(lambda s:(side*(.764+.634*s**.82),.876-.283*sin(pi*(.117+.737*s))+.028*q*sin(pi*s)),.00146,spun if q else trim)
        for j in (0,1):
            trace(lambda s:(side*(1.39+.47*sin(pi*s)*(.27 if j else -.27)),.525+.339*s),.00178,electrum)
        sparkle(side*1.39,.677,.0236,2.33)
        sparkle(side*1.39,.834,.018,1.86,electrum)
    # Silk cords and silver beads of unequal lengths swinging below the orb.
    for k in range(-2,3):
        a=.157*k; b=.143*k
        top=.48+.027*abs(k);bottom=.826-.065*abs(k)
        trace(lambda s:(a+(b-a)*s,top+(bottom-top)*s),.00126 if k else .00191,trim,63)
        sparkle(b,bottom,.027 if not k else .013,1.7,trim if k%2 else electrum)
        for t in (.19,.41,.59):
            sky_gem(a+(b-a)*t,top+(bottom-top)*t,.0037,pearl)
    for k in range(-14,15):
        a=k*.134
        trace(lambda u:(a+.134*u,.937-.032*sin(u*pi)),.00125,spun,20)
        sparkle(a,.934,.00684 if k%2 else .00982,1.67,trim)
    for k in range(-9,10):
        a=(k+.287)*.167
        t=.481+.041*sin(7*k+.16)+.063*cos(16*k+.51)
        if abs(a)<.427: continue
        sparkle(a,t,.0068,.98,pearl)
    tag("leftHand")
    # Fine lambskin over the metacarpals. The palm curves toward the orb.
    # Each finger uses a different spread, bend and segment ratio.
    axis('Palm',[
        ((.437,-.302,1.19),.029,.026),((.45,-.331,1.191),.033,.026),((.464,-.366,1.199),.034,.026),
        ((.482,-.399,1.211),.046,.027),((.49,-.432,1.216),.047,.021),
        ((.494,-.447,1.219),.044,.018),((.494,-.459,1.218),.04,.015)],hide,24,2)
    widths=(.0115,.0118,.01113,.00942)
    for j in range(4):
        x=.496+.0214*(j-1.5)
        arch=(.95,1,.97,.757)[j];w=widths[j];s=j-1.5
        lift=(.047,.039,.032,.018)[j]
        def finger(t,f=0):
            a=(.23,.394,.464,.56)[j]
            x0=x+s*t*.0089-.0025*t*t
            y0=-.427-(.111*t-.017*t*t)*arch+.005*abs(s)
            z0=1.217+.005*t+.003*cos(t*pi*1.7)+lift*(ease((t-.36)/.82)**(1+a))+.007*t*t
            return V((x0,y0,z0+f))
        axis('Glove digit',[(finger(t),w*a,w*b) for t,a,b in (
            (.0,.811,.91),(.188,1.05,1.35),(.283,1.,1.231),(.338,.97,1.1),
            (.508,.908,1.),(.588,1.01,1.03),(.608,1.008,.987),(.667,.91,.946),
            (.779,.836,.879),(.813,.887,.884),(.915,.795,.831),(.968,.688,.722),(1.,.467,.51),(1.024,.22,.15))],hide,13,2)
        for side in (-1,1):
            thread([finger(k/44)+V((w*side*(1.13-.31*k/44),0,-.002))for k in range(10,42)],.00085,welt)
        for t in (.337,.599,.799):
            thread([finger(t)+(V((.0093*cos(a),-.003*sin(a),-.011*sin(a))))for a in [pi*k/12 for k in range(13)]],.00083,welt)
        if j==2:
            axis('Pinky signet',[(finger(t),w*r,w*r*1.16)for t,r in
                 ((.271,1),(.28,1.19),(.366,1.2),(.37,1))],trim,20)
            ball(finger(.335,-.014),(.009,.008,.004),violet)
        thread([(.459+.014*s,-.368,1.181),(.478+.017*s,-.39,1.185),(x,-.435,1.201)],.00175,welt)
    axis('Thumb',[(p,r,r*.84) for p,r in (
        ((.472,-.377,1.197),.018),((.457,-.385,1.207),.026),((.435,-.4,1.222),.021),
        ((.421,-.417,1.237),.0163),((.414,-.429,1.247),.0144),((.414,-.442,1.26),.0126),
        ((.416,-.448,1.265),.0114),((.421,-.452,1.268),.0052))],hide,16,2,(0,0,1))
    thread([(.464,-.365,1.188),(.431,-.398,1.204),(.41,-.415,1.226),(.404,-.433,1.246),
            (.407,-.449,1.258)],.00153,welt)
    # Offset the wrist behind the staff. Palm pad fits the back quadrant,
    # with four folded fingers tapering towards the little finger.
    tag('rightHand')
    axis('Closed palm',[
        ((-.431,-.166,1.042),.022,.022),((-.446,-.184,1.001),.033,.03),
        ((-.469,-.194,.978),.044,.027),((-.485,-.2,.947),.04,.024),
        ((-.487,-.208,.918),.028,.017)],hide,21,2)
    for j in range(4):
        z=.933+.0222*j
        w=(.00976,.01157,.01236,.01173)[j]
        end=.7+(1.342,1.793,1.952,1.752)[j]
        def knuckle(t,r=0):
            a=3.48-t*(3.48+end)
            q=.032+.003*cos(5*a)*.26+.008*(1-ease(t*2))+r
            return V((-.485+q*cos(a),-.225-q*sin(a),z-.0042*cos(t*pi)-(.0017*j)*t))
        axis('Staff grip',[(knuckle(t),w*v,w*f)for t,v,f in [
          (0,.794,.807),(.192,1.1,1.266),(.244,1.134,1.031),(.299,1.02,.973),(.54,.95,.923),
          (.593,1.019,1.14),(.682,.919,.912),(.782,.858,.847),(.859,.917,.943),
          (.93,.784,.85),(.97,.739,.778),(1,.374,.41)]],hide,12,2,(0,0,1))
        thread([knuckle(t/49,.975*w) for t in range(5,44)],.000775,welt)
        if j==1:
            axis('Staff ring',[(knuckle(t),w*r,w*r)for t,r in ((.395,.946),(.407,1.093),
                 (.471,1.08),(.484,.899))],trim,16,1,(0,0,1))
    axis('Overlapping thumb',[(p,r,r*.89) for p,r in [
        ((-.475,-.195,.971),.021),((-.451,-.202,.977),.023),((-.448,-.224,.989),.016),
        ((-.457,-.254,.993),.015),((-.477,-.263,.986),.013),((-.49,-.266,.979),.011),
        ((-.496,-.265,.976),.005)]],hide,14,2,(0,0,1))
    tag("body")
