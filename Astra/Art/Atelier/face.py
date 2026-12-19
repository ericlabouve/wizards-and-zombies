"""A new Veilbinder. Head landmarks in millimetres from the eye line.
Blender coordinates: upright +Z, looks toward -Y, world metres.
"""
import bpy
from mathutils import Vector
from math import cos,sin,tau,pi,sqrt,exp,hypot
from bisect import bisect_right

# z, half width, frontal depth, occipital depth, frontal arc exponent
skull=[
 (-300,85,77,90,.94),(-243,75,65,78,.93),(-200,59,52,67,.96),(-159,52,44,59,.99),
 (-142,51,44,58,1),(-124,52,51,59,1.36),
 (-118,56,65,59,1.91),(-113,60,84,60,1.91),(-108,62.6,94,61,1.71),
 (-101,65,97,62,1.49),(-92,66.4,96,64,1.21),(-84,67.2,94.3,66,1.054),
 (-73,68,96,69,.997),(-63,69.4,97,73,.951),(-51,70.5,95,78,.91),
 (-38,72,93,84,.8),(-25,76.9,90,90,.782),(-12,78.5,87,94,.725),
 (0,79,85,96,.75),(20,80,83,97,.74),(45,80.5,82,97,.92),
 (65,78,78,93,.985),(85,71,69,84,1),(105,56.5,50,67,1),
 (115,42,34,50,1),(122,23,14,30,1),(125,0,-8,8,1)]
nose=[
 (-59,0,9),(-52,1,9),(-47,6.45,8.61),(-44,18.8,7.8),(-40,29.4,10.32),
 (-35,32.8,12.12),(-31,32.3,11.86),(-26,28.17,10.91),(-15,22.41,9.97),
 (-3,17.1,9.7),(6,12,8.8),(14,8.2,10.8),(28,3,16),(46,0,20)]

def spline(table,z):
    n=len(table)
    j=max(0,min(n-2,bisect_right(table,(z,1e4))-1))
    a,b,c,d=[table[k] for k in (max(j-1,0),j,j+1,min(n-1,j+2))]
    dx=c[0]-b[0]
    t=max(0,min(1,(z-b[0])/dx));q=t*t*(3-2*t)
    def blend(v,w,x,y):
        m0=(x-v)/(c[0]-a[0]) if (w-v)*(x-w)>0 else 0.
        m1=(y-w)/(d[0]-b[0]) if (x-w)*(y-x)>0 else 0.
        return w+(x-w)*q+dx*t*(1-t)*((1-t)*m0-t*m1)
    return [blend(*p)for p in zip(a[1:],b[1:],c[1:],d[1:])]

def smooth(a,b,x):
    t=max(0,min(1,(x-a)/(b-a)))
    return t*t*(3-2*t)
def spot(x,y,w,h):
    t=(x/w)**2+(y/h)**2
    return 0 if t>28 else exp(-t)

def seam(x):
    return -70.52-.57*cos(x*.36)*exp(-(x/12)**2)+1.31*(x/26)**2

