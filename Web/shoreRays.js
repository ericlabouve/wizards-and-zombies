import {regalia,chased} from './ossuaryCast.js'
import {anatomy,chooseAnatomy,weathered} from './ossuary.js'
import * as T from 'three'
import {courtHeight,courtRise} from './orreryHeight.js'
import {enamel} from './guardianFoundry.js'

const {sin,cos,exp,PI,abs,min,max,sqrt,atan2}=Math,tau=PI*2
const {clamp,smoothstep,lerp}=T.MathUtils
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)

// One batch per animal. Skin, shell and the moving parts of each cuirass
// share the same wing hinges, so they stay seated through a power stroke.
const SKIN=0,BELLY=1,IVORY=2,ALLOY=3,TRIM=4,BLACK=5,GLOW=6,EYE=7,
  IRIS=8,GLASS=9,PLATE=10,FIN=11,VENT=12,CORE=13,HORN=14,STREAMER=15,QUILL=16,OPAL=17, BONE=18,MEAT=19,WISP=20,SOFT=21,MEMBRANE=22

function model(lite,kind){
  const sea=kind===0,moon=kind===2
  const positions=[],ink=[],indices=[]
  function grid(cols,rows,material,sample,label=0){
    const first=positions.length/3
    for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
      const u=j/cols,v=i/rows,p=sample(u,v)
      positions.push(p[0],p[1],p[2])
      ink.push(u,v,material,label)
      if(i&&j){
        const e=first+i*(cols+1)+j
        indices.push(e-cols-2,e-cols-1,e,e-cols-2,e,e-1)
      }
    }
  }
  function oval(at,size,m,tilt=0,n=lite?8:12,layer=0){
    grid(n,Math.ceil(n*.64),m,(u,v)=>{
      const x=size[0]*cos(tau*u)*sin(v*PI),y=size[1]*cos(v*PI)
      return [at[0]+x*cos(tilt)-y*sin(tilt),at[1]+x*sin(tilt)+y*cos(tilt),at[2]+size[2]*sin(tau*u)*sin(v*PI)]
    },layer)
  }
  // Parallel transport the profile along the rail. A flattened section
  // gives a knife edge or shell lip, a round one a tendon or wire.
  function sweep(path,m,radius,n=lite?10:17,sides=lite?5:7,ratio=1,axis=[0,1,0],seed=0){
    const curve=new T.CatmullRomCurve3(path.map(p=>V(...p)))
    const side=V(...axis),cross=V(),frames=[]
    for(let i=0;i<=n;i++){
      const t=i/n,point=curve.getPoint(t),tangent=curve.getTangent(t)
      if(abs(side.dot(tangent))>.999)side.set(1,0,0)
      cross.crossVectors(tangent,side).normalize()
      side.crossVectors(cross,tangent).normalize()
      const r=typeof radius==='number'?radius:radius(t)
      frames.push([point,side.clone().multiplyScalar(r),cross.clone().multiplyScalar(r*ratio)])
    }
    grid(sides,n,m,(u,t)=>{
      const [p,a,b]=frames[Math.round(t*n)]
      const x=cos(u*tau),y=sin(u*tau)
      return [p.x+x*a.x+y*b.x,p.y+x*a.y+y*b.y,p.z+x*a.z+y*b.z]
    },seed)
  }
  function rim(x,y,z,r,thickness,m,begin=0,end=tau){
    grid(lite?22:36,lite?4:6,m,(u,v)=>{
      const a=lerp(begin,end,u),b=tau*v,w=r+thickness*cos(b)
      return [x+w*cos(a),y+w*sin(a),z+thickness*sin(b)]
    })
  }
  // A deep keel and a swept leading edge. The trailing edge scallops
  // where the mobile ribs terminate, well behind the stiff shoulder.
  function surface(s,v,side,offset=0){
    const w=abs(s),muscle=exp(-w*w*16.76)
    const front=2.063-.791*w-1.887*w**2.74
    const chord=(3.165+1.047*muscle)*(1-w**1.38)
    const scallop=(sea?-.169*cos(tau*(w-.2)/.117):.063*sin(54*w))*v**3*sin(PI*w)
    const z=front-chord*v+scallop
    const thickness=(.087+.61*muscle+.074*(1-w))*(1-w**4)
    const bulge=Math.max(0,sin(PI*v))**.708*(1.26-.669*v)*thickness
    const center=.12*sin(PI*w)-.113*w**2+.087*sin(v*PI)*(1-w)
      +(sea?.39*w**4-.39*sin(PI*w)*v*v:moon?.28*w**5:.067*w)
    return [s*4.61,center+side*(bulge+offset),z]
  }
  for(const side of [-1,1]){
    grid(lite?54:88,lite?15:28,side>0?SKIN:BELLY,(u,v)=>surface(2*u-1,v,side))
  }
  for(const sign of [-1,1]){
    const mirror=points=>points.map(([x,y,z])=>[sign*x,y,z])
    // Sirocco's horns curl all the way back into spirals. The Moon's
    // blades hook in the same direction but keep a long, open crescent.
    const fin=sea?[[.59,.183,1.614],[1.09,.058,1.975],[1.638,.064,2.092],[2.011,.227,2.145],
      [2.16,.532,2.143],[2.053,.834,2.11],[1.762,1.01,2.092],[1.391,.965,2.16],
      [1.24,.791,2.203],[1.298,.624,2.224],[1.459,.609,2.239],[1.492,.706,2.247],[1.425,.753,2.244]]:
      moon?[[.56,.216,1.716],[1.112,.083,1.936],[1.59,.191,2.05],[1.914,.529,2.075],
        [2.032,.994,1.972],[1.901,1.482,1.912],[1.569,1.775,1.832],[1.176,1.802,1.791],[1.036,1.664,1.847]]:
      [[.472,.163,1.804],[.934,.027,1.996],[1.538,.078,1.945],[2.03,.309,1.861],[2.533,.695,1.599]]
    if(sea)for(const p of fin.slice(1)){
      p[0]=.6+1.32*(p[0]-.6)
      p[1]*=1.54
    }
    sweep(mirror(fin),HORN,t=>.015+(.178+.044*sin(t*PI*2))*(1-t)**(sea?1.45:.76),
      lite?24:38,lite?7:10,.838,[0,1,0])
    if(sea){

      // Streamers grow out of the scallops. The long inner pair trails
      // beneath the stinger while each shorter ray curls over the next.
      for(let j=0;j<6;j++){
        const w=.2+j*.117,length=3.61-2.47*w+.32*(1-j%2)
        grid(4,lite?12:21,STREAMER,(u,v)=>{
          const x=w+.124*v*(1-w)+.027*sin(tau*v)*v
          const width=(.052*(1-v)**3+.008+.009*sin(v*PI)**2)*(1-w*.63)
          const [px,py,pz]=surface(sign*w,.958,-1)
          return [px+sign*4.61*(x-w+(2*u-1)*width),
            py-v*(2.02-.68*w)+.25*v*sin(6*v+j)+.071*sin(u*PI)*(1-v),
            pz-v*length+.27*(2*u-1)*(1-v)]
        },j)
      }
    }
    // A swept dark socket leaves the two glass eyes readable through
    // bright spells. The lid and iris move together when the ray blinks.
    const s=sign,tilt=.398*s
    oval([s*.731,.061,1.622],[.476,.329,.432],sea?SKIN:ALLOY,tilt)
    oval([s*.734,.061,1.862],[.411,.154,.221],BLACK,tilt,16)
    oval([s*.729,.069,1.986],[.332,.097,.127],EYE,tilt,16)
    oval([s*.727,.051,2.081],[.163,.022,.041],IRIS,tilt,14)
    oval([s*.709,.047,2.122],[.026,.024,.014],GLASS,0,8,1)
    sweep(mirror([[.376,.012,2.157],[.583,.09,2.144],[.838,.217,2.043],[1.137,.299,1.893],[1.302,.337,1.371]]),
      sea?IVORY:ALLOY,t=>.009+.078*sin(t*PI)**.53,lite?9:16,6)
    sweep(mirror([[.428,-.09,2.069],[.659,-.072,2.09],[.931,.031,1.977],[1.089,.143,1.81]]),
      sea?FIN:TRIM,t=>.012+.026*sin(t*PI),12,5)
    // Layered grooves taper back under the eyes like the slotted arches
    // of a gill. Their inner ends disappear beneath the mask.
    for(let j=0;j<(sea?7:4);j++){
      const y=-.123-j*(sea?.138:.097),back=j*(sea?.21:.159)
      const ridge=mirror([[.174,y-.122,2.051-back],[.426,y-.053,2.07-back],
        [.731-j*.026,y+.03,1.944-back],[.991-j*.052,y+.157,1.531-back]])
      sweep(ridge,sea?IVORY:ALLOY,t=>.032+.049*sin(t*PI),10,5,1,[0,1,0],9)
      for(const p of ridge){p[1]-=.029;p[2]+=.062}
      sweep(ridge,sea?GLOW:TRIM,t=>.003+(sea?.036:.022)*sin(t*PI),10,4,1,[0,1,0],9)
    }
    // Pleated folds of baleen run the length of Sirocco's keel.
    // The cut brass gills on the twins run across it.
    if(sea){
      for(let j=0;j<8;j++){
        const pleat=Array.from({length:9},(_,i)=>{
          const t=i/8,w=.021+.028*j+(.026+.027*j)*sin(PI*t)+.013*j*t
          return surface(s*w,.059+.039*j+(.876-.053*j)*t,-1,.026)
        })
        sweep(pleat,SOFT,t=>.005+.053*sin(PI*t)**.64,lite?10:16,5,.61,[1,0,0])
      }
    }else for(let j=0;j<5;j++){
      const v=.281+j*.061
      const arch=[]
      for(let i=0;i<6;i++)arch.push(surface(s*(.034+i*.029),v+.044*sin(i*PI/5),-1,.016))
      sweep(arch,VENT,t=>.057*sin(PI*t)**.48+.002,9,5,1.32,[0,0,1])
      arch.forEach(p=>{p[1]-=.023;p[2]+=.036})
      sweep(arch,TRIM,t=>.026*sin(PI*t)**.44+.001,9,4,1,[0,1,0],9)
    }
    // The wing root meets a row of articulated armour leaves. Tips
    // stay free to bend. Each leaf carries its own bevel and rivet.
    if(!sea){
      for(let j=0;j<7;j++){
        const start=.155+j*.108
        for(const side of [-1,1]){
          const leaf=(u,t)=>{
            const s=start+.101*u+.051*t
            const v=.042+(.631-.32*start+.065*sin(u*PI))*t
            const lift=.031+.061*sin(u*PI)*sin(t*PI)
            return surface(sign*s,v,side,lift)
          }
          grid(lite?4:8,lite?6:11,PLATE,leaf,j)
          if(j<5){
            const pin=leaf(.68,.183)
            pin[1]+=.024*side
            oval(pin,[.048,.038,.048],TRIM,0,6,9)
          }
        }
      }
    }
    // Two overlapping fans attached to the pectoral fins. Sirocco has
    // rounded nacre scales. The twins end in swept, folded knife blades.
    for(let tier=0;tier<2;tier++){
      const count=tier?12:16
      for(let j=0;j<count;j++){
        const q=j/(count-1),w=.184+.742*q
        const [x,y,z]=surface(w,tier?.036:.204,-1)
        const length=(tier?.72:1.49)*(.81+.21*sin(PI*q)+.12*(j%2))
        grid(4,lite?5:8,QUILL,(u,v)=>{
          const h=u*2-1
          const width=(tier?.225:.192)*(sea?sqrt(1-v*v):(1-v**1.36))
          const reach=length*v
          const curl=sea?.431:moon?.68:.912
          const offset=reach*(.212+.782*q)-curl*v**3*(1.06-q)*(tier?.47:1.)
          return [sign*(x+offset+h*width),
            y-reach*(1.05-.376*q)+.291*q*v**3+(.08*h+.22*abs(h))*width,
            z-reach*(.66+.64*q)+(.39*(1-abs(h))-.29*h)*width]
        },tier)
      }
    }
    const edge=Array.from({length:16},(_,i)=>surface(sign*(.182+i*.817/15),.019,1))
    sweep(edge,sea?IVORY:ALLOY,t=>.017+.078*(1-t)**.817,lite?17:27,6,.914)
    // Dorsal vanes follow the spine back from the eyes.
    for(let i=0;i<(sea?3:4);i++){
      const x=.251+i*.156,z=1.262-i*.197
      sweep(mirror([[x,.433,z],[x+.063,.722,z-.236],[x+.176,.855-i*.084,z-.893],[x+.262,.693-i*.074,z-1.645]]),
        sea?FIN:ALLOY,t=>.173*sin(PI*(.171+.829*t))**.675+.004,10,6,.481)
    }
  }

  // The brow tapers into a keel mask above a soft black mouth.
  for(const sign of [-1,1]){
    grid(lite?7:11,lite?12:19,sea||!moon?IVORY:PLATE,(u,v)=>{
      const w=.024+.386*(1-exp(-v*5))+.097*sin(v*PI)
      const x=u*w
      const z=2.361-.683*v*v-.151*u**1.37-.286*v**5-.727*(1-v)**5
      const y=-.621+1.464*v+.166*u*(1-v)
      return [sign*x,y,z]
    },-1)
    const lip=[[0,-.284,2.016],[.349,-.246,2.021],[.563,-.169,1.901],[.906,-.036,1.673]]
    sweep(lip.map(([x,y,z])=>[x*sign,y,z]),BLACK,t=>.046*(1-t)**.613+.008,13,7,.826)
    sweep(lip.map(([x,y,z])=>[x*sign,y-.073*(1-x),z-.053]),sea?IVORY:TRIM,t=>.021*(1-t)**.731+.005)
    sweep([[0,.672,1.766],[sign*.287,.607,1.819],[sign*.58,.376,1.993],[sign*.916,.267,1.91]],
      sea?IVORY:ALLOY,t=>.119-.064*t,12,7)
  }
  sweep(Array.from({length:13},(_,i)=>{const v=i/12;return [0,-.621+1.464*v,2.363-.683*v*v-.286*v**5-.727*(1-v)**5]}),sea?IVORY:TRIM,t=>.011+.016*t,18,5)
  if(sea){
    // Support the last folds with a deep throat under the soft palate.
    oval([0,-.47,.517],[.649,.602,.873],SKIN,0,20)
    // A tall nacre keel whose luminous seams repeat the fluting of the gills.
    for(let s of [-1,1]){
      sweep([[s*.094,.362,1.967],[s*.182,.787,1.612],[s*.321,1.06,1.057],[s*.571,1.358,.083]],
        IVORY,t=>.128*(1-t)**.758+.007,14,7,.54,[1,0,0])
    }
    // A drop of luminous seawater set in a cradle of nacre.
    oval([0,.309,2.156],[.207,.207,.193],OPAL,0,18)
    rim(0,.309,2.215,.201,.024,TRIM)
    for(const s of [-1,1]){
      sweep([[0,-.346,2.149],[s*.25,.121,2.27],[s*.25,.467,2.136],[s*.061,.693,1.986]],
        TRIM,t=>.007+.034*sin(t*PI),12,5)
    }
    oval([0,.827,.415],[.183,.13,.399],GLASS)
  }else{
    // The little captive sun and moon are bolted into their brow plates.
    // A cast fan of rays and a crescent give different silhouettes.
    const y=.452,z=2.021
    oval([0,y,z-.093],[.416,.407,.27],BLACK,0,16)
    rim(0,y,z+.081,.381,.049,TRIM)
    rim(0,y,z+.127,.283,.021,ALLOY)
    rim(0,y,z+.135,.258,.011,GLOW)
    oval([0,y,z+.104],[.247,.247,.121],CORE,0,18)
    if(moon){
      rim(0,y,z+.193,.194,.034,GLOW,.782,4.861)
    }else{
      for(let j=-7;j<=7;j++){
        const a=j*.201
        const h=1.604-(abs(j)%2)*.613-abs(j)*.048
        sweep([[.421*sin(a),y+.291*cos(a),1.613],[.639*sin(a),y+.591*cos(a),1.643],
          [1.173*h*sin(a),y+h*cos(a),1.353]],TRIM,t=>.005+.106*(1-t)**1.19,7,5,.631,[1,0,0])
        if(j%2===0)oval([.62*sin(a),y+.605*cos(a),1.713],[.059,.079,.046],GLOW,-a,6)
      }
    }
    for(let j=0;j<12;j++){
      const a=j*tau/12
      oval([.329*cos(a),y+.329*sin(a),z+.11],[.023,.025,.027],TRIM,0,6)
    }
    for(const sign of [-1,1]){
      sweep([[sign*.101,.763,.793],[sign*.522,.741,.659],[sign*.922,.536,.276],
        [sign*.882,.337,-.532],[sign*.227,.371,-1.404]],ALLOY,.087,19,6)
    }
    // A second face of the instrument is visible from the shared camera.
    oval([0,.834,.184],[.582,.189,.618],BLACK,0,22)
    for(let j=0;j<3;j++){
      grid(lite?23:37,5,j===1?GLOW:TRIM,(u,v)=>{
        const a=u*tau,b=v*tau,r=.464-.084*j+.029*cos(b)
        return [r*cos(a),.961+.034*j+.032*sin(b),.184+r*sin(a)]
      })
    }
    oval([0,1.011,.184],[.261,.095,.268],CORE,0,16,-2)
    for(let j=0;j<12;j++){
      const a=j*tau/12
      oval([.498*cos(a),.958,.184+.498*sin(a)],[.053,.073,.053],ALLOY,0,7)
    }
  }
  // Dorsal pinion, rudder and tapered trailing stinger.
  grid(9,10,FIN,(u,v)=>[(u-.5)*.046*(1-v),.231+.839*v*sin(PI*u)**.747,-.486-1.373*u-.487*v])
  const tail=[[0,.019,-1.21],[0,.097,-2.12],[0,.003,-3.19],[0,-.103,-5.333],[0,-.214,-7.263]]
  sweep(tail,sea?FIN:BLACK,t=>.021+.179*(1-t)**2.67,lite?25:43,8)
  if(!sea){
    for(let j=0;j<15;j++){
      const z=-1.819-.326*j,w=.179*(1-j/18)**1.311+.042
      oval([0,.094-.019*j,z],[w,w,.097],j%4===1?TRIM:ALLOY,0,8)
    }
    sweep([[0,-.172,-6.887],[0,-.221,-7.265],[0,-.143,-7.871]],TRIM,t=>.018+.173*sin(t*PI),10,4,.341,[1,0,0])
  }else{
    for(const s of [-1,1]){
      sweep([[s*.449,.037,-1.134],[s*.573,.112,-1.924],[s*.686,.267,-2.717],
        [s*1.046,.021,-4.276],[s*1.243,-.212,-5.609]],GLOW,t=>.041*(1-t)+.011,31,4)
      oval([s*1.243,-.212,-5.609],[.047,.052,.114],GLASS,0,7)
    }
  }
  // The skeleton shares the wing deformation with its living counterpart.
  // Each phalanx has a swollen knuckle and its own broken trailing edge.
  const spine=[[0,.44,1.74],[0,.49,.85],[0,.33,-.22],[0,.14,-1.13],[0,.081,-2.31]]
  sweep(spine,BONE,t=>.186-.116*t,16,7)
  sweep([[0,-.29,2.04],[0,-1.171,1.027],[0,-1.422,.276],[0,-.789,-.754],[0,.013,-1.67]],
    BONE,t=>.04+.104*sin(PI*t),15,6,.7,[1,0,0])
  for(let j=0;j<17;j++){
    const z=1.338-.301*j,h=.47/(1+exp(-3*(z+.64)))+.047
    const r=.169-.0057*j
    oval([0,h,z],[1.56*r,.97*r,.123],BONE,0,7)
  }
  for(const s of [-1,1]){
    const mirror=path=>path.map(([x,y,z])=>[s*x,y,z])
    // Deep orbit and hooked jaw; the iris burns well inside the rim.
    oval([s*.742,.059,1.739],[.458,.278,.312],BONE,s*.32)
    oval([s*.742,.059,1.919],[.39,.196,.215],BLACK,s*.32)
    oval([s*.742,.059,2.117],[.157,.127,.052],WISP,s*.32,12)
    for(let j=0;j<6;j++){
      const x=.245+.115*j,y=-.113+.033*j,z=2.073-.012*j
      sweep(mirror([[x,y,z],[x+.018,y-.09,z+.039],[x-.037,y-.19-.064*cos(j*3.2),z+.003]]),
        BONE,t=>.054*(1.01-t),5,5)
    }
    // Transverse ribs descend to the sternum. Some snap short of the keel.
    for(let j=0;j<10;j++){
      const f=j/9,z=1.54-2.87*f,h=.47/(1+exp(-3*(z+.64)))+.03
      const w=(.981+.349*sin(PI*f))*(1-.49*f*f)
      const path=[[0,h,z],[w*.521,h+.147*w,z-.046],[w,.111,z-.118],
        [w*.87,-.487*w,z-.198],[.49*w,-1.017*w,z-.29],[.049,-1.182*w+.58*f*f,z-.363]]
      const breakAt=(j+kind*3+s+1)%6===2
      if(breakAt)path.length=4
      sweep(mirror(path),BONE,t=>(.092-.036*f)*(.84+.25*cos(6*t))*(breakAt?1-.74*t:1),lite?8:13,6,.79)
      if(sea){
        const ridge=path.slice(2).map(([x,y,z])=>[x,y-.008,z+.068])
        sweep(mirror(ridge),WISP,t=>.009+.018*sin(t*PI),7,4,1,[0,1,0],1)
      }
      if((j+s+kind)%3===0){
        sweep(mirror([[w*.96,.17,z],[w,-.22,z-.13],[w*.839,-.64*w,z-.2],
          [w*.91,-w*(.811+.3*f),z-.328]]),MEAT,t=>.013+.111*(1-t)**.63,8,5,.61)
      }
    }
    sweep(mirror([[.244,.37,1.594],[.611,.484,1.436],[.942,.333,.786],
      [.851,.236,.191],[.433,.331,-.486]]),MEAT,t=>.017+.161*sin(t*PI)**.67,12,6)
    const spar=w=>surface(s*w,.058,0)
    sweep([.115,.24,.42,.65,.85,.991].map(spar),BONE,t=>.032+.136*(1-t),17,7)
    const spars=[]
    for(let j=0;j<12;j++){
      const a=j/11,w=.176+.797*a,root=spar(w)
      const split=sin(j*13.7+s*3.328+kind*4.95)
      const u=sea?.15:moon?.39:.6
      const length=(1.91+.481*sin(PI*a))*(1-.519*a)*(split<-.86?.53:1)
      const rail=[root,[root[0]+s*(.09+.17*a),root[1]-.17,root[2]-.52],
        [root[0]+s*(.32+.51*a),root[1]-.603*length,root[2]-1.251],
        [root[0]+s*(.34+1.02*a-u*(1-a)),root[1]-length,root[2]-2.06+.307*split]]
      sweep(rail,BONE,t=>.007+.074*(1-t)**.653+.029*exp(-262*(t-.43)**2),lite?7:11,5,.8)
      oval(root,[.107,.092,.096],j%4?BONE:MEAT,0,6)
      const curve=new T.CatmullRomCurve3(rail.map(p=>V(...p)))
      spars.push(curve)
      if(j===0||split<-.8)continue
      // Stretch between neighbouring bones. A chipped hem and small holes
      // leave strips of blue-green film clinging to the spar.
      const prev=spars[j-1]
      grid(lite?5:10,lite?7:13,MEMBRANE,(u,v)=>{
        const h=(sea?.93:.73)+.24*split-.32*sin(u*PI)+.057*cos(j+u*18.)
        const t=v*clamp(h,.18,.98)
        const p=curve.getPoint(t).lerp(prev.getPoint(t),u)
        return [p.x,p.y+.071*sin(u*PI),p.z-.044*sin(PI*v)]
      },j)
    }
    if(!sea){
      // The gears seat on the shoulders between the first three bones.
      const x=s*1.49,y=-.27,z=1.297
      rim(x,y,z,.295,.038,BONE)
      rim(x,y,z,.375,.019,BONE)
      for(let i=0;i<9;i++){
        const a=i*tau/9
        sweep([[x,y,z],[x+.154*cos(a),y+.154*sin(a),z+.029],
          [x+.38*cos(a),y+.38*sin(a),z]],BONE,t=>.039-.026*t,4,4)
      }
      oval([x,y,z+.052],[.083,.083,.056],WISP,0,8,1)
    }
  }

  regalia(sea?'sirocco':moon?'moon':'sun',lite,(part,alloy,horn)=>{
    const first=positions.length/3
    const {position}=part.attributes
    for(let i=0;i<position.count;i++){
      positions.push(position.getX(i),position.getY(i),position.getZ(i))
      ink.push(alloy,-1,horn?HORN:FIN,-3)
    }
    for(const id of part.index.array)indices.push(first+id)
  })
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('ink',new T.Float32BufferAttribute(ink,4))
  const live=new Set([SKIN,BELLY,EYE,IRIS,QUILL,VENT,SOFT,STREAMER])
  anatomy(g,indices,i=>{
    const m=ink[i*4+2],mark=ink[i*4+3]
    if(live.has(m)||(m===PLATE&&mark>=0)||(m===GLASS&&mark===1))return -1
    if(mark===9&&(m===TRIM||m===GLOW||m===IVORY||m===ALLOY))return -1
    return m>=BONE?1:0
  })
  g.computeVertexNormals()
  g.boundingSphere=new T.Sphere(V(0,0,-1.716),7.86)
  return g
}

