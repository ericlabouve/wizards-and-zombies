// Orren, the Cinder Sage. All patterns are cut on the 1.91 m bind pose.
import * as T from 'three'

const {sin,cos,abs,PI}=Math,tau=2*PI
const v=(x,y,z)=>new T.Vector3(x,y,z)
const sequence=(steps,fn)=>Array.from({length:steps+1},(_,i)=>fn(i/steps,i))
const gold=0xeca34d,bronze=0x99552c,shine=0xffde8b,coal=0xff6e18
const silver=[0x897267,0xc5af97,0xa38e82,0xecd9bc]

// The lower half of the swatch is gilt vine embroidery over claret silk.
// The upper half is combed silver hair. Both follow the local warp of the mesh.
function swatch(){
  const n=256,data=new Uint8Array(n*n*4),velvet=[.225,.032,.044],gilt=[.76,.35,.09]
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const u=i/n,k=abs(u-.5)*2,t=(j%128)/128,a=t*tau*3
    const p=i+2*sin(7*t+u*5)+sin(19*t+u*33)
    const strand=.56+.19*cos(p*.76)+.16*sin(p*2.17)+.21*cos(p*.29+4*t)+.09*sin(7*t)
    const vine=.75+.115*sin(a)
    const leaf=abs(k-vine+.155*sin(2*a))
    const vein=abs(k-vine)
    const edge=abs(k-.95)
    const glint=Math.max(0,1-32*Math.min(edge,vein,leaf))
    const grain=sin(5314.31*sin(i*13.72+j*14.3))
    const slub=sin(k*72+2*sin(7*a+k*4)+sin(6*t+k*53))
    const silk=.65+.18*cos(i*2+j*1.4)+.15*cos(k*23+.6*sin(a))+.14*slub+.17*grain
    const index=4*(j*n+i)
    for(let c=0;c<3;c++){
      const col=j>=128?strand:silk*velvet[c]+glint*gilt[c]
      data[index+c]=(i<6&&j<6)?255:255*Math.min(1,Math.max(.012,col))
    }
    data[index+3]=255
  }
  const map=new T.DataTexture(data,n,n)
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.needsUpdate=true
  return map
}

