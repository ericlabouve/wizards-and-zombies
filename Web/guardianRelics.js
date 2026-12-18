import * as T from 'three'
import {cast,workshop,remains} from './guardianFoundry.js'
import {deathMask,longBones,ribCage,splitBell} from './revenantCourt.js'

const {bone,root:tooth,meat,clot}=remains

const {black,iron,steel,bronze,brass,copper,edge,oxide,tar,weed,hemp,wool,cloth,ember,fire,sun}=cast
const {PI,abs,sin,cos,max,pow}=Math,tau=2*PI
const {lerp}=T.MathUtils
const up=[PI/2,0,0],origin=[0,0,0]
const V=(...p)=>new T.Vector3(...p)
const arc=(a,r,y)=>[r*sin(a),y,r*cos(a)]

// Cut each panel along a curve rather than texturing a square of cloth.
// The missing pieces in the hem also cut out the guardian's cast shadow.
function shreds(w,b,c,drift,path,width,angle,seed,ragged=true){
  const n=w.lite?3:4,m=w.lite?6:10
  const slit=1+Math.round((n-2)*(.5+.48*sin(seed*7.3)))
  const wound=3+Math.round((m-4)*(.5+.47*cos(seed)))
  w.grid(b,c,n,m,(u,v,i)=>{
    const f=u-.5,tip=v*v*v*v
    const tear=.083+.096*cos(i*4.07+seed)
    const t=v-tip*tear
    const [x,y,z]=path(t)
    const a=angle+.39*sin(4.42*v+seed)+.41*v
    const fold=width*(.097*sin(11*u+4*v+seed)+.11*sin(t*7.+seed))*(1-.62*v)
    const breadth=width*f*(1.-.769*v*v+.139*sin(u*6.2+v*13+seed))
    return [x+breadth*cos(a)+fold*sin(a),y+.019*sin(5.3*u+seed)*v,
      z-breadth*sin(a)+fold*cos(a),v*v]
  },{drift,cut:ragged?(i,j)=>i===slit&&j===wound||i===n&&j>m-2:null})
}

// Sparse, tapered threads survive the loss of most of the garment. The
// outer end is attached to the same joint as the cloth it came from.
function fringe(w,b,drift,at,count,length,seed){
  for(let k=0;k<count;k++){
    const q=k*2.581+seed
    const l=length*(.61+.343*cos(q))
    const [x,y,z]=at(k,q)
    const a=.081*cos(q+.54)
    w.cable(b,k%3?tar:hemp,[[x,y,z],[x+a*.38,y-l*.42,z+.06*cos(q)],
      [x+a,y-l*.82,z+.068*sin(q)],[x+a*.91,y-l,z+.094*sin(q)]],
      .009+.006*cos(q),{to:.002,steps:w.lite?3:5,sides:3,drift})
  }
}

// Each row has gravity, even as the bone above it turns upside down.
// Skin along the line between two hanging joints, leaving a broken web
// that pulls taut at the reach of the arm and folds back in prayer.
function webbing(w,start,end,seed,length,cloth){
  const n=w.lite?9:16,m=w.lite?3:5
  w.grid(start,cloth,n,m,(u,v,i)=>{
    const edge=.69+.33*sin(19.143*u+seed)+.32*cos(seed+i*7.391)
    const pull=.643+.542*sin(u*PI)
    const rag=.32*v+.68*v*v*v
    return [.031*v*sin(seed+17*u),-.069-length*pull*edge*rag,
      .028+.083*v*cos(13*u+seed)+.047*sin(seed+3*v+u*7),u]
  },{drift:end,cut:(i,j)=>j===m&&(i%3===0||i===1)||j===m-1&&i%5===3})
}

function divingBell(w,head){
  const {turn,part,rim,cable,lite}=w
  w.form('return')
  splitBell(w,head)
  for(const s of [-1,1]){
    for(let j=0;j<3;j++){
      const a=s*(.586+.348*j)
      w.sculpt(head,'bellSpur',arc(a,.921,-.472),[s*.907,1.49-.267*j,.947],[0,a,-.114*s],
        {oxide:j===1?tooth:bronze})
    }
  }
  w.form('first')
  // The rolled mouth, blackened lining, riveted pressure casing and raised
  // crown are separate contours. There is no human face behind the vents.
  turn(head,iron,origin,[[-.434,.79],[-.31,.75],[.51,.57],[.563,.002]],lite?22:36)
  turn(head,bronze,origin,[
    [-.388,.739],[-.476,.804],[-.468,.853],[-.369,.838],[-.279,.78],
    [.132,.719],[.428,.643],[.565,.612],[.638,.582],[.702,.493],
    [.753,.389],[.788,.232],[.793,.018]
  ],lite?22:42)
  turn(head,brass,origin,[[-.467,.851],[-.451,.863],[-.339,.839],[-.302,.8]],lite?22:42)
  for(const [y,r,t,metal] of [[-.451,.855,.014,copper],[-.31,.805,.019,iron],
    [-.241,.779,.013,black],[-.217,.779,.012,copper],[.488,.632,.021,iron],
    [.519,.636,.014,brass],[.607,.607,.023,copper],[.71,.477,.016,bronze]]){
    rim(head,metal,[0,y,0],r,t,up)
  }
  // Six dark vents stand proud of the casing. A copper edge on one
  // side of the socket catches the light as the Prior turns.
  for(let i=0;i<18;i++){
    const a=tau*i/18
    for(const [y,r] of [[-.369,.836],[.571,.612]]){
      part(head,'stud',i%3?iron:brass,arc(a,r,y),[.026,.023,.017],[0,a,0])
    }
    if(i%3===0){
      part(head,'pin',iron,arc(a,.738,.097),[.082,.062,.082],[PI/2,a,0,'YXZ'])
      rim(head,copper,arc(a,.772,.097),.053,.009,[0,a,0])
      part(head,'stud',black,arc(a,.769,.097),[.055,.055,.013],[0,a,0])
      // A streak of verdigris below each drain.
      w.grid(head,oxide,2,5,(u,v)=>arc(a+.022*(2*u-1)*(1-v)+.005*sin(8*v+i),
        .745+.157*.287*v,.031-.287*v))
    }else{
      part(head,'stud',iron,arc(a,.689,.291),[.022,.023,.012],[0,a,0])
    }
  }
  for(let k=0;k<8;k++){
    const a=tau*(k+.5)/8
    cable(head,k%2?iron:bronze,[arc(a,.788,-.26),arc(a,.736,.054),
      arc(a,.655,.408),arc(a,.631,.514)],.009,{sides:3})
  }
  rim(head,ember,[0,-.458,0],.793,.012,up,.71)
  // A heavy cast seam runs down the middle of the faceplate.
  for(let i=0;i<5;i++){
    const y=.373-i*.132
    const r=y>0?.753-y*.248:.738-y*.16
    part(head,'stud',i===2?iron:brass,[0,y,r],[.023,.023,.018])
  }
  w.form()
  for(let i=0;i<8;i++){
    // Leave the split in the lower casting open on the return.
    if(i===0)w.form('first')
    w.sculpt(head,'belfry',origin,[1.012,1,1.012],[0,i*PI/4,0])
    w.form()
  }
  // Protective cage above the casting, bent slightly by the pressure.
  for(let k=0;k<3;k++){
    const a=tau*k/6
    const path=[]
    for(let i=0;i<=8;i++){
      const t=PI*i/8
      path.push(arc(a,.592*cos(t),.592+.454*sin(t)+.023*sin(3*t+a)*sin(t)))
    }
    cable(head,k===0?brass:iron,path,k===0?.029:.022,{steps:lite?10:17})
    for(const sign of [-1,1]){
      part(head,'stud',bronze,arc(a,.591*sign,.611),[.069,.092,.045],[0,a,0])
    }
  }
  rim(head,iron,[0,.886,0],.454,.012,up)
  part(head,'rod',bronze,[0,1.057,0],[.073,.07,.073])
  part(head,'stud',copper,[0,1.084,0],[.034,.041,.034])
}

