"""Make the vertex-tinted translucent surface for breakers and wand energy."""
import unreal as u

lib = u.EditorAssetLibrary
ml = u.MaterialEditingLibrary
path = '/Game/AstralArt/M_Spray'
material = lib.load_asset(path) if lib.does_asset_exist(path) else u.AssetToolsHelpers.get_asset_tools().create_asset(
    'M_Spray', '/Game/AstralArt', u.Material, u.MaterialFactoryNew())
ml.delete_all_material_expressions(material)
material.set_editor_property('blend_mode', u.BlendMode.BLEND_TRANSLUCENT)
material.set_editor_property('two_sided', True)
material.set_editor_property('shading_model', u.MaterialShadingModel.MSM_UNLIT)
source = ml.create_material_expression(material,u.MaterialExpressionVertexColor,-540,0)
gain = ml.create_material_expression(material,u.MaterialExpressionMultiply,-240,-40)
gain.set_editor_property('const_b', 1.72)
assert ml.connect_material_expressions(source,'',gain,'A')
assert ml.connect_material_property(gain,'',u.MaterialProperty.MP_EMISSIVE_COLOR)
assert ml.connect_material_property(source,'A',u.MaterialProperty.MP_OPACITY)
ml.recompile_material(material)
lib.save_loaded_asset(material,False)
u.log('ASTRA_SPRAY_READY')
