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
  const vec3 sun=normalize(vec3(-.18,.241,-1.));
  const vec3 gold=vec3(1.,.48,.17);
  const vec3 lilac=vec3(.275,.205,.48);
  const vec3 twilight=vec3(.054,.047,.16);
  float eddy(vec2 p){return texture2D(flow,p).r;}
  float billow(vec2 p){return texture2D(flow,p).g;}
  vec3 horizon(vec3 dir){
    float a=max(0.,dot(dir,sun));
    return mix(vec3(.23,.245,.53),vec3(1.48,.60,.34),a*a*a*a);
  }
`

const heavens=`
  varying vec3 ray;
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
    sky=mix(moon,sky+fire,smoothstep(-aa*1.7,0.,edge));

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
    if(b.y>0.)band*=smoothstep(-aa,aa,limb);
    sky+=vec3(1.,.69,.36)*(dial*.76+band*.89);
    return sky;
  }

  void main(){
    vec3 d=normalize(ray);
    float h=max(0.,d.y),dist=length(d-sun);
    vec2 uv=d.xz/(1.+h);
    vec3 base=mix(vec3(.043,.04,.17),vec3(.006,.012,.048),smoothstep(.11,.75,h));
    base+=vec3(.83,.22,.105)*exp(-dist*4.2);
    base+=stars(uv*61.)*smoothstep(.03,.22,h);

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
    base=mix(base,cirrus,.56*cover);
    float mass=shade+.21*(eddy(q*7.)-.5)-.055;
    float cloud=smoothstep(.29,.44,mass)*smoothstep(.104,.31,dist);
    float light=1.-smoothstep(.33,.78,mass);
    float facing=exp(-dist*1.58);
    vec3 bank=mix(twilight,lilac,light);
    bank+=vec3(1.,.39,.19)*(.11+facing*1.7)*light*light;
    bank+=vec3(.36,.48,.74)*exp(-abs(mass-.402)*31.)*(.3+facing);
    base=mix(base,bank,cloud);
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
      gl_FragColor=vec4(water,opacity*(1.-.76*haze));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,{side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true})
}

export function orrerySky(scene,lite){
  let seed=41207
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const flow=currents(random),clockTime={value:0}
  function paint(name,geometry,vertexShader,fragmentShader,options={}){
    const material=new T.ShaderMaterial({
      uniforms:{flow:{value:flow},clockTime},vertexShader,fragmentShader:common+fragmentShader,...options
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
  return time=>{clockTime.value=time}
}