function brineBeard(w,head){
  const {cable,lite,trail}=w
  const n=lite?12:21
  const tides=Array.from({length:5},(_,k)=>trail(head,.57+1.481*k,.55))
  for(let j=0;j<n;j++){
    const a=tau*j/n+.037
    const seed=3.712*j+.56
    const length=1.452+.32*cos(seed)+.841*abs(sin(a))+.472*sin(seed*.61)
    w.form(cos(a)>.52?'first':null)
    const sign=sin(a)>0?1:-1
    const drift=tides[j%5]
    function strand(t){
      const flare=pow(t,1.47)
      const r=.675+.228*t+.631*abs(sin(a))*flare
      const q=a+.173*sin(4.1*t+seed)*t+.072*sign*t
      const x=r*sin(q)+.118*sin(6.24*t+seed)*t
      const y=-.316-t*length+.137*sin(11.13*t+seed)*flare
      return [x,y,r*cos(q)+.071*sin(9.31*t+seed)*t+.135*max(0,cos(a))*t]
    }
    if(j%3===1){
      shreds(w,head,j%2?hemp:weed,drift,strand,.191+.051*cos(seed),a,seed)
    }else{
      const path=Array.from({length:8},(_,i)=>strand(i/7))
      cable(head,j%3===2?weed:oxide,path,.042+.018*sin(seed),{to:.004,drift,steps:lite?7:11})
      if(!lite&&j%2===0)cable(head,iron,path.map(([x,y,z],k)=>[x+.036*cos(k),y,z+.042*sin(k)]),
        .013,{to:.006,drift})
    }
    if(j%2===0)fringe(w,head,drift,()=>strand(.246),lite?1:2,.957,seed)
    w.form()
  }
}

function priorBreastbone(w,shell){
  w.cable(shell,bone,[[0,1.094,.567],[0,.937,.614],[0,.483,.604],[0,.201,.618]],.077,{to:.036,steps:7})
  for(const s of [-1,1]){
    const tide=w.trail(shell,s*2.7,.53)
    for(let j=0;j<4;j++){
      const x=s*(.417+.059*j),length=.716+.433*sin(4.1*j+s)
      shreds(w,shell,j%2?meat:clot,tide,t=>[x*(1-.446*t),.61-length*t,.523+.099*sin(4*t+j)],
        .089,.119*j,3.71*j+s)
    }
  }
}

function mantle(w,shell){
  const {part,turn,trail,lite,cable}=w
  w.form('return')
  ribCage(w,shell,{top:1.018,width:.573,depth:.564,height:.919,count:6,curve:.176})
  priorBreastbone(w,shell)
  w.form('first')
  // A tarred diving suit under sodden canvas. The old iron stays and
  // copper pipes remain visible when the hanging strips lift.
  turn(shell,tar,origin,[[-.196,.537],[-.13,.594],[.38,.568],[.81,.666],[1.102,.739],
    [1.219,.566],[1.281,.212]],lite?20:32,.817,.074)
  turn(shell,iron,origin,[[-.132,.622],[-.032,.643],[.107,.62]],lite?18:30,.862)
  for(const s of [-1,1]){
    cable(shell,bronze,[[s*.417,.017,.386],[s*.312,.497,.497],[s*.378,.84,.471],
      [s*.628,1.213,.136]],.036)
    for(let j=0;j<5;j++){
      const y=.13+.179*j,r=.46+.057*j
      cable(shell,j%2?steel:iron,[[s*.06,y,.493],[s*.311,y+.073,.487],[s*r,y+.139,.302],
        [s*(r+.071),y+.194,.007]],.052,{to:.036})
    }
  }
  part(shell,'orb',black,[0,.442,.426],[.171,.584,.129])
  turn(shell,ember,[0,0,.526],[[.032,.011],[.493,.024],[.98,.011]],7,.74,0,.783)
  w.form()
  turn(shell,bronze,origin,[[-.104,.529],[-.038,.616],[.042,.581]],lite?14:24,.921)
  const tides=Array.from({length:6},(_,k)=>trail(shell,1.49*k,1.04))
  const n=lite?13:19
  for(let i=0;i<n;i++){
    const a=tau*i/n+.149
    const seed=i*3.732+.118
    const l=1.541+.39*sin(seed)+.691*pow(abs(sin(a)),.6)+.39*max(0,-cos(a))
    const drift=tides[i%6]
    function panel(t){
      const f=a+.087*cos(t*4.3+seed)
      const r=.632+.129*pow(1-t,3)+.476*pow(t,2.11)+.056*sin(t*3.41+seed)
      const x=sin(f)*(r+.272*pow(1-t,3))
      const y=1.241-l*t+.087*cos(6*t+seed)*t
      const z=cos(f)*r*.884-.349*t*t
      return [x,y,z]
    }
    w.form(cos(a)>.814?'first':null)
    shreds(w,shell,[tar,weed,wool,tar,hemp][i%5],drift,panel,.474,a,seed)
    if(i%3===0){
      fringe(w,shell,drift,()=>panel(.54),lite?2:3,1.068,seed)
      const path=Array.from({length:6},(_,j)=>panel(j/5))
      cable(shell,i%4?hemp:tar,path,.044,{to:.009,drift})
    }
    w.form()
  }
}


// The soaked coat hangs from the bell, then fans out across the sand.
// Its hem is weighted in actor space so it pools when the Prior kneels.
function cassock(w,shell){
  const hem=w.joint('Waterline')
  const panels=w.lite?10:14
  function pleat(a,t){
    const wave=.063*sin(a*14+t*2.1)+.037*cos(a*23-t*3.1)
    const r=.68+wave+.222*t+.89*t**2.55
    const z=(.609+.341*t+.117*t*t+wave)*cos(a)-.317*t*t*sin(a)**2
    const y=1.168-2.321*t+t**6*(.054*sin(13*a)+.083*cos(7*a))
    return [sin(a)*r,y,z,t*t]
  }
  for(let i=0;i<panels;i++){
    const a=tau*(i-.5)/panels
    w.form(cos(a+PI/panels)>.723?'first':null)
    w.grid(shell,i%3===1?wool:tar,w.lite?4:7,w.lite?6:11,(u,v)=>
      pleat(a+u*tau/panels,v),{drift:hem})
  }
  w.form('return')
  for(const s of [-1,1]){
    for(let j=0;j<6;j++){
      const a=s*(.621+.083*j)
      const path=t=>[s*(.478+.061*j+(.243+.091*j)*t*t+.081*sin(7*t+j)),1.047-t*(2.029+.103*cos(j)),
        .44+.27*t+.123*sin(5.241*t+j)]
      shreds(w,shell,j%3?tar:clot,hem,path,.312,a,j+s)
      const line=Array.from({length:8},(_,i)=>path(i/7))
      w.cable(shell,j%2?bronze:hemp,line,.018,{to:.004,drift:hem})
      if(!j){
        for(let k=0;k<4;k++){
          const p=path(k*.122)
          w.rim(shell,bronze,p,.095,.013)
          for(let i=0;i<6;i++)w.beam(shell,brass,p,[p[0]+.095*cos(i*PI/3),p[1]+.095*sin(i*PI/3),p[2]],.008)
        }
      }
    }
  }
  w.form('first')
  // Narrow metal clasps remain visible through the trailing kelp.
  for(const s of [-1,1]){
    for(const [a,c] of [[.13,bronze],[.16,iron],[.91,hemp],[1.23,weed]]){
      const path=Array.from({length:11},(_,i)=>{
        const [x,y,z]=pleat(s*a,i/10)
        return [x+.012*s,y,z+.022]
      })
      w.cable(shell,c,path,a>.2?.042:.013,{to:.007,drift:hem})
    }
  }
  for(let i=1;i<9;i++){
    const t=i/9
    w.grid(shell,i%3?iron:brass,5,1,(u,v)=>{
      const [x,y,z,mix]=pleat(.32*(u-.5),t+.012*v)
      return [x,y,z+.026,mix]
    },{drift:hem})
  }
  w.form()
  return hem
}