function atelier(){
  const xyz=[],colors=[],uv=[],indices=[],tint=new T.Color()
  function row(n,j,closed,fn){
    const start=xyz.length/3
    for(let i=0;i<n;i++){
      const [p,c,value=1,x=0,y=0]=fn(i/(closed?n:n-1),i)
      xyz.push(p.x,p.y,p.z)
      uv.push(x,y)
      tint.setHex(c).multiplyScalar(value)
      colors.push(tint.r,tint.g,tint.b)
      if(j&&(closed||i<n-1)){
        const a=start+i,b=start+(i+1)%n
        indices.push(a-n,b-n,a,b-n,b,a)
      }
    }
  }
  // Parallel transport keeps the grooves continuous through the S curls.
  function cord(points,width,c,n=5,hair=false){
    const x=v(1,0,0),z=v(),axis=v()
    points.forEach((p,j)=>{
      const t=j/(points.length-1),r=width[j]??width
      axis.subVectors(points[Math.min(points.length-1,j+1)],points[Math.max(0,j-1)]).normalize()
      if(abs(x.dot(axis))>.995)x.set(0,1,0)
      x.addScaledVector(axis,-x.dot(axis)).normalize()
      z.crossVectors(axis,x)
      row(n,j,true,u=>{
        const a=tau*u,groove=cos(4*a+.73*j)
        const d=r*(hair?1+.057*groove:1)
        const q=p.clone().addScaledVector(x,d*cos(a)).addScaledVector(z,d*sin(a))
        const shade=hair?(.79+.42*sin(PI*t)+.17*groove):(.93+.35*cos(a+1.2)+.17*sin(j*2+a))
        return [q,c,shade,hair?u:0,hair?.53+.45*t:0]
      })
    })
  }
  function lock(points,width,c,steps=12,facets=7){
    const path=new T.CatmullRomCurve3(points).getPoints(steps)
    const radii=sequence(steps,t=>.0003+width*(.56+.57*sin(PI*t))*(1-t**4))
    cord(path,radii,c,facets,true)
  }
  // Compressed tufts follow the jaw and overlap like scales. Keep each
  // section's broad axis tangent to the face as the lock turns under it.
  function tuft(points,width,depth,tone,seed,steps=9,facets=7){
    const path=new T.CatmullRomCurve3(points).getPoints(steps)
    const axis=v(),across=v(),out=v()
    path.forEach((p,j)=>{
      const t=j/steps,belly=sin(PI*t),bend=sin(seed+5*t)
      const size=.014+Math.pow(belly,.67)*(1.29-.62*t)
      axis.subVectors(path[Math.min(steps,j+1)],path[Math.max(0,j-1)]).normalize()
      out.set((p.x+.005)*7,0,1).normalize()
      across.crossVectors(out,axis).normalize()
      out.crossVectors(axis,across)
      row(facets,j,true,u=>{
        const a=tau*u+.14*bend
        const w=cos(a),d=sin(a)*(.95+.12*sin(3*a+seed+4*t))
        const q=p.clone().addScaledVector(across,width*size*w).addScaledVector(out,depth*size*d)
        // Use a narrow swatch for each tuft, so the fibres follow its full
        // length without repeating identical bands across the cheeks.
        const x=.5+.32*sin(seed)+.052*w+.005*bend
        const shade=(.54+.49*belly+.34*t)*(.95+.08*cos(3*a+seed))
        return [q,tone,shade,x,.55+.41*t]
      })
    })
  }
  function silk(shape,columns,rows,tone=0xffffff){
    for(let j=0;j<=rows;j++)row(columns+1,j,false,u=>{
      const t=j/rows
      return [shape(u,t),tone,.81+.24*sin(PI*t)+.17*sin(21*u+t),u,.022+t*.448]
    })
    for(const side of [0,1])cord(sequence(rows,t=>shape(side,t)),.0028,gold)
    cord(sequence(columns,u=>shape(u,1)),.0035,gold)
  }
  function seal(p,r){
    const at=(x,y,d)=>p.clone().add(v(x*r,y*r,d*r))
    cord([at(0,0,-.5),at(0,0,-.14),p,at(0,0,.21),at(0,0,.29)],
      [.7*r,r,.96*r,.56*r,.001],bronze,14)
    for(const scale of [.52,.95]){
      cord(sequence(14,u=>at(scale*cos(tau*u),scale*sin(tau*u),scale>.8?.04:.24)),.056*r,gold,4)
    }
    for(let i=0;i<10;i++){
      const a=i*tau/10
      cord([at(.4*cos(a),.4*sin(a),.26),at(.74*cos(a+.15),.74*sin(a+.15),.18),
        at(.91*cos(a),.91*sin(a),.08)],[.001,r*.095,.0004],shine,4)
    }
    cord([at(0,0,.23),at(0,0,.41),at(0,0,.54)],[r*.39,r*.29,.001],coal,8)
  }
  function mesh(material,origin,pivot){
    const g=new T.BufferGeometry()
    for(const [key,data,size] of [['position',xyz,3],['color',colors,3],['uv',uv,2]])
      g.setAttribute(key,new T.Float32BufferAttribute(data,size))
    g.setIndex(indices)
    g.translate(-pivot.x,-pivot.y,-pivot.z)
    g.computeVertexNormals()
    g.computeBoundingSphere()
    const mesh=new T.Mesh(g,material)
    mesh.position.subVectors(pivot,origin)
    return mesh
  }
  return {cord,lock,tuft,silk,seal,mesh}
}

