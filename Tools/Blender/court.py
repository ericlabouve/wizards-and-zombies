"""Astra's World • the bronze court, in Blender 5.3.1

Regenerate with Blender -b --factory-startup --python Tools/Blender/court.py
To publish edits from the saved master, open Court.blend in background
mode and append --python Tools/Blender/court.py -- --export-only.
Move the empty display stands freely. Each child's local transform is
relative to its stand and becomes part of the corresponding joint.
"""
import base64
import json
import struct
import sys
from math import sin, cos, pi, tau, exp, sqrt, atan2
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
BLEND = ROOT / "Art/Astra/Court.blend"
GAME = ROOT / "Web/Art/Court.json"
PALETTE = {
    'black': 0x09090b, 'iron': 0x34353a, 'bronze': 0x855135,
    'brass': 0xa56e43, 'edge': 0xdca676, 'oxide': 0x435652,
    'ivory': 0xe2d7c6, 'ash': 0x9a8f81, 'fire': 0xffbf72,
    'bone': 0xdfd2bd, 'root': 0xa08b73, 'meat': 0x762138,
    'scale': 0x858abe, 'plate': 0x525881, 'ice': 0xd2fbff,
    'split': 0x867fea, 'glacier': 0x50deff, 'ghost': 0x6effda,
}
scene = bpy.context.scene
materials = {}


def xyz(p):
    """Three Y-up, facing +Z → Blender Z-up, facing -Y."""
    x, y, z = p
    return x, -z, y


def bay(name):
    global group
    group = bpy.data.collections.new(name)
    scene.collection.children.link(group)


def stand(name, location, size=1):
    global anchor
    anchor = bpy.data.objects.new(name, None)
    anchor["court_part"] = name
    anchor.empty_display_size = .025
    anchor.location = xyz(location)
    anchor.scale = (size,)*3
    group.objects.link(anchor)


def mount(data, name, shade, detail=False):
    obj = bpy.data.objects.new(name, data)
    group.objects.link(obj)
    obj.parent = anchor
    data.materials.append(materials[shade])
    obj.color = materials[shade].diffuse_color
    obj['engraving'] = detail
    return obj


def mesh(name, shade, points, faces, smooth=0, detail=False):
    data = bpy.data.meshes.new(name)
    data.from_pydata([xyz(p) for p in points], [], faces)
    data.validate()
    data.update()
    for f in data.polygons:
        f.use_smooth = True
    obj = mount(data, name, shade, detail)
    if smooth:
        mod = obj.modifiers.new('Hand-burnished ridges', 'SUBSURF')
        mod.levels = smooth
        mod.render_levels = smooth + 1
    return obj


def patch(name, shade, cols, rows, point, smooth=0, cut=None, detail=False):
    vertices = [point(i/cols, j/rows) for j in range(rows+1) for i in range(cols+1)]
    faces = []
    for j in range(rows):
        for i in range(cols):
            if cut and cut(i, j):
                continue
            n = j*(cols+1)+i
            faces.append((n, n+1, n+cols+2, n+cols+1))
    return mesh(name, shade, vertices, faces, smooth, detail)


def wire(name, shade, points, radius, end=1, detail=False, loop=False):
    """Editable tapered Bezier contours with elliptical-looking shoulders."""
    data = bpy.data.curves.new(name, 'CURVE')
    data.dimensions = '3D'
    data.resolution_u = 2
    data.render_resolution_u = 6
    data.bevel_depth = radius
    data.bevel_resolution = 0
    data.render_resolution_v = 3
    spline = data.splines.new('BEZIER')
    spline.bezier_points.add(len(points)-1)
    spline.use_cyclic_u = loop
    for i, p in enumerate(spline.bezier_points):
        p.co = xyz(points[i])
        p.radius = 1+(end-1)*i/(len(points)-1)
        p.handle_left_type = p.handle_right_type = 'AUTO'
    return mount(data, name, shade, detail)


def jewel(name, shade, p, radius, height, depth, n=8, detail=False):
    x, y, z = p
    vertices = [(x+radius*sin(k*tau/n), y+height*cos(k*tau/n), z) for k in range(n)]
    vertices.extend([(x,y,z+depth), (x,y,z-depth)])
    return mesh(name, shade, vertices, [(k,(k+1)%n,n) for k in range(n)] +
                [((k+1)%n,k,n+1) for k in range(n)], detail=detail)


