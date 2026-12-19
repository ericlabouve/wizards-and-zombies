"""Cook the marching ash, shifting lava pool and cascade glow. Run pyre.py
in Blender first to generate the terrain control maps, then use UE5.7."""
from pathlib import Path
import shutil
import unreal as u

root=Path(__file__).resolve().parents[2]
cache=root/'.web-build'/'Pyre'
folder='/Game/AstralArt'
lib=u.EditorAssetLibrary
edit=u.MaterialEditingLibrary
tools=u.AssetToolsHelpers.get_asset_tools()
jobs=[]
for name in ('PyreRock','PyreRockN','PyreRoutes','PyreNoise'):
    geo=name.startswith('PyreRock')
    file=cache/(name+('.jpg' if geo else '.tga'))
    if geo:
        shutil.copyfile(root/'Web/Art'/('forest-schist'+('-normal' if name.endswith('N') else '')+'.jpg'),file)
    assert file.is_file(),file
    job=u.AssetImportTask()
    for k,v in dict(automated=True,filename=str(file),destination_path=folder,replace_existing=True,save=True).items():
        job.set_editor_property(k,v)
    jobs.append(job)
tools.import_asset_tasks(jobs)
for name in ('PyreRock','PyreRockN','PyreRoutes','PyreNoise'):
    t=lib.load_asset(folder+'/'+name)
    assert t,name
    compression=u.TextureCompressionSettings
    kind=compression.TC_DEFAULT if name=='PyreRock' else compression.TC_NORMALMAP if name=='PyreRockN' else compression.TC_MASKS
    t.set_editor_property('compression_settings',kind)
    t.set_editor_property('srgb',name=='PyreRock')
    t.set_editor_property('flip_green_channel',name=='PyreRockN')
    t.set_editor_property('never_stream',True)
    for key in ('address_x','address_y'):
        t.set_editor_property(key,u.TextureAddress.TA_CLAMP if name=='PyreRoutes' else u.TextureAddress.TA_WRAP)
    assert lib.save_loaded_asset(t,False)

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


def sample(name,coord,x,y):
    typ=u.MaterialSamplerType
    mode=typ.SAMPLERTYPE_COLOR if name=='PyreRock' else typ.SAMPLERTYPE_NORMAL if name=='PyreRockN' else typ.SAMPLERTYPE_MASKS
    n=node('TextureSample',x,y,texture=lib.load_asset(folder+'/'+name),sampler_type=mode)
    wire(coord,n,'UVs')
    return (n,'RGB')

def scalar(name,x,y,value=0.):
    return node('ScalarParameter',x,y,parameter_name=name,default_value=value)

# World coords are centimetres, with -Z of the simulation along UE +X.
# The sheet across the caldera and the plug at its centre share one mask.
m=material('M_PyreLand')
world=node('WorldPosition',-2150,82)
coords=custom(-1910,0,{'WorldCm':world},2,'return float2(WorldCm.y,-WorldCm.x)*.01;')
clock=scalar('PyreAge',-2100,729)
intensity=scalar('Heat',-1122,619)
gain=scalar('Gain',-1122,872,1.)
tile=node('TextureCoordinate',-1410,-521)
base=sample('PyreRock',tile,-1083,-514)
normal=sample('PyreRockN',tile,-1071,-193)
out(custom(-592,-19,{'AlpineNormal':normal},3,'return normalize(float3(AlpineNormal.xy*.84,AlpineNormal.z));'),'NORMAL')
jit=sample('PyreNoise',custom(-1600,19,{'GroundXY':coords},2,'return GroundXY*.224;'),-1340,42)
f=sample('PyreRoutes',custom(-1125,155,{'GroundXY':coords,'Grit':jit},2,
    'return (GroundXY+(Grit.xy-.5)*.51)/80.+.5;'),-830,136)
eddy=sample('PyreNoise',custom(-1617,452,{'GroundXY':coords,'AgeS':clock},2,
    'return GroundXY*.146+float2(0.,AgeS*.062);'),-1365,492)
