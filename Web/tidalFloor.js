import * as T from 'three'
import {echoPrints,impressions} from './echoPrints.js'
import {pools as meltHoles} from './shoreChannels.js'
import {shoreWater} from './shoreWater.js'
import {coastTexture,ridges} from './orreryBanks.js'
import {corruption,courtHeight} from './orreryHeight.js'

const {sin,cos,PI,hypot}=Math
const tau=PI*2
const dials=[[0,2],[-16,4],[16,4],[-15,-14],[15,-14],[0,19],[0,-12]]

// Each chapter gets one channel in the same mipmapped atlas. Draw at load
// time so the number of seams, rivets and fossils costs nothing per frame.
function atlas(lite,rand){
  const c=document.createElement('canvas'),scratch=document.createElement('canvas')
  c.width=c.height=scratch.width=scratch.height=lite?1024:1536
  const page=c.getContext('2d')
  let ctx=page
  ctx.scale(c.width/48,c.width/48);ctx.translate(24,24)
  const stroke=(col,w)=>{ctx.strokeStyle=col;ctx.lineWidth=w;ctx.stroke()}
  const fill=col=>{ctx.fillStyle=col;ctx.fill()}
  const start=col=>{ctx.fillStyle=col;ctx.fillRect(-24,-24,48,48)}
  const print=()=>page.drawImage(scratch,0,0)
  const circle=(x,z,r)=>{ctx.beginPath();ctx.arc(x,z,r,0,tau)}
  const red=v=>'rgb('+v+',0,0)',green=v=>'rgb(0,'+v+',0)',blue=v=>'rgb(0,0,'+v+')'

  // The raised lips of overlapping shell scales cross the walk in fans.
  // Keep the same spine as saltWake so a fan never crosses the surf.
  start(red(122))
  function rib(z,reverse){
    const n=lite?12:26
    for(let j=0;j<=n;j++){
      const u=(reverse?1-j/n:j/n)*2-1
      const v=z+.68*u*u+.57*u+.127*sin(z*3.12+u*2.16)
      const x=u*2.89+1.82*sin(.393*(v-2))-.48*sin(.71*(v-2))
      ctx.lineTo(x,v)
    }
  }
  for(let z=-27;z<26;){
    const step=.69+rand()*.78
    ctx.beginPath();rib(z,false);rib(z+step,true);ctx.closePath()
    fill(red(122+rand()*52))
    for(let i=1;i<6;i++){
      ctx.beginPath();rib(z+step*i/6,false);stroke(red(89+rand()*123),.016+rand()*.019)
    }
    ctx.beginPath();rib(z,false);stroke(red(69),.134);stroke(red(17),.062)
    ctx.beginPath();rib(z+.078,false);stroke(red(246),.044)
    z+=step
  }
  // Handfuls of shell fragments exposed along a receding high-water mark.
  for(let j=0;j<133;j++){
    const x=rand()*48-24,z=rand()*48-24
    ctx.beginPath()
    for(let k=0;k<17;k++){
      const u=x+(rand()-.5)*1.13,v=z+(rand()-.5)*2.4,r=.011+.044*rand()
      ctx.moveTo(u-r,v);ctx.lineTo(u+r*.6,v-r*.71);ctx.lineTo(u+r,v+r*1.81);ctx.closePath()
    }
    fill(red(j%3?204:33))
  }
  page.resetTransform()
  page.globalCompositeOperation='lighter'
  ctx=scratch.getContext('2d')
  ctx.scale(c.width/48,c.width/48);ctx.translate(24,24)

  // A faulted chalk shelf made of unequal, closely fitted polygons. Clip
  // each slab to the nearer side of its neighbours' perpendicular bisectors.
  start(green(185))
  const seeds=[]
  for(let i=0;i<29*29;i++)seeds.push([((i%29)-14+rand()*.925)*2.27,((i/29|0)-14+rand()*.925)*1.92])
  for(let j=2;j<27;j++)for(let i=2;i<27;i++){
    const [x,z]=seeds[i+j*29]
    if(Math.abs(x)>27||Math.abs(z)>27)continue
    let poly=[[-4,-4],[4,-4],[4,4],[-4,4]]
    for(let b=j-2;b<=j+2;b++)for(let a=i-2;a<=i+2;a++){
      if(a===i&&b===j)continue
      const p=seeds[a+b*29],nx=p[0]-x,nz=p[1]-z,half=(nx*nx+nz*nz)*.5
      const cut=[]
      let q=poly[poly.length-1],d=q[0]*nx+q[1]*nz-half
      for(const v of poly){
        const e=v[0]*nx+v[1]*nz-half
        if((d<0)!==(e<0)){
          const t=d/(d-e)
          cut.push([q[0]+t*(v[0]-q[0]),q[1]+t*(v[1]-q[1])])
        }
        if(e<0)cut.push(v)
        q=v;d=e
      }
      poly=cut
    }
    ctx.beginPath()
    for(const v of poly)ctx.lineTo(x+v[0],z+v[1])
    ctx.closePath();fill(green(182+rand()*31))
    stroke(green(224),.091);stroke(green(139),.038)
  }
  for(let i=0;i<29;i++){
    ctx.save()
    ctx.translate(i?rand()*46-23:3.41,i?rand()*46-23:3.48)
    ctx.rotate(rand()*tau)
    const size=.42+rand()*.96
    ctx.scale(size,size*.87)
    const radial=a=>.056*Math.exp(a*.139)
    ctx.beginPath()
    for(let j=0;j<182;j++){
      const a=j*.104,r=radial(a)
      ctx.lineTo(cos(a)*r,sin(a)*r)
    }
    stroke(green(228),.083);stroke(green(153),.049)
    ctx.beginPath()
    for(let j=0;j<53;j++){
      const a=9.5+j*.175,r=radial(a)
      ctx.moveTo(cos(a)*r,sin(a)*r)
      ctx.quadraticCurveTo(cos(a+.21)*r*.72,sin(a+.21)*r*.72,cos(a+.053)*r*.418,sin(a+.053)*r*.418)
    }
    stroke(green(156),.028)
    ctx.restore()
  }
  // Scalloped melt holes merge into one another. Fill the outer ledges
  // before the centres so neighbouring inlets never have an internal rim.
  const pools=meltHoles.map(([x,z,w,d,a])=>{
    const phase=rand()*tau,verts=[]
    for(let i=0;i<78;i++){
      const t=tau*i/78,r=.948+.153*cos(3*t+phase)+.118*sin(6*t)+.049*sin(13*t-phase)+rand()*.052
      const u=cos(t)*r*w,v=sin(t)*r*d
      verts.push([cos(a)*u-sin(a)*v,sin(a)*u+cos(a)*v])
    }
    return {x,z,verts}
  })
  for(const [r,h] of [[1.018,228],[1,193],[.977,135],[.933,94],[.88,71],[.79,54],[.68,41],[.56,26],[.43,17]]){
    ctx.beginPath()
    for(const {x,z,verts} of pools){
      ctx.moveTo(x+verts[0][0]*r,z+verts[0][1]*r)
      for(const p of verts)ctx.lineTo(x+p[0]*r,z+p[1]*r)
      ctx.closePath()
    }
    fill(green(h))
  }
  print()

  // The last floor is a single clock train unwound into a spiral. Short
  // bridging plates and empty tooth sockets interrupt the two bronze rails.
  start(blue(48))
  ctx.save();ctx.translate(0,2)
  const radius=t=>.34+t*8.25
  const gx=(t,r)=>cos(t*tau-1.16)*(radius(t)+r)
  const gz=(t,r)=>sin(t*tau-1.16)*(radius(t)+r)
  function spiral(a,b,r){
    const steps=2+Math.ceil(56*Math.abs(b-a))
    for(let i=0;i<=steps;i++){
      const t=a+(b-a)*i/steps
      ctx.lineTo(gx(t,r),gz(t,r))
    }
  }
  function plate(a,b,r,s,h,w){
    ctx.beginPath();spiral(a,b,r);spiral(b,a,s);ctx.closePath()
    fill(blue(h))
    if(w)stroke(blue(17),w)
  }
  function rail(a,b,r,w,h){
    ctx.beginPath();spiral(a,b,r);stroke(blue(h),w)
  }
  for(const [r,w,h] of [[2.44,.113,132],[2.78,.23,76],[3.59,.19,111],[4.31,.07,38],[5.37,.167,86],[5.65,.039,146]]){
    circle(0,0,r);stroke(blue(h),w)
  }
  for(let j=0;j<72;j++){
    ctx.rotate(tau/72)
    if(j%23===11||j%23===12)continue
    ctx.fillStyle=blue(j%6?72:128)
    ctx.fillRect(-.042,2.98,.084,j%6?.32:.58)
    if(j%3===0){
      ctx.fillStyle=blue(j%6?64:95)
      ctx.fillRect(-.208,4.37,.416,.76)
      ctx.strokeStyle=blue(24);ctx.lineWidth=.047
      ctx.strokeRect(-.208,4.37,.416,.76)
    }
  }
  for(let t=0;t<4.4;){
    const span=(1.54+rand()*1.58)/((radius(t)+3)*tau),end=t+span
    const wear=rand(),metal=112+rand()*41
    plate(t,end,.42,5.37,metal,.054)
    if(wear<.118){
      plate(t,end,.62,3.38,52,.033)
      for(let i=0;i<6;i++)plate(t+i*span/6,t+(i+.69)*span/6,.65,3.36,85,.022)
    }else{
      if(wear>.33)rail(t,end,wear>.56?4.04:2.64,.023,64)
      if(wear>.53)rail(t,end,4.081,.029,191)
    }
    if(wear>.17){
      for(const r of [.52,5.24]){
        rail(t,end,r,.261,31);rail(t,end,r,.174,176)
        rail(t,end,r+.052,.047,220)
      }
    }
    plate(t,end,5.49,7.71,76+rand()*17,.06)
    if(wear>.2){
      for(let i=0;i<4;i++){
        const start=t+span*i/4
        plate(start,start+span*.142,5.48,6.13+(i===0?.29:0),143,.035)
      }
    }
    if(wear>.087){
      rail(t,end,6.8,.36,38);rail(t,end,6.9,.044,195)
      rail(t,end,7.39,.19,138)
    }
    for(const r of [.87,4.875]){
      for(const s of [.127,.87]){
        const u=t+span*s,x=gx(u,r),z=gz(u,r)
        circle(x,z,.068);fill(blue(24))
        circle(x-.011,z-.012,.046);fill(blue(205))
      }
    }
    t=end
  }
  ctx.restore()
  print()

  // Under the live resonance indicator all three channels share the same
  // engraved recess. Its distance comes from the fixed simulation centres.
  page.globalCompositeOperation='source-over'
  page.scale(c.width/48,c.width/48);page.translate(24,24)
  for(const [x,z] of dials){
    page.save();page.translate(x,z)
    page.fillStyle='#222';page.strokeStyle='#bcbcbc'
    page.beginPath();page.arc(0,0,2.19,0,tau);page.fill()
    for(const r of [2.08,1.89,1.37,.94,.58,.33]){
      page.lineWidth=r===2.08?.147:.027
      page.beginPath();page.arc(0,0,r,0,tau);page.stroke()
    }
    for(let i=0;i<72;i++){
      page.rotate(tau/72)
      page.beginPath();page.moveTo(0,2.04)
      page.lineTo(0,i%12===0?.33:i%3===0?1.76:1.93)
      page.lineWidth=i%12===0?.055:.024;page.stroke()
    }
    page.restore()
  }
  scratch.width=scratch.height=1
  const map=new T.CanvasTexture(c)
  map.anisotropy=lite?2:4
  return map
}

