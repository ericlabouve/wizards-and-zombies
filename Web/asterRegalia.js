// Aster's vestments, cut in millimetres on his neutral rig. The same
// vertex-painted surfaces can be baked into the native skeletal groups.
import * as T from 'three'

const {sin,cos,PI,abs,max,min}=Math,tau=2*PI
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const sequence=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n,i))
const gold=0xdba86a,brass=0x8d603e,light=0xffe4ac,silver=0xb7a7ad
const ink=0x1e152b,plum=0x50274e,velvet=0x35223c,steel=0x544c64,black=0x221e30
const sides=[-1,1]
const CLOTH=0,METAL=1,STONE=2

// A pack of three surface swatches. G and B carry roughness and metalness,
// alpha carries the light inside a cut amethyst. All fittings share one pass.
function swatches(){
  const n=128,data=new Uint8Array(n*n*3*4)
  for(let j=0;j<3*n;j++)for(let i=0;i<n;i++){
    const k=(j*n+i)*4
    const grain=sin(2345*sin(i*1.24+j*26.59))
    const fibre=cos(i*2-j*3.1)+.57*cos(i*2+j*2.3)
    const p=cos(i*.098)+.7*sin(j*.049)
    const t=j/n
    if(t<1){
      // A low-contrast damask under the metal trim. Alternating strands
      // of the pattern are smoother than the backing wool.
      const a=i*tau*4/n,b=j*tau*6/n
      const strand=sin(a+.66*sin(b))*sin(b+.41*sin(a))
      const knot=max(0,1-6*abs(abs(strand)-.45))
      data[k]=min(255,168+22*grain+17*fibre+7*p+53*knot)
      data[k+1]=203+21*fibre-59*knot
      data[k+2]=8+25*knot
    }else if(t<2){
      data[k]=200+17*grain+20*p
      data[k+1]=85+22*grain+11*p
      data[k+2]=176+33*p
    }else{
      data[k]=231+12*grain+7*p
      data[k+1]=39
      data[k+2]=18
      data[k+3]=241
    }
  }
  const map=new T.DataTexture(data,n,n*3)
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true;map.needsUpdate=true
  return map
}
function finish(map){
  const heat={value:0}
  const material=new T.MeshStandardMaterial({map,vertexColors:true,side:T.DoubleSide})
  material.onBeforeCompile=s=>{
    s.uniforms.asterPulse=heat
    s.fragmentShader='uniform float asterPulse;\n'+s.fragmentShader
      .replace('#include <map_fragment>',`
        vec4 patina=texture2D(map,vMapUv);
        diffuseColor.rgb*=patina.r;
      `)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=patina.g;')
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=patina.b;')
      .replace('#include <emissivemap_fragment>',`
        totalEmissiveRadiance+=diffuseColor.rgb*(.21+.31*patina.b+patina.a*asterPulse);
      `)
  }
  material.customProgramCacheKey=()=> 'aster-metal-and-cloth-1'
  return {material,heat}
}

