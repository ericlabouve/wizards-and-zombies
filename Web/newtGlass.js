import {chased} from './ossuaryCast.js'
import {weathered} from './ossuary.js'
import * as T from 'three'
import {courtRise} from './orreryHeight.js'

// A repeatable field of inclusions. The alpha channel holds bright motes
// prefiltered with the rest of the glass to prevent distant shimmer.
function stardust(){
  let seed=892131
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const d=new Uint8Array(256*256*4)
  for(let i=0;i<d.length;i+=4){
    d[i]=rand()*255;d[i+1]=rand()*255;d[i+2]=rand()*255
  }
  for(let i=0;i<473;i++){
    const x=Math.floor(rand()*256),y=Math.floor(rand()*256)
    const glow=rand()*.66+.34,w=.204+1.071*Math.pow(rand(),9)
    for(let a=-3;a<=3;a++)for(let b=-3;b<=3;b++){
      const j=4*((x+a&255)+256*(y+b&255))+3
      d[j]=Math.max(d[j],255*glow*Math.exp(-(a*a+b*b)/w))
    }
  }
  const grain=new T.DataTexture(d,256,256)
  grain.wrapS=grain.wrapT=T.RepeatWrapping
  grain.minFilter=T.LinearMipmapLinearFilter;grain.magFilter=T.LinearFilter
  grain.generateMipmaps=true;grain.needsUpdate=true
  return grain
}

const vertexShader=`
#include <common>
#include <skinning_pars_vertex>
attribute vec4 ink;
varying vec4 vInk;
varying vec3 vRest,vPoint,vNorm;
varying float vAbove;
void main(){
  vec3 transformed=position,objectNormal=normal;
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <skinning_vertex>
  vRest=position;vInk=ink;vAbove=transformed.y;
  if(ink.z>13.5&&ink.z<14.5)transformed.y=.026;
  vPoint=(modelMatrix*vec4(transformed,1.)).xyz;
  vNorm=mat3(modelMatrix)*objectNormal;
  gl_Position=projectionMatrix*viewMatrix*vec4(vPoint,1.);
  // pyreRelief raises gl_Position. Match that height for the reflected
  // sky direction when the encounter sits high on the northern ramp.
  vec2 ground=vPoint.xz;
  vPoint.y+=${courtRise};
}`

