import {Vector3,MathUtils,Mesh,ShaderMaterial,PlaneGeometry,InstancedBufferGeometry,InstancedBufferAttribute} from 'three'
import {cast,rime,remains} from './guardianFoundry.js'
import {longBones} from './revenantCourt.js'

const {sin,cos,PI,abs,max}=Math,tau=2*PI
const {smoothstep,lerp}=MathUtils
const {ivory,ash,brass,edge,black,bronze,cloth,tar}=cast
const {hide,plate,scale,glacier,split,ice}=rime
const {bone,root,clot,meat,sinew,ghost}=remains
const V=(...p)=>new Vector3(...p)
const up=V(0,1,0),origin=[0,0,0]

// Sculpt one animal and the hand that leads it inside the keeper's existing
// skinned draw. The three pairs of legs alternate in two stable tripods.
export function frostLizard(w){
  const {joint,part,grid,beam,cable,rim,lite}=w
  const animal=joint('Rime'),spine=joint('Scutes',animal)
  const skull=joint('Frost lizard',spine),jaw=joint('Bite',skull)
  const feet=[],tail=[],fans=[],links=[]
  const oval=(b,c,p,s,r,g=0)=>part(b,'orb',c,p,s,r,g)
  // A section through the animal is wider below the dorsal spines.
  // Rows are Z, height, half width and half depth.
  function flesh(b,rows,color){
    grid(b,color,lite?12:20,rows.length-1,(u,v,i,j)=>{
      const [z,y,x,h]=rows[j],a=u*tau
      return [x*sin(a)*(1-.14*cos(a)),y+h*cos(a),z]
    })
  }
  w.form('return')
  // Flared paired ribs trace the original barrel. The last two ribs
  // float free of the breastbone and expose the cervical vertebrae.
  for(let i=0;i<12;i++){
    const z=.927-.183*i,t=i/11,h=.496+.125*z-.046*t
    const r=.484+.085*sin(t*PI+.137)-.17*t*t
    oval(spine,root,[0,h-.085,z],[.163,.116,.127])
    beam(spine,bone,[0,h-.09,z],[0,h+.131,z-.106],.073,'spike')
    for(const s of [-1,1]){
      const x=s*r
      cable(spine,bone,[[0,h-.082,z],[x*.551,h-.079,z-.028],[x,h-.307,z-.071],
        [x*.94,-.058,z-.138],[x*.556,-.297+.121*t,z-.192],
        [x*(i>8?.373:.131),-.342+.147*t,z-.18]],.057,{to:i>8?.008:.023,steps:lite?6:9,sides:5})
      if(i%3!==2)beam(spine,root,[x*.451,h-.11,z],[x*.788,h+.067,z-.247],.048,'spike')
      if(i===1||i===4||i===9){
        const p=[s*.346,.052,z]
        oval(spine,meat,p,[.164,.183,.204])
        cable(spine,root,[[s*.114,h-.075,z],[x*.721,h-.161,z],p],.071,{to:.145,steps:5})
      }
    }
  }
  for(const s of [-1,1]){
    for(let i=0;i<5;i++){
      const x=s*(.127+.074*i)
      cable(spine,i%2?clot:meat,[[x*.64,.457,.914],[x,.417-.049*i,.49],
        [x*.941,.301-.034*i,.18],[x*.719,.338-.02*i,-.391-.128*i]],.078,{to:.011,steps:9})
      cable(spine,i===2?sinew:meat,[[s*.393,.131,-.813],[s*.487,.052,-.657],
        [s*.46,-.099,-.592+.029*i],[s*(.469+.051*sin(i)),-.284+.069*cos(i*4.3),-.418+.041*i]],.034,{to:.006})
    }
  }
  cable(spine,root,[[0,-.18,1.04],[0,-.34,.38],[0,-.301,-.407],[0,-.168,-.914]],.078,{to:.046})
  oval(spine,clot,[0,.248,1.061],[.269,.294,.291])
  w.form('first')
  flesh(spine,[[-1.26,.01,.18,.15],[-.99,0,.39,.34],[-.78,0,.51,.403],[-.36,0,.474,.42],
    [.01,.02,.47,.48],[.28,.04,.554,.511],[.62,.101,.59,.47],[.83,.153,.456,.411],
    [1,.236,.37,.344],[1.29,.25,.29,.274]],hide)
  w.form()
  // Faceted crystals grow through the overlapping armour.
  function shard(b,p,d,r,i){
    const [x,y,z]=p,[dx,dy,dz]=d
    // Grow asymmetrical hexagonal prisms. Adjacent facets carry different
    // depths of blue, with a clear tip above an opaque mineral socket.
    const length=.89+.24*cos(i*4.4+x*8),tilt=.46*i
    const point=(a,t,k)=>{
      const w=r*k,side=w*cos(a+tilt)
      return [x+dx*t+side,y+dy*t+.63*w*sin(a+tilt),z+dz*t+.89*w*sin(a+tilt)]
    }
    for(let j=0;j<6;j++){
      const a=j*PI/3
      const shade=(j+i)%5
      grid(b,shade===0?split:shade===2?ice:glacier,1,3,(u,v,_,k)=>{
        const shoulder=.64+.079*sin(3*(j+u)+tilt)
        const t=k===0?0:k===1?.21:k===2?shoulder:1
        return point(a+u*PI/3,t*length,[.49,1,.61,.006][k])
      },{glow:.065})
    }
    beam(b,plate,p,[x+dx*.29,y+dy*.29,z+dz*.29],r*1.32,'flute')
  }
  for(let j=0;j<9;j++){
    const z=.87-j*.24,h=.5+.16*z,l=.296+.329*(1-j/9)
    shard(spine,[0,h-.07,z],[.032*sin(j*4),l,-.36],.147,j)
    for(const s of [-1,1]){
      shard(spine,[s*.275,h-.16,z],[s*.207,l*.69,-.31],.111,j+1)
      w.form('first')
      if(!lite||j%2===0){
        w.sculpt(spine,'scute',[s*(.374-.032*abs(z)),h-.223,z],[s*1.067,.991,1.149],[.338,s*.238,-s*1.031])
      }
      if(!lite)shard(spine,[s*.409,h-.26,z],[s*.198,.157,-.22],.076,j+2)
      for(let k=0;k<(lite?1:2);k++){
        const x=s*(.412+.068*k-.09*abs(z))
        oval(spine,j%2?plate:scale,[x,h-.305-.162*k,z],[.119,.096,.249],[.31,s*.32,s*.26])
      }
      w.form()
    }
  }
  for(let i=0;i<12;i++){
    const b=joint('Whip',i?tail[i-1]:spine),r=.255-i*.019
    tail.push(b)
    w.form('return')
    oval(b,bone,[0,0,-.041],[r*.747,r*.74,.087])
    oval(b,root,[0,0,-.148],[r*.418,r*.43,.114])
    for(const s of [-1,1]){
      beam(b,bone,[0,0,-.038],[s*1.78*r,.047,-.214],r*.397,'spike')
      beam(b,i%3?meat:clot,[s*r*.433,.018,.013],[s*r*.45,.017,-.271],r*.24,'flute')
    }
    w.form('first')
    oval(b,hide,[0,0,-.116],[r,r,.271])
    w.form()
    shard(b,[0,r*.7,-.106],[0,r*1.21+.09,-.213],.41*r,i)
    w.form('first')
    for(const s of [-1,1])beam(b,scale,[s*r*.68,0,.034],[s*r*1.44,.035,-.29],r*.52,'spike')
  }
  // The skull is all cheekbone and wedge. A second pair of eyes sits
  // beneath the forward horns, above the larger hunting eyes.
  w.form('return')
  // Paired maxillae and a fenestrated muzzle. The bridge and the brow
  // remain bone, while both lower rails open with the existing Bite joint.
  flesh(skull,[[-.18,.049,.263,.168],[0,.143,.359,.251],[.21,.157,.367,.214],
    [.402,.161,.261,.127],[.613,.092,.143,.099],[.821,.027,.104,.052],[.86,.007,.009,.016]],bone)
  oval(skull,clot,[0,-.049,.247],[.267,.101,.276])
  oval(jaw,meat,[0,.047,.349],[.164,.042,.266])
  for(const s of [-1,1]){
    cable(skull,bone,[[s*.295,.052,.032],[s*.361,-.022,.223],[s*.305,-.019,.484],
      [s*.215,-.031,.698],[s*.124,-.041,.808],[0,-.034,.851]],.086,{to:.047,steps:10,sides:6})
    cable(skull,bone,[[s*.088,.116,.747],[s*.166,.126,.641],[s*.281,.101,.536],
      [s*.41,.131,.237],[s*.409,.219,-.073]],.023,{to:.069,steps:8})
    cable(skull,bone,[[s*.125,-.037,.799],[s*.206,.053,.693],[s*.198,.157,.536],
      [s*.142,.284,.341],[s*.271,.409,.113]],.037,{to:.019,steps:7})
    oval(skull,black,[s*.153,.048,.731],[.041,.046,.078],[0,s*.431,0])
    cable(jaw,bone,[[s*.357,.081,.014],[s*.322,.009,.217],[s*.244,-.019,.472],
      [s*.162,.012,.696],[s*.083,.022,.791],[0,.031,.811]],.081,{to:.034,steps:9,sides:6})
    for(let j=0;j<5;j++){
      const z=.092+.049*j
      cable(skull,j%2?clot:meat,[[s*.343,.149,z],[s*.418,.051,z-.072],[s*.359,-.104,z-.112],
        [s*.338,-.256-.08*sin(j*4.7),z-.161]],.052,{to:.012,steps:6,drift:jaw})
    }
    for(let j=0;j<2;j++){
      const x=s*(.288-j*.078),y=.154+j*.161,z=.518-.168*j,f=j?.717:1
      oval(skull,black,[x,y,z],[.142*f,.119*f,.078*f],[0,s*.54,s*.42])
      oval(skull,ghost,[x+s*.046*f,y,z+.065*f],[.032*f,.045*f,.03*f],null,1.45)
      cable(skull,bone,[[x-s*.099*f,y+.012*f,z+.047*f],[x+s*.016*f,y+.101*f,z+.038*f],
        [x+s*.101*f,y+.156*f,z-.047*f],[x+s*.173*f,y+.218*f,z-.287*f]],.038,{to:.073,steps:6})
    }
  }
  w.form('first')
  flesh(skull,[[-.23,.03,.14,.11],[-.04,.086,.398,.344],[.171,.105,.472,.316],
    [.377,.108,.39,.267],[.564,.078,.283,.213],[.79,.036,.221,.147],[.862,.01,.119,.104],
    [.89,.015,.003,.006]],plate)
  flesh(jaw,[[-.04,.024,.17,.041],[.19,.022,.33,.088],[.52,-.012,.272,.078],
    [.74,.019,.189,.084],[.803,.03,.076,.042],[.825,.044,.002,.003]],hide)
  oval(jaw,0x601942,[0,.092,.384],[.255,.06,.391])
  oval(jaw,0xa13b74,[0,.14,.498],[.109,.043,.246])
  oval(skull,0x2b0f32,[0,-.117,.419],[.313,.089,.409])
  for(const s of [-1,1]){
    w.form('first')
    for(let k=0;k<2;k++){
      const x=s*(.288-k*.078),y=.154+k*.161,z=.518-.168*k,f=k?.52:.81
      const a=[0,s*.54,s*.42]
      oval(skull,black,[x,y,z],[.148*f,.097*f,.066*f],a)
      oval(skull,glacier,[x+s*.017,y,z+.023],[.109*f,.058*f,.068*f],a,.59)
      oval(skull,black,[x+s*.053,y,z+.075],[.018*f,.061*f,.016*f],a)
      // Narrow, swept lids shadow the upper arc of the iris.
      cable(skull,plate,[[x-s*.075*f,y-.01*f,z+.082*f],[x+s*.024*f,y+.052*f,z+.072*f],
        [x+s*.117*f,y+.106*f,z-.018*f],[x+s*.176*f,y+.17*f,z-.151*f]],.032*f,{to:.057*f,steps:7})
      cable(skull,scale,[[s*.097,y-.01,z+.117],[x,y+.097*f,z+.027],
        [x+s*.13,y+.174*f,z-.19],[x+s*.19,y+.251*f,z-.53]],.064,{to:.01,steps:8})
    }
    w.form()
    w.sculpt(skull,'cheek',[0,-.043,.006],[s,1,1])
    w.form('return')
    w.sculpt(skull,'thorn',[s*.273,.214,.104],[s*.971,1.021,1],[-.514,0,-s*.164])
    w.form()
    cable(skull,scale,[[s*.056,.129,.812],[s*.103,.257,.527],[s*.048,.401,.148],
      [s*.119,.54,-.284]],.073,{to:.006,steps:10})
    for(let j=0;j<4;j++){
      const x=s*(.395-.043*j),y=.075-.058*j,z=.334+.056*j
      beam(skull,scale,[x,y,z],[x+s*.278,y-.126,z-.384],.088,'spike')
      if(!lite)cable(skull,ice,[[x,y,z],[x+s*.098,y+.017,z-.092],[x+s*.278,y-.121,z-.384]],.01,{to:.002})
    }
    w.form('first')
    oval(skull,black,[s*.145,.091,.796],[.04,.027,.061],[0,s*.43,0])
    cable(skull,scale,[[s*.13,-.053,.844],[s*.31,-.073,.544],[s*.49,.044,.224],
      [s*.597,.17,-.226]],.049,{to:.018,steps:7})
    w.form()
    shard(skull,[s*.291,.251,.11],[s*.216,.428,-.591],.109,1)
    w.form('first')
    cable(jaw,plate,[[s*.125,.013,.761],[s*.25,-.031,.552],[s*.323,.011,.214],
      [s*.412,.003,.012]],.037,{to:.064,steps:8})
    for(let j=0;j<4;j++){
      const x=s*(.176+j*.042),z=.683-j*.137
      beam(jaw,scale,[x,-.03,z],[x+s*.035,-.115-j*.032,z-.1],.044,'spike')
    }
    w.form()
    for(let k=0;k<8;k++){
      const t=k/7,x=s*(.34-.216*t*t),z=.228+.58*t
      beam(skull,ice,[x,-.048,z],[x*.95,-.221-.114*(k===5),z-.025],.037,'spike')
      beam(jaw,ivory,[x*.91,.061,z-.05],[x*.85,.171,z-.028],.025,'spike')
    }
    // Folded membranes with raised struts flare when the jaw opens.
    const fan=joint('Gill',skull)
    fans.push({s,fan})
    const fin=(u,v)=>{
      const a=2.87*u-1.24,q=(.565+.122*cos(6*tau*u)+.126*u)*v
      return [s*q*cos(a),q*sin(a)*(a<0?.68:1)-.095*v,-.43*v+.054*sin(tau*6*u)*v]
    }
    for(let j=0;j<5;j++){
      const a=-.912+j*.454
      if(lite&&j%2)continue
      w.sculpt(fan,'sail',[.119*s*cos(a),.117*sin(a),-.092],[s*1.182,.872,.977],[0,0,s*(a-.26)])
    }
    w.form('return')
    grid(fan,clot,36,5,fin,{cut:(i,j)=>j>2&&i%6>1&&i%6<5||j>3&&(i+j)%4===1})
    for(let k=0;k<7;k++)beam(fan,bone,origin,fin(k/6,.843),.043,'spike')
    w.form('first')
    grid(fan,split,36,4,fin,{glow:.06})
    w.form()
    if(!lite)for(let j=0;j<12;j++){
      cable(fan,j%2?glacier:plate,[fin(j/12,.16),fin((j+.19)/12,.43),fin(j/12,.88)],.021,{to:.006})
    }
    for(let k=0;k<7;k++){
      beam(fan,ice,origin,fin(k/6,1.08),.026,'spike',.14)
      if(k<6)cable(fan,glacier,[fin(k/6,1),fin((k+.5)/6,.99),fin((k+1)/6,1)],.014,{glow:.4,steps:5})
    }
  }
  // The brass locking collar has one ring on the keeper's side.
  for(let i=0;i<3;i++)rim(spine,i===1?bronze:edge,[0,.205,.88+.087*i],.447,i===1?.085:.032,[.27,0,0])
  for(let j=-4;j<=4;j++){
    const a=.526*j
    part(spine,'stud',edge,[.529*sin(a),.206+.488*cos(a),.97+.124*cos(a)],[.057,.057,.057])
  }
  const hook=V(.141,.714,1.088)
  for(const s of [-1,1]){
    const x=s*.48
    oval(spine,bronze,[x,.091,.902],[.066,.206,.196])
    w.sculpt(spine,'frostLock',[s*.544,.091,.902],[1,1,1],[0,s*PI/2,0])
    rim(spine,edge,[s*.539,.091,.902],.157,.017,[0,PI/2,0])
    for(let j=0;j<8;j++){
      const a=j*tau/8
      beam(spine,edge,[s*.554,.091,.902],[s*.558,.091+.143*sin(a),.902+.143*cos(a)],.029,'spike')
    }
    oval(spine,glacier,[s*.566,.091,.902],[.023,.05,.05],null,.36)
  }
  rim(spine,edge,hook.toArray(),.115,.039)
  for(const s of [-1,1])for(let k=0;k<3;k++){
    const upper=joint('Femur',animal),shin=joint('Shank',animal),paw=joint('Talon',animal)
    feet.push({s,k,upper,shin,paw})
    w.form('return')
    longBones(w,upper,shin,.161,s*1.73+k)
    for(let j=0;j<3;j++){
      const y=.337+.16*j
      beam(upper,bone,[s*.064,y,.012],[s*.279,y-.138,-.22],.054,'spike')
    }
    w.form('first')
    for(const [b,r] of [[upper,.202],[shin,.148]]){
      oval(b,hide,[0,.44,0],[r,b===shin?.61:.75,r])
      oval(b,plate,[s*.061,.33,-.056],[r*.85,.6,r*.92])
      beam(b,scale,[s*r,.21,0],[s*r*1.32,.972,-.14],.063,'spike')
    }
    for(let j=0;j<4;j++){
      const y=.164+j*.19
      oval(shin,j%2?plate:scale,[s*.08,y,.077],[.11,.195,.073],[.22,s*.44,s*.086])
      beam(upper,plate,[s*.129,y,-.046],[s*.288,y-.21,-.222],.091,'spike')
      if(!lite)beam(shin,j%2?hide:plate,[s*.113,y,-.007],[s*.198,y-.123,-.249],.08,'spike')
    }
    w.sculpt(shin,'scute',[s*.032,.377,.107],[s*.908,.867,1.012],[PI/2,.423*s,.071*s])
    oval(paw,plate,[0,.086,0],[.204,.089,.22])
    w.form('return')
    oval(paw,root,[0,.083,0],[.149,.077,.163])
    for(let j=-1;j<=1;j++){
      const z=.346-.056*abs(j)
      const joint=[j*.127,.122,z*.596]
      oval(paw,bone,joint,[.054,.059,.068])
      cable(paw,bone,[[j*.056,.107,.019],joint,[j*.156,.073,z-.011]],.048,{to:.033,steps:5})
    }
    w.form()
    for(let j=-1;j<=1;j++){
      const z=.346-.056*abs(j)
      w.form('first')
      cable(paw,scale,[[j*.063,.14,.054],[j*.127,.124,z*.61],[j*.163,.066,z]],.065,{to:.041,steps:5})
      oval(paw,plate,[j*.128,.131,z*.62],[.091,.076,.088])
      w.form()
      cable(paw,scale,[[j*.16,.082,z-.041],[j*.175,.088,z+.043],[j*.197,.008,z+.165]],.054,{to:.002,steps:5,sides:6})
    }
  }
  const fist=joint('Thirteenth hand'),arm=joint('Sleeve'),fore=joint('Cuff')
  w.form('return')
  longBones(w,arm,fore,.164,1.161)
  w.form('first')
  oval(arm,tar,[0,.39,0],[.248,.699,.208])
  for(let j=0;j<7;j++){
    const a=j*tau/7
    cable(arm,j%2?brass:cloth,[[.156*sin(a),0,.131*cos(a)],[.24*sin(a),.49,.21*cos(a)],
      [.14*sin(a),1,.17*cos(a)]],j%2?.023:.064,{steps:7})
  }
  beam(fore,brass,origin,[0,1,0],.147,'flute')
  for(let i=-1;i<2;i++)beam(fore,ivory,[i*.081,0,.102],[i*.062,.941,.085],.039,'flute')
  w.form()
  for(let i=0;i<3;i++)rim(fore,i===1?bronze:edge,[0,.82+.063*i,0],.159,i===1?.035:.019,[PI/2,0,0])
  w.form('first')
  oval(fist,ash,[.061,.087,0],[.189,.187,.108])
  w.form('return')
  for(let j=0;j<4;j++)beam(fist,bone,[0,.184,0],[j*.081-.131,.06,.194],.032)
  w.form()
  rim(fist,edge,[0,-.074,.068],.168,.037)
  for(let i=0;i<4;i++){
    const x=i*.081-.131
    oval(fist,ivory,[x,.06,.194],[.053,.06,.058])
    oval(fist,ash,[x,-.05,.189],[.05,.056,.05])
    cable(fist,ivory,[[x,.156,.06],[x,.066,.196],[x,-.057,.198],[x,-.119,.078],[x,-.054,-.011]],
      .049,{to:.029,steps:8})
  }
  cable(fist,ivory,[[.212,.097,.01],[.196,-.014,.169],[.073,-.003,.23]],.063,{to:.044,steps:6})
  const n=17
  for(let i=0;i<n;i++){
    const b=joint('Tether')
    links.push(b)
    rim(b,i%2?brass:edge,origin,.073,.022,[0,i%2?PI*.53:.32,0],0,tau,lite?7:12)
  }
  const shade=contact(w.root)
  const mist=breathCloud(w.root,lite)
  const mouth=V(),muzzle=V(.04,-.19,.83),facing=V()
  const leash=[arm,fore,fist,animal,...links]
  const axis=V(),shoulder=V(),elbow=V(),hip=V(),knee=V(),heel=V()
  const a=V(),b=V(),point=V(),prev=V(),grip=V(0,-.196,.062)
  function link(b,x,y){
    const len=axis.subVectors(y,x).length()
    b.position.copy(x)
    b.scale.set(1,len,1)
    b.quaternion.setFromUnitVectors(up,axis.normalize())
  }
  // All points belong to the keeper's space. Compute anchors before
  // rendering, so the first frame and a replay after seeking agree.
  return ({t,wind,strike,stun,dead,frame,hit,distance,speed})=>{
    const vanish=smoothstep(dead,.24,.74)
    const breath=sin(t*3.6),step=distance*4.29,walk=smoothstep(speed,0,3),panic=sin(dead*PI)
    const snarl=.14+.075*breath+.49*wind+.75*strike+.13*hit+.58*panic
    const force=1-.999*vanish
    animal.position.set(-2.69+.124*sin(t*1.7),0,1.05+.62*strike-.13*wind)
    animal.rotation.y=.68+.106*sin(t*1.63)-.32*stun+.87*vanish
    spine.position.set(.046*sin(t*2),.754+.039*breath+.07*walk*cos(step*2)-.183*wind-.21*stun,0)
    spine.rotation.set(-.08*breath+.083*strike-.34*panic,.076*sin(2*t),-.064*walk*sin(step))
    skull.position.set(0,.322,1.121)
    skull.scale.set(.932,1.03,.972)
    skull.rotation.set(.17-.31*snarl+.38*stun-.53*panic,-.32+.149*sin(1.6*t)-.28*wind,.086*sin(t*2.3))
    jaw.position.set(0,-.169,.047)
    jaw.rotation.x=.079+snarl*.766
    for(const {s,fan} of fans){
      fan.position.set(s*.341,.06,.17)
      fan.rotation.y=s*(.32-.57*snarl)
      fan.scale.setScalar(.919+.434*snarl)
    }
    for(let i=0;i<tail.length;i++){
      const b=tail[i],ripple=t*3-i*.52,whip=sin(ripple)
      b.position.set(0,i?0:.012,i?-.233:-1.037)
      b.rotation.set(.076*cos(ripple)+.15-.23*smoothstep(i,5,10)+.039*strike,
        .092*whip+.196+.051*wind,0)
    }
    shade.position.copy(animal.position)
    shade.position.y=.032
    shade.quaternion.copy(animal.quaternion)
    shade.material.uniforms.cover.value=force
    let pad=0
    for(const {s,k,upper,shin,paw} of feet){
      const q=step+(k+(s>0?1:0))*PI
      const lift=max(0,sin(q))*walk
      const z=.618-.638*k
      hip.set(.344*s,.052,z).applyQuaternion(spine.quaternion).add(spine.position)
      knee.set(s*(1.133+.065*wind+.081*lift),hip.y+.047+.079*lift,z-.387+.269*k+.137*walk*cos(q))
      heel.set(s*(.904+.154*wind),.011+.244*lift,z+.375-.301*k+-.34*walk*cos(q)+.168*(1-k)*strike)
      shade.material.uniforms.pads.value[pad++].set(heel.x,heel.z+.15,1-lift)
      paw.position.copy(heel)
      paw.rotation.set(-lift*.37,s*(.41+.25*k),0)
      link(upper,hip,knee)
      heel.y+=.158
      link(shin,knee,heel)
    }
    mouth.copy(muzzle).applyQuaternion(skull.quaternion).add(skull.position)
      .applyQuaternion(spine.quaternion).add(spine.position)
      .applyQuaternion(animal.quaternion).add(animal.position)
    facing.set(0,0,1).applyQuaternion(skull.quaternion).applyQuaternion(spine.quaternion).applyQuaternion(animal.quaternion)
    mist.position.copy(mouth)
    mist.material.uniforms.jet.value.copy(facing)
    mist.material.uniforms.strength.value=(.4+.21*breath+.76*strike+.23*wind)*(1-smoothstep(dead,.04,.29))
    mist.material.uniforms.clock.value=t
    mist.visible=dead<.29
    shoulder.set(-.39,frame.position.y-.061,.201)
    elbow.set(-.938,frame.position.y-.436+.193*wind,.613)
    fist.position.set(-1.312-.13*strike,frame.position.y-.733-.31*stun,1.147+.21*strike)
    fist.scale.setScalar(1)
    fist.rotation.z=-.31+.245*wind
    link(arm,shoulder,elbow)
    link(fore,elbow,fist.position)
    // Drape the slack along a weighted arc. Each oval link twists
    // across its neighbours and always meets the actual ring at either end.
    a.copy(grip).applyQuaternion(fist.quaternion).add(fist.position)
    b.copy(hook).applyQuaternion(spine.quaternion).add(spine.position)
      .applyQuaternion(animal.quaternion).add(animal.position)
    const sag=max(.04,.41-.123*(a.distanceTo(b)-1.61)-.236*strike-.095*wind)
    prev.copy(a)
    for(let i=0;i<n;i++){
      const h=(i+1)/n,chain=links[i]
      point.lerpVectors(a,b,h)
      point.y-=4*h*(1-h)*sag
      point.x+=.106*sin(h*PI)*sin(4*t+h)
      const len=axis.subVectors(point,prev).length()
      chain.position.lerpVectors(prev,point,.5)
      chain.quaternion.setFromUnitVectors(up,axis.normalize())
      chain.scale.set(.744,(len+.053)/.146,.744)
      prev.copy(point)
    }
    // The arm and tether follow the pet into the contracting seal.
    for(const b of leash){
      if(b===animal)b.scale.setScalar(force)
      else b.scale.multiplyScalar(force)
      b.position.y=lerp(b.position.y,3.3,1-force)
      b.position.x*=force
      b.position.z*=force
    }
  }
}