def forms(x,z):
    # Sculpt the bony planes and then the soft tissues above them.
    side=abs(x)
    E=side-32.5
    d=13.8*spot(E,z-14.5-.114*E,23,11) # supraorbital ridge
    d-=4.2*spot(E,z-.077*E,22,11)
    d-=1.2*spot(E,z+10.3-.06*E,22,5.5)
    d+=5.1*spot(E-11,z+18-.19*E,27,18) # zygoma
    d+=3.93*spot(E,z+19-.21*E,26,16)
    d-=3.54*spot(E-12,z+46-.46*E,21,20)
    d-=4.*spot(side-61,z-5,16,25)
    d+=3.32*spot(side-52,z+79,15,15)
    # Malar volume, an asymmetric cheek lift and the masseter.
    d+=2.5*spot(E-9,z+24-.29*E,16,14)
    d-=1.6*spot(E-12,z+52-.53*E,15.4,19)
    d+=3.7*spot(side-48,z+72,16,23)
    d+=1.68*spot(x-31,z+46,15,14)
    d-=1.19*spot(x-30,z+66,3.75,5.79)
    d+=1.87*spot(x-12,z-15,7.54,9.37)
    d-=.97*spot(side-5.1,z-17,2.35,10.2)
    if z>=-59:
        h,w=spline(nose,z)
        d+=h*exp(-(side/w)**2)
        d+=13*spot(side-13.63,z+37.,5.56,6.21)
        d+=2.56*spot(side-10,z+34,8.21,9)
        d-=4.4*spot(side-10.59,z+42.23-.326*(side-10),4.74,2.46)
        d-=2.8*spot(side-19.55,z+38,2.25,5.76)
    d+=.48*spot(side-4.6-.135*(-z-47),z+57.9,3.54,9.6)
    d-=.57*spot(side,z+57,3.7,7.38)
    d-=1.58*spot(side-20+.4*(z+48),z+53,6.22,18)
    y=z-seam(side)-3.31*spot(x-23,z+70,14,10.6)+.83*spot(x+23,z+69,14.6,10.6)
    d+=2.8*spot(x,z+69,25,18)
    d+=4.47*spot(x,y-2.17,20.7,4.98)+5.7*spot(x,y+4.44,18.96,5.35)
    d-=2.52*spot(x,y,23.9,1.28)
    d-=3.17*spot(side-26.5,y+.37,4.36,3.8)
    d-=2.51*spot(x,z+84.5,18.23,5.8)
    d+=4.1*spot(x,z+100,24.4,14)
    d-=.78*spot(x,z+101,3.6,5.9)
    d-=2.4*spot(side-31,z+110,20,15)
    if z<-114:
        d+=4*spot(x,z+159,13,15)
        d+=7.1*spot(side-27-.38*(z+155),z+165,12.,65)*smooth(-114,-143,z)
    return d

def eyesurf(e,z):
    return 75.+14.85*sqrt(max(0,1-(e/20)**2-(z/16.8)**2))-.212*e

def corner(e):
    return -.12+.085*e-1.06*spot(e+14,0,4.,1)

def aperture(e,s=1):
    t=min(1.,max(0.,.5+.5*e/17.5))
    bulge=sin(pi*t)**.79
    a=corner(e)
    return a+bulge*(4.8-.092*e-.36*s),a-bulge*(5.32+.085*e-.17*s)

def orbit(e,z,s=1):
    top,base=aperture(e,s)
    rim=max(z-top,base-z)
    return top,base,rim if abs(e)<17.5 else hypot(rim,abs(e)-17.5)

def socket(d,e,z,s):
    if abs(e)>32 or abs(z)>27:return d
    r2=(e/20)**2+(z/16.8)**2
    if r2>=2.4:return d
    top,base,dist=orbit(e,z,s)
    bulge=eyesurf(e,z) if r2<.719 else 75+14.85*(.5301-.9432*(r2-.719))-.212*e
    inner=bulge-2.75
    topweight=smooth(-1,2,z-corner(e))
    cover=smooth(-1.5,.56,dist)
    rim=1.5+1.02*exp(-((dist-1.2)/2.3)**2)
    fold=-1.52*exp(-((dist-5.08)/1.54)**2)*topweight
    full=bulge+rim+fold
    softmax=.5*(d+full+sqrt((d-full)**2+24))
    weight=smooth(2.4,1.32,r2)
    return d*(1-weight)+weight*(inner*(1-cover)+softmax*cover)

