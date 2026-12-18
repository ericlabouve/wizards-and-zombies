import * as T from 'three'

const {PI,abs,sin,cos,pow,min,max,sqrt,floor}=Math,tau=PI*2
const {clamp,smoothstep,lerp}=T.MathUtils
const V=(x,y,z)=>new T.Vector3(x,y,z)
const hull=1,wing=2,fluke=3,skin=4,bone=5,amber=6,obsidian=7,tubercle=8,pearl=9,eyelid=10

function sequence(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
}

// Loft a series of transverse stations using cubic tangents in world metres.
// The hump, narrow peduncle and flattened, upturned snout are all one surface.
// z, beam radius, crown, keel, height of the lip line
const stations=[
  [-10.31,.06,.19,.08,.13],[-10.1,.71,.35,-.13,.12],[-9.55,.73,.47,-.31,.09],
  [-8.64,.58,.64,-.54,.06],[-7.15,.684,.88,-.86,.05],
  [-5.23,1.04,1.36,-1.24,.04],[-4.25,1.28,1.76,-1.44,.04],
  [-3.7,1.42,1.84,-1.54,.03],[-2.3,1.77,1.99,-1.82,.02],
  [.47,2.28,2.38,-2.42,-.03],[2.6,2.51,2.505,-2.69,-.15],
  [4.2,2.55,2.40,-2.66,-.235],[5.22,2.517,2.24,-2.58,-.32],
  [6.13,2.44,2.087,-2.48,-.44],[6.88,2.365,1.79,-2.39,-.50],
  [7.92,2.256,1.42,-2.23,-.56],[9.55,2.052,1.02,-1.93,-.53],
  [11.1,1.735,.852,-1.54,-.34],[12.17,1.26,.708,-1.07,-.076],
  [12.72,.79,.568,-.665,.096],[12.9,.49,.508,-.49,.144],[13.01,0,.461,-.412,.152]
]
function section(rows,x){
  let j=0
  while(j<rows.length-2&&x>rows[j+1][0])j++
  const a=rows[max(0,j-1)],b=rows[j],c=rows[j+1],d=rows[min(rows.length-1,j+2)]
  const n=c[0]-b[0],t=clamp((x-b[0])/n,0,1),k=1-t
  const out=[]
  for(let i=1;i<b.length;i++)out.push(
    lerp(b[i],c[i],t*t*(3-2*t))+k*t*n*(k*(c[i]-a[i])/(c[0]-a[0])-t*(d[i]-b[i])/(d[0]-b[0])))
  return out
}

function surface(z,a,s,dimensions=section(stations,z)){
  const [w,hi,lo,line]=dimensions
  const jaw=smoothstep(z,5.25,5.99)*(1-smoothstep(z,12.77,13.01))
  const r=cos(a),h=sin(a)
  const brow=pow(max(0,r),3)*smoothstep(z,5.4,8.2)
  const y=line+(r>0?hi-line:line-lo)*r*(1+.33*jaw*h*h*(r>0?1:.44))
  // Rounded under-lip, recess at the commissure and a shallow medial ridge.
  const x=w*h+jaw*(-.094*Math.exp(-900*r*r)+.059*Math.exp(-76*(r+.13)**2)-.052*max(r,0)*h)
  return V(s*max(0,x),y+.062*brow*Math.exp(-16*x*x),z-.372*smoothstep(z,11.41,13.01)*r*r)
}

