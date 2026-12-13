import * as T from 'three'
import {createWizard,createAster} from './actors.js'

const V=(...a)=>new T.Vector3(...a), C=c=>new T.Color(c)
const {cos,sin,PI}=Math, mix=T.MathUtils.lerp
const X=V(1,0,0),Y=V(0,1,0),Z=V(0,0,1)

// All the parts rigidly attached to a joint share one indexed vertex-colour surface.
// A transported ellipse follows each spine, including the bends in the mane and tail.
function sculpt(){
  const pos=[],cols=[],tri=[]
  function sweep(rows,dye,sides=10,axis=X){
    let u=axis.clone()
    const ring=pos.length/3
    const path=rows.map(r=>V(r[0],r[1],r[2]))
    for(let j=0;j<path.length;j++){
      const row=rows[j],dir=path[Math.min(path.length-1,j+1)].clone().sub(path[Math.max(0,j-1)]).normalize()
      if(Math.abs(u.dot(dir))>.999)u.copy(Math.abs(dir.y)>.9?Z:Y)
      const v=V().crossVectors(dir,u).normalize()
      u=V().crossVectors(v,dir)
      const tint=C(row[5]??dye)
      for(let i=0;i<sides;i++){
        const a=PI*2*i/sides,c=cos(a)*row[3],s=sin(a)*(row[4]??row[3])
        pos.push(row[0]+c*u.x+s*v.x,row[1]+c*u.y+s*v.y,row[2]+c*u.z+s*v.z)
        cols.push(tint.r,tint.g,tint.b)
        if(j){
          const l=ring+(j-1)*sides+i,r=ring+(j-1)*sides+(i+1)%sides
          tri.push(l,r,l+sides,r,r+sides,l+sides)
        }
      }
    }
    const end=ring+(rows.length-1)*sides
    for(let i=1;i<sides-1;i++)tri.push(ring,ring+i+1,ring+i,end,end+i,end+i+1)
  }
  function bead(x,y,z,rx,ry,rz,dye,n=10){
    const rows=[]
    for(let i=0;i<=6;i++){
      const a=.015+(PI-.03)*i/6
      rows.push([x,y-cos(a)*ry,z,rx*sin(a),rz*sin(a)])
    }
    sweep(rows,dye,n)
  }
  function mesh(parent,material,x=0,y=0,z=0){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('color',new T.Float32BufferAttribute(cols,3))
    g.setIndex(tri);g.computeVertexNormals()
    const m=new T.Mesh(g,material)
    m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;parent.add(m)
    return m
  }
  return {sweep,bead,mesh}
}