// Hanging sheets begin at each shoulder, spreading like a submerged
// oilskin behind the legs. Their longest ends nearly drag on the sand.
function oilskin(w,shell){
  for(const s of [-1,1]){
    const drift=w.trail(shell,s*3.48,1.07)
    const n=w.lite?5:8
    for(let j=0;j<n;j++){
      const v=j/(n-1),seed=j*6.879+s
      const start=[s*(.135+.786*v),1.297-.084*v,-.514+.609*v]
      const len=2.493+.179*sin(seed*5.787)-.113*v*v
      const position=t=>[
        start[0]+s*(1.321*t*t+.226*t+.112*cos(t*5.+seed)*t),
        start[1]-len*t,
        start[2]-.471*t-.601*t*t+.116*sin(t*6.1+seed)
      ]
      shreds(w,shell,j%3===0?weed:tar,drift,position,.598,-s*v*.326,seed)
      if(j%2===0)fringe(w,shell,drift,()=>position(.61),3,.827,seed)
      if(j%3===0)w.cable(shell,hemp,Array.from({length:6},(_,i)=>position(i/5)),.024,{to:.006,drift})
    }
  }
}

function weightedLimbs(w,shell){
  const {joint,turn,part,cable,trail,lite,rim,beam}=w
  const limbs=[]
  for(const s of [-1,1]){
    const thigh=joint('Thigh'),shin=joint('Greave'),boot=joint('Weighted boot')
    const upper=joint('Arm'),lower=joint('Gauntlet'),hand=joint('Grip')
    const shoulder=joint('Shoulder',shell),sash=joint('Salt cloth',shell)
    const fingers=joint('Knuckles',hand)
    const cuff=joint('Loose cuff'),sleeve=joint('Ravelled sleeve')
    webbing(w,sleeve,cuff,s*.87,1.29,weed)
    const scraps=trail(cuff,1.88*s,1.273)
    for(let j=0;j<(lite?2:3);j++){
      const a=j*2.74+s*.33
      const path=t=>[s*(.134*cos(a)+.163*t+.079*sin(6*t+a)),.051-t*(.841+.346*cos(3.611*a)),
        .024+.133*sin(a)-.247*t+.092*sin(t*5+a)]
      shreds(w,cuff,j%2?tar:weed,scraps,path,.253,a,s+j)
    }
    fringe(w,cuff,scraps,(i,q)=>[.108*cos(q),.046,.081*sin(q)],lite?3:6,1.373,3.47*s)
    limbs.push({s,thigh,shin,boot,upper,lower,hand,shoulder,sash,fingers,cuff,sleeve,
      hip:V(),ankle:V(),palm:V(),socket:V(),pole:V(s*.15,0,1),elbow:V(s,-.24,-.6)})
    w.form('return')
    longBones(w,thigh,shin,.211,2.3*s)
    longBones(w,upper,lower,.193,1.78*s)
    w.form('first')
    for(const b of [thigh,upper]){
      turn(b,tar,origin,[[0,.16],[.127,.204],[.355,.189],[.47,.213],
        [.54,.191],[.77,.176],[.871,.149],[1,.142]],lite?8:14,1,.051)
      part(b,'rod',bronze,[0,.338,0],[.21,.086,.21])
      part(b,'orb',iron,[0,.994,0],[.181,.256,.187])
      part(b,'rod',hemp,[0,.699,0],[.191,.112,.191])
    }
    for(const b of [shin,lower]){
      turn(b,iron,origin,[[.016,.108],[.121,.194],[.21,.217],[.43,.194],
        [.82,.148],[.934,.136],[1,.117]],lite?9:14)
      turn(b,bronze,origin,[[.135,.207],[.257,.222],[.548,.185],[.827,.164]],
        lite?10:16)
      for(const [y,r,c] of [[.161,.226,steel],[.247,.228,brass],[.823,.172,iron],[.906,.163,copper]]){
        part(b,'cuff',c,[0,y,0],[r,.044,r])
      }
      for(let i=0;i<5;i++){
        const a=tau*i/5
        part(b,'stud',iron,arc(a,.222,.283),[.031,.026,.039],[0,a,0])
        beam(b,oxide,arc(a,.219,.263),arc(a,.164,.816),.014)
      }
    }
    w.form()
    turn(boot,iron,[0,0,.068],[[.013,.261],[.137,.261],[.176,.227]],lite?10:15,1.59)
    part(boot,'orb',tar,[0,.181,.061],[.24,.167,.378])
    for(let j=0;j<3;j++){
      const z=.398-.067*j
      part(boot,'orb',j===0?brass:bronze,[0,.169+j*.026,z],[.171+j*.025,.105,.116])
    }
    part(boot,'rod',iron,[0,.286,-.067],[.198,.084,.199])
    w.form('return')
    for(let j=0;j<4;j++){
      const x=(j-1.5)*.081
      beam(hand,bone,[x*.392,.121,.014],[x,-.102,.153],.033)
      part(hand,'bead',bone,[x,-.072,.146],[.049,.047,.051])
      if(s>0){
        const y=.132-j*.082
        cable(hand,bone,[[.076,y,.067],[.157,y,.121],[.084,y,.205],[-.089,y,.193],[-.16,y,.047]],
          .039,{to:.026,steps:7})
      }else{
        const f=[x*1.31,-.31+.021*j,.067+.077*j]
        cable(fingers,bone,[[x,-.087,.121],f,[x*1.57,-.414+.03*j,.189+.081*j],
          [x*1.53,-.409+.035*j,.316+.081*j]],.041,{to:.011,steps:7})
        part(fingers,'bead',tooth,f,[.039,.046,.041])
      }
    }
    part(hand,'bead',meat,[0,.022,.074],[.149,.118,.11])
    cable(hand,bone,[[-s*.09,.083,0],[-s*.193,.068,.087],[-s*.241,-.06,.172],[-s*.207,-.158,.258]],.052,{to:.026})
    w.form('first')
    part(hand,'orb',tar,[0,0,0],[.208,.202,.167])
    part(hand,'orb',iron,[0,.041,-.046],[.204,.179,.129])
    part(hand,'orb',bronze,[.003,.024,.059],[.191,.16,.122])
    for(let j=0;j<4;j++){
      const x=(j-1.5)*.08
      beam(hand,iron,[.46*x,.135,.121],[x,-.074,.157],.013)
      part(hand,'stud',steel,[x,-.061,.141],[.038,.041,.039])
    }
    if(s>0){
      for(let j=0;j<4;j++){
        const y=.134-j*.084
        part(hand,'orb',j%2?steel:iron,[0,y,.126],[.174,.051,.099])
        part(hand,'stud',bronze,[s*.112,y,.169],[.057,.044,.067])
      }
      part(hand,'orb',iron,[-s*.123,.054,.15],[.075,.132,.093],[0,0,s*.26])
    }else{
      for(let j=0;j<4;j++){
        const t=(j-1.5)*.083,l=.331-.054*abs(j-1.1)
        const a=[t,-.088,.043],b=[t*1.39,-l*.87,.066+.067*j],c=[t*1.52,-l*1.19,.148+.058*j]
        part(fingers,'stud',steel,a,[.057,.058,.065])
        beam(fingers,iron,a,b,.042)
        part(fingers,'stud',bronze,b,[.046,.046,.05])
        beam(fingers,steel,b,c,.044,'flute')
        beam(fingers,iron,c,[c[0]+.015,c[1]-.019,c[2]+.099],.027,'spike')
      }
      beam(hand,iron,[.118,.051,.071],[.256,-.027,.146],.057)
      beam(hand,bronze,[.256,-.027,.146],[.271,-.127,.231],.047,'flute')
    }
    w.form()
    turn(shoulder,iron,origin,[[-.221,.379],[-.158,.393],[.068,.361],[.171,.299],[.234,.187],[.25,.008]],lite?12:18)
    rim(shoulder,brass,[0,-.156,0],.392,.028,up)
    w.sculpt(shoulder,'shellGuard',[s*.035,.076,.033],[s*1.093,1.054,.871],[0,s*.383,-s*.218])
    w.form('return')
    w.sculpt(shoulder,'ribHook',[s*.141,-.156,.387],[s*.791,.932,.812],[0,.276*s,s*.452])
    w.form()
    const flow=trail(shoulder,.59*s,.92)
    for(let j=0;j<6;j++){
      const a=tau*j/6
      part(shoulder,'stud',bronze,arc(a,.37,.004),[.047,.053,.03],[0,a,0])
      if(j===2&&s<0)continue
      const edge=t=>arc(a,.242+.279*sin(t*1.69),.241-t*(.847+.343*sin(j*2.531+s)))
      shreds(w,shoulder,j%2?hemp:tar,flow,edge,.404,a,j+s)
    }
    const hem=trail(sash,2.931*s,1.14)
    for(let j=0;j<3;j++){
      const path=t=>[s*(j*.103+.924*t*t+.084*cos(4.48*t+j)),
        .26-t*(2.461-.177*j),.117*sin(t*4.9+j)]
      shreds(w,sash,j%2?weed:tar,hem,path,.317,.37*s,j)
      if(j!==1)cable(sash,j?hemp:oxide,Array.from({length:8},(_,k)=>path(k/7)),
        .024,{to:.006,drift:hem})
    }
    fringe(w,sash,hem,(j,q)=>[s*.067*j,-.357,.137*cos(q)],lite?4:6,1.239,2.134*s)
    cable(sash,iron,[[0,.21,0],[s*.045,-.17,.035],[s*.274,-.592,.046],[s*.295,-.89,.038],
      [s*.22,-1.39,.011]],.022,{to:.003,drift:hem})
  }
  return limbs
}

