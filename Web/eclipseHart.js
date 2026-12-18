import {bindRegalia,chased} from './ossuaryCast.js'
import {anatomy,chooseAnatomy,weathered} from './ossuary.js'
import * as T from 'three'

const {sin,cos,atan2,acos,sqrt,abs,max,min,floor,PI}=Math,tau=PI*2
const {clamp,lerp,smoothstep}=T.MathUtils
const V=(x,y,z)=>new T.Vector3(x,y,z)
const fur=1,gilt=2,enamel=3,shine=4,iris=5,velvet=6,umbra=7,crystal=8,stream=9
const marrow=10,gristle=11,hollow=12,witch=13,rag=14,filigree=15,wine=0x711a20
const silver=0xe1efff,ice=0xadcde9,snow=0xfffbf0,shade=0x537192,
  night=0x140f29,lapis=0x1e355e,
  gold=0xffb843,sun=0xffdb87,mint=0x76ffff

// The whole animal shares an indexed, skinned surface. Sculpt in bind
// coordinates so all materials, including the lace, follow the moving skin.
function sculpture(lite){
  const bones=[],pos=[],normal=[],color=[],uv=[],kind=[],joints=[],weights=[],index=[]
  const liveFace=[]
  const rgb=new T.Color(),a=V(),b=V(),c=V()
  function joint(parent,x,y,z){
    const j=new T.Bone()
    j.rest=V(x,y,z);j.position.copy(j.rest)
    if(parent){parent.add(j);j.position.sub(parent.rest)}
    j.slot=bones.length;bones.push(j)
    return j
  }
  function grid(joint,n,m,coat,tint,point,reverse=false){
    const start=kind.length,stride=m+1
    rgb.setHex(tint)
    for(let i=0;i<=n;i++)for(let k=0;k<=m;k++){
      const [p,gain=1,u=k/m,v=i/n]=point(i/n,k/m)
      pos.push(p.x,p.y,p.z)
      color.push(rgb.r*gain,rgb.g*gain,rgb.b*gain)
      uv.push(u,v);kind.push(coat)
      joints.push(joint.slot,0,0,0);weights.push(1,0,0,0)
    }
    for(let i=0;i<=n;i++)for(let k=0;k<=m;k++){
      const p=start+i*stride+k,q=p+stride
      a.fromArray(pos,3*(i===n?p:q)).sub(c.fromArray(pos,3*(i?p-stride:p)))
      b.fromArray(pos,3*(k===m?p-m+1:p+1)).sub(c.fromArray(pos,3*(k?p-1:p+m-1)))
      a.cross(b).normalize()
      if(reverse)a.negate()
      normal.push(a.x,a.y,a.z)
      if(k===m||i===n)continue
      if(reverse)index.push(p,p+1,q,q,p+1,q+1)
      else index.push(p,q,p+1,q,q+1,p+1)
    }
  }
  // Oval sections running along the spine, upright neck or a long bone.
  // A row stores station, transverse offset, centre, radii and optional shade.
  function loft(j,axis,rows,tint,coat=fur,m=lite?14:18,flutes=0){
    const first=rows[0][0],last=rows[rows.length-1][0]
    grid(j,rows.length-1,m,coat,tint,(t,u)=>{
      const [h,x,y,w,r,g=1]=rows[Math.round(t*(rows.length-1))]
      const f=1+(flutes?.061*cos(flutes*u*tau):0),dx=w*sin(u*tau)*f,dy=r*cos(u*tau)*f
      const p=axis==='y'?V(x+dx,h,y+dy):V(x+dx,y+dy,h)
      return [p,g,u,t]
    },axis==='y'?last>first:last<first)
  }
  // Swept, tapered profiles with a transported frame keep the many forked
  // branches smooth across changes in direction.
  function sweep(j,points,radii,tint,coat=fur,m=lite?6:9,n=0,flat=1,ridges=0){
    const line=new T.CatmullRomCurve3(points.map(p=>V(...p)))
    n=n||max(3,(points.length-1)*(lite?2:3))
    const frame=line.computeFrenetFrames(n,false)
    let p,r0
    grid(j,n,m,coat,tint,(t,u)=>{
      const i=Math.round(t*n)
      if(!u){
        p=line.getPointAt(t)
        const x=t*(radii.length-1),k=min(radii.length-2,floor(x))
        r0=max(.0006,lerp(radii[k],radii[k+1],x-k))
      }
      const f=1+(ridges?.113*cos(ridges*tau*u+2.29*t):0),r=r0*f
      return [p.clone().addScaledVector(frame.normals[i],r*cos(tau*u))
        .addScaledVector(frame.binormals[i],flat*r*sin(tau*u)),.8+.2*t]
    },true)
  }
  function gem(j,xyz,radii,tint,coat=fur,m=lite?9:14,n=lite?6:9,tilt=null){
    const centre=V(...xyz)
    grid(j,n,m,coat,tint,(t,u)=>{
      const h=.001+(PI-.002)*t
      const p=V(radii[0]*sin(h)*cos(tau*u),radii[1]*sin(h)*sin(tau*u),radii[2]*cos(h))
      if(tilt)p.applyEuler(tilt)
      return [p.add(centre),1,sin(h)*cos(tau*u),sin(h)*sin(tau*u)]
    })
  }
  function ring(j,xyz,r,w,tint=gold,tilt=null,n=lite?28:46,coat=gilt){
    const center=V(...xyz)
    grid(j,n,lite?4:6,coat,tint,(t,u)=>{
      const radius=r+w*cos(tau*u)
      const p=V(radius*cos(tau*t),radius*sin(tau*t),w*sin(tau*u))
      if(tilt)p.applyEuler(tilt)
      return [p.add(center)]
    })
  }
  function shell(j,outline,openings,point,s){
    const border=[],steps=lite?3:5
    for(let i=0;i<outline.length;i++){
      const v=k=>new T.Vector2(...outline[(k+outline.length)%outline.length])
      const curve=new T.QuadraticBezierCurve(v(i-1).lerp(v(i),.5),v(i),v(i+1).lerp(v(i),.5))
      for(let k=0;k<steps;k++)border.push(curve.getPoint(k/steps))
    }
    const holes=openings.map(([x,y,w,h,tilt])=>{
      const n=w>.17?(lite?11:19):(lite?7:11)
      return Array.from({length:n},(_,i)=>{
        const u=w*cos(i*tau/n),v=h*sin(i*tau/n)
        return new T.Vector2(x+u*cos(tilt)-v*sin(tilt),y+v*cos(tilt)+u*sin(tilt))
      })
    })
    const start=kind.length
    const tri=(a,b,c)=>s>0?index.push(a,b,c):index.push(a,c,b)
    for(const loop of [border,...holes]){
      const first=kind.length
      for(let i=0;i<loop.length;i++){
        const {x,y}=loop[i],n=loop.length
        const tangent=loop[(i+1)%n].clone().sub(loop[(i+n-1)%n]).normalize()
        const slope=(point([x+.001,y])[2]-point([x-.001,y])[2])*500
        for(const side of [1,0,-1]){
          const r=side?0:.009,h=side*.028
          const norm=V(s*(-side*slope-tangent.y*(side?.32:1)),tangent.x*(side?.32:1),side).normalize()
          pos.push(...point([x-r*tangent.y,y+r*tangent.x,h]))
          normal.push(norm.x,norm.y,norm.z)
          color.push(.153,.494,.501)
          uv.push(x,y);kind.push(gilt)
          joints.push(j.slot,0,0,0);weights.push(1,0,0,0)
        }
        for(let k=0;k<2;k++){
          const a=first+i*3+k,b=first+(i+1)%n*3+k
          tri(a,b,b+1);tri(a,b+1,a+1)
        }
      }
    }
    for(const face of T.ShapeUtils.triangulateShape(border,holes)){
      const [a,b,c]=face.map(i=>start+3*i)
      tri(a,b,c);tri(a+2,c+2,b+2)
    }
  }
  function finish(mat){
    const g=new T.BufferGeometry()
    for(const [key,data,size] of [['position',pos,3],['normal',normal,3],['color',color,3],
      ['uv',uv,2],['coat',kind,1],['skinWeight',weights,4]])g.setAttribute(key,new T.Float32BufferAttribute(data,size))
    g.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4))
    anatomy(g,index,i=>{
      const k=kind[i]
      if(i>=liveFace[0]&&i<liveFace[1])return -1
      return k>=marrow?1:k===fur||k===stream?-1:0
    })
    const stag=new T.SkinnedMesh(g,mat)
    stag.name='Asterion'
    stag.add(bones[0]);stag.bind(new T.Skeleton(bones))
    stag.boundingSphere=new T.Sphere(V(0,3,0),6.6)
    stag.castShadow=true;stag.receiveShadow=true
    g.addEventListener('dispose',()=>stag.skeleton.dispose())
    return stag
  }
  function chasedPiece(key,b){
    bindRegalia(key,lite,b.slot,{pos,norm:normal,skin:joints,weight:weights,idx:index},alloy=>{
      color.push(1,1,1);uv.push(alloy,-1);kind.push(0)
    })
  }
  function faceBoundary(){liveFace.push(kind.length)}
  return {grid,joint,loft,sweep,gem,ring,shell,finish,faceBoundary,chasedPiece}
}

