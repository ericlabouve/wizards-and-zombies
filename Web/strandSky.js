import * as T from 'three'
import {strandPilgrims} from './strandPilgrims.js'
import {courtHeight} from './orreryHeight.js'

const {PI,min,max,abs,cos,sin,floor,pow,atan2}=Math
const {smoothstep:step,lerp}=T.MathUtils
const tau=PI*2

// The sky shares the Wake's cloud erosion map even when those shells are
// hidden. A small periodic field also supports standalone level previews.
function silt(){
  let seed=507477
  const field=Float32Array.from({length:256*256},()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296))
  return function noise(x,y){
    const i=floor(x),j=floor(y)
    const a=i&255,b=(i+1)&255,c=(j&255)*256,d=((j+1)&255)*256
    const u=(x-i)**2*(3-2*(x-i)),v=(y-j)**2*(3-2*(y-j))
    return lerp(lerp(field[a+c],field[b+c],u),lerp(field[a+d],field[b+d],u),v)
  }
}
function previewTexture(noise){
  const size=256,pixels=new Uint8Array(size*size*4)
  for(let x=0;x<size;x++)for(let y=0;y<size;y++){
    let n=0
    const i=(y*size+x)*4
    for(let f=4;f<=size;f*=2){
      n+=(noise(x*f/size,y*f/size)-.5)*(.584*pow(4/f,.79))
      if(f===8)pixels[i+2]=(n+.5)*255
    }
    pixels[i]=(n+.5)*255
    pixels[i+1]=255*noise(x/4,y/4)
    pixels[i+3]=255*noise(x,y)
  }
  const map=new T.DataTexture(pixels,size,size)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=map.needsUpdate=true
  return map
}

// Continue both channel centrelines from tidalFloor through the outside
// banks. The ice closes over them as the shelf narrows into the drifts.
function channels(x,z,distance){
  const water=x-3.56*sin(.304*z-1.84)+.81*sin(.548*z)
  const width=2.067+.59*sin(.392*z-.54)+.297*cos(.757*z)
  const stream=.526*x+z-2.63*sin(.353*x+1.78)-5.51
  const pinch=max(0,distance-3)
  return min(abs(water)-width,abs(stream)-.91)+.017*pinch*pinch
}