export function soundingHammer(w,b,grip=b){
  const {turn,part,rim,beam,lite}=w
  // Long, iron-shod haft and a single massive bronze hammerhead. The
  // flat face still meets the deck in both the kneel and the downswing.
  turn(grip,iron,origin,[[-.767,.016],[-.752,.089],[-.674,.091],[-.643,.064],
    [-.212,.076],[.358,.083],[.739,.066],[.784,.141]],lite?10:14)
  turn(grip,tar,origin,[[-.419,.086],[-.284,.081],[.188,.087],[.294,.091]],lite?8:12)
  for(const y of [-.679,-.617,-.43,.292,.544,.657]){
    part(grip,'rod',y>.39?bronze:brass,[0,y,0],[.097,.033,.097])
  }
  turn(b,bronze,origin,[[.658,.086],[.718,.141],[.77,.162],[.804,.362],[.846,.411],
    [.892,.423],[1.151,.438],[1.341,.45],[1.412,.462],[1.441,.438],[1.445,.012]],lite?22:36)
  for(const [y,r,t,c] of [[.754,.16,.018,brass],[.846,.408,.027,copper],
    [.915,.419,.019,iron],[1.313,.448,.018,iron],[1.381,.457,.024,copper],
    [1.436,.438,.011,steel],[1.444,.341,.013,iron],[1.446,.274,.01,brass]]){
    rim(b,c,[0,y,0],r,t,up)
  }
  for(let j=0;j<12;j++){
    const a=tau*j/12
    part(b,'stud',iron,arc(a,.429,.969),[.024,.024,.021],[0,a,0])
    part(b,'stud',brass,arc(a,.446,1.268),[.022,.022,.017],[0,a,0])
    if(!lite)beam(b,brass,arc(a,.145,.773),arc(a,.386,.829),.016)
  }
  for(let i=0;i<6;i++)w.sculpt(b,'striker',origin,[1,1,1],[0,i*PI/3,0])
  part(b,'rod',iron,[0,1.446,0],[.267,.01,.267])
  // The casting mark is an open spiral, like the plates along the shore.
  const coil=[]
  for(let i=0;i<=24;i++){
    const t=i/24
    coil.push(arc(t*2.116*tau,.013+.212*t,1.454))
  }
  w.cable(b,ember,coil,.009,{sides:4,steps:lite?23:39,glow:.387})
  part(b,'stud',copper,[0,1.455,0],[.035,.011,.035])
}

// Steel, kelp and stray drops of salt water all share one draw. The
// drops leave the hammer on a short ballistic path independent of its
// subsequent swing. A few thin streaks flash in the light at a time.
function runoff(w){
  const drops=[]
  const n=w.lite?6:12
  for(let j=0;j<n;j++){
    const b=w.joint('Runoff')
    const a=j*2.181,t=sin(a),c=cos(a)
    const mallet=j%3===0
    const nozzle=mallet?V(.39*t,1.097+.227*cos(a*3.721),.39*c):V(.895*t,-.511,.895*c)
    for(let i=0;i<(w.lite?2:4);i++){
      const u=i*3.177+a
      const r=.011+.0034*sin(2*u)
      const h=r*(i===0?11.37:1.87+.73*cos(u))
      w.part(b,'gem',0xa1b4ba,[.041*sin(u),-.03-i*.091,.076*cos(u)],
        [r,h,r],null,i===0?.49:.275)
    }
    drops.push({b,nozzle,mallet,rate:1.383+.351*t,offset:(.537*j)%1,phase:1,
      start:V(),vx:.087*c,vz:.134*t})
  }
  return drops
}