function silhouette(shop,base,lite){
  const {joint,loft,sweep}=shop
  const body=joint(base,0,2.226,-1.018)
  const neck=joint(body,0,2.484,.864),head=joint(neck,0,3.643,1.424)
  const tail=joint(body,0,2.496,-1.706)
  // Sloping croup, high withers, deep brisket and tucked flank.
  loft(body,'z',[
    [-1.936,0,2.294,.012,.024],[-1.896,0,2.284,.192,.226],[-1.781,0,2.258,.379,.401],
    [-1.602,0,2.23,.492,.518],[-1.37,0,2.229,.577,.586],[-1.041,0,2.227,.596,.609],
    [-.713,0,2.202,.531,.556],[-.49,0,2.182,.502,.526],[-.214,0,2.164,.559,.594],
    [.124,0,2.153,.643,.669],[.441,0,2.154,.674,.729],[.786,0,2.181,.688,.792],
    [1.038,0,2.194,.625,.79],[1.251,0,2.183,.556,.715],[1.438,0,2.209,.436,.61],
    [1.571,0,2.251,.277,.462],[1.64,0,2.259,.093,.223],[1.665,0,2.279,.002,.033]
  ],silver,fur,lite?22:29)
  loft(neck,'y',[
    [1.912,0,1.122,.256,.389],[2.08,0,1.124,.469,.566],[2.361,0,1.065,.584,.751],
    [2.568,0,1.056,.626,.763],[2.713,0,1.048,.591,.71],[2.896,0,1.062,.516,.625],
    [3.11,0,1.142,.446,.521],[3.377,0,1.25,.379,.43],[3.626,0,1.367,.34,.371],
    [3.823,0,1.431,.275,.264],[3.923,0,1.455,.172,.162]
  ],silver,fur,lite?23:29)
  // The pointed mantle parts in two locks over the chest.
  for(const s of [-1,1]){
    for(let i=0;i<4;i++){
      const q=i/3,x=s*(.408-.28*q)
      sweep(neck,[[x*.813,3.034-.261*q,1.211],[x,2.682-.329*q,1.392+.192*q],
        [x*.891,2.25-.21*q,1.57+.102*q],[x*.84,1.84-.22*q,1.483+.18*q],
        [x*.803,1.554-.169*q,1.19+.421*q]],
        [.125,.168,.144,.087,0],i%2?ice:silver,fur,lite?6:8,9,.9)
    }
    sweep(body,[[s*.432,2.491,-1.293],[s*.523,2.362,-.881],[s*.541,2.147,-.596],[s*.511,1.947,-.467]],
      [.109,.093,.036,0],silver)
    sweep(tail,[[0,2.576,-1.561],[s*.079,2.496,-1.91],[s*.127,2.321,-2.092],[s*.192,1.972,-2.18]],
      [.106,.163,.144,0],snow,fur,8,8,.71)
  }
  sweep(tail,[[0,2.56,-1.764],[0,2.469,-2.025],[0,2.191,-2.207],[0,1.853,-2.238]],
    [.126,.167,.143,0],ice,fur,10,9,.7)
  return {body,neck,head,tail}
}

function limbs(shop,base,lite){
  const {joint,loft,sweep,gem}=shop
  const legs=[]
  for(const front of [true,false])for(const s of [-1,1]){
    const x=s*(front?.414:.397),y=front?2.335:2.376,z=front?1.021:-1.147
    const first=front?.671:.864,second=front?.753:.751,cannon=front?.739:.664,pastern=.229
    const elbow=y-first,knee=elbow-second,ankle=knee-cannon,foot=ankle-pastern
    const upper=joint(base,x,y,z),lower=joint(upper,x,elbow,z),shaft=joint(lower,x,knee,z)
    const fetlock=joint(shaft,x,ankle,z),hoof=joint(fetlock,x,foot,z)
    legs.push({upper,lower,shaft,fetlock,hoof,front,s,first,second,cannon,pastern})
    // Shoulders and haunches have different volumes, joint directions
    // and proportions. The cannon and pastern have their own rotations.
    const muscle=front?[
      [.365,-.087,.084,.102],[.241,-.069,.188,.264],[.059,0,.268,.403],[-.115,.026,.281,.35],
      [-.319,.049,.245,.28],[-.557,.046,.166,.212],[-.692,.027,.139,.148],[-.796,0,.051,.037]
    ]:[
      [.341,0,.074,.093],[.244,-.015,.219,.327],[.101,-.076,.292,.405],[-.091,-.106,.328,.461],
      [-.322,-.117,.341,.461],[-.535,-.092,.292,.347],[-.741,-.047,.212,.252],
      [-.858,-.02,.17,.221],[-.98,.012,.069,.098]
    ]
    loft(upper,'y',muscle.map(([h,d,w,r])=>[y+h,x,z+d,w,r]),silver)
    loft(lower,'y',[[elbow+.128,x,z,.087,.089],[elbow,x,z,.172,.197],
      [elbow-.109,x,z,.184,.207],[elbow-.212,x,z,.166,.17],[elbow-.4,x,z,.111,.119],
      [elbow-.587,x,z,.082,.09],[knee-.046,x,z,.091,.083]],ice)
    gem(shaft,[x,knee,z],[.128,.145,front?.142:.166],night,enamel)
    loft(shaft,'y',[[knee+.065,x,z,.088,.086],[knee-.039,x,z,.114,.125],
      [knee-.182,x,z,.082,.098],[ankle+.151,x,z,.067,.083],[ankle,x,z,.096,.118],
      [ankle-.054,x,z,.069,.068]],lapis,enamel,lite?9:13)
    loft(fetlock,'y',[[ankle+.083,x,z,.078,.074],[ankle,x,z,.123,.131],
      [ankle-.112,x,z,.079,.078],[foot-.006,x,z,.094,.104]],night,enamel,10)
    // Narrow seams of ice follow each shin into the cloven hoof.
    sweep(shaft,[[x,knee+.053,z+.123],[x,knee-.2,z+.097],[x,ankle+.21,z+.081],
      [x,ankle+.064,z+.105]],[.057,.021,.012,.024],ice,gilt,5,7)
    for(const q of [-1,1]){
      const u=x+.066*q
      loft(hoof,'y',[[foot+.107,u,z,.043,.074],[foot+.059,u,z+.036,.076,.109],
        [foot-.043,u,z+.07,.079,.161],[foot-.105,u,z+.086,.082,.184],
        [foot-.134,u,z+.086,.078,.179],[foot-.137,u,z+.086,.001,.002]],gold,gilt,lite?8:12)
    }
  }
  return legs
}

