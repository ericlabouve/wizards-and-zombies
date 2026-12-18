import * as T from 'three'
import {memoryStamp} from './pearlVoices.js'
import {tideFront as front,drawBearing,offeringMark} from './tideBearing.js'
import {sound,tideWash} from './audio.js'

// The renderer consumes the same crest plane, pad coordinates, radius and
// outcomes as the simulation. Moving the camera never advances the tide.
const base=2140, pads=base+11
const open=(d,j)=>j===0||(d[24]&(1<<(j-1)))
const clamp=v=>Math.max(0,Math.min(1,v))
function arrival(d,i){
  const x=d[3449],z=d[3450],a=32+16*i
  return (d[a]*x+d[a+1]*z-front(d))/d[base]
}
function shelter(d,i){
  const a=32+16*i
  for(let j=0;j<7;j++)if(open(d,j)){
    const p=pads+3*j
    if((d[a]-d[p])**2+(d[a+1]-d[p+1])**2<=d[base+6]**2)return j
  }
  return -1
}

const finish=`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`

// A gridded curling sheet, including its receding wash on the paving. The
// contact line stays on local z=0 regardless of the moving cap and spray.
const sea=`
  uniform float clockTime,shore;
  float crest(float x){
    float t=clockTime;
    float height=.86+.111*sin(x*1.7+t*4.3)+.079*sin(x*4.43-t*6.2);
    if(shore==2.)return .865+.16*step(.17,fract(x*1.21))+.041*sin(7.*x-t*3.);
    if(shore==3.)return height+.24*(1.-2.*abs(fract(x*1.7)-.5));
    return height+.074*sin(x*8.18+t*8.)+.105*sin(x*.81+t*1.3);
  }
`
const waveVertex=sea+`
  varying vec2 coord;
  varying float reach;
  void main(){
    float x=position.x;
    float h=uv.y*1.5-.5;
    float lip=h*h*h;
    float z=h<0.?h*7.5:-h*1.15+lip*1.27;
    float y=.057+max(0.,h)*crest(x);
    if(h>0.&&shore<1.5){
      // The top curls toward the camera while the contact line stays put.
      float curl=smoothstep(.76,1.,h);
      float tongue=.5+.5*sin(3.7*x+clockTime*4.1+sin(6.42*x));
      z+=curl*(.065+.136*tongue);
      y-=curl*curl*(.16+.162*tongue);
    }
    coord=vec2(x,h);
    vec4 point=modelMatrix*vec4(x,y,z,1.);
    reach=max(abs(point.x),abs(point.z));
    gl_Position=projectionMatrix*viewMatrix*point;
  }
`
const waveFragment=`
  uniform sampler2D currentMap;
  uniform float clockTime,shore;
  varying float reach;
  varying vec2 coord;
  void main(){
    float x=coord.x,h=coord.y,t=clockTime;
    float swirl=sin(x*2.18-h*8.+sin(x*2.7+t*5.)+t*3.);
    float lace=sin(x*6.24+h*14.-t*4.6+swirl*1.6);
    float wave=h+.025*lace+.036*swirl;
    // Reuse the sky's erosion field. Long streaks follow the curl,
    // with much finer bubbles torn away from the breaking lip.
    vec2 stream=vec2(x*.087+.0013*t,h*.173-t*.085);
    vec3 froth=texture2D(currentMap,stream+vec2(.013*swirl,.016*lace)).rgb;
    vec3 grain=texture2D(currentMap,stream*vec2(5.4,2.7)+froth.rg*.16).rgb;
    float bubbly=.43*froth.r+.24*froth.g+.33*grain.r;
    float cap=smoothstep(.731,.948,wave+.483*(bubbly-.5));
    float fizz=smoothstep(.32,.84,wave)*smoothstep(.45,.74,bubbly);
    float filigree=1.-smoothstep(.005,.047,abs(.61*grain.r+.39*froth.g-.47));
    float caustic=1.-smoothstep(.02,.14,abs(1.-abs(lace+.69*swirl)));
    float band=1.-smoothstep(.0,.05,abs(wave-.658));
    float edge=1.-smoothstep(.0,.063,abs(h));
    vec3 water=mix(vec3(.048,.018,.28),vec3(.0,.73,.82),smoothstep(.02,.82,h));
    if(shore==1.)water=mix(vec3(.008,.064,.073),vec3(.016,.562,.404),smoothstep(.02,.82,h));
    if(shore==2.)water=mix(vec3(.203,.019,.052),vec3(1.347,.422,.059),smoothstep(.02,.82,h));
    if(shore==3.)water=mix(vec3(.047,.031,.15),vec3(.34,.218,.643),smoothstep(.02,.82,h));
    vec3 glow=water+vec3(.02,.55,.68)*caustic+vec3(.7,.16,.38)*band;
    if(shore==3.)glow=water+vec3(.24,.27,.59)*caustic+vec3(.39,.31,.63)*band;
    if(shore==2.){
      float scale=abs(fract(x*2.41+.5)-.5);
      float tooth=1.-smoothstep(.013,.061,abs(h-.24-scale*.5));
      glow=water+vec3(.76,.42,.128)*tooth;
    }
    if(shore<1.5){
      vec3 shadow=shore==0.?vec3(.005,.051,.126):vec3(.009,.043,.061);
      vec3 crestLight=shore==0.?vec3(.075,.558,.702):vec3(.048,.673,.465);
      float depth=smoothstep(.05,.86,h+.28*(bubbly-.46));
      glow=mix(shadow,crestLight,depth)*(.58+.53*froth.g);
      float laceLight=caustic*.32+filigree*.33*froth.r+.46*fizz;
      if(shore==1.){
        float spine=fract(x*.86+.05*swirl);
        float fan=abs(spine-.5);
        float rib=exp(-64.*abs(h-.28-.47*sqrt(max(.0,1.-4.*fan*fan))));
        laceLight+=rib*.78+.048*sin(84.*fan/(1.2-h));
      }
      glow+=crestLight*laceLight;
      glow+=vec3(.75,1.08,1.18)*(cap*(.4+.77*grain.g)+fizz+filigree*.53*cap);
    }else if(shore==2.){
      float slot=fract(x*1.21);
      float face=smoothstep(.15,.17,slot);
      float bevel=1.-smoothstep(.01,.046,abs(slot-.19));
      float stripe=abs(h-.68+.42*abs(slot-.58));
      glow=mix(vec3(.062,.008,.006),glow*(.29+.6*grain.r),face);
      glow+=vec3(1.5,.57,.076)*(bevel*.61+exp(-76.*stripe)+cap*(.58+grain.g));
    }else{
      float facet=fract(1.7*x-.23*h+.046*froth.g);
      float split=abs(facet-.5);
      float prism=.43+.68*step(.5,facet)+.36*grain.r;
      glow*=prism;
      glow+=vec3(.74,.99,1.47)*(cap*prism+exp(-33.*split)*.49+filigree*.23);
    }
    glow+=vec3(1.85,.2,.36)*edge;
    float opacity=.691+.15*caustic+.32*cap+.35*edge+.12*fizz;
    if(h<0.){
      float pool=smoothstep(-.5,.01,h+.24*(froth.g-.5));
      glow+=vec3(.48,.74,.82)*filigree*pool;
      opacity*=pool*(.31+.46*filigree);
    }
    gl_FragColor=vec4(glow,min(1.,opacity)*(1.-smoothstep(23.52,24.6,reach)));
    ${finish}
  }
`