// A winding nacre path. The ebb leaves two different marks on the beach,
// a moving fringe of lace and a slower, darker band in the black sand.
const saltWake=`
  float z=p.y-2.;
  float walk=terrain.x;
  float lip=abs(walk)-terrain.y-.169*grain;
  float path=1.-smoothstep(-.056,.039,lip);
  float bevel=1.-smoothstep(.035,.22,abs(lip+.013));

  float shoal=terrain.z+1.48*grain+.106*fine;
  float breath=sin(tideClock*1.29+.54*z+grain);
  float run=shoal+.397*breath+.319*(sea.b-.5)+.147*(foam.b-.5);
  float water=1.-smoothstep(-.108,.067,run);
  float wash=1.-smoothstep(.08,1.21,shoal);
  float crest=1.-smoothstep(.024,.246,abs(run));
  float fringe=1.-smoothstep(.07,1.64,abs(run+.57));
  float vein=1.-smoothstep(.011,.129,abs(foam.b+.28*tile.b-.61));
  float froth=crest*(.19+.44*foam.b+.58*vein)+fringe*(.036+.61*vein*caustic+.21*caustic);
  float rake=17.*shoal+4.13*grain+.63*p.x+.961*z;
  float comb=sin(rake)*(1.-smoothstep(1.,3.15,fwidth(rake)));
  float shell=marks.r;
  vec3 sand=vec3(.006,.008,.011)*(.99+.73*grain+.628*fine+.33*comb);
  sand*=1.-wash*.32;
  sand+=vec3(.211,.174,.139)*smoothstep(.61,.78,shell)*smoothstep(2.94,3.28,abs(walk));
  vec3 bay=vec3(.006,.026,.033)*(.817+.56*sea.b+.32*grain);
  bay+=vec3(.086,.144,.151)*caustic*(.169+.168*foam.b);
  vec3 beach=mix(sand,bay,water)+vec3(.269,.341,.367)*froth;

  vec3 pearl=.5+.5*cos(vec3(.58,2.51,4.47)+9.37*grain+1.46*fine+2.2*eye.x+4.73*shell);
  vec3 nacre=vec3(.116,.124,.136)+.048*pearl;
  nacre*=mix(.18,1.26,shell)+grain*.49+fine*.16;
  nacre+=vec3(.117,.097,.058)*smoothstep(.696,.881,shell);
  body=mix(beach,nacre,path)*(1.-bevel*.473);
  body+=vec3(.097,.091,.087)*bevel*path;
  shine=vec3(.078,.103,.132);
  sunColor=mix(vec3(1.,.549,.279),vec3(.818,.921,.536),eclipseShade);
  float moisture=max(water,.054+.396*wash+.117*grain);
  wet=mix(moisture,.92,path);
  scuff=mix(.797,.384,wet)+.061*fine;
  metal=.079+.146*path+.218*(1.-max(path,water));
  relief=mix(.003*comb+.005*grain,.019*shell+.011-bevel*.005,path);
  slope=mix(micro*.414,flow*.73,water);
  slope=mix(slope,.242*micro+.417*(salt.rg-.5),path);
  bounce+=vec3(.094,.127,.149)*froth;
`

