import * as T from 'three'

const {PI,sin,cos,pow,max,min,abs,sqrt}=Math,tau=2*PI
const S=(a,b,x)=>T.MathUtils.smoothstep(x,a,b)
const mix=(a,b,t)=>a+(b-a)*t

// The lens follows the same acceleration as the falling body. Place the
// actor by its centre of gravity, before compensating for the feet pivot.
function tracking(scene){
  const waist=new T.Vector3(),up=new T.Vector3(),rotation=new T.Euler()
  const hero={x:0,y:0,z:0,pitch:0,yaw:0,roll:0}
  const bounce=new T.HemisphereLight(0x7aa3bc,0x34404e,.59)
  const key=new T.DirectionalLight(0xe2f5ff,3.4)
  const edge=new T.DirectionalLight(0x8dc5ed,1.06)
  scene.add(bounce,key,key.target,edge,edge.target)
  return function track(which,t,camera){
    const wake=which===1
    bounce.visible=key.visible=edge.visible=!!which
    if(!which)return null
    const plunge=S(.16,.41,t),depth=S(.39,.9,t),draw=S(.717,.992,t)
    const fall=max(0,(t-.224)/.776)**2
    const dive=S(.482,.896,t)
    const roll=wake?.085*sin(7*t)*plunge:.18*sin(4.31*t-.86)+.057*sin(8.62*t)
    const pitch=wake?-.091+.247*S(.082,.414,t)-1.369*dive:.088*sin(t*6.28)*(1-draw)
    const yaw=wake?-.042*cos(t*7.13):(.112+.058*sin(t*4.91-.49))*(1-draw)
    if(wake){
      const centre=.921*(1-S(.56,1.04,camera.aspect))*(1-S(.12,.39,t))
      camera.position.set(.53*sin(t*7.7)-.39-centre,2.208+.196*sin(t*8.21)-68*fall,5.85-4.36*t-23.9*fall)
    }else{
      const d=.62*t+.38*t*t
      camera.position.set(1.1*sin(5.5*t-.3)*(1-draw),1.39*cos(5.93*t)*(1-draw),3.75-99*d)
    }
    camera.rotation.set(pitch,yaw,roll,'YXZ')
    camera.fov=(wake?55+9*plunge-4.2*dive:58+8*sin(t*PI))+9*(1-S(.56,1.04,camera.aspect))
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    const flight=wake?plunge:1
    const reach=wake?5.42+plunge*1.38+.37*sin(t*5):5.46+1.09*sin(t*3.14)+1.29*draw
    const size=reach*Math.tan(camera.fov*PI/360)
    const across=wake?-.309+.103*sin(7.18*t+.681)+.17*S(.23,.44,t)*(1.-S(.61,.83,t))-.143*dive:-.376+.062*cos(5.92*t)+.079*draw
    const above=wake?-.208+.328*plunge-.145*dive:.014+.181*sin(t*5.5-.64)
    waist.set(size*across*min(1.72,camera.aspect),size*above,-reach)
      .applyQuaternion(camera.quaternion).add(camera.position)
    hero.pitch=wake?.322*plunge+.808*dive+.134*sin(t*11)*plunge:.856+.131*sin(t*6.1+.31)
    hero.yaw=PI-(wake?.46+.38*plunge:.762+.162*cos(7.59*t))
    hero.roll=wake?plunge*(-.15+.41*sin(8.22*t+.45)):-.013+.311*cos(6.3*t)
    rotation.set(hero.pitch,hero.yaw,hero.roll,'YXZ')
    up.set(0,.941,0).applyEuler(rotation)
    hero.x=mix(-1.64,waist.x-up.x,flight)
    hero.y=mix(.146,waist.y-up.y,flight)+(wake?.37*pow(sin(PI*S(.146,.299,t)),2):0)
    hero.z=mix(.124,waist.z-up.z,flight)
    key.color.setHex(wake?0xffbb92:0xff9764)
    if(wake)key.color.lerp(edge.color.setHex(0x9afaff),depth)
    else edge.color.setHex(0xa2c7ed)
    bounce.color.setHex(wake?0x729eb7:0xa27872)
    key.position.set(1.3,2.1,-2.6).applyQuaternion(camera.quaternion).add(waist)
    edge.position.set(-2.8,.42,-.97).applyQuaternion(camera.quaternion).add(waist)
    key.target.position.copy(waist);edge.target.position.copy(waist)
    return hero
  }
}


// Four octaves of periodic storm cells, shorter ripples, an independent
// warp field and fine salt. One small mip chain serves both journeys.
function weather(){
  const n=256,tile=new Uint8Array(n*n*4),random=generator(73461)
  for(let i=0;i<n*n;i++)tile[i*4+3]=random()*256
  function noise(x,y,span){
    const a=x%span/span,b=y%span/span
    const i=x-x%span,j=y-y%span
    function at(x,y){return tile[4*((x%256)+(y%256)*256)+3]}
    return mix(mix(at(i,j),at(i+span,j),a*a*(3-2*a)),
      mix(at(i,j+span),at(i+span,j+span),a*a*(3-2*a)),b*b*(3-2*b))
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=4*(x+n*y)
    const low=noise(x,y,32),mid=noise(x,y,16),high=noise(x,y,8),fine=noise(x,y,4)
    tile[i]=low*.53+mid*.24+high*.14+fine*.09
    tile[i+1]=high*.52+fine*.27+noise(x,y,2)*.21
    tile[i+2]=noise(x+80,y+40,16)*.64+noise(x+80,y+40,8)*.36
  }
  const map=new T.DataTexture(tile,n,n)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
  map.generateMipmaps=true;map.needsUpdate=true
  return map
}

function generator(seed){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
}

// Adjacent spans share their edges. Split only on a hard ridge or where
// the machining marks start again on a new blade.
function workshop(){
  const xyz=[],code=[],tri=[]
  function sheet(columns,rows,point){
    const base=xyz.length/3
    for(let j=0;j<=rows;j++)for(let i=0;i<=columns;i++){
      const [x,y,z,u=i/columns,v=j/rows,h=0,k=0]=point(i/columns,j/rows,i,j)
      xyz.push(x,y,z);code.push(u,v,h,k)
      if(i&&j){
        const a=base+j*(columns+1)+i
        tri.push(a-columns-2,a-columns-1,a,a,a-1,a-columns-2)
      }
    }
  }
  function mesh(material,normals=false){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    g.setAttribute('code',new T.Float32BufferAttribute(code,4))
    g.setIndex(tri)
    if(normals)g.computeVertexNormals()
    const m=new T.Mesh(g,material)
    m.frustumCulled=false
    return m
  }
  return {sheet,mesh}
}