function portrait(shop,head,lite){
  const {joint,loft,gem,sweep,grid}=shop
  shop.faceBoundary()
  // A deep skull tapering into a long, slightly convex bridge and
  // a velvet muzzle. Bony ridges carry the eyes out to either side.
  loft(head,'z',[
    [1.124,0,3.661,.081,.107],[1.2,0,3.671,.231,.253],[1.344,0,3.687,.336,.337],
    [1.511,0,3.7,.389,.419],[1.699,0,3.681,.393,.439],[1.827,0,3.653,.361,.409],
    [1.947,0,3.597,.319,.36],[2.074,0,3.54,.268,.296],[2.26,0,3.458,.214,.236],
    [2.462,0,3.376,.198,.192],[2.605,0,3.334,.168,.152],[2.721,0,3.315,.151,.118],
    [2.757,0,3.313,.052,.049]
  ],snow,fur,lite?22:29)
  loft(head,'z',[[1.54,0,3.377,.215,.171],[1.724,0,3.333,.267,.189],
    [1.997,0,3.273,.207,.127],[2.21,0,3.241,.172,.111],[2.449,0,3.21,.181,.093],
    [2.608,0,3.193,.137,.083],[2.734,0,3.202,.119,.052],[2.79,0,3.216,.013,.021]],silver)
  loft(head,'z',[[2.542,0,3.354,.151,.061],[2.621,0,3.348,.177,.122],
    [2.724,0,3.342,.154,.102],[2.794,0,3.342,.133,.082],[2.847,0,3.328,.116,.063],
    [2.873,0,3.314,.006,.009]],night,enamel,lite?15:22)
  const ears=[]
  for(const s of [-1,1]){
    const ear=joint(head,s*.297,3.818,1.397)
    ears.push({ear,s})
    const base=V(s*.29,3.799,1.452)
    // A rolled rim and a cupped shell, tapering to a flicking tip.
    grid(ear,lite?11:17,lite?12:21,fur,silver,(t,u)=>{
      const r=.006+.118*powBell(t),x=.771*t,y=.223*t+.087*sin(PI*t)
      const a=tau*u,c=cos(a)
      const p=V(s*(x-.457*r*sin(a)),y+r*sin(a),-.379*t+.73*r*c-.95*r*max(0,c)**4)
      return [p.add(base),1-.741*max(0,c)**3]
    },s<0)
    sweep(ear,[[s*.438,3.831,1.506],[s*.686,3.893,1.421],[s*.939,3.977,1.251],[s*1.061,4.02,1.081]],
      [.011,.023,.012,0],ice,gilt,5,8)
    gem(head,[s*.249,3.586,1.731],[.161,.216,.231],silver,fur,16,10,new T.Euler(.257,0,0))
    const tilt=new T.Euler(0,s*.791,s*.478,'YXZ')
    gem(head,[s*.315,3.739,1.899],[.147,.064,.054],lapis,velvet,16,9,tilt)
    gem(head,[s*.321,3.739,1.941],[.118,.034,.043],night,iris,lite?14:22,11,tilt)
    sweep(head,[[s*.214,3.729,2.011],[s*.295,3.812,1.999],
      [s*.377,3.832,1.898],[s*.399,3.796,1.753],[s*.346,3.756,1.62]],
      [.008,.031,.033,.022,0],gold,gilt,7,14)
    sweep(head,[[s*.232,3.687,2.014],[s*.308,3.659,1.996],[s*.399,3.688,1.886],
      [s*.421,3.744,1.761]],[.005,.018,.019,0],night,velvet,6,11)
    sweep(head,[[s*.251,3.704,2.031],[s*.263,3.637,2.056],[s*.219,3.549,2.122]],
      [.022,.013,0],shade,velvet,6,9)
    gem(head,[s*.098,3.368,2.813],[.078,.034,.021],0x050517,velvet,10,6,new T.Euler(0,s*.81,s*.26))
    sweep(head,[[s*.175,3.291,2.356],[s*.175,3.265,2.516],[s*.151,3.238,2.676],[0,3.231,2.786]],
      [.002,.007,.009,.008],lapis,velvet,5,10)
    sweep(head,[[s*.25,4.022,1.596],[s*.22,4.001,1.837],[s*.134,3.884,2.009],
      [s*.081,3.649,2.337],[s*.067,3.542,2.501]],[.051,.036,.017,.011,0],gold,gilt,7,12)
  }
  shop.faceBoundary()
  return ears
}
// The occiput and the mandible are separate. The maxilla ends short of
// the chin, leaving the characteristic toothless gap in a deer's bite.
function hartRemains(shop,{body,neck,head,tail},legs,lite){
  const {joint,loft,gem,sweep}=shop
  const jaw=joint(head,0,3.513,1.593)
  const n=lite?5:7
  function bone(j,points,radii,flat=1){
    sweep(j,points,radii,snow,marrow,n,0,flat,3)
  }
  function meat(j,points,radii){
    sweep(j,points,radii,wine,gristle,n,0,.64,4)
  }
  function knob(j,p,r,h=r,d=r){
    gem(j,p,[r,h,d],snow,marrow,n+1,5)
  }
  loft(head,'z',[
    [1.166,0,3.694,.111,.092],[1.331,0,3.714,.306,.254],
    [1.55,0,3.745,.388,.348],[1.763,0,3.739,.344,.349],
    [1.922,0,3.71,.279,.294],[2.058,0,3.643,.232,.215],
    [2.267,0,3.553,.164,.161],[2.467,0,3.472,.132,.094],
    [2.601,0,3.396,.084,.038],[2.643,0,3.37,.012,.019]
  ],snow,marrow,18)
  bone(body,[[0,2.549,-1.717],[0,2.672,-1.234],[0,2.596,-.643],[0,2.683,.171],
    [0,2.764,.636],[0,2.69,1.159]],[.091,.126,.108,.141,.109])
  bone(body,[[0,1.772,-.221],[0,1.551,.374],[0,1.432,.932],[0,1.744,1.422],
    [0,2.073,1.536]],[.034,.089,.113,.102,.047])
  bone(neck,[[0,2.521,.852],[0,2.914,.951],[0,3.323,1.11],[0,3.696,1.425]],
    [.194,.164,.118,.126])
  bone(tail,[[0,2.542,-1.671],[0,2.413,-1.873],[0,2.179,-2.065],[0,2.007,-2.21]],
    [.098,.086,.048,0])
  for(let i=0;i<15;i++){
    const z=-1.572+i*.185,h=2.657+.066*sin(z*3.29)
    knob(body,[0,h,z],.216,.143,.085)
    bone(body,[[0,h,z],[0,h+.142,z-.049],[0,h+.238+.032*sin(2*i),z-.126]],[.081,.057,.003])
  }
  for(let j=0;j<6;j++){
    const h=2.67+j*.166,z=.855+.061*j+.008*j*j
    knob(neck,[0,h,z],.279-.017*j,.102,.226-.011*j)
    bone(neck,[[0,h,z],[0,h+.071,z-.157],[0,h+.172,z-.324]],[.073,.061,0])
  }
  const heart=joint(body,0,2.18,.738)
  gem(heart,[0,2.18,.738],[.173,.24,.216],wine,gristle,13,8)
  gem(heart,[0,2.18,.918],[.073,.129,.074],mint,witch,11,7)
  meat(body,[[0,2.663,.832],[.091,2.512,.793],[0,2.348,.698],[.06,2.273,.718]],
    [.051,.053,.066,.041])
  for(const s of [-1,1]){
    const mirror=path=>path.map(([x,y,z])=>[s*x,y,z])
    const tilt=new T.Euler(0,s*.776,s*.348,'YXZ')
    gem(head,[s*.327,3.724,1.884],[.215,.161,.102],0x070309,hollow,14,9,tilt)
    gem(head,[s*.387,3.721,1.957],[.103,.101,.046],mint,witch,14,9,tilt)
    // Fine chains sag between the arches. The longer locks still move
    // with the current but now grow from the neck bone and tail root.
    for(const [x,y,z,h] of [[1.024,4.884,2.457,5.221],[2.457,5.221,3.78,5.984]]){
      const a=beam(s,x,y),b=beam(s,z,h)
      const links=Array.from({length:9},(_,i)=>{
        const p=V(...a).lerp(V(...b),i/8)
        p.y-=.693*sin(PI*i/8)
        return p.toArray()
      })
      sweep(head,links,[.013,.009,.012],gold,filigree,4,16)
    }
    for(let j=0;j<7;j++){
      const t=j/6,h=3.499-.783*t,z=1.268-.422*t,k=sin(j*3.28+s)
      sweep(neck,mirror([[.131,h,z],[.387,h-.029,z-.234],[.529,h-.091+.171*k,z-.686],
        [.647+.148*k,h-.338+.263*k,z-1.141],[.806+.204*k,h-.697+.46*k,z-1.561-.32*k]]),
        [.063,.108,.071,.034,0],wine,rag,6,11,.36)
    }
    for(let j=0;j<4;j++){
      const f=j/3,k=sin(j*3.64+s)
      sweep(tail,mirror([[.031,2.481,-1.692],[.161,2.394-.16*f,-1.949],[.256,2.31-.49*f,-2.269],
        [.367+.271*k,2.031-.658*f,-2.711],[.713+.202*k,1.763+.116*k-1.207*f,-3.654-.534*k]]),
        [.037,.091,.062,.03,0],wine,rag,5,10,.46)
    }
    bone(head,mirror([[.221,3.691,2.04],[.247,3.869,1.989],[.394,3.937,1.811],
      [.451,3.771,1.686],[.427,3.581,1.787],[.291,3.524,1.971],[.221,3.691,2.04]]),
      [.05,.073,.084,.072,.049,.043,.044])
    bone(head,mirror([[.371,3.62,1.638],[.29,3.492,1.903],[.239,3.419,2.095],
      [.158,3.337,2.371],[.143,3.257,2.571],[.119,3.271,2.786],[.012,3.277,2.819]]),
      [.091,.138,.098,.062,.047,.042,.022],.76)
    bone(jaw,mirror([[.269,3.647,1.639],[.269,3.363,1.712],[.19,3.199,1.972],
      [.154,3.147,2.309],[.132,3.112,2.626],[.012,3.131,2.807]]),
      [.069,.147,.101,.063,.04,.057],.77)
    for(let j=0;j<5;j++){
      const z=1.937+.089*j,x=.222-.016*j,h=3.419-.038*j
      bone(head,mirror([[x,h,z],[x,h-.119,z+.017],[x-.009,h-.172,z+.019]]),[.055,.047,.011])
      bone(jaw,mirror([[x-.025,3.196,z],[x-.038,3.246,z],[x-.042,3.284,z]]),[.052,.047,.009])
    }
    meat(head,mirror([[.366,3.781,1.47],[.361,3.501,1.545],[.268,3.342,1.771],[.217,3.237,1.829]]),
      [.041,.104,.061,0])
    // Pelvic loops and the broad flange of the scapula.
    bone(body,mirror([[0,2.627,-1.618],[.363,2.603,-1.678],[.522,2.244,-1.344],
      [.377,2.329,-.955],[.122,2.666,-.798],[0,2.639,-1.148]]),
      [.074,.133,.111,.184,.151,.042])
    bone(body,mirror([[.132,2.726,.377],[.43,2.617,.592],[.524,2.379,.921],
      [.432,2.314,1.078]]),[.097,.201,.159,.099],.59)
    for(let j=0;j<10;j++){
      const t=j/9,z=1.263-1.799*t,h=2.69+.048*sin(PI*t),w=.551+.176*sin(PI*(t+.09))-.21*t*t
      const lower=1.513+.356*t*t,drop=.124+.381*t
      const path=[[.042,h,z],[w*.622,h-.027,z-.019],[w,h-.32,z-.362*drop],
        [w*.965,lower+.442,z-drop],[w*.68,lower+.114,z-drop*.967],[.037,lower,z-drop*.281]]
      if(j>=8||s<0&&j===5)path.length=j===8?5:4
      bone(body,mirror(path),[.093,.068,.055,.042,path.length===6?.054:.009],.83)
    }
    meat(body,mirror([[.077,2.653,-1.586],[.452,2.578,-1.236],[.471,2.346,-.776],
      [.493,2.129,-.536],[.476,1.68,-.697]]),[.117,.221,.172,.07,0])
    meat(neck,mirror([[.157,3.597,1.302],[.227,3.048,1.262],[.316,2.731,1.329],
      [.296,2.184,1.471],[.222,1.856,1.592]]),[.076,.079,.147,.082,0])
    for(let i=0;i<4;i++){
      const x=.503+.067*sin(i*17+s),z=.821-i*.137
      meat(body,mirror([[x*.84,2.656,z],[x+.171,2.286,z-.041],[x+.236,1.953,z-.106],
        [x+.141,1.54+.193*sin(i+s),z-.217]]),[.031,.107,.073,0])
    }
  }
  for(const {upper,lower,front,s,first,second} of legs){
    const {x,y,z}=upper.rest,h=y-first,k=h-second
    bone(upper,[[x,y+.104,z],[x,y-.193,z],[x,h+.187,z+(front?.061:-.079)],[x,h,z]],
      [.157,.093,.081,.129])
    knob(upper,[x,y,z],.17,.176,.171)
    knob(lower,[x,h,z],.148,.128,.131)
    bone(lower,[[x,h,z],[x,h-.165,z],[x,k+.216,z],[x,k,z]],[.12,.077,.049,.087])
    bone(lower,[[x,h+.09,z],[x+.066*s,h-.193,z-.096],[x,k+.249,z-.066],[x,k,z]],[.062,.033,.026,.058])
    meat(upper,[[x,y+.159,z],[x+.116*s,y-.129,z-.109],[x+.128*s,h+.26,z-.1],[x,h-.03,z]],
      [.113,front?.144:.202,.098,.03])
  }
  return {jaw,heart}
}

