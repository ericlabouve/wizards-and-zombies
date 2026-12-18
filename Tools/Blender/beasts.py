"""Astra's hand-worked regalia. Run from repository root with Blender 5.3.1.
  blender -b --factory-startup --python Tools/Blender/beasts.py
To export changes from the saved sculpt, keeping the blend file untouched:
  blender -b Art/Astra/Beasts.blend --python Tools/Blender/beasts.py -- export
Objects use joint-local coordinates. Parent empties arrange the workshop.
The mirror modifier stays editable. Its reflection is reconstructed at load.
"""
import base64
import json
from math import sin, cos, tau, pi, sqrt, atan2
from pathlib import Path
import struct
import sys

import bpy
import bmesh

ROOT = Path(__file__).resolve().parents[2]
BLEND = ROOT / 'Art/Astra/Beasts.blend'
GAME = ROOT / 'Web/Art/Beasts.json'
palette = [
    ('Carved nacre', (.85,.77,.63), .21),
    ('Fire gilding', (.78,.408,.119), .85),
    ('Witch glass', (.055,.857,.818), .47),
    ('Midnight vitreous enamel', (.016,.049,.113), .69),
    ('Blackened bronze', (.208,.086,.029), .74),
]
IVORY, GOLD, LIGHT, BLUE, RUST = range(5)
materials = []


def workshop():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    for name, col, metallic in palette:
        mat = bpy.data.materials.new(name)
        mat.diffuse_color = (*col, 1)
        mat.metallic, mat.roughness = metallic, .35
        if bpy.app.version < (5,0,0):
            mat.use_nodes = True
        shader = mat.node_tree.nodes.get('Principled BSDF')
        shader.inputs['Metallic'].default_value = metallic
        shader.inputs['Base Color'].default_value = (*col, 1)
        shader.inputs['Roughness'].default_value = .29
        materials.append(mat)


def bench(key, label, x, y, z, scale=1):
    global collection, anchor
    collection = bpy.data.collections.new(label)
    bpy.context.scene.collection.children.link(collection)
    anchor = bpy.data.objects.new(key, None)
    collection.objects.link(anchor)
    anchor.empty_display_type = 'PLAIN_AXES'
    anchor.empty_display_size = .09
    anchor.location = (x, -z, y)
    anchor.scale = (scale,) * 3
    anchor['joint'] = key


def stage(p):
    return (p[0], -p[2], p[1])


def attach(data, label, ink, fine=False):
    obj = bpy.data.objects.new(label, data)
    collection.objects.link(obj)
    obj.parent = anchor
    obj.data.materials.append(materials[ink])
    obj['fine'] = fine
    obj['horn'] = label.startswith(('Horn ', 'Shell socket'))
    return obj


def reflect(obj):
    m = obj.modifiers.new('Opposite hand', 'MIRROR')
    m.use_mirror_merge = False
    return obj


