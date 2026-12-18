import * as T from 'three'
import {strings} from './astronomerStrings.js'
import {enamel} from './guardianFoundry.js'
import {forgePrior,forgeAstronomer} from './guardianRelics.js'

// The Bell Prior and the Last Astronomer. All motion is cosmetic. Combat,
// spell origins and the cadence of each gesture belong to OrreryCourt.inl.
const {sin,cos,abs,sqrt,PI}=Math,tau=2*PI
const {lerp,clamp}=T.MathUtils
const V=(...p)=>new T.Vector3(...p)
const Y=V(0,1,0)
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)}

// Two rigid links meet at an elbow or knee in a specified bend plane. Use
// the same solver for the reaching celestial hands and the Prior's stride.
const axis=V(),bend=V(),middle=V(),delta=V()
function link(b,a,d){
  delta.subVectors(d,a)
  b.position.copy(a)
  b.scale.y=delta.length()
  b.quaternion.setFromUnitVectors(Y,delta.normalize())
}
function reach(first,second,a,b,pole,length){
  axis.subVectors(b,a)
  const h=Math.min(axis.length()*.5,length*1.075)
  axis.normalize()
  b.copy(a).addScaledVector(axis,h*2)
  bend.copy(pole).addScaledVector(axis,-axis.dot(pole)).normalize()
  middle.lerpVectors(a,b,.5).addScaledVector(bend,sqrt(Math.max(.003,length*length-h*h)))
  link(first,a,middle);link(second,middle,b)
}

