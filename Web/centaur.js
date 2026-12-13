import * as T from 'three'
import coatPlate from '../Content/Data/centaur.jpg'
import portraitSections from './Art/centaurProfiles.json'

const tau=2*Math.PI
const clamp=T.MathUtils.clamp, mix=T.MathUtils.lerp
const coatY=py=>(922-py)/326, coatZ=px=>(px-355)*.0052
const humanY=py=>1.39+(782-py)*.0018
const humanZ=.91
const saddleHeight=1.49
const legs=['FL','FR','HL','HR']
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)

// Geometry carries the side portrait around the horse and front/back portraits around
// the guide. Skin, embroidery and tack use a single draw and a single colour atlas.
function buildGuide(){
  const pos=[],uv=[],ids=[],weights=[],triangles=[],plan=[],lookup={}
  function joint(name,parent,x,y,z){
    lookup[name]=plan.length
    plan.push({name,parent,p:V(x,y,z)})
  }
  joint('body',null,0,1.09,0)
  joint('torso','body',0,1.44,humanZ)
  joint('head','torso',0,humanY(329),humanZ)
  for(const side of [-1,1]){
    const s=side<0?'L':'R'
    joint('arm'+s,'torso',side*.228,humanY(386),humanZ)
    joint('fore'+s,'arm'+s,side*.297,humanY(576),humanZ)
  }
  joint('tail','body',0,coatY(494),coatZ(151))
  joint('tailTip','tail',0,coatY(693),coatZ(69))
  for(const id of legs){
    const f=id[0]==='F',s=id[1]==='L'?-1:1
    const shift=(s<0?.028:-.028)*(f?1:-1)
    joint('upper'+id,'body',s*(f?.185:.192),coatY(f?568:562),coatZ(f?513:186)+shift)
    joint('lower'+id,'upper'+id,s*(f?.204:.217),coatY(f?727:723),coatZ(f?501:136)+shift)
    joint('pastern'+id,'lower'+id,s*(f?.218:.226),coatY(850),coatZ(f?500:110)+shift)
  }
  function vertex(p,pixel,a,b=a,w=0){
    const i=pos.length/3
    pos.push(p.x,p.y,p.z);uv.push(pixel[0]/2048,1-pixel[1]/1024)
    ids.push(lookup[a],lookup[b],0,0);weights.push(1-w,w,0,0)
    return i
  }
  // Orient each continuous sweep outwards, including mirrored and half-ring
  // projection surfaces. Open sections use their local centroid as reference.
  const center=V(),edgeA=V(),edgeB=V(),edgeC=V()
  function faceOut(firstVertex,firstIndex){
    const end=pos.length/3
    center.set(0,0,0)
    for(let i=firstVertex;i<end;i++)center.add(edgeA.fromArray(pos,i*3))
    center.multiplyScalar(1/(end-firstVertex))
    let volume=0
    for(let j=firstIndex;j<triangles.length;j+=3){
      edgeA.fromArray(pos,triangles[j]*3).sub(center)
      edgeB.fromArray(pos,triangles[j+1]*3).sub(center)
      edgeC.fromArray(pos,triangles[j+2]*3).sub(center)
      volume+=edgeA.dot(edgeB.cross(edgeC))
    }
    if(volume<0)for(let j=firstIndex;j<triangles.length;j+=3){
      const tmp=triangles[j+1];triangles[j+1]=triangles[j+2];triangles[j+2]=tmp
    }
  }
  function surface(rows,sides,vertexAt){
    const first=pos.length/3,index=triangles.length
    let last
    for(let j=0;j<rows.length;j++){
      const ring=[]
      for(let k=0;k<=sides;k++)ring.push(vertexAt(rows[j],k/sides*tau,j))
      if(last)for(let k=1;k<=sides;k++)triangles.push(last[k-1],last[k],ring[k],last[k-1],ring[k],ring[k-1])
      last=ring
    }
    faceOut(first,index)
  }
  const horseUV=p=>[355+p.z/.0052,922-p.y*326]
  const crossBody=[
    // Front/rear location, top/bottom in side view, torso half-width.
    [120,543,552,.016],[125,511,582,.11],[140,488,618,.24],[164,474,643,.318],
    [192,470,646,.353],[224,466,637,.337],[256,465,634,.296],[287,467,646,.299],
    [324,465,658,.321],[357,463,665,.337],[391,459,667,.350],[429,452,663,.351],
    [459,456,655,.335],[480,448,647,.319],[505,442,637,.307],[529,451,624,.289],
    [552,475,615,.255],[573,494,597,.202],[584,516,565,.11],[587,532,547,.022]
  ]
  surface(crossBody,34,([px,top,bottom,width],a)=>{
    const py=mix(bottom,top,(1+Math.sin(a))/2)
    const p=V(width*Math.cos(a),coatY(py),coatZ(px))
    return vertex(p,[px,py],'body')
  })
  // The seat has a shallow hollow, an upturned cantle, and a forward roll.
  surface([[278,463,.09],[285,448,.15],[292,425,.166],[302,432,.195],[317,452,.199],
    [340,460,.214],[367,460,.217],[398,452,.199],[416,443,.164],
    [435,416,.122],[446,409,.115],[453,420,.108],[451,451,.081]],24,([px,py,width],a)=>{
    const p=V(width*Math.cos(a),coatY(py+6.4-6.4*Math.sin(a)),coatZ(px))
    return vertex(p,[px,py+6.4-6.4*Math.sin(a)],'body')
  })
  // A tooled breastcollar follows the surface of the rib cage. Its bronze
  // clasp and leather strips sample the existing costume rather than adding
  // a material, texture, or transparent decal draw.
  const collar=crossBody.filter(row=>row[0]>=459).slice().reverse()
  for(const side of [-1,1])for(const edge of [-1,0,1]){
    surface(collar,8,([px,top,bottom,width],a)=>{
      const t=(587-px)/128,py=539-61*t-edge*3.1
      const v=clamp((bottom-py)/(bottom-top)*2-1,-.98,.98)
      const rx=edge?.009:.012,ry=edge?.005:.019
      const x=side*(width*Math.sqrt(1-v*v)+.007+rx*Math.sin(a))
      const p=V(x,coatY(py)+ry*Math.cos(a),coatZ(px)+.008)
      return vertex(p,edge?[807+t*9,394+2.4*Math.cos(a)]:[449+4*Math.cos(a),530+104*t],'body')
    })
  }
  surface([[.003,.029],[.046,.022],[.071,.013],[.080,.004],[.077,0]],26,([r,depth],a)=>{
    const x=r*Math.cos(a),y=r*Math.sin(a)
    const p=V(x,coatY(539)+y,coatZ(587)+.013+depth-.29*Math.abs(x))
    return vertex(p,[812+x*239,391-y*239],'body')
  })
  const fore=[[569,514,38,.133],[592,514,38,.136],[626,512,34,.118],[663,508,29,.10],[691,505,23,.079],[714,503,21,.070],[731,501,21,.064],[746,500,15,.050],[773,499,12,.043],[804,498,10,.041],[828,498,12,.046],[848,499,17,.064],[865,502,17,.068],[878,505,14,.053],[889,511,16,.06],[902,517,20,.071],[915,523,28,.084],[921,523,28,.084],[922,524,1,.004]]
  const hind=[[557,185,52,.155],[585,186,53,.157],[620,183,48,.143],[644,177,42,.128],[669,170,36,.112],[688,161,30,.094],[708,149,25,.079],[724,135,22,.066],[736,132,20,.061],[750,129,15,.049],[774,122,12,.044],[805,115,11,.042],[829,111,12,.047],[849,109,16,.062],[864,110,19,.068],[877,114,16,.058],[891,119,16,.06],[902,122,19,.069],[915,128,25,.080],[921,128,27,.082],[922,128,1,.004]]
  for(const id of legs){
    const front=id[0]==='F',side=id[1]==='L'?-1:1
    const upper=plan[lookup['upper'+id]].p,lower=plan[lookup['lower'+id]].p,foot=plan[lookup['pastern'+id]].p
    const shift=(side<0?.028:-.028)*(front?1:-1)
    surface(front?fore:hind,16,([py,px,rz,rx],a)=>{
      const y=coatY(py),pixelX=px+rz*Math.sin(a)
      const centerX=y>lower.y?mix(lower.x,upper.x,clamp((y-lower.y)/(upper.y-lower.y),0,1)):mix(foot.x,lower.x,clamp((y-foot.y)/(lower.y-foot.y),0,1))
      const p=V(centerX+rx*Math.cos(a),y,coatZ(pixelX)+shift)
      let aBone='upper'+id,bBone='lower'+id
      let w=T.MathUtils.smoothstep(lower.y+.075-y,0,.15)
      if(y>upper.y-.09){aBone='body';bBone='upper'+id;w=clamp((upper.y+.07-y)/.16,0,1)}
      if(y<lower.y-.08){aBone='lower'+id;bBone='pastern'+id;w=T.MathUtils.smoothstep(foot.y+.045-y,0,.09)}
      return vertex(p,[pixelX,py],aBone,bBone,w)
    })
  }
  // Individual flowing locks break up the silhouette surrounding the central plume.
  const tail=[[481,151,18,.079],[499,132,25,.096],[531,108,27,.11],[567,91,29,.115],[600,80,28,.108],[645,78,27,.098],[685,75,26,.088],[724,66,26,.086],[761,60,24,.073],[799,58,20,.068],[837,51,14,.048],[863,42,7,.022],[880,44,1,.003]]
  for(let lock=0;lock<7;lock++){
    const off=lock===0?0:((lock+1)>>1)*(lock%2?1:-1)
    const rows=tail.map(([py,px,rz,rx],j)=>{
      const t=j/(tail.length-1),wave=Math.sin(t*9+lock)
      return [py-(lock?12+Math.abs(off)*8:0)*t,px+off*(1.5+2.8*t)+wave*3*t,rz*(lock?.33:1),rx*(lock?.29:1),off*.028*Math.sin(Math.PI*t)+.018*wave*t]
    })
    surface(rows,lock?7:16,([py,px,rz,rx,spread],a)=>{
      const p=V(spread+rx*Math.cos(a),coatY(py),coatZ(px+rz*Math.sin(a)))
      return vertex(p,horseUV(p),'tail','tailTip',T.MathUtils.smoothstep(py,635,753))
    })
  }

  // Portrait cross-sections give the nose, eye sockets, jaw, ears, and the
  // braid real volume. Front and rear cameras see the appropriate textile.
  const frontCX=883,backCX=1300,pix=.0018
  function portraitVertex(py,pxNorm,front,width,depth,center,frontRadius,backRadius,aBone,bBone,w,relief,wrap=false){
    const fac=Math.sqrt(Math.max(0,1-pxNorm*pxNorm))*(front?1:-1)
    const x=center.x+pxNorm*width, y=humanY(py), z=center.z+depth*fac+relief
    let tx=front?frontCX+center.x/pix+pxNorm*frontRadius:backCX-center.x/pix-pxNorm*backRadius
    if(wrap){
      const theta=front?Math.asin(pxNorm):Math.PI-Math.asin(pxNorm)
      tx=1538+(theta+Math.PI/2)/tau*507
    }
    return vertex(V(x,y,z),[tx,py],aBone,bBone,w)
  }
  function humanSurface(rows,sides,at){
    for(const front of [true,false]){
      const first=pos.length/3,index=triangles.length
      let last
      for(const row of rows){
        const ring=[]
        for(let k=0;k<=sides;k++){
          const theta=-Math.PI/2+k/sides*Math.PI
          ring.push(at(row,(front?1:-1)*Math.sin(theta),front,Math.cos(theta)))
        }
        if(last)for(let k=1;k<=sides;k++)triangles.push(last[k-1],last[k],ring[k],last[k-1],ring[k],ring[k-1])
        last=ring
      }
      faceOut(first,index)
    }
  }
  const gauss=(d,w)=>Math.exp(-d*d/(w*w))
  humanSurface(portraitSections,40,([py,fw,bw,depth,offset],nx,front,round)=>{
    const r=(fw+bw)*.5,px=nx*r
    let relief=0
    if(front&&py<331){
      relief=round*(.043*gauss(px,9)*gauss(py-262,17)+.015*gauss(px,36)*gauss(py-297,13)
        -.010*gauss(Math.abs(px)-27,13)*gauss(py-240,8)+.011*gauss(Math.abs(px)-32,19)*gauss(py-263,18))
    }
    return portraitVertex(py,nx,front,r*pix,depth,V(0,0,humanZ+offset),fw,bw,'torso','head',1-T.MathUtils.smoothstep(py,308,350),relief,true)
  })
  const armRows=[
    [852,711,3,3],[845,706,8,6],[831,699,11,8],[812,695,17,10],[795,695,20,12],
    [777,696,22,15],[754,699,21,16],[736,697,25,20],[720,698,28,21],[691,701,27,22],
    [659,709,31,24],[630,718,36,27],[608,725,34,26],[590,730,30,21],[570,739,29,22],
    [548,747,31,24],[523,754,35,26],[500,760,39,27],[484,754,48,34],[462,760,48,35],
    [442,768,48,38],[423,773,49,39],[407,783,50,38],[390,790,47,37],[378,798,38,29],[369,804,17,19]
  ]
  for(const side of [-1,1]){
    const suffix=side<0?'L':'R'
    humanSurface(armRows,18,([py,cx,rx,rz],nx,front)=>{
      const x=side*(frontCX-cx)*pix,z=humanZ+.025*(1-T.MathUtils.smoothstep(py,379,606))
      const arm='arm'+suffix,fore='fore'+suffix
      let bone=arm,b=fore,w=T.MathUtils.smoothstep(py,546,615)
      if(py<417){bone='torso';b=arm;w=T.MathUtils.smoothstep(py,369,417)}
      return portraitVertex(py,nx,front,rx*pix,rz*pix,V(x,0,z),rx,rx,bone,b,w,0)
    })
    // Taper each pointed ear to its outer helix, sampling the matching portrait.
    const pts=[[44,249,.022],[53,249,.025],[63,245,.019],[72,240,.011],[78,236,.002]]
    surface(pts,10,([xx,yy,rr],a)=>{
      const x=side*xx*pix,y=humanY(yy)+rr*Math.cos(a),z=humanZ+.005+rr*.72*Math.sin(a)
      const front=Math.sin(a)>0
      return vertex(V(x,y,z),[front?frontCX+x/pix:backCX-x/pix,yy-(y-humanY(yy))/pix],'head')
    })
    // Bronze branches echo the small antlers visible in the three photographs.
    const branches=[
      [[36,196,5.1],[46,179,4.8],[57,162,4.1],[66,149,3.2],[62,133,2.6],[47,119,2],[38,105,.5]],
      [[57,162,3.5],[73,156,2.8],[79,146,2.2],[83,129,.5]],
      [[47,179,3.7],[68,176,3.2],[81,171,2.3],[86,155,.6]],
      [[65,148,2.3],[72,133,1.6],[72,122,.5]]
    ]
    for(const path of branches)surface(path,8,([xx,py,rr],a)=>{
      const x=xx*side+rr*Math.cos(a),z=humanZ+.008+.035*Math.sin((196-py)*.030)+pix*rr*Math.sin(a)
      return vertex(V(x*pix,humanY(py),z),[frontCX+side*xx+Math.cos(a)*rr*.6,py],'head')
    })
  }
  const braid=[[309,19,.077],[354,20,.096],[388,16,.145],[420,15,.169],[450,15,.178],[480,14,.174],[510,13,.171],[543,15,.166],[574,13,.163],[602,11,.156],[625,8,.15],[650,10,.148],[681,11,.150],[700,6,.15],[717,1,.147]]
  surface(braid,14,([py,rx,dz],a)=>{
    const x=rx*Math.cos(a)*pix,z=humanZ-dz-(.020+rx*.00025)*Math.sin(a)
    return vertex(V(x,humanY(py),z),[backCX-x/pix,py],'torso','head',1-T.MathUtils.smoothstep(py,312,395))
  })
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(ids,4))
  g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
  g.setIndex(triangles);g.computeVertexNormals();g.computeBoundingSphere();g.boundingSphere.radius+=.58
  return {geometry:g,plan}
}

