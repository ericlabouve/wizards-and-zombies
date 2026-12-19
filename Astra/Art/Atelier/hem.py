"""Optional atelier study. Call rig() after couture.build().

A shared, rest-space lattice carries the train, floating tabard panels,
free end of the sash, embroideries, welts and jewels. Clasped accessories,
trousers, boots and upper garments do not inherit this deformer. Motion
is stored entirely in the .blend as ordinary animated shape keys.
"""
from math import sin, cos, tau, atan2
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree
import bpy

PERIOD=180
NAME='Court • skirt wind'
BASES={'Dress Long coat','Dress Folded over','Dress Front fall','Dress Sash fall'}
EMBROIDERY={'Dress Morning star','Dress Button','Braid'}


def _targets(scene):
    # Locate trim by distance to the actual folded surfaces. Height alone
    # would attach the knots on the riding boots and the staff-side glove.
    wardrobe=[o for o in scene.objects if o.type in {'MESH','CURVE'} and
              o.active_material and o.active_material.name.startswith('Dress ') and
              o.name.split('.')[0] in BASES|EMBROIDERY]
    bases=[o for o in wardrobe if o.name.split('.')[0] in BASES]
    if not bases:return []
    graph=bpy.context.evaluated_depsgraph_get()
    vertices=[];triangles=[]
    for o in bases:
        src=o.evaluated_get(graph)
        data=src.to_mesh(preserve_all_data_layers=False,depsgraph=graph)
        try:
            data.calc_loop_triangles()
            start=len(vertices)
            triangles.extend(tuple(start+j for j in t.vertices)for t in data.loop_triangles)
            vertices.extend(o.matrix_world@v.co for v in data.vertices)
        finally:src.to_mesh_clear()
    surface=BVHTree.FromPolygons(vertices,triangles,all_triangles=True)
    result=list(bases)
    for o in wardrobe:
        if o in bases:continue
        kind=o.name.split('.')[0]
        if kind=='Dress Morning star':
            result.append(o);continue
        if o.type=='CURVE':
            points=o.data.splines[0].points
            sample=[o.matrix_world@points[round((len(points)-1)*t)].co.xyz for t in (.15,.49,.85)]
        else:
            sample=[o.matrix_world@(sum((V(p)for p in o.bound_box),V())/8)]
        if max(v.z for v in sample)>.978:continue
        if all(surface.find_nearest(v,.013)[0]is not None for v in sample):
            result.append(o)
    return result


def _woven(targets):
    # Blender's Object coordinate is post-deformation. Bind the patterned
    # weave to its pre-deformation surface via unnormalized Generated space.
    # Do this only on the garment, never on a material shared with the arms.
    copies={}
    for o in targets:
        if o.type!='MESH':continue
        original=o.active_material
        if not any(n.type=='TEX_IMAGE' for n in original.node_tree.nodes):continue
        if original not in copies:
            mat=original.copy()
            mat.name=original.name+' • stitched'
            nodes=mat.node_tree
            for node in nodes.nodes:
                if node.type!='TEX_COORD':continue
                for link in list(node.outputs['Object'].links):
                    nodes.links.new(node.outputs['Generated'],link.to_socket)
            copies[original]=mat
        o.data.use_auto_texspace=False
        o.data.texspace_size=(.5,.5,.5)
        o.data.texspace_location=(.5,.5,.5)
        o.active_material=copies[original]


def _smooth(q):
    q=max(0,min(1,q))
    return q*q*(3-2*q)


def _shape(p):
    x,y,z=p
    # Zero weight at the belt with two completely pinned control rows.
    # Outer corners carry more of the crosswind than the heavier tabard.
    drop=_smooth((.945-z)/.844)
    back=_smooth((y+.246)/.434)
    edge=_smooth((abs(x)-.076)/.29)
    reach=(.541+.297*back+.162*edge)*drop
    # The sash and front fall catch a separate eddy. Let them swing
    # sideways but always keep a clear air gap in front of the legs.
    hem=drop*drop*(.71+.29*edge)
    angle=atan2(x,y+.005)
    drift=V((.126*reach,.106*reach*back,.046*hem))
    twist=V((y,-x,.048*x))*reach*.138
    flutter=V((.021*edge,.037*back-.015,.034))*hem
    # Broad travelling pressure waves. A second shorter, transverse wave
    # travels in the opposite direction, delayed at the heavier back seam.
    side=V((.053*reach,.019*reach*back,.014*hem))
    under=V((.026,-.029,.012))*drop*(1-back)
    f=(.873-z)*4.29-.771*x+.53*back
    g=(.862-z)*6.72+1.46*x-.8*back
    r=4.03*angle-2.54*z+1.62*back
    return (drift,twist,side*cos(f),-side*sin(f),under*cos(g),-under*sin(g),
            flutter*cos(r),flutter*sin(r))


def _weights(frame):
    t=tau*((frame-1)%PERIOD)/PERIOD
    strength=.459+.243*sin(t-.54)+.172*sin(2*t+.377)+.087*cos(3*t-.317)
    roll=.42*sin(t-.84)+.392*cos(2*t-.112)+.138*sin(3*t+.874)
    a=2*t-.24+.175*sin(3*t-.04)
    b=3*t+.54+.23*sin(t+.814)
    c=5*t+.476+.42*sin(2*t)
    return (strength,roll,.76*sin(a),.76*cos(a),.718*sin(b),.718*cos(b),
            (.347+.29*strength)*sin(c),(.347+.29*strength)*cos(c))


def rig():
    scene=bpy.context.scene
    if NAME in scene.objects:return scene.objects[NAME]
    targets=_targets(scene)
    if not targets:return None
    _woven(targets)
    cage=bpy.data.lattices.new(NAME)
    obj=bpy.data.objects.new(NAME,cage)
    scene.collection.objects.link(obj)
    cage.points_u=13;cage.points_v=13;cage.points_w=13
    cage.interpolation_type_u='KEY_BSPLINE'
    cage.interpolation_type_v='KEY_BSPLINE'
    cage.interpolation_type_w='KEY_BSPLINE'
    obj.location=(0,.126,.523)
    obj.scale=(1.281,1.442,1.284)
    obj.hide_render=True
    obj.display_type='WIRE'
    obj.hide_set(True)
    bpy.context.view_layer.update()
    obj.shape_key_add(name='Basis')
    labels=('Crosswind','Turn','Gather A','Gather B','Sash A','Sash B','Edge A','Edge B')
    keys=[obj.shape_key_add(name=label,from_mix=False)for label in labels]
    for k in keys:k.slider_min=-1.;k.slider_max=1.
    to_local=obj.matrix_world.inverted().to_3x3()
    for j,dot in enumerate(cage.points):
        for k,delta in zip(keys,_shape(obj.matrix_world@dot.co)):
            k.data[j].co=dot.co+to_local@delta
    for frame in range(1,PERIOD+2):
        for key,value in zip(keys,_weights(frame)):
            key.value=value
            key.keyframe_insert(data_path='value',frame=frame,group='Court wind')
    for o in targets:
        modifier=o.modifiers.new('Wind at the hem','LATTICE')
        modifier.object=obj
    obj['pieces']=len(targets)
    scene.render.fps=24;scene.render.fps_base=1.
    scene.frame_start=1;scene.frame_end=PERIOD
    scene.frame_set(scene.frame_current)
    return obj
