import * as T from 'three'
import {daybreak} from './daybreak.js'
import {unwind} from './daybreakEscapement.js'

// Both depths keep the same meridian as the Salt Wake. The whole backdrop
// shares the Wake's repeating weather texture and follows each camera, even
// when the two players look in opposite directions.
const {sin,cos,PI}=Math,TAU=PI*2
function sequence(seed){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
}

function paintedSky(scene,lite){
  const wake=scene.getObjectByName('The eclipsed meridian')
  if(wake?.material?.map)return wake.material.map
  // A level preview can open the depths without ever creating the shore.
  const random=sequence(1719),size=lite?128:256
  const pixels=new Uint8Array(size*size*4)
  for(let n=4;n<=size;n*=2){
    const tiles=new Float32Array(n*n),wave=110*(4/n)**.75,cell=84*(4/n)**.51
    for(let k=0;k<tiles.length;k++)tiles[k]=random()
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const u=x*n/size,v=y*n/size,left=u|0,right=(left+1)%n
      const i=(v|0)*n,j=(i+n)%(n*n)
      const s=u-left,t=v-(v|0)
      const sample=(tiles[i+left]*(1-s)+tiles[i+right]*s)*(1-t)+(tiles[j+left]*(1-s)+tiles[j+right]*s)*t
      const k=4*(x+y*size)
      pixels[k]=Math.min(255,pixels[k]+sample*wave)
      pixels[k+1]=Math.min(255,pixels[k+1]+Math.min(1,1.31*sample)*cell)
      if(n===8)pixels[k+2]=sample*190+30
      if(n===size)pixels[k+3]=random()*256
    }
  }
  const map=new T.DataTexture(pixels,size,size)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=map.needsUpdate=true
  return map
}

const common=`
  uniform sampler2D flow;
  uniform float time;
  uniform float morning;
  const vec3 north=vec3(0.,.200629,-.979667);
  const vec3 brine=vec3(.089,.138,.142);
  const vec3 cinder=vec3(.117,.068,.06);
  float drift(vec2 p){return texture2D(flow,p).r;}
  float peak(float x,float sharpness){return exp(-sharpness*abs(x));}
`
const finish=`
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

const skyVertex=`
  varying vec3 ray;
  void main(){
    ray=position;
    gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;
  }
`

const halo=`
  varying vec3 ray;
  // The corona catches on the broken surface above the sea. Deep within
  // the engine its incandescent rim is a clean, uninterrupted circle.
  vec3 eclipse(vec3 bg,vec3 d,float distortion){
    vec3 offset=d-north;
    float radius=length(offset);
    float a=atan(d.y*north.z-d.z*north.y,d.x)*.15915494;
    float edge=radius-.059+distortion;
    float aa=clamp(fwidth(edge),.00028,.0062);
    #ifndef ENGINE
      aa+=.00177;
    #endif
    float h=max(.0,edge);
    vec2 p=vec2(a*5.+.004*time,radius*8.-.026*time);
    vec3 fire=texture2D(flow,p).rgb;
    float wind=drift(vec2(a*41.+.129*fire.r,h*27.-time*.071));
    float needles=fire.r*.53+fire.b*.37+.81*wind;
    float flare=exp(-h*113./(.21+needles));
    float pin=1.-smoothstep(.0001,.00068+aa,abs(edge));
    #ifdef ENGINE
      vec3 disk=vec3(.029,.014,.013)+vec3(.032,.022,.022)*smoothstep(.014,.071,radius);
      disk+=vec3(.093,.029,.009)*exp(min(0.,edge)*155.);
      vec3 amber=vec3(1.,.248,.074);
      bg+=amber*(flare*1.67*needles*needles+exp(-351.*h)*2.4);
      bg+=vec3(3.43,1.533,.638)*pin;
    #else
      vec3 disk=vec3(.021,.037,.042)+vec3(.056,.081,.087)*smoothstep(.003,.077,radius);
      disk+=vec3(.044,.06,.063)*exp(min(0.,edge)*96.);
      float sliver=1.-smoothstep(.019,.18,abs(a-.326));
      bg+=vec3(.867,.917,1.)*(flare*.78*needles+exp(-178.*h)*1.3)*(.48+sliver);
      bg+=vec3(1.31,1.164,.983)*pin;
    #endif
    #ifndef TONE_MAPPING
      float signal=mix(dot(bg,vec3(.2126,.7152,.0722)),max(max(bg.r,bg.g),bg.b),.31);
      float limit=.77+.69*pin;
      bg*=limit/max(signal,limit);
    #endif
    return mix(disk,bg,smoothstep(-.91*aa,.18*aa,edge));
  }
