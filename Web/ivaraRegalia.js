// Ivara's living raiment. Paths are laid out in metres on her bind pose,
// then packed into one indexed surface for each independently moving part.
import * as T from 'three'

const {sin,cos,PI,pow}=Math,tau=2*PI
const v=(x,y,z)=>new T.Vector3(x,y,z)
const gold=0xe7b558,honey=0xb47232,light=0xffdf83,bark=0x684028
const pine=0x20553d,moss=0x70833d,ivy=0x488046,bud=0xc9cf48

// Damask of alternating gold veins, slubs and diagonal silk threads.
// The texture follows each leaf's own seams. Mipmaps soften the weave as
// the camera backs away without losing the larger embroidered motifs.
function brocade(){
  const w=128,h=256,texels=new Uint8Array(4*w*h)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const u=(x+.5)/w*2-1,k=Math.abs(u),t=(y+.5)/h
    const f=t*7.4-k*.86-.19*sin(k*PI)
    const stem=Math.abs(f-Math.round(f)),line=Math.abs(k-.735-.071*sin(t*41))
    const thread=.117*sin(x*1.54+y*2.44)+.18*sin(.47*x+4*sin(t*31)+1.63*y)
    const slub=.18*sin(63*t+sin(t*21)+k*7)+.17*sin(11*u+cos(t*30))
    const rim=Math.max(0,1-28*line)
    const vein=Math.max(0,1-15*stem)*Math.max(0,1.2-k)
    const shine=Math.max(rim,vein)*Math.min(1,k*9)
    const v=.63+slub+thread+.25*cos(f*tau)+.13*sin(13*x+7*y)
    const j=4*(x+w*y)
    for(let c=0;c<3;c++)texels[j+c]=(x<4&&y<4)?255:255*Math.min(1,Math.max(.18,v+shine*(1-.34*c)))
    texels[j+3]=255
  }
  const texture=new T.DataTexture(texels,w,h)
  texture.generateMipmaps=true
  texture.magFilter=T.LinearFilter
  texture.minFilter=T.LinearMipmapLinearFilter
  texture.needsUpdate=true
  return texture
}