// An apron sits *outside* the playable court. Carry its material through
// the first few metres of the winding stream so the surface normals and
// directional reflections continue uninterrupted among the salt banks.
// That material already has the court's vertex displacement attached.
function apron(floor,noise){
  const n=floor.geometry.parameters.widthSegments,count=4*n
  const positions=[],normals=[],uv=[],shore=[],index=[]
  const strips=[0,.38,.79,1.25,1.93,2.86,3.96,4.91,5.79,6.73,7.82,8.91,10.04,11.2,12.54,14.4,16.2]
  for(let j=0;j<strips.length;j++)for(let i=0;i<count;i++){
    const dist=strips[j],r=24+dist
    const tang=r*(2*(i%n)/n-1)
    const x=i<n?tang:i<2*n?r:i<3*n?-tang:-r
    const z=i<n?-r:i<2*n?tang:i<3*n?r:-tang
    const lip=channels(x,z,dist)
    const end=.391*step(lip,.48,2.59)*step(dist-1.7*noise(x*.371,z*.291),1.31,3.49)+step(dist,11.3,15.6)
    const height=.078*step(dist,0,.841)-end
    const dx=.376*(courtHeight(x-.5,z)-courtHeight(x+.5,z))
    const dz=.376*(courtHeight(x,z-.5)-courtHeight(x,z+.5))
    const scale=1/Math.hypot(dx,1,dz)
    positions.push(x,height,z)
    normals.push(dx*scale,scale,dz*scale)
    shore.push(1,courtHeight(x,z),56)
    uv.push(x/48+.5,.5-z/48)
    if(j>0&&(dist<5||lip<4.71)){
      const a=(j-1)*count+i,b=(j-1)*count+(i+1)%count
      index.push(a,b,a+count,b,b+count,a+count)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  g.setAttribute('shore',new T.Float32BufferAttribute(shore,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(index)
  const mesh=new T.Mesh(g,floor.material)
  mesh.name='The shallows'
  mesh.receiveShadow=true;mesh.renderOrder=31;mesh.frustumCulled=false
  return mesh
}

function landscape(lite,noise){
  // A square inside rim matches the playable floor. The outer rings
  // spread radially to the horizon. Keep the northern saddle low enough
  // to see the last light under the planet from either player's eye.
  const count=lite?264:400,rows=lite?43:63
  const positions=[],index=[],ash=[]
  function ridge(x){
    const f=x-floor(x),cut=f<.692?f/.692:(1-f)/.308
    return cut*cut*(1.865-.865*cut)
  }
  for(let j=0;j<=rows;j++)for(let i=0;i<count;i++){
    const u=tau*i/count,dx=sin(u),dz=-cos(u),edge=24/max(abs(dx),abs(dz))
    const r=j===0?edge-.138:lerp(edge,142,pow((j-1)/(rows-1),1.462))
    const x=r*dx,z=r*dz,dist=r-edge
    const angle=atan2(x,-z)
    const gate=step(abs(angle+.318+.073*sin(.117*r)),.071,.421)
    const shelf=step(x,-4,3)*(1-step(x,48,56))*step(-z,24,28)*(1-step(-z,61,72))
    const middle=step(dist,6,31),far=step(dist,28,93)
    const ground=lerp(courtHeight(x,z),3.12,shelf)
    const coarse=noise(x*.033,z*.042),fine=noise(z*.143,x*.174)
    const wake=noise(x*.063+coarse,z*.13+1.06*coarse)
    const salt=noise(x*.781,z*.857)
    const shore=max(abs(x),abs(z))-24
    const setback=.461+1.623*step(.678*fine+.322*wake,.349,.789)+.431*salt
    const toe=shore-setback
    const rise=step(toe,0,5.81)
    const ribbon=ridge(.066*z+.016*x+.17*sin(.163*x)+.793*coarse+.107*wake)
    const bank=ridge(.029*x-.036*z+.568*coarse+.117*wake+.067*fine)
    const crest=.167*coarse+.387*ribbon+.338*bank+.101*wake+.089*fine
    const swell=.079+gate*.911
    const amplitude=rise*(4.263+middle*2.718+far*9.9)*swell
    const left=step(-x,8,19)*(1-step(-x,28,43))*step(-z,24,29)*(1-step(-z,35,48))
    const drift=step(toe,0,2.61)*(1.573*left*gate+.213*fine+.177*salt)
    // The two side streams cross the southern and northern ramps.
    // Undercut those banks enough to cover the height interpolation
    // error between the coarser dune mesh and the court's grid.
    const ramp=step(abs(x),17,24)
    const creek=1-step(channels(x,z,shore),.177+1.06*ramp,2.899+1.12*ramp)
    const cross=x-.616*z
    const spit=shore-2.447-1.218*sin(.7+cross*.259)-.73*wake
    const arc=shore-6.64-2.53*sin(.312*cross+.423)-1.78*coarse
    const ledge=(1-step(abs(spit),0,spit<0?1.64:2.8))*(.153+.714*coarse+.413*fine)
    const bluff=(1-step(abs(arc),0,arc<0?1.743:3.329))*(.963+1.841*wake)
    const finger=step(toe,0,1.634)*(ledge+bluff)*gate
    const shape=(crest*amplitude+drift+finger)*(1-shelf)*(1-creek)
    const trough=(.078+.247*ramp)*creek+.069*(1-step(toe,0,.94))
    const height=ground+shape-trough*(1-shelf)
    positions.push(x,height,z)
    ash.push(crest,ribbon,max(shelf,.763*creek))
    if(j>0){
      const a=(j-1)*count+i,b=(j-1)*count+(i+1)%count
      index.push(a,b,a+count,b,b+count,a+count)
    }
  }
  // Wind scours away isolated pinnacles. Filter across the long rings
  // rather than blurring all the detail out of the nearer salt shelves.
  const count3=count*3
  for(let pass=0;pass<2;pass++){
    const copy=Float32Array.from(positions)
    for(let j=3;j<rows;j++)for(let i=0;i<count;i++){
      const k=3*(j*count+i)+1
      const left=i===0?k+count3-3:k-3,right=i===count-1?k-count3+3:k+3
      const h=.324*(copy[left]+copy[right])+.176*(copy[k-count3]+copy[k+count3])
      positions[k]=lerp(copy[k],h,(.453+.324*step(j,.435*rows,.932*rows))*(1-ash[(j*count+i)*3+2]))
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('strata',new T.Float32BufferAttribute(ash,3))
  g.setIndex(index);g.computeVertexNormals()
  return {ground:g,drift:lite?null:spindrift(g,count,rows)}
}

const shared=`
  uniform sampler2D flow;
  uniform float time;
  const vec3 west=vec3(-.297,.11,-.948);
  const vec3 apricot=vec3(1.,.317,.153);
  float sat(float x){return clamp(x,0.,1.);}
  float ink(vec2 p){return texture2D(flow,p).r;}
  float band(float distanceToEdge,float width){return exp(-abs(distanceToEdge)*width);}
  vec3 horizon(vec3 d){
    float f=length(d.xz-west.xz);
    return mix(vec3(.176,.193,.261),vec3(.358,.247,.262),exp(-1.6*f))
      +apricot*(.117*exp(-3.5*f)+.237*exp(-14.*f));
  }
`
const finish=`
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`

const skyVertex=`
  varying vec3 direction;
  void main(){
    direction=position;
    gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*direction,1.)).xyww;
  }`
const skyFragment=shared+`
  varying vec3 direction;
  void main(){
    vec3 d=normalize(direction);
    float h=max(.0,d.y),tick=time*.000573;
    float westward=length(d.xz-west.xz);
    float range=distance(d,west);
    float gloam=exp(-2.962*range);
    vec2 p=vec2(.741*d.x-.438*d.z+tick,h*1.84+.319*d.z+.127*d.x);
    vec3 broad=texture2D(flow,p).rgb;
    p.y+=.188*broad.r+.031*sin(7.17*d.x);
    vec2 curls=texture2D(flow,p*vec2(2.,2.91)+.067*broad.b).rg;
    vec2 lace=texture2D(flow,p*vec2(6.,10.)+.131*curls.r).rg;
    float detail=.157*(curls.g-.51)+.103*(lace.g-.5)+.083*(lace.r-.5);
    #ifndef LOW_SKY
      detail+=.057*(ink(p*vec2(19.,41.)+.218*lace.r)-.5);
    #endif
    float billow=.55*broad.r+.34*curls.r+.11*broad.b+detail;
    float clouds=smoothstep(.293,.719,billow);
    float light=exp(-h*5.817);
    vec3 zenith=vec3(.006,.013,.036);
    vec3 low=mix(vec3(.059,.078,.133),vec3(.156,.096,.114),gloam);
    vec3 sky=mix(zenith,low,exp(-h*2.161));
    sky+=(.138+.562*light)*clouds*vec3(.113,.098,.139);
    sky+=apricot*gloam*(.092+.657*light)*(.216+.978*clouds);
    sky+=vec3(.152,.042,.013)*gloam*band(billow-.418,17.);
    // Shallow stratus, fine warm wisps pulled toward the low light.
    vec2 stratus=vec2(.73*d.x+.541*d.z+tick*1.18,8.81*h+.156*d.z+detail);
    vec2 veil=texture2D(flow,stratus).rg;
    float streak=band(.657*veil.r+.343*veil.g-.532,22.);
    sky+=light*(.154+.246*gloam)*vec3(.227,.116,.092)*streak;
    sky+=vec3(.083,.091,.137)*light;
    sky+=apricot*exp(-8.32*range)*.553;
    // A single enormous sphere. Foreshorten a faint atmospheric band at
    // the limb and let the near banks obscure it down at the snow line.
    vec3 north=normalize(vec3(.147,.551,-.823));
    float disc=dot(north,d)-.795;
    float inside=smoothstep(-.0014,.0014,disc);
    float depth=sqrt(sat(disc*4.67));
    vec2 terrain=d.xy*vec2(.842,1.436)+depth*vec2(.142,.27);
    vec3 bands=texture2D(flow,terrain+vec2(-.073*tick,.0)).rgb;
    float silk=.59*bands.r+.41*bands.b;
    #ifndef LOW_SKY
      silk+=.217*(ink(terrain*vec2(4.,12.)+.247*bands.g)-.49);
    #endif
    vec3 planet=mix(vec3(.011,.016,.032),vec3(.024,.036,.063),silk);
    planet+=vec3(.051,.036,.058)*pow(1.-depth,3.);
    planet+=vec3(.137,.075,.081)*exp(-h*9.618)*(.632+.473*clouds);
    planet+=apricot*gloam*.171*pow(1.-depth,4.);
    // On the last shore the planet overhead is the ocean we fell
    // through. Pick out its shelves, storm systems and an atmospheric
    // crescent. Use the same current atlas as the return flight.
    vec2 globe=vec2(dot(d,normalize(vec3(-north.z,0.,north.x))),
                    dot(d,normalize(cross(north,vec3(north.z,0.,-north.x)))))/.607;
    vec2 uv=globe*vec2(.261,.484)+vec2(.031+tick,.24*depth);
    vec3 shelf=texture2D(flow,uv).rgb;
    vec3 curl=texture2D(flow,uv*2.82+.17*shelf.rg+tick).rgb;
    float coast=shelf.r*.58+curl.g*.42;
    float foam=band(coast-.52,82.);
    float sunward=sat(dot(vec3(globe,depth),normalize(vec3(-.88,-.4,-.28))));
    float lightEdge=pow(sunward,4.);
    vec3 ocean=mix(vec3(.009,.026,.054),vec3(.052,.153,.179),smoothstep(.33,.56,coast));
    vec3 continent=mix(ocean,vec3(.075,.127,.146),smoothstep(.52,.59,coast));
    vec3 vapour=vec3(.267,.348,.419)*smoothstep(.523,.74,curl.g*.57+bands.r*.43);
    planet+=(continent+vapour+vec3(.08,.143,.16)*foam)*(.22+2.8*lightEdge);
    planet+=vec3(.053,.199,.318)*pow(1.-depth,3.)*(.29+sunward);
    planet+=vec3(.85,.394,.136)*pow(sunward,13.)*(.54+.83*silk);
    vec3 color=mix(sky,planet,inside);
    color+=vec3(.189,.55,.831)*band(disc,307.)*(.45+.68*lightEdge);
    color+=vec3(.95,.37,.097)*band(disc,85.)*lightEdge;
    // Strands of high-altitude ice pick up rose light in the west and
    // are silhouetted against the blue-green night on the far horizon.
    float fray=band(billow-.473,23.)*smoothstep(.108,.294,h)*(1.-inside);
    float cloudline=ink(vec2(.414*d.x+.287*d.z-tick,.614*d.y)+.077*curls.x);
    color+=fray*mix(vec3(.023,.028,.038),vec3(.171,.044,.024),gloam)*(.36+cloudline);
    float halo=band(h-.156-.08*cloudline,15.34);
    color+=halo*band(disc,16.8)*apricot*streak*.061;
    color+=apricot*band(disc,79.)*exp(-7.64*range)*.652;
    color=mix(horizon(d),color,smoothstep(-.028,.153,h));
    // The bright opening is a narrow crescent, never a second solar disc.
    float heat=h-.104-.211*westward*westward;
    float drift=smoothstep(.013,.136,h+.032*(billow-.48));
    vec3 lip=mix(horizon(d),vec3(.387,.17,.161),.475*gloam);
    color=mix(lip,color,drift);
    float sliver=band(h-.092-.069*detail,32.)*gloam;
    color+=apricot*sliver*(.117+.231*streak);
    color+=apricot*exp(-westward*10.971)*band(heat,32.)*.671;
    float wisp=band(h-.061-.024*(veil.r+detail),112.);
    color+=vec3(.257,.142,.117)*wisp*exp(-westward*4.87)*(.365+.941*veil.g);
    color+=vec3(1.,.389,.121)*exp(-westward*19.612)*band(heat,146.)*1.838;
    gl_FragColor=vec4(color,1.);
`+finish

const saltVertex=`
  attribute vec3 strata;
  varying vec3 point,normalWS;
  varying vec3 layer;
  void main(){
    point=position;normalWS=normal;layer=strata;
    gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
  }`
const saltFragment=shared+`
  uniform sampler2D saltMap;
  varying vec3 point,normalWS;
  varying vec3 layer;
  void main(){
    vec3 toRock=point-cameraPosition;
    float dist=length(toRock);
    vec3 d=toRock/dist;
    vec2 p=point.xz;
    vec3 fold=texture2D(flow,p*.017).rgb;
    vec2 w=vec2(.934*p.x+.359*p.y,-.359*p.x+.934*p.y);
    vec2 bank=texture2D(flow,w*vec2(.064,.176)+.181*fold.r).rg;
    vec2 uv=(w+vec2(-.426,.173)*point.y)*vec2(.134,.293)+vec2(.133,.23)*(fold.g+bank.r);
    vec4 salt=texture2D(flow,uv);
    float cracks=smoothstep(.47,.741,salt.r);
    vec3 N=normalize(normalWS);
    if(N.y<0.)N=-N;
    N=normalize(N+vec3(.523*(salt.r-.51),0.,salt.g-.48)*.248);
    float flank=sat(.411+1.27*dot(N,west));
    float peak=layer.x;
    float glaze=layer.y;
    float ice=.157*(fold.g-.46)+.126*(bank.x-.5)+.064*(salt.r-.49);
    float plateau=.053*band(peak-.476,56.)+.068*band(peak-.615,49.);
    float lee=1.-smoothstep(.461,.879,N.y+ice);
    float slope=.037+.656*flank+.189*smoothstep(.754,.931,N.y);
    vec3 rock=mix(vec3(.034,.051,.096),vec3(.134,.119,.167),flank);
    vec3 snow=mix(vec3(.047,.059,.091),vec3(.693,.632,.599),sat(slope+ice+plateau));
    vec3 color=mix(snow,rock,sat(lee*.83+.076*cracks));
    color+=vec3(.326,.314,.324)*(.11*glaze+.56*ice);
    float rim=pow(1.-sat(abs(dot(N,d))),4.);
    color+=vec3(.064,.077,.106)*rim;
    color+=apricot*exp(-4.31*length(d-west))*(.073+.392*flank);
    // Strands of salt blow off the ridges and pool in the hollows.
    vec2 dust=texture2D(flow,w*vec2(.033,.079)+vec2(-time*.017,.031*fold.x)).rg;
    float trail=smoothstep(.47,.672,.57*dust.r+.43*dust.g)*(.081+.241*rim);
    color=mix(color,vec3(.659,.589,.571),trail);
    // Rough salt is exposed where the wind shears down a steeper face.
    vec2 rockUV=vec2(.571*w.x+.113*w.y,.229*w.y-.413*point.y);
    float frost=smoothstep(.342,.749,.417*fold.g+.583*salt.g);
    float exposed=smoothstep(.123,.548,1.-N.y+.164*fold.g);
    vec3 wind=texture2D(flow,rockUV+vec2(.138,.114)*bank.g).rgb;
    float grit=.43*wind.g+.46*wind.r+.11*wind.b;
    float ripple=1.-smoothstep(.0,.081,abs(grit-.521));
    color*=1.-.426*exposed*(1.-frost);
    color+=vec3(.7,.72,.78)*(.064*frost*rim+.174*(grit-.52)*exposed);
    color+=vec3(.022,.023,.028)*ripple*exposed;
    float outside=max(abs(p.x),abs(p.y))-24.;
    // Blue-grey damp salt fades into bright dry salt a short way inland.
    if(outside<7.){
      vec3 shoal=texture2D(saltMap,p*.046).rgb;
      vec3 crust=texture2D(saltMap,p*.163).rgb;
      float grain=crust.b-.5;
      float phase=.48*p.y+.135*p.x-.46*(shoal.b-.5)+.042*grain+.18*sin(.486*p.x-.332*p.y);
      float bed=sin(31.*phase)*smoothstep(.18,.76,shoal.b)*(1.-smoothstep(.011,.09,fwidth(phase)));
      float sunward=smoothstep(.14,.8,shoal.r*.7+crust.g*.38-.124*grain);
      vec3 pan=mix(vec3(.347,.406,.529),vec3(.717,.683,.681),sunward);
      pan*=.717+.258*grain+.024*bed+.081*(grit-.51);
      color=mix(pan,color,smoothstep(.936,5.93,outside+.834*(shoal.r-.51)));
    }
    float haze=smoothstep(24.,134.,dist);
    color=mix(max(color,vec3(.012,.016,.022)),horizon(d),.973*haze);
    gl_FragColor=vec4(color,1.);
`+finish

// Thin veils of spindrift follow three actual ridgelines. Set their bases
// under the surface so the depth buffer carves the lee sides away. Each
// layer shares one material, with no billboards facing the camera.
function spindrift(g,count,rows){
  const terrain=g.attributes.position
  const points=[],index=[],fade=[]
  for(const fraction of [.177,.301,.465]){
    const first=points.length/3,row=Math.round(fraction*rows)
    for(let i=0;i<count;i+=2){
      const j=row*count+i
      const x=terrain.getX(j),z=terrain.getZ(j),y=terrain.getY(j)
      const h=1.86+fraction*5.3+.672*sin(x*.419-z*.139)
      points.push(x,y-1.24,z,x+1.2,y+h,z+.13)
      fade.push(-1.24/h,1)
      const a=first+i,b=first+(i+2)%count
      index.push(a,a+1,b,b,a+1,b+1)
    }
  }
  const mist=new T.BufferGeometry()
  mist.setAttribute('position',new T.Float32BufferAttribute(points,3))
  mist.setAttribute('lift',new T.Float32BufferAttribute(fade,1))
  mist.setIndex(index)
  return mist
}

const windVertex=`
  attribute float lift;
  varying vec4 draft;
  void main(){
    draft=vec4(position,lift);
    gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
  }`
const windFragment=shared+`
  varying vec4 draft;
  void main(){
    vec3 toBank=draft.xyz-cameraPosition;
    float dist=length(toBank);
    vec3 ray=toBank/dist;
    float line=draft.x*.953-draft.z*.215;
    // Low dust streams faster than the larger clouds above it.
    vec2 uv=vec2((line-time*2.31)*.036,draft.y*.139-.006*line);
    vec3 wind=texture2D(flow,uv).rgb;
    vec2 dust=texture2D(flow,uv*vec2(2.2,3.9)-vec2(.063*time,.133*wind.r)).rg;
    float crest=smoothstep(.295,.71,.52*wind.r+.28*wind.g+.2*dust.x);
    float height=.431*crest+.257*wind.b+.351*dust.y;
    float alpha=1.-smoothstep(-.06,.481+.511*height,draft.w);
    float veil=alpha*crest*smoothstep(-.246,.01,draft.w)*smoothstep(3.,14.,dist);
    vec3 frost=mix(vec3(.596,.61,.74),vec3(.98,.713,.59),exp(-3.*distance(ray,west)));
    gl_FragColor=vec4(frost,.463*veil*(1.-abs(ray.y)));
`+finish

export function strandSky(scene,lite){
  const root=new T.Group()
  root.name="Astra's World"
  root.userData.levelOnSlope=true
  root.visible=false
  const noise=silt()
  const map=scene.getObjectByName('The eclipsed meridian')?.material?.map||previewTexture(noise)
  const time={value:0},saltMap={value:map}
  function layer(name,geometry,vertexShader,fragmentShader,background){
    const material=new T.ShaderMaterial({
      uniforms:{flow:{value:map},time,saltMap},defines:lite?{LOW_SKY:1}:{},vertexShader,fragmentShader,
      side:background?T.BackSide:T.DoubleSide,depthWrite:!background
    })
    material.map=map
    const mesh=new T.Mesh(geometry,material)
    mesh.name=name;mesh.frustumCulled=false
    mesh.renderOrder=background?40:29
    root.add(mesh)
    return mesh
  }
  layer('The pale limb',new T.SphereGeometry(1,24,16),skyVertex,skyFragment,true)
  const {ground,drift}=landscape(lite,noise)
  const procession=strandPilgrims(root,ground,time)
  layer('The terraced strand',ground,saltVertex,saltFragment,false)
  if(drift){
    const spray=layer('Spindrift',drift,windVertex,windFragment,false)
    spray.renderOrder=-3
    spray.material.transparent=true; spray.material.depthWrite=false
    spray.material.forceSinglePass=true
  }
  scene.add(root)
  let linked=false
  return (t,d,zone)=>{
    root.visible=zone===3
    if(!root.visible)return
    time.value=t
    procession(d)
    if(!linked){
      const floor=scene.getObjectByName('Mother of pearl')
      if(floor?.geometry?.attributes?.shore&&floor.geometry.parameters?.widthSegments){
        root.add(apron(floor,noise))
        saltMap.value=floor.material.saltMap||map
      }
      linked=true
    }
  }
}

export {skyVertex,skyFragment}
