import * as T from 'three'
import {corruption} from './orreryHeight.js'

const {min,max,floor,sqrt}=Math

// Low and high frequency currents, tufted cloud edges and star seeds
// share one periodic texture. Generate the cloud erosion once per arena.
function sequence(seed){
  return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
}

function currents(lite){
  const random=sequence(41207),tuft=sequence(4005798983)
  const size=lite?256:512,total=size*size
  const field=new Float32Array(total),cells=new Float32Array(total)
  const bytes=new Uint8Array(total*4)
  for(let n=4,gain=.56;n<=size;n*=2,gain*=.579){
    const noise=new Float32Array(n*n)
    for(let i=0;i<noise.length;i++)noise[i]=random()-.5
    for(let j=0;j<size;j++){
      let y=j*n/size
      const row=floor(y)*n,next=(row+n)%(n*n)
      y-=floor(y);y*=y*(3-2*y)
      for(let i=0;i<size;i++){
        let x=i*n/size
        const a=floor(x),b=(a+1)%n,k=j*size+i
        x-=a;x*=x*(3-2*x)
        field[k]+=gain*((noise[row+a]*(1-x)+noise[row+b]*x)*(1-y)+(noise[next+a]*(1-x)+noise[next+b]*x)*y)
        const value=min(255,max(0,(.5+field[k])*255))
        if(n===8)bytes[4*k+2]=value
        if(n===size){
          bytes[4*k]=value
          bytes[4*k+3]=random()*256
        }
      }
    }
  }
  const limit=lite?48:96
  for(let n=12,gain=.57;n<=limit;n*=2,gain*=.47){
    // One cell of padding wraps the nearest-neighbor search across each edge.
    const stride=n+2,x=new Float64Array(stride*stride),y=new Float64Array(stride*stride)
    const offsets=new Float32Array(2*n*n)
    for(let i=0;i<offsets.length;i++)offsets[i]=tuft()
    for(let j=0;j<stride;j++){
      for(let i=0;i<stride;i++){
        const k=j*stride+i,source=((j+n-1)%n)*n+(i+n-1)%n
        x[k]=i-1+offsets[source]
        y[k]=j-1+offsets[source+n*n]
      }
    }
    for(let j=0;j<size;j++){
      const vy=j*n/size,b=floor(vy)
      for(let i=0;i<size;i++){
        const vx=i*n/size,a=floor(vx)
        let nearest=1
        for(let t=b;t<=b+2;t++){
          const row=t*stride+a
          for(let h=row;h<row+3;h++){
            const dx=x[h]-vx,dy=y[h]-vy
            nearest=min(nearest,dx*dx+dy*dy)
          }
        }
        const k=j*size+i
        cells[k]+=gain*(.942-sqrt(nearest))
        if(n===limit)bytes[4*k+1]=min(255,max(0,cells[k]*255))
      }
    }
  }
  const map=new T.DataTexture(bytes,size,size)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=map.needsUpdate=true
  return map
}

const common=`
  uniform sampler2D flow;
  uniform float clockTime;
  uniform float night;
  uniform float dawn;
  uniform float curse;
  // Dead north, 0.202 radians above a level horizon.
  const vec3 sun=vec3(0.,.200629,-.979667);
  vec3 ember(){return mix(vec3(1.,.517,.186),vec3(.638,.977,.117),curse);}
  vec3 haze(){
    vec3 fog=mix(vec3(.111,.099,.104),vec3(.043,.067,.11),night);
    return mix(mix(fog,vec3(.157,.218,.247),dawn),vec3(.019,.052,.043),curse);
  }
  float eddy(vec2 p){return texture2D(flow,p).r;}
  // The same drifting sea mist appears on either side of the horizon,
  // concealing the edge of the water mesh in the distance.
  vec3 mist(vec3 d){
    float a=atan(d.x,-d.z);
    vec2 uv=vec2(a*.95492966-clockTime*.00093,d.y*4.84);
    vec3 blanket=texture2D(flow,uv).rgb;
    #ifdef LIGHT_SKY
      vec2 lace=blanket.gr;
    #else
      vec2 lace=texture2D(flow,uv*3.+.169*blanket.r).rg;
    #endif
    float density=smoothstep(.153,.818,.66*blanket.r+.22*blanket.g+.29*lace.r+.14*lace.g-.139);
    vec3 air=haze()*(.439+.64*density+.161*lace.r);
    air+=ember()*exp(-18.*abs(a)-29.*abs(d.y))*(.14-.07*night)*(1.-.89*curse);
    return air;
  }
`

