import * as T from 'three'
import {countdownDial,timedBurst} from './timedBurst.js'
import {firstBurstDelay,operations} from '../Server/creation.mjs'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

const tau=2*Math.PI,rad=tau/360,clamp=x=>Math.min(1,Math.max(0,x))
const prototypes=new Map()

// Unit solids shared on the CPU. Scale is baked into the mesh, so a parent's
// dimensions never stretch its descendants or change the distance to a joint.
function normalizeSolid(g){
  g.center()
  g.computeBoundingBox()
  const size=g.boundingBox.getSize(new T.Vector3())
  g.scale(1/size.x,1/size.y,1/size.z)
  return g
}

// Shape-preserving Hermite curves keep both loft radii and animated scales
// within the authored endpoints even with unevenly spaced sections or keys.
function curveTangents(rows,hold=false){
  const last=rows.length-1
  const slopes=rows.slice(1).map((row,i)=>row.map((value,j)=>(value-rows[i][j])/(row[0]-rows[i][0])))
  return rows.map((row,i)=>{
    if(i===0||i===last)return hold?row.map(()=>0):slopes[i?last-1:0]
    return slopes[i].map((a,j)=>{
      const b=slopes[i-1][j]
      return a*b>0?2*a*b/(a+b):0
    })
  })
}

function loft(rows){
  const sides=20,steps=3,last=rows.length-1,tangents=curveTangents(rows)
  const vertices=[],indices=[]
  function ring([y,x,z,rx,rz]){
    const start=vertices.length/3
    for(let k=0;k<sides;k++){
      const theta=tau*k/sides
      vertices.push(x+rx*Math.cos(theta),y,z+rz*Math.sin(theta))
      if(!start)continue
      const a=start+k,b=start+(k+1)%sides
      indices.push(a-sides,a,b-sides,b-sides,a,b)
    }
  }
  for(let i=0;i<last;i++){
    const dy=rows[i+1][0]-rows[i][0]
    for(let k=0;k<steps;k++){
      const t=k/steps,u=1-t
      ring(rows[i].map((a,j)=>a*u*u*(1+2*t)+rows[i+1][j]*t*t*(1+2*u)
        +dy*t*u*(u*tangents[i][j]-t*tangents[i+1][j])))
    }
  }
  ring(rows[last])
  // Copy the rim positions exactly, splitting the normals at the flat ends.
  for(const end of [0,last]){
    const [y,x,z]=rows[end],center=vertices.length/3,start=end*steps*sides*3
    vertices.push(x,y,z,...vertices.slice(start,start+sides*3))
    for(let k=0;k<sides;k++){
      const a=center+1+k,b=center+1+(k+1)%sides
      indices.push(center,end?b:a,end?a:b)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return normalizeSolid(g)
}

function solid(kind){
  if(prototypes.has(kind))return prototypes.get(kind)
  let g
  switch(kind){
    case 'orb':g=new T.SphereGeometry(.5,18,12);break
    case 'box':g=new RoundedBoxGeometry(1,1,1,1,.105);break
    case 'cone':g=new T.ConeGeometry(.5,1,14);break
    case 'ring':g=new T.TorusGeometry(.45,.05,8,40);break
    case 'cylinder':g=new T.CylinderGeometry(.5,.5,1,20);break
    case 'crystal':
    case 'blade':{
      const blade=kind==='blade'
      const profile=blade?[[0,-.5],[.4,-.42],[.23,.27],[0,.5]]:[[0,-.5],[.46,-.2],[.5,.15],[0,.5]]
      g=new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),blade?4:7).toNonIndexed()
      g.computeVertexNormals()
      break
    }
    case 'star':
    case 'wing':{
      const wing=kind==='wing',outline=new T.Shape()
      if(wing){
        // Swept leading edge and a scalloped trailing edge, hinge at x = 0.
        outline.moveTo(0,-.08)
        outline.quadraticCurveTo(.31,-.64,1,-.4)
        for(const [x,y] of [[.74,.03],[.83,-.01],[.52,.27],[.59,.25],[.25,.46],[.29,.4],[0,.23]])outline.lineTo(x,y)
      }else for(let i=0;i<10;i++){
        const r=i%2?.229:.5
        outline[i?'lineTo':'moveTo'](r*Math.sin(i*tau/10),r*Math.cos(i*tau/10))
      }
      outline.closePath()
      g=new T.ExtrudeGeometry(outline,{depth:.07,bevelSize:.015,bevelThickness:.035,bevelSegments:1,curveSegments:7})
      if(wing)g.rotateX(-Math.PI/2)
      break
    }
    case 'flame':{
      g=new T.SphereGeometry(.5,13,12)
      const p=g.attributes.position
      for(let i=0;i<p.count;i++){
        const t=p.getY(i)+.5,k=1.25-1.19*t
        p.setXYZ(i,p.getX(i)*k+.16*t*Math.sin(7*t),t-.5,p.getZ(i)*k)
      }
      g.computeVertexNormals()
      break
    }
    default:throw Error('Unknown summon part')
  }
  normalizeSolid(g)
  if(kind==='wing')g.translate(.5,0,0)
  prototypes.set(kind,g)
  return g
}