function bridle(head,p){
  const {sweep,bead}=head
  const {hide,pearl,shade,hair,accent,metal,ink}=p
  // Poll, cheek, tapering nasal bridge, velvet muzzle and lower lip.
  sweep([[0,2.11,-.94,.04,.045],[0,2.075,-1.01,.127,.135],[0,1.99,-1.09,.155,.196],
    [0,1.91,-1.16,.142,.162],[0,1.831,-1.213,.102,.129],[0,1.72,-1.296,.089,.102],
    [0,1.655,-1.35,.104,.109,shade],[0,1.591,-1.379,.088,.072,shade],[0,1.578,-1.38,.039,.03,shade]],hide,18)
  sweep([[0,1.83,-1.15,.064,.068],[0,1.68,-1.24,.071,.064],[0,1.565,-1.313,.066,.044,shade],[0,1.559,-1.33,.038,.014,shade]],hide,12)
  for(const s of [-1,1]){
    bead(s*.084,1.893,-1.052,.082,.123,.127,hide)
    sweep([[s*.075,2.023,-.953,.053,.045],[s*.09,2.115,-.941,.047,.052],
      [s*.119,2.20,-.942,.027,.031],[s*.135,2.257,-.962,.003,.004,shade]],hide)
    sweep([[s*.087,2.085,-.982,.017,.013],[s*.104,2.145,-.984,.034,.019],[s*.127,2.222,-.967,.002,.005]],p.inner,8)
    bead(s*.139,1.979,-1.175,.027,.022,.043,ink)
    bead(s*.155,1.98,-1.184,.016,.017,.022,accent)
    bead(s*.165,1.989,-1.193,.007,.007,.007,pearl,6)
    sweep([[s*.116,1.999,-1.232,.004],[s*.156,2.011,-1.162,.017],[s*.154,1.992,-1.105,.002]],shade)
    bead(s*.073,1.659,-1.41,.024,.033,.025,ink,8)
    // Leather cheek straps, gilt browband, reins to the pommel.
    sweep([[s*.10,2.063,-.959,.023],[s*.168,1.919,-1.04,.023],[s*.132,1.776,-1.19,.018],[s*.108,1.683,-1.317,.017]],p.leather,8)
    sweep([[s*.105,2.086,-.979,.018],[s*.155,2.032,-1.084,.016],[s*.087,2.017,-1.227,.015],[0,1.994,-1.274,.019]],metal,8)
    sweep([[s*.11,1.686,-1.315,.017],[s*.083,1.707,-1.375,.02],[0,1.737,-1.424,.02]],p.leather,8)
    bead(s*.11,1.69,-1.324,.028,.03,.03,metal,8)
    bead(s*.167,1.926,-1.044,.03,.035,.032,metal,8)
    bead(s*.19,1.926,-1.044,.012,.022,.021,accent,6)
    sweep([[s*.11,1.69,-1.32,.013],[s*.244,1.637,-.964,.011],[s*.27,1.64,-.62,.012],[s*.21,1.74,-.31,.008]],p.leather,6)
  }
  // Tapered horn with a physical spiral and a polished socket.
  sweep([[0,1.97,-1.18,.09],[0,2.061,-1.231,.078],[0,2.083,-1.245,.056],[0,2.096,-1.257,.07]],metal,14)
  sweep([[0,2.08,-1.25,.058],[0,2.325,-1.434,.028,.028,pearl],[0,2.519,-1.58,.001]],accent,12)
  const thread=[]
  for(let i=0;i<=64;i++){
    const q=i/64,a=PI*12*q,w=(1-q)*.056
    thread.push([cos(a)*w,2.085+.43*q+.60*sin(a)*w,-1.252-.325*q+.80*sin(a)*w,.014*(1-q)+.001])
  }
  sweep(thread,metal,6)
  bead(0,1.996,-1.275,.032,.039,.018,accent,8)
  // Layered forelock between the ears.
  for(let i=-3;i<=3;i++){
    const x=i*.018
    sweep([[x,2.08,-.89,.019],[x*1.38,2.145,-1.014,.034,.034],
      [x*1.62+.024,2.116,-1.137,.029,.019],[x*1.22+.04,2.06,-1.228,.002]],i%2?hair:pearl,7)
  }
}