const heavens=`
  uniform float cycle;
  // Brass limb of the machine, seen edge-on in the eclipse. Seven
  // settings turn against the minute scale. Only visible after returning.
  vec3 meridian(vec3 air,float radius,float angle,float aa){
    float a=angle+.0031*clockTime;
    float hand=fract(a*7.+.5)-.5;
    vec2 p=vec2(radius-.097,hand*.086);
    float light=.5+.5*cos(a*6.283185+.28*clockTime);
    float edge=abs(radius-.087);
    float index=abs(fract(56.*(angle-.0018*clockTime)+.5)-.5)*.0097;
    float etch=max(index*.64,abs(radius-.086)-.0024);
    float bow=abs(radius-.092-.005*cos(hand*6.283185));
    float pin=min(abs(edge-.005),min(bow,etch));
    float stone=length(p);
    float seat=abs(stone-.0055);
    pin=min(seat,pin);
    float stroke=1.-smoothstep(.00021,.00061+aa,pin);
    float eclipse=1.-smoothstep(.004,.004+aa,edge);
    vec3 brass=mix(vec3(.089,.041,.018),vec3(1.53,.784,.286),light);
    float glint=exp(-123.*stone);
    float hot=1.-smoothstep(.002,.0029+aa,stone);
    air=mix(air,vec3(.034,.019,.022),.82*eclipse);
    air=mix(air,brass,stroke);
    air+=vec3(.19,.51,.55)*glint+.93*hot*vec3(1.,.93,.61);
    return air;
  }

  varying vec3 ray;

  // Three scales of rolling banks, with the smaller eddies eroding the
  // surface facing the wind. Longitude wraps an integral number of times.
  vec2 bank(vec2 uv){
    vec3 base=texture2D(flow,uv).rgb;
    vec2 wobble=vec2(base.r,eddy(uv+.61))-.5;
    vec2 p=uv+.147*wobble;
    vec2 bulb=texture2D(flow,p).rg;
    vec2 fine=texture2D(flow,p*3.+.162*base.r).rg;
    #ifdef LIGHT_SKY
      vec2 fringe=vec2(.5);
    #else
      vec2 fringe=texture2D(flow,p*11.+.146*fine.r).rg;
    #endif
    float m=.52*base.b+.32*base.r+.16*bulb.r;
    float detail=.263*(bulb.g-.5)+.134*(fine.g-.5)+.121*(fine.r-.5)
      +.066*(fringe.g-.5)+.04*(fringe.r-.5);
    return vec2(m+detail,detail);
  }

  vec3 skyLight(vec3 d,float range,float h){
    vec3 zenith=mix(vec3(.011,.024,.053),vec3(.004,.009,.018),night);
    vec3 cobalt=mix(vec3(.049,.053,.074),vec3(.019,.041,.089),night);
    vec3 col=mix(cobalt,zenith,smoothstep(-.1,1.12,h));
    col+=vec3(.16,.054,.014)*exp(-7.*range);
    col+=vec3(.089,.047,.022)*dawn*(.37+max(.0,dot(d,sun)));
    return col;
  }

  // Derive the slope of the cloud toward the light in the projected
  // tangent plane, independent of the player's heading and field of view.
  float exposure(float density,float range){
    #ifdef LIGHT_SKY
      return .5;
    #else
      vec2 n=vec2(dFdx(density),dFdy(density));
      vec2 l=vec2(dFdx(range),dFdy(range));
      float alignment=dot(n,l)*inversesqrt(max(1.e-16,dot(n,n)*dot(l,l)));
      return smoothstep(-.693,.881,alignment);
    #endif
  }

  // The flooded horizon is made of three overlapping cloud banks. A
  // narrow opening in the westward-moving stratus scatters amber light
  // between the lower two banks; only the rims catch direct sunlight.
  vec3 shelf(vec3 sky,float a,float h,float t){
    float x=abs(a);
    float path=exp(-4.85*x);
    float dusk=1.-.556*night+.297*dawn;
    float edge=smoothstep(.049,.346,x);
    float centre=h-.048-.028*edge;
    float flame=path*exp(-abs(centre)*20.);
    vec3 light=mix(vec3(1.13,.454,.153)*dusk,vec3(.203,.271,.041),curse);
    sky+=light*flame*(.537+.772*path);
    // A distant, almost horizontal veil, broken by one bright streak.
    vec2 uv=vec2(.6366198*a-.000366*t,h*7.84+.046*cos(6.*a));
    #ifndef LIGHT_SKY
      uv.y+=.05*eddy(uv*.5+vec2(.271,-.000719*t));
    #endif
    vec2 fold=texture2D(flow,uv+vec2(.317,.428)).rg;
    float drape=.74*fold.x+.26*fold.y;
    #ifndef LIGHT_SKY
      vec2 grain=texture2D(flow,uv*3.+.089*fold.x).rg;
      drape+=.162*(grain.r-.5)+.138*(grain.g-.5);
    #endif
    float d=drape-.463-.107*path;
    vec3 dim=mix(haze()*.666,vec3(.151,.124,.121)*dusk,path);
    float occlude=smoothstep(-.011,.031,d)*(1.-smoothstep(.38,.89,x));
    sky=mix(sky,dim+light*flame*.12,.875*occlude);
    sky+=light*flame*.672*exp(-83.*abs(d));
    // Swelling cloud heads form either side of the passage. The displaced
    // density field is sampled toward the sun to bevel each silver edge.
    vec2 p=vec2(.6366198*a-.000146*t+.712,1.116*h+.346);
    vec3 broad=texture2D(flow,p).rgb;
    vec2 fine=texture2D(flow,p*3.+broad.r*.081).rg;
    #ifdef LIGHT_SKY
      vec2 detail=fine;
    #else
      vec2 detail=texture2D(flow,p*12.+fine.g*.087).rg;
    #endif
    float erode=.057*(broad.g-.48)+.026*(fine.g-.51)+.0071*(detail.x+detail.y-1.);
    float height=-.021+.181*edge+.126*(broad.b-.49)+.067*(fine.r-.5);
    height+=.018*sin(12.*a)+.024*sin(23.*a);
    float bank=height-h+erode;
    float density=smoothstep(-.0011,.0029,bank);

    float side=exp(-3.75*x);
    float relief=exposure(bank,length(vec2(a,h-.202)));
    float scatter=exp(-17.*abs(bank))*(.393+.716*broad.g);
    float penumbra=smoothstep(.024,.061,bank);
    vec3 slate=mix(vec3(.039,.039,.051),vec3(.014,.022,.052),night);
    vec3 layer=slate*(.649+.324*broad.r+.273*fine.r);
    layer+=haze()*(.193*scatter+.161*(1.-penumbra))*(.891+.192*relief);
    layer+=light*side*scatter*(.047+1.62*exp(-435.*abs(bank)))*(.679+.513*relief);
    sky=mix(sky,layer,density);
    // Low sea mist and wisps collecting below the far bank.
    #ifdef LIGHT_SKY
      vec2 fog=broad.rg;
    #else
      vec2 fog=texture2D(flow,vec2(a*.9549296-.00031*t,h*4.12+.143)).rg;
    #endif
    float floorFog=1.-smoothstep(-.019,.053,h+.109*(fog.r-.451)+.031*(fog.g-.448));
    vec3 air=haze()*(.613+.537*fog.r);
    air+=light*path*path*.193;
    sky=mix(sky,air,floorFog);
    return sky;
  }

  // Crepuscular light through the broken lower shelf, sampled along
  // radial lines from the meridian. No fixed geometric rays in the sky.
  float shafts(vec2 p,float t){
    float a=atan(p.x,-p.y);
    float f=eddy(vec2(a*1.15+.002*t,.327));
    #ifdef LIGHT_SKY
      float g=f;
    #else
      float g=eddy(vec2(.073+.001*t,a*4.72));
    #endif
    float l=.661*f+.339*g;
    float fan=smoothstep(.37,.664,l)*(.36+.64*g);
    return fan*smoothstep(.068,.183,-p.y)*exp(-6.3*abs(p.x));
  }

  // A squall winds around the same opening as the blue-hour banks.
  // The lower shelf rises into a crescent and its sunlit edges turn green.
  vec3 tempest(vec2 focus,vec2 cloud,vec2 veil,float range,float h,float t){
    float x=abs(focus.x),angle=atan(focus.y,focus.x);
    float level=h-.068-.129*abs(sin(focus.x*2.03));
    float surge=exp(-34.*abs(level+.017*(veil.r-.5)));
    float opening=exp(-92.*abs(range-.109));
    float turbulence=cloud.y+.21*(veil.g-.464);
    vec2 curls=texture2D(flow,focus*vec2(3.501409,3.443)+.726+vec2(.00161*t,.284*cloud.y)).rg;
    float rolling=cloud.x-.463+.337*turbulence+.174*(curls.r+curls.g-.98);
    float lead=.015*sin(5.*angle+range*8.)+.031*(veil.r-.5);
    float high=smoothstep(.0,.097,range-.036+lead);
    float depth=rolling+.082*high+.179*surge-.121*opening;
    depth-=.155*(1.-smoothstep(.051,.087,range));
    float cover=smoothstep(-.112,.041,depth);
    float litSide=exposure(depth,range);
    float lip=exp(-29.*abs(depth))*(.72+.426*litSide);
    float gap=exp(-7.3*abs(range-.225));
    vec3 jade=vec3(.072,.196,.128);
    vec3 lime=vec3(.834,1.019,.063);
    vec3 light=mix(jade,lime,exp(-16.*max(.0,range-.063)));
    float bounce=.32+.59*(1.-smoothstep(.1,.83,h));
    float shade=1.-smoothstep(.0,.219,depth);
    vec3 leaden=vec3(.008,.015,.016)*(.799+.83*veil.g);
    vec3 lit=light*(.041*shade+.141*lip)*bounce;
    // The holes reveal a more distant deck of storm clouds, its broken
    // edges lit from behind. Reuse unwarped detail to offset the spiral.
    float gauze=smoothstep(.347,.786,.34*veil.r+.37*curls.r+.29*veil.g);
    float mistLight=gap*(.084+.52*gauze);
    vec3 storm=mix(vec3(.013,.036,.029)+light*mistLight,leaden+lit,cover);
    storm+=light*(.131+.633*lip+.139*gauze)*exp(-22.*max(0.,range-.062));
    storm+=vec3(.061,.134,.092)*gap*lip*.331;
    float close=1.-smoothstep(.019,.101,h+.26*cloud.y);
    storm=mix(storm,haze()*.516,close*.84);
    float gold=exp(-37.*x)*exp(-75.*abs(h-.029));
    float streak=eddy(vec2(.731*focus.x+.000742*t,h*19.61));
    storm+=lime*gold*(.106+1.174*smoothstep(.523,.654,streak));
    return storm;
  }

  vec3 eclipse(vec3 sky,vec3 d,float r){
    float t=clockTime;
    float a=atan(d.y*sun.z-d.z*sun.y,d.x)*.15915494;
    float aa=clamp(fwidth(r),.00018,.0037);
    float e=r-.059;
    vec2 p=vec2(a,r);
    vec3 heat=texture2D(flow,p*vec2(6.,8.)+vec2(t*.003,-t*.089)).rgb;
    float winds=eddy(vec2(a*31.+heat.r*.29,e*23.-t*.131));
    float w=.128+.816*heat.b+.486*winds;
    float flares=exp(-max(0.,e)*(139.-37.*heat.g)/w);
    float inner=exp(-max(0.,e)*321.);
    float edge=1.-smoothstep(.00014,.00067+aa,abs(e));
    float contact=3.1*exp(-42.*abs(a-.22));
    // The rim is nearly white. The much larger halo is amber, scattered
    // through the banks just behind the silhouette of the black sun.
    vec3 plasma=vec3(2.23,.583,.049)*flares*w*w+
      vec3(3.25,1.119,.123)*inner*(.463+heat.g+contact);
    plasma+=vec3(4.07,2.936,1.86)*edge;
    vec3 sulphur=vec3(1.318,1.51,.043)*(flares*w*w+inner*1.5*heat.g)+vec3(2.91,3.21,.543)*edge;
    sky+=mix(plasma,sulphur,curse)*(.92+.147*dawn-.141*night);
    vec3 disc=mix(vec3(.021,.031,.049),vec3(.031,.039,.057),smoothstep(.018,.065,r));
    disc+=vec3(.034,.019,.013)*exp(min(0.,e)*176.)*(.63+heat.r);
    disc*=1.-.343*night;
    disc=mix(disc,vec3(.002,.006,.004)+vec3(.023,.031,.007)*exp(min(0.,e)*177.),curse);
    #ifndef TONE_MAPPING
      // Film downsamples highlights into a separable bloom. Its footprint
      // is about the size of the disc. Keep the radial halo here instead
      // of letting the bright rim bleed back into the central shadow.
      float brightest=max(max(sky.r,sky.g),sky.b);
      float energy=mix(dot(sky,vec3(.2126,.7152,.0722)),brightest,.31);
      float limit=.796+.82*edge;
      sky*=limit/max(limit,energy);
    #endif
    if(cycle>0.&&r<.16)sky=meridian(sky,r,a,aa);
    return mix(disc,sky,smoothstep(-1.09*aa,.08*aa,e));
  }

  void main(){
    vec3 d=normalize(ray);
    float t=clockTime;
    float h=asin(clamp(d.y,-1.,1.));
    float range=length(d-sun);
    float a=atan(d.x,-d.z);
    vec2 focus=vec2(a,h-.202);
    float slant=.153*sin(2.*a)*exp(-1.13*abs(a));
    // Keep a gap in the stratocumulus behind the disc, even as the
    // smaller billows drift over one another and catch the backlight.
    float level=focus.y-slant;
    vec2 uv=vec2(a*.47746483,(h-.68*slant)*.891)+vec2(.428,.166);
    if(curse>0.){
      float pull=curse*(1.-smoothstep(.674,1.51,range));
      float v=(2.37*exp(-6.31*range)+.11*sin(.058*t))*pull;
      vec2 q=mat2(cos(v),-sin(v),sin(v),cos(v))*focus;
      // Match the local spiral scale at the sun, then smoothly compress
      // longitude so the storm joins up at the opposite meridian.
      float azimuth=q.x*.47746483+.2102676*sin(q.x)+.1051338*sin(2.*q.x);
      vec2 spiral=vec2(.662,.391)+vec2(azimuth,1.297*q.y);
      uv=mix(uv,spiral,curse);
    }
    // Drift after blending so a late kill cannot fast-forward the weather.
    uv.x-=.00032*t;
    vec2 cloud=bank(uv);
    vec2 veil=texture2D(flow,focus*vec2(1.59155,1.56)+vec2(.23,-.00079*t)+.201*cloud.y).rg;
    #ifdef LIGHT_SKY
      float broad=veil.g;
    #else
      float broad=eddy(vec2(uv.x*2.,uv.y*3.12)+vec2(-.00046*t,.063));
    #endif
    float cover=cloud.x-.481+.076*veil.r;
    float window=exp(-52.*level*level)*exp(-3.21*abs(a));
    float front=smoothstep(.333,1.,exp(-139.*(level+.123)*(level+.123)));
    cover+=.182*front-.167*window;
    cover+=.103*smoothstep(.105,.244,h);
    float deck=level+.019*(veil.x-.51)+.033*(broad-.48);
    float banks=.098+.297*(cloud.x-.429)+.79*cloud.y+.581*abs(deck)-.179*exp(-283.*deck*deck);
    cover=mix(banks,cover,smoothstep(.106,.298,range));
    cover-=.198*(1.-smoothstep(.046,.087,range));
    float density=smoothstep(-.056,.084,cover)*mix(.45,1.,smoothstep(.064,.416,range));
    float edge=exp(-24.*abs(cover));
    float thin=1.-smoothstep(.014,.337,cover);
    float textureLight=clamp(.62+.438*cloud.y-.361*broad,.0,1.);
    vec3 sky=skyLight(d,range,h);
    vec3 lit=mix(vec3(.048,.093,.146),vec3(.027,.046,.087),night);
    vec3 shadow=mix(vec3(.018,.038,.066),vec3(.006,.012,.031),night);
    vec3 bankColor=mix(shadow,lit,thin*textureLight+.293*edge);
    bankColor+=vec3(.011,.016,.019)*dawn;
    float glow=exp(-20.1*max(.0,range-.054));
    vec3 light=vec3(1.,.37,.091)*glow*(.267+.176*dawn);
    sky+=light*(.139+.237*veil.r+.491*edge);
    bankColor+=light*(.064+.127*thin+.898*edge);
    sky=mix(sky,bankColor,density);
    sky+=light*(.129+.047*veil.g);
    if(h<.236&&curse<1.){
      float low=1.-smoothstep(.057,.181,h);
      sky=mix(sky,shelf(sky,a,h,t),low);
      sky+=vec3(.107,.124,.147)*shafts(focus,t)*(.27-.16*night);
    }
    if(curse>0.)sky=mix(sky,tempest(focus,cloud,veil,range,h,t),curse);
    // Thin out the clouds near the pole, where longitude converges.
    float polar=smoothstep(.742,1.418,h);
    vec3 upper=mix(vec3(.011,.024,.053),vec3(.004,.009,.018),night);
    upper=mix(upper,vec3(.003,.009,.011),curse);
    sky=mix(sky,upper,polar);
    density*=1.-polar;
    // Sparse pinpricks are visible through breaks in the upper cloud.
    vec2 spot=d.xz/(1.+max(0.,d.y))*93.;
    vec2 tile=floor(spot);
    float id=textureLod(flow,(tile+.5)/vec2(textureSize(flow,0)),0.).a;
    float sparkle=step(.943,id)*(1.-smoothstep(.011,.082,length(fract(spot)-.5)));
    sky+=vec3(.096,.141,.21)*sparkle*(1.-density)*smoothstep(.22,.66,h)*(.25+.75*night);
    if(range<.229)sky=eclipse(sky,d,range);
    if(h<.027)sky=mix(sky,mist(d),1.-smoothstep(-.014,.027,h));
    gl_FragColor=vec4(sky,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

// Four Gerstner waves carry a finer layer of wind ripples. Concentrate
// the mesh near the palace, where a viewer can look right over the ledge.
const waves=`
  varying vec3 world;
  varying vec2 slope;
  varying float crest;
  uniform float clockTime;
  void swell(vec2 p,vec2 direction,float k,float height,float offset){
    float phase=k*dot(direction,p)-clockTime*sqrt(9.81*k)+offset;
    float value=height*sin(phase);
    float gradient=height*cos(phase);
    world.y+=value;
    world.xz+=direction*.65*gradient;
    slope+=k*gradient*direction;
    crest+=value*k;
  }
  void main(){
    vec2 scale=position.xz*position.xz;
    vec2 p=position.xz*(48.+93.*scale*scale);
    world=vec3(p.x,-1.765,p.y);
    slope=vec2(0.);crest=0.;
    swell(p,vec2(-.5145,.8575),.581,.236,1.14);
    swell(p,vec2(.941,.338),.932,.147,2.53);
    swell(p,vec2(.249,-.968),1.393,.116,3.1);
    #ifndef LIGHT_SKY
      swell(p,vec2(.758,.652),2.271,.062,0.);
    #endif
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
  }
