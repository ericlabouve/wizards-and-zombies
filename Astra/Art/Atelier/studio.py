"""Nightward • independent character study. No game bank or rig imports.
Run Blender in background mode with -P studio.py -- <look> [<shot> ...].
"""
from pathlib import Path
import bpy,sys,os,math
from mathutils import Vector as V
from math import sin,cos,pi,tau
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here))
out=Path(os.getenv('ATELIER_OUT',here.parents[2]/'.web-build/atelier')).resolve()
out.mkdir(exist_ok=True,parents=True)
argv=sys.argv[sys.argv.index('--')+1:]
tag=argv[0]
shots=argv[1:] or ['face']
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
sc.render.engine='CYCLES'
sc.cycles.samples=int(os.getenv('SAMPLES','8'))
sc.cycles.max_bounces=5
sc.cycles.diffuse_bounces=2
sc.cycles.glossy_bounces=3
sc.cycles.use_denoising=True
sc.cycles.use_adaptive_sampling=True
sc.cycles.adaptive_threshold=.028
sc.view_settings.view_transform='AgX'
sc.view_settings.exposure=-.53
sc.view_settings.look='AgX - Medium High Contrast'
sc.render.resolution_percentage=int(os.getenv('SIZE','50'))
sc.render.image_settings.file_format='PNG'
sc.world=bpy.data.worlds.new('Twilight')
sc.world.use_nodes=True
bg=sc.world.node_tree.nodes.get('Background')
bg.inputs[0].default_value=(.105,.105,.17,1)
bg.inputs[1].default_value=.36
def light(name,p,q,size,power,color):
    data=bpy.data.lights.new(name,'AREA')
    data.energy=power
    data.size=size
    data.shape='DISK'
    data.color=color
    ob=bpy.data.objects.new(name,data);sc.collection.objects.link(ob)
    ob.location=p;ob.rotation_euler=(V(q)-V(p)).to_track_quat('-Z','Y').to_euler()
    return ob
def camera(name):
    camera=bpy.data.objects.new(name,bpy.data.cameras.new(name))
    sc.collection.objects.link(camera)
    sc.camera=camera
    return camera
bodies=os.getenv('PARTS','face,locks,couture,regent').split(',')
for part in bodies:
    if not (here/(part+'.py')).exists():continue
    collection=bpy.data.collections.new(part.title())
    sc.collection.children.link(collection)
    bpy.context.view_layer.active_layer_collection=bpy.context.view_layer.layer_collection.children[collection.name]
    before=set(sc.objects)
    __import__(part).build()
    for o in set(sc.objects)-before:
        if collection not in o.users_collection:collection.objects.link(o)
        if sc.collection in o.users_collection:sc.collection.objects.unlink(o)
    bpy.context.view_layer.active_layer_collection=bpy.context.view_layer.layer_collection
light('Candlelight',(-2.15,-3.1,3.4),(0,0,1.55),2,285,(1,.79,.665))
light('North window',(1.5,-2,2.1),(0,0,1.56),1.8,72,(.69,.76,1))
light('Violet veil',(1.35,1.45,2.74),(0,0,1.50),1.12,285,(.58,.37,1))
light('Moonlight',(-1.7,.9,2.9),(0,0,1.47),1.4,175,(.60,.77,1))
light('Catchlight',(-.2,-1.1,1.96),(0,0,1.76),.35,5,(1,.88,.74))
light('Bounce',(-.1,-1.6,.5),(0,0,1.11),1.25,21,(.79,.52,.68))
cam=camera('Portrait')
views={
    'study':(19,1.697,1.55,82,2,1520,1740),
    'spell':(27,1.483,2.94,63,6,2192,1720),
    'hero':(22,1.059,5.09,70,3,1808,2400),
    'face':(0,1.791,1.178,93,2,1440,1600),
    'three':(34,1.776,1.205,92,4,1440,1600),
    'profile':(65,1.778,1.242,92,1,1440,1600),
    'back':(156,1.758,1.36,89,8,1440,1600),
    'chest':(14,1.615,2.19,80,2,1520,1792),
    'regalia':(14,1.468,2.97,72,5,1830,1890),
    'full':(-11,1.06,4.96,71,3,1592,2290),
    'front':(2,1.042,4.87,71,3,1592,2290),
    'rear':(171,1.05,4.87,71,4,1592,2290)}
for shot in shots:
    angle,z,distance,lens,pitch,w,h=views[shot]
    cam.data.lens=lens
    a=math.radians(angle);p=math.radians(pitch)
    if 'current' in bodies and shot in ('face','three','chest','profile','regalia','study','spell'):
        z-=.120
    target=V((0,0,z))
    cam.location=target+V((cos(p)*sin(a),-cos(p)*cos(a),sin(p)))*distance
    cam.rotation_euler=(target-cam.location).to_track_quat('-Z','Y').to_euler()
    sc.render.resolution_x=w;sc.render.resolution_y=h
    sc.render.filepath=str(out/(tag+'-'+shot+'.png'))
    if os.getenv('SAVE')=='1' and shot==shots[0]:
        bpy.context.preferences.filepaths.save_version=0
        bpy.ops.wm.save_as_mainfile(filepath=str(out/(tag+'.blend')))
    if os.getenv('SKIP')!='1':bpy.ops.render.render(write_still=True)