function carving(){
  const xyz=[],rgb=[],uv=[],tri=[],tint=new T.Color()
  function point(p,c,value=1,u=0,t=0){
    uv.push(u,t)
    xyz.push(p.x,p.y,p.z)
    tint.setHex(c).multiplyScalar(value)
    rgb.push(tint.r,tint.g,tint.b)
    return xyz.length/3-1
  }
  function band(first,n,loop){
    for(let i=0;i<(loop?n:n-1);i++){
      const a=first+i,b=first+(i+1)%n
      tri.push(a-n,b-n,a,b-n,b,a)
    }
  }
  // Transport the cross section along a stem. Raised ridges continue
  // around the bends, with a warm highlight on the polished outside.
  function stem(path,radius,c,n=6,grain=0){
    const tangent=v(),across=v(1,0,0),normal=v(),p=v()
    for(let j=0;j<path.length;j++){
      tangent.subVectors(path[Math.min(path.length-1,j+1)],path[Math.max(0,j-1)]).normalize()
      if(Math.abs(across.dot(tangent))>.995)across.set(0,0,1)
      across.addScaledVector(tangent,-across.dot(tangent)).normalize()
      normal.crossVectors(tangent,across)
      const first=xyz.length/3,r=radius[j]??radius
      for(let i=0;i<n;i++){
        const a=tau*i/n,cut=cos(3*a+j*.57),d=r*(1+grain*.11*cut)
        p.copy(path[j]).addScaledVector(across,d*cos(a)).addScaledVector(normal,d*sin(a))
        point(p,c,(.84+.27*cos(a+.87))*(1+grain*(.43*cut+.19*sin(a+j*.93))))
      }
      if(j)band(first,n,true)
    }
  }
  function bead(p,r,c,stretch=1){
    const line=[],width=[]
    for(let j=0;j<=4;j++){
      const a=PI*j/4
      line.push(v(p.x,p.y-r*cos(a)*stretch,p.z))
      width.push(.00001+r*sin(a))
    }
    stem(line,width,c,7,.38)
  }
  // A folded blade curves along its central rib. Separate narrow edge
  // rows keep the gold piping legible from both sides of the mantle.
  function blade(a,b,d,w,c,trim=0,normal=v(0,0,1),petal=false){
    const steps=trim?10:5,n=trim?9:5
    const center=v(),axis=v(),fold=v(),p=v(),delta=b.clone().sub(a),end=d.clone().sub(b)
    for(let j=0;j<=steps;j++){
      const t=j/steps,s=1-t,arch=Math.max(.001,sin(PI*t))
      center.copy(a).multiplyScalar(s*s).addScaledVector(b,2*t*s).addScaledVector(d,t*t)
      axis.copy(delta).lerp(end,t).normalize()
      fold.crossVectors(axis,normal).normalize()
      const width=w*pow(arch,petal?.45:.79)*(petal?.69+.72*t:1.16-.32*t)
      const first=xyz.length/3
      for(let i=0;i<n;i++){
        const u=trim?[-1,-.91,-.5,-.038,0,.038,.5,.91,1][i]:i*.5-1,k=Math.abs(u)
        const ridge=petal?.19*k*k:.29*(1-k)+.13*cos(6.3*u)*k
        const g=trim&&(i===0||i===n-1||i===4)
        p.copy(center).addScaledVector(fold,width*u)
          .addScaledVector(normal,width*(ridge+.12*sin(t*6.1+.8)*u))
        point(p,g?trim:c,(u<0?.76:1.06)*(.67+.35*t+.16*arch+.14*cos(12*t+k*4))*(g?1.42:trim?1.72:1),trim?(u+1)*.5:0,trim?t:0)
      }
      if(j)band(first,n,false)
    }
  }
  function sprig(a,dx,dy,dz,w,c=ivy,normal=v(0,0,1)){
    blade(a,v(a.x+.34*dx,a.y+.47*dy+w*.52,a.z+.68*dz),v(a.x+dx,a.y+dy,a.z+dz),w,c,0,normal)
  }
  function flower(a,r,normal=v(0,0,1)){
    const x=v(0,1,0).cross(normal).normalize(),y=normal.clone().cross(x)
    for(let i=0;i<5;i++){
      const phi=tau*i/5+.4,dir=x.clone().multiplyScalar(cos(phi)).addScaledVector(y,sin(phi))
      blade(a,a.clone().addScaledVector(dir,.65*r).addScaledVector(normal,-.19*r),
        a.clone().addScaledVector(dir,r).addScaledVector(normal,.31*r),.39*r,i%2?0xffdfa6:0xfff0d5,0,normal,true)
    }
    bead(a.clone().addScaledVector(normal,.19*r),r*.29,light)
  }
  function attach(material,parent,origin,pivot=origin){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    g.setIndex(tri);g.translate(-pivot.x,-pivot.y,-pivot.z)
    g.computeVertexNormals();g.computeBoundingSphere()
    const mesh=new T.Mesh(g,material)
    mesh.position.subVectors(pivot,origin)
    parent.add(mesh)
    return mesh
  }
  return {stem,blade,sprig,flower,bead,attach}
}

