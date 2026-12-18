import * as T from 'three'
import {landmarks,chamberOf} from './orreryLandmarks.js'

const tau = 2 * Math.PI
const {sin,cos,abs,sqrt} = Math

// Painted in metres. Circular courses of cut stone continue under the walls,
// so the edges and sight lines of a court never depend on a texture seam.
function pavement(size, rand, regions) {
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=size
  const c=canvas.getContext('2d')
  c.scale(size/48,size/48)
  c.translate(24,24)
  c.fillStyle='#142a3e'
  c.fillRect(-24,-24,48,48)

  function band(radius,width,color) {
    c.beginPath()
    c.arc(0,0,radius,0,tau)
    c.strokeStyle=color
    c.lineWidth=width
    c.stroke()
  }
  function course(r,dr,n,tones) {
    const step=tau/n, skew=step*rand()
    for(let i=0;i<n;i++){
      const a=step*i+skew,b=a+step
      c.beginPath()
      c.arc(0,0,r+dr,a,b)
      c.arc(0,0,r,b,a,true)
      c.closePath()
      c.fillStyle=tones[Math.floor(rand()*tones.length)]
      c.fill()
      c.strokeStyle='#0f2436'
      c.lineWidth=.034
      c.stroke()
      c.beginPath()
      c.arc(0,0,r+.028,a+.036/r,b-.036/r)
      c.strokeStyle='rgba(182,229,215,.35)'
      c.lineWidth=.017
      c.stroke()
    }
  }
  const teal=['#2f6573','#3e727d','#28576a','#437987','#346071','#345f6d','#295466']
  const lapis=['#273e59','#24465d','#1e3549','#344d63','#21405a']
  const gold='#d5a564',pale='#ffe3a5',bronze='#88653d',ink='#142439'
  c.save()
  c.translate(0,2)
  for(let i=0;i<39;i++)course(.1+i*.9,.9,Math.max(8,Math.round((i+1)*.54)*8),i%6<2?lapis:teal)
  c.restore()

  // Individual workshops have their own marquetry under the shared dial
  // system. Bake all six into this same map so they cost no extra draws.
  function inlay(tint,width=.032){
    c.strokeStyle=tint;c.lineWidth=width;c.stroke()
  }
  function pin(x,z,tint,r){
    c.beginPath();c.arc(x,z,r,0,tau)
    c.fillStyle=tint;c.fill()
  }
  const washes=['#451d7ba8','#4aada996','#701f33a8','#046678aa','#6d3b2de6','#231730ad']
  regions.forEach(({x,z,w,d},room)=>{
    c.save();c.translate(x,z)
    c.beginPath();c.rect(-w/2,-d/2,w,d);c.clip()
    c.fillStyle=washes[room];c.fillRect(-w/2,-d/2,w,d)
    if(room===0){
      // Gilt weft on indigo. The threads drift toward the loom in pairs.
      for(let i=-15;i<=15;i++)for(const side of [-1,1]){
        c.beginPath()
        for(let j=0;j<=36;j++){
          const u=j/36-.5
          c.lineTo(u*w,i*.836+side*.553*sin(15*u+i*.145))
        }
        inlay(side===1?'#ffb76469':'#d583ee7d',.049)
      }
    }else if(room===1){
      // Fans of glass tesserae echo the fluting of the shell.
      for(let i=-7;i<7;i++)for(let j=-6;j<=6;j++){
        const u=i*1.175,v=j*1.984+(i%2)*.992
        for(const r of [.614,.846,1.032]){
          c.beginPath();c.arc(u,v,r,-1.29,1.29)
          inlay(r===1.032?'#ffcbcb95':'#8ce9d18c',.041)
        }
        pin(u+.405,v,'#fff6cd8c',.071)
      }
    }else if(room===2){
      // The chart of wandering stars, inlaid in a dark wine-red floor.
      for(let i=0;i<8;i++){
        const stars=[]
        c.beginPath()
        for(let j=0;j<6;j++){
          const u=-6.4+2.55*j+.54*sin(i*3+j*2.17)
          const v=-7+2*i+.81*cos(i*2+j*3.816)
          c.lineTo(u,v)
          stars.push([u,v])
        }
        inlay('#ffab6066',.044)
        for(const [u,v] of stars){
          pin(u,v,'#fcab6287',.142);pin(u,v,'#fcddac',.065)
        }
      }
    }else if(room===3){
      c.translate(-1.5,1)
      for(let i=0;i<60;i++){
        c.rotate(tau/60)
        c.fillStyle=i%5?'#9cdcec66':'#fed79d8c'
        for(let j=0;j<=3;j++)c.fillRect(-.035,4.3+j*1.58,.07,i%5?.41:1.18)
      }
      for(let i=0;i<4;i++)band(5.71+i*1.58,.046,'#bde9d76b')
    }else if(room===4){
      for(let j=-7;j<8;j++){
        const y=j*.681
        for(let i=-5;i<=4;i++){
          const u=(i+(j%2)*.5)*5.82
          c.fillStyle=['#a86d4841','#2b183928','#b2836433'][(i+j*2+30)%3]
          c.fillRect(u,y,5.82,.681)
          c.strokeStyle='#291a249e';c.lineWidth=.046;c.strokeRect(u,y,5.82,.681)
          for(const a of [.14,5.68])for(const b of [.154,.527])pin(u+a,y+b,'#d9a76ba6',.049)
          for(let k=0;k<4;k++){
            c.beginPath()
            const v=y+.102+k*.151
            c.moveTo(u,v);c.bezierCurveTo(u+2,v+.19*sin(i+j+k),u+4,v-.17*cos(j*2+k),u+5.82,v)
            inlay('#2a132331',.024)
          }
        }
      }
    }else{
      c.translate(0,3)
      for(let i=0;i<48;i++){
        c.rotate(tau/48)
        c.beginPath();c.moveTo(-.215,4.2);c.lineTo(.215,4.2);c.lineTo(0,i%2?9.25:17);c.closePath()
        c.fillStyle=i%2?'#c7935738':'#e5ad5c55';c.fill()
        inlay('#e5ad5c52')
      }
    }
    c.restore()
  })

  function rim(r,n) {
    band(r,.46,ink)
    band(r,.36,bronze)
    band(r,.27,'#20394b')
    band(r-.18,.032,pale)
    band(r+.12,.034,gold)
    c.save()
    for(let i=0;i<n;i++){
      c.rotate(tau/n)
      c.fillStyle=i%4?gold:pale
      c.fillRect(i%4?-.017:-.034,r-.13,i%4?.034:.068,i%4?.105:.235)
    }
    c.restore()
  }
  // A two-tone mariner's star, with a luminous edge on the sunward facet.
  function star(radius,n) {
    c.save()
    for(let i=0;i<n;i++){
      c.rotate(tau/n)
      const l=radius*(i%2?1:.64), w=radius*1.65/n
      for(const side of [-1,1]){
        c.beginPath()
        c.moveTo(0,0)
        c.lineTo(side*w,w*1.85)
        c.lineTo(0,l)
        c.closePath()
        c.fillStyle=side<0?'#32545b':bronze
        c.strokeStyle=side<0?gold:pale
        c.lineWidth=.034
        c.fill()
        c.stroke()
      }
    }
    c.restore()
  }
  function dial(x,z,r,n) {
    c.save()
    c.translate(x,z)
    band(r-.46,.86,'#1e4257')
    course(r-.78,.46,n*4,teal)
    rim(r,n*8)
    band(r-.78,.08,gold)
    band(r*.59,.04,gold)
    band(r*.57,.025,pale)
    for(let i=0;i<n;i++){
      c.rotate(tau/n)
      // Each petal is a pair of intersecting orbital arcs.
      c.beginPath()
      c.moveTo(0,r*.15)
      for(const s of [1,-1]){
        c.bezierCurveTo(s*r*.23,r*(s>0?.37:.58),s*r*.04,r*(s>0?.58:.37),0,r*(s>0?.75:.15))
      }
      c.lineWidth=.04
      c.strokeStyle='#ab905e'
      c.stroke()
      c.beginPath()
      c.arc(0,r-.55,i%2?.07:.13,0,tau)
      c.fillStyle=i%2?'#8fd9cb':pale
      c.fill()
    }
    star(r*.74,n)
    band(r*.185,.105,gold)
    band(r*.185,.04,ink)
    c.restore()
  }

  // The equatorial scale is visible as a pair of gilded lanes from spawn.
  // Reserve the dial faces so the larger rings stop at their brass rims.
  const dials=[[0,2,5.45,16],[0,-12,4.55,16],[0,19,3.7,12]]
  for(const side of [-1,1])dials.push([16*side,4,3.92,12],[15*side,-14,4.1,12])
  c.save()
  c.beginPath()
  c.rect(-24,-24,48,48)
  for(const [x,z,r] of dials){
    c.moveTo(x+r,z)
    c.arc(x,z,r,0,tau)
  }
  c.clip('evenodd')
  c.translate(0,2)
  for(const r of [7.25,9.5,19.75]){
    rim(r,Math.round(r*4)*8)
    band(r-.39,.055,gold)
    band(r+.39,.055,gold)
    for(let i=0;i<24;i++){
      c.rotate(tau/24)
      c.save()
      c.translate(0,r)
      band(.28,.56,ink)
      band(.52,.07,gold)
      star(.47,8)
      c.restore()
    }
  }
  c.restore()
  for(const args of dials)dial(...args)
  for(const r of [22.4,22.55,23.1,23.24]){
    c.strokeStyle=gold
    c.lineWidth=.067
    c.strokeRect(-r,-r,2*r,2*r)
  }
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=size>1024?8:4
  return map
}

