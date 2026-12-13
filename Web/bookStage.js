// The observatory overlooking Vesper Abbey. The dais is centered on the
// wizard, with a clear strip down -Z for the spell's flight and landing.
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import floor from './Art/abbey-floor.jpg'
import relief from './Art/abbey-floor-normal.jpg'
import stone from './Art/carved-stone.jpg'
import stoneRelief from './Art/carved-stone-normal.jpg'
import horizon from './Art/abbey-horizon.jpg'

const tau=Math.PI*2
const vec=(x,y,z)=>new T.Vector3(x,y,z)
function drawTexture(size,paint){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=size
  const g=canvas.getContext('2d')
  g.translate(size/2,size/2)
  paint(g)
  const map=new T.CanvasTexture(canvas)
  map.anisotropy=4
  map.colorSpace=T.SRGBColorSpace
  return map
}

// Bake fine divisions and tracery once so the etched brass stays crisp
// at grazing angles without hundreds of separate lines or meshes.
function astrolabe(g){
  const gold='#efa849',ivory='#ffe1a3',blue='#70bada'
  function stroke(color,width){
    g.strokeStyle=color;g.lineWidth=width;g.stroke()
  }
  function ring(r,color,width,x=0,y=0){
    g.beginPath();g.arc(x,y,r,0,tau);stroke(color,width)
  }
  function line(x,y,u,v,color,width){
    g.beginPath();g.moveTo(x,y);g.lineTo(u,v);stroke(color,width)
  }
  for(const r of [66,74,149,155,228,236,258,331,342,400,408,436,476,484])ring(r,gold,r%2?4:1.7)
  for(let i=0;i<192;i++){
    g.rotate(tau/192)
    line(0,438,0,i%4?450:470,i%4?gold:ivory,i%4?2:3)
  }
  for(let i=0;i<16;i++){
    g.rotate(tau/16)
    const length=i%2?312:391
    g.beginPath();g.moveTo(0,76);g.lineTo(-25,166);g.lineTo(0,length);g.lineTo(25,166);g.closePath()
    stroke(i%2?gold:ivory,2.5)
    line(0,189,0,length-8,gold,2)
    ring(6,blue,4,0,422)
    if(i%2){
      ring(24,blue,2,0,370)
      ring(14,ivory,3,0,370)
      ring(96,gold,1.5,0,228)
    }
  }
}

