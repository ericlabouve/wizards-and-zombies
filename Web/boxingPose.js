import * as T from 'three'
const {PI,sin,cos,max,min,sqrt}=Math
const {smoothstep:ease,clamp}=T.MathUtils
const v=(...p)=>new T.Vector3(...p)

// Keep the tailored sleeves, cut the rig at the hand seam, and omit both
// implements. The shared vertex attributes stay owned by the original skin.
function sleeves(skin){
  const g=new T.BufferGeometry(),original=skin.geometry
  for(const [name,a] of Object.entries(original.attributes))g.setAttribute(name,a)
  const remove=skin.skeleton.bones.map(b=>b.name.startsWith('wrist')||b.name==='focus')
  const joints=original.attributes.skinIndex,index=original.index.array,keep=[]
  for(let i=0;i<index.length;i+=3){
    if(remove[joints.getX(index[i])]||remove[joints.getX(index[i+1])]||remove[joints.getX(index[i+2])])continue
    keep.push(index[i],index[i+1],index[i+2])
  }
  g.setIndex(keep)
  g.boundingSphere=original.boundingSphere
  return g
}

// Left hand, built along +Z with the thumb on the inside. Four unequal
// folded digits, heel of the palm, and thumb locked across the first two.
// The discarded leather has its own relaxed silhouette and a hollow cuff.
function handShape(id,gloved,empty=false){
  const flesh=[0xf2b697,0xd69779,0xae6d4b,0xc69582,0x9e7467][id]
  const leather=[0x293862,0x84311f,0x295434,0x643261,0x472959][id]
  const trim=[0xffcf76,0xf3af55,0xffda82,0xcaccfa,0xe2bc7e][id]
  const tone=gloved?leather:flesh
  const vertices=[],colors=[],indices=[]
  const tint=new T.Color(),axis=v(),x=v(),y=v(),point=v()
  function tube(path,color=tone,sides=12){
    const first=vertices.length/3
    const points=path.map(row=>v(...row))
    for(let j=0;j<path.length;j++){
      const [,,,r,h=r,value=1]=path[j]
      axis.subVectors(points[min(j+1,path.length-1)],points[max(0,j-1)]).normalize()
      if(!j)x.set(1,0,0)
      y.crossVectors(axis,x).normalize()
      x.crossVectors(y,axis).normalize()
      for(let k=0;k<sides;k++){
        const a=2*PI*k/sides
        point.copy(points[j]).addScaledVector(x,r*cos(a)).addScaledVector(y,h*sin(a))
        vertices.push(...point.toArray())
        tint.setHex(color).multiplyScalar(value*(.96+.07*sin(a)+.023*cos(k*5+j)))
        colors.push(tint.r,tint.g,tint.b)
        if(j){
          const i=first+j*sides+k,n=first+j*sides+(k+1)%sides
          indices.push(i-sides,n-sides,i,i,n-sides,n)
        }
      }
    }
  }
  tube([[0,0,-.137,.041,.04,.54],[0,0,-.1,.048,.043,.78],[0,0,-.059,.045,.039,.87],
    [0,0,-.038,.044,.038,.79],[0,0,-.031,.048,.039],[0,0,-.011,.055,.041],
    [0,.003,.022,.058,.038],[0,.009,.043,.056,.03],[0,.021,.057,.046,.015],[0,.022,.061,.001]])
  for(let i=0;i<4;i++){
    const u=(i-1.5)*.0265,r=[.0156,.0155,.0147,.013][i],z=[.06,.064,.057,.046][i]
    tube([[u,.021,.003,.009],[u,.024,.031,r,r*1.13],[u,.025,z-.012,r,r*1.16,1.13],
      [u,.02,z,r,r*1.1,1.23],
      ...(empty?[[u*1.09,.012,z+.03,r*.84],[u*1.17,0,z+.06,r*.82],[u*1.2,-.01,z+.073,r*.58],[u*1.22,-.014,z+.077,.001]]:
      [[u,.008,z+.009,r,r,.97],[u,-.013,z+.011,r*.93,r*.93,.78],[u,-.022,z+.01,r*1.02,r,1.12],
       [u,-.034,z+.005,r,r,.92],[u,-.04,z-.011,r*.89,r*.86,.78],[u,-.032,z-.034,r*.81,r*.84,.68],
       [u,-.024,z-.04,.002]])])
    if(gloved)tube([[u*.65,.039,-.029,.001],[u,.042,.006,.002],[u,.041,z-.008,.001]],trim,6)
  }
  tube([[-.027,-.011,-.046,.014],[-.038,-.014,-.019,.023],[-.05,-.022,.008,.023],
    ...(empty?[[-.073,-.029,.026,.018],[-.084,-.035,.054,.013],[-.084,-.039,.066,.001]]:
    [[-.052,-.037,.025,.019],[-.041,-.049,.037,.019],[-.021,-.055,.045,.016],[-.011,-.055,.046,.011],[-.007,-.054,.046,.001]])])
  if(gloved){
    tube([[0,0,-.135,.063,.058],[0,0,-.129,.069,.061],[0,0,-.078,.05,.05],
      [0,0,-.054,.057,.052],[0,0,-.031,.054,.046],[0,0,-.024,.045,.038]],leather,20)
    for(const [d,r] of [[-.132,.069],[-.116,.065],[-.054,.058]]){
      tube([[0,0,d-.004,r-.004,r-.009,.57],[0,0,d,r,r-.005,1.25],[0,0,d+.004,r-.004,r-.009,.71]],trim,20)
    }
    tube([[0,0,-.137,.062,.058],[0,0,-.136,.001,.001]],0x100b15)
  }else{
    // Overlapping bound wrist wraps and a thin metallic seam. The hand
    // silhouette starts above the wrap rather than at the sleeve opening.
    const binding=[0x3d455b,0x633528,0x433e27,0x473556,0x302632][id]
    for(let j=0;j<6;j++){
      const d=-.148+j*.017,r=.063-.0023*j
      const edge=j===0||j===5
      tube([[0,0,d,r-.009,r-.012,.51],[0,0,d+.003,r,r-.004,.85],
        [0,0,d+.011,r+.001,r-.004,1.25],[0,0,d+.019,r-.002,r-.006,.92],
        [0,0,d+.023,r-.009,r-.011,.56]],binding,20)
      if(edge)tube([[0,0,d+.003,r,r-.005,.43],[0,0,d+.006,r+.0016,r-.0025,.96],
        [0,0,d+.008,r+.001,r-.003,.63]],trim,20)
    }
    for(let j=0;j<4;j++){
      const u=(j-1.5)*.025
      tube([[u*.65,.034,-.039,.002],[u*.85,.036,-.023,.004],
        [u,.039,-.007,.004],[u,.041,.025,.002]],flesh,8)
    }
    tube([[-.031,-.069,.045,.004],[-.024,-.07,.046,.009,.002],[-.013,-.066,.046,.006,.001]],0xefbaa0,8)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setIndex(indices)
  g.computeVertexNormals()
  if(empty)g.scale(1.07,.61,1.08)
  return g
}

function armRig(wrist,side){
  const fore=wrist.parent,arm=fore.parent
  const upper=fore.position.length(),lower=wrist.position.length()
  const humerus=fore.position.clone().normalize(),radius=wrist.position.clone().normalize()
  const pole=v(),axis=v(),elbow=v(),q=new T.Quaternion(),x=v(),y=v(),z=v(),basis=new T.Matrix4()
  return function solve(goal,extension){
    axis.subVectors(goal,arm.position)
    const d=clamp(axis.length(),Math.abs(upper-lower)+.001,upper+lower-.001)
    axis.normalize()
    goal.copy(arm.position).addScaledVector(axis,d)
    pole.set(.43*side,-1,.12)
    pole.addScaledVector(axis,-pole.dot(axis)).normalize()
    const along=(upper*upper-lower*lower+d*d)/(2*d)
    elbow.copy(arm.position).addScaledVector(axis,along).addScaledVector(pole,sqrt(max(0,upper*upper-along*along)))
    arm.quaternion.setFromUnitVectors(humerus,x.subVectors(elbow,arm.position).normalize())
    z.subVectors(goal,elbow).normalize()
    fore.quaternion.setFromUnitVectors(radius,x.copy(z).applyQuaternion(q.copy(arm.quaternion).invert()))
    // Pronate into the punch. Leave the far fist in a high guard.
    y.set(.84*side*(1-extension),.23+.77*extension,.63*(1-extension))
    x.crossVectors(y,z).normalize()
    y.crossVectors(z,x)
    q.multiplyQuaternions(arm.quaternion,fore.quaternion).invert()
    wrist.quaternion.setFromRotationMatrix(basis.makeBasis(x,y,z)).premultiply(q)
  }
}

const jab=remaining=>ease(remaining,.005,.121)*(1-ease(remaining,.134,.215))
export function boxingPose(scene,skin,id,fists){
  const enemy=id===4,root=skin.parent,bone=name=>skin.skeleton.getBoneByName(name)
  const hips=bone('hips'),body=bone('body'),head=bone('head')
  const original=skin.geometry,plain=sleeves(skin)
  const fist=handShape(id,false),gloved=handShape(id,true),discard=handShape(id,true,true)
  const matte=new T.MeshStandardMaterial({vertexColors:true,roughness:.69,side:T.DoubleSide})
  const hide=[]
  // Sable's floating halo and veil are separate from her hand implements.
  if(id===3)root.traverse(o=>{
    if(o.name.startsWith('Sable ')&&o.renderOrder===3)hide.push(o)
  })
  const hands=[1,-1].map((side,i)=>{
    const wrist=bone('wrist'+side)
    hide.push(...wrist.children)
    const mesh=new T.Mesh(fist,matte),glove=new T.Mesh(discard,matte)
    mesh.name='Clenched fist';glove.name='Discarded gauntlet'
    mesh.castShadow=glove.castShadow=true
    wrist.add(mesh)
    scene.add(glove)
    return {side,wrist,mesh,glove,solve:armRig(wrist,side),contact:fists[i],start:v(),rotation:new T.Quaternion()}
  })
  const goal=v(),target=v(),flat=new T.Quaternion(),euler=new T.Euler()
  const size=id===1||enemy?1.14:1
  function reset(){
    skin.geometry=original
    for(const obj of hide)obj.visible=true
    for(const h of hands)h.mesh.visible=h.glove.visible=false
  }
  function pose(t,game,seat){
    skin.geometry=plain
    for(const obj of hide)obj.visible=false
    const {stage,age,boss,players}=game
    const actor=enemy?boss:players[seat]
    const intro=stage==='gloves',ko=stage==='knockout'&&enemy
    const toss=intro?age-(enemy?1.45:5.55):2.5
    const ready=ease(toss,.03,enemy?.68:.46)
    const elapsed=enemy?toss+1.45:(toss+.75)*1.45/.75
    const left=jab(enemy?boss.hand===-1?boss.punch:0:actor.leftTime||0)
    const right=jab(enemy?boss.hand===1?boss.punch:0:actor.rightTime||0)
    const hit=stage==='boxing'?sin(PI*clamp((actor.hit||0)/.16,0,1)):0
    const down=ko?ease(age,.09,.64):0
    const force=max(left,right),beat=t*6.75+seat*1.54,sideStep=sin(beat)*ready*(1-force)
    const recoil=hit*(game.punches%2?-1:1)
    const tug=sin(PI*ease(elapsed,0,1.32))*(1-ready)
    hips.position.x+=.077*sideStep
    hips.position.y-=ready*(.021+.041*cos(beat)**2)+.055*force
    hips.position.z=.074*force-.058*hit
    hips.rotation.y=.078*sideStep-.088*(left-right)
    body.rotation.set(.085*ready+.184*force-.143*hit+.13*tug,
      .081*sideStep-.26*(left-right)+.12*recoil-.19*sin(6*elapsed)*tug,
      -.064*sideStep+.095*recoil)
    head.rotation.set(.067*ready-.16*force-.24*hit+.32*tug,
      -.62*body.rotation.y+.25*recoil,-.36*body.rotation.z+.075*recoil)
    if(ko){
      root.translateZ(-.88*ease(age,0,.58))
      root.rotateX(-1.45*down)
      root.position.y+=.19*down+.22*sin(PI*down)
      head.rotation.x-=.3*(1-down)
      body.rotation.x+=.22*down
    }
    body.updateWorldMatrix(true,false)
    for(const [i,h] of hands.entries()){
      const {side,wrist,mesh,glove}=h
      const power=i?right:left
      const release=toss-(i?.074:0)
      const pull=ease(elapsed,i?.57:.06,i?1.06:.52)
      const cross=sin(PI*pull)
      const spread=ease(elapsed,1.02,1.48)
      // A crossed wrist tug, an outward flick, then both fists frame the face.
      goal.set(side*(.112-.115*cross+.39*spread),.206+.063*cross+.033*side-.074*spread,.37+.112*cross)
      target.set(side*(.174+.021*sideStep+.28*down),head.position.y-.024+.016*sin(beat+side)-.28*down,
        .238+.026*side-.036*hit)
      goal.lerp(target,ready)
      if(power){
        target.set(side*.088,enemy?1.49:1.72,.89)
        body.worldToLocal(root.localToWorld(target))
        goal.lerp(target,power)
      }
      h.solve(goal,power)
      mesh.visible=true
      mesh.geometry=release<0?gloved:fist
      mesh.scale.setScalar(size*(release<0?1.12:1))
      mesh.scale.x*=side
      wrist.localToWorld(h.contact.set(0,0,.063*size))
      glove.visible=release>=0
      if(release<0){
        wrist.getWorldPosition(h.start)
        wrist.getWorldQuaternion(h.rotation)
      }else{
        // A short parabolic flight, a low rebound, then a skid across the stone.
        const flight=min(1,release/.62),settle=ease(release,.62,.88)
        if(intro){
          target.set(side*(1.13+.13*i),0,.61-.34*i)
          root.localToWorld(target)
        }else{
          // Keep the discarded props fixed in the arena as the combatants
          // turn toward each other or topple after the final hit.
          target.set(actor.x+side*(1.1+.1*i),0,actor.z+(enemy?-.18:.33)+.12*i)
        }
        target.y=.054
        glove.position.lerpVectors(h.start,target,flight)
        glove.position.x+=.085*side*settle
        glove.position.y+=1.83*flight*(1-flight)+.09*sin(PI*settle)
        flat.setFromEuler(euler.set(0,side*(.72+i*.93),0))
        glove.quaternion.copy(h.rotation).slerp(flat,ease(flight,.25,1))
        glove.rotateX(2*PI*flight)
        glove.rotateZ(.71*side*sin(PI*flight))
        glove.scale.set(size*side,size,size)
      }
    }
  }
  return {pose,reset,dispose(){
    reset()
    for(const h of hands){h.mesh.removeFromParent();h.glove.removeFromParent()}
    for(const name of Object.keys(plain.attributes))plain.deleteAttribute(name)
    for(const part of [plain,fist,gloved,discard,matte])part.dispose()
  }}
}
