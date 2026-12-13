// Sable, ferryman of the drowned city. Each cast owns its meshes and clock.
import * as T from 'three'

const {PI,sin,cos,pow,min,max}=Math, turn=PI*2
const smooth=T.MathUtils.smoothstep
const ink=0x080513, plum=0x291549, silk=0x644197, violet=0x9857ff, silver=0xcdb9f9
const fire=0xff377f, pale=0xffe9ff, blue=0x86eeff, gold=0xf7b767
const sides=[-1,1]
const vec=(...v)=>new T.Vector3(...v)

function group(parent,x=0,y=0,z=0){
  const g=new T.Group()
  g.position.set(x,y,z);parent.add(g)
  return g
}
function surface(color,opacity=1,light=false){
  const m=new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,
    side:T.DoubleSide,blending:light?T.AdditiveBlending:T.NormalBlending,toneMapped:false})
  m.forceSinglePass=true
  return m
}
function mesh(parent,geometry,material){
  const m=new T.Mesh(geometry,material)
  parent.add(m)
  return m
}

// A single indexed surface for each moving part. Each section of a path
// specifies its centre, radius and optional change of colour.
function sculpture(alpha=false){
  const xyz=[],rgb=[],indices=[],tint=new T.Color()
  function grid(n,m,point){
    const start=xyz.length/3
    for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
      const [x,y,z,color,intensity=1,opacity=1]=point(i/n,j/m,i,j)
      tint.set(color).multiplyScalar(intensity)
      xyz.push(x,y,z);rgb.push(tint.r,tint.g,tint.b)
      if(alpha)rgb.push(opacity)
      if(i&&j){
        const k=start+i*(m+1)+j
        indices.push(k-m-2,k-m-1,k,k-m-2,k,k-1)
      }
    }
  }
  function oval(color,x,y,z,w,h,d,angle=0,power=1){
    const a=cos(angle),b=sin(angle)
    grid(7,12,(u,v)=>{
      const l=sin(u*PI),dx=w*l*cos(turn*v),dy=-h*cos(PI*u)
      return [x+a*dx-b*dy,y+b*dx+a*dy,z+d*l*sin(turn*v),color,power]
    })
  }
  function tube(color,path,slices=8,power=1){
    const tangent=vec(),normal=vec(),binormal=vec()
    grid(path.length-1,slices,(u,v,i,j)=>{
      if(!j){
        const a=path[max(0,i-1)],b=path[min(path.length-1,i+1)]
        tangent.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize()
        if(!i)normal.set(0,0,1)
        binormal.crossVectors(tangent,normal)
        if(binormal.lengthSq()<.0001)binormal.crossVectors(tangent,normal.set(1,0,0))
        binormal.normalize()
        normal.crossVectors(binormal,tangent)
      }
      const [x,y,z,r,c=color]=path[i],a=cos(turn*v)*r,b=sin(turn*v)*r
      return [x+normal.x*a+binormal.x*b,y+normal.y*a+binormal.y*b,z+normal.z*a+binormal.z*b,c,power]
    })
  }
  function arc(color,x,y,z,r,width,start=0,end=turn,taper=false){
    tube(color,Array.from({length:33},(_,i)=>{
      const t=i/32,a=start+(end-start)*t
      return [x+r*cos(a),y+r*sin(a),z,width*(taper?sin(PI*t):1)]
    }))
  }
  function finish(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,alpha?4:3))
    g.setIndex(indices);g.computeVertexNormals()
    return g
  }
  return {grid,oval,tube,arc,finish}
}

