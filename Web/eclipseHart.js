import {sunScars} from './sunScars.js'
import * as T from 'three'

const {sin,cos,atan2,acos,sqrt,abs,max,min,floor,PI}=Math,tau=PI*2
const {clamp,lerp,smoothstep}=T.MathUtils
const V=(x,y,z)=>new T.Vector3(x,y,z)
const fur=1,gilt=2,enamel=3,shine=4,iris=5,velvet=6,umbra=7,crystal=8
const silver=0xe1efff,ice=0xadcde9,snow=0xfffbf0,shade=0x537192,
  night=0x140f29,lapis=0x1e355e,cerulean=0x337eb0,copper=0xb14a1c,
  gold=0xffb843,sun=0xffdb87,mint=0x76ffff

// The whole animal shares an indexed, skinned surface. Sculpt in bind
// coordinates so all materials, including the stars, follow the moving skin.
function sculpture(lite){
  const bones=[],pos=[],normal=[],color=[],uv=[],kind=[],joints=[],weights=[],index=[]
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
  function loft(j,axis,rows,tint,coat=fur,m=lite?14:23,flutes=0){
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
  function finish(mat){
    const g=new T.BufferGeometry()
    for(const [key,data,size] of [['position',pos,3],['normal',normal,3],['color',color,3],
      ['uv',uv,2],['coat',kind,1],['skinWeight',weights,4]])g.setAttribute(key,new T.Float32BufferAttribute(data,size))
    g.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4));g.setIndex(index)
    const stag=new T.SkinnedMesh(g,mat)
    stag.name='Asterion'
    stag.add(bones[0]);stag.bind(new T.Skeleton(bones))
    stag.boundingSphere=new T.Sphere(V(0,3,0),6.6)
    stag.castShadow=true;stag.receiveShadow=true
    g.addEventListener('dispose',()=>stag.skeleton.dispose())
    return stag
  }
  return {grid,joint,loft,sweep,gem,ring,finish}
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
  ],silver,fur,lite?22:34)
  loft(neck,'y',[
    [1.912,0,1.122,.256,.389],[2.08,0,1.124,.469,.566],[2.361,0,1.065,.584,.751],
    [2.568,0,1.056,.626,.763],[2.713,0,1.048,.591,.71],[2.896,0,1.062,.516,.625],
    [3.11,0,1.142,.446,.521],[3.377,0,1.25,.379,.43],[3.626,0,1.367,.34,.371],
    [3.823,0,1.431,.275,.264],[3.923,0,1.455,.172,.162]
  ],silver,fur,lite?23:33)
  // The pointed mantle follows the nape and parts in two locks over the chest.
  for(const s of [-1,1]){
    for(let i=0;i<6;i++){
      const t=i/5,y=3.688-.875*t,x=s*(.119+.113*t),z=1.212-.769*t
      sweep(neck,[[s*.081,y,z+.245],[x,y-.087,z],[x*1.45,y-.281,z-.24],
        [x*1.71,y-.514,z-.464],[x*1.5,y-.738,z-.746]],
        [.139,.176,.14,.076,0],i%2?ice:snow,fur,lite?6:9,8,.68)
    }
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
  const {joint,loft,sweep,gem,ring}=shop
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
    // Gilded socks, a blue cabochon on the carpus and two cloven toes.
    const flat=new T.Euler(PI/2,0,0)
    for(const [h,r] of [[knee-.114,.111],[knee-.191,.096],[ankle+.078,.096]]){
      ring(shaft,[x,h,z],r,.018,gold,flat,lite?11:16)
    }
    sweep(shaft,[[x,knee+.053,z+.123],[x,knee-.2,z+.097],[x,ankle+.21,z+.081],
      [x,ankle+.064,z+.105]],[.063,.021,.012,.024],sun,gilt,5,7)
    gem(shaft,[x,knee+.01,z+.141],[.067,.101,.032],mint,crystal,6,4)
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
  // A deep skull tapering into a long, slightly convex bridge and
  // a velvet muzzle. Bony ridges carry the eyes out to either side.
  loft(head,'z',[
    [1.124,0,3.661,.081,.107],[1.2,0,3.671,.231,.253],[1.344,0,3.687,.336,.337],
    [1.511,0,3.7,.389,.419],[1.699,0,3.681,.393,.439],[1.827,0,3.653,.361,.409],
    [1.947,0,3.597,.319,.36],[2.074,0,3.54,.268,.296],[2.26,0,3.458,.214,.236],
    [2.462,0,3.376,.198,.192],[2.605,0,3.334,.219,.152],[2.721,0,3.315,.169,.118],
    [2.757,0,3.313,.052,.049]
  ],snow,fur,lite?22:34)
  loft(head,'z',[[1.54,0,3.377,.215,.171],[1.724,0,3.333,.267,.189],
    [1.997,0,3.273,.207,.127],[2.21,0,3.241,.172,.111],[2.449,0,3.21,.181,.093],
    [2.608,0,3.193,.166,.083],[2.734,0,3.202,.119,.052],[2.79,0,3.216,.013,.021]],silver)
  loft(head,'z',[[2.542,0,3.354,.151,.061],[2.621,0,3.348,.227,.129],
    [2.724,0,3.342,.239,.124],[2.794,0,3.342,.189,.108],[2.847,0,3.328,.116,.063],
    [2.873,0,3.314,.006,.009]],night,enamel,lite?15:22)
  const ears=[]
  for(const s of [-1,1]){
    const ear=joint(head,s*.297,3.818,1.397)
    ears.push({ear,s})
    const base=V(s*.29,3.799,1.452)
    // A rolled rim and a cupped shell, tapering to a flicking tip.
    grid(ear,lite?11:17,lite?12:21,fur,silver,(t,u)=>{
      const r=.006+.157*powBell(t),x=.771*t,y=.348*t+.091*sin(PI*t)
      const a=tau*u,c=cos(a)
      const p=V(s*(x-.457*r*sin(a)),y+r*sin(a),-.379*t+.73*r*c-.95*r*max(0,c)**4)
      return [p.add(base),1-.741*max(0,c)**3]
    },s<0)
    sweep(ear,[[s*.438,3.849,1.506],[s*.686,3.937,1.421],[s*.939,4.052,1.251],[s*1.061,4.143,1.081]],
      [.011,.023,.012,0],gold,gilt,5,8)
    gem(head,[s*.249,3.586,1.731],[.161,.216,.231],silver,fur,16,10,new T.Euler(.257,0,0))
    const tilt=new T.Euler(0,s*.791,-s*.123,'YXZ')
    gem(head,[s*.327,3.739,1.899],[.174,.088,.054],lapis,velvet,16,9,tilt)
    gem(head,[s*.342,3.739,1.941],[.114,.061,.049],night,iris,lite?14:22,11,tilt)
    sweep(head,[[s*.214,3.729,2.011],[s*.295,3.812,1.999],
      [s*.377,3.832,1.898],[s*.399,3.796,1.753],[s*.346,3.756,1.62]],
      [.008,.031,.033,.022,0],gold,gilt,7,14)
    sweep(head,[[s*.232,3.687,2.014],[s*.308,3.659,1.996],[s*.399,3.688,1.886],
      [s*.421,3.744,1.761]],[.005,.018,.019,0],night,velvet,6,11)
    sweep(head,[[s*.251,3.704,2.031],[s*.263,3.637,2.056],[s*.219,3.549,2.122]],
      [.022,.013,0],shade,velvet,6,9)
    gem(head,[s*.149,3.368,2.813],[.078,.034,.021],0x050517,velvet,10,6,new T.Euler(0,s*.81,s*.26))
    sweep(head,[[s*.175,3.291,2.356],[s*.175,3.265,2.516],[s*.151,3.238,2.676],[0,3.231,2.786]],
      [.002,.007,.009,.008],lapis,velvet,5,10)
    sweep(head,[[s*.25,4.022,1.596],[s*.22,4.001,1.837],[s*.134,3.884,2.009],
      [s*.081,3.649,2.337],[s*.067,3.542,2.501]],[.051,.036,.017,.011,0],gold,gilt,7,12)
  }
  const faceTilt=new T.Euler(-.74,0,0)
  gem(head,[0,3.997,1.93],[.118,.186,.04],gold,gilt,6,4,faceTilt)
  gem(head,[0,4.035,1.969],[.069,.128,.038],mint,crystal,5,4,faceTilt)
  return ears
}
function powBell(t){return sin(PI*t)**.768*(.789+.459*t)}