function powBell(t){return sin(PI*t)**.768*(.789+.459*t)}


// Each blade is a pierced shell. The two polished faces follow the same
// depth curve as the ribs, with a rolled lip inside every opening.
function beam(s,x,y,d=0){
  return [s*(x+.082*max(0,x-.36)),y,1.46-.79*sin(.97*x)+.16*sin(2.32*x)+d]
}

function diadem(shop,head,lite){
  const {joint,sweep,gem,ring,shell}=shop
  const pendants=[]
  for(const s of [-1,1]){
    const point=([x,y,d])=>beam(s,x,y,d)
    function rib(points,radii,tip=false){
      sweep(head,points.map(point),radii,tip?snow:ice,gilt,tip?5:lite?8:12,
        (points.length-1)*(lite?2:3),tip?1:.82,tip?0:4)
    }
    // The main beam forks, then joins again through a fan of sea lace.
    rib([[.118,3.754,.47],[.256,4.1,.251],[.589,4.562,.081],[1.024,4.884],
      [1.748,5.049],[2.457,5.221],[3.102,5.504],[3.78,5.984],[4.206,6.491]],
      [.103,.155,.119,.109,.086,.064,.046,.024,0])
    rib([[1.348,4.98],[1.922,5.197],[2.301,5.516],[2.576,5.996],[2.624,6.543]],
      [.094,.083,.067,.049,0])
    rib([[.621,4.585],[.865,5.005],[1.123,5.199],[1.432,5.566],[1.56,6.014]],
      [.087,.058,.039,.022,0])
    const outline=[
      [.47,4.37],[.676,4.831],[.91,5.11],[1.165,5.224],[1.497,5.741],
      [1.352,5.198],[1.652,5.15],[2.117,5.346],[2.41,5.683],[2.642,6.422],
      [2.697,5.79],[2.954,5.91],[3.168,6.435],[3.157,5.991],[3.536,6.084],
      [3.787,6.531],[3.751,6.113],[4.144,6.362],[3.75,5.901],[4.041,5.817],
      [4.397,5.946],[3.97,5.688],[3.509,5.706],[3.274,5.374],[3.32,5.064],
      [3.702,4.825],[3.232,4.975],[2.937,5.325],[2.672,5.194],[2.493,4.893],
      [2.638,4.579],[2.222,4.885],[1.799,4.97],[1.394,4.911],[.987,4.754],[.863,4.483]
    ]
    // Centre, major and minor radii and tilt for every window.
    const eyes=[
      [1.119,5.044,.186,.081,.494],[1.474,5.065,.077,.034,.19],
      [2.043,5.154,.178,.047,.294],[2.73,5.587,.405,.157,.483],
      [3.336,5.868,.211,.089,.436],[3.668,5.915,.067,.041,.673],
      [3.105,5.307,.103,.053,-.78],[3.224,5.456,.071,.041,.47],
      [2.349,5.019,.097,.054,-.12],[2.411,4.892,.041,.039,0]
    ]
    shell(head,outline,eyes,point,s)
    rib([[.68,4.579],[1.026,4.551],[1.352,4.436],[1.761,4.498],[2.015,4.781],[2.355,5.194]],
      [.029,.044,.018,.012,.025,.056])
    rib([[2.561,5.274],[2.497,4.933],[2.643,4.622],[2.921,4.516],[3.197,4.623]],
      [.053,.043,.021,.008,0])
    rib([[1.778,4.509],[1.839,4.239],[1.782,4.018]],[.021,.012,0],true)
    rib([[3.184,5.412],[3.381,4.974],[3.666,4.853],[3.999,4.924],[4.17,5.147]],
      [.056,.023,.014,.009,0])
    rib([[3.509,5.713],[3.99,5.729],[4.354,5.913],[4.529,6.217]],[.033,.025,.016,0])
    rib([[2.272,5.503],[2.136,5.792,-.22],[2.172,6.121,-.397],[2.352,6.381,-.474]],
      [.068,.033,.022,0])
    rib([[2.741,5.794],[3.047,6.033],[3.175,6.267],[3.205,6.623]],[.042,.034,.019,0])
    rib([[1.11,5.204],[.997,5.452,.16],[1.051,5.836,.303]],[.042,.019,0])
    if(!lite){
      // Forks sweep out of the plane so the silhouette opens from the flank.
      rib([[.636,4.578],[.673,4.854,.284],[.578,5.182,.562],[.727,5.574,.836]],[.068,.036,.018,0])
      rib([[1.074,4.934],[1.335,5.03,-.444],[1.677,5.43,-.919],[1.601,5.936,-1.25]],[.076,.058,.039,0])
      rib([[1.633,5.396,-.868],[1.898,5.486,-.985],[2.22,5.768,-1.087]],[.038,.022,0],true)
      rib([[3.376,6.039],[3.706,6.206],[3.889,6.693]],[.031,.016,0],true)
      rib([[4.223,5.878],[4.551,5.881],[4.775,6.013]],[.015,.009,0],true)
      rib([[2.125,5.821,-.23],[1.865,5.975,-.47],[1.763,6.232,-.585]],[.026,.014,0],true)
      rib([[1.383,5.516],[1.726,5.715],[1.912,5.947]],[.02,.012,0],true)
    }
    for(const [x,y,len] of [[1.303,4.454,.44],[2.577,4.674,.586],[3.668,4.855,.79]]){
      const [u,v,z]=point([x,y]),j=joint(head,u,v,z)
      pendants.push({j,s})
      sweep(j,[[u,v,z],[u+.031*s,v-len*.37,z-.014],[u,v-len,z]],[.022,.006,.003],ice,gilt,5,6)
      gem(j,[u,v-len,z],[.021,.046,.021],mint,crystal,5,3)
    }
  }
  const anchor=[0,5.548,1.061],sunJoint=joint(head,...anchor)
  gem(sunJoint,anchor,[.551,.551,.551],night,umbra,lite?32:42,lite?18:24)
  ring(sunJoint,anchor,.714,.019,sun,null,lite?42:72)
  ring(sunJoint,anchor,.829,.012,sun,new T.Euler(1.242,.061,-.358,'ZXY'),lite?42:72)
  for(let i=0;i<16;i++){
    const a=i*PI/8,r=i%4?.842:1.073
    if(i!==0&&i!==8&&i%4===0)continue
    const p=[.738*sin(a),5.548+.738*cos(a),1.061]
    sweep(sunJoint,[p,[r*sin(a),5.548+r*cos(a),1.061]],[i%4?.026:.073,0],sun,gilt,5,3)
    gem(sunJoint,p,[.033,.033,.033],sun,shine,5,3)
  }
  return {sunJoint,pendants}
}

