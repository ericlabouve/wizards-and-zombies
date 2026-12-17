import * as T from 'three'
import {summitEruption} from './summitEruption.js'

const tau=Math.PI*2,{sin,cos,abs,min,max,floor}=Math
// A bevel and irregular sheared cap keep the hexagonal basalt readable at distance.
export function basalt(){
  const g=new T.CylinderGeometry(.5,.5,1,6,4,false)
  const p=g.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),r=(y>.49?.87:1)+.07*sin(32*x+5*z)
    p.setXYZ(i,r*x+.05*y,(abs(y)>.1?Math.sign(y)*(abs(y)>.49?.5:.45):0)+max(y,0)*(.14*x+.19*z),r*z)
  }
  g.computeVertexNormals()
  return g
}

// A static, tileable octave field doubles as turbulence for the hot vents
// and the falling curtains of lava. Cost is paid only on entering the map.
function noiseField(rand){
  const n=256,sum=new Float32Array(n*n)
  for(let k=4,weight=.54;k<=256;k*=2,weight*=.63){
    const f=Float32Array.from({length:k*k},()=>rand()-.5)
    for(let j=0;j<n;j++){
      let y=j*k/n
      const a=floor(y)*k,b=(a+k)%(k*k)
      y-=floor(y);y*=y*(3-2*y)
      for(let i=0;i<n;i++){
        let x=i*k/n
        const c=floor(x),d=(c+1)%k
        x-=c;x*=x*(3-2*x)
        sum[j*n+i]+=weight*((1-y)*(f[a+c]*(1-x)+f[a+d]*x)+y*(f[b+c]*(1-x)+f[b+d]*x))
      }
    }
  }
  const data=Uint8Array.from(sum,a=>min(255,max(0,(a+.5)*255)))
  const map=new T.DataTexture(data,n,n,T.RedFormat)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=map.needsUpdate=true
  return map
}