// Measured on the bind pose, in millimetres from the centre of the chin
// horizontally and from the floor vertically. Vary both the point of origin
// and the bend so the whiskers come together in waves below the lip.
function beard(tuft,s){
  const ash=0x9b8376,pewter=0xb6a398,silver=0xd4c5b4,ivory=0xeee2cf
  const cheek=[
    [ash,13,9,   [84,1742,49],[83,1714,47],[78,1683,63],[62,1656,86],[50,1650,88]],
    [pewter,14,10,[75,1730,60],[72,1704,64],[61,1682,84],[53,1656,97],[36,1647,98]],
    [ash,13,11,  [63,1719,68],[62,1697,74],[50,1676,94],[39,1653,101],[28,1649,108]],
    [silver,14,10,[51,1711,79],[50,1691,86],[44,1673,99],[28,1648,110],[14,1645,104]],
    [pewter,14,11,[37,1703,91],[35,1689,99],[27,1669,113],[26,1646,115],[10,1638,107]],
    [silver,13,12,[22,1692,104],[24,1678,113],[19,1662,119],[9,1641,119],[-3,1636,112]],
    [ivory,13,9, [8,1687,115],[8,1675,124],[4,1656,121],[7,1640,121],[-2,1632,110]]
  ]
  function brush([tone,width,depth,...path],i,fine=false){
    const seed=2.37*i+.74*s
    const points=path.map(([x,y,z],j)=>{
      const t=j/(path.length-1)
      const wave=sin(5*t+seed)
      const curl=width*.26*t
      return v((s*(x+curl*wave)-5)*.001,
        (y+curl*cos(seed)+s*.75)*.001,(z+curl*sin(seed+3*t))*.001)
    })
    tuft(points,width*.001,depth*.001,tone,seed,fine?6:9,fine?4:7)
  }
  cheek.forEach((lock,i)=>{
    brush(lock,i)
    // Narrow surface wisps cross the gaps between adjacent clumps.
    const [,width,depth,...path]=lock
    const wisp=path.map(([x,y,z],j)=>{
      const t=j/(path.length-1),r=sin(PI*t)
      return [x+width*(.38*cos(6*t+i+s)+.35*r*x/80),
        y+3-5*t+2*sin(i),z+depth*r+2]
    })
    brush([i%3===0?pewter:ivory,2.25,1.55,...wisp],i+31,true)
  })
  // A few shorter turns cross the straight grain on the jaw.
  const turns=[
    [ash,9,7,[81,1778,39],[91,1750,48],[83,1719,54],[76,1697,67],[62,1687,76]],
    [pewter,7,6,[81,1775,48],[85,1748,53],[79,1732,62],[79,1709,66],[69,1684,78]],
    [silver,4,4,[84,1762,52],[83,1743,57],[76,1724,68],[77,1706,69],[67,1691,81]],
    [ash,9,7,[59,1729,70],[54,1710,83],[39,1691,98],[27,1679,114],[20,1664,118]],
    [silver,6,4,[58,1723,78],[52,1703,91],[44,1683,106],[23,1653,118]],
    [pewter,7,5,[70,1730,65],[69,1703,72],[61,1689,86],[54,1684,86]],
    [silver,8,5,[45,1706,84],[48,1685,94],[41,1667,108],[26,1656,108]],
    [ivory,6,4,[30,1699,97],[28,1682,112],[18,1668,125],[19,1654,125]],
    [pewter,7,5,[2,1694,116],[5,1687,121],[7,1675,126],[2,1664,126]]
  ]
  turns.forEach((lock,i)=>brush(lock,10+i))

  // Roots disappear into the philtrum. The longer hairs curl out and
  // down across the corners of the mouth, leaving the lip seam clear.
  const moustache=[
    [ash,8,5,[0,1725,115],[10,1719,119],[22,1713,115],[31,1705,107],[42,1694,98]],
    [pewter,7,5,[3,1729,117],[15,1721,118],[30,1710,110],[42,1703,101],[53,1695,95]],
    [silver,5,4,[2,1726,117],[14,1717,124],[28,1709,116],[40,1699,109],[54,1697,99]],
    [ivory,1.6,1.4,[6,1726,117],[16,1720,124],[28,1711,119],[42,1702,108],[54,1702,97]],
    [silver,2.4,2,[0,1721,117],[10,1716,124],[23,1711,117],[32,1701,113],[36,1694,104]]
  ]
  moustache.forEach((lock,i)=>brush(lock,15+i,i>2))
}

