import * as T from 'three'
import {sound} from './audio.js'
import layout from './orreryLayout.json'
import {shoreMap} from './orreryRoutes.js'

const base=3200,first=base+5,rows=3,stride=9
const draw=1,toll=2,echo=3
const {PI,sin,cos,min,max}=Math,tau=2*PI
const progress=(d,q)=>d[q+2]/(d[q+1]===draw?d[base+3]:d[q+1]===toll?d[base+4]:.38)
const actorIndex=(d,q)=>3+d[q]
const finish=`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`

// Static architecture and closed seals stop a peal. Clip each radial spoke
// once per cast (or gate change), keeping the floor cue out of safe rooms.
const gaps=[], spans=new WeakMap()
layout.gates.forEach((gate,i)=>{
  for(const gap of gate.openings){
    const x=gap.vertical?.4:gap.w*.5,z=gap.vertical?gap.w*.5:.4
    gaps.push([gap.cx-x,gap.cz-z,gap.cx+x,gap.cz+z,(1<<i)|(gap.from<0?0:1<<gap.from)])
  }
})
export function sight(x,z,dx,dz,range,d){
  const mask=d[24],map=shoreMap(d[3412]|0,mask)
  let obstacles=spans.get(map)
  if(!obstacles){
    obstacles=map.blocks.map(b=>[b.x-b.w*.5,b.z-b.d*.5,b.x+b.w*.5,b.z+b.d*.5,0]).concat(gaps)
    spans.set(map,obstacles)
  }
  const ix=1/(dx||.000001),iz=1/(dz||.000001)
  for(const [l,b,r,t,seals] of obstacles){
    if(seals&&(seals&mask)===seals)continue
    const xl=(l-x)*ix,xr=(r-x)*ix,zb=(b-z)*iz,zt=(t-z)*iz
    const near=max(min(xl,xr),min(zb,zt)),far=min(max(xl,xr),max(zb,zt))
    if(far>=near&&near>=0)range=min(near,range)
  }
  // Match the recessed gallery footprint in addGalleryColliders.
  for(let j=0;j<d[2048];j++){
    const p=2056+j*8
    if(d[p+5])continue
    const ox=d[p]-1.6*d[p+2]-x,oz=d[p+1]-1.6*d[p+3]-z
    const w=d[p+2]?1.6:1.4,h=d[p+2]?1.4:1.6
    const a=(ox-w)*ix,b=(ox+w)*ix,c=(oz-h)*iz,e=(oz+h)*iz
    const near=max(min(a,b),min(c,e)),far=min(max(a,b),max(c,e))
    if(far>=near&&near>=0)range=min(near,range)
  }
  return range
}