function foundry(){
  const xyz=[],uv=[],colors=[],index=[],rgb=new T.Color()
  function grid(n,m,shape,color,kind=CLOTH,shade=()=>1){
    const base=xyz.length/3
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      const u=i/n,t=j/m,p=shape(u,t,i,j)
      xyz.push(p.x*.001,p.y*.001,p.z*.001)
      uv.push(.03+.94*u,(kind+.08+.84*t)/3)
      rgb.setHex(typeof color==='function'?color(u,t,i,j):color).multiplyScalar(shade(u,t,i,j))
      colors.push(rgb.r,rgb.g,rgb.b)
      if(i&&j){
        const k=base+j*(n+1)+i
        index.push(k-n-2,k-n-1,k,k-n-2,k,k-1)
      }
    }
  }
  // Parallel transport avoids sudden flips along the necklace and piping.
  function wire(line,r,color=gold,n=5,kind=METAL){
    const axis=v(),x=v(1),y=v()
    grid(n,line.length-1,(u,t,i,j)=>{
      if(!i){
        axis.subVectors(line[min(line.length-1,j+1)],line[max(0,j-1)]).normalize()
        if(abs(axis.dot(x))>.992)x.set(0,1,0)
        x.addScaledVector(axis,-x.dot(axis)).normalize()
        y.crossVectors(axis,x)
      }
      const radius=typeof r==='function'?r(t,j):r
      return line[j].clone().addScaledVector(x,radius*cos(tau*u)).addScaledVector(y,radius*sin(tau*u))
    },color,kind,(u,t)=>.92+.14*sin(4*PI*u)+.08*cos(27*t))
  }
  function edge(n,f,r,color=gold,sides=5){
    wire(sequence(n,f),r,color,sides)
  }
  function jewel(p,size,orientation=1){
    // Deep seat, stepped bezel, radial prongs and faceted amethyst.
    const at=(x,y,z)=>p.clone().add(v(x*size,y*size,z*size*orientation))
    wire([at(0,0,-.42),at(0,0,.01),at(0,0,.19),at(0,0,.21)],(_,j)=>size*[.79,1,.83,.01][j],brass,16)
    for(const radius of [.57,.95])
      edge(14,t=>at(radius*cos(t*tau),radius*sin(t*tau),radius>.8?.1:.27),size*.055,light,4)
    for(let j=0;j<8;j++){
      const a=j*tau/8
      wire([at(.4*cos(a),.4*sin(a),.22),at(.76*cos(a+.12),.76*sin(a+.12),.32),
        at(1.23*cos(a),1.23*sin(a),.04)],t=>size*(.024+.115*sin(PI*t)),gold,5)
    }
    const facets=[0x8c399c,0x471066,0x652c9c,0xad79d4,0x963ac9,0x8138ba,0x5925a3,0x8f6aee]
    for(let k=0;k<8;k++){
      grid(1,2,(u,t,i,j)=>{
        const a=tau*(k+u)/8+.14*t,r=[.57,.45,.01][j]
        return at(r*cos(a),r*sin(a),[.21,.46,.59][j])
      },facets[k],STONE,(u,t)=>.33+t)
    }
  }
  function bake(pivot){
    const g=new T.BufferGeometry()
    for(const [key,array,size] of [['position',xyz,3],['color',colors,3],['uv',uv,2]])
      g.setAttribute(key,new T.Float32BufferAttribute(array,size))
    g.setIndex(index);g.translate(-pivot.x,-pivot.y,-pivot.z)
    g.computeVertexNormals();g.computeBoundingSphere()
    return g
  }
  return {grid,edge,wire,jewel,bake}
}

