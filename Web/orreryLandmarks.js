import * as T from 'three'

const {sin,cos,PI,abs,pow}=Math,tau=2*PI
const sea=0x205364,deep=0x182137,stone=0xbccfd8,bone=0xf2e6d1,gold=0xeeb55f,
  oak=0x784532,iron=0x393546,brass=0xb16d39,plum=0x593462,lapis=0x343474,
  sun=0xffb864,mint=0x7dffed,coral=0xef7677,blush=0xffaaca
const stonework=0,metal=1,lamp=2,nacre=3,stream=4,books=5,silk=6,sail=7,sand=8,cover=9,eclipse=10
const still=0,float=1,breeze=2,shuttle=3,bubble=4,minute=5,rise=6,spiral=7,pennant=8

// The library stacks, the textile on the loom and the sails at the quay are
// painted into one atlas. The distant bookshelves cost just two faces each.
function illustration(rand,lite){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=lite?768:1024
  const c=canvas.getContext('2d')
  c.scale(canvas.width/1024,canvas.height/1024)
  c.fillStyle='#221321';c.fillRect(0,0,1024,1024)
  const hides=['#454171','#a25139','#916033','#714456','#7d3436','#30635e','#2e4866','#935053','#816150','#774920']
  for(let j=0;j<5;j++){
    let x=0
    const y=(j+1)*102.4-7
    while(x<511){
      const w=10+rand()*14,h=56+36*rand(),k=Math.floor(rand()*hides.length)
      c.fillStyle=hides[k];c.fillRect(x,y-h,w-1,h)
      c.fillStyle='#edaf5f'
      for(const dy of [-5,-9,-h+5,-h+13])c.fillRect(x+1,y+dy,w-3,1.4)
      c.fillStyle='#25182a'
      c.fillRect(x+2,y-h+18,w-5,12)
      c.fillStyle='#fed996'
      for(let row=0;row<3;row++)c.fillRect(x+3,y-h+20+3*row,w-7,1)
      if(rand()<.5){
        c.beginPath();c.arc(x+w*.5,y-19,w*.16,0,tau);c.fill()
      }
      c.fillStyle='#ffdaa533';c.fillRect(x+1,y-h,2.5,h)
      c.fillStyle='#0f10285c';c.fillRect(x+w-3,y-h,3,h)
      x+=w+rand()*2
    }
    c.fillStyle='#bc7641';c.fillRect(0,y,512,5)
    c.fillStyle='#f0bd76';c.fillRect(0,y,512,1.6)
    const shadow=c.createLinearGradient(0,y-96,0,y)
    shadow.addColorStop(0,'#0d0613db');shadow.addColorStop(.41,'#0d061300')
    shadow.addColorStop(.79,'#0d061300');shadow.addColorStop(1,'#0d061369')
    c.fillStyle=shadow;c.fillRect(0,y-96,512,96)
  }
  function ring(x,y,r,width,paint){
    c.beginPath();c.arc(x,y,r,0,tau)
    c.strokeStyle=paint;c.lineWidth=width;c.stroke()
  }
  function star(x,y,r,paint){
    c.beginPath()
    for(let i=0;i<8;i++){
      const a=i*PI/4,d=i%2?r*.2:r
      c.lineTo(x+d*cos(a),y+d*sin(a))
    }
    c.fillStyle=paint;c.fill()
  }
  const amber='#f9c47b',pearl='#ffefc7'
  c.save();c.translate(512,0)
  const twilight=c.createLinearGradient(0,0,0,512)
  for(const [f,tint] of [[0,'#271644'],[.42,'#403391'],[.65,'#83358e'],[1,'#ec7d77']])twilight.addColorStop(f,tint)
  c.fillStyle=twilight;c.fillRect(0,0,512,512)
  for(let i=0;i<198;i++)star(26+rand()*460,22+rand()*465,1+pow(rand(),5)*7,pearl)
  for(const r of [103,112,149,156,189])ring(256,223,r,r===112?4:1.5,amber)
  for(let j=0;j<24;j++){
    const a=j*tau/24
    star(256+cos(a)*150,223+sin(a)*150,j%3?5:14,pearl)
  }
  c.fillStyle=pearl;c.beginPath();c.arc(256,224,75,0,tau);c.fill()
  c.fillStyle='#3c2163';c.beginPath();c.arc(277,207,68,0,tau);c.fill()
  star(287,201,27,pearl)
  for(let j=0;j<12;j++){
    c.beginPath()
    for(let x=0;x<=512;x+=2)c.lineTo(x,375+10*j+15*sin(.026*x+j*.45)+6*cos(.049*x+j*.25))
    c.strokeStyle=j%2===0?amber:'#482068';c.lineWidth=3;c.stroke()
  }
  for(const r of [9,15,29]){
    c.strokeStyle=amber;c.lineWidth=r===15?6:2;c.strokeRect(r,r,512-2*r,512-2*r)
  }
  c.restore()
  // Silks dyed with madder and saffron. A flying ray is the quay's sigil.
  c.save();c.translate(0,512)
  const dye=c.createLinearGradient(0,0,0,512)
  dye.addColorStop(0,'#d55442');dye.addColorStop(.6,'#ff954b');dye.addColorStop(1,'#bb3d49')
  c.fillStyle=dye;c.fillRect(0,0,512,512)
  for(const r of [13,24,41]){
    c.strokeStyle=pearl;c.lineWidth=r===24?7:2;c.strokeRect(r,r,512-2*r,512-2*r)
  }
  ring(256,257,136,6,amber);ring(256,257,151,2,pearl)
  c.translate(256,245)
  for(const s of [-1,1]){
    c.save();c.scale(s,1)
    c.beginPath();c.moveTo(0,-74);c.quadraticCurveTo(31,-90,43,-124)
    c.quadraticCurveTo(52,-98,33,-64);c.bezierCurveTo(88,-51,138,-109,205,-71)
    c.bezierCurveTo(101,-56,111,31,27,58);c.quadraticCurveTo(6,76,0,183)
    c.closePath();c.fillStyle=pearl;c.fill()
    for(let j=0;j<3;j++)star(28+19*j,-28,10-j*2,'#a8494b')
    c.restore()
  }
  c.restore()
  // The fourth quarter is the tooling of the flying books. The gilt
  // almond stretches into a circle on the long, narrow boards.
  c.save();c.translate(512,512)
  c.fillStyle='#180721';c.fillRect(0,0,512,512)
  c.strokeStyle=amber
  for(const k of [18,46,57]){
    c.lineWidth=k===46?15:6
    c.strokeRect(k,k*.68,512-k*2,512-k*1.36)
  }
  c.translate(256,256);c.scale(1.31,.81)
  for(const r of [83,103])ring(0,0,r,9,amber)
  for(let i=0;i<8;i++){
    c.rotate(tau/8);star(0,135,13,pearl)
  }
  star(0,0,81,pearl)
  for(const s of [-1,1]){
    star(0,s*203,34,amber)
    for(const t of [-1,1])star(t*113,s*203,19,amber)
  }
  c.restore()
  const texture=new T.CanvasTexture(canvas)
  texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4
  return texture
}