// One indexed surface and one draw, including the lids, baleen lips and
// barnacles. Every transverse strip rides two adjacent vertebrae.
function loft(lite){
  const pos=[],norm=[],uv=[],rgb=[],features=[],joints=[],weight=[],index=[]
  const tint=new T.Color(),bones=[]
  function joint(parent,x,y,z){
    const b=new T.Bone()
    b.position.set(x,y,z);b.slot=bones.length;bones.push(b)
    if(parent)parent.add(b)
    return b
  }
  const head=joint(null,0,0,0),spine=[],pectoral=[[],[]]
  for(let i=0;i<=18;i++)spine.push(joint(i?spine[i-1]:head,0,0,i?-.8:4.4))
  for(let i=0;i<2;i++)for(let j=0;j<=9;j++){
    const chain=pectoral[i],s=i?1:-1
    chain.push(joint(j?chain[j-1]:head,s*(j?.74:2.05),j?-.21:-.71,j?-.55:3.59))
  }
  function grid(n,m,kind,color,point,reverse=false,loop=false,chain=null){
    const start=pos.length/3,row=m+1
    tint.setHex(color)
    const u=V(),v=V(),p=V()
    for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
      const [pt,x,y,fade=1]=point(i/n,j/m)
      pos.push(pt.x,pt.y,pt.z);uv.push(x,y)
      rgb.push(tint.r*fade,tint.g*fade,tint.b*fade);features.push(kind)
      if(chain){
        const f=clamp((abs(pt.x)-2.05)/.74,0,9),k=min(8,floor(f))
        joints.push(chain[k].slot,chain[k+1].slot,0,0);weight.push(1-f+k,f-k,0,0)
      }else if(pt.z<4.4){
        const f=min(18,(4.4-pt.z)/.8),k=min(17,floor(f))
        joints.push(spine[k].slot,spine[k+1].slot,0,0);weight.push(1-f+k,f-k,0,0)
      }else{
        joints.push(head.slot,0,0,0);weight.push(1,0,0,0)
      }
    }
    for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
      const a=start+i*row+j,b=a+row,c=a+1,d=b+1
      if(i<n&&j<m){
        if(reverse)index.push(a,c,b,b,c,d)
        else index.push(a,b,c,b,d,c)
      }
      u.fromArray(pos,3*(i===n?a:b)).sub(p.fromArray(pos,3*(i===0?a:a-row)))
      v.fromArray(pos,3*(j===m?loop?a-m+1:a:c)).sub(p.fromArray(pos,3*(j===0?loop?a+m-1:a:a-1)))
      u.cross(v).normalize()
      if(reverse)u.negate()
      if(kind===hull&&(j===0||j===m))u.setX(0).normalize()
      if(kind===fluke&&i===0)u.setX(0).normalize()
      norm.push(u.x,u.y,u.z)
    }
  }
  // Sweep an elliptical section in a local tangent frame. Used for the
  // soft raised eyelids and calcified growths on the jaw.
  function lathe(kind,color,centre,out,right,up,profile,m=lite?9:16,flutes=0){
    grid(profile.length-1,m,kind,color,(t,u)=>{
      const [z,w,h,shade=1]=profile[Math.round(t*(profile.length-1))]
      const a=tau*u,b=1+(flutes?(kind===tubercle?.041:.097)*cos(a*flutes):0)
      const face=kind===eyelid||kind===amber
      const x=w*b*cos(a),y=h*b*sin(a)*(face?1-.236*cos(a)**2:1)
      const depth=face?z-.109*x*x-.172*y*y:z
      const p=centre.clone().addScaledVector(out,depth)
        .addScaledVector(right,x).addScaledVector(up,y)
      return [p,x,y,shade]
    },right.clone().cross(up).dot(out)>0,true)
  }
  function thread(kind,color,marks,radius,n=12,m=lite?5:7){
    const line=new T.CatmullRomCurve3(marks),frames=line.computeFrenetFrames(n,false)
    let center
    grid(n,m,kind,color,(t,u)=>{
      const j=Math.round(t*n),r=typeof radius==='function'?radius(t):radius
      if(u===0)center=line.getPointAt(t)
      const p=center.clone().addScaledVector(frames.normals[j],r*cos(tau*u)).addScaledVector(frames.binormals[j],r*sin(tau*u))
      return [p,t,u]
    },true,true)
  }
  function finish(material){
    const g=new T.BufferGeometry()
    for(const [name,size,list] of [['position',3,pos],['normal',3,norm],['color',3,rgb],
      ['uv',2,uv],['feature',1,features],['skinWeight',4,weight]])g.setAttribute(name,new T.Float32BufferAttribute(list,size))
    g.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4));g.setIndex(index)
    const root=new T.SkinnedMesh(g,material)
    root.name='Nacre'
    root.add(head);root.bind(new T.Skeleton(bones))
    root.boundingSphere=new T.Sphere(V(0,0,0),15.5)
    g.addEventListener('dispose',()=>root.skeleton.dispose())
    return root
  }
  return {grid,lathe,thread,finish,head,spine,pectoral}
}

// z of centre, chord half-width, section depth, drop across span and camber.
// The flippers sweep aft, with a scalloped leading edge and pale underside.
const paddle=[
  [0,3.51,.54,.25,-.68,0],[.074,3.49,.807,.361,-.83,.12],
  [.188,3.17,.91,.363,-1.04,.181],[.359,2.47,1.148,.296,-1.316,.27],
  [.54,1.46,1.28,.218,-1.51,.342],[.73,.19,1.079,.145,-1.879,.393],
  [.918,-1.206,.68,.092,-2.45,.328],[.982,-1.848,.34,.062,-2.54,.21],
  [1,-2.32,.017,.003,-2.514,.01]
]
const fan=[
  [0,-10.54,.961,.243,.11,.073],[.082,-10.84,1.436,.327,.079,.13],
  [.24,-10.815,1.625,.358,.027,.19],[.442,-10.953,1.42,.29,.059,.21],
  [.581,-11.16,1.212,.226,.194,.22],[.76,-11.579,1.042,.154,.33,.186],
  [.89,-12.018,.801,.105,.518,.149],[.975,-12.621,.347,.063,.596,.085],
  [1,-12.982,.009,.002,.697,.002]
]