// Lilac light follows the silhouette in both bright meadows and dark vaults.
// Flex only the trailing shroud below the ribcage, preserving the face.
function moonlit(clock,shroud=false){
  const m=surface(0xffffff,.98)
  m.vertexColors=true;m.depthWrite=true
  m.customProgramCacheKey=()=>shroud?'sableShroud':'sableRelief'
  m.onBeforeCompile=s=>{
    s.uniforms.night=clock
    s.vertexShader='varying vec3 nShade; varying vec3 vShade; uniform float night;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      ${shroud?`float tail=max(-.26-position.y,0.);
        transformed.x+=tail*.18*sin(night*5.+position.y*4.+position.z);
        transformed.z+=tail*.21*cos(night*4.+position.y*3.);
        vColor.a*=1.-.94*smoothstep(.43,1.76,tail);`:''}
      nShade=normalMatrix*normal;
      vShade=-(modelViewMatrix*vec4(transformed,1.)).xyz;
    `)
    s.fragmentShader='varying vec3 nShade; varying vec3 vShade;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 v=normalize(vShade), n=normalize(nShade);
      if(dot(v,n)<0.)n=-n;
      float rim=pow(1.-clamp(dot(v,n),0.,1.),2.5);
      float value=max(diffuseColor.r,diffuseColor.b);
      diffuseColor.rgb*=.57+.52*dot(n,vec3(-.45,.68,.55))+.42*smoothstep(.6,1.,value);
      diffuseColor.rgb+=vec3(.41,.16,1.14)*rim*smoothstep(.007,.06,value);
    `)
  }
  return m
}

function face(b,demon,eyes){
  const {oval,tube}=b
  oval(ink,0,.18,.15,.325,.406,.228)
  oval(silver,0,.28,.242,.249,.24,.17)
  oval(ink,0,.036,.343,.124,.175,.055)
  oval(ink,0,.158,.415,.035,.05,.025)
  for(const s of sides){
    oval(ink,s*.105,.265,.39,.108,.079,.034,.45*s)
    oval(eyes,s*.104,.259,.424,.074,.024,.013,.44*s,3)
    oval(pale,s*.109,.26,.438,.014,.031,.009,0,3)
    tube(silver,[[.017*s,.286,.424,.018],[s*.132,.34,.39,.046],[s*.21,.365,.33,.01]])
    tube(silver,[[s*.212,.24,.34,.046],[s*.174,.166,.38,.045],[s*.123,.122,.383,.032],[s*.104,-.069,.355,.02],[0,-.124,.35,.014]])
    for(let k=0;k<3;k++){
      const x=(.019+.036*k)*s
      tube(pale,[[x,.13,.394,.019],[x,.093-.017*k,.399,0]],5)
      tube(silver,[[x,-.086,.38,.015],[x,-.052+.013*k,.39,0]],5)
    }
    if(demon){
      tube(plum,[[.19*s,.389,0,.122],[.39*s,.55,-.04,.133],[.52*s,.642,0,.1,silk],
        [.57*s,.756,.12,.07],[.55*s,.94,.21,.04,silver],[.48*s,1.06,.27,0]],11)
      tube(silk,[[.26*s,.317,.08,.095],[.5*s,.392,.02,.059],[.673*s,.532,-.03,0,silver]])
    }
  }
  tube(violet,[[0,.52,.35,0],[0,.45,.385,.036,eyes],[0,.327,.409,0]],6,1.8)
}
function spectre(demon=false,eyes=blue){
  const b=sculpture(true),{oval,tube,grid}=b
  oval(plum,0,.245,-.035,.36,.426,.375)
  // Folded cowl, embroidered edge and tattered tapering train.
  const hood=[]
  for(let j=0;j<=40;j++){
    const a=j/40*turn
    hood.push([.308*sin(a),.184+.402*cos(a)+.066*pow(max(0,cos(a)),14),.217+.051*cos(a*2),.063,cos(a)>0?silk:plum])
  }
  tube(plum,hood)
  tube(silver,hood.map(([x,y,z])=>[x,y,z+.056,.011]))
  face(b,demon,eyes)
  grid(20,72,(u,v)=>{
    const a=turn*v,fold=sin(a*9+u*3)+.5*cos(a*13-u*4)
    const r=(.2+.36*sin(min(1,u*3.4)*PI/2))*(1-.75*u)+fold*.039
    return [r*sin(a)+u*u*.27,-.04-u*(1.53+u*u*u*(.38*cos(a*7)+.12*sin(a*12))),r*.63*cos(a)-.69*u*u,
      u<.6?plum:u<.93?silk:violet,.85+.37*fold]
  })
  for(const s of sides){
    tube(plum,[[0,-.147,.01,.16],[s*.34,-.23,0,.196],[s*.573,-.3,0,.142],[s*.68,-.61,-.19,0]])
    for(let k=0;k<4;k++){
      const y=-.295-k*.122
      tube(silk,[[s*.443,y+.076,.017,.02],[s*.24,y,.277,.037,silver],[s*.03,y-.11,.29,0]])
      tube(plum,[[s*.34,y+.146,-.1,.075],[s*(.55+k*.074),y+.05,-.32,.047,silk],[s*(.75+k*.06),y-.07,-.637,0,violet]])
    }
    for(let k=0;k<5;k++){
      const x=s*(.15+.077*k)
      tube(silk,Array.from({length:14},(_,j)=>{
        const q=j/13,w=sin(PI*q)
        return [x*(1+.38*w+.13*sin(turn*q)),-.44-q*(1.56-.048*k),.11-q*(.5+.62*q),
          .051*(1-q)+.024*w,q<.47?silk:q<.84?violet:blue]
      }),5)
    }
  }
  b.arc(silver,0,-.283,.336,.107,.036,-PI*1.32,.32*PI,true)
  oval(eyes,0,-.27,.353,.042,.073,.04,0,2)
  return b.finish()
}

// Arm rooted at the shoulder, reaching along +Z with four curled talons
// and an opposed thumb. The sleeve flows behind the standalone claw.
function claw(sleeve=false){
  const b=sculpture(),{oval,tube}=b
  if(sleeve){
    b.grid(9,24,(u,v)=>{
      const a=turn*v,r=.178+sin(PI*u)*.031-.147*u
      return [.136+cos(a)*r+.21*u,-.158+sin(a)*r+.164*u,.209-u*(.81+.29*cos(a*6)),u<.23?silk:u<.81?plum:violet]
    })
    for(let k=0;k<7;k++){
      const a=turn*k/7,x=.135+.17*cos(a),y=-.158+.17*sin(a)
      tube(silver,[[x,y,.244,.016],[x+.035,y+.041,-.04,.021,silk],[x+.09,y+.087,-.36,.01],[x+.2,y+.186,-.746,0,blue]])
    }
  }
  tube(plum,[[0,0,0,.154],[.224,-.245,.182,.12],[.154,-.29,.452,.09,silk],[0,-.14,.772,.083,silver]])
  for(const x of [-.063,.06])
    tube(silver,[[.218+x,-.218,.217,.042],[.161+x,-.245,.434,.04],[x,-.122,.772,.026]])
  oval(silk,0,-.14,.838,.164,.096,.155)
  for(let j=0;j<4;j++){
    const x=(j-1.5)*.097,z=1.245-.048*Math.abs(j-1.7)
    tube(silver,[[x*.33,-.065,.726,.024],[x,-.052,.91,.038],[x*1.53,.024,1.079,.041],[x*1.86,.017,z,.032],
      [x*2,-.057,z+.119,.028,pale],[x*2.02,-.18,z+.175,.018,violet],[x*2,-.313,z+.165,0,blue]])
  }
  tube(silver,[[-.109,-.123,.817,.061],[-.252,-.163,.925,.039],[-.316,-.24,1.04,.032],[-.252,-.332,1.149,0,blue]])
  return b.finish()
}

function instances(parent,g,m,count){
  const batch=new T.InstancedMesh(g,m,count),part=new T.Object3D()
  batch.frustumCulled=false
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
  parent.add(batch)
  return (i,x,y,z,w,h=w,d=w,rx=0,ry=0,rz=0)=>{
    part.rotation.set(rx,ry,rz,'YXZ')
    part.position.set(x,y,z);part.scale.set(w,h,d)
    part.updateMatrix();batch.setMatrixAt(i,part.matrix)
    if(i===count-1)batch.instanceMatrix.needsUpdate=true
  }
}

// Threads are translucent at their tips and curl around a luminous core.
function ribbons(parent,count,path,glow=true){
  const b=sculpture(true)
  for(let i=0;i<count;i++)b.grid(44,6,(u,v,row,j)=>{
    const [x,y,z,c=pale]=path(i,u,v-.5)
    const opacity=min(1,sin(PI*u)*5)*(j===3?1:j===0||j===6?0:.28)
    return [x,y,z,j===3?c:j%2?silk:violet,j===3?2:.85,opacity]
  })
  const m=surface(0xffffff,.91,glow)
  m.vertexColors=true
  const ribbon=mesh(parent,b.finish(),m)
  ribbon.renderOrder=2
  return ribbon
}
function sparks(parent,radius,height,color=blue,n=82){
  const mote=instances(parent,new T.OctahedronGeometry(),surface(color,.85,true),n)
  return t=>{
    for(let i=0;i<n;i++){
      const f=(i*.618+t*(.32+.06*(i%5)))%1
      const r=radius*(.28+.53*(i*.453%1)),a=i*2.4+f*.95
      const w=.021*sin(PI*f)
      mote(i,r*cos(a),f*height,r*sin(a),w,w*(2+3*f),w,0,-a,-.4)
    }
  }
}

// Concentric eddies engraved into a plane over the paving. UV distortion
// makes the filigree stream into the hole independently of the outer rim.
function pool(parent,clock,r,opacity=.82){
  const m=surface(0xffffff,opacity)
  m.onBeforeCompile=s=>{
    s.uniforms.night=clock
    s.vertexShader='varying vec2 poolUV;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\npoolUV=uv*2.-1.;')
    s.fragmentShader='varying vec2 poolUV; uniform float night;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      float d=length(poolUV), a=atan(poolUV.y,poolUV.x);
      float eddy=8.*a+d*32.+night*5.+sin(5.*a+18.*d-night);
      float foam=pow(.5+.5*cos(eddy),9.)+.33*pow(.5+.5*cos(2.75*eddy+sin(d*40.)),8.);
      float rim=pow(max(0.,1.-abs(d-.94)*61.),2.)+.6*pow(max(0.,1.-abs(d-.89)*115.),2.);
      float beads=smoothstep(.94,.99,cos(38.*a+night))*max(0.,1.-abs(d-.915)*38.);
      diffuseColor.rgb=vec3(.016,.002,.034)+vec3(.22,.047,.49)*foam*d+vec3(.69,.43,1.43)*(rim+beads);
      diffuseColor.a*=1.-smoothstep(.94,1.,d);
    `)
  }
  const disc=mesh(parent,new T.PlaneGeometry(2*r,2*r),m)
  disc.rotation.x=-PI/2;disc.position.y=.033;disc.renderOrder=-2
  return disc
}
function rake(parent,radius,angle,count=4){
  return ribbons(parent,count,(i,u,v)=>{
    const a=(u-.5)*angle,w=sin(PI*u)
    return [radius*sin(a),.47*(.5-u)+(i-1.5)*.28+v*.34*w,-radius*cos(a),i%2?blue:pale]
  })
}