// White shell pavement shelves into shallow blue holes. Crossing banks of
// focused light slide over the chalk independently of the pool ripples.
const invertedSea=`
  float meander=terrain.x;
  float bank=abs(meander)-2.25+1.12*grain+.095*fine;
  float shelf=smoothstep(-.124,.159,bank);
  float g=marks.g;
  float hollow=g+.261*grain+.104*fine;
  float water=1.-smoothstep(.405,.517,hollow);
  float rim=1.-smoothstep(.015,.094,abs(hollow-.481));
  float current=1.-smoothstep(.014,.357,abs(bank+.353));
  float base=smoothstep(.517,.796,g);
  float seaShade=smoothstep(.24,.86,sea.b+.39*grain);
  float thread=1.-smoothstep(.016,.14,abs(.54-foam.b+.39*grain));
  float caul=caustic*caustic*(.42+.58*thread);
  vec3 mint=vec3(.088,.337,.321);
  vec3 chalk=vec3(.218,.233,.222)*(.44+.64*base+grain*.51+fine*.32);
  chalk+=vec3(.089,.108,.124)*smoothstep(.78,.877,g);
  chalk*=.699+.369*seaShade;
  vec3 bowl=mix(vec3(.003,.017,.022),vec3(.016,.126,.117),smoothstep(.08,.436,hollow));
  bowl*=.813+.7*sea.b;
  bowl+=mint*(.126*caustic+.073*thread+.225*rim);
  vec3 channel=vec3(.004,.011,.016)*(.864+.58*salt.b+.27*fine);
  channel+=mint*(.064+.11*current)*caul;
  channel+=vec3(.012,.053,.062)*current;
  body=mix(channel,mix(chalk,bowl,water),shelf);
  body+=mint*(.17*caul+.325*rim*shelf+.117*current);
  float glass=max(.89*(1.-shelf),water);
  wet=.13+.848*glass;
  scuff=.693-.318*glass+.085*fine;
  metal=.04+.102*(1.-shelf);
  shine=vec3(.033,.129,.133);
  sunColor=vec3(.356,.629,.643);
  bounce+=mint*(.067*caul+.089*seaShade+.137*rim*shelf+.023*thread);
  relief=mix(.001*grain,.011+.036*(g-.7),shelf*(1.-water));
  slope=mix(.411*micro,flow*.53,glass);
`