export function forgePrior(scene,lite,map){
  const w=workshop(scene,'The Bell Prior',lite,map)
  const {joint,part,beam,submit,root,pulse,current}=w
  const shell=joint('Bell bearer'),head=joint('Pressure casing',shell),clapper=joint('Clapper',shell)
  const grip=joint('Tolling hammer grip'),hammer=joint('The tolling hammer',grip)
  const shaft=joint('Nested shaft',grip)
  w.turn(shaft,steel,origin,[[0,.055],[.99,.059],[1,.059]],lite?7:10)
  for(const y of [.143,.277,.795])part(shaft,'cuff',bronze,[0,y,0],[.066,.019,.066])
  mantle(w,shell)
  const hem=cassock(w,shell)
  oilskin(w,shell)
  divingBell(w,head)
  w.form('return')
  const snarl=deathMask(w,head,'prior')
  w.form()
  head.scale.set(.946,1.036,.946)
  brineBeard(w,head)
  beam(clapper,iron,[0,0,.422],[0,-.646,.48],.047)
  part(clapper,'orb',brass,[0,-.661,.476],[.116,.174,.124])
  const limbs=weightedLimbs(w,shell)
  w.form('return')
  for(const {s} of limbs){
    const drift=w.trail(shell,s*2.14,.46)
    for(let i=0;i<4;i++){
      const x=s*(.281+i*.05)
      const path=t=>[x+.077*s*sin(6*t+i),.94-t*(1.78+.154*sin(3.41*i)),.457+.24*t+.065*sin(7*t+i)]
      shreds(w,shell,i===1?clot:i===2?meat:tar,drift,path,.162,s*.71,i*3.5)
    }
  }
  w.form()
  soundingHammer(w,hammer,grip)
  const drops=runoff(w)
  submit()
  return {root,pulse,current,snarl,shell,hem,head,clapper,hammer,grip,shaft,limbs,drops}
}


// Rounded, bevelled disks in the plane of the clock, with a recessed
// front face. A small central hole takes the arbor of the next wheel.
function disk(w,b,c,center,r,d,glow=0){
  const profile=[[.007,-d],[.96,-d],[1,-d*.654],[1,d*.677],[.95,d],[.007,d]]
  const n=r>.6?(w.lite?33:56):r>.2?(w.lite?24:36):(w.lite?12:18)
  w.grid(b,c,n,profile.length-1,(u,v,i,j)=>{
    const [scale,z]=profile[j]
    return [center[0]+r*scale*sin(tau*u),center[1]+r*scale*cos(tau*u),center[2]+z]
  },{glow})
}

function skyClock(w,orbit,hours,hand){
  const {rim,beam,part,lite}=w
  for(let i=0;i<12;i++){
    if(lite&&i%2)continue
    w.sculpt(orbit,'meridian',origin,[1,1,1],[0,0,i*PI/6])
  }
  // A miniature eclipse inside the escapement. Leave the outer teeth
  // open to the sky as the layers of the armillary fold together.
  disk(w,orbit,black,[0,0,.012],.807,.025)
  rim(orbit,ember,[0,0,.036],.809,.018,null,1.24,tau,lite?40:72)
  rim(orbit,fire,[0,0,.041],.802,.007,null,1.5,tau,lite?40:72)
  w.grid(orbit,brass,lite?60:120,2,(u,v)=>{
    const a=tau*u,r=.806+v*(.025+.027*sin(a*7)*cos(a*17)+.017*cos(a*44))
    return [r*sin(a),r*cos(a),.031-.027*v]
  },{glow:.414})
  rim(orbit,iron,[0,0,.019],.989,.019,null,0,tau,lite?34:60)
  rim(orbit,ember,[0,0,.023],.972,.007,null,.737,tau,lite?34:60)
  rim(orbit,brass,[0,0,-.023],1.011,.011,null,0,tau,lite?34:60)
  for(let i=0;i<6;i++){
    const a=i*PI/3
    part(orbit,'block',iron,[.95*sin(a),.95*cos(a),-.031],[.041,.102,.103],[0,0,-a])
    part(orbit,'stud',copper,[.949*sin(a),.949*cos(a),.022],[.022,.022,.018])
  }
  rim(hours,bronze,origin,.912,.029)
  rim(hours,brass,[0,0,.011],.627,.019)
  const c=lite?24:36
  for(let j=0;j<c;j++){
    const a=tau*j/c,x=sin(a),y=cos(a)
    part(hours,'block',bronze,[x*.949,y*.949,0],[.056,j%(c/12)?.069:.117,.044],[0,0,-a])
    if(j%(c/12)===0){
      beam(hours,brass,[x*.213,y*.213,.002],[x*.922,y*.922,.008],.011)
      part(hours,'stud',edge,[x*.751,y*.751,.026],[.022,.022,.022])
    }
  }
  disk(w,hours,iron,origin,.273,.033)
  part(hours,'rod',iron,[0,0,-.021],[.08,.17,.08],up)
  rim(hours,copper,[0,0,-.029],.216,.021)
  beam(hand,brass,[0,-.584,0],[0,.967,0],.024)
  part(hand,'gem',copper,[0,.832,0],[.083,.128,.031])
  rim(hand,copper,[0,-.619,0],.065,.019)
  disk(w,hand,bronze,origin,.118,.051)
}

