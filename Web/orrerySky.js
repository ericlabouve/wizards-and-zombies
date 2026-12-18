import * as T from 'three'

const tau=Math.PI*2,{cos,sin,max,min,floor}=Math

// The same periodic field shapes the cloud banks, ripples and threads of water.
// Red is turbulent, green is the low-frequency current that bends it.
function currents(random){
  const size=256,field=new Float32Array(size*size),bytes=new Uint8Array(field.length*4)
  for(let n=4,gain=.55;n<=size;n*=2,gain*=.59){
    const cells=Float32Array.from({length:n*n},()=>random()-.5)
    for(let j=0;j<size;j++){
      let y=j*n/size
      const row=floor(y)*n,next=(row+n)%(n*n)
      y-=floor(y);y*=y*(3-2*y)
      for(let i=0;i<size;i++){
        let x=i*n/size
        const a=floor(x),b=(a+1)%n,k=j*size+i
        x-=a;x*=x*(3-2*x)
        field[k]+=gain*((cells[row+a]*(1-x)+cells[row+b]*x)*(1-y)+(cells[next+a]*(1-x)+cells[next+b]*x)*y)
        const value=min(255,max(0,(.5+field[k])*255))
        if(n===16)bytes[4*k+1]=value
        if(n===size){
          bytes[4*k]=value
          bytes[4*k+2]=random()*256
          bytes[4*k+3]=random()*256
        }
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
  // Each component eases from zero to one as a guardian leaves the court.
  uniform vec4 victories;
  uniform float sunrise;
  uniform vec2 resonance;
  uniform float arrival;
  const vec3 sun=normalize(vec3(-.18,.241,-1.));
  const vec3 gold=vec3(1.,.48,.17);
  const vec3 lilac=vec3(.275,.205,.48);
  const vec3 twilight=vec3(.054,.047,.16);
  float eddy(vec2 p){return texture2D(flow,p).r;}
  float billow(vec2 p){return texture2D(flow,p).g;}
  vec3 horizon(vec3 dir){
    float a=max(0.,dot(dir,sun));
    float arc=a*a*a*a;
    vec3 clear=mix(vec3(.23,.245,.53),vec3(1.48,.60,.34),arc);
    if(victories.x==0.)return clear;
    clear=mix(clear,mix(vec3(.088,.102,.267),vec3(.87,.28,.15),arc),victories.x);
    clear=mix(clear,mix(vec3(.037,.25,.39),vec3(.35,.261,.46),arc),victories.y);
    clear=mix(clear,mix(vec3(.178,.068,.208),vec3(.759,.115,.128),arc),victories.z);
    clear=mix(clear,mix(vec3(.043,.047,.132),vec3(.158,.132,.421),arc),victories.w);
    return mix(clear,mix(vec3(.196,.14,.26),vec3(1.97,.804,.256),sqrt(a)),sunrise);
  }
`

const heavens=`
  varying vec3 ray;
  uniform float chart;
  float stroke(float d,float width,float aa){
    return 1.-smoothstep(max(0.,width-aa*.5),width+aa*.5,abs(d));
  }
  // Fixed star positions with individual periods. The brightest show four spikes.
  vec3 stars(vec2 uv){
    vec2 cell=floor(uv),f=fract(uv)-.5;
    vec2 seed=textureLod(flow,(cell+.5)/256.,0.).ba;
    f-=(seed-.5)*.56;
    float bright=fract(87.52*seed.x+seed.y*41.77);
    float flare=smoothstep(.985,.998,bright);
    float core=1.-smoothstep(.01,.068+flare*.075,length(f));
    float crossLight=exp(-27.*length(f))+.15*exp(-82.*min(abs(f.x),abs(f.y)))*max(0.,1.-4.*length(f));
    return mix(vec3(.53,.73,1.),vec3(1.,.68,.37),seed.x)
      *smoothstep(.78,1.,bright)*(.94+.34*sin(clockTime*(1.+seed.x)+cell.y))
      *(core+flare*7.*crossLight);
  }

  vec3 curtains(vec3 d,float dist){
    // Folded curtains of light, with thin vertical rays. Use a direction
    // around the horizon so the sky closes without a seam behind the camera.
    vec2 v=d.xz*inversesqrt(max(.07,dot(d.xz,d.xz)));
    float t=clockTime*.045;
    float drift=billow(v*.59+vec2(.1*t,-.18*t));
    float bend=.26+.34*(drift-.5)+.105*sin(v.x*4.9+v.y*3.1+t);
    vec2 u=v*1.93+vec2(t*.082,-t*.09);
    float h=d.y-bend-.148*(eddy(u)-.51);
    float folds=eddy(u*4.1+vec2(.12*t,h*.23));
    h+=.051*(folds-.46);
    float threads=.44+.92*eddy(u*13.2+vec2(.071*t,.63*h));
    float rim=exp(-abs(h)*91.)+.65*exp(-abs(h+.06-.113*folds)*48.);
    float veil=smoothstep(-.02,.011,h)*exp(-max(h,0.)*9.);
    vec3 low=mix(vec3(.014,.62,.52),vec3(.825,.113,.22),victories.z);
    low=mix(low,vec3(.28,.074,.68),victories.w);
    low=mix(low,vec3(.073,.79,.58),sunrise);
    vec3 high=mix(vec3(.115,.236,.82),vec3(.72,.267,.58),smoothstep(.22,.56,drift));
    vec3 col=mix(low,high,smoothstep(-.03,.23,h));
    float strength=(.36+.63*folds)*threads*(.53*rim+1.61*veil);
    return col*strength*smoothstep(.035,.22,d.y)*smoothstep(.135,.44,dist);
  }

  // In the Syzygy, a procession of worlds lines up across the sun.
  vec3 conjunction(vec3 sky,vec2 p,float aa){
    vec2 a=mat2(.993,.118,-.118,.993)*p;
    a.x=abs(a.x);
    float passage=sunrise*.152;
    vec2 offset=a-vec2(.303+passage,-.002);
    bool outer=a.x>.392+passage;
    if(outer)offset=a-vec2(.493+passage,0.);
    float radius=outer?.031:.053;
    float edge=length(offset)-radius;
    vec3 hue=p.x>0.?vec3(.51,.82,1.):vec3(1.,.54,.26);
    float arc=stroke(a.y,.00091,aa)*smoothstep(.122,.141,a.x)*(1.-smoothstep(.45,.57,a.x));
    sky+=hue*(.26*arc+.57*exp(-abs(edge)*56.));
    float face=sqrt(max(0.,1.-dot(offset,offset)/(radius*radius)));
    float lit=clamp(.02-offset.x/radius-.59*face,0.,1.);
    vec3 moon=vec3(.009,.007,.031)+hue*(.054*(1.-face)+.53*lit+exp(-abs(edge)*562.));
    return mix(moon,sky,smoothstep(-aa,aa,edge));
  }

  vec3 eclipse(vec3 sky,vec3 d){
    vec3 side=normalize(cross(sun,vec3(0,1,0)));
    vec2 p=vec2(dot(d,side),dot(d,cross(side,sun)));
    float r=length(p),aa=clamp(fwidth(r),.0005,.008);
    vec2 radial=p/max(r,.001);
    float phase=atan(p.y,p.x+.00001);
    float wind=eddy(radial*.51+clockTime*.003)+.55*eddy(radial*2.75+p*.61);
    float limb=r-.121;
    float edge=limb+.0013*(eddy(p*15.+clockTime*.006)-.5);
    float rays=.97+1.8*(wind-.79);
    float jewel=length(radial-vec2(.811,-.585));
    vec3 fire=vec3(1.,.247,.053)*rays*exp(-max(0.,edge)*22.);
    fire+=gold*(1.5+wind)*exp(-abs(edge)*111.);
    fire+=vec3(6.,3.15,1.15)*stroke(edge,.0023,aa);
    fire+=vec3(10.,5.,1.6)*exp(-jewel*8.-abs(limb)*72.);
    fire+=gold*exp(-jewel*2.)*stroke(limb-.003,.005,aa);
    vec3 moon=vec3(.004,.004,.017)+vec3(.037,.011,.05)*smoothstep(-.103,0.,limb)
             +gold*.34*exp(-abs(limb)*97.);
    float shadowEdge=limb;
    if(sunrise>0.){
      // The moon crosses the bright limb. The blazing rim remains fixed to
      // the dial, keeping north unmistakable even when daylight returns.
      vec2 delta=p-sunrise*vec2(-.121,.028);
      float moonEdge=length(delta)-(.121-.021*sunrise);
      shadowEdge=moonEdge;
      float streak=exp(-abs(p.y+.034)*160.)*exp(-abs(p.x-.082)*6.);
      float rays2=exp(-abs(edge)*5.2)*max(.0,rays-.47);
      vec3 glow=vec3(1.,.47,.131)*(1.11*rays2+3.15*streak);
      vec3 disk=vec3(3.82,2.27,.531)+vec3(1.3,.74,.097)*wind;
      sky=mix(disk,sky+fire+sunrise*glow,smoothstep(-aa,aa,edge));
      vec3 shadow=vec3(.004,.004,.017)+vec3(.037,.011,.05)*smoothstep(-.103,0.,moonEdge);
      shadow+=vec3(.021,.017,.052)*sunrise+gold*.34*exp(-abs(moonEdge)*97.);
      sky=mix(shadow,sky,smoothstep(-1.7*aa,0.,moonEdge));
      sky+=gold*sunrise*(.41+2.*smoothstep(.045,.15,p.x))*exp(-abs(moonEdge)*271.);
    }else{
      sky=mix(moon,sky+fire,smoothstep(-aa*1.7,0.,edge));
    }

    // Engraved ecliptic and a tilted band that passes behind the dark sun.
    float marks=abs(fract(phase*15.2789+.5+clockTime*.025)-.5);
    float dial=stroke(r-.182,.00072,aa)+.5*stroke(r-.196,.00067,aa)
              +.82*stroke(r-.189,.004,aa)*stroke(marks,.045,aa*96.);
    vec2 b=mat2(.941,-.338,.338,.941)*p;
    float orbit=length(b*vec2(1.,3.6));
    float lineAA=clamp(fwidth(orbit),.001,.018);
    float band=stroke(orbit-.384,.0021,lineAA)+.55*stroke(orbit-.346,.002,lineAA)
              +.18*stroke(orbit-.37,.019,lineAA);
    float a=clockTime*.048+2.93;
    float bead=length(b-vec2(.384*cos(a),.10667*sin(a)));
    band+=2.5*exp(-bead*100.)+stroke(bead-.012,.0011,aa);
    if(b.y>0.)band*=smoothstep(-aa,aa,shadowEdge);
    // Twelve golden hour marks kindle as the Bell Prior leaves.
    float hour=abs(fract(phase*1.909859+.5)-.5);
    float hand=stroke(hour,.009,aa*11.);
    float crown=hand*stroke(r-.224,.021,aa)
               +stroke(abs(r-.225)+hour*.082-.008,.0012,aa)*step(hour,.108);
    vec3 metal=mix(vec3(1.,.69,.36),vec3(.65,.78,1.),victories.w-sunrise);
    sky+=metal*(band*.89+(dial*.76+victories.x*.97*crown)*smoothstep(-aa,aa,shadowEdge));
    if(victories.w>0.&&sunrise<1.)sky=mix(sky,conjunction(sky,p,aa),victories.w*(1.-sunrise));
    return sky;
  }

  void main(){
    vec3 d=normalize(ray);
    float h=max(0.,d.y),dist=length(d-sun);
    vec2 uv=d.xz/(1.+h);
    vec3 base=mix(vec3(.043,.04,.17),vec3(.006,.012,.048),smoothstep(.11,.75,h));
    base+=vec3(.83,.22,.105)*exp(-dist*4.2);
    float day=clamp(.33+.68*dot(d,sun),.07,1.);
    if(victories.x>0.){
      float glow=exp(-dist*(3.9+.46*victories.w));
      vec3 dusk=vec3(.009,.016,.087)+vec3(.39,.083,.164)*glow;
      dusk=mix(dusk,vec3(.005,.017,.066)+vec3(.063,.274,.44)*glow,victories.y);
      dusk=mix(dusk,vec3(.029,.007,.061)+vec3(.55,.053,.142)*glow,victories.z);
      dusk=mix(dusk,vec3(.003,.004,.024)+vec3(.21,.048,.38)*glow,victories.w);
      vec3 morning=mix(vec3(.026,.156,.341),vec3(.029,.056,.133),smoothstep(.16,.72,h));
      dusk=mix(dusk,mix(vec3(.01,.026,.088),morning,day)+vec3(1.475,.398,.086)*exp(-dist*4.75),sunrise);
      base=mix(base,dusk,victories.x);
    }
    base+=stars(uv*61.)*smoothstep(.03,.22,h)*(1.+victories.x+.78*victories.w-2.18*sunrise*day);

    // A tilted veil of dust encircles the entire sky.
    float belt=dot(d,normalize(vec3(-.33,1.,-.26)));
    float dust=eddy(uv*1.45+billow(uv*.66)*.21);
    base+=vec3(.19,.17,.37)*exp(-abs(belt+.26*(dust-.5))*7.)*dust*dust;
    float arc=abs(belt+.09);
    base+=vec3(.23,.31,.52)*stroke(arc-.24,.0009,max(.001,fwidth(arc)));
    if(dist<.75)base=eclipse(base,d);

    // Wind combs the upper clouds into sweeping ribbons. A second, denser
    // layer catches warm light on its crests and crosses the celestial dial.
    vec2 p=uv*1.33;
    p+=vec2(-p.y,p.x)*(.16+.54*h);
    p+=vec2(.0012,-.001)*clockTime;
    float broad=billow(p);
    vec2 q=p+.095*vec2(broad,billow(p+.6));
    float n=eddy(q)+.34*eddy(q*3.6-clockTime*.002);
    float shade=n-.86*h+.168*sin(p.x*9.+p.y*8.+broad*5.);
    float cover=smoothstep(.19,.51,shade)*smoothstep(.14,.44,dist);
    vec3 cirrus=mix(vec3(.14,.075,.24),vec3(.41,.27,.47),n);
    base=mix(base,cirrus,.56*cover*(1.-.57*victories.x));
    float mass=shade+.21*(eddy(q*7.)-.5)-.055;
    float cloud=smoothstep(.29,.44,mass)*smoothstep(.104,.31,dist);
    float light=1.-smoothstep(.33,.78,mass);
    float facing=exp(-dist*1.58);
    vec3 bank=mix(twilight,lilac,light);
    bank+=vec3(1.,.39,.19)*(.11+facing*1.7)*light*light;
    bank+=vec3(.36,.48,.74)*exp(-abs(mass-.402)*31.)*(.3+facing);
    vec3 blue=vec3(.21,.25,.42);
    vec3 tint=mix(blue,vec3(.08,.39,.46),victories.y);
    tint=mix(tint,vec3(.57,.155,.36),victories.z);
    tint=mix(tint,vec3(.18,.097,.389),victories.w);
    tint=mix(tint,vec3(.77,.46,.264),sunrise*day);
    vec3 under=mix(vec3(.011,.023,.087),vec3(.063,.19,.294),sunrise*day);
    vec3 edgeColor=mix(tint,vec3(.91,.48,.21),sunrise);
    vec3 midnight=mix(under,tint*.34,light)+edgeColor*(.44+facing*1.39)*light*light;
    midnight+=vec3(.25,.41,.69)*exp(-abs(mass-.38)*29.)*(.27+facing);
    bank=mix(bank,midnight,victories.x);
    base=mix(base,bank,cloud);
    if(victories.y>0.){
      base+=curtains(d,dist)*victories.y*(1.-.73*cloud)*(.95-.41*victories.w+.32*sunrise);
    }
    // A crest of light races outwards with each victory.
    float ring=dist-(.15+1.91*resonance.x);
    base+=vec3(.68,.74,.96)*resonance.y*exp(-abs(ring)*14.);
    base+=vec3(.24,.53,1.)*arrival*exp(-abs(dist-.234)*11.);
    if(chart>0.){
      // Keep a window of night above the southern arch, even at dawn.
      vec3 v=(d-vec3(0.,.521,.854))*vec3(1.83,3.8,2.65);
      float shade=1.-smoothstep(.08,1.23,dot(v,v));
      base=mix(base,base*.119+vec3(.013,.019,.077),chart*shade);
    }
    vec3 mist=horizon(d);
    base=mix(base,mist,exp(-h*12.)*smoothstep(.07,.215,dist));

    // Hazy silhouettes beyond the floating islands.
    for(int i=0;i<2;i++){
      vec2 coast=d.xz*vec2(.62,.85)+float(i)*.315;
      float hills=eddy(coast)+.25*eddy(coast*5.6);
      float ridge=hills*hills*.19-.023-.025*float(i);
      base=mix(base,mix(twilight,mist,.62-.27*float(i)),(1.-smoothstep(ridge,ridge+.002,h))*.8);
    }
    base=mix(mist*.71,base,smoothstep(-.003,.04,h));
    gl_FragColor=vec4(base,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

const sea=`
  varying vec3 world;
  void main(){
    vec3 v=world-cameraPosition;
    float range=length(v);
    vec3 d=normalize(v);
    float t=clockTime;
    vec2 p=world.xz;
    vec2 broad=p*.019+vec2(t*.005,0.);
    vec2 ripple=p*vec2(.047,.23)+vec2(.01,.058)*t;
    ripple.y+=billow(broad)*.94;
    float f=eddy(ripple)+.17*(eddy(ripple*3.5)-.5);
    float g=eddy(ripple*vec2(2.,1.64)-t*.128);
    float h=billow(broad*1.73)+.7*f+.58*g;
    vec3 surface=mix(vec3(.006,.035,.085),vec3(.04,.26,.31),smoothstep(.73,1.69,h));
    float crest=smoothstep(1.35,1.78,h);
    vec3 reflected=d*vec3(1.,-1.,1.);
    reflected.xz+=vec2(.07*(g-.52),.03*(f-.5));
    reflected.y+=.71*(f-.51)+.43*(g-.49);
    float dist=length(reflected-sun);
    float skyGlow=pow(max(0.,dot(d,normalize(sun*vec3(1.,0.,1.)))),5.);
    vec3 crestColor=mix(vec3(.35,.74,.82),vec3(1.92,.62,.24),skyGlow);
    vec3 water=surface+crestColor*crest;
    water+=vec3(.11,.098,.28)*smoothstep(.02,.53,1.-abs(d.y))*(1.2-g);
    water+=vec3(1.12,.35,.16)*skyGlow*exp(-abs(d.y)*4.5)*(.18+smoothstep(.49,.9,g));
    water+=vec3(2.78,1.52,.65)*exp(-abs(dist-.124)*25.)*(.3+smoothstep(.32,.65,f));
    vec3 night=mix(vec3(.11,.126,.26),vec3(.06,.38,.41),victories.y);
    night=mix(night,vec3(.362,.047,.192),victories.z);
    night=mix(night,vec3(.113,.048,.312),victories.w);
    water*=1.-.58*victories.x+.71*sunrise;
    water+=night*victories.x*(1.-sunrise)*(.13+.73*crest);
    water+=sunrise*vec3(1.24,.632,.267)*skyGlow*(.118+.83*(1.-smoothstep(.008,.28,dist)));
    water=mix(water,horizon(d)*.71,smoothstep(30.,116.,range));
    gl_FragColor=vec4(water,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`


// All the distant masonry, loose rock and gilding share one static batch.
// Each island is composed in cross section, then turned about the arena.
function archipelago(paint,random,lite){
  const vertices=[],colors=[],faces=[],water=[],uv=[],indices=[]
  const stone=[.102,.091,.181],rock=[.029,.026,.073],bronze=[.79,.343,.105],
    copper=[.047,.194,.244],pine=[.021,.092,.105],lamp=[2.6,.91,.23]
  let ox,oz,c,s
  function frame(angle,r){
    c=cos(angle);s=sin(angle)
    ox=r*s;oz=-r*c
  }
  function point(x,y,z){return [ox+c*x-s*z,y,oz+s*x+c*z]}
  function quad(a,b,d,e,color,light){
    const start=vertices.length/3
    if(a===b)vertices.push(...a,...d,...e)
    else vertices.push(...a,...b,...d)
    faces.push(start,start+1,start+2)
    if(a!==b&&d!==e){
      vertices.push(...e)
      faces.push(start,start+2,start+3)
    }
    for(let i=start;i<vertices.length/3;i++)colors.push(color[0]*light,color[1]*light,color[2]*light)
  }
  // Pairs of height and radius give each broken drum its own outline.
  function turn(x,y,z,profile,n,color,jag=0){
    const offset=random()*tau,shape=[],shearX=(random()-.5)*jag,shearZ=(random()-.5)*jag
    for(let i=0;i<n;i++)shape.push(1+(random()-.5)*jag)
    let previous
    for(let j=0;j<profile.length;j+=2){
      const row=[]
      for(let i=0;i<n;i++){
        const a=offset+i*tau/n,r=profile[j+1]*shape[i]*(1+jag*(random()-.5)*.32)
        const py=y+profile[j]+(random()-.5)*jag*r*.33
        row.push(r===0&&i?row[0]:point(x+cos(a)*r+shearX*profile[j],py,z+sin(a)*r+shearZ*profile[j]))
      }
      if(previous)for(let i=0;i<n;i++){
        const next=(i+1)%n,a=offset+(i+.5)*tau/n
        const noon=max(0.,-cos(a)*(s+.18*c)-sin(a)*(c-.18*s))
        const light=.48+noon*.95+(profile[j+1]<profile[j-1]?.19:0)+(random()-.5)*.24
        quad(previous[i],previous[next],row[next],row[i],color,light)
      }
      previous=row
    }
  }
  function plume(x,z,width,height,mode){
    const a=water.length/3
    for(let i=0;i<4;i++){
      const side=i%2,v=floor(i/2)
      water.push(...point(x+width*(side-.5),height>0?-1.7+height*v:-1.32,z+width*(height>0?0:v-.5)))
      uv.push(side+mode,v)
    }
    indices.push(a,a+1,a+3,a,a+3,a+2)
  }
  function cascade(x,y,z,width){
    // Water clears the lip before separating into long ribbons and spray.
    const start=water.length/3
    const steps=lite?4:8
    for(let row=0;row<=steps;row++){
      const v=row/steps
      for(let i=0;i<=4;i++){
        const u=i/4
        water.push(...point(x+(u-.5)*width*(1+v*.33),y+.09-(y+2)*v*v,
          z-.72+Math.sqrt(v)*(1.42+width*.3)+sin(u*Math.PI)*.15))
        uv.push(u,v*v)
        const a=start+row*5+i
        if(i&&row)indices.push(a-6,a-5,a,a-6,a,a-1)
      }
    }
    const end=z+.7+width*.3
    plume(x,end,width*3.5+2,0,2)
    plume(x,end,width*2.57+1,width*.79+1,4)
  }
  function lantern(x,y,z,r,height,grand){
    const count=grand?(lite?7:10):(lite?5:6)
    turn(x,y,z,[0,r,.72*height,r*.88,.78*height,r*1.1],count,stone)
    turn(x,y,z,[.78*height,r*1.12,.8*height,r*1.12,.81*height,r*.7],count,bronze)
    turn(x,y,z,[.8*height,.54*r,height,.54*r],count,lamp)
    if(grand||!lite)for(let i=0;i<count;i++){
      const a=i*tau/count
      turn(x+.83*r*cos(a),y,z+.83*r*sin(a),[.8*height,.135*r,height,.12*r],4,stone)
    }
    const top=y+height
    turn(x,top,z,[0,r*1.25,.19*r,r*1.23,.26*r,r],count,bronze)
    turn(x,top,z,grand
      ? [.23*r,r,.67*r,1.14*r,1.12*r,.97*r,1.64*r,.39*r,2.14*r,.07*r]
      : [.23*r,r,.9*r,.44*r,2.6*r,.06*r],count,copper)
    turn(x,top,z,[1.89*r,.167*r,2.35*r,.22*r,3.88*r,0],5,bronze)
  }
  function isle(angle,distance,y,size,style){
    frame(angle,distance)
    const r=size
    plume(0,0,r*4.5,0,6)
    const depth=r*(.51+.48*random())
    turn(0,y,0,[-depth,0,-.67*depth,.58*r,-.32*depth,.86*r,-.04*r,r,0,.77*r],14,rock,.62)
    for(let i=0;i<(lite?4:8);i++){
      const a=i*2.4,w=r*(.153+.19*random())
      turn(.52*r*cos(a),y-.05*r,.57*r*sin(a),[-depth*(.63+.86*random()),0,-.55*depth,w,-.26*depth,1.19*w,0,.83*w],5,rock,.48)
    }
    for(let j=0;j<(lite?7:12);j++){
      const a=j*2.4,w=r*(.092+random()*.23),x=.8*r*sin(a),z=.8*r*cos(a)
      turn(x,y,z,[-w*(1.2+random()*1.87),0,-w,w*.87,-.22*w,w,.19*w,.63*w,.29*w,0],5,rock,.41)
      if(j%2===0)turn(x,y,z,[0,w*.35,w,w*.32,w*(1.4+1.5*random()),0],5,pine,.33)
    }
    turn(0,y,0,[-.14*r,.86*r,.06*r,.87*r,.13*r,.78*r,.13*r,0],lite?9:14,stone)
    turn(0,y,0,[0,.87*r,.05*r,.88*r],lite?9:14,bronze)
    const base=y+.12*r
    if(style===2){
      for(let i=-2;i<=2;i++){
        const x=i*.29*r,h=r*(.31+random()*.66)
        turn(x,base,0,[0,.113*r,.06*r,.114*r,.1*r,.081*r,h,.075*r,h+.05*r,0],6,stone)
      }
    }else{
      lantern(-.11*r,base,-.035*r,.254*r,r*(style===1?1.3:.68),true)
      lantern(.47*r,base,.12*r,.092*r,r*(style===1?.7:1.23),false)
      lantern(-.53*r,base,.15*r,.072*r,r*.9,false)
      if(!lite)for(let j=-2;j<=2;j++){
        const h=r*(.21+.3*random())
        turn(.207*j*r,base,.42*r,[0,r*.107,h,r*.091,h+.14*r,0],5,stone)
      }
    }
    const feed=(style===0?.34:-.49)*r
    cascade(feed,y+.032*r,1.05*r,r*(.27+random()*.26))
    cascade(feed*.37,y-.038*r,1.1*r,.12*r)
    if(style===1)cascade(-.33*feed,y-.068*r,1.05*r,.065*r)
    for(let i=0;i<(lite?3:7);i++){
      const w=r*(.012+random()*.081)
      const x=(i%2===1?-1:1)*r*(.92+.53*random())
      turn(x,y+(random()-.69)*r,random()*r,[-w*1.9,0,0,w,w*.61,0],5,rock,.77)
    }
  }

  // The eastern and western towers frame the eclipse from the starting quay.
  for(const island of [
    [.483,57,8.9,7.1,0],[-.756,72,11.4,5.83,1],[.128,112,7.1,4.3,2],[-.484,97,5.2,3.26,0],
    [1.14,78,14.3,7.8,1],[1.73,57,6.9,4.95,2],[2.09,93,17.3,6.1,0],
    [2.67,59,10.5,5.52,1],[-2.66,82,8.15,6.2,0],[-2.12,62,15.7,5.53,2],
    [-1.59,71,8.6,6.3,1],[-1.15,92,17.2,4.3,2]
  ])isle(...island)

  // Extruded ribs carry water over the straits. Behind spawn, a larger
  // broken meridian rises straight out of the sea.
  function rib(x,y,z,r,thick,depth,start,end,n,color){
    let prev
    for(let i=0;i<=n;i++){
      const a=start+(end-start)*i/n,dx=cos(a),dy=sin(a)
      const ring=[point(x+r*dx,y+r*dy,z),point(x+(r+thick)*dx,y+(r+thick)*dy,z),
        point(x+(r+thick)*dx,y+(r+thick)*dy,z-depth),point(x+r*dx,y+r*dy,z-depth)]
      if(i){
        quad(prev[0],prev[1],ring[1],ring[0],color,.84+.19*dy)
        quad(prev[1],prev[2],ring[2],ring[1],color,1.4)
        quad(prev[3],prev[0],ring[0],ring[3],color,.43)
      }
      if(i===0||i===n)quad(...ring,color,.64)
      prev=ring
    }
  }
  function aqueduct(angle,distance,start,y,span,count){
    frame(angle,distance)
    const r=.49*span
    for(let i=0;i<=count;i++){
      const x=start+i*span
      turn(x,-2,0,[0,.95,y+1.53,.53,y+2.45,.75,y+2.48,.52,y+r+2.35,.39],6,stone)
      turn(x,y,0,[.27,.82,.48,.82],6,bronze)
      if(i===count)break
      rib(x+.5*span,y,.46,r,.57,.92,0,Math.PI,11,stone)
      rib(x+.5*span,y,.48,r,.087,.037,0,Math.PI,11,bronze)
      quad(point(x,y+r,.47),point(x+span,y+r,.47),point(x+span,y+r+.68,.47),point(x,y+r+.68,.47),stone,1.1)
      quad(point(x,y+r,.5),point(x+span,y+r,.5),point(x+span,y+r+.086,.5),point(x,y+r+.086,.5),bronze,1.)
      if(!lite)for(const u of [.19,.82]){
        turn(x+span*u,y+r+.68,0,[0,.18,.37,.13,.82,0],4,stone)
      }
      plume(x,0,5.2,0,6)
      plume(x,0,2.9,0,2)
      if(i%3===0)turn(x,y+r+.39,0,[0,.53,1.,.46,2.7,0],5,bronze)
    }
    cascade(start>0?start+span*count+.38:start-.38,y+r+.3,.97,1.21)
  }
  aqueduct(.483,57,3.95,5.15,6.71,4)
  aqueduct(-1.59,71,-26,5.56,6.51,4)
  aqueduct(2.67,59,-24.6,6.41,7.84,3)
  frame(Math.PI,77)
  for(const side of [-19,19]){
    plume(side,0,11,0,6)
    plume(side,0,5.7,0,2)
  }
  for(const [start,end] of [[-.14,.71],[.766,1.79],[1.97,3.3]]){
    rib(0,-.8,0,18.6,1.1,1.48,start,end,21,stone)
    rib(0,-.8,.06,18.87,.19,.09,start,end,21,bronze)
    rib(0,-.8,-.3,16.1,.28,.42,start,end,21,copper)
  }
  for(let i=0;i<23;i++){
    const a=i*Math.PI/22
    if(i===5||i===13)continue
    const dx=cos(a),dy=sin(a),r=i%3===2?15:16.8
    quad(point(dx*r-.24*dy,dy*r-.8+.24*dx,-.71),
      point(dx*18.74-.34*dy,dy*18.74-.8+.34*dx,-.71),
      point(dx*18.74+.34*dy,dy*18.74-.8-.34*dx,-.71),
      point(dx*r+.24*dy,dy*r-.8-.24*dx,-.71),bronze,1.15)
  }
  rib(0,8.1,-.81,3.64,.38,.47,0,tau,32,bronze)
  rib(0,8.1,-1.,4.37,.091,.16,0,tau,32,copper)
  turn(0,8.1,-1.,[-3.05,0,0,1.42,3.05,0],7,[.22,1.54,2.11])
  turn(0,17.5,-.74,[-5.3,.17,2.2,.19,3.,.77,6.53,0],5,bronze)

  const stonework=new T.BufferGeometry()
  stonework.setIndex(faces)
  stonework.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  stonework.setAttribute('tint',new T.Float32BufferAttribute(colors,3))
  paint('The wandering observatories',stonework,`
    attribute vec3 tint;
    varying vec3 color,stonePos;
    void main(){
      vec3 v=position-cameraPosition;
      vec3 d=normalize(v);
      float facing=max(0.,dot(d,normalize(vec3(-.18,.241,-1.))));
      float haze=.035+.48*smoothstep(24.,125.,length(v));
      vec3 mist=mix(vec3(.126,.119,.294),vec3(.66,.291,.252),pow(facing,6.));
      stonePos=position;
      color=mix(tint,mist,haze);
      gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
    }`,`
    varying vec3 color,stonePos;
    void main(){
      vec2 p=stonePos.xz*.148+vec2(.028,-.046)*stonePos.y;
      float veins=eddy(p)+.43*eddy(p*3.3);
      vec3 surface=color*(.59+.57*veins);
      float dusk=victories.x-sunrise;
      surface*=mix(vec3(1.),vec3(.53,.59,.81),dusk);
      surface+=sunrise*(vec3(.062,.038,.029)+surface*vec3(.79,.58,.16));
      gl_FragColor=vec4(surface,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,{side:T.DoubleSide})
  const falls=new T.BufferGeometry()
  falls.setAttribute('position',new T.Float32BufferAttribute(water,3))
  falls.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  falls.setIndex(indices)
  paint('Cataracts of the upper sea',falls,`
    varying vec2 stream;
    varying float haze;
    void main(){
      stream=uv;
      haze=smoothstep(35.,125.,length(position-cameraPosition));
      gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
    }`,`
    varying vec2 stream;
    varying float haze;
    void main(){
      vec2 p=stream*vec2(1.14,.39)-vec2(.0,clockTime*.32);
      float f=eddy(p)+.56*eddy(p*vec2(2.8,4.6)-vec2(.0,clockTime*.26));
      float foam=smoothstep(.64,.976,f);
      float edge=1.-smoothstep(.29,.52,abs(stream.x-.5)+.16*(f-.74));
      float mist=1.-.73*smoothstep(.34,1.,stream.y);
      vec3 water=mix(vec3(.053,.318,.49),vec3(.61,1.29,1.56),foam);
      float opacity=edge*mist*(.51+.5*foam);
      if(stream.x>1.5){
        vec2 q=vec2(mod(stream.x,2.)-.5,stream.y-.5);
        float radius=length(q);
        water=vec3(.58,.95,1.24);
        if(stream.x>5.5){
          water=vec3(.002,.011,.046);
          opacity=.49*(1.-smoothstep(.04,.495,radius))*(1.-haze);
        }else if(stream.x>3.5){
          opacity=.49*(1.-smoothstep(.03,.47,length(q+vec2(0.,.42))+.31*(.5-f)));
        }else{
          opacity=(1.-smoothstep(.09,.51,radius))*(.62+.25*sin(57.*radius-5.*clockTime+f));
        }
      }
      water*=mix(vec3(1.),vec3(.37,.84,1.12),victories.x-sunrise);
      gl_FragColor=vec4(water,opacity*(1.-.76*haze));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,{side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true})
}


// Like the sky dome these point along world bearings, independent of the
// camera's position. Depth testing keeps both behind the playable palace.
const starPaint={
  side:T.DoubleSide,depthWrite:false,transparent:true,
  blending:T.AdditiveBlending,forceSinglePass:true
}

function meteors(paint,lite){
  const points=[],faces=[]
  for(let i=0;i<(lite?29:58);i++){
    const k=points.length/3
    for(const y of [-1,1])for(const x of [-.029,.311])points.push(x,y,i)
    faces.push(k,k+1,k+2,k+2,k+1,k+3)
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geometry.setIndex(faces)
  const mesh=paint('The rain of Asterion',geometry,`
    uniform float clockTime,sunrise;
    uniform vec4 victories;
    varying vec2 tail;
    varying float fade,seed;
    void main(){
      float id=position.z;
      seed=fract(id*.75487766);
      float fall=clockTime*(.161+.087*seed)+fract(.32249*id);
      float age=fract(fall)*3.64;
      float az=2.39996*id+.42*sin(floor(fall)*1.96+id);
      float alt=.51+.33*fract(.294*id)-age*.612;
      float trail=position.x*(.43+.77*seed);
      // The train fans out behind the head and follows its great circle.
      vec3 up=vec3(0,1,0),side=vec3(cos(az),0,sin(az));
      vec3 radial=vec3(sin(az),0,-cos(az));
      vec3 d=radial*cos(alt)+up*sin(alt);
      vec3 tangent=up*cos(alt)-radial*sin(alt);
      vec2 b=normalize(vec2(.98-.226*seed,.9));
      d+=side*(trail*b.x-age*.53*b.x)+tangent*(trail*b.y+.19*age);
      d+=(side*b.y-tangent*b.x)*position.y*.027;
      tail=position.xy;
      fade=smoothstep(0.,.19,age)*(1.-smoothstep(.59,1.,age));
      fade*=smoothstep(.073,.205,d.y)*(.97-.46*victories.w+1.12*sunrise);
      fade*=smoothstep(.17,.31,length(normalize(d)-normalize(vec3(-.18,.241,-1.))));
      gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*d,1.)).xyww;
      if(age>=1.)gl_Position=vec4(0.,0.,2.,1.);
    }`,`
    varying vec2 tail;
    varying float fade,seed;
    void main(){
      float along=clamp(1.-tail.x/.31,0.,1.);
      float glow=length(vec2(tail.x,tail.y*.027));
      float core=exp(-abs(tail.y)*22.)+.115*exp(-abs(tail.y)*4.1);
      vec3 col=mix(vec3(.24,.93,1.),vec3(1.,.536,.12),seed);
      col*=2.37*core*along*along*smoothstep(-.003,.002,tail.x);
      col+=vec3(4.7,3.32,1.56)*exp(-glow*278.);
      gl_FragColor=vec4(col,fade*victories.z);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,starPaint)
  mesh.frustumCulled=false;mesh.renderOrder=-51
  return mesh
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
      gl_FragColor=vec4(col,smoothstep(fromHeart,fromHeart+.123,reveal));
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
  let seed=41207
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const flow=currents(random),clockTime={value:0}
  const days={value:new T.Vector4(0,0,0,0)},sunrise={value:0},arrival={value:0},resonance={value:new T.Vector2()}
  function paint(name,geometry,vertexShader,fragmentShader,options={}){
    const material=new T.ShaderMaterial({
      uniforms:{flow:{value:flow},clockTime,victories:days,sunrise,arrival,resonance},
      vertexShader,fragmentShader:common+fragmentShader,...options
    })
    // The scene teardown collects texture properties on each material.
    material.map=flow
    const mesh=new T.Mesh(geometry,material)
    mesh.name=name;scene.add(mesh)
    return mesh
  }
  const sky=paint('The eclipsed meridian',new T.SphereGeometry(1,24,16),`
    varying vec3 ray;
    void main(){
      ray=position;
      gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*ray,1.)).xyww;
    }`,heavens,{side:T.BackSide,depthWrite:false})
  const chart=sky.material.uniforms.chart={value:0}
  sky.frustumCulled=false;sky.renderOrder=40
  const ocean=paint('The drowned sea',new T.PlaneGeometry(264,264,lite?16:44,lite?16:44).rotateX(-Math.PI/2),`
    varying vec3 world;
    uniform float clockTime;
    void main(){
      world=position;
      world.y=-1.5+.064*sin(.72*position.z+clockTime*1.35+.41*position.x)+.089*sin(position.x*.94-clockTime*.93);
      gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    }`,sea)
  ocean.renderOrder=35
  archipelago(paint,random,lite)
  const shower=meteors(paint,lite),manta=constellation(paint)
  shower.visible=manta.visible=false
  let litAt,seen=false
  const {smoothstep}=T.MathUtils
  return (time,d)=>{
    clockTime.value=time
    const state=d?.[1850],progress=d?.[1857]||0
    const departing=state===7||state===9
    const fraction=departing?smoothstep(progress,0,1):1
    const rank=max(0,(d?.[1997]||0)-1+fraction)
    days.value.set(min(rank,1),smoothstep(rank,1,2),smoothstep(rank,2,3),smoothstep(rank,3,4))
    sunrise.value=smoothstep(rank,4,5)
    resonance.value.set(progress,departing?sin(progress*Math.PI)**2:0)
    arrival.value=state===11?smoothstep(progress,0,.95):state===12?1-smoothstep(progress,0,1):0
    shower.visible=rank>2
    manta.visible=d?.[2145]===127
    chart.value=0
    if(manta.visible){
      litAt??=seen?time:time-3.5
      chart.value=smoothstep(time-litAt,0,2.)
      manta.material.uniforms.reveal.value=.57*smoothstep(time-litAt,0,3.5)
    }else litAt=undefined
    if(d)seen=true
  }
}