def prior():
    bay('I   •   Bell Prior')
    stand('belfry', (-4.6, 1.34, 0), 1.1)
    # One of eight panels. The negative space in the middle clears the vents.
    def panel(u, v, lip=0):
        a = (u-.5)*(.72-.39*sin(v*pi)**6)
        r = .798-.18*v+.046*sin(v*pi)+lip
        y = -.24+.799*v-.061*cos(a*9)*sin(v*pi)
        return r*sin(a),y,r*cos(a)
    def flange(u,v):
        a = (u-.5)*.787
        r = .64+.037*sin(v*pi)-.089*v+.021*cos(a*14)**4
        return r*sin(a),.488+.203*v,r*cos(a)
    patch('Pressed crown', 'bronze', 9, 4, flange, 1)
    wire('Gilded lip', 'edge', [flange(i/6,.26) for i in range(7)], .014)
    for s in [-1, 1]:
        k = (s+1)/2
        wire('Bell stay', 'brass', [panel(k,j/7) for j in range(8)], .029, .67)
        coords = [(0,.0),(.19,.089),(.38,.121),(.41,.217),(.277,.282),
                  (.144,.247),(.191,.179),(.244,.207)]
        wire('Tide scroll', 'edge', [panel(abs(k-u),v,.012) for u,v in coords], .016, .27)
        wire('Leaf vein', 'oxide', [panel(abs(k-u),v,.008) for u,v in
             [(0,.99),(.33,.931),(.402,.783),(.279,.697),(.159,.76),(.236,.83)]], .019, .36, True)
    jewel('Stud', 'edge', panel(.5,.913), .047,.081,.043)

    stand('shellGuard', (-3.14,1.63,0),1.6)
    # Serrated shell pauldron. Recessed convergent channels follow
    # each ridge of the overlapping scallop, including the broken edge.
    def scallop(u,v,d=0):
        a = (u-.5)*2.71
        seam = cos(u*tau*5)
        r = .092+.385*sin(v*pi*.69)+.033*seam*v+d
        return (sin(a)*r, .212-.563*v**1.32+.026*v*v*seam, cos(a)*r+.082)
    patch('Pilgrim shell', 'bronze', 20, 6, scallop, 1)
    for i in range(6):
        wire('Raised fluting', 'edge' if i%2 else 'oxide',
             [scallop(i/5,j/6,.008) for j in range(7)], .023,.41)
    wire('Scalloped rim','brass',[scallop(i/20,.985,.008) for i in range(21)],.022)
    for s in [-1,1]:
        wire('Wave crest','brass',[(0,.128,.421),(.191*s,.186,.37),
             (.373*s,.049,.248),(.297*s,-.057,.378),(.241*s,.018,.42)],.024,.28)
    jewel('Shoulder seal','edge',(0,-.031,.532),.071,.152,.046)
    jewel('Shoulder enamel','oxide',(0,-.032,.559),.043,.109,.032)

    stand('bellSpur',(-3.19,.681,0),1.6)
    # Teeth of the mouth point through the torn hem.
    patch('Flensed bronze','oxide',5,6,lambda u,v:(
        (u-.5)*.251*(1-v)**.71+.059*v*v,-.271*v,.042*sin(pi*u)+.109*v*v),1)
    wire('Cracked gilt edge','edge', [(-.109,0,0),(-.06,-.133,.036),(.057,-.269,.113)],.019,.221)


