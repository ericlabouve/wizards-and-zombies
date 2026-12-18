import * as T from 'three'
import {courtRise} from './orreryHeight.js'

const vertexShader=`
#include <common>
#include <skinning_pars_vertex>
#include <fog_pars_vertex>
attribute vec4 dye;
attribute float flex;
uniform vec4 motion;
varying vec3 vWorld,vNorm,vRest;
varying vec4 vDye;
void main(){
  vec3 objectNormal=normal,transformed=position;
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <skinning_vertex>
  // Thin fins flex beyond the stiff shell. The lateral rays use the
  // opposite sign to keep all of the gold edging with the membrane.
  float current=motion.x*3.72+position.z*4.83+position.y*2.384;
  transformed.x+=max(0.,flex)*sin(current)*(.071+.038*motion.z);
  transformed.y+=min(0.,flex)*cos(current+position.x)*(.097+.064*motion.z);
  vec3 here=modelMatrix[3].xyz;
  vec2 ground=here.xz;
  float floorY=${courtRise};
  // The mounted eye is offset by up to 45cm on either side. Only this
  // view folds the crest down. The second player sees its full outline.
  float eyes=motion.y*(1.-smoothstep(.493,.743,distance(cameraPosition.xz,here.xz)))
    *(1.-smoothstep(.18,.43,abs(cameraPosition.y-here.y-floorY-2.3)));
  float bow=max(0.,transformed.y-1.39)*eyes*smoothstep(.16,.47,transformed.z);
  transformed.y-=bow*.614;
  transformed.z+=bow*.126;
  vWorld=(modelMatrix*vec4(transformed,1.)).xyz;
  vNorm=mat3(modelMatrix)*objectNormal;
  vRest=position;vDye=dye;
  vec4 mvPosition=viewMatrix*vec4(vWorld,1.);
  gl_Position=projectionMatrix*mvPosition;
  ground=vWorld.xz;
  vWorld.y+=${courtRise};
  #include <fog_vertex>
}`
const fragmentShader=`
#include <fog_pars_fragment>
uniform vec4 motion;
uniform vec3 tide;
varying vec3 vWorld,vNorm,vRest;
varying vec4 vDye;
const float tau=6.28318531;
const vec3 shell=vec3(.984,.837,.648);
const vec3 gold=vec3(.883,.427,.114);
const vec3 surf=vec3(.116,1.,.788);
float line(float x,float w){return 1.-smoothstep(0.,w,abs(x));}
float sat(float x){return clamp(x,0.,1.);}
float rand(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
void main(){
  float u=vDye.x,v=vDye.y,kind=vDye.z,tag=vDye.w;
  float time=motion.x,gallop=motion.z,surge=motion.w;
  vec3 N=vNorm*inversesqrt(max(dot(vNorm,vNorm),.00001));
  vec3 V=normalize(cameraPosition-vWorld);
  N*=dot(N,V)<0.?-1.:1.;
  vec3 R=reflect(-V,N);
  float edge=1.-sat(dot(N,V)),rim=edge*edge;
  float shade=sat(.403+.422*N.y-.251*N.z-.246*N.x);
  float glitter=pow(sat(dot(R,vec3(-.553,.655,.515))),72.);
  float noon=pow(sat(dot(R,vec3(.0,.2,-.98))),123.);
  float strand=line(R.y-.284+.191*R.z,.089);
  float pool=line(R.y+.193,.097);
  vec3 pearl=.52+.48*cos(10.3*edge+vec3(.46,1.724,4.18)+vRest.y*3.3);
  vec3 daylight=mix(vec3(.382,.664,.801),vec3(1.,.611,.361),tide.x);
  vec3 env=mix(vec3(.054,.059,.079),daylight*.36,sat(.445+.502*R.y));
  env+=daylight*(.68*strand+.32*pool)+2.68*shell*noon+vec3(1.291,1.464,1.7)*glitter;
  vec2 coords=vRest.zy+vRest.x*vec2(.691,.316);
  float stipple=rand(floor(coords*193.));
  float stars=smoothstep(.977,1.,stipple);
  float wave=.5+.5*sin(time*4.716+vRest.z*7.37+vRest.x*.582);
  vec3 color;
  if(kind<1.5||kind>9.5){
    vec3 base=mix(vec3(.003,.005,.016),vec3(.011,.036,.069),shade*shade);
    color=base+.012*pearl*shade+.003*stipple+env*(.073+.382*rim)+surf*.016*rim;
    color+=stars*shell*.176*(.23+.77*wave);
    if(kind>9.5){
      float ridges=pow(.5+.5*cos(22.*tau*u-.362),17.);
      color+=vec3(.016,.082,.111)*ridges+.031*surf*wave*surge;
    }
  }else if(kind<2.5){
    color=mix(vec3(.039,.042,.058),vec3(.658,.591,.471),pow(shade,1.28));
    color+=pearl*.072+.014*stipple+env*(.197+.36*rim);
    if(tag>1.5){
      float ribs=.5+.5*cos(24.*tau*v-3.3*u);
      color*=.51+.51*ribs;
      color+=gold*.14*pow(u,4.);
    }else if(tag>.75){
      // A shadow on the overlapping shell faces the mounted camera.
      float cut=.207+.632*smoothstep(.041,.463,u);
      float scallop=line(u-.736-.112*cos(tau*v),.063);
      color*=cut*(.452+.419*v);
      color+=scallop*gold*.19;
      color+=pearl*.037*pow(.5+.5*cos(37.*v+.722*u),5.);
    }else if(tag>.05){
      color*=.49+.52*smoothstep(.12,.797,u);
      color+=gold*.137*line(u-.248-.098*cos(11.*v),.061);
    }
  }else if(kind<3.5){
    color=(.046+.23*shade)*gold+env*vec3(1.26,.62,.173);
    color+=.056*shell*rim;
  }else if(kind<4.5){
    color=vec3(.018,.023,.065)*(.68+.627*shade)+env*(.064+.194*edge);
    color+=vec3(.041,.023,.014)*pow(.5+.5*sin(77.*u+sin(114.*v)),9.);
  }else if(kind<5.5){
    color=vec3(.004,.003,.011)+env*.057;
  }else if(kind<6.5){
    color=mix(vec3(.29,.723,.854),surf,surge)*(.472+.87*wave+surge*.432)+.37*env;
  }else if(kind<7.5){
    float crest=tag>1.5?14.*u:tag>1.?7.*u:tag>.5?3.*v:10.*u;
    float ribs=pow(.5+.5*cos(crest*tau),13.);
    float tips=tag>.5&&tag<1.?u:v;
    float fine=.5+.5*cos(6.*tau*crest+2.24*sin(tips*4.4));
    vec3 base=mix(vec3(.003,.011,.043),vec3(.038,.183,.247),tips*tips);
    color=base*(.638+.467*shade)+pearl*.022+.138*env;
    color+=vec3(.082,.248,.281)*(ribs+.249*rim)*(.681+.212*gallop)+.039*fine;
    color+=surf*surge*(.037+.18*wave+.424*pow(tips,3.)+.442*ribs)*(.394+.761*tips);
    color+=shell*pow(tips,21.)*.25;
  }else if(kind<8.5){
    color=vec3(.021,.012,.025)+env*(.146+.31*rim)+gold*.024;
  }else{
    vec2 pupil=sin(1.571*u)*vec2(cos(v*tau),sin(v*tau));
    float glint=line(length(pupil-vec2(-.26,.335)),.188);
    color=.049*env+vec3(.001,.006,.009)+surf*line(length(pupil)-.644,.231)*.343;
    color*=.16+.84*smoothstep(.299,.552,length(pupil*vec2(.809,1.37)));
    color+=shell*glint*1.481+surf*pow(u,8.)*.021;
    color=mix(color,vec3(.052,.091,.119)+env*.216,smoothstep(1.009-tide.y,1.105-tide.y,abs(pupil.y)));
  }
  color*=.692+.308*smoothstep(.046,.424,vRest.y);
  gl_FragColor=vec4(color,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`

export function brineGlass(){
  const motion=new T.Vector4(),tide=new T.Vector3()
  const uniforms={...T.UniformsUtils.clone(T.UniformsLib.fog),motion:{value:motion},tide:{value:tide}}
  const material=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,fog:true,side:T.DoubleSide})
  return {material,motion,tide}
}
