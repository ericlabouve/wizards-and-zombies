import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {fieldstone} from './sceneryGeometry.js'
import {meadowRandom,meadowScenery} from './meadowScenery.js'
import {meadowTexture} from './meadowGround.js'
import stone from './Art/abbey-floor.jpg'
import stoneNormal from './Art/abbey-floor-normal.jpg'
import rock from './Art/forest-schist.jpg'
import rockNormal from './Art/forest-schist-normal.jpg'
import grass from './Art/meadow-turf.jpg'
import panorama from './Art/meadow-horizon.jpg'

const {sin,cos,PI}=Math,tau=2*PI,{smoothstep:ease}=T.MathUtils
const v=(x,y,z)=>new T.Vector3(x,y,z)
function place(root,obj,x=0,y=0,z=0){
  root.add(obj)
  obj.position.set(x,y,z)
  return obj
}
function release(root){
  const resources=new Set()
  root.removeFromParent()
  root.traverse(o=>{
    if(o.isInstancedMesh)resources.add(o)
    if(o.geometry)resources.add(o.geometry)
    if(o.shadow)resources.add(o.shadow)
    const mat=o.material
    if(!mat)return
    resources.add(mat)
    if(mat.map)resources.add(mat.map)
    if(mat.normalMap)resources.add(mat.normalMap)
    if(mat.uniforms)for(const u of Object.values(mat.uniforms))if(u.value?.isTexture)resources.add(u.value)
  })
  for(const item of resources)item.dispose()
  root.clear()
}

