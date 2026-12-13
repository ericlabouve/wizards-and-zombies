// Ivara's burial grove. All paths and instance buffers belong to one cast.
// The centreline is also the attachment skeleton for thorns, leaves and fruit.
import * as T from 'three'
const {sin,cos,PI,min,max,pow}=Math, tau=PI*2, spiral=2.39996323
const unit=x=>min(1,max(0,x))
function ease(x){x=unit(x);return x*x*(3-2*x)}
const fract=x=>x-Math.floor(x)
const vec=()=>new T.Vector3()
const mint=0x8fffab,gold=0xffbc3b,cream=0xffefa6,fern=0x46db69,lime=0xc5fc43

// Folded, curved leaf blades, with a raised midrib, rippled edges and
// graduated translucent-looking tips. A corolla uses rounder, cupped petals.
function blade(petal){
  const pos=[],rgb=[],uv=[],index=[],rows=10,cols=[-1,-.92,-.5,-.055,0,.055,.5,.92,1]
  for(let i=0;i<=rows;i++){
    const u=i/rows,h=sin(PI*u),w=petal?.32*pow(h,.55)*(.6+.8*u):.24*pow(h,.85)*(1.14-.47*u)
    for(let j=0;j<cols.length;j++){
      const v=cols[j],e=Math.abs(v),k=pos.length/3
      pos.push(w*v*(1+.075*cos(i*PI)),u+.046*h*e,
        (petal?.41*u*u-.13*u:.16*h-.14*u*u)+.095*h*e*e+.023*h*cos(i*PI)*e-.034*h*(1-e))
      uv.push(.5+.5*v,u)
      const light=(.24+.68*u+.27*h+.12*v+.12*cos(i*PI+e))*(j===4?1.6:e===1?1.46:1)
      rgb.push(light*(petal?1:.52+.43*u),light,light*(.77+.23*e))
      if(i&&j)index.push(k-10,k-9,k,k-10,k,k-1)
    }
  }
  const g=surface(pos,rgb,index)
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  return g
}
// Lateral veins bend toward the tip, where they merge into a gilt edge.
// Bake once when the cast is born, then mipmap to avoid shimmer at range.
function leafVeins(){
  const size=64,pixels=new Uint8Array(size*size*4)
  for(let i=0;i<size*size;i++){
    const u=(Math.floor(i/size)+.5)/size,v=Math.abs(2*((i%size+.5)/size)-1)
    const line=Math.abs(fract(7*u-.62*v-.34*v*v)-.5)
    const vein=max(1-ease(v*17),1-ease(line*13),ease((v-.918)*11))
    const tissue=.63+.11*cos(27*u-9*v)+.076*cos(39*v+u*7)+.055*sin(39*u+v*16)
    pixels[4*i]=255*min(1,tissue+.87*vein)
    pixels[4*i+1]=255*min(1,tissue+.36*vein)
    pixels[4*i+2]=255*min(1,tissue+.09*vein)
    pixels[4*i+3]=255
  }
  const map=new T.DataTexture(pixels,size,size)
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true;map.needsUpdate=true
  return map
}
function thorn(){
  const pos=[],rgb=[],index=[]
  for(let i=0;i<=7;i++){
    const u=i/7,r=.25*(1-u)*(1-u*.68)
    for(let j=0;j<8;j++){
      const a=tau*j/8,k=i*8+j,b=i*8+(j+1)%8,shade=.31+.23*sin(a)+u*u*1.45
      pos.push(cos(a)*r,u,sin(a)*r+.31*u*u)
      rgb.push(shade,shade*(.42+.58*u),shade*(.5+.5*u))
      if(i)index.push(k-8,k,b,b,b-8,k-8)
    }
  }
  return surface(pos,rgb,index)
}
function surface(pos,rgb,index){
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  geometry.setIndex(index)
  return geometry
}
function kernel(){
  const g=new T.SphereGeometry(1,14,10),pos=g.attributes.position,rgb=[]
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
    const r=(1-.23*y)*(i%15%2?.93:1),s=.66+.29*y+.26*z+.17*x+(i%15%2?0:.23)
    pos.setXYZ(i,x*r,y,z*r)
    rgb.push(s,s,s)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  return g
}
// Soft radial falloff projected on the soil, independent of scene lights.
function pool(){
  const pos=[],rgb=[],index=[]
  for(let i=0;i<=7;i++){
    const u=i/7
    for(let j=0;j<32;j++){
      const k=32*i+j,b=32*i+(j+1)%32,l=(1-u)*(1-u)
      pos.push(u*cos(tau*j/32),0,u*sin(tau*j/32));rgb.push(l,l,l)
      if(i)index.push(k-32,k,b,b,b-32,k-32)
    }
  }
  return surface(pos,rgb,index)
}
// Per-cast maximums, including the most crowded case of twelve snares.
const budget=[null,
  [86,65,13,0,1,136,220], [145,0,0,420,13,290,1320],
  [610,330,90,0,7,150,825], [138,0,33,32,1,257,352],
  [90,0,26,0,1,164,260], [50,250,10,90,11,245,160],
  [171,0,0,0,9,432,513], [37,0,18,9,1,39,211],
  [119,0,136,112,9,320,848]
]
function nursery(root,slot){
  const batches=[],matrix=new T.Matrix4(),turn=new T.Quaternion(),twist=new T.Quaternion()
  const pos=vec(),dir=vec(),scale=vec(),up=new T.Vector3(0,1,0),color=new T.Color()
  function batch(shape,capacity,add=false,map=null){
    const mat=new T.MeshBasicMaterial({map,vertexColors:!!shape.attributes.color,side:T.DoubleSide,transparent:true,
      depthWrite:!add,blending:add?T.AdditiveBlending:T.NormalBlending})
    mat.forceSinglePass=true
    const mesh=new T.InstancedMesh(shape,mat,capacity)
    mesh.frustumCulled=false
    mesh.renderOrder=add?6:3
    mesh.setColorAt(0,color)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.instanceColor.setUsage(T.DynamicDrawUsage)
    batches.push(mesh);root.add(mesh)
    return (x,y,z,dx,dy,dz,w,h,d,roll,tint,intensity=1)=>{
      if(h<=.0001||w<=.0001)return
      dir.set(dx,dy,dz).normalize()
      turn.setFromUnitVectors(up,dir).multiply(twist.setFromAxisAngle(up,roll))
      matrix.compose(pos.set(x,y,z),turn,scale.set(w,h,d))
      mesh.setMatrixAt(mesh.count,matrix)
      mesh.setColorAt(mesh.count++,color.setHex(tint).multiplyScalar(intensity))
    }
  }
  const [leaves,petals,fruitCount,thorns,lights,sparks,capacity]=budget[slot]
  const leaf=batch(blade(false),leaves,false,leafVeins())
  const petal=petals&&batch(blade(true),petals)
  const fruit=fruitCount&&batch(kernel(),fruitCount),barb=thorns&&batch(thorn(),thorns)
  const light=batch(pool(),lights,true),spark=batch(new T.OctahedronGeometry(1),sparks,true)
  function ground(x,z,r,tint,power){
    light(x,.032,z,0,1,0,r,1,r,0,tint,power)
  }
  function mote(x,y,z,s,tint,k=3){
    spark(x,y,z,0,1,0,s*.76,s*1.05,s*.76,0,tint,k)
  }
  function rosette(x,y,z,s,a,tint=cream){
    if(s<=0)return
    for(let j=0;j<5;j++){
      const b=a+tau*j/5
      petal(x,y,z,cos(b),.25-.6*sin(b),sin(b),s,s,s,b,tint,1.45)
    }
    fruit(x,y+.12*s,z+.15*s,0,1,0,.31*s,.26*s,.31*s,0,gold,2)
  }

  // Sweep all strokes into one indexed mesh, transporting a local frame
  // down each branch so a curl never flips its illuminated seam.
  const sides=10
  const geo=new T.BufferGeometry(),index=new Uint16Array(capacity*sides*6)
  const xyz=new T.BufferAttribute(new Float32Array(capacity*sides*3),3).setUsage(T.DynamicDrawUsage)
  const rgb=new T.BufferAttribute(new Float32Array(capacity*sides*3),3).setUsage(T.DynamicDrawUsage)
  for(let i=0,k=0;i<capacity-1;i++)for(let j=0;j<sides;j++){
    const a=i*sides+j,b=i*sides+(j+1)%sides
    index[k++]=a;index[k++]=b;index[k++]=a+sides
    index[k++]=b;index[k++]=b+sides;index[k++]=a+sides
  }
  geo.setAttribute('position',xyz);geo.setAttribute('color',rgb);geo.setIndex(new T.BufferAttribute(index,1))
  const material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true})
  material.forceSinglePass=true
  const mesh=new T.Mesh(geo,material)
  mesh.frustumCulled=false;mesh.renderOrder=2;root.add(mesh)
  const path=Array.from({length:97},vec),width=new Float32Array(path.length)
  const side=vec(),normal=vec(),tangent=vec(),sap=new T.Color()
  const cs=[],sn=[],shade=[]
  for(let j=0;j<sides;j++){cs.push(cos(tau*j/sides));sn.push(sin(tau*j/sides))}
  for(let i=0;i<97;i++)shade.push(.8+.2*cos(i*.54))
  let rings=0
  function stem(n,bark=0x457523,vein=lime,light=1){
    color.setHex(bark);sap.setHex(vein).multiplyScalar(light)
    for(let i=0;i<=n;i++){
      const p=path[i]
      tangent.subVectors(path[min(i+1,n)],path[max(i-1,0)]).normalize()
      if(i===0)side.set(Math.abs(tangent.x)<.92?1:0,0,Math.abs(tangent.x)<.92?0:1)
      normal.crossVectors(side,tangent).normalize()
      side.crossVectors(tangent,normal)
      const twist=.16*i,c=cos(twist),s=sin(twist),r=width[i],tip=.42*pow(i/n,5)
      for(let j=0;j<sides;j++){
        const k=rings*sides+j,a=cs[j]*c-sn[j]*s,b=cs[j]*s+sn[j]*c
        const dx=side.x*a+normal.x*b,dy=side.y*a+normal.y*b,dz=side.z*a+normal.z*b
        // Zero-width first/last rings separate strokes without extra indices.
        const w=(i===0||i===n)?0:r*(j%2?1:.86)
        xyz.setXYZ(k,p.x+dx*w,p.y+dy*w,p.z+dz*w)
        const v=.61+.32*dy+.26*dz+.11*dx+(j%2?.19:-.14)
        const f=(j===1?.65:j===6?.39:.012)*shade[i]+tip
        rgb.setXYZ(k,v*color.r+sap.r*f,v*color.g+sap.g*f,v*color.b+sap.b*f)
      }
      rings++
    }
  }
  function frame(draw){
    return (t,p)=>{
      rings=0
      for(let i=0;i<batches.length;i++)batches[i].count=0
      draw(t,p)
      for(let i=0;i<batches.length;i++){
        const m=batches[i];m.visible=m.count>0
        if(m.visible)m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true
      }
      mesh.visible=rings>0;geo.setDrawRange(0,max(0,rings-1)*sides*6)
      xyz.needsUpdate=rgb.needsUpdate=true
    }
  }
  return {root,leaf,petal,barb,fruit,ground,mote,spark,rosette,path,width,stem,frame}
}

