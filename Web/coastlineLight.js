import * as T from 'three'

// A weathered six-metre patch shared by every outcrop. The relief,
// cracks, ridges and grit all tile and fade to a quiet grey at distance.
function strataMap(){
  const n=256,rock=new Float32Array(n*n),bed=new Float32Array(n*n)
  let seed=97213
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const clamp=x=>Math.max(0,Math.min(1,x))
  const soft=x=>x*x*(3.-2.*x)
  for(let f=4;f<=128;f*=2){
    const g=Float32Array.from({length:f*f},()=>random()-.5)
    const amp=.77*Math.pow(4/f,.71)
    for(let k=0;k<n*n;k++){
      const x=k%n*f/n,y=(k/n|0)*f/n
      const u=x|0,v=y|0
      const a=soft(x-u),b=soft(y-v)
      const l=f*v,h=f*((v+1)%f),r=(u+1)%f
      const p=(1-b)*(g[l+u]*(1-a)+g[l+r]*a)+b*(g[h+u]*(1-a)+g[h+r]*a)
      rock[k]+=p*amp
      bed[k]+=(.42-Math.abs(p))*amp
    }
  }
  const pixels=new Uint8ClampedArray(n*n*4)
  const f=10,cell=Float32Array.from({length:f*f*2},random)
  for(let k=0;k<n*n;k++){
    const x=(k%n+.5)*f/n+rock[k]*.339
    const y=((k/n|0)+.5)*f/n+bed[k]*.394
    const u=Math.floor(x),v=Math.floor(y)
    let a=3,b=3
    for(let i=u-1;i<=u+1;i++)for(let j=v-1;j<=v+1;j++){
      const offset=((i+f)%f+(j+f)%f*f)*2
      const d=(x-i-cell[offset])**2+(y-j-cell[offset+1])**2
      if(d<a){b=a;a=d}else if(d<b)b=d
    }
    const gap=Math.sqrt(b)-Math.sqrt(a)
    pixels[k*4]=128+246*rock[k]
    pixels[k*4+1]=255*(.087+bed[k]*.982)
    pixels[k*4+2]=255*(1-soft(clamp(gap/.115)))
    pixels[k*4+3]=255*random()
  }
  const tex=new T.DataTexture(new Uint8Array(pixels.buffer),n,n)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter
  tex.generateMipmaps=tex.needsUpdate=true
  return tex
}

const common=`
  varying vec3 shoreP,shoreN;
  varying vec4 sand;
  uniform sampler2D grain;
  uniform float time;
`
const vertex=`
  attribute vec4 strand;
  void main(){
    sand=strand;
    shoreP=position;
    shoreN=normal;
    gl_Position=projectionMatrix*viewMatrix*vec4(shoreP,1.);
  }
`
const finish=`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`

