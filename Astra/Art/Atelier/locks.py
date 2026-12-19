"""A hand-combed mantle of dark indigo locks, sculpted in head coordinates."""
from math import sin,cos,pi,tau,exp
from mathutils import Vector as V
import bpy

def mesh(name,vertices,faces,mat,tints=None):
    m=bpy.data.meshes.new(name)
    m.from_pydata(vertices,[],faces)
    m.update()
    o=bpy.data.objects.new(name,m);bpy.context.collection.objects.link(o)
    m.materials.append(mat)
    for f in m.polygons:f.use_smooth=True
    if tints:
        att=m.color_attributes.new(name="Pigment",type='FLOAT_COLOR',domain='POINT')
        att.data.foreach_set('color',[a for c in tints for a in (*c,1)])
    return o

def mat(name,color,rough=.33,tint=False):
    m=bpy.data.materials.new(name);m.diffuse_color=(*color,1)
    m.use_nodes=True
    tree=m.node_tree
    bs=tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value=(*color,1)
    bs.inputs['Roughness'].default_value=rough
    bs.inputs['Specular IOR Level'].default_value=.245
    bs.inputs['Sheen Weight'].default_value=.115
    bs.inputs['Sheen Tint'].default_value=(.57,.32,.162,1)
    if tint:
        ink=tree.nodes.new('ShaderNodeVertexColor');ink.layer_name="Pigment";ink.location=(-380,190)
        tree.links.new(ink.outputs[0],bs.inputs['Base Color'])
    return m

def comb_path(path,steps=7):
    p=[V(a) for a in path]
    out=[]
    for i in range(len(p)-1):
        a,b=p[i:i+2];ta=(b-p[max(0,i-1)])*.48;tb=(p[min(i+2,len(p)-1)]-a)*.48
        for j in range(steps):
            t=j/steps
            out.append(a*(1-t)**2*(1+2*t)+b*t*t*(3-2*t)+ta*t*(1-t)**2-tb*t*t*(1-t))
    out.append(p[-1])
    return out

def band(faces,n,ring):
    for j in range(n):
        u=ring*n+j;v=ring*n+(j+1)%n
        faces.append((u,v,v+n,u+n))