function outline(shop,lite){
  const {grid}=shop
  for(const s of [-1,1]){
    let dims
    grid(lite?82:132,lite?36:59,hull,0xffffff,(t,u)=>{
      // Denser sampling near the snout, the jaw crease and the eye.
      const z=lerp(-10.31,13.01,t*(1.879-.879*t)),a=PI*u
      if(u===0)dims=section(stations,z)
      return [surface(z,a,s,dims),z,a]
    },s<0)
    for(const tail of [false,true]){
      grid(tail?(lite?36:60):(lite?46:78),lite?12:20,tail?fluke:wing,0xffffff,(t,u)=>{
        if(u===0)dims=section(tail?fan:paddle,t)
        const [centre,w,h,down,camber]=dims
        const a=u*tau,edge=cos(a),envelope=sin(PI*t)
        const relief=tail?-.063*pow(.5+.5*cos(113*t),3)*min(edge,0):
          .21*pow(.5+.5*cos(59*t),2)*max(edge,0)-.054*cos(102*t)*min(edge,0)
        const x=tail?5.82*t:2.05+6.53*t
        const z=centre+w*edge+envelope*relief
        const y=down+h*sin(a)+camber*(edge+.43*sin(a)**2)
        return [V(s*x,y,z),t,u]
      },s<0,true,tail?null:shop.pectoral[s>0?1:0])
    }
  }
  // Set the little recurved dorsal on the high point of the back.
  const ridge=[[0,-4.28,1.24,.44,1.428],[.27,-4.42,.81,.288,1.76],
    [.61,-4.71,.466,.193,2.083],[.84,-5.035,.26,.088,2.316],[1,-5.436,.012,.006,2.444]]
  let profile
  grid(lite?10:16,lite?12:20,skin,0x204c79,(t,u)=>{
    if(u===0)profile=section(ridge,t)
    const [z,w,r,y]=profile
    return [V(r*cos(tau*u),y,z+w*sin(tau*u)),t,u,.56+.44*t]
  },false,true)
}

function portrait(shop,lite){
  const {thread,lathe}=shop
  const m=lite?30:48
  for(const s of [-1,1]){
    const out=V(s,0,.045).normalize(),up=V(0,1,.077).normalize(),right=V(-s*.045,-.077,1).normalize()
    const origin=V(s*2.521,-.216,5.04)
    // Soft tissue folds over the sclera. The visible cornea is a convex
    // asphere, so the crescent reflection rolls as the camera approaches.
    lathe(eyelid,0x24547a,origin,out,right,up,[
      [-.011,.973,.572,.94],[.016,.816,.452,1.1],[.056,.731,.393,1.21],
      [.049,.672,.364,.77],[.063,.637,.327,.99],[.07,.583,.299,1.23],
      [.059,.537,.279,.74],[.079,.494,.251,.76],[.107,.467,.232,1.07],
      [.137,.416,.197,1.14],[.151,.377,.173,.85],[.113,.319,.147,.39],
      [.067,.266,.106,.15]
    ],m)
    lathe(amber,0xffffff,origin,out,right,up,[
      [.082,.394,.197],[.116,.338,.168],[.155,.261,.139],[.176,.17,.099],
      [.186,.084,.051],[.192,.001,.0008]
    ],m)

    // Pair of slightly divergent blowholes on a low breathing mound.
    const p=V(s*.192,2.092,6.146)
    const a=V(s*.063,1,.23).normalize(),b=V(s*.942,-.12,.315).normalize(),c=b.clone().cross(a).normalize()
    lathe(skin,0x225680,p,a,b,c,[
      [-.106,.36,.697],[.021,.269,.558],[.084,.184,.458],
      [.067,.118,.371,.66],[.018,.086,.335,.18]
    ],m/2)
    lathe(obsidian,0x061228,p,a,b,c,[[.043,.135,.4],[.035,.068,.247],[.026,.003,.002]],m/2)

  }
  // A single continuous seam around the nose, tapering under each cheek.
  for(let j=-1;j<=1;j++){
    const path=[]
    for(let i=-42;i<=42;i++){
      const t=1-abs(i)/42,z=5.432+(13.01-5.432)*sin(t*PI/2),s=i>0?1:-1
      const p=surface(z,PI/2,s)
      const start=smoothstep(t,0,.162)
      p.x+=s*((j?.029:.018)*sin(PI*t)-.098*(1-start))
      p.z+=.013*t**10
      p.y+=j*(j>0?.082:.10)*(.29+.59*start+.12*sin(PI*t))
      path.push(p)
    }
    const color=j<0?0xc7d8dc:j>0?0x315b83:0x0c1a38
    thread(j?skin:obsidian,color,path,t=>.005+(j?.078:.057)*smoothstep(min(t,1-t),0,.052),lite?72:116,lite?6:10)
  }
}

