import * as T from 'three'
import spellbooks from './magic.json'
import elara from '../Content/Data/grip0.png'
import orren from '../Content/Data/grip1.png'
import ivara from '../Content/Data/grip2.png'
import sable from '../Content/Data/grip3.png'

export const portraits=[elara,orren,ivara,sable]
const tips=[[.551,.155],[.574,.16],[.574,.156],[.545,.177]]
const spellLight={
  freeze:0x9edfff, ward:0xa8e2ff, chain:0xcdbdff, sentry:0xa4ff64,
  curse:0xdda7ef, meteor:0xffb56d, burst:0xffc98a, heal:0xbbe9a0,
  sanctuary:0xf4dbae, storm:0xb9ccff, drain:0xdcaae8
}
const hue=[0xb8cee3,0xdfbdad,0xb5c8bb,0xb9c6c6,0xffefce]
const focuses=[[.229,.253],[.225,.31],[.215,.368],[.264,.301]]
// Paired left-focus and right-wand values. The astrolabe remains level, the
// lantern swings from the wrist, the seed focus cups inward, and the crescent
// banks into an arc. All motion is applied to the original artwork.
const handling=[
  {restRoll:[.018,-.024],carry:[.018,-.003],travel:[.86,.96],turn:[.72,.91],sway:[.45,.65]},
  {restRoll:[-.021,.053],carry:[-.032,-.018],travel:[.74,1.12],turn:[.59,1.04],sway:[1.36,.78]},
  {restRoll:[-.067,-.035],carry:[.006,-.021],travel:[1.06,.92],turn:[1.10,1.08],sway:[.81,.91]},
  {restRoll:[.074,.043],carry:[-.008,.017],travel:[.95,1.03],turn:[1.20,1.15],sway:[.65,1.11]}
]
export function firstPersonGrips(hero,map){
  const root=new T.Group(),tip=new T.Object3D()
  const atlas=new T.TextureLoader().load(portraits[hero])
  atlas.colorSpace=T.SRGBColorSpace;atlas.anisotropy=4
  const material=new T.MeshBasicMaterial({
    map:atlas,color:hue[map],transparent:true,depthTest:false,depthWrite:false,
    toneMapped:false,fog:false
  })
  const style=handling[hero]
  const focusColor=new T.Color(spellbooks[hero].color)
  const light={
    focus:{value:new T.Vector2()},tip:{value:new T.Vector2()},scale:{value:1},
    focusColor:{value:focusColor},tipColor:{value:focusColor.clone()},power:{value:new T.Vector2()}
  }
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{
      gripFocus:light.focus,gripTip:light.tip,gripScale:light.scale,
      wrist0:wrist[0],wrist1:wrist[1],gripAspect:aspectUniform,
      gripFocusColor:light.focusColor,gripTipColor:light.tipColor,gripPower:light.power
    })
    shader.vertexShader='varying vec2 gripViewXY; uniform vec4 wrist0,wrist1; uniform float gripAspect; attribute float handSide;\n'+shader.vertexShader
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 stroke=mix(wrist0,wrist1,handSide);
        float weight=smoothstep(-.50,.22,position.y);
        vec2 lever=vec2((position.x-mix(-.28,.28,handSide))*gripAspect,position.y+.42);
        vec2 rotated=mat2(stroke.z,stroke.w,-stroke.w,stroke.z)*lever;
        transformed.xy+=weight*(rotated-lever+stroke.xy)/vec2(gripAspect,1.);
      `)
      .replace('#include <project_vertex>','#include <project_vertex>\ngripViewXY = mvPosition.xy;')
    shader.fragmentShader=`varying vec2 gripViewXY;
