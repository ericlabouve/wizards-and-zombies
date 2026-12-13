import * as T from 'three'
import {sound} from './audio.js'
import {sculpt,keeperMesh,groveMaterials} from './groveSculpt.js'
const {sin,cos,max,min,PI,atan2,exp}=Math
const tau=PI*2
const ease=(a,b,n)=>T.MathUtils.smoothstep(n,a,b)
const sayings=['TRUTHS','PEACE','TEAM UP?']
// Five-bit rows for beds of individually sculpted flowers on each stone.
const garden={
  T:[31,4,4,4,4,4,4],R:[30,17,17,30,20,18,17],U:[17,17,17,17,17,17,14],
  H:[17,17,17,31,17,17,17],S:[15,16,16,14,1,1,30],P:[30,17,17,30,16,16,16],
  E:[31,16,16,30,16,16,31],A:[14,17,17,31,17,17,17],C:[15,16,16,16,16,16,15],
  M:[17,27,21,21,17,17,17],'?':[14,17,1,2,4,0,4]
}
function flowerWall(id,material){
  const {rnd,tube,leaf,flower,finish}=sculpt(id+5931)
  const tone=[0xff6115,0x26ff8e,0xff3cb3][id]
  const word=sayings[id],width=word.length===8?.093:.112
  for(let j=-5;j<=5;j++){
    const x=.446*j,h=2.2+rnd()*.38+.13*cos(j*.54)
    tube([[x*.97,-.22,-.2,.39],[x,.33,-.15,.345],[x,h-.32,-.16,.34],
      [x+.054,h,-.15,.22],[x+.11,h+.16,-.155,.003]],j%2?0x4f6362:0x636272,8,.02,.16)
    for(let i=0;i<7;i++)leaf(x+.1*rnd(),h-.09,-.017,.29,rnd()*tau,rnd()*.94-.44,0x5ca148,.12)
  }
  const n=word.length*6-1
  for(let i=0;i<word.length;i++){
    const rows=garden[word[i]]
    if(!rows)continue
    for(let y=0;y<7;y++)for(let x=0;x<5;x++)if(rows[y]&(16>>x)){
      const px=(i*6+x-(n-1)/2)*width,py=1.62+(3-y)*.137,r=width*.643
      flower(px,py,.308,r,tone)
    }
  }
  return finish(material,'Rock shield')
}
function rootBurst(material,thorns){
  const {rnd,tube,leaf,finish}=sculpt(thorns?711:426)
  for(let i=0;i<14;i++){
    const a=i*tau/14,r=1+rnd()*.31,h=(thorns?1.75:2.25)+rnd()*.9
    const branch=[],n=8
    for(let j=0;j<=n;j++){
      const t=j/n,b=a+(i%2?.92:-.98)*t,d=r*(1-.43*t*t)
      const x=cos(b)*d,z=sin(b)*d,y=h*t-.14
      branch.push([x,y,z,(1-t)*.135+.007])
      if(j>0&&j<n){
        tube([[x,y,z,.06],[x*1.13,y+.21,z*1.13,.002]],thorns?0xff4a31:0x9dd535,5,.57)
        if(!thorns)leaf(x,y,z,.29,b,.65,0x8de340,.24)
      }
    }
    tube(branch,thorns?0x66323a:0x659238,7,.08)
  }
  return finish(material,'Rising roots')
}
function shoot(material){
  const {tube,leaf,finish}=sculpt(357)
  tube([[0,-.05,0,.08],[.025,.31,0,.058],[-.047,.59,0,.03],[0,.818,0,.012]],0xa6b741,8,.17)
  for(let j=0;j<10;j++)leaf(-.02,.316+j*.052,0,.29+.15*sin(j*.42),j*2.4,j*.15, j%2?0x8ae660:0xe6e978,.31)
  return finish(material,'First shoot')
}
// Two interlocking columns hide the dormant figure. Tear them open at
// the fork and let them fold into the soil as the knees straighten.
function husk(material,s){
  const {tube,finish,rnd}=sculpt(372+s)
  for(let i=0;i<12;i++){
    const a=PI*(.018+.964*i/11),x=s*sin(a),z=cos(a)
    const p=[ [x*1.39,-.025,z*1.42,.234],[x*.832,.327,z*.68,.19],
      [x*.818,.774,z*.676,.23],[x*.847,1.23,z*.79,.237],
      [x*.762,1.96,z*.929,.209],[x*.98,2.487,z*.68,.199],
      [x*(1.38+.54*rnd()),2.981+rnd()*.42,z*.98,.132],
      [x*(1.63+.52*rnd()),3.6+rnd()*.52,z*1.42,.003] ]
    tube(p,i%3===0?0x704d47:0x41282e,8,.032,.164)
    if(!(i%3)){
      tube(p.slice(1,6).map(([a,b,c,d],j)=>[a+x*d,b,c+z*d,.016+.008*sin(j)]),0xff380b,4,.73)
    }
  }
  return finish(material,'Heartwood seam')
}
function cragRing(material){
  const {rnd,tube,finish}=sculpt(126)
  for(let i=0;i<49;i++){
    const a=tau*rnd(),r=.44+rnd()*.89,x=cos(a)*r,z=sin(a)*r
    const s=.052+rnd()*.134
    tube([[x,-.066,z,s],[x+s*.31,s*.8,z,s*.87],[x+s*.27,1.64*s,z+s*.18,.006]],0x866454,5,.02,.25)
  }
  return finish(material,'Clods')
}
// Radial alpha mask shared by drifting fireflies and impact soil.
function moteTexture(){
  const pixels=new Uint8Array(32*32*4)
  for(let i=0;i<1024;i++){
    const x=(i%32-15.5)/16,y=((i>>5)-15.5)/16
    pixels[i*4]=pixels[i*4+1]=pixels[i*4+2]=255
    pixels[i*4+3]=Math.round(255*max(0,1-x*x-y*y)**3)
  }
  const mask=new T.DataTexture(pixels,32,32)
  mask.magFilter=T.LinearFilter;mask.needsUpdate=true
  return mask
}
export function forestGuardians(scene){
  const materials=groveMaterials(),root=new T.Group()
  root.name='Briar Hollow';scene.add(root)
  const circle=new T.CircleGeometry(1,28)
  const shade=new T.MeshBasicMaterial({color:0x140c15,transparent:true,depthWrite:false,opacity:.39})
  const ring=new T.RingGeometry(.955,1,56)
  const red=new T.MeshBasicMaterial({color:0xff6136,transparent:true,opacity:.83,depthWrite:false,blending:T.AdditiveBlending})
  function floor(g,m){
    const obj=new T.Mesh(g,m)
    obj.rotation.x=-PI*.5;root.add(obj);return obj
  }
  const mote=moteTexture()
  // A single static spray, with one short, independently timed expansion
  // per strike. No transient geometries or per-frame point allocations.
  const grit=new T.BufferGeometry(),grains=new Float32Array(60*3)
  for(let j=0;j<60;j++){
    const r=.33+.66*((j*.21797)%1),a=2.39996*j
    grains[3*j]=r*cos(a);grains[3*j+1]=.1+.87*((.754877*j)%1);grains[3*j+2]=r*sin(a)
  }
  grit.setAttribute('position',new T.BufferAttribute(grains,3))
  const glade=sayings.concat('Cursed elder').map((name,i)=>{
    const finish=materials.bark.clone()
    finish.onBeforeCompile=materials.bark.onBeforeCompile
    const model=keeperMesh(i,finish)
    root.add(model.mesh)
    const wall=i===3?null:flowerWall(i,materials.rock)
    if(wall)root.add(wall)
    const shadow=floor(circle,shade)
    const mark=floor(ring,red)
    const gritMat=new T.PointsMaterial({map:mote,color:i===3?0xcb8559:0xa98f59,transparent:true,depthWrite:false})
    const puff=new T.Points(grit,gritMat)
    puff.visible=false;root.add(puff)
    return {...model,wall,shadow,mark,walkTime:i*1.2,stride:0,puff,strikes:0,settle:0}
  })
  const sapling=shoot(materials.bark),vines=rootBurst(materials.bark,false),spikes=rootBurst(materials.bark,true)
  const clods=cragRing(materials.rock),blast=floor(ring,red)
  const shell=[husk(materials.bark,-1),husk(materials.bark,1)]
  root.add(sapling,vines,spikes,clods,...shell)
  const dustGeo=new T.BufferGeometry(),dust=new Float32Array(3*92)
  dustGeo.setAttribute('position',new T.BufferAttribute(dust,3))
  const dustMat=new T.PointsMaterial({map:mote,color:0xffbd50,size:.10,blending:T.AdditiveBlending,transparent:true,depthWrite:false})
  const sparks=new T.Points(dustGeo,dustMat);sparks.frustumCulled=false;root.add(sparks)
  function update(data,dt){
    root.visible=!!data[3108]
    if(!root.visible)return
    const phase=data[3100],age=data[3101],growth=data[3103],movie=data[3105]
    const time=(movie?age:data[10])||0
    const growing=phase===1,awakening=phase===2
    const opening=growing?0:awakening?ease(.42,1.57,age):1
    const rise=growing?0:awakening?ease(1.75,2.96,age):1
    const scream=awakening?ease(3,3.58,age)*(1-ease(4.57,5.2,age)):0
    for(let i=0;i<4;i++){
      const b=3110+20*i,x=data[b],z=data[b+1],boss=i===3
      const item=glade[i],{mesh,head,hips,spine,canopy,jaw,wall,shadow,arms,legs,mark}=item
      const wallTime=data[b+8],swing=data[b+9],fall=data[b+11],alive=data[b+4]>0
      const visible=mesh.visible=(alive||fall>0)&&(!boss||!growing||age>=1.95)
      if(wall)wall.visible=wallTime>0
      shadow.visible=visible;mark.visible=false
      if(!visible){item.puff.visible=false;continue}
      const fade=alive?1:ease(0,.49,fall),dead=alive?0:1-ease(.63,2,fall)
      const grow=growing?(.19+1.93*growth)*ease(1.95,3.35,age):2.12
      const size=(boss?grow:1+i*.047)*fade
      const desired=atan2(data[b+2],data[b+3]),diff=desired-mesh.rotation.y
      mesh.rotation.y+=atan2(sin(diff),cos(diff))*(1-exp(-dt*(boss?6:4.27)))
      if(boss&&phase<=2)mesh.rotation.y=atan2(.6,.8)
      mesh.position.set(x,boss?(rise-1)*1.69*size:0,z)
      mesh.rotation.x=dead*1.49
      mesh.scale.setScalar(size)
      shadow.position.set(x,.033,z);shadow.scale.set(size*1.23,size*.92,1)
      const hpFlash=data[b+6],hostile=data[b+7],moving=data[b+10],rake=data[b+15]
      mesh.material.emissive.setHex(hostile?0xe84824:0xffa97a).multiplyScalar(hpFlash*2.43+(hostile?.033:0))
      item.stride+=((moving>.00001?1:0)-item.stride)*(1-exp(-dt*6.7))
      item.walkTime+=moving*dt*(boss?1.38:2.52)
      if(item.strikes!==data[b+16]){
        item.strikes=data[b+16]
        const reach=boss?3.5:1.93
        const sx=rake?data[b+13]:x+reach*data[b+2],sz=rake?data[b+14]:z+reach*data[b+3]
        item.puff.position.set(sx,.06,sz)
        item.settle=.57
        // Avoid distant impacts drowning out the player's own spells.
        const heard=p=>Math.hypot(data[p]-sx,data[p+1]-sz)<16
        if(boss||heard(32)||(data[2438]===2&&heard(48)))sound('rootSnap')
      }
      item.puff.visible=item.settle>0
      if(item.puff.visible){
        const f=1-item.settle/.57,r=(boss?3.2:1.7)*(.32+.78*f)
        item.puff.scale.set(r,(boss?1.72:.86)*sin(f*PI)+.12,r)
        item.puff.material.size=(boss?.91:.55)*(.71+.57*f)
        item.puff.material.opacity=(1-f)*.83
        item.settle=max(0,item.settle-dt)
      }
      const step=sin(item.walkTime)*item.stride
      const lift=ease(0,.38,1-swing)*(1-ease(.51,.726,1-swing))
      const slam=ease(.52,.72,1-swing)*(1-ease(.76,1,1-swing))
      const release=awakening?sin(PI*ease(.42,2.92,age)):0
      const breath=sin(time*1.84+i*2.1)
      hips.position.y=1.65+.058*Math.abs(step)+.016*breath+.016*scream*sin(age*51)
      spine.rotation.set(-.22*lift+.29*slam-.16*scream+.023*breath,-step*.19,.042*step+.014*sin(time))
      canopy.rotation.z=.034*sin(time*1.41)+.021*step+.062*scream*sin(age*12)
      head.rotation.x=.054*sin(time*1.34)-.16*scream-.075*lift+(boss?(1-opening)*.49:0)
      head.rotation.y=.12*sin(time*.81+i)
      jaw.rotation.x=.042+.048*breath+.29*lift+.83*scream
      for(let j=0;j<2;j++){
        const s=j?1:-1,{shoulder,elbow}=arms[j],{thigh,knee}=legs[j]
        shoulder.rotation.set(-.12+s*step*.28-2.28*lift-.22*slam-.25*scream,s*.18*step,s*(.11+.29*lift+.97*scream+1.65*release))
        elbow.rotation.x=-.17-.11*step-.57*lift
        if(boss&&opening<1){
          shoulder.rotation.z=s*(2.96*(1-opening)+opening*(.11+1.65*release))
          shoulder.rotation.x=-.3
        }
        if(boss)thigh.scale.y=.02+.98*rise
        thigh.rotation.x=-step*s*.43-.52*(boss?1-rise:0)
        knee.rotation.x=max(0,-cos(item.walkTime)*s)*.61*item.stride+(boss?1-rise:0)*.56
      }
      if(wall&&wall.visible){
        const ax=data[b+13],az=data[b+14]
        wall.position.set(x+ax*1.35,0,z+az*1.35)
        wall.rotation.y=atan2(ax,az)
        wall.scale.y=ease(0,.29,wallTime)*ease(0,.4,4.4-wallTime)
      }
      if(swing>0&&hostile){
        mark.visible=true
        mark.position.set(rake?data[b+13]:x,.06,rake?data[b+14]:z)
        mark.scale.setScalar(rake?2.75:boss?5.4:3)
      }
    }
    const x=data[3170],z=data[3171],block=data[3182],wind=data[3179]
    sapling.visible=growing&&age<3.39
    if(sapling.visible){
      sapling.position.set(x,0,z)
      sapling.scale.setScalar((ease(.13,.77,age)+.21*sin(PI*ease(.47,1.2,age)))*(1-ease(2.29,3.39,age)))
      sapling.rotation.z=.08*sin(age*6.4)
    }
    for(let i=0;i<2;i++){
      const side=i?1:-1,bark=shell[i]
      bark.visible=(growing&&age>1.95)||(awakening&&age<2.35)
      if(!bark.visible)continue
      const split=awakening?ease(.49,2.35,age):0
      bark.rotation.order='YXZ'
      bark.rotation.set(0,.6435,-side*split*1.55)
      bark.position.set(x+side*split*2.51,-split*.78,z-side*split*1.86)
      bark.scale.setScalar(glade[3].mesh.scale.x*(1-ease(.45,1,split)))
    }
    const trapped=growing&&block>0
    vines.visible=trapped
    if(trapped){
      vines.position.set(x,0,z)
      const wave=min(1,ease(0,.31,block),ease(0,.135,.88-block)),width=1.1+growth*2.6
      vines.scale.set(width,wave*(1+2.17*growth),width)
      vines.rotation.y=time*2
    }
    const erupted=awakening&&age>=1.8,landing=phase===3&&wind>0&&wind<.4&&data[3185]
    spikes.visible=!!landing
    if(landing){
      spikes.position.set(data[3183],0,data[3184])
      spikes.scale.set(1.72,1.42*ease(0,.14,wind)*(1-ease(.27,.4,wind)),1.72)
    }
    clods.visible=growing||awakening
    if(clods.visible){
      clods.position.set(x,erupted?sin(PI*ease(1.8,2.85,age))*1.18:0,z)
      clods.scale.setScalar(growing?.34+1.77*growth:2.11+ease(1.8,2.96,age))
    }
    blast.visible=erupted&&age<3.41
    if(blast.visible){blast.position.set(x,.08,z);blast.scale.setScalar(8.9*ease(1.8,3.41,age))}
    sparks.visible=!!movie||trapped||!!landing
    if(sparks.visible){
      const radius=awakening?4.1:trapped||landing?2:.69
      sparks.position.set(landing?data[3183]:x,0,landing?data[3184]:z)
      dustMat.color.setHex(awakening||landing?0xff6022:0xc8ff68)
      dustMat.size=awakening?.31:.096
      for(let i=0;i<dust.length;i+=3){
        const u=(i*.33713+time*(.65+.099*sin(i*21)))%1
        dust[i]=radius*u*cos(i*6.731+u)
        dust[i+1]=radius*(4*u-4*u*u)*(1.7+.47*sin(5*i))
        dust[i+2]=radius*u*sin(i*6.731+u)
      }
      dustGeo.attributes.position.needsUpdate=true
    }
  }
  function dispose(){
    root.removeFromParent()
    const geometries=new Set(),used=new Set([materials.rock,materials.bark])
    root.traverse(o=>{
      if(o.geometry)geometries.add(o.geometry)
      if(o.material)used.add(o.material)
      if(o.skeleton)o.skeleton.dispose()
    })
    for(const g of geometries)g.dispose()
    for(const m of used)m.dispose()
    mote.dispose();materials.dispose()
  }
  return {update,dispose}
}