function vestment({grid,edge,jewel,wire}){
  // Fluted stand collar. Flared rear tips keep their silhouette as Aster turns.
  function collar(u,t,depth=0){
    const a=(u-.5)*(5.83-1.07*t)+PI
    const fluting=sin(13*a+2*t)*2*(1-t)
    const side=max(0,-cos(a))
    const r=131+33*t*t+fluting+depth
    return v(sin(a)*r,1450+69*side+t*(189+61*side+71*abs(sin(a))**5),cos(a)*(r+5)-42*t)
  }
  grid(42,6,(u,t)=>collar(u,t),plum,CLOTH,(u,t)=>.64+.24*t+.19*cos(66*u+3*t))
  grid(42,6,(u,t)=>collar(u,t,9),black)
  edge(42,u=>collar(u,1,4),7,gold,8)
  for(const u of [0,1])edge(8,t=>collar(u,t,5),7,gold)
  for(let i=1;i<16;i++){
    const u=i/16
    edge(5,t=>collar(u,t*.98,10),t=>1.2+4.1*sin(PI*t),steel,4)
  }
  // Folded collar and shoulder capelet bridge the neck and cuirass.
  const mantle=(u,t)=>{
    const a=tau*u,shoulder=sin(a)**2,z=cos(a)
    const flare=T.MathUtils.smoothstep(t,.015,.47)
    const x=(123+157*flare-42*t*t+4*sin(t*PI*4+a))*sin(a)
    const y=1665-192*t+25*sin(PI*t)*shoulder-38*max(z,0)**3*(.4+t)+6*sin(3*a+5*t)
    const fold=sin(5*a+18*t+2*sin(a))
    return v(x,y,(121+48*flare+18*t+6*fold+max(-z,0)*50*t)*z)
  }
  grid(40,14,mantle,0x3d2842,CLOTH,(u,t)=>.77+.32*sin(18*t+tau*u*5+2*sin(tau*u)))
  for(const t of [0,.85,1])edge(40,u=>mantle(u,t),t===1?5:3.2,t===0?gold:steel,4)
  for(const s of sides){
    const clasp=t=>mantle(s*(.034+.057*t),.41+.39*t).add(v(0,0,8))
    edge(10,clasp,t=>2+4*sin(PI*t),gold)
    edge(9,t=>mantle(s*(.031+.036*t),.48+.36*t).add(v(0,0,6)),1.8,silver,4)
  }
  // Many overlapping folds dip into the V of the jacket.
  for(let k=0;k<4;k++){
    const cowl=(u,t)=>{
      const q=2*u-1,x=q*(172-8*k)
      return v(x,1457-82*k-90*t+123*q*q,204-9*k-54*q*q+13*sin(PI*t)+6*cos(27*q+2*k+t))
    }
    grid(16,5,cowl,k%2?ink:velvet,CLOTH,(u,t)=>.45+.73*sin(PI*t))
    edge(16,u=>cowl(u,1),4,steel,4)
  }
  for(const s of sides){
    const stole=(u,t)=>{
      const x=119+38*sin(PI*t)+(u-.5)*(102-13*t)
      return v(s*x,1514-421*t+48*u,213-46*t-51*u+15*sin(u*PI)+6*sin(u*11+5*t))
    }
    grid(10,10,stole,plum,CLOTH,(u,t)=>.94+.22*sin(u*12+4*t))
    for(const u of [0,.15,.86,1])edge(12,t=>stole(u,t),u%1?2:4,u%1?gold:silver,4)
    for(let k=0;k<5;k++){
      for(const sign of sides){
        edge(6,t=>stole(.5+sign*.29*sin(PI*t),.05+.18*k+t*.173).add(v(0,0,3)),2.1,gold,4)
      }
      edge(5,t=>stole(.5,.082+.18*k+t*.104).add(v(0,0,4)),t=>1+6*sin(PI*t),silver,5)
    }
  }
  // Each link has an individual alternating twist in the catenary.
  for(const [dip,n,dy] of [[42,17,0],[143,25,17]]){
    const path=t=>v(260*(t-.5),1494-dy-4*dip*t*(1-t),213+25*sin(PI*t))
    for(let i=0;i<n;i++){
      const t=(i+.5)/n
      const e=path(t+.01).sub(path(t-.01)),r=e.length()*36/n
      e.normalize()
      const side=v(e.y,-e.x,0).normalize().applyAxisAngle(e,i%2?.44:-.94)
      edge(7,u=>path(t).addScaledVector(e,r*cos(tau*u)).addScaledVector(side,5.2*sin(tau*u)),2.6,i%3?silver:gold,3)
    }
  }
  for(const s of sides)jewel(v(128*s,1490,213),37)
  jewel(v(0,1334,233),39)
  for(const s of sides){
    wire([v(2*s,1288,242),v(23*s,1305,241),v(48*s,1320,237),v(62*s,1363,229)],
      (_,j)=>[1,6,3.5,1][j],light,5)
  }
  wire([v(0,1296,235),v(0,1281,236),v(0,1245,228)],(_,j)=>[4,10,.7][j],gold,6)
}