def astronomer():
    bay('V   •   The Last Astronomer')
    # Sculpted facial planes directly over the porcelain shell. Pursed
    # mouth, philtrum, upper eyelids and a swept nasal arch share a cage.
    stand('icon', (-1.86,1.29,0),2.35)
    def press(u,v):
        y = -.326+.699*v
        w = .233*(max(.003,sin(pi*v))**.468)*(.701+.461*v)
        x = (2*u-1)*w
        def g(xc, yc, rx, ry):
            return exp(-((abs(x)-xc)/rx)**2-((y-yc)/ry)**2)
        z = .361-.079*(2*u-1)**2-.17*y*y
        z += .026*g(.122,-.029,.076,.049)+.018*g(.109,.102,.089,.032)
        z -= .028*g(.107,.051,.067,.026)+.018*g(.145,-.106,.063,.061)
        z += .071*g(0,-.053,.029,.101)+.017*g(.026,-.069,.026,.019)
        z += .023*g(.029,-.149,.039,.013)+.017*g(0,-.178,.057,.015)
        z += .013*g(0,-.24,.074,.044)+.007*g(.013,-.116,.007,.029)
        return x,y,z
    patch('Death porcelain','ivory',20,34,press,1)
    for s in [-1,1]:
        def trace(u,v):
            x,y,z = press(.5+s*u*.5,v)
            return x,y,z+.007
        wire('Pressed eyelid','ash',[trace(*p) for p in
             [(.129,.553),(.295,.565),(.478,.574),(.691,.572),(.869,.557)]],.012,.13)
        wire('Sooted lashes','black',[trace(*p) for p in
             [(.144,.542),(.321,.536),(.563,.539),(.776,.555)]],.009,.214)
        wire('Broken porcelain','bronze',[trace(*p) for p in
             [(.569,.538),(.531,.478),(.625,.451),(.579,.409),(.687,.373),(.547,.243)]],.004,.28,True)
        wire('Lip seam','iron',[trace(.33*i/4,.228-.004*cos(1.4*i)) for i in range(5)],.005,.193)
        wire('Nostril','iron',[trace(.061,.355),trace(.125,.353),trace(.155,.359)],.004,.313)
    for i in range(3):
        x,y,z = press(.5,.691+i*.076)
        jewel('Forehead stitch','brass',(x,y,z+.003),.019,.024,.012)

    stand('meridian',(-.57,1.224,0),2.13)
    # Etched pierced armillary finial fits a single sector of the halo.
    def spindle(u,v):
        x = (u-.5)*(.17*sin(pi*v)**.8+.011)
        return x,.797+.377*v,.019+.036*sin(pi*u)*sin(pi*v)
    patch('Astrolabe spade','bronze',4,8,spindle,0,
          lambda i,j: i in (1,2) and j in (3,4))
    for s in [-1,1]:
        wire('Astrolabe curl','edge',[(0,.891,.063),(.091*s,.987,.049),(.118*s,.925,.05),
             (.179*s,.901,.047),(.195*s,.954,.041),(.137*s,.968,.042)],.011,.45)
    jewel('Cardinal point','edge',(0,1.081,.05),.036,.123,.018)

    stand('orbital',(-.57,.932,0),1.69)
    def planet(u,v):
        a = u*tau
        radius = .17+.279*v+.026*sin(8*a)*sin(v*pi)
        return radius*sin(a),radius*cos(a),.228+.02*cos(8*a)*sin(v*pi)
    patch('Skeleton wheel','oxide',48,3,planet,0,lambda i,j:j==1 and i%6!=0)
    for k in range(8):
        a=k*tau/8
        def polar(t,r):
            return sin(a+t)*r, cos(a+t)*r,.268
        wire('Enamel winding','edge',[polar(0,.158),polar(.14,.224),polar(.244,.346),
             polar(.12,.424),polar(-.09,.381),polar(-.069,.283),polar(.048,.318)],.013,.338)
        jewel('Winding pin','brass',polar(0,.342),.029,.029,.019,6)