const uniforms=`
  uniform float beat,sec,heat;
  uniform sampler2D storm;
  uniform vec3 eye;
  const vec3 sun=normalize(vec3(.091,.23,-.964));
  const vec3 dawn=vec3(1.,.462,.241);
  const vec3 deep=vec3(.005,.027,.035);
  const vec3 jade=vec3(.057,.346,.343);
  float sat(float x){return clamp(x,0.,1.);}
  vec4 cell(vec2 p){return texture2D(storm,p);}
  float square(float x){return x*x;}
  float gain(float x){return square(square(sat(x)));}
  vec3 embers(){return mix(vec3(.134,.958,.936),vec3(1.63,.348,.086),heat);}
  vec3 mist(){return mix(vec3(.017,.071,.082),vec3(.132,.073,.058),heat);}
  vec3 voidLight(vec3 r){
    float k=smoothstep(.368,.742,beat);
    return mix(deep,mix(deep,vec3(.058,.169,.184),sat(.52+r.y*.97)),k);
  }
`
const finish=`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`

// A storm seen through the cleft. The horizon is eclipsed twice, first
// by the sun's captive disc, and then by the lip of the breaking sea.
function firmament(material){
  const sky=new T.Mesh(new T.SphereGeometry(1,12,8),material(`
    varying vec3 ray;
    void main(){
      ray=position;
      vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
      gl_Position=clip.xyww;
    }`,uniforms+`
    varying vec3 ray;
    void main(){
      vec3 r=normalize(ray);
      vec2 p=vec2(r.x,r.y*1.26)/(1.51+r.z*.53);
      p+=vec2(-.019,.003)*sec;
      vec4 cloud=cell(p*.517);
      vec4 eddy=cell(p*1.42+.136*cloud.rb);
      float body=.526*cloud.r+.254*cloud.g+.22*eddy.r;
      body+=.085*(eddy.g-.5);
      #ifndef LITE
        body+=.075*(cell(p*5.2+eddy.r*.19).g-.5);
      #endif
      float density=smoothstep(.247,.75,body);
      float halo=length(r-sun);
      float sunward=exp(-4.27*halo);
      float shell=halo-.061;
      float corona=abs(shell);
      float haze=exp(-9.*abs(r.y+.053));
      vec3 sky=mix(vec3(.013,.027,.039),vec3(.168,.19,.202),haze*.74);
      sky+=dawn*sunward*.261;
      vec3 front=mix(vec3(.083,.103,.116),vec3(.008,.014,.021),density);
      front*=.44+.56*(1.-smoothstep(.05,.64,r.y));
      front+=dawn*sunward*(1.-density)*(.468+4.32*gain(eddy.g));
      vec3 c=mix(sky,front,.76);
      float arc=atan(r.y-sun.y,r.x-sun.x+.00001);
      float flare=cell(vec2(arc*.31831,corona*1.6-sec*.034)).g;
      c+=dawn*exp(-corona*13.)*(.42+.61*flare);
      c+=dawn*(exp(-corona*288.)*6.+exp(-corona*37.)*gain(flare)*2.7);
      c=mix(vec3(.004,.008,.012)+front*.021,c,smoothstep(-.0016,.0012,shell));
      c+=dawn*.19*exp(-corona*351.);
      c=mix(deep,c,smoothstep(-.227,.028,r.y));
      c*=.77;
      float descend=smoothstep(.368,.742,beat);
      vec3 water=voidLight(r)+.31*jade*gain(eddy.r);
      c=mix(c,water,descend);
      c=mix(c,voidLight(r),1.-smoothstep(-.35,-.18,r.y));
      float pupil=length(r-normalize(eye-cameraPosition));
      vec3 kiln=mist()*(.54+.9*body);
      kiln+=embers()*(.11+.21*body)*exp(-4.23*pupil);
      c=mix(c,kiln,heat);
      float nearEye=pupil*distance(eye,cameraPosition);
      float glow=.148*exp(-8.*pupil)+2.2*exp(-14.*pupil);
      c+=embers()*(heat+(1.-heat)*descend)*glow;
      vec3 lamp=mix(vec3(1.14,2.23,2.34),vec3(3.1,1.36,.78),heat);
      c+=lamp*exp(-.17*nearEye*nearEye)*(heat+(1.-heat)*descend);
      gl_FragColor=vec4(c,1.);
      `+finish+`
    }`,{depthWrite:false,side:T.BackSide}))
  sky.frustumCulled=false
  sky.renderOrder=11
  sky.name='A captive sun'
  return sky
}

const waveVertex=uniforms+`
  attribute vec4 code;
  varying vec3 P;
  varying vec4 swell;
  void main(){
    float y=position.y,z=position.z,side=code.x;
    float span=position.x;
    // A fault races back towards the player before the sides draw away.
    float delay=.014+.17*smoothstep(-42.,1.,z);
    float breakage=smoothstep(delay,delay+.203,beat);
    float surge=sin(3.141593*breakage);
    float run=sin(.42*z+sec*2.7+side);
    float heave=sin(.94*z+sec*1.31)+.38*sin(1.72*z-2.64*sec);
    float across=side*span;
    float chop=.493*sin(.93*across+.521*z+1.72*sec)
      +.321*sin(1.92*across+.731*z-2.14*sec)+.21*sin(z*1.86+across*2.59+3.021*sec);
    float curl=sin(.682*z+.62*y+1.42*sec);
    float roll=sin(.132*z-.182*y+.731*sec+1.32*side);
    float radius=8.84+1.31*roll+.487*curl+.271*heave+.174*chop+side*sin(.213*z-.163*y)*.69;
    float shore=1.-smoothstep(0.,8.,span);
    float froth=smoothstep(-2.3,0.,y);
    float rise=(1.18*breakage+1.76*surge)*(.744+.17*run+.11*heave+.27*chop);
    float x=span+breakage*(radius+.61*froth*run-.314*rise*shore);
    float steep=smoothstep(2.,11.,span)*(1.-smoothstep(11.,39.,span));
    float wall=steep*breakage*(4.71+1.29*run+.54*heave+.59*chop);
    float outside=smoothstep(2.8,17.,span);
    float level=(.116+.491*outside)*chop+outside*run*.74;
    y+=wall+level+rise*shore*froth;
    x-=.141*(1.-smoothstep(0.,.07,breakage));
    P=vec3(x*side,y,z);
    swell=vec4(span,position.y,breakage,chop+.24*run);
    gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
  }
`