function body(parent,p,material){
  const g=sculpt(),{sweep,bead}=g
  const {hide,shade,hair,pearl,metal,accent}=p
  sweep([[0,1.14,-.953,.04,.056],[0,1.166,-.886,.193,.216],[0,1.19,-.71,.293,.303],
    [0,1.19,-.46,.322,.351],[0,1.158,-.226,.337,.352],[0,1.143,.049,.338,.347],
    [0,1.166,.323,.296,.31],[0,1.186,.563,.332,.315],[0,1.194,.758,.353,.326],
    [0,1.187,.91,.312,.288],[0,1.165,1.019,.225,.224],[0,1.165,1.077,.088,.123],[0,1.156,1.091,.024,.027]],hide,24)
  sweep([[0,1.189,-.572,.293,.372],[0,1.383,-.658,.253,.348],[0,1.557,-.735,.203,.29],
    [0,1.748,-.801,.171,.246],[0,1.898,-.874,.145,.198],[0,1.995,-.971,.128,.135],
    [0,2.01,-1.012,.126,.123]],hide,20)
  for(const s of [-1,1]){
    bead(s*.181,1.144,.726,.189,.31,.289,hide,16)
    bead(s*.169,1.166,-.57,.167,.285,.242,hide,16)
    sweep([[s*.054,1.986,-.825,.014],[s*.095,1.84,-.755,.057,.069],[s*.141,1.63,-.706,.064,.1],
      [s*.194,1.474,-.646,.018]],hide,10)
    // Breast collar with a raised gilt edge.
    for(const k of [0,.034])sweep([[s*.198,1.472+k,-.47,.029],[s*.294,1.313+k,-.71,.037],
      [s*.208,1.17+k,-.887,.038],[0,1.083+k,-.965,.041]],k?p.leather:metal,8)
    for(let i=0;i<4;i++)bead(s*(.073+i*.056),1.156+i*.04,-.967+i*.046,.016,.016,.016,metal,6)
  }
  bead(0,1.103,-.994,.082,.098,.038,metal)
  bead(0,1.103,-1.021,.057,.076,.023,accent,6)
  bridle(g,p)
  // Individually swept locks with silver highlights along the crest.
  for(let i=0;i<23;i++){
    const q=i/22,s=i%2?1:-1,y=2.04-.525*q,x=s*(.054+.112*q),z=-.918+q*.49
    sweep([[0,y-.058,z-.044,.039],[x*.43,y+.072,z+.044,.058,.049],
      [x*.94,y+.073+sin(i*2)*.025,z+.163,.046,.043],[x*1.35,y-.033,z+.243,.032,.039],
      [x*1.62,y-.076+.055*cos(i),z+.32+.067*cos(i*2),.002,.006,i%3?pearl:accent]],
      i%4===0?shade:i%3===1?pearl:hair,8)
  }
  // Padded saddlecloth with contrasting borders.
  sweep([[0,1.239,-.368,.296,.285],[0,1.205,-.315,.348,.33],[0,1.174,.045,.366,.341],
    [0,1.20,.361,.331,.319],[0,1.231,.485,.33,.291]],p.cloth,20)
  for(const [z,w] of [[-.316,.352],[.39,.336],[.48,.337]])
    sweep([[0,1.206,z-.012,w,.33],[0,1.206,z+.012,w,.33]],metal,20)
  sweep([[0,1.506,-.305,.157,.088],[0,1.489,-.235,.232,.062],[0,1.481,.01,.225,.062],
    [0,1.508,.231,.244,.079],[0,1.554,.30,.211,.062],[0,1.571,.32,.091,.028]],p.leather,16)
  g.mesh(parent,material)
}

function leg(parent,p,material,s,rear){
  const upper=sculpt(),lower=sculpt(),x=s*(rear?.219:.205),z=rear?.74:-.602
  const hockY=rear?.572:.503,hockZ=rear?.193:.01
  const {hide,shade,metal,ink}=p
  // Hip to hock, shoulder to carpus. The return angle lets the fetlocks trail in flight.
  upper.sweep(rear?[[0,.173,0,.115,.159],[0,0,0,.145,.233],[0,-.205,-.076,.135,.177],
    [0,-.307,-.061,.106,.132],[0,-.398,.063,.081,.089],[0,hockY-1.133,hockZ,.061,.077],[0,hockY-1.19,hockZ,.047,.056]]:
    [[0,.193,0,.074,.126],[0,0,0,.121,.179],[0,-.172,.018,.125,.142],[0,-.314,.057,.089,.093],
    [0,-.482,.024,.054,.067],[0,hockY-1.134,hockZ,.061,.063],[0,hockY-1.19,hockZ,.047,.047]],hide,12)
  lower.sweep([[0,.052,0,.045,.049],[0,0,0,.061,.071],[0,-.129,0,.047,.054],
    [0,.225-hockY,.014,.039,.047,shade],[0,.188-hockY,.018,.057,.062,shade],
    [0,.093-hockY,-.033,.052,.055,shade]],hide,10)
  lower.sweep([[0,.12-hockY,-.024,.061,.07],[0,.087-hockY,-.042,.076,.084],
    [0,.024-hockY,-.063,.082,.096],[0,-hockY,-.064,.077,.094]],ink,12)
  for(const [y,r,d] of [[.095,.078,metal],[.267,.052,metal],[.31,.057,p.leather],[.362,.056,metal]])
    lower.sweep([[0,y-hockY,y<.1?-.041:.009,r,r+.008],[0,y+.019-hockY,y<.1?-.036:.009,r,r+.006]],d,10)
  const limb=upper.mesh(parent,material,x,1.162,z)
  const shin=lower.mesh(limb,material,0,hockY-1.162,hockZ)
  return {limb,shin,s,rear}
}