// A single softened point per mote. Multiplying by the backing store height
// keeps the sparks at the same apparent size at all resolution settings.
function motes(root,count,size,color,opacity=1,plume=false){
  const xyz=new Float32Array(count*3),geometry=new T.BufferGeometry()
  const positions=new T.BufferAttribute(xyz,3).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('position',positions)
  const fade=new T.BufferAttribute(new Float32Array(count).fill(1),1).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('fade',fade)
  const material=new T.ShaderMaterial({
    uniforms:{tint:{value:new T.Color(color)},radius:{value:1},alpha:{value:opacity}},
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute float fade;
      varying float life;
      uniform float radius;
      varying float seed;
      void main(){
        vec4 local=modelViewMatrix*vec4(position,1.);
        life=fade;seed=fract(float(gl_VertexID)*.61803399);
        gl_PointSize=clamp(radius*(.42+.58*seed)*projectionMatrix[1][1]/max(.01,-local.z),1.,240.);
        gl_Position=projectionMatrix*local;
      }`,
    fragmentShader:`
      varying float seed;
      varying float life;
      uniform vec3 tint;
      uniform float alpha;
      void main(){
        vec2 p=gl_PointCoord*2.-1.;
        float r=dot(p,p);
        float halo=max(0.,1.-r);
        float a=${plume?'.73*halo*halo*halo':'.43*halo*halo*halo+.88*exp(-r*42.)'};
        gl_FragColor=vec4(tint,alpha*life*a*(.51+.49*seed));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const points=place(root,new T.Points(geometry,material)),size2=new T.Vector2()
  points.frustumCulled=false
  points.onBeforeRender=renderer=>{
    material.uniforms.radius.value=size*renderer.getDrawingBufferSize(size2).y*.5
  }
  return {points,positions,fade,uniforms:material.uniforms}
}

function horizon(root,night){
  const map=meadowTexture(panorama)
  const sky=place(root,new T.Mesh(new T.SphereGeometry(1,40,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{sky:{value:map},frost:{value:night?1:0}},
    vertexShader:`
      varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*ray,1.)).xyww;
      }`,
    fragmentShader:`
      varying vec3 ray;
      uniform float frost;
      uniform sampler2D sky;
      void main(){
        vec3 d=normalize(ray);
        float altitude=clamp(d.y,0.,1.);
        vec2 uv=vec2(atan(d.z,d.x)*.159155+.19,clamp(.435+.87*d.y,.02,.997));
        vec3 panorama=texture2D(sky,uv).rgb;
        float cloud=dot(panorama,vec3(.25,.55,.2));
        float haze=1.-smoothstep(.04,.57,altitude);
        float dist=length(d-normalize(vec3(-.46,.31,-1.)));
        vec3 twilight=mix(vec3(.073,.149,.346),vec3(.99,.51,.21),haze);
        vec3 blue=mix(vec3(.012,.018,.119),vec3(.34,.25,.59),haze);
        vec3 c=mix(twilight,blue,frost)*(.42+cloud);
        c=mix(panorama*mix(vec3(1.,.78,.48),vec3(.34,.32,.59),frost),c,smoothstep(-.08,.1,d.y));
        vec3 sun=mix(vec3(1.,.57,.23),vec3(.63,.55,1.),frost);
        c+=sun*(1.2*exp(-dist*5.)+3.5*exp(-dist*21.)+4.*(1.-smoothstep(.041,.045,dist)));
        c=mix(c,mix(vec3(.65,.38,.26),vec3(.22,.21,.4),frost),1.-smoothstep(-.32,-.09,d.y));
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })))
  sky.frustumCulled=false;sky.renderOrder=8
}

// A brass armillary diagram set flush into real flagstones. Its three
// engraved motifs foreshadow the comets, glass petals and eclipsed sun.
function court(root,night){
  const map=meadowTexture(night?rock:stone),normalMap=meadowTexture(night?rockNormal:stoneNormal,false)
  map.repeat.setScalar(night?6:2.9);normalMap.repeat.copy(map.repeat)
  const paving=new T.MeshStandardMaterial({
    map,normalMap,roughness:.78,normalScale:new T.Vector2(.63,.63),
    color:night?0xcee0ff:0xffefdb
  })
  const lawn=night?null:meadowTexture(grass)
  if(lawn)lawn.repeat.setScalar(5.7)
  paving.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 pavingAt;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\npavingAt=position.xy;')
    if(lawn)shader.uniforms.lawn={value:lawn}
    shader.fragmentShader=`
      varying vec2 pavingAt;
      uniform sampler2D lawn;
      float etch(float d,float width){
        float a=max(.0001,fwidth(d)*.65);
        return 1.-smoothstep(width-a,width+a,abs(d));
      }
    `+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      vec2 p=pavingAt;
      float angle=atan(p.y,p.x+.00001);
      float r=length(p);
      ${night?`
      float ash=smoothstep(7.,13.,r+1.5*sin(p.x*1.9)+2.*diffuseColor.r);
      diffuseColor.rgb=mix(diffuseColor.rgb*.67,vec3(.31,.4,.53),ash*.68);
      `:`
      vec3 green=texture2D(lawn,p*.17).rgb;
      float garden=smoothstep(4.93,5.14,r+green.g*.46)*smoothstep(1.05,1.29,min(abs(p.x),abs(p.y)));
      diffuseColor.rgb=mix(diffuseColor.rgb*1.35,green,garden);
      `}
      float seam=etch(r-4.88,.052)+etch(r-4.71,.017)+etch(r-3.96,.024)+etch(r-3.86,.011);
      float fan=etch(cos(angle*12.)*r*.08,.019)*smoothstep(3.92,4.,r)*(1.-smoothstep(4.7,4.74,r));
      float petals=etch(r-(2.52+.86*cos(angle*8.)),.016)+etch(r-2.93+.54*cos(angle*8.),.018);
      float lines=clamp(seam+fan+petals*.65+etch(r-1.55,.024)+etch(r-1.43,.013),0.,1.);
      vec3 inlay=${night?'vec3(.29,.46,.67)':'vec3(.83,.51,.155)'};
      diffuseColor.rgb=mix(diffuseColor.rgb,inlay,lines*.81);
      totalEmissiveRadiance+=inlay*lines*.18;
    `)
  }
  paving.customProgramCacheKey=()=>night?'frost-circle':'lawn-circle'
  const floor=place(root,new T.Mesh(new T.PlaneGeometry(34,34),paving),0,-.008,0)
  floor.rotation.x=-PI/2;floor.receiveShadow=true
  return lawn
}

function campus(root,random){
  // Track the amber glass separately from the unlit iron cages.
  const lamps=[]
  const set=meadowScenery(root),{local,part,beam}=set
  const limestone=0xf9d397,sandstone=0xd3a375,bronze=0xeab15c,slate=0x36556b
  function column(x,z,h){
    part('stone',sandstone,x,h*.47,z,.52,h*.94,.52)
    for(const sign of [-1,1])part('iron',0xcda770,x+.23*sign,h*.5,z+.26,.17,h-.52,.17)
    for(const [y,w,size] of [[.17,.9,.34],[.41,.76,.14],[h-.2,.66,.18],[h-.055,.84,.14]])
      part('stone',limestone,x,y,z,w,size,w)
    for(const level of [.55,h-.36])part('band',bronze,x,level,z,.64,.055,.65)
  }
  function lantern(x,y,z){
    part('cap',bronze,x,y+.32,z,.44,.24,.44)
    part('iron',0x40322b,x,y-.24,z,.37,.09,.37)
    part('flame',0xffe3a0,x,y,z,.3,.49,.3)
    part('ring',bronze,x,y+.085,z,.36,.36,.36,PI/2)
    part('ring',bronze,x,y-.09,z,.36,.36,.36,PI/2)
    for(const side of [-1,1])part('iron',0x44272a,x+.135*side,y,z,.022,.48,.022)
  }
  function cloister(){
    const pitch=3.75,h=3.16
    for(let i=-3;i<3;i++){
      const x=i*pitch,mid=x+pitch*.5
      column(x,0,h)
      for(let j=0;j<13;j++)part('arch',j===6?limestone:sandstone,mid,h,-.33,1,j===6?1.07:1,j===6?1.16:1,0,0,j*PI/13)
      part('stone',sandstone,mid,5.29,0,pitch,.37,.82)
      part('stone',limestone,mid,5.56,0,pitch,.18,1.02)
      part('band',bronze,mid,5.49,.44,pitch,.052,.072)
      for(let j=0;j<8;j++){
        const u=x+j*pitch/8
        part('stone',limestone,u,5.11,.44,.22,.28,.19)
        if(random()<.72){
          const rise=.46+random()*1.4
          part('ivy',0xe3d583,u,5.55-.47*rise,.63,.74,rise,.48,0,random()*.26-.13,.06)
        }
      }
      part('iron',bronze,x,2.28,.5,.052,.82,.052)
      lantern(x,2.57,.57)
      // Frames of the observatory windows repeat in the spandrels.
      part('ring',bronze,x,4.73,.17,.53,.53,.52)
      part('band',bronze,x,4.73,.19,.07,.92,.06,0,0,.46)
      part('band',bronze,x,4.73,.18,.07,.85,.06,0,0,-.46)
      // Deep stacks of vellum volumes beneath the side arches.
      if(Math.abs(mid)>5.5){
        part('timber',0x78534d,mid,1.75,-1.72,3.34,3.5,.45)
        for(let j=0;j<6;j++){
          const bottom=.25+.49*j
          part('timber',0x976145,mid,bottom,-1.44,3.4,.072,.37)
          for(let k=0;k<20;k++){
            const bookHeight=.21+.22*random()
            part('band',[0x484768,0x73533b,0x983643,0x977432,0x305557][(random()*5)|0],
              mid-1.52+.16*k,bottom+.5*bookHeight+.034,-1.36,.15,bookHeight,.18)
          }
        }
      }
    }
    column(3*pitch,0,h)
    part('stone',limestone,0,.06,0,23,.12,1.45)
  }
  local(0,-10.3,0,cloister)
  for(let i=-3;i<3;i++)lamps.push([i*3.75,2.57,-9.73])
  for(const side of [-1,1])local(side*11.25,.94,-side*PI/2,cloister)
  // Faceted observatory towers with an open clockwork crown.
  function tower(x,z,h,w){
    local(x,z,0,()=>{
      part('stone',sandstone,0,h/2,0,w,h,w)
      for(const f of [.26,.57,.91,1]){
        part('stone',limestone,0,h*f,0,w+.43,.35,w+.43)
        part('band',bronze,0,h*f-.24,0,w+.31,.095,w+.31)
      }
      for(let wall=0;wall<4;wall++)local(0,0,wall*PI/2,()=>{
        for(let k=-1;k<=1;k++)for(const f of [.41,.735]){
          const y=h*f,u=k*w*.245,d=w*.52
          part('band',0x322e34,u,y,d,.155*w,.2*h,.18)
          part('flame',0xffaf53,u,y,d+.08,.098*w,.166*h,.18)
          for(const sign of [-1,1]){
            part('band',bronze,u+sign*w*.08,y,d+.11,.036,.20*h,.071)
            part('stone',limestone,u,y+sign*h*.10,d+.071,.19*w,.16,.32)
          }
          part('ring',bronze,u,y+.063*h,d+.17,.125*w,.125*w,.4)
          part('timber',0x573821,u,y,d+.15,.07,.186*h,.056)
          for(let i=-1;i<=1;i++)part('band',bronze,u,y+i*h*.037,d+.147,.14*w,.049,.06)
        }
        for(const side of [-1,1])part('stone',limestone,w*.48*side,h*.5,w*.46,.53,h,.67)
      })
      const tip=h+w*1.63
    for(let i=0;i<6;i++){
      const a=i*tau/6
      beam('iron',0xb77828,[.83*w*sin(a),h,.83*w*cos(a)],[0,tip-.3,0],.09)
    }
      part('cap',slate,0,h+w*.76,0,w*1.66,w*1.56,w*1.66)
      for(const sign of [-1,1])for(const end of [-1,1]){
        const u=sign*w*.48,d=end*w*.48
        part('iron',sandstone,u,h+.49,d,w*.24,1.2,w*.24)
        part('cap',slate,u,h+1.04+w*.26,d,w*.31,w*.59,w*.31)
        part('flame',bronze,u,h+1.1+w*.57,d,.14,.14,.14)
      }
      part('iron',bronze,0,tip,0,.12,2.6,.12)
      for(let i=0;i<3;i++)part('ring',bronze,0,tip+.15,0,1.8,1.8,1,.4*i,.86*i,i)
      part('flame',0xffd281,0,tip+.15,0,.64,.64,.64)
    })
  }
  tower(4.5,-16,12,4.9);tower(14,-20,8,4);tower(-15,-22,9,5.2)
  for(let i=0;i<9;i++)if(i!==3)tower(-35+9*i,-36-random()*7,5+random()*10,3+random()*4)
  // A pair of reading benches beside wildflowers and two spreading oaks.
  for(const side of [-1,1]){
    for(let i=-3;i<3;i++)lamps.push([side*10.68,2.57,.94+side*i*3.75])
    for(const [x,z,height,species] of [[9.3,-5.1,9,0],[8.9,6.3,7,1],[15,-14,12,1],[5.8,-13.5,8,0]]){
      if(side>0 && x===5.8)continue
      const yaw=random()*tau
      for(const partName of ['woodlandTrunk','woodlandCrown'])
        part(partName+species,partName==='woodlandCrown'?0xffc574:0xffdab4,x*side,0,z,height*.86,height,height*.86,0,yaw)
    }
    local(side*5.8,-7.4,-side*.47,()=>{
      for(const sign of [-1,1])part('stone',limestone,.94*sign,.26,0,.31,.52,.68)
      part('stone',sandstone,0,.56,0,2.85,.18,.8)
      part('band',bronze,0,.56,.41,2.83,.05,.04)
      for(let i=0;i<4;i++)part('band',[0x863735,bronze,slate,0x423245][i],.74,.69+i*.08,.11,.52,.08,.38,0,i*.21)
      lantern(-1,.94,0)
      lamps.push([side*5.8-cos(.47),.94,-7.4-side*sin(.47)])
    })
    for(let i=0;i<120;i++){
      const x=side*(1.7+random()*8.9),z=-8.04-random()*1.72
      const scale=.47+random()*.83
      part(i%3?'oak':'hawthorn',0xead187,x,.28*scale,z,1.38*scale,scale,1,0,random()*PI)
    }
    for(let i=0;i<180;i++){
      const x=(i<80?1.45+random()*8.2:8.6+random()*1.88)*side,z=i<80?-6.52-random()*1.65:random()*13-6.5
      const y=.19+random()*.41
      beam('iron',0x608043,[x,0,z],[x+.068,y,z],.015)
      part('flame',[0xffd26b,0xffceb2,0xffaca1][i%3],x+.068,y,z,.062,.089,.062)
    }
  }
  set.submit()
  const glass=motes(root,lamps.length,1.48,0xff901a,.53)
  lamps.forEach((p,i)=>glass.positions.setXYZ(i,p[0]*.976,p[1],p[2]*.976))
  return set.timer
}

// Long columnar fractures left by the same avalanche as the flying course.
function cliff(root,random){
  const schist=new T.MeshStandardMaterial({
    map:meadowTexture(rock),normalMap:meadowTexture(rockNormal,false),
    normalScale:new T.Vector2(.79,.79),roughness:.89
  })
  schist.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 cliffAt;\n'+shader.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
      cliffAt=(instanceMatrix*vec4(position,1.)).xyz;
      vMapUv=uv*vec2(max(.38,length(instanceMatrix[0].xyz)*.54),max(.38,length(instanceMatrix[1].xyz)*.63));
      vNormalMapUv=vMapUv;`)
    shader.fragmentShader='varying vec3 cliffAt;\n'+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      float layer=sin(cliffAt.y*6.72+cliffAt.x*.98+sin(cliffAt.x*1.29)+cliffAt.z*.47);
      float cracks=abs(layer*.42+diffuseColor.r-.48);
      diffuseColor.rgb*=.63+.61*smoothstep(.01,.16,cracks);
      vec3 facet=normalize(cross(dFdx(cliffAt),dFdy(cliffAt)));
      float snow=smoothstep(.47,.96,facet.y+.28*diffuseColor.g+.009*cliffAt.y);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.52,.64,.83),snow*.9);
      float streak=sin(cliffAt.x*.83+cliffAt.z*.51+cliffAt.y*.33);
      float high=smoothstep(.62,3.1,cliffAt.y)*(.71+.29*streak);
      totalEmissiveRadiance+=vec3(.038,.059,.11)*high*(.42+.58*max(0.,facet.y));
    `)
  }
  const list=[],dummy=new T.Object3D()
  function add(x,y,z,w,h,d,rx,ry,rz,tint){
    dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(rx,ry,rz);dummy.updateMatrix()
    list.push([dummy.matrix.clone(),new T.Color(tint)])
  }
  for(let i=0;i<84;i++){
    const a=tau*i/84,r=29+12*random(),h=6+16*random()+5*sin(10*a)
    add(r*sin(a),h*.18,r*cos(a),9,h*1.63,11,.06*random(),a,.38*random(),0x6574ab)
  }
  for(let i=-9;i<=9;i++){
    const x=1.6*i,h=5.1+cos(.53*x)*1.26+3.8*random(),z=-10.3-random()
    add(x,h*.29,z,2.5+random()*2.2,h*1.43,3.6,0,random()*.48,.13+.13*random(),i%2?0x9387b1:0x8b92c4)
    if(i%4!==1)add(x,h*.11,z+1.6,2.45,h*(.52+.54*random()),2.65,.16*random(),random(),.47*sin(i*2),0xb6b0c6)
  }
  for(const sign of [-1,1])for(let i=0;i<14;i++){
    const z=1.27*i-8,h=1.5+random()*3
    add(sign*(10.8+random()),h*.28,z,3,h,2.91,.26,random(),sign*.06,0xa1b2c8)
  }
  for(let i=0;i<250;i++){
    const outside=i<160
    const x=outside?(random()-.5)*20:(9+random())*(i%2?1:-1),z=outside?-6.7-random()*1.7:(random()-.5)*15
    const w=.17+random()**2*1.2
    add(x,.17*w,z,w*1.47,w,w,.17,random()*tau,.27,0xb4accc)
  }
  // The high duel camera can see beyond the crest on wide screens. Carry
  // the escarpment down past the edge of the playable shelf in both corners.
  const ridge=meadowRandom(27131)
  for(const side of [-1,1])for(let row=0;row<2;row++)for(let i=0;i<9;i++){
    const x=side*(14.1+5.4*row+ridge()),z=i*2.92-13.3+ridge()
    const h=3.5+ridge()*2.3
    add(x,.06*h-.55*row,z,6.8,h,6.4,.28*ridge(),ridge()*.83,side*.22,
      i%3===0?0x7e8bb1:0x8183a6)
  }
  const rocks=place(root,new T.InstancedMesh(fieldstone(1.63),schist,list.length))
  rocks.castShadow=true;rocks.receiveShadow=true
  list.forEach(([m,c],i)=>{rocks.setMatrixAt(i,m);rocks.setColorAt(i,c)})
  // The mountain's aether veins are exposed at the foot of the cliff.
  const ice=place(root,new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshStandardMaterial({
    roughness:.24,metalness:.13,flatShading:true,emissive:0x355894,emissiveIntensity:.42
  }),66))
  const aura=motes(root,11,3.55,0x538fff,.67)
  for(let i=0;i<11;i++){
    const side=i%2?1:-1,x=side*(i<7?3.8+random()*4.3:9.25),z=i<7?-7.26:random()*11-5
    aura.positions.setXYZ(i,x,.92,z+.51)
    for(let j=0;j<6;j++){
      const height=.48+random()**2*1.52
      dummy.position.set(x+.31*cos(j*2.6),.23,z+.31*sin(j*2.6))
      dummy.rotation.set(random()*.41,random()*PI,.67*cos(j*2.6))
      dummy.scale.set(.19,height,.16)
      dummy.updateMatrix()
      ice.setMatrixAt(i*6+j,dummy.matrix)
      ice.setColorAt(i*6+j,new T.Color([0x4e83bb,0xa0afff,0x75e0ff][j%3]))
    }
  }
}

export function createCollegeArt(scene,rocky=false){
  const root=place(scene,new T.Group()),random=meadowRandom(74692)
  root.name=rocky?'The frost shelf':'The astronomers’ quadrangle'
  const savedFog=scene.fog,savedSky=scene.background
  const background=new T.Color(rocky?0x676294:0xffc293)
  const fog=new T.FogExp2(rocky?0x8071a3:0xe6a268,rocky?.031:.025)
  function show(){
    root.visible=true;scene.background=background;scene.fog=fog
  }
  show()
  horizon(root,rocky)
  const lawn=court(root,rocky),timer=rocky?cliff(root,random):campus(root,random)
  const key=place(root,new T.DirectionalLight(rocky?0xffc9a2:0xffd09a,rocky?2.52:3.5),-14,15,-6)
  key.castShadow=true;key.shadow.mapSize.set(1024,1024)
  Object.assign(key.shadow.camera,{near:.45,far:57,left:-14,right:14,top:14,bottom:-14})
  key.shadow.camera.updateProjectionMatrix();key.shadow.bias=-.00031;key.shadow.normalBias=.022
  place(root,new T.DirectionalLight(rocky?0x989fff:0xffe1cf,1.23),7,9,8)
  place(root,new T.HemisphereLight(rocky?0xc9dfff:0xffefdd,rocky?0x6b6192:0x9f8a66,1.43))
  const dust=motes(root,rocky?470:270,rocky?.087:.11,rocky?0xcbe5ff:0xffd18b,rocky?.59:1.)
  const seeds=Float32Array.from({length:dust.positions.count*3},random)
  function update(time){
    if(timer)timer.value=time
    for(let i=0;i<dust.positions.count;i++){
      const a=seeds[3*i],b=seeds[3*i+1],c=seeds[3*i+2]
      const t=time*(.48+c)+29*b
      const y=rocky?12-(12*b+time*(.39+.54*c))%12:4*b+.46*sin(t)
      dust.positions.setXYZ(i,(a-.5)*23+.74*sin(t*.65),y,15*c-10+.38*cos(t))
    }
    dust.positions.needsUpdate=true
  }
  update(0)
  return {root,show,update,dispose(){
    if(scene.background===background)scene.background=savedSky
    if(scene.fog===fog)scene.fog=savedFog
    lawn?.dispose();release(root)
  }}
}

// Combine the small inlays by finish so a three-pipe party still needs
// only a handful of draws per prop. All dimensions are in metres.
function casting(root){
  const groups=new Map()
  function add(material,shape,x=0,y=0,z=0,rx=0,ry=0,rz=0){
    const geo=shape.index?shape.toNonIndexed():shape
    if(geo!==shape)shape.dispose()
    geo.rotateX(rx);geo.rotateY(ry);geo.rotateZ(rz);geo.translate(x,y,z)
    if(!groups.has(material))groups.set(material,[])
    groups.get(material).push(geo)
  }
  function finish(){
    for(const [mat,parts] of groups){
      const mesh=place(root,new T.Mesh(mergeGeometries(parts),mat))
      mesh.castShadow=!mat.transparent
      for(const part of parts)part.dispose()
    }
    groups.clear()
  }
  return {add,finish}
}

export function createPipe(){
  const root=new T.Group(),{add,finish}=casting(root)
  root.name='The old starwood pipe'
  const briar=new T.MeshStandardMaterial({color:0x833c24,roughness:.33})
  const gilt=new T.MeshStandardMaterial({color:0xffbd54,roughness:.32,metalness:.48,emissive:0x4d2506})
  const enamel=new T.MeshStandardMaterial({color:0x14233c,roughness:.24,metalness:.21})
  const light=new T.MeshBasicMaterial({color:0xfa9e34,toneMapped:false})
  const stem=new T.CatmullRomCurve3([v(0,0,0),v(0,-.005,.068),v(0,-.041,.136),v(0,-.091,.24),v(0,-.103,.336)])
  add(enamel,new T.TubeGeometry(stem,32,.012,12))
  for(const t of [.11,.15,.64,.78,.81,.84,.88]){
    const p=stem.getPointAt(t),tangent=stem.getTangentAt(t)
    add(gilt,new T.TorusGeometry(.0126,.00165,6,20),p.x,p.y,p.z,Math.atan2(-tangent.y,tangent.z))
  }
  for(let j=0;j<2;j++){
    const helix=[]
    for(let i=0;i<=50;i++){
      const f=i/50,p=stem.getPointAt(.15+.63*f),a=f*4*tau+PI*j
      helix.push(v(.0119*sin(a),p.y+.0119*cos(a),p.z))
    }
    add(gilt,new T.TubeGeometry(new T.CatmullRomCurve3(helix),64,.0011,5))
  }
  const bowl=(mat,points)=>add(mat,new T.LatheGeometry(points.map(([r,y])=>new T.Vector2(r,y)),32),0,-.08,.35)
  bowl(briar,[[0,-.089],[.023,-.077],[.044,-.055],[.051,-.038],[.048,-.006],[.054,.03],[.058,.046],[.041,.047],[.035,-.004],[0,-.012]])
  bowl(enamel,[[.051,-.04],[.053,-.02],[.05,-.005],[.052,.01]])
  for(const [r,y,w] of [[.022,-.077,.004],[.045,-.054,.0027],[.051,-.039,.003],[.052,.007,.003],[.052,.026,.002],[.058,.045,.004]])
    add(gilt,new T.TorusGeometry(r,w,6,28),0,y-.08,.35,PI/2)
  for(let i=0;i<10;i++){
    const a=i*tau/10,s=sin(a),c=cos(a)
    const gem=new T.OctahedronGeometry(.011)
    gem.scale(.67,1.38,.4)
    add(light,gem,.053*s,-.096,.35+.053*c,0,a)
    const rim=new T.TorusGeometry(.011,.0018,5,4)
    rim.scale(.87,1.72,1)
    add(gilt,rim,.053*s,-.096,.35+.053*c,0,a)
    add(gilt,new T.SphereGeometry(.003,7,5),.054*s,-.045,.35+.054*c)
  }
  add(enamel,new T.CircleGeometry(.0395,32),0,-.043,.35,-PI/2)
  const random=meadowRandom(4231)
  for(let i=0;i<36;i++){
    const a=i*2.399,r=.036*Math.sqrt(random())
    add(light,new T.IcosahedronGeometry(.004+.004*random()),r*cos(a),-.041,.35+r*sin(a))
  }
  finish()
  // The bowl is a timing signal. A high-contrast flame disappears on the
  // exact frame that Aster releases, leaving only wisps of cool smoke.
  const flame=place(root,new T.Group(),0,-.034,.35)
  const fire=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{clock:{value:0}},
    vertexShader:`
      varying vec2 point;
      void main(){
        point=uv;
        vec4 eye=modelViewMatrix*vec4(0.,0.,0.,1.);
        eye.xy+=vec2(position.x,position.y+.144)*length(modelMatrix[0].xyz);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying vec2 point;
      uniform float clock;
      void main(){
        float h=point.y,x=(point.x-.5)*2.,t=clock;
        x+=h*(.12*sin(11.*h-9.*t)+.14*sin(4.*h-6.*t));
        float wave=.08*sin(19.*x+6.*h-7.*t)+.07*sin(37.*x+14.*h-13.*t);
        float edge=.38*pow(1.-h,1.4)+h*wave;
        float fire=(1.-smoothstep(edge-.06,edge+.07,abs(x)))*(1.-smoothstep(.63,.98,h));
        float glow=exp(-5.*x*x-4.*h)*(1.-smoothstep(.8,1.,abs(x)));
        float core=1.-smoothstep(.07,.33,abs(x)+h*.63);
        vec3 col=mix(vec3(1.,.33,.035),vec3(1.,.89,.24),fire);
        col=mix(col,vec3(1.,1.,.93),core);
        gl_FragColor=vec4(col,clamp(fire+glow*.63,0.,1.)*smoothstep(0.,.04,h));
      }`
  })
  place(flame,new T.Mesh(new T.PlaneGeometry(.24,.288),fire))
  const smoke=motes(root,60,.19,0xb5c4eb,.29,true)
  const sparks=motes(root,12,.023,0xff9e35,1.5)
  const direction=v(),rot=new T.Quaternion()
  function update(time,glow=0){
    const heat=T.MathUtils.clamp(glow,0,1)
    light.color.setRGB(.61+heat,.115+.45*heat+.06*sin(time*16),.027+.081*heat)
    root.getWorldQuaternion(rot)
    direction.set(0,1,0).applyQuaternion(rot.invert())
    flame.visible=heat>.12
    fire.uniforms.clock.value=time
    flame.scale.setScalar(.6+.55*heat)
    smoke.uniforms.alpha.value=.029+.13*heat
    sparks.uniforms.alpha.value=heat*1.45
    for(const cloud of [smoke,sparks]){
      const a=cloud.positions,fire=cloud===sparks
      for(let i=0;i<a.count;i++){
        const t=(time*(fire?1.53:.81)+i/a.count)%1
        cloud.fade.setX(i,1-ease(t,.55,1))
        const rise=(fire?.22:.57)*t,r=(fire?.022:.012)+.086*t
        const wave=8.5*t-time*4+i*.17
        a.setXYZ(i,direction.x*rise+r*sin(wave)+.13*t*t,
          -.039+direction.y*rise+.012*sin(i*.5),.35+direction.z*rise+r*cos(wave*.59))
      }
      a.needsUpdate=cloud.fade.needsUpdate=true
    }
  }
  return {root,update,dispose:()=>release(root)}
}