function shoulder({grid,edge},s){
  // Articulated overlapping, scalloped plates. Borders carry their own relief.
  for(let k=0;k<3;k++){
    const plate=(u,t,lift=0)=>{
      const a=u*3.82-.34,r=103+24*k+51*t
      const wing=sin(a)
      return v(s*(153+33*t+(r+lift)*wing),
        1632-63*k+7*wing-92*t*t+11*sin(t*PI)+lift*(.79-t)+23*t*t*cos(a*5),
        (r+36+lift)*cos(a))
    }
    grid(24,5,(u,t)=>plate(u,t),k===0?0x79697a:k===1?0x635369:0x4b3f58,METAL,
      (u,t)=>.76+.52*sin(PI*t)+.23*cos((u-.5)*19))
    for(const t of [0,1])edge(24,u=>plate(u,t,1),t===1?5:3.5,t?gold:silver,4)
    for(const u of [0,1])edge(5,t=>plate(u,t,3),5,brass,4)
    for(let j=0;j<7;j++){
      const u=(j+.5)/7
      edge(6,t=>plate(u+.066*cos(PI*t),.89-.48*sin(PI*t),4),t=>1+2.6*sin(PI*t),silver,3)
      if(!k)edge(5,t=>plate(u,.82-.65*t,5),t=>2+6*sin(PI*t),gold,4)
    }
  }
}
function bracer({grid,edge},s){
  const cuff=(u,t)=>{
    const a=u*tau,r=51+14*t+3*cos(5*a)
    return v((s<0?-407:394)-s*54*t+r*sin(a),1023+131*t+t*19*sin(a)*s,r*cos(a))
  }
  grid(14,6,cuff,steel,METAL,(u,t)=>.85+.27*sin(8*PI*t))
  for(const t of [0,.09,.85,1])edge(14,u=>cuff(u,t),4,t%1?silver:brass,4)
  for(let k=0;k<2;k++)edge(20,u=>cuff(u,.45+.16*sin(6*PI*u+k*PI)),2.6,gold,3)
}