function tail(parent,p,material){
  const g=sculpt()
  for(let i=0;i<24;i++){
    const a=i*2.4,x=.143*cos(a),y=.15*sin(a),len=.928+.286*cos(4*a)
    g.sweep([[x*.23,0,-.035,.053],[x*.54,.031+y*.29,.129,.062],
      [x*.94,-.108+y*.6,len*.31,.07],[x*1.12+.053,-.25+y,len*.57,.065],
      [x*.9+.131,-.28+y*.79,len*.797,.045,.031,i%3?p.hair:p.accent],
      [x*.61+.015,-.234+y*.63,len,.002,.005,p.pearl]],i%5?i%3?p.hair:p.pearl:p.shade,8)
  }
  return g.mesh(parent,material,0,1.382,.95)
}

function wing(parent,p,material,s){
  const g=sculpt(),{sweep}=g
  // Leading edge follows the humerus, elbow and wrist. The feather fans overlap from
  // their trailing edge toward the front, with shorter coverts on the shoulder.
  sweep([[0,0,0,.143,.16],[s*.37,.145,-.026,.16,.211],[s*.79,.272,.126,.153,.242],
    [s*1.22,.391,.115,.137,.166],[s*1.62,.47,.047,.091,.126],[s*2.12,.49,.094,.024,.041]],p.hair,12,Y)
  function feather(x,y,z,dx,dy,dz,radius,dye,tip,crest){
    const rings=[]
    for(const [u,w] of [[0,.27],[.2,.78],[.45,1],[.78,.68],[.9,.43],[1,.018]]){
      const bend=sin(u*PI)
      rings.push([s*(x+dx*u+.045*bend),y+dy*u+.088*bend,z+dz*u-.076*bend,
        w*radius*.30,w*radius,u===1?tip:u===.9?dye:u===0?p.shade:dye])
    }
    sweep(rings,dye,8,Y)
    if(crest)sweep(rings.slice(1,5).map(([x,y,z,h],i)=>[x,y+h,z,.009-i*.002]),p.metal,5,Y)
  }
  for(let i=0;i<11;i++){
    const q=i/10
    feather(.985+q*.49,.309+q*.114,.133, .194+q*1.067,.022+.14*q+.081*cos(q*PI*2),1.28-q*.994,.151,
      i%3?p.hide:p.pearl,i%2?p.accent:p.metal,i%2===0)
  }
  for(let i=0;i<9;i++){
    const q=i/8
    feather(.066+q*.872,.028+.297*q,.033,.25-.097*q,.025+.098*q,.889+.459*q,.122,
      i%3?p.hide:p.hair,p.accent,false)
  }
  for(let row=0;row<2;row++){
    for(let i=0;i<16;i++){
      const q=i/15
      feather(q*1.56,.103+.405*q+row*.043,.035-row*.085,.12+.668*q*q-.12*row,
        .013+.043*q,(.627+.172*sin(q*PI)-.347*q*q)*(1-row*.4),.118,
        row?p.hair:i%2?p.shade:p.pearl,row?p.metal:p.pearl,row===1&&i%3===0)
    }
  }
  // Gold inlay and luminous stones along the leading edge.
  sweep([[0,.123,-.096,.031],[s*.407,.272,-.157,.038],[s*.836,.383,-.043,.027],
    [s*1.225,.489,-.012,.021],[s*1.656,.525,-.039,.016],[s*2.16,.52,.067,.002]],p.metal,7,Y)
  for(let i=0;i<6;i++){
    const t=i/6
    g.bead(s*(.454+t),.313+.231*t,-.141+.205*t,.055,.047,.057,p.metal,7)
    g.bead(s*(.455+t),.343+.23*t,-.156+.205*t,.039,.032,.038,p.accent,7)
  }
  return g.mesh(parent,material,s*.235,1.354,-.518)
}