function accretions(shop,lite){
  const {lathe,thread}=shop,rand=sequence(713)
  // Interpolate a local frame on the jaw for sensory knobs and colonies
  // of little ivory, fluted barnacles with dark central apertures.
  function decor(z,a,s,r,colony,bristle){
    const p=surface(z,a,s),fwd=surface(z+.024,a,s).sub(surface(z-.024,a,s)).normalize()
    const side=a===0?V(s,0,0):surface(z,a+.008,s).sub(surface(z,a-.008,s)).normalize()
    const out=fwd.clone().cross(side).normalize().multiplyScalar(s)
    const right=out.clone().cross(fwd).normalize()
    lathe(tubercle,a>PI/2?0xbfc9bf:0x346e91,p,out,right,fwd,[
      [-r*.36,r*1.69,r*1.7,.76],[r*.088,r*1.288,r*1.33,.84],
      [r*.38,r*.937,r*1.01,.98],[r*.631,r*.651,r*.787,1.14],
      [r*.728,r*.378,r*.48,1.3],[r*.686,.001,.001,.413]
    ],lite?8:12,4)
    if(bristle){
      const start=p.clone().addScaledVector(out,.79*r)
      thread(pearl,0x9edfeb,[start,start.clone().addScaledVector(out,.84*r).addScaledVector(fwd,-.31*r),
        start.clone().addScaledVector(out,1.21*r).addScaledVector(fwd,-1.71*r)],t=>.001+.008*(1-t),4,4)
    }
    if(!colony)return
    const n=lite?2:5
    for(let j=0;j<n;j++){
      const angle=tau*j/n,w=r*(j===0?.478:.178+rand()*.132)
      const centre=p.clone().addScaledVector(out,r*(j===0?.795:.566))
        .addScaledVector(fwd,j?.678*r*cos(angle):0).addScaledVector(right,j?.678*r*sin(angle):0)
      const m=j?7:lite?9:16
      lathe(bone,j%3?0xf1e2b3:0xd3c2b1,centre,out,right,fwd,[
        [-.34*w,1.23*w,1.23*w,.42],[.538*w,w,w,.8],[.938*w,.784*w,.784*w,1.07],
        [1.017*w,.554*w,.554*w,1.14],[.776*w,.407*w,.407*w,.27],[.763*w,.001,.001,.034]
      ],m,m/2|0)
    }
  }
  for(const s of [-1,1]){
    for(let j=0;j<12;j++){
      const z=6.99+.5*j+.153*rand()
      decor(z,1.145+.121*rand(),s,.087+.095*rand(),j===10||j===6,true)
      if(!lite||j%2===0)decor(z-.151,1.815+.112*rand(),s,.09+.106*rand(),j===2||j===7||j===9||j===11,j%3===0)
    }
    for(let j=0;j<7;j++)decor(8.22+.662*j,.576+.139*rand(),s,.081+.046*rand(),j===5,j%2===0)
    for(let j=0;j<4;j++)decor(12.48+.098*j,2.083+.212*j,s,.152-.019*j,j%2===0,false)
  }
  for(let j=0;j<9;j++)decor(7.49+.594*j,0,1,.096+.052*rand(),false,true)
}