const vertex=`
  attribute vec4 ink;
  uniform vec4 motion,bend;
  varying vec4 feature;
  varying vec3 rest,world,N;
  mat2 roll(float a){
    float c=cos(a),s=sin(a);
    return mat2(c,s,-s,c);
  }
  void hinge(inout vec3 p,inout vec3 n,float x,float angle){
    float side=sign(p.x);
    float weight=smoothstep(x-.344,x+.344,abs(p.x));
    mat2 m=roll(side*angle*weight);
    p.x-=side*x;
    p.xy=m*p.xy;
    p.x+=side*x;
    n.xy=m*n.xy;
  }
  void main(){
    vec3 p=position,n=normal;
    float t=motion.x,wind=motion.y,strike=motion.z,life=motion.w;
    float fin=abs(p.x);
    float phase=t*1.96+.327*p.z;
    float sway=life*(1.-.418*wind)*(1.-.896*strike);
    if(ink.z==7.||ink.z==8.||ink.w==1.&&ink.z==5.||ink.w==1.&&ink.z==9.){
      p.y=mix(p.y,.048+.358*(abs(p.x)-.71),bend.y*.923);
    }
    if(ink.z==14.&&p.z>1.9){
      p.x+=sign(p.x)*(.066*sin(phase)+.097*wind)*smoothstep(1.91,2.99,p.z);
      p.y+=.11*sin(phase-.6)*smoothstep(1.9,2.98,p.z);
    }
    if(ink.z==15.){
      float wave=phase*1.37+ink.w*.65-2.74*ink.y;
      p.x+=sign(p.x)*.21*sin(wave)*ink.y*life;
      p.y+=.38*cos(wave)*ink.y*life;
    }
    // Successive, delayed joints preserve the length of the wing during
    // a bank. The last rays of the fin recover behind the leading edge.
    float fold=bend.z;
    hinge(p,n,3.433,sway*.312*sin(phase-2.41)+.147+.126*wind-.43*strike+.246*fold);
    hinge(p,n,2.282,sway*.298*sin(phase-1.613)+.082+.341*wind-.392*strike+.643*fold);
    if(ink.z!=14.)hinge(p,n,1.122,sway*.271*sin(phase-.631)+.041+.297*wind-.194*strike+.269*fold);
    // Tuck only the inward wing. When the blade origins are close
    // together this keeps both heads and both casting lanes visible.
    float tuck=max(.0,sign(p.x)*bend.w)*max(.0,abs(p.x)-1.073);
    p.x-=sign(p.x)*.868*tuck;
    p.z-=.913*tuck;
    p.y+=.166*tuck;
    float keel=exp(-fin*fin*2.14);
    p.y+=keel*.037*sin(t*2.09+.553*p.z)*life;
    if(p.z< -1.08){
      float length=-1.08-p.z;
      float trail=length*smoothstep(1.079,2.55,-p.z);
      float wave=t*1.883+.913*p.z;
      p.x+=trail*.213*sin(wave)*life;
      p.y+=trail*(.108*cos(wave*.84)*life+.107*wind+.074*strike+.389*fold);
      p.z+=trail*.113*fold;
    }
    feature=ink;
    rest=position;
    N=mat3(modelMatrix)*n;
    world=(modelMatrix*vec4(p,1.)).xyz;
    // The head follows the actual court at the root. Let only a low
    // wingtip or tail skim an uphill step, with a soft landing.
    if(world.y<4.84){
      vec2 ground=world.xz;
      float floorY=${courtRise};
      float contact=max(.0,floorY+.448-world.y);
      world.y+=contact*contact/(.421+contact);
    }
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
  }
`
const fragment=`
  ${weathered}
  ${chased}
  uniform float revolutions;
  uniform sampler2D enamel;
  uniform vec4 motion,bend;
  uniform vec3 glow,metal,shell,hide;
  uniform float species,fade;
  varying vec3 rest,world,N;
  varying vec4 feature;
  float ridge(float d,float w){
    float aa=max(fwidth(d),.0001);
    return 1.-smoothstep(w-aa*.35,w+aa*.7,abs(d));
  }
  float sharp(float a,float k){return exp(-abs(a)*k);}
  void main(){
    bool sea=species<.5,moon=species>1.5;
    float now=motion.x,wind=motion.y,strike=motion.z,life=motion.w;
    float type=floor(feature.z+.5),u=feature.x,v=feature.y;
    float w=abs(rest.x)/4.61;
    vec3 view=normalize(cameraPosition-world);
    vec3 n=normalize(cross(dFdx(world),dFdy(world)));
    vec3 smoothN=normalize(N);
    smoothN*=dot(smoothN,n)<0.?-1.:1.;
    n=normalize(mix(n,smoothN,type<1.5?.242:.718));
    vec2 p=rest.xz+rest.y*vec2(-.371,.913);
    vec4 salt=texture2D(enamel,p*.684);
    vec4 damage=texture2D(enamel,p*vec2(2.072,1.51)+salt.r*.106);
    #ifdef LITE
      vec4 grain=damage;
    #else
      vec4 grain=texture2D(enamel,p*vec2(.73,7.6)+damage.r*.23);
    #endif
    float fleck=.473*salt.r+.326*damage.r+.201*grain.r;
    float edge=pow(1.-clamp(dot(view,n),0.,1.),2.59);
    float sunward=max(0.,dot(n,normalize(vec3(.517,.853,.422))));
    vec3 r=reflect(-view,n);
    float glint=sharp(r.y-.161,27.);
    float key=pow(max(.0,dot(r,vec3(-.612,.597,.518))),15.);
    float catchLight=pow(max(.0,dot(r,vec3(.216,.189,.956))),41.);
    float iridescence=.5+.5*cos(9.42*(1.-edge)+4.9*fleck+2.078*w);
    float charge=.93*wind+1.23*strike;
    float beat=.73+.27*sin(2.91*now+rest.z*.914-7.176*w);
    float fire=(.761+.278*beat+1.413*charge)*life;
    vec3 pearl=mix(shell*vec3(.71,.917,1.018),shell,iridescence);
    vec3 shade=hide;
    vec3 emission=vec3(0.);
    float polish=.19,alloy=.0;
    if(type<1.5){
      float along=min(v,1.-v);
      float crease=sin(47.124*pow(max(.0001,w),.83)-5.473*v+1.32*v*v);
      float rib=ridge(crease,.096)*smoothstep(.148,.387,w);
      float mantle=smoothstep(.117,.381,w);
      float spot=smoothstep(.472,.761,fleck+.091*salt.b);
      float muscles=.5+.5*cos(25.97*w-2.61*v+salt.r*1.427);
      float back=1.-smoothstep(.011,.097,along);
      float silk=(.18+.371*fleck+.153*muscles);
      float ventral=exp(-w*w*6.37)*type;
      vec3 fin=mix(hide,shell,(sea?.103:.079)*muscles+.071*spot);
      fin=mix(fin,glow*.187,sea?.164+.531*spot:.084+.171*spot);
      fin+=.026*salt.g*glow;
      shade=mix(fin,pearl*.763,ventral*.8+back*.137);
      shade*=.51+.79*silk;
      float ridges=(.031+.071*beat+.063*charge)*rib;
      emission+=glow*fire*(ridges+.216*sharp(along-.013,167.)+.053*back);
      // Mother-of-pearl, broken chevrons and a double inlaid hem.
      float curl=length(vec2(rest.x*.919,rest.z-.487));
      float arc=ridge(curl-1.221,.012)+.61*ridge(curl-1.162,.009);
      float fillet=ridge(along-.074,.007)+ridge(along-.098,.002);
      float line=clamp(.71*arc+.76*fillet,.0,1.);
      shade=mix(shade,metal,line*.913);
      alloy=line;
      if(sea){
        float pores=sharp(v-.293-.031*sin(22.7*w),5.4)*salt.b*mantle;
        float thread=sharp(v-.23-.089*sin(w*9.),133.)+.64*sharp(v-.701-.031*sin(w*18.),145.);
        float resin=sharp(fleck-.43,51.)*damage.r*salt.r;
        emission+=glow*fire*(pores*.759+spot*spot*.083+rib*.064+.188*thread+.233*resin);
        float belly=type*(1.-smoothstep(.19,.89,w));
        float curlLight=.5+.5*cos(13.*w-5.*v+1.8*salt.g+.91*now);
        shade=mix(shade,pearl*(.368+.49*silk),.19+.64*belly);
        shade+=glow*.042*iridescence;
        emission+=glow*fire*belly*(.066+.179*curlLight+.113*spot);
      }
      polish=.391;
    }else if(type<2.5||type==21.){
      shade=pearl*(.497+.611*fleck-.106*salt.g-.224*damage.b);
      polish=.367;
    }else if(type==17.){
      float sheen=sharp(r.y-.21,3.6);
      shade=mix(pearl,vec3(.71,.517,.329),.431);
      emission=vec3(.51,.398,.26)*(.296+.63*sheen)+glow*edge*.38;
      polish=.961;
    }else if(type==3.||type==4.||type==14.){
      alloy=1.;
      shade=metal*(type==4.?.911:type==14.?.367:.213);
      polish=type==4.?.933:.667;
      if(type==14.){
        float band=ridge(fract(v*7.+.21*sin(u*12.566))-.5,.046);
        float line=ridge(sin(18.85*u),.196);
        if(sea||moon){
          shade=mix(sea?pearl:vec3(.26,.43,.653),metal,.77*band+.19*line);
          emission+=fire*mix(vec3(.84,.65,.491),glow,moon?.93:.174)*
            (.072+.24*edge+.133*line)*(1.-band);
          if(moon)emission+=glow*fire*(.37+.26*fleck)*sin(3.14159*v);
        }else shade*=.63+1.56*band+.47*line;
        polish=.94;
      }
    }else if(type==5.||type==12.){
      shade=vec3(.003,.004,.007);
      polish=.091;
      if(type==12.)emission+=glow*.214*fire*(.384+.616*beat);
    }else if(type==6.||type==9.){
      shade=pearl*.39;
      emission=glow*fire*(type==9.?2.31:.826);
      polish=.63;
    }else if(type==7.||type==8.){
      shade=vec3(.003,.006,.009);
      emission=glow*fire*(type==8.?2.81:.013);
      polish=.76;
    }else if(type==10.){
      float along=min(u,1.-u);
      float margin=min(along,min(v,1.-v));
      float lip=ridge(margin-.037,.029);
      float engraving=ridge(v-.794+.273*along,.012)+ridge(v-.823+.273*along,.006);
      shade=mix(pearl*(.087+.139*fleck),metal,.181);
      if(feature.w<0.)shade=pearl*.516;
      else{
        vec2 local=vec2((u-.68)*.48,v-.183);
        float orbit=length(local);
        float bezel=ridge(orbit-.099,.013)+.57*ridge(orbit-.124,.004);
        float flute=sin(18.85*u+1.331*v);
        float hatch=sharp(flute,17.)*smoothstep(.27,.44,v)*(1.-smoothstep(.644,.77,v));
        float trim=clamp(lip+.731*bezel+.493*hatch,.0,1.);
        float vein=smoothstep(.101,.349,v)*(1.-smoothstep(.76,.841,v));
        shade=mix(shade,hide,.423*vein+.097*cos(feature.w*3.141593));
        shade=mix(shade,metal,.66*trim);
        emission=glow*fire*(.161*engraving+.396*sharp(v-.963,61.)+.049*bezel);
      }
      alloy=.57+.371*lip;
      polish=.671;
    }else if(type==11.){
      shade=mix(hide,glow*.091,salt.r);
      emission=glow*.314*edge*fire;
    }else if(type==15.){
      float spine=sharp(u-.5,12.);
      shade=mix(hide,pearl,.23+.76*spine);
      emission=glow*fire*(.067+.23*spine+.39*pow(v,6.)+.17*edge);
    }else if(type==16.){
      float fold=abs(u-.5);
      float trim=ridge(fold-.441,.036)+.61*ridge(fold,.034);
      float shine=sharp(v-.68+.18*fold-.16*sin(4.7*rest.x+.92*now),14.);
      float barb=sin(v*47.+fold*14.)*.37;
      if(sea){
        vec3 silk=mix(vec3(.097,.387,.412),vec3(.584,.398,.756),iridescence);
        shade=mix(silk,pearl,.17+.43*fold+.17*feature.w);
        emission=fire*(glow*(.031+.037*barb)+silk*(.073+.23*shine));
      }else{
        alloy=.87;
        shade=mix(hide,metal,.146+.619*v+.16*feature.w+.19*trim);
        emission=fire*metal*(.047*trim+.286*shine+.16*pow(v,5.));
      }
      shade*=.53+.47*fleck+.38*step(.5,u)+.07*barb;
      polish=.82;
    }else{
      // A black glass eclipse, rimmed in running fire.
      vec2 face=feature.w<0.?vec2(rest.x,rest.z-.184)/.259:vec2(rest.x,rest.y-.452)/.247;
      float ring=length(face);
      float spoke=.5+.5*sin(13.*atan(face.y,face.x)-now*.936);
      float flare=sharp(ring-.713,12.7);
      float contact=sharp(ring-.776,39.);
      shade=vec3(.007,.005,.013);
      emission=glow*fire*(moon?.013:contact*2.741+flare*(.796+.742*spoke));
      if(moon&&feature.w<0.)emission+=glow*fire*sharp(ring-.731,28.);
      polish=.091;
    }
    float tarnish=smoothstep(.44,.736,fleck+.16*salt.g+.139*damage.b);
    vec3 verdigris=mix(vec3(.009,.034,.039),vec3(.056,.018,.008),grain.r);
    shade=mix(shade,verdigris,alloy*tarnish*.587);
    shade*=1.-.314*damage.b*alloy-.234*salt.g*alloy;
    vec3 high=mix(vec3(.49,.737,.816),metal,alloy);
    float wet=polish*(.261+.839*grain.a+.321*grain.r);
    vec3 bright=high*wet*(.264*glint+key*1.21+catchLight*1.32+.301*edge);
    vec3 oxide=mix(vec3(.091,.044,.016),vec3(.051,.097,.131),moon?.95:.217);
    float scratch=smoothstep(.321,.69,grain.r)*damage.g+.19*grain.g;
    bright+=alloy*(.296*scratch*oxide+.161*glint*vec3(.977,.882,.773))*wet;
    shade*=1.-.217*alloy*scratch;
    vec3 col=shade*(.177+.573*sunward+.153*max(0.,n.z))+.748*bright;
    col+=glow*.094*edge*(.423+beat)*life;
    col+=emission;
    if(revolutions>=1.&&type!=13.){
      float fracture=max(salt.g,faults(p,fleck));
      float density=.277+.658*sunward+.149*edge;
      if(type==20.){
        float iris=length(vec2(abs(rest.x)-.742,(rest.y-.059)*1.126));
        col=feature.w>.5?glow*fire*.53:wisp*fire*(.073+2.31*exp(-183.*iris*iris));
      }else if(type==5.){
        col=vec3(.006,.003,.009)+.021*bright;
      }else if(type==6.||type==9.||type==17.){
        col=type==17.?col*.81*life:glow*fire*.32+.16*bright;
      }else if(type==22.){
        float tatter=sin(8.*u+feature.w)*sin(19.*v+salt.r)+.74*salt.r;
        if(tatter>1.11&&v>.19)discard;
        vec3 film=mix(sinew(fleck,u*52.),vec3(.059,.314,.347),sea?smoothstep(.21,.71,v+.22*tatter):.08);
        col=film*density+.16*bright+.13*glow*fracture*fire;
      }else if(type==19.||type==11.){
        col=sinew(fleck,49.*u)*density+.127*bright;
      }else if(type==18.||type==2.||type==10.){
        col=chalk(fleck,fracture)*density+.27*bright;
      }else{
        col=bronze(fleck,fracture)*density+.41*bright;
        if(type==14.)col+=.31*chalk(fleck,fracture)*density+glow*(.106+.49*fracture+.21*edge)*fire;
      }
    }
    if(feature.w< -2.5)col=regaliaColor(u,rest,n,view,fleck,revolutions,now);
    col+=glow*(.047*wind+.09*strike)*(.07+.631*edge+.329*fleck);
    col=mix(col,vec3(1.38,.248,.098),clamp(bend.x*.617,.0,.837));
    if(fade>0.){
      float erosion=1.22-.383*w-.043*abs(rest.z)+.271*(salt.r-.61)-fade*1.39;
      if(erosion<0.)discard;
      col+=glow*sharp(erosion,26.)*.761;
    }
    gl_FragColor=vec4(col,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

function turn(a,b,t){
  if(t===1)return b
  return a+t*atan2(sin(b-a),cos(b-a))
}
export function shoreRays(scene,lite){
  const texture=scene.getObjectByName('The Bell Prior • relics and vestments')?.material.enamel??enamel()
  function animal(name,kind,glow,metal,shell,hide){
    const material=new T.ShaderMaterial({
      defines:lite?{LITE:1}:{},vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide,
      uniforms:{
        fade:{value:0},revolutions:{value:0},
        enamel:{value:texture},motion:{value:new T.Vector4()},bend:{value:new T.Vector4()},
        species:{value:kind},glow:{value:new T.Color(glow)},metal:{value:new T.Color(metal)},
        shell:{value:new T.Color(shell)},hide:{value:new T.Color(hide)}
      }
    })
    material.map=texture
    material.userData.flat=true
    const ray=new T.Mesh(model(lite,kind),material)
    ray.name=name
    ray.userData.levelOnSlope=true
    ray.visible=false
    scene.add(ray)
    return ray
  }
  const sirocco=animal('Sirocco',0,0x39efd8,0x97b4b9,0xe0f8f1,0x07343d)
  const sun=animal('The Syzygy • Sun',1,0xff8423,0xedae60,0xebc483,0x30181a)
  const moon=animal('The Syzygy • Moon',2,0x9bbdff,0xb3bad5,0x524e75,0x0a0e24)
  let locked=false,rejoin=0,dx=0,dz=0,heading=0,inner=0,stopped=true
  return d=>{
    const time=d[10],state=d[1850],stage=d[1990],p=clamp(d[1857]||0,0,1)
    const visible=state!==8&&state!==10&&state!==11
    sirocco.visible=visible&&stage===2
    sun.visible=moon.visible=visible&&stage===4
    if(!sun.visible){locked=false;stopped=true}
    if(!sirocco.visible&&!sun.visible)return
    const base=d[1992]||1,dead=state===7?smoothstep(p,0,1):0
    const size=base*max(.001,1-smoothstep(dead,.416,1))
    const awake=state<2?0:state===2?smoothstep(p,0,.591):1
    const stun=state===6?sin(p*PI):0
    const wind=state===4?smoothstep(p,0,.849):state===5?1-smoothstep(p,0,.27):0
    const strike=state===5?sin(PI*smoothstep(p,0,.787)):0
    const x=d[1851],z=d[1852],yaw=atan2(d[1853],d[1854])
    const arrive=state===12?1-smoothstep(p,.84,1):0
    const active=sun.visible&&d[3233]===9&&(state===4||state===5)
    if(active){
      dx=d[3415]-x;dz=d[3416]-z
      heading=atan2(d[3240],d[3241])
      const across=dx*cos(heading)-dz*sin(heading)
      inner=Math.sign(across)*(1-.73*smoothstep(abs(across)/base,2.56,6.9))
      locked=true;stopped=false
    }else if(locked){
      // The simulation releases the moon coordinates on recovery. Keep
      // the last local offset just long enough to join the moving orbit.
      locked=false;rejoin=time
    }
    const split=active?(state===4?smoothstep(p,0,.12):1):
      !stopped&&time>=rejoin?1-smoothstep(time-rejoin,0,.241):0
    if(!active&&!split)stopped=true
    const orbit=time*1.6
    for(let k=0;k<=(moon.visible?1:0);k++){
      const m=k?moon:stage===2?sirocco:sun
      const u=m.material.uniforms,cycle=time+k*1.463
      const blink=(cycle+1.41)%5.7
      const lid=max(1-awake,dead,smoothstep(blink,0,.049)*(1-smoothstep(blink,.083,.198)))
      const life=awake*(1-dead)
      u.motion.value.set(cycle,wind,strike,life)
      u.fade.value=dead
      u.revolutions.value=d[3456]||0
      chooseAnatomy(m.geometry,d[3456]>=1)
      u.bend.value.set(clamp(d[1863]*3.74,0,1),lid,1-awake+dead+.433*stun,inner*split*(k?-1:1))
      const drift=(.174*sin(cycle*2.081)+.119*wind-.244*strike-.387*stun)*(1-arrive)
      let lift=lerp(1.09,2.45+drift,awake)-.721*dead
      let tx=x,tz=z,angle=yaw
      if(moon.visible){
        tx+=lerp(k?1.75*cos(orbit):0,k?3.3:-2.25,arrive)*size
        tz+=k?1.75*size*sin(orbit)*(1-arrive):0
        if(k){
          tx=lerp(tx,x+dx,split);tz=lerp(tz,z+dz,split)
          lift+=lerp(1.986,1.27,arrive)
          angle+=.671*cos(orbit)
        }
        lift=lerp(lift,2.45,split)
        angle=turn(turn(angle,0,arrive),heading,split)
      }
      m.position.set(tx,courtHeight(tx,tz)+(d[1993]||0)+size*lift,tz)
      const bank=(k?.317:.127)*sin(orbit+k*PI)+.213*stun
      const pitch=state===9?-.46:-.108+(moon.visible?.166:.114)*wind+.223*strike+.093*stun-.046*cos(cycle*2.081)
      m.rotation.set(lerp(pitch,.673,arrive),angle,(bank*(1-split)*(1-.43*strike)+dead*(k?-1.24:1.24))*(1-arrive),'YXZ')
      // Long swept fins and a narrow central mask, as in the ray study.
      const scale=size*(k?lerp(.72,.81,max(split,arrive)):1)
      m.scale.set(scale*1.083,scale,scale)
    }
  }
}