const waveFragment=uniforms+`
  varying vec3 P;
  varying vec4 swell;
  void main(){
    vec3 V=cameraPosition-P;
    float range=length(V);
    V/=max(.001,range);
    float ledge=smoothstep(-.29,.01,swell.y);
    float rolling=swell.z;
    vec2 uv=vec2(P.z+.158*P.y,P.y+P.x*.81);
    vec4 eddy=cell(uv*.054+vec2(.018,-.037)*sec);
    vec4 white=cell(uv*.118+eddy.rb*.172+vec2(.007,.07)*sec);
    vec2 saltCoord=vec2(P.z+.034*P.y,P.y*.242+abs(P.x)*.028+sec*.804);
    vec4 stream=cell(saltCoord*.17+vec2(.032,.024)*eddy.gb);
    vec2 tangent=vec2(.004,-.042)*sec;
    vec4 chop=cell(vec2(P.z,P.x)*vec2(.69,.247)+tangent+eddy.rg*.084);
    vec2 chopDir=(chop.rg-.5)*.41+(white.rg-.5)*.318;
    #ifndef LITE
      vec4 mistlet=cell(uv*.521+white.rb*.138-tangent);
      chopDir+=(mistlet.gb-.5)*.204;
    #endif
    vec3 N=normalize(cross(dFdx(P),dFdy(P)));
    if(dot(V,N)<0.)N=-N;
    float sea=smoothstep(.21,1.53,swell.x);
    N=mix(N,vec3(.07*sin(.52*P.z+sec*.731),1.,.21*cos(P.x-.46*P.z)),.44*sea);
    N=normalize(N+vec3(chopDir.x,-.66*chopDir.x-.42*chopDir.y,chopDir.y));
    float rim=1.-abs(dot(V,N));
    vec3 R=reflect(-V,N);
    float high=smoothstep(-.21,.29,R.y);
    float light=max(0.,dot(R,sun));
    float glint=gain(gain(light));
    float heaven=exp(-4.8*length(R-sun));
    vec3 reflected=mix(vec3(.009,.019,.024),vec3(.076,.113,.131),high);
    reflected+=dawn*(heaven*.291+6.*gain(gain(glint)));
    float depth=smoothstep(-26.,2.,P.y);
    vec3 body=mix(vec3(.002,.008,.014),vec3(.011,.049,.059),depth);
    body*=.52+eddy.r*.751;
    vec3 surf=mix(body,reflected,.124+.66*rim*rim);
    surf+=dawn*glint*.079;
    // The falling face is a deep window with threadlike surface currents.
    float streak=stream.r*.65+stream.g*.35;
    float sail=cell(vec2(.047*P.z+.0017*P.y,.008*P.y+sec*.027)).b;
    float shafts=gain(.67*sail+.33*stream.r);
    vec3 wall=body*(.252+.281*white.r)+jade*(.041*streak+.42*shafts)*(.357+depth);
    wall+=reflected*(.035+.19*gain(rim));
    float streakFoam=smoothstep(.584,.838,streak+.149*(white.g-.5));
    wall+=vec3(.102,.224,.239)*streakFoam*(.13+.47*depth);
    vec4 sprayField=cell(saltCoord*vec2(.684,.453)+stream.r*.17);
    float vein=smoothstep(.57,.707,stream.g*.42+white.r*.41+sprayField.g*.17);
    float loose=smoothstep(.56,.847,sprayField.g+.32*vein+.12*(sprayField.a-.5));
    wall+=vec3(.24,.352,.345)*(loose*.223+vein*.137)*(.172+depth*.84);
    vec3 c=mix(wall,surf,ledge);
    float crest=rolling*(1.-smoothstep(.01,1.21,swell.x))*smoothstep(-2.19,-.09,swell.y);
    float crestWave=smoothstep(.19,.82,swell.w)*(.42+.46*rolling);
    float comb=crest+crestWave+.47*white.g+.293*eddy.g;
    float thread=pow(max(0.,1.-5.7*abs(white.r-.546)),6.);
    float foam=smoothstep(.74,1.336,comb)*(.056+.492*white.g+.327*thread+.254*loose);
    foam+=.148*gain(white.r)*crestWave;
    float fine=smoothstep(.36,.78,white.a);
    vec3 froth=mix(vec3(.138,.241,.27),vec3(.784,.831,.82),.34*depth+.366*fine);
    c=mix(c,froth,min(.954,foam)*smoothstep(-3.7,-.17,swell.y));
    c+=vec3(.523,.731,.747)*thread*.102*smoothstep(-1.61,1.76,swell.w)*ledge;
    float abyss=smoothstep(.35,.65,beat);
    vec3 spray=mix(vec3(.071,.084,.097),mist()*.55,abyss);
    spray+=dawn*.14*(1.-abyss)*exp(-2.9*length(V+sun));
    float dist=1.-exp(-range*(.009+.009*abyss));
    c=mix(c,spray,dist*(.46+.314*eddy.r));
    float far=smoothstep(49.,86.,-P.z)*smoothstep(.213,.572,beat);
    c=mix(c,voidLight(-V),far);
    gl_FragColor=vec4(c,1.);
    `+finish+`
  }
`

function waterWalls(material,lite){
  const g=workshop()
  const below=lite?45:78,above=lite?32:57
  for(const side of [-1,1]){
    g.sheet(below+above,lite?112:196,(u,v,i)=>{
      const q=(i-below)/(i<below?below:above)
      const x=q<0?0:6.12*q+27*q*q+61*pow(q,7)
      const y=q<0?6.4*q-103*q*q:0
      return [x,y,11-58*v-51*pow(v,4),side]
    })
  }
  const m=g.mesh(material(waveVertex,waveFragment))
  m.name='The sea opens'
  return m
}


