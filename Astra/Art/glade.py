"""Run in Unreal Editor with PythonScriptPlugin and EditorScriptingUtilities.

Use /usr/bin/sips on macOS to transcode the existing, alpha-preserving WebP
atlases to PNG for the UE image importer. See SurvivalArt.md for regeneration.
"""
from pathlib import Path
import unreal as u

folder='/Game/AstralArt'
source=Path(__file__).resolve().parents[2]/'.web-build/Glade'
lib=u.EditorAssetLibrary
edit=u.MaterialEditingLibrary
tools=u.AssetToolsHelpers.get_asset_tools()
atlases=['GladeOak','GladePine','GladeFern']
jobs=[]
for name in atlases:
    if lib.does_asset_exist(folder+'/'+name):continue
    file=source/(name+'.png')
    assert file.is_file(),file
    job=u.AssetImportTask()
    for key,value in dict(automated=True,filename=str(file),destination_path=folder,save=True).items():
        job.set_editor_property(key,value)
    jobs.append(job)
if jobs:tools.import_asset_tasks(jobs)
for name in atlases:
    tex=lib.load_asset(folder+'/'+name)
    assert tex,name
    tex.set_editor_property('address_x',u.TextureAddress.TA_CLAMP)
    tex.set_editor_property('address_y',u.TextureAddress.TA_CLAMP)
    tex.set_editor_property('srgb',True)
    tex.set_editor_property('never_stream',True)
    lib.save_loaded_asset(tex,False)

path=folder+'/M_GladeLeaves'
m=lib.load_asset(path) if lib.does_asset_exist(path) else tools.create_asset(
    'M_GladeLeaves',folder,u.Material,u.MaterialFactoryNew())
assert m
edit.delete_all_material_expressions(m)
m.set_editor_property('two_sided',True)
m.set_editor_property('blend_mode',u.BlendMode.BLEND_MASKED)
m.set_editor_property('opacity_mask_clip_value',.26)
m.set_editor_property('shading_model',u.MaterialShadingModel.MSM_TWO_SIDED_FOLIAGE)
edit.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
def node(name,x,y,**args):
    n=edit.create_material_expression(m,getattr(u,'MaterialExpression'+name),x,y)
    assert n
    for key,value in args.items():n.set_editor_property(key,value)
    return n
def wire(a,b,slot,pin=''):
    assert edit.connect_material_expressions(a,pin,b,slot),slot
def out(a,prop,pin=''):
    assert edit.connect_material_property(a,pin,getattr(u.MaterialProperty,'MP_'+prop)),prop

tex=node('TextureSampleParameter2D',-1260,-180,parameter_name='Dye',texture=lib.load_asset(folder+'/GladeOak'))
out(tex,'OPACITY_MASK','A')
palette=node('Constant3Vector',-1280,-420,constant=u.LinearColor(.86,1.11,1.19,1))
leaves=node('Multiply',-840,-390)
wire(tex,leaves,'A','RGB');wire(palette,leaves,'B')
out(leaves,'BASE_COLOR')
transmission=node('Multiply',-455,-265,const_b=.57)
wire(leaves,transmission,'A')
out(transmission,'SUBSURFACE_COLOR')
moon=node('Multiply',-453,-116,const_b=.13)
wire(leaves,moon,'A')
out(moon,'EMISSIVE_COLOR')
out(node('Constant',-428,83,r=.79),'ROUGHNESS')
out(node('Constant',-436,220,r=.18),'SPECULAR')

# Wind is a snapshot time, not a material Time node. A paused game and
# reduced-motion settings therefore leave every branch still.
inputs={'GladeClock':node('ScalarParameter',-1213,524,parameter_name='Breeze',default_value=0.),
        'Frond':node('VertexColor',-1208,775)}
pins=[]
for label in inputs:
    pin=u.CustomInput()
    pin.set_editor_property('input_name',label)
    pins.append(pin)
sway=node('Custom',-681,610,inputs=pins,output_type=u.CustomMaterialOutputType.CMOT_FLOAT3,code="""
float a=GladeClock+Frond.g*6.283185;
float b=2.47*GladeClock+Frond.b*6.283185;
float bend=Frond.r*saturate(GladeClock*3.0);
return bend*float3(5.28*sin(a)+1.79*sin(b),
    3.98*cos(.84*a)+1.37*sin(1.19*b+1.3),1.38*cos(b)+.82*sin(2.51*b));
""")
for name,source_node in inputs.items():wire(source_node,sway,name)
out(sway,'WORLD_POSITION_OFFSET')
edit.recompile_material(m)
for prop in ['BASE_COLOR','OPACITY_MASK','WORLD_POSITION_OFFSET','SUBSURFACE_COLOR']:
    assert edit.get_material_property_input_node(m,getattr(u.MaterialProperty,'MP_'+prop)),prop
assert lib.save_loaded_asset(m,False)
u.log('ASTRA_READY_GladeLeaves')