function clockwork(w,body){
  const {joint,lite,rim,part,beam,cable}=w
  const drum=joint('The dead engine',body)
  const days=joint('Day wheel',drum),year=joint('Great year',drum)
  const equator=joint('Equator',drum),ecliptic=joint('Ecliptic',drum)
  const lens=joint('Burning heart',drum)
  w.form('return')
  ribCage(w,body,{top:.394,width:.753,depth:.542,height:1.193,count:7,front:.071,curve:.218})
  for(let j=0;j<5;j++){
    const y=.311+.069*j
    part(body,'bead',j%2?bone:tooth,[0,y,.262],[.108,.049,.071])
  }
  for(const s of [-1,1]){
    cable(body,tooth,[[s*.12,.598,.249],[s*.136,.413,.264],[s*.224,.346,.367],[s*.28,.279,.542]],
      .024,{to:.011})
    w.sculpt(body,'ribHook',[s*.591,.41,.316],[s*.929,1.004,.836],[0,s*.491,-s*.139])
    const p=[s*.589,.341,.452]
    rim(body,bronze,p,.142,.026)
    rim(body,edge,p,.111,.009)
    for(let i=0;i<8;i++){
      const a=i*PI/4
      beam(body,brass,p,[p[0]+.143*sin(a),p[1]+.143*cos(a),p[2]],.012)
    }
    part(body,'bead',edge,p,[.041,.044,.042])
  }
  for(const s of [-1,1]){
    const drift=w.trail(body,s*3.16,.76)
    for(let i=0;i<5;i++){
      const x=s*(.147+.079*i)
      shreds(w,body,i%2?clot:meat,drift,t=>[x+.152*s*t,-.714-.111*i-.672*t,
        .529+.103*sin(4.54*t+i)-.107*t*t],.172,.968*s,s+i*4.23)
    }
  }
  w.form('first')
  disk(w,drum,iron,origin,.603,.096)
  disk(w,drum,black,[0,0,.092],.506,.02)
  for(const [r,z,t,c] of [[.602,.061,.042,bronze],[.558,.102,.019,brass],
    [.519,.108,.012,steel],[.191,.17,.021,bronze]]){
    rim(drum,c,[0,0,z],r,t)
  }
  w.form()
  // A telescoping axle holds the gear upright as the torso bends.
  const axle=joint('Spindle')
  w.turn(axle,iron,origin,[[0,.109],[.09,.127],[.137,.072],[.322,.075],
    [.372,.092],[.938,.092],[1,.141]],lite?7:11)
  for(const y of [.127,.363,.497,.743]){
    part(axle,'cuff',brass,[0,y,0],[.108,.021,.108])
  }
  for(const s of [-1,1]){
    cable(axle,bronze,[[s*.083,.041,.013],[s*.145,.399,.044],
      [s*.267,.741,.078],[s*.289,1,.056]],.033,{to:.025})
  }
  w.form('first')
  // Curved ribs feed the mechanism directly into the shoulder sockets.
  for(const s of [-1,1])for(let j=0;j<5;j++){
    const a=.464+.413*j
    const x=s*sin(a),y=cos(a)
    cable(drum,j%2?iron:bronze,[[x*.552,y*.552,.084],[x*.676,y*.631,.051],
      [s*(.779-.037*abs(j-2)),y*.696,-.175],[s*.452,y*.513,-.452]],.043,{to:.079})
    if(j%2===0){
      cable(drum,oxide,[[x*.557,y*.557,.033],[x*.758,y*.624,-.049],[s*.661,y*.413,-.431]],
        .021,{to:.029})
    }
  }
  for(let j=0;j<18;j++){
    const a=tau*j/18
    const x=sin(a),y=cos(a)
    part(drum,'stud',j%3?steel:copper,[x*.583,y*.583,.104],[.016,.016,.017])
  }
  w.form()
  w.sculpt(days,'orbital',[0,0,-.019],[.931,.931,.936])
  rim(days,copper,[0,0,.13],.454,.016)
  rim(days,brass,[0,0,.136],.408,.023)
  rim(days,bronze,[0,0,.157],.279,.013)
  for(let j=0;j<12;j++){
    const a=tau*j/12,x=sin(a),y=cos(a)
    beam(days,j%3?bronze:brass,[x*.128,y*.128,.173],[x*.443,y*.443,.13],j%3?.009:.016)
    part(days,'block',brass,[x*.461,y*.461,.138],[.018,.07,.029],[0,0,-a])
    if(!lite){
      const h=a+.17
      beam(days,bronze,[x*.229,y*.229,.17],[.414*sin(h),.414*cos(h),.127],.008)
    }
  }
  rim(year,iron,[0,0,.178],.326,.013)
  rim(year,brass,[0,0,.212],.174,.024)
  rim(year,ember,[0,0,.218],.15,.011,null,1.69)
  for(let j=0;j<8;j++){
    const a=j*PI/4
    part(year,'stud',j===2?fire:brass,[.332*sin(a),.332*cos(a),.18],
      [.021,.021,.022],null,j===2?1.03:0)
    beam(year,brass,[.171*sin(a),.171*cos(a),.194],[.33*sin(a),.33*cos(a),.178],.008)
  }
  // The rims turn through the torso and disappear under the cloak.
  // A copper strip on each arris catches the light even edge-on.
  for(const [b,r,t] of [[equator,.659,.103],[ecliptic,.537,.077]]){
    w.grid(b,bronze,lite?24:42,2,(u,v)=>{
      const a=u*tau
      const d=r+.008*sin(PI*v)
      return [sin(a)*d,cos(a)*d,(v-.5)*t]
    })
    for(const z of [-1,1])rim(b,copper,[0,0,z*t*.49],r,.009)
    for(let j=0;j<12;j++){
      const a=tau*j/12
      part(b,'stud',steel,[r*sin(a),r*cos(a),0],[.013,.013,.013])
    }
  }
  // The captive sun is a dark glass lens. Its edge leaks more light as
  // time speeds up. Smooth the silhouette at the player's aiming point.
  w.grid(lens,sun,lite?16:26,lite?5:9,(u,v)=>{
    const a=tau*u,r=.145*cos(1.569*v)
    return [r*sin(a),r*cos(a),.217+.132*sin(1.569*v)]
  })
  rim(lens,brass,[0,0,.221],.145,.008)
  part(lens,'stud',fire,[0,0,.346],[.014,.014,.01],null,1.53)
  return {drum,days,year,equator,ecliptic,lens,axle}
}

// The sculpted shell has its own brows, lashes and facial relief.
// Keep a dark liner under the open edge as the head turns inside the veil.
function porcelain(w,face){
  w.turn(face,tar,origin,[[-.416,.121],[-.314,.173],[-.198,.229],[.032,.318],
    [.257,.287],[.393,.171],[.425,.041]],w.lite?16:27,.751,.015)
  w.sculpt(face,'icon',[0,0,.016])
}


function cowl(w,face,body){
  const {grid,part,cable,lite,trail}=w
  // The velvet lining fills the gap between the turning head and the
  // neck. Each edge of the hood sweeps down across the brass collar.
  part(face,'orb',black,[0,-.104,-.031],[.365,.538,.233])
  // Turn the hood around the forehead so the porcelain is set back
  // inside a tunnel of velvet. The two weights meet low on the chest.
  grid(face,wool,lite?20:34,lite?6:10,(u,v)=>{
    const a=(u-.5)*PI*1.16
    const side=sin(a),d=cos(a)
    const ridge=.007*sin(15*a+3*v)+.009*cos(8*a-2*v)
    const width=.242+.128*sin(v*PI)+.026*v+ridge+.027*abs(side)
    const x=side*width
    const y=d*(.351+.131*sin(PI*v)+ridge)+.049-.143*v
    const z=lerp(.422-.116*side*side,-.283,v)+.006*cos(a*11)
    return [x,y,z]
  })
  for(const s of [-1,1]){
    const fall=trail(face,s*1.316,.293)
    function veil(u,v){
      const turn=1-(1-v)**6
      const fold=.033*sin(35*u+7*v+s)+.027*cos(16*u-3*v)
      const x=.059+.161*turn+.539*v*v+u*(.066+.414*turn)+fold*turn
      const y=.43-.079*u-(1.65-.312*u)*v+.083*v*v*sin(21*u)
      const z=.391-.134*turn+.391*v-.545*u+fold
      return [s*x,y,z]
    }
    grid(face,wool,lite?9:17,lite?9:14,veil,{drift:fall})
    for(let i=0;i<(lite?2:5);i++){
      const edge=Array.from({length:12},(_,j)=>veil(.062*i,j/11))
      cable(face,i===0?hemp:tar,edge,.017,{to:.004,drift:fall,sides:3})
    }
    grid(face,s===1?wool:tar,lite?5:9,lite?7:13,(u,v)=>{
      const rib=.018*sin(u*17+v*4)+.011*cos(u*27-v*6)
      const r=.192+.414*v+.118*v*v+.019*cos(v*8.7)
      return [s*(r+u*(.102+.337*v)+rib),.282-1.604*v+.037*cos(u*7)*v,
        .269+.189*v-.459*u+.029*cos(3.42*v)+rib]
    },{drift:fall})
    // Glancing threads are concentrated on the worn, folded leading edge.
    const binding=[]
    for(let j=0;j<=13;j++){
      const t=j/13
      binding.push([s*(.209+.384*t+.123*t*t+.021*sin(8.1*t)),.259-1.548*t,.267+.026*cos(6*t)+.178*t])
    }
    cable(face,hemp,binding,.016,{to:.003,drift:fall})
    fringe(w,face,fall,(j,k)=>[s*(.24+.014*j),-.044,.163+.043*sin(k)],lite?4:7,1.272,2.09*s)
  }
  part(body,'orb',black,[0,.418,.016],[.268,.413,.211])
}


