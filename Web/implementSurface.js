// One shared linear atlas supplies fabric nap, hide grain, timber grooves and
// metal wear. R/G encode tilt, B the diffuse detail and A the surface roughness.
import * as T from 'three'
import pixels from './Art/implement-surfaces.png'

const tiles={cloth:[0,1],hide:[1,1],wood:[0,0],metal:[1,0]}
let map
export function applyImplementSurface(material,name){
  const tile=tiles[name]
  if(!tile || typeof document==='undefined')return
  if(!map){map=new T.TextureLoader().load(pixels);map.anisotropy=4}
  material.normalMap=map
  // Stagger a second, coarser pass through the existing atlas on close-up
  // fabric and hide. Rotating its grain keeps both textures from streaking
  // down the forearm at shallow angles.
  const fibrous=name==='cloth'||name==='hide'
  const crossGrain=fibrous?`
        vec2 crossUv=vec2(repeatUv.y,-repeatUv.x)*.58+vec2(.19,.35);
        vec2 crossTexel=(vec2(${tile[0]}.,${tile[1]}.)*128.+3.+fract(crossUv)*122.)/256.;
        vec4 grain=textureGrad(normalMap,crossTexel,dFdx(crossUv)*.47656,dFdy(crossUv)*.47656);
        xy+=vec2(.5-grain.g,grain.r-.5)*1.38;
        swatch.b+=.66*(grain.b-.59);
  `:''
  material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
      #ifdef USE_NORMALMAP_TANGENTSPACE
        vec2 repeatUv=vNormalMapUv;
        vec2 texel=(vec2(${tile[0]}.,${tile[1]}.)*128.+3.+fract(repeatUv)*122.)/256.;
        vec4 swatch=textureGrad(normalMap,texel,dFdx(repeatUv)*(.47656),dFdy(repeatUv)*(.47656));
        vec2 xy=swatch.rg*2.-1.;
        ${crossGrain}
        normal=normalize(tbn*vec3(xy,sqrt(max(.02,1.-dot(xy,xy)))));
        diffuseColor.rgb*=clamp(.96+${fibrous?'1.40':'1.06'}*(swatch.b-.59),.29,1.65);
        roughnessFactor=clamp(swatch.a,.14,.97);
      #endif`)
  }
  material.customProgramCacheKey=()=>'nightward-implement-'+name
}

// Inclusions follow the solid stones' wrap coordinates; their facets keep
// their own normals for angled highlights and a different colour on each face.
import minerals from './Art/mineral-inclusions.png'
let stones
export function applyGemInclusions(material,id){
  if(typeof document==='undefined')return
  if(!stones){stones=new T.TextureLoader().load(minerals);stones.anisotropy=4}
  material.map=stones
  material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      vec2 stoneUv=(vec2(${id%2}.,${1-Math.floor(id/2)}.)+vec2(.026)+fract(vMapUv*vec2(2.,1.1))*.948)*.5;
      float layers=textureGrad(map,stoneUv,dFdx(vMapUv)*vec2(.948,.5214),dFdy(vMapUv)*vec2(.948,.5214)).r;
      diffuseColor.rgb*=mix(.43,1.56,layers);
    `).replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      // Warm the centre of the stone and leave its outer facets dark.
      float heart=1.-smoothstep(.03,.48,abs(vMapUv.y-.5));
      totalEmissiveRadiance*=.34+layers*(1.2+2.7*heart);
      ${id===2?'totalEmissiveRadiance+=vec3(.14,.21,.005)*heart*(.32+layers);':''}
    `)
  }
  material.customProgramCacheKey=()=>'nightward-crystal-'+id
}
