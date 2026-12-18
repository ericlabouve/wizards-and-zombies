import {bindRegalia} from './ossuaryCast.js'
import {anatomy} from './ossuary.js'
import * as T from 'three'

const {PI,sin,cos,abs,pow,max,min,sqrt,floor}=Math,tau=PI*2
const {smoothstep,lerp,clamp}=T.MathUtils
const V=(x,y,z)=>new T.Vector3(x,y,z)
const hide=1,limb=2,ivory=3,brass=4,onyx=5,throat=6,teeth=7,amber=8,iris=9,coral=10
const sail=11,web=12,plume=13,shade=14,water=15,bone=16,tissue=17

// Cubic interpolation through nonuniform anatomical stations.
function section(rows,x){
  let j=0
  while(j<rows.length-2&&x>rows[j+1][0])j++
  const a=rows[max(0,j-1)],b=rows[j],c=rows[j+1],d=rows[min(rows.length-1,j+2)]
  const n=c[0]-b[0],t=clamp((x-b[0])/n,0,1),k=1-t,out=[]
  for(let i=1;i<b.length;i++){
    const m=(c[i]-a[i])/(c[0]-a[0]),l=(d[i]-b[i])/(d[0]-b[0])
    out.push(lerp(b[i],c[i],t*t*(3-2*t))+k*t*n*(k*m-t*l))
  }
  return out
}

