import {spellAtLevel} from '../Server/power.mjs'
import {createdArt} from './createdArt.js'
import {firstCreation} from '../Server/creation.mjs'
import * as T from 'three'
import {describe} from '../Server/summons.mjs'

const tau=Math.PI*2
const tints={frost:0x6cffff,flame:0xff803a,storm:0xad94ff,dusk:0xff61bc}
function part(parent,geometry,material,x,y,z,w=1,h=1,d=1){
  const mesh=new T.Mesh(geometry,material)
  mesh.position.set(x,y,z)
  mesh.scale.set(w,h,d)
  parent.add(mesh)
  return mesh
}
function luminous(color,opacity=1){
  return new T.MeshBasicMaterial({color,transparent:true,opacity,blending:T.AdditiveBlending,depthWrite:false})
}
function dispose(root){
  root.removeFromParent()
  const resources=new Set()
  root.traverse(o=>{if(o.isInstancedMesh)o.dispose();if(o.isMesh){resources.add(o.geometry);resources.add(o.material)}})
  for(const item of resources)item.dispose()
}
function aurora(){
  const root=new T.Group()
  root.userData.levelOnSlope=true
  const material=new T.ShaderMaterial({
    uniforms:{time:{value:0}},transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v; uniform float time;
    void main(){
      float u=6.283185*v.x+time*.72-v.y*1.65;
      vec3 hue=.55+.45*cos(u+vec3(0.,2.094,4.189));
      float strands=pow(.5+.5*sin(21.*u+sin(11.*u+time*3.)),9.);
      float arcs=pow(.5+.5*cos(4.*u+v.y*25.-time*4.),30.);
      float glow=(.17+strands*.6+arcs*.82+1.15*exp(-18.*v.y))*pow(1.-v.y,2.);
      gl_FragColor=vec4(hue,glow);
    }`
  })
  part(root,new T.CylinderGeometry(1.5,.86,4.2,64,1,true),material,0,2.1,0)
  const gold=luminous(0xffedaa),gem=new T.OctahedronGeometry(.029)
  const halo=part(root,new T.TorusGeometry(.42,.015,6,56),gold,0,2.69,0)
  halo.rotation.x=1.25
  for(let i=0;i<3;i++){
    const ring=part(root,new T.TorusGeometry(.9+i*.18,.014,6,64),luminous([0x59f4ff,0xe494ff,0xffbf6a][i]),0,.05+i*.025,0)
    ring.rotation.x=Math.PI/2
  }
  const sparks=new T.InstancedMesh(gem,gold,84),dummy=new T.Object3D()
  sparks.frustumCulled=false
  root.add(sparks)
  return {root,animate(t){
    material.uniforms.time.value=t
    halo.position.y=2.69+.05*Math.sin(t*4)
    for(let i=0;i<84;i++){
      const f=(t*(.26+i%4*.035)+i*.618)%1,a=t*1.5+i*2.21+f*3,r=.89+.46*Math.sin(i+f*3)
      dummy.position.set(Math.cos(a)*r,f*3.9,Math.sin(a)*r)
      dummy.scale.set(.68,2.4,.68).multiplyScalar(Math.sin(f*Math.PI))
      dummy.updateMatrix()
      sparks.setMatrixAt(i,dummy.matrix)
    }
    sparks.instanceMatrix.needsUpdate=true
  }}
}
function build(code){
  const {form,aspect,element}=describe(code)
  const root=new T.Group(),body=new T.Group(),color=tints[element],glow=luminous(color)
  root.userData.levelOnSlope=true
  const ball=new T.SphereGeometry(1,14,10),spike=new T.ConeGeometry(1,1,8)
  root.add(body)
  const scale=aspect==='titan'?1.36:1
  const ring=part(root,new T.TorusGeometry(1,.026,6,52),glow,0,.08,0)
  ring.rotation.x=Math.PI/2
  if(form==='meteor'){
    const rock=part(body,new T.DodecahedronGeometry(.83,1),new T.MeshStandardMaterial({color:0x26112e,emissive:color,emissiveIntensity:.35}),0,0,0)
    part(rock,new T.IcosahedronGeometry(.86,1),new T.MeshBasicMaterial({wireframe:true,color}),0,0,0)
    for(let i=0;i<9;i++){
      const a=i*tau/9
      part(body,spike,luminous(color,.55),.51*Math.sin(a),1.6,.51*Math.cos(a),.36,3.8+Math.sin(i),.36)
    }
    const flare=part(root,ball,luminous(color,.55),0,.15,0)
    return {root,update(t,life,attack,flash){
      body.visible=attack>0
      body.position.y=.4+attack*attack*19
      body.scale.setScalar(scale)
      rock.rotation.set(t*4,t*3,t)
      flare.visible=flash>0
      const blast=1-flash/.65
      flare.scale.set(5,3,5).multiplyScalar(Math.sin(blast*Math.PI))
      ring.scale.setScalar(attack?1+attack*3:blast*5)
      glow.opacity=attack?.8:flash*1.5
    }}
  }
  // A four-legged, low-slung frilled salamander and a long-legged winter hound.
  const wolf=form==='wolf'
  const coat=new T.MeshStandardMaterial({color:new T.Color(color).lerp(new T.Color(wolf?0xbad2de:0x24233b),.68),roughness:.63,emissive:color,emissiveIntensity:.12})
  const dark=new T.MeshStandardMaterial({color:0x1a2033}),ivory=new T.MeshStandardMaterial({color:0xffedc4})
  const puff=(parent,mat,...dims)=>part(parent,ball,mat,...dims)
  const y=wolf?.72:.35
  puff(body,coat,0,y,0,.32,.34,.73)
  puff(body,ivory,0,y+.04,.35,.33,.39,.29)
  const head=new T.Group()
  body.add(head)
  head.position.set(0,y+.32,.59)
  puff(head,coat,0,0,0,wolf?.28:.39,.275,.32)
  puff(head,ivory,0,-.075,.25,wolf?.17:.3,.13,.24)
  if(wolf)puff(head,dark,0,-.03,.453,.104,.07,.067)
  const legs=[]
  for(const side of [-1,1]){
    const x=side*(wolf?.157:.23)
    puff(head,dark,x,.04,.222,.084,.044,.036).rotation.z=side*.25
    puff(head,glow,x,.04,.239,.058,.026,.033).rotation.z=side*.25
    if(wolf)puff(head,coat,x,.108,.205,.115,.053,.051).rotation.z=side*.22
    for(let i=0;i<(wolf?1:3);i++){
      const ear=part(head,spike,i?glow:coat,x*1.34,.23-.14*i,-.06,.138,.37,.13)
      ear.rotation.z=-side*(wolf?.22:.85+i*.42)
    }
    for(const end of [-1,1]){
      const leg=new T.Group()
      leg.position.set((wolf?.195:.34)*side,y,.39*end)
      body.add(leg)
      puff(leg,coat,0,-y*.27,0,.14,y*.49,.17)
      puff(leg,dark,0,-y*.72,0,.083,y*.32,.09)
      puff(leg,coat,0,-y+.08,.062,.109,.09,.17)
      legs.push(leg)
    }
  }
  if(wolf){
    for(const side of [-1,1]){
      for(let i=0;i<4;i++){
        const ruff=part(body,spike,i===0?ivory:coat,.24*side,y+.14+i*.065,.35-i*.085,.115,.36,.16)
        ruff.rotation.set(-1.8+i*.22,0,-side*.65)
      }
      part(head,spike,dark,side*.193,.24,.021,.068,.22,.067).rotation.z=-side*.21
    }
    const collar=part(body,new T.TorusGeometry(.348,.028,6,24),glow,0,y+.08,.44)
    collar.rotation.x=-.51
  }
  const tail=part(body,spike,coat,0,y+.06,-.92,.19,1.07,.18)
  if(wolf)puff(tail,ivory,0,.36,0,.54,.18,.54)
  tail.rotation.x=-1.27
  for(let i=0;i<6;i++){
    const fin=part(body,spike,glow,0,y+.31,.39-i*.16,.085,wolf?.12:.32,.11)
    fin.rotation.x=-.61
  }
  const burst=puff(head,glow,0,0,wolf?.43:1.9,.19,.2,wolf?.3:1.74)
  return {root,update(t,life,attack,flash){
    const birth=Math.min(1,(16-life)*2.8),stride=t*14
    const size=scale*Math.min(birth,life)
    body.scale.setScalar(size)
    body.position.y=.058*Math.abs(Math.sin(stride))
    body.position.z=flash*(wolf?1.6:.48)
    legs.forEach((leg,i)=>leg.rotation.x=Math.sin(stride)*(i===0||i===3?.5:-.5))
    tail.rotation.z=.35*Math.sin(t*6)
    head.rotation.x=.09*Math.sin(t*5)+flash*.91
    burst.visible=flash>.06
    ring.scale.setScalar((1.52-.91*birth)*size)
    glow.opacity=.9+.1*Math.cos(t*5)
  }}
}
// The training terrace and live world use the same channel pose and light.
export function ascension(scene){
  const light=aurora()
  scene.add(light.root)
  return {
    update(actor,clock,f,ground){
      light.root.visible=f>0
      if(!f)return
      light.root.position.copy(actor.root.position)
      if(ground)light.root.position.y+=ground(light.root.position.x,light.root.position.z)
      light.root.scale.setScalar(f)
      light.animate(clock)
      actor.ascend(f)
      actor.root.position.y+=f*(.55+.07*Math.sin(clock*4))
    },
    dispose(){dispose(light.root)}
  }
}
export function divineArt(scene,ground,creations,sound){
  const lights=[],creatures=[],marks=[]
  return (data,actors)=>{
    for(let i=0;i<4;i++){
      const p=3500+i*10,channel=data[p+5],a=actors[i]
      if(channel&&a){
        const light=lights[i]??=ascension(scene)
        const clock=10-channel,f=Math.min(1,clock*3,channel*3)
        light.update(a,clock,f,ground)
      }else lights[i]?.update(a,0,0)
    }
    // Colour the feet of charmed, risen and time-slowed enemies.
    for(let i=0;i<44;i++){
      const aura=data[3600+i],p=96+16*i
      if(!aura){if(marks[i])marks[i].visible=false;continue}
      const mark=marks[i]??=new T.Mesh(new T.RingGeometry(.56,.64,32),
        new T.MeshBasicMaterial({transparent:true,opacity:.86,side:T.DoubleSide,depthWrite:false}))
      if(!mark.parent)scene.add(mark)
      mark.visible=true
      mark.rotation.x=-Math.PI/2
      mark.position.set(data[p],ground(data[p],data[p+1])+.07,data[p+1])
      mark.material.color.setHex(aura===1?0x54ffab:aura===2?0xe0a4ff:0x60caff)
      mark.scale.setScalar(1+.1*Math.cos(data[10]*6))
    }
    function render(i,p,step,art,cost){
      const code=data[p],design=code>=firstCreation?creations.get(art||code):null
      let creature=creatures[i]
      if(creature&&(creature.code!==code||creature.design!==design||creature.cost!==cost)){
        dispose(creature.root)
        creature=creatures[i]=null
      }
      if(!code||(code>=firstCreation&&!design))return
      if(!creature){
        const spell=design&&cost?spellAtLevel(design,19,cost):design
        creature=creatures[i]=design?createdArt(spell,sound):build(code)
        creature.cost=cost
        creature.code=code
        creature.design=design
        scene.add(creature.root)
      }
      const x=data[p+1],z=data[p+2]
      creature.root.position.set(x,ground(x,z),z)
      creature.root.rotation.y=Math.atan2(data[p+3],data[p+4])
      creature.update(data[10],data[p+6],data[p+7],data[p+9],data,step)
    }
    for(let i=0;i<4;i++)render(i,3500+i*10,3540+i*6,data[3564+i],data[3576+i])
    let next=4
    for(let j=0;j<data[8192];j++){
      const p=8193+j*17,slot=data[p]
      while(next<slot)clear(next++)
      render(slot,p+1,p+11,data[p+9],data[p+6])
      next=slot+1
    }
    while(next<creatures.length)clear(next++)
    function clear(i){
      if(creatures[i])dispose(creatures[i].root)
      creatures[i]=null
    }
  }
}