// The mantle flies backwards in skeins. Vary the fibre length, root
// height and curl independently so even the rest pose has broken edges.
function undertow(shop,{body,neck,head,tail},lite){
  const {sweep}=shop
  for(const s of [-1,1]){
    function lock(j,points,width,highlight=false){
      sweep(j,points.map(([x,y,z])=>[s*x,y,z]),[width*.41,width,width*.67,width*.26,0],
        highlight?snow:ice,stream,highlight?4:lite?5:6,lite?7:9,.53)
    }
    for(let i=0;i<(lite?9:12);i++){
      const t=i/(lite?8:11),h=3.692-.881*t,z=1.174-.927*t
      const x=.079+.361*(.5+.5*sin(11*i)),k=sin(i*17+s),r=cos(i*19+s)
      const path=[[.08,h,z+.231],[x,h+.087,z-.074],
        [x+.204,h-.027+.219*k,z-.718],[x+.446+.168*r,h-.42+.36*k,z-1.31],
        [x+.724+.342*r,h-.733+.497*k,z-1.996-.43*r]]
      lock(neck,path,.095-.031*r)
      if(i%2===0)lock(neck,path.map(([x,y,z],i)=>[x+.092*sin(i),y+.076+.018*i,z-.109*i]),.018,true)
    }
    for(let i=0;i<(lite?7:9);i++){
      const t=i/(lite?6:8),h=2.637-.964*t,z=.669-.912*t
      const k=sin(i*12.39+2*s),r=cos(i*17.4+s)
      const path=[[.32,h,z+.461],[.593,h+.062,z+.167],[.697,h-.023+.091*k,z-.403],
        [.82+.18*k,h-.336+.213*r,z-.953],[1.014+.284*k,h-.704+.488*r,z-2.233-.48*k]]
      lock(body,path,.134-.031*r)
      if(i%2===0)lock(body,path.map(([x,y,z],i)=>[x+.093,y+.023*r*i,z-.121*i]),.017,true)
    }
    for(let i=0;i<(lite?4:6);i++){
      const t=i/(lite?3:5),k=cos(i*4.71+s)
      lock(tail,[[.045,2.47,-1.538],[.213+.13*t,2.57-.46*t,-1.804],
        [.391,2.644-.833*t,-2.328],[.497+.32*k,2.218-.977*t,-3.1-.31*k],
        [.779+.392*k,1.91+.053*k-1.045*t,-4.389+.58*k]],.118+.044*k,i===2)
    }
    for(let i=0;i<7;i++){
      const u=i/6,x=.168+.352*u,h=2.787-.311*u
      lock(neck,[[x*.62,h+.31,1.403],[x,h,1.723-.404*u],
        [x+.097,h-.316,1.787-.311*u],[x+.204,h-.638,1.594-.31*u],
        [x+.487,h-.933-.273*sin(3*i),1.052-.33*u]],i%2?.099:.029,i%2===0)
      lock(head,[[.099,4.029,1.72],[.13*u,4.103,1.496],[.259*u,4.133+.123*cos(i),1.337],
        [.465*u,4.223+.177*cos(i),1.113],[.819*u,4.303+.196*cos(i),.726]],.05-.027*u,i%2===0)
    }
  }
}