// Light catches the exposed bronze. Broken sockets stay near black even
// after sunrise, preserving the silhouette of the train from above.
const deadEngine=`
  float mark=marks.b;
  float iron=smoothstep(.166,.338,mark);
  float plate=smoothstep(.336,.445,mark);
  float trim=smoothstep(.527,.834,mark);
  float tarnish=smoothstep(-.36,.32,grain+.42*fine);
  float wear=clamp(.63+.521*grain+.091*fine+.34*(mark-.48),0.,1.);
  vec3 recess=vec3(.016,.012,.014)*(.28+.78*iron+.28*grain);
  vec3 bronze=mix(vec3(.057,.055,.051),vec3(.134,.077,.056),tarnish);
  bronze*=wear+.141*fine;
  body=mix(recess,bronze,plate);
  body+=vec3(.164,.091,.044)*trim;
  body+=vec3(.053,.036,.021)*iron;
  body=mix(body,body*vec3(.42,.72,.96)+vec3(.008,.007,.017)*iron,morning);
  wet=.178+.417*iron+.127*trim+.064*morning;
  scuff=.542-.176*plate+.067*fine+.102*grain;
  metal=.17+.315*iron+.193*trim-.063*morning;
  shine=mix(vec3(.127,.084,.069),vec3(.198,.168,.192),morning);
  sunColor=mix(vec3(1.18,.419,.166),vec3(1.628,.977,.571),morning);
  bounce+=(vec3(.052,.017,.006)+morning*vec3(.049,.033,.041))*trim*tarnish;
  bounce+=morning*vec3(.059,.046,.069)*(.078+.32*plate+.283*trim)*wear;
  relief=.024*mark+.012*plate;
  slope=.42*micro+.372*(salt.rg-.5);
`