`

const sea=`
  varying vec3 world;
  varying vec2 slope;
  varying float crest;
  void main(){
    vec3 v=world-cameraPosition;
    float range=length(v);
    vec3 d=normalize(v);
    float t=clockTime;
    vec2 p=world.xz;
    vec2 chop=p*vec2(.039,.059)+vec2(.004,-.019)*t+.27*slope;
    vec3 sea=texture2D(flow,chop).rgb;
    vec2 ripples=p*vec2(.166,.263)+vec2(-.022,.086)*t;
    ripples.y+=sea.b*.437;
    vec2 streak=texture2D(flow,ripples).rg;
    #ifdef LIGHT_SKY
      vec2 lace=streak.gr;
    #else
      vec2 lace=texture2D(flow,mat2(.78,-.63,.63,.78)*ripples*2.33+.148*t).rg;
    #endif
    // Wind tears the crests into little capillary waves. The slope and
    // lace distort their phase so the foam travels with the breaker.
    float close=1.-smoothstep(7.,39.,range);
    #ifdef LIGHT_SKY
      vec2 froth=texture2D(flow,ripples*3.35+.091*t).gr;
    #else
      vec2 capillary=mat2(.721,-.693,.693,.721)*p*vec2(.593,1.09);
      capillary+=vec2(.084,.193)*t+.286*slope+.169*(lace-.5);
      vec2 froth=texture2D(flow,capillary).rg;
    #endif
    vec2 rough=vec2(sea.x+.317*streak.r,streak.y+.467*lace.r)-vec2(.659,.776);
    rough+=.267*(lace.rg-.5)+close*.567*(froth-.5);
    vec3 n=normalize(vec3(-slope.x+rough.x*.74,1.,-slope.y+rough.y*.684));
    vec3 reflected=reflect(d,n);
    float sunward=pow(max(0.,-d.z),67.);
    float agate=smoothstep(.32,.78,.583*sea.b+.214*streak.r+.293*sea.r+.337*crest);
    float light=smoothstep(-.172,.309,reflected.y);
    float horizon=exp(-18.*abs(reflected.y-.016));
    float fresnel=pow(1.-clamp(dot(n,-d),0.,1.),4.);
    float curl=crest+(sea.g-.588)*.627+.254*(streak.g-.48)+.146*(lace.g-.56);
    float tide=curl+close*(.157*(froth.x-.5)+.168*(froth.y-.462));
    float breaker=smoothstep(.217,.419,tide);
    float foam=breaker*smoothstep(.453,.634,.54*lace.r+.68*froth.g);
    float spindrift=close*smoothstep(.049,.193,tide)*exp(-23.*abs(froth.g-.427));
    float shallow=(1.-smoothstep(16.,49.,range))*(.77+.23*light);
    vec3 green=mix(vec3(.004,.016,.026),vec3(.003,.064,.077),agate);
    vec3 water=mix(green,vec3(.002,.012,.01)*(.343+.694*agate),curse);
    water+=mix(vec3(.011,.138,.157),vec3(.004,.024,.015),curse)*pow(agate,5.)*shallow;
    vec3 steel=haze()*(.226+.791*light+.357*streak.r);
    water=mix(water,steel,.084+.49*fresnel);
    water+=haze()*horizon*(.202+1.14*fresnel+.311*close);
    float cresting=smoothstep(.042,.317,tide)*smoothstep(.374,.816,streak.r+lace.g*.213);
    water+=mix(vec3(.024,.096,.106),vec3(.054,.192,.094),curse)*cresting;
    water+=mix(vec3(.276,.437,.533),vec3(.217,.562,.329),curse)*(.93*foam+.262*spindrift);
    water+=ember()*(.187*sunward*(.097+.67*light+.514*streak.g)*(1.-.79*curse)
        +1.26*exp(-abs(length(reflected-sun)-.018)*31.));
    water*=1.-.246*night;
    if(range>32.)water=mix(water,mist(d),smoothstep(32.,111.,range));
    gl_FragColor=vec4(water,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

const starPaint={
  side:T.DoubleSide,depthWrite:false,transparent:true,
  blending:T.AdditiveBlending,forceSinglePass:true
}

// The seven chart lights are knots in a single celestial ray above Manta
// Quay. All star cores, luminous threads and the translucent fins draw once.
function constellation(paint){
  const points=[],ink=[],faces=[]
  function add(x,y,kind,u,v,weight){
    points.push(x,y,kind);ink.push(u,v,weight)
  }
  function join(){
    const k=points.length/3-4
    faces.push(k,k+2,k+1,k+2,k+3,k+1)
  }
  function star(x,y,size){
    for(const u of [-1,1])for(const v of [-1,1])add(x,y,2,u,v,size)
    join()
  }
  function thread(path,weight,smooth=false){
    const curve=new T.CatmullRomCurve3(path.map(([x,y])=>new T.Vector3(x,y,0)))
    const vertices=smooth?curve.getPoints(path.length*6):curve.points
    for(let i=1;i<vertices.length;i++){
      const a=vertices[i-1],b=vertices[i]
      const n=new T.Vector2(a.y-b.y,b.x-a.x).normalize().multiplyScalar(.0041)
      for(const [j,p] of [a,b].entries()){
        for(const v of [-1,1])add(p.x+v*n.x,p.y+v*n.y,1,(i-1+j)/(vertices.length-1),v,weight)
      }
      join()
    }
  }

  const center=[0,-.006],root=[0,-.109]
  for(const side of [-1,1]){
    const mirror=path=>path.map(([x,y])=>[side*x,y])
    const wing=mirror([[0,.061],[.042,.056],[.102,.034],[.189,.031],[.288,.064],[.356,.114]])
    const hem=mirror([[0,-.11],[.042,-.101],[.102,-.066],[.189,-.034],[.288,.023],[.356,.114]])
    const front=new T.CatmullRomCurve3(wing.map(([x,y])=>new T.Vector3(x,y,0))).getPoints(36)
    const back=new T.CatmullRomCurve3(hem.map(([x,y])=>new T.Vector3(x,y,0))).getPoints(36)
    for(let i=0;i<=36;i++){
      add(front[i].x,front[i].y,0,i/36,0,1)
      add(back[i].x,back[i].y,0,i/36,1,1)
      if(i)join()
    }
    thread(wing,.91,true);thread(hem,.7,true)
    thread(mirror([[.029,.056],[.068,.076],[.063,.106],[.044,.117],[.056,.092],[.035,.061]]),.9,true)
    const mid=wing[2],tip=wing[5],lower=hem[2]
    thread([center,mid,tip,lower,root],.62)
    thread([mid,lower,center],.36)
    thread(mirror([[.013,-.065],[.057,-.027],[.178,-.004],[.268,.039],[.337,.091]]),.39,true)
    for(const [x,y] of [mid,tip,lower])star(x,y,.025)
    for(const [x,y] of [wing[1],wing[4],hem[3]])star(x,y,.012)
    for(let g=0;g<3;g++){
      const y=.027-g*.013
      thread(mirror([[.042,y],[.061,y-.003],[.076,y+.003]]),.56)
    }
  }
  const tail=[root,[.017,-.163],[.081,-.196],[.138,-.209],[.203,-.245],[.237,-.296]]
  thread(tail,.79,true)
  for(const [x,y] of tail)star(x,y,.012)
  thread([[0,.058],center,root],.42)
  star(...center,.048)

  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geometry.setAttribute('ink',new T.Float32BufferAttribute(ink,3))
  geometry.setIndex(faces)
  const mesh=paint('Seven lights over Manta Quay',geometry,`
    attribute vec3 ink;
    uniform float clockTime;
    varying vec3 detail;
    varying float kind,fromHeart;
    void main(){
      float phase=clockTime*.53;
      vec2 v=position.xy;
      float x=abs(v.x);
      float wing=smoothstep(.025,.356,x)*smoothstep(-.182,-.055,v.y);
      float fin=smoothstep(.124,.29,-v.y);
      v.y+=.047*wing*sin(phase-x*4.4)+.015*sin(phase)+v.x*.067;
      v.x+=fin*.028*cos(phase*1.31+v.y*14.);
      vec3 d=vec3(-v.x,.521+.854*v.y,.854-.521*v.y);
      d-=vec3(0.,.521,.854)*.074*wing*cos(phase-x*4.4);
      if(position.z>1.5)d+=ink.z*vec3(-ink.x,.854*ink.y,-.521*ink.y);
      kind=position.z;detail=ink;
      fromHeart=length(v);
      gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*d,1.)).xyww;
    }`,`
    uniform float reveal;
    varying vec3 detail;
    varying float kind,fromHeart;
    void main(){
      vec2 v=detail.xy;
      float light=sin(clockTime*1.35-12.*fromHeart);
      vec3 col=mix(vec3(.077,.733,1.),vec3(.73,.58,1.),smoothstep(.04,.276,fromHeart));
      if(kind<.5){
        float bands=.5+.5*sin(v.x*57.-v.y*9.-clockTime);
        col*=.083+.024*bands+.063*(1.-v.y)+.037*light;
      }else if(kind<1.5){
        col*=detail.z*(.12+.88*exp(-abs(v.y)*4.))*(.94+.26*light);
      }else{
        float core=length(v);
        float spike=exp(-32.*min(abs(v.x),abs(v.y)))*max(0.,1.-core);
        col=vec3(1.,.754,.39)*(5.*exp(-11.*core)+.83*spike)+col*.73*exp(-3.2*core);
        col*=1.+light*.36;
      }
      gl_FragColor=vec4(.189*col,.53*smoothstep(fromHeart,fromHeart+.123,reveal));
      #ifdef TONE_MAPPING
        // Direct output blends after the display transform. Temper the fog
        // and line layers while leaving the seven stars at full brightness.
        if(kind<1.5)gl_FragColor.a*=kind<.5?.34:.75;
      #endif
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,starPaint)
  mesh.frustumCulled=false;mesh.renderOrder=-50
  mesh.material.uniforms.reveal={value:0}
  return mesh
}

export function orrerySky(scene,lite){
  const cycle={value:0},flow=currents(lite),clockTime={value:0},night={value:0},dawn={value:0},curse={value:0}
  function paint(name,geometry,vertexShader,fragmentShader,options={}){
    const material=new T.ShaderMaterial({
      defines:lite?{LIGHT_SKY:1}:{},
      uniforms:{flow:{value:flow},clockTime,night,dawn,curse,cycle},
      vertexShader,fragmentShader:common+fragmentShader,...options
    })
    material.map=flow
    const mesh=new T.Mesh(geometry,material)
    mesh.name=name;mesh.userData.levelOnSlope=true;scene.add(mesh)
    return mesh
  }
  const sky=paint('The eclipsed meridian',new T.SphereGeometry(1,24,16),`
    varying vec3 ray;
    void main(){
      ray=position;
      gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*ray,1.)).xyww;
    }`,heavens,{side:T.BackSide,depthWrite:false})
  sky.frustumCulled=false;sky.renderOrder=40
  const divisions=lite?86:131
  const grid=new T.PlaneGeometry(2,2,divisions,divisions).rotateX(-Math.PI/2)
  grid.boundingSphere=new T.Sphere(new T.Vector3(),205)
  const ocean=paint('The drowned sea',grid,waves,sea)
  ocean.renderOrder=35
  const manta=constellation(paint)
  manta.visible=false
  let litAt,seen=false
  const {smoothstep}=T.MathUtils
  return (time,d)=>{
    cycle.value=d?.[3456]||0
    clockTime.value=time
    curse.value=corruption(d)
    const state=d?.[1850],progress=d?.[1857]||0
    const fraction=state===7||state===9?smoothstep(progress,0,1):1
    const rank=max(0,(d?.[1997]||0)-1+fraction)
    dawn.value=smoothstep(rank,4,5)
    night.value=.25*min(4,rank)*(1-dawn.value)
    manta.visible=d?.[2145]===127
    if(manta.visible){
      litAt??=seen?time:time-3.5
      manta.material.uniforms.reveal.value=.57*smoothstep(time-litAt,0,3.5)
    }else litAt=undefined
    if(d)seen=true
  }
}