function crown({stem,bead,sprig,flower},s){
  const p=(x,y,z)=>v(x*s,y,z)
  // The main tines sweep back behind the flowers, then curl inward.
  const trunk=[p(.073,1.849,.037),p(.089,1.873,.048),p(.118,1.901,.037),
    p(.141,1.935,.019),p(.157,1.972,-.01),p(.152,2.009,-.026),
    p(.139,2.032,-.02),p(.121,2.047,-.01)]
  stem(trunk,[.013,.016,.014,.012,.010,.008,.005,.0002],0xb16e37,10,.84)
  const high=[trunk[4],p(.153,1.99,.001),p(.123,2.011,.017),p(.106,2.03,.03),p(.111,2.054,.032)]
  stem(high,[.009,.008,.006,.004,.0002],0xc18143,8,.74)
  stem([trunk[3],p(.172,1.96,.012),p(.194,1.963,.026),p(.213,1.982,.023),p(.211,2,.018)],
    [.009,.008,.006,.004,.0002],0xb8773c,8,.76)
  stem([trunk[2],p(.121,1.93,.063),p(.108,1.963,.077),p(.089,1.981,.081)],
    [.009,.007,.004,.0001],0xba7130,8,.76)
  stem([trunk[2],p(.155,1.914,.048),p(.199,1.918,.048),p(.222,1.933,.053)],
    [.009,.007,.004,.0001],0xbe8042,8,.84)
  // A gold creeper crosses the brow and runs up the outside of each tine.
  const line=[]
  for(let i=0;i<=28;i++){
    const u=i/28*6,j=Math.min(5,Math.floor(u)),a=tau*u*.63,r=.016-.0015*u
    line.push(trunk[j].clone().lerp(trunk[j+1],u-j).add(p(r*sin(a),-.005*sin(a),r*cos(a))))
  }
  stem(line,.00175,gold,4)
  for(let k=0;k<2;k++){
    const arc=[]
    for(let i=0;i<=18;i++){
      const u=i/18,a=u*1.25,twist=u*13+k*PI
      arc.push(p(.094*sin(a),1.896-.043*u*u+.003*sin(twist),.093*cos(a)+.006+.003*cos(twist)))
    }
    stem(arc,.0034,k?gold:honey,5,.38)
  }
  stem([trunk[2],p(.14,1.91,.057),p(.178,1.927,.068),p(.229,1.92,.07),p(.26,1.898,.071)],
    [.003,.003,.002,.0014,.0003],moss,4)
  sprig(p(.202,1.922,.068),s*.041,.015,-.006,.011,ivy)
  sprig(p(.222,1.922,.069),s*.017,-.033,.006,.009,moss)
  sprig(p(.258,1.9,.071),s*.019,-.027,.006,.008,bud)
  sprig(p(.117,1.937,.068),-s*.026,.021,.007,.009,ivy)
  sprig(p(.153,1.969,.005),s*.02,.03,.009,.008,moss)
  for(let i=0;i<5;i++){
    const a=-.94+i*.72
    sprig(p(.093,1.868,.068),s*(.05*cos(a)),.058*sin(a),-.015,.014,i%2?moss:ivy)
  }
  flower(p(.092,1.865,.083),s>0?.027:.021,v(.38*s,.1,1).normalize())
  bead(p(.104,1.842,.076),.0045,gold,1.67)
  // Hammered little drops under the pointed ear.
  stem([p(.09,1.778,.067),p(.102,1.752,.08),p(.1,1.73,.084)],.0016,gold,4)
  bead(p(.1,1.73,.084),.0055,light,2.36)
}

function braids({stem},s){
  const p=(x,y,z)=>v(s*x,y,z)
  for(let k=0;k<3;k++){
    const length=(s<0?.625:.555)-.042*k
    const guide=new T.CatmullRomCurve3([p(.069+k*.006,1.867,.067-k*.008),
      p(.078+k*.012,1.811,.098-k*.017),p(.091+k*.018,1.729,.103-k*.012),
      p(.115+k*.018,1.624,.196-k*.009),p(.129+k*.022,1.517,.27-k*.011),
      p(.124+.032*k,1.8-length*.73,.308-k*.017),p(.118+.045*k,1.79-length,.276-k*.022)])
    const count=40,centers=guide.getPoints(count)
    for(let ply=0;ply<3;ply++){
      const strand=[],radii=[]
      for(let i=0;i<=count;i++){
        const u=i/count,a=ply*tau/3+u*(37+k*3),r=(.010-k*.00095)*(1-.35*u)*(1-u**14)
        strand.push(centers[i].clone().add(p(r*sin(a),-.003*cos(a),r*.69*cos(a*2))))
        radii.push(.00024+r*.78)
      }
      stem(strand,radii,[0x432926,0x663f30,0x2c1c18][(ply+k)%3],5,.64)
    }
    const i=20+(s>0?2:0)+(k*9)%15,r=.014-k*.001
    stem([centers[i-1],centers[i],centers[i+1]],[r*.8,r,r*.86],k%2?honey:gold,8,.58)
  }
}