// Compile once per rig. Sampling uses elapsed simulation time, with no
// incremental state, so late frames, paused play and replays agree.
function trackSampler(keys){
  const last=keys.length-1,tangents=curveTangents(keys,true),out=new Float64Array(8)
  return age=>{
    if(age<=keys[0][0])return keys[0]
    if(age>=keys[last][0])return keys[last]
    let i=0,hi=last
    while(hi-i>1){
      const mid=(i+hi)>>1
      if(age>keys[mid][0])i=mid
      else hi=mid
    }
    const a=keys[i],b=keys[i+1],dt=b[0]-a[0],t=(age-a[0])/dt,u=1-t
    for(let j=1;j<8;j++)
      out[j]=a[j]*u*u*(1+2*t)+b[j]*t*t*(1+2*u)+dt*t*u*(u*tangents[i][j]-t*tangents[i+1][j])
    return out
  }
}

function authoredPose(joints,tracks){
  const rest=[0,0,0,0,0,0,0,1]
  for(const [part,keys] of tracks)joints[part].sample=trackSampler(keys)
  return age=>{
    for(const j of joints){
      const row=j.sample?j.sample(age):rest
      j.pivot.position.set(j.x+row[1],j.y+row[2],j.z+row[3])
      j.pivot.rotation.set(j.rx+row[4]*rad,j.ry+row[5]*rad,j.rz+row[6]*rad)
      // Scale the attachment point, not just its bone. Cap cumulative
      // scale to keep even a deeply nested rig within the same 4x budget.
      const inherited=j.parent<0?1:joints[j.parent].worldScale
      const scale=inherited?Math.max(0,Math.min(row[7],4/inherited)):1
      j.worldScale=scale*inherited
      j.pivot.scale.setScalar(scale)
    }
  }
}