// The lip of the submerged shell and the engine beyond it have the same
// pitch. Each rib is a folded strip of metal, closed by a steep return.
const shellVertex=`
  attribute vec4 code;
  varying vec3 P,N;
  varying vec4 plate;
  void main(){
    P=(modelMatrix*vec4(position,1.)).xyz;
    N=(normalMatrix*normal)*mat3(viewMatrix);
    plate=code;
    gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
  }
`
const shellFragment=uniforms+`
  varying vec3 P,N;
  varying vec4 plate;
  void main(){
    vec3 V=cameraPosition-P;
    float range=length(V);
    V/=max(.001,range);
    vec3 n=normalize(N);
    if(dot(V,n)<0.)n=-n;
    float u=plate.x,d=plate.y,lip=plate.w;
    float ring=d*.179+.049*sin(plate.z*.724)+.083*u;
    vec2 sheet=vec2(u,ring);
    vec4 patina=cell(vec2(.732*u,.24*ring)+plate.z*.301);
    vec4 flake=cell(vec2(.093*u,.82*ring)+patina.r*.056);
    vec4 scratch=cell(vec2(5.4*u,1.09*ring)+plate.z*.031);
    vec3 grit=.113*(flake.gba-.5)+.19*(patina.rgb-.5);
    #ifndef LITE
      vec4 salt=cell(vec2(4.28*u,2.09*ring));
      grit+=(salt.arg-.5)*.063;
    #endif
    float rivet=length(vec2((u-.138)*1.232,fract(ring)-.066));
    float worn=smoothstep(.27,.72,patina.g*.54+scratch.r*.46);
    vec2 seam=abs(fract(sheet+.0016*patina.gb-.5)-.5);
    float thin=.0021+min(.026,.47*fwidth(ring));
    float joint=1.-smoothstep(.0016,.006+thin,seam.y);
    float pin=1.-smoothstep(.012,.026+thin,rivet);
    float edge=1.-smoothstep(.002,.014+thin,seam.x);
    float cut=1.-smoothstep(.003,.005+thin,abs(u-.081));
    n=normalize(n+grit*(.46+.74*worn)+pin*vec3(.12,-.34,.21));
    vec3 R=reflect(-V,n);
    float rim=square(1.-abs(dot(n,V)));
    float oblique=pow(max(0.,1.-abs(.52*R.x+.49*R.y-.62*R.z-.226)),9.);
    float skylight=square(sat(.47+.43*R.y+.21*R.x));
    float hot=pow(max(dot(R,normalize(eye-P)),0.),19.);
    float brass=clamp(edge*.64+cut*.47+pin+lip*(.472+.69*worn),0.,1.);
    float forge=heat*(.67+.33*smoothstep(.11,.73,beat));
    vec3 iron=mix(vec3(.007,.021,.027),vec3(.031,.012,.014),forge);
    vec3 copper=mix(vec3(.071,.124,.137),vec3(.219,.096,.045),forge);
    vec3 pale=mix(vec3(.59,1.,.987),vec3(.945,.796,.701),heat);
    float value=.178+skylight*.658+oblique*.68;
    float flank=.63+.28*sin(plate.z*4.7);
    float shine=.412+.583*rim+1.181*brass;
    vec3 c=iron*(.41+value)*flank;
    c+=copper*shine*(.034+.121*skylight+.362*oblique);
    c+=pale*gain(sat(scratch.g*1.074-.194))*(.045+1.49*gain(oblique));
    c+=embers()*(hot*(.036+.432*brass)+.019*lip*lip+.017*rim);
    c*=.119+.814*pow(max(0.,1.-u),.431);
    c*=.417+.692*patina.g+.251*flake.g+.283*scratch.a;
    c*=.94-.79*joint;
    c+=pale*pin*(.019+.264*oblique);
    // Long drawn lines and oxidised flecks on the edge of each vane.
    float gouge=cell(vec2(u*3.572,ring*.039)+patina.ba*.019).g;
    float veins=smoothstep(.643,.894,gouge)*(.2+.8*flake.g);
    c+=veins*pale*(.069+.412*oblique+.021*lip);
    c+=pale*(.201+.66*flank)*brass*gain(flake.r)*gain(skylight);
    float seamLight=(1.-smoothstep(.002,.006+thin,abs(seam.y-.012)));
    c+=pale*seamLight*gain(sat(flake.r+.127))*(.068+.184*lip);
    c+=embers()*.18*edge*gain(sat(.28+patina.r))*(.271+lip);
    // A halo builds over the last galleries instead of a white cut.
    float iris=smoothstep(91.,111.,d);
    float far=smoothstep(9.,83.,range*(1.56-.56*heat));
    float veil=.63*far+.104*patina.r;
    c=mix(c,mist()*.47,veil);
    float radiator=1.-smoothstep(.86,6.93,distance(P,eye));
    c+=embers()*(iris*.061+pow(iris,5.)*.327+far*.023);
    c+=mix(vec3(.93,1.39,1.58),vec3(1.79,.637,.297),heat)*pow(radiator,3.);
    float hidden=1.-smoothstep(-6.28,-4.117,d)*smoothstep(.483,.784,beat);
    c=mix(c,voidLight(-V),hidden*(1.-heat));
    gl_FragColor=vec4(c,1.);
    `+finish+`
  }
`

function shell(material,lite){
  const g=workshop(),blades=12
  const profile=[[0,.774,1],[.038,.771,.87],[.067,.786,.63],[.128,.847,.059],
    [.31,.944,0],[.62,1.013,0],[.88,1.041,.12],[1,1.038,.04],[1,.774,.362]]
  const rows=lite?104:190
  for(let j=0;j<blades;j++)g.sheet(profile.length-1,rows,(u,v,i)=>{
    const [p,h,trim]=profile[i],d=v*110
    const a=(j+p)*tau/blades+.058*d+.66*Math.log(1+.093*d)+.113*sin(.132*d)
    const rim=1-S(0,4.2,d)
    const r=(9.2-6.48*S(74,113,d)-1.78*S(104,110,d))*(mix(h,.862,S(105,110,d))+rim*.104)
    return [r*cos(a),r*sin(a),-d-.29*rim*sin(PI*p),p,d,j,trim]
  })
  for(let j=0;j<blades;j++)g.sheet(profile.length-1,11,(u,v,i)=>{
    const [p,h,trim]=profile[i]
    const a=(j+p)*tau/blades-.631*v
    const r=9.2*(h+.104+5.8*pow(v,3))
    return [r*cos(a),r*sin(a),6.48*v-.29*sin(PI*p),p,-6.48*v,j,trim]
  })
  const m=g.mesh(material(shellVertex,shellFragment),true)
  m.name='The spiral of the dead engine'
  return m
}


const bronzeVertex=`
  uniform float beat;
  varying vec3 P,N;
  varying vec3 signet;
  #ifndef USE_INSTANCING
    attribute vec4 code;
  #endif
  void main(){
    vec4 q=vec4(position,1.);
    vec3 n=normal;
    #ifdef USE_INSTANCING
      q=instanceMatrix*q;
      n=mat3(instanceMatrix)*n;
      signet=vec3(0.);
    #else
      signet=code.xyz;
      if(code.w!=0.){
        float slide=smoothstep(.181,.262,beat);
        q.x+=10.8*slide*code.w;
        q.y-=slide*(.947+abs(position.x)*.413);
      }
    #endif
    P=(modelMatrix*q).xyz;
    N=(normalMatrix*n)*mat3(viewMatrix);
    gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
  }
`