function phantomHand(root,{radius,target,first},clock){
  const r=min(5.5,radius,max(3.75,-target.z))
  const arm=mesh(root,claw(true),moonlit(clock)),tip=vec()
  const cut=rake(root,r,1.92)
  // Interleave segments so one draw range reveals all four trails together.
  const indices=cut.geometry.index.array,source=indices.slice()
  for(let j=0;j<44;j++)for(let i=0;i<4;i++){
    const start=(44*i+j)*36
    indices.set(source.subarray(start,start+36),(j*4+i)*36)
  }
  cut.position.y=1.25;cut.rotation.z=.17
  const ash=group(root,0,0,-r),scatter=sparks(ash,1.7,2.46,silver,44)
  return (t,p)=>{
    const swing=smooth(p,.02,.63),a=.96-1.92*swing
    const size=(first?.66:.91)*(.35+.65*smooth(p,0,.14))*(1-smooth(p,.53,.96))
    arm.scale.set(2.56*size,1.92*size,1.92*size)
    arm.rotation.set(.17+.24*swing,-1.73-.54*cos(a),-1.12-.29*swing,'YXZ')
    tip.set(0,-.084,1.33).multiply(arm.scale).applyQuaternion(arm.quaternion)
    arm.position.set(r*sin(a),1.25+.96*(.5-swing),-r*cos(a)).sub(tip)
    cut.geometry.setDrawRange((44-Math.ceil(44*swing))*144,Infinity)
    cut.material.opacity=.98*(1-smooth(p,.54,1))
    ash.visible=p>.11
    scatter(t)
  }
}

