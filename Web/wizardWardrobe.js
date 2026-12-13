// Tailored, closed volumes in height-normalised bind space. The same mesh and
// joint weights feed the skinned browser actor and the native costume exporter.
import {Color, Vector3, MathUtils} from 'three'

const tau=Math.PI*2, lerp=MathUtils.lerp
const dyes=[
  {cloth:[210,957,290,1075],lining:[209,390,257,487],leather:[238,225,277,245],metal:[285,145,309,167],badge:[190,793,321,940],border:[284,253,301,343],trim:0xcaa266},
  {cloth:[241,935,293,1049],lining:[190,375,230,494],leather:[238,226,278,243],metal:[173,136,204,170],badge:[189,773,329,938],border:[215,284,234,498],trim:0xdcaa69},
  {cloth:[177,389,210,493],lining:[219,960,270,1070],leather:[227,242,262,265],metal:[244,162,265,180],badge:[201,796,313,927],border:[188,287,204,413],trim:0xad995d},
  {cloth:[203,912,262,1066],lining:[237,382,269,480],leather:[236,207,279,226],metal:[299,136,305,147],badge:[204,758,307,873],border:[270,276,294,451],trim:0xc3bdcf}
]
const white=new Color(0xffffff),point=new Vector3()

export function buildWizardWardrobe({id,h,spec,vertex,indices,weightsAt,sample,torsoDepth}){
  const dye=dyes[id],shoulder=spec.shoulder,waist=[.535,.546,.532,.543][id]
  const width=[.107,.138,.105,.100][id],hip=[.143,.159,.148,.140][id]
  const bottom=[.106,.132,.078,.100][id],hemWidth=[.181,.188,.198,.182][id]
  const torsoWidth=[.123,.158,.120,.115][id],folds=[13,10,14,11][id]
  const trim=new Color(dye.trim),liningTint=new Color([0x99b2d5,0xb68e77,0xb7ae91,0xa9a2ba][id])
  const bind=(a='hips',b=a,w=0)=>[a,b,w]
  const mixKeys=(v,keys)=>{
    let i=1;while(i<keys.length-1 && v>keys[i][0])i++
    const left=keys[i-1],right=keys[i]
    return lerp(left[1],right[1],MathUtils.clamp((v-left[0])/(right[0]-left[0]),0,1))
  }
  const widths=[[bottom,hemWidth],[.26,hemWidth*.96],[.41,hip],[waist,width],[.64,torsoWidth],[shoulder-.033,torsoWidth*.96],[shoulder+.007,.064]]
  const depths=[[bottom,.141],[.26,.132],[.41,.116],[waist,.088],[.64,.097],[shoulder-.033,.084],[shoulder+.007,.052]]
  // The folds narrow where a belt compresses the cloth, then fall open
  // independently over the two knees. Back folds hang further from the spine.
  function contour(t,a,lift=0){
    const sx=Math.sin(a),cz=Math.cos(a),skirt=1-MathUtils.smoothstep(t,.29,waist-.015)
    const bend=folds*a+.52*Math.sin(a*3+.6)+.50*(waist-t)*Math.sin(a*2+id)
    const pleat=(.59*Math.cos(bend)+.27*Math.cos(2*bend+.32)+.14*Math.cos(3*bend))*(.0028+.0165*skirt)
    const side=mixKeys(t,widths),depth=mixKeys(t,depths)
    return {x:sx*(side+pleat+lift),y:t,z:cz*(depth+pleat+lift)-.014*skirt}
  }
  function clothBinding(p,a){
    if(p.z<0)return weightsAt('trunk',p.y,p.z,p.x)
    if(p.y<waist-.035){
      const swish=(1-MathUtils.smoothstep(p.y,.19,waist-.035))*.24*Math.min(1,Math.abs(Math.sin(a))*2)
      return bind('hips',p.x<0?'thigh-1':'thigh1',swish)
    }
    return bind('hips','body',MathUtils.smoothstep(p.y,.47,.62))
  }
  function textured(rect,u,v){
    return [lerp(rect[0],rect[2],u)/512,1-lerp(rect[3],rect[1],v)/1280]
  }
  const woven=(rect,across=1,tint=white)=>((u,v)=>{
    const mirrored=.5-.5*Math.cos(tau*across*u)
    return [textured(rect,mirrored,v),tint]
  })
  const frontFabric=woven(dye.cloth,5),inside=woven(dye.lining,3,liningTint),hide=woven(dye.leather,4)
  const fitting=woven(dye.metal,3),edging=woven(dye.border,4)
  const plain=color=>()=>[[.014,.994],color]
  // Each piece has an outer face, a lining and connected cut edges. A
  // closed tube wraps its shared seam vertices once around the circumference.
  function piece(columns,rows,closed,shape,outer,inner,selectOuter=null){
    const count=closed?columns:columns+1,cache=new Map()
    function corner(i,j,inside,surface){
      let lookup=cache.get(surface)
      if(!lookup){lookup=new Map();cache.set(surface,lookup)}
      const key=(inside*(rows+1)+j)*count+i
      if(lookup.has(key))return lookup.get(key)
      const u=i/columns,v=j/rows,p=shape(u,v,inside),skin=p.skin||bind()
      const [uv,color]=surface(u,v,p)
      const k=vertex(point.set(p.x*h,p.y*h,p.z*h),uv[0],uv[1],color,0,...skin)
      lookup.set(key,k);return k
    }
    const quad=(a,b,c,d)=>indices.push(a,b,d,b,c,d)
    // A separate set of corners at each material boundary keeps embroidery
    // and hide in their own UV islands. The narrow cut face has a hard bevel.
    const cut=plain(trim)
    for(let i=0;i<columns;i++){
      const n=(i+1)%count
      for(let j=0;j<rows;j++){
        const face=selectOuter?selectOuter((i+.5)/columns,(j+.5)/rows):outer
        quad(corner(i,j,0,face),corner(n,j,0,face),corner(n,j+1,0,face),corner(i,j+1,0,face))
        quad(corner(n,j,1,inner),corner(i,j,1,inner),corner(i,j+1,1,inner),corner(n,j+1,1,inner))
      }
      quad(corner(i,0,1,cut),corner(n,0,1,cut),corner(n,0,0,cut),corner(i,0,0,cut))
      quad(corner(i,rows,0,cut),corner(n,rows,0,cut),corner(n,rows,1,cut),corner(i,rows,1,cut))
    }
    if(!closed)for(let j=0;j<rows;j++){
      const e=count-1
      quad(corner(0,j,1,cut),corner(0,j,0,cut),corner(0,j+1,0,cut),corner(0,j+1,1,cut))
      quad(corner(e,j,0,cut),corner(e,j,1,cut),corner(e,j+1,1,cut),corner(e,j+1,0,cut))
    }
  }

  // A continuous gored undergown wraps from collar to open hem. The inner
  // lining sits several millimetres behind the outer weave on every panel.
  piece(64,14,true,(u,v,side)=>{
    const a=tau*u,s=Math.sin(a),c=Math.cos(a)
    const hem=bottom+.027*c+.008*Math.cos(folds*a+.3)+.013*Math.abs(s)
    const t=lerp(hem,shoulder-.008,v),p=contour(t,a,-.004*side)
    p.skin=clothBinding(p,a);return p
  },frontFabric,inside)

  // Split front facings follow the actual robe contour. Each facing has
  // its own weight and a narrow embroidered welt along the two free edges.
  const insetFabric=woven(id===3?dye.cloth:dye.lining,1)
  for(const sign of [-1,1]){
    piece(9,11,false,(u,v,side)=>{
      const spread=[.64,.79,.72,.63][id],rim=sign>0?lerp(.075,spread,u):lerp(spread,.075,u)
      const t=lerp(bottom+(id===1?.030:.012)+.027*u+.019*Math.cos(5*u+id),waist+.012,v)
      const angle=sign*(rim+.09*Math.sin(v*3+.25)+Math.max(0,.53-t)*.27)
      const p=contour(t,angle,.009+.008*Math.sin(Math.PI*u)-side*.0035)
      p.skin=clothBinding(p,angle);return p
    },insetFabric,inside,(u,v)=>u<.13||u>.88||v<.08?edging:insetFabric)
  }

  // Bias-cut overskirts. Each tier has a separate turned lining, welt,
  // and sweep. They share the dress weights so turns pull the folds along.
  const silk=new Color([0x9781dc,0xcc523d,0x9c9848,0xb26eb5][id])
  const thread=new Color([0xf6c57b,0xf8ae4d,0xe5c373,0xffcf9c][id])
  const bronze=new Color([0x906446,0xa36133,0x82662f,0x935774][id])
  const overskirt=(u,v)=>{
    const shade=.59+.31*Math.sin(4.7*u+.2)+.13*Math.cos(14*u+3*v)
    const col=new Color(0xffffff).lerp(silk,.30).multiplyScalar(shade*1.66)
    return [textured(dye.cloth,.5-.47*Math.cos(2*tau*u),v),col]
  }
  const layers=[2,1,3,2][id]
  for(const sign of [-1,1])for(let i=0;i<layers;i++){
    const turn=[.40,.83,.64,sign===1?1.08:.64][id]
    const sweep=(f,v,depth)=>{
      const peak=Math.sin(Math.PI*f)
      // Scalloped bell, short military coat, pointed leaves, asymmetric train.
      const tip=bottom+i*.076
      const tail=tip+[
        .06+.12*f**3-.05*peak+.012*sign+.009*Math.sin(12*f),
        .079+.066*f-.07*peak,
        .107+.084*f*f-.108*(1-Math.abs(2*f-1))+.01*sign,
        .09+.116*f-.085*peak+.052*sign
      ][id]
      const t=lerp(tail,waist-.008-.009*i+.008*f,v)
      const a=sign*(.045+1.82*f+turn*(1-v)**1.35*(1-f)+.05*Math.sin(6*v+i)+i*.095*(1-v))
      const lift=(.019+i*.012+.012*peak+.006*Math.sin(f*15+v*4)*peak+depth)*(1-.58*v**4)
      const p=contour(t,a,lift*(id===1?.74:id===3?.80:1))
      p.skin=clothBinding(p,a);return p
    }
    piece(18,14,false,(u,v,inner)=>sweep(sign===1?u:1-u,v,-.004*inner),overskirt,inside)
    // Small relief motifs stay bound to the same folds as the hem.
    for(let n=0;n<9;n++){
      const u=(n+.5)/9,v=.051+.009*Math.cos(n*2)
      const gem=(x,y,shade,light)=>{
        const p=sweep(u+x,v+y,.004)
        return vertex(point.set(p.x*h,p.y*h,p.z*h),.014,.994,shade,light,...p.skin)
      }
      const centre=gem(0,0,thread,.62)
      const petals=[4,3,2,5][id],rays=petals*2
      for(let j=0;j<rays;j++){
        const a=tau*j/rays,r=j%2?.36:1
        gem(Math.cos(a)*r*.014,Math.sin(a)*r*.024,j%2?bronze:thread,.18)
        indices.push(centre,centre+1+j,centre+1+(j+1)%rays)
      }
    }
    // Embroidered piping traces the fall and the curved hem of each tier.
    // A raised centre catches the light between two darker runs of thread.
    for(const hem of [true,false]){
      let last
      const count=hem?36:28
      for(let j=0;j<=count;j++){
        const t=j/count,ring=[]
        for(let k=0;k<3;k++){
          const w=k*.009,p=hem?sweep(t,w,.0025):sweep(w,t,.0025)
          ring.push(vertex(point.set(p.x*h,p.y*h,p.z*h),.014,.994,k===1?thread:bronze,k===1?.38:.06,...p.skin))
        }
        if(last)for(let k=0;k<2;k++)indices.push(last[k],last[k+1],ring[k],ring[k],last[k+1],ring[k+1])
        last=ring
      }
    }
  }

  // A fitted doublet defines the ribs and waist beneath the shoulder pieces.
  // Its open V extends under the physical collar and crosses the two lapels.
  const chestPanel=[[204,157,302,232],[214,143,304,224],[211,164,295,239],[210,140,305,205]][id]
  const doublet=(u,v)=>[textured(chestPanel,.5+.48*Math.sin(tau*u),v),white]
  function vest(u,v,side){
    const a=tau*u,c=Math.cos(a),top=shoulder-.003-.040*Math.max(0,c)**1.6
    const t=lerp(waist+.005,top,v),bust=.010+.017*Math.sin(Math.PI*v)*Math.max(0,c)
    const p=contour(t,a,bust-side*.004)
    p.skin=bind('hips','body',MathUtils.smoothstep(t,waist,.64));return p
  }
  piece(36,7,true,vest,doublet,inside)
  // A fitted yoke closes the collar above the doublet. Its upper ring
  // follows the actual neckline of each wizard; its lower ring follows the
  // V of the vest even as the head turns and the casting shoulder lifts.
  const collarRow=spec.trunk.find(row=>row[0]>=shoulder+.020)[0]
  function yoke(u,v,side){
    const angle=tau*u,s=Math.sin(angle),c=Math.cos(angle),foot=vest(u,1,0)
    const t=lerp(foot.y-.001,collarRow+.005,v)
    const [,l,r]=sample(spec.trunk,t),rx=(r-l)*.5,depth=torsoDepth(t,rx)
    const neckX=(l+r)*.5+s*rx,neckZ=c*depth
    const shape=MathUtils.smoothstep(v,0,.86)
    const rolled=.0020*Math.sin(Math.PI*v)-.0005*v-side*.0028
    const p={x:lerp(foot.x,neckX,shape)+rolled*s,y:t,z:lerp(foot.z,neckZ,shape)+rolled*c}
    p.skin=weightsAt('trunk',p.y,p.z,p.x)
    return p
  }
  const yokeUV=back=>(u,v,p)=>{
    const angle=tau*u,s=Math.sin(angle),c=Math.cos(angle)
    const [,l,r,bl,br]=sample(spec.trunk,p.y)
    const q=.5+.5*s*(1-.18*(1-Math.abs(c))**3)
    const x=back?lerp(br,bl,q):lerp(l,r,q)
    return [[(256+624*x)/512,1-((back?640:0)+8+(1-p.y)*624)/1280],white]
  }
  const frontYoke=yokeUV(false),rearYoke=yokeUV(true)
  piece(36,7,true,yoke,frontYoke,inside,u=>Math.cos(tau*u)>0?frontYoke:rearYoke)
  const lapelCount=id===2?2:id===3?1:0
  for(let j=0;j<lapelCount;j++){
    // The baldric is cut on a bias so the bright stitching arcs over the breast.
    const finish=id===2?woven(dye.badge,1):hide
    piece(6,12,false,(u,v,side)=>{
      const a=id===2?(j?1:-1)*(.28+.73*v)+(u-.5)*.28
        :lerp(id===3?-.94:.92,id===3?.98:-.98,v)+(u-.5)*(id===1?.35:.25)
      const t=lerp(waist+.012,shoulder-.030,v),p=contour(t,a,.032+.008*Math.sin(Math.PI*v)-side*.004)
      p.skin=bind('hips','body',MathUtils.smoothstep(t,waist,.64));return p
    },finish,inside,(u,v)=>u<.12||u>.88?edging:finish)
  }

  // Mantles are cut differently for each school. Their rear pockets of air,
  // lining and hanging tips read in silhouette from a moving side camera.
  const cloakRange=[[.36,1.64],[.33,1.67],[.31,1.69],[.35,1.62]][id]
  function mantle(u,v,side){
    const a=Math.PI*lerp(cloakRange[0],cloakRange[1],u),fall=Math.sin(Math.PI*u)
    const lengths=[.19+.31*(1-fall),.45+.20*(1-fall),.32+.20*(1-fall)+.064*Math.cos(6*Math.PI*u),.19+.32*u+.085*Math.cos(3*Math.PI*u)]
    const hem=lengths[id]+(id===0?.04*Math.exp(-((u-.5)**2)/.003):0)
    const collar=shoulder+.023-.025*(1-fall),t=lerp(hem,collar,v)
    const gather=Math.sin(a*(id===1?8:11)+v*1.3+Math.sin(3*a))*.012*(1-v)
    const line=contour(t,a)
    const top=v**4,drop=1-v
    const xRadius=lerp(Math.max(.14,Math.abs(line.x)/(Math.abs(Math.sin(a))+.0001)),.071,top)+.013+.025*Math.sin(Math.PI*v)
    const zRadius=lerp(.115+.037*drop,.056,top)+.017+.009*Math.sin(Math.PI*v)
    const p={x:Math.sin(a)*(xRadius+gather-.004*side),y:t,z:Math.cos(a)*(zRadius+gather-.004*side)-.027*drop}
    if(v>.82)p.skin=bind('cloak','body',MathUtils.smoothstep(v,.82,.98))
    else{
      const swing=.70*(1-MathUtils.smoothstep(t,.22,.49))*Math.min(1,Math.abs(p.x)/.035)
      p.skin=bind('cloak',p.x<0?'hem-1':'hem1',swing)
    }
    return p
  }
  const cloakRect=[
    [179,929,329,1186],[180,925,334,1119],[173,365,209,493],[190,864,330,1152]
  ][id]
  const cloakFabric=(u,v)=>[textured(cloakRect,1-u,v),white]
  piece(38,12,false,mantle,cloakFabric,inside,(u,v)=>u<.025||u>.975||v<.050?edging:cloakFabric)

  // Raised school devices are stitched onto real mantle folds. The relief
  // stays attached to the same cloak bones during a turn or a mounted cast.
  const rearU=(1-cloakRange[0])/(cloakRange[1]-cloakRange[0]),badgeY=[.68,.54,.68,.63][id]
  const badgeHeight=mantle(rearU,1,0).y-mantle(rearU,0,0).y
  const threadDye=new Color([0xa6c5d8,0xd5a25f,0xbfa568,0xbcb6ce][id])
  const seamDye=threadDye.clone().multiplyScalar(.45)
  function stitchVertex(x,y,dark,height){
    const u=rearU-x*1.63,v=badgeY+y/badgeHeight,p=mantle(u,v,0)
    p.z-=height
    return vertex(point.set(p.x*h,p.y*h,p.z*h),.014,.994,dark?seamDye:threadDye,.025,...p.skin)
  }
  function ribbon(path,halfWidth){
    const rings=[]
    for(let i=0;i<path.length;i++){
      const [x,y,w=1]=path[i],before=path[Math.max(0,i-1)],after=path[Math.min(path.length-1,i+1)]
      const dx=after[0]-before[0],dy=after[1]-before[1],gain=w*halfWidth/(Math.hypot(dx,dy)||1)
      const ex=-dy*gain,ey=dx*gain
      const ring=[stitchVertex(x+ex,y+ey,true,.0024),stitchVertex(x,y,false,.0058),stitchVertex(x-ex,y-ey,true,.0024),stitchVertex(x,y,true,.0005)]
      if(i)for(let j=0;j<4;j++){
        const last=rings[i-1],n=(j+1)%4
        indices.push(last[j],ring[n],ring[j],last[j],last[n],ring[n])
      }
      rings.push(ring)
    }
    indices.push(rings[0][0],rings[0][1],rings[0][2],rings[0][0],rings[0][2],rings[0][3])
    const end=rings.at(-1);indices.push(end[0],end[2],end[1],end[0],end[3],end[2])
  }
  if(id===0 || id===1){
    const count=id===1?11:8
    for(let i=0;i<count;i++){
      const a=tau*i/count,dx=Math.sin(a),dy=Math.cos(a),length=id===1?.049:i%2?.038:.061
      const start=id===1?.022:.006,curve=id===1?.006:0
      ribbon([[start*dx,start*dy,.55],[dx*.029+dy*curve,dy*.029-dx*curve,1],[dx*length,dy*length,.09]],id===1?.0032:.005)
    }
    const ring=Array.from({length:19},(_,i)=>[.018*Math.sin(tau*i/18),.018*Math.cos(tau*i/18)])
    ribbon(ring,.0026)
  }else if(id===2){
    ribbon([[-.012,-.064,.42],[0,-.033,1],[.003,.008,1],[.013,.048,.72],[.016,.066,.03]],.0035)
    for(let i=0;i<4;i++)for(const side of [-1,1]){
      const y=-.043+i*.025,x=.004+i*.002
      ribbon([[x,y,.65],[x+side*.021,y+.008,1],[x+side*(.039-i*.005),y+.026,.05]],.0041)
    }
  }else{
    const moon=Array.from({length:24},(_,i)=>{
      const t=i/23,a=Math.PI*lerp(.25,1.75,t)
      return [.032*Math.cos(a),.044*Math.sin(a),.14+.91*Math.sin(Math.PI*t)]
    })
    ribbon(moon,.008)
    ribbon([[.022,-.010,.05],[.022,.011,1],[.022,.032,.05]],.004)
    ribbon([[.009,.011,.05],[.022,.011,1],[.035,.011,.05]],.003)
  }

  // Raised belt with bevelled leather edges and a real cast-metal buckle.
  const binding=plain(trim.clone().multiplyScalar(.64))
  piece(30,8,true,(u,v,side)=>{
    const a=tau*u,t=waist+(v-.5)*.034+.006*Math.sin(a+.7)
    const p=contour(t,a,.021+.0045*Math.sin(Math.PI*v)-.006*side)
    p.skin=bind('hips','body',.30);return p
  },hide,inside,(_,v)=>v<.095||v>.905?binding:hide)
  function clasp(x,y,z,rx,ry,depth,metallurgy,bone){
    // The arched face and recessed back meet around a raised octagonal lip.
    const cap=[],back=[],facets=10,at=(xx,yy,zz,uv,col)=>vertex(point.set(xx*h,yy*h,zz*h),uv[0],uv[1],col,0,bone)
    const face=at(x,y,z+depth,textured(metallurgy,.5,.5),white)
    const rear=at(x,y,z-depth*.47,textured(metallurgy,.5,.5),trim)
    for(let i=0;i<facets;i++){
      const a=tau*i/facets,dx=Math.cos(a),dy=Math.sin(a)
      const uv=textured(metallurgy,.5+.43*dx,.5+.43*dy)
      cap.push(at(x+rx*dx,y+ry*dy,z+depth*.24,uv,white))
      back.push(at(x+rx*dx,y+ry*dy,z-depth*.47,uv,trim))
    }
    for(let i=0;i<facets;i++){
      const n=(i+1)%facets;indices.push(face,cap[i],cap[n],rear,back[n],back[i],cap[i],back[i],cap[n],cap[n],back[i],back[n])
    }
  }
  clasp(0,waist+.004,contour(waist,0,.028).z,.023,.016,.010,dye.metal,'hips')

  // A suspended pouch has a separate flap and shoulders well clear of the belt.
  const carryingSide=id===1||id===3?-1:1,pouchWidth=id===1?.043:.038
  const purseAngle=carryingSide*(id===2?1.37:1.11),attach=contour(waist-.044,purseAngle,.023)
  const pouchShape=(u,v,inner)=>{
    const a=tau*u,belly=.70+.30*Math.sin(v*Math.PI),thick=inner?.004:0
    return {x:attach.x+Math.sin(a)*(pouchWidth*belly-thick),
      z:attach.z+Math.cos(a)*(.029*belly-thick),y:waist-.092+.076*v+.004*Math.cos(a)*(1-v),skin:bind('hips')}
  }
  for(const offset of [-.013,.014]){
    piece(3,3,false,(u,v,inner)=>({
      x:attach.x+offset+.006*(u-.5),y:waist-.037+.052*v,
      z:attach.z+(.021-.008*v)-inner*.003,skin:bind('hips')
    }),hide,inside)
  }
  piece(15,5,true,pouchShape,hide,inside)
  piece(7,4,false,(u,v,inner)=>{
    const a=lerp(-1.24,1.24,u),depth=lerp(.63,1,v),p=pouchShape(a/tau,depth,0)
    p.z+=.0045-inner*.0028;p.y-=.018*Math.sin(Math.PI*u)*(1-v);return p
  },fitting,hide)

  for(const sign of [-1,1]){
    const arm='arm'+sign,fore='fore'+sign,low=spec[arm][0][0]+.069
    const cuff=(u,v,side)=>{
      const t=low+.093*v,a=tau*u,[,l,r]=sample(spec[arm],t)
      const radius=(r-l)*.5+.008+.003*Math.cos(2*Math.PI*v)-.004*side
      return {x:(r+l)*.5+Math.sin(a)*radius,y:t,z:Math.cos(a)*(radius*.97+.003),
        skin:bind(fore)}
    }
    piece(14,6,true,cuff,hide,inside,(_,v)=>v<.18||v>.82?fitting:hide)

  }
}
