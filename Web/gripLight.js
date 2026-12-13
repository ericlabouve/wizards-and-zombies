import {ShaderChunk} from 'three'

// The nearby hands receive a soft camera-side key. Its weight follows the
// existing scene light and the real surface normal as each wrist turns.
export function lightGrip(material,kind){
  const previous=material.onBeforeCompile.bind(material)
  const originalKey=material.customProgramCacheKey()
  material.onBeforeCompile=shader=>{
    previous(shader)
    const skin=kind==='skin',polished=kind==='nail'||kind==='metal'||kind==='gem'
    if(skin||kind==='nail'){
      // A charged spell can be centimetres from the skin. Soften the
      // point source here without changing its reach in the environment.
      const pointLights=ShaderChunk.lights_fragment_begin.replace(
        'getPointLightInfo( pointLight, geometryPosition, directLight );',
        `getPointLightInfo( pointLight, geometryPosition, directLight );
        {
          float energy=max(max(directLight.color.r,directLight.color.g),directLight.color.b);
          directLight.color/=1.+energy*.122;
          float facing=dot(geometryNormal,directLight.direction);
          reflectedLight.indirectDiffuse+=diffuseColor.rgb*directLight.color
            *(.036*smoothstep(-.74,.30,facing));
        }`)
      shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_begin>',pointLights)
    }
    shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
      vec3 gripKey=normalize(vec3(-.43,.68,.70));
      vec3 gripView=normalize(vViewPosition);
      float gripDiffuse=max(0.,dot(normal,gripKey));
      vec3 gripHalf=normalize(gripKey+gripView);
      float gripHighlight=pow(max(0.,dot(gripHalf,normal)),${polished?'39.':'17.'});
      vec3 gripBounce=vec3(.28,.245,.22)*gripDiffuse+vec3(.05,.072,.094)*max(0.,dot(normal,normalize(vec3(.60,.14,-.65))));
      reflectedLight.directDiffuse+=diffuseColor.rgb*gripBounce*${skin?'(.48*gripAO)':'1.'};
      reflectedLight.directSpecular+=vec3(1.,.88,.76)*gripHighlight*${kind==='nail'?'.042':polished?'.15':skin?'.017':'.019'};
    `)
  }
  material.customProgramCacheKey=()=>originalKey+'-close-key-'+kind
}