// Strong glancing light catches the wet lips. Iron runs through each
// dark bed in fine lines, picked up only where erosion has exposed it.
const rock=`
  vec4 planes(vec3 p,vec3 wt){
    return texture2D(grain,p.xz)*wt.y+
      texture2D(grain,p.xy)*wt.z+
      texture2D(grain,p.zy)*wt.x;
  }
  void main(){
    vec3 eye=cameraPosition-shoreP;
    float distanceToEye=length(eye);
    vec3 v=eye/max(.01,distanceToEye);
    vec3 n=normalize(shoreN);
    n=dot(n,v)<0.?-n:n;
    vec3 facet=normalize(cross(dFdx(shoreP),dFdy(shoreP)));
    facet=dot(facet,v)<0.?-facet:facet;
    vec3 wt=abs(mix(n,facet,.34));
    wt*=wt;
    wt/=max(.01,wt.x+wt.y+wt.z);
    vec3 p=shoreP+vec3(.07,.0,-.21)*sand.w;
    vec4 crag=planes(p*vec3(.083,.184,.116),wt);
    p.xz=mat2(.787,.617,-.617,.787)*p.xz;
    vec4 cut=planes(p*vec3(.266,.583,.391)+.136*crag.r,wt);
    vec4 grit=texture2D(grain,p.xz*.529+p.y*vec2(.273,.471)+cut.r*.127);
    float vein=shoreP.y*1.429+.196*p.x-.219*p.z+.281*crag.r+.11*cut.r+.083*grit.r;
    float salt=abs(fract(vein)-.5);
    float iron=(1.-smoothstep(.001,.024+min(.093,fwidth(vein)),salt))*smoothstep(.323,.789,cut.r);
    float bed=sin(vein*12.57+2.1*cut.g);
    float crack=crag.b*(.173+.29*cut.r)+.33*cut.b;
    float pock=.431*crag.r+.357*cut.r+.219*grit.r;
    float light=clamp(.072+.89*pock,0.,1.);
    float grainLight=.351*cut.g+.61*grit.r+.137*grit.a;
    vec2 chop=vec2(grit.r-.5,grit.a-.5)*.391+vec2(cut.r-.5,cut.g-.5)*.427;
    n=normalize(mix(n,facet,.614)+vec3(chop.x,-chop.x*.59+chop.y*.34,chop.y));
    vec3 ray=reflect(-v,n);
    vec3 sun=vec3(0.,.200629,-.979667);
    float gleam=pow(max(0.,dot(ray,sun)),89.);
    float key=clamp(dot(n,sun),0.,1.);
    float rim=pow(1.-clamp(dot(v,n),0.,1.),3.);
    float facing=smoothstep(-.263,.221,ray.y);
    float damp=sand.y+.186*light;
    float brine=1.-smoothstep(-1.83,-.944,shoreP.y+.193*cut.r);
    vec3 shale=mix(vec3(.013,.015,.019),vec3(.057,.063,.067),light);
    shale*=.612+.16*bed+.492*grainLight;
    vec3 col=shale*(.139+.761*max(0.,n.y)+.643*key);
    col*=1.-.773*crack;
    col+=vec3(.093,.046,.024)*(iron*.47+(.176+.327*key)*crag.b*cut.r);
    col+=vec3(.038,.043,.057)*max(0.,grit.a-.29)*(.46+.57*n.y)*cut.r;
    col+=vec3(.103,.069,.053)*max(0.,pock-.33)*key;
    float glint=smoothstep(.813,.976,pock*.41+.511*grit.a+.176*cut.r);
    col+=vec3(.314,.194,.112)*glint*(.079+.731*key);
    col*=sand.x;
    vec3 sky=mix(vec3(.018,.035,.043),vec3(.081,.132,.171),facing);
    float band=exp(-19.*abs(ray.y-.098));
    vec3 gloss=sky*(.031+.511*rim);
    gloss+=mix(vec3(.023,.047,.056),vec3(.268,.134,.054),key)*band;
    gloss+=vec3(.072,.091,.098)*pow(max(0.,dot(ray,vec3(-.613,.705,.347))),13.);
    gloss+=vec3(1.19,.682,.364)*gleam*(.323+1.264*rim);
    gloss+=vec3(.113,.097,.072)*rim*key;
    col+=gloss*damp*(.121+.793*grainLight)*sand.x*(1.-.631*crack);
    col=mix(col,vec3(.026,.068,.076)+light*.084,brine*.79);
    float mist=(1.-smoothstep(-1.2,4.,shoreP.y))*smoothstep(11.,43.,distanceToEye);
    col=mix(col,vec3(.086,.118,.136),.19*mist+.08*smoothstep(22.,68.,distanceToEye));
    gl_FragColor=vec4(col,1.);
    `+finish+`
  }
`