function undertow(root,{target,radius},clock){
  const g=group(root,target.x,0,target.z),r=radius
  pool(g,clock,r)
  const waves=ribbons(g,10,(i,u,v)=>{
    const a=i*turn/10+u*3.5,d=r*(.085+.89*u)
    return [d*sin(a),.07+(.4+v)*sin(PI*u)*(.48+i%3*.21),d*cos(a),i%3?blue:silver]
  })
  const ghost=spectre(),skin=moonlit(clock,true),spirits=[]
  for(let i=0;i<6;i++)spirits.push(mesh(g,ghost,skin))
  const drift=sparks(g,r,1.35)
  return (t,p)=>{
    g.scale.setScalar(.08+.92*smooth(p,0,.16))
    waves.rotation.y=-t*2.4
    for(let i=0;i<6;i++){
      const q=(p*1.67+i/6)%1,a=i*2.4-t*2.73,d=r*(.89-q*.81)
      const body=spirits[i]
      body.position.set(d*sin(a),.37+1.18*sin(PI*q),d*cos(a))
      body.rotation.set(.61,a-1.93,.46,'YXZ')
      body.scale.setScalar(.82*pow(sin(PI*q),.6))
    }
    drift(t)
  }
}

function lastFare(root,{target,targets,radius},clock){
  const g=group(root,target.x,0,target.z),b=sculpture()
  pool(g,clock,radius,.49)
  // A coin for the crossing, stamped with the ferryman's death mask.
  b.oval(plum,0,.2,0,.591,.591,.142)
  b.arc(gold,0,.2,.04,.58,.046)
  b.arc(silver,0,.2,.086,.508,.014)
  for(let j=0;j<24;j++){
    const a=j*turn/24
    b.oval(gold,.46*sin(a),.2+.46*cos(a),.105,.021,.043,.018,-a)
  }
  face(b,false,fire)
  const coin=b.finish(),skin=moonlit(clock),marks=targets.length?targets:[target]
  const seals=[],chains=[]
  for(const victim of marks.slice(0,9)){
    const seal=group(root,victim.x,victim.y+1.25,victim.z)
    mesh(seal,coin,skin)
    seals.push(seal)
    chains.push(ribbons(seal,2,(i,u,v)=>{
      const a=PI*(i+u*3),r=.44*sin(PI*u)+.15
      return [r*sin(a),-u*2.25+v*.108,r*cos(a),i?fire:gold]
    }))
  }
  const light=sparks(g,radius,2.34,gold)
  return (t,p)=>{
    for(let i=0;i<seals.length;i++){
      const stamp=seals[i],strike=smooth(t,.025*i,.38+.025*i)
      stamp.rotation.y=(1-strike)*turn+.45*sin(t*2.7+i)
      stamp.position.set(marks[i].x,marks[i].y+1.22+.09*sin(t*4+i)+1-strike,marks[i].z)
      stamp.scale.setScalar(strike*(.85+.045*cos(6*t)))
      chains[i].rotation.y=-t*2.27
    }
    light(t)
  }
}

