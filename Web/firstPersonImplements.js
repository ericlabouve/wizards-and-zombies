// The grip shaft sits at the origin of each hand. These turned, carved and
// chased parts are merged by material into that hand's existing draw batches.
import {Color,Vector3,MathUtils} from 'three'
const V=(x,y,z)=>new Vector3(x,y,z),tau=Math.PI*2,L=MathUtils.lerp
const gems=[
  [0x234861,0x447e9c,0x99c3d2],
  [0x96361d,0xd96521,0xffb14d],
  [0x375c17,0x87ad32,0xdef781],
  [0x402c55,0x77508f,0xb887c7]
]
const patinas=[0x79674d,0x746052,0x6c7450,0x74727f]

function jewel(b,id,profile,sides){
  const [low,mid,high]=gems[id].map(c=>new Color(c))
  for(let j=1;j<profile.length;j++)for(let i=0;i<sides;i++){
    const grade=((i*13+j*7)%19)/18,color=low.clone().lerp(mid,.26+.74*grade)
    color.lerp(high,Math.max(0,grade-.66)*1.45)
    function facet(u,t){
      const corner=(row,side)=>{
        const a=tau*(side+.34*(row%2))/sides,[y,r,dx=0]=profile[row]
        return V(dx+r*Math.sin(a),y,r*Math.cos(a))
      }
      return corner(j-1+t,i+u)
    }
    b.surface('gem',color.getHex(),1,1,facet,(u,t)=>.80+.29*t+.12*Math.cos(tau*(i+u)/sides+j*.8),
      (u,t)=>[(i+u)/sides,(j-1+t)/(profile.length-1)])
  }
}

function jewelBand(b,p,id,center,ex,ey,radius,width,from=0,to=tau,crescent=false){
  const normal=ex.clone().cross(ey).normalize(),n=Math.ceil((to-from)*6.3)
  for(let edge=0;edge<4;edge++){
    const swatch=new Color(p.trim).lerp(new Color(patinas[id]),[.46,.03,.30,.61][edge]).getHex()
    b.surface('metal',swatch,1,n,(u,t)=>{
      const f=edge+t,w=width*(crescent?Math.sin(Math.PI*u)**.8:1),a=L(from,to,u)
      const r=radius-(f===0||f===4?w:f===2?0:w*.44)
      const lift=(f===1?1:f===3?-1:0)*width*.19*(crescent?Math.sin(Math.PI*u):1)
      return center.clone().addScaledVector(ex,Math.cos(a)*r).addScaledVector(ey,Math.sin(a)*r).addScaledVector(normal,lift)
    },u=>.89+.11*Math.cos(8*from+u*30+id))
  }
}

function leaf(b,material,color,origin,direction,span,width,reach){
  const axis=direction.clone().normalize(),across=span.clone().normalize(),normal=axis.clone().cross(across).normalize()
  for(let face=0;face<2;face++)b.surface(material,color,9,4,(u,t)=>{
    const f=u*2-1,bulge=Math.sin(Math.PI*t)**.86
    return origin.clone().addScaledVector(axis,t*reach).addScaledVector(across,width*bulge*f)
      .addScaledVector(normal,(face?-.33:1)*(1-Math.abs(f))*.0023*bulge+.0014*Math.sin(t*Math.PI))
  },(u,t)=>.78+.25*(1-Math.abs(2*u-1))+.10*t)
}

function helix(b,p,tools,mat,color,from,to,r0,r1,turns,spin,gauge){
  const pts=[],radii=[],n=Math.ceil(turns*13)+8
  for(let i=0;i<=n;i++){
    const t=i/n,a=spin+tau*turns*t,r=L(r0,r1,t)
    pts.push(V(r*Math.sin(a),L(from,to,t),r*Math.cos(a)))
    radii.push([gauge*(1-.49*t),gauge*(.86-.30*t)])
  }
  tools.sweep(b,mat,color,pts,radii,c=>V(c.x,0,c.z),{steps:n,sides:7})
}