// Store the variegated sea glass and fur grain in a repeating field.
function stardust(){
  const n=256,cloud=new Float32Array(n*n),pixels=new Uint8Array(n*n*4)
  let seed=11823
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  for(let size=4,weight=.58;size<=n;size*=2,weight*=.536){
    const cells=Float32Array.from({length:size*size},()=>random()-.5)
    for(let j=0;j<n;j++){
      const y=j*size/n,row=floor(y)*size,next=(row+size)%(size*size),fy=smoothstep(y-floor(y),0,1)
      for(let i=0;i<n;i++){
        const x=i*size/n,a=floor(x),b=(a+1)%size,fx=smoothstep(x-a,0,1),k=i+j*n
        cloud[k]+=weight*lerp(lerp(cells[row+a],cells[row+b],fx),lerp(cells[next+a],cells[next+b],fx),fy)
        if(size===n){
          pixels[4*k]=clamp((cloud[k]+.5)*255,0,255)
          pixels[4*k+1]=random()*256;pixels[4*k+2]=random()*256;pixels[4*k+3]=random()*256
        }
      }
    }
  }
  const tex=new T.DataTexture(pixels,n,n)
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.generateMipmaps=tex.needsUpdate=true
  return tex
}

const paint=`
  float now=pulse.x,wind=pulse.y,sting=pulse.z,dusk=pulse.w;
  float wake=spirit.x,fire=spirit.z;
  vec3 viewDir=normalize(vViewPosition);
  float face=clamp(dot(viewDir,normal),0.,1.);
  float rim=pow(1.-face,2.2);
  vec3 ray=inverseTransformDirection(reflect(-viewDir,normal),viewMatrix);
  float water=exp(-15.*abs(ray.y-.128));
  float sun=pow(max(0.,dot(ray,normalize(vec3(-.18,.241,-1.)))),43.);
  vec2 p=vec2(rest.x+.684*rest.z,rest.y+.331*rest.z);
  float clouds=texture2D(ink,p*.438).r;
  vec4 dust=texture2D(ink,p*1.19+.183*clouds);
  vec3 base=diffuseColor.rgb;
  vec3 gleam=vec3(0.);
  vec3 blue=vec3(.178,.956,1.11);
  if(piece==1.||piece==9.){
    float flow=piece==9.?marks.y:0.;
    vec2 fibre=p*vec2(.71,1.16)+.174*clouds;
    float hair=texture2D(ink,fibre).r;
    float silver=smoothstep(.33,.77,hair+.27*(dust.r-.5));
    float skull=smoothstep(3.2,4.12,rest.y)*smoothstep(1.22,1.83,rest.z);
    float knee=1.-smoothstep(.84,1.77,rest.y);
    float light=.136+.48*silver+.71*skull+.49*knee+.32*flow;
    float strand=abs(hair+.196*dust.r-.605);
    float foam=1.-smoothstep(.007,.039+fwidth(strand),strand);
    float wave=.5+.5*sin(now*2.06+rest.z*5.6-7.*rest.y+clouds*9.);
    base=mix(vec3(.003,.012,.021),vec3(.104,.259,.317),silver)*light;
    base+=vec3(.146,.207,.22)*skull*(.19+1.24*silver);
    gleam+=blue*(.013+rim*(.117+.167*light)+.127*foam*wave*light);
    gleam+=vec3(.46,.696,.721)*(skull*.084+.034*light+flow*(.19+.24*wave));
    float whorl=abs(dust.r+.52*clouds-.726);
    gleam+=vec3(.34,.55,.56)*exp(-52.*whorl)*(.146+.46*skull+.227*flow);
    specularStrength*=.19;
  }else if(piece==2.){
    float flute=.5+.5*cos(13.1*clouds+9.2*dust.r+27.*(rest.y-.35*abs(rest.x)));
    float branch=smoothstep(3.78,5.57,rest.y);
    float ice=smoothstep(.29,.71,.63*clouds+.37*dust.r+.067*flute);
    float lace=abs(dust.r+.31*clouds-.641);
    float glint=exp(-47.*lace);
    gleam+=blue*branch*(.117+.53*glint)*(.34+.9*ice);
    float edge=exp(-26.*abs(clouds+.26*dust.r-.691));
    float wave=.65+.35*sin(now*3.6-5.*abs(rest.x)-.93*rest.y+6.*dust.r);
    base=mix(vec3(.005,.052,.063),vec3(.204,.44,.426),ice)*(.62+.38*flute);
    gleam+=blue*(.023+.141*ice+.427*rim+.193*water+.182*edge*wave)*(.31+.74*branch);
    gleam+=vec3(.674,.825,.798)*(.067*flute+.147*ice+.23*sun+.19*rim);
    float gold=wind*(1.-smoothstep(.0,.25,spirit.w));
    base=mix(base,vec3(.73,.29,.035)*(.37+.69*ice),gold);
    gleam=mix(gleam,vec3(1.82,.678,.113)*(.105+.57*rim+.48*ice*ice+.22*wave+fire),gold);
  }else if(piece==3.){
    gleam+=vec3(.133,.212,.33)*(.11+.82*rim+.43*water+sun);
  }else if(piece==4.||piece==8.){
    float cut=piece==8.?(.429+.531*abs(ray.y)+.192*water):1.;
    gleam+=base*(.281+.517*wake+wind*1.4+.31*sin(now*4.-7.23*rest.y))*cut+rim*blue*.681;
    base*=cut;
  }else if(piece==5.){
    base=vec3(.023,.222,.31);
    gleam+=vec3(.43,2.19,2.54)*(.69+.31*face+.27*wind);
  }else if(piece==7.){
    float r=sqrt(max(.0,1.-face*face));
    float cloud=texture2D(ink,p*1.372+vec2(.022*now,.16*dust.r)).r;
    float lava=smoothstep(.517,.756,.453*clouds+.547*cloud);
    float corona=exp(-38.*abs(1.-r));
    float flame=1.1+.31*sin(4.7*now+18.*cloud);
    base=vec3(.002,.001,.006);
    specularStrength=0.;
    gleam+=vec3(.009,.002,.018)+vec3(.479,.044,.003)*(1.+2.4*wind)*lava;
    gleam+=vec3(2.94,.66,.043)*flame*corona*(.37+wake+wind);
    gleam+=vec3(2.07,.673,.186)*pow(r,133.);
  }
  if(revolutions>=1.){
    float grit=.53*clouds+.47*dust.r;
    float cut=faults(p,grit);
    if(piece==10.||piece==3.){
      base=chalk(grit,cut);
      gleam=base*(.123+.13*rim);
      specularStrength*=.269;
    }else if(piece==11.||piece==14.){
      base=sinew(grit,marks.x*49.);
      if(piece==14.){
        float sea=smoothstep(.24,.89,marks.y+.22*sin(rest.y*8.));
        base=mix(base,vec3(.014,.131,.139)*(.42+grit),sea);
      }
      gleam=base*(.21+.29*rim);
      specularStrength*=.182;
    }else if(piece==12.){
      base=vec3(.004,.003,.007);
      specularStrength=0.;
    }else if(piece==13.){
      float spark=pow(max(.0,1.-length(marks)),2.);
      base=wisp*.093;
      gleam=wisp*(.134+spark*3.76)*(.91+.22*sin(now*4.)+wind);
    }else if(piece==15.){
      base=bronze(grit,cut);
      gleam=vec3(.343,.187,.037)*(.64+rim);
    }else if(piece==2.){
      // Bone branches and oxidised lace retain the sun-charge signal.
      float web=step(3.918,rest.y)*step(.25,diffuseColor.b);
      base=mix(bronze(grit,cut),chalk(grit,cut),.81*web);
      base=mix(base,vec3(.029,.19,.18),web*smoothstep(.43,.63,clouds)*.89);
      gleam=gleam*(.12+wind*.94)+.067*wisp*rim+.065*base;
    }
  }
  if(piece==0.){
    vec3 n=inverseTransformDirection(normal,viewMatrix);
    vec3 v=inverseTransformDirection(viewDir,viewMatrix);
    vec3 c=regaliaColor(marks.x,rest,n,v,clouds,revolutions,now);
    base=.53*c;gleam=.59*c;specularStrength*=.16;
  }
  // Moonfall drowns the animal from the crown down. Even with the
  // ground out of view, the antlers and occluded sun name the safe move.
  if(spirit.w>0.){
    float front=rest.y+9.*spirit.w-7.36+.53*(clouds-.5);
    float night=smoothstep(-.49,.53,front);
    float foam=exp(-6.*abs(front));
    vec3 glow=vec3(.19,1.,.86);
    float strand=.63+.37*sin(4.3*rest.y+.93*rest.z-2.74*now+clouds*2.);
    if(piece==1.||piece==6.||piece==9.){
      float ripple=1.-smoothstep(.0,.055,abs(dust.r*.53+clouds*.47-.49));
      float spine=smoothstep(2.8,4.4,rest.y);
      base=mix(base,vec3(.003,.018,.027)*(.35+clouds+spine),night);
      gleam=mix(gleam,.17*gleam+glow*(.41*rim+.093*ripple*strand+.038*spine),night);
    }else if(piece==7.){
      float moon=1.-smoothstep(.84,.874,length(normal.xy+vec2(.31,.094)));
      float limb=1.-smoothstep(.845,.963,length(normal.xy));
      gleam=mix(gleam,glow*(.013+.54*(1.-moon)*limb+.33*rim),night);
    }else if(piece==5.){
      gleam+=night*glow*(2.35+1.8*wind);
    }else{
      float energy=dot(gleam,vec3(.33,.56,.11));
      base=mix(base,vec3(.013,.043,.049)*(1.+clouds),night);
      gleam=mix(gleam,glow*(.04+.46*rim+.82*energy*strand+.18*water),night);
    }
    gleam+=glow*foam*1.3;
  }
  if(dusk>0.){
    float decay=.123*rest.y+.216*clouds+.127*dust.r;
    float diff=decay-dusk;
    if(diff<0.)discard;
    gleam+=exp(-27.*diff)*vec3(1.53,1.932,3.27);
  }
  diffuseColor.rgb=base*(.671+.329*wake);
  totalEmissiveRadiance+=gleam*(.41+.59*wake)+vec3(1.73,.351,.183)*sting;
  totalEmissiveRadiance+=mix(vec3(.36,.178,.047),vec3(.007,.087,.073),spirit.w)*fire;
`