// The same nacre which paved the first beach lies ground to powder here.
// Striations follow real contours. Water takes its reflection from the
// north-west crescent in strandSky without needing a second camera pass.
const saltMoon=`
  vec3 shoal=texture2D(saltMap,p*.046).rgb;
  vec3 saltpan=texture2D(saltMap,p*vec2(.13,.348)+vec2(0.,.009*tideClock)).rgb;
  vec3 dust=texture2D(saltMap,p*vec2(.23,1.74)+vec2(tideClock*.17,tideClock*.036)).rgb;
  float curl=shoal.b-.5;
  float channel=terrain.x+.98*curl+.312*grain+.073*fine;
  float wetline=abs(channel)-terrain.y;
  float trickle=abs(terrain.z-.73*curl-.44*grain-.122*fine)-.91;
  // A pressure crack joins the melt channels just beyond the 23 m
  // movement limit. Scallop the lip, so it reads as a broken shelf.
  float seamPhase=.56*p.x+.414*p.y+.9*curl;
  float cleft=23.52-max(abs(p.x),abs(p.y))+.86*curl+.3*grain+.124*fine;
  cleft+=.24*sin(seamPhase)+.108*sin(3.21*seamPhase);
  float gash=smoothstep(-.42,.62,cos(1.4*seamPhase)+.56*grain+.81*curl);
  float lip=min(min(wetline,trickle),abs(cleft)-.216+.314*gash-.215*curl);
  float pool=1.-smoothstep(-.118,.039,lip);
  float rim=1.-smoothstep(.009,.145,abs(lip));
  float rim2=1.-smoothstep(.03,.79,abs(lip-.18));
  float shelf=smoothstep(.14,1.8,lip+.33*grain);
  float shell=1.-smoothstep(.037,.222,abs(marks.g-.708));
  float drift=smoothstep(.53,.74,dust.b)*smoothstep(.53,.91,saltpan.b);
  float fold=.48*p.y+.135*p.x-.46*curl+.042*grain+.18*sin(.486*p.x-.332*p.y);
  float ridge=sin(31.*fold)*smoothstep(.18,.76,shoal.b)*(1.-smoothstep(.011,.09,fwidth(fold)));
  float sunward=smoothstep(.14,.8,shoal.r*.7+salt.g*.38-.124*grain);
  vec3 crust=mix(vec3(.291,.371,.52),vec3(.753,.72,.71),sunward);
  crust*=.721+.244*shell+.27*grain+.202*fine+.028*ridge;
  crust*=.59+.41*shelf;
  vec3 ice=vec3(.031,.059,.098)*(.91+.33*grain);
  body=mix(crust,ice,pool)+vec3(.62,.56,.47)*rim*.65;
  body+=vec3(.312,.192,.113)*rim2*(.34+salt.b);
  float cliff=smoothstep(.094,.154,cleft)*(1.-smoothstep(.172,.547,cleft));
  body*=1.-cliff*.47*(1.-gash)*(1.-pool);
  body+=vec3(.044,.154,.23)*pool*(1.-smoothstep(.15,.38,abs(cleft)))*(1.-gash);
  bounce+=vec3(.22,.23,.261)*shelf*(.34+.56*drift);
  shine=vec3(.162,.241,.356);
  sunColor=vec3(.817,.48,.32);
  wet=mix(.031+.38*rim2,.98,pool);
  scuff=mix(.795,.169,pool)+.082*fine;
  metal=.032+.026*shelf+.232*rim2;
  relief=mix(.051*grain+.014*shell+.012*fine+.004*ridge,.004*saltpan.g,pool)+.026*rim;
  slope=mix(.213*micro+.43*(salt.rg-.5),vec2(.122,.197)*(saltpan.rg-.5)+.058*micro,pool);
  float az=eye.x+.31+.121*saltpan.g-.119*salt.b+.094*fine;
  float glow=exp(-31.*az*az)*max(0.,-eye.z);
  bounce+=pool*(.031+glow*glow*vec3(.94,.401,.202))*(.67+.54*saltpan.b);
`

