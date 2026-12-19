"""Elara, keeper of the North Observatory.
Studio portrait and articulated rest model. Axes are Blender metres, -Y front.
Her own sculpt uses eye-relative millimetres for the facial landmarks.
"""
import bpy,math,random
from math import sqrt,sin,cos,exp,hypot,pi,tau
from mathutils import Vector as V, Matrix
from regent import gem,tube,finish,mesh,circle,grid
from couture import axis,loft,lathe
from face import spline,spot,smooth,sheet as patch,cap,tint,tube as stroke,material

Z=1.693
JOINTS={
    'body':(0,0,.933),'head':(0,.013,1.573),
    'rightUpper':(-.174,.004,1.437),'rightFore':(-.257,-.018,1.163),
    'rightHand':(-.318,-.201,1.300),'staff':(-.343,-.252,1.353),
    'leftUpper':(.174,.004,1.437),'leftFore':(.264,-.023,1.157),
    'leftHand':(.324,-.228,1.273),'orb':(.347,-.314,1.436),
    'tip':(-.401,-.257,1.693),
    'leftShin':(.104,.005,.512),'leftBoot':(.119,-.018,.101),
    'rightShin':(-.101,-.015,.511),'rightBoot':(-.121,-.066,.101)}

def tag(piece):
    # Avoid dependence on the scene collection's ordering or the 3D cursor.
    for ob in bpy.context.scene.objects:
        if ob.as_pointer() in originals:continue
        originals.add(ob.as_pointer())
        if ob.type=='MESH':
            attr=ob.data.color_attributes.get('VeilTint')
            if attr:
                attr.name='Pigment'
                for m in ob.data.materials:
                    for n in m.node_tree.nodes:
                        if n.type=='VERTEX_COLOR':n.layer_name='Pigment'
        if ob.type=='MESH' and not ob.data.color_attributes and ob.data.materials:
            mat=ob.data.materials[0]
            if mat in (blue,ink,lining):
                # Core game export samples vertex colours, not Blender nodes.
                # Dye fluctuations supply distant contrast without geometry.
                base=V(mat.diffuse_color[:3]);cols=[]
                for v in ob.data.vertices:
                    x,y,z=v.co
                    ripple=sin(33*x+27*z+sin(22*y))*cos(26*y+14*z)
                    ripple+=.63*cos(62*x+25*y+5*math.sin(9*z))
                    fleck=sin(241*x-167*z)*cos(259*y-75*x+151*z)
                    cols.append(base*(1.09+.202*ripple+.11*fleck))
                tint(ob,cols)
                ob.data.color_attributes['VeilTint'].name='Pigment'
        ob['piece']=piece
        ob.name='Elara '+ob.name.removeprefix('Dress ').removeprefix('Veil ')