// Two amulets of living wood grow from the same root, meet above the
// antlers, and open into little white flowers. Pollen carries the heal out.
function heartwood(g,{first,radius}){
  const {leaf,path,width,stem,ground,mote,rosette}=g
  const z0=first?-2.88:-.52,span=first?1.02:1.28
  return (t,p)=>{
    const growth=ease(t/.73),pulse=1+.045*sin(11*t),lift=.32*ease((p-.58)/.42)
    ground(0,z0,3.2,mint,.64)
    for(let j=0;j<4;j++){
      const sign=j%2?1:-1
      for(let i=0;i<=54;i++){
        const u=i/54,a=u*PI*growth,b=10*a+(j<2?0:PI),r=sin(a)
        const x=span*sign*r*r*r*pulse+.062*cos(b)
        const y=(17-13*cos(a)-5*cos(2*a)+2*cos(3*a)-cos(4*a))*.086
        path[i].set(x,y+.04+lift+.055*sin(b),z0+.14*sin(b)+.16*r)
        width[i]=(j<2?.081:.038)*(1-u*.57)*growth
        const s=.33*ease((growth-u*.83)*8)*(.86+.21*sin(a*5+t))
        if(j<2&&i%4===2)leaf(x,path[i].y,path[i].z,sign*cos(a)*1.6,.35-sin(3*a),.4,s,s,s,a+sign*.5,fern,1.45)
        if(j<2&&i%9===0&&i)rosette(x,path[i].y,path[i].z+.037,s*.52,a)
      }
      stem(54,j<2?0x39792b:0x9e650b,j<2?mint:gold,j<2?.73:2.8)
      const q=path[54]
      mote(q.x,q.y,q.z,.075*growth,cream,5)
    }
    rosette(0,2.025+lift,z0+.16,.24*ease((t-.5)*4)*pulse,t*.8)
    for(let i=0;i<128;i++){
      const u=fract(i*.437+t*.57),a=i*spiral+u*2.9
      const r=(.35+1.26*fract(i*.433))*(1+.3*sin(t*5-u*PI))
      mote(r*cos(a),u*3.2,z0+r*sin(a),.023*sin(PI*u)*growth,i%3?mint:cream)
    }
    for(let i=0;i<54;i++){
      const u=unit((p-.13-.16*fract(i*.45))*1.7),a=i*spiral+u*.32,r=.3+radius*u*u
      const s=.33*sin(PI*u)
      leaf(r*cos(a),.19+.41*sin(PI*u),r*sin(a),cos(a),.48,sin(a),s,s,s,t*4+a,i%2?lime:mint,2)
    }
  }
}