function nightFerry(root,{target,book},clock){
  const g=group(root),b=sculpture(),skin=moonlit(clock)
  const length=book?9:max(.5,-target.z)
  // The sunken city's narrow black funeral barge with upturned silver rails.
  b.grid(36,20,(u,v)=>{
    const x=v*2-1,a=2*u-1
    return [.57*x*sin(PI*u),.12+.51*x*x+.57*pow(a,6),a*1.82,
      v===0||v===1?silver:v<.16||v>.84?silk:ink]
  })
  for(const s of sides){
    b.tube(silver,[[0,.58,s*1.75,.103],[0,1.05,s*1.82,.078],[0,1.35,s*1.95,.042],[0,1.56,s*1.81,0]])
    b.oval(blue,0,1.27,s*1.81,.069,.117,.069,0,3)
  }
  mesh(g,b.finish(),skin)
  const pilot=mesh(g,spectre(),moonlit(clock,true))
  pilot.position.set(0,1.96,.28);pilot.rotation.y=.69
  const oar=sculpture()
  oar.tube(silver,[[0,-1.94,0,0],[0,-1.68,0,.152,silk],[0,-1.32,0,.048],[0,1.1,0,.035],[0,1.36,0,0,blue]])
  const pole=mesh(g,oar.finish(),skin)
  pole.position.set(.69,1.53,.155)
  const grip=sculpture()
  grip.tube(silk,[[.36,.14,.427,.138],[.52,-.09,.331,.115],[.704,0,.017,.069,silver]])
  grip.oval(silver,.691,.006,0,.092,.103,.101)
  const sleeve=mesh(g,grip.finish(),skin)
  sleeve.position.set(0,1.53,.155)
  const wake=ribbons(root,12,(i,u,v)=>{
    const s=i%2?1:-1
    return [s*(.16+i*.046+.175*sin(12*u+i)+v*.34),.092+.036*i+.078*sin(19*u+i),-u*length,i%3?blue:silver]
  })
  return (t,p)=>{
    const q=book?smooth(p,0,1):p*(.45+.55*p)
    g.position.set(.06*sin(8*t),.075*sin(12*t),-1.45-q*length)
    g.scale.setScalar(.02+.98*smooth(p,0,.14))
    g.rotation.z=.075*sin(12*t)
    g.rotation.y=.254+.121*sin(5*t)
    pole.rotation.x=.85*cos(q*turn)
    wake.scale.z=.08+.92*smooth(p,0,.23)
    wake.material.opacity=.83*(1-smooth(p,.62,1))
  }
}