// A mirrored hand-drawn star chart in skin coordinates. Red is orichalcum,
// green is luminous plankton, blue is the broken pigment of old rake marks.
// The chart stays attached to the rib cage as the vertebrae flex.
function illuminated(lite){
  const canvas=document.createElement('canvas')
  canvas.width=lite?1024:2048;canvas.height=lite?384:768
  const c=canvas.getContext('2d'),random=sequence(144)
  c.fillStyle='#000';c.fillRect(0,0,canvas.width,canvas.height)
  c.scale(canvas.width/24,canvas.height/9);c.translate(10.8,0)
  c.globalCompositeOperation='lighter'
  c.lineCap=c.lineJoin='round'
  const gilt='#f00',aqua='#0f0'
  function paint(color,size){
    if(size){c.strokeStyle=color;c.lineWidth=size;c.stroke()}
    else{c.fillStyle=color;c.fill()}
  }
  function arc(x,y,r,color,width,start=0,end=tau){
    c.beginPath();c.arc(x,y,r,start,end);paint(color,width)
  }
  function path(points,color,size){
    c.beginPath();c.moveTo(...points[0])
    for(let i=1;i<points.length;i++)c.lineTo(...points[i])
    paint(color,size)
  }
  function star(x,y,r,ice=false){
    c.save();c.translate(x,y)
    const tint=ice?aqua:gilt
    for(let i=0;i<4;i++){
      path([[-r*.29,0],[0,-r*(i%2?.84:1.31)],[r*.29,0],[0,r*.37]],tint)
      c.rotate(PI/2)
    }
    arc(0,0,.31*r,aqua)
    c.restore()
  }
  // Plate of a lunar astrolabe just behind the temple.
  c.save();c.translate(.72,2.82);c.scale(1,1.084)
  for(const [r,w] of [[.354,.018],[.473,.027],[.531,.011],[.906,.029],[1.04,.011]])arc(0,0,r,gilt,w)
  for(let j=0;j<32;j++){
    c.rotate(tau/32)
    path([[.917,0],[j%4===0?1.128:.99,0]],gilt,.013)
    if(j%4===0){
      arc(.714,0,.156,gilt,.018)
      arc(.714,0,.064,aqua)
      star(1.097,0,.082)
    }else if(j%2===0)arc(.709,0,.043,gilt)
    else arc(.705,0,.012,aqua)
  }
  star(0,0,.38);c.rotate(.25*PI);star(0,0,.169,true)
  for(let j=0;j<4;j++){
    c.rotate(.5*PI)
    arc(0,0,1.176,gilt,.017,.154,PI/2-.154)
    arc(0,0,1.216,aqua,.009,.38,PI/2-.38)
  }
  c.restore()
  // Fine threads follow the currents back toward the peduncle.
  for(let i=0;i<5;i++){
    c.beginPath();c.moveTo(-.24,2.16+.274*i)
    c.bezierCurveTo(-2.61,3.93+.22*i,-4.11,5.27-.28*i,-8.97,2.19+.25*i)
    if(i===2)c.setLineDash([.008,.071])
    paint(i===2?aqua:gilt,i===2?.031:i%2?.009:.022)
    c.setLineDash([])
  }
  const stars=[[-8.1,2.93,.103],[-7.06,3.62,.063],[-6.22,2.94,.135],
    [-4.72,3.01,.078],[-4.23,2.15,.177],[-3.63,2.48,.096],[-2.47,1.32,.19],[-1.27,1.69,.092],
    [-.166,2.11,.065],[.16,1.28,.059],[1.86,.73,.132],[2.11,1.31,.075],[3.55,1.758,.177],
    [4.51,1.39,.072],[5.31,2.042,.112],[6.96,1.68,.071],[7.57,2.35,.131],[9.31,2.41,.1],
    [9.84,1.98,.067],[11.45,2.81,.121]]
  path(stars.map(([x,y])=>[x,y]),gilt,.017)
  for(const [x,y,r] of stars){
    star(x,y,r,r<.087)
    if(r>.123)arc(x,y,r*1.58,gilt,.012)
  }
  for(let j=0;j<3;j++){
    c.beginPath();c.moveTo(1.82,2.65+j*.236)
    c.bezierCurveTo(3.36,2.13+j*.11,4.51,3.31+j*.297,5.47,3.56+j*.07)
    c.bezierCurveTo(6.71,3.88-j*.18,8.84,2.93-j*.119,10.56,3.05-j*.053)
    if(j===1)c.setLineDash([.017,.088])
    paint(j===1?aqua:gilt,j===1?.041:.019)
    c.setLineDash([])
  }
  for(let i=0;i<700;i++){
    const x=-8.45+20.73*random(),y=.133+4.016*random()
    if((x-.72)**2+(y-2.82)**2<1.77)continue
    const r=.007+.033*random()**4
    if(i%27===0)star(x,y,r+.047,true)
    else arc(x,y,r,i%5?aqua:gilt)
  }
  for(let i=0;i<270;i++){
    const x=-8+20.6*random(),y=8.9*random()
    c.save();c.translate(x,y);c.rotate((random()-.5)*1.4)
    const n=1+floor(4*random()**4),r=.066+random()**6*.907
    for(let j=0;j<n;j++){
      c.beginPath();c.moveTo(0,.091*j)
      c.quadraticCurveTo(r*.456,.114*j+.082*random(),r*(.88+.17*random()),.1*j+.041)
      paint('#00004b',.008+.019*random())
    }
    c.restore()
  }
  const chart=new T.CanvasTexture(canvas)
  chart.flipY=false;chart.anisotropy=4
  return chart
}

// Three scales of seamless skin detail packed into one small repeating tile.
function patina(){
  const n=256,noise=new Float32Array(n*n),data=new Uint8Array(4*n*n),rand=sequence(1110)
  for(let size=4,weight=.53;size<=n;size*=2,weight*=.62){
    const cells=Float32Array.from({length:size*size},()=>rand()-.5)
    for(let j=0;j<n;j++){
      const y=j*size/n,row=floor(y)*size,next=(row+size)%(size*size),ty=smoothstep(y-floor(y),0,1)
      for(let i=0;i<n;i++){
        const x=i*size/n,a=floor(x),b=(a+1)%size,tx=smoothstep(x-a,0,1),k=i+j*n
        noise[k]+=weight*lerp(lerp(cells[row+a],cells[row+b],tx),lerp(cells[next+a],cells[next+b],tx),ty)
        const value=clamp(255*(noise[k]+.5),0,255)
        if(size===8)data[4*k+1]=value
        if(size===n){
          data[4*k]=value;data[4*k+2]=rand()*256;data[4*k+3]=rand()*256
        }
      }
    }
  }
  const tex=new T.DataTexture(data,n,n)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter
  tex.generateMipmaps=tex.needsUpdate=true
  return tex
}

