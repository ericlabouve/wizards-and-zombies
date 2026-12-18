import * as T from 'three'
import {courtHeight} from './orreryHeight.js'

const {sin,cos,exp,pow,PI,abs,max,min,sqrt}=Math
const {lerp,smoothstep}=T.MathUtils
const tau=2*PI
const rock=0,rib=1,split=2,flange=3,whorl=4,chamber=5,cup=6,pearl=7
const heart=new T.Vector3(-15.03,8.48,-32.72)
const turn=.351,ca=cos(turn),sa=sin(turn)
const local=(x,y,z=0)=>[heart.x+ca*x+sa*z,heart.y+y,heart.z+ca*z-sa*x]

// All pieces are in world coordinates. The raised northern floor meets
// their roots, but the lip of every broken bone stays beyond the deck.
function sculpture(){
  const position=[],detail=[],index=[]
  function grid(kind,n,m,at){
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      const u=i/n,v=j/m
      const [x,y,z,gain=1,s=u,t=v]=at(u,v)
      const k=position.length/3
      position.push(x,y,z);detail.push(s,t,gain,kind)
      if(i&&j)index.push(k-n-2,k-n-1,k-1,k-1,k-n-1,k)
    }
  }
  function finish(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(position,3))
    g.setAttribute('detail',new T.Float32BufferAttribute(detail,4))
    g.setIndex(index);g.computeVertexNormals()
    return g
  }
  return {grid,finish}
}

// The western chalk bank rises into a darker, fossil-bearing seam. At
// the corner it bends north and falls away under the last chamber.
function bank(grid,lite){
  const path=[[-24.3,16],[-24.4,6],[-24.1,-3],[-24.3,-12],
    [-24.1,-21.7],[-24.43,-24.46],[-19,-24.54],[-13,-25.14],[-6,-26.13]]
  const ridge=new T.CatmullRomCurve3(path.map(([x,z])=>new T.Vector3(x,0,z)))
  const rows=[0,.18,.31,.49,.66,.89,1]
  const shore=t=>{
    const p=ridge.getPoint(t),d=ridge.getTangent(t)
    const gain=smoothstep(t,0,.196)*(1-smoothstep(t,.784,1))
    const h=courtHeight(p.x,p.z)
    const wave=.597+.213*sin(t*48.5+.331*sin(71*t))+.121*cos(137*t)+.113*cos(227*t)
    return {p,d,h,gain,wave}
  }
  grid(rock,lite?72:117,rows.length-1,(u,v)=>{
    const {p,d,h,gain,wave}=shore(u)
    const t=rows[Math.round(v*(rows.length-1))]
    const e=sin(PI*t)
    const offset=t*(1.14+gain*(6.73+3.21*wave))-.413*sin(2*PI*t)
    const top=h-.121+(wave+.181)*gain*(1.14+.723*sin(11*u))
    const y=lerp(-2.74,top,min(1,3.04*t))+(wave-.534)*sin(19*t)*e-.642*t
    const drop=smoothstep(t,.481,.994)*(top+3.71)
    return [p.x+d.z*offset,y-drop,p.z-d.x*offset,.38+.61*e,u*9.217,t]
  })
  // Flakes left by the same break, low down against the edge.
  for(let j=0;j<17;j++){
    const t=.089+.051*j
    const {p,d,h,wave}=shore(t)
    const big=j%4===0
    const span=(big?1.96:1.36)*wave+.43
    const away=span*.8+.781+.83*sin(j*.641)
    grid(rock,lite?6:9,4,(u,v)=>{
      const a=tau*u
      const along=span*(cos(a)*(1-.93*v*v)-.67*v)
      const w=away+span*(.643*sin(a)*sqrt(1-v)+.481*v)
      const y=h-1.22+v*(1.882+1.51*wave+.64*cos(j))+.53*sin(3*a+j)*v*(1-v)
      return [p.x+d.z*w+along*d.x,y,p.z-d.x*w+along*d.z,.282+.564*v]
    })
  }
}