def cast(label, points, faces, ink, bevel=0, fine=False, sub=0):
    data = bpy.data.meshes.new(label)
    data.from_pydata([stage(p) for p in points], [], faces)
    bm = bmesh.new()
    bm.from_mesh(data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(data)
    bm.free()
    for p in data.polygons:
        p.use_smooth = True
    obj = attach(data, label, ink, fine)
    if sub:
        mod = obj.modifiers.new('Planished surface', 'SUBSURF')
        mod.levels = sub
        mod.render_levels = 2
    if bevel:
        mod = obj.modifiers.new('Rolled lip', 'BEVEL')
        mod.width, mod.segments, mod.angle_limit = bevel, 1, .61
    return reflect(obj)


def tracer(label, line, r=.014, ink=GOLD, fine=False, cyclic=False):
    """True Bezier wire with independently editable handles and radii."""
    cv = bpy.data.curves.new(label, 'CURVE')
    cv.dimensions = '3D'
    cv.resolution_u, cv.bevel_resolution = 3, 0
    cv.render_resolution_u = 10
    cv.bevel_depth = r
    spl = cv.splines.new('BEZIER')
    spl.bezier_points.add(len(line)-1)
    for v, p in zip(spl.bezier_points, line):
        v.co = stage(p)
        v.handle_left_type = v.handle_right_type = 'AUTO'
        v.radius = p[3] if len(p) == 4 else 1
    spl.use_cyclic_u = cyclic
    return reflect(attach(cv, label, ink, fine))


def cabochon(label, p, size, ink=LIGHT, fine=False):
    points, faces = [], []
    for t, radius in [(-.84,.54),(-.14,1),(.36,.933),(.887,.49)]:
        for j in range(8):
            a = j*tau/8
            points.append((p[0]+size[0]*radius*cos(a), p[1]+size[1]*radius*sin(a), p[2]+size[2]*t))
    for i in range(3):
        for j in range(8):
            a, b = 8*i+j, 8*i+(j+1)%8
            faces.append((a,b,b+8,a+8))
    faces.extend([tuple(reversed(range(8))), tuple(range(24,32))])
    return cast(label, points, faces, ink, fine=fine)


def oval(x,y,w,h,tilt=0,n=10):
    result = []
    for j in range(n):
        a = tau*j/n
        u, v = cos(a)*w, sin(a)*h
        result.append((x+u*cos(tilt)-v*sin(tilt),y+v*cos(tilt)+u*sin(tilt)))
    return result


def plaque(label, face, contour, holes, thickness, ink, fine=False):
    """Pierce a sheet, then hammer both surfaces onto a curved support."""
    cv = bpy.data.curves.new('Piercing jig','CURVE')
    cv.dimensions, cv.fill_mode = '2D', 'BOTH'
    cv.extrude = thickness*.5
    # Round sawn corners without losing the short cusp at each point.
    fillet=[]
    for j, (x,y) in enumerate(contour):
        for a,b in (contour[j-1],contour[(j+1)%len(contour)]):
            fillet.append((x+.092*(a-x),y+.092*(b-y)))
    for ring in [fillet, *holes]:
        spl = cv.splines.new('POLY')
        spl.points.add(len(ring)-1)
        spl.use_cyclic_u = True
        for v, (x,y) in zip(spl.points,ring):
            v.co = (x,y,0,1)
    jig = bpy.data.objects.new('Jig',cv)
    collection.objects.link(jig)
    bpy.context.view_layer.update()
    mesh = jig.to_mesh()
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.remove_doubles(bm,verts=bm.verts[:],dist=.00002)
    bm.verts.index_update()
    points = [face(*v.co) for v in bm.verts]
    faces = [tuple(v.index for v in f.verts) for f in bm.faces]
    bm.free()
    jig.to_mesh_clear()
    bpy.data.objects.remove(jig, do_unlink=True)
    bpy.data.curves.remove(cv)
    return cast(label, points, faces, ink, thickness*.203, fine)


def petal(label, line, ink, fine=False):
    """Carve a median ridge, paired shoulders and a hollow underside."""
    points, faces = [], []
    for j, (x,y,z,w,h) in enumerate(line):
        a, b = line[max(0,j-1)], line[min(len(line)-1,j+1)]
        alpha = atan2(b[1]-a[1], b[0]-a[0])
        profile = [(1,0),(.51,.13),(0,1),(-.51,.13),(-1,0),(0,-.53)]
        for u,v in profile:
            points.append((x-u*w*sin(alpha),y+u*w*cos(alpha),z+h*v))
        if j:
            for i in range(6):
                m, n = 6*j+i, 6*j+(i+1)%6
                faces.append((m-6,n-6,n,m))
    faces.extend([tuple(reversed(range(6))),tuple(range(len(points)-6,len(points)))])
    return cast(label,points,faces,ink,fine=fine,sub=1)


def wings(key):
    """An articulated row of keel blades along the narrow leading edge.
    The runtime samples its three moving wing hinges at each vertex."""
    sea, moon = key == 'sirocco', key == 'moon'
    def rail(x):
        q=x/4.61
        y=.12*sin(pi*q)-.113*q*q+(.39*q**4 if sea else .28*q**5 if moon else .067*q)
        return y,2.063-.791*q-1.887*q**2.74
    for i in range(5):
        x=1.644+i*.531
        h,z=rail(x)
        # A double arch, concave surfaces and a raised central ridge.
        d=.67+.38*sin(i*.71)
        y1,z1=rail(x+.461)
        y2,z2=rail(x+.716)
        tip=(x+.876,y2+.41*d,z2-.49*d)
        group=IVORY if sea else BLUE if moon else GOLD
        petal('Flight vane %02d' % (i+1), [(x,h,z-.046,.076,.072),
              (x+.246,h-.064,z-.03,.293,.194),
              (x+.461,y1-.094,z1+.126,.311,.209),
              (x+.641,y1+.211*d,z2+.086,.193,.143),
              (*tip,.008,.019)],group)
        tracer('Scallop • gilt artery',[(x+.063,h+.026,z+.035,.25),
               (x+.267,h+.043,z+.056),(x+.468,y1-.027,z1+.19),
               (x+.641,y1+.204*d,z2+.143),(*tip,.04)],
               .022,GOLD if sea else IVORY,True)
        tracer('Fine escarpment',[(x+.138,h-.071,z+.011,.12),
               (x+.376,y1-.141,z1+.245),(x+.511,y1-.103,z1+.188),
               (x+.744,y2+.249*d,z2-.077,.069)],.018,LIGHT if i%2 else RUST,True)
        cabochon('Root stud',(x+.338,y1-.103,z1+.286),(.061,.052,.062),BLUE if not moon else IVORY)
    # An outer swept tip with an inward hook.
    h,z=rail(4.026)
    if sea:
        tip=(5.19,.643,-1.48)
    elif moon:
        tip=(5.063,1.286,-1.346)
    else:
        tip=(5.168,.62,-1.693)
    petal('Apex blade',[(4.028,h,z,.092,.084),(4.461,h+.104,z-.2,.27,.16),
          (4.807,.607,-.551,.178,.146),(*tip,.016,.016)],group)
    tracer('Wing edge',[(4.041,h+.089,z+.014),(4.522,h+.093,z-.046),
           (4.824,.566,-.392),(*tip,.03)],.035,IVORY if not sea else GOLD)


def sirocco():
    bench('sirocco','II • Sirocco | oyster and foam',-6,4.18,-1.37)
    wings("sirocco")
    def arch(x,y,d=0):
        return x,y,2.24-.148*x-.116*(y-.23)+d
    outline = [(.192,.45),(.258,.63),(.517,.678),(.716,.855),(.642,.609),
               (1.138,.783),(.989,.552),(1.374,.695),(1.196,.403),(1.337,.271),
               (1.048,.253),(.882,.329),(.616,.292),(.387,.197),(.281,.296)]
    holes = [oval(.481,.452,.108,.077,.52),oval(.752,.49,.127,.064,.424),
             oval(1.043,.45,.074,.038,.53)]
    plaque('Pierced gill guard',arch,outline,holes,.061,IVORY)
    for loop in holes:
        tracer('Burnished eyelet',[arch(x,y,.031) for x,y in loop[::2]],.012,GOLD,True,True)
    tracer('Double arc',[(.18,.423,2.26),(.335,.267,2.242),(.684,.31,2.187),
           (1.03,.329,2.115),(1.366,.279,2.007,.06)],.025,GOLD)
    tracer('Tide line',[(.282,.641,2.17),(.503,.69,2.121),(.694,.83,2.077,.04)],.018,LIGHT)
    for i in range(3):
        x,y = .238+i*.071,.619-i*.085
        cabochon('Seed pearl',arch(x,y,.067),(.035,.048,.036),LIGHT, True)
    # Recessed crest above the pearl
    petal('Crest • inward blade',[(.078,.458,2.26,.051,.04),(.174,.674,2.196,.144,.092),
          (.148,.853,2.06,.11,.074),(.026,1.085,1.876,.009,.015)],IVORY)
    # Pierced tissue between the horns, leaving the opening unobstructed.
    def horn(x,y,d=0):
        return x,y,2.096+.036*y+d
    edge = [(1.258,.013),(1.853,.054),(2.351,.186),(2.545,.403),(2.664,.753),
            (2.606,1.016),(2.473,.788),(2.244,.537),(1.875,.308),(1.576,.272)]
    plaque('Horn web',horn,edge,[oval(2.25,.355,.156,.068,.601),oval(1.811,.172,.094,.04,.15)],.042,IVORY)
    tracer('Horn fillet',[(1.175,.117,2.163),(1.976,.197,2.216),(2.508,.473,2.222),
           (2.613,.904,2.199),(2.461,1.315,2.15),(2.208,1.51,2.113,.09)],.022,GOLD)
    for j in range(5):
        t=j/4
        cabochon('Shell socket',(1.47+.951*t,.058+.317*t*t,2.239-.052*t),(.04,.05,.031),IVORY,True)


def twins(moon):
    key='moon' if moon else 'sun'
    bench(key,'IV • Syzygy | '+('lunar tide' if moon else 'solar flare'), -6 if moon else 6, -.98, -1.37)
    wings(key)
    def front(x,y,d=0):
        return x,y,2.109-.19*x-.13*y+d
    if moon:
        edge=[(.229,.788),(.41,.93),(.803,1.023),(1.013,1.265),(.929,.823),(.748,.6),
              (1.169,.746),(.985,.487),(.708,.324),(.471,.246),(.383,.457)]
        holes=[oval(.591,.722,.193,.069,.564), oval(.76,.476,.086,.042,.528)]
        plaque('Two waning moons',front,edge,holes,.063,IVORY)
        tracer('Inner crescent',[(.342,.796,2.041),(.76,1.012,1.901),(1.,1.221,1.79,.08)],.029,GOLD)
        tracer('Luminous edge',[(.403,.348,2.081),(.819,.416,1.942),(1.157,.737,1.826,.083)],.018,LIGHT)
        petal('Outer crescent',[(.99,.077,2.028,.091,.05),(1.406,.329,2.087,.187,.094),
              (1.745,.767,2.061,.111,.069),(1.702,1.286,1.984,.017,.022)],BLUE)
        tracer('Lunar knife',[(1.096,.124,2.106),(1.446,.408,2.171),(1.704,.769,2.119),
               (1.72,1.268,1.998,.05)],.024,IVORY)
    else:
        for j in range(4):
            a=.237+j*.395
            def flare(u,r,d=0):
                return r*sin(a)+u*cos(a), .452+r*cos(a)-u*sin(a), 1.968-.31*r+d
            outline=[(-.059,.397),(-.156,.706),(-.1,.993),(.012,1.38-j*.077),(.116,.819),(.041,.448)]
            plaque('Pierced solar tongue',flare,outline,[oval(-.014,.743,.056,.158)],.054,GOLD)
            tracer('Flame', [flare(-.04,.494,.044),flare(-.117,.759,.04),(*flare(.012,1.38-j*.077,.02),.093)],.016,LIGHT,True)
    for j in range(7):
        a=pi*(j+.5)/7
        c,s=cos(a),sin(a)
        x,y=.427*s,.452+.427*c
        cabochon('Winding tooth',(x,y,2.093),(.044,.048,.074),RUST)
        cabochon('Glass hour',(x,y,2.157),(.024,.025,.041),LIGHT,True)
    petal('Temple leaf',[(.329,.242,2.034,.057,.036),(.583,.413,2.011,.12,.108),
          (.912,.384,1.948,.089,.077),(1.419,.23,1.918,.011,.021)],GOLD if not moon else BLUE)
    tracer('Temple edge',[(.303,.227,2.109),(.614,.391,2.087),(.916,.397,2.016),
           (1.464,.243,1.936,.18)],.022,IVORY)


def coronet():
    """Chase the antler's curved planes with lines of precious metal."""
    def horn(x,y,d=.063):
        return x+.082*max(0,x-.36),y,1.46-.79*sin(.97*x)+.16*sin(2.32*x)+d
    # The gold-capped beam diverges into fine threads out at the tines.
    rail=[(.165,3.931,.516),(.358,4.261,.316),(.677,4.62,.194),(1.011,4.901,.128),
          (1.519,5.011,.102),(2.086,5.147,.088),(2.693,5.306,.068),(3.289,5.616,.046),
          (3.746,5.95,.024),(4.18,6.461,.014)]
    tracer('Beam inlay',[(*horn(x,y,d), 1.42-.127*i) for i,(x,y,d) in enumerate(rail)],.019,GOLD)
    for j,(x,y,h) in enumerate([(1.136,5.151,.773),(2.422,5.641,.793),(3.613,5.992,.683)]):
        # The wet carved ivory is chased with enamel down its midrib.
        blade=[(x-.199,y-.103,.061,.068),(x+.051,y+.058,.188,.163),
               (x+.226,y+.199,.149,.122),(x+.16,y+.363,.091,.102),(x+.146,y+h,.013,.014)]
        petal('Branch cap', [(*horn(a,b),w,r) for a,b,w,r in blade],IVORY)
        tracer('Tip chased in gold',[horn(a,b,.082+r*.596) for a,b,w,r in blade],.017,GOLD,True)
        cabochon('Lapidary setting',horn(x+.074,y+.104,.186),(.083,.101,.058),BLUE)
        cabochon('Light • tip',horn(x+.074,y+.104,.244),(.042,.066,.038),LIGHT)
    # Six narrow link loops catch the light at the outermost branches.
    for i in range(3):
        x,y=[(1.839,4.512),(2.921,4.516),(3.666,4.853)][i]
        tracer('Drops',[horn(x,y,.003),horn(x-.012,y-.244),
               (*horn(x-.029,y-.454+i*.049),.16)],.012,GOLD,True)


def hart():
    bench('hart', 'III • Asterion | hart and star', 6, .755, -1.37, 1.042)
    coronet()
    # The frontlet follows the slope from the crown to the nasal arch.
    def face(x,t,d=0):
        return x,4.133-.869*t-.62*x*x+d,1.679+t-.24*x*x+d
    outline=[(.002,.031),(.092,.104),(.254,-.141),(.227,.123),(.472,.026),(.349,.196),
             (.256,.261),(.154,.401),(.125,.552),(.052,.773),(.037,.568),(.003,.483)]
    holes=[oval(.118,.253,.043,.086,-.214),oval(.182,.111,.021,.036,.084)]
    plaque('Frontlet • star vault',face,outline,holes,.041,RUST)
    tracer('Eyebrow ridge',[face(x,t,.031) for x,t in [(.052,.719),(.137,.436),(.223,.283),
            (.348,.19),(.457,.04)]],.015,GOLD)
    tracer('Antler root',[face(x,t,.027) for x,t in [(.029,.076),(.147,.149),(.233,-.079)]],.021,IVORY)
    tracer('Nose bridge',[(*face(.031,.866,.021),.045),face(.069,.623,.025),
            face(.082,.429,.038),face(.064,.308,.055)],.013,GOLD)
    for x,t,r in [(.064,.339,.041),(.191,.061,.037),(.263,.17,.028),(.336,.124,.013)]:
        cabochon('Dew setting',face(x,t,.045),(r,r*1.3,r*1.3),LIGHT)
    # Three engraved lobes rise over each eye socket, never masking the eye.
    for i in range(3):
        x=.129+.104*i
        petal('Fleuron %d' % i,[(x,3.942,1.891-i*.028,.061,.049),
              (x+.039,4.041,1.844-i*.045,.109,.076),
              (x+.094,4.213-i*.049,1.696-i*.071,.079,.06),
              (x+.134,4.484-i*.137,1.604-i*.053,.007,.014)],IVORY if i==1 else BLUE)
        tracer('Lobe vein',[(x,3.943,1.95-i*.029),(x+.059,4.084,1.895-i*.058),
               (x+.14,4.461-i*.138,1.613-i*.048,.06)],.016,GOLD,True)
    # Breastplate attached to the neck joint, separate from the mobile skull.
    bench('hartCollar','III • Asterion | tide gorget',6,.755,-1.37,1.042)
    def plate(x,y,d=0):
        return x,y,1.849-.87*x*x-.252*(y-2.498)**2+d
    edge=[(.013,2.735),(.148,2.788),(.542,3.041),(.419,2.797),(.677,2.762),
          (.424,2.603),(.576,2.463),(.311,2.519),(.243,2.361),(.051,2.029),
          (.053,2.357),(.013,2.432)]
    plaque('Gorget • falling tide',plate,edge,[oval(.235,2.643,.138,.054,.421),
           oval(.135,2.417,.043,.076,-.22)],.058,RUST)
    tracer('Sea foam',[plate(x,y,.061) for x,y in [(.041,2.071),(.238,2.401),(.313,2.517),(.55,2.467)]],.021,GOLD)
    for i in range(5):
        x,y=.083+i*.078,2.735+.042*i
        cabochon('Gorget studs',plate(x,y,.063),(.027,.027,.019),IVORY,True)
    cabochon('Drowned star',plate(.064,2.624,.074),(.061,.117,.047),LIGHT)


def newt():
    bench('newt', 'Votive • Glass Newt | ramified crown', -6, -6.773, 0, 3.51)
    # Trace a side-facing pierced arc from bridge, over orbit, to gill.
    def visor(x,t,d=0):
        z=.846-t
        y=.093+.294*sin(min(t,1.191)*1.64+.19)-.079*x*x+.055*sin(t*3.4)
        return x,y+d,z
    outline=[(.019,.021),(.125,.176),(.254,.281),(.354,.41),(.563,.806),
             (.792,.941),(.718,1.054),(.879,1.346),(.512,1.185),(.482,1.568),
             (.323,1.013),(.143,.901),(.068,.641),(.024,.487)]
    openings=[oval(.237,.637,.063,.181,-.37),oval(.476,.918,.089,.045,.622),
              oval(.619,1.078,.077,.03,.87)]
    plaque('Nacre casque • pierced crown',visor,outline,openings,.043,IVORY)
    for eye in openings:
        tracer('Black-glass inlay',[visor(x,y,.027) for x,y in eye[::2]],.014,BLUE,False,True)
    tracer('Gill arc',[visor(x,t,.039) for x,t in [(.046,.063),(.179,.249),(.364,.466),
           (.527,.74),(.736,.918)]],.016,GOLD)
    for i in range(3):
        x=.139+.171*i
        tracer('Hooked crown tine', [(*visor(x-.044,.471+i*.133,.02),.42),
               (*visor(x,.699+i*.133,.063),1.44),
               (*visor(x+.096,.926+i*.154,.12),.76),
               (*visor(x+.244,1.334+i*.197,.164),.063)],.052,IVORY)
        tracer('Gilded spine', [visor(x,.693+i*.133,.131),
               visor(x+.084,.962+i*.137,.156),(*visor(x+.218,1.311+i*.17,.179),.09)],.012,GOLD,True)
    for j in range(5):
        x,t=.087+.058*j,.349+.128*j
        cabochon('Dew on casque',visor(x,t,.059),(.026,.026,.048),LIGHT,True)
    # Fluted side vanes break the forehead silhouette between gill stalks.
    for i in range(3):
        k=i*.069
        petal('Flared temple scale',[(.377+k,.197,.361-.136*i,.037,.024),
              (.516+k,.281,.183-.146*i,.123,.089),
              (.72+k,.398,.009-.169*i,.157,.071),
              (1.02+k,.535-.061*i,-.486-.215*i,.021,.019)],IVORY if i!=1 else BLUE)
        tracer('Scale edge',[(.426+k,.24,.293-.141*i),(.547+k,.31,.24-.149*i),
               (.749+k,.431,.026-.169*i),(1.022+k,.535-.061*i,-.485-.211*i,.07)],.016,GOLD)
    # Tapered blades below the moving gills. Keep the gape joint free.
    tracer('Lower zygomatic flange',[(.248,.017,.628,.39),(.364,.063,.524),
           (.47,.021,.297,1.163),(.684,.061,-.067,.761),(.976,.176,-.747,.047)],.042,IVORY)
    tracer('Lower lip',[(.268,.029,.616),(.45,-.002,.407),(.624,.027,.097),
           (.792,.077,-.314,.13)],.014,GOLD)


def pincers():
    bench('claws','Votive • Ink Regent | segmented chelae',6,-7.212,1.584,1.769)
    # Shallow scalloped bracer around the moving star emblem. Each hand
    # remains separately bound in game so the brush can turn in its grip.
    for i in range(4):
        a=-.921+i*.553
        def arm(u,r,d=0):
            return r*cos(a)-u*sin(a),r*sin(a)-.046+u*cos(a),.34-.464*(r-.161)+d
        outline=[(-.061,.174),(-.159,.303),(-.128,.397),(-.031,.491),(.011,.58),
                 (.062,.438),(.154,.302),(.034,.219)]
        plaque('Bracer • raised scale',arm,outline,[oval(.005,.339,.047,.082)],.042,IVORY if i%2 else BLUE)
        tracer('Beadwork • claw',[arm(-.061,.201,.027),arm(-.129,.304,.029),
               arm(-.089,.429,.034),(*arm(.014,.558,.031),.16)],.014,GOLD)
        cabochon('Seal • claw',arm(.019,.262,.051),(.031,.027,.027),GOLD,True)
    petal('Hooked cutting edge',[(.146,.079,.173,.033,.023),(.313,.231,.177,.108,.086),
           (.316,.451,.101,.074,.067),(.226,.631,.094,.053,.051),(.071,.793,.051,.009,.012)],GOLD)


def regent():
    bench('regent', 'Votive • Ink Regent | throne of tides', 6,-5.683,0,3.017)
    def shell(x,y,d=0):
        return x,y,.878*sqrt(max(.011,1-(x/.972)**2-(y/.946)**2))+d
    # Project onto the dome, extend to the free-standing spires above.
    outline=[(.006,.396),(.163,.536),(.279,.621),(.414,.687),(.565,.648),
             (.673,.568),(.817,.484),(.893,.374),(.782,.411),(.603,.497),
             (.456,.516),(.362,.454),(.288,.494),(.173,.457),(.031,.306)]
    plaque('Cobalt diadem',shell,outline,[oval(.371,.576,.081,.031,.221),
           oval(.617,.557,.042,.023,-.339)],.049,BLUE)
    tracer('Gold throne rail',[shell(x,y,.048) for x,y in [(.039,.46),(.208,.59),
           (.423,.672),(.652,.582),(.883,.377)]],.026,GOLD)
    # The central shell is a rigid joint. The floral tips lean backwards.
    for i in range(3):
        x=.128+.233*i
        y=.522-.018*i
        z=shell(x,y,.027)[2]
        petal('Spire • cuttle plume',[(x,y,z,.069,.04),(x+.064,y+.147,z-.051,.128,.073),
              (x+.094,y+.343-.031*i,z-.14,.079,.086),
              (x+.196,y+.62-.093*i,z-.345,.008,.019)], GOLD if i==1 else BLUE)
        tracer('Plume border',[(x,y,z+.039),(x+.074,y+.179,z+.036),
               (x+.177,y+.563-.083*i,z-.291,.11)],.018,IVORY)
        cabochon('Cloisonné stud',(x+.073,y+.174,z+.043),(.038,.056,.036),LIGHT)
    # Spiralling bronze ribs cling to the flanks of the nautilus.
    def volute(t):
        r=.012+.512*t
        y,z=r*cos(10.63*t),r*sin(10.63*t)-.046
        x=.988*sqrt(max(.01,1-(y/.939)**2-(z/.888)**2))
        return x,y,z,1.37-.624*t
    tracer('Shell volute',[volute(j/25) for j in range(26)],.034,GOLD)
    for j in range(6):
        x,y,z,_=volute(.11+.148*j)
        cabochon('Volute stud',(x+.027,y,z),(.021,.039,.039),IVORY,True)


def export():
    # Export compact triangle runs. The evaluated bevel and Catmull-Clark
    # surfaces are baked, the editable source keeps every modifier.
    output = {}
    sizes = {}
    objects = [o for o in bpy.data.objects if o.parent and 'joint' in o.parent]
    mirrors = [m for ob in objects for m in ob.modifiers if m.type == 'MIRROR' and m.show_viewport]
    for m in mirrors:
        m.show_viewport = False
    try:
        bpy.context.view_layer.update()
        graph = bpy.context.evaluated_depsgraph_get()
        for obj in sorted(objects,key=lambda o:o.name):
            key = obj.parent['joint']
            mat = obj.data.materials[0]
            material = next(i for i,p in enumerate(palette) if p[0]==mat.name)
            deps = obj.evaluated_get(graph)
            mesh = deps.to_mesh()
            mesh.calc_loop_triangles()
            points=[]
            for v in mesh.vertices:
                x,y,z = obj.matrix_local @ v.co
                points.extend(round(a*4096) for a in (x,z,-y))
            index = [j for t in mesh.loop_triangles for j in t.vertices]
            deps.to_mesh_clear()
            assert index and max(index) < len(points)//3
            # Packing object-local indices as bytes saves 50% for small parts.
            fmt = 'B' if len(points)//3<=256 else 'H'
            run = struct.pack('<%dh%d%s'%(len(points),len(index),fmt),*points,*index)
            flags=int(obj.get('fine',False)) | (2 if obj.get('horn',False) else 0)
            output.setdefault(key,[]).append([material,flags,len(points)//3,
                  base64.b64encode(run).decode('ascii')])
            sizes[key]=sizes.get(key,0)+len(index)//3
    finally:
        for m in mirrors:
            m.show_viewport = True
    GAME.parent.mkdir(parents=True,exist_ok=True)
    GAME.write_text(json.dumps(output, separators=(',',':'))+'\n')
    print('Half-mesh triangles:', sizes, '| Packed bytes:', GAME.stat().st_size)


if 'export' not in sys.argv:
    workshop()
    sirocco()
    twins(False)
    twins(True)
    hart()
    newt()
    regent()
    pincers()
    notes=bpy.data.texts.new('Read me • Joint assembly')
    notes.write("Astra’s World  •  The Tide Court\n\n"
                "The empty at the root of each collection controls display placement only.\n"
                "Edit mesh surfaces, bevels and the control points of the gold threads.\n"
                "The game mirrors the positive half. Keep the mirror modifier last.\n"
                "Set the fine property on minute ornament to hide it at low detail.\n"
                "The horn property bypasses the moving shoulder hinge of the rays.\n"
                "For export instructions see Tools/Blender/beasts.py.\n")
    for area in bpy.context.screen.areas:
        if area.type == 'VIEW_3D':
            area.spaces.active.overlay.show_extras=False
            area.spaces.active.shading.color_type='MATERIAL'
            area.spaces.active.shading.show_cavity=True
            view=area.spaces.active.region_3d
            view.view_rotation=(.7933533,.6087614,0.,0.)
            view.view_distance=17.94
            view.view_perspective='ORTHO'
    BLEND.parent.mkdir(parents=True,exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND),compress=True)
export()