// Reconstruct the previous wingtip positions in mount space for two tapering wakes.
// On a sharp bank the filaments follow the tip rather than sweeping through the body.
function slipstream(parent,accent){
  const g=new T.BufferGeometry(),n=24,indices=[],colors=[]
  const coords=new T.BufferAttribute(new Float32Array((n+1)*6*3*3),3).setUsage(T.DynamicDrawUsage)
  const color=C(accent)
  for(let k=0;k<6;k++)for(let i=0;i<=n;i++){
    const f=(1-i/n)**1.7,a=(k*(n+1)+i)*2
    colors.push(0,0,0,0,color.r,color.g,color.b,.78*f,0,0,0,0)
    if(i){
      const j=a*1.5
      indices.push(j-3,j-2,j,j-2,j+1,j,j-2,j-1,j+1,j-1,j+2,j+1)
    }
  }
  g.setIndex(indices);g.setAttribute('position',coords);g.setAttribute('color',new T.Float32BufferAttribute(colors,4))
  const mat=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false})
  mat.forceSinglePass=true
  const trail=new T.Mesh(g,mat)
  trail.frustumCulled=false;parent.add(trail)
  const v=V(),rot=new T.Euler(0,0,0,'YXZ')
  return function draw(t,f,b){
    trail.visible=f>.35
    if(!trail.visible)return
    mat.opacity=(f-.35)/.65
    let j=0
    for(const s of [-1,1])for(let k=0;k<3;k++)for(let i=0;i<=n;i++){
      const q=i/n,a=1-k*.1
      wingPose(rot,s,t-q*.232,f,b)
      v.set(s*(1.179+a*1.557),.331+.254*a+.081*cos(a*PI*2),1.413-.994*a)
      v.x*=.561+.439*f;v.z*=.66+.34*f;v.applyEuler(rot)
      const x=s*.235+v.x-q*q*b*1.83,y=1.354+v.y+q*.135*sin(t*5+q*5+k),z=v.z-.518+q*(5.12-k)
      const r=(1-q)*(.105-k*.022)*Math.min(1,16*q+.09)
      coords.setXYZ(j++,x-r*s,y-r*.45,z)
      coords.setXYZ(j++,x,y,z)
      coords.setXYZ(j++,x+r*s,y+r*.45,z)
    }
    coords.needsUpdate=true
  }
}

function wingPose(rot,s,t,f,b){
  rot.set(-.039+.265*(1-f),-s*(1-f)*1.245,
    s*(-.15*(1-f)+sin(t*4.74)*f*.325+.062*f)+b*.093,'YXZ')
}