function visage({cord,lock,tuft,seal}){
  // A layered side part sweeps from the widow's peak over the temples.
  for(const s of [-1,1]){
    const p=(x,y,z)=>v(x*s-.005,y,z)
    const side=s>0?1:0
    // The larger sweep rolls across the hairline, while the other turns
    // beneath it. Lock lengths and curl phase vary between the temples.
    for(let j=0;j<5;j++){
      const k=j/4,rise=.012*sin(PI*k)+.008*side
      lock([p(-.019*s,1.823+.035*k,.085-.115*k),
        p(.012-.018*s,1.862+rise,.068-.086*k),p(.063,1.856+rise-.013*j*.18,.049-.093*k),
        p(.091,1.843-.025*k,.028-.116*k),p(.112,1.834-.058*k,-.022-.116*k),
        p(.113+.028*sin(j),1.816-.053*k,-.085-.064*k),
        p(.153,1.799-.068*k,-.09-.029*k)],.023+.003*sin(j),silver[[1,2,3,0,2][j]],22,9)
    }
    // Fine arcs break the solid edge of the swept crest at the circlet.
    for(let j=0;j<5;j++){
      const h=.004*j-.006*side
      lock([p(-.018*s,1.838+h,.097),p(.018,1.862+h,.092),
            p(.062,1.86+h,.076),p(.10,1.836+h,.056),p(.12,1.815+h,.016),
            p(.14,1.811+h,-.027),p(.16,1.807+h,-.07)],.0012+.00044*j,silver[(j+2)%4],20,5)
    }
    for(let i=0;i<3;i++){
      const d=.008*i-.004*side
      lock([p(.068,1.825+d,.054),p(.096,1.8+d,.042),
        p(.113,1.811+d,.004),p(.135,1.819+d,-.041),
        p(.157,1.799+d,-.082),p(.15-.012*i,1.772,-.095),p(.129,1.781,-.077)],
        [.006,.014,.005][i],silver[[3,1,2][i]],11,6)
    }
    lock([p(.067,1.826,.057),p(.089,1.82,.052),p(.108,1.788,.042),
      p(.138,1.801,.014),p(.171,1.802,-.06),p(.155,1.817,-.083)],.002,silver[3],13,4)
    beard(tuft,s)
    const rim=(a,d)=>p(.107*sin(a),1.831-.030*(1-cos(a))+d,.113*cos(a)-.001)
    for(const offset of [-.0075,0,.0075])
      cord(sequence(16,t=>rim(t*1.46,offset)),offset===0?.008:.0027,offset===0?bronze:gold,5)
    cord(sequence(27,t=>rim(t*1.46,.005*sin(t*36)).add(v(0,0,.006))),.002,shine,4)
  }
  seal(v(-.005,1.831,.119),.024)
}

function curls({lock}){
  for(let j=0;j<10;j++){
    const a=1.42+j*.38,phase=sin(2.2*j),end=.028*cos(j*1.33)
    const p=(r,y,d)=>v(r*sin(a+d)-.005,y,r*cos(a+d))
    lock([p(.027,1.856,0),p(.087,1.842,.17),p(.121,1.797,.12),p(.134,1.756,-.09),
      p(.127,1.725,-.06),p(.148,1.697+.014*phase,.093),
      p(.173,1.671+end,.16),p(.145,1.648+end,.24),p(.138,1.671+end,.25)],
      .023+.003*phase,silver[(j+2)%3],25,8)
    lock([p(.084,1.859,.08),p(.134,1.81,.04),p(.164,1.76,-.09),
          p(.152,1.719,-.07),p(.171,1.697+.014*phase,.08),
          p(.199,1.675+end,.16),p(.17,1.636+end,.25),p(.15,1.658+end,.3)],
      .004+.002*phase,silver[j%2?3:1],21,5)
  }
  for(const s of [-1,1]){
    const p=(x,y,z)=>v(s*x,y,z)
    const wisp=[p(.101,1.753,-.018),p(.124,1.72,-.033),p(.167,1.733,-.054),
      p(.185,1.752,-.062),p(.207,1.739,-.092),p(.198,1.717,-.124),p(.175,1.723,-.159)]
    lock(wisp,s>0?.006:.003,silver[1],15,5)
    for(let i=0;i<3;i++){
      const h=.032*i+.009*s
      const line=[p(.086,1.733+h,-.029),p(.131,1.691+h,-.072),p(.159,1.703+h,-.098),
        p(.18,1.693+h,-.127),p(.169,1.67+h,-.128),p(.157,1.677+h,-.128),p(.17,1.682+h,-.122)]
      lock(line,.013,silver[(i+1)%3],12,6)
      lock(line.map((q,j)=>q.clone().add(v(.014*sin(j*2),.012*sin(j*1.4),.026))),.0024,silver[3],15,4)
    }
  }
}

