"""Cook Vesper's world-mapped, rain-worn masonry and panoramic skyline.

Uses original Web/Art sources. See Astra/SurvivalArt.md for invocation.
"""
from pathlib import Path
import shutil
import unreal as u

root=Path(__file__).resolve().parents[2]
source=root/'Web'/'Art'
cache=root/'.web-build'/'Abbey'
cache.mkdir(parents=True,exist_ok=True)
folder='/Game/AstralArt'
lib=u.EditorAssetLibrary
edit=u.MaterialEditingLibrary
tools=u.AssetToolsHelpers.get_asset_tools()
jobs=[]
assets={}
scans={'AbbeyFlags':'abbey-floor','AbbeyCut':'carved-stone','AbbeyBrick':'stone-wall','AbbeyHorizon':'abbey-horizon'}
for label,src in scans.items():
    for normal in ([False] if src.endswith('horizon') else [False,True]):
        name=label+('N' if normal else '')
        assets[name]=normal
        if lib.does_asset_exist(folder+'/'+name):continue
        file=source/(src+('-normal' if normal else '')+'.jpg')
        assert file.is_file()
        path=cache/(name+'.jpg')
        shutil.copyfile(file,path)
        job=u.AssetImportTask()
        for k,v in dict(automated=True,filename=str(path),destination_path=folder,save=True).items():
            job.set_editor_property(k,v)
        jobs.append(job)
if jobs:tools.import_asset_tasks(jobs)
for name,is_normal in assets.items():
    tex=lib.load_asset(folder+'/'+name)
    assert tex,name
    tex.set_editor_property('compression_settings',u.TextureCompressionSettings.TC_NORMALMAP if is_normal else u.TextureCompressionSettings.TC_DEFAULT)
    tex.set_editor_property('srgb',not is_normal)
    tex.set_editor_property('flip_green_channel',is_normal)
    tex.set_editor_property('power_of_two_mode',u.TexturePowerOfTwoSetting.STRETCH_TO_POWER_OF_TWO)
    tex.set_editor_property('never_stream',True)
    for k in ('address_x','address_y'):
        tex.set_editor_property(k,u.TextureAddress.TA_CLAMP if name=='AbbeyHorizon' else u.TextureAddress.TA_WRAP)
    assert lib.save_loaded_asset(tex,False)