const surface=`
  vec2 p=vec2(vMapUv.x-.5,.5-vMapUv.y)*48.;
  vec3 eye=normalize(vec3(p.x,coast.y,p.y)-cameraPosition);
  vec3 marks=texture2D(map,vMapUv).rgb;
  vec3 salt=texture2D(saltMap,p*.163).rgb;
  vec3 tile=texture2D(saltMap,p*1.67).rgb;
  float ambient=coast.x;
  float dial=1.-smoothstep(2.09,2.21,coast.z);
  float grain=salt.b-.5,fine=tile.b-.5;
  vec2 micro=tile.rg-.5;
  vec2 slope;
  vec3 shine,body,sunColor;
  vec3 bounce=vec3(0.);
  float relief,wet,scuff,metal;
  if(depthIndex<1.5){
    vec2 drift=vec2(tideClock*.022,tideClock*.047);
    vec3 sea=texture2D(saltMap,p*vec2(.128,.383)+drift).rgb;
    vec3 foam=texture2D(saltMap,p*vec2(.377,.94)-drift.yx).rgb;
    vec2 flow=(sea.rg+foam.rg-1.)*vec2(.68,.94);
    float caustic=1.-smoothstep(.012,.106,abs(sea.b+.33*foam.b-.684));
    if(depthIndex<.5){
      ${saltWake}
    }else{
      ${invertedSea}
    }
  }else if(depthIndex<2.5){
    ${deadEngine}
  }else{
    ${saltMoon}
  }
  if(depthIndex<1.5||depthIndex>2.5){
    vec4 wave=texture2D(waveMap,p/48.+.5)-vec4(128./255.);
    float freeWater=smoothstep(.64,.95,wet)*(1.-dial);
    if(depthIndex<.5)freeWater*=1.-smoothstep(.0,.28,terrain.y-abs(terrain.x));
    slope+=wave.xy*.77*freeWater;
    float wake=abs(wave.z)*.72+dot(wave.xy,wave.xy)*1.28;
    bounce+=vec3(.29,.52,.57)*(wake+.19*wave.w)*freeWater;
    scuff*=1.-.46*wake*freeWater;
  }
  float brass=smoothstep(.129,.761,marks.r)*(.864+.266*grain);
  vec3 base=mix(vec3(.023,.023,.026),vec3(.285,.139,.048),brass);
  body=mix(body,base,dial);
  bounce=mix(bounce,brass*vec3(.068,.031,.009),dial);
  wet*=1.-.84*dial;
  scuff=mix(scuff,.512,dial);
  metal=mix(metal,.231+.36*brass,dial);
  relief=mix(relief,.012*brass,dial);
  slope=mix(slope,.17*micro,dial);
  ${impressions}
  diffuseColor.rgb=ambient*body;
`