// Chased metalwork is drawn on a tapered socket. The relief and the dark
// recesses share a profile so the inlay stays seated as the socket flares.
function chasedCollar(b,tools,trim,y0,y1,r0,r1,count){
  const dark=new Color(trim).multiplyScalar(.15).getHex()
  const light=new Color(trim).multiplyScalar(1.32).getHex()
  tools.turned(b,'metal',dark,[[y0,r0],[y1,r1]],count*4)
  for(const [y,r] of [[y0,r0],[y1,r1]]){
    const edge=y===y0?-1:1
    tools.turned(b,'metal',light,[[y-.0018,r-.001],[y-.0008,r+.0013],[y+.0005,r+.0015],[y+.0017,r-.001]],count*4)
    // A beveled return closes the lip against the narrower shaft beneath.
    const lip=[[y+edge*.0017,r-.001],[y+edge*.0023,r*.72]]
    tools.turned(b,'metal',dark,edge<0?lip.reverse():lip,count*4)
  }
  function point(a,h,z){
    const r=L(r0,r1,h)+z
    return V(Math.sin(a)*r,L(y0,y1,h),Math.cos(a)*r)
  }
  for(const sign of [-1,1]){
    b.surface('metal',trim,4,12*count,(u,t)=>{
      const a=u*tau,braid=a*count/2
      const h=.50+sign*.36*Math.sin(braid)+(t-.5)*.19
      return point(a,h,.0005+.00082*Math.sin(Math.PI*t)+sign*.00046*Math.cos(braid))
    },(u,t)=>.48+.8*Math.sin(Math.PI*t))
  }
  // Raised lozenges nest inside the interlace.
  for(let j=0;j<count;j++){
    b.surface('metal',light,4,4,(u,t)=>{
      const width=1-Math.abs(t*2-1),crown=width*(1-Math.abs(u*2-1))
      return point(tau*(j+.5+.35*(u-.5)*width)/count,.29+.42*t,.0001+.002*crown)
    },(u,t)=>.37+.59*t+.37*u)
  }
}

function willow(b,tools,branch){
  // Follow the bent wood itself. Each vine has a much smaller light ridge
  // on its crest, with the stems crossing over and under one another.
  const shoots=[
    [0x67503e, .1, 1.9,.0040],[0x866b50,2.15,1.9,.0036],[0x78634f,4.18,1.9,.0043],
    [0x516227,2.5,-3.3,.0032],[0x728044,3.0,-3.3,.00165]
  ]
  for(const [color,phase,turns,gauge] of shoots){
    const vine=turns<0,steps=vine?48:34,centers=[],radii=[],ridge=[]
    for(let i=0;i<=steps;i++){
      const t=i/steps,a=phase+tau*t*turns+.30*Math.sin(t*15+phase)
      const h=.044+t*.925,r=gauge*(1-.68*t),lift=vine?.0024*(1-t):-.00018
      centers.push(branch.surface(h,a,lift))
      radii.push([r,r*1.22])
      ridge.push(branch.surface(h,a+.08,lift+r))
    }
    const outward=(c,t)=>c.sub(branch.curve.getPoint(.044+t*.925)).normalize()
    tools.sweep(b,'wood',color,centers,radii,(c,t)=>outward(c.clone(),t),{
      steps,sides:8,shade:(u,t)=>.79+.27*Math.cos(tau*u)+.14*Math.sin(32*t+phase)})
    tools.sweep(b,'wood',vine?0x94a955:0xb79068,ridge,radii.map(([r])=>[.16*r,.24*r]),
      (c,t)=>outward(c.clone(),t),{steps,sides:4})
  }
  for(const [t,a] of [[.31,.25],[.48,3.45],[.64,5.7],[.78,2.85]]){
    const stem=branch.surface(t,a),dir=V(Math.cos(a),-.60,-Math.sin(a))
    const bud=stem.clone().addScaledVector(dir,.008)
    tools.wire(b,'wood',0x566131,[stem,bud],.001,5)
    leaf(b,'wood',0x688437,bud,dir,V(.46,1,.24),.005,.021)
    tools.wire(b,'wood',0xa8ae56,[bud,bud.clone().addScaledVector(dir,.015)],.00048,4)
  }
}