function yoke({silk,cord,seal}){
  // Swagged cowl and embroidered stole gathering into twin sun clasps.
  silk((u,t)=>{
    const a=(u-.5)*tau,f=cos(a),r=.114+.075*t+.021*sin(PI*t)+.012*sin(7*t+2*f)
    return v(sin(a)*r,1.664-.124*t-(.123-.007*t)*f+.019*sin(5*a+3*t),f*(r+.054)+.01)
  },28,7,0xeebbc9)
  for(const s of [-1,1]){
    const p=(x,y,z)=>v(x*s,y,z)
    silk((u,t)=>{
      const x=.112+.084*(u-.5)+.031*sin(PI*t)
      return p(x,1.49-.422*t,.213+.023*sin(PI*t)-.029*t**5-.046*(u-.5))
    },8,9,0xf8d4a5)
    seal(p(.131,1.477,.215),.05)
  }
  for(let j=0;j<2;j++){
    const at=t=>v(.206*(t-.5),1.468-(.054+.054*j)*(1-(2*t-1)**2)-j*.008,.228+.056*sin(t*PI))
    for(let i=0;i<20;i++){
      const t=(i+.5)/20,angle=(i%2)*1.04+.25
      const tangent=at(t+.01).sub(at(t-.01)).normalize()
      const across=v(-tangent.y,tangent.x,0).normalize().multiplyScalar(cos(angle)).add(v(0,0,sin(angle)))
      cord(sequence(6,a=>at(t).addScaledVector(tangent,.0105*cos(a*tau)).addScaledVector(across,.0065*sin(a*tau))),.0024,gold,3)
    }
  }
}

function shoulder({silk},s){
  for(let j=0;j<3;j++){
    silk((u,t)=>{
      const a=u*3.49-.31,curve=sin(PI*.5*t),r=.064+.093*curve+.018*j
      const x=.141+.073*t+r*sin(a)
      const y=1.595-.023*j-.095*t*t-.029*j*t-.041*cos(a)-.027*cos(3*a+.43*j)*t*t
      return v(s*x,y,(r+.058)*cos(a)+.019)
    },16,6,[0xffe9d3,0xe6b3bf,0xc896c8][j])
  }
}

function mantle({silk,cord}){
  // The two long wing tips frame a rising, fire-coloured phoenix in relief.
  const surface=(x,t)=>v(x,1.609-.814*t,-.147-.269*(1-(1-t)**3)+.83*x*x+.012*sin(28*x+4*t))
  silk((u,t)=>{
    const k=u*2-1
    return surface(k*(.155+.19*sin(t*PI*.74)+.059*t),t*(1-.33*k*k+.032*cos(12*k)))
  },30,11,0xc790b1)
  const pin=(x,t)=>surface(x,t).add(v(0,0,-.021))
  for(const s of [-1,1]){
    for(let j=0;j<6;j++){
      const line=sequence(9,t=>pin(s*(.009+t*(.291-.032*j)),.415+.024*j-(.11-.039*j)*t-.076*sin(t*PI)))
      cord(line,sequence(9,t=>.0004+.018*sin(PI*t)**.78),j%2?gold:bronze,6)
    }
    for(let j=0;j<2;j++)
      cord(sequence(10,t=>pin(s*(.095-.038*j)*sin(4*t),.505+.36*t-.095*j)),sequence(10,t=>.001+.014*sin(PI*t)),gold,5)
  }
  cord([pin(0,.553),pin(.007,.456),pin(-.025,.381),pin(0,.313),pin(.041,.316),pin(.064,.336)],
    [.004,.036,.019,.021,.014,.0003],shine,7)
}

