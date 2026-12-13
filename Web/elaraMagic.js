import * as T from 'three'

// Elara's eight-pointed compass rose, cut sapphires, sea spray and polar ice.
// All resources belong to the cast. Instanced parts share one scratch transform.
const {sin,cos,PI,sqrt,max,min}=Math, tau=PI*2
const v=(x,y,z)=>new T.Vector3(x,y,z)
const sat=x=>max(0,min(1,x)),ease=x=>1-(1-sat(x))**3
const seed=i=>T.MathUtils.euclideanModulo(sin(i*71.15+39.54)*25212,1)
const frost=0xc9faff,sea=0x38c6ff,brass=0xffd686
function group(parent,x=0,y=0,z=0){
  const g=new T.Group()
  g.position.set(x,y,z)
  parent.add(g)
  return g
}
function paint(color,opacity=1,glow=false){
  const m=new T.MeshBasicMaterial({color,transparent:true,opacity,side:T.DoubleSide,
    blending:glow?T.AdditiveBlending:T.NormalBlending,depthWrite:false,toneMapped:false})
  m.forceSinglePass=true
  return m
}
function mesh(parent,geo,mat,order=0){
  const obj=new T.Mesh(geo,mat)
  obj.renderOrder=order
  parent.add(obj)
  return obj
}
function batch(parent,geo,mat,n,order=0){
  const obj=new T.InstancedMesh(geo,mat,n)
  obj.instanceMatrix.setUsage(T.DynamicDrawUsage)
  obj.frustumCulled=false
  obj.renderOrder=order
  parent.add(obj)
  const tmp=new T.Object3D()
  return (i,x,y,z,w,h=w,d=w,rx=0,ry=0,rz=0)=>{
    tmp.position.set(x,y,z)
    tmp.scale.set(w,h,d)
    tmp.rotation.set(rx,ry,rz,'YXZ')
    tmp.updateMatrix()
    obj.setMatrixAt(i,tmp.matrix)
    if(i===n-1)obj.instanceMatrix.needsUpdate=true
  }
}