def keeper():
    bay('VI   •   The Last Hour')
    stand('diadem',(1.71,.306,0),1.657)
    # Layered, perforated sun rays wrapped around the brow.
    def crest(u,v):
        a=(u-.5)*2.593
        r=.326+.146*v+.073*(cos(a*6)**6)*v
        return r*sin(a),.077+r*cos(a),.241-.217*sin(a)**2-.13*v
    patch('Brow circlet','bronze',36,4,crest,1,lambda i,j:j==2 and i%6 in (1,2,3))
    for k in (0,.958):
        wire('Circlet rim','edge',[crest(i/24,k) for i in range(25)],.016)
    for s in [-1,1]:
        wire('Orbital arch','brass',[(0,.21,.354),(.112*s,.329,.319),(.287*s,.354,.217),
             (.418*s,.25,.071),(.296*s,.201,.157)],.024,.641)
        wire('Swept spire','edge',[(0,.441,.19),(.169*s,.585,.126),(.29*s,.754,.014),
             (.248*s,.875,-.08)],.029,.061)
        for k in range(1,4):
            x,y,z = crest(.5+s*.121*k,.71)
            jewel('Sunburst prong','edge',(x,y+.037,z),.049,.129,.036)
    jewel('Forehead bezel','brass',(0,.357,.281),.119,.218,.043)
    jewel('Enamel','oxide',(0,.357,.322),.076,.152,.031)
    jewel('Wick','fire',(0,.354,.352),.024,.103,.017)

    stand('verge',(1.676,-1.358,0),1.23)
    # Openwork corners fill the negative space between fingers and rim.
    for s in [-1,1]:
        wire('Escapement','brass',[(.063*s,1.437,-.052),(.197*s,1.697,-.046),(.414*s,1.891,-.02),
             (.479*s,1.941,.021),(.351*s,1.948,.042),(.266*s,1.853,.026),
             (.323*s,1.818,.006),(.36*s,1.867,.034)],.025,.318)
        wire('Regulator','edge',[(.131*s,1.924,.043),(.227*s,1.988,.064),
             (.239*s,2.089,.053),(.119*s,2.123,.019)],.014,.65,True)
        jewel('Hour leaf','brass',(.203*s,2.061,.017),.043,.156,.037,6)

    stand('pendant',(1.616,1.114,0),1.5)
    def drop(u,v):
        return (.5-u)*(.204+.263*sin(v*pi))*(1-v)**.74,-.78*v,.086*sin(u*pi)*sin(v*pi)
    patch('Belt pendant','bronze',6,8,drop,1)
    for s in [-1,1]:
        wire('Relief','edge',[(0,-.051,.02),(.122*s,-.246,.061),(.031*s,-.502,.062),
             (0,-.747,.014)],.018,.21)
    jewel('Bloodstone','oxide',(0,-.299,.074),.071,.223,.046)


def rime():
    bay('VI   •   Rime')
    stand('cheek',(3.646,1.341,0),2.14)
    # A swept cheek blade slots beneath each pair of eyes. Its central
    # ridge casts into two shallow hollows along the blade.
    def blade(u,v):
        q=2*u-1
        r=.137*(1-v)**.482
        ridge=exp(-(q/.241)**2)
        return (.309+.294*v+.09*sin(pi*v)+r*(.163*ridge-.401*q*q),
                -.031+.336*v*v+q*r,.581-1.016*v+.078*q)
    patch('Glacial cheek','plate',8,8,blade,1)
    for u in (.061,.499,.94):
        wire('Crystal line','ice' if u==.499 else 'scale',[blade(u,j/7) for j in range(8)],.021,.144)
    for j in range(3):
        x,y,z = blade(.623,.258+j*.146)
        jewel('Fracture','glacier',(x+.012,y,z),.034,.053,.081,5)

    stand('scute',(4.126,.461,0),2.197)
    # Overlapping dorsal shields are instanced in joint space along
    # the back and the six shanks. Two thirds are lost in the return.
    def tile(u,v):
        q=2*u-1
        radius=(.12+.132*sin(pi*v))*(1-v)**.638
        return q*radius,.063*sin(pi*v)+.047*sin(pi*u)+.118*v**3,.087-.414*v+.067*q*q
    patch('Lanceolate scute','scale',6,6,tile,1)
    wire('Sharp keel','ice',[tile(.5,j/6) for j in range(7)],.024,.039)
    for i in (0,1):
        wire('Inlaid seam','plate',[tile(i,j/6) for j in range(7)],.018,.097)

    stand('frostLock',(4.741,1.148,0),1.998)
    def latch(u,v):
        r=.058+.172*v+.046*sin(tau*u*8)**4*v
        return r*cos(tau*u),r*sin(tau*u),.076-.061*v+.009*cos(8*tau*u)
    patch('Collar rose','brass',48,4,latch,0,lambda i,j:j==2 and i%6 in (1,2,3))
    for k in range(8):
        a=k*tau/8
        wire('Lock leaf','edge',[(cos(a+t)*r,sin(a+t)*r,.063) for t,r in
              [(0,.048),(.119,.125),(.044,.214),(-.152,.221),(-.217,.161),(-.079,.142)]],.011,.422)
    jewel('Glacial lens','glacier',(0,0,.073),.062,.062,.057)