// A grazing, cool sky reflection over dark mottled skin. The pale ventral
// pleats are evaluated in hull coordinates so they fan out below the jaw,
// close together under the ribs and gradually disappear toward the tail.
const pigment=`
  vec3 viewDir=normalize(vViewPosition);
  vec3 wet=vec3(0.);
  vec3 base=diffuseColor.rgb;
  float z=rest.z;
  float glow=.58+.42*sin(cycle.x*1.21+z*1.36);
  vec2 p=vec2(z,rest.y+.372*rest.x);
  float angle=uvSkin.y;
  if(piece==10.)angle=1.571-asin(clamp((rest.y+.32+.1*(z-5.22))*.395,-.96,.96));
  if(piece==1.||piece==10.)p=vec2(z,angle*2.61);
  if(piece==2.||piece==3.)p=rest.xz;
  vec4 clouds=texture2D(pores,p*.193);
  vec4 fleck=texture2D(pores,p*vec2(.683,.97)+.108*clouds.gr);
  vec4 grain=texture2D(pores,p*vec2(1.93,2.975));
  float spots=clouds.r*.3+fleck.r*.46+grain.r*.24;
  float salt=smoothstep(.594,.729,spots+.033*grain.b);
  float ash=.52*fleck.g+.29*clouds.g+.19*grain.r;
  float sheen=.45;
  float relief=.002*(grain.g+grain.r+fleck.r)+.00026*grain.a;
  if(piece<=3.||piece==10.){
    vec3 deep=mix(vec3(.009,.023,.092),vec3(.025,.118,.298),smoothstep(.34,.665,ash));
    deep+=vec3(.067,.152,.195)*salt;
    deep*=.79+.441*fleck.r;
    vec3 pale=mix(vec3(.391,.493,.536),vec3(.957,.885,.678),smoothstep(.274,.682,spots));
    vec3 enamel=vec3(.0);
    float ivory=0.;
    if(piece==1.||piece==10.){
      float a=angle;
      vec3 art=texture2D(atlas,vec2((z+10.8)/24.,a/PI)).rgb;
      float throat=smoothstep(-2.29,4.63,z);
      float side=smoothstep(-6.4,1.55,z);
      float mouth=smoothstep(4.38,6.01,z);
      float line=1.987+.32*(1.-side)+.112*sin(z*1.318)-.183*throat;
      float spray=.469*(spots-.51)+.105*(clouds.g-.5)+.037*(grain.b-.5);
      float edge=mix(line+spray,1.596+.023*spray,mouth)-.138*exp(-1.23*abs(z-4.95));
      ivory=smoothstep(edge-.046,edge+.056,a);
      deep*=.721+.35*smoothstep(.03,1.51,a);
      deep+=vec3(.007,.08,.156)*exp(-6.7*abs(a-edge))*(1.-mouth);
      float fan=(PI-a)*mix(1.,.875,smoothstep(2.,10.,z));
      float q=fan*86.+1.837*sin(fan*2.47+.536*z)+.31*(fleck.g-.5);
      float visible=smoothstep(-1.46,3.79,z)*smoothstep(1.63,1.89,a)*(1.-smoothstep(12.47,13.01,z));
      float s=visible*(1.-smoothstep(.71,3.5,fwidth(q)));
      float groove=pow(max(0.,cos(q)),4.);
      pale*=1.+s*(.113*sin(q)-.49*groove-.116*cos(q*.64)*groove);
      relief+=.011*s*(-groove+.82*sin(q));
      // The lip line is a deep blue seam, with a weathered ivory rim.
      float slit=abs(a-1.571);
      pale=mix(pale,vec3(.296,.398,.41),mouth*exp(-19.*slit));
      deep*=1.-.68*mouth*exp(-31.*slit);
      float part=smoothstep(5.47,5.89,z)*exp(-47.*slit);
      pale=mix(pale,vec3(.043,.052,.098),part);
      deep=mix(deep,vec3(.009,.018,.042),part);
      deep+=vec3(.173,.228,.314)*art.b;
      float crease=(a-1.42+.046*sin(z*2.155)+.101*(z-4.1));
      float fold=smoothstep(2.816,3.727,z)*(1.-smoothstep(4.65,5.98,z))*exp(-14.8*abs(crease));
      relief+=.0048*fold*sin(128.*crease);
      deep*=1.-.28*fold*max(0.,cos(128.*crease));
      enamel=art;
    }else{
      float t=uvSkin.x;
      float a=uvSkin.y*6.283185;
      float under=1.-smoothstep(-.12,.128,sin(a));
      float r=cos(a);
      float breakup=.681*(spots-.52)+.086*(grain.a-.5);
      float lead=smoothstep(.833,.957,r+breakup);
      float trail=1.-smoothstep(-.984,-.84,r-breakup);
      float center=smoothstep(.517,.643,t+.072*sin(7.*t)+breakup);
      float track=.392+.28*sin(6.81*t);
      float stripe=abs(r-track);
      // Each fluke has a dark, irregular border on the underside.
      float edge=.73+.155*sin(5.81*t);
      float white=1.-smoothstep(edge-.161,edge+.141,abs(r+.176)+breakup+.146*sin(9.716*t));
      if(piece==2.)ivory=max(under*(1.-.81*lead),max(lead*(1.-under),.794*center+.156*trail));
      else ivory=max(white*under,lead*.581+.271*trail);
      ivory*=smoothstep(.036,.222,t);
      deep+=vec3(.01,.063,.106)*sin(4.31*t);
      float mask=smoothstep(.09,.21,t)*(1.-smoothstep(.817,.963,t));
      float line=(1.-smoothstep(.013,.037,stripe))*mask;
      float filament=abs(r-track+.094+.082*cos(15.86*t));
      enamel.r=line+mask*.67*(1.-smoothstep(.004,.021,filament));
      float beat=41.048*t+1.41*sin(12.76*t);
      enamel.g=exp(-12.*stripe)*pow(max(.0,cos(beat)),5.)*mask;
      // The paired eclipse marks come into view as she lifts her tail.
      if(piece==3.){
        vec2 dial=vec2(4.23*(t-.438),r+.172);
        float radius=length(dial);
        float orbit=abs(radius-.335);
        float rays=abs(cos(8.*atan(dial.y,dial.x)));
        float ticks=pow(rays,8.)*exp(-25.*abs(radius-.419));
        float disk=1.-smoothstep(.191,.212,radius);
        ivory*=1.-.894*disk;
        enamel.r+=1.-smoothstep(.007,.027,orbit);
        enamel.r+=.94*(1.-smoothstep(.003,.026,abs(radius-.197)));
        enamel.g+=ticks+.48*exp(-26.*orbit);
      }
      enamel.g+=.379*salt*exp(-2.31*stripe);
      wet+=vec3(.031,.076,.101)*under*ivory;
    }
    base=mix(deep,pale,ivory);
    wet+=ivory*vec3(.037,.057,.067);
    base*=.904+.162*grain.r+.087*grain.a;
    base=mix(base,vec3(.91,.469,.12),min(1.,enamel.r));
    wet+=enamel.r*vec3(1.09,.526,.144)*(.47+.51*glow);
    wet+=enamel.g*vec3(.358,1.416,1.826)*(.69+1.29*glow);
    sheen=.56-.25*ivory;
    if(piece==10.){
      float r=length(uvSkin*vec2(1.,2.12));
      float arc=atan(uvSkin.y*2.12,uvSkin.x);
      float ring=1.-smoothstep(.43,.707,r);
      base=mix(base,diffuseColor.rgb*(.713+.49*clouds.r+.291*grain.a),ring);
      base+=vec3(.032,.067,.102)*salt*ring;
      float ridge=exp(-36.*abs(r-.571))*smoothstep(-.02,.124,uvSkin.y);
      float dotting=pow(max(0.,cos(21.*arc)),7.);
      wet+=vec3(.527,.271,.096)*dotting*ridge;
      sheen=mix(sheen,.3,ring);
    }
  }else if(piece==6.){
    // A dark limbal ring, full amber iris with radial fibres and a horizontal
    // pupil. Sharp reflected catchlights sit on the cornea above the iris.
    vec2 v=(uvSkin-vec2(.021+.026*sin(cycle.x*.86),.008+.011*cos(cycle.x*.71)))/.221;
    float r=length(v);
    float radial=atan(v.y,v.x);
    float strand=.41+.137*cos(radial*88.+r*1.68)+.131*sin(radial*97.-r*6.01)+.359*fleck.b;
    vec3 iris=mix(vec3(.234,.048,.009),vec3(1.35,.678,.094),strand);
    iris=mix(iris,vec3(.097,.53,.528),.83*smoothstep(.68,.912,r));
    float pupil=length(v*vec2(.854,1.178));
    float ring=smoothstep(.602,.647,pupil)*(1.-smoothstep(.841,.958,r));
    float glint=exp(-363.*dot(v-vec2(.23,.307),v-vec2(.23,.307)))
      +.593*exp(-682.*dot(v-vec2(-.292,.167),v-vec2(-.292,.167)));
    base=vec3(.002,.004,.012)+iris*ring*.284;
    wet+=vec3(.003,.008,.011)+ring*iris*max(.113,.343-.422*v.y)+vec3(4.,3.34,2.21)*glint;
    sheen=.784;relief=0.;
  }else{
    base*=.697+.46*spots+.153*grain.a;
    if(piece==5.)sheen=.187;
    if(piece==7.)sheen=.069;
    if(piece==8.){
      base+=vec3(.069,.103,.111)*smoothstep(.486,.653,spots);
      sheen=.372;
    }
    if(piece==9.)wet+=base*.543;
  }
  // Surface gradient in the deformed tangent plane keeps the fine ridges
  // stable on a flexing tail and avoids a tangent seam at the keel.
  vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
  vec3 a1=cross(dy,normal),a2=cross(normal,dx);
  float det=dot(dx,a1);
  vec3 grad=sign(det)*(dFdx(relief)*a1+dFdy(relief)*a2);
  normal=normalize((abs(det)+1.e-10)*normal-grad);
  vec3 ray=inverseTransformDirection(reflect(-viewDir,normal),viewMatrix);
  float fres=pow(1.-clamp(dot(normal,viewDir),0.,1.),2.82);
  float bank=exp(-23.*abs(ray.y-.112));
  vec3 sky=vec3(.163,.321,.568)*smoothstep(-.15,.819,ray.y);
  sky+=vec3(.524,.223,.116)*bank;
  sky+=vec3(1.6,.893,.403)*pow(max(.0,dot(ray,normalize(vec3(-.18,.241,-1.)))),88.);
  wet+=sky*sheen*(.115+1.22*fres)+vec3(.158,.387,.536)*fres*sheen;
  if(piece==6.)wet+=sky*.057;
  diffuseColor.rgb=base;
  totalEmissiveRadiance+=wet+base*.083;
  specularStrength*=sheen;
`