def paint(x,d,z):
    side=abs(x);e=side-32.5
    rgb=Vector((.257,.125,.071))
    rest=rgb.copy()
    if d<6:return rgb
    top,base,dist=orbit(e,z,1 if x>=0 else -1)
    blush=spot(side-43,z+22,20,15)
    flush=spot(side,z+39,21,12)
    rgb+=Vector((.053,-.007,-.006))*(.79*blush+.83*flush)
    rgb+=Vector((.024,.013,.004))*spot(x,z-29,31,17)
    rgb*=1-.18*spot(e,z-1,23,10)
    rgb*=1-.22*spot(e,z-1,20,10)
    rgb*=1-.29*spot(e,z-4,24,12)-.09*spot(e,z+9,20,8)
    rgb*=1-.19*spot(e,z-top-5,18,1.6)
    rgb*=1-.41*spot(e,dist,19,1.4)
    rgb*=1-.20*spot(e,z-15,16,3)
    rgb*=1-.12*spot(side-9,z+15,5,11)
    rgb*=1-.21*spot(x,z+47,15,4)
    rgb*=1-.9*spot(side-10.56,z+42.17-.326*(side-10),5.15,2.03)
    rgb*=1-.145*spot(side-24-.42*(-z-51),z+55,4.,12)
    rgb*=1-.13*spot(x,z+85,18,5)
    # Cool bounce along the jaw, muted flush on the high cheek, subtle
    # variations across the nasal bridge, eyelids and outer canthus.
    rgb=rgb.lerp(Vector((.117,.084,.061)),.32*smooth(45,90,-z)*(1-.7*spot(x,z+70,31,13)))
    rgb*=1-.13*spot(side-13,z+12,5.4,11.6)
    rgb*=1-.16*spot(side-20,z+37,3.9,5.1)
    rgb*=1-.11*spot(x,z-9,4.6,5.1)
    rgb*=1-.12*spot(e,z+10.3-.17*e,14.8,1.76)
    rgb*=1+.043*sin(x*1.61+sin(z*2.7))*sin(x*2.3+z*1.91)
    rgb*=1-.086*spot(e-16,z-1-.25*(e-18),5.98,.82)
    rgb*=1-.12*spot(e-16,z+.19*(e-18)+.89,4.79,.73)
    rgb*=1-.094*spot(e-3,z+10.5-.41*(e-17),11.4,1.4)
    rgb*=1-.19*spot(x-29,z+67,3.51,5.78)
    rgb*=1-.20*spot(side-5.1,z-15.6,1.96,7.4)
    rgb*=1-.29*spot(x+48,z+22,.87,.82)
    rgb*=1-.12*spot(side-46,z+46-.42*e,17,16)
    y=z-seam(side)-3.31*spot(x-23,z+70,14,10.6)+.83*spot(x+23,z+69,14.6,10.6)
    fall=max(0,1-(side/27.28)**2)
    upper=(4.87+.91*spot(side-5,0,3.57,1))*fall
    lower=7.8*fall
    lip=smooth(.91,-1.1,max(y-upper,-y-lower))*smooth(27,19,side)
    if lip>0:
        lipcolor=Vector((.184,.068,.05))*(.73+.34*smooth(.6,-3.8,y))
        lipcolor+=Vector((.036,.016,.013))*spot(x,y+4.3,14,1.03)
        rgb=rgb.lerp(lipcolor,lip)
    rgb*=1-.93*spot(x,y,24,.94)-.37*spot(side-24,y,3.8,1.6)
    return rest.lerp(rgb,smooth(6,58,d))

def tint(ob,colors):
    attr=ob.data.color_attributes.new(name='VeilTint',domain='POINT',type='FLOAT_COLOR')
    import numpy as np
    rgba=np.ones((len(colors),4),dtype=np.float32)
    rgba[:,:3]=np.asarray(colors)
    attr.data.foreach_set('color',rgba.ravel())
    return ob