`

const vault=`
  // Refraction on the underside of the ocean. The projected wave field
  // foreshortens rapidly toward the horizon. Two surface currents move
  // against the long swell and roll its thin lips into lace.
  vec3 flood(vec3 d,float range,float a){
    float y=d.y;
    vec2 p=.976*d.xz/max(.067,y+.039)+cameraPosition.xz*.018;
    vec2 slow=vec2(.003,-.011)*time;
    vec3 swell=texture2D(flow,p*.426+slow).rgb;
    vec2 warp=swell.rg-.5;
    vec2 u=mat2(.979,-.202,.202,.979)*p;
    u+=vec2(-.013,.031)*time+.413*warp;
    vec3 crest=texture2D(flow,u*vec2(.736,1.269)).rgb;
    vec2 chop=texture2D(flow,2.24*u+vec2(.023,-.052)*time+.189*crest.g).rg;
    #ifdef LIGHT_SKY
      vec2 foam=chop.gr;
    #else
      vec2 foam=texture2D(flow,6.73*u+vec2(-.039,-.093)*time+.16*chop).rg;
    #endif
    float mass=.283*swell.b+.224*swell.r+.382*crest.r+.166*chop.r;
    float ripple=.58*crest.g+.316*chop.g+.16*foam.g;
    float glass=smoothstep(.44,.677,mass+.113*(ripple-.48));
    float longWave=sin(3.644*p.x+13.61*p.y+4.7*swell.b-.427*time);
    float slope=ripple-.552+.112*(mass-.5)+.041*longWave;
    float caustic=peak(slope,51.);
    float froth=smoothstep(.403,.709,.19*foam.r+.49*crest.g+.37*chop.r);
    float whitecap=peak(mass-.606+.031*longWave,72.);
    float scallop=(caustic+.49*whitecap)*smoothstep(.179,.637,froth);
    float pool=exp(-6.9*range);
    vec3 water=mix(vec3(.004,.009,.013),vec3(.019,.069,.067),glass);
    water*=.409+.617*swell.b+.391*foam.r;
    water+=vec3(.019,.066,.062)*(ripple*ripple*.54+.74*froth*glass);
    float window=smoothstep(.3,.71,.586*swell.b+.414*crest.b);
    water=mix(water,water*vec3(.788,.639,.613),1.-window);
    water+=vec3(.069,.198,.181)*window*window*glass*ripple;
    water+=vec3(.267,.391,.391)*scallop*(.041+.349*glass+1.974*pool);
    float scatter=pool*(.56+.637*glass+.18*crest.g);
    water+=vec3(.294,.434,.419)*scatter*(.32+.47*scallop);
    water+=vec3(.629,.707,.639)*exp(-13.*range)*(.189+1.47*scallop+.49*glass);
    float distort=.0087*(swell.b-.5)+.0057*(crest.r-.5)+.0021*(chop.r-.5);
    if(range<.235)water=eclipse(water,d,distort);
    // Hanging shafts broaden and lose definition toward the floor.
    float tilt=.618*sin(a*2.)-.116*cos(a*4.);
    float span=.023+(y-.22)*tilt;
    vec2 column=vec2(a*.95492966+span,.201-.0031*time+.183*y);
    vec3 shafts=texture2D(flow,column).rgb;
    float fan=drift(column*vec2(4.,.361)+vec2(.003*time,.017));
    vec2 veilMist=texture2D(flow,vec2(a*.63661977+.031-.00073*time,y*2.17)).rg;
    float beam=smoothstep(.389,.711,.449*shafts.r+.551*fan)*(.28+.36*veilMist.r+.381*veilMist.g);
    float veil=1.-smoothstep(.057,.183,y+.046*(swell.r-.5)+.059*(veilMist.r-.51));
    float center=exp(-2.1*abs(a));
    vec3 deep=brine*(.29+.184*shafts.b+.216*pool+.343*veilMist.r);
    deep+=vec3(.086,.147,.143)*(.456*center+.276*shafts.r)*beam;
    water=mix(water,deep,veil);
    float rays=beam*beam*exp(-10.7*abs(y-.118))*(.238+.866*center);
    water+=vec3(.087,.142,.139)*rays;
    return water;
  }

  vec3 bed(vec3 d,float a){
    float y=d.y;
    vec2 p=vec2(a*.63661977,y*2.86)+vec2(.381-.00067*time,.833);
    vec3 mist=texture2D(flow,p).rgb;
    vec2 fog=texture2D(flow,p*vec2(3.,.86)+.216*mist.r).rg;
    vec3 air=brine*(.38+.387*mist.r+.229*fog.g+.39*exp(-4.*abs(a)));
    // The seafloor vanishes in an unbroken bank of chalk and salt mist.
    float distant=mist.b*.077+mist.r*.059+fog.g*.026;
    float shadow=y-.95*distant+.048;
    vec3 bank=vec3(.023,.055,.062)*(.54+.51*mist.g+.273*fog.g);
    air=mix(air,bank,.73*(1.-smoothstep(-.003,.024,shadow)));
    float blanket=smoothstep(-.061,.017,y+.081*(fog.r-.449));
    // Directly below an overhead camera, azimuth has no meaning.
    float still=mix(.259,mist.b*mist.r,smoothstep(-.981,-.793,y));
    vec3 reef=vec3(.006,.013,.018)+vec3(.011,.035,.041)*still;
    vec2 uv=(cameraPosition.xz+d.xz*max(1.,cameraPosition.y+3.49)/max(.011,-y))*.04;
    vec3 shoal=texture2D(flow,uv*.43+vec2(-.002,.004)*time).rgb;
    vec2 sand=texture2D(flow,uv*3.63+.28*shoal.r+vec2(.023,-.043)*time).rg;
    float path=peak(.63*shoal.r+.31*shoal.b+.06*sand.r-.646,24.);
    float lace=peak(sand.g-.464,64.);
    reef+=vec3(.041,.071,.077)*path*(.249+.86*sand.r+.959*lace);
    float glint=peak(sand.r+.219*shoal.r-.61,211.);
    reef+=vec3(.091,.183,.173)*glint*smoothstep(.357,.79,shoal.r);
    reef+=vec3(.015,.043,.049)*shoal.g*(.45+.387*sand.r);
    return mix(reef,air,blanket);
  }
  void main(){
    vec3 d=normalize(ray);
    float a=atan(d.x,-d.z);
    float range=length(d-north);
    vec3 sky=vec3(0.);
    if(d.y>-.021)sky=flood(d,range,a);
    if(d.y<.067)sky=mix(bed(d,a),sky,smoothstep(-.021,.067,d.y));
    gl_FragColor=vec4(sky,1.);
`+finish

// Ash from the bearings rises through the winding well and is carried off
// in high clouds. Above it, a single ember still burns behind the moon.
const furnace=daybreak+`
  vec3 smoke(vec3 d,float range,float a){
    float y=d.y;
    vec2 p=vec2(a*.47746483-.0007*time,.879*y+.062-.0016*time);
    vec3 base=texture2D(flow,p).rgb;
    p+=.181*(base.gr-.5);
    vec3 cloud=texture2D(flow,p*2.+vec2(.024,.002*time)).rgb;
    vec2 wall=texture2D(flow,p*4.+vec2(.013,.221*cloud.g)).rg;
    #ifdef LIGHT_SKY
      vec2 grit=wall.gr;
    #else
      vec2 grit=texture2D(flow,p*13.+.127*wall.g).rg;
    #endif
    float body=.343*base.b+.214*cloud.r+.173*cloud.g+.169*wall.r+.101*grit.g;
    float depth=.496-body+.037*(1.-smoothstep(.047,.187,range));
    float opening=smoothstep(-.136,.091,depth);
    float glow=exp(-6.73*range);
    float rim=peak(depth+.031,46.);
    vec3 shade=vec3(.016,.014,.017)*(.477+.78*base.r+.33*grit.r);
    shade+=vec3(.039,.036,.044)*(.461+.576*cloud.b)*opening;
    vec3 fire=vec3(.721,.136,.031);
    vec3 light=fire*glow*(.087+.487*opening+.829*rim);
    shade+=light+.244*fire*exp(-13.8*range)*(.739+rim);
    float high=smoothstep(.617,.958,y);
    shade=mix(shade,vec3(.017,.013,.017),high);
    if(range<.261)shade=eclipse(shade,d,0.);
    float mist=1.-smoothstep(-.08,.246,y+.067*(cloud.r-.5));
    return mix(shade,cinder*(.453+.29*base.r+.263*wall.r),mist*.684);
  }

  vec3 vent(vec3 d,float a){
    float y=d.y;
    // A glowing vein twists far below the observatory. Haze spreads
    // the heat into the side walls, darkening toward the upper edge.
    vec2 p=(cameraPosition.xz+d.xz*max(2.,cameraPosition.y+54.)/max(.059,-y))*.0096;
    float radius=length(p);
    float turn=2.71*exp(-radius*2.673)+time*.013;
    p=mat2(cos(turn),-sin(turn),sin(turn),cos(turn))*p;
    vec3 rock=texture2D(flow,p+vec2(.0013,-.0021)*time).rgb;
    vec2 seams=texture2D(flow,2.21*p+.263*rock.g+vec2(-.0021,.0039)*time).rg;
    #ifdef LIGHT_SKY
      vec2 sparks=seams.gr;
    #else
      vec2 sparks=texture2D(flow,p*6.3+seams.r*.117+.0067*time).rg;
    #endif
    float ore=.4*rock.b+.294*rock.r+.162*seams.g+.144*sparks.r;
    float crack=peak(.521-ore,71.)*.541+.924*peak(.351-seams.g,97.);
    float red=smoothstep(.136,.467,.23+ore-.489+.091*crack);
    float center=exp(-2.379*radius);
    float blaze=pow(.083+red,3.)*(.69+.67*crack);
    vec3 molten=vec3(.056,.021,.019)*(.462+.993*ore);
    molten+=vec3(.597,.054,.007)*(blaze+.72*crack)*(.63+center);
    molten+=vec3(1.,.276,.058)*(red*.159+.431*center+.513*pow(max(0.,blaze),3.));
    vec2 uv=vec2(a*.63661977,y*.819)+vec2(.318,-time*.011);
    vec3 ash=texture2D(flow,uv).rgb;
    vec2 charcoal=texture2D(flow,uv*3.+.137*ash.r).rg;
    float cover=.41*ash.r+.187*ash.b+.23*charcoal.x+.173*charcoal.y;
    float pole=1.-smoothstep(-.991,-.837,y);
    cover=mix(cover,.383+.231*rock.r,pole);
    float soot=smoothstep(.349,.713,cover);
    vec3 dust=cinder*mix(.277+.427*ash.r+.273*charcoal.g,.591,pole);
    dust+=vec3(.201,.021,.004)*(.198+.853*soot)*smoothstep(.067,.716,-y);
    float deep=smoothstep(.109,.743,-y+.47*(cover-.529));
    return mix(dust,molten,deep*(.686-.372*soot));
  }
  void main(){
    vec3 d=normalize(ray);
    float a=atan(d.x,-d.z);
    float range=length(d-north);
    vec3 sky=vec3(0.);
    if(morning<.09){
      if(d.y>-.151)sky=smoke(d,range,a);
      if(d.y<.061)sky=mix(vent(d,a),sky,smoothstep(-.151,.061,d.y));
    }
    if(morning>0.){
      vec3 sunlit=vec3(0.);
      if(d.y>-.151)sunlit=sunriseSky(d,range,a);
      if(d.y<.061){
        vec3 abyss=vent(d,a);
        float lift=smoothstep(.194,.764,morning);
        vec3 lavender=vec3(.196,.124,.142)+.183*abyss.r*vec3(1.,.675,.59);
        lavender+=honey*.153*peak(a,4.21);
        abyss=mix(abyss,lavender,lift*(.752-.114*d.y));
        sunlit=mix(abyss,sunlit,smoothstep(-.151,.061,d.y));
      }
      sky=mix(sky,sunlit,smoothstep(.0,.09,morning));
    }
    gl_FragColor=vec4(sky,1.);
`+finish

// A single draw per school, reef or instrument. Each vertex carries four
// extra values for a part's local coordinates, surface and animation.
function sculpt(){
  const position=[],detail=[],index=[]
  function grid(cols,rows,fn){
    const first=position.length/3
    for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
      const [x,y,z,s=j/cols,t=i/rows,k=0,phase=0]=fn(j/cols,i/rows)
      position.push(x,y,z)
      detail.push(s,t,k,phase)
      if(i&&j){
        const e=first+i*(cols+1)+j
        index.push(e-cols-2,e-cols-1,e,e-cols-2,e,e-1)
      }
    }
  }
  function done(withNormals=true){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(position,3))
    g.setAttribute('detail',new T.Float32BufferAttribute(detail,4))
    g.setIndex(index)
    if(withNormals)g.computeVertexNormals()
    return g
  }
  return {grid,done,positions:position}
}

const cinch=`
  // The shared camera can climb much higher than the solo camera.
  // Cull hanging scenery above it before it can cross either wizard.
  vec4 projectScene(vec3 p){
    if(cameraPosition.y>14.&&viewMatrix[1].z>.78)return vec4(2.,2.,2.,1.);
    return projectionMatrix*viewMatrix*vec4(p,1.);
  }
`

// Alternating links are real interlocked metal, stretched through the
// straight sides. Bending the strand at each end keeps its links together.
function moorings(paint,sea,lite){
  const anchor=[],layout=[]
  const random=sequence(24289)
  const positions=[
    [-.713,48,1.39,-.154,.09],[.61,59,1.18,.101,.18],
    [-1.876,53,1.39,.161,.06],[1.51,66,1.32,.091,-.14],
    [2.943,62,1.57,-.239,-.086],[-2.533,77,1.27,.19,.142],
    [.826,92,1.56,-.056,-.071],[-.461,98,1.44,.044,-.021]
  ]
  positions.slice(0,lite?5:8).forEach(([a,r,scale,dx,dz],line)=>{
    const phase=random()*TAU
    const x=sin(a)*r,z=-cos(a)*r
    const start=line===3?8:-9
    for(let i=0,y=start;y<51;i++,y+=scale*1.17){
      anchor.push(x,y,z,scale)
      layout.push(a+.363+i*PI*.5+i*.036+random()*.16,dx,dz,phase)
    }
  })
  const g=new T.InstancedBufferGeometry()
  const sides=lite?8:12
  const frame=new T.TorusGeometry(.443,.119,4,sides).rotateZ(PI/sides)
  // The half-facet rotation gives both straight sides identical tangents.
  const pos=frame.attributes.position
  for(let i=0;i<pos.count;i++)pos.setY(i,pos.getY(i)+(pos.getY(i)>0?.252:-.252))
  g.setIndex(frame.index)
  g.setAttribute('position',pos)
  g.setAttribute('normal',frame.attributes.normal)
  g.setAttribute('uv',frame.attributes.uv)
  g.setAttribute('anchor',new T.InstancedBufferAttribute(new Float32Array(anchor),4))
  g.setAttribute('layoutData',new T.InstancedBufferAttribute(new Float32Array(layout),4))
  g.instanceCount=anchor.length/4
  return paint(sea,'Keel chains',g,cinch+`
    uniform float time;
    attribute vec4 anchor,layoutData;
    varying vec3 world,N;
    varying vec2 patina;
    void main(){
      float h=anchor.y+position.y*anchor.w;
      vec2 lean=layoutData.yz;
      float phase=time*.274+layoutData.w-.023*h;
      float yaw=layoutData.x+.16*sin(phase);
      mat2 turn=mat2(cos(yaw),sin(yaw),-sin(yaw),cos(yaw));
      float bow=sin(clamp((h+12.)*.043,0.,3.14159));
      vec2 sway=bow*vec2(.913*sin(phase),.423*cos(phase));
      vec2 v=turn*position.xz;
      world=anchor.xyz;
      world.xz+=v*anchor.w+lean*h+sway;
      world.y=h-dot(lean,v)*anchor.w;
      vec2 n=turn*normal.xz;
      N=vec3(n.x+normal.y*lean.x,normal.y-dot(lean,n),n.y+normal.y*lean.y);
      patina=uv*vec2(1.,.26)+anchor.y;
      gl_Position=projectScene(world);
    }`,`
    varying vec3 world,N;
    varying vec2 patina;
    void main(){
      float distance=length(cameraPosition-world);
      vec3 eye=normalize(cameraPosition-world);
      vec3 n=normalize(N);
      vec3 stain=texture2D(flow,patina).rgb;
      vec3 beam=normalize(vec3(.16,.895,-.447));
      float rust=smoothstep(.49,.668,stain.r);
      vec3 iron=mix(vec3(.0021,.0041,.006),vec3(.043,.029,.017),rust);
      float glint=pow(max(0.,dot(n,normalize(eye+beam))),13.);
      float edge=pow(1.-clamp(dot(n,eye),.0,1.),4.);
      iron+=vec3(.148,.24,.231)*(edge+.61*glint)*(.27+.82*stain.g);
      iron*=.266+max(0.,dot(n,beam));
      float top=smoothstep(24.,52.,world.y);
      float fog=clamp((distance-24.)*.0063+.373*top,.0,.844);
      vec3 shade=mix(iron,brine*.483,fog);
      float opacity=smoothstep(-8.,2.,world.y)*(1.-smoothstep(29.,49.,world.y));
      gl_FragColor=vec4(shade,opacity*(1.-.39*smoothstep(71.,121.,distance)));
  `+finish,{transparent:true})
}

// A family drifts against the surface current. Their leading edge is
// stiff, with the travelling flex concentrated in the wing tips and tail.
function school(paint,sea,lite){
  const body=sculpt()
  body.grid(lite?24:38,lite?6:9,(u,v)=>{
    const x=u*2-1,w=Math.abs(x)
    const brow=.387-.192*w-.38*w**4
    const trailing=-.413+.831*w-.603*w*w
    const z=brow*(1-v)+v*trailing
    const keel=Math.exp(-16*x*x)*(.37+.63*sin(PI*v))
    const y=.18*w**3-.121*keel-.038*sin(PI*v)*(1-w)
    return [x,y,z,x,v,0]
  })
  for(let side of [-1,1]){
    body.grid(4,6,(u,v)=>{
      const x=side*(.085+.014*sin(v*PI)+.093*(1-u)*(1-.841*v)+.049*v)
      return [x,-.081+.041*v+.041*sin(u*PI)*(1-v),.296+.208*v,x,0,1]
    })
  }
  body.grid(5,lite?13:24,(u,v)=>{
    const a=TAU*u,w=.0194*(1-v*.762)
    return [w*cos(a),-.057+.061*v+w*sin(a),-.349-1.146*v,w*cos(a),v,2]
  })
  const family=[
    // azimuth, radius, height, half-span, rate, initial roll
    [.316,91,26,22.8,.012,.05],
    [-.336,113,24,8.7,-.016,2.2],
    [1.81,87,28,13.7,-.022,.93],
    [-2.421,91,23,16.2,.017,3.68],
    [2.831,98,34,7.4,.023,.33],
    [-.492,108,26,5.1,-.016,4.72],
    [1.989,93,32,6.3,-.024,2.71],
    [-2.718,101,28,8.9,.019,1.84]
  ].slice(0,lite?4:8)
  const g=new T.InstancedBufferGeometry()
  const manta=body.done(false)
  g.setIndex(manta.index)
  g.setAttribute('position',manta.attributes.position)
  g.setAttribute('detail',manta.attributes.detail)
  g.setAttribute('orbit',new T.InstancedBufferAttribute(new Float32Array(family.flatMap(f=>f.slice(0,4))),4))
  g.setAttribute('pace',new T.InstancedBufferAttribute(new Float32Array(family.flatMap(f=>f.slice(4))),2))
  g.instanceCount=family.length
  const rays=paint(sea,'The long migration',g,cinch+`
    uniform float time;
    attribute vec4 detail,orbit;
    attribute vec2 pace;
    varying vec3 world;
    varying vec3 ink;
    varying float carriesChart;
    void main(){
      float a=orbit.x+time*pace.x;
      float phase=time*(.807+2.43*abs(pace.x))+pace.y;
      vec3 p=position;
      float wing=abs(p.x);
      p.y+=.216*pow(wing,1.65)*sin(phase-2.63*wing-.97*detail.y*(1.-wing));
      if(detail.z>1.5){
        float q=detail.y;
        p.x+=.149*q*q*cos(phase-4.17*q);
        p.y+=.104*q*sin(phase-3.94*q);
      }
      float heel=-.132+.314*sin(.367*phase+pace.y);
      p.xy=mat2(cos(heel),sin(heel),-sin(heel),cos(heel))*p.xy;
      float pitch=-.152+.134*sin(.763*phase);
      p.yz=mat2(cos(pitch),sin(pitch),-sin(pitch),cos(pitch))*p.yz;
      float bank=sign(pace.x)*(1.148+.379*sin(.139*phase-.58));
      p.xz=mat2(cos(bank),-sin(bank),sin(bank),cos(bank))*p.xz;
      p*=orbit.w;
      p.z-=orbit.y+5.11*sin(.39*phase+pace.y);
      p.y+=orbit.z+1.379*sin(.781*phase);
      world=p;
      world.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xz;
      ink=detail.xyz;
      carriesChart=step(20.,orbit.w);
      gl_Position=projectScene(world);
    }`,`
    varying vec3 world,ink;
    varying float carriesChart;
    uniform float chart;
    float thread(vec2 p,vec2 a,vec2 b){
      vec2 v=b-a;
      float t=clamp(dot(p-a,v)/dot(v,v),.0,1.);
      return length(p-a-t*v);
    }
    float pearl(vec2 p,float beat){
      p.y*=.57;
      float radius=length(p);
      float life=smoothstep(beat,beat+.161,chart);
      float flare=peak(min(abs(p.x),abs(p.y)),166.)*peak(radius,28.);
      float pin=1.-smoothstep(.008,.029,radius);
      return (2.17*pin+.369*peak(radius,24.)+.981*flare)*life*(.83+.17*cos(time*1.63-beat*12.));
    }
    // The Salt Wake's seven knots become markings on the great ray.
    // Work on the folded surface itself, so even a rolling wing occludes
    // its own lights and no additional stars draw over a guardian.
    vec3 sevenLights(vec2 p){
      vec2 heart=vec2(.0,.414),fore=vec2(.254,.247),aft=vec2(.254,.663),tip=vec2(.753,.389);
      float lines=min(min(thread(p,heart,fore),thread(p,heart,aft)),
                      min(thread(p,fore,tip),thread(p,aft,tip)));
      float seam=peak(lines,113.)+.46*peak(thread(p,aft,fore),117.);
      float glow=1.16*pearl(p-heart,.0)+pearl(p-fore,.217)+pearl(p-aft,.389)+pearl(p-tip,.723);
      float trace=.512*seam*smoothstep(.0,.22,chart-.75*p.x);
      return vec3(.146,.567,.624)*trace+vec3(1.,.722,.327)*glow;
    }
    void main(){
      vec3 view=normalize(cameraPosition-world);
      vec3 n=normalize(cross(dFdx(world),dFdy(world)));
      float x=abs(ink.x),v=ink.y,edge=pow(max(0.,1.-abs(dot(view,n))),3.);
      vec3 body=vec3(.004,.013,.018);
      if(ink.z<.5){
        float rib=peak(sin(42.*sqrt(x+.019)-v*3.31),6.);
        float keel=exp(-x*5.)*smoothstep(.045,.817,v);
        float lip=peak(v-.023,67.);
        float tip=smoothstep(.581,.994,x);
        float folds=(.21+.663*rib)*keel+.077*tip;
        float gills=peak(sin(v*27.+x*3.),7.)*smoothstep(.09,.198,x)*(1.-smoothstep(.193,.28,x))*step(.183,v)*step(v,.59);
        body+=vec3(.081,.419,.407)*(folds+.163*gills);
        body+=vec3(.291,.488,.494)*(.839*lip+.338*edge)*(.393+.607*abs(n.y));
      }else if(ink.z>1.5){
        float glint=smoothstep(-.26,.654,n.y+n.x*.381);
        body+=vec3(.158,.269,.256)*(.126+.421*glint+.297*edge);
      }else{
        body+=vec3(.196,.354,.347)*(.19*edge+.061);
      }
      float depth=smoothstep(65.,138.,length(cameraPosition-world));
      body=mix(body,brine*.517,.121+.416*depth);
      if(ink.z<.5&&carriesChart>.5&&chart>0.)body+=sevenLights(vec2(x,v));
      gl_FragColor=vec4(body,1.);
  `+finish,{side:T.DoubleSide})
  const chart={value:0}
  rays.material.uniforms.chart=chart
  return chart
}

// Curved ribs of extinct leviathans recede along the cold seafloor.
// Each spine has a long taper and one brighter weathered outer face.
function shoals(paint,sea,lite){
  const body=sculpt(),random=sequence(58496)
  const groups=[
    // bearing, distance, first height, count, direction of receding spine
    [-.936,59,17,10,1],[.619,87,11,6,-1],[1.383,67,15,8,1],
    [2.476,81,19,9,1],[-2.284,73,13,6,-1],[-1.963,61,9,9,1],
    [-.281,109,10,9,-1],[.966,109,13,8,-1],[3.431,107,12,7,-1]
  ]
  for(const [start,r,h,count,side] of groups.slice(0,lite?6:9)){
    for(let i=0;i<count;i++){
      const along=i/count
      const angle=start+side*(along*(.136+h*.016)+random()*.013)
      const height=(h+3)*(1-.612*along)*(.876+.19*random())
      const distance=r+25*along+random()*1.38
      const warp=random()*.276,breakAt=random()<.239&&i>1?.51+random()*.287:1
      body.grid(lite?4:6,lite?7:11,(u,v)=>{
        v*=breakAt
        const radius=height*(.113-.109*v)*(.799+.129*cos(v*11.1)+.089*sin(u*TAU*3+warp+v*8.1))
        const t=v*(1.551+warp)-.213
        const q=TAU*u
        const x=side*(height*(.451+warp)*(1-cos(t))+radius*cos(q)*cos(t))
        const y=-4.7+height*sin(t)-radius*cos(q)*sin(t)
        const z=-distance+sin(q)*radius*1.742+height*v*(.2+warp)
        return [cos(angle)*x-sin(angle)*z,y,sin(angle)*x+cos(angle)*z,u,v,i,warp]
      })
    }
  }
  paint(sea,'Grave of the first leviathans',body.done(),cinch+`
    attribute vec4 detail;
    varying vec3 N,world;
    varying vec4 along;
    void main(){
      N=normal;
      along=detail;
      world=position;
      gl_Position=projectScene(world);
    }`,`
    varying vec3 N,world;
    varying vec4 along;
    void main(){
      vec3 n=normalize(N);
      if(!gl_FrontFacing)n=-n;
      vec3 eye=cameraPosition-world;
      float range=length(eye);
      vec3 view=eye/range;
      vec3 chalk=texture2D(flow,along.xy*vec2(.914,1.637)+along.z*.171).rgb;
      vec3 light=normalize(vec3(.17,.811,-.587));
      float sheen=pow(max(0.,dot(n,normalize(view+light))),9.);
      float wet=pow(1.-clamp(dot(n,view),0.,1.),3.);
      float scrape=peak(chalk.r-.602,57.)*smoothstep(.31,.73,chalk.g);
      float lip=peak(abs(fract(along.x*2.+.048*chalk.r)-.5)-.153,31.);
      vec3 fossil=vec3(.004,.013,.016)*(.36+1.11*chalk.r+.812*max(.0,n.y));
      fossil+=vec3(.219,.287,.263)*(.183*lip+.387*scrape)*(.3+wet+.491*sheen);
      fossil+=vec3(.113,.141,.129)*(.269*wet+.619*sheen)*(.439+chalk.g);
      float high=1.-smoothstep(.671,1.,along.y);
      float haze=smoothstep(29.,119.,range)*.821+.366*(1.-high);
      float low=1.-smoothstep(-4.,4.,world.y);
      vec3 mist=mix(brine*.54,vec3(.041,.077,.078),low);
      fossil=mix(fossil,mist,clamp(.187+haze+low*.384,.0,.939));
      float opacity=smoothstep(-2.71,3.4,world.y)*(.91+.09*high);
      gl_FragColor=vec4(fossil,opacity);
  `+finish,{transparent:true,side:T.DoubleSide,forceSinglePass:true}).renderOrder=-91
}

// Cast bronze catches cool, narrow edge lights above and the red heat
// of the well below. Stamped metal plates wrap in physical units so
// their seams and rivets survive both the close and distant hoops.
const metalVertex=cinch+`
  uniform float morning;
  #ifndef WELL
    uniform vec3 spindle;
    attribute vec3 bearing;
  #endif
  attribute vec4 detail;
  varying vec3 world,N;
  varying vec4 plate;
  void main(){
    world=(modelMatrix*vec4(position,1.)).xyz;
    N=mat3(modelMatrix)*normal;
    #ifndef WELL
      // The sun winds the rings into a single crown around the sky.
      // The long radius stays rigid while the vertical axis compresses.
      if(morning>0.){
        bool planet=dot(bearing,bearing)>1.;
        vec3 center=planet?(modelMatrix*vec4(bearing,1.)).xyz:world;
        world.y+=(center.y-spindle.y)*(spindle.x-1.)+center.x*spindle.z;
        if(!planet){
          N.y/=spindle.x;
          N.x-=spindle.z*N.y;
        }
      }
    #endif
    plate=detail;
    #ifdef WELL
      gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    #else
      gl_Position=projectScene(world);
    #endif
  }
`
const metal=`
  varying vec3 world,N;
  varying vec4 plate;
  void main(){
    vec3 eye=cameraPosition-world;
    float distance=length(eye);
    vec3 v=eye/distance;
    vec3 n=normalize(N);
    if(!gl_FrontFacing)n=-n;
    vec2 p=plate.xy;
    float kind=plate.z;
    float front=clamp(dot(n,v),0.,1.);
    float edge=pow(1.-front,3.);
    vec3 rust=texture2D(flow,p*vec2(.946,.362)+plate.ww).rgb;
    #ifdef LIGHT_SKY
      vec2 grain=rust.gr;
    #else
      vec2 grain=texture2D(flow,p*vec2(4.21,1.39)+3.017*plate.w).rg;
    #endif
    float stain=smoothstep(.263,.682,.631*rust.r+.213*grain.g+.21*grain.r);
    float polish=.162+.593*stain+.317*grain.g;
    vec3 brass=mix(vec3(.018,.009,.007),vec3(.151,.058,.028),polish);
    float trim=0.,mark=0.;
    if(kind<.5){
      // The wide face of each race has a stamped edge and two rows of
      // raised fasteners. Filter the small ticks at grazing angles.
      float rim=abs(p.y-.5);
      float facing=1.-smoothstep(.015,.081,fwidth(p.x));
      float seam=abs(fract(p.x)-.5);
      float panel=smoothstep(.009,.042,seam);
      float rivet=length(vec2((seam-.063)*3.4,rim-.297));
      float ticks=peak(fract(p.x*12.)-.5,19.)*smoothstep(.167,.349,rim);
      trim=.521*peak(rim-.427,52.)+.437*peak(rim-.384,147.);
      trim+=facing*(.861*peak(rivet-.038,41.)+.574*ticks);
      brass*=.436+.564*panel;
      mark=.924*peak(seam-.037,62.)*facing;
    }else if(kind<1.5){
      trim=.371+.51*polish;
    }else if(kind<2.5){
      // Spherical counterweights: charcoal, interrupted by lines of
      // beaten metal and a narrow glowing equator.
      brass*=vec3(.096,.247,.389);
      float lat=abs(p.y-.5);
      float equator=peak(lat-.049,239.);
      float pole=smoothstep(.361,.431,lat);
      float seam=peak(fract(p.x*1.5)-.5,42.);
      float tick=peak(fract(p.x*6.)-.5,14.)*peak(lat-.103,61.);
      brass*=.613+.397*stain;
      trim=.299*seam+.712*equator+.417*pole+.391*peak(lat-.278,317.)+.321*tick;
      mark=peak(lat-.037,384.)*(.176+stain)+.38*tick;
      brass+=vec3(.007,.016,.019)*(.42+.58*rust.r);
    }else if(kind<3.5){
      brass*=.22;
    }else{
      brass*=.37+.63*polish;
      trim=.31*peak(fract(p.x)-.5,44.);
      mark=.467*smoothstep(.687,.809,rust.r+.396*grain.g);
    }
    vec3 reflection=reflect(-v,n);
    float spot=length(reflection-north);
    float crown=exp(-4.91*length(v+north));
    float day=max(.0,dot(n,north));
    float down=max(.0,-reflection.y);
    float sky=max(.0,reflection.y);
    float light=peak(spot-.116,9.)+.119*peak(spot-.23,3.7);
    vec3 col=brass*(.127+.38*day+trim*.51+.186*abs(n.y));
    col+=vec3(.469,.21,.093)*trim*(.074+.413*day+.34*edge);
    col+=vec3(.163,.129,.134)*sky*sky*polish*(.321+.63*trim);
    col+=vec3(.239,.047,.012)*down*down*polish*(.36+.57*trim);
    col+=vec3(1.021,.477,.227)*(light+.371*edge*crown)*polish;
    col+=vec3(.906,.252,.071)*mark*(.169+.643*trim);
    col+=vec3(.19,.149,.134)*edge*polish*(.15+.39*sky);
    // A dark umber lower horizon warms into the smoke over the well.
    float ash=smoothstep(19.,134.,distance);
    float low=1.-smoothstep(-23.,4.,world.y);
    vec3 air=mix(cinder*.606,vec3(.109,.029,.014),low);
    air+=vec3(.261,.076,.033)*crown;
    float haze=min(.862,.044+.449*ash+.412*low);
    if(kind>3.5)haze+=.073;
    col=mix(col,air,haze);
    float dawn=smoothstep(.197,.66,morning);
    if(dawn>.0){
      float polishLight=peak(spot,.5)*(.37+edge)*polish;
      vec3 rim=vec3(1.,.542,.289)*(.31*trim+.16*mark+.27*polishLight);
      vec3 lilac=vec3(.162,.095,.126)+vec3(.317,.134,.074)*crown;
      col=mix(col,col*vec3(1.273,1.139,1.341)+rim*.38,dawn);
      col=mix(col,lilac,.273*haze*dawn);
    }
    #ifdef WELL
      // Let smoke hang over the sheer drop. It grows denser with height
      // lost, so the half-sunk rams disappear before reaching the furnace.
      vec2 vault=vec2(atan(v.x,v.z)*.95492966,v.y*1.39-time*.017);
      vec2 hazeTex=texture2D(flow,vault+.031*rust.r).rg;
      float smog=.696*hazeTex.r+.304*hazeTex.y;
      float fall=-world.y+7.914*(smog-.531);
      vec3 smolder=mix(vec3(.072,.042,.04),vec3(.219,.043,.013),smoothstep(7.,39.,fall));
      col=mix(col*.583,smolder,.143+.59*ash+.193*smog);
      float vent=peak(fract(p.x*1.41+.086*rust.r)-.5,57.);
      float pulse=.5+.5*sin(2.631*plate.w+.461*time-2.41*p.y);
      float burn=vent*smoothstep(.18,.5,smog)*smoothstep(11.,26.,fall);
      col+=vec3(.284,.082,.023)*pulse*burn;
      float opacity=(1.-smoothstep(19.,48.,fall))*(1.-.51*ash);
      vec3 hazeLight=vec3(.181,.128,.146)+vec3(.291,.173,.089)*crown;
      col=mix(col,hazeLight,.724*dawn);
      gl_FragColor=vec4(col,opacity*(1.-.33*dawn));
    #else
      gl_FragColor=vec4(col,1.);
    #endif
`+finish

// A bevelled hoop, its axis, and the captive brass worlds riding it
// share one rigid transform. The outer races turn the opposite way.
function escapement(paint,engine,lite){
  const rings=[]
  const data=[
    // radius, pivot height, x slope, north slope, band width, angular speed, spheres
    [70,54,.674,-.502,1.391,.0039,[[.237,2.84],[1.41,4.43],[-1.816,6.75],[3.23,3.16]]],
    [84,24,-.17,.148,.631,-.0057,[[.413,3.39],[2.493,2.89],[-1.13,2.68]]],
    [101,44,-.412,-.371,1.73,.0027,[[-.551,6.82],[1.67,2.6],[-2.86,4.8]]],
    [105,15,1.44,.715,.782,.0069,[[1.16,5.8],[-.916,3.02]]]
  ]
  for(const [radius,height,sx,sy,width,speed,planets] of data.slice(0,lite?3:4)){
    const hoop=sculpt()
    const axis=new T.Vector3(-sx,1,sy).normalize()
    const north=new T.Vector3(0,sy,-1).normalize()
    const east=north.clone().cross(axis).normalize()
    // Coordinates in the inclined plane and along its spindle.
    function polar(a,r,y){
      const i=r*sin(a),j=r*cos(a)
      return [east.x*i+north.x*j+axis.x*y,
        east.y*i+north.y*j+axis.y*y,
        east.z*i+north.z*j+axis.z*y]
    }
    const path=lite?96:160,panels=Math.floor(TAU*radius/(width*3.84))
    const profile=lite?
      [[-.28,-.5],[-.28,.5],[.28,.5],[.28,-.5],[-.28,-.5]]:
      [[-.316,-.443],[-.316,.443],[-.256,.5],[.206,.5],
       [.303,.414],[.303,-.414],[.206,-.5],[-.256,-.5],[-.316,-.443]]
    for(let i=1;i<profile.length;i++){
      const side=profile[i][0]===profile[i-1][0]
      hoop.grid(path,1,(u,v)=>{
        const [r,h]=profile[i-1+v]
        return [...polar(TAU*u,radius+width*r,h*width),panels*u,v,side?0:1,radius]
      })
    }
    // Behind the running rail, a slender secondary wire held on short spacers.
    if(width>1&&!lite){
      hoop.grid(path,4,(u,v)=>{
        const theta=v*TAU
        return [...polar(u*TAU,radius+.213*cos(theta),width*1.93+.118*sin(theta)),u*panels,v,3,radius]
      })
      for(let i=0;i<26;i++){
        hoop.grid(4,1,(u,v)=>{
          const t=TAU*(i/26+.00041*sin(u*TAU))
          return [...polar(t,radius+.161*cos(TAU*u),width*(.5+v*1.48)),u,v,1,i]
        })
      }
    }

    const collars=[]
    for(const [phase,r] of planets){
      const center=polar(phase,radius,0)
      collars.push({center,start:hoop.positions.length})
      const rows=lite?10:16,cols=lite?16:28
      // Build a latitude mesh, then flare its equator into a double
      // bronze lip. The satellite encloses its bearing and turns with it.
      hoop.grid(cols,rows,(u,v)=>{
        const pos=polar(u*TAU,r*sin(v*PI),r*cos(v*PI))
        return [center[0]+pos[0],center[1]+pos[1],center[2]+pos[2],u*8,v,2,phase]
      })
      for(const latitude of lite||r<3.11?[0]:[-.043,.043]){
        hoop.grid(cols,5,(u,v)=>{
          const t=v*TAU
          const b=(1.023+.037*cos(t))*r
          const pos=polar(u*TAU,b,r*(latitude+.035*sin(t)))
          return [center[0]+pos[0],center[1]+pos[1],center[2]+pos[2],u*19,v,1,phase]
        })
      }
      if(r>5){
        // A meridian ring supports each of the heavier globes at its
        // polar bearings. The fine equator is free inside the frame.
        const azimuth=phase+Math.sign(phase)*.87
        const forward=polar(azimuth,1,0)
        const hinge=polar(azimuth+PI/2,1,0)
        hoop.grid(lite?28:48,lite?4:6,(u,v)=>{
          const t=u*TAU,edge=v*TAU
          const w=(1.289+.046*cos(edge))*r
          const depth=.061*r*sin(edge)
          const x=w*cos(t),y=w*sin(t)
          return [center[0]+forward[0]*x+axis.x*y+hinge[0]*depth,
            center[1]+forward[1]*x+axis.y*y+hinge[1]*depth,
            center[2]+forward[2]*x+axis.z*y+hinge[2]*depth,
            u*31,v,1,phase]
        })
      }
      hoop.grid(lite?6:10,1,(u,v)=>{
        const pos=polar(u*TAU,.099*r,(v-.5)*(r>5?2.69:2.39)*r)
        return [center[0]+pos[0],center[1]+pos[1],center[2]+pos[2],u,v,1,phase]
      })
    }
    const wheel=paint(engine,'Bronze race '+radius,hoop.done(),metalVertex,metal,{side:T.DoubleSide})
    // On the shrinking meridians each globe follows its own bearing,
    // while keeping its shape, axle and engraved latitude intact.
    const bearings=new Float32Array(hoop.positions.length)
    for(let i=0;i<collars.length;i++){
      const {start,center}=collars[i],end=collars[i+1]?.start||bearings.length
      for(let j=start;j<end;j+=3)bearings.set(center,j)
    }
    wheel.geometry.setAttribute('bearing',new T.BufferAttribute(bearings,3))
    wheel.position.y=height
    const spin=new T.Quaternion()
    const index=rings.length
    const spindle=new T.Vector3(1,height,0)
    wheel.material.uniforms.spindle={value:spindle}
    const [stop,z,scale,slope,up]=[
      [35,87,.537,-.033,1],
      [36,99,.457,.046,-1],
      [46,97,.536,.067,-1],
      [44,101,.466,-.081,1]
    ][index]
    const normal=new T.Vector3(0,.026,-1).normalize()
    const pitch=new T.Quaternion().setFromUnitVectors(axis,normal)
    // Move each race along its own changing spindle. Even while the
    // mechanism turns on its side, the players remain inside the wheel.
    const raised=new T.Quaternion().setFromUnitVectors(axis,new T.Vector3(0,1,0))
    rings.push({wheel,axis,speed,height,spin,raised,pitch,index,spindle,stop,z,scale,slope,up})
  }
  const {smoothstep,lerp}=T.MathUtils,arm=new T.Vector3()
  return (t,p)=>{
    for(const {wheel,axis,speed,height,spin,raised,pitch,index,spindle,stop,z,scale,slope,up} of rings){
      const spread=smoothstep(p,.011,.167)
      const delay=index*.031
      const unlatch=smoothstep(p,.195+delay,.736+delay)
      const rotation=smoothstep(p,.137+delay,.83+delay)
      const reach=smoothstep(p,.254+delay,.784+delay)
      const swing=Math.sign(speed)*rotation*(2.53+index*.286)
      const q=wheel.quaternion.identity().slerp(raised,spread).slerp(pitch,unlatch)
      arm.copy(axis).applyQuaternion(q)
      wheel.position.copy(arm).multiplyScalar(z*reach)
      wheel.position.y+=lerp(lerp(height,up>0?54+index*8:-8,spread),stop,unlatch)
      q.multiply(spin.setFromAxisAngle(axis,speed*t+swing))
      spindle.set(lerp(1,scale,unlatch),wheel.position.y,slope*unlatch)
    }
  }
}

// Beyond the last floor slab, sections of the bearing wall have broken
// loose. Some hang level, others spill down into the ash. Span the gaps
// with slack power cables and leave the northward sightline open.
function bearingWall(paint,engine,lite){
  const body=sculpt(),random=sequence(86060)
  function rim(start,end,r,h,w,depth,lean,kind){
    const sections=Math.ceil((end-start)*11)
    const profile=[[r,h-depth],[r,h],[r+w,h],[r+w,h-depth]]
    for(let i=1;i<3;i++){
      body.grid(sections,1,(u,v)=>{
        const a=start+u*(end-start)
        const [radius,y]=profile[i-1+v]
        return [radius*sin(a),y+lean*u,-radius*cos(a),u*(end-start)*radius*.24,v,kind,start]
      })
    }
    for(const u of [0,1]){
      body.grid(1,1,(s,v)=>{
        const a=start+u*(end-start),radius=r+w*s
        return [radius*sin(a),h+lean*u-v*depth,-radius*cos(a),s,v,kind,start]
      })
    }
  }
  function piston(a,r,h,depth,w,kind){
    const sides=lite?6:9
    body.grid(sides,1,(u,v)=>{
      const t=u*TAU
      return [r*sin(a)+w*cos(t),h-depth*v,-r*cos(a)+w*sin(t),u*4,v*depth*.099,kind,a]
    })
    body.grid(sides,1,(u,v)=>{
      const t=u*TAU
      return [r*sin(a)+w*cos(t)*v,h,-r*cos(a)+w*sin(t)*v,u*4,v,kind,a]
    })
  }
  function cord(a,r,h,b,s,top,sag,width){
    const x0=r*sin(a),z0=-r*cos(a),x1=s*sin(b),z1=-s*cos(b)
    const dx=x1-x0,dz=z1-z0,length=Math.hypot(dx,dz)||1
    const ax=-dz/length,az=dx/length
    body.grid(lite?6:10,3,(u,v)=>{
      const drop=4*u*(1-u),dy=top-h+4*sag*(2*u-1)
      const inv=1/Math.hypot(length,dy)
      const x=x0+u*dx,y=h+(top-h)*u-sag*drop,z=z0+u*dz
      const w=width*cos(v*TAU),b=width*sin(v*TAU)
      return [x+ax*w-az*dy*inv*b,y+length*inv*b,z+az*w+ax*dy*inv*b,u,v,3,a]
    })
  }
  // The far rams and chimneys recede behind the smoke. Some still reach
  // the remains of their bearings, others have torn off at the collar.
  const towers=lite?16:23
  for(let i=0;i<towers;i++){
    const step=TAU/towers
    const a=(i+.17*random())*step,b=a+step*(.61+.537*random())
    const r=76+random()*28
    const home=1-Math.exp(-13*(1-cos(a)))
    const h=home*(3+16*random()**3)-14.6
    const lean=(random()-.547)*14.47
    rim(a,b,r,h,7,51,lean,4)
    rim(a,b,r-.481,h+.67,1,1.763,lean,0)
    for(let j=0;j<3;j++){
      const u=(j+.37)/3,t=a+(b-a)*u
      const w=.716+2.1*random()
      const top=h+lean*u+1.83+(9*random()**2)
      piston(t,r-.48,top,57,w,4)
      piston(t,r-.48,top-.28,1.06,w*1.27,4)
      if(!lite&&random()<.67)cord(t,r,top-.46,a+.78*(b-a),r+.081,h+.78*lean-6,4,.137)
    }
  }
  // The inner lip is much lower than the observatory. The gap below
  // the player stays open and the walls continue underneath in silhouette.
  const count=lite?12:16,ends=[]
  for(let i=0;i<count;i++){
    const step=TAU/count
    const a=step*(i+.071+.24*random()),b=step*(i+.673+.287*random())
    const r=43+random()*18
    const h=-8.2-11.3*random(),w=3.6+2.11*random()
    const lean=(random()-.512)*13.1
    rim(a,b,r,h,w,27.3+random()*24,lean,4)
    rim(a,b,r-.34,h-.241,.61,.76,lean,0)
    if(!lite)rim(a,b,r-.271,h-2.54,.417,.29,lean,1)
    const teeth=Math.max(3,Math.round((b-a)*r*.311))
    for(let k=0;k<teeth;k++){
      if((13*i+5*k)%17<3)continue
      const u=(k+.09)/teeth,v=(k+.655)/teeth
      rim(a+u*(b-a),a+v*(b-a),r-1.879,h-.789+u*lean,1.881,2.9,(v-u)*lean,4)
    }
    const start=r+1.79
    const bones=lite?3:5
    for(let j=0;j<bones;j++){
      const t=(j+.23+.263*random())/bones
      const az=a+(b-a)*t,y=h+t*lean
      const width=.272+.963*random()
      const len=19+random()*24
      piston(az,r-.27,y-1.6,len,width,4)
      if(j%2===0){
        piston(az,start,y+1.212,1.864,width*.814,4)
        piston(az,r-.27,y-4.37,2.29,width*1.283,4)
      }
      if(!lite){
        const slack=random()*12
        cord(az,r,y-2.4,az+.008,r+random()-.5,y-len-slack*.163,slack*.38,.071+random()*.137)
      }
    }
    ends.push({a,b,start,low:h+lean-1,high:h-1,drop:5+random()*9})
  }
  for(let i=0;i<ends.length;i++){
    const first=ends[i],last=ends[(i+1)%ends.length]
    cord(first.b,first.start,first.low,last.a,last.start,last.high,first.drop,.17)
    if(!lite){
      cord(first.b-.011,first.start,first.low-1,last.a+.013,last.start,last.high-2,first.drop+3.6,.089)
    }
  }
  const wall=paint(engine,'Broken walls of the bearing',body.done(),metalVertex,metal,
    {side:T.DoubleSide,transparent:true,forceSinglePass:true})
  wall.material.defines.WELL=1
  wall.renderOrder=-94
}

// Sparse cinders ride the updraft outside the deck. A short flight and a
// slow fade keep the horizon clear of sparks behind the enemies.
function updraft(paint,engine,lite){
  const random=sequence(1732),body=sculpt()
  const count=lite?168:513
  for(let i=0;i<count;i++){
    const a=random()*TAU,r=40+random()*22
    const x=r*sin(a),z=-r*cos(a),y=random()
    const span=(.051+.109*random()**2)*(lite?1.26:1),rate=.046+.121*random()
    body.grid(1,1,(u,v)=>[x,y,z,u*2-1,v*2-1,span,rate])
  }
  paint(engine,'Updraft',body.done(false),`
    uniform float time;
    attribute vec4 detail;
    varying vec2 corner;
    varying float flame;
    void main(){
      float drift=position.y*61.4+time*detail.w*6.;
      float life=fract(position.y+time*detail.w);
      vec3 p=position;
      p.x+=1.174*sin(drift-.26*p.z)+.41*cos(.26*drift);
      p.z+=.97*cos(drift)+.427*sin(drift*1.671);
      p.y=-37.+life*(34.+2.*cos(drift));
      vec4 mv=viewMatrix*vec4(p,1.);
      corner=detail.xy;
      mv.xy+=vec2(corner.x+.29*sin(drift)*corner.y,corner.y*1.873)*detail.z;
      gl_Position=projectionMatrix*mv;
      flame=sin(3.14159*life)*(.613+.346*sin(drift*3.73));
    }`,`
    varying vec2 corner;
    varying float flame;
    void main(){
      float radius=dot(corner,corner);
      vec3 heat=mix(vec3(1.2,.131,.021),vec3(1.86,.641,.127),exp(-7.*radius));
      gl_FragColor=vec4(heat,flame*(1.-smoothstep(.0,.793,radius)));
  `+finish,{transparent:true,depthWrite:false,blending:T.AdditiveBlending}).renderOrder=-81
}

export function depthsSky(scene,lite){
  const flow=paintedSky(scene,lite),time={value:0}
  const sea=new T.Group(),engine=new T.Group(),morning={value:0}
  sea.name='The Inverted Sea';engine.name='The Dead Engine'
  for(const root of [sea,engine]){
    root.visible=false
    root.userData.levelOnSlope=true
    scene.add(root)
  }
  function paint(parent,name,geometry,vertexShader,fragmentShader,options={}){
    const defines={}
    if(lite)defines.LIGHT_SKY=1
    if(parent===engine)defines.ENGINE=1
    const material=new T.ShaderMaterial({
      defines,uniforms:{flow:{value:flow},time,morning},
      vertexShader,fragmentShader:common+fragmentShader,...options
    })
    material.map=flow
    const mesh=new T.Mesh(geometry,material)
    mesh.name=name
    mesh.userData.levelOnSlope=true
    mesh.frustumCulled=false
    mesh.renderOrder=33
    parent.add(mesh)
    return mesh
  }
  const sphere=new T.SphereGeometry(1,24,16)
  const backdrop={side:T.BackSide,depthWrite:false}
  paint(sea,'The suspended ocean',sphere,skyVertex,halo+vault,backdrop).renderOrder=40
  paint(engine,'Furnace well',sphere,skyVertex,halo+furnace,backdrop).renderOrder=40
  moorings(paint,sea,lite).renderOrder=-83
  const chart=school(paint,sea,lite)
  shoals(paint,sea,lite)
  const turn=escapement(paint,engine,lite)
  const release=unwind(paint,engine,lite,sculpt,finish)
  bearingWall(paint,engine,lite)
  updraft(paint,engine,lite)
  let foundAt,seen=false
  return (t,d,zone)=>{
    time.value=t
    sea.visible=zone===1
    engine.visible=zone===2
    if(engine.visible){
      morning.value=T.MathUtils.clamp(d?.[3426]||0,0,1)
      turn(t,morning.value)
      release(morning.value)
    }
    if(d?.[2145]===127){
      foundAt??=seen?t:t-3.5
      chart.value=T.MathUtils.clamp((t-foundAt)/3.5,0,1)
    }else{
      foundAt=undefined
      chart.value=0
    }
    if(d)seen=true
  }
}