def remains():
    bay('After the eclipse   •   Reliquaries')
    stand('suture',(-4.54,-.887,0),2.98)
    # Broken shell of a funereal mask. The orbital notch preserves
    # the original sockets and the movable jaw under the upper teeth.
    def face(u,v):
        x=(u-.5)*.534*(.929+.072*sin(v*pi)-.521*v**3)
        y=.062+.307*v+.089*abs(2*u-1)**1.57
        z=.328-.113*(x/.253)**2-.206*v**3
        return x,y,z
    patch('Cracked brow','root',16,8,face,1,lambda i,j:
          i==3 and j<=3 or (i==11 and j>=5) or (i<2 and j>=4))
    for s in [-1,1]:
        wire('Supraorbital ridge','bone',[(0,.075,.343),(.088*s,.086,.35),(.203*s,.128,.301),
             (.267*s,.086,.208),(.244*s,-.012,.164)],.026,.802)
        wire('Temporal arch','root',[(.206*s,.099,.282),(.249*s,.122,.153),(.237*s,.074,.024),
             (.189*s,-.069,.059)],.029,.454)
        wire('Malar spur','bone',[(.119*s,-.126,.277),(.184*s,-.067,.295),(.236*s,-.049,.198),
             (.237*s,.03,.107)],.022,.611)
    wire('Hairline','iron', [face(u,v) for u,v in
         [(.633,.892),(.69,.641),(.603,.529),(.66,.374),(.582,.229),(.71,0)]],.005,.083)
    for k in range(4):
        x,y,z=face(.625,.138+.156*k)
        wire('Surgical clip','brass',[(x-.031,y,z+.001),(x,y+.004,z+.009),
             (x+.037,y-.007,z-.006)],.006,.977)

    stand('ribHook',(-3.216,-.091,0),2.219)
    # Rib-shaped torn scapula with an exposed path of decaying fibres.
    def hook(u,v):
        q=u*2-1
        x=(.25+.087*sin(pi*v))*q*(1-v)**.594
        return x-.09*v*v,-.528*v+.107*q*q,.121*sin(u*pi)+.09*v
    patch('Scapula','root',6,6,hook,1,lambda i,j:i==4 and j==1)
    for u in [.017,.499,.963]:
        wire('Calcification','bone',[hook(u,j/6) for j in range(7)],.027,.084)
    for j in range(5):
        x,y,z=hook(.539+.08*j,.081)
        wire('Striation','meat' if j%2 else 'root',[(x,y,z),(x+.058,y-.237,z+.108),
             (x-.031,y-.498+.069*sin(4.12*j),z+.022)],.022,.042)

    stand('thorn',(-1.859,-.99,0),2.293)
    def thorn(u,v):
        q=u*2-1
        radius=.117*(1-v)**.793
        return radius*q+.194*v*v,.419*v,.051*(1-q*q)+.109*v*sin(v*pi)
    patch('Polar horn','bone',5,6,thorn,1)
    wire('Cracked keel','root',[thorn(.39,i/6) for i in range(7)],.023,.064)
    for i in range(4):
        wire('Frost trace','ice',[thorn(u,.054+.097*i+.046*u) for u in (.01,.26,.49,.77,.99)],
             .009,.537,True)