function briar(g,{target,targets,radius}){
  const {path,width,stem,barb,leaf,mote,ground}=g
  const victims=targets.length?targets:[target]
  return (t,p)=>{
    const rise=ease(t*2.7),release=ease((p-.84)*6.25)
    ground(target.x,target.z,radius*1.2,fern,.42*rise)
    // Creeping runners race out from the point of impact.
    for(let j=0;j<10;j++){
      for(let i=0;i<=23;i++){
        const u=i/23,v=u*rise,a=tau*j/10+.26*sin(7*v+j),r=radius*v
        const x=target.x+r*cos(a),z=target.z+r*sin(a),h=unit((rise-u*.6)*3)
        path[i].set(x,.04+.19*pow(sin(10*v),2),z);width[i]=.11*(1-u*.74)*rise
        if(i%4===3){
          const s=h*(.39+.15*cos(i*j))
          barb(x,path[i].y,z,-.4*cos(a),1,-.4*sin(a),s,s,s,a,0xff8741,1.5)
        }
      }
      stem(23,0x40340a,0xade927,.5)
    }
    for(let j=0;j<min(12,victims.length);j++){
      const q=victims[j],grow=ease((t-j*.011)*2.3),height=max(1.5,q.y*1.42)
      ground(q.x,q.z,1.4,lime,.31)
      for(let k=0;k<2;k++){
        for(let i=0;i<=44;i++){
          const u=i/44,v=u*grow,a=v*(k?11:-10)+j*2+k*PI+t*.75
          const r=.43+.065*k+.085*cos(13*v+j)+.65*(1-grow)+.62*pow(1-v,6)
          const x=q.x+r*cos(a),y=v*height*(1-.67*release)-.05,z=q.z+r*sin(a)
          path[i].set(x,y,z);width[i]=(.092+.014*sin(v*10+t*6))*(1-u*.5)*grow
          const s=(.31+.093*sin(i*3.8))*(1-u*.43)*grow
          if(i%3===0)barb(x,y,z,cos(a),.44,sin(a),s,s*1.2,s,-a,0xff674b,1.65)
          if(i%7===3)leaf(x,y,z,cos(a+.44),.75,sin(a+.44),s,s*1.35,s,a,fern)
          if(i%4===0)mote(x,y,z,.029*grow,cream)
        }
        stem(44,0x456017,k?lime:0xff9f2f,.86)
      }
    }
  }
}