function pelage(lite,cycle){
  const mat=new T.MeshPhongMaterial({vertexColors:true,shininess:68,specular:0x72798c})
  mat.chart=illuminated(lite);mat.noise=patina()
  mat.onBeforeCompile=shader=>{
    shader.uniforms.cycle=cycle
    shader.uniforms.atlas={value:mat.chart}
    shader.uniforms.pores={value:mat.noise}
    const common='varying vec3 rest; varying vec2 uvSkin; flat varying float piece; uniform vec3 cycle;\n'
    shader.vertexShader=common+'attribute float feature;\n'+shader.vertexShader
      .replace('#include <beginnormal_vertex>',`
        #include <beginnormal_vertex>
        if(feature==3.)objectNormal.x-=objectNormal.y*position.x*cycle.z*2.;
      `)
      .replace('#include <begin_vertex>',`
        #include <begin_vertex>
        rest=position;uvSkin=uv;piece=feature;
        if(feature==3.)transformed.y+=position.x*position.x*cycle.z;
        if(feature==6.||feature==10.){
          float close=feature==6.?1.:1.-smoothstep(.393,.743,length(uvSkin*vec2(1.,1.96)));
          transformed.y=mix(position.y,-.216-.077*uvSkin.x,.994*cycle.y*close);
          transformed.x*=1.-(feature==6.?.046:.013)*cycle.y*close;
        }
      `)
    shader.fragmentShader=common+'uniform sampler2D atlas; uniform sampler2D pores;\n'+shader.fragmentShader
      .replace('#include <emissivemap_fragment>',pigment)
  }
  return mat
}