// One very soft contact stamp also works with the compact renderer.
function contact(scene,size){
  const material=new T.ShaderMaterial({transparent:true,depthWrite:false,
    uniforms:{opacity:{value:.44}},
    vertexShader:`varying vec2 p; void main(){
      p=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:`varying vec2 p; uniform float opacity; void main(){
      float t=max(0.,1.-dot(p,p)); gl_FragColor=vec4(.017,.003,.039,t*t*opacity);
    }`})
  const mesh=new T.Mesh(new T.PlaneGeometry(size,size).rotateX(-PI/2),material)
  mesh.name='Court • contact shadow';mesh.renderOrder=-3;mesh.visible=false
  scene.add(mesh)
  return mesh
}

function bellPrior(scene,lite,map){
  const {root,pulse,current,snarl,shell,hem,head,clapper,hammer,grip,shaft,limbs,drops}=forgePrior(scene,lite,map)
  let gait=0
  return {root,pulse,pose(d,f){
    const {state,t,dt,wake,dormant,arrive,stun,dead,walk,wind,cast,flare,move}=f
    current(f)
    if(pulse.turns.value>=1)snarl(f)
    const fly=state===9?smooth(f.p/.21):0
    gait=lerp(gait,walk,1-Math.exp(-dt*11))
    const toll=move===1,slam=move===2
    const stride=d[1865]/1.97,roll=sin(stride*tau)*gait
    const bob=.022*sin(t*1.8)-.072*gait*abs(roll)
    const height=1.345+bob-.598*dormant-.2*stun-.87*dead+.114*wind-.123*flare
    shell.position.set(.082*roll,height,0)
    hem.position.set(-.061*roll,1.245,-.111*gait)
    hem.rotation.y=.078*roll+.061*wind
    shell.rotation.set(.028+.19*dormant-.107*wind+.18*flare+.14*stun+.23*dead,
      -.094*roll-.15*wind+.16*cast,-.076*roll+.17*stun+.43*dead)
    head.position.set(0,1.724,.137)
    head.rotation.set(.087*f.voice+.393*dormant-.199*arrive+.143*stun+.37*dead-.29*fly,.075*roll+.107*dormant,.083+.042*sin(1.7*t))
    clapper.position.set(0,pulse.turns.value>=1?.721:1.147,.104)
    clapper.rotation.z=.24*f.voice+.11*roll+cast*sin(f.p*PI*5)*1.17+fly*sin(f.p*PI*8)*.38
    for(const row of limbs){
      const {s,thigh,shin,boot,upper,lower,hand,shoulder,sash,hip,ankle,palm,socket,pole,elbow}=row
      const phase=(stride+(s<0?.5:0))%1
      const swing=clamp((phase-.61)/.39,0,1)
      const advance=(.305-phase+smooth(swing))*1.97*gait
      const lift=.235*sin(PI*swing)**2*gait
      hip.set(s*.41+shell.position.x,height+.032,0)
      boot.position.set(s*.425,lift,advance-dormant*.65-.067*dead)
      boot.rotation.x=.145*sin(swing*tau)*gait+.095*dormant+.78*fly
      ankle.copy(boot.position);ankle.y+=.228
      reach(thigh,shin,hip,ankle,pole,.673)
      shoulder.position.set(s*.866,1.146,.038)
      shoulder.rotation.z=s*(.125+.116*wind+.058*roll)
      sash.position.set(s*.578,.98,.471)
      sash.rotation.set(-.279-.14*roll*s-.081*sin(3*t+s),s*.36,s*(.062+.071*sin(2*t)+fly*(.124+.052*sin(11*t))))
      socket.copy(shoulder.position).applyQuaternion(shell.quaternion).add(shell.position)
      const unroll=smooth(wake*1.69)
      // Shoulder the long hammer behind the casing. Draw the nested
      // shaft into its grip before the mallet swings up for an attack.
      const carry=unroll*(1-wind)*(1-cast)*(1-fly)*(1-dead)*(1-stun)
      palm.set(s*(1.432+.226*wind+.357*cast),1.417+.105*roll*s,.563-s*.29*roll)
      if(s>0){
        if(slam){
          palm.y+=1.864*wind+.055*cast
          palm.z+=.666*cast-.38*wind
          palm.x-=.656*cast
        }else if(toll){
          palm.y+=.874*wind+.627*cast
          palm.x-=.398*wind
          palm.z+=.461*wind
        }
      }else{
        palm.y+=.48*wind+.255*cast
        palm.z+=.27*wind+.66*cast
      }
      palm.y-=.342*stun+.76*dead
      palm.x=lerp(s*.144,palm.x,unroll)
      palm.y=lerp(1.467,palm.y,unroll)
      palm.z=lerp(1.424,palm.z,unroll)
      palm.y+=.399*arrive+fly*(s>0?1.87:.434)
      if(s>0&&slam)palm.y=lerp(palm.y,1.374,cast)
      palm.z+=.22*fly
      if(s>0){
        palm.x+=.756*carry
        palm.y+=.932*carry
        palm.z-=1.21*carry+.37*sin(PI*carry)
        elbow.set(1,-.24-carry,-.6-.28*carry)
      }
      reach(upper,lower,socket,palm,elbow,.871)
      hand.position.copy(palm)
      row.sleeve.position.copy(lower.position)
      row.cuff.position.lerpVectors(lower.position,palm,.883)
      hand.rotation.set(-.096*wind,s*.266,s*(.148+.18*wind))
      row.fingers.rotation.x=-.93*dormant-.388*wind+.36*cast
      if(s>0){
        grip.position.copy(palm)
        const angle=1.772-.08*roll+(toll?-.948*wind-.75*cast:-2.08*wind+.985*cast)-.65*dead-1.92*fly
        const lift=smooth((carry-.51)/.49)
        const around=sin(PI*carry)
        grip.rotation.set(lerp(lerp(PI,angle,unroll),-.364,smooth(carry/.73)),
          (.192-.1*carry)*roll-.153*cast-.115*carry-.569*around,
          lerp(-unroll*(.225*(1-cast)+.24*wind),1.17,lift)-.587*around)
        hand.rotation.z+=1.076*lift
        hammer.position.y=2.607*smooth((carry-.76)/.24)
        shaft.position.y=.617
        shaft.scale.y=.124+hammer.position.y
      }
    }
    for(const drop of drops){
      const {start,b,nozzle,mallet,rate,vx,vz}=drop
      const phase=(t*rate+drop.offset)%1
      if(phase<drop.phase){
        start.copy(nozzle)
        if(mallet)start.add(hammer.position).applyQuaternion(grip.quaternion).add(grip.position)
        else start.applyQuaternion(head.quaternion).add(head.position)
          .applyQuaternion(shell.quaternion).add(shell.position)
      }
      drop.phase=phase
      const age=phase/rate
      b.position.set(start.x+vx*age,start.y-age*(.354+5.371*age),start.z+vz*age)
      const show=smooth((1-phase)*6)*smooth(phase*7)*smooth(b.position.y*4)
      b.scale.setScalar(.001+show*(1.-.631*dormant))
    }
  }}
}

function astronomer(scene,lite,map){
  const {root,pulse,current,snarl,robe,body,face,orbit,hours,hand,engine,panels,arms}=forgeAstronomer(scene,lite,map)
  let angle=0
  const wheels=[orbit,hours,hand],axleEnd=V()
  const offsets=[2.536,2.883,2.152],levels=[3.422,2.302,1.041],cant=[1.789,1.943,2.19]
  return {root,pulse,arms,pose(d,f){
    const {state,t,p,dt,walk,wake,dormant,arrive,stun,dead,move,wind,cast,flare}=f
    current(f)
    if(pulse.turns.value>=1)snarl(f)
    const sweeping=(move===4||move===6)&&state===5
    const strike=move===2||move===5
    const spin=sweeping?Math.atan2(d[3240],d[3241])-root.rotation.y:0
    const swing=Math.atan2(sin(spin),cos(spin))*(1-smooth((p-.86)/.14))
    const close=smooth((dead-.14)/.71)
    const fall=.38*dormant+.24*stun+1.21*dead
    const hover=.28+.078*sin(1.75*t)-fall+.171*wind+.128*arrive
    robe.position.set(0,hover,0)
    robe.rotation.set(.049*walk+.144*stun-.071*wind+.096*flare,.062*sin(t)*wake,-.059*walk+.41*dead)
    body.position.set(0,2.126,.009)
    body.rotation.set(.231*dormant-.032*wind,.213*wind+.46*swing,.086*stun)
    face.position.set(0,.887,.086)
    face.scale.set(.88,.965,1.036)
    face.rotation.set(.04+.074*f.voice+.51*dormant-.16*arrive-.036*wind-1.137*dead+.221*stun,
      .133*sin(t*.94)*wake-.125*wind,.054*sin(t*1.32))
    for(const {panel,s} of panels){
      panel.position.set(s*.336,1.481,.118)
      panel.rotation.set(-.361-.135*walk+.04*sin(t*2+s),.155*s,s*(.07+.068*sin(t*2.56+s)+wind*.113))
    }
    angle+=dt*(.084+.189*wake+wind*.481+cast*.73)*(1-dead)
    for(const ring of wheels){
      ring.position.set(0,3.181+hover,ring===orbit?-.647:ring===hours?-.728:-.826)
      // On defeat the opposing trains disengage, folding the clock into
      // a final armillary sphere before its six planetary seals return.
      const phase=ring===orbit?angle*.43+close*2.49:ring===hours?-angle-close*4.03:angle*1.75
      ring.rotation.set(.027*sin(t*1.34)+stun*.12+(ring===orbit?1.32:-.81)*close,
        .081*sin(t*.83)+close*(ring===hours?1.51:0),phase)
      ring.scale.setScalar(1-.57*close)
    }
    hand.rotation.z-=swing
    const {drum,days,year,equator,ecliptic,lens,axle}=engine
    axleEnd.copy(body.position).applyQuaternion(robe.quaternion).add(robe.position)
    link(axle,hours.position,axleEnd)
    drum.position.set(0,-.24,pulse.turns.value>=1?.624:.427)
    days.rotation.z=-angle*.6
    year.rotation.z=angle*.972
    equator.rotation.set(.127*sin(angle),1.21+.16*sin(t*.79),-angle*.174-.789,'ZXY')
    ecliptic.rotation.set(1.202+.17*cos(t),-.184,angle*.496-.521,'ZXY')
    lens.scale.setScalar(.963+.051*sin(t*2.387)+wind*.061+flare*.124)
    lens.rotation.y=.021*sin(t*1.433)+wind*.051
    drum.scale.setScalar((pulse.turns.value>=1?.691:.891)*(1.-.49*close))
    for(const a of arms){
      const {i,s,upper,fore,palm,digits,gift,socket,wrist,pole,cords,wrack}=a
      const row=1-i
      const w=t*1.61+i*.807+s*.53
      const reachOut=cast*(strike?1.22:.828)
      socket.set(s*(i===1?.559:.431),2.144+.261*row,-.04-.13*abs(row))
      socket.applyQuaternion(robe.quaternion).add(robe.position)
      // Arms fold in a prayer stack on sleep and bloom from the top down.
      const open=smooth((wake-i*.086)/.76)
      const x=offsets[i]+.046*sin(w)+.119*cast
      const y=levels[i]+.087*sin(w)+.123*arrive
      wrist.set(s*lerp(.221,x-.471*wind-(strike?.667*cast:0),open),
        lerp(2.634-i*.46,y+wind*(strike?.718:.221)-.213*flare,open)+hover,
        lerp(.858,.437+.118*cos(w)+.294*wind+reachOut,open))
      // A different signal for each wind-up. Stars lift to the sky, the
      // hammer falls in one fist and the toll gathers at the breastplate.
      if(move===5){
        wrist.y+=.36*wind-.58*cast
        wrist.x+=s*(.345*wind-.054*cast)
      }else if(move===2){
        wrist.y+=(s>0?.34:-.61)*wind-(s>0?.69:.1)*cast
        wrist.x+=s*(s>0?-.027:.47)*wind
      }else if(move===1){
        wrist.x-=s*(.452*wind-.135*cast)
        wrist.z+=.23*wind
      }else if(move===4&&s>0&&i===1){
        wrist.x-=1.19*cast
        wrist.z+=.49*cast
      }else if(move===6){
        wrist.y+=row*.226*cast
        wrist.x-=s*row*row*.199*cast
      }
      if(sweeping){
        const angle=.799*swing
        const x=wrist.x,z=wrist.z
        wrist.x=x*cos(angle)+z*sin(angle)
        wrist.z=z*cos(angle)-x*sin(angle)
      }
      if(dead>0){
        wrist.x=lerp(wrist.x,s*.36,close)
        wrist.y=lerp(wrist.y,2.327+row*.331+hover,close)
        wrist.z=lerp(wrist.z,1.,close)
      }
      reach(upper,fore,socket,wrist,pole,1.21)
      palm.position.copy(wrist)
      cords.position.copy(wrist)
      wrack.position.copy(fore.position)
      a.sleeve.position.lerpVectors(socket,fore.position,.169)
      digits.rotation.x=.161+.089*sin(w)-.242*wind+.617*cast+.398*dormant
      digits.rotation.z=-s*(.213+.069*cos(w)+.183*stun)
      const spread=lerp(-.48,cant[i],open)-wind*.537
      palm.rotation.set(.047-.097*wind,s*.112+swing*.52,-s*spread)
      // Gravity keeps the pendant weights vertical as their claws roll.
      for(const {thread,tip} of a.threads){
        thread.position.fromArray(tip)
        thread.quaternion.multiplyQuaternions(palm.quaternion,digits.quaternion).invert()
        thread.rotateZ(.036*sin(w+thread.position.x*7)-s*.19*wind)
      }
      const levitate=.623+.049*sin(w*1.29)
      gift.position.set(0,levitate,.14).applyQuaternion(palm.quaternion).add(wrist)
      gift.rotation.set(.311*cos(w),.46*sin(w),i===1?t*s:.253*sin(w))
      if(dead>0){
        const phase=s*(close*PI+i*.54)
        gift.position.x=lerp(gift.position.x,.61*sin(phase),close)
        gift.position.z=lerp(gift.position.z,.53+.51*cos(phase),close)
        gift.position.y=lerp(gift.position.y,2.14+hover,close)
      }
      const reveal=clamp(wind+cast+.71*stun+sin(PI*close),0,1)
      gift.scale.setScalar(Math.max(.001,reveal*open*(.84+.22*wind-.26*flare)*(1-close)))
    }
  }}
}

export function orreryIcons(scene,lite){
  const texture=enamel()
  const prior=bellPrior(scene,lite,texture),last=astronomer(scene,lite,texture)
  const releaseThreads=strings(scene,last.arms,lite)
  const shade=contact(scene,3.75)
  let time=0
  const f={}
  return (d,dt,voice=0)=>{
    const round=d[1990]|0,state=d[1850]|0
    const boss=round===1?prior:round===5?last:null
    const visible=!!boss&&state!==8&&state!==10&&state!==11
    prior.root.visible=visible&&boss===prior
    last.root.visible=visible&&boss===last
    shade.visible=visible
    if(!visible){releaseThreads(null,0);return}
    const {root,pulse}=boss
    pulse.turns.value=d[3456]
    const p=clamp(d[1857]||0,0,1)
    const height=d[1993]||0,scale=d[1992]||1
    const attack=state===4||state===5
    const dx=attack?d[1860]:d[1853],dz=attack?d[1861]:d[1854]
    root.position.set(d[1851],height,d[1852])
    // The six hands reach along the meridian as the eclipse lets go.
    root.rotation.y=state===7&&round===5?0:dx||dz?Math.atan2(dx,dz):0
    dt=clamp(Number.isFinite(dt)?dt:0,0,.125)
    time+=dt
    f.voice=voice;f.t=time;f.dt=dt;f.state=state;f.p=p;f.move=d[3233]|0
    f.walk=state===3&&d[1866]>.01?1:0
    f.stun=state===6?sin(p*PI):0
    f.dead=state===7?smooth(round===5?p/.309:p):0
    f.wake=state<=1?0:state===2?smooth(p/.84):state===12?1-smooth(p):1
    f.dormant=1-f.wake
    f.arrive=state===2?sin(PI*p):state===12?sin(PI*smooth(p)):0
    // A ground impact must be visible on the first damaging frame, so the
    // hammer starts its downswing during the last fifth of the warning.
    const drop=f.move===2||f.move===5
    const release=drop?smooth((p-.79)/.21):0
    f.wind=state===4?smooth(p/.74)*(1-release):state===5&&!drop?1-smooth(p/.22):0
    f.cast=state===4?release:state===5?(drop?1:smooth(p/.21))*(1-smooth((p-.64)/.36)):0
    f.flare=state===5?1-smooth(p/.38):0
    root.scale.setScalar(scale*(1-.999*smooth((f.dead-.72)/.28)))
    shade.position.set(d[1851],.024,d[1852]);shade.scale.setScalar(scale)
    shade.material.uniforms.opacity.value=.51*(1-smooth(height/5))*(1-f.dead)
    const finalLight=state===9?sin(PI*p)*.53:state===7?sin(PI*f.dead)**4:0
    pulse.value.set((.092+f.wake*(.849+.114*sin(time*2))+.69*f.wind+f.flare*1.55)*(1-f.dead)+1.6*finalLight,
      clamp(d[1863]||0,0,1)+.43*finalLight,time)
    pulse.value.x+=.22*voice
    boss.pose(d,f)
    releaseThreads(root,d[3426]/.26)
  }
}