// Each rib describes an open C, seen end-on from the tidal road. They
// share a keel, with thin webs of cracked nacre left in the lower gaps.
function skeleton(grid,lite){
  const plates=[
    // z, height above bed, outward bow, shoulder, remaining length, twist
    [9.37,14.38,5.24,1.57,.956,1.27],
    [3.14,13.21,4.48,1.83,.762,-.66],
    [-2.58,11.38,4.01,1.53,1,.53],
    [-7.86,9.11,3.93,1.36,.946,1.152],
    [-12.93,7.87,3.48,1.24,.823,-.31],
    [-17.32,6.56,2.73,1.13,.891,.571]
  ]
  function ribPoint(i,u,v){
    const [z,h,bow,size,length,twist]=plates[i]
    const a=tau*u
    const chip=.017*cos(7*a+2*i)+.017*sin(4*a-i)+.047*cos(2*a+.78*i)
    const t=v*length+chip*v**8
    const angle=PI*t
    const ridge=.5+.5*cos(3*a-.94*t)
    const rough=1+.107*sin(5*a+1.821*t)+.063*cos(23*t+2*a)+.181*ridge**3
    const width=size*rough*(.913-.684*t+.226*exp(-((t-.17)**2)*62))
    const shoulder=.67+.12*sin(t*19+i+.413*cos(6*a))
    const x=-26.162-bow*sin(angle)*(.931+.212*cos(angle))+.802*t+width*shoulder*cos(a)
    const y=courtHeight(-24,z)-.621+h*(t+.384*t*sin(.809*angle))-.328*width*t*cos(a)
    const b=z+twist*t-1.57*t*t+width*1.134*sin(a)+.25*t*sin(2*a)
    const face=smoothstep(v,0,.38)*(.78+.279*ridge)
    return [x,y,b,.29+.74*face,u,v]
  }
  for(let i=0;i<plates.length;i++){
    const n=lite?10:15
    grid(rib,n,lite?14:24,(u,v)=>ribPoint(i,u,v))
    // A ragged chamfer surrounds each snapped end, with a dark core.
    const center=ribPoint(i,0,1)
    const other=ribPoint(i,.5,1)
    grid(split,n,3,(u,v)=>{
      const p=ribPoint(i,u,1)
      const f=v*(.678+.32*v)
      return [lerp(p[0],(center[0]+other[0])*.5,f),
        lerp(p[1],(center[1]+other[1])*.5,f)-.12*v,
        lerp(p[2],(center[2]+other[2])*.5,f),1.2-v*.82]
    })
    if(i>0)grid(flange,lite?8:13,lite?5:9,(u,v)=>{
      const remnant=.966-(.23+.265*sin(1.471*i)**2)*sin(PI*u)**.58+.024*sin(17*u+i)+.019*cos(41*u)
      const t=min(.973,v*remnant)
      const a=ribPoint(i-1,.542,t),b=ribPoint(i,.492,t)
      const w=sin(PI*u)
      return [lerp(a[0],b[0],u)-.915*w+.039*sin(t*53+u*11),
        lerp(a[1],b[1],u)-.41*w,lerp(a[2],b[2],u),
        .37+.54*v+.183*w,u,v]
    })
  }
}