// Convert the local relief into a tilted normal using the existing texture
// reads. The ramps still follow the same courtHeight as every actor.
const tilt=`
  vec2 east=dFdx(p),south=dFdy(p);
  float area=east.x*south.y-south.x*east.y;
  vec2 grade=vec2(south.y,-south.x)*dFdx(relief)+vec2(-east.y,east.x)*dFdy(relief);
  vec2 wave=slope-clamp(grade*sign(area)/max(.000016,abs(area)),-.127,.127);
  normal=normalize(normal+mat3(viewMatrix)*vec3(wave.x,0.,wave.y));
  vec3 up=normal*mat3(viewMatrix);
`

const light=`
  vec3 ray=reflect(eye,up);
  float rim=pow(1.-clamp(ray.y,0.,1.),2.);
  float facing=max(0.,-ray.z);
  float trail=exp(-ray.x*ray.x*(37.-16.*morning))*facing*facing;
  float sun=max(0.,dot(ray,vec3(0.,.20063,-.97967)));
  float flare=pow(sun,84.)*.456+pow(sun,699.)*1.62+trail*(.231+.104*morning);
  if(morning>0.){
    float path=eye.x+.341*slope.x+.044*grain;
    float stripe=exp(-68.*path*path)*max(0.,-eye.z);
    flare+=stripe*stripe*.31*morning*(.41+.93*salt.b);
  }
  vec3 mirror=shine*rim+sunColor*flare;
  outgoingLight+=ambient*(bounce+(.039+.61*wet)*mirror);
  #include <opaque_fragment>
`