// The beams sweep behind the ears and forward again, framing an eclipse.
// Brow tines and the outer forks are separate fluted growths with no
// two-dimensional cutouts, so the crown also reads from overhead.
function diadem(shop,head,lite){
  const {joint,sweep,gem,ring}=shop
  const pendants=[]
  for(const s of [-1,1]){
    function fork(points,radii,detail=false){
      sweep(head,points.map(([x,y,z])=>[x*s,y,z]),radii,detail?sun:gold,gilt,
        detail?(lite?5:7):(lite?8:12),(points.length-1)*(lite?3:4),1,detail?0:5)
    }
    fork([[.238,3.937,1.51],[.369,4.194,1.379],[.579,4.373,1.087],
      [1.01,4.614,.833],[1.487,4.906,.682],[1.787,5.262,.694],
      [1.944,5.789,.755],[1.938,6.213,.859],[1.817,6.557,1.076]],
      [.141,.143,.134,.113,.095,.082,.057,.032,0])
    fork([[.396,4.218,1.331],[.579,4.321,1.685],[.697,4.587,1.989],
      [.712,4.866,2.17],[.595,5.073,2.314]],[.106,.098,.061,.037,0])
    fork([[.612,4.394,1.742],[.851,4.513,1.861],[1.046,4.867,1.976],[1.148,5.147,2.299]],
      [.077,.061,.034,0],true)
    fork([[.701,4.451,.986],[.828,4.814,.961],[.961,5.26,1.071],
      [.977,5.707,1.239],[.782,6.101,1.467],[.538,6.283,1.577]],
      [.111,.103,.083,.054,.028,0])
    fork([[.921,5.1,1.024],[1.236,5.428,.887],[1.382,5.787,.917],
      [1.369,6.17,1.121],[1.218,6.415,1.268]],[.071,.062,.047,.026,0])
    fork([[1.324,5.598,.889],[1.563,5.814,1.163],[1.712,6.185,1.44]],
      [.047,.031,0],true)
    fork([[1.216,4.721,.77],[1.62,4.777,1.121],[1.941,5.039,1.352],
      [2.072,5.338,1.53],[2.046,5.562,1.759]],[.092,.081,.063,.031,0])
    fork([[1.729,4.861,1.209],[2.047,4.922,1.187],[2.305,5.135,1.223],
      [2.51,5.553,1.367]],[.064,.044,.029,0],true)
    fork([[1.787,5.244,.679],[2.114,5.469,.54],[2.288,5.868,.488],[2.32,6.279,.62]],
      [.078,.073,.042,0])
    fork([[2.147,5.496,.544],[2.444,5.68,.747],[2.681,5.962,1.063],[2.792,6.232,1.241]],
      [.057,.046,.029,0],true)
    fork([[1.393,4.851,.704],[1.303,5.149,.286],[1.342,5.486,-.057],[1.562,5.897,-.098]],
      [.083,.067,.034,0])
    if(!lite){
      fork([[1.948,5.807,.768],[2.125,6.169,1.201],[2.117,6.45,1.361]],[.042,.038,0],true)
      fork([[.942,5.687,1.218],[.966,6.091,1.05],[1.085,6.35,.967]],[.061,.035,0],true)
      fork([[2.415,5.676,.777],[2.653,5.786,.551],[2.808,5.952,.453]],[.039,.021,0],true)
      fork([[.523,4.316,1.196],[.562,4.63,.848],[.456,4.889,.628]],[.063,.036,0],true)
    }
    const collar=new T.Euler(-1.94,0,-s*.482,'ZXY')
    ring(head,[s*.311,4.095,1.417],.149,.041,copper,collar,15)
    ring(head,[s*.341,4.147,1.395],.152,.029,sun,collar,15)
    for(let i=0;i<6;i++){
      const a=i*PI/3
      gem(head,[s*(.304+.144*cos(a)),4.143-.063*cos(a),1.402+.15*sin(a)],
        [.037,.063,.039],mint,crystal,5,3)
    }
    // Three small drops capture the colour of the ocean. They stay
    // suspended when the stag tips its head back.
    for(const [x,y,z,len] of [[1.268,4.743,.734,.387],[1.974,4.909,1.198,.519],[2.584,5.855,.926,.727]]){
      const j=joint(head,s*x,y,z)
      pendants.push({j,s})
      sweep(j,[[s*x,y,z],[s*x,y-len,z]],[.009,.011],sun,gilt,4,2)
      gem(j,[s*x,y-len+.011,z],[.053,.058,.054],gold,gilt,6,4)
      gem(j,[s*x,y-len-.116,z],[.071,.151,.071],mint,crystal,5,2)
    }
    sweep(head,[[s*1.26,4.744,.747],[s*1.48,4.564,.86],[s*1.792,4.584,1.071],[s*1.972,4.924,1.196]],
      [.014,.011,.011,.015],sun,gilt,5,11)
  }
  const anchor=[0,5.361,1.496],sunJoint=joint(head,...anchor)
  gem(sunJoint,anchor,[.551,.551,.551],night,umbra,lite?32:52,lite?18:31)
  ring(sunJoint,anchor,.714,.019,sun,null,lite?42:72)
  ring(sunJoint,anchor,.829,.012,sun,new T.Euler(1.242,.061,-.358,'ZXY'),lite?42:72)
  for(let i=0;i<16;i++){
    const a=i*PI/8,r=i%4?.842:1.073
    if(i!==0&&i!==8&&i%4===0)continue
    const p=[.738*sin(a),5.361+.738*cos(a),1.494]
    sweep(sunJoint,[p,[r*sin(a),5.361+r*cos(a),1.493]],[i%4?.026:.073,0],sun,gilt,5,3)
    gem(sunJoint,p,[.033,.033,.033],sun,shine,5,3)
  }
  return {sunJoint,pendants}
}