// Periodic fBm. Reuse a single small tile for marble veins, tarnish and
// the slopes of crossing ripples. No simulation or render target per eye.
function grain(rand) {
  const n=256, h=new Float32Array(n*n)
  for(let f=4;f<=n;f*=2){
    const lattice=Float32Array.from({length:f*f},()=>rand()-.5)
    const weight=Math.pow(4/f,.72)
    for(let y=0;y<n;y++){
      const v=y*f/n,j=v|0,t=(v-j)**2*(3-2*(v-j)),k=(j+1)%f
      for(let x=0;x<n;x++){
        const u=x*f/n,i=u|0,s=(u-i)**2*(3-2*(u-i)),l=(i+1)%f
        h[x+y*n]+=weight*((1-t)*((1-s)*lattice[i+j*f]+s*lattice[l+j*f])+t*((1-s)*lattice[i+k*f]+s*lattice[l+k*f]))
      }
    }
  }
  const pixels=new Uint8ClampedArray(n*n*4)
  for(let i=0;i<n*n;i++){
    const j=i*4
    pixels[j]=128+680*(h[(i&~255)+((i+1)&255)]-h[i])
    pixels[j+1]=128+680*(h[(i+n)%(n*n)]-h[i])
    pixels[j+2]=128+188*h[i]
    pixels[j+3]=255
  }
  const map=new T.DataTexture(new Uint8Array(pixels.buffer),n,n)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.needsUpdate=true
  return map
}

