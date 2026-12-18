import * as T from 'three'

// Keep every threat, the camera and the player's firing ray in place.
// Only the part of a nearby undead that would cover the active wizard
// becomes porous. Use the same screen-door pattern on all layers, so
// a stack of five enemies is no more opaque than one.
const varying='varying vec3 apparition;\n'
const sieve=`
  uniform vec3 sight;
  void main(){
    if(sight.z>0.&&apparition.z<sight.z){
      vec2 delta=apparition.xy*(sight.z/max(.01,apparition.z))-sight.xy;
      float gap=sight.z-apparition.z;
      vec2 body=delta*vec2(.87,.61);
      vec2 target=delta+sight.xy;
      float veil=1.-smoothstep(.17,1.,dot(body,body));
      float aim=1.-smoothstep(.09,.94,dot(target,target));
      veil=max(veil,aim*smoothstep(.47,1.55,gap));
      float screenDoor=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      if(screenDoor<.915*veil*smoothstep(.07,.65,gap))discard;
    }
`
export function orrerySight(){
  const point=new T.Vector3(),sight={value:new T.Vector3()}
  function weave(shader){
    shader.uniforms.sight=sight
    // The relief wrapper has already projected the actor at its true
    // terrace height. Retain signed eye depth for perspective correction.
    shader.vertexShader=varying+shader.vertexShader.replace(/}\s*$/, `
      apparition=vec3(gl_Position.x/projectionMatrix[0][0],
                      gl_Position.y/projectionMatrix[1][1],gl_Position.w);
    }`)
    shader.fragmentShader=varying+shader.fragmentShader.replace(/void\s+main\s*\(\s*(?:void)?\s*\)\s*\{/,sieve)
  }
  function aim(camera,wizard,height){
    if(!wizard?.visible){sight.value.z=0;return}
    point.copy(wizard.position)
    point.y+=height+1.2
    point.applyMatrix4(camera.matrixWorldInverse)
    sight.value.set(point.x,point.y,-point.z)
  }
  return {weave,aim}
}