// Warm slit of late light beneath the ash front. A small canvas version
// feeds the normal environment bake, including the red glow from below.
function ashSky(scene,uniforms){
  const canvas=document.createElement('canvas')
  canvas.width=512;canvas.height=256
  const c=canvas.getContext('2d'),g=c.createLinearGradient(0,0,0,256)
  for(const [t,col] of [[0,'#292541'],[.30,'#564458'],[.44,'#ff8851'],[.5,'#853731'],[.54,'#261f31'],[1,'#533437']])g.addColorStop(t,col)
  c.fillStyle=g;c.fillRect(0,0,512,256)
  const sky=new T.Mesh(new T.SphereGeometry(1,24,12),new T.ShaderMaterial({
    uniforms,depthWrite:false,side:T.BackSide,
    vertexShader:`varying vec3 ray;
    void main(){ray=position;gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*ray,1.)).xyww;}`,
    fragmentShader:`
    varying vec3 ray;
    uniform sampler2D ash;
    uniform float pyreTime,eruption;
    void main(){
      vec3 d=normalize(ray);
      float h=max(.0,d.y),s=length(d-normalize(vec3(-.49,.385,-1.)));
      vec2 p=d.xz/(.34+h)*vec2(.52,.74)+vec2(pyreTime*.004,0.);
      float n=texture2D(ash,p).r+.35*texture2D(ash,p*3.5).r+.17*texture2D(ash,p*8.75).r;
      float density=smoothstep(.49,.91,n+h*.43);
      vec3 sky=mix(vec3(1.35,.26,.094),vec3(.095,.055,.135),smoothstep(.12,.7,h));
      vec3 soot=mix(vec3(.45,.16,.105),vec3(.025,.016,.042),smoothstep(.44,1.,n+h*.23));
      sky=mix(sky,soot,density);
      sky+=vec3(1.,.53,.21)*(exp(-4.5*s)*2.8+exp(-13.*s)*1.3)*(1.-density*.79);
      sky+=vec3(6.,3.,1.15)*(1.-smoothstep(.070,.073,s))*(1.-.78*density);
      sky+=vec3(.6,.14,.03)*eruption*density*(1.-h);
      gl_FragColor=vec4(sky,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  }))
  sky.material.userData.flat=true
  sky.frustumCulled=false;sky.renderOrder=30;scene.add(sky)
  return new T.CanvasTexture(canvas)
}

// Concentric fractured slopes, with streams running down the gullies.
// Outside the play area only. A shallow ravine keeps the sunset visible.
function ridges(scene,uniforms,rand){
  const points=[],indices=[],channel=[],cols=448,rows=18
  for(let layer=0;layer<2;layer++){
    for(let j=0;j<=rows;j++){
      for(let i=0;i<=cols;i++){
        const a=i%cols*tau/cols,f=j/rows
        const b=a+.012*sin(6*f+9*a)+.12*layer
        const r=(layer?84:49)+(layer?41:28)*f+rand()*1.6
        const ridge=.61+.18*cos(8*b)+.085*cos(22*b)+.044*sin(55*b)+.033*cos(121*b)+.017*sin(153*b)
        const height=layer?44:25
        const fall=abs(f-.69-.048*sin(62*b))
        const cut=max(0,1-abs(a-5.82)*2.9)
        const y=height*(ridge*(1-cut*.69)-1.06*fall)+rand()*1.28-1.8
        points.push(sin(a)*r,y,-cos(a)*r)
        channel.push((i%cols)+sin(7*f+b*10)*1.3+rand()*.64,layer)
        if(i&&j){
          const k=points.length/3-1
          indices.push(k-cols-2,k-1,k,k-cols-2,k,k-cols-1)
        }
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('channel',new T.Float32BufferAttribute(channel,2))
  g.setIndex(indices);g.computeVertexNormals()
  const rim=new T.Mesh(g,new T.ShaderMaterial({side:T.DoubleSide,uniforms,
    vertexShader:`
      attribute vec2 channel;
      varying vec2 line;
      varying vec3 p,n;
      void main(){
        p=position;n=normal;line=channel;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform sampler2D ash;
      uniform float pyreTime,eruption;
      varying vec2 line;
      varying vec3 p,n;
      void main(){
        vec2 st=vec2(line.x*.045,p.y*.04);
        float grit=texture2D(ash,st*2.1).r+.34*texture2D(ash,st*11.).r;
        float ledge=abs(dot(normalize(n),normalize(vec3(.53,.68,.60))));
        vec3 rock=vec3(.044,.033,.062)*(.28+grit)+vec3(.41,.157,.067)*ledge*ledge*grit*grit;
        float split=abs(fract(line.x/28.)-.48)*28.+.55*grit;
        float heat=texture2D(ash,st*vec2(2.4,.53)+vec2(0.,pyreTime*.08)).r;
        float crust=smoothstep(.1,.82,heat)*smoothstep(0.,.3,.99-ledge);
        float glow=exp(-split*1.55)*(1.-smoothstep(9.,19.,p.y));
        rock+=vec3(4.,.44,.021)*glow*(.2+2.*crust);
        rock+=vec3(.085,.017,.007)*(1.+eruption)*exp(-.16*max(p.y,0.));
        gl_FragColor=vec4(mix(rock,vec3(.23,.078,.061),.12+.36*line.y),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }))
  rim.material.userData.flat=true
  scene.add(rim)
}

// Branches are baked once, not procedurally traced per fragment. Hot core,
// crust, bank and reflected heat share the same mipmapped channel.
function fractures(rand){
  const canvas=document.createElement('canvas'),size=2048
  canvas.width=canvas.height=size
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='black';ctx.fillRect(0,0,size,size)
  ctx.translate(size/2,size/2);ctx.scale(size/80,size/80)
  ctx.lineJoin=ctx.lineCap='round';ctx.globalCompositeOperation='lighten'
  const paths=[]
  function vein(x,z,a,len,w,depth,drift=0){
    const path=new Path2D()
    path.moveTo(x,z)
    for(let t=0;t<len;){
      const step=.25+rand()*.54,dir=a+drift*t/len+(rand()-.5)*1.48
      t+=step
      x+=sin(dir)*step;z+=cos(dir)*step
      path.lineTo(x,z)
      if(depth&&rand()<.16)vein(x,z,dir+(rand()>.5?.89:-.92),min(len*.35,5),w*(.19+rand()*.32),depth-1)
    }
    paths.push({path,w})
  }
  for(let j=0;j<13;j++){
    const a=(j+rand()*.66)*tau/13
    vein(0,-2,a,7+rand()*12,.24+rand()*.65,2,(rand()-.5)*.96)
  }
  for(let j=0;j<8;j++){
    const a=j*tau/8,r=6.2+rand()
    vein(r*sin(a),-2+r*cos(a),a+1.57,5.3,.19+rand()*.37,1,.86)
  }
  for(const s of [-1,1]){
    vein(s*6,38,Math.PI,16,.35,2)
    vein(s*25,37,Math.PI,31,.58,2,-s*.22)
    vein(s*18,-39,.14*s,30,.73,2,-.33*s)
    vein(s*39,-9,-s*1.57,27,.62,2)
    vein(s*39,18,-s*1.2,21,.36,2)
  }
  for(const [factor,gray] of [[7,14],[4,24],[2.5,44],[1.6,68],[1.17,104],[1,189],[.75,224],[.38,255]]){
    ctx.strokeStyle='rgb('+gray+',0,0)'
    for(const {path,w} of paths){ctx.lineWidth=factor*w;ctx.stroke(path)}
  }
  // The green channel traces every pass in the same sample as the lava.
  // Curves swing around the basalt stacks at (23,7) and (-6,-22).
  const trail=new Path2D()
  trail.moveTo(-1,37)
  trail.bezierCurveTo(3,31,-2.8,29,0,23)
  trail.bezierCurveTo(2,19,-2,15,0,10)
  trail.lineTo(0,6)
  trail.moveTo(0,17)
  trail.bezierCurveTo(-8,15,-16,19,-22,17)
  trail.bezierCurveTo(-27,15,-24,7,-24,-2)
  trail.bezierCurveTo(-24,-10,-27,-23,-18,-25)
  trail.bezierCurveTo(-9,-27,-2,-27,5,-25)
  trail.bezierCurveTo(16,-21,23,-27,24,-14)
  trail.bezierCurveTo(24,-3,23,-1,27,6)
  trail.bezierCurveTo(34,22,10,15,0,17)
  for(const [x,z,u,v] of [[-24,4,-8,4],[-24,-8,-8,-8],[24,-2,8,-2],[0,-26,0,-10]]){
    trail.moveTo(x,z)
    trail.bezierCurveTo(x*.66+u*.34+1,z*.66+v*.34-1,x*.34+u*.66-1,z*.34+v*.66+1,u,v)
  }
  for(const [width,power] of [[5,23],[4.4,43],[3.9,86],[3.4,148],[2.8,203],[2,255]]){
    ctx.lineWidth=width;ctx.strokeStyle='rgb(0,'+power+',0)';ctx.stroke(trail)
  }
  const map=new T.CanvasTexture(canvas)
  map.flipY=false;map.anisotropy=4
  return map
}

function lavaFloor(scene,uniforms,base,relief){
  const material=new T.MeshStandardMaterial({map:base,normalMap:relief,roughness:.88,normalScale:new T.Vector2(.95,.95)})
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms)
    shader.vertexShader='uniform float collapse; varying vec2 pyreXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      pyreXZ=position.xz;
      float lip=length(pyreXZ+vec2(0.,2.));
      transformed.y+=collapse*(.72*exp(-4.*(lip-4.88)*(lip-4.88))-3.1*(1.-smoothstep(3.2,5.04,lip)));`)
    shader.fragmentShader=`
      uniform sampler2D ash,veins;
      uniform float pyreTime,eruption,collapse;
      varying vec2 pyreXZ;
    `+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float stoneLuma=dot(diffuseColor.rgb,vec3(.30,.59,.11));
      float macro=texture2D(ash,pyreXZ*.046).r;
      float grain=texture2D(ash,pyreXZ*.34).r;
      float rim=length(pyreXZ+vec2(0.,2.));
      vec2 gravel=vec2(grain-.5,texture2D(ash,pyreXZ.yx*.24).r-.5);
      vec2 perturbed=pyreXZ+gravel*.43+(macro-.5)*.41;
      vec2 field=texture2D(veins,perturbed/80.+.5).rg;
      float wear=clamp(field.g*(1.07+grain*.51)-.26*grain,0.,1.);
      vec3 basalt=mix(vec3(.37,.34,.48),vec3(1.15,.72,.49),.3*macro);
      vec3 ashTrail=vec3(1.32,1.03,.76)*(.73+macro*.48);
      diffuseColor.rgb=mix(basalt,ashTrail,wear)*stoneLuma*(.41+macro*.64+grain*.31);
      diffuseColor.rgb+=vec3(.054,.037,.021)*wear*grain;
      float magma=texture2D(ash,pyreXZ*.15+vec2(.0,pyreTime*.056)).r;
      // The central vent breaks through the crust as the warning builds.
      // It contracts and darkens as the dragon lands.
      float vent=mix(.8+2.7*smoothstep(.0,1.48,eruption),3.88,collapse);
      diffuseColor.rgb*=1.-.78*collapse*(1.-smoothstep(4.5,5.6,rim));
      float edge=rim-vent+.43*(grain-.5)+.52*(magma-.5);
      float pool=1.-smoothstep(-.24,.22,edge);
      float upwelling=sin(rim*7.-pyreTime*5.+magma*7.+macro*3.);
      float crust=.74+.28*magma+.14*upwelling;
      float fissure=mix(field.r,crust,pool);
      float molten=smoothstep(.31,.87,fissure+.22*(grain-.5));
      float heat=molten*(.35+.87*magma)+pow(fissure,3.)*(.25+.55*grain);
      float throbbing=.94+.13*sin(pyreTime*3.-rim*1.6+grain*3.);
      float blast=eruption*(1.-smoothstep(2.,17.,rim));
      totalEmissiveRadiance+=vec3(1.,.069,.004)*(fissure*fissure+heat*heat*1.45)*throbbing;
      totalEmissiveRadiance+=vec3(.43,.11,.012)*heat*heat*heat*grain;
      totalEmissiveRadiance+=vec3(.55,.052,.004)*fissure*(.4+grain*1.6)+vec3(3.,.57,.014)*blast*(.055+fissure);
    `)
  }
  const floor=new T.Mesh(new T.PlaneGeometry(80,80,160,160).rotateX(-Math.PI/2),material)
  floor.receiveShadow=true
  scene.add(floor)
}

