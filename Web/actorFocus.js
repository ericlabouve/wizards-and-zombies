import {Vector3,Vector4,Color} from 'three'

// The focus illuminates its owner's moving sleeve, cheek and fittings. Evaluate
// distance and incidence on the animated mesh and interpolate over the cloth.
// This local source never adds a scene light or a separate draw to the horde.
export function lightFromFocus(body,focus,wand){
  const lamp={value:new Vector4()},color={value:new Color()},view=new Vector3()
  const material=body.material,prepare=material.onBeforeCompile
  const key=material.customProgramCacheKey()
  material.onBeforeCompile=shader=>{
    prepare(shader)
    shader.uniforms.focusLamp=lamp
    shader.uniforms.focusColor=color
    shader.vertexShader='uniform vec4 focusLamp; varying float vFocusBounce;\n'+shader.vertexShader
      .replace('#include <project_vertex>',`#include <project_vertex>
        vec3 toFocus=focusLamp.xyz-mvPosition.xyz;
        float range2=max(.0004,dot(toFocus,toFocus));
        float facing=dot(normalize(transformedNormal),toFocus*inversesqrt(range2));
        vFocusBounce=focusLamp.w*saturate(.20+.80*facing)/(.28+6.0*range2);`)
    shader.fragmentShader='uniform vec3 focusColor; varying float vFocusBounce;\n'+shader.fragmentShader
      .replace('#include <opaque_fragment>',`
        outgoingLight+=focusColor*vFocusBounce*(diffuseColor.rgb+.014*costumeGloss);
        #include <opaque_fragment>`)
  }
  material.customProgramCacheKey=()=>key+'-held-focus'
  body.onBeforeRender=(_renderer,_scene,camera)=>{
    view.setFromMatrixPosition(focus.matrixWorld).applyMatrix4(camera.matrixWorldInverse)
    lamp.value.set(view.x,view.y,view.z,focus.visible?.78+1.4*wand.scale.x:0)
    color.value.copy(focus.material.color)
  }
}
