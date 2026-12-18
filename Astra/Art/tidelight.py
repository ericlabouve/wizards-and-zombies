"""Author native close-range surface finishes for the shore, metalwork and costumes.
Run through UnrealEditor with PythonScriptPlugin and EditorScriptingUtilities enabled.
"""
import unreal as u
library=u.EditorAssetLibrary
edit=u.MaterialEditingLibrary
prop=u.MaterialProperty

for name in ('breaker','alloy','brocade','shell'):
    path='/Game/AstralArt/M_'+name
    m=library.load_asset(path) if library.does_asset_exist(path) else u.AssetToolsHelpers.get_asset_tools().create_asset(
        'M_'+name,'/Game/AstralArt',u.Material,u.MaterialFactoryNew())
    edit.delete_all_material_expressions(m)
    m.set_editor_property('two_sided',True)
    edit.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    def node(kind,x,y,**attrs):
        n=edit.create_material_expression(m,getattr(u,'MaterialExpression'+kind),x,y)
        for k,v in attrs.items():n.set_editor_property(k,v)
        return n
    def connect(a,b,slot,out=''):
        assert edit.connect_material_expressions(a,out,b,slot),slot
    def output(a,slot,out=''):
        assert edit.connect_material_property(a,out,getattr(prop,'MP_'+slot)),slot
    def mul(a,b,x,y):
        n=node('Multiply',x,y)
        connect(a,n,'A')
        if isinstance(b,float):n.set_editor_property('const_b',b)
        else:connect(b,n,'B')
        return n
    def add(a,b,x,y):
        n=node('Add',x,y)
        connect(a,n,'A')
        if isinstance(b,float):n.set_editor_property('const_b',b)
        else:connect(b,n,'B')
        return n
    def normal(coords,x,y):
        n=node('TextureSample',x,y,texture=library.load_asset('/Game/Rime/Sleet'),sampler_type=u.MaterialSamplerType.SAMPLERTYPE_NORMAL)
        connect(coords,n,'UVs')
        return n
    # Local coordinates stick to the animated geometry. Blend two different
    # frequencies for wet stone, with a separate wind-driven normal at the shore.
    size={'breaker':1.45,'alloy':6.,'brocade':15.,'shell':3.}[name]
    uv=node('TextureCoordinate',-1400,260,u_tiling=size,v_tiling=size)
    tex=node('TextureSample',-1130,260,texture=library.load_asset('/Game/Rime/Crust'))
    connect(uv,tex,'UVs')
    detail=normal(uv,-1120,610)
    if name=='breaker':
        p=node('Panner',-1340,1000,speed_x=.044,speed_y=-.017)
        connect(mul(uv,1.92,-1540,1000),p,'Coordinate')
        second=normal(p,-1120,990)
        blend=node('LinearInterpolate',-800,750,const_alpha=.36)
        connect(detail,blend,'A','RGB')
        connect(second,blend,'B','RGB')
        detail=blend
    depth={'breaker':.78,'brocade':.17,'alloy':.24,'shell':.54}[name]
    flat=node('Constant3Vector',-800,520,constant=u.LinearColor(0,0,1,1))
    n=node('LinearInterpolate',-490,540,const_alpha=depth)
    connect(flat,n,'A')
    connect(detail,n,'B')
    output(n,'NORMAL')
    col=node('VertexColor',-810,-220)
    dye=node('LinearInterpolate',-815,90,const_a=1.,const_alpha={'breaker':.54,'shell':.66,'alloy':.42,'brocade':.24}[name])
    connect(tex,dye,'B','RGB')
    dyed=mul(col,dye,-590,-80)
    output(dyed,'BASE_COLOR')
    rough=node('ComponentMask',-800,310,r=True,g=False,b=False,a=False)
    connect(tex,rough,'','RGB')
    base,variation,metal={'breaker':(.12,.33,.19),'brocade':(.51,.23,.04),'alloy':(.18,.29,.68),'shell':(.16,.28,.39)}[name]
    output(add(mul(rough,variation,-616,280),base,-400,260),'ROUGHNESS')
    output(node('Constant',-258,150,r=metal),'METALLIC')
    # Cool grazing light separates overlapping folds from a dark background.
    rim=node('Fresnel',-962,-520,exponent=3.6,base_reflect_fraction=.025)
    tint={'breaker':(.065,.23,.34),'shell':(.18,.25,.26),'brocade':(.06,.115,.22),'alloy':(.22,.25,.31)}[name]
    light=node('Constant3Vector',-687,-520,constant=u.LinearColor(*tint,1.))
    output(mul(rim,light,-408,-400),'EMISSIVE_COLOR')
    edit.recompile_material(m)
    library.save_loaded_asset(m,False)
    u.log('ASTRA_READY_'+name)