function orchard(g,{radius,book}){
  const {path,width,stem,fruit,leaf,petal,mote,rosette,ground}=g
  const r=radius,treeCount=book?4:6
  return (t,p)=>{
    const grow=ease(t*1.6),wind=t*1.45,fade=1-ease((p-.93)*14)
    ground(0,0,r*1.35,0x34ff98,(.21+.05*cos(4*PI*t))*grow)
    // Low interlaced roots show precisely where the healing garden ends.
    for(let j=0;j<2;j++){
      for(let i=0;i<=96;i++){
        const u=i/96,a=tau*u*grow,d=r+.095*cos(12*a+PI*j)
        path[i].set(d*cos(a),.088+.058*sin(12*a+PI*j),d*sin(a))
        width[i]=(j?.028:.054)*grow
        if(i%3===0){
          const s=.34*grow*(.8+.2*sin(wind+i))
          leaf(path[i].x,.095,path[i].z,cos(a+j*PI),.83,sin(a+j*PI),s,s,s,a,fern,1.5)
        }
      }
      stem(96,j?0x968944:0x205729,j?gold:mint,1.6)
    }
    for(let j=0;j<treeCount;j++){
      // Leave an open path back toward the chase camera.
      const a=-.08-j*1.005,baseX=r*.76*cos(a),baseZ=r*.76*sin(a)
      const growth=ease((t-.07*j)*1.38),height=(1.86+.32*sin(j*2.4))*growth
      ground(baseX,baseZ,2,mint,.4*growth)
      for(let i=0;i<=20;i++){
        const u=i/20
        path[i].set(baseX+.19*sin(5*u)*growth,u*height-.06,baseZ+.14*sin(u*6+j)*growth)
        width[i]=(.235-.14*u+.12*pow(1-u,7))*growth
      }
      stem(20,0x684422,0xffca3f,.45)
      for(let b=0;b<6;b++){
        const angle=b*spiral+j,h=b%3*.16+.55,reach=(.8+.22*cos(3*b))*ease((t-.32-.07*j)*1.75)
        const startX=baseX+.19*sin(5*h)*growth,startZ=baseZ+.14*sin(h*6+j)*growth
        const sway=.11*sin(wind+j+b)
        for(let i=0;i<=13;i++){
          const u=i/13,l=reach*(u+.17*sin(PI*u))
          path[i].set(startX+l*cos(angle)+sway*u*u,height*h+reach*(u-.17*sin(PI*u)+.32*u*(b%2)),startZ+l*sin(angle))
          width[i]=(.107-.099*u)*growth
        }
        stem(13,0x5f4018,0x85ce47,.32)
        // Leaf sprays, blossoms and pendant, lantern-like golden apples.
        const q=path[13],open=reach*ease((t-.48-.07*j)*2.7)*fade
        for(let i=0;i<15;i++){
          const v=i*spiral,tilt=i/8-.96,s=(.73+.2*sin(i*4))*open
          const x=q.x+.13*open*cos(v),z=q.z+.13*open*sin(v),y=q.y+.28*tilt
          leaf(x,y,z,cos(v),tilt+.15*sin(wind+v),sin(v),s*1.46,s,s,v+wind*.11,
            i%3===0?0x96bc23:i%3===1?0x269953:0x58a637,1.02)
          if(i%7===0&&b%2)rosette(x+.29*cos(v),y+.12,z+.29*sin(v),.155*open,v)
        }
        const apple=path[10],s=.148*open*(1+.12*sin(PI*4*t+j))
        fruit(apple.x,apple.y-s,apple.z,.06,1,sway,s,1.2*s,s,0,0xff7924,2.53)
        mote(apple.x,apple.y-2*s,apple.z,.38*s,cream,4)
      }
      for(let i=0;i<27;i++){
        const u=fract(.3*t+i*.63),v=i*spiral+wind*.4,d=.35+fract(i*.37)
        const x=baseX+cos(v)*d,z=baseZ+sin(v)*d,y=2.66*(1-u),s=.14*sin(PI*u)*growth
        if(i%3)mote(x,y,z,.21*s,mint)
        else petal(x,y,z,cos(v),sin(i+wind),sin(v),s,s,s,t*3+i,cream)
      }
    }
  }
}

// A ribbed pod opens at the target. Each seed has its own ballistic arc
// and spins out two barbed wings before it strikes the ground.
function seedburst(g,{origin,target,radius}){
  const {fruit,leaf,barb,spark,mote,ground,stem,path,width}=g
  const centre=vec()
  return t=>{
    const flight=1-pow(1-unit(t/.29),2),burst=unit((t-.28)/.78),crack=ease(burst*4)
    centre.lerpVectors(origin,target,flight);centre.y+=.65*sin(PI*flight)
    const {x,y,z}=centre,core=(.12+flight*.36)*(1-crack)
    fruit(x,y,z,0,1,0,core,core*1.27,core,t*8,gold,2.8)
    for(let j=0;j<10;j++){
      const a=j*tau/10+t*4,r=.19*flight+crack*.9,s=(.2+flight*.76)*(1-burst)
      leaf(x+r*cos(a),y-core,z+r*sin(a),cos(a)*crack,1-1.44*crack,sin(a)*crack,s,s*1.34,s,PI*.5-a,fern)
    }
    if(!burst)return
    ground(x,z,radius*1.29,gold,.72*(1-burst))
    for(let i=0;i<32;i++){
      const a=i*spiral,v=unit((burst-.1*fract(i*.56))*1.25),r=radius*(.49+.51*fract(i*.38))
      const h=.14+1.61*fract(i*.559),u=1-pow(1-v,1.85),dx=cos(a),dz=sin(a)
      const X=x+r*u*dx,Z=z+r*u*dz,Y=y*(1-v)+4*h*v*(1-v)
      const s=(.142+.069*cos(i*9))*(1-ease((v-.73)/.27)),dy=(4*h*(1-2*v)-y)/r
      fruit(X,Y,Z,dx,dy,dz,s*.6,s*1.5,s*.6,0,gold,3)
      barb(X,Y,Z,dx,dy,dz,s*1.86,s*3,s*1.86,t*10,0xff9144,2.12)
      for(let j=0;j<2;j++){
        const b=a+j*PI+t*8
        leaf(X,Y,Z,-dx+.77*cos(b),-dy+.74*sin(b),-dz+.6*sin(b),s*1.7,s*2.25,s,b,i%2?0x72e828:0xa3f848)
      }
      for(let j=1;j<=6;j++){
        const f=max(0,v-j*.018),l=r*(1-pow(1-f,1.85))
        mote(x+l*dx,y*(1-f)+4*h*f*(1-f),z+l*dz,s*(.32-j*.035),j%2?gold:mint)
      }
      // A glowing fibre follows the seed, then breaks and sprouts on impact.
      for(let j=0;j<=10;j++){
        const f=max(0,v-.32*j/10),l=r*(1-pow(1-f,1.85))
        path[j].set(x+l*dx,y*(1-f)+4*h*f*(1-f),z+l*dz)
        width[j]=.023*(1-j/10)*sin(PI*v)
      }
      stem(10,i%2?0xe78a10:0x4fe548,cream,2.56)
      const hit=ease((v-.78)*5)
      spark(X,Y,Z,dx,.15,dz,.038*hit,.32*hit,.038*hit,0,gold,4)
      spark(X,Y+.16*hit,Z,dx,.9,dz,.031*hit,.42*hit,.031*hit,0,mint,2.9)
      for(let j=-1;j<=1;j+=2){
        const w=hit*(.46+.29*fract(i*.45))
        leaf(X,0,Z,j*dx,1.17,j*dz,w,w,w,a+j,mint,1.65)
      }
    }
  }
}

