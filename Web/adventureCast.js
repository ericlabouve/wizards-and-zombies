import * as T from 'three'
import {makeEscapePortal} from './escapePortal.js'
import {createAster} from './actors.js'
export {createAdventureMonster} from './adventureMonsters.js'

const tau=2*Math.PI
const clamp=T.MathUtils.clamp
const vertex=`
varying vec2 vCoord;
void main(){vCoord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
`
const shaderEnd=`
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`
function drawEffect(geometry,body,uniforms){
  const material=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:`varying vec2 vCoord;
uniform float age,phase,attack,kind,reach,fieldSpan;
`+body+shaderEnd,uniforms,transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide})
  const mesh=new T.Mesh(geometry,material)
  mesh.visible=false;mesh.renderOrder=2
  return mesh
}
const fieldFragment=`
float ridge(float d,float w){return 1.-smoothstep(w,w+.028,abs(d));}
void main(){
  float glow=0.,fringe=0.;
  vec3 color=vec3(.44,.2,1.);
  if(kind<.5){
    float lateral=abs(vCoord.x-.5)*1.96;
    float z=vCoord.y*reach;
    float borders=ridge(lateral-.88,.025);
    float chev=1.-smoothstep(.055,.12,abs(fract(z*1.2+lateral*.8-age*.8)-.5));
    float interior=(1.-smoothstep(.82,.92,lateral));
    glow=borders*(.77+.23*sin(age*7.))+interior*chev*(.14+phase*.29);
    fringe=interior*.14; color=mix(vec3(.44,.2,1.),vec3(.86,.6,1.),attack);
  }else{
    vec2 p=(vCoord-.5)*fieldSpan;
    float r=length(p),a=atan(p.y,p.x);
    if(kind<1.5){
      float radius=mix(7.,phase*7.,attack);
      glow=ridge(r-radius,.055)+.43*ridge(r-max(.01,radius-.38),.04);
      float dash=smoothstep(.2,.65,cos(a*32.+age));
      glow+=dash*ridge(r-radius+.22,.06);
      fringe=attack>.5?(1.-smoothstep(.1,.85,abs(r-radius)))*.38:
        (.07+.08*phase)*step(r,7.);
      color=mix(vec3(.96,.19,.50),vec3(1.,.58,.76),attack);
    }else{
      float radius=1.28+.42*phase;
      glow=ridge(r-radius,.035)+.48*ridge(r-radius*.79,.035);
      float ray=abs(sin(a*3.-age*.4));
      glow+=(1.-smoothstep(.025,.11,ray))*smoothstep(.28,.47,r)*(1.-smoothstep(radius-.18,radius,r));
      fringe=(1.-smoothstep(.0,radius,r))*(.13+.13*sin(age*10.));
      color=vec3(.23,.97,.68);
    }
  }
  float opacity=clamp(glow+fringe,0.,1.);
  if(opacity<.012)discard;
  gl_FragColor=vec4(color*(.7+glow*1.45),opacity);
`
const beamFragment=`
void main(){
  float endFade=smoothstep(0.,.018,vCoord.y)*(1.-smoothstep(.978,1.,vCoord.y));
  float braid=.5+.5*cos(vCoord.x*18.85+vCoord.y*reach*2.9-age*19.);
  float narrow=pow(braid,5.);
  float flux=.54+.46*sin(vCoord.y*reach*4.6-age*24.);
  float opacity=(.16+.77*narrow+.08*flux)*endFade;
  gl_FragColor=vec4(mix(vec3(.40,.11,1.),vec3(1.9,1.47,2.),narrow)*(.80+.25*flux),opacity);
`
function motes(){
  const count=48,geometry=new T.BufferGeometry(),positions=new Float32Array(count*3),n=new Float32Array(count)
  for(let i=0;i<count;i++){n[i]=i/count;positions[i*3]=(i%5)*.001}
  geometry.setAttribute('position',new T.BufferAttribute(positions,3));geometry.setAttribute('seed',new T.BufferAttribute(n,1))
  geometry.boundingSphere=new T.Sphere(new T.Vector3(0,1,0),3.8)
  const uniforms={age:{value:0},phase:{value:0},mode:{value:0}}
  const material=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`attribute float seed;uniform float age,phase,mode;varying float alpha;
      void main(){float h=fract(seed*11.+age*(mode>1.?.36:.20));
        float r=mode>1.?(.48+.76*(1.-h)):(.15+.22*(1.-h));
        float a=seed*256.7+age*2.8+h*4.;
        vec3 p=position+vec3(cos(a)*r,h*(mode>1.?2.4:.73),sin(a)*r);
        vec4 eye=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp((7.+9.*sin(3.14*h))*9./max(1.,-eye.z),1.,9.);
        alpha=sin(h*3.14159)*(.45+.50*phase);}`,
    fragmentShader:`varying float alpha;uniform float mode;
      void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;
      vec3 c=mode>1.?vec3(.26,1.4,.81):vec3(.86,.40,1.6);
      gl_FragColor=vec4(c,(1.-r*r)*alpha);`+shaderEnd})
  const obj=new T.Points(geometry,material);obj.visible=false;return obj
}
const smooth=(a,b,t)=>T.MathUtils.smoothstep(t,a,b)