const fragmentShader=`
varying vec4 vInk;
varying vec3 vRest,vPoint,vNorm;
varying float vAbove;
uniform vec4 state;
uniform float blink,turns;
${weathered}
${chased}
uniform sampler2D dust;
const vec3 gold=vec3(1.,.476,.163);
const vec3 lemon=vec3(1.,.74,.422);
const vec3 lavender=vec3(.59,.535,1.);
const float tau=6.2831853;
float band(float d,float width){return 1.-smoothstep(0.,width,abs(d));}
float sat(float x){return clamp(x,0.,1.);}

void main(){
  float time=state.x,tense=state.y,hurt=state.z,death=state.w;
  float u=vInk.x,v=vInk.y,kind=floor(vInk.z+.5),tag=vInk.w;
#ifdef MEMBRANE
  if(kind>13.5&&kind<14.5){
    float contact=tag>.7?1.-smoothstep(.15,.51,vAbove):1.-smoothstep(.83,2.08,vAbove);
    float a=tag*contact*smoothstep(-.2,.047,vAbove)*(1.-smoothstep(.48,.96,death));
    float q=1.-smoothstep(0.,.5,distance(vInk.xy,vec2(.5)));
    gl_FragColor=vec4(.004,.003,.009,a*q*q);
    return;
  }
#endif
  vec3 V=normalize(cameraPosition-vPoint);
  vec3 N=vNorm*inversesqrt(max(.00001,dot(vNorm,vNorm)));
  N*=dot(N,V)<0.?-1.:1.;
  vec2 coord=vRest.xz+vRest.y*vec2(.11,.85);
  if(kind<1.5)coord=vec2(-vRest.z/2.76,v);
  vec4 glitter=texture2D(dust,coord);
  vec3 grain=texture2D(dust,coord*.091).rgb-.5;
  vec3 flow=texture2D(dust,coord*.018+grain.xy*.0012).rgb;
  float dissolve=smoothstep(.619,1.,death)*1.69-.376*flow.x-.218*grain.x;
  if(vAbove<-.047||dissolve>1.)discard;
  N=normalize(N+grain*.031);
  vec3 R=reflect(-V,N);
  float edge=1.-sat(dot(N,V)),rim=edge*edge;
  float lit=sat(.48+.52*dot(N,vec3(.49,.61,-.61)));
  float sky=sat(.53+R.y*.48);
  float stripe=band(R.y-.26-.092*R.x,.086);
  float cloud=band(R.y+.36,.045);
  float noon=sat(dot(R,vec3(.0,.200629,-.979667)));
  float key=sat(dot(R,vec3(-.705,.491,.512)));
  float sun=pow(noon,68.)+1.87*pow(noon,415.);
  float gleam=pow(key,32.)+2.83*pow(key,267.);
  vec3 flash=(sun*lemon+gleam*vec3(1.,.78,.764));
  vec3 env=mix(vec3(.039,.018,.028),vec3(.17,.087,.123),sky);
  env+=stripe*mix(vec3(.456,.382,.561),vec3(1.53,.859,.587),sat(.52-R.z*.62));
  env+=cloud*vec3(.639,.308,.161);
  float shine=band(R.y-.48+.35*R.x*R.z,.063);
  env+=vec3(.93,.566,.422)*shine*(.24+.72*sky);
  vec3 pearl=.51+.49*cos(12.*edge+vec3(.95,2.4,4.)+flow.y*4.);
  float stars=glitter.a*(.41+.59*pow(.5+.5*sin(time*3.18+vRest.z*21.5+u*33.),2.));
  vec3 col;
  float alpha=1.;
#ifdef MEMBRANE
  if(kind>14.5){
    col=.39*env+lemon*(.363+1.17*rim)+flash;
    alpha=.204+.314*rim;
  }else if(kind<11.5){
    // Pearlescent film and fine radiating pleats between the fin rays.
    float rib=154.6*u+.17*sin(5.*v);
    float lines=pow(.5+.5*cos(rib*4.),7.);
    float ridge=pow(.5+.5*cos(rib),13.);
    float edgeLine=smoothstep(.83,1.,v);
    col=vec3(.11,.048,.113)+pearl*.126+lavender*.077;
    col+=env*(.48+rim)+flash*.94+lemon*(.081*lines+.24*ridge+.422*edgeLine+1.9*stars);
    alpha=.38+.24*rim+.21*ridge+.12*lines+.19*edgeLine;
  }else if(kind<12.5){
    col=vec3(.286,.147,.132)+.61*env+flash*1.66+.126*pearl;
    col+=lemon*(.27*pow(u,3.)+.33*smoothstep(.862,1.,u));
    alpha=.5+.21*rim+.256*u;
  }else{
    float feather=.5+.5*sin(239.*u-v*22.+.884*sin(v*5.)+tag);
    float filament=smoothstep(.15,.91,feather);
    col=mix(vec3(.128,.007,.012),vec3(.993,.169,.128),.51*v+.48*u);
    col+=vec3(.14,.035,.02)*filament+.083*env+.12*flash;
    col+=vec3(.615,.093,.021)*pow(filament,4.)*v;
    alpha=(1.-.263*v)*(.669+.331*filament);
  }
#else
  if(kind<2.5){
    // Dark plum heart, a warm rib cage seen through the underbelly, and
    // cooler reflected clouds at grazing angles on the opposite side.
    float down=kind<1.5?-cos(tau*v):-.61*N.y;
    float abdomen=smoothstep(.32,.923,down);
    float ribs=pow(.5+.5*sin(28.4*vRest.z+1.88*down+flow.y*.32),10.)*abdomen;
    vec3 base=mix(vec3(.001,.002,.006),vec3(.012,.019,.049),flow.z*lit);
    float night=flow.x*.55+flow.y*.45;
    float veil=band(night-.44,.121);
    base+=vec3(.026,.011,.027)*veil*flow.x;
    base=mix(base,vec3(.083,.041,.039)+.053*pearl,abdomen*.798);
    col=base*(.63+.52*lit);
    col+=pearl*(.003+.026*rim)*flow.x;
    col+=env*(.031+.398*rim)+flash*(.52+.63*rim);
    float caustic=band(R.y-.67+.43*R.x,.049);
    col+=vec3(1.38,.808,.596)*caustic*sat(.202-.536*R.z)*(.49+rim);
    col+=sky*pow(rim,2.)*vec3(.39,.171,.13);
    col+=lemon*(.057*ribs+stars*(2.02+2.16*veil));
    // A wake of copper-lit scales behind the mask. Rest coordinates keep
    // the rotating glints attached to the spine through the breach.
    if(kind<1.5){
      float meridian=abs(cos(tau*.5*v));
      float glint=pow(.5+.5*cos(23.*vRest.z+4.3*meridian),9.);
      float streak=band(meridian-.811+.034*sin(vRest.z*1.86),.053);
      float current=.5+.5*cos(4.1*vRest.z+time*3.83);
      col+=gold*streak*(.13+glint*(.21+1.28*current));
      col+=lavender*band(meridian-.69,.099)*glint*.114;
      col+=lemon*pow(meridian,32.)*.16*(.18+current);
    }
    col+=lavender*pow(sat(grain.x+grain.y),5.)*.21;
    if(kind<1.5){
      float ribs2=smoothstep(.32,.98,abs(cos(tau*v*.5)));
      float arc=sin(20.*vRest.z+2.1*sin(tau*v)+.09*grain.x);
      col+=gold*pow(.5+.5*arc,47.)*ribs2*.038;
      col+=gold*pow(ribs2,78.)*(.111+.231*tense);
    }
  }else if(kind<3.5){
    col=mix(vec3(.122,.074,.103),vec3(.766,.591,.553),sat(.093+.463*lit+.259*N.y+.212*flow.y));
    col+=pearl*.064+flash*.49+env*(.126+.328*rim)+lemon*.076*band(flow.x*.733+flow.y*.26-.52,.11);
    col*=1.-.4*tag;
  }else if(kind<4.5){
    col=(.16+.32*lit)*gold+(env*1.21+2.17*flash)*lemon;
  }else if(kind<5.5){
    col=vec3(.011,.008,.016)+env*(.064+.22*rim)+.23*flash;
  }else if(kind<6.5){
    col=vec3(.057,.012,.018)*(.12+flow.z+.48*tag+.31*tense);
    col+=vec3(.127,.031,.022)*(.26+tag)*(rim+stripe*.41+gleam*.35);
    col+=tag*(.23*flash+.06*env+vec3(.064,.008,.004)*band(v-.5,.19));
  }else if(kind<7.5){
    col=vec3(.52,.324,.212)*(.4+lit)+env*.36+.31*flash+.114*lemon+tag*(.214*gold+flash*.77+rim*lemon);
  }else if(kind<8.5){
    col=lemon*(1.66+2.56*pow(.5+.5*sin(time*3.84-.82*tag),5.)+3.65*tense)+env;
  }else if(kind<9.5){
    vec2 eye=sin(1.57*u)*vec2(cos(tau*v),sin(tau*v));
    float width=.037+.039*tense;
    float focus=1.-smoothstep(.18,.97,u);
    float openEye=1.-smoothstep(.7,.98,blink);
    float line=band(eye.y,width+.067)*(.686+.314*focus)+band(eye.y,width);
    col=vec3(.006,.003,.009)+env*(.024+.068*rim)+.141*flash;
    col+=gold*line*(1.394+tense)*openEye+lemon*(6.*band(length(eye),.181)*openEye);
    col+=vec3(.62,.607,.777)*band(length(eye-vec2(.27,.475)),.126);
    col=mix(col,vec3(.329,.199,.178)+env*.31,smoothstep(1.01-blink,1.079-blink,abs(eye.y)));
  }else{
    col=mix(vec3(.117,.007,.014),vec3(.754,.102,.086),sat(.114+.78*u+.24*tag));
    col+=(.09*env+.18*flash+vec3(.266,.112,.077)*rim)*(.54+.62*tag);
  }
#endif
  if(turns>=1.){
    float grit=.52*flow.x+.48*flow.y+.13*grain.x;
    float fissure=faults(coord*1.27,grit);
    float diffuse=.23+.69*lit+.13*rim;
    #ifdef MEMBRANE
      float tear=.65+.21*sin(73.*u+tag)+.16*sin(163.*u)+.037*grain.x;
      if(kind>14.5||(v>tear&&kind!=12.)||(kind==12.&&u>.62+.17*cos(tau*v)+.139*grain.x))discard;
      vec3 tissue=sinew(grit,u*91.);
      if(kind==11.)tissue=mix(tissue,vec3(.055,.071,.211),.68*flow.y+.28);
      col=tissue*diffuse+.072*wisp*rim;
      alpha=.66;
    #else
      if(kind==9.){
        float lens=length(sin(1.57*u)*vec2(cos(tau*v),sin(tau*v)));
        col=vec3(.004,.005,.011)+wisp*(.89+.22*sin(time*4.38)+tense)
          *(1.89*band(lens,.421)+.23*band(lens,.782));
      }else if(kind==8.){
        col=wisp*(.39+.24*sin(time*3.71-.82*tag)+1.74*tense);
      }else if(kind==16.||kind==7.||kind==3.||kind==2.){
        col=chalk(grit,fissure)*diffuse+.19*env+.21*flash;
      }else if(kind==4.){
        col=bronze(grit,fissure)*diffuse+.36*env+.44*flash;
      }else if(kind==17.||kind==10.||kind==6.){
        col=sinew(grit,56.*v)*diffuse+.082*flash+.026*env;
      }
    #endif
  }
  if(tag< -2.5)col=regaliaColor(u,vRest,N,V,flow.x,turns,time);
  col*=.67+.33*smoothstep(-.032,.34,vAbove);
  // Keep the slit eyes and dark mouth legible during a volley. The
  // strongest response travels across the nacre target and glass rim.
  float impact=hurt*hurt;
  float shield=step(2.5,kind)*(1.-step(4.5,kind));
  float pupil=step(8.5,kind)*(1.-step(9.5,kind));
  col+=impact*(1.-.91*pupil)*lemon*(.154+.68*shield+rim*.95);
  col+=gold*(smoothstep(.678,1.,dissolve)*3.);
  col=mix(col,col*.243+vec3(.033,.021,.065),.84*smoothstep(.034,.702,death));
  gl_FragColor=vec4(col,min(alpha,1.));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

export function newtGlass(){
  const state=new T.Vector4(),grain=stardust(),blink={value:0},turns={value:0}
  const uniforms={state:{value:state},dust:{value:grain},blink,turns}
  const use={vertexShader,fragmentShader,uniforms,side:T.DoubleSide}
  const solid=new T.ShaderMaterial(use)
  const glass=new T.ShaderMaterial({...use,defines:{MEMBRANE:1},transparent:true,depthWrite:false,forceSinglePass:true})
  return {state,grain,blink,turns,solid,glass}
}