function pelt(pulse,spirit){
  const mat=new T.MeshPhongMaterial({vertexColors:true,shininess:63,specular:0x727186})
  mat.dust=stardust()
  mat.onBeforeCompile=shader=>{
    shader.uniforms.revolutions=pulse.turns
    shader.uniforms.ink={value:mat.dust};shader.uniforms.pulse=pulse;shader.uniforms.spirit=spirit
    const io='varying vec2 marks;varying vec3 rest;flat varying float piece;uniform vec4 pulse;uniform vec4 spirit;\n'
    shader.vertexShader=io+'attribute float coat;\n'+shader.vertexShader
      .replace('#include <begin_vertex>',`
        #include <begin_vertex>
        marks=uv;piece=coat;rest=position;
        if(coat==9.||coat==14.){
          float t=uv.y;
          float phase=pulse.x*2.91-t*5.+position.x*3.7+position.y*1.93;
          transformed.xy+=vec2(sin(phase),.63*cos(1.37*phase))*t*t*(.193+.21*pulse.y);
        }
        if(coat==5.)transformed.y=mix(position.y,3.739,.991*spirit.y);
      `)
    shader.fragmentShader=weathered+chased+'uniform float revolutions;\n'+io+'uniform sampler2D ink;\n'+shader.fragmentShader
      .replace('#include <emissivemap_fragment>',paint)
  }
  return mat
}

function corona(j,pulse,spirit,ink){
  const halo=new T.Mesh(new T.PlaneGeometry(3.38,3.38),new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{pulse,spirit,ink:{value:ink}},
    vertexShader:`
      varying vec2 p;
      void main(){
        p=position.xy;
        vec4 pos=modelViewMatrix*vec4(0.,0.,0.,1.);
        pos.xy+=p*length(modelMatrix[0].xyz);
        gl_Position=projectionMatrix*pos;
      }
    `,
    fragmentShader:`
      varying vec2 p;
      uniform sampler2D ink;
      uniform vec4 pulse;
      uniform vec4 spirit;
      void main(){
        float t=pulse.x,charge=pulse.y,flare=spirit.z;
        float r=length(p),a=atan(p.y,p.x);
        float grain=texture2D(ink,vec2(a*.31831-t*.071,r*.58-t*.234)).r;
        float rays=.75+.26*sin(a*31.+t*2.87)+.21*sin(a*47.-t*4.27);
        float fire=exp(-14.*abs(r-.54-.128*grain*grain))*rays;
        float glow=exp(-5.1*abs(r-.529));
        float outer=1.-smoothstep(1.23,1.65,r);
        float arc=exp(-84.*abs(r-.552));
        float spike=exp(-76.*min(abs(p.x),abs(p.y)))*.134;
        vec3 col=vec3(2.5,.447,.029)*(fire+.37*glow)
          +vec3(2.7,1.49,.645)*(spike+arc);
        vec3 cold=vec3(.11,1.46,1.27)*(.64*fire+.19*glow+.71*arc);
        col=mix(col,cold,smoothstep(.01,.35,spirit.w));
        col*=outer*(.33+spirit.x+.61*charge+flare);
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  }))
  halo.name='Fire of the third hour'
  j.add(halo)
}


function footing(scene){
  const shade=new T.Mesh(new T.PlaneGeometry(5.4,7.5).rotateX(-PI/2),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{pads:{value:Array.from({length:4},()=>new T.Vector3())},amount:{value:1}},
    vertexShader:`
      varying vec2 p;
      void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader:`
      uniform vec3 pads[4];uniform float amount;
      varying vec2 p;
      void main(){
        float a=.59*exp(-1.31*p.x*p.x-.463*p.y*p.y);
        for(int i=0;i<4;i++){
          vec2 f=(p-pads[i].xy)*vec2(4.38,3.17);
          a+=.69*exp(-dot(f,f))*pads[i].z;
        }
        gl_FragColor=vec4(.022,.036,.112,amount*min(1.,a));
      }
    `
  }))
  shade.name='Asterion footprint'
  shade.visible=false;scene.add(shade)
  return shade
}