// The three little bells of the portrait hang from the left belt ring.
function chimes({cord}){
  const ring=sequence(12,t=>v(-.071+.017*cos(t*tau),1.022+.017*sin(t*tau),.22))
  cord(ring,.0034,gold,4)
  for(let j=0;j<3;j++){
    const x=-.054-.048*j,y=.925-.045*j,z=.23-.009*j
    const p=(dy)=>v(x,y+dy,z)
    cord(sequence(7,t=>v(-.071+(x+.071)*t,1.011+(y-.977)*t,.218+(z-.218)*t+.012*sin(PI*t))),
      [.003,.002,.003,.002,.003,.002,.003,.002],gold,4)
    cord([p(.037),p(.032),p(.02),p(.006),p(0),p(-.005),p(-.0051)],
      [.002,.013,.016,.019,.026,.024,.001],bronze,9)
    cord([p(.006),p(.002),p(-.001)],[.019,.026,.0265],gold,9)
    cord([p(-.004),p(-.011),p(-.017)],[.004,.007,.001],shine,5)
  }
}

function wand({cord},base,tip){
  const axis=tip.position.clone().normalize(),x=v(1,0,0),z=x.clone().cross(axis)
  const p=(l,a=0,r=0)=>base.clone().addScaledVector(axis,l).addScaledVector(x,r*cos(a)).addScaledVector(z,r*sin(a))
  for(let j=0;j<4;j++){
    cord(sequence(13,t=>p(.385+.148*t,t*3+j*PI/2,.006+.032*sin(PI*t))),
      sequence(13,t=>.001+.006*(1-t)),gold,5)
  }
  cord([p(.437),p(.473),p(.495),p(.538)],[.001,.026,.019,.0002],coal,7)
}

// Tiny diamond-shaped flecks break away from the wing tips. Each fades by
// shrinking into its own centre, leaving the ash transparent between sparks.
function embers(body,origin){
  const count=32,geometry=new T.BufferGeometry(),index=[],colors=[]
  const points=new T.BufferAttribute(new Float32Array(count*15),3).setUsage(T.DynamicDrawUsage)
  for(let i=0;i<count;i++){
    const a=i*5
    index.push(a,a+1,a+2,a,a+2,a+3,a,a+3,a+4,a,a+4,a+1)
    colors.push(3,1.15,.21)
    for(let j=0;j<4;j++)colors.push(.39,.04,.001)
  }
  geometry.setAttribute('position',points)
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geometry.setIndex(index)
  geometry.boundingSphere=new T.Sphere(v(0,1.46,-.1),1.04)
  const material=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,transparent:true,
    depthWrite:false,blending:T.AdditiveBlending})
  material.forceSinglePass=true
  const mesh=new T.Mesh(geometry,material)
  mesh.name='Orren cinders'
  mesh.position.copy(origin).negate()
  body.add(mesh)
  function rise(t,charge,speed){
    for(let i=0;i<count;i++){
      const phase=t*(.49+.2*sin(i*4))+.618*i+.087,u=phase-Math.floor(phase),a=i*2.4+u*.91
      const x=(i%2?1:-1)*(.297+.098*sin(a)+u*.086)
      const y=1.235+.167*cos(i*5)+u*(.372+.2*charge)
      const z=-.105+.308*cos(a)-u*(.075+.22*speed)
      const r=(.004+.006*charge)*sin(PI*u)*(1+.31*sin(i*4+t*7)),j=i*5
      points.setXYZ(j,x,y,z)
      points.setXYZ(j+1,x+r*cos(a),y,z+r*sin(a))
      points.setXYZ(j+2,x,y+1.9*r,z)
      points.setXYZ(j+3,x-r*cos(a),y,z-r*sin(a))
      points.setXYZ(j+4,x,y-2.3*r,z)
    }
    points.needsUpdate=true
  }
  rise(0,0,0)
  return {rise,dispose(){mesh.removeFromParent();geometry.dispose();material.dispose()}}
}