function contact(root){
  const shade=new Mesh(new PlaneGeometry(4.3,5.6,8,10).rotateX(-PI/2),new ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{
      pads:{value:Array.from({length:6},()=>V())},cover:{value:1}},
    vertexShader:`
      varying vec2 groundPoint;
      void main(){
        groundPoint=position.xz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 groundPoint;
      uniform float cover;
      uniform vec3 pads[6];
      void main(){
        vec2 p=groundPoint*vec2(1.37,.67);
        float a=.72*exp(-dot(p,p));
        for(int i=0;i<6;i++){
          vec2 r=(groundPoint-pads[i].xy)*vec2(4.01,2.86);
          a+=.87*exp(-dot(r,r))*pads[i].z;
        }
        gl_FragColor=vec4(.006,.009,.021,min(a,.93)*cover);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }))
  shade.name='Tracks on salt'
  root.add(shade)
  return shade
}

function breathCloud(root,lite){
  const n=lite?12:26,g=new InstancedBufferGeometry()
  const quad=new PlaneGeometry(1,1)
  g.setIndex(quad.index)
  g.setAttribute('position',quad.attributes.position)
  g.setAttribute('seed',new InstancedBufferAttribute(Float32Array.from({length:n},(_,i)=>i/n),1))
  g.instanceCount=n
  const mist=new Mesh(g,new ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{jet:{value:V()},clock:{value:0},strength:{value:0}},
    vertexShader:`
      attribute float seed;
      varying vec2 fog;
      varying float alpha;
      uniform vec3 jet;
      uniform float clock,strength;
      void main(){
        float t=fract(seed+clock*1.4);
        vec3 offset=jet*t*(.78+.83*strength);
        offset+=vec3(.22*sin(76.*seed+t),.13*cos(78.*seed)-.49*t,.14*sin(197.*seed))*t;
        vec4 p=modelViewMatrix*vec4(offset,1.);
        p.xy+=position.xy*(.14+.8*t)*(.61+.49*strength);
        gl_Position=projectionMatrix*p;
        fog=position.xy*2.;
        alpha=strength*smoothstep(.0,.16,t)*(1.-t);
      }`,
    fragmentShader:`
      varying vec2 fog;
      varying float alpha;
      void main(){
        float r=dot(fog,fog);
        gl_FragColor=vec4(.47,.92,1.,.216*alpha*exp(-4.*r));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }))
  mist.name='Freezing breath'
  mist.frustumCulled=false
  root.add(mist)
  return mist
}