def portrait():
    # This arc follows the cheek, temple and back of the skull. The mandible
    # rises independently toward the ear, so the throat continues into the
    # hollow under the chin without a seam.
    outline=[
        (-269,82,58,80,.97),(-236,68,51,69,.95),(-201,49,41,57,1.01),
        (-160,39,37,49,1.03),(-123,38,39,49,1.07),(-114,37,54,50,1.55),
        (-108,40,75,52,2.5),(-102,45,89.5,54,2.8),(-97,48,93.4,56,2.38),
        (-92,50,94.1,59,2.04),(-83,54.1,91,63,1.65),(-75,56.2,90.1,67,1.42),
        (-65,58.1,92,73,1.21),(-55,60.4,90,76,1.04),(-42,64.6,88.5,81,.908),
        (-26,69.8,85,86,.77),(-17,72.35,83,87,.756),(-9,72.8,81,89,.72),
        (0,72.3,80,90,.71),(14,73,80.2,92,.72),(33,74.25,80.4,92,.846),
        (52,74,77,90,.93),(70,70,70,85,1),(89,59,57,72,1),
        (105,44,38,54,1),(116,22,14,30,1),(119,0,-7.4,7.4,1)]
    # Narrow bridge, light supratip break and separate alar cartilages
    ridge=[(-49,0,7),(-43,4,7.4),(-41,10.4,7.68),(-37,22,9.3),
           (-33,26.62,10.26),(-28,24.1,10.27),(-20,18.45,9.25),(-9,12.55,8.77),
           (3,8.1,9.87),(14,4.42,11),(36,0,16)]
    eye_x=31.04
    def globe(e,z):
        return 71.3+15.2*sqrt(max(0,1-(e/20.2)**2-(z/17.55)**2))-.217*e
    def split(e):
        return -.31+.166*e-.45*spot(e+13,0,3.8,1)
    def lids(e,s):
        a=split(e)
        t=min(1,max(0,.5+e/34.8))
        b=sin(pi*t)**.783
        return a+b*(6.8-.105*e-.334*s),a-b*(5.4+.119*e-.12*s)
    def margin(e,z,s):
        hi,lo=lids(e,s)
        edge=max(z-hi,lo-z)
        return edge if abs(e)<17.4 else hypot(edge,abs(e)-17.4)
    def socket(d,e,z,s):
        f=(e/20.2)**2+(z/17.55)**2
        if f>=2.12:return d
        r=margin(e,z,s)
        outer=globe(e,z) if f<.68 else 71.3+15.2*(.56568-.88388*(f-.68))-.217*e
        upper=smooth(-2,2,z-split(e))
        fat=1.09+1.24*exp(-((r-1.53)/2.2)**2)-upper*1.66*exp(-((r-4.97)/1.24)**2)
        envelope=outer+fat
        surface=.5*(d+envelope+sqrt((d-envelope)**2+25))
        blend=smooth(-1.45,.55,r)
        return d+smooth(2.12,1.29,f)*((outer-2.95)*(1-blend)+surface*blend-d)
    def lipline(x):
        return -64.11-.56*cos(x*.324)*exp(-(x/12.58)**2)+1.72*(x/24)**2+.025*x
    def relief(x,z):
        a=abs(x);e=a-eye_x
        # Brow shelf, orbicularis and high, tapered cheeks
        d=9.46*spot(e,z-16-.172*e,23.4,11)
        d-=3.8*spot(e,z-.16*e,25,10)
        d-=2.56*spot(e-26,z-8,13.2,22)
        d-=.84*spot(e+3,z+10-.176*e,18.7,2.85)
        d+=5.4*spot(e-8,z+19-.256*e,24,17.3)
        d+=4.68*spot(e,z+25-.178*e,21.3,20.6)
        d-=2.74*spot(e-9,z+46-.431*e,16.8,19.2)
        d+=2.48*spot(e+8,z+39-.16*e,14.2,18.2)
        d+=1.43*spot(x+33,z+28,15.13,11.8)
        d-=.57*spot(x-28,z+62,3.26,4.1)
        d+=1.63*spot(a-41,z+64,16.1,19.3)
        if -49<z<36:
            h,w=spline(ridge,z)
            d+=h*exp(-(a/w)**2)
            d-=1.89*spot(a-9.32,z+31,2.27,5.75)
            d+=7.37*spot(a-12.1,z+35.56,5.12,4.64)
            d+=1.58*spot(a-8,z+32,7,7.92)
            d-=3.68*spot(a-9.27,z+39.32-.29*(a-9.3),3.48,1.76)
            d-=2.22*spot(a-17.6,z+34.4,2.77,5.78)
        # Lip peaks, philtrum, modiolus, mental groove
        d+=1.26*spot(x,z+53,11.2,10)
        d+=1.08*spot(a-3.56+.13*(z+43),z+51.7,2.13,7.24)
        d-=.83*spot(x,z+51,3.2,6)
        d-=.99*spot(a-17+.32*(z+42),z+48,5.77,11.38)
        y=z-lipline(x)
        d+=2.47*spot(x,z+62,21.8,13.6)
        d+=5.29*spot(x,y-3.34,18.4,4.11)+5.7*spot(x,y+4.2,16.1,5.1)
        d+=.64*spot(a-5.7,y-4.6,3.17,2.97)
        d-=3.71*spot(x,y,19.7,1.27)
        d-=2.43*spot(a-23.4,y+.3,4,3.45)
        d-=2.11*spot(x,z+77,15.5,5.75)
        d+=3.04*spot(x,z+92,15.6,11.8)
        if z<-114:
            d+=1.37*spot(x,z+159,12,18)
            d+=3.47*spot(a-21-.29*(z+151),z+164,9.6,51)*smooth(-114,-138,z)
        return d
    def face(x,z):
        w,f,b,n=spline(outline,z)
        u=sqrt(max(0,1-(x/max(w,.001))**2))
        return socket(.5*((f+b)*u**n+f-b)+relief(x,z)*smooth(0,.62,u),abs(x)-eye_x,z,1 if x>0 else -1)
    def blush(x,d,z):
        snow=V((.487,.235,.154))
        if d<9:return snow
        s=1 if x>=0 else -1
        a=abs(x);e=a-eye_x
        high,low=lids(e,s)
        skin=snow.lerp(V((.518,.141,.1)),.54*spot(e-9,z+21,19.6,13.2)+.47*spot(x,z+35,16,8.55))
        skin*=1+.051*spot(x,z-32,31,18)
        skin*=1-.132*spot(a-14,z+9,5.3,16)
        skin*=1-.14*spot(a-18,z+34,4.26,6.19)
        skin*=1-.26*spot(x,z+42,12,3.04)
        skin*=1-.91*spot(a-9.51,z+39.08-.319*(a-9.32),4.53,1.86)
        skin*=1-.136*spot(e+2,z+11-.186*e,15,1.84)
        skin*=1-.16*spot(e+1,z-high-4.68,16,1.28)
        skin*=1-.109*spot(e-13,z-1.1,6.33,3.5)
        skin*=1-.17*spot(x,z+77,16.53,4.11)
        skin=skin.lerp(V((.113,.033,.043)),.69*spot(e,z-6-.183*e,22.8,8.12))
        skin*=1-.57*spot(e,margin(e,z,s),20.5,1.24)
        # Fine dusting of freckles, strongest across the nose and high cheek
        k=sin(x*1.41+z*.72+cos(x*.31))*cos(z*1.91+sin(x*1.476))
        skin*=1-.224*spot(e+12,z+20,27,10.76)*smooth(.638,1,k)
        skin*=1-.237*spot(x+34,z+26,.77,.71)
        skin*=1-.196*spot(x-28.75,z+34,.59,.64)
        y=z-lipline(x);wing=max(0,1-(a/23.75)**1.67)
        lip=smooth(1.13,-.94,max(y-(6.36+1.6*spot(a-5.1,0,3.6,1))*wing,-y-7.53*wing))*smooth(24.5,19,a)
        tone=V((.296,.063,.059))*(.83+.36*smooth(.31,-4,y))
        tone+=V((.135,.078,.062))*spot(x,y+4.62,11.26,1.19)
        skin=skin.lerp(tone,lip)
        skin*=1-.88*spot(x,y,21.63,.99)-.36*spot(a-21,y,4.32,1.37)
        return snow.lerp(skin,smooth(9,53,d))
    def epidermis():
        mat=material('Porcelain',(.487,.235,.154),.448)
        t=mat.node_tree;n=t.nodes;p=n['Principled BSDF']
        attr=n.new('ShaderNodeVertexColor');attr.layer_name='VeilTint'
        t.links.new(attr.outputs[0],p.inputs['Base Color'])
        for key,value in (('Subsurface Weight',.137),('Subsurface Scale',.00251),
                          ('Sheen Weight',.067),('Specular IOR Level',.283)):
            p.inputs[key].default_value=value
        no=n.new('ShaderNodeTexNoise');no.inputs['Scale'].default_value=1442
        t.links.new(n.new('ShaderNodeTexCoord').outputs['Object'],no.inputs['Vector'])
        b=n.new('ShaderNodeBump');b.inputs['Strength'].default_value=.27;b.inputs['Distance'].default_value=.000036
        t.links.new(no.outputs['Fac'],b.inputs['Height']);t.links.new(b.outputs[0],p.inputs['Normal'])
        return mat
    mat=epidermis()
    zs=[-269+j*2.5 for j in range(57)]+[-127+i*.64 for i in range(262)]+[41+j*1.4 for j in range(56)]+[118.82]
    def head(u,v):
        z=zs[round(v*(len(zs)-1))]
        w,f,b,n=spline(outline,z)
        t=tau*u-.36*sin(tau*u)
        x=w*sin(t)
        d=face(x,z) if cos(t)>0 else .5*((f+b)*cos(t)+f-b)
        z+=30.4*smooth(-.12,1.34,1-cos(t))*smooth(-30,-107,z)*smooth(-218,-129,z)
        return x,d,z
    skin=patch('Aurora',head,396,len(zs)-1,mat,wrap=True)
    import numpy as np
    vs=skin.data.vertices
    a=np.empty(len(vs)*3,dtype=np.float32);vs.foreach_get('co',a)
    p=a.reshape((-1,396,3));q=p.copy()
    for i in range(40):
        r=np.roll(q,1,axis=1)+np.roll(q,-1,axis=1)
        q[1:-1]=q[1:-1]*.24+.19*(q[:-2]+q[2:]+r[1:-1])
    w=np.clip((1.735-p[:,:,2])/.026,0,1)*np.clip((p[:,:,2]-1.493)/.074,0,1)
    w*=1-.94*np.clip((.044-np.abs(p[:,:,0]))/.021,0,1)*np.clip((p[:,:,2]-1.693)/.019,0,1)
    p+=(q-p)*w[:,:,None]
    vs.foreach_set('co',a);skin.data.update()
    tint(skin,[blush(v.co.x*1000,-v.co.y*1000,v.co.z*1000-1785)for v in vs])
    # Wet sclera, bright blue limbal rings and fine radial iris striations.
    wet=material('Rain',(.83,.79,.72),.105)
    bs=wet.node_tree.nodes['Principled BSDF']
    attr=wet.node_tree.nodes.new('ShaderNodeVertexColor');attr.layer_name='VeilTint'
    wet.node_tree.links.new(attr.outputs[0],bs.inputs['Base Color'])
    bs.inputs['Specular IOR Level'].default_value=.32
    bs.inputs['Coat Weight'].default_value=.2
    bs.inputs['Coat Roughness'].default_value=.09
    velvet=material('Sable',(.009,.004,.01),.59)
    sepia=material('Hazel',(.071,.029,.022),.49)
    rose=material('Roseline',(.321,.082,.064),.23)
    for s in (-1,1):
        def sclera(a,r):
            e=20.2*r*cos(a);z=17.55*r*sin(a)
            c=V((.514,.466,.447)).lerp(V((.41,.166,.122)),smooth(9,18,abs(e)))
            c=c.lerp(V((.25,.061,.039)),smooth(11.67,16.41,-e))
            return (s*(eye_x+e),globe(e,z),z),c*(.31+.69*smooth(0,9,lids(e,s)[0]-z))
        cap('Cornea',s,sclera,.953,82,24,wet)
        def iris(a,r):
            e=-1.43+r*cos(a);z=.48+r*sin(a)
            t=smooth(3.77,6.31,r+.27*sin(16*a))
            c=V((.155,.349,.572)).lerp(V((.043,.039,.264)),t)
            k=.104*sin(43*a-.31*r)+.146*cos(87*a+1.45*r)+.048*sin(16*a)
            c*=(.91+k-.47*sin(a))*(.39+.61*smooth(.41,5.89,lids(e,s)[0]-z))
            c=c.lerp(V((.016,.008,.041)),smooth(6.58,7.49,r))
            c=c.lerp(V((.004,.001,.008)),smooth(4.13,3.7,r))
            return (s*(eye_x+e),globe(e,z)+.26+.51*(1-(r/7.9)**2),z),c
        cap('Horizon',s,iris,7.69,132,21,wet)
        def lash(u):
            e=(2*u-1)*17.37
            z=lids(e,s)[0]+.28
            return (s*(eye_x+e),globe(e,z)+1.37,z),.12+1.06*sin(u*pi)**.76,.19+.83*sin(pi*u)
        stroke('Eyeliner',lash,47,9,velvet)
        def liner(u):
            e=(2*u-1)*17.37
            z=lids(e,s)[1]-.21
            return (s*(eye_x+e),globe(e,z)+1.01,z),.12+.38*sin(u*pi),.13+.37*sin(pi*u)
        stroke('Mauve',liner,46,8,rose)
        for i in range(37):
            u=.123+.862*i/37
            pt,_,_=lash(u)
            def fiber(t):
                h=(1.48+u*1.32)*(2.52+.41*cos(i*1.25))
                return (pt[0]+s*h*t*(u-.14),pt[1]+.99*h*t,pt[2]+h*(t*t-.171*t)),.027+.319*(1-t),.014+.27*(1-t)
            stroke('Lash',fiber,6,4,velvet)
        def brow(t):
            x=11.4+43.4*t
            z=14.7+6.2*sin(pi*t*.94)-2.8*t*t-s*(1.08+.66*t)
            return x,z,.046+3.47*(1-t)**.57*smooth(0,.17,t)
        def shape(t,u):
            x,z,h=brow(t);z+=h*(u*2-1)
            return s*x,face(x,z)+.14+.92*sin(pi*u),z
        patch('Eyebrow',shape,38,9,sepia,s<0)
        for i in range(32):
            def strand(t):
                u=i*.91/32+.088*t
                x,z,h=brow(u);z+=h*(1.82*t-1+.39*sin(i*8.2))
                return (s*x,face(x,z)+.77+.21*sin(t*pi),z),.054+.23*sin(t*pi),.08+.19*sin(t*pi)
            stroke('Brow fibre',strand,5,4,sepia)
        def ear(a,t):
            u,v=t*cos(a),t*sin(a)
            point=exp(-((a-.846)/.337)**2)*t**4
            x=76.1+17.6*u+3.7*v+20.7*point
            z=-14.6+26.9*v+9.6*point
            edge=exp(-((t-.821)/.153)**2)*smooth(-.9,-.56,v)
            bowl=spot(u+.15,v+.15,.37,.46)
            rib=spot(u-.31,v,.106,.51)+spot(u-.18,v-.27,.21,.12)+spot(u+.09,v-.46,.36,.09)
            y=-.489*(x-75)+6.8*sqrt(max(0,1-t*t))+5.6*edge-7.2*bowl+3.8*rib+2.1*spot(u,v+.72,.41,.19)
            return (s*x,y,z),V((.532,.205,.132))*(.97+.104*edge-.51*bowl+.18*rib)
        def back(a,t):
            (x,y,z),rgb=ear(a,t)
            return (x,-.489*(abs(x)-75)-7*sqrt(max(0,1-t*t))+(y+.489*(abs(x)-75))*t**13,z),rgb*.88
        cap('Pointed helix',s,ear,1,104,32,mat)
        cap('Auricle',-s,back,1,104,18,mat)
    # A narrow physical parting remains between the lips at gameplay distance.
    def mouth(t):
        x=40.68*t-20.34;z=lipline(x)
        return (x,face(x,z)+.32,z),.067+.393*sin(t*pi),.27+.43*sin(t*pi)
    stroke('Smile',mouth,47,6,material('Mauve',(.083,.01,.011),.51))
    for ob in bpy.context.scene.objects:
        if ob.as_pointer() not in originals and 'piece' not in ob:
            ob.data.transform(Matrix.Translation((0,0,Z-1.785)))
    tag('head')