// Flowing sheets descend narrow mineral chimneys in the north and west.
// Descent follows the cliff face, fanning out onto its apron near the floor.
function spillways(scene,uniforms,part,glow,flame){
  const points=[],coords=[],indices=[]
  for(const [x,z,width,height,west] of [[-15,-36,3.8,12,0],[17,-36,2.9,14,0],[.4,-36,2.1,9,0],[-36,-6,2.8,11,1],[-36,26,1.6,6,1]]){
    for(let i=-3;i<=3;i++){
      const shift=width*i*.33,tall=height*(1.04-.072*abs(i)+.08*sin(i*5+x))
      part('basalt',0xa28f8d,x+(west?-1.6:shift),tall/2-.1,z+(west?shift:-1.6),width*.52,tall+.17,width*.52,.03,.19)
    }
    for(let j=0;j<=15;j++){
      const y=j/15
      for(let i=0;i<=12;i++){
        const t=i/12,u=(t-.5)*width*(.71+.22*y+.44*Math.exp(-11*y))
        const apron=1.4*(1-y)**8+.24*cos(3*t+y*7+x)+.26*sin(t*6)
        const flow=.38+apron-.7*y
        const k=points.length/3
        points.push(x+(west?flow:u),y*height*(1+.034*sin(8*t))-.07,z+(west?u:flow))
        coords.push(t,y)
        if(i&&j)indices.push(k-14,k-1,k,k-14,k,k-13)
      }
    }
    for(const step of [.06,.52,.95]){
      const dx=west?.73:0,dz=west?0:.73
      glow(x+dx,step*height,z+dz,width*2.5,0xff6015)
    }
    for(let i=-1;i<=1;i++)flame(x+(west?1.14:i*.8),.1,z+(west?i*.8:1.14),1.19,1.74)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(coords,2));g.setIndex(indices)
  const m=new T.ShaderMaterial({uniforms,side:T.DoubleSide,
    vertexShader:`
      varying vec2 flow;
      void main(){flow=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      varying vec2 flow;
      uniform sampler2D ash;
      uniform float pyreTime;
      void main(){
        vec2 uv=flow*vec2(1.2,1.8)+vec2(0.,pyreTime*.48);
        float streak=texture2D(ash,uv*vec2(2.7,.5)).r;
        float heat=texture2D(ash,uv+streak*.05).r+.43*streak;
        float edge=abs(flow.x-.5)+.17*(streak-.5);
        if(edge>.443 || flow.y>.92+.071*streak)discard;
        float crust=smoothstep(.19,.43,edge);
        vec3 lava=mix(vec3(.43,.035,.004),vec3(5.7,1.5,.065),smoothstep(.43,1.08,heat));
        lava=mix(lava,vec3(.22,.016,.004),crust*.92);
        gl_FragColor=vec4(lava,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  scene.add(new T.Mesh(g,m))
}


export function mountPyre(scene,map,{part,local,beam,glow,flame},rand,base,relief){
  const uniforms={collapse:{value:0},pyreTime:{value:0},ash:{value:noiseField(rand)},veins:{value:fractures(rand)},eruption:{value:0}}
  const panorama=ashSky(scene,uniforms)
  ridges(scene,uniforms,rand)
  lavaFloor(scene,uniforms,base,relief)
  spillways(scene,uniforms,part,glow,flame)
  const colors=[0xa096ad,0xada8b8,0x9c9397,0x9a7f7b,0x887990]
  function column(x,z,height,size,lean=.06){
    part('basalt',colors[floor(rand()*colors.length)],x,height/2-.2,z,size,height+.4,size*.91,lean*(rand()-.5),rand()*.22,lean*(rand()-.5))
  }
  // Stepped stacks run beyond the arena boundary. Taller organ pipes at the
  // north rim silhouette the summit, with a lower view out over the approach.
  for(let i=0;i<4;i++)local(0,0,i*Math.PI/2,()=>{
    for(let k=0;k<53;k++){
      const x=(k-26)*1.45,h=1.2+.5*rand()+.29*sin(x)
      column(x,-36.84,h,2.04)
      const crown=(i===0?1.5:.79)*(4.3+2.2*cos(x*.48)+1.56*sin(x*1.45)+rand()*2.5)
      column(x,-39-rand()*1.6,crown,3.37,.14)
      if(k%4===0){
        flame(x,1.5,-37.14,.8,2+rand()*2.3)
        glow(x,1.7,-36.2,3,0xff540f)
      }
    }
  })
  for(const {x,z,w,d,h,barrier} of map.blocks){
    const width=max(w,d),depth=min(w,d)
    local(x,z,w<d?Math.PI/2:0,()=>{
      if(barrier){
        const count=Math.ceil(width/1.13),step=width/count
        for(let j=0;j<count;j++){
          const u=(j+.5)*step-width/2
          const height=2.68+.41*sin(u*.75+x+z)+rand()*.64
          column(u,0,height,step*1.31)
          if(j%6===1){
            for(const s of [-1,1]){
              part('shard',0xff7b21,u,1.13,s*.57,.12,1.93,.13,.05,0,.025,true)
              glow(u,1.19,s*.68,1.85,0xfb480b)
            }
          }
        }
      }else{
        column(0,0,h,width*.44,.15)
        for(let j=0;j<9;j++){
          const angle=j*tau/9
          column(width*.36*sin(angle),depth*.33*cos(angle),h*(.24+.61*rand()),depth*.42,.2)
        }
        const sulfur=x< -12&&z> -2
        if(sulfur || x>12){
          const hue=sulfur?0xffad24:0x956cff
          // Glass spears and golden deposits distinguish the two flanks.
          for(let j=0;j<7;j++){
            const a=j*tau/7,px=.41*width*sin(a),pz=.41*depth*cos(a)
            const high=(.45+.55*rand())*(sulfur?1.22:2.34)
            part('shard',hue,px,high*.45,pz,.25,high,.31,.22*cos(a),a,-.18*sin(a),true)
            glow(px,high*.61,pz,2.4,hue)
          }
        }
        for(let j=0;j<29;j++){
          const a=rand()*tau,r=.38+rand()*.26,px=width*r*sin(a),pz=depth*r*cos(a)
          const size=.08+rand()*.53
          if(j%6===0){
            const tone=sulfur?0xffd747:x>12?0xa471ec:0xff542a
            part('shard',tone,px,.31,pz,.13,.62+rand()*.58,.13,.52*cos(a),0,-.49*sin(a),true)
            glow(px,.39,pz,1.44,tone)
          }else part('rock',0xb09d95,px,.03,pz,size,.52*size,size,0,a)
        }
      }
    })
  }
  // Broken rim needles give the caldera a recognizable summit from downhill.
  for(const side of [-1,1])for(let j=0;j<4;j++){
    const x=side*(11.65-j*1.19),z=10
    column(x,z,8.35-j*1.4,1.34,.025)
    column(x,-14,9.2-j*1.8,1.38,.025)
    if(j===0){
      flame(x,7.8,z,1.62,3.3)
      glow(x,8.4,z,5.5,0xff6927)
    }
  }
  const burst=summitEruption(scene,uniforms)
  return {panorama,erupt:burst,flare:()=>uniforms.eruption.value*250,update(time){uniforms.pyreTime.value=time},
    dispose(){uniforms.ash.value.dispose();uniforms.veins.value.dispose()}}
}