export function newtMesh(lite){
  const bones=[],spine=[],legs=[],gills=[]
  function joint(x=0,y=0,z=0){
    const b=new T.Bone()
    b.position.set(x,y,z);b.home=b.position.clone()
    b.slot=bones.length;bones.push(b)
    return b
  }
  const head=joint(),jaw=joint(0,-.12,-.269)
  for(let i=0;i<=24;i++)spine.push(joint(0,0,-.35*i))
  function onSpine(u,v,p){
    const f=clamp(-p.z/.35,0,24),i=min(23,floor(f))
    return [spine[i],spine[i+1],f-i]
  }
  const batch=()=>({pos:[],norm:[],ink:[],idx:[],skin:[],weight:[]})
  const solid=batch(),glass=batch()
  function grid(cols,rows,kind,bind,sample,meta=0,loop=false){
    const {pos,norm,ink,idx,skin,weight}=kind>=sail&&kind<=water?glass:solid
    const n=lite?max(2,Math.round(cols*.62)):cols,m=lite?max(loop?4:1,Math.round(rows*.68)):rows
    const start=pos.length/3,row=m+1
    for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
      const u=i/n,v=j/m,p=sample(u,v,i,n)
      pos.push(p.x,p.y,p.z);ink.push(u,v,kind,meta)
      if(typeof bind==='function'){
        const [a,b,t]=bind(u,v,p)
        skin.push(a.slot,b.slot,0,0);weight.push(1-t,t,0,0)
      }else{
        skin.push(bind.slot,0,0,0);weight.push(1,0,0,0)
      }
    }
    const x=V(),y=V(),q=V()
    for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
      const a=start+i*row+j,b=a+row,c=a+1,d=b+1
      if(i<n&&j<m)idx.push(a,b,c,b,d,c)
      x.fromArray(pos,3*(i<n?b:a)).sub(q.fromArray(pos,3*(i>0?a-row:a)))
      y.fromArray(pos,3*(j<m?c:loop?a-m+1:a)).sub(q.fromArray(pos,3*(j>0?a-1:loop?a+m-1:a)))
      x.cross(y).normalize();norm.push(x.x,x.y,x.z)
    }
  }
  function build({pos,norm,ink,idx,skin,weight}){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('normal',new T.Float32BufferAttribute(norm,3))
    g.setAttribute('ink',new T.Float32BufferAttribute(ink,4))
    g.setAttribute('skinIndex',new T.Uint16BufferAttribute(skin,4))
    g.setAttribute('skinWeight',new T.Float32BufferAttribute(weight,4))
    if(ink===solid.ink){
      anatomy(g,idx,i=>{
        const k=ink[4*i+2],tag=ink[4*i+3]
        if(k===hide||(k===limb&&tag===0)||(k===brass&&tag===-1))return -1
        return k>=bone?1:0
      })
    }else g.setIndex(idx)
    return g
  }
  // Tangents share a transported frame. Fine lips and quills can turn
  // through a bend without reversing the elliptical cross-section.
  function sweep(bind,kind,points,radius,n=13,m=7,flat=1,meta=0){
    const curve=new T.CatmullRomCurve3(points),count=lite?max(2,Math.round(n*.62)):n
    curve.arcLengthDivisions=max(9,count*2)
    const frame=curve.computeFrenetFrames(count,false)
    grid(n,m,kind,bind,(u,v,i)=>{
      const p=curve.getPointAt(u),r=typeof radius==='function'?radius(u):radius
      return p.addScaledVector(frame.normals[i],cos(tau*v)*r).addScaledVector(frame.binormals[i],sin(tau*v)*r*flat)
    },meta,true)
  }
  function bead(bind,kind,p,x,y=x,z=x,n=6,m=9,meta=0){
    grid(n,m,kind,bind,(u,v)=>{
      const a=PI*(.998*u+.001),b=v*tau
      return V(p.x+sin(a)*cos(b)*x,p.y+cos(a)*y,p.z+sin(a)*sin(b)*z)
    },meta,true)
  }
  const knots=(n,fn)=>Array.from({length:n},(_,i)=>fn(i/(n-1)))
  const endTaper=t=>.03+.97*pow(max(0,sin(PI*t)),.38)

  // Soft contact beneath each palm and the body, carried by the same
  // bones as the skin. Project after skinning, before the terrain relief.
  for(const i of [3,5,7,9]){
    grid(7,7,shade,spine[i],(u,v)=>V((u-.5)*2.92,0,-.35*i+(v-.5)*3.26),.49)
  }

  // The keel, shoulder girdle and laterally compressed tail form a single
  // continuous surface. Distances are measured back from the eye sockets.
  const stations=[
    [.241,.114,.179],[.386,.34,.334],[.62,.356,.382],[.88,.438,.455],
    [1.26,.546,.522],[1.75,.599,.594],[2.14,.574,.573],[2.53,.495,.516],
    [2.94,.343,.412],[3.52,.218,.32],[4.32,.167,.247],[5.31,.115,.182],
    [6.3,.087,.132],[7.2,.051,.091],[7.95,.026,.048],[8.4,.001,.002]
  ]
  function hull(s,a){
    const [w,h]=section(stations,s),r=cos(a)
    const flex=1+.012*pow(sin(14.2*s+.54*r),4)*(1-smoothstep(s,3,4.8))
    return V(.914*w*sin(a)*flex,.89*h*r*flex,-s)
  }
  grid(100,32,hide,onSpine,(u,v)=>hull(.241+u*8.159,tau*v),0,true)

  // A trail of projecting vertebrae and a pleated, swept-back dorsal veil.
  const ridge=s=>hull(s,0),crest=s=>section([
    [.65,.001],[.86,.16],[1.28,.49],[1.93,.64],[2.47,.59],[3.3,.42],
    [4.21,.475],[5.34,.412],[6.03,.316],[7.28,.183],[8.38,.001]
  ],s)[0]
  function ray(s,h){
    const p=ridge(s),a=crest(s),f=h*a
    p.x+=f*(.115*sin(4*s+1.1*h)+.034*sin(21*s))
    p.y+=f*(1-.061*h*h+.023*cos(20*s))-.026*(1-h)
    p.z-=f*(.76+.34*h)
    return p
  }
  grid(141,9,sail,onSpine,(u,v)=>ray(.65+u*7.73,v))
  sweep(onSpine,brass,knots(76,u=>ray(.65+7.73*u,1)),u=>.009*(1-u*.82),106,4,1,-1)
  for(let i=0;i<24;i++){
    const s=(i+3)*tau/20,r=.044*(1-smoothstep(s,3,8)*.85)
    const p=ridge(s)
    if(i<18){
      bead(onSpine,brass,p,r*1.48,r*1.1,r*2.4,5,6)
      bead(onSpine,amber,p.clone().add(V(0,.024,0)),r*.758,r*1.087,r*1.24,5,7,i)
    }
    sweep(onSpine,brass,knots(5,u=>ray(s,u)),u=>r*(.8*pow(1-u,4)+.15),8,4)
    if(i<14)bead(onSpine,amber,ray(s,.97),r*.34,r*.31,r*.37,4,5,i)
  }

  // Two lofts joined by a flexible throat at the gape. The roof and the
  // tongue recede into the hinge so the mouth reads in a frontal breach.
  const mouth=[
    [0,.021,.85,-.019],[.08,.196,.785,-.014],[.26,.357,.571,-.035],
    [.47,.442,.308,-.075],[.72,.439,-.032,-.108],[1,.366,-.412,-.113]
  ]
  function lip(u,x,lower=false){
    const [w,z,y]=section(mouth,u)
    return V(w*x*(lower?.812:1),y-(lower?.054:0),z-(lower?.072*(1-u):0))
  }
  // Match each floating rib to the centreline in *rest* space. Even the
  // backward-pointing spurs blend across two vertebrae on a tight curl.
  const axis=s=>V(0,section(stations,s)[1]*.67,-s)
  sweep(onSpine,bone,knots(40,u=>axis(.231+8.16*u)),u=>.112*(1-u)**.73+.004,69,6)
  sweep(onSpine,tissue,knots(21,u=>V(.046*sin(u*11.),.08,-.25-3.04*u)),u=>.038+.108*sin(PI*u),27,7,.74)
  for(let i=0;i<29;i++){
    const s=.459+i*.269,[w,h]=section(stations,s),p=axis(s),r=.035+.112*(1-i/29)
    bead(onSpine,bone,p,1.24*r,r*.91,.128,5,7)
    const spur=ray(s,.56+.31*cos(i*3.2))
    sweep(onSpine,bone,[p,ridge(s),spur],u=>.64*r*(1.02-u),6,5)
    // A torn ligament hooks over the next vertebra, leaving open space
    // between crest and spine instead of a free-floating gold rim.
    if(i<26){
      const q=axis(s+.269)
      sweep(onSpine,bone,[ridge(s),V(0,p.y+.168,-s-.143),q],u=>.36*r*(1.-.37*u),6,5)
    }
    for(const side of [-1,1]){
      if(i<11){
        const path=[p,V(side*w*.64,h*.72,-s-.041),V(side*w,h*.174,-s-.093),
          V(side*w*.79,-.51*h,-s-.151),V(side*w*.184,-.798*h,-s-.207)]
        if(i===7&&side<0||i===10)path.pop()
        sweep(onSpine,bone,path,u=>.064*(1-.61*u)*(1+.16*cos(8*u)),13,6,.89)
        if(i===1||i===8||i===5&&side>0){
          sweep(onSpine,tissue,[path[1],V(side*w,.16*h,-s-.116),V(side*.88*w,-.36*h,-s-.19),
            V(side*.61*w,-h*1.15,-s-.275)],u=>.106*(1.03-u)**.66,9,6,.62)
        }
      }else{
        sweep(onSpine,bone,[p,V(w*.79*side,.23*h,-s-.054),V(w*.61*side,-.46*h,-s-.187)],
          u=>.41*r*(1.-.86*u),5,5)
      }
    }
  }
  for(const side of [-1,1]){
    sweep(onSpine,tissue,[V(.116*side,.121,-.298),V(.306*side,.113,-.918),
      V(.443*side,.116,-1.291),V(.311*side,-.143,-1.649)],u=>.029+.128*sin(PI*u),14,7)
    sweep(head,bone,[V(.067*side,.271,-.498),V(.537*side,.305,-.089),V(.558*side,.129,.303),
      V(.451*side,-.043,.423),V(.217*side,-.024,.791)],u=>.081-.041*u,17,7)
    for(let j=0;j<3;j++){
      const x=side*(.373+.047*j),z=-.429+.153*j
      sweep(head,bone,[V(x,.251,z),V(x+side*.095,.364,z-.127),V(x+side*.188,.412+.067*j,z-.369)],
        u=>.059*(1.01-u),8,5)
    }
    for(const bind of [jaw,head]){
      const lower=bind===jaw
      sweep(bind,bone,knots(15,u=>lip(u,side,lower).add(V(0,lower?-.048:.051,0))),
        u=>.046+.038*u,18,7)
    }
  }

  for(const lower of [false,true]){
    const bind=lower?jaw:head,k=lower?-1:1
    grid(24,18,limb,bind,(u,v)=>{
      const a=PI*(v-.5),p=lip(u,sin(a),lower)
      const high=lower?.125+.02*u:.23+.205*u
      p.y+=k*cos(a)*high*smoothstep(sqrt(u),0,.49)
      if(lower)p.x*=1+.12*cos(a)
      return p
    })
    grid(21,13,throat,bind,(u,v)=>{
      const p=lip(u,2*v-1,lower)
      p.y+=k*.118*sin(v*PI)*smoothstep(u,0,.44)
      return p
    })
    for(const side of [-1,1]){
      sweep(bind,lower?ivory:brass,knots(14,u=>lip(u,side,lower)),u=>.016+.013*u,24,7)
      sweep(bind,throat,knots(14,u=>lip(u,side*.918,lower)),u=>.031-.013*u,18,6,1,.71)
      // Each tooth curves back into the throat and narrows to a needle.
      const count=lower?13:17
      for(let i=0;i<count;i++){
        const t=(i+(lower?.92:.44))/count,u=.678*pow(t,1.35)
        const p=lip(u,side*.919,lower)
        const h=(.119+.043*cos(i*1.63)+.072*Math.exp(-170*(u-.12)**2))*(lower?.71:1)*(1-.48*u)
        const root=p.clone().add(V(0,k*.026,0))
        const tip=p.clone().add(V(-.024*side,-k*h,-.055))
        sweep(bind,teeth,[root,p.clone().add(V(0,-k*h*.45,-.009)),tip],t=>(.021-.008*u)*(1.02-t),4,5)
      }
    }
  }
  grid(13,11,throat,(u,v)=>[head,jaw,v],(u,v)=>{
    const p=lip(.59,u*2-1).lerp(lip(.59,u*2-1,true),v)
    p.z-=.12*sin(PI*u)*sin(PI*v);p.y+=.179*sin(PI*u)*cos(PI*v)
    return p
  })
  grid(18,12,throat,jaw,(u,v)=>{
    const rib=pow(sin(PI*v),.64),groove=.024*Math.exp(-78*(v-.5)**2)
    const w=.278*pow(max(0,sin(u*PI)),.416)*(1-.44*u)
    return V((2*v-1)*w,-.17+rib*(.153-.101*u-groove)-.047*pow(u,6),-.059+.637*u)
  },1)
  for(const side of [-1,1]){
    const s=side
    if(!lite){
      const upper=lip(.265,s*.913)
      const lower=lip(.31,s*.914,true)
      sweep(u=>[head,jaw,u],water,[upper,upper.clone().lerp(lower,.47).add(V(-s*.042,0,-.058)),lower],
        u=>.0026+.009*pow(2*u-1,4),9,5)
      const q=lip(.059,s*.73,true).add(V(0,-.044,-.018))
      const tip=q.clone().add(V(0,s<0?-.107:-.162,.064))
      sweep(jaw,water,[q,q.clone().lerp(tip,.71),tip],u=>.005+.008*pow(2*u-1,4),6,5)
      bead(jaw,water,tip,.014,.022,.014,5,6)
    }
    grid(13,11,throat,(u,v)=>[head,jaw,v],(u,v)=>{
      const p=lip(.463+.537*u,s).lerp(lip(.463+.537*u,s,true),v)
      p.x-=s*.031*sin(PI*v)
      p.z-=.122*sin(PI*v)*(1-u)
      return p
    })
    sweep(head,limb,[V(.34*s,-.046,.374),V(.406*s,-.047,.014),V(.34*s,-.054,-.26),V(.2*s,-.05,-.53)],u=>.041+.118*sin(PI*u),16,9)
    sweep(jaw,brass,knots(12,u=>lip(u,s,true).add(V(0,-.019,0))),u=>.016*(1-.49*u),18,5)
    sweep(jaw,limb,[V(0,-.236,.664),V(.174*s,-.247,.452),V(.292*s,-.241,.095),V(.279*s,-.204,-.263)],u=>.024*endTaper(u),16,6)
  }

  // Paired nacre shields sweep out into rearward horns. A raised medial
  // keel and rolled golden edges outline the porcelain even at a distance.
  // t, length, half-width, central arch, rim, sweep of the wing tip
  const shells=[
    [0,.859,.247,.046,-.114,.04],[.055,.787,.298,.153,-.048,.057],
    [.15,.667,.37,.243,.081,.041],[.31,.383,.488,.36,.239,-.024],
    [.44,.157,.57,.409,.258,-.029],[.62,-.19,.748,.391,.231,-.034],
    [.77,-.448,.893,.344,.295,-.086],[.9,-.674,.973,.262,.333,-.163],
    [1,-.77,.868,.149,.347,-.197]
  ]
  function shell(s,u,v){
    const [z,w,h,l,dz]=section(shells,u)
    const eye=.046*Math.exp(-((u-.3)**2)*102)*pow(v,3)
    return V(s*w*v,h+(l-h)*pow(v,1.52)+.026*pow(1-v,8)+eye,z+v*v*dz)
  }
  for(const s of [-1,1]){
    const under=(u,v)=>{
      const p=shell(s,u,v)
      p.y-=(.057+.079*sin(PI*v))*(.64+.36*smoothstep(u,0,.125));p.x*=.973
      return p
    }
    grid(36,14,ivory,head,(u,v)=>shell(s,u,v))
    grid(16,4,ivory,head,(u,v)=>shell(s,0,u).lerp(under(0,u),v))
    sweep(head,brass,knots(12,v=>shell(s,0,v).add(V(0,-.016,.002))),.014,16,6)
    grid(22,8,ivory,head,under,.55)
    grid(32,2,ivory,head,(u,v)=>shell(s,u,1).lerp(under(u,1),v))
    grid(14,2,ivory,head,(u,v)=>shell(s,1,u).lerp(under(1,u),v))
    const border=knots(21,u=>shell(s,u,1).add(V(0,-.027,0)))
    border.push(...knots(10,u=>shell(s,1,1-u).add(V(0,-.028,0))).slice(1))
    sweep(head,brass,border,u=>.017+.005*sin(u*PI),47,6)
    sweep(head,brass,knots(17,u=>shell(s,.67*u,.057+.27*pow(u,2))),u=>.011*endTaper(u),24,5)
    for(const a of [.195,.594,.808]){
      const line=knots(9,v=>shell(s,a-.067*sin(PI*v)+.011*cos(15*v),v))
      sweep(head,brass,line,u=>.006+.002*sin(17*u),18,5)
    }
    // Obsidian eye, forward-turned and set under a raised orbital rim.
    const normal=V(s*.643,.184,.745).normalize(),along=V(s*.745,0,-.643).normalize()
    const up=normal.clone().cross(along).multiplyScalar(s)
    const center=V(s*.485,.117,.337)
    function orbit(a,b,h){
      return center.clone().addScaledVector(along,a*.184).addScaledVector(up,b*.139+a*.047).addScaledVector(normal,h)
    }
    grid(13,32,iris,head,(u,v)=>orbit(sin(1.57*u)*cos(tau*v),sin(1.57*u)*sin(tau*v),.122*cos(1.57*u)),s,true)
    for(const [kind,r,h] of [[ivory,1.128,-.055],[onyx,1.03,-.007],[brass,1,.014]]){
      const line=knots(29,u=>orbit(cos(tau*u)*r,sin(tau*u)*r,h))
      sweep(head,kind,line,u=>kind===ivory?.066+.021*sin(tau*u):kind===onyx?.03:.009,30,7)
    }
    // Each feathery gill has a moving stalk and two flexible trailing vanes.
    for(let j=0;j<4;j++){
      const base=V(s*(.392+.014*j),.104-.099*j,-.259-.075*j),b=joint(...base.toArray())
      const distal=joint(s*.832,.353-.222*j,-.82)
      gills.push({b,distal,j,s})
      const plumeBind=(u,v,p)=>[b,distal,smoothstep(abs(p.x),.55,1.12)]
      const stem=u=>{
        const w=sin(9.36*u+1.618*j)
        return V(s*(abs(base.x)+(.793+.182*sin(1.36*j))*u+.119*sin(PI*u)+.105*u*w),
          base.y+(.783-.346*j)*u+(.096*w-.198*sin(PI*u))*(1-j*.146)*smoothstep(u,0,.29),
          base.z-(1.66-.162*j)*u-.105*sin(u*PI))
      }
      sweep(plumeBind,coral,knots(14,stem),u=>.064*pow(1.011-u,1.066),19,6)
      for(const k of [-1,1]){
        function fringe(u,v){
          const p=stem(u),w=pow(max(0,sin(PI*u)),.64)*(.136+.027*cos(7*u+j))*v
          p.y+=k*w*(1+.121*sin(61*u+2.7*j))
          p.x+=w*s*(.735+.136*k);p.z-=w*(1.185-.337*k)
          return p
        }
        grid(29,3,plume,plumeBind,fringe,j)
        for(let a=0;a<(lite?6:15);a++){
          const t=.05+.803*a/(lite?6:15)
          sweep(plumeBind,coral,knots(4,v=>fringe(t+.098*v*v,(1.619+.367*sin(23*t))*v)),v=>.0116*(1.04-v),3,3,1,1)
        }
      }
    }
  }
  sweep(head,ivory,knots(19,u=>shell(1,u,0)),u=>.027*endTaper(u),31,7)
  bead(head,brass,shell(1,.34,0),.046,.031,.101)
  bead(head,amber,shell(1,.34,0).add(V(0,.024,0)),.024,.023,.069)

  // Paired elbow and knee joints. A continuous skin crosses the joint
  // while the wrist takes a separate orientation to plant its toes.
  for(const s of [-1,1])for(const rear of [false,true]){
    const upper=joint(),lower=joint(s,0,0),foot=joint()
    legs.push({upper,lower,foot,s,rear})
    grid(6,6,shade,foot,(u,v)=>V((u-.5)*1.61,0,.278+(v-.5)*1.51),.8)
    const thickness=rear?1.07:.971
    const legBind=(u,v,p)=>[upper,lower,smoothstep(abs(p.x),.83,1.18)]
    const contours=[[0,.06],[.08,.198],[.243,.231],[.479,.197],[.72,.149],
      [.91,.144],[1,.151],[1.28,.153],[1.52,.119],[1.866,.067],[2,.056]]
    grid(27,14,limb,legBind,(u,v)=>{
      const r=section(contours,2*u)[0]*thickness
      const muscle=.044*sin(tau*u)*sin(PI*u)
      return V(s*2*u,r*cos(v*tau)+muscle,r*sin(v*tau))
    },0,true)
    bead(lower,limb,V(s,0,0),.151*thickness,.158*thickness,.153*thickness,7,10)
    bead(foot,limb,V(0,-.017,.053),.162,.091,.182,7,10)
    // A single humerus, then separated radius and ulna at the elbow.
    sweep(upper,bone,[V(0,0,0),V(s*.432,.084,.033),V(s,0,0)],
      u=>thickness*(.067+.064*pow(cos(PI*u),4)),12,7)
    for(const k of [-1,1]){
      sweep(lower,bone,[V(s,0,0),V(s*1.414,-.061,k*.072),V(s*2,0,0)],
        u=>.037+.029*pow(cos(PI*u),4),9,6)
    }
    bead(upper,bone,V(0,0,0),.179,.137,.122)
    bead(lower,bone,V(s,0,0),.124,.121,.118)
    bead(foot,bone,V(0,-.016,.039),.136,.078,.149)
    sweep(lower,tissue,[V(s,0,0),V(s*1.193,-.038,.074),V(s*1.439,-.111,.078),V(s*1.65,-.19,.061)],
      u=>.066*(1.03-u),9,5)
    sweep(upper,tissue,[V(0,0,-.061),V(s*.317,.141,-.083),V(s*.664,.047,-.138),V(s,.011,-.06)],
      u=>.123*(1.025-u)**.68,11,6)
    const digits=[]
    for(let j=0;j<5;j++){
      const a=(j-2)*.574+.041*cos(j*6+s)
      const span=[.437,.585,.634,.548,.448][j]*(rear?.916:1)
      function toe(u){
        const width=span*sin(a)*(u+.097)
        return V(s*width,-.009-.083*sin(u*2.19),.068+span*cos(a)*u)
      }
      sweep(foot,limb,knots(7,toe),u=>.049-.033*u+.014*pow(u,9),9,6,1,1)
      const p=toe(1)
      bead(foot,brass,p,.042,.037,.045,4,6)
      bead(foot,teeth,p.clone().add(V(s*sin(a)*.029,.009,cos(a)*.032)),.046,.042,.052,5,7,1)
      digits.push(toe)
    }
    for(let j=0;j<4;j++){
      grid(6,7,web,foot,(u,v)=>{
        const t=u*(.99-.229*sin(PI*v))
        const p=digits[j](t).lerp(digits[j+1](t),v)
        p.y-=.015*sin(PI*v)*sin(PI*t)
        return p
      })
    }
  }
  bindRegalia('newt',lite,head.slot,solid,alloy=>solid.ink.push(alloy,-1,ivory,-3))
  return {solid:build(solid),glass:build(glass),bones,head,jaw,spine,gills,legs}
}