// Two wheel-shaped clasps carry matching trees with a cut-out silhouette.
function tree({stem,bead},y,z,r){
  const p=(x,h,d=0)=>v(x*r,y+h*r,z+d*r)
  const ring=[]
  for(let i=0;i<=24;i++)ring.push(p(cos(tau*i/24),sin(tau*i/24)))
  stem([p(0,0,-.42),p(0,0,-.16),p(0,0,-.06),p(0,0,-.055)],
    [.83*r,r,.89*r,.0001],bark,16,.52)
  stem(ring,r*.094,gold,6,.45)
  stem([p(0,-.96),p(-.07,-.62),p(.04,-.15),p(-.05,.42),p(.13,.94)],
    [.19*r,.08*r,.12*r,.067*r,.016*r],gold,6)
  for(const s of [-1,1]){
    stem([p(.02,-.22),p(.42*s,.04),p(.59*s,.26),p(.54*s,.83)],
      [.075*r,.065*r,.05*r,.019*r],gold,5)
    stem([p(0,-.54),p(.36*s,-.74),p(.59*s,-.81)],r*.044,honey,4)
    for(const [x,h] of [[.39,.08],[.58,.33],[.07,.45]]){
      const branch=p(x*s,h)
      stem([branch,p((x+.24)*s,h+.21)],r*.033,light,4)
      bead(p((x+.24)*s,h+.21),r*.061,light,1.38)
    }
  }
}

function breast(g){
  tree(g,1.444,.259,.048)
  for(const s of [-1,1]){
    const p=(x,y,z)=>v(s*x,y,z)
    // Leaves overlap like the gathering folds of a wrap, with the top
    // pair tucked under the brooch and their tips folded over the yoke.
    g.blade(p(.016,1.45,.245),p(.103,1.575,.198),p(.244,1.531,.057),.044,pine,gold,v(.62*s,.18,.76))
    g.blade(p(.012,1.45,.251),p(.128,1.501,.223),p(.263,1.435,.11),.049,0x48643e,honey,v(.62*s,.18,.76))
    g.blade(p(.016,1.443,.25),p(.162,1.419,.255),p(.243,1.258,.148),.066,0x583c2c,gold,v(.59*s,.05,.81))
    g.blade(p(.016,1.436,.25),p(.108,1.368,.296),p(.079,1.136,.233),.047,0x644431,honey,v(.33*s,0,.94))
    g.stem([p(0,1.47,.229),p(.071,1.536,.166),p(.123,1.571,.122)],.0026,gold,5)
    for(let k=0;k<3;k++){
      const y=1.412-k*.053
      g.sprig(p(.041+.02*k,y,.271),.028*s,-.032,-.005,.009,k%2?honey:gold)
    }
  }
  g.bead(v(0,1.378,.272),.009,light,1.78)
}

function belt(g){
  tree(g,1.083,.251,.055)
  for(const s of [-1,1]){
    const p=(x,y,z)=>v(s*x,y,z)
    for(let i=0;i<3;i++){
      const cords=[]
      for(let k=0;k<=14;k++){
        const a=k*.1
        cords.push(p((.243+.004*i)*sin(a),1.059+.021*i+.014*sin(a*3+s+i),(.24-.002*i)*cos(a)))
      }
      g.stem(cords,.011,bark,6,.8)
      g.stem(cords.map(q=>v(q.x,q.y+.01,q.z+.004)),.0028,i===1?honey:gold,4)
    }
    g.blade(p(.012,1.064,.24),p(.083,.99,.263),p(.255,.895,.164),.047,0x614033,gold,v(.56*s,0,.83))
  }
  g.stem([v(0,1.047,.243),v(-.046,1,.261),v(-.08,.924,.269),v(-.076,.895,.271)],.003,gold,4)
  for(let j=0;j<4;j++)g.sprig(v(-.033-j*.015,1.016-.035*j,.27),j%2?.021:-.028,-.045,0,.009,gold)
}

