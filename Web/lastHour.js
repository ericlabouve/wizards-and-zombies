import {courtHeight} from './orreryHeight.js'
import {frostLizard} from './frostLizard.js'
import {workshop,cast,enamel,remains} from './guardianFoundry.js'
import {deathMask,longBones,ribCage} from './revenantCourt.js'
import {Group,Vector3,MathUtils,Mesh,ShaderMaterial,PlaneGeometry} from 'three'

const {cos,sin,PI,atan2}=Math,tau=2*PI,step=tau/12
const {smoothstep,clamp}=MathUtils
const {black,tar,cloth,oxide,brass,bronze,edge,ivory,ash,fire,ember,sun}=cast
const zero=[0,0,0]
const {bone,clot,meat}=remains

// Each hand holds five minutes of the dial. The individual sections are
// already broken, and only line up when all twelve wrists agree.
function build(scene,lite){
  // Build off-scene. The terrain hook visits the whole hierarchy on
  // insertion, and this is the one guardian built after the arena loads.
  const w=workshop(new Group(),'The Last Hour',lite,enamel())
  const {root,pulse,part,grid,cable,rim,turn,beam,joint,trail}=w
  const frame=joint('Eclipse'),body=joint('Vessel',frame),face=joint('Veil',body)
  const hours=[],needles=[]
  w.form('return')
  const snarl=deathMask(w,face,'keeper')
  ribCage(w,body,{top:.211,width:.59,depth:.397,height:.821,count:6,curve:.128})
  for(const s of [-1,1]){
    w.sculpt(body,'ribHook',[s*.551,.301,.123],[s*.831,.961,.931],[0,s*.214,-s*.512])
    cable(body,bone,[[s*.18,-.944,.046],[s*.321,-.631,.093],[s*.107,-.368,.087]],
      .079,{to:.041,steps:6})
    const drift=trail(body,s*2.73,.54)
    for(let i=0;i<4;i++){
      const x=s*(.229+i*.053)
      cable(body,i%2?clot:meat,[[x,.235,.261],[x*1.142,-.327,.322],[x*.743,-.74,.309],
        [x*1.129,-1.213-.184*sin(i*4+s),.357]],.044,{to:.003,drift,steps:9})
    }
  }
  w.form('first')
  turn(body,tar,zero,[[-1.25,.41],[-.94,.23],[-.64,.28],[-.22,.55],[0,.6],[.17,.3],[.36,.2]],24,.68,.055)
  w.form()
  // Anchoring the lower edge separately lets the torso tilt while the
  // mantle still brushes the salt, even during the overhead windup.
  const hem=joint('Ashen hem')
  for(const s of [-1,1])for(let j=0;j<8;j++){
    const a=j*.453,fold=j*5.17+s
    const panel=(u,v)=>{
      const angle=a+.624*(u-.5)+.08*sin(v*7+fold)
      const r=.346+.413*v+(1.051+.31*sin(fold))*v**3+.055*sin(9*u+v*7)
      const y=-.769-2.425*v+v**5*(.188+.117*cos(fold+9*u)+.042*sin(u*7))
      return [s*(r*sin(angle)+.16*v*v),y,.72*r*cos(angle)-.304*v*v,v**1.4]
    }
    grid(body,j%3?tar:cloth,6,lite?8:14,panel,{drift:hem,
      cut:(i,k)=>k>5&&(i*3+7*k+j)%29===0})
    cable(body,j%2?oxide:brass,Array.from({length:10},(_,i)=>panel(0,i/9)),.017,{to:.005,drift:hem})
  }
  // A train of salt slivers, twisted slightly out of step with the
  // movement at the waist. Each hem trails on its own spring.
  for(let j=0;j<12;j++){
    const a=j*step,drift=trail(body,j*1.7,1.3)
    const panel=(u,v)=>{
      const angle=a+.67*(u-.5)+v*.98
      const r=.29+.66*v**1.35+.078*sin(8*v)+.06*cos(u*tau)
      return [sin(angle)*r,-.86-v*(1.24+.23*sin(j*4)+.19*sin(PI*u)),
        cos(angle)*r*.74-.59*v*v]
    }
    grid(body,j%3===0?oxide:j%2?tar:cloth,8,lite?7:14,panel,{drift})
    cable(body,j%3?edge:ivory,Array.from({length:10},(_,i)=>panel(.05,i/9)),.036,{to:.006,drift})
  }
  for(let j=0;j<4;j++){
    const y=-.95+j*.074
    turn(body,j%2?brass:edge,[0,y,0],[[0,.32],[.04,.34],[.065,.31]],20,.76)
  }
  for(const s of [-1,1]){
    w.form('first')
    // The ribs close around a second eclipse suspended in the breast.
    for(let j=0;j<5;j++){
      const y=.16-j*.144,x=.73-.065*j
      cable(body,j===0?edge:ivory,[[s*x,y+.21,-.12],[s*x*.86,y,.17],
        [s*x*.62,y-.08,.34],[s*.094,y-.31,.38]],.102,{to:.018,steps:9,sides:6})
    }
    w.form()
    cable(body,brass,[[s*.2,-.72,.12],[s*.38,-.33,.32],[s*.57,.19,.21],[s*.42,.7,-.13]],.06,{to:.004,steps:10})
  }
  const heart=joint('Occultation',body)
  part(heart,'orb',sun,zero,[.166,.166,.15])
  rim(heart,fire,[0,0,.055],.166,.017,null,1.3)
  rim(heart,edge,zero,.219,.022)
  beam(body,fire,[0,-.53,.32],[0,-1.34,.38],.042,'spike',1.1)

  // Stacked vertebrae connect the raised mask to a narrow neck.
  for(let j=0;j<6;j++){
    const y=.193+.081*j
    turn(body,j%2?brass:bronze,[0,y,.149],[[0,.149],[.058,.159],[.078,.132]],14,.85)
  }
  for(const s of [-1,1])cable(body,edge,[[s*.257,.608,.223],[s*.15,.358,.289],[s*.227,.082,.309]],.019,{to:.011})
  w.form('first')
  // A lattice of gilt wire follows the keeper’s porcelain cheek.
  part(face,'orb',black,zero,[.302,.44,.264])
  const mask=(u,v)=>{
    const a=(u-.5)*2.91,b=v*PI
    const width=.357*sin(b)*(.79+.35*v)
    return [width*sin(a),-.05-.47*cos(b),.31*cos(a)*sin(b)+.066*(1-v)]
  }
  w.sculpt(face,'icon',[0,-.017,.046],[1.341,1.204,.938])
  for(let j=0;j<=5;j++){
    const lattice=Array.from({length:12},(_,k)=>{
      const [x,y,z]=mask(.55+j*.09,k/11)
      return [x,y,z+.073]
    })
    cable(face,j===0?edge:brass,lattice,j===0?.026:.011,{to:.007})
  }
  for(const s of [-1,1]){
    const r=[0,s*.45,s*.21]
    part(face,'orb',black,[s*.146,.021,.357],[.133,.039,.028],r)
    part(face,'bead',fire,[s*.143,.02,.387],[.069,.013,.019],r,2.2)
    cable(face,s<0?ivory:edge,[[0,.062,.36],[s*.16,.12,.317],[s*.34,.219,.12],[s*.57,.55,-.04]],.056,{to:.005,steps:11})
    const drift=trail(face,s*2)
    for(let i=0;i<3;i++){
      const x=s*(.296+.042*i)
      cable(face,i===1?fire:brass,[[x,.07,0],[x,-.24,.19],[x*1.2,-.77+.11*i,.25]],.016,{drift,to:.007,glow:i===1?.63:0,steps:7})
    }
  }
  w.form()
  w.sculpt(face,'diadem',[0,.057,.066],[1.08,1.09,1.041])
  rim(face,brass,[0,.14,-.204],.543,.05)
  rim(face,ember,[0,.14,-.2],.465,.013,null,1)
  for(let j=-4;j<=4;j++){
    const a=j*.29
    beam(face,j%2?edge:ivory,[.42*sin(a),.14+.42*cos(a),-.21],
      [.695*sin(a),.14+(.791-.127*(j%2)**2)*cos(a),-.19],.047,'spike')
  }

  for(const s of [-1,1]){
    // A line of suspended watch-chain descends from the diadem.
    const path=t=>[s*(.211+.388*t+.044*sin(PI*t)),.519-1.064*t,.236-.279*t*t]
    cable(face,brass,Array.from({length:9},(_,j)=>path(j/8)),.013,{to:.006})
    const tip=path(1)
    rim(face,edge,tip,.083,.013)
    part(face,'gem',fire,tip,[.022,.058,.028],null,.52)
    for(let j=0;j<7;j++)part(face,'bead',edge,path(j/7),[.022,.029,.018])
  }
  // Split a veil into narrow, separately weighted strips. Only the
  // upper hem touches the porcelain. Tiny pendants follow the torn tips.
  for(const s of [-1,1]){
    for(let j=0;j<5;j++){
      const drift=trail(body,s*(j+.3)*2.6,1.65)
      const clothPoint=(u,v)=>{
        const fold=u*PI*2+v*3+j
        const r=.26+.16*j*v+.46*v+.18*sin(PI*v)+.164*(u-.5)
        const x=s*(r+.051*cos(fold)+.081*sin(v*11+j)*v)
        const y= .97-v*(2.58-.15*j+.31*sin(u*PI)+.24*cos(4*j))
        const z=.21-.061*j-v*(.14+.064*j)+.08*sin(fold)+.17*sin(7*v+j)*v
        return [x,y,z]
      }
      grid(body,j%2?tar:cloth,7,lite?10:20,clothPoint,{drift})
      const edgeOfVeil=Array.from({length:12},(_,i)=>clothPoint(.99,i/11))
      cable(body,j%2?oxide:brass,edgeOfVeil,.014,{drift,to:.007,steps:16})
    }
    w.form('first')
    for(let k=0;k<3;k++){
      const x=.141+.045*k
      cable(face,k?brass:fire,[[x*s,0,.337],[s*x,-.076,.329],[s*(x-.014),-.16-k*.05,.293]],
        .01,{to:.005,steps:5,glow:k?0:.4})
    }
    w.form()
    for(let j=0;j<9;j++){
      const a=j/8
      part(body,'stud',brass,[s*(.215+.34*a),-.593-.223*sin(a*PI)+.412*a,.373-.27*a], [.032,.036,.032])
    }
  }
  // The chained mantle repeats the eclipse in the breastplate. Ghost
  // cloth is anchored along each shoulder and carried past the clock rim.
  for(const s of [-1,1]){
    w.sculpt(body,'mantle',[s*.681,.299,.079],[s*1.157,1.316,.907],[.124,s*.323,.202*s])
    w.form('return')
    w.sculpt(body,'mantle',[s*.478,-.947,.281],[s*1.476,1.914,1.272],[.081,s*.46,.386*s],
      {oxide:clot,edge:brass})
    w.form()
    for(let k=0;k<4;k++){
      const drift=trail(body,1.67*s*(k+2),1.46)
      const train=(u,v)=>{
        const flutter=.12*sin(v*11+k*2.4)+.041*sin(v*29+k)
        const x=.27+.21*k+v*(1.04+.19*k)+.21*sin(v*6.8+k)+u*.287*(1-.97*v)
        const y=.64-.067*k-(2.25+.16*k+.112*cos(u*11+k))*v
        return [s*(x+flutter*v),y,-.14-.06*k-v*v*.89+.093*sin(u*9+v*4),v*v]
      }
      grid(body,k%2?tar:cloth,5,lite?12:22,train,{drift,
        cut:(i,j)=>j>6&&(j*7+i+3*k)%23===0})
      cable(body,k%2?brass:oxide,Array.from({length:14},(_,j)=>train(.04,j/13)),.014,{to:.002,drift})
    }
    for(let j=0;j<3;j++){
      const line=t=>[s*(.118+.63*t),-.586+j*.128+.632*t-.21*sin(PI*t),.436-.18*t]
      cable(body,edge,Array.from({length:11},(_,k)=>line(k/10)),.009,{steps:15})
      for(let n=0;n<7;n++)part(body,'stud',n%2?brass:edge,line(.19+.114*n),[.019,.026,.019])
    }
    for(let k=0;k<4;k++){
      const x=s*(.117+.062*k)
      cable(body,k%2?edge:brass,[[x,-.93,.241],[1.63*x,-1.28,.37],[2.52*x,-1.77+.13*k,.318]],
        .012,{to:.006,steps:7})
      part(body,'gem',k%2?ivory:edge,[2.52*x,-1.8+.13*k,.318],[.033,.118,.033])
    }
  }
  w.sculpt(body,'pendant',[0,-.831,.313],[1.062,1.316,.988],[-.049,0,0])
  rim(body,edge,[0,-.847,.268],.146,.024)
  part(body,'gem',fire,[0,-.847,.288],[.083,.177,.076],null,.45)
  for(let i=0;i<12;i++){
    const arm=joint('Radius',frame),wrist=joint('Knuckle',arm)
    const ring=joint('Hour arc',frame),upper=joint('Humerus',arm),fore=joint('Ulna',arm)
    hours.push({arm,wrist,ring,upper,fore})
    w.form('return')
    longBones(w,upper,fore,.104,i*3.21)
    const side=i<6?1:-1
    const drift=trail(arm,i*.933,.617)
    for(let j=0;j<3;j++){
      const k=side*(-.118-.023*j)
      cable(arm,j===0?meat:clot,[[0,.45,0],[k,.643,.083],[k-.01,1.033,.088],
        [k-.074*side+.105*cos(i+j),1.156+.247*sin(j*4+i),.091]],.032,{to:.005,drift,steps:6})
    }
    w.form('first')
    // Tension cables on the concave edge of each sweeping arm.
    const rail=[[0,.25,0],[-.18,.67,.08],[-.24,1.04,.21],[-.11,1.41,.08],[0,1.61,0]]
    cable(arm,ivory,rail,.121,{to:.062,steps:12,sides:7})
    cable(arm,ivory,rail.map(([x,y,z])=>[x-.049,y,z+.095]),.084,{to:.017,steps:11})
    cable(arm,edge,[[.03,.47,0],[-.058,1.11,.171],[0,1.58,.066]],.021,{steps:8})
    part(arm,'orb',brass,[-.24,1.04,.21],[.13,.14,.126])
    part(arm,'stud',fire,[-.24,1.04,.337],[.057,.057,.031],null,.88)
    w.form()
    turn(wrist,brass,zero,[[-.17,.127],[-.132,.145],[-.082,.093],[0,.115]],10)
    w.form('return')
    for(let f=-2;f<=2;f++){
      const x=side*f*.052,h=.418-.017*f*f+.027*sin(i+f)
      const first=[x,.169-.009*f*f,.029]
      const second=[x*1.511+.011*side,.288-.017*f*f,.091+.025*cos(f)]
      const third=[x*1.74+.049*side,h,.097-.026*f]
      const tip=[third[0]+.046*side,h+.042,third[2]-.141]
      beam(wrist,bone,[x*.42,0,.011],first,.027)
      part(wrist,'bead',bone,first,[.034,.042,.034])
      beam(wrist,bone,first,second,.024)
      part(wrist,'stud',bone,second,[.031,.036,.031])
      beam(wrist,bone,second,third,.022)
      part(wrist,'stud',bone,third,[.027,.029,.027])
      beam(wrist,bone,third,tip,.023,'spike')
    }
    part(wrist,'bead',meat,[0,.06,-.041],[.119,.091,.049])
    rim(wrist,edge,[0,-.134,0],.139,.014,[PI/2,0,0])
    w.form('first')
    part(wrist,'orb',ash,[0,.132,0],[.15,.192,.077])
    rim(wrist,edge,[0,.165,.077],.066,.018)
    part(wrist,'stud',ember,[0,.165,.076],[.047,.047,.025],null,1.3)
    for(let f=-2;f<=2;f++){
      const x=f*.061,h=.47-.027*f*f
      cable(wrist,ivory,[[x*.69,.157,.03],[x,.293,.117],[x*1.3,h,.092],[x*1.32,h+.04,-.081]],.041,{to:.014,steps:6})
    }
    w.form()
    const center=[0,-1.58,-.043]
    w.sculpt(ring,'verge',center)
    const arc=(r,width,c,glow=0)=>rim(ring,c,center,r,width,[0,0,PI/2-step*.49],glow,.98*step,lite?6:11)
    arc(2,.073,brass);arc(2.15,.024,edge);arc(1.879,.015,fire,.84)
    for(let k=-2;k<=2;k++){
      const a=k*step/5,r=k===0?i%3===0?2.68:2.46:2.22
      beam(ring,k===0?ivory:edge,[2*sin(a),2*cos(a)-1.58,-.04],
        [r*sin(a),r*cos(a)-1.58,-.04],k===0?.091:.029,'spike')
    }
  }
  for(let i=0;i<3;i++){
    const b=joint('Escapement',frame),h=1.79+i*.38
    needles.push(b)
    beam(b,brass,[0,-.65,0],[0,h,0],.088,'flute')
    for(const s of [-1,1]){
      cable(b,i===2?ember:fire,[[0,.39,.09],[s*.134,h*.72,.05],[0,h,.05]],.028,{steps:8,to:.01,glow:1.4})
    }
    part(b,'gem',edge,[0,h-.11,0],[.126,.324,.051])
    rim(b,edge,[0,-.68,0],.17,.031)
  }
  // The workshop binds joint-local geometry at the origin. Applying the
  // offsets before binding folds the clock into the wearer's ribcage.
  const stride=clockworkFeet(w)
  const lead=frostLizard(w)
  w.submit(7.3)
  face.position.set(0,.839,.244)
  face.scale.set(.786,.854,.843)
  heart.position.set(0,-.31,.498)
  for(const {wrist} of hours)wrist.position.y=1.58
  const shadow=shadowOfTime()
  shadow.material.userData.flat=true
  root.add(shadow)
  scene.add(root)
  return {stride,lead,root,frame,body,face,hem,snarl,heart,pulse,hours,needles,shadow,current:w.current}
}