// Frame one complete cycle in the Spellbook. Sample the same transforms as
// the renderer without allocating a second mesh or scanning skinned vertices.
export function artBounds(design){
  if(!design?.tracks)return null
  const parentRoot=new T.Object3D(),joints=[],layers=new Map(design.scaling?.layers)
  parentRoot.scale.setScalar(design.scale??1)
  const flight=design.program.some(([op])=>op==='fly')
  if(flight)parentRoot.position.y=1.23
  for(const [parent,kind,,x,y,z,w,h,d,rx=0,ry=0,rz=0] of design.parts){
    const pivot=new T.Object3D(),anchor=joints[parent]?.pivot??parentRoot
    anchor.add(pivot)
    const hidden=joints[parent]?.hidden||(layers.get(joints.length)??0)>(design.cost??100)
    const box=!hidden&&kind!=='joint'&&new T.Box3().setFromCenterAndSize(
      new T.Vector3(kind==='wing'?w/2:0,0,0),new T.Vector3(w,h,d))
    joints.push({parent,pivot,hidden,box,x,y,z,rx:rx*rad,ry:ry*rad,rz:rz*rad})
  }
  const pose=authoredPose(joints,design.tracks)
  const bounds=new T.Box3(),part=new T.Box3()
  const span=design.loop||Math.max(...design.tracks.map(([,keys])=>keys.at(-1)[0]))
  for(let i=0;i<=24;i++){
    pose(span*i/24)
    parentRoot.updateMatrixWorld()
    for(const {pivot,box,worldScale} of joints){
      if(box&&worldScale>.001)bounds.union(part.copy(box).applyMatrix4(pivot.matrixWorld))
    }
  }
  return bounds.isEmpty()?null:bounds
}

// Pack the artist's palette images into one sRGB texture. Leave a white
// texel for plain parts so they can share the same material and draw call.
function textureAtlas(design){
  const size=512,tiles=new Map()
  const data=new Uint8Array(size*size*4).fill(255)
  const rgb=design.palette.map(c=>parseInt(c.slice(1),16))
  let x=0,y=1,line=0
  for(const [color,w,pixels] of [...design.skins].sort((a,b)=>b[2].length/b[1]-a[2].length/a[1])){
    const h=pixels.length/w
    if(x+w>size){x=0;y+=line;line=0}
    tiles.set(color,[x,y,w,h])
    for(let i=0;i<pixels.length;i++){
      const p=4*((y+Math.floor(i/w))*size+x+i%w),c=rgb[pixels[i]]
      data[p]=c>>16;data[p+1]=c>>8;data[p+2]=c
    }
    x+=w;line=Math.max(line,h)
  }
  const map=new T.DataTexture(data,size,size)
  map.colorSpace=T.SRGBColorSpace
  map.magFilter=map.minFilter=T.LinearFilter
  map.needsUpdate=true
  return {map,tiles,size}
}