// Blackened bronze. Only the worn shoulders of a link catch the sun.
const bronzeFragment=uniforms+`
  varying vec3 P,N;
  varying vec3 signet;
  void main(){
    vec3 V=cameraPosition-P;
    float range=length(V);
    V/=max(.001,range);
    vec2 p=P.xz+vec2(.51,.379)*P.y;
    vec4 w=cell(p*.195),s=cell(p*1.04);
    vec3 n=normalize(N+.128*(s.rga-.5)+.097*(w.gbr-.5));
    if(dot(V,n)<0.)n=-n;
    vec3 R=reflect(-V,n);
    float f=1.-dot(n,V),rim=f*f;
    float sunward=gain(gain(max(0.,dot(R,sun))));
    float sky=sat(.48*R.y-.261*R.z+.146);
    float face=sat(.234+.6*n.y-.312*n.z);
    float wet=smoothstep(-3.,1.,P.y);
    float feature=signet.z;
    float scale=abs(fract(signet.x)-.5);
    float cut=1.-smoothstep(.008,.021+min(.121,fwidth(signet.x)),scale);
    float flint=smoothstep(.445,.749,w.g*.72+s.g*.28);
    vec3 bronze=mix(vec3(.017,.022,.027),vec3(.119,.049,.019),step(.5,feature));
    vec3 c=bronze*(.16+.751*sky+.415*face)*(.771+.863*w.g);
    c+=vec3(.046,.061,.076)*(.052+.318*sky)*flint;
    vec3 gleam=mix(jade*.49,dawn,smoothstep(-15.,1.,P.y));
    c+=gleam*(.041*rim+.312*sunward*rim)*(.152+flint);
    c+=gleam*sunward*gain(sunward)*(.55+2.19*flint);
    c+=vec3(.276,.323,.377)*gain(sky)*rim*(.129+.763*flint);
    if(feature<1.5){
      float etch=cell(signet.xy*vec2(.127,1.642)+w.g*.021).g;
      c+=(vec3(.068,.043,.032)*cut+vec3(.021,.016,.012)*etch)*wet*flint;
    }
    #ifdef USE_INSTANCING
      c=mix(c,vec3(.012,.057,.063),.72*smoothstep(6.4,9.,abs(P.x)));
    #else
      float moulding=abs(fract(6.*signet.y)-.5);
      float line=1.-smoothstep(.012,.035+min(.09,.5*fwidth(6.*signet.y)),moulding);
      if(feature>.8&&feature<1.48){
        c+=dawn*(.053+.189*line)*(.18+.4*flint+.63*rim);
        c+=vec3(.024,.048,.049)*gain(.83*w.r+.38*s.g);
      }
    #endif
    if(feature>.5){
      c+=dawn*(cut*.093+gain(sky)*.11+rim*.066)*flint;
      c+=dawn*sunward*(.42+gain(sunward)*1.43)*(.22+s.a);
      if(feature>1.5){
        float glass=sat(.31+sky*.91);
        float sheen=gain(sat(.71*w.g+.41*s.g));
        vec3 nacre=vec3(.413,.583,.687)+.051*cos(vec3(1.732,.067,3.441)+5.84*rim+7.37*w.r);
        c=nacre*(.047+.103*sheen)*(.53+.58*glass+.064*flint);
        c+=dawn*(.269*sunward+.174*gain(sky)*rim)*(.198+.479*flint);
        c+=vec3(.141,.273,.339)*sheen*.078;
        c+=vec3(.198,.124,.075)*cut*(.27+sheen);
        c*=.92;
        c*=1.-.922*exp(-square(1.721*length(P.xz-vec2(-1.64,.124))));
      }
    }
    float haze=pow(smoothstep(1.6,59.,range),1.27);
    c=mix(c,mix(mist()*.46,vec3(.072,.092,.101),wet),haze);
    gl_FragColor=vec4(c,1.);
    `+finish+`
  }
`

function anchors(material,lite){
  // Follow the sag of each chain, turning each successive link across
  // its neighbour. The ends disappear inside the walls and the iris.
  const lines=[[-1,-5.3,-1,.402],[1,-7.1,-1,.45],
    [-1,-18,2,.481],[1,-19.2,-7,.432],[-1,-32,-8,.462],[1,-46,-1,.422]]
  const ring=new T.TorusGeometry(1,.236,lite?4:5,lite?9:12)
  ring.scale(.702,1.18,.762)
  const transform=new T.Object3D(),up=new T.Vector3(0,1,0)
  const tip=new T.Vector3(),base=tip.clone(),dir=tip.clone()
  const count=lines.reduce((total,row)=>total+Math.ceil(62/(row[3]*1.746)),0)
  const chain=new T.InstancedMesh(ring,material,count)
  let i=0
  for(const [side,z,lean,r] of lines){
    function point(h,p){
      const x=5.92+.46*sin(h*.262+z)+6.9*Math.exp(-h*.235)+.42*sin(z)+7.83*S(37,58,h)
      return p.set(side*x,.58-h,z+lean*sin(h*PI/80))
    }
    for(let j=0;j<Math.ceil(62/(r*1.746));j++){
      const h=j*r*1.746
      point(h,base);point(h+.173,tip)
      dir.subVectors(base,tip).normalize()
      transform.position.copy(base)
      transform.quaternion.setFromUnitVectors(up,dir)
      transform.rotateY(.77+1.57*j+.133*sin(j)+.31*sin(.084*h))
      transform.scale.setScalar(r)
      transform.updateMatrix()
      chain.setMatrixAt(i++,transform.matrix)
    }
  }
  chain.frustumCulled=false;chain.name='Anchors of the firmament'
  return chain
}