// A double helix draws glowing resin up through a pair of leafy wings.
function sapRising(g,{first,radius}){
  const {path,width,stem,leaf,mote,spark,ground,fruit}=g
  const z0=first?-3.16:-.39
  return (t,p)=>{
    const grow=ease(3*t),vanish=ease((p-.67)*3),beat=sin(8*t)
    ground(0,z0,2.4,gold,.68*grow)
    for(let j=0;j<2;j++){
      const sign=j?-1:1
      for(let i=0;i<=38;i++){
        const u=i/38,v=u*grow
        const x=sign*(.08+1.97*v),y=.27+1.77*v+.28*sin(tau*v)+beat*.12*v+vanish*2
        const z=z0+.37*sin(PI*v)
        path[i].set(x,y,z);width[i]=.098*(1-u*.89)*grow
        if(i%3===0){
          const s=(.37+.72*sin(v*PI))*grow*(1-vanish)
          leaf(x,y,z,sign*(.4+.7*v),1+.37*beat,-.19,s*.68,s,s,.55*sign,i%2?lime:fern,1.3)
          leaf(x,y,z,sign,-.22+.85*v,.05,s*.62,s*.89,s,.85*sign,mint,.93)
          fruit(x,y,z,sign*.3,1,0,s*.041,s*.097,s*.041,0,gold,3)
        }
      }
      stem(38,0x965408,gold,3.2)
    }
    for(let j=0;j<4;j++){
      for(let i=0;i<=44;i++){
        const u=i/44,v=u*grow,a=j*PI/2-6*t+v*5.22,r=.44+.93*v
        path[i].set(r*cos(a),v*3.54,z0+r*sin(a));width[i]=.029*sin(PI*u)*grow
      }
      stem(44,j%2?0x36dc87:0xffb41b,j%2?mint:cream,2.65)
    }
    for(let j=0;j<114;j++){
      const u=fract(t*(.62+.49*fract(.83*j))+j*.521),a=j*spiral+u*3.3,r=.69+.73*fract(j*.33),s=sin(PI*u)*grow
      const x=r*cos(a),z=z0+r*sin(a),y=3.8*u
      spark(x,y,z,-sin(a),2,cos(a),.015*s,.22*s,.015*s,0,j%2?gold:mint,3.6)
      if(j%3===0)leaf(x,y,z,-sin(a),2,cos(a),.15*s,.34*s,.15*s,a,cream,1.9)
    }
    for(let i=0;i<48;i++){
      const a=i*spiral,r=radius*p*p
      mote(r*cos(a),.08+r*.051,r*sin(a),.067*sin(PI*p),gold)
    }
  }
}

// A poisonous flower unfurls in tiers, the outer petals going overripe
// while toxic spores rise out of the anthers and hang over the victims.
function rotbloom(g,{target,radius,targets}){
  const {path,width,stem,leaf,petal,barb,fruit,mote,ground}=g
  return (t,p)=>{
    const wilt=ease((p-.63)*2.7)
    ground(target.x,target.z,radius,0x97e81e,.35)
    for(let j=0;j<10;j++){
      const a=j*spiral,r=j?radius*(.32+.53*fract(j*.54)):0,s=j?.49+.24*fract(j*.7):1.24
      const x=target.x+cos(a)*r,z=target.z+sin(a)*r
      const grow=ease((t-j*.062)*2.15),open=ease((t-.29-j*.062)*2.25),sway=sin(t*2+j)
      for(let i=0;i<=15;i++){
        const u=i/15
        path[i].set(x+.31*s*sin(4*u+sway)*u,s*grow*u*(1.38-.46*wilt),z+.2*s*u*cos(4*u))
        width[i]=.135*s*grow*(1-.48*u)
        if(i%3===2){
          const w=.8*s*grow
          leaf(path[i].x,path[i].y,path[i].z,cos(spiral*i),.23,sin(spiral*i),w,w,w,a,0x638d14)
        }
      }
      stem(15,0x501435,0xd6ef16,.6)
      const q=path[15],size=s*grow
      ground(x,z,1.8*s,0xb0ff05,.48*open)
      for(let i=0;i<18;i++){
        const b=i*tau/9+j+(i<9?0:.35),outer=i<9,h=outer?1:.72
        const u=cos(b),v=sin(b),flop=1.25-open*(outer?1.94:1.31)-wilt*.7
        const tint=outer?0x72145c:0xd6373e,w=h*size
        petal(q.x+.17*w*u,q.y,q.z+.17*w*v,u*open,flop+.16*sin(b+t),v*open,w*.95,w,w*1.76,-PI/2-b,tint,1.19)
        if(!outer)barb(q.x+.21*w*u,q.y+.12*w,q.z+.21*w*v,u,.91,v,.56*w,.57*w,.56*w,a,lime,2)
      }
      fruit(q.x,q.y+.08*size,q.z,0,1,0,.33*size,.22*size,.33*size,0,0x41142f)
      for(let i=0;i<23;i++){
        const u=fract(t*.53+i*.43),v=i*spiral+t*.77,d=s*(.12+u*1.61)
        const X=q.x+d*cos(v),Y=q.y+.2*s+u*1.86,Z=q.z+d*sin(v)
        mote(X,Y,Z,(.039+.023*sin(i))*open*sin(PI*u),0xbaef19,1.71)
      }
    }
    for(let i=0;i<min(14,targets.length);i++){
      const q=targets[i],s=.45*ease(t*2)
      for(let j=0;j<5;j++){
        const b=j*tau/5+t
        petal(q.x,q.y+.84,q.z,sin(b),-.35,cos(b),s,s,s,b,0xfa1e72,2.33)
      }
      mote(q.x,q.y+.84,q.z,s*.22,lime)
    }
  }
}