function hush(root,{target,targets,radius},clock){
  const g=group(root,target.x,0,target.z),b=sculpture(),skin=moonlit(clock)
  // The toll of a drowned bell is caught in a cage of tapering spines.
  const rings=[[.01,.72,silver],[.39,.63,silk],[.49,.49,plum],[.5,.34,silver],[.54,.28,plum],
    [.64,-.23,silk],[.69,-.29,silver],[.8,-.4,plum],[.87,-.49,silver],[.88,-.56,silk],[.015,-.52,ink]]
  b.grid(rings.length-1,40,(u,v,i)=>{
    const [r,h,c]=rings[i]
    return [r*sin(v*turn),h,r*cos(v*turn),c,.87+.13*cos(v*turn*10)]
  })
  b.arc(silver,0,.812,0,.163,.048)
  b.oval(blue,0,-.587,0,.153,.178,.153,0,2)
  for(let j=0;j<10;j++){
    const a=j*turn/10
    b.oval(blue,.562*sin(a),.039,.562*cos(a),.043,.168,.043,0,1.92)
  }
  const bell=mesh(g,b.finish(),skin)
  const sound=instances(g,new T.TorusGeometry(1,.01,5,80),surface(blue,.73,true),4)
  const cage=sculpture(),seals=[]
  for(let j=0;j<9;j++){
    const a=j*turn/9
    cage.tube(silk,[[.38*sin(a),0,.38*cos(a),.019],[.56*sin(a),.34,.56*cos(a),.079],
      [.58*sin(a),1.4,.58*cos(a),.032,silver],[.3*sin(a),2.03,.3*cos(a),0,blue]],6)
  }
  const spires=cage.finish()
  for(const victim of (targets.length?targets:[target]).slice(0,12)){
    const bind=mesh(root,spires,skin)
    bind.position.set(victim.x,0,victim.z)
    seals.push(bind)
  }
  const shimmer=sparks(g,radius,1.97,silver)
  return (t,p)=>{
    const size=smooth(t,0,.36)
    bell.position.y=2.86+.12*sin(t*3)
    bell.rotation.z=.63*sin(7*t)*(.27+.73*Math.exp(-t))
    bell.scale.setScalar(size)
    for(let i=0;i<seals.length;i++){
      seals[i].scale.set(1,size,1)
      seals[i].rotation.y=i+.12*sin(t*3)
    }
    for(let i=0;i<4;i++){
      const f=(t*7/(4*PI)+i*.25)%1,r=(.38+f*(radius-.38))*size
      sound(i,0,.06+1.97*(1-f)**3,0,r,r,.3+.7*sin(PI*f),PI/2)
    }
    shimmer(t)
  }
}

function falseMoon(root,{first},clock){
  const g=group(root,0,1.09,0),b=sculpture()
  const veil=mesh(g,new T.SphereGeometry(1.45,52,28),surface(silk,first?.032:.153))
  veil.material.onBeforeCompile=s=>{
    s.vertexShader='varying float edge;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      edge=1.-abs(dot(normalize(normalMatrix*normal),normalize((modelViewMatrix*vec4(position,1.)).xyz)));
    `)
    s.fragmentShader='varying float edge;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      diffuseColor.rgb+=vec3(.46,.36,1.)*pow(edge,3.);
      diffuseColor.a*=.36+4.*pow(edge,2.);
    `)
  }
  b.arc(silver,0,0,0,.45,.112,.28*PI,1.72*PI,true)
  b.arc(violet,0,0,0,.58,.013)
  b.oval(blue,.08,0,0,.062,.135,.067,0,2)
  const moon=b.finish(),skin=moonlit(clock),guards=[]
  for(let i=0;i<3;i++)guards.push(mesh(g,moon,skin))
  const orbit=ribbons(g,5,(i,u,v)=>{
    const a=turn*u,r=1.445
    return [r*sin(a),-.38+.115*i+.29*sin(a*3+i)+.088*v,r*cos(a),i%2?blue:silver]
  })
  const mist=sparks(root,1.34,2.34,violet,40)
  return (t,p)=>{
    g.scale.setScalar(.21+.79*smooth(t,0,.315))
    for(let i=0;i<3;i++){
      const a=i*turn/3+t*1.35
      const guard=guards[i]
      guard.position.set(1.43*sin(a),first?-.12:.113+.27*sin(t*3.54+i),1.43*cos(a))
      guard.rotation.set(.14,a,.49*sin(a*3),'YXZ')
      guard.scale.setScalar(first?.48:.79)
    }
    orbit.rotation.y=-t*1.2
    mist(t)
  }
}