function makeMirror(){
  const geometry=new T.IcosahedronGeometry(1,1)
  const positions=geometry.attributes.position,corners=new Float32Array(positions.count*3)
  for(let i=0;i<positions.count;i++)corners[i*3+i%3]=1
  geometry.setAttribute('corner',new T.BufferAttribute(corners,3))
  // Flat facets return different fragments of the vault as the ward turns.
  // The curved outer silhouette and seams stay legible through the clear pane.
  geometry.computeVertexNormals()
  const material=new T.ShaderMaterial({
    uniforms:{strength:{value:0},impact:{value:0},hitAxis:{value:new T.Vector3(0,.22,1).normalize()}},
    transparent:true,depthWrite:false,side:T.FrontSide,
    vertexShader:`attribute vec3 corner;varying vec3 bary,eye,facet,curve,local;
      void main(){bary=corner;local=position;vec4 p=modelViewMatrix*vec4(position,1.);
        eye=-p.xyz;facet=normalMatrix*normal;curve=normalMatrix*position;gl_Position=projectionMatrix*p;}`,
    fragmentShader:`varying vec3 bary,eye,facet,curve,local;uniform float strength,impact;uniform vec3 hitAxis;
      void main(){
        vec3 width=max(fwidth(bary),vec3(.0005));
        vec3 edge=smoothstep(vec3(0.),width*.92,bary);
        float seam=1.-min(min(edge.x,edge.y),edge.z);
        vec3 view=normalize(eye);
        float grazing=1.-abs(dot(view,normalize(curve)));
        float rim=grazing*grazing;
        vec3 ray=reflect(-view,normalize(facet))*mat3(viewMatrix);
        float vault=smoothstep(-.35,.72,ray.y);
        // Narrow reflected sconces sit below the blue vault.
        float sconce=smoothstep(.93,.997,abs(ray.x))*(1.-smoothstep(.07,.49,abs(ray.y+.08)));
        vec3 silver=mix(vec3(.035,.10,.15),vec3(.24,.47,.66),vault);
        silver=mix(silver,vec3(.94,.48,.19),sconce*.82);
        float chord=length(normalize(local)-hitAxis);
        float distanceToRing=abs(chord-(.08+1.17*(1.-impact)));
        float ring=(1.-smoothstep(.024,.11,distanceToRing))*impact;
        float contact=(1.-smoothstep(.035,.29,chord))*impact*impact;
        vec3 color=silver+vec3(.20,.48,.58)*rim+vec3(.19,.28,.34)*seam;
        color+=vec3(.16,.76,1.02)*ring+vec3(.76,.34,.12)*contact;
        float alpha=.027+.19*rim+(.13+.19*rim)*seam+.13*sconce*rim+.29*ring+.20*contact;
        gl_FragColor=vec4(color,min(.78,alpha*strength));`+shaderEnd
  })
  const mesh=new T.Mesh(geometry,material);mesh.name='Mirror ward';mesh.visible=false
  mesh.position.y=.99;mesh.scale.set(.90,1.22,.82);mesh.renderOrder=2
  return mesh
}
function makeCrown(){
  // Aster's iron keys form the circlet. Each has a pierced bow, stepped
  // ward and a sliver of amber. Nine keys still use one instanced draw.
  const positions=[],indices=[],colors=[],glow=[]
  const color=new T.Color()
  function vertex(x,y,z,tint,heat=0){
    color.setHex(tint);positions.push(x,y,z);colors.push(color.r,color.g,color.b);glow.push(heat)
    return glow.length-1
  }
  function block(x0,y0,x1,y1,depth,face,edge){
    const i=glow.length
    for(const z of [-depth,depth])for(const [x,y] of [[x0,y0],[x1,y0],[x1,y1],[x0,y1]])
      vertex(x,y,z,z<0?edge:face)
    indices.push(i+3,i+1,i,i+3,i+2,i+1,i+4,i+5,i+7,i+7,i+5,i+6)
    for(let k=0;k<4;k++){const a=i+k,b=i+(k+1)%4;indices.push(a,b,b+4,a,b+4,a+4)}
  }
  const iron=0x796048,bronze=0xc49350
  block(-.065,-.025,.065,-.010,.009,bronze,iron)
  block(-.012,-.038,.012,.051,.013,bronze,iron)
  block(.009,.020,.040,.031,.008,0xe8ba62,iron)
  block(.009,.035,.029,.046,.008,bronze,iron)
  // A two-sided hollow bow catches the dungeon lights from either side.
  const first=glow.length,n=10
  for(let k=0;k<n;k++){
    const a=k*tau/n,x=Math.sin(a),y=Math.cos(a)
    for(const [r,z] of [[1,-.006],[1,.006],[.64,.009],[.64,-.006]])
      vertex(x*.047*r,.096+y*.058*r,z,z>0?bronze:iron)
  }
  for(let k=0;k<n;k++)for(let face=0;face<4;face++){
    const a=first+k*4+face,b=first+((k+1)%n)*4+face,c=first+k*4+(face+1)%4,e=first+((k+1)%n)*4+(face+1)%4
    indices.push(a,b,c,b,e,c)
  }
  for(const [y,w,ink,energy] of [[.138,.010,0x6a331b,0],[.162,.020,0xf8a344,.38],[.217,.001,0xffdd8c,.8]]){
    const base=glow.length
    for(let k=0;k<4;k++){const a=k*Math.PI*.5;vertex(w*Math.sin(a),y,w*Math.cos(a),ink,energy)}
    if(y>.138)for(let k=0;k<4;k++){const a=base+k,b=base+(k+1)%4;indices.push(a-4,b-4,a,a,b-4,b)}
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setAttribute('ember',new T.Float32BufferAttribute(glow,1));g.setIndex(indices);g.computeVertexNormals()
  const mat=new T.MeshStandardMaterial({vertexColors:true,metalness:.52,roughness:.35,side:T.DoubleSide})
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float ember; varying float vEmber;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvEmber=ember;')
    shader.fragmentShader='varying float vEmber;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(1.15,.31,.045)*vEmber;')
  }
  const keys=new T.InstancedMesh(g,mat,9),place=new T.Object3D()
  for(let i=0;i<keys.count;i++){
    const a=i*tau/keys.count,r=.164
    place.position.set(r*Math.sin(a),.229+.009*Math.cos(2*a),r*Math.cos(a))
    place.rotation.set(0,a,0);place.rotateX(.19)
    place.scale.set(1,i%3===0?1.13:.84,1);place.updateMatrix();keys.setMatrixAt(i,place.matrix)
  }
  keys.name='Crown of drowned keys';keys.visible=false;return keys
}
// The animated hand stays intact when Aster exchanges the focus for his
// phial. Both geometries share every vertex buffer, including skin weights.
export function emptyFocusHand(skin){
  const original=skin.geometry,plain=new T.BufferGeometry()
  for(const [name,attribute] of Object.entries(original.attributes))plain.setAttribute(name,attribute)
  plain.boundingSphere=original.boundingSphere
  const firstProp=original.userData.propVertexStart,joints=original.attributes.skinIndex
  const wrist=skin.skeleton.bones.indexOf(skin.skeleton.getBoneByName('wrist1'))
  const focus=skin.skeleton.bones.indexOf(skin.skeleton.getBoneByName('focus'))
  const indices=original.index.array,keep=[]
  for(let i=0;i<indices.length;i+=3){
    const first=indices[i],joint=joints.getX(first)
    if(first>=firstProp&&(joint===wrist||joint===focus))continue
    keep.push(first,indices[i+1],indices[i+2])
  }
  plain.setIndex(keep)
  return {equip(potion){skin.geometry=potion?plain:original},dispose(){
    skin.geometry=original
    for(const name of Object.keys(plain.attributes))plain.deleteAttribute(name)
    plain.dispose()
  }}
}
function makeDraught(skeleton,head){
  const wrist=skeleton.getBoneByName('wrist1'),fore=wrist.parent,arm=fore.parent,body=arm.parent
  const group=new T.Group();group.name='Drowned star phial';wrist.add(group)
  const profile=[[.002,-.046],[.044,-.044],[.070,-.015],[.077,.042],[.073,.112],
    [.060,.147],[.027,.18],[.023,.228],[.031,.234],[.030,.247],[.020,.249],[.019,.234]]
  const glass=new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),16)
  const pigment=new T.Color(),colors=[],pos=glass.attributes.position
  for(let i=0;i<pos.count;i++){
    const y=pos.getY(i)
    pigment.setHex(y>.228||y<-.026?0xf8d395:y>.148?0x579a91:0x19756b)
    colors.push(pigment.r,pigment.g,pigment.b)
  }
  glass.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const shell=new T.Mesh(glass,new T.MeshStandardMaterial({vertexColors:true,metalness:.46,roughness:.17,
    transparent:true,opacity:.75,depthWrite:false,side:T.FrontSide}))
  const liquid=new T.Mesh(new T.SphereGeometry(1,16,10),new T.MeshStandardMaterial({
    color:0x8bffe3,emissive:0x33ffc8,emissiveIntensity:1.55,metalness:.18,roughness:.20}))
  group.add(shell,liquid);group.visible=false
  const neck=new T.Object3D();neck.name='Phial rim';neck.position.y=.247;group.add(neck)
  const lip=new T.Object3D();lip.name='Aster lips';lip.position.set(.003,.088,.115);head.add(lip)
  const armDir=fore.position.clone().normalize(),foreDir=wrist.position.clone().normalize()
  const upper=fore.position.length(),lower=wrist.position.length()
  const shoulder=new T.Vector3(),goal=new T.Vector3(),base=new T.Vector3(),elbow=new T.Vector3()
  const pole=new T.Vector3(),axis=new T.Vector3(),v=new T.Vector3(),w=new T.Vector3()
  const q=new T.Quaternion(),q2=new T.Quaternion(),up=new T.Vector3(0,1,0)
  const upright=new T.Vector3(.05,.88,.46).normalize(),pour=new T.Vector3(-.16,-.28,-.95).normalize()
  function pose(t){
    const lift=smooth(.265,.42,t)*(1-smooth(.58,.75,t)),tilt=smooth(.37,.46,t)*(1-smooth(.56,.69,t))
    group.visible=t>.25&&t<.78
    if(!group.visible)return
    const fill=(1-smooth(.43,.58,t)),fade=smooth(.25,.30,t)*(1-smooth(.68,.78,t))
    group.scale.setScalar(fade);liquid.scale.set(.069,.085*(.12+.88*fill),.069)
    liquid.position.y=-.027+liquid.scale.y
    head.rotation.x-=tilt*(.19+.025*Math.sin(t*90))
    // Solve the elbow in torso space so the lip and the tilted phial meet as the head moves.
    body.updateWorldMatrix(true,true);base.copy(wrist.getWorldPosition(v));body.worldToLocal(base)
    axis.lerpVectors(upright,pour,tilt).normalize()
    body.worldToLocal(lip.getWorldPosition(goal)).addScaledVector(axis,-.247)
    goal.lerpVectors(base,goal,lift);shoulder.copy(arm.position)
    v.subVectors(goal,shoulder)
    const reach=clamp(v.length(),Math.abs(upper-lower)+.0001,upper+lower-.0001)
    v.normalize();goal.copy(shoulder).addScaledVector(v,reach)
    pole.set(.95,-.45,.22);pole.addScaledVector(v,-pole.dot(v)).normalize()
    const advance=(upper*upper-lower*lower+reach*reach)/(2*reach)
    elbow.copy(shoulder).addScaledVector(v,advance).addScaledVector(pole,Math.sqrt(Math.max(0,upper*upper-advance*advance)))
    arm.quaternion.setFromUnitVectors(armDir,w.subVectors(elbow,shoulder).normalize())
    q.copy(arm.quaternion).invert()
    fore.quaternion.setFromUnitVectors(foreDir,w.subVectors(goal,elbow).normalize().applyQuaternion(q))
    // Rotate the wrist and the hand together; the bottle never leaves the palm.
    q.multiplyQuaternions(arm.quaternion,fore.quaternion).invert()
    q2.setFromUnitVectors(upright,axis);wrist.quaternion.multiplyQuaternions(q,q2)
    group.quaternion.setFromUnitVectors(up,upright)
  }
  function dispose(){shell.geometry.dispose();shell.material.dispose();liquid.geometry.dispose();liquid.material.dispose()}
  return {group,pose,dispose}
}