function mourningCoat(w,robe,body){
  const {joint,grid,lite,cable,trail,turn}=w
  const panels=[]
  // The long, ragged stole hides the seam where the train meets the body.
  for(let i=-2;i<=2;i++){
    const drift=trail(robe,i*.917,.926)
    const path=t=>[i*(.113+.068*t)+.08*t*sin(5*t+i),1.351-(1.537+.132*cos(1.327*i))*t,
      .282+.213*sin(3.14*t)-.114*t*t+.061*sin(.61*i+4.93*t)-.032*abs(i)]
    shreds(w,robe,i%2?wool:tar,drift,path,.324,.249*i,i)
    if(!lite&&i%2)fringe(w,robe,drift,()=>path(.556),3,.89,i)
  }
  w.form('first')
  turn(body,tar,origin,[[-.877,.521],[-.582,.488],[-.087,.648],[.26,.692],[.361,.58],
    [.474,.28],[.51,.161]],lite?20:34,.647,.045)
  turn(robe,tar,origin,[[.479,.39],[.547,.483],[.687,.51],[.862,.523],
    [1.343,.518],[1.781,.571],[2.121,.612]],lite?20:36,.753,.071)
  w.form()
  const n=lite?12:19
  const wake=Array.from({length:6},(_,i)=>trail(robe,1.13*i,.97))
  // Long train of torn oilskins behind the clock. Several loose sections
  // overlap so the silhouettes of the lower hands remain distinct.
  for(let j=0;j<n;j++){
    const a=j*tau/n+.268,seed=j*3.671
    const side=sin(a)
    const l=1.847+.146*sin(seed)+.152*cos(seed*2.11)
    const drift=wake[j%6]
    function skirt(t){
      const q=a+.049*sin(7.1*t+seed)
      const r=.537+.436*pow(t,1.671)+.054*sin(t*5.23+seed)
      return [r*sin(q)+.18*t*t*side,1.69-t*l,.669*r*cos(q)-.381*t*t-.231*(1-t)**2+.056*cos(seed+6*t)]
    }
    shreds(w,robe,[tar,wool,cloth,wool,tar][j%5],drift,skirt,.509,a,seed)
    if(j%3===1){
      fringe(w,robe,drift,()=>skirt(.603),lite?3:5,.927,seed)
      cable(robe,hemp,Array.from({length:8},(_,k)=>skirt(k/7)),.018,{to:.004,drift})
    }
  }
  for(const s of [-1,1]){
    const panel=joint('Mantle',robe)
    panels.push({panel,s})
    const fall=trail(panel,3.61*s,.773)
    for(let j=0;j<4;j++){
      const seed=j*1.497+s
      const a=s*(.096+.159*j)
      const path=t=>[
        s*(.164+.079*j+.457*pow(t,1.338)+.031*sin(8*t+seed)),
        -.02-(1.457+.134*cos(seed))*t,
        .281-.077*j-.376*t*t+.049*cos(t*4.6+seed)]
      shreds(w,panel,j%2?tar:cloth,fall,path,.297,a,seed)
    }
    const drift=trail(body,s*.913,.749)
    // The cowl widens into the shoulders. Its front edge folds over
    // the ribs, leaving the centre of the escapement visible.
    function pleat(u,v){
      const shoulder=1-pow(1-v,6)
      const fold=.032*sin(25*u-4*v+s)+.017*cos(43*u+v)
      const width=.236+.328*shoulder+.269*v*v+.035*sin(PI*v*2.4)
      const x=width+u*(.041+.426*shoulder+.169*v)+fold
      const h=1.067-.09*u-(2.759-.214*u)*v+.117*v*v*cos(u*26+s)
      const front=.199+.509*shoulder-.819*v*v
      return [s*x,h,front-(.352+.743*shoulder)*u+fold]
    }
    grid(body,wool,lite?9:15,lite?10:17,pleat,{drift})
    for(let j=0;j<(lite?1:3);j++){
      const line=Array.from({length:11},(_,k)=>pleat(.024*j,k/10))
      cable(body,j?tar:hemp,line,j?.019:.014,{to:.002,steps:lite?10:15,sides:3,drift})
    }
    for(let j=0;j<8;j++){
      const seed=1.617*j+.63*s
      const path=t=>[s*(.338+.062*j+.289*sin(PI*t*.751)+.517*t*t+.041*cos(t*7.2+seed)),
        .448-.052*j-t*(2.515-.07*j+.247*sin(seed)),
        .108+.479*sin(4.1*t)-.557*t*t-.08*j+.046*sin(t*2.7+seed)]
      shreds(w,body,j%2===1?tar:wool,drift,path,.348+.111*sin(seed),s*.82,seed)
      if(j%3===0)fringe(w,body,drift,()=>path(.494),lite?3:5,1.173,seed)
    }
  }
  return panels
}

function linkages(w,upper,fore,i){
  const {part,turn,beam,lite,cable}=w
  const n=lite?7:12
  part(upper,'orb',iron,origin,[.206,.239,.193])
  turn(upper,bronze,origin,[[.016,.202],[.113,.197],[.173,.154],[.237,.14],
    [.439,.129],[.711,.091],[.913,.099],[1,.107]],n)
  turn(upper,iron,origin,[[.196,.156],[.263,.156],[.466,.141],[.677,.114],[.754,.116]],n)
  for(const [y,r,t,c] of [[.131,.189,.061,steel],[.23,.161,.044,brass],
    [.534,.143,.035,oxide],[.762,.124,.064,brass],[.913,.134,.046,steel]]){
    part(upper,'cuff',c,[0,y,0],[r,t,r])
  }
  for(let j=0;j<4;j++){
    const a=tau*j/4+i*.371
    beam(upper,j%2?bronze:steel,arc(a,.169,.19),arc(a,.122,.78),.021)
    part(upper,'stud',iron,arc(a,.184,.178),[.033,.031,.039],[0,a,0])
    if(!lite&&j%2)cable(upper,tar,[arc(a,.144,.17),arc(a+.174,.187,.386),arc(a+.09,.163,.68),arc(a,.107,.913)],.014)
  }
  // Riveted ball joints, hinged shells and the two exposed pistons
  // span the bend of every elbow.
  part(upper,'orb',iron,[0,1,0],[.177,.197,.174])
  turn(fore,steel,origin,[[0,.128],[.157,.169],[.269,.161],[.684,.107],[.92,.086],[1,.071]],n)
  turn(fore,iron,origin,[[.14,.174],[.233,.173],[.363,.155],[.723,.114],[.881,.107]],n)
  for(const [y,r,t,c] of [[.144,.184,.062,iron],[.214,.176,.026,copper],
    [.642,.133,.033,steel],[.858,.121,.071,iron],[.913,.114,.026,brass]]){
    part(fore,'cuff',c,[0,y,0],[r,t,r])
  }
  for(let j=0;j<6;j+=lite?2:1){
    const a=tau*j/6+.17
    beam(fore,j%2?bronze:brass,arc(a,.172,.229),arc(a,.111,.833),.017)
    part(fore,'stud',steel,arc(a,.161,.292),[.026,.04,.03],[0,a,0])
  }
  for(const s of [-1,1]){
    part(fore,'pin',iron,[s*.121,.067,0],[.106,.053,.105],[0,0,PI/2])
    part(fore,'pin',brass,[s*.146,.067,0],[.064,.054,.067],[0,0,PI/2])
    part(fore,'stud',steel,[s*.178,.067,0],[.032,.033,.032])
    beam(fore,iron,[.097*s,.057,-.083],[.116*s,.532,-.106],.029)
    beam(fore,copper,[.116*s,.532,-.106],[.079*s,.853,-.066],.021)
  }
  // Embossed hinge cap faces the player as the elbow opens.
  part(fore,'pin',iron,[0,.058,.138],[.151,.064,.151],up)
  w.rim(fore,bronze,[0,.058,.171],.124,.021)
  part(fore,'pin',brass,[0,.058,.18],[.061,.013,.061],up)
  part(fore,'stud',iron,[0,.058,.191],[.031,.031,.021])
}