export function lastHour(scene,lite){
  let model
  return (d,dt,voice=0)=>{
    const state=d[1850]
    if(d[1990]!==6||state===8||d[3412]!==3){
      if(model)model.root.visible=false
      return
    }
    model??=build(scene,lite)
    const {root,frame,body,face,hem,snarl,heart,pulse,hours,needles,shadow,current}=model
    const returned=d[3456]>=1
    const p=clamp(d[1857],0,1),hit=clamp(d[1863],0,1)
    const dead=state===7?p:0,spread=smoothstep(dead,.21,.96)
    const born=state===2?smoothstep(p,0,.81):1
    const strike=state===5?sin(PI*p):0,wind=state===4?smoothstep(p,0,1):state===5?1-smoothstep(p,0,.25):0
    const stun=state===6?sin(PI*p):0,walk=state===3?1:0
    const reverse=state===5&&(d[3233]===6||d[3233]===4)
    const swing=reverse?1-Math.abs(1-2*p):0
    const t=d[10]-dead*dead*10
    root.visible=true
    root.position.set(d[1851],0,d[1852])
    const aim=state===4||state===5?1860:1853
    if(d[aim]||d[aim+1])root.rotation.y=atan2(d[aim],d[aim+1])
    root.scale.setScalar(.001+.999*born)
    frame.scale.setScalar(1-.999*smoothstep(dead,.73,.934))
    // Break the seal in the chest. The halo swallows the body, then the lens.
    shadow.visible=dead>.16
    if(shadow.visible){
      const swallow=smoothstep(dead,.73,1)
      const width=.3+2.7*smoothstep(dead,.19,.88)+swallow*10
      shadow.position.set(0,courtHeight(d[1851],d[1852])+2.61+.94*spread,.69+.5*spread)
      shadow.scale.setScalar(width)
      shadow.material.uniforms.elapsed.value=dead
    }
    hem.position.set(.044*sin(t),3.244+spread*1.71,-.073*walk)
    hem.rotation.y=.095*sin(t*1.831)+.114*strike
    hem.scale.copy(frame.scale)
    if(returned)snarl({t,wind,cast:strike,stun,dead,voice})
    frame.position.y=3.366+.083*sin(2*t)+.34*wind-.086*strike+spread
    body.rotation.set(.12*walk+.38*stun-.28*dead-.15*hit,.105*sin(t*1.4),.05*cos(t))
    body.position.z=.53*strike-.16*wind
    face.rotation.set(.097+.066*voice+.51*stun-.71*dead+.05*sin(t*3),-.076*sin(t*1.4),.135*sin(t*.83))
    heart.scale.setScalar(1+.107*sin(t*5)+wind*.5+dead)
    for(let i=0;i<12;i++){
      const {arm,wrist,ring,upper,fore}=hours[i],wave=sin(i*step*3+t*2)
      const a=i*step+t*.133+wind*.55-1.23*strike-4*spread
      const side=i<6?1:-1,row=i%6
      const pitch=.046*wave-.13*wind+.25*strike
      const radial=1.113
      ring.rotation.set(returned?0:pitch,returned?0:.03*wave,a,'ZXY')
      ring.scale.setScalar(radial)
      const sweep=returned?0:pitch
      ring.position.set(-sin(a)*(1.58*radial*cos(sweep)+spread*3),
        cos(a)*(1.58*radial*cos(sweep)+spread*3),-.49+spread*wave*2+sin(sweep)*1.58*radial-(returned?.271:0))
      // In the return the clock runs free behind the hands. Each pair
      // reaches independently while the seal still collapses on cue.
      const angle=returned?side*(.621+row*.369+.042*wave+.109*wind-.184*strike-3*spread):a
      arm.rotation.set(pitch,.03*wave,angle,'ZXY')
      arm.position.set(-sin(angle)*spread*3,cos(angle)*spread*3,-.49+spread*wave*2)
      arm.scale.setScalar(returned?1.253+.245*sin(row*.628)+.104*wave:radial)
      if(returned){
        // Equal length halves bend symmetrically to keep the wrist at
        // exactly 1.58 while the paired ulnae open and close.
        const bend=side*(.219+.084*wave+.152*wind-.138*strike)
        upper.rotation.z=bend
        upper.scale.y=fore.scale.y=.79/cos(bend)
        fore.position.set(-sin(bend)*upper.scale.y,.79,0)
        fore.rotation.z=-bend
      }
      wrist.scale.setScalar(returned?.831:1)
      wrist.rotation.set(.11*wave+.43*wind+spread*i,.12*wave,spread*i+
        (returned?side*(.363+.146*wave+.198*strike-.137*row):0))
    }
    for(let i=0;i<3;i++){
      const b=needles[i],a=-t*(.116+i*i*.27)+i*2.14+spread*11+3.14*swing
      b.rotation.set(spread*4,0,a,'ZXY')
      b.position.set(-sin(a)*spread*5,cos(a)*spread*5,-.174+i*.113+spread)
    }
    pulse.turns.value=d[3456]
    pulse.value.set(.85+.17*sin(t*3)+wind+strike+dead*2,hit+dead*2,t)
    model.stride(d[1865],d[1866],wind,strike,dead)
    model.lead({t,wind,strike,stun,walk,dead,frame,hit,distance:d[1865],speed:d[1866]})
    current({t,dormant:0,walk,wind,cast:strike,flare:hit,stun,dead})
  }
}