// The cavity is a section through a logarithmic spiral. Each partition
// curls down towards the previous turn, casting a band of shade under
// the polished outer rim. Missing inner walls open windows onto the sea.
function ammonite(grid,lite){
  // The base of the whorl is buried in the fractured northern bank.
  grid(rock,lite?22:36,6,(u,v)=>{
    const a=tau*u
    const crack=.42*sin(7*a)+.25*sin(11*a)+.336*cos(19*a)
    const radius=(.973+.14*crack)*(1-v**4)
    const x=-1.83+8.69*cos(a)*radius-1.33*v
    const y=-12.8+v*(9.96+1.86*cos(a)*radius+1.18*crack*radius)
    const z=-1.12+4.76*sin(a)*radius-.63*v
    return [...local(x,y,z),.356+.214*v]
  })
  const sweep=3.08*PI
  const phase=t=>3.607-sweep*(1-t)
  const radius=t=>1.344*exp(2.5*t)
  const ruffle=(a,v)=>.051*sin(7*a+v)+.0171*cos(17*a+2*v)+.014*cos(53*a+.32*v)
  const coiled=(a,r,d)=>local(r*cos(a),r*sin(a),d+.57*sin(a+.35))
  const curve=lite?84:142
  grid(whorl,curve,lite?7:11,(u,v)=>{
    const a=phase(u),r=radius(u),b=tau*v
    const offset=.089+.062*r
    const edge=.956+.163*cos(5*b-.19*a)+.119*sin(13*a+b)
    const wear=1+.272*ruffle(a,b)+.008*cos(7*b+.4*a)
    const reach=(r+cos(b)*offset*edge)*wear
    const d=-.67+(.69+.177*r)*sin(b)+.077*cos(23*a)
    return [...coiled(a,reach,d),.48+.51*sin(PI*v),u,v]
  })
  const count=17,m=lite?7:11
  const profile=lite
    ?[0,.028,.091,.25,.5,.75,.938,1]
    :[0,.028,.091,.143,.286,.429,.571,.714,.857,.938,1]
  for(let j=0;j<count;j++){
    const hollow=j===9||j===10||j===13||j===14||j===15
    const wall=(u,v)=>{
      const t=.084+.916*(j+u)/count
      const edge=phase(t),r=radius(t)
      const wav=ruffle(edge,.717*sin(PI*u))
      const missing=hollow?(.352+.112*sin(j)+wav)*sin(PI*u)**.61:0
      const s=missing+(1-missing)*v
      const inner=max(1.224,r*.209)
      const a=edge+.528*(1-s)+.329*sin(PI*s)+.092*wav
      const span=lerp(inner,r*.986,s)
      const lip=.057+.894*pow(abs(2*u-1),3.73)
      const depth=-.86+.111*r*lip+.724*s*s-(.395+r*.083)*sin(PI*u)*sin(PI*s)+.31*wav
      return [...coiled(a,span,depth),.13+.832*lip+.216*s,u,s]
    }
    // Fold the lip into the shell itself so a grazing view under the
    // chamber never separates the polished rim from the hollow face.
    grid(chamber,profile.length-1,m,(u,v)=>{
      const k=Math.round(u*(profile.length-1))
      const p=wall(profile[k],v)
      if(k===1){p[0]+=.091*sa;p[2]+=.091*ca;p[3]=1.14}
      return p
    })
  }
  // Ribs sweep into an incomplete cup. Only the pearl at its centre
  // is luminous. It is fixed to the remains, out beyond the north rim.
  for(let j=0;j<5;j++){
    const a=j*tau/5+.169
    grid(cup,lite?4:6,7,(u,v)=>{
      const b=u*tau,t=a+1.15*v
      const r=lerp(1.526,.418,v)+cos(b)*(.107-.091*v)
      return [...coiled(t,r,-.476+.843*v+.182*sin(b)*(1-v)),.431+.78*v]
    })
  }
  grid(pearl,lite?13:23,lite?8:13,(u,v)=>{
    const a=tau*u,b=PI*(v-.5),r=.518*cos(b)
    return [...local(r*sin(a),.518*sin(b),.361+r*cos(a))]
  })
}