export function createNecromancer(scene){
  const mage=createAster(),root=mage.root,skin=root.children.find(c=>c.isSkinnedMesh)
  root.name='Aster, Keeper of the Last Threshold';root.visible=false;scene.add(root)
  const face=new T.Object3D(),head=skin.skeleton.getBoneByName('head')
  face.position.set(0,.13,.085);head.add(face)
  // Changing the private material preserves the four playable wizards' colors.
  const halos=[]
  root.traverse(obj=>{
    if(obj.isSprite){
      obj.material=obj.material.clone();obj.material.color.setHex(0xa5a0fc);halos.push(obj.material)
    }
  })
  const mirror=makeMirror(),crown=makeCrown(),draught=makeDraught(skin.skeleton,head)
  root.add(mirror);head.add(crown)
  const carrying=emptyFocusHand(skin)
  const focusGlow=mage.focusAnchor.children.find(child=>child.isSprite)
  const torso=skin.skeleton.getBoneByName('body'),hips=skin.skeleton.getBoneByName('hips')
  const knees=[-1,1].map(side=>[skin.skeleton.getBoneByName('thigh'+side),skin.skeleton.getBoneByName('shin'+side)])
  const portal=makeEscapePortal(scene)
  let reflection=0,haloPhase=false,freshHit=false
  const hitBearing=new T.Vector2(0,1)
  function reflect(){reflection=1;freshHit=true}
  const effects=new T.Group();effects.name='Aster ritual';effects.visible=false;scene.add(effects)
  const uniforms={age:{value:0},phase:{value:0},attack:{value:0},kind:{value:0},reach:{value:12},fieldSpan:{value:15.8}}
  const fieldGeometry=new T.PlaneGeometry(1,1);fieldGeometry.rotateX(-Math.PI*.5)
  // The lower edge of the lane is at Aster's feet; UV.y increases with distance.
  const uv=fieldGeometry.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setY(i,1-uv.getY(i))
  const field=drawEffect(fieldGeometry,fieldFragment,uniforms)
  const lance=drawEffect(new T.CylinderGeometry(1,1,1,12,1,true),beamFragment,uniforms)
  const particles=motes()
  effects.add(field,lance,particles)
  const castPoint=new T.Vector3(),endpoint=new T.Vector3(),direction=new T.Vector3(),up=new T.Vector3(0,1,0)
  let last=-1,lastX=0,lastZ=0,time=0
  function update(data,dt){
    const state=data[1850]|0,kind=data[1873]|0,phase=clamp(data[1857],0,1)
    const chapter=data[1875]|0,potion=chapter===1,escaping=chapter===3,drunk=chapter>=2,t=clamp(data[1877]||0,0,1)
    const growth=drunk?1:potion?smooth(4.15/6.75,1,t):0
    const casting=!potion&&(state===4||state===5),active=potion||(state>=1&&state<=8)
    portal.update(data)
    const escapeTime=escaping?data[1956]*7.4:0
    const gone=escaping&&escapeTime>=5.14
    root.visible=active&&!gone;effects.visible=casting
    if(gone){last=state;return}
    if(!active){last=state;return}
    if(!potion&&state===8&&last===8&&root.scale.x===1.14*(1+growth))return
    time+=Math.min(.12,dt)
    const x=data[1851],z=data[1852],dx=data[1853],dz=data[1854]
    const walk=escaping&&escapeTime>2.65?1:state===3&&dt>0&&last===3?clamp(Math.hypot(x-lastX,z-lastZ)/(dt*2.1),0,1):0
    root.position.set(x,state===2?.12*Math.sin(phase*Math.PI):0,z)
    if(dx||dz)root.rotation.y=Math.atan2(dx,dz)
    const collapse=potion?smooth(0,.15,t)*(1-smooth(.22,.46,t)):0
    const fall=escaping?.36*(1-smooth(.1,1.0,escapeTime)):potion?0:state===8?1:state===7?phase*phase*(3-2*phase):0
    root.rotation.z=fall*1.41+(state===6?.18*Math.sin(phase*Math.PI):0)
    root.position.y+=fall*.15;root.scale.setScalar(1.14*(1+growth))
    if(escaping&&escapeTime<2.65)mage.castPose('storm',escapeTime<1.8?1:2,escapeTime<1.8?escapeTime/1.8:(escapeTime-1.8)/.85)
    else mage.castPose(kind===0?'pierce':kind===1?'nova':'storm',state===4?1:state===5?2:0,phase)
    mage.update(time,dt,walk,state===5?1:0)
    mage.status(0,0,data[1863])
    if(potion){
      hips.position.y-=.13*collapse;torso.rotation.x+=.37*collapse
      head.rotation.x+=.29*collapse
      for(const [thigh,shin] of knees){thigh.rotation.x-=.56*collapse;shin.rotation.x+=1.00*collapse}
      draught.pose(t)
    }else draught.group.visible=false
    carrying.equip(draught.group.visible)
    if(focusGlow)focusGlow.visible=!draught.group.visible
    crown.visible=growth>.02
    if(crown.visible){
      crown.scale.setScalar(growth);crown.rotation.y=.035*Math.sin(time*.7)
      skin.material.emissive.r+=growth*.032;skin.material.emissive.g+=growth*.008
    }
    if(haloPhase!==(growth>.45)){
      haloPhase=growth>.45
      for(const halo of halos)halo.color.setHex(haloPhase?0xff9757:0xa5a0fc)
    }
    reflection=Math.max(0,reflection-dt*3.4)
    const wardTime=potion?0:data[1876]||0,warning=data[1878]||0
    mirror.visible=!potion&&!escaping&&(wardTime>0||reflection>.02||warning>0)
    if(mirror.visible){
      const u=mirror.material.uniforms
      if(freshHit){
        // The newest returning bolt starts closest to Aster. Freeze its
        // bearing at contact so the ripple stays put if the caster dodges.
        let nearest=Infinity
        for(let i=0;i<8;i++){
          const o=1880+i*9
          if(!data[o])continue
          const dx=data[o+5]-data[o+1],dz=data[o+6]-data[o+2],advance=dx*dx+dz*dz
          if(advance<nearest){
            nearest=advance;hitBearing.set(data[o+3]-data[o+1],data[o+4]-data[o+2])
          }
        }
        if(nearest===Infinity||hitBearing.lengthSq()<.00001)hitBearing.set(data[32]-x,data[33]-z)
        if(hitBearing.lengthSq()<.00001)hitBearing.set(0,1)
        hitBearing.normalize();freshHit=false
      }
      u.impact.value=reflection
      u.strength.value=Math.max(reflection,smooth(0,.25,wardTime),warning>0?.19+.13*Math.sin(time*16):0)
      mirror.rotation.y=time*.33
      const angle=root.rotation.y+mirror.rotation.y,c=Math.cos(angle),s=Math.sin(angle)
      u.hitAxis.value.set(c*hitBearing.x-s*hitBearing.y,.22,s*hitBearing.x+c*hitBearing.y).normalize()
    }
    if(state===1&&!potion){
      const beat=data[1870]||0
      head.rotation.x+=.05*Math.sin(time*1.9)+(beat===3?-.08:.035)
      head.rotation.y+=.09*Math.sin(time*1.1)
    }
    last=state;lastX=x;lastZ=z
    if(!casting)return
    const attack=state===5,ax=data[1860],az=data[1861],length=Math.max(.001,data[1864])
    uniforms.age.value=time;uniforms.phase.value=phase;uniforms.attack.value=+attack
    uniforms.kind.value=kind;uniforms.reach.value=length
    const line=kind===0
    field.visible=!line||length>.05;field.rotation.y=line?Math.atan2(ax,az):0
    // Keep the quad close to the outermost visible fringe, in world meters.
    const fieldSpan=kind===2?3.6:attack?2*(phase*7+.9):15.8
    uniforms.fieldSpan.value=fieldSpan
    field.scale.set(line?1.96:fieldSpan,1,line?length:fieldSpan)
    field.position.set(x+(line?ax*length*.5:0),.047,z+(line?az*length*.5:0))
    lance.visible=line&&attack&&length>.05
    particles.visible=state===4||kind===2
    if(lance.visible||(particles.visible&&kind!==2))mage.tip.getWorldPosition(castPoint)
    if(lance.visible){
      endpoint.set(x+ax*length,1.02,z+az*length)
      direction.subVectors(endpoint,castPoint)
      lance.position.lerpVectors(castPoint,endpoint,.5)
      const width=.09+.13*Math.sin(Math.PI*phase)
      lance.scale.set(width,direction.length(),width)
      lance.quaternion.setFromUnitVectors(up,direction.normalize())
    }
    if(particles.visible){
      if(kind===2)particles.position.set(x,.05,z)
      else particles.position.copy(castPoint)
      const u=particles.material.uniforms
      u.age.value=time;u.phase.value=phase;u.mode.value=kind===2?2:1
    }
  }
  function dispose(){
    portal.dispose();scene.remove(effects,root);mage.dispose()
    for(const material of halos)material.dispose()
    carrying.dispose();draught.dispose();crown.dispose()
    for(const m of [field,lance,particles,mirror,crown]){m.geometry.dispose();m.material.dispose()}
  }
  return {root,face,portal:portal.mesh,tip:mage.tip,reflect,update,speak:mage.speak,dispose}
}