def skinmat():
    mat=material('Olive',(.257,.125,.071),.527)
    tree=mat.node_tree;nodes=tree.nodes
    sh=nodes['Principled BSDF']
    vc=nodes.new('ShaderNodeVertexColor')
    vc.layer_name='VeilTint'
    tree.links.new(vc.outputs[0],sh.inputs['Base Color'])
    sh.inputs['Specular IOR Level'].default_value=.26
    sh.inputs['Subsurface Weight'].default_value=.103
    sh.inputs['Sheen Weight'].default_value=.025
    # Object-space pores remain glued to the surface through the hero shot.
    noise=nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value=1540
    noise.inputs['Detail'].default_value=2.1
    noise.inputs['Roughness'].default_value=.68
    coord=nodes.new('ShaderNodeTexCoord')
    tree.links.new(coord.outputs['Object'],noise.inputs['Vector'])
    bump=nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value=.24
    bump.inputs['Distance'].default_value=.000035
    tree.links.new(noise.outputs['Fac'],bump.inputs['Height'])
    tree.links.new(bump.outputs['Normal'],sh.inputs['Normal'])
    sh.inputs['Subsurface Scale'].default_value=.0026
    return mat

def cap(name,s,fn,r,segments,rows,mat):
    ps=[];colors=[];indices=[]
    for i in range(rows+1):
        for j in range(segments if i else 1):
            a=tau*j/segments
            p,c=fn(a,r*i/rows)
            ps.append(p);colors.append(c)
            if not i:continue
            x=1+(i-1)*segments+j;y=1+(i-1)*segments+(j+1)%segments
            face=(x,y,0) if i==1 else (x,y,y-segments,x-segments)
            indices.append(face if s>0 else face[::-1])
    return tint(mesh(name,ps,indices,mat),colors)

def eye(s):
    mat=material('Wet',(.72,.62,.54),.095)
    tree=mat.node_tree
    sh=tree.nodes['Principled BSDF']
    attr=tree.nodes.new('ShaderNodeVertexColor')
    attr.layer_name='VeilTint'
    tree.links.new(attr.outputs[0],sh.inputs['Base Color'])
    sh.inputs['Coat Weight'].default_value=.23
    sh.inputs['Specular IOR Level'].default_value=.32
    sh.inputs['Coat Roughness'].default_value=.12
    def sclera(a,r):
        e=20*r*cos(a);z=16.8*r*sin(a)
        rgb=Vector((.329,.297,.267)).lerp(Vector((.29,.077,.055)),smooth(10,18,abs(e)))
        top,low=aperture(e,s)
        shade=.34+.66*smooth(0,6.2,top-z)
        return (s*(32.5+e),eyesurf(e,z),z),rgb*shade
    cap('Eye',s,sclera,.954,88,28,mat)
    def iris(a,r):
        e=-2.42+r*cos(a)
        z=.18+r*sin(a)
        rings=sin(a*79+3*r)*.07+sin(37*a+.85*r)*.16+.063*cos(141*a-r*6)
        gold=Vector((.352,.139,.037))
        purple=Vector((.082,.032,.129))
        t=smooth(3.98,5.61,r+.2*sin(24*a))
        rgb=gold.lerp(purple,t)
        top,low=aperture(e,s)
        rgb*=(.84+rings-.44*sin(a))*(.39+.61*smooth(.6,6,top-z))
        rgb=rgb.lerp(Vector((.037,.016,.043)),smooth(5.95,6.88,r))
        rgb=rgb.lerp(Vector((.003,.002,.004)),smooth(3.67,3.29,r))
        return (s*(32.5+e),eyesurf(e,z)+.32+.48*(1-(r/6.95)**2),z),rgb
    cap('Fire-opal iris',s,iris,7.06,154,22,mat)

def front(x,z):
    r,a,b,p=spline(skull,z)
    co=sqrt(max(0,1-(x/max(.01,r))**2))
    return socket((a+b)*.5*co**p-(b-a)*.5+forms(x,z)*smooth(0,.62,co),abs(x)-32.5,z,1 if x>=0 else -1)

def coord(p):return (p[0]*.001,-p[1]*.001,1.785+p[2]*.001)

def material(name,rgb,rough=.46):
    mat=bpy.data.materials.new('Veil '+name)
    mat.diffuse_color=(*rgb,1);mat.use_nodes=True
    sh=mat.node_tree.nodes['Principled BSDF']
    sh.inputs['Base Color'].default_value=(*rgb,1)
    sh.inputs['Roughness'].default_value=rough
    return mat