export function skyUnicorn(dark=false,accent=0x74eaff){
  const root=new T.Group(),bodyRoot=new T.Group(),seat=new T.Group()
  root.add(bodyRoot);bodyRoot.add(seat);seat.position.set(0,1.547,.006)
  const p=dark?
    {hide:0x231d39,shade:0x100c20,pearl:0x72518f,hair:0x412764,metal:0xbe7d58,cloth:0x71103c,
      accent:C(0xfc378e).multiplyScalar(2.8),leather:0x381628,inner:0x601e42,ink:0x080313}:
    {hide:0xf6f6ff,shade:0xabb9d3,pearl:0xfff6de,hair:0xd4e5ff,metal:0xffbf54,cloth:0x173d6e,
      accent:C(accent).multiplyScalar(1.68),leather:0x57354a,inner:0xd2a6ac,ink:0x262238}
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:dark?.46:.55,metalness:.09})
  body(bodyRoot,p,material)
  const wings=[],legs=[],tailMesh=tail(bodyRoot,p,material)
  for(const s of [-1,1]){
    wings.push(wing(bodyRoot,p,material,s))
    for(const rear of [false,true])legs.push(leg(bodyRoot,p,material,s,rear))
  }
  const drawTrail=slipstream(bodyRoot,p.accent)
  function update(timeSeconds,flight01=0,bankSigned=0){
    const f=T.MathUtils.clamp(flight01,0,1),b=T.MathUtils.clamp(bankSigned,-1,1)
    const t=timeSeconds+(dark?.705:.0)
    bodyRoot.position.y=f*.061*sin(t*4.74-.91)
    wingPose(wings[0].rotation,-1,t,f,b)
    wingPose(wings[1].rotation,1,t,f,b)
    for(const wing of wings)wing.scale.set(.561+.439*f,1,.66+.34*f)
    tailMesh.rotation.set(mix(1.028,-.145,f)+.057*sin(t*4.5),sin(t*4.1)*.102-b*.35,.096*cos(t*5.1))
    for(const {limb,shin,s,rear} of legs){
      const wave=sin(t*4.74+s*.83+(rear?2.55:0))
      limb.rotation.x=f*((rear?-.629:.776)+.18*s+wave*.21)
      shin.rotation.x=f*((rear?-.383:-1.837)+wave*.183)
    }
    for(const rider of seat.children)rider.userData.rideTick?.(timeSeconds,f,b)
    drawTrail(t,f,b)
  }
  update(0)
  return {root,seat,update}
}

// Use the same four player rigs, their individual wands and the Tribunal's Aster.
export function makeRider(hero){
  const aster=hero===4,mage=aster?createAster():createWizard(hero)
  const root=new T.Group(),skin=mage.root.children.find(c=>c.isSkinnedMesh)
  const torso=skin.skeleton.getBoneByName('body'),head=skin.skeleton.getBoneByName('head')
  const privateMaterials=[]
  if(aster){
    mage.root.traverse(o=>{
      if(o.isSprite){
        o.material=o.material.clone();o.material.color.setHex(0xbc7bff)
        privateMaterials.push(o.material)
      }
    })
  }
  root.add(mage.root)
  mage.root.scale.setScalar(aster?1.13:1)
  let prev=0
  root.userData.rideTick=(t,f=0,b=0)=>{
    const cast=root.userData.cast||0
    if(root.userData.onFoot){
      mage.ride(0,PI,PI)
      mage.root.position.y=0
      mage.root.rotation.y=PI
      mage.update(t,T.MathUtils.clamp(t-prev,0,.055),root.userData.walk||0,cast)
      prev=t
      return
    }
    mage.update(t,T.MathUtils.clamp(t-prev,0,.055),0,cast)
    mage.ride(.025,PI,PI)
    mage.root.position.y=(mage.root.position.y-.025)*mage.root.scale.y
    torso.rotation.x+=f*(.266+.039*cos(t*4.74))-.145*cast
    torso.rotation.z+=.138*b
    head.rotation.x-=.166*f
    prev=t
  }
  root.userData.speak=mage.speak
  root.userData.tip=mage.tip
  root.userData.dispose=()=>{for(const resource of privateMaterials)resource.dispose();mage.dispose()}
  root.userData.rideTick(0,0,0)
  return root
}