function galeLeaf(g,{radius,book}){
  const {path,width,stem,leaf,mote,spark,ground}=g
  const distance=book?min(5.45,radius):radius
  return (t,p)=>{
    // Three successive fronts, each overtaking the leaves from the last.
    for(let j=0;j<9;j++){
      const u=unit((p-.092*(j%3))*1.34),r=.48+distance*(1-pow(1-u,2))
      const strength=pow(sin(PI*u),.55)
      if(strength<.001)continue
      for(let i=0;i<=56;i++){
        const v=i/56,a=j*tau/9+v*2.73+t*4.3,d=r*(.65+.34*v)+.22*sin(7*a)
        const x=d*cos(a),z=d*sin(a),y=.16+(.36+j%3*.54)*v+.3*v*sin(a*3)+.78*v*v
        path[i].set(x,y,z);width[i]=(.03+.016*(j%3))*sin(PI*v)*strength
        if(i%3===0){
          const s=(.36+.27*fract(i*spiral))*strength
          leaf(x,y,z,-sin(a)+cos(a)*.7,.54*cos(a*3),cos(a)+sin(a)*.7,s*1.28,s*1.52,s,t*8+i,
            j%3===0?mint:j%3===1?lime:fern,1.43)
        }
      }
      stem(56,j%2?0x36d778:0x9be5af,j%2?mint:cream,2.51)
      const tip=path[56]
      ground(tip.x,tip.z,1.81,fern,.44*strength)
      for(let i=0;i<24;i++){
        const a=j*tau/9+t*4.3+i*.117,d=r*(.75+.36*fract(i*.456)),y=.14+2*fract(i*.711)
        const x=d*cos(a),z=d*sin(a),s=.015*strength
        spark(x,y,z,cos(a)-sin(a),.3,sin(a)+cos(a),s,s*9,s,0,mint,2)
        mote(x,y,z,s*1.5,cream)
      }
    }
  }
}

// Hand-painted facets on the wooden mount and its gilded seed pods.
// Each moving part is one mesh. The profiles run along local -Z.
function sentryCarving(parent){
  const pos=[],rgb=[],index=[],color=new T.Color()
  function band(x,y,start,end,w,h,tint,shape=12){
    const bevel=min((end-start)*.16,w*.17,h*.17)
    const n=shape===8?8:12
    for(let i=0;i<6;i++){
      const depth=i<2?start:i===2?start+bevel:i===3?end-bevel:end
      const ring=i===0||i===5?0:i===1||i===4?.85:1
      for(let j=0;j<n;j++){
        const a=tau*(j+.5)/n,c=cos(a),s=sin(a),k=pos.length/3
        const u=shape===8?Math.sign(c)*pow(Math.abs(c),.39):c
        const v=shape===8?Math.sign(s)*pow(Math.abs(s),.39):s
        pos.push(x+ring*w*u,y+ring*h*v,-depth)
        const edge=i===1||i===4?1.38:1
        const shade=(.74+s*.36+c*.15+.066*(j%2))*edge
        color.setHex(tint).multiplyScalar(shade)
        rgb.push(color.r,color.g,color.b)
        if(i){
          const b=j<n-1?k+1:k+1-n
          index.push(k-n,b-n,k,k,b-n,b)
        }
      }
    }
  }
  function finish(){
    const mat=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,
      shininess:32,specular:0x756b4c,emissive:0x08100b})
    mat.forceSinglePass=true
    const geometry=surface(pos,rgb,index)
    geometry.computeVertexNormals()
    const mesh=new T.Mesh(geometry,mat)
    mesh.renderOrder=3;parent.add(mesh)
    return mesh
  }
  return {band,finish}
}