function bellFall(material,lite){
  // Turn a bell, then crease every two panels along a descending flute.
  const b=workshop(),hammer=workshop(),n=lite?44:92
  function lathe(g,profile,pleats){
    g.sheet(n,profile.length-1,(u,v,i,j)=>{
      const [radius,y,gold=0]=profile[j]
      const a=u*tau
      const dr=pleats*.89*(1.+cos(24*a+v*2.41))*pow(1-v,3)
      return [(radius+dr)*cos(a),y,(radius+dr)*sin(a),u*24,v,gold]
    })
  }
  lathe(b,[[10,-5],[7.4,-1],[5.1,2.7],[4.9,3.1],[5,3.2,1],[4.99,3.53,1],
    [4.21,3.61,1],[4.17,4.13],[4.16,4.36,1],[3.86,4.6,1],[3.16,6.63],
    [2.96,8.3],[3.023,8.42,1],[2.96,8.71,1],[2.87,8.81],[2.54,9.68],
    [2.14,10.05],[1.47,10.29,1],[1.4,10.63,1],[.16,10.73]],.53)
  function arch(u,v){
    const a=u*tau,r=1.51+.243*cos(v*tau)
    return [r*sin(a),11.93+r*cos(a),.243*sin(v*tau),u*18,v,1]
  }
  b.sheet(32,lite?4:7,arch)
  for(let j=0;j<14;j++)b.sheet(6,4,(u,v)=>{
    const a=tau*j/14,r=3.37+.14*cos(u*tau)*sin(PI*v)
    return [cos(a)*r+sin(a)*.199*sin(u*tau)*sin(PI*v),
      5.9+.433*v,sin(a)*r-cos(a)*.199*sin(u*tau)*sin(PI*v),u,v,1]
  })
  lathe(hammer,[[.36,-10],[.36,2.71],[.51,2.89,1],[.47,3.4,1],[.29,3.54]],0)
  hammer.sheet(n,10,(u,v,i,j)=>{
    const a=tau*u,r=[.12,1.66,1.84,1.93,1.72,1.7,1.72,1.93,1.84,1.66,.12][j]
    return [r*cos(a),5.24+r*sin(a),v*4.89-2.46,u*10,v,j===5?0:1]
  })
  // Bronze ferrules and two raised bands on the long striking face.
  for(const side of [-1,1]){
    hammer.sheet(n,lite?4:7,(u,v)=>{
      const a=u*tau,r=1.767+.064*cos(tau*v)
      return [r*cos(a),5.24+r*sin(a),side*.716+.052*sin(tau*v),u*19,v,1]
    })
    hammer.sheet(n,4,(u,v)=>{
      const a=u*tau,r=1.192+.075*cos(tau*v)
      return [r*cos(a),5.24+r*sin(a),side*2.232+.063*sin(tau*v),u*24,v,1]
    })
  }
  // Torn folds and cable loops still cling to the bell’s hem.
  for(let j=0;j<19;j++){
    const alpha=j*tau/19
    b.sheet(6,13,(u,v)=>{
      const a=alpha+.173*sin(tau*v+.517*j)
      const dr=(.16+.081*cos(3.81*j))*(1+.13*cos(4*tau*v))
      const r=4.58+v*(4.3+2.22*sin(j))+.879*sin(v*PI)+dr*cos(u*tau)
      const angle=a+.007*sin(u*tau)
      return [r*cos(angle),3.22-4.77*v+dr*sin(u*tau),r*sin(angle),u*7,v,1]
    })
  }
  const piece=b.mesh(material,true),tool=hammer.mesh(material,true)
  piece.name='The last toll';tool.name='The Prior’s hammer'
  function animate(t){
    const sink=S(.054,.346,t),sweep=S(.042,.301,t)
    piece.position.set(-12.84-9.36*sink,-1.437-10.07*sink,-21.4)
    piece.rotation.set(-.312-.46*sink,-.421,.449+.653*sink)
    tool.position.set(5.18+8.82*sweep,1.173+1.07*sin(sweep*PI)-7.1*sweep,-18.79)
    tool.rotation.set(.066,.87+.21*sweep,-.876-1.194*sweep,'ZXY')
    piece.visible=tool.visible=t<.309
  }
  return {piece,tool,animate}
}

// The last few plates underfoot are swept away as the fault reaches
// the shore. They slide beneath the water behind the falling body.
function ledge(material,lite){
  const g=workshop()
  for(const side of [-1,1])for(let i=0;i<15;i++){
    g.sheet(lite?10:19,5,(u,v)=>{
      const q=(i+v)/15
      const z=11.2*q-5.67+.294*cos(PI*u+.272*side*u)-.32*u*side
      const centre=.149*sin(q*12.4)
      const outer=side<0?-3.2-.74*q-.65*sin(PI*q):3.54-1.39*S(-3,.97,z)-1.61*S(.97,3.58,z)
      const x=mix(centre,outer,u)
      const y=.128+.031*sin(PI*v)-.009*sin(4.62*x+q*16)
        +.29*(1-S(-4.1,.417,z))-.66*(1-S(-5.18,-3.46,z))-.382*pow(u,9)
      return [x,y,z,v+.5,x*1.71,2,side]
    })
  }
  const m=g.mesh(material,true)
  m.name='Seven strands of nacre'
  return m
}

const rayVertex=uniforms+`
  attribute vec4 code;
  varying vec3 P;
  varying vec4 span;
  void main(){
    float x=abs(code.x),a=code.w+sec*2.41;
    float flex=sin(a-x*1.31-code.y*.76*(1.-x));
    float tail=code.z;
    P=position;
    // A small surge in the body leads a soft wave along each wing.
    P.y+=sin(a)*.121+.91*x*x*flex+tail*.21*sin(a-8.*tail);
    P.x+=.126*tail*cos(a-6.*tail);
    P.z+=.99*sec;
    P.x+=sec*sign(sin(code.w))*.69;
    span=code;
    gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
  }
`
const rayFragment=uniforms+`
  varying vec3 P;
  varying vec4 span;
  void main(){
    vec3 V=cameraPosition-P;
    float range=length(V);
    V/=max(.001,range);
    vec3 n=normalize(cross(dFdx(P),dFdy(P)));
    float x=abs(span.x),v=span.y;
    float edge=gain(sat(1.-abs(dot(V,n))));
    float silk=gain(.5+.5*cos(86.*x+7.*v));
    float fringe=1.-smoothstep(.005,.04,v);
    float trim=1.-smoothstep(.01,.62,x);
    float vent=gain(.5+.5*cos(67.*v-5.81*x));
    vec3 shade=vec3(.001,.003,.005)+vec3(.004,.009,.013)*silk*trim*.463;
    shade+=vec3(.005,.021,.02)*vent*trim*trim*smoothstep(.09,.26,v)*(1.-smoothstep(.56,.72,v));
    shade+=vec3(.043,.163,.157)*(edge*.293+fringe*.62)*(1.-step(.001,span.z));
    shade+=vec3(.021,.041,.048)*sat(n.y)*n.y;
    shade=mix(shade,vec3(.017,.073,.086),.54*smoothstep(6.,31.,range));
    gl_FragColor=vec4(shade,1.);
    `+finish+`
  }
`