def regalia():
    bay('I   •   Tidal mallet')
    stand('striker',(0,0,0))
    def band(u,v):
        a=(u-.5)*pi/3
        r=.435+.017*v+.018*sin(pi*v)+.009*cos(12*a)
        return r*sin(a),.947+.331*v+.018*cos(12*a),r*cos(a)
    patch('Hammer band','oxide',8,4,band,1,lambda i,j: i in (3,4) and j in (1,2))
    for s in [-1,1]:
        wire('Receding wave','edge',[band(.5+s*u,v) for u,v in
             [(0,.143),(.253,.338),(.428,.542),(.374,.843),(.213,.714),(.317,.599)]],.015,.312)
    jewel('Resonator','brass',(0,1.126,.467),.057,.114,.027)
    jewel('Resonator enamel','fire',(0,1.127,.488),.021,.059,.011)

    bay('V   •   Fingers of time')
    stand('bracer',(0,0,0))
    def cuff(u,v):
        a=(u-.5)*3.78
        r=.086+.045*sin(v*pi)+.019*cos(4*a)
        return r*sin(a),.091-.358*v+.067*v*cos(a*4),r*cos(a)
    patch('Bracer','bronze',12,4,cuff,1)
    for j in range(1,6):
        wire('Bracer piping','edge',[cuff(j/6,i/5) for i in range(6)],.009,.52)
    wire('Bracer lip','brass',[cuff(i/16,.96) for i in range(17)],.013)
    jewel('Bracer seal','oxide',(0,-.057,.151),.033,.078,.024)
    jewel('Bracer lens','edge',(0,-.057,.162),.019,.043,.022)
    stand('talon',(0,0,0))
    def nail(u,v):
        q=2*u-1
        r=.045*(1-v)**.716
        return q*r,.038+.162*v-.043*q*q*(1-v),.034*sin(u*pi)-.118*v*v
    patch('Claw vane','bone',5,6,nail,1)
    wire('Gold repair','brass',[nail(.5,k/6) for k in range(7)],.006,.141)

    bay('VI   •   Keeper and Rime')
    stand('mantle',(0,0,0))
    def pennant(u,v):
        q=2*u-1
        x=.172*max(0,1-v)**.68*q
        y=-.879*v+.129*q*q*(1-v)+.126*v**5*sin(19*u)
        z=.086*sin(4*pi*u+1.3*v)+.126*sin(pi*v)+.118*v*v
        return x,y,z
    patch('Gorget lappet','oxide',11,10,pennant,1,lambda i,j:
          j>5 and i in (3,9) or i==6 and j in (4,5))
    for u in (.068,.488,.939):
        wire('Gorget trim','edge',[pennant(u,k/8) for k in range(9)],.013,.189)

    stand('sail',(0,0,0))
    # Folded mineral pinnae. All struts and the fragile membrane bend
    # together on Rime's gill joints as the breath attack starts.
    def tip(u,v):
        q=2*u-1
        r=.119*(1-v)**.624
        return .527*v+.024*cos(7*u)*v,.273*v*v+q*r,.052*sin(u*pi)-.44*v
    patch('Aurora blade','split',6,7,tip,1)
    wire('Iridescent ridge','ice',[tip(.5,k/7) for k in range(8)],.017,.072)
    for u in (.043,.959):
        wire('Pinna edge','glacier',[tip(u,k/7) for k in range(8)],.009,.132)


def arrange():
    # Present the original control surfaces together as an editable
    # model sheet. The exporter ignores all display transforms.
    bays = [
        ('belfry','shellGuard','bellSpur','striker','suture'),
        ('icon','meridian','orbital','bracer','talon'),
        ('diadem','verge','pendant','mantle','ribHook'),
        ('cheek','scute','frostLock','sail','thorn')
    ]
    bay('Workshop   •   labels')
    bpy.context.view_layer.update()
    for j, row in enumerate(bays):
        for i, name in enumerate(row):
            stand=bpy.data.objects[name]
            points=[obj.matrix_local @ Vector(v) for obj in stand.children for v in obj.bound_box]
            mid=Vector([(min(p[k] for p in points)+max(p[k] for p in points))*.5 for k in range(3)])
            size=min(10,1.64/max(max(p.x for p in points)-min(p.x for p in points),
                     max(p.z for p in points)-min(p.z for p in points)))
            x,z=(i-2)*2.23,(1.5-j)*2.21+.146
            stand.scale=(size,)*3
            stand.location=Vector((x,0,z))-mid*size
            label=bpy.data.curves.new(name+' label','FONT')
            label.body=''.join(' '+ch if ch.isupper() else ch for ch in name).upper()
            label.align_x='CENTER'
            label.size=.127
            label.space_character=1.24
            tag=bpy.data.objects.new(label.name,label)
            tag.rotation_euler.x=pi/2
            tag.location=(x,-.093,z-1.059)
            label.materials.append(materials['edge'])
            group.objects.link(tag)


