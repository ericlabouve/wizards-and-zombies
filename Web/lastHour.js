import {workshop,cast,enamel} from './guardianFoundry.js'
import {MathUtils,Mesh,ShaderMaterial,PlaneGeometry} from 'three'

const {cos,sin,PI,atan2}=Math,tau=2*PI,step=tau/12
const {smoothstep,clamp}=MathUtils
const {black,tar,cloth,oxide,brass,edge,ivory,ash,fire,ember,sun}=cast
const zero=[0,0,0]

// Each hand holds five minutes of the dial. The individual sections are
// already broken, and only line up when all twelve wrists agree.
function build(scene,lite){
  const w=workshop(scene,'The Last Hour',lite,enamel())
  const {root,pulse,part,grid,cable,rim,turn,beam,joint,trail}=w
  const frame=joint('Eclipse'),body=joint('Vessel',frame),face=joint('Veil',body)
  const hours=[],needles=[]
  turn(body,tar,zero,[[-1.25,.41],[-.94,.23],[-.64,.28],[-.22,.55],[0,.6],[.17,.3],[.36,.2]],24,.68,.055)
  // A train of salt slivers, twisted slightly out of step with the
  // movement at the waist. Each hem trails on its own spring.
  for(let j=0;j<12;j++){
    const a=j*step,drift=trail(body,j*1.7,1.3)
    const panel=(u,v)=>{
      const angle=a+.67*(u-.5)+v*.98
      const r=.29+.66*v**1.35+.078*sin(8*v)+.06*cos(u*tau)
      return [sin(angle)*r,-.86-v*(1.56+.35*sin(j*4)+.34*sin(PI*u)),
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
    // The ribs close around a second eclipse suspended in the breast.
    for(let j=0;j<5;j++){
      const y=.16-j*.144,x=.73-.065*j
      cable(body,j===0?edge:ivory,[[s*x,y+.21,-.12],[s*x*.86,y,.17],
        [s*x*.62,y-.08,.34],[s*.094,y-.31,.38]],.102,{to:.018,steps:9,sides:6})
    }
    cable(body,brass,[[s*.2,-.72,.12],[s*.38,-.33,.32],[s*.57,.19,.21],[s*.42,.7,-.13]],.06,{to:.004,steps:10})
  }
  const heart=joint('Occultation',body)
  part(heart,'orb',sun,zero,[.166,.166,.15])
  rim(heart,fire,[0,0,.055],.166,.017,null,1.3)
  rim(heart,edge,zero,.219,.022)
  beam(body,fire,[0,-.53,.32],[0,-1.34,.38],.042,'spike',1.1)

  // One surviving porcelain cheek. A gilt wire traces the missing half.
  part(face,'orb',black,zero,[.302,.44,.264])
  const mask=(u,v)=>{
    const a=(u-.5)*2.91,b=v*PI
    const width=.357*sin(b)*(.79+.35*v)
    return [width*sin(a),-.05-.47*cos(b),.31*cos(a)*sin(b)+.066*(1-v)]
  }
  grid(face,ivory,12,14,(u,v)=>mask(u*.55,v))
  for(let j=0;j<=5;j++){
    cable(face,j===0?edge:brass,Array.from({length:12},(_,k)=>mask(.55+j*.09,k/11)),j===0?.026:.011,{to:.007})
  }
  beam(face,ivory,[-.05,.08,.326],[-.055,-.177,.392],.065,'flute')
  for(const s of [-1,1]){
    const r=[0,s*.45,s*.21]
    part(face,'orb',black,[s*.146,.021,.308],[.151,.061,.039],r)
    part(face,'bead',fire,[s*.143,.02,.345],[.082,.017,.019],r,2.2)
    cable(face,s<0?ivory:edge,[[0,.062,.36],[s*.16,.12,.317],[s*.34,.219,.12],[s*.57,.55,-.04]],.056,{to:.005,steps:11})
    const drift=trail(face,s*2)
    for(let i=0;i<3;i++){
      const x=s*(.296+.042*i)
      cable(face,i===1?fire:brass,[[x,.07,0],[x,-.24,.19],[x*1.2,-.77+.11*i,.25]],.016,{drift,to:.007,glow:i===1?.63:0,steps:7})
    }
  }
  rim(face,brass,[0,.14,-.204],.543,.05)
  rim(face,ember,[0,.14,-.2],.465,.013,null,1)
  for(let j=-4;j<=4;j++){
    const a=j*.29
    beam(face,j%2?edge:ivory,[.42*sin(a),.14+.42*cos(a),-.21],
      [.75*sin(a),.14+(.86-.09*(j%2)**2)*cos(a),-.19],.064,'spike')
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
        const y= .97-v*(2.94-.19*j+.42*sin(u*PI)+.31*cos(4*j))
        const z=.21-.061*j-v*(.14+.064*j)+.08*sin(fold)+.17*sin(7*v+j)*v
        return [x,y,z]
      }
      grid(body,j%2?tar:cloth,7,lite?10:20,clothPoint,{drift})
      const edgeOfVeil=Array.from({length:12},(_,i)=>clothPoint(.99,i/11))
      cable(body,j%2?oxide:brass,edgeOfVeil,.014,{drift,to:.007,steps:16})
    }
    for(let k=0;k<3;k++){
      const x=.141+.045*k
      cable(face,k?brass:fire,[[x*s,0,.337],[s*x,-.076,.329],[s*(x-.014),-.16-k*.05,.293]],
        .01,{to:.005,steps:5,glow:k?0:.4})
    }
    for(let j=0;j<9;j++){
      const a=j/8
      part(body,'stud',brass,[s*(.215+.34*a),-.593-.223*sin(a*PI)+.412*a,.373-.27*a], [.032,.036,.032])
    }
  }
  for(let i=0;i<12;i++){
    const arm=joint('Radius',frame),wrist=joint('Knuckle',arm)
    hours.push({arm,wrist})
    // Tension cables on the concave edge of each sweeping arm.
    const rail=[[0,.25,0],[-.18,.67,.08],[-.24,1.04,.21],[-.11,1.41,.08],[0,1.61,0]]
    cable(arm,oxide,rail,.148,{to:.066,steps:12,sides:7})
    cable(arm,ivory,rail.map(([x,y,z])=>[x-.049,y,z+.095]),.084,{to:.017,steps:11})
    cable(arm,edge,[[.03,.47,0],[-.058,1.11,.171],[0,1.58,.066]],.021,{steps:8})
    part(arm,'orb',brass,[-.24,1.04,.21],[.13,.14,.126])
    part(arm,'stud',fire,[-.24,1.04,.337],[.057,.057,.031],null,.88)
    turn(wrist,brass,zero,[[-.17,.127],[-.132,.145],[-.082,.093],[0,.115]],10)
    part(wrist,'orb',ash,[0,.132,0],[.15,.192,.077])
    rim(wrist,edge,[0,.165,.077],.066,.018)
    part(wrist,'stud',ember,[0,.165,.076],[.047,.047,.025],null,1.3)
    for(let f=-2;f<=2;f++){
      const x=f*.061,h=.47-.027*f*f
      cable(wrist,ivory,[[x*.69,.157,.03],[x,.293,.117],[x*1.3,h,.092],[x*1.32,h+.04,-.081]],.041,{to:.014,steps:6})
    }
    const center=[0,-1.58,-.043]
    const arc=(r,width,c,glow=0)=>rim(wrist,c,center,r,width,[0,0,PI/2-step*.49],glow,.98*step,lite?6:11)
    arc(2,.073,brass);arc(2.15,.024,edge);arc(1.879,.015,fire,.84)
    for(let k=-2;k<=2;k++){
      const a=k*step/5,r=k===0?i%3===0?2.68:2.46:2.22
      beam(wrist,k===0?ivory:edge,[2*sin(a),2*cos(a)-1.58,-.04],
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
  w.submit()
  face.position.set(0,.56,.32)
  heart.position.set(0,-.31,.498)
  for(const {wrist} of hours)wrist.position.y=1.58
  const shadow=shadowOfTime()
  root.add(shadow)
  return {root,frame,body,face,heart,pulse,hours,needles,shadow,current:w.current}
}

export function lastHour(scene,lite){
  let model
  return (d,dt)=>{
    const state=d[1850]
    if(d[1990]!==6||state===8||d[3412]!==3){
      if(model)model.root.visible=false
      return
    }
    model??=build(scene,lite)
    const {root,frame,body,face,heart,pulse,hours,needles,shadow,current}=model
    const p=clamp(d[1857],0,1),hit=clamp(d[1863],0,1)
    const dead=state===7?p:0,spread=smoothstep(dead,.21,.96)
    const born=state===2?smoothstep(p,0,.81):1
    const strike=state===5?sin(PI*p):0,wind=state===4?p:0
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
      shadow.position.set(0,2.61+.94*spread,.69+.5*spread)
      shadow.scale.setScalar(width)
      shadow.material.uniforms.elapsed.value=dead
    }
    frame.position.y=2.86+.097*sin(2*t)+.37*wind-.27*strike+spread
    body.rotation.set(.12*walk+.38*stun-.28*dead-.15*hit,.105*sin(t*1.4),.05*cos(t))
    body.position.z=.53*strike-.16*wind
    face.rotation.set(.21+.51*stun-.71*dead+.05*sin(t*3),-.076*sin(t*1.4),.135*sin(t*.83))
    heart.scale.setScalar(1+.107*sin(t*5)+wind*.5+dead)
    for(let i=0;i<12;i++){
      const {arm,wrist}=hours[i],wave=sin(i*step*3+t*2)
      const a=i*step+t*.133+wind*.55-1.23*strike-4*spread
      arm.rotation.set(.046*wave-.13*wind+.25*strike,.03*wave,a,'ZXY')
      arm.position.set(-sin(a)*spread*3,cos(a)*spread*3,-.49+spread*wave*2)
      wrist.rotation.set(.11*wave+.43*wind+spread*i,.12*wave,spread*i)
    }
    for(let i=0;i<3;i++){
      const b=needles[i],a=-t*(.116+i*i*.27)+i*2.14+spread*11+3.14*swing
      b.rotation.set(spread*4,0,a,'ZXY')
      b.position.set(-sin(a)*spread*5,cos(a)*spread*5,-.174+i*.113+spread)
    }
    pulse.turns.value=d[3456]
    pulse.value.set(.85+.17*sin(t*3)+wind+strike+dead*2,hit+dead*2,t)
    current({t,dormant:0,walk,wind,cast:strike,flare:hit,stun,dead})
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