function cinch({grid,edge,jewel}){
  const belt=(u,t)=>{
    const a=(u-.5)*2.3
    return v(359*sin(a),1023-15*cos(a)+89*t,181*cos(a)+7*sin(PI*t))
  }
  grid(32,7,belt,0x372330,CLOTH,(u,t)=>.47+.64*sin(PI*t))
  for(const t of [.04,.15,.85,.96])edge(30,u=>belt(u,t),t<.1||t>.9?4:1.7,t<.1||t>.9?brass:silver)
  for(let k=0;k<2;k++)edge(38,t=>belt(t,.5+.33*cos(10*PI*t+k*PI)).add(v(0,0,7)),2,brass)
  jewel(v(0,1052,207),48)
}
function skirts({grid,edge}){
  for(const s of sides){
    const drape=(u,t)=>{
      const a=.12+.8*u+.26*t
      const d=12*cos(25*a+4*t)+5*cos(49*a+6*t)
      const x=(376+75*t+d)*sin(a)
      return v(s*x,1020-t*(555+136*sin(u*PI)-60*u),18+(203+54*t+d)*cos(a)+8*sin(PI*u))
    }
    grid(26,11,drape,velvet,CLOTH,(u,t)=>.79+.27*cos(19*u+8*t)+.15*cos(37*u))
    for(const u of [0,.08,1])edge(11,t=>drape(u,t),u%1?2:4,u%1?gold:steel,4)
    for(const t of [.96,1])edge(26,u=>drape(u,t),t===1?4:2,t===1?silver:brass,4)
    for(let i=0;i<9;i++){
      edge(6,t=>drape(.09+(i+t)*.092,.926-.09*sin(PI*t)).add(v(0,0,4)),2.8,gold,4)
    }
  }
}
function mantle({grid,edge}){
  const cape=(u,t)=>{
    const q=2*u-1,fold=cos(q*19+t*1.7)
    return v(q*(190+273*sin(t*1.56)**.65),1540-1196*t+140*t*q*q+30*t*fold,
      -193-144*sin(t*1.57)+52*q*q-14*fold)
  }
  grid(40,14,cape,velvet,CLOTH,(u,t)=>.73+.27*cos((2*u-1)*19+t*1.7)+.12*sin(7*t+9*u))
  for(const u of [0,.046,.954,1])edge(14,t=>cape(u,t),4,u%1?gold:steel,4)
  for(const t of [.96,1])edge(40,u=>cape(u,t),4,t===1?silver:brass,4)
  // The open pinwheel motif worked into his cloak in tarnished metal.
  for(let i=0;i<4;i++){
    edge(20,t=>{
      const a=t*2.12+i*PI/2
      return cape(.5+(.057+.16*t)*cos(a),.37+(.031+.086*t)*sin(a)).add(v(0,0,-13))
    },t=>2+10*sin(PI*t),i%2?gold:silver,6)
  }
}
// Aster and his two shadows use the same bind pose. Only their joint
// transforms, colour and light pulse are private to each instance.
const wardrobes=new WeakMap()
export function regalia({bones,origins,root}){
  let suit=wardrobes.get(origins)
  if(!suit){
    suit={references:0,geometry:[],map:swatches()}
    wardrobes.set(origins,suit)
  }
  suit.references++
  const {material,heat}=finish(suit.map),parts=[]
  const skin=root.children.find(c=>c.isSkinnedMesh)
  function fit(name,label,fn,pivot=origins[name]){
    const index=parts.length
    if(!suit.geometry[index]){
      const g=foundry()
      fn(g)
      suit.geometry[index]=g.bake(pivot)
    }
    const mesh=new T.Mesh(suit.geometry[index],material)
    mesh.name='Aster '+label
    mesh.position.subVectors(pivot,origins[name])
    bones[name].add(mesh)
    parts.push(mesh)
    return mesh
  }
  fit('body','cowl and reliquary',vestment)
  const pads=sides.map(s=>fit('body','pauldron',g=>shoulder(g,s),origins['arm'+s]))
  for(const s of sides)fit('fore'+s,'vambrace',g=>bracer(g,s))
  fit('hips','cinch',cinch)
  const drapes=fit('hips','split tunic',skirts,v(0,1.03,.09))
  const cape=fit('cloak','spiral mantle',mantle,v(0,1.51,-.20))
  let last=root.rotation.y,sway=0
  function ride(on){
    drapes.visible=!on
    cape.scale.y=on?.68:1
  }
  function update({t,dt,speed,step,gesture,attack}){
    const power=max(attack,gesture),d=root.rotation.y-last
    last=root.rotation.y
    sway=T.MathUtils.damp(sway,dt?T.MathUtils.clamp(Math.atan2(sin(d),cos(d))/dt,-4,4):0,4.3,dt)
    cape.rotation.set(.025*speed+.016*sin(2.5*t)+.037*power,.038*sway+.012*step,.016*step)
    drapes.rotation.set(-.08*speed-.012*sin(t*1.74),-.033*step,.018*sway)
    for(let i=0;i<2;i++){
      const arm=bones['arm'+sides[i]].rotation
      pads[i].rotation.set(.26*arm.x+.056,.15*arm.y,.26*arm.z)
    }
    material.color.copy(skin.material.color)
    heat.value=.75+.16*sin(t*3.24)+.91*power
  }
  function dispose(){
    for(const p of parts)p.removeFromParent()
    material.dispose()
    if(--suit.references===0){
      for(const g of suit.geometry)g.dispose()
      suit.map.dispose()
      wardrobes.delete(origins)
    }
  }
  return {update,ride,dispose}
}