// The clock can rise and pitch without lifting the planted foot. An
// overlapping upper greave slides out of the split hem during the windup.
function clockworkFeet({joint,part,turn,beam,rim,root}){
  const feet=[],marks=[new Vector3(),new Vector3()]
  for(const s of [-1,1]){
    const shoe=joint('Hour sabaton')
    feet.push(shoe)
    turn(shoe,tar,zero,[[.14,.143],[.4,.16],[.8,.177],[1.16,.235],[1.87,.204],[2.45,.145]],12)
    turn(shoe,bronze,zero,[[.17,.212],[.29,.217],[.45,.158],[.86,.24],[.96,.208]],12)
    for(const y of [.21,.34,.81])rim(shoe,edge,[0,y,0],y===.34?.187:.222,.022,[PI/2,0,0])
    part(shoe,'gem',brass,[0,.92,.191],[.21,.304,.109])
    part(shoe,'gem',black,[0,.92,.216],[.137,.215,.12])
    part(shoe,'gem',fire,[0,.92,.326],[.025,.104,.026],null,.59)
    part(shoe,'orb',black,[0,.098,.134],[.22,.097,.374])
    for(let i=0;i<4;i++){
      part(shoe,'orb',i%2?brass:bronze,[0,.18-.023*i,.081+.112*i],[.215-.015*i,.129-.015*i,.184])
    }
    for(const k of [-1,0,1])
      beam(shoe,ivory,[.094*k,.137,.36],[.136*k,.037,.691-.091*Math.abs(k)],.063,'spike')
  }
  const shade=new Mesh(new PlaneGeometry(4.6,4.6,12,12).rotateX(-PI/2),new ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{marks:{value:marks},opacity:{value:1}},
    vertexShader:`varying vec2 p;
      void main(){ p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader:`varying vec2 p;
      uniform vec3 marks[2];
      uniform float opacity;
      void main(){
        float a=.61*exp(-1.53*dot(p,p));
        for(int i=0;i<2;++i){
          vec2 q=(p-marks[i].xy)*vec2(3.55,1.96);
          a+=marks[i].z*.83*exp(-dot(q,q));
        }
        gl_FragColor=vec4(.006,.009,.014,min(.93,a)*opacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }))
  shade.position.y=.037
  shade.name='The keeper’s footprints'
  root.add(shade)
  return (distance,speed,wind,strike,dead)=>{
    const fold=smoothstep(dead,.25,.78),walk=smoothstep(speed,0,2.5)
    shade.material.uniforms.opacity.value=1-fold
    for(let i=0;i<2;i++){
      const foot=feet[i],s=i*2-1,phase=PI*(distance/1.27+i)
      const lift=Math.max(0,sin(phase))*walk
      foot.scale.setScalar(1-.999*fold)
      foot.position.set(s*(.39+.044*wind)*(1-fold),.005+.255*lift+3.3*fold,
        (s*.145-.61*walk*cos(phase)+.47*strike*i)*(1-fold))
      foot.rotation.set(-.22*lift,.123*s,0)
      marks[i].set(foot.position.x,foot.position.z+.14,1-lift)
    }
  }
}