function graveChoir(root,{origin,target,targets},clock){
  const marks=targets.length?targets.slice(0,9):[target]
  const choir=[],ghost=spectre(false,fire),skin=moonlit(clock,true)
  for(let i=0;i<marks.length;i++){
    const start=i?marks[i-1]:origin,end=marks[i]
    const spirit=mesh(root,ghost,skin)
    const voice=ribbons(root,6,(j,u,v)=>{
      const a=turn*(u*2+j/6),r=(.15+.018*j)*sin(PI*u)
      return [start.x+(end.x-start.x)*u+r*cos(a),
        start.y+(end.y-start.y)*u+r*sin(a)+.137*v+.49*sin(PI*u),
        start.z+(end.z-start.z)*u+.049*cos(a),j%2?fire:silver]
    })
    choir.push({spirit,voice,end})
  }
  const waves=instances(root,new T.TorusGeometry(1,.024,6,32),surface(fire,.86,true),choir.length*3)
  return (t,p)=>{
    for(let i=0;i<choir.length;i++){
      const {spirit,voice,end}=choir[i]
      const q=max(0,t-i*.094),size=smooth(q,0,.183)*(1-smooth(q,.83,1.61))
      const x=end.x+.17*sin(i*2.4+q*4),y=end.y+.17+q*1.19,z=end.z-.173
      spirit.position.set(x,y,z)
      spirit.rotation.set(-.38+.31*sin(q*8),.54*sin(i*3+q*2),.17*cos(i+q*5),'YXZ')
      spirit.scale.setScalar(size*(i?.91:1.38))
      voice.material.opacity=smooth(q,0,.068)*(1-smooth(q,.33,.81))
      for(let j=0;j<3;j++){
        const f=(q*1.53+j/3)%1,r=(.096+f*.86)*size
        waves(i*3+j,x,y+.15,z+.46+f*1.56,r,r,r,-.21,.26*sin(i*3+q*2))
      }
    }
  }
}

function eclipse(root,{target,radius,first},clock){
  const g=group(root,target.x,0,target.z)
  pool(g,clock,radius,.61)
  const wing=[],skin=moonlit(clock),fabric=moonlit(clock,true),hand=claw()
  for(const s of sides){
    const demon=group(g)
    mesh(demon,spectre(true,s<0?blue:fire),fabric)
    const arms=[]
    for(const dir of sides){
      const arm=mesh(demon,hand,skin)
      arm.position.set(dir*.476,-.24,.03)
      arms.push(arm)
    }
    const cut=rake(g,1.36,1.69)
    wing.push({s,demon,arms,cut})
  }
  const embers=sparks(g,radius*.68,2.72,fire,112)
  return (t,p)=>{
    const spawn=smooth(t,0,.31),beat=(t*2)%1
    const slash=smooth(beat,.02,.46),lunge=sin(PI*smooth(beat,0,.89))
    const handIndex=Math.floor(t*2)%2
    const recover=smooth(beat,.49,.96)
    for(let i=0;i<2;i++){
      const {s,demon,arms,cut}=wing[i]
      const a=s*(1.136+.46*sin(1.39*t)),dist=2.24-.68*lunge+1.2*(1-spawn)
      demon.position.set(dist*sin(a),1.58+.41*spawn+.223*sin(3.9*t+s)-lunge*.41,-dist*cos(a))
      demon.rotation.set(.16+lunge*.36,-a*.79,-s*(.23+.19*lunge),'YXZ')
      demon.scale.setScalar((first?1.08:1.26)*spawn)
      for(let j=0;j<2;j++){
        const dir=j?1:-1,arm=arms[j],hit=j===(handIndex+i)%2
        // The idle arm draws back while the other hand completes its swipe.
        const drawBack=hit?1-recover:recover
        const reach=.68+.29*drawBack+(hit?.38*lunge:0)
        arm.scale.set(dir*reach,reach,reach)
        const sweep=hit?slash*drawBack:0
        arm.rotation.set(.22-.9*drawBack+1.13*sweep,dir*(.56-.1*drawBack-1.34*sweep),dir*(sweep-.41-.04*drawBack),'YXZ')
      }
      cut.rotation.y=-a+.47*s*(.5-slash)
      cut.rotation.z=s*(handIndex?.57:-.57)
      cut.position.set(.33*s,1.36-.56*slash,-.58)
      cut.scale.setScalar(spawn*(.53+.64*lunge))
      cut.material.opacity=lunge
    }
    embers(t)
  }
}

