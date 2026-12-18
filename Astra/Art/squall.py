"""Build M_Squall in an Unreal Python editor project. The native runtime
assigns storm.png to the cloud layer, keeping the Blender palettes underneath.
"""
import unreal as u
edit=u.MaterialEditingLibrary
library=u.EditorAssetLibrary
path='/Game/AstralArt/M_Squall'
m=library.load_asset(path) if library.does_asset_exist(path) else u.AssetToolsHelpers.get_asset_tools().create_asset(
    'M_Squall','/Game/AstralArt',u.Material,u.MaterialFactoryNew())
edit.delete_all_material_expressions(m)
m.set_editor_property('two_sided',True)
m.set_editor_property('shading_model',u.MaterialShadingModel.MSM_UNLIT)
edit.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
def node(kind,x,y,**attrs):
    n=edit.create_material_expression(m,getattr(u,'MaterialExpression'+kind),x,y)
    for k,v in attrs.items():n.set_editor_property(k,v)
    return n
def link(a,b,slot,out=''):
    assert edit.connect_material_expressions(a,out,b,slot),slot
col=node('VertexColor',-1160,200)
# Azure and bronze cirrus catch the eclipse through two layers of drifting mist.
clock=node('Time',-1940,-340)
gust=node('Sine',-1700,-340,period=86.)
link(clock,gust,'')
drift=node('Constant2Vector',-1630,-110,r=.044,g=-.016)
off=node('Multiply',-1390,-346)
link(gust,off,'A');link(drift,off,'B')
uv=node('TextureCoordinate',-1350,-576)
coord=node('Add',-1100,-425)
link(uv,coord,'A');link(off,coord,'B')
tex=node('TextureSampleParameter2D',-825,-504,parameter_name='Clouds',texture=library.load_asset('/Engine/EngineResources/DefaultTexture'))
link(coord,tex,'UVs')
lit=node('Multiply',-532,-354,const_b=3.5)
link(tex,lit,'A','R')
glaze=node('Add',-290,-350,const_b=.35)
link(lit,glaze,'A')
factor=node('LinearInterpolate',-50,-295,const_a=1.)
link(glaze,factor,'B');link(col,factor,'Alpha','A')
shade=node('Multiply',145,45)
link(col,shade,'A');link(factor,shade,'B')
gain=node('Multiply',360,70,const_b=.66)
link(shade,gain,'A')
assert edit.connect_material_property(gain,'',u.MaterialProperty.MP_EMISSIVE_COLOR)
edit.recompile_material(m)
library.save_loaded_asset(m,False)
u.log('ASTRA_SQUALL_READY')