function shoulder(g,s){
  const p=(x,y,z)=>v(s*x,y,z)
  for(let i=0;i<6;i++){
    const a=-1.58+i*.63,c=cos(a),b=sin(a),r=.117+.012*sin(i*3)
    const top=p(.138+.039*c,1.534,.038*b)
    const middle=p(.202+c*.144,1.569,b*.139+.018)
    const tip=p(.252+c*r,1.364+.041*cos(i*3),b*r+.018)
    g.blade(top,middle,tip,.055,i%2?0x305b44:0x355937,gold,v(c*s,.28,b).normalize())
    if(i===1||i===4){
      const start=p(.236,1.487,.124*b+.023)
      g.sprig(start,.065*s,-.058,.017*b,.013,gold)
    }
  }
}

function mantle(g){
  const back=v(0,0,-1)
  for(const s of [-1,1]){
    const p=(x,y,z)=>v(s*x,y,-z)
    // Staggered layers trace the cloak curvature, leaving the embroidered
    // fern visible through a long, pointed opening down the centre.
    for(let j=0;j<4;j++){
      const n=v(s*(.19+j*.19),0,-1).normalize(),start=p(.028+j*.029,1.58,.113)
      const end=p(.094+j*.086,.842+.117*j,.367-j*.059)
      g.blade(start,p(.285+.021*j,1.41,.415-j*.064),end,.097,
        [0x124130,0x23583c,0x2a5939,0x3b5531][j],j%2?0xb17b3d:0xc4a25f,n)
    }
    g.blade(p(.014,1.59,.135),p(.183,1.554,.323),p(.33,1.36,.195),.081,0x30462f,gold,back)
    const vine=[p(.022,1.546,.201),p(.142,1.481,.334),p(.211,1.369,.369),
      p(.249,1.286,.379),p(.228,1.169,.392),p(.166,1.018,.397),p(.12,.952,.386)]
    g.stem(vine,[.005,.006,.004,.006,.004,.003,.0002],0xb98947,5,.76)
    for(let i=1;i<6;i++)g.sprig(vine[i],s*(i%2?.061:-.037),-.079,-.019,.018,i%2?moss:gold,back)
    g.flower(vine[2],.031,back)
  }
}

// Continue the wood grain into living shoots, and let two petals cup the
// wand light without moving the point used by the spell simulation.
function wand(g,base,tip){
  const axis=tip.position.clone().normalize(),x=v(1,0,0),z=x.clone().cross(axis)
  function p(l,a,r){return base.clone().addScaledVector(axis,l).addScaledVector(x,r*cos(a)).addScaledVector(z,r*sin(a))}
  for(let j=0;j<2;j++){
    const path=[]
    for(let i=0;i<=25;i++){
      const u=i/25,a=j*PI+u*13,r=.017+.005*cos(u*4)+.033*Math.exp(-((u-.83)**2)/.006)
      path.push(p(.1+.395*u,a,r))
    }
    g.stem(path,.0037,j?honey:gold,5,.62)
    g.blade(path[19],p(.473,j*PI,.072),p(.506,j*PI+.96,.023),.021,j?ivy:moss,gold)
    g.sprig(path[12],j?.046:-.045,.056,.047,.015,bud)
    g.flower(path[j?17:9],.018)
  }
  g.bead(p(.469,0,0),.016,0xd5fb67,1.87)
}