def coiffure():
    """The hair follows the same long tidal curves as the train. A soft
    helicoid section avoids the silhouette of tubes or flat ribbon cards."""
    ivory=finish('Moonstone',(.597,.492,.427),.367,.15)
    nodes=ivory.node_tree.nodes
    silk=nodes['Principled BSDF']
    silk.inputs['Sheen Weight'].default_value=.28
    silk.inputs['Anisotropic'].default_value=.39
    col=nodes.new('ShaderNodeVertexColor');col.layer_name='Pigment'
    ivory.node_tree.links.new(col.outputs['Color'],silk.inputs['Base Color'])
    low=finish('Silver ash',(.213,.154,.141),.356,.19)
    fine=finish('Pearl filaments',(.74,.675,.595),.328,.124)
    rng=random.Random(1684)
    lathe('Hair part',[(0,.014,Z-.038,.065,.054),(0,.018,Z+.021,.077,.071),
                       (0,.011,Z+.085,.092,.103),(0,.011,Z+.103,.066,.067),(0,.011,Z+.115,.02,.021)],low,36,2)
    def lock(pts,tone,phase,twist=2.3,facets=23,dense=7):
        frames=[]
        guides=[V(p)for p in pts]
        for i in range(len(guides)-1):
            a,b,c,d=[guides[k]for k in (max(0,i-1),i,i+1,min(i+2,len(guides)-1))]
            for j in range(dense):
                t=j/dense
                frames.append(b+(c-b)*t*t*(3-2*t)+.5*t*(1-t)*((1-t)*(c-a)-t*(d-b)))
        frames.append(guides[-1])
        vs=[];cols=[];qs=[];rail=[]
        n=len(frames);u=V((0,-1,0))
        for j,f in enumerate(frames):
            t=j/(n-1);w=max(.15,f.w)
            tangent=(frames[min(n-1,j+1)]-frames[max(0,j-1)]).to_3d().normalized()
            u-=tangent*u.dot(tangent)
            if u.length<.01:u=tangent.orthogonal()
            u.normalize()
            v=tangent.cross(u)
            curl=twist*t+phase+.32*sin(t*17+phase)
            broad=v*cos(curl)+u*sin(curl);shallow=tangent.cross(broad)
            p=f.to_3d()+V((0,0,Z*1000))
            for k in range(facets):
                a=tau*k/facets
                a0=a+.137*cos(t*8+phase)
                groove=.62*cos(5*a+.41*sin(7*t+phase))+.35*sin(8*a+.31*sin(14*t+phase))
                sheen=.5+.5*cos(2*a+phase+1.38*t)
                w0=w*(1+.097*groove+.037*sin(3*a0))
                point=p+w0*(cos(a)*broad+(.48+.079*sin(5*t+phase))*sin(a)*shallow)
                c=V((.64,.592,.569)).lerp(V((.291,.211,.199)),.61*sheen+.1)*(tone*(.84+.34*groove+.23*t))
                vs.append(point*.001);cols.append(c)
                if k==3:rail.append((point*.001,w))
                if j:
                    x=j*facets+k;y=j*facets+(k+1)%facets
                    qs.append((x-facets,y-facets,y,x))
        ob=tint(mesh('Tide curl',vs,qs,ivory),cols)
        if len(pts)>=7 and rng.random()<.72:
            tube([(*p,max(.08,min(1,w/3)))for p,w in rail],.00048,fine,facets=1)
    for s in (-1,1):
        def flip(path):
            return [(s*x,y,z,w) for x,y,z,w in path]
        # A low, loosely parted sweep, tucked above each ear.
        for i in range(6):
            f=i/5
            lock(flip([(-12,-61,98,6),(13+f*7,-82,72+f*13,10+f*5),
                   (42+f*5,-71,43+f*14,10.7+f*4),(64+f*11,-54,27+f*9,11),
                   (74+f*13,-26,24+f*15,8.8),(78+f*8,12,23,10.3),
                   (84+f*3,41,-5,12),(85,49,-66,15),(100,64,-89,.27)]),
                   .79+rng.random()*.42,2.13*i+.81*s,.3+s*2.)
        # Fine framing tendrils down the cheek, away from eye and earrings
        for i in range(3):
            lock(flip([(-9,-73,91,4.1),(12,-88,62,8.5),(33,-81,42,9.4-i),
                  (53,-71,28,6.35-i),(61+i*5,-57,8+3*s,5.6),(60+i*4,-58,-11,4.4),
                  (55+i*4,-69,-26,4.8),(59+i*6,-70,-47-s*6,4.2-i),
                  (70+i*5,-62,-62-s*6,3.1),(67+i*7,-62,-89+s*3,1.85),
                  (52+i*11,-63,-102+i*5,.37)]),1.22,.45+i,.83+s*2.51,facets=18)
        # Cascading ringlets either side of the collar, then cresting out.
        for i in range(8):
            bias=rng.uniform(-5,4);h=i/7
            length=.76+rng.random()*.35
            def wave(j):
                t=j/13;a=i*2.3+.21*s+t*(13+7*h)
                f=t*t*(3-2*t)
                w=(11.2+6.3*rng.random())*(1-t**4)+.38
                x=57+8*h+(53+99*h)*f+(13+24*t)*sin(a)*f
                y=59+7*h+(17+16*t)*cos(a)*f
                z=57-length*346*t+13*sin(a+1.1)*f
                y+=f*(-137+181*h)
                x+=max(0,-y)*.11*f
                x-=.6*max(0,-y)*(1-f)
                if h<.51:y-=58*f
                return s*(x+bias),y,z,w
            lock([wave(j)for j in range(14)],.78+.42*rng.random(),1.32*i,2.48*s,facets=20,dense=5)
        # The longest strands flow free beyond the mantle.
        for i in range(10):
            k=i/9;p=i*1.77+s
            length=rng.uniform(.46,.648)
            def wave(j):
                t=j/16
                a=t*18+p
                out=(.23+.77*t)
                x=k*(69+87*t)+37*sin(a)*out
                y=67+119*t+cos(a)*28*out
                z=48-length*t*1000+17*sin(a+.7)*out
                w=(19+4*cos(a))*(1-t**5)+.41
                return s*x,y,z,w
            lock([wave(j)for j in range(17)],.58+.41*rng.random(),p,s*5.23,facets=18,dense=5)
    for o in bpy.context.scene.objects:
        if o.as_pointer() not in originals:o['hair']=True
    tag('head')

