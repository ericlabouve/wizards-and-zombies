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
only_sky='-PyreSkyOnly' in u.SystemLibrary.get_command_line()
only_solstice='-SolsticeOnly' in u.SystemLibrary.get_command_line()
textures=[] if only_solstice else ['PyreVista']
if not only_sky and not only_solstice:textures+=['PyreRock','PyreRockN','PyreRoutes','PyreNoise']
for name in textures:
    geo=name.startswith('PyreRock')
    file=cache/(name+('.jpg' if geo else '.tga'))
    if geo:
        shutil.copyfile(root/'Web/Art'/('forest-schist'+('-normal' if name.endswith('N') else '')+'.jpg'),file)
    assert file.is_file(),file
    job=u.AssetImportTask()
    for k,v in dict(automated=True,filename=str(file),destination_path=folder,replace_existing=True,save=True).items():
        job.set_editor_property(k,v)
    jobs.append(job)
if jobs:tools.import_asset_tasks(jobs)
for name in textures:
    t=lib.load_asset(folder+'/'+name)
    assert t,name
    compression=u.TextureCompressionSettings
    kind=compression.TC_DEFAULT if name=='PyreRock' else compression.TC_NORMALMAP if name=='PyreRockN' else compression.TC_MASKS
    t.set_editor_property('compression_settings',kind)
    t.set_editor_property('srgb',name=='PyreRock')
    t.set_editor_property('flip_green_channel',name=='PyreRockN')
    t.set_editor_property('never_stream',True)
    for key in ('address_x','address_y'):
        t.set_editor_property(key,u.TextureAddress.TA_CLAMP if name=='PyreRoutes' or (name=='PyreVista' and key=='address_y') else u.TextureAddress.TA_WRAP)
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

if not only_sky and not only_solstice:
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

if not only_solstice:
    # The Pyre sky has one procedural terrain lookup and three octaves of
    # sunlight breaking through soot. Preserve the web scene's sun bearing
    # and wind vector. Sample in the dome's world frame to avoid camera roll.
    m=material('M_PyreSky')
    m.set_editor_property('shading_model',u.MaterialShadingModel.MSM_UNLIT)
    point=node('WorldPosition',-2128,-143)
    age=scalar('PyreAge',-2111,421)
    heat=scalar('Heat',-790,573)
    gain=scalar('Gain',-790,716,1.)
    uv=custom(-1790,-418,{'SkyDome':point},2,r"""
    float3 d=normalize(SkyDome);
    float azimuth=atan2(d.y,d.x);
    return float2(azimuth*.159154943,(.54-d.z)/.66);
    """)
    vista=sample('PyreVista',uv,-1255,-418)
    wind=custom(-1790,50,{'SkyDome':point,'AgeS':age},2,r"""
    float3 d=normalize(SkyDome);
    return float2(d.y,-d.x)*float2(.52,.74)/(.34+max(0.,d.z))+float2(.004*AgeS,0.);
    """)
    clouds=sample('PyreNoise',wind,-1351,-126)
    belt=sample('PyreNoise',custom(-1470,239,{'Flow':wind,'Wash':clouds},2,
        'return Flow*3.5+.31*(Wash.gb-.5);'),-1220,196)
    tuft=sample('PyreNoise',custom(-1418,470,{'Flow':wind,'Shift':age},2,
        'return Flow*8.75+float2(0.,.006*Shift);'),-1168,429)
    sky=custom(-459,-90,{'SkyDome':point,'Cloud':clouds,'Belt':belt,'Tuft':tuft,
        'Ridge':vista,'Blast':heat,'GainScale':gain},3,r"""
    float3 d=normalize(SkyDome);
    float h=max(.0,d.z);
    float s=length(d-normalize(float3(1.,-.49,.385)));
    float ash=.98*Cloud.r+.36*Belt.r+.19*Tuft.r;
    float density=smoothstep(.45,.987,ash+.35*h);
    float3 fire=float3(1.,.34,.094);
    float3 air=lerp(float3(1.12,.208,.056),float3(.079,.042,.11),smoothstep(.063,.69,h));
    float3 soot=lerp(float3(.55,.175,.093),float3(.026,.016,.045),smoothstep(.47,1.04,ash+.26*h));
    air=lerp(air,soot,density);
    float3 sunlight=float3(1.,.51,.217)*(1.-.77*density);
    air+=sunlight*(2.37*exp(-4.5*s)+1.16*exp(-13.*s));
    air+=sunlight*(1.-smoothstep(.064,.068,s))*4.41;
    air+=fire*(.49*Blast*GainScale*density*(1.-h));
    float haze=saturate(1.-1.24*Ridge.r+.37*(1.-smoothstep(.0,.17,h))+.24*(Belt.g-.5));
    float3 basalt=float3(.028,.012,.033)+float3(.28,.104,.043)*Ridge.g;
    basalt+=fire*Ridge.g*Ridge.g*(.64+1.14*exp(-3.5*s));
    float3 cones=lerp(basalt,air,.76*haze);
    cones+=float3(1.53,.21,.019)*Ridge.b*(.64+Tuft.g+.63*Blast)*GainScale;
    return lerp(air,cones,smoothstep(.015,.162,Ridge.r));
    """)
    out(sky,'EMISSIVE_COLOR')
    save(m,'EMISSIVE_COLOR')
    u.log('ASTRA_READY_PyreSky')