function radiance(color,opacity=1){
  return new T.MeshBasicMaterial({
    color,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,toneMapped:false,opacity
  })
}

function cometCrown(parent){
  const root=place(parent,new T.Group()),{add,finish}=casting(root)
  const flame=radiance(0xff9d21,.88),flare=radiance(0xfffa97,.92)
  const setting=radiance(0xfc7418,.56)
  const coronet=[]
  for(let i=0;i<=96;i++){
    const a=i*tau/96,pow=Math.pow(.5+.5*cos(8*a),2),r=.62+.17*pow
    coronet.push(v(sin(a)*r,-.04+.53*pow,r*cos(a)))
  }
  add(flame,new T.TubeGeometry(new T.CatmullRomCurve3(coronet),128,.021,6,true))
  for(const h of [-.33,-.23])add(flare,new T.TorusGeometry(.61,.017,6,64),0,h,0,PI*.5)
  for(let i=0;i<8;i++){
    const a=i*tau/8
    const points=[v(.61*sin(a),-.225,.61*cos(a)),v(.79*sin(a),.49,.79*cos(a))]
    add(setting,new T.TubeGeometry(new T.CatmullRomCurve3(points),3,.031,6))
    add(flare,new T.OctahedronGeometry(.071),.79*sin(a),.52,.79*cos(a))
  }
  finish()
  const tails=motes(root,7*50,.31,0xff7f1b,1.29)
  const rocks=place(root,new T.InstancedMesh(new T.IcosahedronGeometry(.066,1),flare,7))
  const matrix=new T.Matrix4()
  rocks.frustumCulled=false
  return {root,update(t,p){
    root.rotation.set(.31,t*.97,.13*sin(3*t))
    const r=1.26+.31*sin(PI*p),a=tails.positions
    for(let i=0;i<7;i++)for(let j=0;j<50;j++){
      const q=j/50,angle=i*tau/7+t*2.27-q*1.05
      const radius=r*(1-.37*q*q)+.022*sin(i+j)
      const x=radius*sin(angle),y=.78*sin(2*angle+t*.66)+.032*q*cos(j*.72),z=radius*cos(angle)
      a.setXYZ(i*50+j,x,y,z);tails.fade.setX(i*50+j,(1-q)**2)
      if(j===0)rocks.setMatrixAt(i,matrix.makeTranslation(x,y,z))
    }
    rocks.instanceMatrix.needsUpdate=tails.fade.needsUpdate=a.needsUpdate=true
  }}
}