function makeFloor(scene,layout,lite,texture,clock,rand) {
  const cells=lite?48:72
  const geo=new T.PlaneGeometry(48,48,cells,cells).rotateX(-Math.PI/2)
  const pos=geo.attributes.position
  // Contact shade persists on hardware with shadow maps disabled. Gather a
  // shallow layer of seawater at the base of each wall and in the two gutters.
  const fields=new Float32Array(pos.count*2)
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i)
    let nearest=24-Math.max(abs(x),abs(z))
    for(const b of layout.blocks){
      const dx=Math.max(0,abs(x-b.x)-b.w/2),dz=Math.max(0,abs(z-b.z)-b.d/2)
      nearest=Math.min(nearest,sqrt(dx*dx+dz*dz))
    }
    const r=Math.hypot(x,z-2)
    const pool=Math.min(nearest,abs(8.4-r)*1.6,abs(18.6-r)*1.7)
    fields[2*i]=.34+.66*T.MathUtils.smoothstep(nearest,-.15,1.32)
    fields[2*i+1]=.63*(1-T.MathUtils.smoothstep(pool,.2,1.25))
  }
  geo.setAttribute('coast',new T.BufferAttribute(fields,2))
  const mat=new T.MeshStandardMaterial({map:pavement(lite?1024:2048,rand,layout.regions),roughness:.48,metalness:.12})
  mat.saltMap=texture
  mat.customProgramCacheKey=()=>'orrery tide'
  mat.onBeforeCompile=s=>{
    s.uniforms.tideClock=clock
    s.uniforms.saltMap={value:texture}
    s.vertexShader='attribute vec2 coast; varying vec2 tide;\n'+s.vertexShader.replace(
      '#include <uv_vertex>','#include <uv_vertex>\ntide=coast;')
    s.fragmentShader='varying vec2 tide; uniform sampler2D saltMap; uniform float tideClock;\n'+s.fragmentShader
      .replace('#include <map_fragment>',`
        #include <map_fragment>
        vec2 p=vec2(vMapUv.x-.5,.5-vMapUv.y)*48.;
        vec3 salt=texture2D(saltMap,p*.27).rgb;
        vec3 tile=texture2D(saltMap,p*1.71).rgb;
        vec2 drift=vec2(tideClock*.026,tideClock*.048);
        vec3 sea=texture2D(saltMap,p*vec2(.15,.34)+drift).rgb;
        vec3 foam=texture2D(saltMap,p*vec2(.38,.83)-drift.yx).rgb;
        float flood=smoothstep(.54,.67,tide.y+.67*salt.b+.05*sea.b);
        float brass=smoothstep(.05,.3,diffuseColor.r-diffuseColor.b);
        float caustic=1.-smoothstep(.015,.088,abs(sea.b+.34*foam.b-.71));
        diffuseColor.rgb*=tide.x*(.55+tile.b*.56+salt.b*.42);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.54,.92,.99),flood);
        diffuseColor.rgb+=vec3(.007,.087,.092)*flood*caustic*tide.x;
      `)
      .replace('#include <roughnessmap_fragment>',`
        float roughnessFactor=mix(.51-.2*brass+.18*(salt.b-.5),.17,flood);`)
      .replace('#include <metalnessmap_fragment>',`
        float metalnessFactor=.09+brass*.34;`)
      .replace('#include <normal_fragment_maps>',`
        vec2 wave=mix((tile.rg-.5)*.2,(sea.rg+foam.rg-1.)*vec2(.14,.26),flood);
        vec3 up=normalize(vec3(wave.x,1.,wave.y));
        normal=mat3(viewMatrix)*up;
      `)
      .replace('#include <opaque_fragment>',`
        // A broken trail of eclipse fire lies between the eye and the north.
        vec3 ray=reflect(normalize(vec3(p.x,0.,p.y)-cameraPosition),up);
        float rim=pow(1.-clamp(ray.y,0.,1.),3.);
        float sun=max(0.,dot(ray,normalize(vec3(-.18,.255,-1.))));
        float flare=pow(sun,62.)*.18+pow(sun,510.)*1.12;
        float curtain=pow(max(0.,1.-abs(ray.y-.3)),5.)*(.5+.5*sin(ray.x*14.+sea.b));
        outgoingLight+=tide.x*(.25+.75*flood)*(
          vec3(1.,.52,.21)*flare+rim*vec3(.24,.21,.37)+
          vec3(.045,.21,.25)*curtain+vec3(.007,.042,.066)*flood);
        outgoingLight+=brass*tide.x*vec3(.094,.047,.019);
        #include <opaque_fragment>
      `)
  }
  const floor=new T.Mesh(geo,mat)
  floor.name='The tide calendar'
  floor.receiveShadow=true
  scene.add(floor)
}