# Winter observatory. The summer college and the frozen summit look out
# over the same world. The sky, hills, broken moon and curtain of light
# share the same depth/lighting field and turbulence texture as Pyre.
if not only_sky:
    m=material('M_SolsticeSky')
    m.set_editor_property('shading_model',u.MaterialShadingModel.MSM_UNLIT)
    point=node('WorldPosition',-2110,50)
    age=scalar('AgeS',-2113,343)
    summer=scalar('Summer',-891,722)
    gain=scalar('Gain',-891,866,1.)
    uv=custom(-1788,-375,{'Dome':point},2,r"""
    float3 d=normalize(Dome);
    return float2(atan2(d.y,d.x)*.159154943+.26,(.54-(d.z+.042)*1.09)/.66);
    """)
    peaks=sample('PyreVista',uv,-1341,-393)
    wind=custom(-1754,67,{'Dome':point,'AgeS':age},2,r"""
    float3 d=normalize(Dome);
    return d.xy*float2(.46,.74)/(.35+max(0.,d.z))+float2(-AgeS*.0024,.13);
    """)
    wash=sample('PyreNoise',wind,-1376,-51)
    thread=sample('PyreNoise',custom(-1384,256,{'Dome':point,'Shift':age,'Cloud':wash},2,r"""
    float3 d=normalize(Dome);
    return float2(4.4*d.y-2.3*d.x+Cloud.r*.35+.012*Shift,d.z*.679+.26*Cloud.g);
    """),-1082,191)
    sky=custom(-442,-91,dict(Dome=point,Cloud=wash,Bands=thread,Ridge=peaks,
                            Summer=summer,GainScale=gain),3,r"""
    float3 d=normalize(Dome);
    float h=d.z;
    float3 n=normalize(float3(.90,.415,.299));
    float s=length(d-n);
    float crust=saturate(Cloud.r+.23*Bands.b);
    float fog=smoothstep(.04,.35,h);
    float3 rose=lerp(float3(.294,.172,.251),float3(1.22,.628,.22),Summer);
    float3 top=lerp(float3(.009,.017,.057),float3(.056,.26,.47),Summer);
    float3 air=lerp(rose,top,smoothstep(-.02,.425,h));
    air+=lerp(float3(.073,.078,.133),float3(.91,.71,.486),Summer)*smoothstep(.56,.97,crust);
    float band=h+.153*(Cloud.r-.51)+.053*sin(d.y*5.1+d.x*7.8);
    float ribbon=exp(-12.*abs(band-.318))*(.48+.72*Bands.r)*smoothstep(.074,.25,h);
    float3 aurora=lerp(float3(.052,.491,.56),float3(.289,.141,.417),smoothstep(.273,.454,band));
    air+=aurora*ribbon*(1.-Summer)*GainScale;
    float3 moon=lerp(float3(.687,.775,1),float3(1.82,1.034,.55),Summer);
    air+=moon*(.537*exp(-9.*s)+.187*exp(-4.*s));
    float disc=(1.-smoothstep(.063,.0645,s))*(.536+.19*Cloud.g+.134*Bands.y);
    air+=moon*disc;
    float3 face=lerp(float3(.034,.049,.128),float3(.26,.16,.111),Summer);
    float3 snow=lerp(float3(.268,.45,.62),float3(.982,.68,.342),Summer);
    float3 rock=face+.48*snow*Ridge.g;
    float crystal=smoothstep(.276,.81,Ridge.g)*(.55+.45*fog);
    rock=lerp(rock,snow,crystal);
    float haze=saturate(.988-1.22*Ridge.r+.226*(Cloud.g-.5)+.533*(1.-smoothstep(-.09,.077,h)));
    return lerp(air,lerp(rock,air,.76*haze),smoothstep(.016,.148,Ridge.r));
    """)
    out(sky,'EMISSIVE_COLOR')
    save(m,'EMISSIVE_COLOR')
    u.log('ASTRA_READY_SolsticeSky')

    # Two fetches for cliff relief. Use the same material with the Abbey
    # masonry pair on wet vaulted walls, which catch blue reflected light.
    m=material('M_SolsticeStone')
    m.set_editor_property('tangent_space_normal',False)
    n=node('VertexNormalWS',-1926,-340)
    face=node('VertexInterpolator',-1586,-263)
    wire(n,face,'VS')
    point=node('WorldPosition',-1620,74)
    wall=scalar('Vault',-1594,397)
    uv=custom(-1275,61,dict(Surf=face,StonePos=point,Vault=wall),2,r"""
    float3 a=abs(Surf);
    float2 xy=a.z>=max(a.x,a.y) ? StonePos.yx : float2(a.x>a.y?StonePos.y:StonePos.x,StonePos.z);
    return float2(xy.x,-xy.y)*lerp(.0041,.00253,Vault);
    """)
    base=node('TextureSampleParameter2D',-978,-220,parameter_name='Dye',texture=lib.load_asset(folder+'/PyreRock'))
    grain=node('TextureSampleParameter2D',-978,169,parameter_name='Grain',texture=lib.load_asset(folder+'/PyreRockN'),
               sampler_type=u.MaterialSamplerType.SAMPLERTYPE_NORMAL)
    wire(uv,base,'UVs');wire(uv,grain,'UVs')
    normal=custom(-456,200,dict(Surf=face,Chip=(grain,'RGB')),3,r"""
    float3 n=normalize(Surf);
    float3 a=abs(n);
    float3 side=a.x>a.y||a.z>=max(a.x,a.y)?float3(0,1,0):float3(1,0,0);
    float3 down=a.z>=max(a.x,a.y)?float3(-1,0,0):float3(0,0,-1);
    float3 v=Chip.x*side+Chip.y*down;
    return normalize(n+.77*(v-dot(v,n)*n));
    """)
    out(normal,'NORMAL')
    paint=custom(-383,-368,dict(Surf=face,Chip=(grain,'RGB'),Stone=(base,'RGB'),Vault=wall,
                 Pigment=node('VertexColor',-962,-531),StonePos=point),3,r"""
    float h=StonePos.z*.01;
    float g=dot(Stone,float3(.28,.56,.16));
    float3 dark=float3(.19,.31,.47)*(.13+g*1.19)*Pigment.b;
    float drift=smoothstep(.289,.677,Surf.z+.52*Chip.y+.076*h+.21*g);
    float3 snow=float3(.53,.691,.824)*(.78+.67*g);
    float3 glaze=lerp(dark,snow,drift);
    float3 wet=lerp(float3(.24,.32,.54),float3(.6,.675,.778),smoothstep(-.93,4.63,h));
    wet*=g*(.48+2.86*Pigment.b);
    return lerp(glaze,wet,Vault);
    """)
    out(paint,'BASE_COLOR')
    leak=custom(-376,-62,dict(Tint=paint,Vault=wall),3,r"""
    return Tint*lerp(.081,.191,Vault)+float3(.004,.009,.021)*Vault;
    """)
    out(leak,'EMISSIVE_COLOR')
    out(node('Constant',-265,603,r=.52),'ROUGHNESS')
    save(m,'BASE_COLOR','NORMAL','EMISSIVE_COLOR')
    u.log('ASTRA_READY_SolsticeStone')