export function makeFloor(scene,layout,lite,texture,clock,rand,water=shoreWater(lite)){
  const steps=lite?64:112
  const geo=new T.PlaneGeometry(48,48,steps,steps).rotateX(-PI/2)
  const {position,normal}=geo.attributes
  const field=new Float32Array(position.count*3)
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),z=position.getZ(i)
    let radial=56
    for(const [u,v] of dials)radial=Math.min(radial,(x-u)**2+(z-v)**2)
    field[3*i]=1
    field[3*i+1]=courtHeight(x,z)
    field[3*i+2]=Math.sqrt(radial)
    const dx=courtHeight(x-.5,z)-courtHeight(x+.5,z),dz=courtHeight(x,z-.5)-courtHeight(x,z+.5)
    const scale=1/hypot(dx*.376,1,dz*.376)
    normal.setXYZ(i,.376*dx*scale,scale,.376*dz*scale)
  }
  geo.setAttribute('shore',new T.BufferAttribute(field,3))
  const echoes=echoPrints(lite)
  const mat=new T.MeshStandardMaterial({map:atlas(lite,rand)})
  mat.addEventListener('dispose',echoes.dispose)
  const eclipseShade={value:0},depthIndex={value:0},morning={value:0},coastMap={value:coastTexture()}
  const setBanks=ridges(scene,lite,texture,coastMap.value,clock,depthIndex)
  mat.saltMap=texture
  mat.addEventListener('dispose',()=>water.normals.dispose())
  mat.customProgramCacheKey=()=>'daughter of the tide'
  mat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{echoMap:echoes.map,echoAge:echoes.age,waveMap:{value:water.normals},coastMap,depthIndex,tideClock:clock,eclipseShade,morning,saltMap:{value:texture}})
    s.vertexShader=`
      attribute vec3 shore;
      varying vec3 coast,terrain;
      uniform sampler2D coastMap;
      uniform float depthIndex;
      float shelfDistance(vec2 point){
        vec4 banks=texture2D(coastMap,point/48.+.5);
        return depthIndex<.5?banks.r:depthIndex<1.5?banks.g:depthIndex<2.5?banks.b:banks.a;
      }
    `+s.vertexShader
      .replace('#include <uv_vertex>',`
        #include <uv_vertex>
        // Trace towards the key light across the same distance field as
        // the ridge geometry. The far penumbra is softer than the foot.
        vec2 sunward=depthIndex>2.5?vec2(-.65,-.76):vec2(.74,-.67);
        float bank=shelfDistance(position.xz);
        float nearRidge=1.-smoothstep(.43,.613,shelfDistance(position.xz+sunward*.6));
        float farRidge=1.-smoothstep(.36,.67,shelfDistance(position.xz+sunward*1.33));
        float shade=max(nearRidge,.68*farRidge);
        float frame=depthIndex>2.5?1.:.54+.46*smoothstep(.06,2.46,24.-max(abs(position.x),abs(position.z)));
        float shadow=depthIndex>2.5?.58:depthIndex>1.5?.34:.42;
        coast=vec3(shore.x*frame*(.49+.51*smoothstep(.5,.79,bank))*(1.-shadow*shade),shore.yz);
        // Interpolate metre-scale curves. Only the short ripples need
        // to be evaluated at pixel density, particularly in split view.
        vec2 p=position.xz;
        terrain=vec3(0.);
        if(depthIndex<.5){
          float z=p.y-2.;
          float walk=p.x-1.82*sin(.393*z)+.48*sin(.71*z);
          float left=max(walk+3.66+.77*sin(z*.364),-13.45-p.x+2.41*sin(z*.291));
          float right=11.36-p.x-4.11*sin(.28*z-1.19)+1.21*sin(.43*p.x);
          terrain=vec3(walk,2.156+.229*cos(z*.641),min(left,right));
        }else if(depthIndex<1.5){
          terrain.x=p.x+3.36*sin(.245*p.y+.871)+.59*sin(.541*p.y);
        }else if(depthIndex>2.5){
          terrain.x=p.x-3.56*sin(.304*p.y-1.84)+.81*sin(.548*p.y);
          terrain.y=2.067+.59*sin(.392*p.y-.54)+.297*cos(.757*p.y);
          terrain.z=.526*p.x+p.y-2.63*sin(.353*p.x+1.78)-5.51;
        }
      `)
      .replace('vViewPosition = - mvPosition.xyz;', 'vViewPosition = -mvPosition.xyz-viewMatrix[1].xyz*shore.y;')
    s.fragmentShader=`
      varying vec3 coast,terrain;
      uniform sampler2D saltMap,waveMap,echoMap;
      uniform float echoAge;
      uniform float depthIndex,eclipseShade,tideClock,morning;
    `+s.fragmentShader
      .replace('#include <map_fragment>',surface)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=scuff;')
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=metal;')
      .replace('#include <normal_fragment_maps>',tilt)
      .replace('#include <opaque_fragment>',light)
  }
  const floor=new T.Mesh(geo,mat)
  floor.name='Mother of pearl';floor.receiveShadow=true
  scene.add(floor)
  return d=>{
    eclipseShade.value=corruption(d)
    depthIndex.value=d?.[3412]|0
    morning.value=depthIndex.value===2?T.MathUtils.smoothstep(d?.[3426]||0,.28,1):0
    echoes.update(d)
    water.update(d)
    setBanks(depthIndex.value,morning.value)
  }
}