uniform vec2 gripFocus,gripTip,gripPower;
uniform vec3 gripFocusColor,gripTipColor;
uniform float gripScale;
float gripFalloff(vec2 lamp,float reach){
  vec2 delta=(gripViewXY-lamp)*gripScale/reach;
  float d=dot(delta,delta);
  return 1./(1.+d*(2.5+d));
}
`+shader.fragmentShader.replace('#include <opaque_fragment>',`
  float focusBounce=gripFalloff(gripFocus,0.39)*gripPower.x;
  float tipBounce=gripFalloff(gripTip,0.48)*gripPower.y;
  vec3 lightField=gripFocusColor*focusBounce+gripTipColor*tipBounce;
  // The photograph supplies reflectance and self-shadow. Polished fittings
  // catch more of the coloured glint than dark folds and finger creases.
  float value=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
  outgoingLight+=diffuseColor.rgb*lightField+
    lightField*(.011*sqrt(max(value,0.))+.19*value*value);
  #include <opaque_fragment>`)
  }
  material.customProgramCacheKey=()=>'nightward-local-grip-light'
  const wrist=[{value:new T.Vector4(0,0,1,0)},{value:new T.Vector4(0,0,1,0)}]
  const aspectUniform={value:1}
  const sides=[]
  for(let i=0;i<2;i++){
    const geom=new T.PlaneGeometry(1,1,10,16)
    geom.setAttribute('handSide',new T.Float32BufferAttribute(new Float32Array(geom.attributes.position.count).fill(i),1))
    const uv=geom.attributes.uv
    for(let j=0;j<uv.count;j++)uv.setX(j,uv.getX(j)*.5+i*.5)
    const mesh=new T.Mesh(geom,material);mesh.renderOrder=1000
    mesh.frustumCulled=false;root.add(mesh);sides.push(mesh)
  }
  root.add(tip)
  const spark=new T.Sprite(new T.SpriteMaterial({
    map:glowMap(),color:[0x96e7ff,0xffaf52,0xa2ee77,0xe2b4ff][hero],transparent:true,
    opacity:.7,depthTest:false,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending
  }))
  spark.renderOrder=1001;root.add(spark)
  // Sample the exact mesh triangle at the tip and focus so the world effect follows the photographed prop.
  const anchors=[focuses[hero],tips[hero]].map(([x,y],side)=>{
    const gx=(x*2-side)*10,gy=y*16,col=Math.floor(gx),row=Math.floor(gy),u=gx-col,v=gy-row
    const tl=row*11+col,tr=tl+1,bl=tl+11,br=bl+1,upper=u+v<=1
    const b=upper?u:1-v,c=upper?v:1-u
    return [[upper?tl:br,1-b-c],[tr,b],[bl,c]].map(([index,influence])=>{
      const p=sides[side].geometry.attributes.position,px=p.getX(index),py=p.getY(index)
      return {px,py,influence,bend:T.MathUtils.smoothstep(py,-.50,.22)}
    })
  })
  function update(camera,time,move,focused,frame){
    const near=.45,fullH=2*Math.tan(camera.fov*Math.PI/360)*near,fullW=camera.aspect*fullH
    const h=Math.min(fullH*.682,fullW*.52),w=h*(1672/941)*.5
    const breath=Math.sin(time*2.3),stride=Math.sin(time*9.5)*move
    const lowered=1-frame[1846]
    const kick=frame[28]===1?frame[29]:frame[28]===2?1-frame[29]:0
    for(let side=0;side<2;side++){
      const m=sides[side],sign=side?1:-1,i=1840+side*3
      const dxHand=frame[i]*style.travel[side]
      const dyHand=frame[i+1]*style.travel[side]+style.carry[side]
      const roll=style.restRoll[side]+frame[i+2]*style.turn[side]
        +sign*(breath*.0028+stride*.009)*style.sway[side]
      const cos=Math.cos(roll),sin=Math.sin(roll)
      const pivotX=side?.28:-.28,pivotY=-.42,aspect=w/h
      wrist[side].value.set(dxHand,dyHand,cos,sin)
      aspectUniform.value=aspect
      m.position.set(sign*(fullW*.5-w*.485)+stride*h*.007+sign*lowered*.034*h,-fullH*.515+h*(.49-(side?.45:.52)*lowered+breath*.004+stride*.009-(focused?.026:0)),-near)
      m.scale.set(w,h,1)
      const object=side?tip:spark
      let px=0,py=0
      for(const vertex of anchors[side]){
        const dx=(vertex.px-pivotX)*aspect,dy=vertex.py-pivotY,weight=vertex.bend
        px+=vertex.influence*(vertex.px+weight*(dx*(cos-1)-dy*sin+dxHand)/aspect)
        py+=vertex.influence*(vertex.py+weight*(dy*(cos-1)+dx*sin+dyHand))
      }
      object.position.set(px*w,py*h,0).add(m.position)
    }
    spark.scale.setScalar(h*(.1+.012*breath+.045*kick))
    light.focus.value.set(spark.position.x,spark.position.y)
    light.tip.value.set(tip.position.x,tip.position.y)
    light.scale.value=1/h
    const spell=spellbooks[hero].spells[frame[27]]
    light.tipColor.value.copy(focusColor)
    if(spellLight[spell?.kind])light.tipColor.value.setHex(spellLight[spell.kind]).lerp(focusColor,.20)
    const release=frame[28]===2?Math.exp(-frame[29]*7):0
    light.power.value.set(.13+.40*kick+.025*breath,.08+.40*kick+.65*release)
    material.color.setHex(hue[map]).multiplyScalar(.96+.035*kick)
  }
  return {root,tip,focusAnchor:spark,update,dispose(){
    for(const o of sides)o.geometry.dispose()
    atlas.dispose();material.dispose();spark.material.map.dispose();spark.material.dispose()
  }}
}
function glowMap(){
  const size=48,buf=new Uint8Array(size*size*4)
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const r=Math.hypot((x+.5)/size-.5,(y+.5)/size-.5)*2
    const a=Math.pow(Math.max(0,1-r),2.4)
    buf.set([255,255,255,Math.round(a*255)],(y*size+x)*4)
  }
  const tex=new T.DataTexture(buf,size,size);tex.needsUpdate=true;tex.magFilter=T.LinearFilter;return tex
}