function finish(atlas,grain,time,state){
  const m=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:32,specular:0x39333c})
  m.picture=atlas;m.grain=grain
  m.onBeforeCompile=s=>{
    s.uniforms.age=time;s.uniforms.story=state
    s.uniforms.picture={value:atlas};s.uniforms.grain={value:grain}
    s.vertexShader='attribute vec4 art; varying vec2 motif,paint; varying vec3 site; uniform float age; uniform vec2 story;\n'+s.vertexShader
      .replace('#include <begin_vertex>',`
        #include <begin_vertex>
        motif=uv;paint=art.xy;site=position;
        float movement=art.z,phase=art.w;
        if(movement==1.||movement==8.){
          transformed.y+=(.12+.19*story.y)*sin(age*1.16+phase);
          if(art.x==7.){
            float fill=sin(uv.y*3.14159)*sin(uv.x*3.14159);
            transformed.z+=fill*(.15*sin(age*1.6+uv.x*5.)+.27*story.y);
          }
          if(movement==8.){
            transformed.z+=.41*uv.x*sin(age*3.4+uv.x*6.);
            transformed.y+=.18*uv.x*cos(age*2.3+uv.x*4.);
          }
        }else if(movement==2.){
          transformed.z+=sin(age*1.75+position.x*.73-position.y+phase)*.21*(1.-uv.y);
          transformed.x+=sin(age*1.49+position.y)*.084*(1.-uv.y);
        }else if(movement==3.){
          transformed.x+=2.36*sin(age*1.35);
        }else if(movement==4.){
          float life=fract(age*.125+phase);
          transformed.y+=life*4.9;
          transformed.x+=.19*sin(age*1.5+phase*5.);
        }else if(movement==5.){
          float a=age*phase;
          vec2 d=position.xy-vec2(0.,4.12);
          transformed.xy=vec2(0.,4.12)+mat2(cos(a),sin(a),-sin(a),cos(a))*d;
        }else if(movement==6.){
          transformed.y+=story.y*phase;
        }else if(movement==7.){
          // The archive starts reading itself when the chart is marked.
          float turn=(.13+1.25*story.y)*sin(age*.49);
          float orbit=phase+turn;
          transformed.y+=(.17+.22*story.y)*sin(phase*3.7+age*1.654);
          transformed.x+=(3.08+phase*.20396)*(sin(orbit)-sin(phase));
          transformed.z+=1.71*(cos(orbit)-cos(phase));
        }
      `)
    s.fragmentShader='uniform sampler2D picture,grain; uniform float age; uniform vec2 story; varying vec2 motif,paint; varying vec3 site;\n'+s.fragmentShader
      .replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        vec3 eye=normalize(vViewPosition);
        float edge=pow(1.-clamp(abs(dot(eye,normal)),0.,1.),2.);
        float mode=floor(paint.x+.5);
        vec2 p=site.xy+site.z*vec2(.57,.84);
        vec3 noiseTile=texture2D(grain,p*.47).rgb;
        vec3 tint=diffuseColor.rgb;
        diffuseColor.rgb*=.79+.39*noiseTile.b;
        if(mode==1.){
          vec3 r=reflect(-eye,normal);
          float glint=exp(-14.*abs(r.y-.23+.04*noiseTile.x));
          diffuseColor.rgb*=mix(.68,1.16,smoothstep(-.21,.18,r.y));
          totalEmissiveRadiance+=vec3(.54,.33,.135)*(.16+glint*1.18)+edge*vec3(.15,.18,.14);
        }else if(mode==2.){
          totalEmissiveRadiance+=tint*paint.y*(.42+.42*story.x+.63*story.y);
        }else if(mode==3.){
          vec3 r=reflect(-eye,normal);
          float shell=sin(7.5*edge+2.*noiseTile.b+site.y*1.4+1.7*r.x);
          vec3 nacre=mix(vec3(.34,.044,.179),vec3(.031,.228,.315),.5+.5*shell);
          float gleam=pow(max(0.,dot(r,vec3(-.44,.52,.732))),16.);
          totalEmissiveRadiance+=nacre*(.63+edge+story.y*.59)+tint*(.074+gleam*1.25);
          diffuseColor.rgb*=.47+.34*smoothstep(-.42,.3,r.y);
        }else if(mode==4.||mode==8.){
          float flow=mode==8.?-.57:.36;
          vec2 river=motif*vec2(6.,.49)+vec2(.04*cos(age),age*flow);
          float fire=texture2D(grain,river).b;
          float streak=pow(fire,3.);
          totalEmissiveRadiance+=tint*(.21+1.52*streak+story.y*.48+.13*sin(54.*motif.x+age*.42));
        }else if(mode==10.){
          float halo=smoothstep(.176,.95,edge);
          float stars=smoothstep(.825,.976,texture2D(grain,p*2.1).r);
          totalEmissiveRadiance+=vec3(.241,.061,.35)*halo+vec3(.22,.41,.67)*stars*stars;
        }else if(mode>=5.){
          vec2 at=vec2(mode==6.||mode==9.?.5:0.,mode==7.||mode==9.?0.:.5);
          vec2 pin=mode==5.?vec2(fract(motif.x),motif.y):motif;
          vec3 tex=texture2D(picture,at+.006+.488*pin).rgb;
          if(mode==6.){
            // Light from the caught tide travels up the loom, thread by thread.
            float height=story.y*1.26-.13;
            tex*=.62+.38*smoothstep(-.06,.06,height-motif.y);
            tex+=vec3(.92,.51,.12)*exp(-36.*abs(motif.y-height));
          }else if(mode==7.&&paint.y<.5){
            tex=vec3(tex.b,.61*tex.g+.39*tex.r,tex.r*.79);
          }else if(mode==5.){
            tex*=.82+.16*cos(motif.y*6.28-3.14)+.08*sin(site.x*2.28);
          }
          diffuseColor.rgb*=tex;
          totalEmissiveRadiance+=tex*tint*(.237+.17*story.x+.41*story.y);
        }
        totalEmissiveRadiance+=diffuseColor.rgb*(.149+edge*.127);
      `)
  }
  return m
}

// One local coordinate system per view. Only things behind the sea rail
// or inside existing collision stones are built here. Ribbons, sweeps and
// turned profiles share the same material and indexed vertex buffer.
function atelier(scene,lite){
  const xyz=[],uv=[],rgb=[],art=[],index=[]
  const palette=new Map(),sides=lite?5:8
  const shapes={
    box:new T.BoxGeometry(),
    bead:new T.IcosahedronGeometry(1),
    pearl:new T.SphereGeometry(1,lite?13:20,lite?9:13),
    jewel:new T.SphereGeometry(1,lite?18:30,lite?11:18),
    cut:new T.OctahedronGeometry(1),
    rod:new T.CylinderGeometry(1,1,1,sides),
    needle:new T.CylinderGeometry(.008,1,1,sides,1,true),
    stem:new T.CylinderGeometry(1,1,1,lite?4:5,1,true),
    taper:new T.CylinderGeometry(.47,1,1,lite?4:5,1,true)
  }
  const p=new T.Vector3(),q=p.clone(),size=p.clone(),Y=new T.Vector3(0,1,0)
  const matrix=new T.Matrix4(),rot=new T.Quaternion(),euler=new T.Euler()
  let motion=still,phase=0
  function move(kind=still,t=0){motion=kind;phase=t}
  function push(c,x,y,z,u,v,mode,light,k=1){
    let t=palette.get(c)
    if(!t){t=new T.Color(c);palette.set(c,t)}
    xyz.push(x,y,z);rgb.push(t.r*k,t.g*k,t.b*k);uv.push(u,v)
    art.push(mode,light,motion,phase)
  }
  function piece(shape,c,center,scale,mode=stonework,light=1,rotation=null){
    const g=typeof shape==='string'?shapes[shape]:shape
    const pts=g.attributes.position,tex=g.attributes.uv,start=xyz.length/3
    if(!rotation?.isQuaternion)rot.setFromEuler(euler.set(...(rotation||[0,0,0])))
    matrix.compose(p.fromArray(center),rotation?.isQuaternion?rotation:rot,size.fromArray(scale))
    for(let i=0;i<pts.count;i++){
      p.fromBufferAttribute(pts,i).applyMatrix4(matrix)
      push(c,p.x,p.y,p.z,tex.getX(i),tex.getY(i),mode,light)
    }
    if(g.index)for(const i of g.index.array)index.push(start+i)
    else for(let i=0;i<pts.count;i++)index.push(start+i)
  }
  function beam(c,a,b,r,mode=stonework,key='stem',light=1){
    p.fromArray(a);q.fromArray(b).sub(p)
    const h=q.length()
    p.addScaledVector(q,.5)
    rot.setFromUnitVectors(Y,q.normalize())
    piece(key,c,p.toArray(),[r,h,r],mode,light,rot)
  }
  function box(c,x,y,z,w,h,d,mode=stonework,angle=0,pitch=0,roll=0){
    piece('box',c,[x,y,z],[w,h,d],mode,1,[pitch,angle,roll])
  }
  // At a tapered edge, all the vertices of the last row can coincide.
  // Skip the collapsed half of each quad while keeping its individual UVs.
  function joins(i,j){
    i*=3;j*=3
    return abs(xyz[i]-xyz[j])+abs(xyz[i+1]-xyz[j+1])+abs(xyz[i+2]-xyz[j+2])<1e-7
  }
  function grid(c,cols,rows,mode,fn,light=1){
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const u=i/cols,v=j/rows,pt=fn(u,v,i,j),k=xyz.length/3
      push(c,pt[0],pt[1],pt[2],pt[4]??u,pt[5]??v,mode,light,pt[3])
      if(i&&j){
        const a=k-cols-2,b=a+1
        if(!joins(a,b)&&!joins(a,k-1))index.push(a,b,k-1)
        if(!joins(k,b)&&!joins(k,k-1))index.push(k-1,b,k)
      }
    }
  }
  function lathe(c,x,z,rows,mode=stonework,depth=1,n=lite?14:22){
    grid(c,n,rows.length-1,mode,(u,v,i,j)=>{
      const [y,r,k]=rows[j]
      return [x+r*sin(tau*u),y,z+r*cos(tau*u)*depth,k]
    })
  }
  function ring(c,center,r,width,mode=metal,tilt=0,n=lite?28:48,a=0,span=tau){
    grid(c,n,1,mode,(u,v)=>{
      const l=a+u*span,d=r+(v-.5)*width
      return [center[0]+sin(l)*d,center[1]+cos(l)*d*cos(tilt),center[2]+cos(l)*d*sin(tilt)]
    })
  }
  function strand(c,pts,w,mode=stonework,light=1){
    grid(c,pts.length-1,1,mode,(u,v,i)=>{
      const a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)]
      const [x,y,z]=pts[i],dx=b[0]-a[0],dy=b[1]-a[1]
      const f=w*(v-.5)/Math.max(.0001,Math.hypot(dx,dy))
      return [x-dy*f,y+dx*f,z]
    },light)
  }
  function local(x,z,yaw,fn){
    const start=xyz.length
    fn()
    for(let i=start;i<xyz.length;i+=3){
      const a=xyz[i],b=xyz[i+2]
      xyz[i]=x+a*cos(yaw)+b*sin(yaw)
      xyz[i+2]=z-a*sin(yaw)+b*cos(yaw)
    }
    move()
  }
  function submit(name,mat,x,z,yaw=0,margin=.4){
    const geo=new T.BufferGeometry()
    for(const [key,data,n] of [['position',xyz,3],['uv',uv,2],['color',rgb,3],['art',art,4]]){
      geo.setAttribute(key,new T.Float32BufferAttribute(data,n))
      data.length=0
    }
    geo.setIndex(index);index.length=0
    geo.computeVertexNormals();geo.computeBoundingSphere()
    geo.boundingSphere.radius+=margin
    const mesh=new T.Mesh(geo,mat)
    mesh.name=name;mesh.position.set(x,0,z);mesh.rotation.y=yaw
    scene.add(mesh)
    move()
    return mesh
  }
  return {piece,beam,grid,lathe,ring,box,strand,move,local,submit,lite}
}

const path=(count,fn)=>Array.from({length:count+1},(_,i)=>fn(i/count))
function pedestal(b,x,z,r,h=0){
  const {lathe}=b
  lathe(deep,x,z,[[-2.1,.82*r],[h-.61,.74*r],[h-.48,.96*r],[h-.13,r],[h,.93*r],[h,.01]])
  lathe(gold,x,z,[[h-.53,.935*r],[h-.41,.997*r],[h-.36,.994*r]],metal)
  lathe(stone,x,z,[[h-.35,r],[h-.12,r*1.03],[h+.012,.964*r],[h+.022,.01]])
}

function loom(b){
  const {piece,beam,grid,lathe,ring,box,strand,move,lite}=b
  // A pair of enormous threaded spindles draws the last twilight into silk.
  for(const s of [-1,1]){
    const x=4.27*s
    pedestal(b,x,0,1.23,.076)
    lathe(brass,x,0,[[0,.84],[.32,.91],[.44,.711],[.54,.66],[.86,.39],[6.45,.39],
      [6.65,.57],[6.87,.43],[7.18,.14],[7.22,0]],metal)
    lathe(lapis,x,0,[[.832,.60],[.98,.618],[2.1,.609],[3.29,.612],[4.4,.609],[5.79,.613],[5.83,.576]])
    for(let j=0;j<12;j++){
      const y=.945+j*.428
      lathe(j%3?0x906acf:gold,x,0,[[y,.629],[y+.047,.633]],j%3?stonework:metal,1,14)
    }
    for(const y of [.769,5.95,6.62]){
      lathe(gold,x,0,[[y-.123,.408],[y-.09,.75],[y+.09,.75],[y+.137,.32]],metal)
    }
    piece('cut',blush,[x,7.25,0],[.192,.509,.192],lamp,1.12)
    for(let j=0;j<4;j++){
      const x0=x+s*.44
      strand(j%2?blush:gold,path(16,t=>[x0+s*(1.31+j*.41)*sin(PI*t),6.5-5.69*t,.17*cos(t*PI)]),.041,metal)
    }
    for(const j of [-1,1]){
      const x1=x+1.21*j
      strand(brass,[[x,6.55,0],[x1,5.63,0],[x1,1.82,0],[x,.93,0]],.113,metal)
    }
  }
  for(const y of [.39,5.89,6.34]){
    beam(brass,[-4.54,y,0],[4.54,y,0],.15,metal,'rod')
    beam(gold,[-4.54,y+.145,0],[4.54,y+.145,0],.033,metal)
  }
  for(let i=0;i<41;i++){
    const x=(i/40-.5)*6.91
    strand(i%4?0xc6a8f1:gold,[[x,.14,.38],[x,5.91,.06],[x,6.33,.01]],.019,i%4?stonework:lamp,.82)
  }
  for(const s of [-1,1]){
    strand(gold,path(20,u=>[s*4.1*u,6.22+.99*(1-u)**2,.07]),.083,metal)
  }
  ring(gold,[0,6.92,0],.597,.066)
  ring(blush,[0,6.92,.041],.439,.031,lamp)
  piece('cut',sun,[0,6.92,.055],[.19,.478,.194],lamp,1.44)
  move(breeze)
  grid(0xffffff,lite?9:18,lite?7:11,silk,(u,v)=>[
    (u-.5)*5.87,.26+v*4.87,.577+.202*sin(v*PI)+.069*cos(10*PI*u)])
  move()
  for(const y of [.204,5.17]){
    beam(iron,[-3.17,y,.556],[3.17,y,.556],.109,stonework,'rod')
    for(const s of [-1,1])piece('bead',gold,[s*3.117,y,.55],[.169,.172,.189],metal)
  }
  for(let j=0;j<21;j++){
    const x=5.84*(j/20-.5)
    strand(j%2?blush:gold,[[x,.18,.671],[x+.04,-.19-.17*(j%2),.78]],.033,metal)
  }
  move(shuttle)
  piece('cut',gold,[0,5.511,.69],[.68,.136,.142],metal)
  piece('cut',blush,[0,5.511,.755],[.41,.082,.135],lamp,1.39)
  move()
}

// A colony of antler coral. Low polyhedra catch the light along the tips.
function reef(b,x,y,z,r,rand){
  const {beam,piece,lite}=b
  for(let j=0;j<(lite?4:7);j++){
    const a=j*2.399,c=j%3?coral:0xe4a0d4
    const u=r*cos(a),v=r*sin(a),h=r*(.34+.76*rand())
    const joint=[x+.38*u,y+.47*h,z+.38*v]
    const tip=[x+.72*u,y+h,z+.59*v]
    beam(c,[x,y,z],joint,r*.072,stonework,'taper')
    beam(c,joint,tip,r*.054,stonework,'taper')
    beam(c,joint,[tip[0]-.35*v,tip[1]-.11*h,tip[2]+.31*u],r*.042,stonework,'taper')
    piece('bead',blush,tip,[.052*r,.097*r,.052*r],lamp,.76)
  }
}

function pearlArcade(b,rand){
  const {piece,grid,lathe,ring,strand,move,lite}=b
  pedestal(b,0,0,3.39,.166)
  lathe(sea,0,0,[[.17,2.86],[.36,2.99],[.51,2.44],[.823,1.13],[.94,1.07],[.97,0]])
  lathe(gold,0,0,[[.291,3.02],[.36,3.05],[.409,2.845]],metal)
  // The upper and lower valves share a hinge but have different profiles.
  // Each of the seventeen scallops is modelled across the whole surface.
  const ribs=17,cols=ribs*(lite?4:6)
  function shell(u,v,top){
    const a=(u-.5)*2.742
    const flute=.5-.5*cos(tau*ribs*u)
    const r=v*(1.07-.105*abs(2*u-1)+flute*.052)
    const l=r*sin(a),h=r*cos(a)
    const wave=r*(.189*flute-.671*sin(v*PI))
    return top?[l*4.727,.872+5.79*h,-1.76-1.384*h+wave,.69+.31*flute]:
      [l*4.48,.98+.36*h+.85*wave,-1.76+5.73*h,.75+.25*flute]
  }
  for(const top of [true,false]){
    grid(top?0xffc5db:0xf4ebf1,cols,lite?6:10,nacre,(u,v)=>shell(u,v,top))
    const rim=path(cols,u=>shell(u,1,top))
    if(top)strand(gold,rim,.053,metal)
    else grid(gold,cols,1,metal,(u,v)=>{
      const [x,y,z]=shell(u,1,false)
      return [x,y-v*.12,z]
    })
    for(let i=0;i<ribs;i++){
      const a=(i+.5)/ribs
      const [x,y,z]=shell(a,.987,top)
      piece('bead',i%2?0xffdfbd:mint,[x,y,z],[.066,.066,.066],nacre)
      if(i%2&&!lite&&top){
        strand(0xffdeb2,path(12,v=>{
          const [x,y,z]=shell(a,.12+v*.83,true)
          return [x,y,z+.027]
        }),.03,metal)
      }
    }
  }
  // The pearl slowly lifts away from the hinge as its resonator is charted.
  move(rise,1.21)
  const jewel=[0,2.09,.209]
  piece('jewel',0xfffcfa,jewel,[1.32,1.32,1.32],nacre)
  piece('bead',0xfff1cf,[-.51,2.78,1.201],[.147,.196,.131],lamp,1.89)
  piece('bead',0xf1fffa,[-.28,2.613,1.405],[.074,.1,.088],lamp,1.79)
  ring(gold,jewel,1.867,.059,metal,-1.247)
  ring(0xffefdf,jewel,2.006,.021,lamp,-1.183)
  for(let i=0;i<12;i++){
    const a=i*tau/12
    piece('bead',i%3?blush:mint,[1.86*sin(a),2.09+.591*cos(a),.209-1.762*cos(a)],[.1,.1,.1],lamp,1.11)
  }
  move()
  for(const s of [-1,1]){
    reef(b,s*2.826,.29,.249,1.94,rand)
    reef(b,s*2.161,.187,1.824,1.16,rand)
    for(let i=0;i<(lite?8:17);i++){
      const x=s*(1.88+rand()*2.447),r=.041+rand()**2*.158
      move(bubble,rand())
      piece('bead',i%2?0xfff4fc:0x9bfdff,[x,.517,rand()*2.27-.58],[r,r,r],nacre)
    }
    move()
  }
}

function book(b,x,y,z,r,a,c){
  const {box,beam,piece,grid}=b
  // A tent of cream leaves inside two leather boards. The spine faces down.
  for(const s of [-1,1]){
    const w=.32*r,l=.492*r,h=.087*r
    const dx=s*w*.46*cos(a),dz=-s*w*.46*sin(a)
    box(c,x+dx,y,z+dz,w,.038*r,l,stonework,a,0,s*.339)
    box(0xffddb3,x+dx,y+.052*r,z+dz,w*.937,h,l*.901,stonework,a,0,s*.287)
    grid(0xffedcc,1,1,cover,(u,v)=>{
      const across=(u-.5)*w*.984,along=(v-.5)*l*.982
      const offset=across*cos(.339)+s*.008*r
      return [x+dx+offset*cos(a)+along*sin(a),y+s*across*sin(.339)-.022*r,z+dz-offset*sin(a)+along*cos(a)]
    })
  }
  beam(gold,[x-.262*r*sin(a),y-r*.029,z-.262*r*cos(a)],
    [x+.262*r*sin(a),y-r*.029,z+.262*r*cos(a)],.031*r,metal)
  piece('cut',sun,[x,y+.178*r,z],[.024*r,.071*r,.024*r],lamp,1.21)
}

function library(b,rand){
  const {piece,box,beam,grid,lathe,ring,strand,move,lite}=b
  // The stacks climb in terraces. Each bay touches the next on a circular
  // wall with the player close to the centre of curvature.
  const radius=14,step=.288
  for(let i=-3;i<=3;i++){
    const a=i*step,x=sin(a)*radius,z=radius*(1-cos(a))
    const high=[7.19,5.82,7.87,5.57][abs(i)]
    const cs=cos(a),sn=sin(a),width=2*radius*Math.tan(step*.5)
    function at(dx,y,dz){return [x+dx*cs-dz*sn,y,z+dx*sn+dz*cs]}
    box(iron,...at(0,(high-2)*.5,-.42),width+.041,high+2,.827,stonework,-a)
    for(let j=0;j<2;j++){
      const base=.063+j*(high-.063)*.5,h=(high-.063)*.5
      grid(0xffffff,2,1,books,(u,v)=>[...at(width*(u-.5),base+h*v,.024),1,u*1.47,v])
    }
    for(const y of [0,high*.5,high]){
      box(oak,...at(0,y,.068),width+.16,.157,.458,stonework,-a)
      box(gold,...at(0,y+.091,.293),width+.128,.048,.059,metal,-a)
    }
    for(const s of [-1,1]){
      const [px,,pz]=at(s*(width*.5-.123),0,.127)
      lathe(oak,px,pz,[[0,.137],[high+.259,.143],[high+.33,.041]],stonework,1,8)
      for(const y of [.167,high-.13])lathe(gold,px,pz,[[y-.12,.17],[y+.09,.169]],metal,1,8)
    }
    // Pointed gold canopies and star-lit reading lamps.
    const roof=path(18,t=>{
      const theta=t*PI
      return at(width*.497*cos(theta),high+sin(theta)*1.24+.161*(1-abs(cos(theta))),.126)
    })
    strand(gold,roof,.092,metal)
    const [cx,,cz]=at(0,0,.29)
    piece('cut',sun,[cx,high+.66,cz],[.178,.421,.168],lamp,1.24)
    if(i%2===0){
      for(const s of [-1,1]){
        const dx=s*.26-.812
        beam(gold,at(dx,.035,1.23),at(dx,high*.676,.276),.031,metal)
      }
      for(let j=0;j<12;j++){
        const t=j/12,y=.036+high*.66*t,d=1.23-.957*t
        beam(brass,at(-1.1,y,d),at(-.537,y,d),.025,metal)
      }
    }
  }
  // A page spiral bridges the nearest two balconies, flowing from the
  // scroll case below to the brass eyepiece over the central arch.
  for(let i=0;i<3;i++)ring(i===1?sun:gold,[0,5.651,.689],1.002+.15*i,i===1?.029:.061,i===1?lamp:metal)
  piece('cut',sun,[0,5.655,.718],[.181,.721,.181],lamp,1.67)
  const count=lite?8:15
  for(let j=0;j<count;j++){
    const u=j/count,a=u*tau*1.311
    const x=sin(a)*(3.08+u*1.68),z=3.47+cos(a)*1.71,y=.78+u*5.51
    move(spiral,a)
    book(b,x,y,z,1.37+rand()*.583,a*.641,j%2?0x975032:0x5d3774)
    for(let k=0;k<3;k++){
      piece('box',bone,[x+rand()-.49,y+rand()-.58,z+rand()-.573],[.214,.011,.272],stonework,1,[rand(),a,rand()])
    }
  }
  move()
}

function well(b,rand){
  const {piece,grid,lathe,beam,strand,ring,move,lite}=b
  pedestal(b,0,0,3.56,.12)
  for(const [y,r] of [[.14,3.29],[.937,2.49],[1.73,1.734]]){
    lathe(sea,0,0,[[y,r*.63],[y+.313,r*.73],[y+.504,r],[y+.648,r*.96],[y+.72,r*.816],[y+.72,0]])
    lathe(gold,0,0,[[y+.514,r*1.01],[y+.679,r*.967]],metal)
    lathe(mint,0,0,[[y+.73,.05],[y+.73,r*.93]],lamp,1,32)
    for(let j=-3;j<=3;j++){
      const a=j*.524
      grid(0x4dcddf,lite?3:6,5,stream,(u,v)=>{
        const rho=r*.9+.84*v+.19*sin(v*PI)
        const t=a+(u-.5)*.269
        return [rho*sin(t),y+.757+.057*sin(v*PI)-1.017*v*v,rho*cos(t),.77+.23*sin(27*u),u,1-v]
      })
    }
  }
  // A clock turns around the falling stars. Its hands are driven by the
  // scene clock; the gold sand travels up while the blue water flows down.
  const cy=4.12
  for(const [r,w,c] of [[3.87,.084,gold],[3.69,.167,brass],[3.41,.031,mint],[3.29,.047,gold]]){
    ring(c,[0,cy,-1.193],r,w,c===mint?lamp:metal,0,lite?44:84)
  }
  for(let j=0;j<60;j++){
    const a=tau*j/60,x=sin(a),y=cos(a)
    beam(j%5?gold:bone,[3.61*x,cy+3.61*y,-1.15],[(j%5?3.43:3.01)*x,cy+(j%5?3.43:3.01)*y,-1.15],j%5?.024:.053,metal)
    if(j%5===0)piece('cut',sun,[x*3.808,cy+y*3.808,-1.122],[.096,.182,.128],lamp,1.38,[0,0,-a])
  }
  for(const [speed,r] of [[.12,2.74],[-.39,3.35]]){
    move(minute,speed)
    beam(gold,[0,cy-.88,-.899],[0,cy+r,-.899],.062,metal)
    piece('cut',mint,[0,cy+r-.227,-.899],[.153,.52,.113],lamp)
  }
  move()
  const yy=4.32
  lathe(gold,0,0,[[yy-.119,.13],[yy-.061,.249],[yy+.061,.249],[yy+.119,.13]],metal)
  for(let j=0;j<8;j++){
    const a=tau*j/8
    piece('cut',sun,[.184*sin(a),yy,.184*cos(a)],[.139,.211,.139],lamp,1.811)
  }
  for(const s of [-1,1]){
    lathe(gold,0,0,[[yy+s*1.828,1.711],[yy+s*1.97,1.801],[yy+s*2.138,1.622],[yy+s*2.138,.003]],metal,.91)
    lathe(s>0?0xffa036:0x4bd5f6,0,0,[[yy,.062],[yy+s*.48,.177],[yy+s*1.27,.868],[yy+s*1.613,1.168],[yy+s*1.79,1.189]],s>0?sand:stream,.94)
    for(let j=0;j<7;j++){
      const phi=j*tau/7
      const pts=path(14,u=>{
        const r=.173+u*u*1.383
        return [r*sin(phi),yy+s*1.826*u,r*cos(phi)]
      })
      strand(gold,pts,.052,metal)
    }
    const x=s*1.645
    lathe(brass,x,0,[[2.48,.188],[2.621,.141],[3.05,.076],[5.754,.079],[5.974,.133],[6.278,.092]],metal,1,10)
    piece('cut',mint,[x,4.255,0],[.191,.473,.191],lamp,1.53)
    for(let j=0;j<(lite?9:22);j++){
      const r=.036+rand()*.067
      move(bubble,rand())
      piece('cut',j%2?mint:sun,[s*(1.891+rand()*1.02),1.026,rand()*1.769],[r,r*1.72,r],lamp,1.44)
    }
    move()
  }
}

function lantern(b,x,y,z,r){
  const {piece,beam}=b
  piece('bead',sun,[x,y,z],[r,.98*r,r],lamp,1.54)
  for(const s of [-1,1]){
    piece('rod',gold,[x,y+s*.872*r,z],[r*.685,.25*r,r*.685],metal)
    beam(brass,[x+s*r*.873,y+.708*r,z],[x+s*r*.873,y-.714*r,z],r*.063,metal)
  }
}

function barge(b,side){
  const {piece,grid,beam,box,move,strand,lite}=b
  const sway=side<0?.93:4.1
  move(float,sway)
  // The little fishing fleet has been collecting the falling stars. Each
  // hull rides the swell in one piece, even the scraps of rigging.
  function hull(t,v,s){
    const x=(t-.5)*11.37,f=sin(PI*t),g=1-f
    return [x,-1.83+v*2.069+1.375*g*g,
      s*((.769+.773*v)*pow(Math.max(f,0),.52)+.037),.693+.298*v]
  }
  for(const s of [-1,1]){
    grid(oak,24,4,stonework,(u,v)=>hull(u,v,s))
    for(const h of [.501,.734,.981]){
      const pts=path(24,u=>{
        const [x,y,z]=hull(u,h,s)
        return [x,y,z+s*.026]
      })
      strand(h===.734?sea:gold,pts,h===.734?.29:.079,h===.734?stonework:metal)
    }
    grid(iron,24,1,stonework,(u,v)=>{
      const [x,y,z]=hull(u,1,s)
      return [x,y,z*v]
    })
    for(let j=-4;j<=4;j++){
      const [x,y,z]=hull(.5+j*.089,.744,s)
      piece('cut',sun,[x,y,z+s*.053],[.119,.139,.117],lamp,.784)
    }
    beam(gold,[s*5.581,1.438,0],[s*5.809,2.501,0],.172,metal,'taper')
    piece('cut',mint,[s*5.797,2.526,0],[.154,.406,.157],lamp,1.37)
  }
  const mast=side*.536,tip=side*.367
  beam(oak,[mast,.243,0],[tip,7.673,0],.182,stonework,'taper')
  const spar=(u,v)=>[(u-.5)*(v?6.088:6.815)+side*.713,
    v?6.724+side*(u-.5)*.887:2.02-side*(u-.5)*.331,.207]
  for(const v of [0,1]){
    beam(oak,spar(-.06,v),spar(1.06,v),.094)
    for(const u of [-.047,1.047])piece('bead',gold,spar(u,v),[.137,.139,.136],metal)
  }
  for(const s of [-1,1]){
    strand(bone,path(14,t=>[tip+(s*5.283-tip)*t,7.414-6.22*t-.74*sin(t*PI),-.197]),.029)
    strand(gold,path(14,t=>[tip+(s*4.094-tip)*t,7.39-6.5*t-.7*sin(t*PI),.069]),.025,metal)
  }
  grid(side<0?0xffede6:0xffd6bc,lite?9:16,lite?7:11,sail,(u,v)=>{
    const lower=spar(u,0),upper=spar(u,1)
    return [lower[0]*(1-v)+upper[0]*v+side*.39*sin(v*PI),
      lower[1]*(1-v)+upper[1]*v-.169*sin(u*PI),
      .273+.938*sin(PI*v)*(.662+.338*sin(PI*u)),.84+.16*sin(v*PI)]
  },side<0?1:0)
  move(pennant,sway)
  grid(side<0?0xd45856:0x26988e,10,1,stonework,(u,v)=>[
    tip+2.48*side*u,7.524+v*.732*(1-u)+.145*cos(tau*u),.116*sin(tau*u)])
  move(float,sway)
  // Nets drying at the rail with amber floats hanging along their lower edge.
  for(let j=-5;j<=5;j++){
    const x=j*.777,y=.877+.396*(j/5)**2,z=1.489-.367*(j/5)**2
    lantern(b,x,y,z,.142)
    if(j===-5)continue
    for(const s of [-1,1]){
      const x1=x-.743,z1=1.489-.367*((j-1)/5)**2
      strand(bone,[[x1,y+s*.247,z1],[x,y-s*.247,z]],.021)
    }
  }
  for(let j=0;j<5;j++){
    const x=side*(-4.091+j*.543),h=.671+abs(x)*.074
    box(j%2?brass:sea,x,h,.126,.561,.569,.677,stonework)
    box(iron,x,h+.173,.126,.587,.07,.686)
  }
  move()
  // Floating timbers mark the moorings but stay outboard of the sea rail.
  for(const s of [-1,1]){
    const x=s*4.413,z=3.354
    beam(oak,[x,-1.8,z],[x,1.811,z],.13)
    for(let i=0;i<4;i++)piece('rod',bone,[x,1.29+i*.076,z],[.168,.064,.165])
    lantern(b,x,1.942,z,.191)
    strand(oak,path(12,t=>[x+s*.481*t,1.44-.358*t-.5*sin(t*PI),z-3.19*t]),.074)
  }
}

function noon(b){
  const {piece,grid,beam,ring,strand,move,lite}=b
  // An empty dais between two resting sunbirds. Their open wings frame
  // the eclipsed sun, with a low, clear horizon in the centre for combat.
  for(const s of [-1,1]){
    const x=s*5.712
    pedestal(b,x,0,1.73,.265)
    piece('pearl',bone,[x,1.204,-.09],[1.21,.837,.782],nacre,1,[0,0,s*.245])
    ring(gold,[x-.44*s,2.921,-.45],1.043,.069)
    ring(sun,[x-.44*s,2.921,-.44],.928,.036,lamp)
    for(let i=-4;i<=4;i++){
      const a=i*.348
      const x1=x-.44*s
      beam(gold,[x1+1.012*sin(a),2.921+1.012*cos(a),-.45],
        [x1+1.314*sin(a),2.921+1.314*cos(a),-.45],.063,metal,'needle')
    }
    // Layered flight feathers with gilded central shafts.
    for(let i=0;i<9;i++){
      const q=i/8,root=[x+.529*s,1.119+.312*q,.331*q],tip=[x+s*(2.478+1.094*q),4.781-3.327*q,-.507+q*.675]
      const feather=(u,v)=>{
        const f=u*2-1,w=pow(Math.max(0,sin(v*PI)),.63)
        return [root[0]+(tip[0]-root[0])*v+s*w*(.437*f-.571),
          root[1]+(tip[1]-root[1])*v+w*(.226-.256*f),
          root[2]+(tip[2]-root[2])*v+.381*w*(1-.62*abs(f)),.65+.34*(1-abs(f))]
      }
      grid(i%2?0xa5cada:bone,lite?2:4,lite?4:8,nacre,feather)
      strand(gold,path(8,v=>{
        const [x,y,z]=feather(.5,v)
        return [x,y,z+.016]
      }),.039,metal)
    }
    // A bent neck, jade eye and long beak tilted towards the vacant crown.
    const neck=path(12,t=>[x-s*(.631+.269*sin(t*PI)),1.2+1.725*t,.105+.257*t])
    grid(bone,lite?8:14,12,nacre,(u,v,i,j)=>{
      const [x,y,z]=neck[j],r=.427-.242*sin(v*2.19)
      return [x+sin(tau*u)*r,y,z+cos(tau*u)*r]
    })
    piece('pearl',bone,[x-.822*s,2.966,.396],[.471,.327,.338],nacre)
    piece('bead',deep,[x-1.038*s,3.013,.649],[.109,.082,.084])
    piece('bead',mint,[x-1.061*s,3.023,.712],[.054,.051,.053],lamp,1.481)
    beam(gold,[x-1.157*s,2.887,.421],[x-2.344*s,2.229,.529],.182,metal,'needle')
    for(let j=0;j<3;j++){
      beam(gold,[x-.719*s,3.073,.351],[x+s*(.217+.225*j),3.655-.191*j,.114],.076,metal,'needle')
    }
    for(const y of [.969,1.173,1.42]){
      strand(gold,path(10,t=>[x+s*(t-.5)*1.475,y-.197*sin(t*PI),.514+.226*sin(t*PI)]),.043,metal)
    }
    piece('cut',sun,[x,.918,.726],[.179,.279,.166],lamp,1.36)
  }
  pedestal(b,0,0,2.039,-.028)
  move(rise,.545)
  ring(gold,[0,.186,0],1.781,.126,metal,PI/2)
  for(let i=0;i<12;i++){
    const a=i*tau/12,x=1.771*sin(a),z=1.771*cos(a)
    beam(gold,[x,.126,z],[x*1.134,i%3?.726:1.052,z*1.134],.126,metal,'needle')
    piece('cut',i%3?mint:sun,[x*1.099,.478,z*1.099],[.076,.164,.076],lamp,1.191)
    strand(brass,path(10,t=>[1.779*sin(a+t*PI/6),.376-.21*sin(t*PI),1.779*cos(a+t*PI/6)]),.051,metal)
  }
  move()
}

// Ten freestanding collision stones are part of the courts, not scenery
// in the sea. Turn the existing footprints into working stations for their
// respective landmarks. Arrival's flowering instruments remain unchanged.
export function chamberOf(layout,b){
  return layout.regions.findIndex(r=>abs(b.x-r.x)<=r.w/2&&abs(b.z-r.z)<=r.d/2)
}
function station(b,index,block,rand){
  const {grid,lathe,ring,strand,box,piece,beam,move,lite}=b
  const {w,d,h}=block,r=.5*Math.min(w,d)
  const base=[lapis,0x76a4be,oak,sea,oak,stone][index]
  box(deep,0,.11,0,w,.22,d)
  box(gold,0,.249,0,w-.03,.068,d-.03,metal)
  box(base,0,.356,0,w-.06,.147,d-.06)
  lathe(stone,0,0,[[.421,r],[.565,.97*r],[.718,r*.758],[.745,.006]])
  if(index===0){
    // Thread bobbins and dangling weighted heddles, one for each tide.
    const top=h-.91
    lathe(iron,0,0,[[.71,r*.443],[top+.429,r*.348],[h,0]])
    for(const y of [.754,top]){
      lathe(gold,0,0,[[y-.086,r*.439],[y,r*.926],[y+.125,r*.933],[y+.212,r*.458]],metal)
    }
    for(let j=0;j<5;j++){
      const low=.894+j*(top-.875)/5,high=low+(top-.875)/5
      const a=r*(.666+.085*cos(j*2.491))
      lathe([0x381861,0x4c3794,0x8451ab,0xbd5da4,0xe09092][j],0,0,
        [[low,a-.041],[low+.039,a],[high-.046,a],[high,a-.034]])
      for(let k=0;k<3;k++){
        const y=low+(high-low)*(.217+.264*k)
        lathe(k===0?gold:0xeb98cf,0,0,[[y,a+.012],[y+.018,a+.012]],k===0?metal:stonework,1,16)
      }
    }
    for(let j=0;j<7;j++){
      const a=j*tau/7,x=.837*sin(a),z=.837*cos(a),y=top-(.96+.41*sin(a))
      beam(gold,[x,top+.055,z],[x,y,z],.013,metal)
      piece('cut',blush,[x,y,z],[.051,.163,.063],lamp,1.25)
    }
    piece('cut',blush,[0,top+.528,0],[.233,.375,.229],lamp,1.176)
  }else if(index===1){
    const cy=h-.972
    lathe(sea,0,0,[[.737,.696],[.984,.809],[1.18,.53],[cy-1.292,.432],[cy-.91,.684],[cy-.798,.89],[cy-.675,.091]],nacre)
    for(const y of [1.046,cy-.884])lathe(gold,0,0,[[y-.031,.755],[y,.777],[y+.069,.736]],metal)
    for(const s of [-1,1])reef(b,s*.321,.765,.28,.812,rand)
    for(let j=0;j<7;j++){
      const a=j*tau/7
      const x=sin(a),z=cos(a)
      beam(bone,[.376*x,cy-.847,.376*z],[.938*x,cy+.089,.938*z],.217,nacre,'needle')
      piece('bead',blush,[.916*x,cy+.087,.916*z],[.073,.094,.071],lamp,.814)
    }
    move(float,.72)
    piece('pearl',0xfbe9ed,[0,cy,.048],[.631,.631,.631],nacre)
    ring(gold,[0,cy,.048],.825,.041,metal,1.306)
    move()
  }else if(index===2){
    const top=h-1.019
    box(iron,0,(top+.655)*.5,0,1.377,top-.651,1.377)
    for(let j=0;j<4;j++){
      const a=j*PI/2,x=sin(a),z=cos(a)
      grid(0xffede4,1,1,books,(u,v)=>[x*.701+(u-.5)*1.393*z,.72+v*(top-.72),z*.701-(u-.5)*1.393*x])
      const px=(x+z)*.703,pz=(z-x)*.703
      beam(brass,[px,.61,pz],[px,top,pz],.061,metal)
    }
    for(const y of [.682,top])box(gold,0,y,0,1.589,.174,1.589,metal)
    move(float,.48)
    book(b,0,top+.389,0,2.031,-.245,0x983e28)
    move()
  }else if(index===3){
    const cy=h-1.218
    lathe(deep,0,0,[[.728,.679],[1.038,.789],[1.11,.413],[cy-.827,.371],[cy-.74,.731],[cy-.69,0]])
    lathe(mint,0,0,[[.947,.77],[1.089,.901],[cy-.818,.763]],stream)
    lathe(gold,0,0,[[cy-.961,.69],[cy-.823,.819],[cy-.68,.66]],metal)
    for(const s of [-1,1]){
      beam(gold,[s*.587,cy-.748,0],[s*.81,cy+.939,0],.046,metal)
      lathe(s>0?sun:mint,0,0,[[cy,.044],[cy+s*.707,.553],[cy+s*.866,.538]],sand)
    }
    lathe(gold,0,0,[[cy+.84,.717],[cy+.982,.789],[cy+1.052,.163],[cy+1.211,0]],metal)
    ring(gold,[0,cy,0],.949,.059)
  }else if(index===4){
    // Winches and mooring line stand in for columns on the timber quay.
    lathe(oak,0,0,[[.676,.803],[.787,.874],[1.02,.46],[h-.698,.338],[h-.573,.28],[h-.53,0]])
    for(const y of [.96,1.142,2.566,2.75,2.929]){
      lathe(bone,0,0,[[y,.493],[y+.051,.526],[y+.113,.491]],stonework,1,14)
    }
    for(const s of [-1,1]){
      beam(brass,[s*.34,2.748,0],[s*.868,3.242,0],.081,metal)
      beam(gold,[s*.796,3.18,0],[s*.796,2.049,0],.017,metal)
      lantern(b,s*.796,1.926,0,.194)
      box(oak,s*.545,.878,.318,.47,.491,.62)
      for(const y of [.715,1.041])box(iron,s*.545,y,.318,.497,.062,.644)
    }
    piece('cut',sun,[0,h-.333,0],[.179,.333,.179],lamp,1.715)
  }else{
    const cy=h-1.027
    lathe(stone,0,0,[[.722,.69],[1.17,.627],[1.243,.41],[cy-1.22,.374],
      [cy-1.079,.53],[cy-.917,.64],[cy-.853,0]],nacre)
    for(const y of [1.191,cy-1.04])lathe(gold,0,0,[[y-.08,.65],[y+.07,.619]],metal)
    for(const s of [-1,1]){
      for(let i=0;i<4;i++){
        const x=s*(.439+.121*i)
        beam(gold,[s*.25,cy-1.046,.012],[x,cy+.603-.076*i,-.43],.137,metal,'needle')
      }
    }
    ring(gold,[0,cy,0],.818,.071)
    ring(sun,[0,cy,.061],.637,.041,lamp)
    piece('pearl',0x120c24,[0,cy,0],[.534,.534,.534],eclipse)
    piece('cut',sun,[.374,cy+.374,.174],[.128,.221,.129],lamp,1.967)
  }
}

// A landmark, its associated columns, and every moving detail are submitted
// together. The two barges have separate bounds on opposite ends of the quay.
export function landmarks(scene,layout,lite,grain,clock){
  let seed=707635
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const atlas=illustration(rand,lite)
  const b=atelier(scene,lite),states=layout.regions.map(()=>({value:new T.Vector2()}))
  function place(index,x,z,angle,draw,side=0){
    draw(b,rand)
    for(const block of layout.blocks){
      if(block.barrier||chamberOf(layout,block)!==index||side*block.x<0)continue
      const dx=block.x-x,dz=block.z-z
      b.local(dx*cos(angle)-dz*sin(angle),dx*sin(angle)+dz*cos(angle),-angle,()=>station(b,index,block,rand))
    }
    const mat=finish(atlas,grain,clock,states[index])
    b.submit(layout.gates[index].name,mat,x,z,angle,index===1||index===3?4.91:1.31)
  }
  place(0,-28.31,5.217,PI/2,loom)
  place(1,29.38,2.481,-PI/2,pearlArcade)
  place(2,-22.47,-30.48,.274,library)
  place(3,19.81,-29.57,-.341,well)
  for(const s of [-1,1])place(4,s*9.46,29.84,PI+s*.17,b=>barge(b,s),s)
  place(5,0,-26.719,0,noon)
  let previous=Number.NEGATIVE_INFINITY
  return (mask,snapshot)=>{
    const delta=clock.value-previous
    previous=clock.value
    const step=delta>=0?Math.min(1,delta*.825):1
    const chart=snapshot?.[2145]|0
    for(let i=0;i<states.length;i++){
      const v=states[i].value
      v.x=(mask>>i)&1
      v.y=(chart&(1<<(i+1)))?Math.min(1,v.y+step):0
    }
  }
}
