import * as T from 'three'

const {sin,cos,PI,max,min}=Math
const vector=(...coords)=>new T.Vector3(...coords)
const pewter=0x96939c, silver=0xb5aea7, smoke=0x6a6473, charcoal=0x504955, pearl=0xe2d9cc
const gilt=0xd5b477, edge=0xfbe5b5, tarnish=0x795834

// A narrow swatch runs down each curl. The high-frequency fibres disappear
// into broader groups on distant shots via mipmaps. Reserve white for metal.
function comb(){
  const w=256,h=96,pixels=new Uint8Array(w*h*4)
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const f=i+1.6*sin(j*.06+i*.103)+.68*cos(j*.14+i*.217)
    const luma=i<7?255:161+47*cos(f*.57)+43*sin(1.51*f)+32*sin(2.93*f+.82*cos(i))+24*sin(i*4.81)
    const k=4*(i+j*w)
    pixels[k]=pixels[k+1]=pixels[k+2]=min(255,luma)
    pixels[k+3]=255
  }
  const tex=new T.DataTexture(pixels,w,h)
  tex.generateMipmaps=true
  tex.minFilter=T.LinearMipmapLinearFilter
  tex.magFilter=T.LinearFilter
  tex.needsUpdate=true
  return tex
}

function sculpture(){
  const xyz=[],uv=[],colors=[],indices=[]
  const tangent=vector(),normal=vector(),across=vector(),point=vector(),color=new T.Color()
  let seed=0
  // Design units are millimetres on Aster's 1910 mm bind pose. Keep the
  // wide axis tangent to his scalp while the narrow edge rolls over the ear.
  function sweep(waypoints,width,depth,tone,steps=14,sides=8,metal=false){
    const spine=new T.CatmullRomCurve3(waypoints.map(row=>vector(...row))).getPoints(steps)
    const phase=seed+=2.39996
    const center=.51+.327*sin(phase)
    for(let j=0;j<=steps;j++){
      const p=spine[j],f=j/steps,base=xyz.length/3
      tangent.subVectors(spine[min(j+1,steps)],spine[max(j-1,0)]).normalize()
      normal.set(p.x+4,p.y-1806,p.z)
      across.crossVectors(normal,tangent).normalize()
      normal.crossVectors(tangent,across).normalize()
      const taper=metal?1:.018+(.39+.67*sin((.1+.9*f)*PI))*(1-f**4.25)*min(1,.08+f*8)
      for(let k=0;k<sides;k++){
        const a=k/sides*PI*2,b=cos(a),d=sin(a)
        const ripple=metal?0:.093*cos(4*a+.97*sin(f*4+phase))
        point.copy(p).addScaledVector(across,b*width*taper).addScaledVector(normal,d*depth*taper*(1+ripple))
        xyz.push(point.x*.001,point.y*.001,point.z*.001)
        const highlight=metal?.93+.41*d+.17*sin(a*3):(.76+.40*sin(PI*f))*(.91+.24*d+ripple)
        color.setHex(tone).multiplyScalar(highlight)
        colors.push(color.r,color.g,color.b)
        uv.push(metal?.009:center+b*min(.146,width*.011),.025+.95*f)
        if(!j)continue
        const l=base+k,r=base+(k+1)%sides
        indices.push(l-sides,r-sides,l,r-sides,r,l)
      }
    }
  }
  // Trace the curve of the three-pronged clasp in the original portrait.
  const wire=(path,r,tone,n=8)=>sweep(path,r,r,tone,n,5,true)
  for(const side of [-1,1]){
    const sweepSide=(points,w,d,c,n=16,s=8)=>sweep(points.map(([x,y,z])=>[side*x-3,y,z]),w,d,c,n,s)
    const lift=side===1?3:0
    // Smaller locks lie in the recesses, ending in a tapered sideburn.
    for(let j=0;j<3;j++){
      const k=j/2,turn=sin(2.63*j+side)
      sweepSide([[5+6*k,1854,90-8*k],[25+23*k,1868+4*turn,86-10*k],
        [50+20*k,1864-10*k,82-11*k],[78+9*k,1844-8*k,65-13*k],
        [89+17*k,1844-18*k,43-24*k],[99+15*k,1853-18*k,21-29*k]],
        15,10,[smoke,pewter,charcoal][j],14,7)
    }
    for(let j=0;j<4;j++){
      const u=sin(.15+j*.33),w=cos(.15+j*.33)
      sweepSide([[35*u,1888,-35*w],[93*u,1874,-93*w],[110*u,1850,-110*w],
        [113*u,1817,-120*w],[116*u,1782,-124*w],[99*u,1745,-112*w]],
        25,16,charcoal,10,6)
    }
    // The parted crest. The roots tuck under the fillet and the tips
    // continue around onto the back instead of ending at the silhouette.
    for(let j=0;j<6;j++){
      const k=j/5,bend=sin(2.8*j+side)
      const curve=[
        [4+7*k,1855+32*k,89-94*k],
        [13+5*k,1878+22*k+lift+4*bend,90-115*k],
        [39,1886+lift+5*bend,80-134*k],
        [67+5*bend,1872+lift-10*k,73-149*k],
        [84+9*k,1856-24*k+6*bend,51-148*k],
        [96-18*k,1858-63*k,18-130*k],
        [102-55*k,1872-115*k+4*bend,-14-100*k]]
      sweepSide(curve,15-1.4*bend,10+1.3*bend,[pewter,silver,smoke,pewter,silver,smoke][j],22,10)
      for(let n=0;n<(j===0?6:j<3?2:0);n++){
        const delta=n*1.84+j*.86+side
        const lock=curve.map(([x,y,z],i)=>[x+2*cos(delta)+i*1.46,
          y+sin(delta)*6+3*cos(i+delta),z+7+cos(delta)*6+2*sin(i*2+j)])
        sweepSide(lock,3.15+cos(delta)*1.31,2.35,[silver,pewter,smoke,silver,pewter,pearl][n],18,5)
      }
      const stray=curve.map(([x,y,z],i)=>[x+i*1.21,y+8+4*sin(i+j),z+4*cos(i+.3*j)])
      if(j<3)sweepSide(stray,.72+.34*bend,.67,j%2?silver:pearl,19,4)
    }
    // A loose front wave exposes the receding temples beneath the band.
    for(let j=0;j<5;j++){
      const t=j/4,delta=sin(j*3.7+side)*5
      const curl=[[58+11*t,1865-57*t,60+9*t],[78+5*t,1849-47*t,72+6*t],
        [97,1831-31*t+delta,62],[108,1828-36*t,31],[114+delta,1832-41*t,3],
        [115+delta,1845-66*t,-23],[107,1852-70*t,-32]]
      sweepSide(curl,12.7,9,[smoke,silver,pewter,smoke,pewter][j],17,8)
      for(const n of [-1,1]){
        const fil=curl.map(([x,y,z],i)=>[x+5+i*.76,y+sin(i*.85-j)*4+5*n,z+5])
        sweepSide(fil,3.2+cos(j+side),2.1,n===1?pewter:silver,15,5)
      }
      const tip=curl.map(([x,y,z],i)=>[x+6+i,y-5+delta*sin(i),z+6])
      sweepSide(tip,j%2?.78:.64,.69,j%2?silver:pearl,14,4)
    }
    // Sideburns and a finer broken edge behind the ear.
    for(let j=0;j<3;j++){
      const q=j*3
      sweepSide([[65,1838,68],[76+q,1824,77],[78+q,1800,81],[72+q,1778,86],[70+q,1744+4*j,82]],
        7,6,[smoke,pewter,charcoal][j])
    }
    sweepSide([[65,1826,75],[72,1815,81],[76,1798,84],[71,1774,84]],2.5,2,pewter,12,5)
    // The tips curl back toward the throat, passing behind the pinna.
    // Samples follow the skull as it tapers below the jaw hinge.
    for(let j=0;j<7;j++){
      const k=j/6,a=.88+1.34*k,turn=sin(j*2.5+side)
      const u=sin(a),w=cos(a)
      const path=[[92*u,1823,98*w],[115*u,1802,113*w],
        [119*u-3*turn,1770,117*w],[109*u-2*turn,1736+turn*7,110*w-8],
        [97*u+4*turn,1713+turn*9,103*w-18],[98*u+4*turn,1695+turn*10,102*w-29],
        [109*u,1704+turn*15,104*w-44]]
      sweepSide(path,16,11,[charcoal,smoke,pewter,smoke,pewter,silver,charcoal][j],14,7)
      const fine=path.map(([x,y,z],i)=>[x+8+2*cos(i),y+2*turn,z+5*turn])
      sweepSide(fine,1.85,1.25,j%2?pewter:silver,12,4)
    }
    // Wind-combed nape under the rear clasp.
    for(let j=0;j<6;j++){
      const a=.07+.24*j,turn=sin(j*3+side)
      const u=sin(a),v=-cos(a)
      sweepSide([[63*u,1871,63*v],[98*u-4,1846,98*v],[110*u+5,1818,112*v],
        [116*u+9*turn,1788,119*v],[107*u-9*turn,1759,118*v],[99*u,1711+9*turn,112*v],
        [102*u+8,1691+14*turn,121*v]],18,12,[smoke,pewter,charcoal,silver,smoke,pewter][j],12,6)
    }
  }
  // Interleave the crown with the two broad waves of the front part.
  // Offset the receding hairline and roll the crest away from the forehead.
  for(let j=-2;j<=2;j++){
    const x=j*13-7,arc=sin(j*1.75)
    const path=[[x-8,1863,71],[x-16,1899+4*arc,54],[x,1910+3*arc,25],
      [x+12,1908+3*arc,-8],[x+4,1899-2*j*j,-43],[x-8,1882,-77],[x+4,1841,-98]]
    sweep(path,15,9,[charcoal,pewter,smoke,silver,pewter][j+2],17,7)
  }
  for(const side of [-1,1])for(let j=0;j<3;j++){
    const k=j/2,lift=side===1?5:0
    const path=[[-4,1880,76-42*k],[-7+side*5,1903+lift,64-45*k],
      [side*(24+11*k),1909+lift-7*k,46-53*k],[side*(62+6*k),1893+lift-8*k,42-65*k],
      [side*78,1873,23-67*k],[side*93,1870-15*k,9-65*k],[side*95,1881-21*k,-17-65*k]]
    sweep(path,11,7,[pewter,silver,smoke][j],17,7)
  }
  const rim=(a,y=0,r=0)=>[-3+(93+r)*sin(a),1851+5*cos(a)+y,(100+r)*cos(a)]
  for(const [off,r,tone] of [[0,4,tarnish],[-2,1.22,silver],[2,1.24,edge]]){
    const loop=Array.from({length:33},(_,j)=>rim(j*PI/16,off,off===0?0:3.35))
    wire(loop,r,tone,42)
  }
  for(const side of [-1,1]){
    const p=(x,y,z)=>rim(x*side,y,z)
    wire([p(.02,2,7),p(.08,7,7),p(.14,9,6),p(.21,4,6),p(.26,3,5),p(.49,5,4)],1.6,gilt)
    wire([p(.01,-5,7),p(.10,-3,6),p(.22,-1,5),p(.30,4,4),p(.33,7,3)],1.25,edge)
  }
  for(let i=-1;i<=1;i++){
    const a=.24*i
    wire([rim(a-.04,-1),rim(a,3,5),rim(a+.004,11,5),rim(a+.015,i?16:23,3)],2.6,gilt)
    wire([rim(a-.04,-1,2),rim(a,3,7.5),rim(a+.004,11,7.5),rim(a+.015,i?16:23,5)],.8,edge)
    wire([rim(a,-1,4),rim(a,2,6),rim(a+.014,6,5)],3.2,i?pearl:0xad76df,5)
  }
  const g=new T.BufferGeometry()
  for(const [name,data,n] of [['position',xyz,3],['uv',uv,2],['color',colors,3]])
    g.setAttribute(name,new T.Float32BufferAttribute(data,n))
  g.setIndex(indices)
  g.computeVertexNormals()
  g.computeBoundingSphere()
  return g
}

// The necromancer and both shadows share one set of vertex buffers and
// one strand swatch. Only the transform is per actor.
let shared=null
export function asterHair({bones,origins,h}){
  if(!shared){
    const map=comb(),geometry=sculpture()
    const material=new T.MeshStandardMaterial({map,vertexColors:true,roughness:.63})
    shared={geometry,map,material,users:0}
  }
  const assets=shared
  assets.users++
  const mesh=new T.Mesh(assets.geometry,assets.material)
  mesh.name='Aster • swept silver and temple clasp'
  mesh.scale.setScalar(h/1.91)
  mesh.position.copy(origins.head).negate()
  mesh.castShadow=true
  bones.head.add(mesh)
  return {dispose(){
    mesh.removeFromParent()
    if(--assets.users===0){
      assets.geometry.dispose();assets.map.dispose();assets.material.dispose();shared=null
    }
  }}
}