function shoal(material,lite){
  const g=workshop()
  // Position, half span, heading, bank and stroke phase.
  for(const [x,y,z,r,heading,bank,a] of [
    [6.37,-1.17,-11.71,2.77,-.47,.471,5.46],
    [8.41,-3.62,-17.56,1.83,-.65,-.314,4.82],
    [-8.03,-9.06,-15,2.36,.464,-.56,1.39],
    [-9.47,-11.92,-17,1.53,.63,-.18,2.74],
    [7.62,-22.41,-18.237,2.24,-.741,.629,4.76],
    [-8.4,-31.41,-26.471,1.82,.56,-.181,1.76]
  ]){
    function local(dx,dy,dz){
      const tilt=.474+.124*sin(a),h=dy*cos(tilt)+dz*sin(tilt)
      const forward=dz*cos(tilt)-dy*sin(tilt)
      const s=dx*cos(bank)-h*sin(bank)
      return [x+r*(s*cos(heading)+forward*sin(heading)),y+r*(dx*sin(bank)+h*cos(bank)),
        z+r*(forward*cos(heading)-s*sin(heading))]
    }
    for(const side of [-1,1])g.sheet(lite?22:38,6,(u,v)=>{
      const t=u*2-1,s=abs(t)
      const nose=.61-.459*s*s-.103*pow(s,7)+.058*Math.exp(-pow((s-.135)*14,2))
      const chord=1.127*pow(1-s,.66)*(1.-.718*s)
      const curve=.151*pow(s,2)-.129*s
      const muscle=side*(.015+.138*Math.exp(-21.1*s*s))*sin(PI*v)
      return [...local(t,curve+muscle,nose-chord*v),t,v,0,a]
    })
    for(const side of [-1,1])g.sheet(5,6,(u,v)=>{
      const w=.064*(1-v)+.009
      return [...local(side*(.16+.066*v)+w*cos(tau*u),.071*v*v+w*sin(tau*u),.553+.205*v),
        .16*side,.69,0,a]
    })
    g.sheet(5,14,(u,v)=>{
      const w=.036*(1-v)+.005
      return [...local(w*cos(tau*u),w*sin(tau*u),-.33-1.19*v),0,1,v,a]
    })
  }
  const m=g.mesh(material(rayVertex,rayFragment))
  m.name='Pilots of the suspended sea'
  return m
}


// Billboards are in metres. Project the velocity along the camera path
// so streaks shorten towards the vanishing point and across each turn.
const driftVertex=uniforms+`
  attribute vec4 seed;
  varying vec4 dust;
  varying vec3 pigment;
  void main(){
    float a=seed.x,b=seed.y,c=seed.z,q=seed.w;
    float radius,opacity;
    vec3 p;
    vec3 velocity=vec3(0.);
    vec3 tone=vec3(.72,.892,.94);
    if(heat<.5){
      float side=q<.5?-1.:1.;
      float f=fract(q*2.);
      if(f<.516){
        float z=5.-48.*a;
        float split=smoothstep(.014,.217,beat-.17*smoothstep(-42.,1.,z));
        float age=fract(sec*(.492+b*.336)+c*8.13);
        float life=sin(3.141593*age);
        float jet=smoothstep(0.,.41,split)*(1.-smoothstep(.34,.694,beat));
        float high=1.34+2.1*sin(3.141593*split);
        p=vec3(side*(8.98*split+2.*(b-.5)-2.1*age*c),
          high*(.53+1.12*c)+age*(12.42*b-11.6*age),z);
        if(f<.109){
          p=vec3(side*(11.21+11.3*(c-.37)),1.39*life+1.25*(b-.62),-12.-13.*a);
          jet=1.-smoothstep(.197,.41,beat);
        }
        opacity=life*jet;
        #ifdef VAPOR
          radius=2.94+2.45*b;
          tone=vec3(.343,.407,.427)+.16*dawn*c;
          opacity*=.149;
        #else
          radius=.009+.046*gain(b);
          opacity*=.427+.56*c;
          velocity=vec3(-side*.038,.223*b-.3*age,0.);
        #endif
      }else{
        p=vec3((a-.5)*16.71,-c*69.-1.48*sec,-29.4*b-1.32);
        p.x+=.273*sin(sec*1.16+21.*c);
        float d=min(abs(p.x),8.);
        opacity=smoothstep(.149,.431,beat);
        #ifdef VAPOR
          radius=3.06+2.42*a;
          opacity*=mix(.052,.161,d*.121);
          tone=vec3(.112,.281,.291);
        #else
          radius=.006+.023*gain(cos(f*461.)*.5+.5);
          opacity*=.19+.66*gain(sat(.47+.52*sin(31.*a+1.86*sec)));
          velocity=vec3(0.,.285+.139*beat,.116);
        #endif
      }
    }else{
      float theta=c*6.283185+.74*sec*(.21+b);
      float d=109.*a;
      float r=(2.13+4.91*b)*(1.-.783*smoothstep(79.,110.,d));
      p=vec3(r*cos(theta),r*sin(theta),-d+sin(7.143*a+sec)*1.38);
      opacity=.18+.682*c;
      #ifdef VAPOR
        radius=1.89+2.37*q;
        opacity*=.309;
        tone=mix(vec3(.113,.132,.167),vec3(.298,.133,.092),b);
      #else
        radius=.004+.014*gain(q);
        tone=mix(vec3(.58,.5,.48),vec3(3.6,1.01,.26),gain(sat(q+.22)));
        velocity=vec3(-p.y*.011,p.x*.011,.301);
      #endif
    }
    vec3 local=(viewMatrix*vec4(p,1.)).xyz;
    float range=-local.z;
    opacity*=smoothstep(2.13,5.81,range)*(1.-smoothstep(18.,42.,range));
    if(opacity<.007){gl_Position=vec4(2.,2.,2.,1.);return;}
    vec2 uv=position.xy;
    #ifdef VAPOR
      vec2 extent=vec2(radius,radius*.673);
      local.xy+=extent*uv;
    #else
      vec3 speed=mat3(viewMatrix)*velocity;
      vec2 delta=speed.xy+local.xy*(speed.z/range);
      float travel=length(delta)*(.35+.65*q);
      vec2 axis=delta/max(.00001,length(delta));
      float w=max(radius,.00173*range);
      opacity*=min(1.,radius/w);
      opacity*=1.-.5*heat;
      local.xy+=uv.x*w*vec2(axis.y,-axis.x)+uv.y*(w+travel)*axis;
    #endif
    pigment=tone;dust=vec4(uv,opacity,a+q);
    gl_Position=projectionMatrix*vec4(local,1.);
  }
`

