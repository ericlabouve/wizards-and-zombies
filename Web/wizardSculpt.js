import {CatmullRomCurve3,Color,Vector3,MathUtils} from 'three'

import {sculptBrows} from './wizardBrows.js'
import {facialRelief} from './faceContours.js'
const {lerp,smoothstep}=MathUtils,TWO_PI=2*Math.PI
const forms=[
  {eyes:[247,82.6,270.5,82.1],nose:[258.3,94.2],mouth:[258.2,104.1],chin:[258.2,115.6],width:22.3,ear:0xdd997c,hair:[0x67535c,0xb59483,0xdfc4af],noseDepth:.021},
  {eyes:[243,51.4,266.3,51.6],nose:[255.2,63.7],mouth:[254.5,75.5],chin:[254.6,88.1],width:23.5,ear:0xbb7e65,hair:[0x55504f,0x897f79,0xa99b90],noseDepth:.029},
  {eyes:[244,73.4,267.3,73.1],nose:[254.3,84.8],mouth:[253.7,94.5],chin:[254.0,107.0],width:23.8,ear:0x9f6244,hair:[0x302724,0x514035,0x3d302a],noseDepth:.020},
  {eyes:[245,54,268.2,53.7],nose:[256.9,66.3],mouth:[256.0,76.3],chin:[255.5,87.1],width:22.8,ear:0xd59891,hair:[0x514858,0x807089,0xa18b9d],noseDepth:.020},
  {eyes:[244.2,45.6,266.5,45.5],nose:[255.7,59.2],mouth:[255.5,69.5],chin:[255.1,83.8],width:22.1,ear:0x956556,hair:[0x675c5b,0x958780,0xbca899],noseDepth:.022}
]
const vec=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const finishColor=new Color(),white=new Color(0xffffff)