function seedSentry(g,ctx){
  const {target,origin}=ctx
  const {root,leaf,fruit,path,width,stem,barb,spark,ground,mote}=g
  const x=target.x,z=target.z,soil=new T.Vector3(x,.13,z)
  const emerald=0x226548,deep=0x102e2d,wood=0x68502d,brass=0xc68a36
  const pivot=new T.Group()
  root.add(pivot)
  const mount=sentryCarving(root)
  mount.band(0,0,.604,.98,.187,.187,wood)
  mount.band(0,0,.76,.91,.29,.29,brass)
  mount.band(0,0,.9,1.13,.36,.36,deep)
  mount.band(0,0,1.02,1.09,.38,.38,gold)
  mount.band(0,0,1.1,1.38,.235,.235,emerald)
  const dais=mount.finish()
  dais.position.copy(soil);dais.rotation.x=PI/2

  const casing=sentryCarving(pivot)
  casing.band(0,0,-.78,.28,.36,.32,deep,8)
  casing.band(0,0,-.64,.12,.414,.354,emerald,8)
  casing.band(0,0,-.72,-.633,.411,.366,brass,8)
  casing.band(0,0,.07,.22,.424,.37,brass,8)
  casing.band(0,0,-.82,-.76,.314,.285,brass,8)
  casing.band(0,0,-.84,-.81,.266,.244,deep,8)
  casing.band(0,0,-.857,-.838,.152,.145,gold)
  casing.band(0,0,-.878,-.852,.119,.113,lime)
  for(const sign of [-1,1]){
    casing.band(.391*sign,.015,-.55,.02,.056,.21,deep,8)
    casing.band(.444*sign,.01,-.5,-.028,.022,.041,gold,8)
    casing.band(.28*sign,.27,-.675,.172,.052,.055,brass)
  }
  const hull=casing.finish()
  const stemHead=sentryCarving(pivot)
  stemHead.band(0,0,0,.97,.18,.18,deep)
  stemHead.band(0,0,0,.24,.247,.247,wood)
  stemHead.band(0,0,.155,.247,.257,.257,brass)
  for(let i=0;i<6;i++){
    const a=i*tau/6
    stemHead.band(.179*cos(a),.179*sin(a),.198,.84,.024,.024,i%2?lime:gold)
  }
  stemHead.band(0,0,.715,.79,.219,.219,brass)
  stemHead.band(0,0,.78,.978,.23,.23,emerald)
  stemHead.band(0,0,.94,1,.249,.249,brass)
  stemHead.band(0,0,.997,1.01,.181,.181,deep)
  stemHead.band(0,0,1.009,1.02,.107,.107,lime)
  const barrel=stemHead.finish()
  const forward=vec(),right=vec(),up=vec(),back=vec(),basis=new T.Matrix4()
  const base=vec(),point=vec(),aim=vec(),direction=vec()
  const muzzle=ctx.muzzle??(ctx.muzzle=vec())
  muzzle.set(x,1.48,z)
  let yaw=0,previous=-1
  function local(out,side,height,depth){
    return out.copy(pivot.position).addScaledVector(right,side*pivot.scale.x)
      .addScaledVector(up,height*pivot.scale.y).addScaledVector(forward,depth*pivot.scale.z)
  }
  return t=>{
    const flight=unit(t/.254),rise=ease((t-.23)/.41),open=ease((t-.414)/.31)
    // Only real launches advance the seed feed. A sentry may wait any
    // length of time for an enemy without flashing or spending a seed.
    const age=max(0,t-(ctx.shotTime??-1))
    const phase=max(0,100-(ctx.ammo??100)-1+unit(age*5))
    const kick=ease(age/.032)*(1-ease((age-.038)/.142))
    const flash=1-ease(age/.104)
    base.lerpVectors(origin,soil,flight);base.y+=sin(PI*flight)*.76
    const nut=.21*(1-rise)
    fruit(base.x,base.y,base.z,.28*sin(t*8),1,0,nut,1.48*nut,nut,t*6,gold,1.8)
    dais.scale.setScalar(rise);pivot.scale.setScalar(open)
    pivot.position.set(x,.13+1.35*rise,z)
    if(!open)muzzle.copy(pivot.position)
    if(!rise)return
    ground(x,z,1.87,fern,.51*rise)
    // Three splayed root knees anchor the swivel. Each root forks into
    // the ground and opens a small spray of leaves around its foot.
    for(let k=0;k<3;k++){
      const a=k*tau/3+.46,c=cos(a),s=sin(a)
      for(let i=0;i<=21;i++){
        const u=i/21,d=(.109+.998*u)*rise
        path[i].set(x+d*c,.022+(.99*(1-u)+.093*sin(u*PI*2))*rise,z+d*s)
        width[i]=(.127+.042*cos(u*5))*rise
        if(i===6||i===14){
          const q=path[i],w=.172*rise
          fruit(q.x,q.y,q.z,c,-1,s,w,w*.83,w,0,brass)
        }
      }
      stem(21,wood,0xebb246,.45)
      for(let i=0;i<=21;i++){
        const u=i/21,b=tau*2.18*u+a,d=rise*(.1+.99*u+.09*sin(b))
        const w=rise*.132*cos(b)
        const q=path[i].set(x+d*c-w*s,.022+rise*(1-u+.091*sin(u*tau)+.09*sin(b)),z+d*s+w*c)
        width[i]=.036*rise
        if(i%7===3){
          const size=rise*.186
          barb(q.x,q.y,q.z,c,.68,s,size,size,size,-a,gold)
          leaf(q.x,q.y,q.z,s,.88,-c,size*1.57,size*1.88,size,-a,fern)
        }
      }
      stem(21,0x35783b,lime,.91)
      for(let j=0;j<2;j++){
        const b=a+(j?1:-1)*.62
        for(let i=0;i<=8;i++){
          const u=i/8
          path[i].set(x+rise*(.8*c+.52*u*cos(b)),.02+.17*rise*(1-u),z+rise*(.8*s+.52*u*sin(b)))
          width[i]=.082*rise*(1-u*.88)
        }
        stem(8,emerald,lime,.83)
      }
      for(let i=0;i<6;i++){
        const b=a+spiral*i,d=(.34+.19*sin(i*1.62))*rise
        leaf(x+.97*c*rise,.04,z+.97*s*rise,cos(b),.55+.32*cos(i),sin(b),d,d,d,-b,
          i%2?fern:lime)
      }
    }
    if(!open)return
    if(ctx.aim)aim.subVectors(ctx.aim,soil).setY(0)
    if(!ctx.aim||aim.lengthSq()<.001)aim.set(-.52,0,-1)
    const distance=aim.length(),desired=Math.atan2(aim.x,-aim.z)
    const change=Math.atan2(sin(desired-yaw),cos(desired-yaw))
    yaw+=change*(previous<0?1:1-Math.exp(-max(0,t-previous)*24))
    previous=t
    forward.set(sin(yaw),.085+.066*kick,-cos(yaw)).normalize()
    right.set(cos(yaw),0,sin(yaw));up.crossVectors(right,forward)
    basis.makeBasis(right,up,back.copy(forward).negate())
    pivot.quaternion.setFromRotationMatrix(basis)
    hull.position.z=.058*kick
    const reach=min(1.53,max(.83,distance-.19))-.147*kick
    barrel.position.z=-.05;barrel.scale.z=reach-.05
    barrel.rotation.z=phase*PI/3
    local(muzzle,0,0,.05+1.02*barrel.scale.z)
    // An arcing strand of ripe seed pearls streams into the upper pod.
    const slide=fract(phase)
    for(let i=0;i<=24;i++){
      const u=i/24
      local(path[i],-.051-.69*sin(u*PI),-.79+1.23*u+.18*sin(PI*u),-.29-.093*u)
      width[i]=.056*open
    }
    stem(24,deep,fern,.82)
    for(let i=0;i<10;i++){
      const u=(i+slide)/10,w=.067*open*sin(PI*u*.77+.34)
      local(point,-.051-.69*sin(u*PI),-.79+1.23*u+.18*sin(PI*u),-.29-.093*u)
      fruit(point.x,point.y,point.z,forward.x,forward.y,forward.z,w,w*1.94,w,0,i%3?0xff9b20:lime,1.46)
    }
    // Tiny fan-shaped leaf emblem set into the rear panel.
    for(let i=0;i<7;i++){
      const a=tau*i/7,c=cos(a),s=sin(a)
      local(point,.131*c,.113*s,-.855-hull.position.z)
      direction.copy(right).multiplyScalar(c).addScaledVector(up,s).addScaledVector(forward,-.19)
      const w=.158*open
      leaf(point.x,point.y,point.z,direction.x,direction.y,direction.z,w,w,w,a,lime,1.36)
    }
    for(let k=0;k<3;k++){
      local(point,.14,.311,-.54+.122*k-hull.position.z)
      const w=.205*open
      direction.copy(forward).negate().addScaledVector(up,1.03-.21*k)
      leaf(point.x,point.y,point.z,direction.x,direction.y,direction.z,w,w*1.26,w,1.6,fern)
    }
    // Keep the flash local to the seed opening, with a handful of short
    // pollen streaks that widen as the enchanted barrel springs back.
    if(flash>0){
      mote(muzzle.x,muzzle.y,muzzle.z,.216*flash,cream,4)
      for(let i=0;i<10;i++){
        const a=i*tau/10+t*1.76,d=.26+.24*(i%2)
        direction.copy(forward).addScaledVector(right,cos(a)*d*2).addScaledVector(up,sin(a)*d*2)
        point.copy(muzzle).addScaledVector(direction,.19+age*2.7)
        spark(point.x,point.y,point.z,direction.x,direction.y,direction.z,.034*flash,d*flash,.034*flash,0,i%2?gold:mint,3)
      }
    }
    for(let i=0;i<28;i++){
      const u=fract(.53*t+i*.47),a=i*spiral+t*1.53,r=1.13-.68*u
      mote(x+r*cos(a),u*1.72*rise,z+r*sin(a),.019*sin(PI*u)*rise,i%2?mint:cream)
    }
  }
}