const driftFragment=uniforms+`
  varying vec4 dust;
  varying vec3 pigment;
  void main(){
    float r=dot(dust.xy,dust.xy);
    float a=dust.z*max(0.,1.-r);
    #ifdef VAPOR
      vec2 q=dust.xy*.23+dust.w;
      vec4 warp=cell(q+vec2(.021,.054)*sec);
      float w=cell(q*1.871+vec2(-.052,.018)*sec+warp.rb*.18).g;
      a*=smoothstep(.275,.75,warp.r*.681+w*.319);
    #else
      a*=max(.07,1.-r*1.62);
    #endif
    gl_FragColor=vec4(pigment,a);
    `+finish+`
  }
`

function drift(material,lite,cloud){
  const random=generator(cloud?8624:967),count=cloud?(lite?76:126):(lite?1080:2670)
  const seed=new Float32Array(count*4)
  for(let i=0;i<seed.length;i++)seed[i]=random()
  const g=new T.InstancedBufferGeometry()
  g.setAttribute('seed',new T.InstancedBufferAttribute(seed,4))
  g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,-1,1,0,1,1,0],3))
  g.setIndex([0,1,2,2,1,3]);g.instanceCount=count
  const flag=cloud?'#define VAPOR\n':''
  const m=new T.Mesh(g,material(flag+driftVertex,flag+driftFragment,{
    transparent:true,depthWrite:false
  }))
  m.name=cloud?'Drifting spray':'Rain and sparks'
  m.frustumCulled=false;m.renderOrder=cloud?13:14
  return m
}

const debrisVertex=uniforms+`
  attribute vec4 seed;
  varying vec3 N,P;
  varying float foil;
  mat2 turn(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
  void main(){
    float angle=seed.x*6.283185+sec*(.091+.42*seed.w);
    float d=seed.z*102.;
    float r=(2.67+3.96*seed.y)*(1.-.678*smoothstep(74.,110.,d));
    vec3 centre=vec3(r*cos(angle),r*sin(angle),-d+sec*(.57+seed.y));
    vec3 local=position*vec3(.366+.532*seed.y,.139,.667+seed.x*.42);
    vec3 n=normal*vec3(.31,.534,.21);
    mat2 tumble=turn(sec*(.412+3.17*seed.w)+seed.y*13.6);
    mat2 swivel=turn(seed.z*29.16+1.39*sec);
    local.xy=tumble*local.xy;local.yz=swivel*local.yz;
    n.xy=tumble*n.xy;n.yz=swivel*n.yz;
    N=normalize(n);foil=seed.y;
    P=centre+local*(.076+.533*gain(seed.w));
    gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
  }
`
const debrisFragment=uniforms+`
  varying vec3 N,P;
  varying float foil;
  void main(){
    vec3 V=cameraPosition-P;
    float range=length(V);
    vec3 n=normalize(N);
    vec3 c=mix(vec3(.004,.006,.009),vec3(.021,.009,.005),foil);
    vec3 l=normalize(eye-P);
    c+=dawn*(.41*gain(max(0.,dot(n,l)))+.061*gain(1.-abs(dot(n,V/range))));
    c=mix(c,mist()*.614,smoothstep(6.,38.,range));
    gl_FragColor=vec4(c,1.);
    `+finish+`
  }
`

function fragments(material,lite){
  const n=lite?104:243,seed=new Float32Array(n*4),random=generator(34911)
  for(let i=0;i<seed.length;i++)seed[i]=random()
  const g=new T.InstancedBufferGeometry(),rock=new T.IcosahedronGeometry(1)
  g.setAttribute('position',rock.attributes.position)
  g.setAttribute('normal',rock.attributes.normal)
  g.setAttribute('seed',new T.InstancedBufferAttribute(seed,4))
  g.instanceCount=n
  const m=new T.Mesh(g,material(debrisVertex,debrisFragment))
  m.name='Shards of a broken clock'
  m.frustumCulled=false
  return m
}


export function orreryDescent(scene,lite){
  const map=weather(),track=tracking(scene)
  const props={storm:{value:map},beat:{value:0},sec:{value:0},heat:{value:0},eye:{value:new T.Vector3()}}
  const root=new T.Group(),ocean=new T.Group()
  const material=(vertexShader,fragmentShader,options={})=>new T.ShaderMaterial({
    uniforms:props,defines:lite?{LITE:1}:{},
    side:T.DoubleSide,forceSinglePass:true,vertexShader,fragmentShader,...options
  })
  root.visible=false
  scene.add(root)
  root.add(ocean,firmament(material))
  ocean.add(waterWalls(material,lite))
  const machine=shell(material,lite)
  root.add(machine)
  const bronze=material(bronzeVertex,bronzeFragment)
  const bell=bellFall(bronze,lite),ridge=ledge(bronze,lite),chains=anchors(bronze,lite)
  ocean.add(bell.piece,bell.tool,ridge,chains)
  const chips=fragments(material,lite)
  root.add(drift(material,lite,false),drift(material,lite,true),chips)
  const rays=shoal(material,lite)
  ocean.add(rays)
  function update(which,t,camera,time){
    t=max(0,min(1,t))
    const pose=track(which,t,camera)
    root.visible=!!which
    if(!which)return null
    const wake=which===1
    props.beat.value=t;props.sec.value=Number.isFinite(time)?time:5.2*t;props.heat.value=wake?0:1
    if(wake){
      machine.position.set(0,-58,-19.5)
      machine.rotation.x=-1.205
      machine.scale.set(.916,.916,.28)
    }else{
      machine.position.set(0,0,0)
      machine.rotation.x=0
      machine.scale.setScalar(1)
    }
    machine.updateMatrixWorld()
    props.eye.value.set(0,0,-110).applyMatrix4(machine.matrixWorld)
    machine.visible=!wake||t>.436
    ocean.visible=wake
    if(wake){
      bell.animate(t)
      ridge.visible=t<.257
      chains.visible=t>.145&&t<.981
    }
    chips.visible=!wake
    rays.visible=wake&&t>.093&&t<.885
    return pose
  }
  update.dispose=()=>map.dispose()
  return update
}