// Solve from the planted foot up to the knee, then the two upper links by
// the cosine rule. Front elbows and hind stifles fold in opposite directions.
// Distance drives the four-beat walk rather than the renderer's frame count.
function gait(legs,body,pads,distance,walk,fold,rear,now){
  let pad=0
  for(const leg of legs){
    const {upper,lower,shaft,fetlock,hoof,front,s,first,second,cannon,pastern}=leg
    const phase=(distance/3.18+(s<0?.5:0)+(front?.743:0))%1
    const span=.534,u=phase<span?phase/span:(phase-span)/(1-span)
    const push=phase<span?1-2*u:2*smoothstep(u,0,1)-1
    const air=phase<span?0:sin(PI*u)**1.41
    const step=walk*(front?.844:.766)*push
    const hoist=walk*air
    const socket=upper.position.copy(upper.rest).sub(body.rest).applyQuaternion(body.quaternion).add(body.position)
    const lift=front?rear:0
    const offset=front?1.082:-1.201
    const z=lerp(offset+step,front?.262:-.463,fold)
    const y=.137+hoist*(front?.436:.376)
    const foot=lerp(-.483+.493*hoist,front?1.367:-1.37,fold)
    const angle=lerp((front?.103:-.327)-.696*step+.694*hoist,front?1.401:-1.398,fold)
    const height=y+pastern*cos(foot)+cannon*cos(angle)
    const knee=z+pastern*sin(foot)+cannon*sin(angle)
    const dy=socket.y-height,dz=socket.z-knee
    const reach=clamp(Math.hypot(dy,dz),abs(first-second)+.001,first+second-.0002)
    const dir=atan2(dz,dy),sign=front?1:-1
    const f=acos(clamp((first*first+reach*reach-second*second)/(2*first*reach),-1,1))
    const g=acos(clamp((second*second+reach*reach-first*first)/(2*second*reach),-1,1))
    const paw=sin(now*10+s)
    const a=lerp(dir+sign*f,-.38+.19*paw+.116*s,lift)
    const b=lerp(dir-sign*g,-1.36+.24*paw+.18*s,lift)
    const c=lerp(angle,1.241+.21*paw+.12*s,lift)
    const e=lerp(foot,1.127+.29*paw,lift)
    upper.rotation.x=a;lower.rotation.x=b-a;shaft.rotation.x=c-b;fetlock.rotation.x=e-c
    hoof.rotation.x=-e+.632*lift+.36*hoist
    pads[pad++].set(socket.x,z+.051,1-max(lift,hoist))
  }
}

export function eclipseHart(scene,lite){
  const shop=sculpture(lite),base=shop.joint(null,0,0,0)
  const trunk=silhouette(shop,base,lite),{body,head,neck,tail}=trunk
  const legs=limbs(shop,base,lite),ears=portrait(shop,head,lite)
  const {pendants,sunJoint}=diadem(shop,head,lite)
  undertow(shop,trunk,lite)
  const {jaw,heart}=hartRemains(shop,trunk,legs,lite)
  shop.chasedPiece('hart',head)
  shop.chasedPiece('hartCollar',neck)
  const pulse={value:new T.Vector4(),turns:{value:0}},spirit={value:new T.Vector4()}
  const root=shop.finish(pelt(pulse,spirit)),shadow=footing(scene)
  root.visible=false;scene.add(root)
  corona(sunJoint,pulse,spirit,root.material.dust)
  let previous=-1,speed=0
  return function update(d){
    const state=d[1850]
    root.visible=shadow.visible=d[1990]===3&&state>=0&&state<=7
    if(!root.visible){previous=-1;speed=0;return}
    const now=d[10],u=clamp(d[1857],0,1)
    const size=d[1992]||1,height=d[1993]||0
    const attack=state===4||state===5
    const yaw=atan2(attack?d[1860]:d[1853],attack?d[1861]:d[1854])
    root.position.set(d[1851],height,d[1852])
    root.scale.setScalar(size);root.rotation.y=yaw
    shadow.position.set(d[1851],.027,d[1852]);shadow.scale.setScalar(size);shadow.rotation.y=yaw
    const dead=state===7?smoothstep(u,0,.774):0
    const fold=state===7?smoothstep(u,.12,.519):state<2?1:state===2?1-smoothstep(u,.081,.694):0
    const wake=state===2?smoothstep(u,0,.513):state<=1?0:1-dead
    const stun=state===6?sin(PI*u):0
    const flare=state===5?1-smoothstep(u,0,.48):0
    // The first damaging frame coincides with the hooves coming down.
    const charge=state===4?smoothstep(u,.054,.79):state===5?1-smoothstep(u,.011,.777):0
    const rear=state===4?smoothstep(u,.119,.682)*(1-smoothstep(u,.797,1)):0
    const toss=state===4?sin(smoothstep(u,.11,.647)*PI):0
    const slam=state===4?smoothstep(u,.814,1):state===5?1-smoothstep(u,.25,.951):0
    const stagger=state===7?sin(PI*smoothstep(u,0,.295)):0
    const fade=state===7?smoothstep(u,.529,1):0
    const elapsed=previous<0||now<previous?1:min(.1,now-previous)
    previous=now
    const moving=state===3?clamp(d[1866]/3.31,0,1):0
    speed=lerp(speed,moving,1-Math.exp(-elapsed*14))
    const distance=d[1865],walk=speed*(1-fold)
    const phase=distance*tau/3.18,breath=sin(now*2.13)
    const blinkTime=(now+.83)%5.01
    const blink=max(1-wake,smoothstep(blinkTime,0,.067)*(1-smoothstep(blinkTime,.107,.226)))
    pulse.turns.value=d[3456]||0
    chooseAnatomy(root.geometry,d[3456]>=1)
    heart.scale.setScalar(1+.18*sin(now*4.83)+.2*charge)
    jaw.rotation.x=.057+.029*sin(now*3.65)+.19*toss+.271*slam+.142*stun
    pulse.value.set(now,charge,clamp(d[1863]*3.77,0,1),fade*1.233)
    const lunar=d[3233]===8?(state===4?smoothstep(u,0,.38):state===5?1-smoothstep(u,.46,1):0):0
    spirit.value.set(wake,blink,flare+sin(PI*dead),lunar)
    shadow.material.uniforms.amount.value=.609*(1-fade)*(1-smoothstep(height,0,1.5))

    body.position.copy(body.rest)
    body.position.y+=.02*breath+.052*walk*sin(2*phase)-1.176*fold-.115*slam-.083*rear-.11*stun
    body.position.z-=.224*rear+.123*stagger
    body.rotation.set(-.603*rear+.062*fold+.075*slam-.097*stagger+.019*walk*cos(phase),
      .052*walk*cos(phase),.034*walk*sin(phase)+.039*stun)
    neck.rotation.set(.201*fold-.079*toss+.219*slam+.08*stun+.056*walk*cos(2*phase)+.016*breath,
      -.204*fold+.046*sin(now*.9),-.081*rear)
    head.rotation.set(.614+.494*rear-.307*toss+.076*slam-.082*fold+.143*dead+.11*stun-.092*stagger+.031*sin(now*1.774),
      -.316*fold+.112*sin(now*.735)+.046*walk*sin(phase),-.146*dead+.075*stun+.031*cos(now*1.91))
    tail.rotation.set(.17+.227*walk+.284*rear+.074*sin(now*3.24),.216*sin(now*3.68),0)
    const pitch=body.rotation.x+neck.rotation.x+head.rotation.x
    for(const {j,s} of pendants)j.rotation.set(-pitch+.153*rear+.089*sin(now*3.28+s),0,s*.093*sin(now*2.24))
    for(const {ear,s} of ears){
      const flick=max(0,sin(now*2.59+s*1.517))**19
      ear.rotation.set(-.119*fold+.138*rear+.221*flick,s*(.18*rear+.122*stun+.263*flick),s*(-.266*fold-.223*dead+.074*breath))
    }
    sunJoint.scale.setScalar(.394+.237*wake+.46*charge+.063*flare-.39*dead)
    sunJoint.rotation.z=now*.143+charge*.828
    gait(legs,body,shadow.material.uniforms.pads.value,distance,walk,fold,rear,now)
  }
}