function pealMesh(scene,lite){
  const steps=lite?96:160,positions=[],indices=[]
  // Keep the disc close to the sloping seabed instead of cutting a
  // chord from its centre to the perimeter through the ramps.
  const rows=16, stride=rows+3
  for(let i=0;i<=steps;i++){
    const k=stride*i
    for(let j=0;j<=rows;j++){
      positions.push(0,0,0)
      if(!i||!j)continue
      const v=k+j
      if(j>1)indices.push(v-stride-1,v-stride,v)
      indices.push(v,v-1,v-stride-1)
    }
    positions.push(0,1,0,0,2,0)
    const v=k+rows+1
    if(i)indices.push(v-stride,v-stride+1,v+1,v+1,v,v-stride)
  }
  const geo=new T.BufferGeometry()
  const p=new T.Float32BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage)
  geo.setAttribute('position',p);geo.setIndex(indices)
  const dial={value:new T.Vector4()}
  const mesh=new T.Mesh(geo,new T.ShaderMaterial({
    uniforms:{dial},side:T.DoubleSide,forceSinglePass:true,transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 pos;
      varying float pressure;
      uniform vec4 dial;
      void main(){
        pos=position.xz;
        pressure=position.y;
        vec3 vertex=position;
        if(pressure>.5){
          float limit=length(pos);
          float theta=atan(pos.y,pos.x);
          float range=dial.y<1.5?limit:dial.w;
          pos=pos*(range/max(.001,limit));
          float height=.28+.14*sin(theta*24.+dial.z*17.)+.04*cos(16.*theta);
          if(dial.y<1.5)height*=.36;
          if(range>limit)height=0.;
          vertex=vec3(pos.x,(pressure-1.)*height,pos.y);
        }
        gl_Position=projectionMatrix*modelViewMatrix*vec4(vertex,1.);
      }`,
    fragmentShader:`
      uniform vec4 dial;
      varying vec2 pos;
      varying float pressure;
      void main(){
        float r=length(pos);
        float range=dial.x;
        float a=atan(pos.y,pos.x);
        float time=dial.z;
        float beats=cos(24.*a);
        float w=clamp(fwidth(r),.02,.16);
        vec3 gold=vec3(1.9,.92,.28);
        vec3 coral=vec3(1.75,.047,.11);
        if(pressure>.5){
          float plume=1.-smoothstep(1.,2.,pressure);
          vec3 dye=dial.y>2.5?vec3(.02,1.6,.82):coral;
          float comb=pow(max(0.,cos(48.*a)),4.);
          gl_FragColor=vec4(mix(dye,gold,comb*.6),plume*(.55+.38*comb));
        }else if(dial.y<1.5){
          // The outer boundary holds still. Three narrowing rings draw
          // toward the diver while its clock face winds backwards.
          float rim=1.-smoothstep(.09,.09+w,range-r);
          float scale=smoothstep(.76,.84,beats)*(1.-smoothstep(.42,.48,range-r));
          float band=abs(fract(r*.38+time*1.5)-.5);
          float wire=1.-smoothstep(.012,.016+w*.32,band);
          float hand=smoothstep(.94,.997,cos(a+time*6.283));
          float glow=smoothstep(.55,1.,time);
          float alpha=.13+.13*glow+.32*hand+.57*wire+.76*rim+.75*scale;
          gl_FragColor=vec4(mix(coral,gold,max(hand*wire,scale)),min(1.,alpha));
        }else{
          float gap=dial.w-r;
          float edge=1.-smoothstep(.035,.07+w,abs(gap));
          float ripples=.5+.5*cos(20.*gap-.22*beats);
          float behind=dial.y>2.5?-gap:gap;
          float trail=smoothstep(-.08,.08,behind)*(1.-smoothstep(0.,1.2,behind))*ripples;
          float alpha=max(edge,.74*trail);
          vec3 tone=dial.y>2.5?vec3(.04,1.4,1.4):coral;
          gl_FragColor=vec4(mix(tone,gold,.5*edge*edge),alpha);
        }
        ${finish}
      }`
  }))
  mesh.frustumCulled=false;mesh.renderOrder=4;mesh.visible=false
  scene.add(mesh)
  let last=-1
  return (d,q)=>{
    if(!q){mesh.visible=false;return}
    const x=d[q+4],z=d[q+5],range=d[base+2],t=progress(d,q),phase=d[q+1]
    const shape=(d[3412]<<6)|d[24]
    if(!mesh.visible||last!==shape||x!==mesh.position.x||z!==mesh.position.z){
      last=shape;mesh.position.set(x,.072,z)
      for(let i=0;i<=steps;i++){
        const a=tau*i/steps,dx=cos(a),dz=sin(a),len=sight(x,z,dx,dz,range,d)
        for(let k=1;k<=rows;k++)p.setXYZ(stride*i+k,len*dx*k/rows,0,len*dz*k/rows)
        for(let k=1;k<=2;k++)p.setXYZ(stride*i+rows+k,len*dx,k,len*dz)
      }
      p.needsUpdate=true
    }
    mesh.visible=true
    dial.value.set(range,phase,t,phase===toll?range*t:d[q+7]*(1-t))
  }
}

function onDial(d,x,z){
  for(let j=0;j<7;j++){
    if(j&&!(d[24]&(1<<(j-1))))continue
    const p=2151+j*3
    if((x-d[p])**2+(z-d[p+1])**2<=d[2146]**2)return true
  }
  return false
}
export function bellDiverHUD(g,d,x,y,half=0,seat=0){
  if(!d[base]||d[9])return
  const width=half?min(half-96,282):270
  for(let j=0;j<rows;j++){
    const q=first+j*stride,phase=d[q+1]
    if(!phase||!d[q]||d[36+actorIndex(d,q)*16]<=0)continue
    for(let i=0;i<(half?2:1);i++){
      const p=32+i*16
      if(d[p+4]<=0||phase!==echo&&(d[q+6]&(1<<(half?i:seat))))continue
      const dx=d[p]-d[q+4],dz=d[p+1]-d[q+5],r=Math.hypot(dx,dz),range=d[base+2]
      if(r>range+.02||sight(d[q+4],d[q+5],dx,dz,1,d)<.999)continue
      const sec=(phase===draw?d[base+3]:0)-d[q+2]+r/range*d[base+4]
      if(phase!==echo&&sec<0)continue
      const left=i?2*half-x-width+12:x
      const prefix=half?'P'+(i+1)+' · ':''
      const action=sec<=.5?'Jump now':onDial(d,d[p],d[p+1])?'Jump to reflect':'Jump or retreat'
      const label=phase===echo?'Toll reversed':'Bell Diver · '+action+'   '+sec.toFixed(1)+' s'
      g.save();g.textAlign='left';g.font='600 16px Barlow'
      g.fillStyle='#250f24de';g.fillRect(left-6,y-18,width,27)
      g.fillStyle=phase===echo?'#a4ffed':'#ffc4ae'
      g.fillText(prefix+label,left,y,width-12)
      g.fillRect(left-6,y+6,width*(phase===echo?1:max(0,1-sec/(d[base+3]+d[base+4]))),3)
      g.restore()
    }
  }
}

export function bellDivers(scene,lite){
  const peal=pealMesh(scene,lite),gear=diverGear(scene,lite)
  const wearer=new Int16Array(rows)
  let previous=0
  return function update(d,actors,dt){
    let current=0
    for(let j=0;j<rows;j++){
      const q=first+j*stride
      // A kill releases its simulation slot before the short fall animation
      // finishes. Keep the rig dressed unless it has already been recycled.
      const i=d[q]?actorIndex(d,q):wearer[j],a=actors[i]
      if(!i||!a||a.type!==2||!a.root.visible||d[3600+i-4]>0){wearer[j]=0;continue}
      if(!d[q]||d[36+16*i]<=0){
        if(a.fall>0)gear.fit(a,d,0,i)
        else wearer[j]=0
        continue
      }
      wearer[j]=i
      gear.fit(a,d,q,i)
      if(d[q+1])current=q
    }
    gear.finish(d)
    peal(d,current)
    const phase=current?d[current+1]:0
    if(phase!==previous&&phase){
      if(phase===draw)sound('diverGather',1,d[base+3])
      if(phase===toll)sound('diverRelease')
      if(phase===echo)sound('diverReverse')
    }
    previous=phase
  }
}

// One rigid batch follows the neck, a second carries the counterweights
// attached to the spine. Each batch shares a draw across all three divers.
function fittings(lite){
  const pos=[],norm=[],colors=[],detail=[],indices=[]
  const tint=new T.Color(),v=new T.Vector3()
  const sides=lite?14:24
  function part(g,color,x=0,y=0,z=0,kind=0){
    const start=detail.length
    const p=g.attributes.position,n=g.attributes.normal
    tint.setHex(color)
    for(let i=0;i<p.count;i++){
      pos.push(p.getX(i)+x,p.getY(i)+y,p.getZ(i)+z)
      norm.push(n.getX(i),n.getY(i),n.getZ(i))
      colors.push(tint.r,tint.g,tint.b);detail.push(kind)
    }
    if(g.index)for(let i=0;i<g.index.count;i++)indices.push(g.index.getX(i)+start)
    else for(let i=0;i<p.count;i++)indices.push(start+i)
    g.dispose()
  }
  function arc(path,radius,color,kind=0){
    const points=path.map(a=>new T.Vector3(...a))
    const curve=new T.CatmullRomCurve3(points)
    part(new T.TubeGeometry(curve,(lite?2:3)*points.length,radius,lite?4:6,false),color,0,0,0,kind)
  }
  function wire(a,b,r,color,kind=0){
    const start=new T.Vector3(...a),end=new T.Vector3(...b),delta=end.clone().sub(start)
    const g=new T.CylinderGeometry(r,r,delta.length(),lite?5:7)
    const rot=new T.Quaternion().setFromUnitVectors(v.set(0,1,0),delta.normalize())
    g.applyQuaternion(rot)
    const mid=start.add(end).multiplyScalar(.5)
    part(g,color,mid.x,mid.y,mid.z,kind)
  }
  function pin(x,y,z,r,color,kind=0){
    part(new T.IcosahedronGeometry(r,0),color,x,y,z,kind)
  }
  function ring(x,y,z,r,w,color,tilt=0,yaw=0,kind=0){
    part(new T.TorusGeometry(r,w,lite?4:6,sides).rotateX(tilt).rotateY(yaw),color,x,y,z,kind)
  }
  function finish(){
    const g=new T.BufferGeometry()
    g.setIndex(indices)
    for(const [id,list,size] of [['position',pos,3],['normal',norm,3],['ink',colors,3],['mark',detail,1]])
      g.setAttribute(id,new T.Float32BufferAttribute(list,size))
    g.setAttribute('signal',new T.InstancedBufferAttribute(new Float32Array(4*rows),4))
    return g
  }
  return {part,arc,wire,pin,ring,finish,sides}
}

const brass=0xe7a34a,bright=0xffdf9a,copper=0xa04422,deep=0x49232a,iron=0x162139
const verdigris=0x207978,agate=0x09303b,pearl=0xa9eee1
function divingBell(lite){
  const {part,arc,wire,pin,ring,finish,sides}=fittings(lite)
  // Large flared lip casts a dark line over the cuirass. The front window
  // stands proud of the bronze shell like a clock mounted in a porthole.
  const profile=[[0,-.108],[.326,-.108],[.343,-.091],[.331,-.065],[.286,-.047],
    [.26,.025],[.264,.132],[.246,.231],[.215,.279],[.151,.333],[.08,.358],[0,.363]]
  part(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),sides),copper)
  ring(0,-.086,0,.335,.019,brass,PI/2)
  ring(0,-.036,0,.283,.02,deep,PI/2)
  ring(0,-.01,0,.27,.009,bright,PI/2)
  ring(0,.262,0,.23,.014,brass,PI/2)
  ring(0,.346,0,.119,.016,brass,PI/2)
  ring(0,.406,0,.068,.018,brass)
  part(new T.CylinderGeometry(.066,.101,.047,sides),iron,0,.363,0)
  for(let j=0;j<8;j++){
    const a=tau*(j+.5)/8,c=cos(a),s=sin(a)
    if(s<.6)arc(profile.slice(4,-1).map(([r,y])=>[r*c,y,r*s]),.012,brass)
    pin(.312*c,-.048,.312*s,.017,bright)
  }
  const cy=.122
  part(new T.CylinderGeometry(.19,.213,.107,sides).rotateX(PI/2),deep,0,cy,.228)
  ring(0,cy,.25,.193,.032,brass)
  ring(0,cy,.28,.176,.017,copper)
  part(new T.SphereGeometry(.177,sides,10).scale(1,1,.3),agate,0,cy,.27,2.25)
  ring(0,cy,.303,.151,.009,bright)
  ring(0,cy,.32,.123,.006,pearl,0,0,1)
  // A turning hand sweeps over fixed hour marks inside the grille.
  for(let j=0;j<12;j++){
    const a=tau*j/12,c=cos(a),s=sin(a)
    pin(.198*c,cy+.198*s,.278,.014,j%3?copper:bright)
    wire([.133*c,cy+.133*s,.32],[.149*c,cy+.149*s,.32],.005,brass)
  }
  wire([0,cy-.041,.337],[0,cy+.12,.337],.008,bright,2)
  pin(0,cy,.344,.041,pearl,1)
  for(const s of [-1,1]){
    wire([s*.058,cy-.137,.331],[s*.058,cy+.137,.331],.009,brass)
    part(new T.CylinderGeometry(.075,.094,.094,sides).rotateZ(s*-PI/2),verdigris,s*.278,.106,0)
    ring(s*.324,.106,0,.073,.011,brass,0,PI/2)
    pin(s*.328,.106,0,.035,pearl,1)
    arc([[s*.30,.12,-.02],[s*.365,.059,-.136],[s*.33,-.09,-.235],[s*.15,-.23,-.295]],.032,iron)
  }
  return finish()
}

function cuirass(lite){
  const {part,arc,wire,pin,ring,finish,sides}=fittings(lite)
  for(const s of [-1,1]){
    // Twin air bottles and their corroded brass clamps.
    const x=.139*s
    part(new T.CylinderGeometry(.103,.11,.58,sides),verdigris,x,.19,-.29)
    for(const y of [-.099,.478])part(new T.SphereGeometry(.105,sides,6),deep,x,y,-.29)
    for(const y of [-.068,.01,.36,.456])ring(x,y,-.29,.107,.016,brass,PI/2)
    for(const offset of [-.046,.046])wire([x+offset,.012,-.387],[x+offset,.36,-.387],.009,deep)
    wire([x,.086,-.398],[x,.29,-.398],.009,pearl,1)
    wire([x,.49,-.29],[x,.62,-.29],.034,copper)
    arc([[x,.53,-.28],[.27*s,.566,-.15],[.28*s,.53,.13],[.18*s,.41,.219],[s*.034,.23,.245]],.035,iron)
    arc([[.25*s,.495,.183],[.21*s,.419,.234],[.035*s,.23,.267]],.01,brass)
    for(let j=0;j<(lite?3:7);j++){
      const y=.38-j*.06
      part(new T.OctahedronGeometry(.014).scale(.71,2.4,1),pearl,s*(.348+.065*sin(j*2)),y,.164+.127*cos(j*4),3+j*.132+s*.037)
    }
  }
  ring(0,.254,.251,.089,.017,brass)
  part(new T.OctahedronGeometry(.07).scale(.8,1.35,.73),pearl,0,.254,.256,1)
  for(let j=0;j<4;j++)ring(0,.159-.042*j,.243,.023,.007,j%2?copper:brass,0,j%2?1:0)
  return finish()
}

const gearVertex=`
  attribute vec3 ink;
  attribute float mark;
  attribute vec4 signal;
  uniform float seconds;
  varying vec3 n,toEye,tint,locus;
  varying float light;
  varying vec4 controls;
  void main(){
    vec3 p=position;
    if(mark==2.){
      float a=.38*seconds+signal.x*6.283;
      p.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*(p.xy-vec2(0.,.122))+vec2(0.,.122);
    }
    vec4 world=instanceMatrix*vec4(p,1.);
    if(mark>2.5){
      float age=fract(seconds*.96+mark);
      world.y-=2.6*age*age;
    }
    light=mark;
    locus=p;
    n=mat3(instanceMatrix)*normal;
    toEye=cameraPosition-world.xyz;
    tint=ink;
    controls=signal;
    gl_Position=projectionMatrix*viewMatrix*world;
  }
`
const gearFragment=`
  varying vec3 n,toEye,tint,locus;
  varying float light;
  varying vec4 controls;
  uniform float seconds,shore;
  void main(){
    vec3 N=normalize(n),V=normalize(toEye);
    vec3 sun=normalize(vec3(.61,.92,-.62));
    vec3 H=normalize(V+sun);
    float rim=pow(max(0.,1.-abs(dot(V,N))),3.);
    float freckles=sin(dot(locus,vec3(73.,91.,80.)))*sin(dot(locus,vec3(56.,47.,96.)));
    float salt=smoothstep(.41,.91,freckles);
    float nubs=sin(430.*locus.x-137.*locus.z)*sin(396.*locus.y+166.*locus.z);
    vec3 metal=mix(tint,vec3(.014,.18,.152),.76*salt);
    float worn=dot(metal,vec3(.33,.53,.14));
    vec3 age=shore==1.?vec3(.31,.87,.82):shore==2.?vec3(1.18,.62,.27):
      shore==3.?vec3(.87,.96,1.17):vec3(.91,.72,.54);
    metal=mix(metal,worn*age,shore==3.?.73:shore==2.?.46:.56);
    metal*=.78+.17*freckles+.21*nubs;
    vec3 color=metal*(.5+.34*N.y+.83*max(0.,dot(sun,N)));
    color+=age*.32*max(0.,N.y)*rim;
    color+=vec3(.98,.8,.57)*pow(max(0.,dot(H,N)),27.)*(.92+.24*nubs);
    float charge=controls.x;
    vec3 core=mix(vec3(.04,1.32,1.12),vec3(2.42,.064,.045),smoothstep(.0,.35,charge));
    core=mix(core,vec3(.11,2.,1.2),controls.y);
    color+=core*(.04+charge*(.3+.18*sin(seconds*21.)))*rim;
    if(light>.5&&light<1.5)color=core*(1.+.28*charge);
    else if(light>2.5)color=vec3(.36,1.12,1.67);
    else if(light>2.1){
      // Curved dark glass, a bright reflection of the horizon and light
      // leaking from the winding escapement underneath the clock face.
      vec3 reflected=reflect(-V,N);
      float sky=smoothstep(-.22,.42,reflected.y);
      float horizon=1.-smoothstep(.0,.08,abs(reflected.y-.24));
      float radial=length(locus.xy-vec2(0.,.122));
      color=vec3(.006,.012,.034)+vec3(.013,.051,.079)*(sky+2.*horizon);
      color+=core*(.04+.18*charge)*(1.-smoothstep(.02,.17,radial));
    }else if(light>1.5)color+=vec3(1.2,.58,.23);
    color=mix(color,vec3(.23,.65,1.),controls.z*.44)+controls.w*vec3(.31,.078,.056);
    gl_FragColor=vec4(color,1.);
    ${finish}
  }
`
function diverGear(scene,lite){
  const seconds={value:0},shore={value:0}
  const metal=new T.ShaderMaterial({uniforms:{seconds,shore},vertexShader:gearVertex,fragmentShader:gearFragment})
  const helm=new T.InstancedMesh(divingBell(lite),metal,rows)
  const harness=new T.InstancedMesh(cuirass(lite),metal,rows)
  for(const m of [helm,harness]){
    m.userData.horde=true
    m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    m.frustumCulled=false;m.visible=false
    scene.add(m)
  }
  let count=0
  return {
    fit(a,d,q,i){
      const p=32+16*i,phase=q?d[q+1]:0,t=phase?progress(d,q):0
      const charge=phase===draw?.26+.74*t:phase===toll?1-t:0
      const head=a.tip.parent,body=head.parent
      if(phase){
        // Brace into the intake, then let the pressure kick the mask back.
        const hold=phase===draw?min(1,5*t):phase===toll?max(0,1-4*t):0
        const snap=phase===toll?sin(PI*min(1,3*t)):0
        const fold=phase===echo?sin(t*PI):0
        body.rotation.x+=.29*hold-.45*snap+.28*fold
        head.rotation.x-=.36*hold+.21*snap
        for(const s of [-1,1]){
          const arm=body.getObjectByName('arm'+s)
          arm.rotation.x-=.56*hold+.25*snap
          arm.rotation.z+=s*(.88*hold+.65*snap)
        }
      }
      head.updateWorldMatrix(true,false)
      helm.setMatrixAt(count,head.matrixWorld)
      harness.setMatrixAt(count,body.matrixWorld)
      for(const m of [helm,harness])
        m.geometry.attributes.signal.setXYZW(count,charge,phase===echo?1:0,min(1,d[p+10]*5),min(1,d[p+9]*8))
      count++
    },
    finish(d){
      seconds.value=d[10];shore.value=d[3412]
      for(const m of [helm,harness]){
        m.count=count;m.visible=!!count
        if(count){m.instanceMatrix.needsUpdate=true;m.geometry.attributes.signal.needsUpdate=true}
      }
      count=0
    }
  }
}