function regalia(shop,{body,neck}){
  const {sweep,gem,ring}=shop
  // A spoked solar pectoral sits just above the heart. Its curved chains
  // follow the sweep of the shoulders into the pearl-and-indigo mantle.
  const tilt=new T.Euler(-.174,0,0),p=[0,2.529,1.852]
  gem(neck,p,[.336,.394,.081],lapis,enamel,19,9,tilt)
  for(const r of [.229,.316])ring(neck,[0,2.536,1.918],r,.022,gold,tilt,28)
  gem(neck,[0,2.536,1.938],[.127,.202,.112],mint,crystal,7,4,tilt)
  for(let i=0;i<12;i++){
    const a=i*PI/6
    gem(neck,[.269*cos(a),2.536+.269*sin(a),1.937-.051*sin(a)],[.029,.029,.028],sun,shine,5,3)
  }
  for(const s of [-1,1]){
    for(let i=0;i<3;i++){
      const y=2.681-.139*i
      sweep(neck,[[s*.153,y,1.88],[s*.437,y+.041,1.645],[s*.585,y+.151,1.327],
        [s*.489,y+.245,.914],[s*.32,y+.244,.671]],[.041,.033,.031,.021,.011],i===1?lapis:gold,i===1?enamel:gilt,6,14)
    }
    for(let i=0;i<3;i++){
      const h=2.529+.051*i
      sweep(body,[[s*.394,2.719,.872],[s*.628,h,.667],[s*.693,h-.244-.124*i,.181],
        [s*.599,h-.294-.131*i,-.312],[s*.492,h-.058,-.747],[s*.493,2.597,-1.132]],
        [.025,.026,.014,.013,.018,.024],i===1?sun:gold,gilt,5,19)
    }
    for(let i=0;i<5;i++){
      const z=.383-.169*i,h=1.991-.172*sin(i*PI/4)
      gem(body,[s*(.654-.018*i),h,z],[.039,.097,.051],mint,crystal,5,2)
    }
  }
  sweep(neck,[[0,2.292,1.885],[0,2.116,1.876],[0,1.836,1.802]],
    [.029,.019,.017],gold,gilt,6,5)
  gem(neck,[0,1.977,1.846],[.089,.228,.082],sun,crystal,6,2)
}