def prepare():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    global scene
    scene=bpy.context.scene
    scene.name="The Bronze Court"
    bpy.context.preferences.filepaths.save_version=0
    for key, rgb in PALETTE.items():
        mat = bpy.data.materials.new(key)
        mat.diffuse_color=tuple((((rgb>>n)&255)/255)**2.2 for n in (16,8,0))+(1,)
        mat.metallic=.74 if key in ('bronze','brass','edge','iron') else .119
        mat.roughness=.32 if mat.metallic>.5 else .48
        materials[key]=mat
    prior()
    astronomer()
    keeper()
    rime()
    remains()
    regalia()
    arrange()
    bay("Portrait lighting")
    camera = bpy.data.cameras.new("Court survey")
    eye=bpy.data.objects.new("Court survey",camera)
    group.objects.link(eye)
    eye.location=(0,-16,0)
    eye.rotation_euler=(pi/2,0,0)
    camera.type='ORTHO'
    camera.ortho_scale=11.651
    scene.camera=eye
    scene.render.resolution_x=1800
    scene.render.resolution_y=1390
    scene.world=bpy.data.worlds.new("Twilight")
    scene.world.color=(.026,.03,.052)
    for label,position,color,power in [
        ('Dawn',(-5,-4,4),(1,.733,.452),720),
        ('Skylight',(4,-3,3),(.627,.793,1),556),
        ('Rim',(.5,1,2),(1,.48,.22),943),
    ]:
        data=bpy.data.lights.new(label,'AREA')
        data.energy=power
        data.color=color
        data.shape='DISK'
        data.size=5
        lamp=bpy.data.objects.new(label,data)
        group.objects.link(lamp)
        lamp.location=position
        lamp.rotation_euler=(Vector((0,0,.6))-lamp.location).to_track_quat('-Z','Y').to_euler()
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            space=area.spaces.active
            space.region_3d.view_perspective='CAMERA'
            space.overlay.show_overlays=False
            space.shading.color_type='MATERIAL'
            space.shading.show_cavity=True
    scene['Instructions']='Edit curves or cage vertices under a display stand. Run Tools/Blender/court.py -- --export-only to publish to the game.'
    bpy.context.view_layer.update()
    BLEND.parent.mkdir(parents=True,exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND),compress=True)


def encode(triangles):
    # Cache vertices in traversal order. Integer coordinates use 1/8192
    # of a joint unit and most signed index deltas fit a single byte.
    stream = bytearray()
    lookup = {}
    previous = 0
    for tri in triangles:
        if len(set(tri)) < 3:
            continue
        for point in tri:
            if point not in lookup:
                lookup[point] = len(lookup)
            delta = lookup[point] - previous
            previous = lookup[point]
            n = (delta << 1) ^ (delta >> 31)
            while n >= 128:
                stream.append(128 | (n&127))
                n >>= 7
            stream.append(n)
    payload=bytearray(struct.pack('<H',len(lookup)))
    for point in lookup:
        payload.extend(struct.pack('<hhh',*point))
    payload.extend(stream)
    return base64.b64encode(payload).decode('ascii')


def export():
    graph = bpy.context.evaluated_depsgraph_get()
    parts={}
    for stand in sorted((o for o in scene.objects if 'court_part' in o), key=lambda o:o.name):
        buckets={}
        for obj in sorted(stand.children,key=lambda o:o.name):
            if obj.hide_render or obj.type not in ('CURVE','MESH'):
                continue
            evaluated=obj.evaluated_get(graph)
            geo=evaluated.to_mesh()
            geo.calc_loop_triangles()
            transform=evaluated.matrix_local
            points=[]
            for vert in geo.vertices:
                x,y,z=transform @ vert.co
                points.append(tuple(round(a*8192) for a in (x,z,-y)))
            for tri in geo.loop_triangles:
                shade=geo.materials[tri.material_index].name
                assert shade in PALETTE,shade
                key=('+' if obj.get('engraving') or obj.modifiers.get('Hand-burnished ridges') else '')+shade
                buckets.setdefault(key,[]).append(tuple(points[i] for i in tri.vertices))
            evaluated.to_mesh_clear()
            # Use the unsubdivided control cage in the compact renderer.
            if obj.modifiers.get('Hand-burnished ridges') and not obj.get('engraving'):
                control=obj.data
                control.calc_loop_triangles()
                points=[]
                for vert in control.vertices:
                    x,y,z=transform @ vert.co
                    points.append(tuple(round(a*8192) for a in (x,z,-y)))
                for tri in control.loop_triangles:
                    key='-'+control.materials[tri.material_index].name
                    buckets.setdefault(key,[]).append(tuple(points[i] for i in tri.vertices))
        parts[stand['court_part']]={key:encode(faces) for key,faces in buckets.items()}
        print(stand.name, sum(len(faces) for faces in buckets.values()),'triangles')
    assert len(parts)>=20
    GAME.write_text(json.dumps(parts,separators=(',',':'))+'\n')
    print('Court geometry •', GAME.stat().st_size,'bytes')


if '--export-only' not in sys.argv:
    prepare()
export()