const sprayVertex=sea+`
  varying float light;
  void main(){
    float life=fract(position.y+clockTime*(1.2+position.z*.6));
    float x=position.x+.22*sin(position.z*44.)*life;
    vec3 p=vec3(x,crest(x)+life*(1.-life)*(1.+position.z*1.45),.18-life*1.34);
    vec4 view=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*view;
    gl_PointSize=clamp((36.+position.z*57.)/max(.5,-view.z),2.,16.);
    vec3 world=(modelMatrix*vec4(p,1.)).xyz;
    light=(1.-life)*(.5+position.z)*(1.-smoothstep(23.6,24.5,max(abs(world.x),abs(world.z))));
  }
`
const sprayFragment=`
  varying float light;
  void main(){
    vec2 p=abs(gl_PointCoord*2.-1.);
    float shape=1.-smoothstep(.02,1.,length(p)+1.65*min(p.x,p.y));
    gl_FragColor=vec4(1.2,2.4,2.7,shape*light);
    ${finish}
  }
`

// One draw for the seven engraved circles and the floating, broken halos
// above them. Changing room permissions only changes the vertex uniforms.
function padGeometry(lite){
  const positions=[],ids=[],indices=[]
  const steps=lite?40:72
  for(let j=0;j<7;j++){
    const start=ids.length
    for(let k=0;k<=steps;k++){
      const a=2*Math.PI*k/steps,x=Math.cos(a),z=Math.sin(a)
      positions.push(0,0,0,x*1.12,0,z*1.12, x,1,z,x,2,z)
      ids.push(j,j,j,j)
      if(k){
        const i=start+4*k
        indices.push(i-4,i-3,i+1, i-2,i-1,i+3, i+3,i+2,i-2)
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('padNumber',new T.Float32BufferAttribute(ids,1))
  geo.setIndex(indices)
  return geo
}

const padVertex=`
  attribute float padNumber;
  uniform vec4 sites[7];
  uniform float radius;
  uniform float clockTime;
  varying vec3 localPoint;
  varying vec2 energy;
  void main(){
    vec4 site=sites[int(padNumber)];
    float charge=site.z;
    float pulse=site.w;
    float rim=step(.5,position.y);
    vec2 p=position.xz*radius*(1.+.26*pulse*rim);
    float y=.042+rim*((position.y-1.)*(.25+.9*charge+1.8*pulse));
    localPoint=position;
    energy=site.zw;
    gl_Position=charge<0.?vec4(2.,2.,2.,1.):projectionMatrix*modelViewMatrix*vec4(p.x+site.x,y,p.y+site.y,1.);
  }
`
const padFragment=`
  varying vec3 localPoint;
  varying vec2 energy;
  uniform float clockTime;
  void main(){
    float power=energy.x,pulse=energy.y;
    vec2 p=localPoint.xz;
    float r=length(p),a=atan(p.y,p.x);
    float t=clockTime;
    float shine=.55+.45*sin(4.*a-t);
    vec3 brass=mix(vec3(.56,.15,.008),vec3(1.44,.59,.083),shine);
    vec3 water=mix(vec3(.005,.39,.62),vec3(.008,1.1,.83),power);
    if(localPoint.y>.5){
      float height=localPoint.y-1.;
      float arc=sin(a*12.+t*.68);
      float rays=pow(.5+.5*cos(a*16.-t),7.);
      float ribbon=1.-smoothstep(.0,.035,abs(height-.16-.046*arc));
      float alpha=(1.-height)*(1.-height)*(.26+rays*.6)+ribbon*.73;
      gl_FragColor=vec4(water+brass*pulse,alpha*(.13+.8*power+pulse));
    }else{
      float blur=clamp(fwidth(r),.006,.055);
      float line=1.-smoothstep(.026,.026+blur,abs(r-.979));
      float ticks=(1.-smoothstep(.038,.038+blur,abs(r-.9)))*smoothstep(.65,.84,cos(a*48.));
      float inner=1.-smoothstep(.01,.01+blur,abs(r-.806));
      float lobes=.7-.19*sqrt(abs(sin(a*4.-t*.195)));
      float star=1.-smoothstep(.008,.008+blur,abs(r-lobes));
      float spoke=pow(abs(cos(a*4.-t*.195)),26.)*(1.-smoothstep(.16,.73,r));
      float halo=exp(-12.*abs(1.-r));
      float blade=max(max(star,spoke),inner);
      float sweep=1.-smoothstep(.0,.12,abs(r-(1.-pulse)*1.23));
      float charge=power*(1.-smoothstep(.86,.998,r));
      vec3 color=mix(water*(blade+halo+charge*.21),brass,max(ticks,line));
      color+=pulse*vec3(1.8,.72,.48);
      float opacity=max(max(blade*(.36+.64*power),ticks),line)+.5*halo+.33*charge+pulse*sweep;
      gl_FragColor=vec4(color,min(1.,opacity));
    }
    ${finish}
  }
`

export function orreryTide(scene,lite){
  const clockTime={value:0},shore={value:0}
  function shader(vertexShader,fragmentShader,extra={}){
    return new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:{clockTime,shore},
      transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,...extra})
  }
  const sites=Array.from({length:7},()=>new T.Vector4()),radius={value:2}
  const rings=new T.Mesh(padGeometry(lite),shader(padVertex,padFragment,{uniforms:{clockTime,sites:{value:sites},radius}}))
  rings.frustumCulled=false
  const currentMap={value:scene.getObjectByName('The eclipsed meridian').material.map}
  const wall=new T.Mesh(new T.PlaneGeometry(48,1,lite?264:464,lite?14:20),
    shader(waveVertex,waveFragment,{uniforms:{clockTime,shore,currentMap}}))
  wall.frustumCulled=false
  const droplets=new T.BufferGeometry(),points=[]
  for(let i=0;i<(lite?248:630);i++)points.push((i*.618033989%1-.5)*48,i*.23145%1,i*.87689%1)
  droplets.setAttribute('position',new T.Float32BufferAttribute(points,3))
  const spray=new T.Points(droplets,shader(sprayVertex,sprayFragment,{blending:T.AdditiveBlending}))
  spray.frustumCulled=false
  wall.add(spray)
  wall.renderOrder=4;spray.renderOrder=5;rings.renderOrder=3
  rings.visible=wall.visible=false
  scene.add(rings,wall)
  let serial=0,fired=0,chart=0,warned=false,jumpCues=0,lastJump=-1
  return function update(d,dt){
    if(!d?.[base]){rings.visible=wall.visible=false;tideWash(Infinity);return}
    const x=d[3449],z=d[3450],edge=front(d)
    clockTime.value=d[10];shore.value=d[3412]
    radius.value=d[base+6]
    rings.visible=true
    wall.visible=edge>=-d[3451]&&edge<=d[3451]+3
    if(wall.visible){
      // A diagonal reaches both corners. Clip the ends in world space
      // so individual crests stay attached to the water as it passes.
      wall.scale.x=x&&z?1.42:1
      wall.position.set(edge*x,0,edge*z)
      wall.rotation.y=Math.atan2(x,z)
    }
    let burst=0
    for(let j=0;j<7;j++){
      const p=pads+3*j,sec=(d[p]*x+d[p+1]*z-edge)/d[base]
      const warning=clamp((5-sec)*.6)*clamp(1+sec*2)
      const charge=.08+warning*(.71+.21*Math.sin(sec*8))
      sites[j].set(d[p],d[p+1],open(d,j)?charge:-1,d[p+2])
      burst=Math.max(burst,d[p+2])
    }
    if(!dt||d[9]){tideWash(Infinity);return}
    if(d[base+2]!==serial){
      serial=d[base+2];warned=false;jumpCues=fired=0
    }
    let soon=Infinity,jumpNow=0
    const localDuo=d[2438]===2&&!(d[base+3]&(1<<18))
    for(let i=0;i<(localDuo?2:1);i++){
      if(d[36+16*i]<=0||d[3380+i*8]||d[base+7+i])continue
      const eta=arrival(d,i)
      soon=Math.min(soon,eta)
      if(eta<=.5)jumpNow|=1<<i
    }
    tideWash(soon)
    const struck=(d[base+3]>>4)&127
    if((struck&~fired)&&burst>0)sound('orreryChord',chart!==127&&d[base+5]===127?5:d[base+4])
    fired|=struck;chart=d[base+5]
    if(!warned&&soon<=4){
      if(soon>.5)sound('orreryWake')
      warned=true
    }
    // Each local player can be several seconds apart on the same crossing.
    if((jumpNow&~jumpCues)&&d[10]-lastJump>.21){
      sound('orreryJump');lastJump=d[10]
    }
    jumpCues|=jumpNow
  }
}

export function orreryRadar(g,d,unit,map){
  if(!d[base])return
  g.save()
  if(d[3380]){
    // Dials and the tide cannot affect a rider. Keep the enemies visible
    // inside the projected landing shock, even over a forced sidestep.
    g.beginPath();g.arc(d[3385]*unit,d[3386]*unit,unit*(8+3*(d[3459]===7?1.5:d[3387])),0,Math.PI*2)
    g.strokeStyle='#fff1ba91';g.lineWidth=1;g.stroke()
    for(let i=0;i<2;i++){
      const j=3463+i*3
      if(!d[j+2])continue
      g.strokeStyle=i?'#ffd16a':'#5ffffc'
      g.beginPath();g.moveTo(d[32]*unit,d[33]*unit);g.lineTo(d[j]*unit,d[j+1]*unit);g.stroke()
      g.beginPath();g.arc(d[j]*unit,d[j+1]*unit,d[j+2]*unit,0,Math.PI*2)
      g.lineWidth=2;g.stroke()
    }
    g.restore()
    return
  }
  for(let j=0;j<7;j++)if(open(d,j)){
    const p=pads+3*j
    g.beginPath();g.arc(d[p]*unit,d[p+1]*unit,d[base+6]*unit,0,Math.PI*2)
    g.strokeStyle=d[base+5]&(1<<j)?'#ffce83':'#74ffff';g.lineWidth=1.8;g.stroke()
  }
  if(d[3284]){
    g.beginPath();g.arc(0,21.6*unit,3.7,0,Math.PI*2)
    g.strokeStyle='#ffcc83';g.lineWidth=2;g.stroke()
  }
  drawBearing(g,d,unit)
  g.translate(d[32]*unit,d[33]*unit)
  offeringMark(g,d,unit,map.relic,true)
  offeringMark(g,d,unit,map.altar,false)
  g.restore()
}

const results=['','Tide turned','Double chord','Triple chord','Full chord','Seven stars · Party shield','Shared shelter']
export function orreryHUD(g,d,x,y,half=0,witness,shared=false){
  if(!d[base]||d[9])return
  g.save()
  g.font='600 16px Barlow';g.textAlign='left'
  for(let i=0;i<(half?2:1);i++){
    if(d[36+i*16]<=0)continue
    if(d[3282]>0||d[3284]>0)pearlNotice(g,d,x,y+99,i,half,witness,shared)
    if(d[3380+8*i]){
      const r=3459+10*i,done=d[r]===7,linked=d[r+1]
      const width=half?Math.min(half-96,260):270
      const left=i?2*half-x-width+12:x
      const title=!d[r]?'Steer into rings  ·  Gold gives double':
        done?'7/7  ·  Overcharged dive':
        d[r]+'/7 rings  ·  '+(linked?'Chain ×'+linked:'Chain broken')
      g.save()
      g.translate(left-6,y-18)
      g.fillStyle='#08132be6';g.fillRect(0,0,width,28)
      g.fillStyle=d[r+3]||done?'#ffdd8a':'#aaffff'
      g.fillText((half?'P'+(i+1)+'  ·  ':'')+title,8,18,width-16)
      if(!done&&linked){
        g.fillStyle=d[r+2]<.25?'#ff978f':'#ffdf96'
        g.fillRect(0,25,width*d[r+2],3)
      }
      g.restore()
      continue
    }
    const eta=arrival(d,i),pad=shelter(d,i),outcome=d[base+7+i]
    if(outcome===-4)continue // already passed while down or aloft
    const prefix=half?'P'+(i+1)+'  ·  ':''
    let label='',color='#a9ffff'
    const ride=d[3250+i*3]
    const mounted=d[1971]&&d[2451]===i
    if(mounted&&d[1977]>0){
      label='Riptide  ·  Charge through foes  '+Math.ceil(d[1977])+'s'
      color='#fff2c0'
    }else if(ride>0){
      label='Star skiff  ·  Charge through foes  '+Math.ceil(ride)+'s'
      color='#fff2c0'
    }else if(outcome){
      if(outcome>0){
        label=results[outcome]+(outcome>=5?'':'   +'+outcome+' ◆')
        color='#ffe099'
      }else if(outcome===-2)label='Crest cleared'
      else if(outcome===-3)label='Tide blocked'
      else{label='Swept away';color='#ff9ea9'}
    }else if(eta<=5){
      if(pad>=0){label='Resonator ready';color='#ffe099'}
      else if(eta<=.5){label='Jump now';color='#ffb8b0'}
      else label=mounted?'Jump the tide to charge':'Jump or stand on a gold dial'
      label+='   '+Math.max(0,eta).toFixed(1)+' s'
    }else if(pad>=0){
      const previous=d[base+3]>>11
      label=d[base+4]&&previous&(1<<pad)?'Try another dial for a bonus':'Hold this dial at high tide'
      color='#ffe099'
    }else continue
    // Keep local alerts outside the central wave and guardian labels.
    const width=half?Math.min(half-96,282):270
    const left=i?2*half-x-width+12:x
    g.fillStyle='#08132bd9';g.fillRect(left-6,y-18,width,27)
    g.fillStyle=color;g.fillText(prefix+label,left,y,width-12)
    if(!outcome&&eta<=5){
      g.fillStyle='#ff968d';g.fillRect(left-6+width*.9,y+6,width*.1,3)
      g.fillStyle='#4ae1ff';g.fillRect(left-6,y+6,width*clamp(1-eta/5),3)
    }else if(outcome>0||pad>=0){
      for(let j=0;j<7;j++){
        g.fillStyle=d[base+5]&(1<<j)?'#ffe18a':'#557087'
        g.fillRect(left-6+width*j/7,y+6,width/7-2,3)
      }
    }
  }
  g.restore()
}

// Show a glint when a living wizard is close. The radar only reveals
// the southern launch point after the party has found all seven.
function pearlNotice(g,d,x,y,i,half,witness,shared){
  const width=half?Math.min(half-96,260):243
  const left=i?2*half-x-width+12:x
  const p=32+i*16,active=d[3282]>0,mask=d[3283],f=3380+8*i
  const flying=d[f]>0
  let near=false,collected=0
  for(let j=0;j<7;j++){
    if(mask&(1<<j)){collected++;continue}
    if(open(d,j)&&Math.hypot(d[3285+2*j]-d[p],d[3286+2*j]-d[p+1])<5.3)near=true
  }
  const pier=Math.hypot(d[p],d[p+1]-21.6)<6
  // Leave the permanent counter on the chart. Shared overhead gets one
  // team update, while proximity, flight and cooldown remain personal.
  const personal=active?near:!!(pier||flying||d[f+2])
  if(!personal){
    const recent=witness?.until>d[10]
    if(!recent&&(!active||d[3278]>=12))return
    if(shared&&i&&d[36]>0)return
  }
  const label=active?(near?'A pearl glimmers nearby':'Hidden pearls')+'   '+collected+'/7':
    flying?(d[f]<=.55?'Diving':('Jump to dive   ·   '+d[f].toFixed(1)+'s'))+'   ·   '+
      (d[3459+i*10]===7?150:Math.round(d[f+7]*100))+'%':
    d[f+2]?'Sky gate  ·  '+Math.ceil(d[f+2])+'s':
    pier?(d[1971]&&d[2451]===i?'Dismount to take flight':'Run south through the ring'):'Sky gate open  ·  Manta Quay'
  g.save()
  g.translate(left-6,y-19)
  g.fillStyle='#081828cb';g.fillRect(0,0,width,32)
  g.fillStyle=near||flying?'#ffe2ae':'#e0e7e8';g.textAlign='left'
  g.font='600 16px Barlow'
  const remembered=active&&!near&&witness?.until>d[10]
  if(remembered){
    g.fillStyle='#ffe2ae'
    g.fillText(memoryStamp(g,witness.index)+'   ·   '+collected+'/7',36,18,width-42)
  }else g.fillText((half&&(personal||!shared)?'P'+(1+i)+'   ':'')+label,10,18,width-18)
  if(flying){
    g.fillStyle='#42647d';g.fillRect(8,25,width-16,3)
    g.fillStyle=d[f+7]>=1?'#ffca6c':'#63dedc';g.fillRect(8,25,(width-16)*d[f+7],3)
  }else if(active)for(let j=0;j<7;j++){
    g.fillStyle=mask&(1<<j)?'#ffc575':'#51617a'
    const inset=remembered?36:8,step=(width-inset-8)/7
    g.fillRect(inset+j*step,25,step-3,2)
  }
  g.restore()
}