export function bookStage(scene){
  const root=new T.Group(),loader=new T.TextureLoader(),maps=[]
  const oldFog=scene.fog,oldBackground=scene.background
  root.name='The high observatory'
  scene.add(root)
  scene.fog=new T.FogExp2(0x24384d,.047)
  scene.background=new T.Color(0x162636)
  function texture(url,repeat=1,color=true){
    const map=loader.load(url)
    maps.push(map)
    if(color)map.colorSpace=T.SRGBColorSpace
    map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.setScalar(repeat)
    map.anisotropy=4
    return map
  }
  function mesh(geometry,material){
    const obj=new T.Mesh(geometry,material)
    root.add(obj)
    return obj
  }
  const clock={value:0}
  const panorama=texture(horizon)
  panorama.wrapS=T.MirroredRepeatWrapping;panorama.wrapT=T.ClampToEdgeWrapping
  const sky=mesh(new T.SphereGeometry(1,32,20),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,depthTest:false,uniforms:{panorama:{value:panorama}},
    vertexShader:`
      varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*ray,1.);
        gl_Position.z=gl_Position.w;
      }`,
    fragmentShader:`
      varying vec3 ray;
      uniform sampler2D panorama;
      void main(){
        vec3 d=normalize(ray);
        vec2 uv=vec2(.746+atan(d.x,-d.z)/3.141593,.47+asin(d.y)*1.42);
        vec3 c=texture2D(panorama,uv).rgb;
        c=mix(c*vec3(.69,.83,1.09),vec3(.006,.012,.038),smoothstep(.94,1.35,uv.y));
        c+=vec3(.012,.024,.04)*(1.-smoothstep(-.2,.12,d.y));
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }))
  sky.renderOrder=-99;sky.frustumCulled=false
  const paving=new T.MeshStandardMaterial({color:0x889bb2,map:texture(floor,4),
    normalMap:texture(relief,4,false),normalScale:new T.Vector2(.58,.58),roughness:.54,metalness:.12})
  const terrace=mesh(new T.CircleGeometry(8.35,64),paving)
  terrace.rotation.x=-Math.PI/2;terrace.position.z=-2.35
  const dial=drawTexture(1024,astrolabe)
  const falloff=drawTexture(128,g=>{
    const grad=g.createRadialGradient(0,0,0,0,0,63)
    grad.addColorStop(0,'white');grad.addColorStop(.23,'#ffffff99');grad.addColorStop(1,'#ffffff00')
    g.fillStyle=grad;g.fillRect(-64,-64,128,128)
  })
  maps.push(dial,falloff)
  function decal(texture,x,z,y,w,d,color,alpha,blend){
    const obj=mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({
      map:texture,color,transparent:true,opacity:alpha,depthWrite:false,blending:blend
    }))
    obj.rotation.x=-Math.PI/2;obj.position.set(x,y,z)
    return obj
  }
  decal(dial,0,0,.006,4.9,4.9,0xfce0ae,.54,T.AdditiveBlending)
  decal(dial,0,-5,.006,2.1,2.1,0x92bde8,.4,T.AdditiveBlending)
  const shade=decal(falloff,0,0,.012,1.9,1.52,0x000000,.94,T.NormalBlending)
  shade.renderOrder=1

  // Batch the fixed stone, metal and lamp hardware separately. Each
  // segment carries UVs in metres, so the carved shafts keep their scale.
  const masonry=[],brass=[],glow=[]
  function piece(parts,geometry,p,u=1,v=1){
    const uv=geometry.attributes.uv
    for(let j=0;j<uv.count;j++)uv.setXY(j,uv.getX(j)*u,uv.getY(j)*v)
    geometry.translate(p.x,p.y,p.z)
    parts.push(geometry)
  }
  function column(parts,p,y,bottom,top,height,sides=12){
    piece(parts,new T.CylinderGeometry(top,bottom,height,sides),
      vec(p.x,y,p.z),Math.max(.3,bottom*2.6),height*.6)
  }
  function arch(parts,a,b,bend,r){
    const curve=new T.QuadraticBezierCurve3(a,bend,b)
    piece(parts,new T.TubeGeometry(curve,12,r,8,false),vec(0,0,0),2,.52)
  }
  const lamps=[]
  function lamp(p){
    column(brass,p,1.34,.062,.23,.24)
    column(brass,p,1.48,.242,.242,.06)
    for(let j=0;j<5;j++){
      const v=vec(p.x+.13*Math.cos(j*tau/5),0,p.z+.13*Math.sin(j*tau/5))
      column(brass,v,1.58,.032,.009,.27,6)
      column(glow,v,1.6,.087,0,.32,6)
    }
    column(glow,p,1.71,.153,0,.57,7)
    const halo=new T.Sprite(new T.SpriteMaterial({map:falloff,blending:T.AdditiveBlending,
      color:0xff6b1a,transparent:true,depthWrite:false}))
    halo.position.set(p.x,1.71,p.z);root.add(halo);lamps.push(halo)
  }
  const point=(a,r,y=0)=>vec(Math.sin(a)*r,y,-2.35-Math.cos(a)*r)
  for(let i=0;i<8;i++){
    const a=(i+.5)*tau/8,b=a+tau/8,p=point(a,7.85)
    column(masonry,p,.22,.63,.63,.44,8)
    column(masonry,p,.55,.60,.39,.24)
    column(masonry,p,2.07,.35,.29,2.8)
    column(masonry,p,3.71,.32,.61,.5)
    for(const y of [.12,.41,.7,.85,3.24,3.48,3.97])column(brass,p,y,
      y<.5||y>3.9?.64:.385,y<.5||y>3.9?.64:.385,.05)
    for(let j=0;j<6;j++){
      const angle=j*tau/6,v=vec(p.x+.31*Math.sin(angle),0,p.z+.31*Math.cos(angle))
      column(masonry,v,2.09,.087,.073,2.84,8)
    }
    lamp(point(a,7.33))
    for(const end of [a,b]){
      const foot=point(end,7.85,3.92),peak=point((a+b)/2,7.25,6.85)
      const bend=foot.clone().lerp(peak,.17);bend.y=5.82
      arch(masonry,foot,peak,bend,.32)
      for(const v of [foot,peak,bend])v.y-=.31
      arch(brass,foot,peak,bend,.048)
    }
    for(const [y,height,width,group] of [[.24,.48,.39,masonry],[.49,.055,.46,brass],[.58,.13,.5,masonry]]){
      piece(group,new T.BoxGeometry(6.05,height,width).rotateY(-(a+b)/2),
        point((a+b)/2,7.25,y),2.6,.6)
    }
  }
  function batch(parts,material){
    mesh(mergeGeometries(parts),material)
    for(const geometry of parts)geometry.dispose()
  }
  batch(masonry,new T.MeshStandardMaterial({map:texture(stone),normalMap:texture(stoneRelief,1,false),
    color:0x828dac,roughness:.8}))
  batch(brass,new T.MeshStandardMaterial({color:0xb18348,metalness:.52,roughness:.39,emissive:0x261504}))
  batch(glow,new T.MeshBasicMaterial({color:new T.Color(5.2,1.7,.29)}))

  const moon=new T.DirectionalLight(0x97ceff,2.52),key=new T.DirectionalLight(0xffe2c2,1.8)
  moon.position.set(-4,5,-6);key.position.set(3,4,4)
  root.add(moon,key,new T.HemisphereLight(0xc3dfff,0x866351,1.48))
  const lights=[-1,0].map(i=>{
    const light=new T.PointLight(0xff9138,14,5)
    light.position.copy(point((i+.5)*tau/8,6.94,1.8));root.add(light)
    return light
  })

  // A faint moving field of sparks gives a sense of depth when idle.
  const sparks=new T.BufferGeometry(),seeds=[]
  for(let i=0;i<210;i++)seeds.push((i*3.93)%13-6.5,(i*1.283)%5.3,-(i*5.67)%8.8)
  sparks.setAttribute('position',new T.Float32BufferAttribute(seeds,3))
  const motes=new T.Points(sparks,new T.ShaderMaterial({
    uniforms:{time:clock},blending:T.AdditiveBlending,transparent:true,depthWrite:false,
    vertexShader:`
      uniform float time;
      varying float light;
      void main(){
        vec3 p=position;
        p.y=mod(p.y+time*.085,5.3);p.x+=.15*sin(time*.55+p.z);
        vec4 v=modelViewMatrix*vec4(p,1.);
        light=.14+.68*pow(abs(sin(time*.76+position.x*7.)),6.);
        gl_PointSize=clamp(22./max(1.,-v.z),1.,4.);
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`
      varying float light;
      void main(){
        float f=1.-smoothstep(.05,.5,length(gl_PointCoord-.5));
        gl_FragColor=vec4(1.,.74,.38,light*f);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }))
  root.add(motes)
  return {
    update(time){
      clock.value=time
      for(let i=0;i<lamps.length;i++){
        const flicker=1+.07*Math.sin(time*8+i*3)+.06*Math.sin(time*14+i*4)
        lamps[i].scale.setScalar(1.78*flicker)
        lamps[i].material.opacity=.72*flicker
        if(i<lights.length)lights[i].intensity=14*flicker
      }
    },
    dispose(){
      root.removeFromParent()
      root.traverse(o=>{
        if(o.isMesh||o.isPoints)o.geometry.dispose()
        if(o.material)o.material.dispose()
      })
      for(const map of maps)map.dispose()
      scene.background=oldBackground;scene.fog=oldFog
    }
  }
}
