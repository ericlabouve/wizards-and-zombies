"""Run with UnrealEditor in an editor project with PythonScriptPlugin."""
import unreal as u
tools=u.AssetToolsHelpers.get_asset_tools()
ml=u.MaterialEditingLibrary
mp=u.MaterialProperty
lib=u.EditorAssetLibrary
for label,roughness,metal,brightness in [('matte',.52,.04,0),('metal',.31,.71,0),('glow',.23,.18,3.6),('sky',1.,0.,.66),('ice',.22,.35,.04),('shore',.52,.1,0),('basalt',.76,.03,0),('quartz',.37,.32,.025)]:
    path='/Game/AstralArt/M_'+label
    m=lib.load_asset(path) if lib.does_asset_exist(path) else tools.create_asset('M_'+label,'/Game/AstralArt',u.Material,u.MaterialFactoryNew())
    ml.delete_all_material_expressions(m)
    m.set_editor_property('two_sided',True)
    ml.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    color=ml.create_material_expression(m,u.MaterialExpressionVertexColor,-440,0)
    if label=='sky':
        m.set_editor_property("shading_model",u.MaterialShadingModel.MSM_UNLIT)
    else:
        if label in ('shore','basalt','quartz'):
            sample=ml.create_material_expression(m,u.MaterialExpressionTextureSample,-820,-310)
            sample.set_editor_property('texture',lib.load_asset('/Game/Rime/Crust'))
            mix=ml.create_material_expression(m,u.MaterialExpressionLinearInterpolate,-530,-240)
            mix.set_editor_property('const_a',1.)
            mix.set_editor_property('const_alpha',.75 if label=='basalt' else .53)
            assert ml.connect_material_expressions(sample,'RGB',mix,'B')
            product=ml.create_material_expression(m,u.MaterialExpressionMultiply,-218,-90)
            assert ml.connect_material_expressions(color,'',product,'A')
            assert ml.connect_material_expressions(mix,'',product,'B')
            color=product
            detail=ml.create_material_expression(m,u.MaterialExpressionTextureSample,-540,530)
            detail.set_editor_property('texture',lib.load_asset('/Game/Rime/Sleet'))
            detail.set_editor_property('sampler_type',u.MaterialSamplerType.SAMPLERTYPE_NORMAL)
            assert ml.connect_material_property(detail,'RGB',mp.MP_NORMAL)
        ml.connect_material_property(color,'',mp.MP_BASE_COLOR)
        for value,prop,h in [(roughness,mp.MP_ROUGHNESS,140),(metal,mp.MP_METALLIC,245)]:
            n=ml.create_material_expression(m,u.MaterialExpressionConstant,-270,h)
            n.set_editor_property('r',value)
            ml.connect_material_property(n,'',prop)
    if brightness:
        n=ml.create_material_expression(m,u.MaterialExpressionMultiply,-220,375)
        n.set_editor_property('const_b',brightness)
        ml.connect_material_expressions(color,'',n,'A')
        ml.connect_material_property(n,'',mp.MP_EMISSIVE_COLOR)
    ml.recompile_material(m)
    lib.save_loaded_asset(m,False)
u.log('ASTRA_FINISHES_READY')