const shared=`
  uniform vec3 beacon;
  uniform sampler2D grain;
  uniform float tide;
  varying vec3 P,N;
  varying vec4 cut;
`
const vertexShader=shared+`
  attribute vec4 detail;
  void main(){
    cut=detail;P=position;N=normal;
    gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
  }
`
const finish=`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`
const fragmentShader=shared+`
  float strip(float d,float w){
    return 1.-smoothstep(.0,w,abs(d));
  }
  void main(){
    // From an outside shoulder camera, a fossil can only obscure the
    // deck if the ray points inwards along every axis beyond the lip.
    vec3 eye=cameraPosition-P;
    if((P.x>-23.4||eye.x<0.)&&(P.z>-23.4||eye.z<0.))discard;
    float distance=length(eye);
    if(distance<1.16)discard;
    vec3 v=eye/distance,n=normalize(N+vec3(.00001));
    if(dot(n,v)<0.)n=-n;
    float kind=floor(cut.w+.5);
    float u=cut.x,t=cut.y;
    vec2 bedUV=P.xz+vec2(.43,.819)*P.y;
    vec3 field=texture2D(grain,.084*bedUV).xyz;
    vec2 chipUV=vec2(P.x-.946*P.z+.461*P.y,P.y-.617*P.x+.158*P.z);
    vec3 erosion=texture2D(grain,.29*chipUV+.059*field.xy).xyz;
    vec3 grit=texture2D(grain,1.13*bedUV+.07*erosion.xy).xyz;
    #ifdef LITE
      vec3 ripple=grit;
    #else
      vec2 lightUV=vec2(.088*P.x,.146*P.z)+P.y*vec2(.151,.042);
      vec3 ripple=texture2D(grain,lightUV+.049*field.xy+vec2(.019,.047)*tide).xyz;
    #endif
    float patches=.41*field.b+.372*erosion.b+.21*grit.b;
    float chalk=smoothstep(.316,.68,patches);
    float streak=field.b*.084+.031*erosion.b+.017*grit.b;
    vec2 wear=.173*(erosion.rg-.5)+.158*(grit.rg-.5);
    n=normalize(n+vec3(wear.x,wear.y,-.328*wear.x+.47*wear.y));
    vec3 reflected=reflect(-v,n);
    float rim=pow(1.-clamp(dot(v,n),0.,1.),3.2);
    vec3 source=normalize(vec3(.361,.698,-.661));
    float sky=clamp(.49+.571*reflected.y,.0,1.);
    float sheen=pow(max(0.,dot(source,reflected)),38.);
    float soft=pow(max(0.,dot(normalize(vec3(-.49,.719,.214)),reflected)),12.);
    float overhead=max(0.,dot(n,source));
    float tideLight=strip(ripple.b-.591,.071)*(.21+.63*field.b);
    float growth=0.,lip=0.,glaze=1.,facing=.46+.54*max(.0,n.y);
    // Eroded lines in the shell follow growth rather than world Y.
    float fleck=smoothstep(.551,.88,grit.b*.61+erosion.r*.33+.147*ripple.g);
    float salt=fleck*(.346+.715*field.b);
    vec3 shell=vec3(.019,.044,.045);
    if(kind<.5){
      // Pick up the thin mineral bands in the adjoining chalk ledges.
      float bed=P.y*4.57+.87*field.b+.13*grit.b;
      float terraces=strip(fract(bed)-.5,.029+min(.19,fwidth(bed)));
      lip=.267*terraces*smoothstep(.39,.77,patches);
      shell=vec3(.022,.052,.056);
      growth=.063*sin(6.283*bed);
      glaze=.57;
    }else if(kind<1.5){
      float channel=6.283*u-.886*t+.51*streak;
      float crown=.5+.5*cos(channel*3.);
      float seam=strip(fract(5.*u+.31*t+streak)-.5,.081);
      lip=.422*pow(crown,18.)+.27*seam+.45*smoothstep(.964,1.,t);
      growth=.137*cos(103.*u+2.*t+10.*streak)+.14*cos(23.*t+.87*erosion.b);
      float grainline=fract(10.*u-.53*t+.27*grit.b+.16*erosion.b);
      lip+=strip(grainline-.5,.087)*(.14+.27*crown)*(.13+.542*salt);
      shell=vec3(.018,.033,.035)+.046*chalk;
    }else if(kind<2.5){
      shell=vec3(.281,.351,.294);
      lip=.53+.316*chalk;
      growth=-.41*smoothstep(.34,.79,t);
      glaze=.41;
    }else if(kind<3.5){
      shell=vec3(.011,.028,.031);
      lip=.25*smoothstep(.962,1.,t);
      growth=.136*sin(u*31.+2.*t+21.*streak);
      glaze=.39;
    }else if(kind<4.5){
      float vein=fract(7.*t+.186*field.b+.084*grit.b);
      lip=.621*strip(t-.236,.047)+.327*strip(vein-.5,.094);
      growth=.116*cos(316.*u+24.*streak)+.081*sin(92.*t+7.*streak);
      shell=vec3(.026,.047,.052)+vec3(.047,.044,.031)*chalk;
    }else if(kind<5.5){
      float layer=u+.071*field.b+.013*grit.b+.021*erosion.b;
      lip=.21*strip(t-.976,.071)+.316*strip(u-.952,.07)+.536*strip(u-.027,.041);
      lip+=(strip(layer-.191,.016)+.59*strip(layer-.231,.011)+.483*strip(layer-.848,.017))*(.318+.47*salt);
      lip+=strip(layer-.539,.402)*.27*salt;
      growth=.183*cos(55.*u+4.*t+.93*field.b)+.117*cos(96.*t+31.*streak);
      shell=vec3(.021,.043,.045)+vec3(.033,.032,.027)*chalk;
    }else{
      shell=vec3(.079,.127,.122);
      lip=.464;glaze=1.28;
    }
    float shine=.097*rim+.242*sheen+.128*soft+.11*strip(reflected.y-.162,.134);
    shine+=.19*strip(reflected.y-.162,.037)*(.341+salt);
    float frost=smoothstep(.59,.738,grit.b*.49+field.b*.27+.33*erosion.b);
    vec3 col=shell*(.176+.561*overhead+.52*facing)*(.24+.74*chalk+growth);
    vec3 opal=mix(vec3(.184,.413,.378),vec3(.47,.436,.351),smoothstep(.27,.69,field.b));
    col+=opal*lip*(.13+.263*chalk+.173*growth+.419*salt);
    col+=vec3(.716,.784,.731)*salt*salt*(.135+.971*lip+.37*rim)*glaze;
    col+=vec3(.611,.813,.797)*glaze*shine*(.16+.72*patches+.47*frost);
    col+=vec3(.046,.117,.113)*tideLight*(.13+.77*sky)*glaze;
    col+=vec3(.376,.551,.53)*frost*(.01+.23*lip+.23*sheen);
    col*=cut.z;
    vec3 toPearl=beacon-P;
    float d=length(toPearl);
    float face=max(0.,dot(n,toPearl/max(.01,d)));
    vec3 glow=vec3(.811,.919,.864);
    col+=glow*(.049+.415*face+.338*rim)*exp(-.414*d)*(.598+.327*chalk+.548*salt)*(.617+.47*cut.z);
    if(kind>6.5){
      col=glow*(1.55+2.141*pow(max(0.,dot(n,v)),3.)+.18*sin(tide*.936));
    }
    float ground=1.-smoothstep(-1.,5.3,P.y);
    float fog=.327*smoothstep(14.,63.,distance)+.173*smoothstep(42.,81.,distance);
    vec3 haze=mix(vec3(.027,.061,.065),vec3(.073,.122,.122),ground);
    col=mix(col,haze,min(.761,fog+.294*ground));
    gl_FragColor=vec4(col,1.);
    `+finish+`
  }
`