export function buildWand(b,p,id,tools){
  const {turned,sweep}=tools,shaft=[0x675046,0x704531,0x493729,0x493747][id]
  // The short cylindrical grip is common to all four wrapped hand poses.
  turned(b,'wood',shaft,[[-.065,.002],[-.058,.016],[-.048,.014],[-.037,.0144],[.039,.0145],[.051,.014],[.063,.0135]],18)
  helix(b,p,tools,'hide',p.leather,-.038,.049,.0151,.0147,3.5,.2,.0011)
  for(const y of [-.046,.045]){
    const r=.016
    turned(b,'metal',id===2?0xb9b9a7:p.trim,[[y-.0028,r*.83],[y-.0018,r],[y+.001,r],[y+.0025,r*.83]],18)
  }
  const bend=id===2?.006:id===3?.002:.0018
  const knots=[V(0,.055,0),V(.001,.081,.001),V(-bend,.123,-.001),V(bend*.8,.165,.001),
    V(-bend*.7,.21,.0006),V(bend*.66,.25,0),V(-bend*.32,.289,0),V(0,.311,0)]
  const radii=[.015,.013,.012,.0095,.0075,.0054,.0031,.001].map(r=>[r,r*.91])
  const branch=sweep(b,'wood',id===2?0x463323:shaft,knots,radii,V(1,0,0),{steps:33,sides:17,shade:(u,t)=>.91+.10*Math.sin(t*28+u*tau*3)})
  if(id===2){
    willow(b,tools,branch)
    // Continue the twists below the silver ferrule and into the grip.
    for(let j=0;j<5;j++){
      helix(b,p,tools,'wood',j%2?0x877056:0x65503f,.022,.068,.012,.015, .34,j*tau/5,.0034)
    }
    helix(b,p,tools,'wood',0x53652e,.027,.066,.014,.016,1.24,1.42,.00185)
    chasedCollar(b,tools,0xc3c1ad,.062,.079,.0185,.018,8)
    turned(b,'metal',0xc9cab9,[[.289,.004],[.293,.006],[.300,.0045]],12,true)
  }else{
    const wireColor=id===3?0xb0a6bc:id===1?0xb98864:0xcba463
    helix(b,p,tools,'metal',wireColor,.07,.292,.014,.0025,id===0?1.12:1.68,id*.6,.0021)
    if(id===0||id===3)helix(b,p,tools,'metal',patinas[id],.075,.226,.0135,.0051,1.07,Math.PI,.00125)
    chasedCollar(b,tools,p.trim,.057,.070,.015,.017,8)
    jewel(b,id,[[.064,.0142],[.072,.0165],[.082,.010]],9)
  }
  jewel(b,id,[[.293,.002],[.300,.0049],[.307,.0035],[.315,0]],7)
  jewel(b,id,[[-.068,0],[-.062,.0091],[-.056,.0058]],8)
}