function talons(w,s,i,palm,digits){
  const {part,beam,cable,lite}=w
  const threads=[]
  w.form('return')
  part(palm,'bead',meat,[0,.071,-.016],[.104,.089,.041])
  for(let j=0;j<4;j++){
    const x=(j-1.5)*.061
    beam(palm,bone,[x*.31,-.021,0],[x,.128,-.011],.024)
  }
  w.form('first')
  part(palm,'orb',iron,[0,.068,0],[.129,.156,.063])
  part(palm,'orb',bronze,[0,.078,-.021],[.123,.104,.057])
  part(palm,'rod',steel,[0,.017,0],[.091,.076,.083])
  w.form()
  for(let j=0;j<4;j++){
    const spread=j-1.5
    const x=spread*.063
    const length=.173-.027*abs(j-1.131)+.016*cos(i*3+j)
    const first=[x,.138-.017*abs(spread),-.011]
    const second=[x*1.374+s*.047,.149+length,.039+.019*spread]
    const third=[x*1.68+s*.128,.146+length*1.75,.104+.013*spread]
    const tip=[x*1.69+s*.302,.131+length*2.16,.237+.022*spread]
    w.form('return')
    part(digits,'bead',bone,first,[.04,.044,.044])
    part(digits,'stud',bone,second,[.039,.05,.039])
    part(digits,'stud',tooth,third,[.027,.034,.027])
    beam(digits,bone,first,second,.028)
    beam(digits,bone,second,third,.022)
    beam(digits,tooth,third,tip,.025,'spike')
    w.form('first')
    part(digits,'stud',iron,first,[.043,.043,.043])
    part(digits,'stud',steel,second,[.034,.041,.034])
    part(digits,'stud',brass,third,[.024,.032,.024])
    beam(digits,bronze,first,second,.032)
    beam(digits,iron,second,third,.026)
    beam(digits,steel,third,tip,.026,'spike')
    w.form()
    if(j===1||j===2){
      w.sculpt(digits,'talon',third,[s*.746,.936,1.078],[1.719,0,-s*.809,'ZXY'],
        {bone:i===1?brass:steel})
    }
    if(j===1||(!lite&&j===3)){
      const thread=w.joint('Suspended thread',digits)
      const length=.557+.228*sin(i+1.45*j+s)+.397*(2-i)
      cable(thread,tar,[origin,[.018,-length*.36,0],[-.012,-length*.86,.02],[0,-length,.034]],
        .009,{to:.003,sides:3,steps:5})
      part(thread,'gem',bronze,[0,-length,.034],[.012,.035,.012])
      // Keep the identity bind pose shared by every part of the rig.
      threads.push({thread,tip})
    }
    if(!lite){
      cable(palm,brass,[[x*.417,-.013,-.066],[x*.658,.066,-.093],[x,first[1],-.036]],.011,{to:.005})
    }
  }
  const first=[-s*.091,.04,.023],second=[-s*.187,.149,.038]
  beam(palm,bronze,first,second,.044)
  part(palm,'stud',iron,second,[.041,.041,.047])
  beam(palm,steel,second,[-s*.137,.249,.177],.037,'spike')
  return threads
}

function seals(w,s,i,b){
  const {rim,part,beam}=w
  if(i===0){
    rim(b,bronze,origin,.174,.02,[0,0,s<0?.953:PI+.953],.16,4.38)
    rim(b,ember,origin,.207,.008,null,1.78)
    part(b,'orb',black,origin,[.086,.086,.086])
  }else if(i===1){
    rim(b,brass,origin,.131,.017)
    part(b,'stud',ember,origin,[.061,.061,.061],null,1.87)
    for(let j=0;j<4;j++){
      const a=PI*j/2
      beam(b,copper,[0,0,0],[.227*sin(a),.227*cos(a),0],.037,'spike')
    }
  }else{
    for(const k of [-1,1]){
      part(b,'rod',brass,[0,k*.153,0],[.121,.037,.121])
      beam(b,copper,[.104*k,.151,.014],[.104*k,-.151,.014],.011)
      beam(b,ember,[0,k*.131,0],[0,-k*.016,0],.079,'spike',.637)
    }
  }
}

function sixHands(w){
  const arms=[]
  const {joint,lite}=w
  for(const s of [-1,1])for(let i=0;i<3;i++){
    const upper=joint('Upper arm'),fore=joint('Bracer'),palm=joint('Palm')
    const digits=joint('Knuckles',palm),gift=joint('Planetary seal')
    const socket=V(),wrist=V()
    const cords=joint('Moorings'),wrack=joint('Remnants'),sleeve=joint('Lacuna')
    const seed=i*2.171+s*.63
    const tide=w.trail(cords,seed,.457),shredsAtElbow=w.trail(wrack,seed+.287,.61)
    const row={s,i,upper,fore,palm,digits,gift,socket,wrist,cords,wrack,sleeve,pole:V(s*.66,-.64,-.34)}
    arms.push(row)
    w.form('return')
    longBones(w,upper,fore,.161,seed)
    w.form('first')
    linkages(w,upper,fore,i)
    w.form()
    w.sculpt(palm,'bracer',origin,[s*1.079,1,1.041])
    row.threads=talons(w,s,i,palm,digits)
    seals(w,s,i,gift)
    w.form('return')
    webbing(w,sleeve,wrack,seed,.498+.103*cos(seed),clot)
    webbing(w,wrack,cords,seed+.783,.224+.057*sin(seed),meat)
    w.form('first')
    webbing(w,sleeve,wrack,seed,.472+.103*cos(seed),wool)
    webbing(w,wrack,cords,seed+.783,.198+.057*sin(seed),tar)
    w.form()
    // These have separate roots in actor space so gravity keeps pulling
    // down even as the hand rolls through a full sweeping gesture.
    fringe(w,cords,tide,(j,q)=>[.059*cos(q),.012,.044*sin(q)],lite?3:5,1.057+.332*cos(seed),seed)
    fringe(w,wrack,shredsAtElbow,(j,q)=>[.079*cos(q),.054,.071*sin(q)],lite?2:5,1.042+.216*sin(seed),-seed)
    for(let j=0;j<(lite?1:2);j++){
      const path=t=>[s*(.053*cos(seed+5*t)+.03*j),.083-t*(.734-.111*j+.203*cos(seed+j)),
        .081*sin(t*3+seed)-.037*j]
      shreds(w,wrack,tar,shredsAtElbow,path,.263,s*seed,seed)
    }
  }
  return arms
}

export function forgeAstronomer(scene,lite,map){
  const w=workshop(scene,'The Last Astronomer',lite,map)
  const {joint,submit,root,pulse,current}=w
  const robe=joint('Oilskins'),body=joint('Gorget',robe),face=joint('Porcelain mask',body)
  const orbit=joint('Escapement'),hours=joint('Sun gear'),hand=joint('Meridian hand')
  skyClock(w,orbit,hours,hand)
  const engine=clockwork(w,body)
  const panels=mourningCoat(w,robe,body)
  w.form('return')
  const snarl=deathMask(w,face,'astronomer')
  w.form('first')
  porcelain(w,face)
  w.form()
  cowl(w,face,body)
  const arms=sixHands(w)
  submit()
  return {root,pulse,current,snarl,robe,body,face,orbit,hours,hand,engine,panels,arms}
}