// Banded, faceted crystals with a narrow white ridge facing the light.
// Paint the facets once, independent of the number of instances.
function cut(star=false){
  const p=[],c=[],n=star?16:6
  const tip=[0,star?0:1,star?.31:0],base=[0,star?0:-.27,star?-.31:0]
  function edge(i){
    const a=i*tau/n,r=star?(i%2?.27:i%4?.73:1):1
    return star?[cos(a)*r,sin(a)*r,0]:[cos(a),0,sin(a)]
  }
  for(let i=0;i<n;i++){
    p.push(...tip,...edge(i),...edge(i+1),...base,...edge(i+1),...edge(i))
    const l=i%2?.38:1
    for(let k=0;k<2;k++){
      c.push(.84,1.65,1.85,.06*l,.58*l,1.16*l,.15*l,.85*l,1.66*l)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('color',new T.Float32BufferAttribute(c,3))
  return g
}
function ice(opacity=.95){
  const m=paint(0xffffff,opacity)
  m.vertexColors=true
  return m
}
function glow(parent,color,size,alpha=.7){
  const m=paint(color,alpha,true)
  m.onBeforeCompile=s=>{
    s.vertexShader='varying vec2 uvGlow;\n'+s.vertexShader.replace('#include <project_vertex>',`
      uvGlow=uv;
      vec4 mvPosition=modelViewMatrix[3];
      mvPosition.xy+=position.xy*length(modelMatrix[0].xyz);
      gl_Position=projectionMatrix*mvPosition;
    `)
    s.fragmentShader='varying vec2 uvGlow;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      vec2 q=uvGlow*2.-1.;
      diffuseColor.a*=pow(max(0.,1.-length(q)),2.5);`)
  }
  const o=mesh(parent,new T.PlaneGeometry(),m,5)
  o.scale.setScalar(size)
  return o
}
function ring(parent,r,w,color,alpha=1){
  const o=mesh(parent,new T.TorusGeometry(r,w,5,80),paint(color,alpha,true),2)
  o.rotation.x=PI/2
  return o
}
function tube(parent,points,w,color,alpha){
  return mesh(parent,new T.TubeGeometry(new T.CatmullRomCurve3(points),points.length*2,w,5,false),
    paint(color,alpha,true),2)
}
const noise=`
  float hash(vec2 p){
    vec3 f=fract(p.xyx*vec3(.1031,.103,.0973));
    f+=dot(f,f.yzx+33.33);
    return fract((f.x+f.y)*f.z);
  }
  float noise2(vec2 p){
    vec2 a=floor(p), b=fract(p);
    b=b*b*(3.-2.*b);
    return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),
      mix(hash(a+vec2(0,1)),hash(a+1.),b.x),b.y);
  }
  float swell(vec2 p){
    return noise2(p)*.6+noise2(p*2.13)*.28+noise2(p*4.21)*.12;
  }
`
// Keep stock mesh opacity and fog so the cast manager controls the fade.
function surface(clock,alpha,fragment,vertex='',additive=false){
  const m=paint(0xffffff,alpha,additive)
  m.customProgramCacheKey=()=>fragment+vertex
  m.onBeforeCompile=s=>{
    s.uniforms.age=clock
    const shared='varying vec2 st;uniform float age;\n'
    s.vertexShader=shared+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nst=uv;\n'+vertex)
    s.fragmentShader=shared+noise+s.fragmentShader.replace('#include <color_fragment>',fragment)
  }
  return m
}
function polar(segments=128,rows=24){
  const g=new T.PlaneGeometry(1,1,segments,rows)
  const {position,uv}=g.attributes
  for(let i=0;i<position.count;i++){
    const a=uv.getX(i)*tau,r=uv.getY(i)
    position.setXYZ(i,cos(a)*r,0,sin(a)*r)
  }
  return g
}
function ground(parent,center){
  return group(parent,center.x,.055,center.z)
}
function halo(root,{first},clock){
  const shield=group(root,0,1.05,0)
  const sphere=mesh(shield,new T.SphereGeometry(1.24,40,24),surface(clock,first?.14:.52,`
    vec2 polarUV=vec2(st.x*10.,st.y*5.);
    float seam=abs(fract(polarUV.x+.5)-.5);
    float ripple=swell(polarUV*vec2(1.,2.)+vec2(age*.33,-age*.56));
    float edge=abs(cos(st.y*3.14159));
    float vein=1.-smoothstep(.005,.045,abs(ripple-.48));
    diffuseColor.rgb=mix(vec3(.01,.15,.54),vec3(.15,.72,1.3),ripple)+vein*.28;
    diffuseColor.a*=.08+pow(edge,3.)*.7+vein*.25+.4*(1.-smoothstep(.0,.012,seam));
  `))
  sphere.scale.y=1.05
  const orbit=group(shield)
  const equator=ring(orbit,1.26,.014,sea,.76)
  const meridian=ring(orbit,1.27,.008,brass,.76)
  equator.rotation.x+=.34
  meridian.rotation.x-=.52
  if(first){
    equator.material.opacity=.16;meridian.material.opacity=.13
    orbit.position.y=-.34
  }
  const plates=batch(orbit,cut(),ice(first?.32:.85),24)
  const stars=batch(orbit,cut(true),ice(first?.4:1),8,2)
  const dial=ring(shield,.55,.024,frost)
  dial.position.y=1.16
  const drops=batch(shield,cut(),ice(),46)
  return t=>{
    shield.scale.setScalar(.01+.99*ease(t*2.9))
    orbit.rotation.y=t*1.14
    sphere.rotation.y=-t*.38
    dial.position.y=1.19+.07*sin(t*3)
    for(let i=0;i<24;i++){
      const a=tau*i/24,h=i%3?.32:.57
      plates(i,1.13*sin(a),-.44+.14*sin(4*a+t*3),1.13*cos(a),.115,h,.076,.22,a)
      if(i%3===0)stars(i/3,1.29*sin(a),.36+.16*sin(t*3+a*3),1.29*cos(a),first?.097:.21,first?.119:.27,.18,-.22,a)
    }
    for(let i=0;i<46;i++){
      const a=i*2.4-t*1.55,f=(i/46+t*.44)%1,r=1.25*sin(PI*f),w=.027*sin(PI*f)
      drops(i,r*cos(a),-1.21*cos(PI*f),r*sin(a),w,w*3,w,0,a,.37)
    }
  }
}


function floe(parent,clock,radius){
  const field=mesh(parent,polar(),surface(clock,.78,`
    float a=6.283185*st.x,r=st.y;
    vec2 p=r*vec2(cos(a),sin(a));
    float s=swell(p*7.+age*.07);
    float crack=1.-smoothstep(.005,.025,abs(s-.48));
    float spoke=abs(fract(st.x*8.+.5)-.5)*.7854;
    vec2 b=r*vec2(cos(spoke),sin(spoke));
    float branch=min(b.y,abs(fract((b.x-b.y)*5.+.5)-.5)*.2+max(b.y-.127,0.));
    float line=1.-smoothstep(.001,.009,branch);
    diffuseColor.rgb=mix(vec3(.015,.13,.31),vec3(.16,.6,.91),s)+crack*.42+line*vec3(.38,.86,1.);
    diffuseColor.a*=(.56+.36*line+.3*crack)*(1.-smoothstep(.85,1.,r+s*.06));
  `))
  field.scale.setScalar(radius)
  return field
}
function coldOrbit(root,{target,targets,radius},clock){
  const patch=ground(root,target)
  floe(patch,clock,radius)
  const points=[target,...targets.filter(p=>p.distanceToSquared(target)>.09)].slice(0,20)
  const spears=batch(root,cut(),ice(.91),points.length*9,1)
  const frostMist=batch(root,new T.IcosahedronGeometry(1,1),paint(0x449cff,.12,true),points.length)
  const edge=batch(patch,cut(),ice(.89),48)
  const waves=ring(patch,radius*.9,.025,sea)
  const orbit=batch(patch,cut(true),ice(),8)
  const snow=batch(patch,cut(),ice(.84),94)
  return (t,p)=>{
    patch.scale.setScalar(.001+ease(t*2.1))
    waves.position.y=.07+.025*sin(t*5)
    for(let j=0;j<points.length;j++){
      const center=points[j]
      const delay=.07*center.distanceTo(target)
      const mist=ease((t-delay)*3)*(.99+.08*sin(3*t+j))
      frostMist(j,center.x,.49,center.z,mist*.72,mist,mist*.72)
      for(let i=0;i<9;i++){
        const a=tau*i/9+j,h=ease((t-delay-.035*(i%3))*4)*(1.16+.48*cos(4*i+j))
        spears(j*9+i,center.x+.34*sin(a),.13,center.z+.34*cos(a),h*.21,h,h*.16,.17+.12*sin(i),a)
      }
    }
    for(let i=0;i<48;i++){
      const a=tau*i/48,r=radius*(.88+.035*sin(i*7)),h=(.17+.33*seed(i))*ease(t*4-.55)
      edge(i,r*cos(a),0,r*sin(a),h*.31,h,h*.31,.27,PI/2-a)
      if(i%6===0){
        const u=t*1.8+a
        orbit(i/6,r*.8*cos(u),.57+.32*sin(u*3+t),r*.8*sin(u),.15,.2,.15,0,t*.8)
      }
    }
    for(let i=0;i<94;i++){
      const a=i*2.4+t*.32,r=radius*sqrt(i/94),f=(i*.19+p*1.58)%1,w=.037*sin(f*PI)
      snow(i,r*cos(a),2.23*f,r*sin(a),w,w*2,w,a,t)
    }
  }
}
function constellation(root,{origin,target,targets,first}){
  const points=[origin,target,...targets.filter(p=>p.distanceToSquared(target)>.09).slice(0,3)]
  const links=[]
  for(let j=1;j<points.length;j++){
    const a=points[j-1],b=points[j]
    if(a.distanceToSquared(b)<.001)continue
    const path=[]
    for(let k=0;k<=14;k++){
      const p=v().lerpVectors(a,b,k/14)
      if(k>0&&k<14){
        p.y+=sin(k*PI/14)*(.32+seed(k)*.19)
        p.x+=.16*sin(k*4.13)
        p.z+=.12*cos(k*3.6)
      }
      path.push(p)
    }
    const width=first&&j===1?.64:1
    const core=tube(root,path,.026*width,frost,.96),shell=tube(root,path,.084*width,sea,.31)
    const node=group(root,b.x,b.y,b.z)
    const jewel=mesh(node,cut(true),ice(),3)
    glow(node,sea,2.5)
    const crown=ring(node,.42,.012,brass)
    crown.rotation.x=.46
    links.push({core,shell,node,jewel})
  }
  const chips=batch(root,cut(),ice(),max(1,links.length*30))
  return t=>{
    for(let j=0;j<links.length;j++){
      const {core,shell,node,jewel}=links[j]
      const local=t-j*.126,f=sat(local/.112)
      const k=6*Math.ceil(f*core.geometry.index.count/6)
      core.geometry.setDrawRange(0,k);shell.geometry.setDrawRange(0,k)
      node.scale.setScalar(ease((local-.064)*11)*(1-.62*sat((local-.22)*2.4)))
      jewel.rotation.y=sin(local*8)*.54
      jewel.rotation.z=local*3
      core.scale.y=shell.scale.y=1+.027*sin(t*45+j)
      const release=sat((local-.094)*1.91)
      for(let i=0;i<30;i++){
        const a=i*2.4,d=release*(.25+seed(i)),w=.048*sin(release*PI)
        chips(j*30+i,node.position.x+d*cos(a),node.position.y+d*(sin(i)-release+.37),
          node.position.z+d*sin(a),w,w*3,w,i,t*6)
      }
    }
  }
}
function polarNight(root,{target,radius},clock){
  const storm=ground(root,target)
  const sky=mesh(storm,polar(),surface(clock,.84,`
    float a=st.x*6.283185-age*.38;
    float cloud=swell(vec2(cos(a),sin(a))*st.y*4.+age*.32);
    diffuseColor.rgb=mix(vec3(.012,.016,.093),vec3(.17,.32,.82),cloud);
    diffuseColor.a*=1.-smoothstep(.62,1.,st.y+.23*cloud);
  `))
  sky.position.y=4.7
  sky.scale.setScalar(radius*1.24)
  const curtain=mesh(storm,new T.CylinderGeometry(radius*.93,radius*.86,1.9,72,1,true),
    surface(clock,.86,`
      float x=st.x*6.283185+age*.33;
      float beam=noise2(vec2(cos(x),sin(x))*63.);
      float height=st.y-.26-.12*sin(4.*x)-.08*sin(9.*x);
      diffuseColor.rgb=mix(vec3(.015,1.,1.17),vec3(.3,.09,1.),smoothstep(.0,.46,height));
      diffuseColor.a*=smoothstep(-.035,.018,height)*(1.-smoothstep(.02,.54,height))*(.28+.65*beam);
    `,'',true))
  curtain.position.y=4.25
  const hail=batch(storm,cut(),ice(),84)
  const trail=batch(storm,cut(),paint(sea,.43,true),84)
  const spray=batch(storm,cut(),ice(),252)
  const splashes=batch(storm,new T.TorusGeometry(1,.054,4,14),paint(sea,.64,true),84)
  const rim=ring(storm,radius,.027,sea,.68)
  return t=>{
    storm.scale.setScalar(.001+ease(t*3))
    rim.position.y=.05
    for(let i=0;i<84;i++){
      const a=i*2.4,d=sqrt((i+.5)/84)*radius,f=(t*(1.12+.29*seed(i))+seed(i+430))%1
      const x=cos(a)*d,z=sin(a)*d,y=4.8*(1-f*1.52),h=.3+.35*seed(i+76)
      const w=y>0?min(1,f*10)*sat((-target.z-z-.9)*.83):0
      hail(i,x-y*.13,y,z,w*.095,w*h,w*.082,PI,0,.13)
      trail(i,x-y*.13,y,z,w*.045,w*h*2.7,w*.045,0,0,.13)
      const q=sat((f-.65)/.35),size=.32*sin(q*PI)
      splashes(i,x,.032,z,size,size,size,PI/2)
      for(let j=0;j<3;j++){
        const b=a+j*2.08,s=.048*sin(q*PI)
        spray(i*3+j,x+.52*q*sin(b),.46*sin(q*PI),z+.52*q*cos(b),s,s*3,s,q*5,b)
      }
    }
  }
}
function skyfall(root,{target,radius},clock){
  const patch=ground(root,target)
  const marker=ring(patch,radius*.83,.038,sea,.87)
  const warning=ring(patch,radius*.86,.021,brass,.96)
  const impact=group(patch)
  floe(impact,clock,radius)
  const blast=ring(impact,radius,.059,0x74ddff,.75)
  const flares=batch(impact,cut(),ice(),64)
  const rain=batch(impact,cut(),ice(),120)
  const star=group(patch)
  const jewel=mesh(star,cut(true),ice(),3)
  jewel.scale.set(1.42,1.85,1.54)
  mesh(star,new T.IcosahedronGeometry(.55),paint(frost,.92,true),4)
  const tail=batch(star,cut(),ice(.61),18)
  glow(star,sea,6,1.25)
  const flash=glow(impact,frost,10,1.66)
  return t=>{
    const f=sat(t/.65),a=max(0,t-.65),q=ease(a*2.5)
    star.position.set((1-f)*1.83,.49+6.2*(1-f*f),-2*(1-f))
    star.scale.setScalar(1-sat(a*5))
    marker.position.y=.09
    marker.scale.setScalar(.07+.93*ease(f*2))
    warning.scale.setScalar(1-f)
    jewel.rotation.z=t*3
    for(let i=0;i<18;i++){
      const b=i*2.4+t*4,d=.15+i*.03
      tail(i,d*cos(b),.3,d*sin(b),.14,2.3+seed(i)*4,.14,-.19,b,.07)
    }
    impact.scale.setScalar(q)
    blast.position.y=.19+.55*sin(q*PI)
    flash.scale.setScalar(13*(1-sat(a*1.66)))
    for(let i=0;i<64;i++){
      const b=i*2.4,h=.46+seed(i)*2.5,d=radius*(.14+.55*i/64)
      flares(i,d*sin(b),.03,d*cos(b),h*.19,h*(1-.39*sat(a)),h*.15,.42+d*.15,b)
    }
    for(let i=0;i<120;i++){
      const b=i*2.4,g=sat(a*(.67+.61*seed(i))),d=(.5+g)*radius*seed(i+21),w=.13*sin(g*PI)
      rain(i,d*sin(b),(1.05+2*seed(i+8))*sin(PI*g),d*cos(b),w,w*2.93,w,g*8,b)
    }
  }
}


function lightyear(root,{origin,target,book,first}){
  const lane=group(root,origin.x,origin.y,origin.z)
  const dir=v().subVectors(target,origin)
  const length=max(.2,dir.length()+(book&&dir.length()<7?4:0))
  if(dir.lengthSq()<.001)dir.z=-1
  lane.quaternion.setFromUnitVectors(v(0,0,-1),dir.normalize())
  const jet=group(lane)
  for(const [w,c,k] of [[.072,frost,1],[.17,sea,.64],[.33,0x2195ff,.23]]){
    const beam=mesh(jet,new T.CylinderGeometry(w*.5,w,length,10,1,true),paint(c,k,true))
    beam.rotation.x=-PI/2;beam.position.z=-length/2
  }
  const wakes=group(jet)
  for(let j=0;j<3;j++){
    const path=[]
    for(let i=0;i<=64;i++){
      const a=j*tau/3+i*length*.037,r=.18+.25*sin(i*PI/64)
      path.push(v(cos(a)*r,sin(a)*r,-length*i/64))
    }
    tube(wakes,path,.026,sea,.83)
  }
  const tip=group(lane)
  const crown=mesh(tip,cut(true),ice())
  const arc=ring(tip,.78,.02,brass)
  arc.rotation.x=0
  glow(tip,sea,3.4,1.2)
  const spray=batch(lane,cut(),ice(),150)
  return (t,p)=>{
    const reach=ease(p*1.92)
    const thickness=(1-p*p)*(first?.71:1)
    jet.scale.set(thickness,thickness,reach)
    tip.position.z=-reach*length
    crown.rotation.z=t*6
    tip.scale.setScalar(1-.66*p)
    wakes.rotation.z=t*13
    for(let i=0;i<150;i++){
      const a=i*2.4,g=sat((reach-i/150)*1.9),w=.076*sin(g*PI),d=g*(.53+seed(i))
      spray(i,d*cos(a),d*sin(a),-length*i/150,w,w*4,w,1.07+g,-a)
    }
  }
}
function redshift(root,{first}){
  // Two fans of overlapping ice feathers sweep back on each downstroke.
  const wings=[]
  for(const side of [-1,1]){
    const wing=group(root,.21*side,1.19,.23)
    wing.scale.x=side
    const quills=batch(wing,cut(),ice(.89),24)
    const edge=[]
    for(let i=0;i<12;i++){
      const k=i/11,a=.88-k*1.76,x=.88-k*.58,y=.37-k*.55,h=1.05-.39*k
      quills(i,x,y,.08+k*.26,.118,h,.098,.42+k*.22,0,a-PI/2)
      quills(i+12,.55*x,.51*y,.18+k*.26,.094,h*.66,.118,.36,0,a-PI/2)
      edge.push(v(x,y,.02+k*.26))
    }
    edge.unshift(v(0,0,0),v(.43,.34,-.03))
    tube(wing,edge,.035,brass,.94)
    const jewel=mesh(wing,cut(true),ice())
    jewel.scale.setScalar(.27);jewel.position.set(.76,.28,.26)
    wings.push(wing)
  }
  const path=group(root,0,.46,0)
  const lines=batch(first?root:path,cut(),paint(sea,first?.49:.72,true),104)
  const feathers=batch(path,cut(),ice(),62)
  const stars=batch(path,cut(true),ice(.84),14)
  for(let j=0;j<3;j++){
    const points=[]
    for(let i=0;i<30;i++){
      const a=tau*j/3+i*.113
      points.push(v(sin(a)*1.05,i*.025-.32,cos(a)*1.05))
    }
    tube(path,points,j?.022:.012,j?sea:brass,.71)
  }
  return t=>{
    const f=ease(t*2.7),beat=sin(t*5.6)
    for(let j=0;j<2;j++){
      const side=j?1:-1,wing=wings[j]
      wing.scale.set(side*f,f,f)
      wing.rotation.set(-.12,side*(-.46+.32*beat),side*(.11+.21*cos(t*5.6)))
    }
    path.rotation.y=-t*4.62
    path.scale.setScalar(f)
    for(let i=0;i<104;i++){
      const a=i*2.4,g=(t*1.77+i*.17)%1,d=1.21+.52*seed(i),w=.022*sin(g*PI)
      if(first){
        const side=i%2?1:-1
        lines(i,side*d,.18+2.54*seed(i+6),-3.95+g*3.8,w*1.15,w*25,w*1.15,1.57,0)
      }else lines(i,d*cos(a),.31+g*1.16,d*sin(a),w,w*19,w,1.27,-a)
    }
    for(let i=0;i<62;i++){
      const a=i*2.4+t*4.62,g=(t*1.47+i*.19)%1,d=.86+.63*seed(i),w=.043*sin(g*PI)
      feathers(i,d*sin(a),-.24+1.6*seed(i+25),d*cos(a)+g*2.6,w,w*3.2,w,1.41,t*4.62)
      if(i<14){
        const u=.105*sin(g*PI)
        stars(i,1.15*cos(i*2.4),g*1.6-.4,1.15*sin(i*2.4),u,u,u,0,-i*2.4,t*4)
      }
    }
  }
}


function whirlpool(root,{target,radius},clock){
  const seaBed=ground(root,target)
  const basin=mesh(seaBed,polar(144,38),surface(clock,.97,`
    // Edge samples on thin, multisampled triangles can extrapolate the UV.
    float r=clamp(st.y,0.,1.);
    float a=st.x*6.283185-age*1.72+4.1*log(r+.065);
    vec2 dir=vec2(cos(a),sin(a));
    vec2 p=dir*(2.7+4.*r)+vec2(r*8.+age*2.7,0.);
    float drift=swell(p);
    float swellLine=sin(5.*a+drift*5.);
    float whitecap=smoothstep(.58,.78,swell(p*2.+vec2(age,0.))+.19*swellLine);
    float ridges=smoothstep(.65,1.,swellLine);
    vec3 sea=mix(vec3(.003,.028,.118),vec3(.014,.48,.78),drift*drift+.31*ridges);
    sea+=vec3(.29,.73,1.)*(whitecap+.2*ridges);
    sea+=vec3(.023,.39,.52)*(1.-smoothstep(.0,.1,abs(r-.16)));
    diffuseColor.rgb=mix(vec3(.001,.003,.021),sea,smoothstep(.11,.27,r));
    diffuseColor.a*=1.-smoothstep(.83,1.,r+.075*drift);
  `,`
    // Edge samples on thin, multisampled triangles can extrapolate the UV.
    float r=clamp(st.y,0.,1.);
    float a=st.x*6.283185-age*1.72+4.1*log(r+.065);
    transformed.y+=smoothstep(.1,.25,r)*(1.-smoothstep(.69,1.,r))*
      (.172+.074*sin(5.*a)+.046*sin(a*11.-age*4.)+.025*cos(a*24.));
  `))
  basin.scale.set(radius,1,radius)
  // Five curving breakers curl over and spill inwards. Each ribbon's UVs
  // advance along the crest so the flow continues even near the central eye.
  const surf=group(seaBed)
  const foam=surface(clock,.9,`
    float f=swell(vec2(st.x*25.+age*5.,st.y*3.5-age*2.));
    float whitecap=smoothstep(.55,.78,.66*f+st.y*.59);
    diffuseColor.rgb=mix(vec3(.008,.22,.56),vec3(.31,.91,1.51),whitecap)+vec3(.04,.22,.27)*st.y;
    diffuseColor.a*=smoothstep(.0,.19,st.y)*(1.-smoothstep(.5,1.,st.y-.45*f));
  `)
  for(let j=0;j<5;j++){
    const geo=new T.PlaneGeometry(1,1,80,6),{position,uv}=geo.attributes
    for(let i=0;i<position.count;i++){
      const u=uv.getX(i),k=uv.getY(i),r=.118+.76*u
      const a=j*tau/5-4.1*Math.log(r+.065)+.22*k
      const d=radius*(r-.052*k*k),amp=sin(u*PI)**.62
      const h=amp*(.57+.28*sin(u*24+j)+.14*sin(u*53+j*7))*(1-cos(k*2.6))*.7
      position.setXYZ(i,d*cos(a),.07+h,d*sin(a))
    }
    mesh(surf,geo,foam,1)
  }
  const bubbles=batch(seaBed,new T.IcosahedronGeometry(1),paint(0xabeeff,.82,true),274,2)
  const foamLines=batch(seaBed,cut(),paint(frost,.61,true),168,2)
  const stars=batch(seaBed,cut(true),ice(),20,2)
  const pulse=ring(seaBed,1,.014,sea,.82)
  return (t,p)=>{
    seaBed.scale.setScalar(.001+ease(t*2.7)*(1-.9*sat((p-.91)*11.2)))
    surf.rotation.y=-1.72*t
    const beat=(t*2)%1
    pulse.position.y=.31
    pulse.scale.setScalar(radius*(.14+.48*(1-beat)**2))
    for(let i=0;i<274;i++){
      const u=(i*.197+t*.85)%1,r=.93-.82*u
      const a=i*2.4+1.72*t-4.1*Math.log(r+.065),d=r*radius
      const h=sin(u*PI)*(.27+seed(i)*(.3+.72*sin(5*a-8*t)))
      const w=(.012+.061*seed(i+9))*sin(u*PI)
      bubbles(i,cos(a)*d,.15+max(.0,h),sin(a)*d,w,w*1.35,w,.28,a)
      if(i<168)foamLines(i,cos(a)*d,.29+.15*sin(i*4+t),sin(a)*d,w*.65,w*8,w*.68,1.61,-a-.21)
      if(i<20)stars(i,cos(a)*d,1.73*sin(u*PI),sin(a)*d,w*3,w*3,w*3,0,t*3,i+t)
    }
  }
}


// Sweep elliptical sections along an arbitrary spine. Crystalline planes
// shade from deep cobalt beneath the jaw to pale ice along the crown.
function carving(parent){
  const pos=[],rgb=[]
  function ridge(path,color=0x58b8f7,n=9){
    const tint=new T.Color(color),points=path.map(p=>v(...p))
    let previous
    for(let i=0;i<path.length;i++){
      const dir=v().subVectors(points[min(i+1,path.length-1)],points[max(0,i-1)]).normalize()
      const side=v(1,0,0).cross(dir).normalize(),across=v().crossVectors(dir,side)
      const section=[]
      for(let j=0;j<n;j++){
        const a=tau*j/n
        const u=cos(a)*path[i][3],w=sin(a)*(path[i][4]??path[i][3])
        section.push(points[i].clone().addScaledVector(across,u).addScaledVector(side,w))
      }
      if(previous)for(let j=0;j<n;j++){
        const k=(j+1)%n,a=previous[j],b=section[j],c=section[k],d=previous[k]
        const light=.36+.34*sin(tau*(j+.5)/n)+.52*seed(i*n+j)
        const shine=i===path.length-1?.68:0
        for(const point of [a,b,c,c,d,a]){
          pos.push(point.x,point.y,point.z)
          const l=point===b||point===c?light+shine:light*.7
          rgb.push(tint.r*l*l,tint.g*l,tint.b*(.08+l))
        }
      }
      previous=section
    }
  }
  function finish(){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    const mat=ice(.98)
    mat.depthWrite=true
    mesh(parent,geo,mat,1)
  }
  return {ridge,finish}
}
function wyrm(head){
  const skull=carving(head),jaw=group(head,0,-.12,-.12),chin=carving(jaw)
  skull.ridge([[0,-.51,.89,.015],[0,-.29,.6,.39,.36],[0,.01,.28,.61,.58],
    [0,.12,-.18,.64,.54],[0,.11,-.57,.47,.41],[0,.026,-.89,.35,.247],
    [0,.069,-1.31,.39,.26],[0,.044,-1.49,.28,.16],[0,.05,-1.56,.01]],0x4caaf9,12)
  chin.ridge([[0,.02,.22,.05],[0,-.06,0,.48,.25],[0,-.115,-.43,.36,.19],
    [0,-.09,-.93,.29,.12],[0,-.08,-1.27,.33,.14],[0,-.094,-1.37,.01]],0x428dd9)
  skull.ridge([[0,.54,-.38,.17],[0,.86,-.13,.11],[0,1.16,.25,0]],0xb4eeff)
  skull.ridge([[0,.19,-1.14,.13],[0,.37,-1.26,.092],[0,.58,-1.41,0]],frost)
  for(const s of [-1,1]){
    // Back-swept horns, armoured cheek fans and a ridged brow.
    skull.ridge([[s*.31,.34,-.21,.236],[s*.53,.68,.12,.183],[s*.59,.77,.62,.133],
      [s*.62,.86,.95,.095],[s*.81,1.23,1.32,0]],0xadeaff)
    for(let i=0;i<5;i++){
      const y=.43-i*.194
      skull.ridge([[s*.41,y*.73,-.27,.24],[s*.62,y,.126,.132],
        [s*(.86-i*.035),y*1.72,.79-i*.06,0]],i%2?0x70cbff:0x388fed,6)
    }
    skull.ridge([[s*.37,.27,-.77,.112],[s*.53,.41,-.46,.165],
      [s*.62,.48,-.24,.12],[s*.82,.68,.08,0]],0x97ebff)
    skull.ridge([[s*.45,-.11,-.57,.17],[s*.67,.07,-.21,.13],[s*.83,.16,.22,0]],sea)
    for(let j=0;j<7;j++){
      const z=-1.37+j*.137,x=s*(.28+.015*j),h=j===1||j===5?.31:.13
      skull.ridge([[x,-.074,z,.075],[x,-.16,z,.073],[x,-.136-h,z+.07,0]],0xffffff,6)
      chin.ridge([[x*.88,-.05,z+.18,.066],[x*.88,.11,z+.133,0]],frost,6)
    }
    const eye=group(head,s*.49,.212,-.546)
    eye.rotation.y=-s*.49;eye.rotation.x=.21;eye.rotation.z=-s*.26
    for(const [x,w,h,c] of [[0,.088,.123,0x041435],[.044,.063,.069,0xadffff],[.098,.021,.062,0x1059a4]]){
      const lens=mesh(eye,new T.SphereGeometry(1,12,8),paint(c),2)
      lens.scale.set(w,h,h*1.95);lens.position.x=x*s
    }
    const iris=glow(eye,sea,.63,1.2)
    iris.position.x=.117*s
    tube(head,[v(s*.31,.139,-1.39),v(s*.5,.069,-1.17),v(s*.62,-.18,-.6),
      v(s*.87,-.3,-.14),v(s*1.08,-.21,.47)],.016,0x93f7ff,.88)
    const nose=mesh(head,new T.SphereGeometry(1,9,6),paint(0x082342),2)
    nose.scale.set(.062,.051,.111);nose.position.set(s*.307,.18,-1.395)
    nose.rotation.y=-s*.53
    const mark=mesh(head,cut(true),ice(),2)
    mark.rotation.y=s*PI/2;mark.scale.setScalar(.196);mark.position.set(s*.723,.089,-.045)
  }
  skull.finish();chin.finish()
  return jaw
}
function daybreak(root,{target,radius,first},clock){
  const head=group(root)
  const jaw=wyrm(head)
  const throat=glow(head,sea,2.1,1.3)
  throat.position.set(0,-.31,-1.26)
  const end=target.clone()
  const close=sat((-end.z-1.5)/3.5)
  const breath=group(root),axis=v(0,0,-1),direction=v()
  const plasma=surface(clock,.84,`
    float f=st.y,a=st.x*6.283185;
    vec2 p=vec2(cos(a),sin(a))*(1.4+f*3.);
    float noise=swell(vec2(p.x+sin(f*7.-age*7.),p.y+f*7.-age*10.));
    float flames=noise+.29*(1.-f);
    diffuseColor.rgb=mix(vec3(.003,.056,1.06),vec3(.03,.78,1.88),smoothstep(.32,.59,flames));
    diffuseColor.rgb+=vec3(1.25,1.43,1.6)*smoothstep(.6,.94,flames);
    diffuseColor.a*=smoothstep(.26,.55,flames)*(1.-smoothstep(.68,1.32,f+.48-noise));
  `,`
    float a=st.x*6.283185,f=st.y;
    float roar=.15+f*(1.13+.26*sin(5.*a+f*7.-age*6.)+.18*cos(a*8.+age*11.-f*15.));
    transformed=vec3(roar*cos(a),roar*sin(a)+.14*sin(age*10.-f*9.),-f);
  `)
  const column=mesh(breath,new T.PlaneGeometry(1,1,38,32),plasma,3)
  column.frustumCulled=false
  const tongues=batch(breath,cut(),paint(0x39bfff,.59,true),110,4)
  const field=ground(root,target)
  floe(field,clock,radius)
  const sparks=batch(field,cut(),ice(),136,3)
  const pulse=ring(field,1,.012,sea,.68)
  const impact=glow(field,sea,radius*1.17)
  impact.position.y=.73
  return (t,p)=>{
    const grow=ease(t*3.84),exhale=ease((t-.24)*4)*(1-sat((p-.8)*5))
    const beat=(t*2+.4)%1
    head.position.set(first?-1.03:-1.43,(first?1.72:2.16)+.6*(grow-1)+.095*cos(t*4.6),first?-1.82-1.29*close:-1.55*close)
    const aim=direction.subVectors(end,head.position)
    head.rotation.set(.12+Math.atan2(aim.y,Math.hypot(aim.x,aim.z))+.08*sin(t*6),
      -Math.atan2(aim.x,-aim.z)+.19*sin(t*4.4),.034*cos(t*4.4),'YXZ')
    const size=grow*(first?.43+.13*close:.96)*(1-.67*sat((p-.88)*8.33))
    head.scale.setScalar(size)
    jaw.rotation.x=-.055-exhale*(.39+.086*sin(t*12.56))
    throat.scale.setScalar(exhale*(1.89+.38*sin(t*12.56)))
    breath.position.set(0,-.39,-1.39).applyQuaternion(head.quaternion).multiplyScalar(size).add(head.position)
    const reach=direction.subVectors(end,breath.position)
    const range=reach.length()
    breath.quaternion.setFromUnitVectors(axis,reach.normalize())
    breath.scale.set(exhale,exhale,exhale*(range+1.32))
    for(let i=0;i<110;i++){
      const a=i*2.4,f=(t*1.93+seed(i))%1,d=f*(.55+seed(i+4)),w=.063*sin(f*PI)
      tongues(i,d*cos(a),d*sin(a),-f,w,w*.94,w,1.42)
    }
    field.scale.setScalar(ease((t-.34)*2.6))
    pulse.position.y=.13
    pulse.scale.setScalar(radius*ease(beat))
    impact.scale.setScalar(radius*(1.25-beat))
    for(let i=0;i<136;i++){
      const a=i*2.4,f=(t*1.18+seed(i))%1,d=radius*f*sqrt(i/136),w=.069*sin(f*PI)
      sparks(i,d*sin(a),sin(f*PI)*(.48+seed(i+3)*1.67),d*cos(a),w,w*3.6,w,f*PI,a)
    }
  }
}
const spells=[null,halo,coldOrbit,constellation,polarNight,skyfall,lightyear,redshift,whirlpool,daybreak]
export function elaraMagic(root,slot,ctx){
  const clock={value:0},animate=spells[slot](root,ctx,clock)
  return (t,p)=>{
    clock.value=t
    animate(t,p)
  }
}