export function regalia({bones,origins,root,tip}){
  const heat={value:0}
  const material=new T.MeshStandardMaterial({map:swatch(),side:T.DoubleSide,vertexColors:true,metalness:.08,roughness:.84})
  material.onBeforeCompile=shader=>{
    shader.uniforms.cinderHeat=heat
    shader.fragmentShader='uniform float cinderHeat;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      float hot=smoothstep(.46,.86,diffuseColor.r-diffuseColor.b);
      totalEmissiveRadiance+=diffuseColor.rgb*(.36+hot*cinderHeat);
    `)
  }
  const meshes=[]
  function fit(name,pattern,pivot=origins[name]){
    const g=atelier()
    pattern(g)
    const mesh=g.mesh(material,origins[name],pivot)
    mesh.name='Orren '+(pattern.name||name)
    bones[name].add(mesh)
    meshes.push(mesh)
    return mesh
  }
  fit('head',visage)
  const locks=fit('head',curls,v(0,1.82,0))
  fit('body',yoke)
  const bells=fit('hips',chimes,v(-.071,1.023,.22))
  const cape=fit('cloak',mantle,v(0,1.57,-.155))
  const pads=[-1,1].map(s=>fit('body',g=>shoulder(g,s),origins['arm'+s]))
  fit('wrist-1',g=>wand(g,origins['wrist-1'],tip))
  const sparks=embers(bones.body,origins.body)
  let oldYaw=root.rotation.y,swing=0,trail=0
  function update({t,dt,speed,stride,step,attack,gesture,jumpHeight}){
    const cast=Math.max(gesture,attack),rest=(1-speed)*(1-cast),breath=sin(1.5*t)
    const turn=root.rotation.y-oldYaw,push=cos(stride)*speed,jump=Math.min(1,2*jumpHeight)
    oldYaw=root.rotation.y
    swing=T.MathUtils.damp(swing,dt>0?T.MathUtils.clamp(Math.atan2(sin(turn),cos(turn))/dt,-4,4):0,5,dt)
    trail=T.MathUtils.damp(trail,cast+.6*jump+.4*speed,4,dt)
    // Upright watch, a deliberate rolling stride and a forward weight transfer.
    // The rig resets these joints before each evaluation.
    bones.body.rotation.x+=-.044*rest+.018*breath+.056*speed+.079*cast
    bones.body.rotation.y+=-.103*rest-.064*step+.093*cast
    bones.body.rotation.z+=.043*push-.041*cast
    bones.head.rotation.x+=.008*rest-.036*speed-.052*cast-.014*breath
    bones.head.rotation.y+=.147*rest+.055*step-.087*cast+.033*swing
    bones['arm-1'].rotation.z-=.13*rest+.06*speed+.075*cast
    bones['arm-1'].rotation.x+=.111*rest-.051*push
    bones['fore-1'].rotation.x-=.23*rest+.093*speed
    bones.arm1.rotation.z+=.084*rest+.065*cast
    bones.arm1.rotation.x-=.075*rest+.089*cast
    bones.fore1.rotation.x-=.304*rest+.112*speed+.035*breath
    // Settle the wand beside the hip and draw the ember to his breast.
    const kindle=rest*(.5+.5*sin(1.7*t))
    bones['arm-1'].rotation.x+=.27*rest
    bones['fore-1'].rotation.x+=.16*rest
    bones['wrist-1'].rotation.x-=.14*rest
    bones.arm1.rotation.y-=.48*rest
    bones.fore1.rotation.x-=.31*rest+.145*kindle
    bones.head.rotation.x+=.085*kindle
    bones.body.rotation.y-=.095*rest
    for(let i=0;i<2;i++){
      const arm=bones[i?'arm1':'arm-1'].rotation
      pads[i].rotation.set(.32*arm.x+.073,.18*arm.y,.41*arm.z+(i?1:-1)*trail*.053)
    }
    locks.rotation.set(.12*trail+.027*push+.019*breath,.059*swing+.035*step,.035*step+.026*swing)
    cape.rotation.set(.053*trail+.018*push,.025*swing+.021*step,.012*breath+.022*step)
    bells.rotation.set(-.052-.076*speed-.088*trail,.021*step,.094*push+.023*swing)
    sparks.rise(t,trail,speed)
    heat.value=.19+.053*sin(4*t)+.61*cast+.32*trail
  }
  function dispose(){
    for(const mesh of meshes){mesh.removeFromParent();mesh.geometry.dispose()}
    sparks.dispose()
    material.map.dispose()
    material.dispose()
  }
  return {update,dispose}
}