def mesh(name,points,faces,mat):
    me=bpy.data.meshes.new(name)
    me.from_pydata([coord(p) for p in points],[],faces)
    me.update()
    me.materials.append(mat)
    for poly in me.polygons:poly.use_smooth=True
    ob=bpy.data.objects.new('Veil '+name,me)
    bpy.context.collection.objects.link(ob)
    return ob

def sheet(name,fn,nu,nv,mat,reverse=False,wrap=False):
    w=nu if wrap else nu+1
    points=[fn(i/nu,j/nv) for j in range(nv+1) for i in range(w)]
    faces=[]
    for j in range(nv):
        for i in range(nu):
            a=j*w+i;b=j*w+(i+1)%w
            q=(a,b,b+w,a+w)
            faces.append(q[::-1]if reverse else q)
    return mesh(name,points,faces,mat)

def sculpt(skin):
    zs=[-300+i*3 for i in range(56)]+[-132+i*.66 for i in range(270)]+[46.2+i*1.32 for i in range(55)]+[118.8+i*.43 for i in range(15)]
    def head(u,v):
        z=zs[round(v*(len(zs)-1))]
        r,a,b,p=spline(skull,z)
        h=u*tau-.37*sin(u*tau)
        x=r*sin(h)
        d=front(x,z)if cos(h)>0 else (a+b)*.5*cos(h)-(b-a)*.5
        # Mandible runs from chin back up to the mastoid.
        tilt=(1-cos(h))*.92
        z+=30.8*smooth(-.1,1.36,tilt)*smooth(-30,-111,z)*smooth(-223,-132,z)
        return x,d,z
    ob=sheet('Skin',head,466,len(zs)-1,skin,wrap=True)
    # Relax secondary transitions under the mandible.
    import numpy as np
    n=len(ob.data.vertices)
    points=np.empty(n*3,dtype=np.float32)
    ob.data.vertices.foreach_get('co',points)
    p=points.reshape((-1,466,3))
    q=p.copy()
    for i in range(38):
        r=np.roll(q,1,axis=1)+np.roll(q,-1,axis=1)
        q[1:-1]=q[1:-1]*.24+.19*(q[:-2]+q[2:]+r[1:-1])
    weight=np.clip((1.738-p[:,:,2])/.035,0,1)
    weight*=np.clip((p[:,:,2]-1.49)/.075,0,1)
    weight*=.72+.28*np.clip(np.abs(p[:,:,0])/.036,0,1)
    p+=(q-p)*weight[:,:,None]
    ob.data.vertices.foreach_set('co',points)
    ob.data.update()
    return tint(ob,[paint(v.co.x*1000,-v.co.y*1000,v.co.z*1000-1785) for v in ob.data.vertices])
def globe(name,p,r,mat):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=56,ring_count=38,location=coord(p))
    ob=bpy.context.object;ob.name='Veil '+name
    ob.scale=Vector(r)*.001
    ob.data.materials.append(mat)
    for poly in ob.data.polygons:poly.use_smooth=True
    return ob

def tube(name,fn,steps,sides,mat):
    from mathutils import Vector as V
    points=[];faces=[];last=None
    samples=[fn(i/steps) for i in range(steps+1)]
    for i,(p,r,r2) in enumerate(samples):
        tangent=(V(samples[min(steps,i+1)][0])-V(samples[max(0,i-1)][0])).normalized()
        base=V((0,1,0)) if last is None else last
        axis=tangent.cross(base).normalized()
        last=axis.cross(tangent).normalized()
        for j in range(sides):
            theta=tau*j/sides
            points.append(V(p)+r*cos(theta)*axis+r2*sin(theta)*last)
            if i:
                a=i*sides+j;b=i*sides+(j+1)%sides
                faces.append((a-sides,b-sides,b,a))
    return mesh(name,points,faces,mat)