export function regalia({bones,origins,root,tip}){
  const material=new T.MeshStandardMaterial({map:brocade(),vertexColors:true,side:T.DoubleSide,roughness:.47,metalness:.16})
  material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * .35;')
  }
  const surfaces=[]
  function part(name,model,pivot){
    const g=carving()
    model(g)
    const mesh=g.attach(material,bones[name],origins[name],pivot)
    mesh.name='Ivara '+(model.name||name)
    surfaces.push(mesh)
    return mesh
  }
  part('head',g=>{crown(g,-1);crown(g,1)})
  const plaits=[-1,1].map(s=>{
    part('arm'+s,g=>shoulder(g,s))
    return part('head',g=>braids(g,s),v(.087*s,1.82,.065))
  })
  part('body',breast)
  part('hips',belt)
  const cape=part('cloak',mantle,v(0,1.53,-.14))
  part('wrist-1',g=>wand(g,origins['wrist-1'],tip))
  const focus=part('focus',g=>{
    for(let i=0;i<3;i++){
      const a=tau*i/3
      const p=(dy,r,b)=>origins.focus.clone().add(v(r*cos(a+b),dy,r*sin(a+b)))
      g.blade(p(-.067,.015,0),p(-.01,.092,.7),p(.069,.022,1.61),.018,i===2?moss:ivy,gold,
        v(cos(a+.8),0,sin(a+.8)))
    }
  })
  // Head, arms and trunk are reset by the rig before each update. The
  // feet and wrist poses stay with the existing gait and spell controllers.
  let lastYaw=root.rotation.y,sway=0
  function update({t,dt,speed,stride,step,attack,gesture,jumpHeight}){
    const breath=sin(t*1.94),move=cos(stride)*speed,cast=Math.max(gesture,attack)
    const rest=(1-speed)*(1-cast),jump=Math.min(1,jumpHeight*2)
    const yaw=root.rotation.y-lastYaw
    lastYaw=root.rotation.y
    const turn=dt>0?T.MathUtils.clamp(Math.atan2(sin(yaw),cos(yaw))/dt,-4,4):0
    sway=T.MathUtils.damp(sway,turn,6,dt)
    bones.body.rotation.y+=.134*rest-.04*step+.07*cast
    bones.body.rotation.z+=.028*rest+.027*move-.041*cast
    bones.body.rotation.x+=.02*breath*rest+.019*speed-.041*cast
    bones.head.rotation.y-=.18*rest+.06*cast
    bones.head.rotation.z+=.043*rest-.032*move+.045*cast
    bones.head.rotation.x-=.059*rest+.03*cast+.018*breath
    bones['arm-1'].rotation.z-=.093*rest+.047*cast+.035*jump
    bones['fore-1'].rotation.x-=.144*rest+.05*move
    bones.arm1.rotation.x+=.077*rest-.045*step
    bones.arm1.rotation.z+=.08*rest+.057*cast
    bones.fore1.rotation.x-=.29*rest+.076*move+.05*breath
    // She scouts over a raised sprig, with the other hand held low.
    bones['fore-1'].rotation.x-=.45*rest
    bones['wrist-1'].rotation.x+=.67*rest
    bones['arm-1'].rotation.y-=.15*rest
    bones.fore1.rotation.x+=.32*rest
    bones.arm1.rotation.x+=.141*rest
    bones.body.rotation.y+=.14*rest
    bones.head.rotation.y-=.20*rest+.083*rest*sin(1.2*t)
    for(let j=0;j<2;j++){
      const side=j?1:-1
      plaits[j].rotation.set(-.87*bones.head.rotation.x-.024*move-.061*cast,
        -.78*bones.head.rotation.y+.065*step+.033*sway,
        -.8*bones.head.rotation.z+side*(.038+.085*speed+.06*jump)+.027*sin(t*2+j)+.015*sway)
    }
    cape.rotation.set(.015+.026*speed+.047*cast,.018*step+.013*sway,.013*sin(t*2.17)+.018*step)
    focus.scale.setScalar(1+.042*breath+.2*cast)
  }
  function dispose(){
    for(const mesh of surfaces){mesh.removeFromParent();mesh.geometry.dispose()}
    material.map.dispose();material.dispose()
  }
  return {update,dispose}
}