// Sync the narrow white-water layer to the four swells in orrerySky.
// The last few metres shoal and fold, shedding spray up the rocks.
// Alongshore frequencies are whole cycles per 192 m to close the seam.
const waves=`
  attribute vec4 strand;
  void swell(vec2 dir,float k,float height,float offset){
    float h=dot(dir,position.xz)*k-time*sqrt(9.81*k)+offset;
    shoreP.y+=height*sin(h);
    shoreP.xz+=dir*.65*height*cos(h);
    shoreN.xz-=dir*k*height*cos(h);
  }
  void main(){
    shoreP=position;
    shoreN=vec3(0.,1.,0.);
    sand=strand;
    if(strand.z>3.5){
      gl_Position=projectionMatrix*viewMatrix*vec4(shoreP,1.);
      return;
    }
    swell(vec2(-.5145,.8575),.581,.236,1.14);
    swell(vec2(.941,.338),.932,.147,2.53);
    swell(vec2(.249,-.968),1.393,.116,3.1);
    #ifndef LITTLE
      swell(vec2(.758,.652),2.271,.062,0.);
    #endif
    if(strand.z>2.5){
      float phase=time*1.671+.874*strand.w;
      float burst=pow(.5+.5*sin(phase),2.);
      shoreP.y=mix(-1.856,shoreP.y,.224+.773*burst);
      shoreP.x+=.386*strand.y*sin(phase);
      shoreP.z+=.184*strand.y*cos(phase);
      gl_Position=projectionMatrix*viewMatrix*vec4(shoreP,1.);
      return;
    }
    float s=strand.y;
    float pull=1.-smoothstep(-.16,.549,strand.x);
    float burst=.5+.5*sin(1.83*time+s*.490874+1.15*sin(.425424*s));
    shoreP.y+=pull*(.093+.436*burst*burst*strand.w);
    gl_Position=projectionMatrix*viewMatrix*vec4(shoreP,1.);
  }
`
const froth=`
  void main(){
    vec2 p=shoreP.xz;
    float s=sand.y,t=time;
    if(sand.z>3.5){
      float open=1.-smoothstep(-1.07,-.13,shoreP.y);
      float tide=.5+.5*sin(.881*t+.490874*s+1.472*sin(s*.392699));
      vec3 ripple=texture2D(grain,p*.276-vec2(.02,.046)*t).rgb;
      vec3 grit=texture2D(grain,p*.794+ripple.xy*.037).rgb;
      float margin=sand.x+.311*(ripple.b-.5)+.186*(grit.b-.5);
      float reach=.688-open*(.118+.209*tide);
      float trace=1.-smoothstep(.0,.083,abs(margin-reach));
      float froth=smoothstep(.509,.819,.71*ripple.b+.51*grit.b);
      float damp=smoothstep(reach-.422,reach+.063,margin);
      float foam=open*(trace*(.174+.76*froth)+damp*froth*.37);
      vec3 wash=mix(vec3(.003,.011,.017),vec3(.059,.132,.153),open*.68);
      float grainy=.274+.361*grit.b;
      float alpha=smoothstep(0.,.31,sand.x)*min(1.,grainy*damp+.436*foam);
      gl_FragColor=vec4(wash+vec3(.321,.416,.45)*foam,alpha);
    }else if(sand.z>2.5){
      float phase=t*1.671+sand.w*.874;
      float burst=.5+.5*sin(phase);
      vec2 uv=sand.xy;
      float streak=texture2D(grain,uv*vec2(1.49,.92)-vec2(.044,.62)*t).b;
      float noise=texture2D(grain,uv*vec2(4.33,2.42)-vec2(.07,.944)*t).b;
      float fade=smoothstep(.0,.29,min(uv.x,1.-uv.x))*(1.-smoothstep(.27,.971,uv.y));
      float mist=smoothstep(.29,.89,.56*streak+.62*noise);
      gl_FragColor=vec4(vec3(.471,.578,.603)*(.41+.82*noise),fade*mist*(.14+.86*burst));
    }else{
    vec3 crosswind=texture2D(grain,p*vec2(.104,.193)+t*vec2(.019,-.031)).rgb;
    vec2 flow=vec2(.09375*s,.821*sand.x+.193*t)+crosswind.xy*.093;
    float slow=texture2D(grain,flow).b;
    vec3 wake=texture2D(grain,p*.48+vec2(-.047,.058)*t+slow*.148).rgb;
    float lace=texture2D(grain,p*1.192+wake.rg*.211+vec2(.134,-.023)*t).b;
    float edge=sand.x+.143*(crosswind.b-.5)+.179*(slow-.5)+.117*(wake.b-.5);
    float beat=1.86*t+.458149*s+1.111*sin(.392699*s);
    float rush=.5+.5*sin(beat);
    float line=.162+.114*rush+.039*sin(3.010693*s+1.43*t);
    float white=1.-smoothstep(.041,.238,abs(edge-line));
    float thin=1.-smoothstep(.008,.064,abs(edge-line-.361-.061*cos(beat)));
    float back=1.-smoothstep(.06,.696,edge);
    float run=.234*slow+.511*wake.b+.376*lace;
    float grainLine=1.-smoothstep(.004,.086,abs(run-.528));
    float web=1.-smoothstep(.001,.069,abs(run-.674));
    float bubbles=.41*grainLine+.37*web+.81*smoothstep(.558,.855,run);
    float froth=smoothstep(.427,.777,run+.132*white);
    float cap=(.092+.421*froth+.361*grainLine)*white+.496*thin*bubbles;
    cap+=back*(.131+.316*bubbles);
    float alpha=smoothstep(-.334,-.055,sand.x)*(1.-smoothstep(.721,.993,sand.x));
    alpha*=clamp(cap+.063*back,0.,.976);
    if(alpha<.013)discard;
    vec3 v=normalize(cameraPosition-shoreP);
    vec3 n=normalize(shoreN+vec3(wake.x-.5,0.,wake.y-.5)*.476);
    vec3 ray=reflect(-v,n);
    float amber=pow(max(0.,-ray.z),17.);
    vec3 surf=mix(vec3(.022,.058,.067),vec3(.541,.608,.616),clamp(cap*.71+.217*froth,0.,1.));
    surf+=vec3(.273,.179,.111)*amber*(.294+lace);
    surf*=.531+.64*lace+.232*wake.b;
    gl_FragColor=vec4(surf,alpha);
    }
    `+finish+`
  }
`
function layer(texture,clock,vert,frag,transparent,lite){
  const material=new T.ShaderMaterial({
    uniforms:{grain:{value:texture},time:clock},defines:lite?{LITTLE:1}:{},
    vertexShader:common+vert,fragmentShader:common+frag,
    transparent,depthWrite:!transparent,side:T.DoubleSide,forceSinglePass:true
  })
  material.map=texture
  material.userData.flat=true
  return material
}

export function basalt(clock){
  return layer(strataMap(),clock,vertex,rock,false,false)
}
export function breakers(texture,clock,lite){
  return layer(texture,clock,waves,froth,true,lite)
}