// A single pearl, with light caught in the water trapped in the coil.
function glimmer(uniforms){
  const geometry=new T.PlaneGeometry(1,1)
  const mat=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      uniform vec3 beacon;
      varying vec2 p;
      void main(){
        if(cameraPosition.z<beacon.z+1.4){
          gl_Position=vec4(3.,0.,0.,1.);
          return;
        }
        p=position.xy*2.;
        vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
        center.xy+=p*7.64;
        center.z+=1.16;
        gl_Position=projectionMatrix*center;
      }
    `,
    fragmentShader:`
      uniform float tide;
      uniform sampler2D grain;
      varying vec2 p;
      void main(){
        float r=length(p),theta=atan(p.y,p.x+.00001);
        float pulse=.912+.089*sin(.936*tide);
        float cloud=texture2D(grain,p*.871+vec2(.012,.014)*tide).b;
        float shaft=pow(.5+.5*cos(8.*theta+.739*cloud+.129*tide),7.);
        float lens=exp(-103.*abs(p.y))*exp(-4.2*abs(p.x));
        float veil=exp(-2.95*r)*(.411+.41*shaft+.498*cloud);
        float halo=.573*veil+.614*exp(-11.*r)+.114*lens;
        gl_FragColor=vec4(.814,.906,.866,pulse*halo*(1.-smoothstep(.74,1.,r)));
      }
    `
  })
  const mesh=new T.Mesh(geometry,mat)
  mesh.position.copy(uniforms.beacon.value)
  mesh.renderOrder=2
  geometry.boundingSphere=new T.Sphere(new T.Vector3(),10.94)
  return mesh
}

export function nacreFossil(scene,lite,texture,clock){
  const {grid,finish}=sculpture()
  bank(grid,lite)
  skeleton(grid,lite)
  ammonite(grid,lite)
  const beacon=new T.Vector3(...local(0,0,.361))
  const uniforms={beacon:{value:beacon},grain:{value:texture},tide:clock}
  const material=new T.ShaderMaterial({
    uniforms,vertexShader,fragmentShader,side:T.DoubleSide,defines:lite?{LITE:1}:{}
  })
  const remains=new T.Mesh(finish(),material)
  const halo=glimmer(uniforms)
  const root=new T.Group()
  root.userData.levelOnSlope=true
  root.name='The last chamber'
  root.add(remains,halo)
  scene.add(root)
  return root
}