def atelier():
    """Silk constellations, cut stones and warm light-catching ormolu."""
    global ink,blue,lining,gold,bronze,silver,sapphire,skin,hide,welt,glow,pale,sole
    import numpy as np
    gold=finish('Sun gold',(.8,.412,.104),.265,.782)
    bronze=finish('Burnished ormolu',(.35,.135,.045),.342,.694)
    silver=finish('Pale gold',(.961,.693,.326),.248,.652)
    sapphire=finish('Cornflower',(.027,.095,.566),.181,.285,.166)
    glow=finish('Blue star',(.102,.433,1.),.179,.18,2.94)
    pale=finish('Polaris',(.489,.872,1),.236,.12,5.)
    skin=finish('Fawn',(.487,.235,.154),.453)
    skin.node_tree.nodes['Principled BSDF'].inputs['Subsurface Weight'].default_value=.08
    hide=finish('Plum calf',(.063,.028,.031),.417,.036)
    welt=finish('Oxblood',(.152,.067,.052),.38,.08)
    sole=finish('Heel',(.016,.007,.008),.53)
    # A repeat of interlocking orbits embellished with a radial starburst,
    # spots of starlight and dashed silk tacking, packed directly into the blend.
    n=896
    y,x=np.mgrid[:n,:n]/n
    tile=np.zeros_like(x)
    def thread(dist,w=.0024,c=.87):
        np.maximum(tile,c*np.exp(-(dist/w)**2),out=tile)
    for a,b in ((0,0),(.5,.5)):
        u=(x+.5+a)%1-.5;v=(y+.5+b)%1-.5
        r=np.hypot(u,v)
        thread(np.abs(u)+np.abs(v)-.5,.0029,.94)
        thread(np.abs(u)+np.abs(v)-.476,.002,.64)
        thread(np.maximum(abs(v)-.213,abs(u)-.25),.0017,.27)
        thread(r-.224,.0021,.36)
        thread(r-.119,.0022,.44)
        beam=abs(u*v)*np.exp(-r)
        thread(beam,.00038,np.clip((.153-r)*18,0,1))
        thread(np.abs(u*u-v*v),.00032,np.clip((.111-r)*18,0,.83))
        thread(r,.014,1)
        for i in (-1,1):
            thread(np.hypot(u,v+i*.25),.009,1)
            thread(np.hypot(u+i*.25,v),.009,.94)
            thread(np.hypot(u+i*.25,v)-.069,.0031,.85)
            thread(np.abs(u-i*.25)+np.abs(v)-.244,.0025,.69)
        for k in range(8):
            a0=tau*k/8
            thread(np.hypot(u-.119*cos(a0),v-.119*sin(a0)),.0065,1)
    # Scattered stars between the geometric motifs
    rnd=random.Random(71)
    for j in range(34):
        u=x-rnd.random();v=y-rnd.random()
        thread(np.hypot(u,v),rnd.uniform(.0014,.0062),.826)
    out=np.ones((n,n,4),dtype=np.float32)
    out[:,:,:3]=tile[:,:,None]
    atlas=bpy.data.images.new('Star chart',width=n,height=n)
    atlas.colorspace_settings.name='Non-Color'
    atlas.pixels.foreach_set(out.ravel());atlas.update();atlas.pack()
    def silk(name,c,w,scale,metal):
        m=finish(name,c,.397,metal)
        nt=m.node_tree;bs=nt.nodes['Principled BSDF']
        bs.inputs['Sheen Weight'].default_value=.241
        bs.inputs['Sheen Tint'].default_value=(.174,.223,.54,1)
        def node(t,x,y):
            no=nt.nodes.new('ShaderNode'+t);no.location=(x,y);return no
        connect=nt.links.new
        p=node('TexCoord',-1270,210).outputs['Object']
        repeats=node('VectorMath',-1030,410);repeats.operation='SCALE'
        repeats.inputs['Scale'].default_value=scale
        connect(p,repeats.inputs[0])
        star=node('TexImage',-781,460);star.image=atlas;star.projection='BOX';star.projection_blend=.257
        connect(repeats.outputs[0],star.inputs['Vector'])
        yarn=node('TexNoise',-900,-325)
        yarn.inputs['Scale'].default_value=1216;yarn.inputs['Detail'].default_value=2.17
        connect(p,yarn.inputs['Vector'])
        wash=node('TexNoise',-910,-68)
        wash.inputs['Scale'].default_value=32.2;wash.inputs['Detail'].default_value=3.97
        connect(p,wash.inputs['Vector'])
        oil=node('MixRGB',-556,76)
        oil.inputs[1].default_value=(*[v*.19 for v in c],1)
        oil.inputs[2].default_value=(*[v*1.94 for v in c],1)
        connect(wash.outputs['Fac'],oil.inputs[0])
        colour=node('MixRGB',-275,279)
        colour.inputs[2].default_value=(w,.489*w,.146*w,1)
        connect(star.outputs[0],colour.inputs[0]);connect(oil.outputs[0],colour.inputs[1])
        connect(colour.outputs[0],bs.inputs['Base Color'])
        height=node('Bump',-515,-245)
        height.inputs['Strength'].default_value=.24;height.inputs['Distance'].default_value=.00043
        connect(yarn.outputs['Fac'],height.inputs['Height'])
        relief=node('Bump',-233,-227)
        relief.inputs['Strength'].default_value=.4;relief.inputs['Distance'].default_value=.00033
        connect(star.outputs[0],relief.inputs['Height']);connect(height.outputs[0],relief.inputs['Normal'])
        connect(relief.outputs[0],bs.inputs['Normal'])
        return m
    blue=silk('Astrarium',(.016,.017,.108),.42,9.16,.136)
    ink=silk('Night',(.009,.008,.048),.235,7.68,.132)
    lining=silk('Bluebell',(.032,.036,.151),.241,7.95,.21)

def line(fn,width,m,n=72,loop=False,name='Goldwork'):
    return tube([fn(i/n)for i in range(n if loop else n+1)],width,m,loop,name,1)

def chart(p,r,n=8,base=None,stone=None,flat=1.,spin=0):
    p=V(p);stars=[p+V((0,-.32*r,0)),p+V((0,.12*r,0))]
    q=[]
    for j in range(2*n):
        a=j*pi/n+spin
        length=(1 if j%4==0 else .703 if j%2==0 else .255)
        stars.append(p+V((sin(a)*r*length*flat,0,cos(a)*r*length)))
        u=2+j;v=2+(j+1)%(2*n)
        q.extend(((0,v,u),(1,u,v)))
    mesh('Pole star',stars,q,base or gold,False)
    gem(p+V((0,-r*.29,0)),(.213*r,.126*r,.222*r),stone or sapphire,True)

def bezel(p,r):
    p=V(p)
    gem(p,(r,r*.29,r),bronze)
    circle(p+(V((0,-.17,0))*r),r*.87,r*.081,silver)
    circle(p+(V((0,-.233,0))*r),r*.69,r*.035,gold)
    chart(p+V((0,-r*.28,0)),r*.91)
    for i in range(8):
        t=tau*(i+.5)/8
        gem(p+r*V((.76*sin(t),-.28,.76*cos(t))),(.061*r,)*3,silver,True)

def crystal(p,width,height,stone=False,loop=True):
    x,y,z=p
    pts=[V((x,y,z+height)),V((x,y,z-height))]
    q=[]
    for j in range(6):
        a=tau*j/6
        pts.append(V((x+width*cos(a),y+width*sin(a),z)))
        a=2+j;b=2+(j+1)%6
        q.extend(((0,a,b),(1,b,a)))
    mesh('Pendulum',pts,q,stone or sapphire,False)
    for i in (0,2,4):
        line(lambda t:pts[0].lerp(pts[i+2],2*t)if t<.5 else pts[i+2].lerp(pts[1],2*t-1),.00092,gold,2)
    if loop:circle((x,y,z+height+.0038),.004,.00116,gold)

def asterisms(field,sites,metal=None,reverse=False):
    """Shallow four-point relief on the cloth. Position by surface tangent
    rather than projecting from the front so the same motif follows folds."""
    p=[];tri=[]
    for u,v,r,spin in sites:
        center=field(u,v)
        aa=(field(u+.0002,v)-field(u-.0002,v)).normalized()
        bb=(field(u,v+.0002)-field(u,v-.0002)).normalized()
        n=aa.cross(bb).normalized()
        if reverse:n=-n
        bb=n.cross(aa)
        center+=.00067*n
        i=len(p);p.extend((center+.002*n,center-.00113*n))
        for j in range(8):
            a=j*pi/4+spin
            h=.216 if j%2 else (.79 if j%4==0 else 1)
            p.append(center+h*r*(aa*cos(a)+bb*sin(a)))
            x=i+2+j;y=i+2+(j+1)%8
            tri.extend(((i,x,y),(i+1,y,x)))
    mesh('Star embroidery',p,tri,metal or gold,False)

