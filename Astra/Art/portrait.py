"""Native shared character shader and full resolution albedo/relief atlases."""
import unreal as u
from pathlib import Path
base=Path(__file__).resolve().parents[2]/'Content/Data'
folder='/Game/AstralArt'
lib=u.EditorAssetLibrary
edit=u.MaterialEditingLibrary
tools=u.AssetToolsHelpers.get_asset_tools()
tasks=[]
for i in range(7):
    for suffix in ('','_normal'):
        name='actor'+str(i)+suffix
        if lib.does_asset_exist(folder+'/'+name):continue
        job=u.AssetImportTask()
        job.set_editor_property('automated',True)
        job.set_editor_property('filename',str(base/(name+'.jpg')))
        job.set_editor_property('destination_path',folder)
        job.set_editor_property('save',True)
        tasks.append(job)
tools.import_asset_tasks(tasks)
for i in range(7):
    for suffix in ('','_normal'):
        tex=lib.load_asset(folder+'/actor'+str(i)+suffix)
        assert tex
        if suffix:
            tex.set_editor_property('compression_settings',u.TextureCompressionSettings.TC_NORMALMAP)
            tex.set_editor_property('srgb',False)
        tex.set_editor_property('address_x',u.TextureAddress.TA_CLAMP)
        tex.set_editor_property('address_y',u.TextureAddress.TA_CLAMP)
        lib.save_loaded_asset(tex,False)
path=folder+'/M_Portrait'
m=lib.load_asset(path) if lib.does_asset_exist(path) else tools.create_asset('M_Portrait',folder,u.Material,u.MaterialFactoryNew())
edit.delete_all_material_expressions(m)
m.set_editor_property('two_sided',True)
edit.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
def node(kind,x,y,**attrs):
    n=edit.create_material_expression(m,getattr(u,'MaterialExpression'+kind),x,y)
    for k,v in attrs.items():n.set_editor_property(k,v)
    return n
def wire(a,b,slot,out=''):
    assert edit.connect_material_expressions(a,out,b,slot)
def output(a,slot):
    assert edit.connect_material_property(a,'',getattr(u.MaterialProperty,'MP_'+slot))
def blend(a,b,y,amt):
    n=node('LinearInterpolate',-420,y)
    wire(a,n,'A')
    wire(b,n,'B','RGB')
    if isinstance(amt,float):n.set_editor_property('const_alpha',amt)
    else:wire(amt,n,'Alpha','A')
    return n
v=node('VertexColor',-620,-126)
white=node('Constant3Vector',-1030,-155,constant=u.LinearColor(1,1,1,1))
flat=node('Constant3Vector',-1030,460,constant=u.LinearColor(0,0,1,1))
albedo=node('TextureSampleParameter2D',-1000,0,parameter_name='Dye',texture=lib.load_asset(folder+'/actor0'))
relief=node('TextureSampleParameter2D',-1000,685,parameter_name='Grain',texture=lib.load_asset(folder+'/actor0_normal'),sampler_type=u.MaterialSamplerType.SAMPLERTYPE_NORMAL)
tint=node('Multiply',-223,0)
wire(blend(white,albedo,62,v),tint,'A')
wire(v,tint,'B')
output(tint,'BASE_COLOR')
intensity=node('Multiply',-608,414,const_b=.43)
wire(v,intensity,'A','A')
n=node('LinearInterpolate',-350,533)
wire(flat,n,'A')
wire(relief,n,'B','RGB')
wire(intensity,n,'Alpha')
output(n,'NORMAL')
output(node('Constant',-256,278,r=.53),'ROUGHNESS')
rim=node('Fresnel',-1120,-480,exponent=4.6,base_reflect_fraction=.018)
light=node('Multiply',-470,-385)
wire(rim,light,'A')
wire(node('Constant3Vector',-796,-357,constant=u.LinearColor(.084,.136,.22,1.)),light,'B')
output(light,'EMISSIVE_COLOR')
edit.recompile_material(m)
lib.save_loaded_asset(m,False)
u.log('ASTRA_READY_Portrait')