function glassBloom(parent){
  const root=place(parent,new T.Group())
  // A tapered faceted petal, with a raised keel and folded margins.
  const petal=new T.BufferGeometry()
  petal.setAttribute('position',new T.Float32BufferAttribute([
    0,0,0, -.25,.38,-.05, .25,.38,-.05, 0,.41,.12,
    -.22,.78,-.12, .22,.78,-.12, 0,.76,.07, 0,1.34,-.26
  ],3))
  petal.setIndex([0,2,3,0,3,1,1,3,6,1,6,4,3,2,5,3,5,6,4,6,7,6,5,7])
  petal.computeVertexNormals()
  const crystal=place(root,new T.InstancedMesh(petal,new T.MeshPhysicalMaterial({
    roughness:.13,metalness:.14,transparent:true,opacity:.87,depthWrite:false,side:T.DoubleSide,
    flatShading:true,emissive:0x215c92,emissiveIntensity:.54,clearcoat:.5
  }),36))
  const spines=place(root,new T.InstancedMesh(new T.TubeGeometry(new T.CatmullRomCurve3([
    v(0,0,0),v(0,.41,.127),v(0,.76,.074),v(0,1.34,-.26)
  ]),12,.011,4),radiance(0xbffffd),36))
  const pollen=motes(root,96,.117,0x75efff,1.6)
  const dummy=new T.Object3D(),tint=new T.Color()
  crystal.frustumCulled=spines.frustumCulled=false
  for(let i=0;i<36;i++)crystal.setColorAt(i,tint.setHSL(.47+i/180,.87,.62))
  place(root,new T.Mesh(new T.IcosahedronGeometry(.23,1),radiance(0xd2fdff)))
  return {root,update(t,p){
    root.rotation.set(1.13+.24*cos(2*t),0,t*.52)
    for(let i=0;i<36;i++){
      const tier=Math.floor(i/12),a=(i+tier*.47)*tau/12
      const spread=ease(p,.03+tier*.08,.42+tier*.09)
      dummy.rotation.set(.14+spread*(1.65-.46*tier+.084*cos(t*3+3*a)),a,0,'YXZ')
      dummy.scale.setScalar(1.14-.178*tier)
      dummy.updateMatrix()
      crystal.setMatrixAt(i,dummy.matrix);spines.setMatrixAt(i,dummy.matrix)
    }
    crystal.instanceMatrix.needsUpdate=spines.instanceMatrix.needsUpdate=true
    for(let i=0;i<96;i++){
      const a=i*2.4,r=.05+1.67*((i/96+t*.63)%1)
      pollen.positions.setXYZ(i,r*sin(a),.92*sin(1.56*r)+.31*sin(5*a),r*cos(a))
    }
    pollen.positions.needsUpdate=true
  }}
}

