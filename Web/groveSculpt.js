// Bark, foliage, antlers and luminous sap share one skinned surface per
// keeper. Draw all the little twigs as triangles on their parent limb.
import * as T from 'three'
import wood from './Art/elder-bark.jpg'
import rock from './Art/forest-schist.jpg'
import barkRelief from './Art/elder-bark-normal.jpg'
const {sin,cos,PI,min,max}=Math
const v=(...x)=>new T.Vector3(...x),tau=PI*2
export function groveMaterials(){
  const textures=[wood,rock,barkRelief].map((url,id)=>{
    const t=new T.TextureLoader().load(url)
    t.wrapS=t.wrapT=T.RepeatWrapping
    if(id<2)t.colorSpace=T.SRGBColorSpace
    return t
  })
  function layer(index){
    const m=new T.MeshStandardMaterial({map:textures[index],vertexColors:true,side:T.DoubleSide,roughness:.94})
    if(!index){m.normalMap=textures[2];m.normalScale.set(.39,.39)}
    m.onBeforeCompile=s=>{
      s.vertexShader='attribute float spirit; varying float sap;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n sap=spirit;')
      s.fragmentShader='varying float sap;\n'+s.fragmentShader
        .replace('#include <map_fragment>',`
          vec3 bark=texture2D(map,vMapUv).rgb;
          float fibre=dot(bark,vec3(0.32,0.56,0.12));
          diffuseColor.rgb*=mix(vec3(0.16)+bark*.42+vec3(fibre)*3.93,vec3(1.),step(.11,sap));
        `)
        .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance+=sap*vColor.rgb;')
    }
    return m
  }
  return {bark:layer(0),rock:layer(1),dispose(){textures.forEach(t=>t.dispose())}}
}
export function sculpt(seed){
  const pos=[],uv=[],pigment=[],spirit=[],index=[],bind=[],weights=[],bones=[],origins=[]
  let slot=0
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const paint=new T.Color()
  function joint(parent,name,x,y,z){
    const b=new T.Bone(),p=v(x,y,z)
    b.name=name;slot=bones.length;b.position.copy(p)
    if(parent){b.position.sub(origins[parent.userData.slot]);parent.add(b)}
    b.userData.slot=slot;origins.push(p);bones.push(b)
    return b
  }
  function on(b){slot=b.userData.slot}
  function point(p,s,t,color,light=0,f=1){
    const i=spirit.length;pos.push(p.x,p.y,p.z);uv.push(s,t)
    paint.setHex(color)
    pigment.push(paint.r*f,paint.g*f,paint.b*f)
    spirit.push(light);bind.push(slot,0,0,0);weights.push(1,0,0,0)
    return i
  }
  function tube(path,color,sides=7,glow=0,groove=.08){
    const centers=path.map(a=>v(...a)),base=spirit.length,spin=rnd()*tau
    const axis=v(1,0,0),bin=v(),tangent=v(),p=v()
    let along=0
    for(let i=0;i<path.length;i++){
      tangent.subVectors(centers[min(path.length-1,i+1)],centers[max(0,i-1)]).normalize()
      if(Math.abs(tangent.dot(axis))>.98)axis.set(0,1,0)
      axis.addScaledVector(tangent,-axis.dot(tangent)).normalize()
      bin.crossVectors(tangent,axis)
      if(i)along+=centers[i].distanceTo(centers[i-1])
      for(let j=0;j<=sides;j++){
        const a=tau*j/sides,d=spin+along*1.2+a*3
        const r=path[i][3]*(1+groove*(.61*sin(d)+.39*cos(7*a+spin)))
        p.copy(centers[i]).addScaledVector(axis,r*cos(a)).addScaledVector(bin,r*sin(a))
        const k=point(p,j/sides,along*.78,color,glow,1+groove*2*sin(d))
        if(i&&j)index.push(k-sides-2,k-sides-1,k,k-sides-2,k,k-1)
      }
    }
  }
  function knot(x,y,z,w,h,d,tint,glow=0,tilt=0,n=8){
    for(let i=0;i<=5;i++){
      const f=i*PI/5
      for(let j=0;j<=n;j++){
        const a=j*tau/n,px=w*cos(a)*sin(f),py=h*cos(f)
        const k=point(v(x+px*cos(tilt)-py*sin(tilt),y+py*cos(tilt)+px*sin(tilt),z+d*sin(a)*sin(f)),j/n,1-i/5,tint,glow)
        if(i&&j)index.push(k-n-2,k-n-1,k,k-n-2,k,k-1)
      }
    }
  }
  function leaf(x,y,z,w,angle,tilt,tint,glow=.08){
    const a=v(x,y,z),d=v(cos(angle),tilt,sin(angle)).multiplyScalar(w)
    const mid=a.clone().addScaledVector(d,.46),across=v(-sin(angle),.24,cos(angle)).multiplyScalar(w*.29)
    const u=point(a,0,0,tint,glow,.5)
    point(mid.clone().add(across),1,0,tint,glow)
    point(mid.clone().addScaledVector(v(0,1,0),w*.12),.5,.5,tint,glow,1.25)
    point(mid.clone().sub(across),1,1,tint,glow)
    point(a.clone().add(d),0,1,tint,glow,1.12)
    index.push(u,u+1,u+2,u+1,u+4,u+2,u+2,u+4,u+3,u+3,u,u+2)
  }
  // Elliptic petal fan in the plane of the shield. A taller stamen
  // catches the light and leaves the petals legible from the side.
  function flower(x,y,z,r,tint){
    const start=rnd()*tau
    const c=point(v(x,y,z+.016),0,0,tint,1.43)
    for(let i=0;i<=15;i++){
      const a=start+tau*i/15,petal=i%3!==0
      const radius=r*(petal?1:.48)
      const b=point(v(x+cos(a)*radius,y+sin(a)*radius,z+(petal?.006:0)),.5,.5,tint,petal?.97:1.24)
      if(i)index.push(c,b-1,b)
    }
    knot(x,y,z+.018,r*.41,r*.43,.012,0xffdc5a,1.14,0,4)
  }
  function finish(material,name){
    const g=new T.BufferGeometry()
    for(const [key,arr,n] of [['position',pos,3],['color',pigment,3],['uv',uv,2],['spirit',spirit,1]])
      g.setAttribute(key,new T.Float32BufferAttribute(arr,n))
    g.setIndex(index);g.computeVertexNormals();g.computeBoundingSphere()
    if(!bones.length)return new T.Mesh(g,material)
    g.setAttribute('skinIndex',new T.Uint16BufferAttribute(bind,4))
    g.setAttribute('skinWeight',new T.Uint8BufferAttribute(weights,4))
    const mesh=new T.SkinnedMesh(g,material)
    mesh.name=name;mesh.add(bones[0]);mesh.bind(new T.Skeleton(bones))
    mesh.boundingSphere=g.boundingSphere.clone();mesh.boundingSphere.radius*=1.4
    return mesh
  }
  return {rnd,joint,on,tube,knot,leaf,flower,finish}
}