// Face the camera even as it rolls. Time here is the replicated defeat
// phase, so a client catching up after a stall sees the same eclipse.
function shadowOfTime(){
  const mat=new ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{elapsed:{value:0}},
    vertexShader:`
      varying vec2 offset;
      void main(){
        vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.);
        offset=position.xy;
        c.xy+=offset*length(modelMatrix[0].xyz);
        gl_Position=projectionMatrix*c;
      }`,
    fragmentShader:`
      varying vec2 offset;
      uniform float elapsed;
      void main(){
        float r=length(offset),a=atan(offset.y,offset.x+.00001);
        float t=elapsed,dist=r-.61;
        float arc=abs(dist);
        float angle=a+t*5.4+3.*dist;
        float f=sin(13.*angle+sin(7.*a-t*13.))*.4+.6*sin(31.*angle+7.*t);
        float striae=pow(max(0.,cos(77.*angle+3.*f)),4.);
        float fire=exp(-17.*abs(dist-.02-.025*f));
        float rad=exp(-6.*arc)*(.54+.4*f+.29*striae);
        float wick=exp(-104.*arc);
        float hands=pow(abs(cos(a*6.+t*12.+2.*dist)),48.)*smoothstep(.48,.72,r);
        vec3 c=vec3(.009,.006,.024)+vec3(3.8,2.74,1.93)*wick
          +vec3(1.21,.397,.064)*(fire+.53*rad)
          +vec3(1.,.66,.27)*(.26*hands+.11*striae*rad);
        float alpha=1.-smoothstep(.601,.651,r);
        alpha=max(alpha,(1.-smoothstep(.73,1.37,r))*(fire+.77*rad+hands));
        gl_FragColor=vec4(c,min(1.,alpha)*smoothstep(.16,.31,t));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const eclipse=new Mesh(new PlaneGeometry(2.8,2.8),mat)
  eclipse.name='The lost second'
  eclipse.visible=false
  eclipse.renderOrder=6
  return eclipse
}
