// Mark the court's drowned in the bind pose, so the patterns wrap around
// the sculpt and follow a raised arm or open jaw. No new maps, meshes or
// programs when passing between shores. The iris keeps its existing pupil.
const patina=`
  vec3 bone=brineRest;
  float age=brineWater.y;
  float zone=brineWater.x;
  vec3 pigment=diffuseColor.rgb;
  float lightness=dot(pigment,vec3(.24,.67,.09));
  float wet=saturate(.19+costumeGloss);
  vec3 glaze=vec3(.69,.94,1.);
  vec3 lamp=vec3(.46,.91,.85);
  float trace=0.;
  float edge=1.-saturate(dot(normal,normalize(vViewPosition)));
  float crest=.5+.5*sin(8.*bone.x-4.*bone.y+9.*bone.z+age*.48);
  float highSpot=smoothstep(.014,.116,lightness);
  if(zone<.5){
    // Tar, oxidised bronze and a gleam like light from a distant boat.
    diffuseColor.rgb=mix(pigment,lightness*glaze,.39)*vec3(.82,.91,.96);
    lamp=vec3(1.,.59,.22);
  }else if(zone<1.5){
    // Slowly moving blue-green caustics on oil-dark skin.
    lamp=vec3(.06,1.,.85);
    vec3 d=bone*vec3(13.,21.,16.);
    float stream=sin(d.x+d.z+d.y*.4+age)+sin(d.y+d.z*.9-.67*age)+.57*sin(d.x*.7-d.y+age);
    trace=.177*(1.-smoothstep(.04,.28,abs(stream)))*(.2+.8*wet)*crest;
    diffuseColor.rgb=mix(pigment*vec3(.66,.91,.94),lightness*vec3(.24,.94,1.1),.42);
    costumeGloss=max(.4,costumeGloss);
  }else if(zone<2.5){
    // Brass clock faces shed their concentric teeth across the dead.
    vec3 q=bone-vec3(0.,1.36,.08);
    float r=length(q);
    float ring=abs(fract(r*7.4+.25)-.5);
    float mark=abs(fract((q.x+q.z*.53)*37.)-.5);
    trace=(1.-smoothstep(.014,.058,ring))*(1.-smoothstep(.38,.65,r));
    trace+=.66*(1.-smoothstep(.006,.12,mark))*(1.-smoothstep(.04,.154,ring));
    trace*=(.28+.24*sin(16.*r-age*2.1))*(.22+.78*crest)*(.26+.74*highSpot);
    lamp=vec3(1.,.43,.087);
    diffuseColor.rgb=mix(pigment*vec3(.8,.64,.59),lightness*vec3(.93,.6,.43),.43);
    costumeGloss=max(.34,costumeGloss);
  }else{
    // Windblown deposits cling to raised areas, with a second, older
    // shoreline left just below each new crust.
    float grain=sin(68.*bone.x+bone.z*45.)*sin(62.*bone.z-bone.y*29.);
    float strata=5.*bone.y+sin(17.*bone.z+bone.x*13.)*.59+.13*grain;
    float crystal=smoothstep(.19,.49,fract(strata))*(1.-smoothstep(.63,.98,fract(strata)));
    float deposit=crystal*(.6+.4*grain)+.8*smoothstep(.045,.17,lightness);
    lamp=vec3(.53,.49,1.);
    diffuseColor.rgb=mix(pigment,lightness*vec3(.53,.62,1.),.74);
    diffuseColor.rgb+=vec3(.43,.5,.58)*deposit*(.062+lightness*1.6);
    trace=.158*(1.-smoothstep(.01,.115,abs(fract(strata)-.08)))*highSpot*crest;
  }
  float fade=1.-smoothstep(6.,18.,length(vViewPosition));
  totalEmissiveRadiance+=lamp*(trace*fade+.044*edge*edge);

`
export function brinePatina(shader,water){
  shader.uniforms.brineWater=water
  const varying='varying vec3 brineRest;\n'
  shader.vertexShader=varying+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\nbrineRest=position;')
  shader.fragmentShader=varying+'uniform vec2 brineWater;\n'+shader.fragmentShader
    .replace('#include <emissivemap_fragment>',patina+'\n#include <emissivemap_fragment>')
    .replace(/vec3 irisTint=[^;]*;/,'vec3 irisTint=lamp;')
}
