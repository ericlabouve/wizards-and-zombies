import {Color,Vector4} from 'three'
import {eyeShader} from './wizardEyes.js'

// Facial surface coordinates match the head sculpt, in atlas units. Only
// peripheral hair and neck colour come from the old diffuse portrait.
const tones=[
  [0xd59473,0x99caff,0xa2484c],
  [0xa57863,0xa56b31,0x8b4642],
  [0x926047,0x8caa5e,0x853735],
  [0xd79b90,0xc38add,0x993851],
  [0xa57f6e,0xa781db,0x70423e]
]
const features=[
  [258.3,94.2,258.2,104.1],[255.2,63.7,254.5,75.5],
  [254.3,84.8,253.7,94.5],[256.9,66.3,256,76.3],
  [255.7,59.2,255.5,69.5]
]
const skinShader=`
uniform vec4 faceEyes,faceMarks,faceShape;
uniform vec3 complexion,irisTint,lipTint;
uniform float faceBlink,faceIndex,asterSpeech;
uniform vec2 gazeOffset;
float softSpot(vec2 p,vec2 spread){
  vec2 d=p/spread;
  return exp(-dot(d,d));
}
vec3 grain(vec2 position){
  vec3 p=fract(position.xyx*vec3(.1031,.1030,.0973));
  p+=dot(p,p.yxz+33.33);
  return fract((p.xxy+p.yxx)*p.zyx);
}
vec3 toneFace(vec2 at,vec2 local,float pixel,out float wet,out float lip,out vec2 pore){
  vec2 nose=at-faceMarks.xy,mouth=at-faceMarks.zw;
  float side=local.x<0.?-1.:1.;
  vec2 eye=at-(side<0.?faceEyes.xy:faceEyes.zw);
  float temple=abs(local.x),age=faceShape.x;
  float skinDetail=1.-smoothstep(.1,.65,pixel);
  vec3 fleck=grain(floor(at*4.2))-.5;
  pore=fleck.xy*skinDetail;
  vec3 skin=complexion*(1.+.052*fleck.z*skinDetail);
  // Warm malar colour, cool temples and the shadow beneath the hairline.
  float blush=softSpot(vec2(temple-13.,local.y-10.),vec2(8.,6.));
  skin*=1.+vec3(.12,-.09,-.046)*blush;
  skin*=1.-.49*smoothstep(12.,25.,temple);
  skin*=1.-.31*softSpot(vec2(temple-16.,local.y-20.),vec2(6.,6.));
  float cheekFold=abs(mouth.x)-6.-.56*(nose.y-2.);
  skin*=1.-(.1+.23*age)*softSpot(vec2(cheekFold,nose.y-6.),vec2(1.65,6.1));
  skin*=1.-.78*smoothstep(7.,21.,-local.y);
  skin*=1.-.6*smoothstep(27.,38.,local.y);
  skin*=1.-vec3(.32,.48,.43)*softSpot(eye+vec2(0.,.8),vec2(7.9,4.8));
  skin*=1.-.25*softSpot(vec2(temple-17.,local.y-16.+.43*(temple-14.)),vec2(7.,3.9));
  skin+=vec3(.033,.022,.019)*softSpot(vec2(temple-13.,local.y-7.3+.43*(temple-14.)),vec2(5.45,2.1));
  float b=eye.y+5.95-.037*(side*eye.x-2.)*(side*eye.x-2.)-age;
  skin*=1.-.43*softSpot(vec2(eye.x,b),vec2(7.,1.7));
  skin*=1.-.24*softSpot(vec2(eye.x,eye.y-3.),vec2(5.3,1.65));
  if(age>.5){
    // Silver stubble below the cheekbones and a weathered brow.
    skin*=1.-.57*softSpot(eye+vec2(0.,1.65),vec2(8.4,4.5));
    skin*=1.-.37*softSpot(vec2(temple-4.,local.y+4.),vec2(2.6,4.2));
    skin*=1.+.35*softSpot(vec2(temple-9.6,local.y-3.14),vec2(5.1,1.18));
    skin*=1.-.53*softSpot(vec2(temple-16.,local.y-13.),vec2(4.2,4.5));
    skin*=1.-.51*softSpot(vec2(temple-7.5-.68*(nose.y-3.),nose.y-3.3),vec2(1.,3.5));
    skin*=1.-.46*softSpot(vec2(temple-1.54+.28*(local.y+6.),local.y+4.8),vec2(.58,2.81));
    skin*=1.-.32*softSpot(vec2(eye.x,eye.y-5.22+.072*eye.x*eye.x),vec2(4.5,.25));
    skin*=1.+.28*softSpot(vec2(eye.x,eye.y-5.83+.072*eye.x*eye.x),vec2(4.5,.45));
    float furrow=abs(local.x)-2.14+.19*(local.y+7.)+.18*sin(local.y);
    skin*=1.-.42*softSpot(vec2(furrow,local.y+6.),vec2(.45,3.64));
    float wrinkle=local.y+9.35-.008*temple*temple+.27*cos(local.x*.5);
    skin*=1.-.27*softSpot(vec2(temple,wrinkle),vec2(12.,.36));
    float crow=eye.y-.33*(temple-16.);
    skin*=1.-.39*softSpot(vec2(temple-18.,crow),vec2(2.6,.34));
    skin*=1.-.33*softSpot(vec2(temple-17.,crow-1.35),vec2(2.3,.38));
    skin*=1.-.35*softSpot(vec2(eye.x,eye.y-4.55+.076*eye.x*eye.x),vec2(5.,.49));
    float beard=smoothstep(24.,30.,local.y+.69*temple);
    beard=max(beard,softSpot(vec2(temple,mouth.y+6.-.45*temple),vec2(10.,2.85)));
    #ifdef ASTER
      // Broken capillaries, pores and age spots stay anchored to the skin.
      vec2 mottling=at*.87;
      vec3 spot=grain(floor(mottling));
      float blemish=1.-smoothstep(.07,.43,length(fract(mottling)-.5));
      skin*=1.-vec3(.09,.18,.15)*blemish*smoothstep(.72,.98,spot.z)*skinDetail;
      skin*=1.+fleck.z*.15*skinDetail;
      pore*=1.75;
      float forehead=local.y+13.1-.007*temple*temple+.26*cos(.62*local.x+.24);
      skin*=1.-.29*softSpot(vec2(temple,forehead),vec2(12.,.38));
      skin*=1.+.21*softSpot(vec2(temple,forehead-.61),vec2(11.,.34));
      skin*=1.-vec3(.22,.34,.10)*softSpot(eye,vec2(8.65,6.31));
      float hairline=smoothstep(26.,33.,local.y+.52*temple);
      float mustache=softSpot(vec2(temple,mouth.y+4.61-.047*temple*temple),vec2(10.7,2.6));
      float lay=mix(.24*mouth.y,-1.06*mouth.y,mustache);
      float fibres=.5+.5*sin(15.*(mouth.x+lay*side)+2.4*sin(3.*mouth.x+.95*mouth.y)+fleck.x*3.8);
      vec3 stubble=vec3(.251,.226,.22)*(1.+(.71*fleck.z+.58*(fibres-.5))*skinDetail);
      skin=mix(skin,stubble,max(hairline*.86,mustache*.96));
    #else
      skin=mix(skin,vec3(.116,.077,.056)*(1.+fleck.z*skinDetail),beard*.79);
    #endif
  }
  float bridge=softSpot(vec2(abs(nose.x)-4.4,nose.y+5.),vec2(2.9,6.7));
  skin*=1.-.36*bridge;
  skin*=1.-.19*softSpot(vec2(abs(nose.x)-5.9,nose.y-.57),vec2(.68,1.76));
  skin*=1.-.23*softSpot(vec2(mouth.x,mouth.y+4.6),vec2(.95,2.38));
  skin+=vec3(.048,.026,.017)*softSpot(vec2(nose.x,nose.y+.25),vec2(1.98,.97));
  skin*=1.+vec3(.095,-.065,-.041)*softSpot(nose,vec2(5.5,3.8));
  skin*=1.-.42*softSpot(nose-vec2(0.,2.25),vec2(5.65,1.5));
  float wing=abs(nose.x)-faceShape.y;
  float nare=softSpot(vec2(wing,nose.y-1.85+.23*wing),vec2(1.32,.68)+pixel*.13);
  skin=mix(skin,vec3(.031,.007,.006),smoothstep(.05,.76,nare));
  // Softly broken freckles across the cheeks and bridge.
  vec2 grid=at*1.3;
  vec3 dots=grain(floor(grid));
  float freckle=1.-smoothstep(.02,.23,length(fract(grid)-(.18+.64*dots.xy)));
  skin*=1.-smoothstep(.72,.99,dots.z)*freckle*.38*skinDetail*blush;
  float x=abs(mouth.x),span=x/faceShape.z;
  float seam=mouth.y-.38*exp(-.25*x*x)+.38-.45*x*x/81.;
  float bow=exp(-.28*(x-2.35)*(x-2.35));
  float width=max(.01,1.-span*span)*faceShape.w;
  #ifdef ASTER
    float opening=asterSpeech*1.86*max(0.,1.-span*span*1.72);
    seam-=asterSpeech*(.29-.38*exp(-.25*x*x));
    seam-=.51*opening;
    float arc=seam-clamp(seam,-opening*.5,opening*.5);
  #else
    float arc=seam;
  #endif
  float high=(2.04+.85*bow)*width, low=3.22*width;
  float aa=.46+min(.7,pixel*.51);
  lip=(1.-smoothstep(-aa,aa,max(-high-arc,arc-low)))*(1.-smoothstep(.86,1.12,span));
  float grooves=sin(mouth.x*11.+seam*.45+sin(mouth.x*4.))*.047*skinDetail;
  vec3 rouge=lipTint*(.74+.34*smoothstep(-.5,1.2,seam)+grooves);
  rouge+=vec3(.115,.074,.056)*softSpot(vec2(mouth.x,arc-1.65),vec2(4.,.48));
  skin=mix(skin,rouge,lip*.94);
  skin*=1.-.76*softSpot(vec2(span,arc),vec2(1.21,.35+.16*pixel))*(1.-smoothstep(.87,1.08,span));
  skin*=1.-.3*softSpot(vec2(x-faceShape.z,mouth.y),vec2(1.1,1.3));
  skin*=1.-.26*softSpot(mouth-vec2(0.,4.52),vec2(6.5,1.26));
  #ifdef ASTER
    // Shade the oral cavity between the moving lip edges. Only broad vowels
    // expose the lower edge of the upper incisors.
    float cavity=1.-smoothstep(-aa*.53,aa*.53,abs(seam)-.5*opening);
    float teeth=(1.-smoothstep(-.17,.27,seam+.5*opening-.63))*smoothstep(.72,1.84,opening);
    teeth*=.72+.16*cos(3.32*mouth.x);
    skin=mix(skin,mix(vec3(.016,.004,.006),vec3(.25,.18,.146),teeth),cavity*smoothstep(.0,.71,opening));
  #endif
  wet=0.;
  if(abs(eye.x)<8. && abs(eye.y)<6.)
    skin=wizardEye(skin,eye,side,faceBlink,gazeOffset,irisTint,age,pixel,faceIndex,wet);
  return skin;
}
`
export function renderFeatures(shader,id,eyes,blink,height){
  const [tone,iris,lips]=tones[id]
  const shape=[[0,3.45,9,1],[1,3.9,9.5,.82],[0,3.9,10,1.16],[0,3.45,9,.94],[1,3.64,9.35,.68]][id]
  Object.assign(shader.uniforms,{
    complexion:{value:new Color(tone)},irisTint:{value:new Color(iris)},lipTint:{value:new Color(lips)},
    faceEyes:eyes,actorHeight:{value:height},expression:blink.expression,faceMarks:{value:new Vector4(...features[id])},faceShape:{value:new Vector4(...shape)},
    asterSpeech:blink.speech,faceIndex:{value:id},faceBlink:blink,gazeOffset:blink.gaze
  })
  // Move the fitted skin, coronas and solid brow hairs together in bind
  // space. Only the front of the head responds to a cast or a blink.
  shader.vertexShader='uniform float faceBlink,actorHeight; uniform vec4 faceEyes; uniform vec2 expression;\n'+shader.vertexShader
    .replace('#include <begin_vertex>',`#include <begin_vertex>
vec2 facePos=vec2(256.,632.)+vec2(position.x,-position.y)*(624./actorHeight)-(faceEyes.xy+faceEyes.zw)*.5;
if(position.z>.054 && abs(facePos.x)<22. && facePos.y> -14. && facePos.y<31.){
  float x=abs(facePos.x), muscle=smoothstep(.054,.074,position.z)*(1.-smoothstep(16.,22.,x));
  float brow=1.-smoothstep(1.,6.3,abs(facePos.y+6.2));
  float outer=smoothstep(3.,17.,x);
  float lift=(.0018*expression.y-.002*faceBlink)*outer-.0046*expression.x*(1.-outer);
  transformed.y+=muscle*brow*lift;
  vec2 eye=(vec2(x,facePos.y)-vec2(11.65,0.))/vec2(5.65,2.9);
  transformed.z-=muscle*.00195*faceBlink*(1.-smoothstep(.04,1.,dot(eye,eye)));
  vec2 corner=(vec2(x,facePos.y)-vec2(8.,22.))/vec2(7.,6.);
  transformed.y+=muscle*(.0013+.0008*expression.y-.002*expression.x)*(1.-smoothstep(.02,1.,dot(corner,corner)));
}`)
  shader.fragmentShader=(id===4?'#define ASTER\n':'')+eyeShader+skinShader+shader.fragmentShader
    .replace('#include <map_fragment>',`#include <map_fragment>
float living=0.,moist=0.,lip=0.;
vec2 skinNoise=vec2(0.);
#ifdef USE_MAP
vec2 mark=vec2(vMapUv.x*512.,(1.-vMapUv.y)*1280.);
vec2 local=mark-(faceEyes.xy+faceEyes.zw)*.5;
float footprint=clamp(max(length(dFdx(mark)),length(dFdy(mark))),.01,4.);
if(abs(local.x)<28. && local.y> -24. && local.y<39.){
  float jaw=smoothstep(12.,36.,local.y);
  float edge=abs(local.x)+jaw*11.;
  living=(1.-smoothstep(19.,26.,edge))*smoothstep(-23.,-11.,local.y)*(1.-smoothstep(29.,37.,local.y));
  #ifdef ASTER
    living=(1.-smoothstep(21.,29.,abs(local.x)+jaw*6.))*smoothstep(-22.,-14.,local.y)*(1.-smoothstep(31.,39.,local.y));
  #endif
  vec3 tint=toneFace(mark,local,footprint,moist,lip,skinNoise);
  // Retain the hue variation of the skin around the jaw without reusing
  // the painted eyes, nose or lips. No detail from Sable's old mask.
  float peripheral=smoothstep(8.,20.,abs(local.x))*.45+.55*smoothstep(22.,35.,local.y);
  float blend=peripheral*smoothstep(0.,8.,local.y)*(1.-lip);
  vec3 warmth=clamp(diffuseColor.rgb/max(complexion,vec3(.02)),vec3(.22),vec3(1.28));
  tint*=mix(vec3(1.),warmth,blend);
  diffuseColor.rgb=mix(diffuseColor.rgb,tint*diffuse,living);
}
if(faceIndex!=1. && faceIndex!=4. && abs(local.x)<18. && local.y>29. && local.y<65.){
  float throat=(1.-smoothstep(7.,17.,abs(local.x)))*smoothstep(29.,38.,local.y)*(1.-smoothstep(49.,65.,local.y));
  float under=smoothstep(35.,52.,local.y);
  diffuseColor.rgb=mix(diffuseColor.rgb,complexion*(.205+.34*under),throat*.77);
  living=max(living,throat*.79);
}
#endif`)
    .replace('#include <lights_physical_fragment>',`
if(living>0.){
  vec3 skinNormal=nonPerturbedNormal;
  #ifdef USE_NORMALMAP_TANGENTSPACE
    skinNormal=normalize(tbn*vec3(skinNoise*.062,1.));
  #endif
  normal=normalize(mix(normal,skinNormal,living));
  metalnessFactor*=1.-living;
  roughnessFactor=mix(roughnessFactor,.68-.43*moist-.21*lip,living);
}
#include <lights_physical_fragment>`)
    .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
if(living>0.){
  // A broad portrait key models the cheeks in the shadow of a hat.
  // Keep the room lights and the coloured return from each wand.
  vec3 key=normalize(vec3(-.61,.74,.47));
  vec3 view=normalize(vViewPosition);
  float wrap=saturate(.18+.82*dot(normal,key));
  float glow=pow(saturate(dot(normal,normalize(view+key))),28.);
  float rim=pow(1.-saturate(dot(view,normal)),3.);
  reflectedLight.indirectDiffuse*=1.-.83*living;
  reflectedLight.directDiffuse*=1.-.35*living;
  reflectedLight.indirectDiffuse+=living*diffuseColor.rgb*(vec3(.068,.042,.05)+vec3(1.11,.93,.87)*wrap);
  reflectedLight.indirectSpecular+=living*(vec3(.083,.068,.056)*glow*(1.+lip+.65*moist)+vec3(.036,.045,.066)*rim);
}`)
}
