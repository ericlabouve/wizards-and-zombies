import {Color,Vector3} from 'three'

const TAU=Math.PI*2
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
const mix=(a,b,v)=>a+(b-a)*v
const ramp=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t)}
const swell=(v,r)=>Math.exp(-v*v/(r*r))
const xyz=(x,y,z)=>new Vector3(x,y,z)

// Authored trunk and skull sections define the silhouette in all directions.
// The reference supplies skin colour and wear; the geometry supplies the bones,
// mouth opening, muscles, plate thickness and the separate layers of clothing.
export function sculptUndead({id,spec,eye,sample,weightsAt,vertex,indices,joinSeams}){
  const giant=id===6,runner=id===5,h=spec.h
  const lod=[[],[],[]],inks=new Map()
  const color=hex=>{if(!inks.has(hex))inks.set(hex,new Color(hex));return inks.get(hex)}
  const rowsAt=(count,steps)=>Array.from({length:Math.min(count,steps)+1},(_,i)=>Math.round(count*i/Math.min(count,steps)))
  const solid=[[1,1],[.64,.57],[.43,.36],[.25,.27]]
  const medium=[[1,1],[.57,.54],[.35,.34],[.25,.27]]
  const small=[[1,1],[.54,.46],[.31,.33],null]
  const fine=[[1,1],[.6,.51],null,null]
  function grid(rows,cols,point,quality=solid,skip){
    let base
    for(let r=0;r<=rows;r++)for(let c=0;c<=cols;c++){
      const q=point(r/rows,c/cols,r,c)
      const k=vertex(q.p.multiplyScalar(h),q.uv[0],q.uv[1],color(q.ink??0xffffff),q.light||0,q.bone,q.b??q.bone,q.w||0)
      if(!r&&!c)base=k
    }
    for(let level=0;level<4;level++){
      if(!quality[level])continue
      const target=level?lod[level-1]:indices
      const rr=rowsAt(rows,Math.max(2,Math.round(rows*quality[level][0])))
      const cc=rowsAt(cols,Math.max(2,Math.round(cols*quality[level][1])))
      for(let j=1;j<rr.length;j++)for(let i=1;i<cc.length;i++){
        const low=rr[j-1],high=rr[j],left=cc[i-1],right=cc[i]
        if(skip?.((low+high)/(2*rows),(left+right)/(2*cols)))continue
        const a=base+low*(cols+1)+left,b=base+low*(cols+1)+right,c=base+high*(cols+1)+left,d=base+high*(cols+1)+right
        target.push(a,b,d,a,d,c)
      }
    }
    return base
  }
  function section(table,t){
    let i=1;while(i<table.length-1&&table[i][0]<t)i++
    const b=table[i],a=table[i-1],f=clamp((t-a[0])/(b[0]-a[0]),0,1)
    return [mix(a[1],b[1],f),mix(a[2],b[2],f),mix(a[3],b[3],f)]
  }
  function photo(part,t,x,front){
    const r=sample(spec[part],t),source=front?mix(r[1],r[2],x):mix(r[4],r[3],x)
    return [(256+624*source)/512,1-((front?0:640)+8+(1-t)*624)/1280]
  }
  // Real iron grain, scored harness hide, woven cloth and weathered bone
  // occupy the padded borders of the existing albedo and relief textures.
  const island=([x,y,w,h])=>[x+w/2,y+h/2,w-8,h-8]
  const cloth=island([400,616,96,96]),hide=island([8,484,92,92]),iron=island([8,380,100,100])
  const bone=island([108,8,55,56]),raw=island([8,580,86,92])
  function painted(area,u,v){return [(area[0]+(u-.5)*area[2])/512,1-(area[1]+(v-.5)*area[3])/1280]}
  // A continuous raised curve has a complete cross section, including its
  // underside. It can be used for tendon, rolled leather and exposed bone.
  function tube(points,radii,bn,area,ink=0xffffff,n=6,quality=small,light=0){
    const frames=points.map((p,i)=>{
      const t=points[Math.min(i+1,points.length-1)].clone().sub(points[Math.max(0,i-1)]).normalize()
      let b=xyz(0,0,1);if(Math.abs(t.z)>.84)b=xyz(1,0,0)
      b.addScaledVector(t,-b.dot(t)).normalize()
      return [b,t.clone().cross(b).normalize()]
    })
    grid(points.length-1,n,(v,u,j)=>{
      const a=u*TAU,p=points[j].clone().addScaledVector(frames[j][0],radii[j]*Math.cos(a)).addScaledVector(frames[j][1],radii[j]*Math.sin(a))
      return {p,uv:painted(area,u,v),bone:bn,ink,light}
    },quality)
  }
  // Bone and plate ornaments are closed solids of revolution.
  function shell(center,shape,rx,ry,rz,bn,area,{n=14,tilt=0,ink=0xffffff,quality=medium,rim=0}={}){
    grid(shape.length-1,n,(v,u,j)=>{
      const a=u*TAU,[y,r]=shape[j],x=rx*r*Math.sin(a)
      return {p:xyz(center.x+x,center.y+y*ry-x*tilt,center.z+rz*r*Math.cos(a)),uv:painted(area,u,v),bone:bn,ink:rim&&j===1?rim:ink}
    },quality)
  }
  const torso=giant?[
    [.405,.110,.083,.060],[.47,.146,.102,.087],[.54,.146,.102,.095],[.595,.152,.112,.093],
    [.66,.146,.119,.098],[.71,.160,.132,.113],[.762,.176,.131,.130],[.813,.179,.118,.135],
    [.845,.167,.093,.12],[.873,.126,.065,.100],[.90,.075,.048,.066],[.93,.042,.040,.035]
  ]:[
    [.420,.080,.060,.054],[.49,.095,.066,.069],[.556,.092,.060,.067],[.603,.081,.059,.057],
    [.653,.077,.072,.064],[.712,.097,.087,.078],[.758,.112,.091,.087],[.795,.117,.075,.085],
    [.826,.105,.054,.074],[.851,.071,.040,.059],[.876,.036,.036,.043],[.908,.031,.035,.028]
  ]
  function chest(t,a){
    const [width,breast,back]=section(torso,t),sn=Math.sin(a),cs=Math.cos(a)
    const x=width*sn+(giant?-.005:0),zc=.042*ramp(.53,.90,t)
    let rz=cs>=0?breast:back
    if(cs>0){
      const pec=swell(Math.abs(x)-(giant?.079:.052),giant?.052:.033)*swell(t-.778,.043)
      const groove=swell(x,.013)*swell(t-.756,.066)
      const belly=swell(Math.abs(x)-.031,.024)*swell(t-.657,.083)
      rz+=(giant?.032:.015)*pec-.009*groove+.009*belly
    }else rz+=.015*swell(Math.abs(x)-.060,.031)*swell(t-.782,.060)-.011*swell(x,.012)*swell(t-.715,.12)
    return xyz(x,t,zc+rz*Math.sign(cs)*Math.abs(cs)**.85)
  }
  const limbIslands=[[448,108],[8,124],[468,240],[232,504],[8,676],[444,716],[468,988],[392,1020]]
  function mainSkin(chart,facets,head,fn,limb=-1,originalMin=chart[0]){
    // Separate UV islands cover both temples/flanks with blended oblique
    // views. They join the front and the back at the identical pixel sample.
    const lateral=limb>=0?4:head?8:6,rear=limb>=0?7:head?10:9
    const sectors=[[-.92,.92,facets],[.92,Math.PI-.92,lateral],[Math.PI-.92,Math.PI+.92,rear],[Math.PI+.92,TAU-.92,lateral]]
    const rows=chart.length-1,bases=[]
    for(let i=0;i<4;i++){
      const [a0,a1,cols]=sectors[i]
      bases.push(grid(rows,cols,(v,u,j)=>{
        const a=mix(a0,a1,u),t=chart[j],q=fn(a,v,t,i!==2)
        if(i===1||i===3){
          const rect=limb>=0?[...limbIslands[limb*2+(i===1?1:0)],36,128]:head?(i===1?[8,24,96,96]:[400,8,96,96]):(i===1?[8,1020,92,232]:[400,380,92,232])
          const [x,y,w,h]=rect,sy=limb>=0?(chart.at(-1)-t)/(chart.at(-1)-originalMin):head?(1.003-t)/.135:(.932-t)/.527
          q.uv=[(x+4+(w-9)*(i===1?u:1-u))/512,1-(y+4+(h-9)*clamp(sy,0,1))/1280]
        }
        return q
      },limb>=0?[[1,1],[.62,.68],[.41,.47],[.34,.40]]:solid))
    }
    for(let i=0;i<4;i++)for(let r=0;r<=rows;r++){
      const next=(i+1)%4,cols=sectors[i][2],other=sectors[next][2]
      joinSeams.push(bases[i]+r*(cols+1)+cols,bases[next]+r*(other+1))
    }
  }
  // Each arm and leg has a separate outer and inner side scan. Muscle groups,
  // patella, calf, instep and heel remain in the geometry during articulation.
  for(const [limb,part] of ['arm-1','arm1','leg-1','leg1'].entries()){
    const arm=limb<2,rows=spec[part],side=limb%2?1:-1
    const bot=rows[0][0],top=rows.at(-1)[0]
    const chart=Array.from({length:arm?17:21},(_,i)=>mix(arm?bot+.025:bot,top,i/(arm?16:20)))
    mainSkin(chart,8,false,(a,v,t,front)=>{
      const row=sample(rows,t),r=Math.max(.002,(row[2]-row[1])*.5),sn=Math.sin(a),cs=Math.cos(a)
      const x=(row[1]+row[2])*.5+r*sn
      let rz=arm?clamp(r*.94,.009,giant?.071:.049):clamp(r*.97,.013,giant?.077:.053)
      let zc=arm?.015*ramp(.73,.84,t):.026*(1-ramp(.025,.102,t))
      if(arm){
        rz+=.008*swell(t-.737,.048)*Math.max(cs,0)+.009*swell(t-.698,.055)*Math.max(-cs,0)
        rz+=.004*swell(t-.574,.048)*(1-Math.abs(sn+.30*side)*.35)
      }else{
        rz+=.011*swell(t-.255,.021)*Math.max(cs,0)+.011*swell(t-.192,.047)*Math.max(-cs,0)
        rz+=(cs>0?.046:.012)*(1-ramp(.032,.098,t))
      }
      const p=xyz(x,t,zc+rz*cs),[bone,b,w]=weightsAt(part,t,p.z,p.x)
      return {p,uv:photo(part,t,.5+.5*sn,front),bone,b,w}
    },limb,bot)
  }
  const heights=Array.from({length:25},(_,i)=>mix(torso[0][0],torso.at(-1)[0],i/24))
  mainSkin(heights,18,false,(a,v,t,front)=>({p:chest(t,a),uv:photo('trunk',t,.5+.5*Math.sin(a),front),bone:'hips',b:'body',w:ramp(.48,.635,t)}))
  const eyeY=1-(eye.y-8)/624,mouth=eyeY-.041,chin=eyeY-.062
  const eyeCenter=((eye.left+eye.right)/2-256)/624
  const skull=[[chin-.009,.027,.032,.036],[chin,.033,.048,.039],[mouth-.005,.037,.055,.047],
    [mouth+.003,.036,.051,.048],[eyeY-.025,.043,.053,.052],[eyeY-.012,.050,.054,.057],
    [eyeY,.049,.052,.061],[eyeY+.013,.051,.056,.064],[eyeY+.033,.048,.052,.061],
    [.984,.039,.041,.054],[.996,.022,.027,.032],[1.002,.001,.001,.001]]
  const headScale=giant?1.16:runner?.97:1
  function cranium(t,a){
    const [rx,front,back]=section(skull,t),sn=Math.sin(a),cs=Math.cos(a)
    const x=rx*sn*headScale+eyeCenter,zc=.044+.006*ramp(chin,eyeY,t)
    let z=zc+(cs>0?front:back)*Math.sign(cs)*Math.abs(cs)**.73*headScale
    if(cs>0){
      const xl=(x-eyeCenter)/headScale,orbit=Math.abs(xl)-.0190
      // Recessed orbits, supraorbital ridges, long nose and hollow temples.
      const socket=swell(orbit,.011)*swell(t-eyeY,.008)
      const brow=swell(orbit,.014)*swell(t-eyeY-.010-.13*Math.abs(xl),.0052)
      const cheek=swell(Math.abs(xl)-.032,.010)*swell(t-eyeY+.018,.011)
      const bridge=swell(xl,.0062)*(.007*swell(t-eyeY+.008,.021)+.011*swell(t-eyeY+.024,.006))
      const nostril=swell(Math.abs(xl)-.008,.003)*swell(t-eyeY+.027,.004)
      const nose=bridge+.004*nostril
      const jaw=swell(Math.abs(xl)-.024,.012)*swell(t-chin-.009,.010)
      const open=swell(xl,.026)*swell(t-mouth,.005)
      z+=headScale*cs*(-.0075*socket+.0065*brow+.010*cheek+nose+.006*jaw-.006*open)
    }
    const angle=Math.atan2(sn,cs),da=(Math.abs(angle)-1.74)/.265,dy=(t-eyeY+.012)/.020
    const earR=Math.sqrt(da*da+dy*dy)
    const rim=.011*swell(earR-.76,.19)+.004*swell(da+.15,.27)*swell(dy-.15,.48)-.004*swell(earR,.38)
    return xyz(x+sn*rim,t+(giant?.013:.005),z+cs*rim)
  }
  const levels=Array.from({length:23},(_,i)=>mix(chin-.009,1.002,i/22))
  levels.push(mouth-.0038,mouth+.0038,eyeY-.0065,eyeY,eyeY+.010,eyeY-.024)
  levels.sort((a,b)=>a-b)
  mainSkin(levels,24,true,(a,v,t,front)=>{
    const jawWeight=(1-ramp(mouth-.002,mouth+.006,t))*ramp(-.22,.54,Math.cos(a))
    return {p:cranium(t,a),uv:photo('trunk',t,.5+.5*Math.sin(a),front),bone:'head',b:'jaw',w:jawWeight}
  })
  // Form the lid around each photographed cornea. Both the palpebral rim and
  // scarred brow project away from the forehead as the head turns in profile.
  for(const pupil of [eye.left,eye.right]){
    const point=(pixel,y)=>{
      const t=1-(y-8)/624,row=sample(spec.trunk,t),nx=(pixel-256)/624
      const sn=clamp((2*nx-row[1]-row[2])/(row[2]-row[1]),-.97,.97)
      return cranium(t,Math.asin(sn))
    }
    grid(4,18,(v,u)=>{
      const a=u*TAU,ca=Math.cos(a),sa=Math.sin(a),r=.24+.89*v
      const pixel=pupil+(eye.radius*1.61)*ca*r,y=eye.y+(eye.radius*1.02)*sa*r
      const p=point(pixel,y),rim=.0019*swell(v-.62,.20)+.0033*(1-v)**2
      p.z+=rim+.0002
      return {p,uv:[pixel/512,1-y/1280],bone:'head'}
    },fine)
  }
  const mouthZ=cranium(mouth,0).z,bite=giant?.028:.020
  const tooth=[[0,.02],[.25,.74],[.82,1],[1,.14]]
  for(let k=-2;k<=2;k++){
    if((runner&&k===-1)||(!runner&&!giant&&k===1))continue
    const x=k*bite*.32,top=mouth+.001+.0011*Math.abs(k)
    shell(xyz(eyeCenter+x,top-.007+(giant?.013:.005),mouthZ+.002-.004*Math.abs(k)),tooth,.0025,.0048+.001*(k===2),.0018,'head',bone,{n:5,quality:fine,ink:0xada494})
  }
  // Body-wrapping raised garments have front, back, lip, lining and physical thickness.
  function wrap(tAt,half,area,ink,bn='body',span=[-Math.PI,Math.PI],lift=.008,photoFront=false){
    const rings=[[0,-1],[.86,-1],[1,-.86],[1,0],[1,.88],[.84,1],[0,1]]
    // A material boundary always gets its own vertices, preventing a strip
    // of interpolation across distant atlas islands along the side seam.
    const ranges=photoFront?[[span[0],-.92,false,9],[-.92,.92,true,10],[.92,span[1],false,9]]:[[span[0],span[1],false,28]]
    for(const [start,end,photoPanel,n] of ranges)grid(6,n,(v,u,j)=>{
      const a=mix(start,end,u),t=tAt(a)+half*rings[j][1],p=chest(t,a),out=.001+lift*rings[j][0]
      p.x+=Math.sin(a)*out;p.z+=Math.cos(a)*out
      const uv=photoPanel?photo('trunk',t,.5+.5*Math.sin(a),true):painted(area,u,v)
      return {p,uv,ink:j===1||j===5?0xe4d2b9:ink,bone:bn,b:'body',w:bn==='body'?0:ramp(.48,.635,t)}
    },medium)
  }
  // Rib shafts curve behind the raised sternum and under the side of the ribcage.
  for(const s of [-1,1])for(let k=0;k<(giant?0:4);k++){
    const pts=[],rad=[],t=.786-.022*k
    for(let i=0;i<=9;i++){
      const u=i/9,a=s*mix(.085,giant?1.82:runner?1.72:1.05,u)
      const p=chest(t-.024*Math.sin(u*Math.PI)+.006*u,a),offset=-.001
      p.x+=Math.sin(a)*offset;p.z+=Math.cos(a)*offset;pts.push(p)
      rad.push((giant?.0070:.0045)*(.15+.85*Math.sin(Math.PI*u)**.66))
    }
    tube(pts,rad,'body',giant?raw:bone,giant?0xcab6b0:runner?0xbca98f:0xd6c5a8,7,small)
  }
  // Seven independently folded panels leave openings around the moving legs.
  function skirt(count,top,end,palette){
    for(let j=0;j<count;j++){
      const center=TAU*j/count+.12,half=Math.PI/count*1.11
      const low=end+.038*Math.sin(j*2.41)
      for(let side=0;side<2;side++)grid(6,6,(v,u)=>{
        const a=center+half*(u*2-1)*(1.07-.08*v),sn=Math.sin(a),cs=Math.cos(a)
        const notch=.021*(.5+.5*Math.sin(u*16+j)**3)+.011*(Math.abs(u-.5)*2)**3
        const t=mix(low+notch,top,v)
        const w=(giant?.162:.101)*(1+.19*(1-v))
        const depth=(giant?.123:.077)*(1+.44*(1-v))
        const fold=(.0045+.007*(1-v))*Math.sin(u*TAU*1.4+j*.8)+.003*Math.cos(a*7)
        const d=fold-side*.0045
        const p=xyz((w+d)*sn,t,(depth+d)*cs+.013)
        // Sampling the matching panels retains their frayed weave on both sides.
        const front=Math.cos(center)>=0,tx=clamp(.5+.48*sn,.025,.975)
        const uv=photo('trunk',mix(.417,top,v),tx,front)
        return {p,uv,ink:side?0x969084:palette[j%palette.length],bone:'hips'}
      },side?[[1,1],[.50,.5],null,null]:medium)
    }
  }
  const plate=[[-.50,.20],[-.49,.92],[-.42,1],[-.31,.98],[.11,.91],[.40,.63],[.48,.23],[.49,.02]]
  if(giant){
    skirt(8,.577,.349,[0xe3d4af,0xc4bfaa,0xe2dfc4])
    const strapHeight=a=>{
      const x=Math.sin(a)
      return .780+.146*x-.044*x*x
    }
    wrap(strapHeight,.013,hide,0xffffff,'body',[-Math.PI,Math.PI],.007,true)
    // Three overlapping forged lames. Each has a dished crown and rolled lower lip.
    for(let i=0;i<3;i++){
      const x=.154+i*.018,y=.851-i*.031,z=.019-i*.0014
      shell(xyz(x,y,z),plate,.081-i*.008,.063-i*.005,.087-i*.007,'arm1',iron,
        {n:20,tilt:.30,ink:[0xebedf0,0xcbd0da,0xced0d7][i],rim:0xddceac})
      for(const angle of [-.77,.12,1.06,2.11]){
        const a=angle,point=xyz(x+.94*(.081-i*.008)*Math.sin(a),y-.017-.019*Math.sin(a),z+.94*(.087-i*.007)*Math.cos(a))
        shell(point,plate,.006,.012,.006,'arm1',bone,{n:6,ink:0xddc78d,quality:fine})
      }
    }
    // A knee is free to flex between a dished cuisse and a tapered greave.
    // Their rolled lips wrap the forward shin and leave the calf exposed.
    for(const [part,lo,hi] of [['thigh-1',.280,.421],['shin-1',.108,.236]]){
      const rim=[[0,.012],[.06,.004],[.12,.009],[.20,.003],[.74,.003],[.88,.008],[.96,.004],[1,.011]]
      grid(7,17,(v,u,j)=>{
        const a=(u*2-1)*1.66,cs=Math.cos(a),sn=Math.sin(a)
        const leading=(.015+.011*(part==='thigh-1'))*Math.max(0,cs)
        const t=mix(lo+leading,hi+leading*.73,v),row=sample(spec['leg-1'],t)
        const rx=Math.max(.015,(row[2]-row[1])*.5),center=(row[1]+row[2])*.5
        const rz=Math.min(rx*.97,.077),d=.004+rim[j][1]+.007*swell(a,.19)
        return {p:xyz(center+(rx+d)*sn,t,(rz+d)*cs),uv:painted(iron,u,v),bone:part,ink:j===1||j===6?0xa0a6a8:0xeeedef}
      },medium)
    }
    for(let k=0;k<3;k++){
      const a=-.81-k*.34,p=chest(.825+.025*Math.sin(k),a)
      const end=p.clone().add(xyz(-.026,.045+.012*(k%2),.005))
      tube([p,p.clone().lerp(end,.27),end],[.012,.011,.0004],'body',bone,0xc9ba9f,7,small)
    }
  }else if(runner){
    skirt(6,.568,.405,[0xdce0e4,0xc6bbb2])
    wrap(a=>.765+.067*Math.sin(a),.009,hide,0xe0d9d6,'body',[-Math.PI,Math.PI],.006,true)
    wrap(a=>.672+.035*Math.sin(a+.4),.010,hide,0xd8a295,'body',[-Math.PI,Math.PI],.006,true)
    // A cobalt half-mantle lies across one shoulder and lifts over the back.
    grid(8,15,(v,u)=>{
      const a=mix(.41,2.95,u),t=mix(.755-.034*Math.sin(a)**2+.014*Math.cos(a*2.2)+.011*Math.sin(u*18),.863-.019*Math.cos(a),v)
      const p=chest(t,a),d=.017+.048*Math.sin(a)**2+.007*Math.sin(u*22+v*2)
      p.x+=d*Math.sin(a);p.z+=d*Math.cos(a)
      return {p,uv:painted(cloth,u,v),bone:'body'}
    },medium)
  }else{
    skirt(7,.572,.369,[0xc7c1ad,0xc0cbbb,0xe0d3c0])
    // An open quilted vest has two independent rolled lapels framing the ribs.
    for(const s of [-1,1]){
      for(let panel=0;panel<3;panel++)grid(11,panel===1?5:7,(v,u)=>{
        const cut=.19+.45*ramp(.67,.83,mix(.534,.840,v))
        const edge=[cut,.92,Math.PI-.92,Math.PI],a=s*mix(edge[panel],edge[panel+1],u)
        const t=mix(.527+.013*Math.sin(Math.abs(a)*3+s),.834+.008*Math.cos(a),v),p=chest(t,a)
        const thick=.006+.005*Math.sin(a*6+v*.4)**2+.004*swell(Math.abs(a)-cut,.10)
        p.x+=Math.sin(a)*thick;p.z+=Math.cos(a)*thick
        let uv=photo('trunk',t,.5+.5*Math.sin(a),panel===0)
        if(panel===1){
          const rect=s>0?[8,1020,92,232]:[400,380,92,232]
          uv=painted(island(rect),u,(.932-t)/.527)
        }
        return {p,uv,ink:0xf4e4dd,bone:'body'}
      },medium)
      const pts=[],r=[]
      for(let i=0;i<8;i++){const t=mix(.535,.834,i/7),a=s*(.19+.45*ramp(.67,.83,t));const p=chest(t,a);p.x+=Math.sin(a)*.013;p.z+=Math.cos(a)*.013;pts.push(p);r.push(i===0||i===7?.002:.004)}
      tube(pts,r,'body',hide,0xc8a58b,6,small)
    }
  }
  wrap(()=>giant?.612:.548,giant?.021:.016,hide,0xffffff,'hips',[-Math.PI,Math.PI],.009,giant)
  // Buckle, tongue and keeper stand proud of the belt from any angle.
  const by=giant?.613:.549,bz=chest(by,0).z+.017,bw=giant?.036:.027
  const buckle=[[-.82,-1],[-1,-.57],[-1,.63],[-.72,1],[.78,1],[1,.58],[1,-.62],[.73,-1],[-.82,-1]].map(([x,y])=>xyz(x*bw,by+y*.014,bz))
  tube(buckle,buckle.map(()=>.0036),'hips',bone,0xe5b778,6,small)
  // Bind the wrist end of each hand at the actual forearm centreline; the
  // knuckles and hooked fingertips follow the continuation of the ulna.
  for(const side of [-1,1]){
    const part='arm'+side,t=spec[part][0][0],w0=sample(spec[part],t+.029),w1=sample(spec[part],t+.081)
    const base=xyz((w0[1]+w0[2])*.5,t+.029,.0005)
    const forward=xyz(base.x-(w1[1]+w1[2])*.5,-.052,.001).normalize()
    const front=xyz(0,0,1),across=forward.clone().cross(front).normalize(),f=giant?1.19:1
    const at=(l,w,z)=>base.clone().addScaledVector(forward,l*f).addScaledVector(across,w*f).addScaledVector(front,z*f)
    const ps=[[-.012,.56],[0,.69],[.014,.98],[.030,1],[.042,.79],[.047,.21]]
    grid(5,12,(v,u,j)=>{
      const [l,r]=ps[j],a=u*TAU
      const breadth=(.0158+.002*v)*r,back=(.0105-.001*v)*r
      const dorsal=.0019*Math.max(0,Math.cos(a))*Math.sin(3*a+1.4)**4
      return {p:at(l,breadth*Math.sin(a),back*Math.cos(a)+dorsal),uv:painted(raw,u,v),bone:'fore'+side}
    },small)
    for(let finger=0;finger<4;finger++){
      const dx=(finger-1.5)*.0076,ln=.022+.007*Math.cos((finger-1)*.8)
      tube([at(.037,dx,0),at(.049,dx*1.12,.0015),at(.047+ln*.68,dx*1.19,.008),at(.049+ln,dx*1.12,.016)],
        [.0044,.0041,.0032,.0009].map(v=>v*f),'fore'+side,raw,0xd2c2b5,5,fine)
    }
    tube([at(.014,.013*side,.002),at(.024,.023*side,.005),at(.035,.024*side,.013),at(.041,.020*side,.019)],
      [.0055,.005,.0035,.0015].map(v=>v*f),'fore'+side,raw,0xcfbdaf,5,small)
  }
  return lod
}