// The sculpt and its small fittings are part of the same skinned surface.
// UVs on the facial planes preserve each face's colour, age and freckles.
// Ear cartilage, locks, beard curls and trim use their own colored vertices.
export function sculptWizardHead(id,{basePoint,skullRing,vertex,faceVertex,faceCells,position,uv,triangles}){
  const f=forms[id],cy=f.chin[1],eyes=f.eyes,cx=(eyes[0]+eyes[2])*.5,ey=(eyes[1]+eyes[3])*.5
  const landmark=basePoint(cx,ey),pixelScale=basePoint(cx+1,ey).x-landmark.x
  let fittedPoint=basePoint
  function surface(x,y,z=0){
    const p=fittedPoint(x,y);p.z+=depthAt(x/512,1-y/1280,p.z)+z;return p
  }
  // Refine the existing front of the skull and stitch every new edge to its
  // neighbours. Cheeks, mouth and chin share the head's topology, with no
  // overlapping facial shell. Propagate each split into its adjacent cell.
  const divisions=8,edgeKeys=new Set(),edges=new Map(),corners=new Map()
  const pFor=k=>vec(position[k*3],position[k*3+1],position[k*3+2])
  const coords=k=>[uv[k*2],uv[k*2+1]]
  const keyFor=(a,b)=>a<b?a+'/'+b:b+'/'+a
  const detail=faceCells.map(cell=>{
    const centre=cell.reduce((sum,k)=>{sum[0]+=uv[k*2]*128;sum[1]+=(1-uv[k*2+1])*320;return sum},[0,0])
    return Math.abs(centre[0]-cx)<f.width+6 && centre[1]>ey-16 && centre[1]<cy+7
  })
  for(let j=0;j<faceCells.length;j++)if(detail[j]){
    const cell=faceCells[j]
    for(let e=0;e<4;e++)edgeKeys.add(keyFor(cell[e],cell[(e+1)%4]))
  }
  function depthAt(u,v,raw){
    const x=u*512,y=(1-v)*1280
    if(Math.abs(x-cx)>f.width+8||y<ey-24||y>cy+9)return 0
    const pad=(1-smoothstep(Math.abs(x-cx),f.width-3,f.width+8))*
      smoothstep(y,ey-24,ey-13)*(1-smoothstep(y,cy+1,cy+9))
    const rounded=(basePoint(x,y-3.5).z+2*basePoint(x,y).z+basePoint(x,y+3.5).z)*.25
    return pad*(facialRelief(id,x-cx,y-ey)+rounded-raw)
  }
  function sampleFace(a,b,c,d,s,t){
    const low=pFor(a).lerp(pFor(b),s),high=pFor(d).lerp(pFor(c),s)
    const point=low.lerp(high,t)
    const u=lerp(lerp(uv[a*2],uv[b*2],s),lerp(uv[d*2],uv[c*2],s),t)
    const v=lerp(lerp(uv[a*2+1],uv[b*2+1],s),lerp(uv[d*2+1],uv[c*2+1],s),t)
    point.z+=depthAt(u,v,point.z)
    return faceVertex(point,u,v)
  }
  function edge(a,b,n){
    if(n===0)return a
    if(n===divisions)return b
    const k=keyFor(a,b)+'/'+(a<b?n:divisions-n)
    if(!edges.has(k))edges.set(k,sampleFace(a,b,b,a,n/divisions,0))
    return edges.get(k)
  }
  for(let j=0;j<faceCells.length;j++){
    const cell=faceCells[j],[a,b,c,d]=cell
    for(const k of cell)if(!corners.has(k)){const [u,v]=coords(k);corners.set(k,depthAt(u,v,position[k*3+2]))}
    if(detail[j]){
      const grid=[]
      for(let y=0;y<=divisions;y++)for(let x=0;x<=divisions;x++){
        grid.push(y===0?edge(a,b,x):y===divisions?edge(d,c,x):x===0?edge(a,d,y):x===divisions?edge(b,c,y):
          sampleFace(a,b,c,d,x/divisions,y/divisions))
      }
      for(let y=0;y<divisions;y++)for(let x=0;x<divisions;x++){
        const n=y*(divisions+1)+x
        triangles.push(grid[n],grid[n+1],grid[n+divisions+2],grid[n],grid[n+divisions+2],grid[n+divisions+1])
      }
    }else{
      const border=[]
      for(let e=0;e<4;e++){
        const k=cell[e],next=cell[(e+1)%4];border.push(k)
        if(edgeKeys.has(keyFor(k,next)))for(let s=1;s<divisions;s++)border.push(edge(k,next,s))
      }
      if(border.length===4)triangles.push(a,b,c,a,c,d)
      else{
        const center=sampleFace(a,b,c,d,.5,.5)
        for(let n=0;n<border.length;n++)triangles.push(center,border[n],border[(n+1)%border.length])
      }
    }
  }
  // Project the small fitted pieces onto the same tessellated skull. The
  // scan's grazing-angle UV correction moves the temples by several mm.
  const bands=new Map(),rawZ=new Map()
  for(const cell of faceCells){
    const baseV=uv[cell[0]*2+1]
    if(!bands.has(baseV))bands.set(baseV,[])
    bands.get(baseV).push(cell)
    for(const k of cell)rawZ.set(k,position[k*3+2])
  }
  fittedPoint=(x,y)=>{
    const u=x/512,v=1-y/1280
    for(const [low,row] of bands){
      const high=uv[row[0][3]*2+1]
      if(v<low||v>high)continue
      const t=(v-low)/(high-low)
      for(const [a,b,c,d] of row){
        const lo=lerp(uv[a*2],uv[d*2],t),hi=lerp(uv[b*2],uv[c*2],t)
        if(u<lo||u>hi)continue
        const s=(u-lo)/(hi-lo)
        const interp=axis=>lerp(lerp(position[a*3+axis],position[b*3+axis],s),lerp(position[d*3+axis],position[c*3+axis],s),t)
        return vec(interp(0),interp(1),lerp(lerp(rawZ.get(a),rawZ.get(b),s),lerp(rawZ.get(d),rawZ.get(c),s),t))
      }
    }
    return basePoint(x,y)
  }
  for(const [k,depth] of corners)position[k*3+2]+=depth

  function solidVertex(p,color,shade=1){
    finishColor.setHex(color).multiplyScalar(shade)
    return vertex(p,.006,.998,finishColor,0,'head')
  }
  // Closed tapered sweeps, with an elliptical cross-section and a stable
  // section basis. Useful for both hair locks and the folded rim of an ear.
  function sweep(points,widths,depths,color,sides=7){
    const rings=[]
    for(let j=0;j<points.length;j++){
      const tangent=points[Math.min(j+1,points.length-1)].clone().sub(points[Math.max(j-1,0)]).normalize()
      const axis=vec(0,0,1)
      if(Math.abs(axis.dot(tangent))>.92)axis.set(0,1,0)
      const w=axis.cross(tangent).normalize(),d=tangent.clone().cross(w)
      const row=[]
      for(let i=0;i<sides;i++){
        const a=TWO_PI*i/sides
        const p=points[j].clone().addScaledVector(w,widths[j]*Math.cos(a)).addScaledVector(d,depths[j]*Math.sin(a))
        row.push(solidVertex(p,color,.93+.07*Math.cos(2*a)))
      }
      rings.push(row)
    }
    for(let j=0;j<rings.length-1;j++)for(let i=0;i<sides;i++){
      const k=(i+1)%sides;triangles.push(rings[j][i],rings[j][k],rings[j+1][i],rings[j][k],rings[j+1][k],rings[j+1][i])
    }
    const a=solidVertex(points[0],color),b=solidVertex(points.at(-1),color)
    for(let i=0;i<sides;i++){const k=(i+1)%sides;triangles.push(a,rings[0][k],rings[0][i],b,rings.at(-1)[i],rings.at(-1)[k])}
  }
  // A pointed ear is a folded bowl, with thickness on the reverse and a
  // shallow hollow in front. A separate fork rises from the inner concha.
  for(const side of [-1,1]){
    const reveal=[.7,.82,.72,.67,.46][id]
    const root=id===4?surface(cx+side*26.8,ey+10.25,-.0013):surface(cx+side*(f.width+.85),ey+5.6,id===1?-.001:.0015)
    const u=vec(.94*side,0,-.31),v=vec(0,1,0),n=vec(.48*side,0,.88)
    const outline=[[.0,-.018],[.003,-.023],[.009,-.025],[.015,-.023],[.021,-.017],[.029,-.005],[.038,.008],[.052,.025],[.058,.032],[.057,.034],[.052,.033],[.041,.029],[.030,.024],[.019,.020],[.010,.019],[.003,.017],[-.002,.013],[-.005,.005],[-.005,-.007]]
    function earPoint(x,y,z){
      if(id===4)return root.clone().addScaledVector(u,reveal*x+.00465*(1-Math.cos(x*92)))
        .addScaledVector(v,1.01*y).addScaledVector(n,1.28*z+Math.max(0,-y)*.24)
      return root.clone().addScaledVector(u,reveal*x).addScaledVector(v,reveal*y).addScaledVector(n,z)
    }
    const earCenter=[.018,.002],layers=[[.12,-.001,.70],[.35,-.0005,.78],[.59,.0005,.91],[.78,.0026,.99],[.90,.0032,1.04],[1,.002,.87],[.92,-.003,.75],[.55,-.006,.79],[.11,-.006,.65]]
    const rings=layers.map(([r,z,shade])=>outline.map(([x,y])=>{
      const point=earPoint(lerp(earCenter[0],x,r),lerp(earCenter[1],y,r),z)
      if(id!==4)return solidVertex(point,f.ear,shade)
      const ridge=r>.77&&z>0
      const flush=1+.085*Math.cos(116*x+81*y)
      return solidVertex(point,ridge?0x9e6a59:r<.47?0x623938:f.ear,shade*flush)
    }))
    function earTri(a,b,c){if(side<0)triangles.push(a,c,b);else triangles.push(a,b,c)}
    for(let j=0;j<rings.length-1;j++)for(let i=0;i<outline.length;i++){
      const k=(i+1)%outline.length;earTri(rings[j][i],rings[j+1][i],rings[j+1][k]);earTri(rings[j][i],rings[j+1][k],rings[j][k])
    }
    const core=solidVertex(earPoint(...earCenter,-.002),f.ear,.61),reverse=solidVertex(earPoint(...earCenter,-.006),f.ear,.66)
    for(let i=0;i<outline.length;i++){const k=(i+1)%outline.length;earTri(core,rings[0][i],rings[0][k]);earTri(reverse,rings.at(-1)[k],rings.at(-1)[i])}
    if(id===4){
      const fold=[[.011,-.012,.0008],[.021,-.007,.0042],[.024,-.002,.006],[.021,.007,.004],[.013,.012,.003]]
      const radii=[.0003,.0016,.0022,.0016,.00024]
      sweep(fold.map(q=>earPoint(...q)),radii,radii,0x99645b,6)
    }
    const antihelix=[[.010,-.010,.001],[.017,.001,.004],[.022,.009,.005],[.033,.018,.003],[.046,.028,.002]]
    sweep(antihelix.map(q=>earPoint(...q)),[.0006,.0018,.0020,.0016,.0004],[.0005,.0014,.0017,.0013,.0003],f.ear,6)
  }

  sculptBrows({id,eyes,surface,sweep})

  // Model the clear almond-shaped cornea in its sculpted orbit. Its
  // perimeter seats below the lid; the crown projects about two millimetres.
  for(let e=0;e<2;e++){
    const ex=eyes[2*e],eY=eyes[2*e+1],loops=[],segments=20
    for(const [r,d] of [[.16,.0026],[.45,.0023],[.73,.0016],[1,-.0001],[.98,-.0023]]){
      const ring=[]
      for(let i=0;i<segments;i++){
        const a=TWO_PI*i/segments,c=Math.cos(a),s=Math.sin(a)
        const px=ex+r*5.4*c,py=eY-r*(s>=0?1.9:1.65)*s*(.67+.33*Math.abs(s))
        ring.push(vertex(surface(px,py,d),px/512,1-py/1280,white,0,'head'))
      }
      loops.push(ring)
    }
    const top=vertex(surface(ex,eY,.00265),ex/512,1-eY/1280,white,0,'head')
    const back=vertex(surface(ex,eY,-.0024),ex/512,1-eY/1280,white,0,'head')
    for(let i=0;i<segments;i++){
      const k=(i+1)%segments
      triangles.push(top,loops[0][i],loops[0][k],back,loops.at(-1)[k],loops.at(-1)[i])
      for(let j=0;j<loops.length-1;j++)triangles.push(loops[j][i],loops[j+1][i],loops[j+1][k],loops[j][i],loops[j+1][k],loops[j][k])
    }
  }
  function photo(p,dark=1){
    const px=cx+(p.x-landmark.x)/pixelScale,py=ey-(p.y-landmark.y)/pixelScale
    finishColor.setRGB(dark,dark,dark)
    return vertex(p,px/512,1-py/1280,finishColor,0,'head')
  }
  function linked(a,b,reverse=false){
    for(let j=0;j<a.length-1;j++){
      if(reverse)triangles.push(a[j],b[j],a[j+1],a[j+1],b[j],b[j+1])
      else triangles.push(a[j],a[j+1],b[j],a[j+1],b[j+1],b[j])
    }
  }
  if(id===0 || id===1 || id===4){
    // The back and sides have their own swept locks. Extending the front
    // portrait around the temple would print a second ear in profile.
    const rows=[],lining=[],columns=44,bands=10
    for(let j=0;j<=bands;j++){
      const v=j/bands,r=[],inner=[]
      for(let i=0;i<=columns;i++){
        const u=i/columns,edge=Math.min(u,1-u)*2
        const opening=(id===0?.92:1.02)+.18*v+.08*Math.sin(5.7*v+.6)
        const angle=lerp(opening, TWO_PI-opening,u)+.077*Math.sin(v*5+u*8)*Math.sin(Math.PI*v)
        const nape=smoothstep(edge,0,.58)
        const begin=ey-(id===0?26:23)+5*(1-nape)
        const end=ey+(id===0?43:17)+nape*(id===0?9:8)+2.2*Math.sin(18*angle)
        const py=lerp(begin,end,v),c=skullRing(py)
        const edgeBlend=smoothstep(edge,0,.065)*smoothstep(v,0,.06)
        const lift=lerp(-.0008,.0035+.0017*Math.cos(angle*27+2.4*v)+.0014*Math.sin(angle*13-2.1*v),edgeBlend)
        const p=vec(c.x+Math.sin(angle)*(c.rx+lift),c.y,Math.cos(angle)*(c.rz+lift))
        // Aster retains the thick, swept silver hair of his own rear scan.
        const px=id===4?241+27*(.5-.5*Math.cos(TWO_PI*2*u)):10.5+90*u
        const fy=id===4?679+20*v:741+v*344
        r.push(vertex(p,px/512,1-fy/1280,white,0,'head'))
        p.x-=.004*Math.sin(angle);p.z-=.004*Math.cos(angle)
        inner.push(vertex(p,px/512,1-fy/1280,white,0,'head'))
      }
      rows.push(r);lining.push(inner)
    }
    for(let j=0;j<bands;j++){linked(rows[j],rows[j+1],true);linked(lining[j],lining[j+1])}
    linked(rows[0],lining[0]);linked(lining[bands],rows[bands])
    linked(rows.map(r=>r[0]),lining.map(r=>r[0]),true)
    linked(rows.map(r=>r[columns]),lining.map(r=>r[columns]))
  }
  if(id===4){
    // Tapered whiskers travel with the rest of the jaw. Each edge fades
    // into a finer strand, leaving the mobile lips free to part.
    const silver=[0x615c5f,0x847a79,0x958a86,0xb5aaaa]
    for(const side of [-1,1]){
      for(let n=0;n<15;n++){
        const k=(n+.5)/15,phase=n*2.4+side
        const curve=[],width=[],depth=[]
        for(let j=0;j<=6;j++){
          const t=j/6,a=.37+5.9*k+(5.9-.92*k)*t
          const x=f.mouth[0]+side*(a+.23*Math.sin(phase+3.2*t))
          const y=f.mouth[1]-5.24+1.29*k+.049*a*a+.73*Math.cos(phase)+t*(.33+.55*Math.sin(phase))
          const turn=Math.sin(t*Math.PI)
          curve.push(surface(x,y,.00038+turn*.0011))
          width.push(.00005+turn*(n%3===0?.00017:.00053))
          depth.push(.00004+turn*.00054)
        }
        sweep(curve,width,depth,silver[(n*7)%4],5)
      }
      for(let n=0;n<23;n++){
        const k=(n+.45)/23,phase=n*1.97+side
        const curve=[],width=[],depth=[]
        for(let j=0;j<=6;j++){
          const t=j/6,turn=Math.sin(t*Math.PI)
          const x=cx+side*(.4+17.8*k-1.8*k*t+.57*Math.sin(phase+3.8*t))
          const y=f.mouth[1]+6.4-7.5*k*k+1.06*Math.sin(phase)+t*(6.28-k*1.9+1.32*Math.cos(phase))
          curve.push(surface(x,y,.00025+turn*.00074))
          width.push(.00005+turn*(n%3===0?.00022:.00045))
          depth.push(.00003+turn*.00036)
        }
        sweep(curve,width,depth,silver[(n*7)%4],5)
      }
    }
    return
  }
  if(id===2 || id===3){
    const lining=id===2?0x24362b:0x292437
    const path=[[-36,46],[-36,32],[-32,18],[-29,5],[-26,-9],[-19,-20],[-9,-26],[0,-28],[9,-26],[19,-20],[26,-9],[29,5],[32,18],[36,32],[36,46]]
    const cut=new CatmullRomCurve3(path.map(([x,y])=>vec(x,y,0)))
    const rows=[],samples=48
    // Roll the cowl forward over the forehead and turn it sharply into
    // the dark inner lining. The visible edge is a cloth section, not a line.
    for(const [outward,ahead,material] of [[0,-.003,0],[.1,.004,0],[.8,.010,1],[2.0,.0115,2],[4.0,.006,2],[6.7,-.006,2],[5,-.015,0]]){
      const row=[]
      for(let i=0;i<=samples;i++){
        const t=i/samples,a=cut.getPoint(t),crown=Math.sin(t*Math.PI)
        const px=cx+a.x+outward*(2*t-1),py=ey+a.y-outward*crown
        const p=basePoint(px,py)
        const fold=Math.sin(t*(id===2?31:23)+.35)*Math.sin(t*Math.PI)
        p.x+=.0015*fold; p.y+=.0010*Math.sin(21*t)
        p.z+=ahead*(.52+.48*crown)+.0017*fold
        row.push(material===2?photo(p,1):material===1?photo(p,.72):solidVertex(p,lining,.72))
      }
      rows.push(row)
    }
    for(let j=0;j<rows.length;j++)linked(rows[j],rows[(j+1)%rows.length],true)
    for(const end of [0,samples]){
      const cap=rows.map(row=>row[end])
      for(let j=1;j<cap.length-1;j++)triangles.push(cap[0],cap[j],cap[j+1])
    }
  }

  // The regalia supplies Orren's swept moustache and chin locks.
  if(id===1)return
  // Sweep the part into the temples in overlapping tapered locks. Match
  // the deeper hoods with a flatter wave than Elara's loose silver curls.
  for(const side of [-1,1]){
    const braided=id===2
    for(let j=0;j<7;j++){
      const path=[],w=[],d=[]
      for(let k=0;k<=16;k++){
        const t=k/16, end=t*t
        const amount=1-(1-t)**2
        const px=cx+side*(.7+j*.26+amount*(22+j*.49)+1.53*Math.sin(6*t+side*.9+j*.4))
        const py=ey-(id===3?16:19)-j*.89+end*(24+j*.8)-Math.sin(t*Math.PI*2)*1.6
        const p=surface(px,py,.0018+Math.sin(t*Math.PI)*.003)
        const taper=Math.sin(Math.PI*t)**.7
        path.push(p)
        w.push(.00014+taper*(j%3===0?.00082:.0035))
        d.push(.0001+taper*.0017)
      }
      sweep(path,w,d,f.hair[j%3],5)
    }
    for(let lock=0;lock<6;lock++){
      const pts=[],w=[],d=[]
      for(let j=0;j<=19;j++){
        const t=j/19
        const swirl=braided?1.15*Math.sin(t*18+lock*2.09):3.3*Math.sin(t*7+side*.6+lock*.72)
        const px=cx+side*(f.width-2.8+lock*(braided?1.1:1.45)+swirl+t*(id===0?4.2:1.4))
        const py=ey-11.0+lock*1.2+((id===0?64:id===2?62:58)-lock*2.4)*t
        const p=basePoint(px,py)
        p.z+=.008+(braided?.002*Math.cos(t*18+lock*2.09):.005*Math.sin(Math.PI*t))
        const taper=Math.sin(Math.PI*t)**.64*(lock%3===0?.3:1.)
        pts.push(p)
        w.push(.00015+(braided?.0035:.0059)*taper)
        d.push(.00013+.0030*taper)
      }
      sweep(pts,w,d,f.hair[lock%3],7)
      // Ribbon-thin highlights follow the locks, splitting away at the tip.
      const fly=pts.map((p,i)=>{
        const t=i/(pts.length-1)
        const q=p.clone()
        q.x+=.64*w[i]*Math.sin(t*7+lock)+side*.005*t**4
        q.z+=.96*d[i]+.0015*t*t
        return q
      })
      const radius=w.map(x=>x*.105)
      sweep(fly,radius,radius,[0xffe9ce,0,0x98644a,0xe1c5e3][id],4)
    }
  }
}