function hollowSun(parent){
  const root=place(parent,new T.Group())
  place(root,new T.Mesh(new T.SphereGeometry(.74,40,24),new T.MeshBasicMaterial({color:0x050215})))
  const disk=place(root,new T.Group())
  for(let j=0;j<6;j++){
    const g=new T.TorusGeometry(.75+.045*j,.015+.003*j,6,72,j<2?tau:PI*1.42)
    const ring=place(disk,new T.Mesh(g,radiance(j<2?0xffd7fa:0xc94bff,1-j*.13)))
    ring.rotation.z=j*1.78
  }
  const flare=motes(root,360,.27,0xde40ff,1.25)
  const shards=place(root,new T.InstancedMesh(new T.OctahedronGeometry(.072),radiance(0xffaa75),32))
  const dummy=new T.Object3D()
  shards.frustumCulled=false
  return {root,update(t,p){
    disk.rotation.z=-t*1.2
    for(let i=0;i<360;i++){
      const u=(i%60)/60,a=(i/60|0)*tau/6+u*1.23+2*t
      const r=.78+u*u*(.92+.15*sin(12*a+3*t))
      flare.positions.setXYZ(i,r*cos(a),r*sin(a),.14*sin(3*a+4*t))
    }
    flare.positions.needsUpdate=true
    for(let i=0;i<32;i++){
      const r=1.22+.53*sin(i*12+t*2),a=i*2.4-t*1.81
      dummy.position.set(r*cos(a),r*sin(a),.42*sin(2*a))
      dummy.scale.set(.39,.86+.97*p,.49)
      dummy.rotation.set(0,0,a-.43)
      dummy.updateMatrix();shards.setMatrixAt(i,dummy.matrix)
    }
    shards.instanceMatrix.needsUpdate=true
  }}
}