function blackSword(){
  const b=sculpture(),{tube,oval,arc}=b
  // Broad black fuller, split violet bevel and double silver edge.
  const outline=[[0,.29],[.31,.55],[.72,.42],[.95,.495],[1.13,.326],[4.2,.245],[5.32,0]]
  const facets=[[-1,silver],[-.935,violet],[-.77,ink],[0,0x020105],[.77,ink],[.935,violet],[1,silver]]
  for(const s of sides){
    b.grid(outline.length-1,facets.length-1,(u,v,i,j)=>{
      const [x,r]=outline[i],[q,c]=facets[j]
      return [x,r*q,s*(1-Math.abs(q))*.46*r,c]
    })
    // Quillons curl toward the point like demonic horns.
    tube(plum,[[-.13,0,0,.223],[0,.414*s,0,.177],[-.062,.674*s,0,.141,silk],
      [.18,.954*s,0,.109,silver],[.66,1.115*s,0,0]],10)
    tube(violet,[[0,.337*s,.107,.051],[.344,.683*s,.065,.094],[.87,.743*s,0,0,silver]])
    tube(gold,[[0,.33*s,.189,.023],[.21,.154*s,.24,.02],[.445,0,.169,0]])
  }
  tube(ink,[[-1.52,0,0,.076],[-1.35,0,0,.135],[-1.14,0,0,.087],[-.37,0,0,.097],[0,0,0,.171]],12)
  for(let j=0;j<8;j++){
    const x=-1.18+j*.108
    tube(j%2?silk:silver,[[x-.024,0,0,.102],[x+.017,0,0,.102]],10)
  }
  arc(silver,-1.49,0,0,.205,.039)
  oval(fire,-1.49,0,0,.117,.13,.09,0,2.4)
  oval(ink,0,0,.097,.397,.341,.199)
  arc(gold,0,0,.191,.315,.026)
  oval(fire,0,0,.271,.259,.118,.044,0,2.8)
  oval(ink,0,0,.315,.046,.118,.012)
  oval(pale,.063,.045,.318,.029,.034,.012,0,2.5)
  for(let i=0;i<11;i++){
    const x=.66+.299*i,r=.115-i*.004,z=.19-i*.006
    tube(i%3?silver:fire,[[x-.094,r,z,0],[x,0,z,.018],[x-.077,-r,z,0]],5,1.8)
    if(i%2)tube(violet,[[x,-r,z,.014],[x+.057,r,z,.016]],5,2)
  }
  return b.finish()
}

function deathTide(root,{target,radius,first},clock){
  const z=min(-4.85,max(-6.23,target.z+.46))
  const blade=mesh(root,blackSword(),moonlit(clock))
  const road=ribbons(root,8,(i,u,v)=>{
    const a=(u-.5)*2.15,r=radius*(.69+.042*i+.056*v)
    return [r*sin(a),.29+.128*i+.19*sin(11*u+i*.45)+v*.41,-r*cos(a),i%3?fire:pale]
  })
  const wound=ribbons(root,5,(i,u,v)=>[(u-.5)*11,2.65-3.4*u+.22*sin(u*PI)+.091*i+v*.39,z-.16+i*.052,i%2?fire:silver])
  const ghosts=[],flesh=moonlit(clock,true),shape=spectre(false,fire)
  for(let i=0;i<7;i++)ghosts.push(mesh(root,shape,flesh))
  const debris=instances(root,new T.OctahedronGeometry(),surface(violet,.89),103)
  return (t,p)=>{
    const call=smooth(p,0,.184),swing=smooth(p,.203,.649)
    const impact=smooth(p,.48,.98)
    blade.scale.setScalar(call*(1-smooth(p,.69,.914))*(first?.84:1.04))
    blade.position.set(-2.76+1.21*swing,1.67-.18*swing,z+.27*sin(PI*swing))
    blade.rotation.set(-.24+.472*swing,.137-.19*sin(PI*swing),.387-.82*swing,'YXZ')
    wound.scale.x=swing
    wound.material.opacity=.71*sin(PI*smooth(p,.41,.885))
    road.scale.set(impact,1,impact)
    road.material.opacity=.57*sin(PI*impact)
    for(let i=0;i<ghosts.length;i++){
      const a=(i-3)*.281,r=(.36+.64*impact)*radius
      const body=ghosts[i]
      body.position.set(r*sin(a),.66+sin(PI*impact)*1.07,-r*cos(a))
      body.rotation.set(-.45,-a+.22*sin(i*3+t),-.22*cos(i*3+t),'YXZ')
      body.scale.setScalar(sin(PI*impact)*.76)
    }
    for(let i=0;i<103;i++){
      const a=1.92*(i*.618%1-.5),r=radius*(.35+.65*impact)*(.5+.58*(i*.331%1))
      const w=.078*sin(PI*impact)
      debris(i,r*sin(a),sin(PI*impact)*(.12+i%17*.21),-r*cos(a),w,w*2.6,w,t*8+i,i,t*6)
    }
  }
}

const spells=[null,phantomHand,undertow,lastFare,nightFerry,hush,falseMoon,graveChoir,eclipse,deathTide]
export function sableMagic(root,slot,ctx){
  const clock={value:0}
  const animate=spells[slot](root,ctx,clock)
  return (t,p)=>{
    clock.value=t
    animate(t,p)
  }
}