// One draw for the entire creation. Each vertex belongs to a single bone.
function assemble(design,accent){
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.45,metalness:.18})
  const energy={value:1}
  material.onBeforeCompile=shader=>{
    shader.uniforms.spiritColor={value:accent}
    shader.uniforms.spiritLight=energy
    shader.vertexShader='attribute float shine;varying float vShine;\n'+shader.vertexShader.replace(
      '#include <color_vertex>','#include <color_vertex>\nvShine=shine;')
    shader.fragmentShader='uniform vec3 spiritColor;uniform float spiritLight;varying float vShine;\n'+shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      float edge=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
      totalEmissiveRadiance+=diffuseColor.rgb*(.11+spiritLight*vShine);
      totalEmissiveRadiance+=edge*(spiritColor*.32+vec3(.08))*spiritLight;`)
  }
  const geometry=new T.BufferGeometry(),mesh=new T.SkinnedMesh(geometry,material)
  const atlas=design.skins&&textureAtlas(design),uv=[]
  if(atlas){
    material.map=atlas.map
    material.addEventListener('dispose',()=>atlas.map.dispose())
  }
  const joints=[],bones=[],positions=[],normals=[],colors=[],shine=[],bind=[],weights=[],indices=[]
  // Generated shapes live only during this assembly, never in the shared cache.
  const layers=new Map(design.scaling?.layers)
  const profiles=(design.profiles??[]).map(loft)
  const palette=design.palette.map(c=>new T.Color(c)),v=new T.Vector3()
  for(const [parent,kind,index,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0,motion='still',amount=0,hz=0,phase=0] of design.parts){
    const pivot=new T.Group(),bone=new T.Bone()
    const anchor=parent<0?mesh:joints[parent].pivot
    anchor.add(pivot)
    pivot.add(bone)
    const hidden=joints[parent]?.hidden||(layers.get(joints.length)??0)>(design.cost??100)
    joints.push({hidden,parent,pivot,bone,x,y,z,rx:rx*rad,ry:ry*rad,rz:rz*rad,motion,amount,hz:hz*tau,phase:phase*rad,kind})
    if(hidden||kind==='joint')continue
    const shape=kind.startsWith('profile')?profiles[Number(kind.slice(7))]:solid(kind)
    const {position,normal}=shape.attributes,offset=positions.length/3
    const tile=atlas?.tiles.get(index)
    const color=tile?new T.Color(0xffffff):palette[index],radiance=kind==='flame'?1.8:kind==='ring'||kind==='star'?.87:kind==='crystal'?.55:index===1?.24:0
    for(let j=0;j<position.count;j++){
      const h=position.getY(j)+.5,k=.61+.51*h
      positions.push(position.getX(j)*sx,position.getY(j)*sy,position.getZ(j)*sz)
      v.set(normal.getX(j)/sx,normal.getY(j)/sy,normal.getZ(j)/sz).normalize()
      normals.push(v.x,v.y,v.z)
      if(atlas){
        const [x,y,w,d]=tile??[0,0,1,1]
        const u=shape.attributes.uv?.getX(j)??(.5+Math.atan2(position.getZ(j),position.getX(j))/tau)
        const t=shape.attributes.uv?.getY(j)??h
        uv.push((x+.5+clamp(u)*(w-1))/atlas.size,(y+.5+(1-clamp(t))*(d-1))/atlas.size)
      }
      colors.push(color.r*k,color.g*k,color.b*k)
      shine.push(radiance*(kind==='flame'?1.6-h:.55+.65*h))
      bind.push(bones.length,0,0,0)
      weights.push(1,0,0,0)
    }
    for(let j=0;j<(shape.index?.count??position.count);j++)indices.push(offset+(shape.index?shape.index.getX(j):j))
    bones.push(bone)
  }
  geometry.setIndex(indices)
  if(atlas)geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geometry.setAttribute('shine',new T.Float32BufferAttribute(shine,1))
  geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(bind,4))
  geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
  const rig=new T.Skeleton(bones,bones.map(()=>new T.Matrix4()))
  mesh.bind(rig,new T.Matrix4())
  geometry.addEventListener('dispose',()=>rig.dispose())
  mesh.frustumCulled=false
  mesh.castShadow=mesh.receiveShadow=true
  if(design.tracks)return {mesh,pose:authoredPose(joints,design.tracks)}
  function pose(age,flash){
    energy.value=1+.14*Math.cos(age*5)+flash*.75
    for(const j of joints){
      const {motion,pivot,bone,amount,phase}=j
      const wave=amount*Math.sin(age*j.hz+phase)
      pivot.position.set(j.x,j.y+(motion==='bob'?wave:0),j.z+(motion==='strike'?amount*flash:0))
      pivot.rotation.set(j.rx+(motion==='pitch'?wave*rad:0),
        j.ry+(motion==='yaw'?wave*rad:motion==='spin'?age*amount*rad+phase:0),
        j.rz+(motion==='roll'?wave*rad:0))
      if(motion==='pulse')bone.scale.setScalar(Math.max(.05,1+wave))
      if(j.kind==='flame'){
        bone.scale.y=(motion==='pulse'?bone.scale.x:1)*(1+.1*Math.sin(age*14+phase))
        bone.rotation.z=.1*Math.sin(age*8+phase)
      }
    }
  }
  return {mesh,pose}
}

// A single soft-edged floor sigil doubles as a contact shadow and effect radius.
function sigil(root,accent){
  const uniforms={tint:{value:accent},time:{value:0},energy:{value:0}}
  const material=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 p;
      void main(){
        p=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 p;
      uniform vec3 tint;
      uniform float time,energy;
      void main(){
        float r=length(p),a=atan(p.y,p.x)+time*.64;
        float width=max(.008,fwidth(r));
        float outer=1.-smoothstep(0.,width*1.5,abs(r-.92));
        float band=1.-smoothstep(.02,.02+width,abs(r-.83));
        float bars=smoothstep(.43,.6,cos(30.*a))*band;
        float arc=1.-smoothstep(.0,width*1.2,abs(r-.74-.074*sin(6.*a)));
        float ink=outer+bars+arc+smoothstep(.66,.92,r)*(1.-smoothstep(.92,.99,r))*.32;
        float shade=.46*(1.-smoothstep(.1,.82,r));
        gl_FragColor=vec4(mix(vec3(.018,.013,.026),tint,clamp(ink*2.,0.,1.)),
                           clamp(ink*energy+shade,0.,1.));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const disc=new T.Mesh(new T.PlaneGeometry(2,2),material)
  disc.rotation.x=-Math.PI/2
  disc.position.y=.045
  root.add(disc)
  return (age,birth,fade,energy,radius,x,z)=>{
    uniforms.time.value=age
    uniforms.energy.value=fade*(.35+.55*energy)
    disc.position.set(x,.045,z)
    disc.scale.setScalar(Math.max(.01,radius*birth*fade))
  }
}

// Draw all launch sparks and action strokes together, even for a large burst.
function strokes(root,accent){
  const geometry=new T.BufferGeometry()
  const positions=new T.BufferAttribute(new Float32Array(96*12*3),3).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('position',positions)
  const mat=new T.MeshBasicMaterial({color:accent.clone().lerp(new T.Color(0xffffff),.24),
    blending:T.AdditiveBlending,transparent:true,depthWrite:false,side:T.DoubleSide})
  mat.forceSinglePass=true
  const mesh=new T.Mesh(geometry,mat)
  mesh.frustumCulled=false
  root.add(mesh)
  let count=0
  // Two crossed ribbons for each glint, so strokes hold up from overhead.
  const dir=new T.Vector3(),u=new T.Vector3(),v=new T.Vector3()
  function line(x,y,z,X,Y,Z,width){
    dir.set(X-x,Y-y,Z-z).normalize()
    if(Math.abs(dir.y)>.95)u.set(0,dir.z,-dir.y)
    else u.set(-dir.z,0,dir.x)
    u.normalize().multiplyScalar(width)
    v.crossVectors(dir,u)
    for(let i=0;i<2;i++){
      const d=i?u:v
      positions.setXYZ(count++,x-d.x,y-d.y,z-d.z)
      positions.setXYZ(count++,x+d.x,y+d.y,z+d.z)
      positions.setXYZ(count++,X+d.x,Y+d.y,Z+d.z)
      positions.setXYZ(count++,x-d.x,y-d.y,z-d.z)
      positions.setXYZ(count++,X+d.x,Y+d.y,Z+d.z)
      positions.setXYZ(count++,X-d.x,Y-d.y,Z-d.z)
    }
  }
  return (age,op,energy,radius,x,z,strength)=>{
    mesh.visible=energy>.01
    if(!mesh.visible)return
    count=0
    mat.opacity=energy*(.55+.45*strength)
    const progress=1-energy
    if(op==='strike'||op==='chain'){
      let a=0,b=.9,c=0
      for(let i=1;i<=11;i++){
        const k=i/11,jitter=op==='chain'&&i<11?.24:0
        const X=x*k+Math.sin(18*i+age*61)*jitter,Z=z*k+Math.sin(i*7)*jitter
        const Y=.9+.24*Math.sin(k*Math.PI)+Math.sin(i*5+age*70)*jitter
        line(a,b,c,X,Y,Z,op==='chain'?.035:.06*(1.2-k))
        a=X;b=Y;c=Z
      }
    }
    for(let i=0;i<24;i++){
      const angle=i*tau/24+age*.87,s=Math.sin(angle),c=Math.cos(angle)
      const phase=(i*.618034)%1
      if(op==='rain'){
        const d=radius*Math.sqrt(phase)
        const h=Math.max(.05,6*(energy+phase*.4-.37))
        line(x+s*d,h,z+c*d,x+s*d+.16,h+.83,z+c*d,.027)
      }else if(op==='shield'){
        // Meridians joining the ward's perimeter to a luminous raised crown.
        const r=radius*(.75+.25*progress),height=Math.min(4,r+.65)
        const step=tau/24
        line(s*r,.12,c*r,Math.sin(angle+step)*r,.12,Math.cos(angle+step)*r,.033)
        if(i%3===0)for(let j=0;j<7;j++){
          const a=j*tau/28,b=(j+1)*tau/28,d=Math.cos(a)*r,D=Math.cos(b)*r
          line(s*d,.12+Math.sin(a)*height,c*d,s*D,.12+Math.sin(b)*height,c*D,.02)
        }
      }else if(op==='heal'){
        const d=phase*radius,h=.15+progress*2.5+phase*.4
        line(s*d,h,c*d,s*d,h+.33,c*d,.028)
        line(s*d-.12,h+.18,c*d,s*d+.12,h+.18,c*d,.029)
      }else if(op==='mark'){
        const d=radius*(.95-.19*progress),h=.1+progress*1.8
        line(s*d,h,c*d,Math.sin(angle+.11)*d,h+.25,Math.cos(angle+.11)*d,.027)
        line(s*d,h,c*d,Math.sin(angle-.11)*d,h+.25,Math.cos(angle-.11)*d,.027)
      }else if(!op){
        const d=.85+.24*Math.sin(angle*5),h=progress*(1.6+phase)
        line(s*d,h,c*d,s*d,h+.52*phase,c*d,.019)
      }else if(op==='strike'||op==='chain'){
        const d=.15+1.2*progress,h=.18+phase
        line(x+s*d,.87+h*d,z+c*d,x+s*(d+.2),.87+h*(d+.2),z+c*(d+.2),.021)
      }else{
        const r=radius*(op==='pull'?energy:progress)
        const d=r*(.73+.27*phase),h=.11+(op==='frost'?1.25:.44)*phase
        line(s*d,.09,c*d,s*r,h,c*r,op==='frost'?.051:.025)
        if(op==='push'||op==='pull'){
          const arc=angle+tau/24
          line(s*r,.45,c*r,Math.sin(arc)*r,.45,Math.cos(arc)*r,.051)
        }
      }
    }
    positions.needsUpdate=true
    geometry.setDrawRange(0,count)
  }
}

export function createdArt(design,sound){
  const root=new T.Group(),accent=new T.Color(design.palette[1])
  root.userData.levelOnSlope=true
  const {mesh,pose}=assemble(design,accent)
  root.add(mesh)
  const airborne=design.program.some(([op])=>op==='fly')
  const field=design.program.some(([op])=>op==='cataclysm'||op==='slowTime')&&new T.Mesh(
    new T.CircleGeometry(1,72),new T.ShaderMaterial({
      transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
      uniforms:{clock:{value:0},fire:{value:0},tint:{value:accent}},
      vertexShader:`varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 p; uniform float clock,fire; uniform vec3 tint;
        void main(){
          float r=length(p),a=atan(p.y,p.x);
          float ripple=.5+.5*cos(62.*r-clock*4.);
          float ridge=abs(sin(11.*a+sin(38.*r+clock)+sin(4.*a+20.*r)));
          float edge=smoothstep(.94,.995,r);
          float light=mix(pow(ripple,10.),exp(-17.*ridge)*r,fire);
          vec3 color=mix(vec3(.18,.63,1.),mix(tint,vec3(1.,.28,.04),.58),fire);
          gl_FragColor=vec4(color,.045+.58*light+.25*edge);
          #include <colorspace_fragment>
        }`}))
  if(field){root.add(field);field.rotation.x=-Math.PI/2;field.position.y=.09}
  const dome=design.program.some(([op])=>op==='barrier'||op==='reflect')&&new T.Mesh(
    new T.SphereGeometry(1,48,20,0,tau,0,Math.PI/2),
    new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
      uniforms:{tint:{value:accent},clock:{value:0}},
      vertexShader:`varying vec3 pt;void main(){pt=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec3 pt;uniform vec3 tint;uniform float clock;
        void main(){
          float arc=sin(12.*atan(pt.x,pt.z)+clock*1.4+pt.y*5.);
          float crest=pow(max(0.,cos(28.*pt.y-3.*clock+.6*arc)),18.);
          float glow=.04+.55*exp(-12.*pt.y)+.23*crest*(.6+.4*arc);
          gl_FragColor=vec4(tint,glow);
          #include <colorspace_fragment>
        }`}))
  if(dome)root.add(dome)
  function ward(data,offset,age){
    const op=operations[data?.[offset]]
    if(airborne)mesh.position.y=1+.23*Math.sin(age*3.6)
    if(field){
      field.visible=op==='cataclysm'||op==='slowTime'
      field.material.uniforms.clock.value=age
      field.material.uniforms.fire.value=Number(op==='cataclysm')
      field.scale.setScalar(data?.[offset+5]||1)
    }
    if(!dome)return
    dome.visible=op==='barrier'||op==='reflect'
    if(!dome.visible)return
    const r=op==='reflect'?1.75:data[offset+5]
    dome.scale.set(r,Math.max(2.4,r*.65),r)
    dome.material.uniforms.clock.value=age
  }
  if(design.tracks){
    mesh.scale.setScalar(design.scale??1)
    const dial=design.countdown&&firstBurstDelay(design.program)>0?countdownDial(root,firstBurstDelay(design.program),sound):null
    return {root,update(t,life,attack,flash,data,offset){
      const age=Math.max(0,design.duration-life)
      ward(data,offset,age)
      const artAge=age*(design.tempo??1)
      pose(design.loop?artAge%design.loop:artAge)
      dial?.(age)
    }}
  }
  const timed=timedBurst(root,design,sound)
  const seal=!timed&&sigil(root,accent),emit=!timed&&strokes(root,accent)
  return {root,update(t,life,attack,flash,data,offset){
    const age=Math.max(0,design.duration-life),fade=clamp(life*3)
    const rise=clamp(age*2.6),birth=rise*rise*(3-2*rise)
    const power=clamp(flash/.3),opIndex=data?.[offset],op=operations[opIndex]
    mesh.scale.setScalar(Math.max(.001,birth*fade)*(design.scale??1))
    ward(data,offset,age)
    pose(age,power)
    if(timed)return timed(age,mesh)
    const rotation=root.rotation.y,s=Math.sin(rotation),c=Math.cos(rotation)
    const dx=(data?.[offset+2]??root.position.x)-root.position.x
    const dz=(data?.[offset+3]??root.position.z)-root.position.z
    const x=c*dx-s*dz,z=s*dx+c*dz
    const reach=data?.[offset+5]??1,strength=(data?.[offset+4]??100)/100
    // A short command can end before its flash. Don't treat the following
    // seek range or orbit radius as an area attack in that case.
    const impact=power>0&&opIndex>=operations.indexOf('strike')
    const area=op!=='strike'&&op!=='chain'
    const radius=impact&&area?Math.max(.5,reach):.77+.58*(1-birth)
    seal(age,birth,fade,Math.max(power,1-birth),radius,impact&&op==='rain'?x:0,impact&&op==='rain'?z:0)
    emit(age,impact?op:null,impact?power:1-birth,radius,x,z,strength)
  }}
}