const pearl=0xe4decf, limestone=0xb8ccd2, slate=0x507582, dark=0x173748
const brass=0xe4a657, gilt=0xffd68b, verdigris=0x337878
const aqua=0x7cfff1, candle=0xffde8d

// Draw the masonry in a local vertical plane. Each court shares one indexed
// mesh instead of creating a scene node for every voussoir and length of wire.
function workshop(scene,grainMap,lite,clock) {
  const colors=new Map()
  function batch(){
    return {positions:[],colors:[],indices:[],uv:[]}
  }
  const structure=batch(),jewels=batch(),botany=batch()
  const orbits=[]
  let ox=0, oz=0, ux=1, uz=0, speed=0
  function track(rate){
    speed=rate
  }
  function at(x,z,angle=0) {
    ox=x; oz=z; ux=cos(angle); uz=sin(angle)
  }
  function point(buffer,p,tint){
    const [x,y,z]=p
    buffer.positions.push(ox+ux*x-uz*z,y,oz+uz*x+ux*z)
    let rgb=colors.get(tint)
    if(!rgb){
      rgb=new T.Color(tint)
      colors.set(tint,rgb)
    }
    buffer.colors.push(rgb.r,rgb.g,rgb.b)
    if(buffer===jewels)orbits.push(ox,oz,speed)
  }
  function quad(tint,a,b,c,d){
    const buf=(speed||tint===aqua||tint===candle)?jewels:structure
    const k=buf.positions.length/3
    point(buf,a,tint); point(buf,b,tint); point(buf,c,tint)
    buf.indices.push(k,k+1,k+2)
    if(d){
      point(buf,d,tint)
      buf.indices.push(k,k+2,k+3)
    }
  }
  function spray(tint,x,y,z,w,h,angle,lean) {
    const k=botany.positions.length/3
    const a=cos(angle)*w*.5, b=sin(angle)*w*.5
    point(botany,[x-a,y,z-b],tint)
    point(botany,[x+a,y,z+b],tint)
    point(botany,[x+a*.44+lean,y-h,z+b*.44],tint)
    point(botany,[x-a*.44+lean,y-h,z-b*.44],tint)
    botany.indices.push(k,k+1,k+2,k,k+2,k+3)
    botany.uv.push(0,1,1,1,1,0,0,0)
  }
  function box(tint,x,y,z,w,h,d){
    const B=y-h/2,T=y+h/2,L=x-w/2,R=x+w/2,N=z-d/2,F=z+d/2
    const a=[L,B,N],b=[R,B,N],c=[R,B,F],d1=[L,B,F]
    const e=[L,T,N],f=[R,T,N],g=[R,T,F],h1=[L,T,F]
    quad(tint,a,b,f,e);quad(tint,c,d1,h1,g)
    quad(tint,b,c,g,f);quad(tint,d1,a,e,h1)
    quad(tint,e,f,g,h1);quad(tint,d1,c,b,a)
  }
  function lathe(x,z,sides,profile,fluting=0){
    let previous,previousRadius
    for(const [y,r,tint] of profile){
      const ring=[]
      for(let i=0;i<sides;i++){
        const a=(i+.5)*tau/sides,rad=r*(i%2?1-fluting:1)
        ring.push([x+cos(a)*rad,y,z+sin(a)*rad])
      }
      if(previous)for(let i=0;i<sides;i++){
        const j=(i+1)%sides
        if(!r)quad(tint,previous[i],previous[j],ring[i])
        else if(!previousRadius)quad(tint,previous[i],ring[j],ring[i])
        else quad(tint,previous[i],previous[j],ring[j],ring[i])
      }
      previous=ring;previousRadius=r
    }
  }
  function gem(tint,x,y,z,r,h){
    lathe(x,z,lite?4:6,[[y-h*.5,0],[y,r,tint],[y+h*.5,0,tint]])
  }
  // A free-standing ribbon in the local xy plane.
  function wire(tint,z,points,width){
    let a,b
    for(let i=0;i<points.length;i++){
      const [x,y]=points[i],p=points[Math.max(0,i-1)],q=points[Math.min(points.length-1,i+1)]
      const dx=q[0]-p[0],dy=q[1]-p[1],s=width*.5/Math.hypot(dx,dy)
      const c=[x-dy*s,y+dx*s,z],d=[x+dy*s,y-dx*s,z]
      if(a)quad(tint,a,b,d,c)
      a=c;b=d
    }
  }
  function flush(buf,material,name,shadow){
    if(!buf.indices.length)return
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(buf.positions,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(buf.colors,3))
    if(buf.uv.length)geo.setAttribute('uv',new T.Float32BufferAttribute(buf.uv,2))
    if(buf===jewels)geo.setAttribute('orbit',new T.Float32BufferAttribute(orbits,3))
    geo.setIndex(buf.indices)
    geo.computeVertexNormals()
    const mesh=new T.Mesh(geo,material)
    mesh.name=name
    mesh.castShadow=mesh.receiveShadow=shadow
    scene.add(mesh)
    buf.positions.length=buf.colors.length=buf.indices.length=buf.uv.length=0
  }

  const opts={vertexColors:true,side:T.DoubleSide}
  const marble=new T.MeshStandardMaterial({...opts,flatShading:true})
  marble.saltMap=grainMap
  marble.customProgramCacheKey=()=>'orrery marble'
  marble.onBeforeCompile=s=>{
    s.uniforms.saltMap={value:grainMap}
    s.vertexShader='varying vec3 palacePos;\n'+s.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\npalacePos=position;')
    s.fragmentShader='varying vec3 palacePos; uniform sampler2D saltMap;\n'+s.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 p=palacePos.xy+palacePos.z*vec2(.61,.82);
        float strata=texture2D(saltMap,p*vec2(.47,.86)).b;
        vec3 grit=texture2D(saltMap,p*2.6).rgb;
        float seam=smoothstep(.04,.12,abs(strata+grit.b*.2-.68));
        float metal=smoothstep(.10,.32,diffuseColor.r-diffuseColor.b);
        float patina=smoothstep(.08,.67,palacePos.y+.47*strata-.21);
        diffuseColor.rgb*=mix(vec3(.24,.52,.57),vec3(1.),patina);
        diffuseColor.rgb*=(.69+.25*strata+.32*grit.b)*(.81+.19*seam);
      `)
      .replace('#include <roughnessmap_fragment>',`
        float roughnessFactor=.46+.16*strata-.25*metal;`)
      .replace('#include <metalnessmap_fragment>',`
        float metalnessFactor=.04+.5*metal;`)
      .replace('#include <opaque_fragment>',`
        float shell=pow(1.-abs(clamp(dot(normal,normalize(vViewPosition)),-1.,1.)),3.);
        outgoingLight+=diffuseColor.rgb*(.067+.19*metal)+shell*mix(vec3(.034,.099,.13),vec3(.18,.066,.026),metal);
        #include <opaque_fragment>
      `)
  }
  const light=new T.MeshBasicMaterial({...opts,color:new T.Color(1.72,1.62,1.42)})
  // The two moving brass bands pivot about the centre of each instrument,
  // sharing one draw with the inset gems.
  light.onBeforeCompile=s=>{
    s.uniforms.tideClock=clock
    s.vertexShader='attribute vec3 orbit; uniform float tideClock;\n'+s.vertexShader
      .replace('#include <begin_vertex>',`
        #include <begin_vertex>
        if(orbit.z!=0.){
          float a=orbit.z*tideClock;
          vec2 d=position.xz-orbit.xy;
          transformed.xz=orbit.xy+mat2(cos(a),sin(a),-sin(a),cos(a))*d;
          vColor.rgb*=.57;
        }
      `)
  }
  function submit(name){flush(structure,marble,name,true)}
  function finish(rand){
    flush(jewels,light,'Moonstone and amber',false)
    flush(botany,wisteria(rand,clock),'Hanging gardens',false)
  }
  return {at,box,quad,lathe,gem,wire,spray,track,submit,finish}
}

// Each arcade has a continuous sill and a fixed bronze grille. A player can
// see through the grille, but the silhouette is distinct from an open gate.
function arcade(b,shop,lite) {
  const {at,box,quad,wire,lathe,gem}=shop
  const span=Math.max(b.w,b.d),depth=Math.min(b.w,b.d),top=b.h
  const count=Math.max(1,Math.round(span/3)),pitch=(span-.58)/count
  const left=.29-span/2
  at(b.x,b.z,b.d>b.w?tau/4:0)
  box(dark,0,.11,0,span,.22,depth)
  box(limestone,0,.355,0,span-.03,.29,depth-.13)
  box(verdigris,0,.52,0,span,.08,depth-.075)
  box(brass,0,.57,0,span,.04,depth-.02)
  box(pearl,0,.634,0,span,b.d>b.w?.106:.088,depth)
  for(let i=0;i<=count;i++){
    const x=left+i*pitch
    lathe(x,0,lite?6:8,[
      [.65,.31],[.79,.31,slate],[.85,.245,gilt],[1.26,.18,pearl],
      [1.33,.235,brass],[1.42,.24,limestone],[top-.37,.185,pearl],
      [top-.26,.245,brass],[top-.15,.28,limestone],[top-.1,.195,gilt],[top,0,brass]
    ])
    for(const side of [-1,1]){
      gem(brass,x,.355,.313*side,.085,.27)
      gem(aqua,x,.355,.377*side,.023,.14)
    }
  }
  for(let i=0;i<count;i++){
    const x=left+pitch*(i+.5),r=pitch*.5
    const height=top-.12-1.25
    // A pointed arch faces both chambers. The underside follows a sequence
    // of lobes, with a slim gold reveal inset between the two stone faces.
    for(const sign of [-1,1]){
      const inner=[],outer=[]
      const steps=lite?8:16
      for(let j=0;j<=steps;j++){
        const t=j/steps,a=t*tau*.25
        const scallop=.091*abs(sin(t*4*Math.PI))
        inner.push([x+sign*(r-.224+scallop)*cos(a),1.25+(height-.26+scallop)*sin(a)-.22*sin(t*tau*.5)])
        outer.push([x+sign*r*cos(a),1.25+height*sin(a)-.22*sin(t*tau*.5)])
        if(!j)continue
        const m=inner[j-1],n=inner[j],u=outer[j-1],v=outer[j]
        const material=j%4===1?limestone:pearl
        for(const z of [-.20,.20]){
          quad(material,[...m,z],[...n,z],[...v,z],[...u,z])
        }
        quad(slate,[...m,-.2],[...m,.2],[...n,.2],[...n,-.2])
        quad(limestone,[...u,-.2],[...u,.2],[...v,.2],[...v,-.2])
      }
      for(const side of [-1,1]){
        wire(brass,.209*side,inner,.052)
        if(!lite)wire(gilt,.206*side,outer,.036)
      }
      const edge=sign*(r-.15)
      wire(brass,0,[[x+edge,.78],[x+edge*.82,.98],[x,1.86],[x+edge*.18,1.47],
        [x,.89],[x+edge*.47,1.24],[x+edge*.85,1.56]],.037)
      if(!lite){
        wire(verdigris,-.018,[[x+edge*.69,.679],[x+edge*.75,1.02],[x+edge*.57,1.39],
          [x+edge*.54,1.62],[x+edge*.67,1.82]],.047)
      }
    }
    gem(brass,x,top-.30,0,.255,.59)
    for(const s of [-1,1])gem(aqua,x,top-.30,s*.226,.061,.20)
    wire(gilt,.013,[[x,.68],[x,top-.33]],.035)
    gem(brass,x,1.325,0,.112,.46)
    gem(gilt,x,.835,0,.094,.37)
  }
}

// At the outer ledge only a light chain and its posts separate the court from
// the drop. Interrupt them behind the four perimeter breaches.
function seaRail(shop,lite) {
  const {at,lathe,gem,wire,box}=shop
  function rail(start,end){
    const n=Math.max(1,Math.ceil((end-start)/3.6))
    const pitch=(end-start)/n
    for(let i=0;i<=n;i++){
      const x=start+i*pitch
      lathe(x,0,lite?4:6,[
        [.04,.208],[.23,.208,slate],[.3,.142,brass],[.68,.087,limestone],
        [.76,.154,gilt],[.85,.122,verdigris],[.86,0,verdigris]
      ])
      gem(i%2?candle:aqua,x,.914,0,.076,.198)
      if(!i)continue
      const points=[]
      for(let k=0;k<=10;k++){
        const t=k*.1
        points.push([x+(t-1)*pitch,.708-.35*sin(Math.PI*t)])
      }
      wire(gilt,0,points,.04)
      if(!lite)wire(verdigris,.043,points.map(([u,v])=>[u,v*.49+.115]),.028)
    }
  }
  for(const [x,z,a,gaps] of [[0,-23.66,0,[-16,16]],[0,23.66,0,[]],
    [-23.66,0,tau/4,[0]],[23.66,0,tau/4,[6]]]){
    at(x,z,a)
    box(slate,0,-.26,0,48,.51,.67)
    box(limestone,0,.038,0,48,.08,.64)
    box(brass,0,.086,0,48,.028,.20)
    let last=-23.4
    for(const cut of gaps){
      rail(last,cut-2.3)
      last=cut+2.3
    }
    rail(last,23.4)
  }
}

function astrolabe(b,shop,lite,rand){
  const {at,lathe,wire,quad,gem,box,spray}=shop
  const r=.5*Math.min(b.w,b.d)
  const short=b.h<3, crown=short?.937:b.h-1.58*r
  at(b.x,b.z)
  box(slate,0,.117,0,b.w,.234,b.d)
  box(brass,0,.25,0,b.w-.04,.065,b.d-.04)
  box(limestone,0,.344,0,b.w-.08,.126,b.d-.08)
  const n=lite?8:12
  lathe(0,0,n,[
    [.399,r],[.47,r,pearl],[.55,r*.79,limestone],[.59,r*.81,brass],
    [.72,r*.82,verdigris],[.78,r*.78,gilt],[.86,r*.68,limestone]
  ])
  if(!short){
    lathe(0,0,lite?16:32,[
      [.86,r*.69],[1.12,r*.6,pearl],[crown-.8,r*.51,limestone],[crown-.54,r*.62,pearl]
    ],.095)
    lathe(0,0,n,[
      [.94,r*.685],[1.05,r*.685,brass],[1.12,r*.622,gilt],
      [1.27,r*.616,dark],[1.31,r*.625,brass]
    ])
    lathe(0,0,n,[
      [crown-.63,r*.62],[crown-.52,r*.64,brass],[crown-.45,r*.63,gilt],
      [crown-.24,r*.81,pearl],[crown-.19,r*.92,slate],
      [crown-.12,r*.98,limestone],[crown-.05,r*.94,verdigris]
    ])
    // Folded acanthus leaves spring away from the low drum. Their upper tips
    // hide the roots of the brass ribs and each carries a luminous seed.
    for(let i=0;i<8;i++){
      at(b.x,b.z,i*tau/8)
      const narrow=r*.213
      const tip=[0,1.96,r*.66],ridge=[0,1.36,r*.852],base=[0,.67,r*.8]
      for(const side of [-1,1]){
        const edge=[narrow*side,1.27,r*.657]
        quad(side<0?verdigris:slate,tip,ridge,edge)
        quad(side<0?limestone:pearl,ridge,edge,base)
        quad(brass,[0,1.92,r*.667],[side*.035,1.43,r*.853],[0,.78,r*.825])
      }
      gem(i%2?gilt:aqua,0,1.33,r*.85,.068,.25)
      wire(brass,r*.605,[[0,1.59],[0,crown-.57]],.043)
    }
  }
  at(b.x,b.z)
  lathe(0,0,n,[
    [crown-.061,r*(short?.73:.93)],[crown,r*.978,brass],[crown+.06,r*.9,gilt],
    [crown+.067,r*.38,dark],[crown+.11,r*.26,verdigris],
    [crown+.30*r,r*.14,brass],[crown+.44*r,0,gilt]
  ])
  const cy=crown+.81*r
  // Tilted intersecting meridian rings and a luminous cut pearl at the heart.
  for(let j=0;j<3;j++){
    at(b.x,b.z,(j*.63+.16)*Math.sign(b.x))
    shop.track([0,.26,-.39][j]*Math.sign(b.x))
    const tilt=[.03,.89,-1.18][j]
    const size=(.708-j*.066)*r,steps=lite?20:32
    let inner,outer
    for(let i=0;i<=steps;i++){
      const a=i*tau/steps,dx=cos(a),dy=sin(a)*cos(tilt),dz=sin(a)*sin(tilt)
      const p=[size*dx,cy+size*dy,size*dz]
      const q=[(size+.044)*dx,cy+(size+.044)*dy,(size+.044)*dz]
      if(inner)quad(i%4===0?gilt:brass,inner,outer,q,p)
      if(j===2&&i<steps&&i%(steps/4)===0)gem(candle,...p,.052,.109)
      inner=p;outer=q
    }
  }
  at(b.x,b.z)
  shop.track(0)
  lathe(0,0,n,[
    [cy-.38*r,0],[cy-.185*r,.216*r,verdigris],
    [cy,.28*r,aqua],[cy+.18*r,.22*r,aqua],[cy+.36*r,0,candle]
  ])

  // Groups of cascading racemes and longer, ragged tendrils.
  const hues=[0xffb3d6,0xe976be,0xff8cae,0xffd1dc,0xecaaf6]
  const leaves=lite?11:19
  for(let j=0;j<leaves;j++){
    const dir=j*tau/leaves
    at(b.x,b.z,dir)
    const top=crown+.12+(.5+.5*sin(dir*5))*.19
    const base=[0,crown+.046,r*.65],tip=[.07,top,r*1.23]
    const keel=[.005,top-.047,r*.978]
    for(const sign of [-1,1]){
      const edge=[sign*r*.139,top-.089,r*.961]
      quad(sign<0?0x437e77:0x72a497,base,edge,tip,keel)
    }
  }
  at(b.x,b.z)
  const length=short?.61:Math.min(2.62,crown-1.25)
  const falls=short?2:3, phase=rand()*tau
  for(let a=0;a<falls;a++){
    const dir=a*tau/falls+phase
    const count=lite?5:11
    for(let j=0;j<count;j++){
      const u=(j+rand())/count
      const angle=dir+(u-.5)*1.69,d=r*(.92+rand()*.15)
      const height=length*(.18+.79*sin(u*Math.PI))*(.61+rand()*.56)
      const top=crown+.073+rand()*.14
      const x=d*cos(angle),z=d*sin(angle)
      const w=r*(.36+rand()*.32)
      spray(hues[Math.floor(rand()*hues.length)],x,top,z,w,height,angle+1.1+rand(),.18*(rand()-.5))
      if(!lite||j%2===0){
        spray(hues[(j+a)%hues.length],x*1.11,top-.089,z*1.11,w*.92,height*.54,angle+1.8,.19*cos(angle))
      }
      if(j%2===0){
        spray(j%4?0x4b987e:0x71b09e,x,crown+.088,z,w*1.5,height*.47,angle+.56,-.15)
      }
    }
  }
  // Ferns root in the joints of the plinth, with a few loose petals on
  // the sunken paving. Keep these leaves below ankle height outside it.
  if(!lite)for(let i=0;i<3;i++){
    const angle=phase+i*tau/3
    const dist=(r+.01)/Math.max(abs(sin(angle)),abs(cos(angle)))
    const x=b.x+cos(angle)*dist,z=b.z+sin(angle)*dist
    for(let j=0;j<8;j++){
      const a=angle+sin(2.4*j)*1.74
      at(x,z,a)
      const h=.083+.141*(.5+.5*cos(5.2*j))
      const base=[0,.012,0],tip=[.20+sin(j*3.6)*.14,.041+h*.57,0]
      const vein=[.088,h,0]
      for(const sign of [-1,1]){
        const edge=[.103,h*.88,.034*sign]
        quad(sign<0?0x7eaf93:0x477b70,base,edge,tip,vein)
      }
    }
  }
  at(b.x,b.z)
  for(let i=0;i<(lite?14:39);i++){
    const angle=tau*rand(),dist=r*1.06+rand()**2*1.6
    const x=dist*cos(angle),z=dist*sin(angle),q=.022+rand()*.036
    const y=.013+rand()*.007
    quad(hues[i%hues.length],[x-q,y,z],[x+.3*q,y+q*.48,z-q],[x+q*2,y,z+q*.3],[x,y+.006,z+q])
  }
}

// One translucent-looking cutout shared by all flower stems. The pale
// petals pick up colour from vertex tints and only the tips move in the wind.
function wisteria(rand,clock) {
  const canvas=document.createElement('canvas')
  canvas.width=128;canvas.height=512
  const ctx=canvas.getContext('2d')
  ctx.strokeStyle='#53635d'
  ctx.lineWidth=4
  ctx.beginPath()
  ctx.moveTo(64,0)
  ctx.bezierCurveTo(32,160,97,280,60,490)
  ctx.stroke()
  for(let i=0;i<126;i++){
    const t=rand(), y=9+t*478, s=i%2?1:-1
    const x=64-7*sin(t*tau)+s*(1-t*.62)*(4+36*rand())
    const w=(.6+rand()*.65)*(1-.42*t)
    ctx.save()
    ctx.translate(x,y)
    ctx.rotate(-s*(.12+rand()*.9))
    ctx.scale(w,w)
    ctx.fillStyle=rand()<.55?'#a784bc':'#cc9fd3'
    ctx.beginPath()
    ctx.ellipse(0,0,11,19,0,0,tau)
    ctx.fill()
    ctx.fillStyle=rand()<.47?'#fff4ec':'#fff'
    ctx.beginPath()
    ctx.ellipse(-5,-8,7,12,.36,0,tau)
    ctx.ellipse(4,-9,8,13,-.48,0,tau)
    ctx.fill()
    ctx.restore()
  }
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  const mat=new T.MeshBasicMaterial({map,alphaTest:.41,side:T.DoubleSide,vertexColors:true})
  mat.onBeforeCompile=s=>{
    s.uniforms.tideClock=clock
    s.vertexShader='uniform float tideClock;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      transformed.x+=.073*(1.-uv.y)*sin(2.03*tideClock+.82*position.z+.51*position.y);
    `)
  }
  return mat
}

export function orreryPalace(scene,layout,lite){
  let seed=13759
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const clock={value:0}
  const texture=grain(rand)
  makeFloor(scene,layout,lite,texture,clock,rand)
  const vistas=landmarks(scene,layout,lite,texture,clock)
  const shop=workshop(scene,texture,lite,clock)
  seaRail(shop,lite)
  shop.submit('Sea wall')
  for(const {name,include} of [
    {name:'East and west arcades',include:b=>b.barrier&&b.d>b.w},
    {name:'North and south arcades',include:b=>b.barrier&&b.w>=b.d},
    {name:'Western astrolabes',include:b=>!b.barrier&&b.x<0},
    {name:'Eastern astrolabes',include:b=>!b.barrier&&b.x>=0}
  ]){
    for(const b of layout.blocks)if(include(b)){
      if(b.barrier)arcade(b,shop,lite)
      else if(chamberOf(layout,b)<0)astrolabe(b,shop,lite,rand)
    }
    shop.submit(name)
  }
  shop.finish(rand)
  return function update(timeSeconds,mask,snapshot){
    clock.value=timeSeconds
    vistas(Math.max(0,mask|0),snapshot)
  }
}