export function createCentaur(){
  const {geometry,plan}=buildGuide()
  const root=new T.Group();root.name='Rowan Guide'
  const map=typeof document==='undefined'?null:new T.TextureLoader().load(coatPlate)
  if(map){map.colorSpace=T.SRGBColorSpace;map.anisotropy=4}
  const material=new T.MeshStandardMaterial({map,roughness:.78,metalness:.035,side:T.DoubleSide,emissive:0x211b15,emissiveIntensity:.30})
  const mesh=new T.SkinnedMesh(geometry,material);mesh.castShadow=true;mesh.receiveShadow=true
  mesh.boundingSphere=geometry.boundingSphere.clone();root.add(mesh)
  const bones={},rest={}
  for(const def of plan){
    const bone=new T.Bone();bone.name=def.name;bones[def.name]=bone;rest[def.name]=def.p
    bone.position.copy(def.p)
    if(def.parent)bone.position.sub(rest[def.parent])
    ;(bones[def.parent]||mesh).add(bone)
  }
  mesh.bind(new T.Skeleton(Object.values(bones)))
  const legData=legs.map((id,index)=>{
    const upper='upper'+id,lower='lower'+id,foot='pastern'+id
    const hip=rest[upper],knee=rest[lower],toe=rest[foot]
    return {upper:bones[upper],lower:bones[lower],foot:bones[foot],
      a:Math.hypot(knee.y-hip.y,knee.z-hip.z),b:Math.hypot(toe.y-knee.y,toe.z-knee.z),
      dy:hip.y-toe.y,dz:toe.z-hip.z,upperRest:Math.atan2(hip.z-knee.z,hip.y-knee.y),
      lowerRest:Math.atan2(knee.z-toe.z,knee.y-toe.y),sign:id[0]==='F'?1:-1,phase:[.04,.23,.54,.67][index]}
  })
  let stride=0,speed=0,lastX=0,lastZ=0,placed=false,wasRiding=false,bob=0
  function update(data,dt){
    root.visible=!!data[1970]
    if(!root.visible){placed=false;return}
    const x=data[1972],z=data[1973],riding=!!data[1971],time=data[10]
    const facing=Math.atan2(data[1974],data[1975])
    const moved=placed?Math.hypot(x-lastX,z-lastZ):0
    if(!placed||riding!==wasRiding){speed=0;stride=0;root.rotation.y=facing}
    else if(dt>0)speed=T.MathUtils.damp(speed,riding?clamp(moved/dt,0,10):0,13,dt)
    // Intermediate cast evaluations use dt=0. Preserve the previous motion sample.
    if(dt>0||!placed){lastX=x;lastZ=z}
    const turn=Math.atan2(Math.sin(facing-root.rotation.y),Math.cos(facing-root.rotation.y))
    root.rotation.y+=turn*(1-Math.exp(-dt*15))
    root.position.set(x,riding?data[data[2451]===1?2407:7]:0,z);placed=true;wasRiding=riding
    const gait=clamp(speed/5.4,0,1),gallop=T.MathUtils.smoothstep(speed,5.4,9)
    stride=(stride+dt*(1.65+.52*gallop)*gait)%1
    const wave=Math.sin(stride*tau),idle=Math.sin(time*1.85)
    bob=.006*idle*(1-gait)+gait*(.016+.028*wave+.012*Math.cos(stride*tau*2))
    bones.body.position.y=rest.body.y+bob
    // Two-link leg IK holds a hoof near the ground throughout its stance, then
    // folds the knee or hock on the return. Hind pair leads the fore pair.
    for(const leg of legData){
      const phase=(stride+leg.phase)%1,stance=.44-.13*gallop
      const reach=.35+.18*gallop
      const swing=clamp((phase-stance)/(1-stance),0,1),ease=swing*swing*(3-2*swing)
      const travel=phase<stance?reach*(1-2*phase/stance):reach*(2*ease-1)
      const raise=Math.sin(swing*Math.PI)*(.23+.15*gallop)*gait
      const dz=leg.dz+travel*gait,dy=leg.dy+bob-raise
      const dist=clamp(Math.hypot(dy,dz),Math.abs(leg.a-leg.b)+.0001,leg.a+leg.b-.0001)
      const phi=Math.atan2(-dz,dy),alpha=Math.acos(clamp((leg.a*leg.a+dist*dist-leg.b*leg.b)/(2*leg.a*dist),-1,1))
      const top=phi-leg.sign*alpha
      const kneeToHoofY=Math.cos(phi)*dist-leg.a*Math.cos(top),kneeToHoofZ=-Math.sin(phi)*dist+leg.a*Math.sin(top)
      const bottom=Math.atan2(-kneeToHoofZ,kneeToHoofY)
      leg.upper.rotation.x=(top-leg.upperRest)*gait
      leg.lower.rotation.x=(bottom-leg.lowerRest-(top-leg.upperRest))*gait
      leg.foot.rotation.x=-(leg.upper.rotation.x+leg.lower.rotation.x)*.77+raise*.81
    }
    const dx=data[32]-x,dz=data[33]-z,look=Math.atan2(dx,dz)-root.rotation.y
    const watch=!riding&&dx*dx+dz*dz<37?clamp(Math.atan2(Math.sin(look),Math.cos(look)),-.66,.66):-.08
    bones.head.rotation.y=T.MathUtils.damp(bones.head.rotation.y,watch+.055*Math.sin(time*.85),5,dt)
    bones.head.rotation.x=-.026+.024*idle+.055*gait*wave
    bones.torso.rotation.x=.035+.074*gait+.026*gait*wave
    bones.torso.rotation.z=.019*gait*Math.cos(stride*tau)+.008*Math.cos(time*1.2)
    for(const s of ['L','R']){
      const sign=s==='L'?-1:1
      bones['arm'+s].rotation.x=-.12+sign*(.048*Math.sin(time*1.66)+gait*.22*wave)
      bones['arm'+s].rotation.z=sign*.035
      bones['fore'+s].rotation.x=-.13-.24*gait-sign*.05*idle
    }
    bones.tail.rotation.x=.035+.26*gait+.095*gait*wave
    bones.tail.rotation.z=.09*Math.sin(time*1.4)+.105*Math.sin(time*2.3)*gait
    bones.tailTip.rotation.z=.15*Math.sin(time*1.4-.75)+.09*gait*Math.sin(stride*tau)
    bones.tailTip.rotation.x=.065+.19*gait+.07*Math.sin(time*2.3)
  }
  const soles=legs.map(id=>({bone:bones['pastern'+id],local:V(0,-.203,.014)}))
  return {root,soles,update,get saddleY(){return saddleHeight+bob},get bob(){return bob},
    dispose(){root.removeFromParent();mesh.skeleton.dispose();geometry.dispose();material.dispose();map?.dispose()}}
}
