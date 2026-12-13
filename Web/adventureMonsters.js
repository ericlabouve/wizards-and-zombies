import * as T from 'three'
import surfaces from '../Content/Data/adventure-creatures.jpg'

const tau=Math.PI*2
const V=(x,y,z)=>new T.Vector3(x,y,z)
const ivory=0xcec1a6, joint=0xa08c72, iron=0x465661,edge=0x93a5ac
const hide=0x3d4545,shred=0x645159,glow=0x64f3cb,socket=0x1c2028
const forms={
  oval:new T.SphereGeometry(1,12,8),
  socket:new T.SphereGeometry(1,8,6),
  armor:new T.IcosahedronGeometry(1,1),
  plate:new T.SphereGeometry(1,8,5),
  shaft:new T.CylinderGeometry(1,1,1,8),
  taper:new T.CylinderGeometry(.30,1,1,7),
  spike:new T.ConeGeometry(1,1,7)
}
const up=V(0,1,0),cache=new Map()
let tex,users=0

// The bind mesh is built once per species. Every rigid plate, rib and tooth is
// packed into the same indexed surface; only bone matrices change during a run.
function sculpt(type){
  const joints=[],ids=new Map(),positions=[],normals=[],uv=[],colors=[],lights=[],indices=[],skin=[],weights=[]
  const transform=new T.Matrix4(),normalMatrix=new T.Matrix3(),point=new T.Vector3(),normal=new T.Vector3()
  const scaled=new T.Vector3(),origin=new T.Vector3(),rot=new T.Quaternion(),tint=new T.Color()
  function bone(name,parent,x,y,z){
    ids.set(name,joints.length);joints.push({name,parent,at:V(x,y,z)})
  }
  const garment=0x414958
  function append(name,shape,x,y,z,w,h,d,col,luma=0,q=null){
    const form=forms[shape],source=form.attributes.position,nn=form.attributes.normal,ix=form.index
    const offset=positions.length/3,id=ids.get(name)
    transform.compose(origin.set(x,y,z),q||rot.identity(),scaled.set(w,h,d));normalMatrix.getNormalMatrix(transform)
    const quadrant=(col===hide||col===shred)?2:(col===iron||col===edge)?1:col===garment?3:0
    tint.setHex(col)
    if(col!==glow&&col!==socket)tint.lerp(new T.Color(0xf1e9df),quadrant===0?.5:quadrant===1?.72:.61)
    const uvs=form.attributes.uv
    const seed=Math.abs(Math.sin(x*19+y*29+z*3))
    const scale=.68+.21*seed
    for(let i=0;i<source.count;i++){
      point.fromBufferAttribute(source,i).applyMatrix4(transform)
      normal.fromBufferAttribute(nn,i).applyMatrix3(normalMatrix).normalize()
      const m=.84+.12*Math.sin(54*point.y+21*point.z+13*point.x)*Math.sin(24*point.z-11*point.y)+.055*normal.y
      const u=uvs.getX(i),v=uvs.getY(i)
      uv.push((quadrant%2+.018+.11*seed+u*scale)*.5,(quadrant<2?1:0)*.5+(.016+.11*(1-seed)+v*scale)*.5)
      positions.push(point.x,point.y,point.z);normals.push(normal.x,normal.y,normal.z)
      colors.push(tint.r*m,tint.g*m,tint.b*m);lights.push(luma)
      skin.push(id,0,0,0);weights.push(1,0,0,0)
    }
    const n=ix?ix.count:source.count
    for(let i=0;i<n;i++)indices.push(offset+(ix?ix.getX(i):i))
  }
  function rod(b,a,c,width,color,shape='shaft',bright=0){
    const direction=V(c[0]-a[0],c[1]-a[1],c[2]-a[2]),len=direction.length()
    if(len<.0001)return
    const q=new T.Quaternion().setFromUnitVectors(up,direction.multiplyScalar(1/len))
    append(b,shape,(a[0]+c[0])/2,(a[1]+c[1])/2,(a[2]+c[2])/2,width,len,width,color,bright,q)
  }
  function ellipse(b,p,s,color,shape='oval',bright=0){append(b,shape,...p,...s,color,bright)}
  if(type===3){
    bone('body',null,0,.70,-.03);bone('head','body',0,.88,.38);bone('jaw','head',0,.89,.51)
    bone('tail','body',0,.72,-.42);bone('tailTip','tail',0,.62,-.84)
    ellipse('body',[0,.73,-.04],[.198,.208,.53],hide)
    ellipse('body',[0,.78,.22],[.22,.265,.26],shred)
    ellipse('body',[0,.72,-.35],[.216,.164,.22],hide)
    // Open asymmetric ribcage and a sequence of exposed vertebrae.
    for(let j=0;j<8;j++){
      const z=.32-j*.082
      ellipse('body',[0,.925-.044*Math.cos(j/7*Math.PI*2),z],[.073,.048,.055],ivory,'plate')
      for(const s of [-1,1]){
        const a=[0,.913,z],b=[s*.155,.92,z-.028],c=[s*(.207-.032*j/7),.78,z-.04],d=[s*.169,.665,z-.015]
        rod('body',a,b,.033,joint);rod('body',b,c,.027,ivory);rod('body',c,d,.021,(j+s)%3?ivory:joint)
        if((j+s)%4!==0)rod('body',d,[s*.07,.615,z+.01],.019,joint,'taper')
      }
      if(j<5)rod('body',[0,.94,z],[0,1.02+.026*(4-j),z-.045],.036,ivory,'spike')
    }
    for(const fore of [false,true])for(const side of [-1,1]){
      const leg=(fore?'fore':'hind')+side,knee='k'+leg,paw='p'+leg
      const x=side*.156,z=fore?.291:-.36,ky=fore?.49:.48,kz=z+(fore?-.035:.14)
      const py=.175,pz=kz+(fore?0:-.18)
      bone(leg,'body',x,.72,z);bone(knee,leg,x,ky,kz);bone(paw,knee,x,py,pz)
      ellipse(leg,[x,.685,z],[.091,.17,.098],hide,'armor')
      rod(leg,[x,.70,z],[x,ky,kz],.068,joint,'taper')
      ellipse(knee,[x,ky,kz],[.066,.061,.07],ivory,'plate')
      rod(knee,[x,ky,kz],[x,py,pz],.039,ivory,'taper')
      rod(knee,[x+side*.043,ky-.018,kz],[x+side*.022,py,pz+.015],.018,joint)
      rod(paw,[x,py,pz],[x,.063,pz+.048],.039,joint)
      ellipse(paw,[x,.065,pz+.088],[.081,.043,.10],hide,'plate')
      for(let j=-1;j<=1;j++)rod(paw,[x+j*.036,.06,pz+.11],[x+j*.038,.019,pz+.178-Math.abs(j)*.018],.016,ivory,'spike')
    }
    ellipse('head',[0,.98,.451],[.15,.136,.201],ivory,'oval')
    ellipse('head',[0,.935,.644],[.091,.069,.19],ivory,'plate')
    ellipse('jaw',[0,.848,.633],[.094,.028,.165],joint,'plate')
    for(const s of [-1,1]){
      ellipse('head',[s*.126,.998,.543],[.036,.034,.048],socket,'socket')
      ellipse('head',[s*.148,1.002,.558],[.012,.011,.017],glow,'socket',1.65)
      rod('head',[s*.076,1.075,.369],[s*.146,1.20,.257],.041,joint,'spike')
      rod('head',[s*.143,1.014,.483],[s*.134,1.025,.585],.024,joint)
      rod('head',[s*.115,.901,.48],[s*.123,.92,.57],.036,ivory)
      rod('head',[s*.123,.92,.57],[s*.065,.929,.705],.029,ivory,'taper')
      ellipse('head',[s*.036,.951,.794],[.039,.026,.032],socket,'plate')
      rod('head',[s*.046,.943,.73],[s*.047,.93,.775],.023,socket,'taper')
      for(let j=0;j<6;j++){
        const z=.547+j*.04,x=s*(.089-j*.006)
        rod('head',[x,.913,z],[x,.888-(j===3?.068:0),z+.012],j===3?.020:.012,ivory,'spike')
      }
    }
    rod('tail',[0,.72,-.42],[0,.62,-.84],.073,hide,'taper')
    rod('tailTip',[0,.62,-.84],[0,.72,-1.15],.041,joint,'taper')
    for(let i=0;i<6;i++)ellipse(i<3?'tail':'tailTip',[0,.69-Math.sin(i/5*Math.PI)*.06,-.53-i*.101],[.044-.004*i,.045-.004*i,.052],ivory,'plate')
  }else{
    bone('body',null,0,1.15,0);bone('head','body',0,1.99,.035)
    ellipse('body',[0,1.47,0],[.29,.47,.24],hide)
    ellipse('body',[0,1.78,-.01],[.41,.34,.255],iron,'armor')
    ellipse('body',[0,1.31,.026],[.299,.14,.238],joint,'plate')
    for(let l=0;l<5;l++){
      const y=1.54+l*.089
      for(const s of [-1,1]){
        const x=s*(.142+.012*l)
        ellipse('body',[x,y,.174],[.173+.008*l,.095,.083],l%2?iron:edge,'plate')
        rod('body',[s*.027,y+.061,.235],[s*(.27+.012*l),y-.034,.18],.019,joint)
      }
    }
    for(let i=0;i<4;i++)ellipse('body',[0,1.55+i*.107,.251],[.024,.037,.014],glow,'plate',.75)
    for(const s of [-1,1]){
      const arm='arm'+s,elbow='elbow'+s,leg='leg'+s,shin='shin'+s,x=.182*s
      bone(arm,'body',s*.359,1.88,0);bone(elbow,arm,s*.494,1.5,.031)
      bone(leg,'body',x,1.15,0);bone(shin,leg,x,.64,.041)
      ellipse(arm,[s*.392,1.85,.009],[.245,.153,.206],iron,'armor')
      ellipse(arm,[s*.392,1.825,.051],[.252,.058,.191],edge,'plate')
      for(let j=0;j<3;j++)rod(arm,[s*(.34+j*.059),1.91,-.035],[s*(.4+j*.106),2.10+.065*(1-Math.abs(1-j)),-.09],.051,joint,'spike')
      rod(arm,[s*.36,1.84,0],[s*.494,1.50,.03],.098,ivory,'taper')
      ellipse(elbow,[s*.494,1.5,.031],[.103,.096,.095],joint,'armor')
      rod(elbow,[s*.49,1.48,.036],[s*.533,1.15,.14],.112,iron,'taper')
      ellipse(elbow,[s*.537,1.10,.17],[.106,.131,.097],edge,'armor')
      for(let j=0;j<4;j++)rod(elbow,[s*(.482+j*.036),1.07,.199],[s*(.49+j*.036),.963,.234],.023,joint,'taper')
      ellipse(leg,[x,1.08,-.005],[.144,.224,.154],iron,'armor')
      rod(leg,[x,1.05,0],[x,.64,.041],.093,ivory,'taper')
      ellipse(shin,[x,.63,.046],[.115,.114,.107],iron,'armor')
      ellipse(shin,[x,.632,.100],[.114,.13,.071],edge,'plate')
      rod(shin,[x,.64,.159],[x,.48,.124],.028,joint,'taper')
      rod(leg,[x,1.035,.029],[x,.71,.07],.082,iron,'taper')
      for(let j=0;j<3;j++){
        const yy=1.031-j*.085
        ellipse(leg,[x,yy,.046],[.125-j*.009,.072,.116],j%2?edge:iron,'plate')
      }
      rod(shin,[x,.58,.03],[x,.14,-.005],.081,joint,'taper')
      ellipse(shin,[x,.393,.078],[.106,.24,.075],iron,'plate')
      ellipse(shin,[x,.12,.077],[.124,.094,.194],iron,'plate')
      for(let j=0;j<3;j++)rod('body',[s*(.104+j*.07),1.35,.128-j*.014],[s*(.127+j*.077),.91+j*.061,.174-j*.029],.082,iron,'taper')
    }
    for(let j=-2;j<=2;j++){
      const x=j*.084,z=.18-.019*Math.abs(j)
      rod('body',[x,1.29,z],[x*1.28,.67+Math.abs(j)*.067,z+.04],.091,garment,'taper')
      rod('body',[x-.035,1.25,z+.04],[x*1.26-.016,.73+Math.abs(j)*.056,z+.056],.013,joint)
    }
    for(const s of [-1,1]){
      for(let j=0;j<6;j++){
        const v=j/5,x=s*(.07+.267*v),y=1.605+.22*v*v
        ellipse('body',[x,y,.238-.069*v],[.022,.031,.014],edge,'plate')
      }
      rod('head',[s*.10,2.135,.140],[s*.09,2.034,.177],.017,joint)
      rod('head',[s*.145,2.102,.090],[s*.08,2.055,.174],.020,ivory)
    }
    ellipse('head',[0,2.103,.047],[.16,.183,.15],ivory)
    ellipse('head',[0,2.208,.014],[.173,.11,.164],iron,'armor')
    rod('head',[0,2.241,-.032],[0,2.483,-.088],.055,edge,'spike')
    ellipse('head',[0,2.02,.102],[.118,.06,.115],joint,'plate')
    for(const s of [-1,1]){
      ellipse('head',[s*.071,2.12,.163],[.054,.035,.028],socket,'plate')
      ellipse('head',[s*.071,2.12,.184],[.024,.009,.012],glow,'socket',2.3)
      rod('head',[s*.041,2.16,.158],[s*.146,2.185,.116],.026,edge)
      rod('head',[s*.151,2.19,.01],[s*.24,2.365,-.04],.034,joint,'spike')
      for(let j=0;j<4;j++)rod('head',[s*(.014+j*.022),2.061,.169],[s*(.014+j*.022),2.028,.181],.013,ivory,'taper')
    }
  }
  const geometry=new T.BufferGeometry();geometry.setIndex(indices)
  for(const [name,arr,n] of [['position',positions,3],['normal',normals,3],['uv',uv,2],['color',colors,3],['aGlow',lights,1],['skinWeight',weights,4]])geometry.setAttribute(name,new T.Float32BufferAttribute(arr,n))
  geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(skin,4))
  geometry.computeBoundingSphere();geometry.boundingSphere.radius+=.4
  return {geometry,joints}
}
function shade(){
  if(!tex&&typeof document!=='undefined'){
    tex=new T.TextureLoader().load(surfaces);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
  }
  users++
  const mat=new T.MeshPhongMaterial({map:tex||null,vertexColors:true,shininess:13,specular:0x232a2c})
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float aGlow; varying float adventureGlow;\n'+shader.vertexShader.replace('#include <color_vertex>','#include <color_vertex>\nadventureGlow=aGlow;')
    shader.fragmentShader='varying float adventureGlow;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*.10+vColor*adventureGlow*1.6;')
  }
  return mat
}
export function createAdventureMonster(_scene,type,slot=0){
  if(type!==3&&type!==4)throw Error('Unknown Adventure monster '+type)
  if(!cache.has(type))cache.set(type,sculpt(type))
  const {geometry,joints}=cache.get(type),material=shade(),body=new T.SkinnedMesh(geometry,material)
  const bones={},root=new T.Group();root.name=type===3?'Charnel hound':'Ossuary sentinel';root.add(body)
  for(const j of joints){
    const b=new T.Bone();b.name=j.name;b.position.copy(j.at)
    if(j.parent){b.position.sub(joints.find(k=>k.name===j.parent).at);bones[j.parent].add(b)}else body.add(b)
    bones[j.name]=b
  }
  const skeleton=new T.Skeleton(Object.values(bones));body.bind(skeleton)
  body.castShadow=true;body.receiveShadow=true;body.boundingSphere=geometry.boundingSphere.clone()
  const tip=new T.Object3D();tip.position.set(0,type===3?.10:.14,type===3?.23:.12);bones.head.add(tip)
  let walk
  function setSlot(index){walk=((index*73)%61)/61*tau}
  setSlot(slot)
  function update(time,dt,move,attack,pace){
    const hound=type===3,run=Math.min(1,move)
    walk+=dt*run*(hound?6.7:4.2)*Math.min(2.15,Math.max(.85,pace*.5))
    const wave=Math.sin(walk),jab=Math.sin(attack*Math.PI*.72),bob=Math.cos(walk*2)*run
    bones.body.position.y=(hound?.70:1.15)+bob*(hound?.044:.034)
    bones.body.rotation.x=(hound?.064:.032)*bob-(hound?.20:.10)*jab
    bones.body.rotation.z=(hound?.022:.064)*wave*run
    bones.head.rotation.x=(hound?-.18:-.08)*jab+.018*Math.sin(time*2.4)*(1-run)
    bones.head.rotation.y=.068*Math.sin(walk*.51)*run
    if(hound){
      bones.jaw.rotation.x=.13+.47*jab+.053*Math.sin(time*4)
      bones.tail.rotation.y=.33*wave+.19*Math.sin(time*1.4);bones.tailTip.rotation.y=.40*Math.sin(walk-.7)
      for(const s of [-1,1])for(const fore of [false,true]){
        const key=(fore?'fore':'hind')+s,d=(fore?s:-s)*wave*run
        bones[key].rotation.x=.64*d-(fore?.34:-.20)*jab
        bones['k'+key].rotation.x=(fore?1:-1)*Math.max(0,-d)*.73
        bones['p'+key].rotation.x=-.28*d
      }
    }else for(const s of [-1,1]){
      const d=s*wave*run
      bones['leg'+s].rotation.x=.42*d;bones['shin'+s].rotation.x=.55*Math.max(0,-d)
      bones['arm'+s].rotation.x=-d*.34+jab*(s===1?-1.05:-.36)
      bones['arm'+s].rotation.z=s*(.06+.29*jab)
      bones['elbow'+s].rotation.x=-.30-.33*Math.max(0,d)-.64*jab
    }
  }
  function status(stun,hex,hurt){
    const f=Math.min(1,stun*2),h=Math.min(1,hurt*6),c=Math.min(1,hex)
    material.color.setRGB(1-.33*f,1-.28*c,1);material.emissive.setRGB(.32*h+.1*c,.16*f,.22*f+.15*c)
  }
  const soles=type===3?['phind-1','phind1','pfore-1','pfore1'].map(name=>({bone:bones[name],local:V(0,-.15,.087)})):
    ['shin-1','shin1'].map(name=>({bone:bones[name],local:V(0,-.60,.035)}))
  return {root,body,tip,soles,focusAnchor:tip,status,update,setSlot,dispose(){
    skeleton.dispose();material.dispose()
    if(--users===0){
      tex?.dispose();tex=null
      for(const model of cache.values())model.geometry.dispose()
      cache.clear()
    }
  }}
}