// Store the opal clouds, fur grain and tiny stars in a repeating field.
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
  float wake=spirit.x,blink=spirit.y,fire=spirit.z;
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
  vec3 gold=vec3(1.74,.61,.08),blue=vec3(.178,.956,1.51);
  if(piece==1.){
    float hair=texture2D(ink,p*vec2(3.71,.73)+.27*dust.r).b;
    float galaxy=.41*clouds+.59*dust.r+.121*(hair-.5);
    // An indigo mantle runs across both flanks and up the nape. Close to
    // the heart it parts to expose the silver-white guard hairs beneath.
    float curve=rest.y-2.288+.169*cos(3.72*rest.z)-.32*max(0.,rest.z-.97);
    float band=abs(curve+.71*(clouds-.5)+.149*(dust.r-.5));
    float mantle=(1.-smoothstep(.053,.364,band))*(1.-smoothstep(.823,1.54,rest.z));
    float nape=smoothstep(2.63,3.04,rest.y)*(1.-smoothstep(.56,1.21,rest.z+.46*(clouds-.5)));
    float leg=1.-smoothstep(1.065,1.917,rest.y+.221*(dust.r-.5));
    float opal=clamp(max(max(mantle,nape),leg)+.598*smoothstep(.462,.712,galaxy),0.,1.);
    vec3 sea=mix(vec3(.003,.007,.041),vec3(.013,.144,.273),smoothstep(.422,.626,galaxy));
    sea=mix(sea,vec3(.106,.046,.257),smoothstep(.48,.718,clouds));
    base=mix(base,sea,opal)*(.67+.189*hair+.12*dust.r);
    float thread=127.*p.x+238.*p.y+23.*clouds;
    base*=.971+.029*sin(thread)*(1.-smoothstep(.48,2.,fwidth(thread)));
    float edge=exp(-44.*abs(band-.215))*(1.-smoothstep(.827,1.414,rest.z));
    gleam+=blue*.176*edge;
    // Star positions are fixed in the coat while the light behind them moves.
    vec2 cell=p*11.;
    vec3 id=textureLod(ink,(floor(cell)+.5)/256.,0.).gba;
    vec2 delta=fract(cell)-.5+.463*(id.xy-.5);
    float star=step(.747,id.z)*(1.-smoothstep(.027,.124,length(delta)));
    float rays=step(.99,id.z)*exp(-25.*min(abs(delta.x),abs(delta.y))-6.*length(delta));
    float beat=.86+.62*sin(now*2.3+id.z*97.);
    gleam+=mix(blue,vec3(2.,1.2,.39),id.x)*beat*(star+2.31*rays)*(.13+1.37*opal);
    gleam+=mix(vec3(.146,.277,.586),vec3(.311,.578,.695),clouds)*(.604*rim+.019+.051*wind);
    gleam+=base*(.083+.079*wake)+.032*opal*blue;
    specularStrength*=.273;
  }else if(piece==2.){
    float flute=.5+.5*cos(53.48*marks.x+5.2*marks.y+1.35*dust.r);
    float bloom=smoothstep(3.92,6.,rest.y);
    float flash=pow(max(0.,dot(ray,normalize(vec3(.64,.26,.78)))),16.);
    base*=.248+.326*flute+.322*ray.y;
    gleam+=gold*(.029+.084*flute+.701*water+sun+flash+.223*rim);
    gleam+=vec3(.67,.327,.062)*smoothstep(-.16,.87,ray.y);
    gleam+=bloom*gold*(.32+wind*1.42+fire*.71)*(.71+.289*sin(now*5.-rest.y*6.));
    gleam+=smoothstep(6.14,6.49,rest.y)*vec3(1.76,1.927,1.502);
  }else if(piece==3.){
    gleam+=vec3(.133,.212,.33)*(.11+.82*rim+.43*water+sun);
  }else if(piece==4.||piece==8.){
    float cut=piece==8.?(.429+.531*abs(ray.y)+.192*water):1.;
    gleam+=base*(.281+.517*wake+wind*1.4+.31*sin(now*4.-7.23*rest.y))*cut+rim*blue*.681;
    base*=cut;
  }else if(piece==5.){
    vec2 v=marks-vec2(.047*sin(1.1*now),.056);
    float pupil=length(v*vec2(.932,1.475));
    float iris=smoothstep(.53,.648,pupil)*(1.-smoothstep(.72,.929,length(v*vec2(1.,.796))));
    float spec=exp(-87.*dot(v-vec2(.223,.147),v-vec2(.223,.147)));
    gleam+=vec3(.96,.326,.029)*iris*max(.068,.27-.217*v.y+.065*dust.r)+vec3(5.27)*spec;
    gleam+=rim*vec3(.049,.129,.208);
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
  // Moonfall drowns the animal from the crown down. Even with the
  // ground out of view, the antlers and occluded sun name the safe move.
  if(spirit.w>0.){
    float front=rest.y+9.*spirit.w-7.36+.53*(clouds-.5);
    float night=smoothstep(-.49,.53,front);
    float foam=exp(-6.*abs(front));
    vec3 glow=vec3(.19,1.,.86);
    float strand=.63+.37*sin(4.3*rest.y+.93*rest.z-2.74*now+clouds*2.);
    if(piece==1.||piece==6.){
      float ripple=1.-smoothstep(.0,.055,abs(dust.r*.53+clouds*.47-.49));
      float spine=smoothstep(2.8,4.4,rest.y);
      base=mix(base,vec3(.003,.018,.027)*(.35+clouds+spine),night);
      gleam=mix(gleam,.17*gleam+glow*(.75*rim+.063*ripple*strand+.083*spine),night);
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
  vec3 weld=sunScars(p*.79,clouds,now,wind);
  if(piece==1.||piece==2.||piece==3.||piece==6.)gleam+=weld;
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
        if(coat==5.)transformed.y=mix(position.y,3.739,.991*spirit.y);
      `)
    shader.fragmentShader=sunScars+io+'uniform sampler2D ink;\n'+shader.fragmentShader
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
  regalia(shop,trunk)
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
    pulse.turns.value=d[3456]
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
    head.rotation.set(.182+.572*rear-.238*toss+.088*slam+.142*fold+.143*dead+.11*stun-.092*stagger+.031*sin(now*1.774),
      -.316*fold+.07*sin(now*.735)+.046*walk*sin(phase),-.146*dead+.075*stun+.031*cos(now*1.91))
    tail.rotation.set(.17+.227*walk+.284*rear+.074*sin(now*3.24),.216*sin(now*3.68),0)
    const pitch=body.rotation.x+neck.rotation.x+head.rotation.x
    for(const {j,s} of pendants)j.rotation.set(-pitch+.153*rear+.089*sin(now*3.28+s),0,s*.093*sin(now*2.24))
    for(const {ear,s} of ears){
      const flick=max(0,sin(now*2.59+s*1.517))**19
      ear.rotation.set(-.119*fold+.138*rear+.221*flick,s*(.18*rear+.122*stun+.263*flick),s*(-.266*fold-.223*dead+.074*breath))
    }
    sunJoint.scale.setScalar(.741+.259*wake+.113*charge+.083*flare-.74*dead)
    sunJoint.rotation.z=now*.143+charge*.828
    gait(legs,body,shadow.material.uniforms.pads.value,distance,walk,fold,rear,now)
  }
}