tint=custom(-566,-468,{'Rock':base,'Bed':f,'Sand':jit},3,r"""
// Silver ash brightens footpaths without creating a compass or a marker.
float wear=saturate(Bed.g*(1.04+.49*Sand.x)-.29*Sand.x);
float value=dot(Rock,float3(.30,.59,.11));
float3 stone=lerp(float3(.26,.28,.45),float3(.87,.43,.34),.39*Sand.z);
return lerp(stone,float3(1.24,.84,.66),wear)*value*(.58+.83*Sand.y)
       +float3(.059,.036,.019)*wear*Sand.x;
""")
out(tint,'BASE_COLOR')
hot=custom(-411,389,{'Bed':f,'Gravel':jit,'Plume':eddy,'GroundXY':coords,'AgeS':clock,
                     'Blast':intensity,'GainScale':gain},3,r"""
float r=length(GroundXY+float2(0.,2.));
float lip=.73+2.86*Blast-.32*(Gravel.y-.5)-.38*(Plume.g-.5);
float pool=1.-smoothstep(lip-.24,lip+.28,r);
float crust=.67+.37*Plume.x+.119*sin(r*7.-AgeS*4.6+5.*Gravel.g);
float crack=lerp(Bed.r,crust,pool);
float liquid=smoothstep(.31,.87,crack+.22*(Gravel.x-.5));
float heat=liquid*(.32+.92*Plume.r)+crack*crack*crack*(.31+.61*Gravel.z);
float pulse=.94+.11*sin(3.*AgeS-r*1.62+Gravel.r*3.);
float core=Blast*(1.-smoothstep(2.,17.,r));
float3 lava=float3(1.,.063,.004)*(crack*crack+heat*heat*1.32)*pulse;
lava+=float3(.38,.137,.012)*heat*heat*heat*Gravel.g;
lava+=float3(.57,.058,.006)*crack*(.39+Gravel.x*1.44)+float3(2.51,.41,.016)*core*(.052+crack);
return GainScale*lava;
""")
out(hot,'EMISSIVE_COLOR')
out(node('Constant',-253,213,r=.844),'ROUGHNESS')
save(m,'BASE_COLOR','NORMAL','EMISSIVE_COLOR')
u.log('ASTRA_READY_PyreLand')

# The falls and open vent share a noise source but move differently.
for bowl,name in ((False,'M_PyreFall'),(True,'M_PyrePool')):
    m=material(name)
    m.set_editor_property('shading_model',u.MaterialShadingModel.MSM_UNLIT)
    uv=node('TextureCoordinate',-1532,-143)
    age=scalar('PyreAge',-1511,64)
    heat=scalar('Heat',-749,531)
    gain=scalar('Gain',-749,734,1.)
    arg={'Sheet':uv,'AgeS':age}
    a=sample('PyreNoise',custom(-1244,-72,arg,2,
        'return 1.69*Sheet+float2(-.048,.021)*AgeS;' if bowl else
        'return Sheet*float2(2.67,.98)-float2(.1,.276)*AgeS;'),-973,-230)
    b=sample('PyreNoise',custom(-1252,284,dict(arg,Spray=a),2,
        'return 3.4*Sheet+float2(.041,.069)*AgeS+Spray.gb*.1;' if bowl else
        'return Sheet*float2(1.34,1.77)-float2(.028,.483)*AgeS+Spray.rb*.075;'),-974,113)
    out(custom(-496,127,dict(arg,Ash=a,Flow=b,Blast=heat,GainScale=gain),3,r"""
float rim=length(Sheet-.5)*2.;
float surges=.067*sin(rim*29.+Flow.r*8.-AgeS*2.2);
float plate=smoothstep(.3,.58,Flow.g+.28*Ash.b+surges-.18);
float fire=Flow.r*(.52+Ash.b)+.19*Blast;
float3 liquid=lerp(float3(.39,.025,.001),float3(4.89,1.027,.057),smoothstep(.24,.93,fire));
float3 shell=float3(.071,.029,.048)+float3(.17,.046,.01)*Flow.b;
return GainScale*lerp(liquid,shell,.88*plate+.09*smoothstep(.64,1.,rim));
""" if bowl else r"""
float strip=Flow.x+.38*Ash.g;
float edge=abs(Sheet.x-.5)+.137*(Ash.b-.5);
float shell=max(smoothstep(.211,.47,edge),smoothstep(.87,.98,1.-Sheet.y));
float3 magma=lerp(float3(.61,.043,.002),float3(4.02,1.14,.054),smoothstep(.43,1.13,strip));
return GainScale*lerp(magma*(1.+.27*Blast),float3(.069,.024,.029),shell*.97);
"""),'EMISSIVE_COLOR')
    save(m,'EMISSIVE_COLOR')
    u.log('ASTRA_READY_'+name)