export function keeperMesh(id,material){
  const {rnd,joint,on,tube,knot,leaf,finish}=sculpt(271+id*8191)
  const boss=id===3
  const light=[0xff9914,0x20ff9f,0xf353aa,0xff310e][id]
  const bark=[0x916445,0x756449,0x674337,0x4b3639][id]
  const ridge=[0xd59f63,0xaaa47b,0xc88968,0x855459][id],dark=0x281620
  const leafColors=[[0x6e9743,0xe2992b,0xc8b445],[0x317453,0x7abd59,0x8bd9a0],
    [0x6d4275,0xcc6895,0xff9abc],[0x491b32,0xae323d,0x882531]][id]
  function spray(x,y,z,size){
    for(let i=0;i<(boss?5:22);i++){
      const a=tau*rnd(),r=size*rnd()*.35
      leaf(x+r*cos(a),y+rnd()*size*.28,z+r*sin(a),size*(.53+rnd()*.64),a,rnd()*.99-.42,leafColors[Math.floor(3*rnd())],boss?.14:.1)
    }
  }
  const hips=joint(null,'heartwood',0,1.65,0)
  knot(0,1.72,0,.49,.37,.35,bark)
  const spine=joint(hips,'trunk',0,1.7,0)
  tube([[0,1.46,0,.34],[0,1.8,.03,.42],[.06,2.12,0,.39],[-.015,2.52,-.05,.53],[0,2.91,-.03,.64],[0,3.1,-.08,.52],[0,3.34,0,.23]],bark,17,0,.21)
  // The rib cage is a basket of weathered sapwood, split for the heart.
  for(let j=0;j<16;j++){
    const a=j*tau/16,x=cos(a),z=sin(a)
    tube([[x*.39,1.54+rnd()*.3,z*.34,.02],[x*.35,2.05,z*.32,.10],
      [x*.49,2.36,z*.4,.105],[x*.62,2.72,z*.48,.13],[x*.72,2.99,z*.405,.085],
      [x*.43,3.2,z*.34,.043]],j%3?bark:ridge,7,0,.2)
  }
  knot(0,2.69,.55,.22,.31,.08,dark)
  knot(0,2.69,.61,.12,.21,.067,light,.78)
  knot(0,2.705,.668,.049,.117,.024,boss?0xffb443:0xfffaaf,1.06)
  // Forks of sap converge at the heart. They continue down into the
  // eccentric roots and dress the flanks where the ribs meet the hips.
  for(let i=0;i<14;i++){
    const a=tau*i/14,x=cos(a),z=sin(a),j=rnd()
    const dx=sin(a+.42),dz=cos(a+.42)
    tube([[x*.4,2.28,.4*z,.023],[x*.45,1.978,.43*z,.073],
          [x*.58,1.63,.434*z,.082],[x*.57+.103*dx,1.28+.23*j,.45*z-.08*dz,.046],
          [x*.71+.109*dx,1+.27*j,.543*z-.17*dz,.004]],i%3===0?ridge:bark,6,.012,.21)
    if(i%2===0){
      tube([[x*.46,2.12,z*.43,.026],[x*.51,1.9,z*.44,.014],[x*.57,1.67,z*.493,.004]],light,4,.51)
      if(!boss)spray(x*.49,1.81,z*.452,.211)
    }
  }
  for(const side of [-1,1]){
    const s=side
    for(let k=0;k<4;k++){
      const y=2.28+k*.18
      tube([[0,y-.26,.44,.01],[s*.27,y-.1,.543,.056],[s*.52,y+.03,.366,.077],[s*.55,y+.16,.08,.035]],ridge,7,0,.15)
    }
    tube([[0,2.19,.54,.019],[s*.21,2.62,.62,.04],[s*.19,2.89,.58,.027],[s*.4,3.12,.41,.015]],light,5,.94)
  }
  const head=joint(spine,'brow',0,3.18,.17)
  knot(0,3.53,.19,.465,.56,.432,bark,.035,0,14)
  // Hollow eye sockets and carved, overhanging brows.
  for(const s of [-1,1]){
    knot(s*.19,3.61,.57,.18,.123,.064,dark,0,s*.21)
    knot(s*.177,3.61,.635,.104,.046,.032,light,2.15,s*(boss?.27:.15))
    knot(s*.171,3.61,.668,.017,.037,.008,boss?0xfff363:dark,boss?1.7:0)
    tube([[s*.017,3.63,.65,.025],[s*.13,3.706,.64,.09],[s*.33,3.78,.56,.108],[s*.49,3.93,.36,.014]],ridge,9,.045,.12)
    tube([[s*.108,3.54,.635,.026],[s*.259,3.535,.598,.074],[s*.44,3.67,.4,.046],[s*.59,3.73,.15,.002]],ridge,8)
    tube([[s*.12,3.48,.599,.018],[s*.29,3.416,.536,.076],[s*.39,3.548,.393,.069],[s*.32,3.717,.31,.03]],bark,8)
    for(let i=0;i<7;i++){
      const x=s*(.06+i*.032),z=.69-i*.013
      tube([[x,3.713+i*.014,z,.017],[x*1.26,3.857+i*.024,z-.054,.03],[x*1.51,4.014+i*.038,z-.253,.003]],i%2?bark:ridge,5)
    }
    for(let i=0;i<3;i++){
      const x=s*(.293+i*.066)
      tube([[x*.8,3.758,.365,.063],[x,3.45,.476-.069*i,.082],[x*.98,3.16,.54-i*.05,.066],[x*1.18,2.89-.12*rnd(),.5,.001]],i===1?ridge:bark)
    }
    for(let i=0;i<3;i++){
      const x=s*(.05+i*.104)
      tube([[x,3.383,.651,.04],[x*.99,3.254+rnd()*.061,.657,.001]],i===1?ridge:0xe1c188,5,.08)
    }
  }
  tube([[0,3.86,.503,.067],[0,3.66,.609,.072],[0,3.474,.702,.116],[0,3.415,.715,.024]],ridge,8)
  knot(0,3.305,.526,.297,.128,.134,dark)
  const jaw=joint(head,'split',0,3.37,.34)
  knot(0,3.177,.545,.304,.163,.167,bark)
  for(let i=-4;i<=4;i++){
    const x=i*.056
    tube([[x,3.252,.649,.029],[x*.87,3.32+.03*rnd(),.661,.001]],ridge,5)
    tube([[x,3.2,.67,.05],[x*1.18,3,.696,.045],[x*1.4,2.72+Math.abs(x)+.15*rnd(),.789,.003]],i%2?ridge:bark,6)
  }
  if(boss){
    on(head)
    knot(0,3.19,.52,.235,.235,.105,0xce2107,.53)
    for(let i=0;i<8;i++)knot((rnd()-.5)*.31,3.3-rnd()*.19,.61,.033,.028,.01,0xffba63,2.3)
  }
  const canopy=joint(head,'crown',0,3.69,0)
  for(let j=0;j<11;j++){
    const a=tau*j/11+.21,r=.61+rnd()*.46,h=.56+(j%3)*.15+rnd()*.53
    const x=cos(a),z=sin(a)
    const tip=3.82+h*(id===1?1.15:.97)
    tube([[x*.21,3.67,z*.21+.16,.175],[x*.38,3.97,z*.32+.16,.119],
      [x*r*.77,tip-.38,z*r*.71+.16,.082],[x*r,tip-.23,z*r+.16,.049],[x*r*.98,tip,z*r+.2,.004]],j%3===0?ridge:bark,7,0,.14)
    const u=x*r*.8+z*.23,w=z*r*.71-x*.23
    tube([[x*r*.77,tip-.38,z*r*.71+.16,.05],[u,tip-.3,w+.18,.033],[u+.16*x,tip+.03,w+.22,.002]],bark,5)
    spray(x*r,tip-.115,z*r+.13,.405)
    if(j%2)spray(u,tip-.206,w+.13,.32)
    if(j%3===1){
      const end=tip-.49-rnd()*.36
      tube([[u,tip-.3,w+.18,.011],[u,end,w+.18,.008]],ridge,4)
      knot(u,end,w+.18,.044,.088,.044,light,1.46)
    }
  }
  if(boss){
    // A broken deadwood crown reaches farther than the living canopy.
    for(const s of [-1,1]){
      tube([[s*.29,3.76,-.02,.19],[s*.72,4.036,-.32,.149],[s*1.28,4.205,-.35,.108],
        [s*1.57,4.64,-.32,.059],[s*1.51,4.99,-.24,.036],[s*1.77,5.36,-.17,.002]],bark,10,0,.16)
      for(let k=0;k<3;k++){
        const x=1.13+k*.187,y=4.18+k*.186,z=-.33+k*.026
        tube([[s*x,y,z,.066],[s*(x+.41),y+.15,z+.085,.042],[s*(x+.52),y+.44,z,.03],
          [s*(x+.67),y+.51,z+.09,.003]],ridge,6,.035)
        tube([[s*x,y,z,.031],[s*(x-.03),y+.29,z-.066,.018],[s*(x+.09),y+.52,z-.17,.003]],bark,6)
        tube([[s*(x+.12),y+.063,z+.101,.014],[s*(x+.352),y+.151,z+.105,.006]],light,4,.84)
      }
      on(spine)
      tube([[s*.54,2.98,-.23,.147],[s*1.09,3.24,-.32,.188],[s*1.35,3.21,-.54,.105],
        [s*1.75,3.57,-.65,.058],[s*1.85,4.04,-.84,.002]],bark,8)
      for(let k=0;k<5;k++){
        const x=.56+k*.186,y=3.11+k*.061,z=-.24-k*.065
        tube([[s*x,y,z,.112],[s*(x+.01),y+.21,z,.082],[s*(x+.21),y+.56,z-.01,.003]],ridge,6)
        tube([[s*x,y,z+.117,.017],[s*(x+.02),y+.19,z+.085,.015],[s*(x+.16),y+.46,z+.042,.007]],light,4,.87)
      }
      on(canopy)
    }
  }
  const arms=[],legs=[]
  for(const s of [-1,1]){
    const shoulder=joint(spine,'branch'+s,s*.77,2.982,.006)
    knot(s*.8,2.999,0,.386,.37,.337,bark,0,0,11)
    for(let k=0;k<9;k++){
      const a=tau*k/9,z=sin(a),x=cos(a)
      tube([[s*.731+x*.23,3.206,z*.246,.033],[s*.85+x*.318,2.964,z*.332,.076],
        [s*.927+x*.246,2.79,z*.258,.066],[s*1.087+x*.183,2.47,z*.172-.08,.041],
        [s*1.077+x*.121,2.22,z*.13-.112,.007]],k%3?bark:ridge,6,0,.14)
      if(k%3===0){
        spray(s*.885+x*.26,3.125,z*.31,.27)
        tube([[s*.926+x*.29,2.941,z*.339,.018],[s*1.1+x*.209,2.62,z*.251-.083,.014],
          [s*1.067+x*.146,2.36,z*.169-.1,.006]],light,4,.47)
      }
    }
    for(let i=0;i<6;i++){
      const z=(rnd()-.5)*.4,x=s*(.72+rnd()*.25),y=3.34+rnd()*.42
      tube([[x,2.92,z,.127],[x*1.13,3.21,z,.1],[x*1.38,y-.098,z,.046],[x*1.48,y,z,.004]],i%2?bark:ridge,6)
      if(i%2)spray(x*1.39,y-.174,z,.27)
    }
    tube([[s*.83,3,0,.206],[s*.99,2.712,-.043,.25],[s*1.09,2.323,-.116,.138],[s*1.075,2.12,-.056,.162]],ridge,9,0,.18)
    const elbow=joint(shoulder,'elbow'+s,s*1.075,2.12,-.056)
    knot(s*1.074,2.1,-.053,.18,.199,.18,bark)
    tube([[s*1.074,2.134,-.04,.154],[s*1.184,1.896,.079,.26],[s*1.164,1.574,.227,.169],[s*1.143,1.344,.315,.16]],bark,11,0,.21)
    for(let i=0;i<6;i++){
      const a=tau*i/6,dx=cos(a),dz=sin(a)
      tube([[s*1.076+.128*dx,2.109,-.04+.118*dz,.047],[s*1.179+.234*dx,1.885,.08+.226*dz,.061],
        [s*1.16+.169*dx,1.61,.22+.154*dz,.043],[s*1.14+.12*dx,1.353,.308+.109*dz,.013]],i%2?ridge:bark,6)
    }
    for(let i=0;i<3;i++){
      const z=.03+i*.071,x=1.21+.035*i
      tube([[s*x,1.499,z+.18,.04],[s*1.386,1.794,z,.079],[s*(1.52+.034*i),2.012+i*.08,z-.1,.046],
        [s*(1.58+.046*i),2.24+i*.12,z-.174,.002]],i===1?ridge:bark,6)
      if(i===1)spray(s*1.54,2.18,z-.075,.194)
    }
    knot(s*1.139,1.345,.327,.201,.202,.242,bark)
    for(let i=-2;i<=2;i++){
      const z=.332+.105*i,x=s*(1.141-.042*Math.abs(i)),y=.76+.073*Math.abs(i)
      tube([[x,1.367,z,.085],[x+s*.064,1.13,z+.031*i,.076],[x-s*.044,y+.094,z+.034*i,.055],[x-s*.224,y,z+.036*i,.004]],ridge,7)
    }
    arms.push({shoulder,elbow})
    const thigh=joint(hips,'thigh'+s,s*.306,1.648,0)
    tube([[s*.28,1.778,0,.241],[s*.346,1.362,.053,.246],[s*.398,.944,.099,.173]],bark,10,0,.19)
    const knee=joint(thigh,'root'+s,s*.398,.944,.099)
    knot(s*.394,.964,.094,.208,.211,.188,ridge)
    tube([[s*.398,.974,.09,.183],[s*.433,.635,-.059,.231],[s*.489,.253,0,.219],[s*.475,.03,.032,.311]],bark,11,0,.18)
    for(let i=0;i<5;i++){
      const x=s*(.216+i*.104),y=.88+.127*cos(i*1.62)
      tube([[x,.587,.125,.018],[x,.833,.224,.064],[x+s*.05,y+.224,.294,.051],
        [x+s*.11,y+.384,.357,.004]],i===3?ridge:bark,6)
    }
    for(let i=0;i<8;i++){
      const a=tau*i/8,x=cos(a),z=sin(a)
      tube([[s*.399+.119*x,.82,.033+.117*z,.064],[s*.454+.19*x,.391,.179*z,.078],[s*.47+.251*x,.118,.281*z,.103],[s*.498+.423*x,.034,.492*z,.009]],i%3===1?ridge:bark,6)
    }
    legs.push({thigh,knee})
  }
  const mesh=finish(material,boss?'Cursed elder':'Flower warden')
  return {mesh,hips,spine,head,jaw,canopy,arms,legs,light}
}