// Eight arms rear, lash past their prey and hook back in, five times.
// Sliding ridges of gold run up the wood toward each striking tip.
function oldGrowth(g,{target,radius,book,first}){
  const {path,width,stem,barb,fruit,leaf,ground,mote,spark}=g
  const x=target.x,z=target.z,r=book?min(radius,3.86):radius
  const arm=Array.from({length:53},vec)
  return (t,p)=>{
    const grow=ease(t*2.91)*(1-ease((p-.91)*11)),beat=t*tau*2
    ground(x,z,r*1.24,fern,.46*grow)
    for(let j=0;j<8;j++){
      const angle=j*tau/8+.39,cycle=beat-j*.67,grip=.5+.5*sin(cycle)
      // Forward-facing lashes can use the whole field. Foreshorten the
      // two nearest hooks when they would otherwise cross the viewer.
      const close=first&&(j===1||j===2)?unit((-z-1.56)/r):1
      const reach=(1-.36*grip)*r*grow*close,height=(1.54+.93*(j%2))*grow*close
      for(let i=0;i<=52;i++){
        const u=i/52,v=sin(PI*u),a=angle+.15*sin(u*9-4*t+j)
        // The tip follows a curved hook in a vertical plane. The wave
        // travels along its length, so wrist and base don't move in lockstep.
        const hook=unit((u-.62)/.38)*PI*(1.21+.53*grip)
        const d=.18+reach*min(1,u*1.38)+.94*grow*sin(hook)*close
        const y=.04+height*(.13+.47*pow(sin(6*u+.66*t+j),2))*v
          +height*(1-cos(hook))*(.36+.36*grip)+.49*grow*pow(1-u,3)
        const bend=.52*grow*close*(1-cos(hook))*(j%2?1:-1)
        const q=arm[i].set(x+d*cos(a)-bend*sin(a),y,z+d*sin(a)+bend*cos(a))
        path[i].copy(q)
        const w=(.316-.241*u+.085*pow(1-u,6))*grow
        width[i]=w*(1+.13*cos(i*1.3-t*6))
        if(i%3===2){
          const s=w*.37
          fruit(q.x,q.y+w*.81,q.z,0,1,0,s,s*.69,s,i,gold,2.42)
        }
        if(i%4===1){
          const b=a+(i%8===1?1.45:-1.45),s=(.55-.22*u)*grow
          barb(q.x,q.y+w*.31,q.z,cos(b),.75,sin(b),s,s*1.25,s,-b,gold,1.86)
          leaf(q.x,q.y,q.z,-cos(b),.6,-sin(b),s,s*1.56,s,a,fern,1.37)
        }
      }
      stem(52,0x18532a,mint,1.06)
      for(let i=0;i<=52;i++){
        const u=i/52,b=u*24-t*5+j,d=(.312-.246*u)*grow
        const q=path[i].copy(arm[i])
        q.x-=d*cos(b)*sin(angle);q.z+=d*cos(b)*cos(angle);q.y+=d*sin(b)
        width[i]=d*.33
        if(i%2===0)mote(q.x,q.y,q.z,(.031+.014*cos(12*u-beat))*grow,lime,3)
      }
      stem(52,0x74ab11,gold,1.76)
      const end=arm[52],last=arm[49],s=.62*grow
      barb(end.x,end.y,end.z,end.x-last.x,end.y-last.y,end.z-last.z,s,s*1.39,s,angle,cream,2.3)
      const q=arm[36]
      ground(q.x,q.z,2.02,0xaffc50,.52*grip)
      for(let i=0;i<13;i++){
        const u=fract(t*1.97+i*.56+j*.82),a=i*spiral,l=sin(PI*u)*grow
        spark(q.x+u*cos(a),.09+u*1.44,q.z+u*sin(a),cos(a),1.23,sin(a),l*.022,l*.12,l*.022,0,gold,2.57)
      }
    }
    for(let i=0;i<15;i++){
      const a=i*spiral,w=(1.24+.25*sin(beat+i))*grow
      leaf(x,.23,z,cos(a),1.18+.41*sin(i+t*5),sin(a),w,w*1.56,w,a,i%2?lime:fern)
    }
  }
}
const spells=[null,heartwood,briar,orchard,seedburst,sapRising,rotbloom,galeLeaf,seedSentry,oldGrowth]
export function ivaraMagic(root,slot,ctx){
  const g=nursery(root,slot)
  return g.frame(spells[slot](g,ctx))
}