// A wave travels from the thorax toward the tail stock. Adjacent joints use
// differences of absolute pitch, so adding more vertebrae cannot amplify the
// stroke. The long flippers trail the roll and flex independently at the tips.
export function createWhale(lite){
  const shop=loft(lite)
  outline(shop,lite)
  portrait(shop,lite)
  accretions(shop,lite)
  const cycle={value:new T.Vector3()}
  const root=shop.finish(pelage(lite,cycle))
  const {head,spine,pectoral}=shop
  function animate(time,effort=0){
    const power=clamp(effort,0,1)
    const phi=time*1.31
    const blink=(time+3.167)%9.68
    const flex=(.005+.011*power)*sin(phi-4.53)
    cycle.value.set(time,smoothstep(blink,0,.164)*(1-smoothstep(blink,.211,.589)),flex)
    head.scale.y=1+.006*sin(.856*time)
    let last=0,lateral=0
    for(let j=0;j<spine.length;j++){
      const t=j/(spine.length-1)
      const bend=sin(phi-3.31*t)
      const pitch=t*(.261+.516*power)*bend+smoothstep(t,.824,1)*(.269+.129*power)*cos(phi-3.31*t)
      const yaw=.058*sin(.63*time-3.24*t)*t
      const b=spine[j]
      b.rotation.set(pitch-last,yaw-lateral,0,'YXZ')
      last=pitch;lateral=yaw
    }
    for(let i=0;i<2;i++){
      const s=i?1:-1,chain=pectoral[i]
      let previous=0
      for(let j=0;j<chain.length;j++){
        const t=j/(chain.length-1)
        const twist=(.161+.193*power)*sin(phi-2.25*t+.29*s)+.106*sin(time*.581+s)
        chain[j].rotation.set(j?0:.14*cos(phi+s*.23),j?0:s*.067*cos(.751*time),s*(twist-previous),'YXZ')
        previous=twist
      }
    }
  }
  animate(0,0)
  return {root,animate}
}