def sprinkle(field,count,seed,y0=.037,y1=.963,minrad=.0023,maxrad=.013):
    rng=random.Random(seed*319)
    group=[]
    for i in range(count):
        u,v=rng.uniform(.017,.983),rng.uniform(y0,y1)
        radius=minrad+(maxrad-minrad)*rng.random()**1.3
        group.append((u,v,radius,rng.uniform(-.22,.22)))
    asterisms(field,group)

def hat():
    """A bell-shaped, folded crown pulled sideways by its pendulum.
    The brim dips behind the ears and turns up above the eyebrow."""
    start=set(bpy.context.scene.objects)
    def rim(u,t):
        a=tau*u
        r=.096+t*(.166+.016*cos(3*a)+.011*sin(2*a))
        # The felt is supported only at the band. The back edge sinks
        # lower than the front and the weighted left side trails the rest.
        fall=.045-.021*cos(a)-.018*sin(a)-.009*cos(3*a+.12)
        return V((r*sin(a),.009-.891*r*cos(a),
                  1.756+.012*cos(a)-fall*t**1.8+.009*sin(2*a+.5)*t*t-.010*sin(t*pi)))
    # First axis is radial so normals face upward.
    grid('Swept planetarium brim',lambda t,u:rim(u,t),17,122,blue,.005)
    sprinkle(lambda t,u:rim(u,t),59,2)
    sprinkle(lambda u,t:rim(u,t)-V((0,0,.0055)),39,17,.16,.83)
    line(lambda u:rim(u,.958)-V((0,0,.0057)),.00158,silver,137,True)
    line(lambda u:rim(u,1),.00376,gold,145,True)
    line(lambda u:rim(u,.97)+V((0,0,.0009)),.00116,silver,145,True)
    line(lambda u:rim(u,.913)+V((0,0,.0014)),.00121,gold,145,True)
    for i in range(30):
        p=rim((i+.5)/30,.941)
        gem(p+V((0,0,.001)),(.0029,.0029,.0028),silver if i%3 else sapphire,True)
    for ob in set(bpy.context.scene.objects)-start:ob['felt']='brim'
    start=set(bpy.context.scene.objects)
    # Fold the crown back on itself and let the unsupported tip fall.
    # The crease bears on the wider part of the cone, like gathered felt.
    spine=[(-.002,.009,1.742,.113),(-.002,.009,1.785,.114),
           (-.012,.013,1.833,.105),(-.021,.016,1.880,.092),
           (-.041,.022,1.917,.077),(-.077,.023,1.936,.064),
           (-.125,.018,1.927,.049),(-.168,.010,1.902,.040),
           (-.190,-.001,1.864,.031),(-.207,-.014,1.832,.019),
           (-.213,-.021,1.798,.0034)]
    def sample(v):
        f=v*(len(spine)-1);i=min(int(f),len(spine)-2);t=f-i
        a,b,c,d=[V(spine[j])for j in(max(i-1,0),i,i+1,min(len(spine)-1,i+2))]
        return b+(c-b)*t*t*(3-2*t)+.5*t*(1-t)*((1-t)*(c-a)-t*(d-b))
    def cap(u,v):
        p=sample(v)
        tangent=(sample(min(1,v+.0001))-sample(max(0,v-.0001))).to_3d().normalized()
        a=u*tau
        x=V((0,1,0)).cross(tangent).normalized()
        y=tangent.cross(x)
        off=v*39+1.61*sin(a+.7)+.96*sin(2*a-.47)
        fold=exp(-((v-.29+.041*cos(a+.21))/.034)**2)
        crushed=.044*sin(off)+.023*sin(off*1.94)+.032*cos(5*a-v*6)-.124*fold
        w=p.w*(1+crushed*smooth(.083,.215,v))
        return p.to_3d()+w*(x*sin(a)-y*cos(a))+.005*max(0,1-v*6)*V((0,0,cos(a)))
    grid('Gazing cap',cap,88,123,blue,0)
    # Stitches with real relief so the constellation remains legible even
    # on the lightweight game model.
    sprinkle(cap,76,3,.196,.79,.002,.0118)
    for i in range(8):
        line(lambda t:cap((i+.77*t)/8,.196+.58*t)+.0011*V((sin((i+.77*t)*tau/8),-cos((i+.77*t)*tau/8),0)),.00054,gold,78)
    for i in range(18):
        u=(i*.61803)%1;v=.22+.62*(i/18)
        gem(cap(u,v),(.00191,)*3,silver,True)
    for ob in set(bpy.context.scene.objects)-start:ob['felt']='crown'
    # Double band of gilded plaits catches the light from either side.
    def band(t,v):
        a=t*tau
        r=.124+.0013*v
        return V((r*sin(a)-.003-.012*v,.009-r*cos(a),1.778+.024*v+.014*cos(a)+.01*sin(a)))
    grid('Circlet',band,114,5,hide,.003)
    for v,w,m in ((0,.0028,gold),(.113,.00096,silver),(.907,.00103,silver),(1,.00272,gold)):
        line(lambda t:band(t,v),w,m,128,True)
    for i in (-1,1):
        line(lambda t:band(t,.49+i*.314*sin(tau*24*t))+V((sin(t*tau),-cos(t*tau),0))*.0017,.00133,gold,368,True)
    p=band(.033,.52)+V((.001,-.011,.004))
    chart(p,.046,8,silver,sapphire,.882,.065)
    circle(p+V((0,-.007,0)),.028,.0017,gold)
    gem(p+V((0,-.013,0)),(.013,.0069,.0148),sapphire,True)
    circle(p+V((0,-.013,0)),.013,.00131,gold)
    end=V(spine[-1][:3])
    start=set(bpy.context.scene.objects)
    gem(end,(.006,)*3,gold)
    circle(end+V((0,0,-.005)),.0049,.00148,gold,pi*.5)
    crystal(end+V((0,0,-.034)),.011,.021)
    for ob in set(bpy.context.scene.objects)-start:ob['felt']='pendant'
    for s in (-1,1):
        p=V((s*.079,-.014,Z-.032))
        gem(p,(.005,.008,.005),gold)
        line(lambda t:p+V((s*.011*t,-.026*t,-.033*t)),.00141,gold,2)
        chart(p+V((s*.011,-.026,-.031)),.021,6,silver,sapphire,.717)
        crystal(p+V((s*.011,-.026,-.064)),.0048,.01)
    tag('head')