def material(name):
    path=folder+'/'+name
    mat=lib.load_asset(path) if lib.does_asset_exist(path) else tools.create_asset(name,folder,u.Material,u.MaterialFactoryNew())
    assert mat
    edit.delete_all_material_expressions(mat)
    mat.set_editor_property('two_sided',True)
    edit.set_material_usage(mat,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    return mat

def node(cls,x,y,**kw):
    n=edit.create_material_expression(m,getattr(u,'MaterialExpression'+cls),x,y)
    assert n,cls
    for key,value in kw.items():n.set_editor_property(key,value)
    return n

def wire(a,b,pin,output=''):
    assert edit.connect_material_expressions(a,output,b,pin),pin

def out(a,slot):
    assert edit.connect_material_property(a,'',getattr(u.MaterialProperty,'MP_'+slot)),slot

def custom(x,y,inputs,length,code):
    pins=[]
    for name in inputs:
        pin=u.CustomInput()
        pin.set_editor_property('input_name',name)
        pins.append(pin)
    n=node('Custom',x,y,inputs=pins,code=code,output_type=getattr(u.CustomMaterialOutputType,'CMOT_FLOAT'+str(length)))
    for name,src in inputs.items():
        if isinstance(src,tuple):wire(src[0],n,name,src[1])
        else:wire(src,n,name)
    return n

def save(mat,*properties):
    edit.recompile_material(mat)
    for prop in properties:
        assert edit.get_material_property_input_node(mat,getattr(u.MaterialProperty,'MP_'+prop)),prop
    assert lib.save_loaded_asset(mat,False)

m=material('M_AbbeyStone')
m.set_editor_property('tangent_space_normal',False)
base=node('VertexColor',-1460,-665)
normal=node('VertexNormalWS',-1880,-43)
face=node('VertexInterpolator',-1475,-38)
wire(normal,face,'VS')
point=node('WorldPosition',-1450,256)
period=node('ScalarParameter',-1470,527,parameter_name='Period',default_value=4.)
# Project along each planar face before sampling. Unlike a triplanar
# blend this takes only two texture samples, including close normal detail.
uv=custom(-1172,177,{'AbbeyPoint':point,'AbbeyFace':face,'AbbeyPeriod':period},2,r"""
float3 a=abs(AbbeyFace);
float2 q=(a.z>=max(a.x,a.y)) ? float2(AbbeyPoint.y,-AbbeyPoint.x)
    : float2(a.x>a.y ? AbbeyPoint.y : AbbeyPoint.x,-AbbeyPoint.z);
return q*(.01/AbbeyPeriod);
""")
brick=node('TextureSampleParameter2D',-891,-264,parameter_name='Dye',texture=lib.load_asset(folder+'/AbbeyBrick'))
stone=node('TextureSampleParameter2D',-891,96,parameter_name='Grain',texture=lib.load_asset(folder+'/AbbeyBrickN'),
           sampler_type=u.MaterialSamplerType.SAMPLERTYPE_NORMAL)
wire(uv,brick,'UVs');wire(uv,stone,'UVs')
paving=node('ScalarParameter',-859,-757,parameter_name='Paving',default_value=0.)
tint=custom(-566,-431,{'Paint':base,'Masonry':(brick,'RGB'),'Paving':paving,'AbbeyPoint':point},3,r"""
// Rain darkens the spandrels. The accumulated lichen is interrupted by
// worn stone on the walkway. World projection keeps it on one course
// across differently stretched lower and upper levels of the same pier.
float3 p=AbbeyPoint*.01;
float g=dot(Masonry,float3(.26,.57,.17));
float k=dot(Paint.rgb,float3(.26,.57,.17));
float w=.5+.24*sin(1.31*p.x+.86*p.y+1.5*p.z)+.18*sin(2.71*p.y-.37*p.x+1.87*p.z);
float moss=saturate((1.74*w-.76+.25*g)*saturate(1.-p.z*.75));
float3 grey=lerp(float3(.78,.92,1.07),float3(.70,.83,1.05),Paving);
float3 materialHue=lerp(grey*g,Masonry,.18);
float val=lerp(.25+k*3.47,.58+k*.93,Paving);
float3 baseTone=materialHue*val;
baseTone*=lerp(float3(.94,.96,1.),float3(.39,.67,.31),moss);
return baseTone;
""")
out(tint,'BASE_COLOR')
light=node('Multiply',-244,-351,const_b=.071)
wire(tint,light,'A')
out(light,'EMISSIVE_COLOR')
grain=custom(-471,80,{'AbbeyFace':face,'Relief':(stone,'RGB'),'Paving':paving},3,r"""
float3 n=normalize(AbbeyFace);
float3 a=abs(n);
float3 along=a.z>=max(a.x,a.y) ? float3(0,1,0) : (a.x>a.y?float3(0,1,0):float3(1,0,0));
float3 down=a.z>=max(a.x,a.y) ? float3(-1,0,0) : float3(0,0,-1);
float3 offset=along*Relief.x+down*Relief.y;
return normalize(n+(.77+.49*Paving)*(offset-n*dot(offset,n)));
""")
out(grain,'NORMAL')
rough=custom(-462,449,{'Masonry':(brick,'RGB'),'Paving':paving,'AbbeyPoint':point},1,r"""
float grain=saturate(2.8*Masonry.g);
float pools=.5+.25*cos(AbbeyPoint.x*.0087+AbbeyPoint.y*.014)+.21*sin(AbbeyPoint.x*.0179);
return lerp(.77-.26*grain,.49-.23*pools-.089*grain,Paving);
""")
out(rough,'ROUGHNESS')
out(node('Constant',-263,673,r=.34),'SPECULAR')
save(m,'BASE_COLOR','NORMAL','ROUGHNESS')
u.log('ASTRA_READY_AbbeyStone')

m=material('M_AbbeyHorizon')
m.set_editor_property('shading_model',u.MaterialShadingModel.MSM_UNLIT)
point=node('WorldPosition',-1478,14)
uv=custom(-1111,19,{'AbbeyPoint':point},2,r"""
float3 q=normalize(AbbeyPoint);
float azimuth=atan2(q.y,q.x);
return float2(abs(2*frac(azimuth*.318309886+.241)-1),saturate(.973-q.z*1.69));
""")
plate=node('TextureSample',-840,-115,texture=lib.load_asset(folder+'/AbbeyHorizon'))
wire(uv,plate,'UVs')
sky=custom(-378,-98,{'AbbeyPoint':point,'Dusk':node('VertexColor',-742,224),'Vista':(plate,'RGB')},3,r"""
float h=normalize(AbbeyPoint).z;
float blend=smoothstep(-.08,.065,h)*(1-smoothstep(.42,.589,h));
return lerp(.66*Dusk.rgb,Vista*1.68+float3(.016,.025,.053)+.073*Dusk.rgb,blend);
""")
out(sky,'EMISSIVE_COLOR')
save(m,'EMISSIVE_COLOR')
u.log('ASTRA_READY_AbbeyHorizon')