export function createInventions(scene){
  const root=place(scene,new T.Group()),vision=place(root,new T.Group(),0,2.4,0)
  const forms=[cometCrown(vision),glassBloom(vision),hollowSun(vision)]
  const smoke=motes(root,155,.39,0xfaca89,.66,true)
  const colors=[0xffb045,0x4de6ff,0xd660ff]
  root.visible=false
  function update(time,index,phase){
    root.visible=!!forms[index]
    if(!root.visible)return
    const p=T.MathUtils.clamp(phase,0,1)
    const appear=ease(p,0,.23),fade=1-ease(p,.83,1)
    const growth=ease(p,.07,.35)*fade
    vision.visible=growth>.001
    vision.scale.setScalar(.001+growth*(1+.025*sin(time*4.1)))
    vision.position.y=1.1+1.3*appear+.086*sin(time*2.65)
    forms.forEach(({root},i)=>root.visible=i===index)
    forms[index].update(time,p)
    smoke.uniforms.tint.value.setHex(colors[index])
    smoke.uniforms.alpha.value=.20*fade*appear
    for(let i=0;i<155;i++){
      const t=(i/155+time*.8)%1,a=t*7.9+i*PI-time*3.7
      const radius=.028+t*t*.44+.051*sin(11*t+4*time)
      smoke.positions.setXYZ(i,radius*sin(a),t*vision.position.y,radius*cos(a))
    }
    smoke.positions.needsUpdate=true
  }
  return {root,update,dispose:()=>release(root)}
}