def gown():
    torso=[
        (.851,.162,.125,.009),(.937,.172,.122,.009),
        (1.015,.153,.11,.006),(1.092,.124,.099,.0),
        (1.142,.117,.092,-.002),(1.187,.122,.094,-.003),
        (1.245,.136,.102,-.003),(1.291,.15,.116,-.003),
        (1.341,.159,.114,-.002),(1.397,.172,.105,.001),
        (1.428,.182,.097,.001),(1.456,.17,.09,.004),
        (1.477,.142,.082,.007),(1.501,.104,.065,.009),
        (1.52,.075,.051,.011)]
    def plane(a,z,w=0):
        r,d,b=spline(torso,z)
        x=r*sin(a)
        # Two soft dart volumes and the tension across the central cloth.
        # The bridge spans both centres, so there is no centreline crease.
        height=z-1.328
        falloff=.073+.014*smooth(-.012,.04,height)
        darts=spot(x-.071,height,.053,falloff)+spot(x+.071,height,.053,falloff)
        bridge=spot(x,height,.055,.069)
        soft=(.061*darts+.017*bridge)*smooth(.35,.821,cos(a))
        return V(((r+w)*sin(a),b-(d+w)*cos(a)-soft,z))
    # The underlayer shares the garment's surface until the neckline,
    # then continues smoothly up beneath the neck ribbon.
    def inner(a,z,w=0):
        p=plane(a,z,-.0087+w)
        r,d=spline(((1.411,.134,.087),(1.463,.084,.065),(1.492,.042,.046),
                    (1.515,.029,.032)),z)
        base=V(((r+w)*sin(a),.007-(d+w)*cos(a),z))
        return p.lerp(base,smooth(1.4,1.474,z))
    grid('Chest',lambda u,t:inner((u-.5)*tau,1.285+.231*t),96,37,skin,.0026)
    def open_at(z):
        return .53*smooth(1.311,1.493,z)
    def facing(u,t,rise=0):
        z=.898+.595*t
        cut=open_at(z)
        a=cut+u*(tau-2*cut)
        fill=.0033*sin(22*a-z*15)+.0025*cos(13*a+z*19)
        # The bias cut stays taut above the darts. Shorter pleats collect
        # below them and fan out where the jacket meets the side seam.
        angle=abs(a-pi)-pi
        grip=spot(angle+.84,z-1.258,.42,.048)
        fill=fill*(1-.61*spot(angle+.57,z-1.335,.63,.086))
        fill+=.0034*grip*sin(146*(z-1.283)-4.7*angle)
        return plane(a,z,.003+fill+rise)
    grid('Bodice',facing,152,92,blue,.0035)
    sprinkle(facing,44,155,.39,.831,.003,.009)
    for s in (-1,1):
        # Overlapping fronts pinned at the breast and crossed into the waist.
        def lap(u,v):
            z=1.098+.39*v
            a=open_at(z)+.047+max(0,1.345-z)*1.175*s+.277*u
            return plane(s*a,z,.01+.0057*sin(pi*u)+.0036*sin(13*v+4*u))
        grid('Crossed revere',lambda u,v:lap(u if s>0 else 1-u,v),13,56,ink,.003)
        for f,r in ((0,.00268),(.15,.00097),(.889,.00128),(1,.00263)):
            line(lambda v:lap(f,v),r,silver if r<.002 else gold)
        line(lambda v:lap(.5+.29*sin(v*tau*13),v)+V((0,-.00078,0)),.00091,gold,286)
        line(lambda t:plane(s*(.214+.32*t),1.164+.147*t,.0089),.00195,gold,34)
    # Fit the neck chain and brooch to the same surfaces as the gown.
    for s in (-1,1):
        def cord(t):
            z=1.371+.105*t
            # Equal frontal spacing toward the clasp despite the taper
            # from chest to throat.
            radius=inner(pi*.5,z,.0026).x
            return inner(s*math.asin(.0295*t/radius),z,.0026)
        line(cord,.00133,gold,39)
        for j in range(6):gem(cord(j/6),(.00236,)*3,silver)
    key=inner(0,1.369,.0112)
    line(lambda u:inner(0,1.371,.0026).lerp(key,u),.00126,gold,3)
    chart(key,.0158,6,gold,sapphire)
    clasp=plane(0,1.309,.023)
    chart(clasp,.038,8,silver,sapphire,.92,.09)
    circle(clasp+V((0,-.007,0)),.0215,.00165,gold)
    drop=plane(0,1.25,.022)
    line(lambda t:clasp.lerp(drop,t),.00141,gold,15)
    crystal(drop,.0078,.018)
    # A blue velvet ribbon covers the join between the two rigid rig sections.
    def choker(u,t):
        a=tau*u
        return (.054*sin(a)*(.954+.22*(1-t)),.007-.051*cos(a)*(.942+.143*(1-t)),1.483+.017*t-.004*cos(a))
    grid('Midnight ribbon',choker,77,9,ink,.0028)
    for v in (0.,1.):line(lambda u:choker(u,v),.00176,gold,77,True)
    chart((0,-.049,1.488),.0135,6,silver,sapphire)
    # Raised half mantle, opening around the shoulders in three folded arcs.
    for s in (-1,1):
        def cowl(u,t):
            a=pi*u
            x=s*((.069+.157*t)*sin(a)+.058*(1-u)**2)
            y=.009-(.084+.043*t)*cos(a)+.013*sin(5*a+2*t)*t
            z=1.529-.137*(1-u)**4-.043*cos(a)+.029*sin(pi*t)-.113*t
            z+=.078*t*(1-u)**2-.036*sin(3*a)*t
            return V((x,y,z))
        grid('Cowl',lambda u,v:cowl(u if s<0 else 1-u,v),79,26,blue,.004)
        for t in (.02,.106,.774,.913,.986):
            line(lambda u:cowl(u,t),.00261 if t in (.02,.986)else .00123,gold,92)
        line(lambda u:cowl(u,.839+.057*sin(tau*u*17)),.00123,silver,363)
    # Bell skirt and long windward tails. The open front makes both steps
    # legible. The different floor clearances keep the cloth out of the sole.
    def skirt(u,v,tier):
        k=1-v
        edge=(.065+.631*k*k if tier==0 else .421+.953*k) +.079*sin(5*k)*k
        a=edge+u*(tau-2*edge)
        z=1.112-.998*k
        front=smooth(-.42,.999,cos(a))
        z+=k**3*(.027+.22*front+.033*sin(4.2*a+4.1*k)+.021*sin(7*a+k))
        if tier:z+=k*(.183+.091*front+.055*cos(4*a))
        turn=sin(a*13+k*3.9+.55*sin(a*4-k))+.48*sin(a*23-2.96*k)
        drape=k*(.053+.064*k)+.033*sin(pi*k)
        r=.124+.047*smooth(0,.13,k)+drape+(.025*k+.005)*turn
        d=.094+.044*smooth(0,.14,k)+drape+.018*k*turn
        if tier:
            r+=.011+.013*k+abs(turn)*.005;d+=.012+.018*k
        a+=k*.214+sin(6*a+k*7)*.021*k
        return V((r*sin(a)-.059*k**3,.011+.112*k**2-d*cos(a),z))
    for tier,cloth in enumerate((ink,blue)):
        def silk(u,v):return skirt(u,v,tier)
        grid('Stellar train',silk,165,46,cloth,.003)
        sprinkle(silk,162 if tier else 92,53+tier,.075,.886,.0031,.0187)
        # Radial chart on the backswept panel, most often seen in play.
        if tier:
            def map_to_cloth(turn,f):
                u=.499+.092*f*cos(turn*tau)
                v=.629+.106*f*sin(turn*tau)
                return silk(u,v)+V((0,.0034,0))
            for r in (.511,.887,1.):
                line(lambda t:map_to_cloth(t,r),.00194 if r==1 else .00128,gold,139,True)
            sites=[]
            for i in range(8):
                a=i*tau/8
                sites.append((.499+.086*cos(a),.629+.097*sin(a),.01,.15*a))
                def ray(t):
                    f=.095+.748*t
                    return map_to_cloth(i/8.,f)
                line(ray,.00156,gold,21)
            sites.append((.499,.629,.027,0))
            asterisms(silk,sites,silver)
        for u in (0,.012,.986,1):
            line(lambda t:silk(u,t),.00344 if u in (0,1) else .00136,gold,68)
        for v,w in ((0,.0035),(.013,.00137),(.046,.00237),(.054,.001)):
            line(lambda u:silk(u,v),w,gold,213)
        for off in (-1,1):
            line(lambda u:silk(u,.03+.014*off*sin(tau*69*u)),.00124,gold,820)
        for u in (.147,.311,.508,.69,.853):
            line(lambda t:silk(u,t),.00179,gold,60)
    def belt(u,v):
        a=tau*u;z=1.082+.057*v+.026*sin(a)
        return plane(a,z,.0176+.0051*sin(pi*v))
    grid('Belt',belt,111,13,hide,.004)
    for v,m,r in ((0,bronze,.00351),(.116,welt,.0016),(.884,welt,.0016),(1,bronze,.00351)):
        line(lambda u:belt(u,v),r,m,117,True)
    for i in range(14):
        if i>0:gem(belt(i/14,.51),(.0031,.00411,.0031),gold)
    def buckle(u):
        a=tau*u
        return (.032*math.copysign(abs(sin(a))**.387,sin(a)),-.128,1.111+.029*math.copysign(abs(cos(a))**.387,cos(a)))
    line(buckle,.00521,gold,88,True)
    line(lambda t:(-.031+.032*t,-.132,1.111),.0021,silver,3)
    # Observatory satchel and engraved pocket watch, suspended from the belt.
    lathe('Chart pouch',[(-.146,-.094,.849,.041,.024),(-.145,-.108,.861,.058,.037),
                           (-.144,-.117,.948,.063,.04),(-.139,-.117,.987,.052,.032)],hide,24,1)
    def flap(u,t):
        return (-.201+.112*u,-.163+.011*4*(u-.5)**2+.009*t*t,.908+.025*abs(2*u-1)+.069*t)
    grid('Flap',flap,26,8,welt,.003)
    line(lambda u:flap(u,0),.00237,bronze)
    for k in (0,1):line(lambda t:flap(k,t),.00152,bronze,17)
    chart((-.143,-.165,.942),.024,8,gold)
    for side in (-1,1):
        x=.102*side
        def strap(t):return (x+.04*side*t,-.098-.023*t,1.138-.175*t)
        grid('Strap',lambda u,t:V(strap(t))+V((.025*(u-.5),-.002*sin(pi*u),0)),8,25,welt,.003)
        for k in (-1,1):line(lambda t:V(strap(t))+V((.00947*k,-.0038,0)),.00083,bronze,19)
        gem(V(strap(.17))+V((0,-.004,0)),(.0051,.0045,.0051),gold)
        circle(V(strap(.94))+V((0,-.007,0)),.013,.00268,gold)
    bezel((.157,-.129,.903),.054)
    for t in (0,.1,.24):
        line(lambda u:(.037+.098*u,-.171+.04*u,1.092-.121*u-.048*sin(pi*u)-t*.1),.00167,gold,43)
    crystal((.091,-.17,.98),.011,.044)
    tag('body')