def build():
    pigment=mat('Chestnut | combed fibres',(.060,.021,.008),.415,True)
    silver=mat('Honey thread',(.323,.152,.055),.39,True)
    depth=mat('Umber',(.022,.007,.003),.50)
    # Scalp cap and widow's peak. Millimetre coordinates, origin at 1.8 m.
    def coord(point):
        return (point[0]*.001,point[1]*.001,1.8+point[2]*.001)
    n=100
    verts=[];faces=[]
    for j in range(29):
        v=j/28
        for i in range(n):
            theta=tau*i/n
            side=abs(sin(theta))
            front=cos(theta)
            z=42+11*exp(-((side-.4)/.30)**2)-38*side**5
            if front<0:z-=114*(-front)**1.3
            z+=3*sin(theta*3)
            a=(1-v)*__import__('math').asin((z-3)/118)+v*pi*.4998
            verts.append(coord((sin(theta)*86*cos(a),9-95*cos(theta)*cos(a),3+118*sin(a))))
        if j:band(faces,n,j-1)
    mesh('Widow’s peak',verts,faces,depth)
    # Highlight groups lie on the same swept sections, so the fine lines
    # stay aligned with the rake of the large sculpt rather than criss-crossing.
    combs=[]
    for label,tint in [('Roots',(.014,.005,.002)),('Copper',(.135,.054,.016)),('Flax',(.35,.166,.067))]:
        curve=bpy.data.curves.new('Rake • '+label,'CURVE')
        curve.dimensions='3D';curve.bevel_depth=.00021;curve.bevel_resolution=1
        curve.materials.append(mat(label,tint,.42))
        bpy.context.collection.objects.link(bpy.data.objects.new(curve.name,curve))
        combs.append(curve)
    count=0
    def lock(path,w,thick=.58,tone=1,metal=0,twist=.21,secondary=False):
        nonlocal count
        count+=1
        phase=2.39996*count
        vs=[];fs=[];ts=[]
        rows=comb_path(path,5 if secondary else 8)
        sides=20 if secondary else 40
        accents=[]
        for j in range(8 if not secondary else 3):
            a=tau*((j+.5)/8)+.11*phase
            which=(2 if metal else 1) if j%3 else 0
            s=combs[which].splines.new('POLY')
            s.points.add(len(rows)-1)
            accents.append((s,a))
        last=None
        for k,p in enumerate(rows):
            u=k/(len(rows)-1)
            axis=(rows[min(k+1,len(rows)-1)]-rows[max(k-1,0)]).normalized()
            outward=(p-V((0,8,8))).normalized()
            if last is not None:outward=last.lerp(outward,.20)
            width=axis.cross(outward).normalized()
            normal=width.cross(axis).normalized()
            last=normal
            roll=twist*sin(pi*u)*cos(2.1*u+phase)
            width,normal=(width*cos(roll)+normal*sin(roll),normal*cos(roll)-width*sin(roll))
            r=w*(.015+.985*(1-u**2.25)**.86)*(.11+.89*min(1,u*5)**.65)
            for j in range(sides):
                a=tau*j/sides
                f=cos(a)
                stripe=sin(13*f+1.6*u+phase)
                furrow=(.5+.5*stripe)**3
                d=sin(a)*thick*(.988-.105*furrow+.021*cos(25*f+u))
                pos=p+(width*f+normal*d)*r
                vs.append(coord(pos))
                value=tone*(.36+.66*sin(pi*u)**.8+.22*sin(a))*(1-.31*furrow+.12*cos(25*f+u))
                c=V((.052,.016,.0058))*value
                grey=V((.157,.062,.019))*value
                if metal:c=c.lerp(grey,metal*(.69+.29*sin(pi*u)))
                ts.append(tuple(c))
            for strand,a in accents:
                angle=a+.037*sin(4*u+phase+a)
                f=cos(angle)
                shape=(.5+.5*sin(13*f+1.6*u+phase))**3
                d=sin(angle)*thick*(.988-.105*shape+.021*cos(25*f+u))
                pos=p+(width*f+normal*d)*(r+.19)
                strand.points[k].co=(*coord(pos),1)
                strand.points[k].radius=.01+.95*sin(pi*u)**.85
            if k:band(fs,sides,k-1)
        # The ring is oriented from the lateral into the outer normal.
        mesh(('Moonlit' if metal else 'Ink')+' • %02d'%count,vs,[tuple(reversed(f)) for f in fs],silver if metal else pigment,ts)
    # Fill the part with short directional root hairs. Break up the
    # silhouette at both rear quarters to avoid a single comb-like seam.
    for i in range(5):
        d=i/4
        lock([(43-10*d,-68+8*d,46+5*d),(40-12*d,-42,87+6*d),
              (33-9*d,-9,105+7*d),(27-13*d,25,112+4*d),
              (15-14*d,53,99),(7-18*d,80,74)],7,.52,.62,secondary=True)
    for i in range(4):
        t=i/3
        lock([(19,-6+42*t,99),(5,12+41*t,113),(-28,42+31*t,114-t*12),
              (-50,71+t*15,90-13*t),(-68,84,44-15*t),(-65,87,24-21*t)],12,.77,.91)
    # The part starts at the right temple. Broad sweeps cross the forehead,
    # climb over the crown, then taper toward the occipital bone.
    for k in range(7):
        t=k/6
        lock([(52-13*t,-60+68*t,40+41*t),
              (28-9*t,-88+96*t,67+45*t),
              (-12,-91+120*t,81+43*t),
              (-49,-78+113*t,72+44*t),
              (-79,-47+127*t,49+28*t),
              (-88,-8+82*t,33-19*t),
              (-75,34+67*t,20-54*t)],20+5*t,.74,1+.12*sin(k))
    lock([(45,-64,43),(26,-78,56),(-7,-91,58),(-47,-86,50),(-75,-56,49),(-89,-19,44)],21,.78,.81)
    lock([(43,-65,52),(25,-88,63),(-4,-99,60),(-40,-96,42),(-66,-79,46),(-88,-48,57),(-102,-26,71)],17,.73,1.16)
    lock([(23,-82,57),(1,-99,55),(-24,-100,41),(-57,-91,31),(-78,-64,41),(-86,-54,54)],8,.60,.9)
    lock([(7,-96,57),(-13,-104,45),(-33,-101,33),(-48,-94,17),(-45,-94,5)],4.8,.75,1.14)
    # Sunlit chestnut highlight follows the front arc.
    lock([(44,-83,41),(29,-101,60),(1,-110,80),(-32,-104,77),(-70,-80,66),(-88,-52,56),(-92,-19,40)],6.2,.67,1,.88)
    lock([(45,-81,42),(26,-100,59),(-1,-111,73),(-30,-105,71),(-70,-80,60),(-91,-49,47)],2.2,.55,1,1,secondary=True)
    lock([(41,-84,43),(26,-99,67),(1,-107,86),(-33,-102,82),(-68,-78,73),(-89,-44,54)],2.1,.77,1,.70,secondary=True)
    lock([(-4,-93,59),(-28,-99,39),(-53,-86,28),(-74,-77,43),(-92,-61,57)],2.1,.64,1.4,secondary=True)
    lock([(50,-60,51),(71,-67,56),(87,-42,26),(78,-57,13),(74,-66,8)],3.6,.8,1,secondary=True)
    lock([(44,-58,58),(69,-74,55),(84,-51,36),(81,-49,22)],7,.62)
    for k in range(5):
        t=k/4
        lock([(46,-65+t*87,47+t*46),(61,-69+t*102,63+t*42),(81,-44+t*97,57+t*25),
              (91,-18+t*92,39-18*t),(89,20+t*78,29-44*t),(95,45+t*60,37-79*t)],17+t*4,.79,1+.13*sin(k))
    for sign in (-1,1):
        def mirror(rows):return [(sign*x,y,z)for x,y,z in rows]
        for k in range(4):
            lock(mirror([(59,-50+11*k,40+k*14),(79,-51+k*9,26+k*12),(87,-25+k*10,14+k*13),
                        (89,15+k*7,10+k*9),(79,51+k*10,8+k*5),(87,73+7*k,14-k*8)]),
                 12,.71,1-k*.075)
        lock(mirror([(72,-39,40),(80,-41,13),(81,-33,-8),(77,-27,-40)]),11,.55)
        lock(mirror([(66,-50,44),(78,-46,24),(85,-34,5),(84,-27,-22)]),6,.69,1.38)
        for k in range(5):
            t=k/4
            lock(mirror([(73-t*45,37+12*t,35),(80-t*32,44+48*t,-6),(78-t*28,59+54*t,-51),
                         (65-t*29,71+40*t,-95),(76-t*26,83+44*t,-135),(96-t*34,83+45*t,-146+28*t)]),
                 16+t*4,.79,.91+.15*sin(k))
    for k in range(-4,5):
        a=k*.30+.05*cos(k)
        s=sin(a);c=cos(a)
        lock([(s*53,13,88),(s*71,c*58+20,91+6*sin(k*2)),(s*92,c*90+19,59),
              (s*86+7,c*95+19,2),(s*63-5,c*87+26,-69),(s*77+7,c*87+22,-116+7*cos(k)),
              (s*73+14,c*86+28,-141+13*sin(k))],20,.84,.93+.11*cos(k))