export function buildFocus(b,p,id,tools){
  const {turned,sweep}=tools
  const C=V(0,.139,0),X=V(1,0,0),Y=V(0,1,0),Z=V(0,0,1)
  // The hide really is the outer grip. The metal neck and heel terminate
  // outside the curled fingers, leaving the wrap visible between the knuckles.
  turned(b,'hide',p.leather,[[-.053,.013],[-.045,.013],[-.038,.0118],[.016,.0117],[.038,.0117],[.045,.013],[.054,.0134]],19)
  const trim=id===2?0xb9b9a7:p.trim
  for(const [y,r] of [[-.058,.0167],[.052,.0155]]){
    turned(b,'metal',trim,[[y-.004,.014],[y-.002,r],[y+.0015,r],[y+.0032,r*.85]],19)
  }
  const heel=id===3?[[-.068,.006],[-.064,.012],[-.058,.013]]:[[-.082,.0004],[-.069,.012],[-.063,.010],[-.058,.013]]
  turned(b,'metal',id===2?0x797664:patinas[id],heel,12,true)
  chasedCollar(b,tools,trim,-.055,-.043,.016,.0148,8)
  helix(b,p,tools,'hide',new Color(p.leather).lerp(new Color(p.trim),.30).getHex(),-.040,.040,.0118,.0118,3.3,.1,.0009)
  if(id!==2){
    chasedCollar(b,tools,trim,.052,.068,.014,.021,8)
    turned(b,'metal',trim,[[.068,.021],[.074,.019],[.084,.007]],18,true)
  }
  if(id===0){
    jewel(b,id,[[.108,0],[.114,.019],[.135,.027],[.156,.022],[.169,0]],10)
    const spheres=[[X,V(0,.97,.25).normalize(),.055,.0057],[Z,Y,.050,.0044],[X,V(0,.37,.93).normalize(),.0565,.0066]]
    for(const [x,y,r,w] of spheres)jewelBand(b,p,id,C,x,y,r,w)
    for(const y of [.084,.193])turned(b,'metal',p.trim,[[y-.006,.001],[y-.002,.0064],[y+.002,.0051],[y+.006,.001]],8)
  }else if(id===1){
    const iron=0x6c5b53
    turned(b,'metal',iron,[[.072,.016],[.081,.031],[.089,.034],[.095,.027]],8)
    turned(b,'metal',p.trim,[[.087,.031],[.090,.036],[.093,.031]],8)
    for(let i=0;i<6;i++){
      const a=i*tau/6,c=Math.cos(a),s=Math.sin(a)
      sweep(b,'metal',i%2?0x856a55:iron,[V(.03*c,.092,.03*s),V(.037*c,.126,.037*s),V(.033*c,.164,.033*s)],
        [[.0034,.0038],[.0025,.0033],[.0038,.0033]],V(c,0,s),{steps:7,sides:6})
    }
    turned(b,'metal',iron,[[.161,.031],[.166,.038],[.173,.029],[.183,.014],[.186,.008]],8)
    turned(b,'metal',p.trim,[[.164,.034],[.166,.0385],[.168,.033]],8)
    jewelBand(b,p,id,V(0,.194,0),X,Y,.0092,.0024)
    jewel(b,id,[[.093,0],[.099,.017],[.110,.019,-.003],[.122,.011],[.141,.006,.003],[.148,0]],8)
  }else if(id===2){
    chasedCollar(b,tools,trim,.052,.086,.014,.032,12)
    for(let j=0;j<6;j++){
      const a=j*tau/6
      const start=V(.014*Math.sin(a),.052,.014*Math.cos(a))
      const mid=V(.023*Math.sin(a),.068,.023*Math.cos(a))
      const end=V(.032*Math.sin(a),.086,.032*Math.cos(a))
      tools.wire(b,'metal',0x827759,[start,mid,end],.00125,6)
    }
    turned(b,'metal',0x6a624a,[[.085,.032],[.091,.024],[.096,.009]],20,true)
    jewel(b,id,[[.094,.001],[.105,.012],[.121,.0168],[.135,.0175],[.147,.013],[.160,.006],[.166,0]],11)
    // A silver skeleton behind the willow arches supports the floating stone.
    // Each arch starts in the lip of the cup and returns to the crown.
    for(let j=0;j<7;j++){
      const vine=j>=4,pts=[],rib=[],radii=[]
      for(let i=0;i<=18;i++){
        const t=i/18,arc=Math.sin(Math.PI*t)
        const a=vine ? tau*(j-4)/3+.92+2.65*t : tau*j/4+.39-.85*t
        const r=L(.028,.006,t)+(vine?.025:.020)*arc+.002*Math.sin(t*11+j)*arc
        const y=.085+.092*t,c=Math.cos(a),s=Math.sin(a)
        pts.push(V(r*s,y,r*c))
        rib.push(V((r+.0025)*s,y,(r+.0025)*c))
        radii.push(vine?[.0036-.001*t,.0038-.0013*t]:[.0024,.0019])
      }
      const radial=c=>V(c.x,0,c.z)
      sweep(b,vine?'wood':'metal',vine?0x695039:trim,pts,radii,radial,
        {steps:20,sides:8,shade:(u,t)=>.78+.23*Math.cos(u*tau)+.13*Math.sin(24*t+j)})
      if(vine){
        sweep(b,'wood',0x7a863f,rib,radii.map(()=>[.00115,.00132]),radial,{steps:20,sides:5})
        const bud=pts[12],dir=V(bud.z,.023,-bud.x)
        leaf(b,'wood',0x6d833d,bud,dir,V(.25,1,.14),.004,.014)
      }
    }
    turned(b,'metal',trim,[[.172,.008],[.175,.012],[.179,.010],[.189,.0006]],12,true)
  }else{
    jewel(b,id,[[.112,0],[.119,.018],[.140,.023],[.156,.016],[.165,0]],10)
    jewelBand(b,p,id,C,X,Y,.056,.018,.25*Math.PI,1.75*Math.PI,true)
    jewelBand(b,p,id,C,X,V(0,.23,.97).normalize(),.047,.0034)
    jewelBand(b,p,id,C,Z,Y,.031,.0025)
    jewel(b,id,[[-.080,0],[-.073,.008],[-.066,.004]],7)
  }
}