def sleeves():
    # Local frames keep the spiral tacking continuous around the bend, and
    # separate upper/forearm pieces overlap beneath the full sleeve.
    for s,side in ((-1,'right'),(1,'left')):
        a,b,c=[V(JOINTS[side+suffix])for suffix in ('Upper','Fore','Hand')]
        def frame(p,q):
            tang=(q-p).normalized()
            x=V((1,0,0));x-=tang*tang.x;x.normalize()
            return x,tang.cross(x)
        x,y=frame(a,b)
        def upper(u,t):
            p=a.lerp(b,t*1.16-.109)
            f=tau*u
            w=.066+.021*exp(-((t-.221)/.171)**2)-.011*sin(t*pi)+.008*t**4
            w+=.0039*sin(11*f+6*t)+.0056*sin(22*t-1.2*sin(f))
            w*=.54+.46*smooth(0,.135,t)
            return p+w*(cos(f)*x+sin(f)*y)
        grid('Upper sleeve',upper,62,51,blue,.0029)
        sprinkle(upper,16,92,.43,.82,.0025,.0092)
        for v in (.357,.39,.431):
            line(lambda u:upper(u,v),.0021 if v!=.39 else .00122,gold,91,True)
        # A small overlapping capelet covers the shoulder seam. The clasp is
        # set into it rather than attached to the chest to follow arm rotation.
        def cap(u,t):
            theta=u*tau
            p=a.lerp(b,-.215+.594*t)
            h=(.077+.029*sin(.177+2.423*t)+.0037*sin(11*theta+6*t))*(.056+.944*smooth(-.108,.314,t)**.56)
            p.z+=.008*cos(theta)*s-.018*s*sin(pi*t)*cos(theta)
            return p+h*(cos(theta)*x+sin(theta)*y)
        grid('Pauldron',cap,93,17,ink,.003)
        for v in (.729,.837,.99):
            line(lambda u:cap(u,v),.00186 if v<.95 else .00323,gold,94,True)
        for k in (-1,1):
            line(lambda u:cap(u,.867+.114*k*sin(tau*19*u)),.00118,silver,243,True)
        bezel(cap(.25,.387)+V((0,-.0025,.006)),.034)
        tag(side+'Upper')
        x,y=frame(b,c)
        # Open bell cuff: top edge sits on the wrist and the long drop
        # passes under the forearm, opening onto a second blue lining.
        def cuff(u,t,rad=.0):
            p=b.lerp(c,-.153+1.045*t)
            f=tau*u
            pleat=sin(15*f+7*t)+.528*sin(9*f-3*t)
            r=.076+.0137*t-.016*sin(pi*t)+.00283*pleat+.0032*cos(25*t+2*cos(f))
            r*=.563+.437*smooth(0,.19,t)
            under=(.5-.5*sin(f))**3.25
            drop=t**2.36*under
            p+=V((.0138*s*drop,.082*drop,-.228*drop))
            return p+(r+rad)*(x*cos(f)+y*sin(f))
        gem(b,(.071,.067,.067),ink)
        gem(a,(.065,.069,.059),ink)
        grid('Star bell',cuff,94,39,blue,.0038)
        sprinkle(cuff,34,91,.208,.699,.0025,.0103)
        grid('Cuff lining',lambda u,t:cuff(1-u,.21+t*.779,-.0047),91,18,lining,0)
        for t in (.066,.693,.771,.938,.997):
            line(lambda u:cuff(u,t,.0016),.0022 if t<.96 else .0042,gold,116,True)
        for k in (-1,1):
            line(lambda u:cuff(u,.853+k*.067*sin(tau*u*17),.0011),.00137,silver,265,True)
        for i in range(12):
            gem(cuff(i/12,.857,.0028),(.0044,)*3,sapphire if i%3==0 else gold,True)
        axis('Sleeve lining',[(b,.053,.049),(b.lerp(c,.58),.048,.043),(b.lerp(c,.76),.041,.038),(b.lerp(c,.9),.034,.031)],lining,22,1)
        axis('Exposed wrist',[(b.lerp(c,.679),.037,.031),(c,.028,.024),(c.lerp(V(JOINTS['staff']) if s<0 else V((.337,-.294,1.303)),.47),.028,.023)],skin,25,2)
        for t,w in ((.721,.046),(.874,.037),(.955,.03)):
            line(lambda u:b.lerp(c,t)+w*(x*cos(tau*u)+y*sin(tau*u)),.00256,gold,41,True)
        tag(side+'Fore')

def fingers(path,r,nail=None,band=False):
    pts=[V(p)for p in path]
    # Rounded finger pads and narrower creases between the phalanges.
    joint=[(pts[0],r*1.17,r*1.14)]
    for i in range(1,len(pts)):
        a,b=pts[i-1:i+1]
        w=r*(1.056-.064*i)
        joint.extend(((a.lerp(b,.55),w*.926,w*.901),(b,w,w*.974)))
    tip=pts[-1];along=(tip-pts[-2]).normalized()
    joint.extend(((tip+along*r*.61,r*.67,r*.62),(tip+along*r*.848,r*.28,r*.25)))
    axis('Finger',joint,skin,12,1)
    if nail:
        normal=V(nail);normal-=along*normal.dot(along);normal.normalize()
        p=tip+normal*r*.779
        width=along.cross(normal).normalized()
        m=finish('Opal lacquer',(.374,.122,.112),.22,.03)
        loft('Rounded nail',[(p+along*dx*r,width*w*r,normal*h*r)for dx,w,h in [(-.96,.27,.08),(-.61,.595,.1),(.31,.58,.123),(.677,.47,.114)]],m,10,1)
    if band:
        a,b=pts[:2]
        x=(b-a).normalized();y=x.orthogonal().normalized();z=x.cross(y)
        line(lambda u:a.lerp(b,.709)+1.028*r*(y*cos(u*tau)+z*sin(u*tau)),.00149,gold,29,True)

def hands():
    grip=V(JOINTS['staff'])
    w=V(JOINTS['rightHand'])
    axis('Sword hand',[(w+V((.008,.008,-.009)),.019,.022),(w,.027,.024),
         ((-.345,-.227,1.329),.035,.023),((-.36,-.23,1.356),.034,.021),
         ((-.364,-.236,1.379),.026,.018),((-.361,-.242,1.392),.01,.009)],skin,24,2)
    for i in range(4):
        z=1.381-i*.0186
        x=grip.x-.167*(z-grip.z)
        p=[(x-.021,-.233,z),(x-.024,-.256,z+.002),(x-.011,-.273,z-.003),
           (x+.011-i*.0013,-.271,z-.007),(x+.019-i*.0018,-.257,z-.012)]
        fingers(p,.00964-.000324*i,(1,-.27,0),i==2)
    fingers([(-.337,-.219,1.338),(-.326,-.229,1.356),(-.318,-.247,1.362),
             (-.323,-.266,1.366),(-.339,-.278,1.373)],.0112,(.05,-1,.3))
    gem((-.346,-.282,1.341),(.0047,.0031,.0054),sapphire,True)
    tag('rightHand')
    w=V(JOINTS['leftHand'])
    axis('Offering hand',[(w+V((-.004,.009,-.005)),.027,.024),(w,.028,.024),
         ((.332,-.251,1.292),.036,.022),((.346,-.284,1.299),.043,.019),
         ((.347,-.313,1.3),.04,.017),((.347,-.324,1.301),.026,.012)],skin,27,2)
    for i in range(4):
        x=.32+.01847*i
        length=(.069,.078,.071,.056)[i];w=(i-1.5)*.0072
        z=1.302-.002*(i-1.5)**2
        path=[(x,-.302,z),(x+.25*w,-.32,z),
              (x+.63*w,-.316-length*.52,z+.006),
              (x+.92*w,-.315-length*.859,z+.021),
              (x+w,-.313-length,z+.04-i*.0021)]
        fingers(path,.0093-.00044*i,(0,-1,-.4),i==2)
    fingers([(.324,-.25,1.296),(.306,-.263,1.302),(.294,-.281,1.314),
             (.282,-.296,1.333),(.276,-.307,1.351)],.0107,(-1,0,.31))
    tag('leftHand')

