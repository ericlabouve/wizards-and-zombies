import * as T from 'three'

const {abs,cos,sin,PI,max,min,sqrt,pow,floor}=Math,tau=PI*2
const {clamp,smoothstep:step,lerp}=T.MathUtils
const V=(x,y,z)=>new T.Vector3(x,y,z)
const sea=1,silver=2,gilt=3,cloth=4,onyx=5,light=6,veil=7,horn=8,iris=9,coil=10

// Cubic through ordered stations. Adjacent sections share a tangent even
// across the narrow muzzle and the rim of the spiral.
function station(rows,x){
  const i=min(rows.length-2,floor(x)),a=rows[max(0,i-1)],b=rows[i],c=rows[i+1],d=rows[min(rows.length-1,i+2)]
  const t=x-i,e=1-t,v=[]
  for(let j=0;j<b.length;j++){
    v.push(lerp(b[j],c[j],t*t*(3-2*t))+.5*t*e*(e*(c[j]-a[j])-t*(d[j]-b[j])))
  }
  return v
}

export function brineMesh(lite){
  const bones=[],tail=[],legs=[]
  function joint(name,x,y,z){
    const b=new T.Bone()
    b.name=name;b.slot=bones.length;b.position.set(x,y,z);b.home=b.position.clone();bones.push(b)
    return b
  }
  const trunk=joint('body',0,1.17,0),neck=joint('neck',0,1.32,.751),skull=joint('head',0,2.063,1.162)
  for(let i=0;i<=30;i++)tail.push(joint('curl'+i,0,1.12,-.638-.144*i))
  const pos=[],normals=[],dye=[],skin=[],weights=[],index=[],flex=[]
  let flow=null
  function grid(n,m,bind,kind,at,loop=false,tag=0){
    if(lite){n=max(2,Math.round(n*.66));m=max(loop?4:1,Math.round(m*.63))}
    const row=m+1,first=pos.length/3,x=V(),y=V(),q=V()
    for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
      const u=i/n,v=j/m,p=at(u,v,i,n)
      pos.push(p.x,p.y,p.z);dye.push(u,v,kind,tag);flex.push(flow?flow(p):0)
      if(bind.isBone){
        skin.push(bind.slot,0,0,0);weights.push(1,0,0,0)
      }else{
        const [a,b,f]=bind(p,u,v)
        skin.push(a.slot,b.slot,0,0);weights.push(1-f,f,0,0)
      }
    }
    for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
      const a=first+i*row+j,b=a+row,c=a+1,d=b+1
      if(i<n&&j<m)index.push(a,b,c,b,d,c)
      x.fromArray(pos,3*(i<n?b:a)).sub(q.fromArray(pos,3*(i>0?a-row:a)))
      y.fromArray(pos,3*(j<m?c:loop?a-m+1:a)).sub(q.fromArray(pos,3*(j>0?a-1:loop?a+m-1:a)))
      x.cross(y).normalize()
      normals.push(x.x,x.y,x.z)
    }
  }
  const points=(n,fn)=>Array.from({length:n},(_,i)=>fn(i/(n-1)))
  function wire(bind,kind,path,r,n=14,m=6,tag=0){
    const curve=new T.CatmullRomCurve3(path)
    curve.arcLengthDivisions=n*2
    const f=curve.computeFrenetFrames(lite?max(2,Math.round(n*.66)):n,false)
    grid(n,m,bind,kind,(u,v,i)=>{
      const size=typeof r==='function'?r(u):r
      return curve.getPointAt(u).addScaledVector(f.normals[i],size*cos(v*tau)).addScaledVector(f.binormals[i],size*sin(v*tau))
    },true,tag)
  }
  function jewel(bind,kind,p,x,y=x,z=x,n=6,m=9,tag=0){
    grid(n,m,bind,kind,(u,v)=>{
      const h=sin(u*PI)
      return V(p.x+x*h*cos(v*tau),p.y+y*cos(u*PI),p.z+z*h*sin(v*tau))
    },true,tag)
  }
  function edging(bind,line,n=21,r=.009){
    wire(bind,gilt,points(n,line),r,n,5)
  }
  function spiral(bind,p,s,size){
    // Nautilus boss, tiny radial flutes, a gold logarithmic spiral and
    // a luminous pin at the pole. Mirror the handedness on each flank.
    function face(r,a){
      return V(p.x+s*size*(.317*sqrt(max(0,1-r*r))+.027*r*sin(24*a-3.3*r)),
        p.y+size*r*sin(a),p.z+size*r*cos(a))
    }
    grid(8,48,bind,silver,(u,v)=>face(u,tau*v),true,2)
    edging(bind,t=>face(.988,t*tau),32,.012)
    wire(bind,gilt,points(43,t=>face(.068+.886*t,11.26*t-.43)),t=>.008+.012*t,47,5)
    jewel(bind,light,face(0,0),.118*size)
  }
  const bodyRows=[
    [-.982,1.124,.017,.015],[-.89,1.111,.256,.249],[-.662,1.127,.337,.321],
    [-.362,1.13,.34,.319],[.002,1.134,.344,.324],[.351,1.148,.363,.346],
    [.631,1.16,.393,.381],[.825,1.163,.39,.402],[1.017,1.198,.311,.328],
    [1.138,1.176,.177,.226],[1.176,1.184,.006,.013]
  ]
  function rib(z,a,border=0){
    let i=0
    while(i<bodyRows.length-2&&z>bodyRows[i+1][0])i++
    const [_,y,r,h]=station(bodyRows,i+clamp((z-bodyRows[i][0])/(bodyRows[i+1][0]-bodyRows[i][0]),0,1))
    return V((r+border)*sin(a),y+(h+border)*cos(a),z)
  }
  grid(31,24,trunk,sea,(u,v)=>rib(lerp(-.982,1.176,u),tau*v),true)
  // The saddle profile matches the robe split and bent thighs of the rider.
  function blanket(u,v){
    const z=-.535+u*.947
    const a=v*(1.86+.4*sin(u*PI)-.23*sin(u*PI*3))
    return rib(z,a,.018)
  }
  grid(21,22,trunk,cloth,(u,v)=>blanket(u,2*v-1))
  for(const s of [-1,1]){
    edging(trunk,u=>blanket(u,s))
    edging(trunk,u=>blanket(u,s*.944),21,.005)
    edging(trunk,u=>blanket(s<0?0:1,2*u-1))
    wire(trunk,cloth,[V(.151*s,1.466,-.398),V(.206*s,1.448,-.25),V(.214*s,1.445,0),
      V(.192*s,1.474,.286),V(.13*s,1.556,.351)],u=>.039+.013*cos(2*u*PI),16,8)
    for(const z of [-.472,.314])wire(trunk,gilt,points(12,u=>rib(z,s*u*2.78,.025)),.017,17,6)
  }
  jewel(trunk,cloth,V(0,1.454,-.029),.243,.036,.377,9,18)
  for(const z of [-.405,.361]){
    const edge=u=>V(.212*sin(PI*(u-.5)),1.446+.117*sin(PI*u),z)
    wire(trunk,cloth,points(13,edge),.041,13,8)
    edging(trunk,u=>edge(u).add(V(0,.034,0)),15,.014)
  }

  // The roan darkens down the arched neck. Blend the poll to the skull
  // only at the top, leaving room for the head to turn independently.
  const throat=[
    [1.037,.787,.285,.31],[1.281,.802,.334,.378],[1.491,.846,.317,.351],
    [1.704,.929,.273,.303],[1.886,1.014,.231,.259],[2.063,1.106,.201,.23],
    [2.178,1.219,.18,.198],[2.208,1.273,.121,.133]
  ]
  const neckBones=p=>p.y<1.68?[trunk,neck,step(p.y,1.193,1.648)]:[neck,skull,step(p.y,1.753,2.176)]
  function column(u,a,pad=0){
    const [y,z,x,h]=station(throat,u*(throat.length-1))
    return V((x+pad)*sin(a),y,z+(h+pad)*cos(a))
  }
  grid(23,22,neckBones,sea,(u,v)=>column(u,tau*v),true)
  for(const s of [-1,1]){
    // Overlapping pearl lames, cut in an inverted chevron at the withers.
    for(let i=0;i<4;i++){
      function lame(u,v){
        const a=2.66*v
        const y=.134+i*.121+.17*u+.077*pow(sin(v*PI),2)+.066*v
        return column(y,a*s,.012+.017*(1-u))
      }
      grid(6,16,neckBones,silver,lame,false,.15)
      edging(neckBones,v=>lame(.03,v),18,.008)
      edging(neckBones,u=>lame(u,1),7,.009)
    }
    spiral(trunk,V(.406*s,1.179,.749),s,.232)
    spiral(trunk,V(.339*s,1.126,-.66),s,.165)
    const line=u=>rib(.362+.798*u,s*(1.221+.462*u),.029)
    wire(trunk,cloth,points(14,line),.04,17,7)
    edging(trunk,u=>line(u).add(V(.034*s,0,0)),18,.009)
  }
  const chest=V(0,1.267,1.201)
  jewel(trunk,gilt,chest,.117,.168,.091,9,15)
  jewel(trunk,light,chest.clone().add(V(0,.002,.076)),.055,.089,.028,8,13)
  for(const s of [-1,1])edging(neckBones,u=>column(.183+.401*u,s*.236*sin(PI*u),.037),22,.013)

  // The head is lofted at an oblique angle down the Roman nose,
  // preserving a readable horse profile even below the high fin crest.
  const headRows=[
    [2.143,1.151,.021,.054],[2.16,1.229,.14,.159],[2.125,1.295,.188,.227],
    [2.066,1.371,.209,.238],[1.994,1.431,.188,.219],[1.926,1.504,.144,.188],
    [1.848,1.59,.128,.14],[1.784,1.658,.127,.119],[1.708,1.714,.158,.143],
    [1.649,1.748,.142,.111],[1.619,1.772,.051,.046],[1.608,1.783,.009,.006]
  ]
  function face(u,a,pad=0){
    const [y,z,w,h]=station(headRows,11*u),r=(h+pad)*cos(a)
    return V((w+pad)*sin(a),y+.723*r,z+.691*r)
  }
  grid(27,24,skull,sea,(u,v)=>face(u,v*tau),true)
  for(const s of [-1,1]){
    jewel(skull,sea,V(.073*s,1.926,1.33),.131,.182,.173,11,15)
    jewel(skull,sea,V(.042*s,1.63,1.663),.092,.066,.114,8,12)
    // Chanfron guards the forehead but leaves the eye sockets open.
    function plate(u,v){
      const h=.096+.649*u
      const arc=1.579-.849*step(u,.126,.34)+.33*step(u,.51,.73)-.917*step(u,.74,1)
      return face(h,s*arc*v,.014+.021*pow(1-v,3))
    }
    grid(28,10,skull,silver,plate)
    edging(skull,u=>plate(u,1),29,.011)
    edging(skull,u=>plate(.05+.547*u,.46),18,.005)
    const eye=face(.337,s*1.24,.003)
    const high=V(0,.637,-.772),long=V(.435*s,-.698,-.603),normal=V(.88*s,.312,.341).normalize()
    function socket(a,b,d){
      return eye.clone().addScaledVector(high,.044*b*(1-.354*a*a)).addScaledVector(long,.075*a).addScaledVector(normal,d)
    }
    grid(8,24,skull,iris,(u,v)=>socket(sin(u*1.57)*cos(tau*v),sin(u*1.57)*sin(tau*v),.024*cos(1.57*u)),true,s)
    edging(skull,u=>socket(cos(tau*u),sin(tau*u),.002),23,.009)
    edging(skull,u=>socket(1.41*cos(PI*u),1.19*sin(PI*u),.006),13,.016)
    const nostril=face(.759,s*.814,-.008)
    jewel(skull,onyx,nostril,.023,.031,.022,7,10)
    wire(skull,sea,points(12,u=>nostril.clone().add(V(s*.017*cos(tau*u),.03*sin(tau*u),.011-s*.007*cos(tau*u)))),.007,12,5)
    wire(skull,onyx,[V(.123*s,1.657,1.633),V(.129*s,1.636,1.703),V(.094*s,1.603,1.75),V(0,1.589,1.778)],.009,11,5)
    // Tall, tapered ears with inset marine-blue lining.
    grid(13,12,skull,silver,(u,v)=>{
      const f=.013*(1-u)+.044*pow(sin(u*PI),.79)
      return V(s*(.107+.104*u)+cos(tau*v)*f,2.173+.324*u,1.203-.121*u+.61*f*sin(tau*v))
    },true)
    wire(skull,sea,[V(.127*s,2.248,1.221),V(.162*s,2.342,1.186),V(.195*s,2.434,1.131)],u=>.023*pow(sin(PI*u),.79),9,6)
    spiral(skull,V(.201*s,1.982,1.308),s,.091)
    const band=u=>face(.626,s*PI*u,.011)
    wire(skull,cloth,points(15,band),.021,18,6)
    edging(skull,u=>face(.631,s*PI*u,.029),16,.006)
    const bit=face(.64,s*1.61,.046)
    edging(skull,u=>V(bit.x,bit.y+.059*cos(tau*u),bit.z+.059*sin(tau*u)),14,.011)
    const reins=(p,u)=>[skull,trunk,step(u,.14,.96)]
    wire(reins,cloth,[bit,V(.277*s,1.644,1.269),V(.37*s,1.537,.924),V(.332*s,1.521,.649),V(.142*s,1.542,.362)],.012,19,6)
  }
  edging(skull,u=>face(.159+.502*u,0,.036),19,.012)
  jewel(skull,gilt,face(.304,0,.038),.052,.059,.049)
  jewel(skull,light,face(.304,0,.074),.031,.036,.029)

  // Mane of swept fins, with a high shoulder and forked trailing rays.
  flow=p=>step(.711+.313*(p.y-1.66)-p.z,.061,.614)
  const maneRoot=t=>column(.953-.579*t,PI,-.051)
  const maneBind=(p,t)=>neckBones(maneRoot(t))
  function feather(t,v){
    const anchor=maneRoot(t),u=v*(1+.083*cos(10*tau*t))
    return V(.076*sin(t*8.4+u*2.17)*u,
      anchor.y+(.463-.579*t)*u+.113*sin(u*PI),
      anchor.z-u*(.549+.158*sin(t*PI)-.321*t*t)+.047*sin(2*PI*u))
  }
  grid(80,8,maneBind,veil,feather)
  for(let i=0;i<=10;i++){
    const t=i/10
    const bind=()=>maneBind(null,t)
    wire(bind,gilt,points(11,u=>feather(t,u)),u=>.011*(1.316-u),13,5)
    if(i<7)jewel(bind,light,feather(t,.979),.012)
  }
  for(const s of [-1,1]){
    // Fine double comb to keep the crest readable from behind.
    function pennant(t,u){
      const p=feather(t,u)
      p.x+=s*(.053+.13*u)*sin(t*PI)
      p.y-=u*.173
      p.z+=u*.063
      return p
    }
    grid(33,5,maneBind,veil,pennant)
    wire(maneBind,gilt,points(32,t=>pennant(t,1)),.007,38,5)
  }

  flow=null

  // Only the forelegs touch the court. Bind position is also the IK
  // reference length and the contact shadow uses the pastern itself.
  for(const s of [-1,1]){
    const side=s<0?'FL':'FR',x=s*.223
    const upper=joint('upper'+side,x,1.118,.769)
    const lower=joint('lower'+side,x,.585,.713)
    const hoof=joint('pastern'+side,x,.164,.699)
    legs.push({upper,lower,hoof,s})
    const legRows=[
      [1.276,.773,.11,.131],[1.117,.775,.156,.194],[.951,.775,.137,.174],
      [.822,.766,.108,.137],[.692,.74,.071,.094],[.591,.711,.072,.086],
      [.536,.697,.06,.067],[.397,.69,.046,.053],[.25,.694,.052,.059],
      [.187,.695,.071,.074],[.132,.719,.069,.071],[.097,.746,.054,.061]
    ]
    function leg(u,v,r=0){
      const [y,z,w,h]=station(legRows,u*11)
      return V(x+(w+r)*sin(tau*v),y,z+(h+r)*cos(tau*v))
    }
    const bind=p=>p.y>1.006?[upper,trunk,step(p.y,1.009,1.204)]:
      p.y>.314?[lower,upper,step(p.y,.493,.681)]:[hoof,lower,step(p.y,.126,.234)]
    grid(23,13,bind,sea,(u,v)=>leg(u,v),true)
    const guard=(u,v)=>leg(.491+.265*u+.019*cos(tau*v),v,.008)
    grid(9,15,bind,silver,guard,true)
    for(const i of [0,1])edging(bind,v=>guard(i,v),14,.009)
    grid(8,16,hoof,horn,(u,v)=>{
      const r=.067+.033*step(u,0,.89)-.08*step(u,.92,1)
      return V(x+r*sin(v*tau),.131-.131*u,.736+.038*u+1.26*r*cos(v*tau))
    },true)
    edging(hoof,v=>V(x+.097*sin(tau*v),.026,.768+.123*cos(tau*v)),16,.012)
    // Narrow streamers at the pastern sweep back as the foot rises.
    for(let k=0;k<3;k++)grid(9,4,lower,veil,(u,v)=>{
      const w=.043*sin(PI*u)
      return V(x+s*(.041+u*.062),.261+.071*k+.089*u*sin(3*u)+w*(v*2-1),.686-u*(.237+k*.028))
    },false,.6)
  }

  // Straight bind-space tail follows the pearls of the spiral. The
  // much longer outside curve carries a veil like a lionfish's sail.
  function along(p){
    const t=clamp((-p.z-.638)/.144,0,30),i=min(29,floor(t))
    return [tail[i],tail[i+1],t-i]
  }
  function scale(u,v,pad=0){
    const size=.016*(1-step(u,.893,1))+.304*pow(1-u,1.87)+.048*sin(PI*u)
    const r=size*(1+.065*sin(22*tau*u))+pad
    return V(r*sin(tau*v),1.12+r*cos(tau*v)*(1+.301*u),-.638-4.32*u)
  }
  grid(109,16,along,coil,(u,v)=>scale(u,v),true)
  for(let i=1;i<21;i++){
    const t=(i+.24)/22
    const r=.011*(1-t*.836)
    edging(along,u=>scale(t-.009*cos(tau*u),u,.002),16,r)
    const p=scale(t,.5)
    jewel(along,light,p,r*1.77,r*2.1,r*2.46,4,6,t)
    if(i<8){
      for(const s of [-1,1]){
        const plate=(u,v)=>scale(t+(.053*u-.025)+.016*cos(PI*v),s*v*.298,(.032-.012*u)*(1-.056*i))
        grid(6,9,along,silver,plate,false,1)
        edging(along,v=>plate(.966,v),9,.008)
        edging(along,u=>plate(u,1),6,.009)
      }
      const pearl=scale(t+.021,0,.037)
      jewel(along,gilt,pearl,.043,.027,.066,5,8)
      jewel(along,light,pearl.add(V(0,.019,0)),.019,.018,.029,5,8,t)
    }
  }
  function flag(u,v){
    const t=.418+.562*u
    const q=scale(t,.5)
    const h=.43*pow(max(0,sin(u*PI)),.74)*(1-.636*u)*v
    q.y-=h*(.937+.076*cos(tau*14*u));q.x+=.219*h*sin(13*u+1.7*v)
    q.z-=h*.629
    return q
  }
  grid(77,5,along,veil,flag,false,2)
  edging(along,u=>flag(u,1),73,.006)
  for(let i=1;i<14;i++)edging(along,v=>flag(i/14,v),7,.006)
  // Lateral fins at the base fan over the two hips, clear of the seat.
  flow=p=>-step(abs(p.x),.248,.612)
  for(const s of [-1,1]){
    function fin(u,v){
      const p=scale(.041+.207*u,.226*s)
      const h=pow(max(0,sin(PI*u)),.67)*v
      p.x+=s*h*(.38+.025*cos(7*tau*u));p.y+=h*(.178+.062*sin(PI*u))
      p.z-=.316*h
      return p
    }
    const attach=(p,u)=>along(scale(.041+.207*u,0))
    grid(33,7,attach,veil,fin,false,1.2)
    for(let i=1;i<7;i++)edging(()=>attach(null,i/7),v=>fin(i/7,v),7,.008)
  }

  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geometry.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  geometry.setAttribute('dye',new T.Float32BufferAttribute(dye,4))
  geometry.setAttribute('flex',new T.Float32BufferAttribute(flex,1))
  geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(skin,4))
  geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
  geometry.setIndex(index)
  return {geometry,bones,trunk,neck,skull,tail,legs}
}
