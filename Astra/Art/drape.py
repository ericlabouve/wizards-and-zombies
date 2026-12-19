"""Run in Unreal Editor after portrait.py. Rebuild the wizard motion material."""
import unreal as u
lib=u.EditorAssetLibrary
edit=u.MaterialEditingLibrary
folder='/Game/AstralArt/'
name=folder+'M_Drape'
if lib.does_asset_exist(name):
    mat=lib.load_asset(name)
    prior=edit.get_material_property_input_node(mat,u.MaterialProperty.MP_WORLD_POSITION_OFFSET)
    if prior:
        assert prior.get_editor_property('desc')=='Nightward fabric'
        sources=edit.get_inputs_for_material_expression(mat,prior)
        edit.delete_material_expression(mat,prior)
        for source in sources:
            if source and source.get_editor_property('desc')=='Nightward fabric':
                edit.delete_material_expression(mat,source)
else:
    mat=lib.duplicate_asset(folder+'M_Portrait',name)
assert mat

def node(cls,x,y,**attrs):
    n=edit.create_material_expression(mat,getattr(u,'MaterialExpression'+cls),x,y)
    n.set_editor_property('desc','Nightward fabric')
    for key,value in attrs.items():n.set_editor_property(key,value)
    return n

# Two UV channels carry bind coordinates in cm and a signed mobility mask.
# Spring state lives on the actor, so pausing freezes all secondary motion.
inputs={'BindXY':node('TextureCoordinate',-1280,1040,coordinate_index=1),
        'BindZW':node('TextureCoordinate',-1280,1220,coordinate_index=2)}
for i,key in enumerate(('Breeze','Inertia','Cycle','FrameAxis')):
    inputs[key]=node('PerInstanceCustomData3Vector',-1280,1400+210*i,data_index=3*i)
code=r"""
float w=abs(BindZW.y);
if(w<0.001 || Cycle.z<=0) return float3(0,0,0);
float x=BindXY.x, y=BindXY.y, z=BindZW.x;
float wind=Breeze.x, side=Breeze.y, bounce=Breeze.z;
float twist=Inertia.x, glide=Inertia.y, drive=Inertia.z;
float t=Cycle.x, stepPhase=Cycle.y, gain=Cycle.z;
float speed=FrameAxis.z;
float3 d=0;
if(BindZW.y<0) {
    // Loose tips trail the scalp. Surface waves propagate from root to tip.
    float flick=sin(t*5.4-3.8*w+y*.19+x*.045);
    float comb=sin(t*2.34-2*w+y*.058);
    float gust=sin(t*8.2-4.3*w+x*.18);
    float fall=saturate((-z+4)*.053);
    float stream=(wind*7+glide*9)*(0.35+.65*fall);
    d.x= -stream + flick*(.85+1.6*speed)+twist*y;
    d.y= side*8-twist*x+comb*(1.8+1.5*speed)+gust*(.42+.62*speed)+drive*1.6;
    d.z= (glide*8+wind*2.5)*fall + bounce*3+gust*(.55+.85*speed);
} else {
    float back=smoothstep(-5,32,-x);
    float hem=smoothstep(3,74,-z);
    float trailing=back*(.45+.55*hem);
    float fold=sin(y*.115+x*.038-4.9*w+t*3.7);
    float ripple=sin(y*.218-6.2*w+t*7.8);
    float foot=sin(stepPhase-1.2*w)*clamp(y*.065,-1,1);
    float push=speed*(1-glide)*hem*foot;
    // Keep the front opening over the knees. Let the back lift and fan
    // in flight, and lose energy in waves as the caster brakes.
    float lengthwise=(wind*23+glide*35)*trailing;
    float swing=sin(t*2.25-3.1*w+y*.032);
    d.x= -lengthwise + twist*y + push*12 + (1.45+speed*3.8)*fold;
    d.y= -twist*x + side*(14+8*back)+drive*(3+3*back)
        + swing*(2+speed*3) + ripple*(.45+speed*1.2) + y*(.13*glide+.056*speed);
    d.z= trailing*(glide*27+wind*6)+abs(push)*5+abs(side)*4
        +bounce*5+(1.1+speed*3.2)*ripple + hem*(speed*3+glide*4);
}
float2 axis=FrameAxis.xy;
return float3(d.x*axis.x-d.y*axis.y,d.x*axis.y+d.y*axis.x,d.z)*(gain*w);
"""
pins=[]
for label in inputs:
    pin=u.CustomInput()
    pin.set_editor_property('input_name',label)
    pins.append(pin)
custom=node('Custom',-750,1280,inputs=pins,code=code,output_type=u.CustomMaterialOutputType.CMOT_FLOAT3)
for label,source in inputs.items():
    assert edit.connect_material_expressions(source,'',custom,label),label
assert edit.connect_material_property(custom,'',u.MaterialProperty.MP_WORLD_POSITION_OFFSET)
edit.recompile_material(mat)
lib.save_loaded_asset(mat,False)
u.log('ASTRA_DRAPE_READY')