def boots():
    for s,side in ((-1,'right'),(1,'left')):
        knee=V(JOINTS[side+'Shin']);ankle=V(JOINTS[side+'Boot'])
        hip=V((knee.x*.72,0,.894))
        axis('Breeches',[(hip+V((0,0,.083)),.073,.084),(hip,.086,.092),
              (hip.lerp(knee,.44),.078,.084),(hip.lerp(knee,.81),.058,.062),
              (knee,.051,.06),(knee+V((0,0,-.055)),.041,.05)],ink,25,1)
        tag('body')
        def station(t):return ankle.lerp(knee,t)
        shaft=[(station(t),w,d)for t,w,d in [(-.116,.048,.055),(.031,.049,.057),(.152,.041,.049),
                  (.33,.043,.054),(.37,.049,.056),(.53,.058,.062),(.73,.065,.071),
                  (.91,.06,.066),(1,.057,.064),(1.12,.06,.068)]]
        axis('Riding boot',shaft,hide,22,2)
        for t,r in ((.098,.053),(.18,.047),(.766,.068),(.989,.064),(1.04,.065)):
            line(lambda u:station(t)+V((r*cos(tau*u),r*1.09*sin(tau*u),.004*cos(tau*u))),.00368,bronze,39,True)
        # A stitched side panel, gold-edged vamp and laced boot top.
        def chevron(t):
            h=t*.736+.14
            p=station(h)
            r=.046+.021*smooth(.2,.69,h)
            return p+V((r*.65*s,-r*.879,0))
        line(chevron,.00236,bronze,46)
        for n in range(7):
            v=.416+.073*n
            gem(chevron(v),(.00379,)*3,gold)
        bezel(station(.845)+V((0,-.069,0)),.023)
        tag(side+'Shin')
        x,y,z=ankle
        lathe('Heel',[(x,y+.021,h,w,d)for h,w,d in [(0,.034,.046),(.009,.037,.047),(.043,.042,.051)]],sole,20,1)
        lathe('Foot',[(x,y+f,h,w,d)for f,h,w,d in [(-.065,.009,.046,.131),(-.069,.032,.054,.133),(-.07,.061,.054,.13),
             (-.047,.074,.051,.109),(-.018,.102,.044,.078),(0,.137,.041,.055)]],hide,31,2)
        line(lambda u:(x+.051*cos(tau*u),y-.069+.131*sin(tau*u),.027),.00321,bronze,62,True)
        line(lambda u:(x+.047*cos(tau*u),y-.061+.11*sin(tau*u),.073+.036*max(0,sin(tau*u))),.0027,bronze,54,True)
        chart((x,y-.151,.084),.0134,6,gold,sapphire)
        tag(side+'Boot')

def instruments():
    # Double spiral wand body, jewelled suspension and a sapphire focus.
    anchor=V(JOINTS['staff'])
    tangent=(V(JOINTS['tip'])-anchor).normalized()
    x=tangent.orthogonal().normalized();y=tangent.cross(x)
    def pole(t):return anchor+tangent*t
    axis('Gnomon',[(pole(t),w,w)for t,w in [(-.291,.0028),(-.277,.011),(-.24,.008),
          (-.115,.0125),(-.068,.014),(.065,.013),(.117,.0134),(.195,.011),(.216,.019),(.241,.014)]],bronze,19,1)
    for i in (0,1,2):
        def spiral(u):
            a=tau*(u*7.2+i/3)
            r=.012-.0037*smooth(.25,0,u)+.0026*smooth(.59,.75,u)
            return pole(-.253+.465*u)+r*(x*sin(a)+y*cos(a))
        line(spiral,.00281,gold,131)
    for t,r in ((-.259,.009),(-.106,.013),(-.084,.014),(.062,.015),(.099,.015),(.198,.016),(.228,.018)):
        line(lambda u:pole(t)+r*(x*cos(u*tau)+y*sin(u*tau)),.00347,silver,33,True)
    # Six opposing prongs cradle the base of the sapphire. The mount
    # flares to its equator, so it reads as centred even in silhouette.
    for i in range(6):
        def fork(t):
            a=i*pi/3+.19*(1-t)
            return pole(.182+t*.104)+(.012+.025*t+.002*sin(pi*t))*(x*cos(a)+y*sin(a))
        axis('Finial',[(fork(t),w,w)for t,w in ((0,.003),(.4,.0075),(.8,.0047),(1,.0003))],gold,13,1)
        gem(fork(.779),(.0041,)*3,sapphire,True)
    # Author the stone, filigree and highlight in a single shaft frame.
    # Both poles sit on the gnomon axis. Seat the lower pole in the socket.
    start=set(bpy.context.scene.objects)
    centre=pole(.286)
    reach=(V(JOINTS['tip'])-anchor).length-.286
    crystal(centre,.038,reach,sapphire,loop=False)
    chart(centre+V((.007,-.034,0)),.017,8,glow,pale,.879,0)
    align=V((0,0,1)).rotation_difference(tangent).to_matrix().to_4x4()
    frame=Matrix.Translation(centre)@align@Matrix.Translation(-centre)
    bpy.context.view_layer.update()
    for ob in set(bpy.context.scene.objects)-start:
        ob.matrix_world=frame@ob.matrix_world
        if ob.name.startswith('Pendulum'):ob['focus']=True
    chart(pole(-.175)+V((0,-.014,0)),.033,6,silver,sapphire,.683,.15)
    tag('staff')
    p=V(JOINTS['orb'])
    # A working armillary sphere, with nested tilted great circles.
    def orbit(axis,tilt,r,w,markers):
        a=V(axis).normalized()
        x=a.orthogonal().normalized()
        y=a.cross(x).normalized()
        def ring(t,v=0):
            h=tau*t+tilt
            return p+r*(x*cos(h)+y*sin(h))+v*a
        grid('Ecliptic',lambda u,v:ring(u,(v-.5)*w),76,3,gold,.0032)
        for k in (-1,1):line(lambda u:ring(u,k*w*.53),.0018,silver,85,True)
        if markers:
            for i in range(24):
                gem(ring(i/24),(.0033,)*3,bronze if i%3 else sapphire,True)
    orbit((.14,.94,.192),0,.107,.014,True)
    orbit((.41,.215,.9),.41,.114,.015,False)
    orbit((.938,-.27,.179),-.12,.097,.01,False)
    orbit((-.39,.49,.61),.08,.086,.0074,False)
    for sign in (-1,1):
        gem(p+V((0,0,.107*sign)),(.011,.011,.012),gold)
    circle(p+V((0,0,.122)),.011,.00286,gold)
    orbmaterial=finish('Astral ocean',(.023,.142,.538),.164,.26,.36)
    nt=orbmaterial.node_tree
    mist=nt.nodes.new('ShaderNodeTexNoise');mist.inputs['Scale'].default_value=4.7
    mist.inputs['Detail'].default_value=4.77
    ramp=nt.nodes.new('ShaderNodeValToRGB');ramp.color_ramp.elements[0].color=(.003,.009,.064,1)
    ramp.color_ramp.elements[0].position=.3
    ramp.color_ramp.elements[1].color=(.417,.914,1,1);ramp.color_ramp.elements[1].position=.698
    ramp.color_ramp.elements.new(.514).color=(.038,.18,.675,1)
    nt.links.new(mist.outputs['Fac'],ramp.inputs[0])
    for pin in ('Base Color','Emission Color'):
        nt.links.new(ramp.outputs[0],nt.nodes['Principled BSDF'].inputs[pin])
    gem(p,(.053,)*3,orbmaterial)
    for i in range(42):
        a=tau*i*.61803
        z=1-(i+.5)/21
        d=sqrt(1-z*z)
        v=V((d*cos(a),d*sin(a),z))
        gem(p+v*(.051+.016*(i%5)/4),(.00131+.00178*(i%4)/3,)*3,pale if i%4==0 else glow,True)
    chart(p+V((0,-.052,0)),.046,8,glow,pale,.859,.224)
    tag('orb')

def build():
    global originals
    originals={o.as_pointer()for o in bpy.context.scene.objects}
    atelier()
    portrait()
    coiffure()
    hat()
    gown()
    sleeves()
    hands()
    instruments()
    boots()