def brows(s):
    ink=material('Lash',(.0085,.004,.0047),.54)
    wool=material('Brow',(.019,.008,.009),.58)
    def edge(u):
        e=(2*u-1)*17.43
        z=aperture(e,s)[0]+.11
        d=eyesurf(e,z)+1.21
        return (s*(e+32.5),d,z),.09+.79*sin(pi*u)**.73,.18+.63*sin(pi*u)**.4
    tube('Lashes',edge,44,8,ink)
    # Slim lower waterline and a graded row of individual lashes.
    def water(u):
        e=-17.43+34.85*u
        z=aperture(e,s)[1]-.13
        return (s*(e+32.5),eyesurf(e,z)+1.04,z),.16+.31*sin(pi*u),.15+.32*sin(pi*u)
    tube('Waterline',water,41,8,material('Rosewater',(.214,.064,.038),.21))
    for i in range(29):
        u=.14+.84*i/29
        p,_,_=edge(u)
        def silk(t):
            length=(.55+u*.58)*(2.43+.72*sin(i*1.76))
            q=(p[0]+s*length*(u-.24)*t,p[1]+length*t,p[2]+length*(t*t-.27*t))
            return q,.024+.163*(1-t),.02+.137*(1-t)
        tube('Lash silk',silk,5,4,ink)
    def position(t):
        x=10.5+47.8*t
        z=10.17+5.19*sin(t*.73*pi)+6.98*t-8.21*t**4-s*(1.79+1.32*(1-t))
        h=.18+4.97*(1-t)**.49*smooth(0,.13,t)
        return x,z,h
    def band(t,u):
        x,z,h=position(t)
        z+=h*(2*u-1)
        d=front(x,z)+.13+.99*sin(pi*u)
        return x*s,d,z
    sheet('Brow ridge',band,45,9,wool,reverse=s<0)
    for j in range(34):
        u0=.886*j/34
        def brow(t):
            u=u0+t*(.078+.017*sin(j*3.4))
            x,z,h=position(u)
            ff=t*.98-.52+.45*sin(j*15)
            y=z+h*(1.24*ff+.11*cos(j+t))+.68*sin(pi*t)
            d=front(x,y)+1.21+.39*sin(pi*t)
            return (x*s,d,y),.13+.28*sin(pi*t),.06+.247*sin(pi*t)
        tube('Brow silk',brow,6,4,wool)

def pinna(s,skin):
    # Helix follows an elliptical bowl; the rim draws into a slightly
    # upswept auricular tubercle on the way back around the ear.
    def ear(a,t):
        u,v=t*cos(a),t*sin(a)
        crest=exp(-((a-.958)/.223)**2)*t**5
        x=81.+16.96*u*(1+.1*v)+4.*v+8.2*crest
        z=-16.+31.9*v+11.1*crest
        helix=exp(-((t-.81)/.137)**2)*smooth(-.96,-.49,v)
        concha=spot(u+.07,v+.15,.38,.42)
        inner=spot(u-.37,v+.1,.14,.45)+spot(u-.24,v-.215,.21,.17)
        inner+=spot(u+.04,v-.384,.45,.103)+spot(u-.24,v-.466,.135,.205)
        tragus=spot(u+.42,v+.25,.16,.18)
        tip=spot(u,v+.73,.47,.18)
        y=-.67*(x-81)+4.4*sqrt(max(0,1-t*t))+6*helix-6.3*concha+2.93*inner+3.17*tragus+3.33*tip
        rgb=Vector((.284,.103,.056))*(.92-.51*concha+.17*helix+.12*inner)
        return (s*x,y,z),rgb
    cap('Auricle',s,ear,1,107,37,skin)
    def rear(a,t):
        (x,y,z),rgb=ear(a,t)
        return (x,-.67*(abs(x)-81)-8.43*sqrt(max(0,1-t*t))+(y+.67*(abs(x)-81))*t**15,z),rgb*.82
    cap('Pinna',-s,rear,1,107,16,skin)

def build():
    skin=skinmat()
    sculpt(skin)
    for s in (-1,1):
        eye(s)
        brows(s)
        pinna(s,skin)
