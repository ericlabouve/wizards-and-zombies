import * as T from 'three'

const {sin,cos,PI,abs,pow,max,min,sqrt}=Math
const {smoothstep,lerp}=T.MathUtils
const tau=2*PI
const body=0,lid=1,lock=2,key=3,sign=4,outer=5,inner=6,moon=7,sun=8
const black=0,brass=1,nacre=2,bone=3,light=4,shade=5,slit=6
const height=.559,face=.61,hingeY=.795,hingeZ=-.502

// A closed, ribbed bivalve over a hollow coffer. Each joint carries its
// local position, so the moving shell and all its metalwork share one mesh.
function coffer(lite,raised){
  const points=[],ornament=[],index=[]
  let part=body
  function grid(color,n,m,at,round=false){
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      const [x,y,z,value=1,pattern=0]=at(i/n,j/m,i,j)
      const k=points.length/3
      points.push(x,y,z)
      ornament.push(part,color,value,pattern)
      if(i&&j){
        if(!round||j>1)index.push(k-n-2,k-n-1,k-1)
        if(!round||j<m)index.push(k-1,k-n-1,k)
      }
    }
  }
  const segments=lite?16:24
  function drop(color,x,y,z,rx,ry,rz,value=1,n=lite?6:8,m=lite?3:4){
    grid(color,n,m,(u,v)=>{
      const a=u*tau,b=(v-.5)*PI
      return [x+cos(a)*rx*cos(b),y+ry*sin(b),z+sin(a)*rz*cos(b),value]
    },true)
  }
  // Parallel transport keeps the brass wire from twisting on tight bends.
  function wire(color,n,path,thick,value=1,sides=lite?4:6){
    const loop=[],axis=new T.Vector3(),radial=new T.Vector3(),side=new T.Vector3()
    for(let i=0;i<=n;i++)loop.push(new T.Vector3(...path(i/n)))
    const frame=[]
    for(let i=0;i<=n;i++){
      axis.subVectors(loop[min(n,i+1)],loop[max(0,i-1)]).normalize()
      if(!i)radial.set(0,abs(axis.y)>.8?0:1,abs(axis.y)>.8?1:0)
      side.crossVectors(axis,radial).normalize()
      radial.crossVectors(side,axis)
      frame.push([radial.clone(),side.clone()])
    }
    grid(color,n,sides,(u,v,i)=>{
      const a=v*tau,r=typeof thick==='function'?thick(u):thick
      const [p,q]=frame[i],o=loop[i],c=r*cos(a),s=r*sin(a)
      return [o.x+p.x*c+q.x*s,o.y+p.y*c+q.y*s,o.z+p.z*c+q.z*s,value]
    })
  }
  function rim(color,x,y,z,r,w,value=1,n=segments){
    grid(color,n,lite?4:5,(u,v)=>{
      const a=tau*u,b=tau*v
      return [x+(r+w*cos(b))*cos(a),y+(r+w*cos(b))*sin(a),z+w*sin(b),value]
    })
  }
  function peg(color,x0,x1,y,z,r,value){
    grid(color,8,1,(u,v)=>[lerp(x0,x1,v),y+r*cos(tau*u),z+r*sin(tau*u),value])
  }
  // Stepped, chamfered bronze castings. Rows are height, half extents
  // and reflected light. A narrow black groove separates each band.
  function band(color,rows){
    const edges=[[1,1,1,0],[1,1,0,1],[1,-1,0,1],[1,-1,1,0],
      [-1,-1,1,0],[-1,-1,0,1],[-1,1,0,1],[-1,1,1,0]]
    for(let k=0;k<8;k++)grid(color,1,rows.length-1,(u,v,i,j)=>{
      const [y,w,d,value]=rows[j],[x,z,a,b]=edges[(k+i)%8]
      return [x*max(0,w-.115*a),y,z*max(0,d-.115*b),value]
    })
  }
  if(raised)band(black,[[-.65,1,.65,.23],[-.12,1,.65,.57],[-.08,1.04,.69,1],
    [-.054,1.04,.69,.64],[-.035,.96,.61,1],[-.035,0,0,.65]])
  band(black,[[.012,.763,.396,.45],[.085,.815,.447,.68],[.173,.856,.483,1],
    [.242,.807,.442,.45],[.313,.818,.46,.74],[.596,.842,.478,.94],[.702,.851,.488,.55]])
  band(brass,[[.074,.818,.453,.38],[.089,.842,.479,.89],[.147,.861,.496,.74],
    [.17,.875,.507,1.36],[.192,.875,.507,.85],[.216,.816,.452,.49]])
  band(brass,[[.64,.839,.478,.34],[.673,.862,.505,1.2],[.69,.873,.515,.79],
    [.731,.873,.515,.64],[.739,.866,.507,.24],[.754,.873,.515,1.2],
    [.779,.873,.515,.94],[.786,.76,.401,1.05],[.699,.697,.371,.38]])
  band(shade,[[.699,.697,.371,1],[.514,.662,.342,1],[.514,.001,.001,1]])

  // The two riveted straps run under the box. The spiral plates between
  // them echo the great shell flanking the northern approach.
  for(const side of [-1,1]){
    const x=side*.61
    for(const z of [-1,1]){
      grid(brass,8,4,(u,v,i,j)=>{
        const y=[.128,.248,.42,.633,.756][j],off=[.493,.466,.469,.491,.516][j]
        const flare=abs(2*v-1)
        const depth=[-.019,.017,.023,.009,.007,.009,.023,.017,-.019][i]
        const value=[.426,1.07,1.39,.37,.63,.37,1.39,1.07,.426][i]
        return [x+(u-.5)*(.113+.077*flare),y,z*(off+depth),value]
      })
      for(const y of [.284,.588])drop(brass,x,y,z*(.467+.046*y),.029,.029,.022,1.58,7,3)
      drop(black,x,.076,z*.365,.145,.102,.117,1.2)
      drop(brass,x,.057,z*.365,.122,.044,.107,.94,8,3)
    }
    const handle=t=>[side*(.882+.057*sin(PI*t)),.532-.222*sin(PI*t),.18*cos(PI*t)]
    wire(brass,lite?9:15,handle,t=>.022+.017*sin(PI*t),1.18)
    for(const s of [-1,1]){
      drop(brass,side*.839,.539,s*.18,.063,.078,.067,.81)
      drop(black,side*.873,.539,s*.18,.049,.044,.044,1.4)
    }
    const coil=t=>{
      const a=t*PI*3.47-1.58,r=.143*(1-t)+.014
      return [side*(.383+cos(a)*r),.449+sin(a)*r,.49+.009*sin(a)]
    }
    wire(brass,lite?13:26,coil,t=>.008+.009*sin(t*PI),1.19,4)
    for(let j=0;j<(lite?5:9);j++){
      const [x,y,z]=coil((j+.5)/(lite?9:16))
      drop(nacre,x,y,z+.006,.018,.018,.013,1.14,5,2)
    }
    for(const y of [.274,.61]){
      wire(brass,7,t=>[side*(.109+.435*t),y+.041*sin(PI*t)*(y<.5?-1:1),.467+y*.04],.009,.85,4)
    }
    // Three knuckles share the same hinge pin.
    peg(brass,x-.156,x+.156,hingeY,hingeZ,.036,.76)
    for(const dx of [-.112,.112])peg(brass,x+dx-.042,x+dx+.042,hingeY,hingeZ,.055,1.05)
  }

  // A lunar transit on the back echoes the sun in the lock.
  rim(brass,0,.444,-.486,.167,.013,1.16)
  drop(nacre,0,.444,-.48,.158,.158,.033,1.45,16,6)
  drop(black,.032,.444,-.501,.122,.126,.031,.82,14,5)
  for(const side of [-1,1]){
    for(const dir of [-1,1])wire(brass,lite?6:11,t=>{
      const y=.445+dir*(.161-.113*t+.019*sin(t*tau))
      return [side*(.508*t+.028),y,-.46-.063*y]
    },u=>.006+.008*(1-u),1.61,4)
    for(let j=0;j<4;j++){
      const x=side*(.237+.074*j),w=j?.019:.03
      drop(j?brass:bone,x,.446,-.482,w,w,.019,1.4,6,3)
    }
  }

  // Fixed bezel and revolving escapement. The aperture is a dark cut
  // through a small ivory rose, visible even from the approach to court.
  drop(black,0,height,.495,.262,.231,.084,1.19,segments,6)
  rim(brass,0,height,.541,.238,.023,.84)
  rim(brass,0,height,.572,.19,.013,1.29)
  for(let i=0;i<12;i++){
    const a=tau*i/12
    drop(brass,.217*cos(a),height+.217*sin(a),.565,.012,.012,.012,1.39,5,2)
  }
  part=lock
  drop(brass,0,0,-.049,.18,.18,.052,.68,segments,6)
  drop(bone,0,0,-.014,.119,.119,.024,1.22,segments,4)
  rim(brass,0,0,.006,.107,.011,1.62)
  for(let i=0;i<8;i++){
    const a=tau*i/8
    grid(brass,2,2,(u,v)=>{
      const r=.103+.073*v,w=(u-.5)*(.014+.045*sin(v*PI))
      return [r*cos(a)-w*sin(a),r*sin(a)+w*cos(a),.009-.022*v+.012*sin(PI*u),1.36]
    })
  }
  drop(slit,0,.021,.013,.039,.039,.006,1,12,4)
  grid(slit,1,1,(u,v)=>[(u-.5)*(.061-.036*v),-.065+.083*v,.016])

  part=lid
  for(const s of [-1,1])peg(brass,s*.61-.069,s*.61+.069,hingeY,hingeZ,.058,1.51)
  // A fan of scallops follows a rounded rectangle. Alternating flutes
  // carry a pale edge all the way to the heavily worn lip.
  const ribs=15
  function valve(s,t,inside=false,offset=0){
    const a=(s-.5)*PI,x=sin(a),z=max(0,cos(a))
    const ridge=sin(PI*ribs*s)**2
    const distance=pow(pow(x/.899,8)+pow(z/1.06,8),-.125)
    const r=t*(distance+(.03*ridge-.013)*t*t)
    const arch=pow(max(0,sin(PI*t)*z),.56)
    const y=hingeY+offset+(inside?.002+.257*arch:.049+(.352+.076*ridge)*arch)
    const warm=inside?.68+.21*t:.294+.69*ridge+.097*cos(9*t)
    return [r*x,y,hingeZ+r*z,warm,inside?-t:t]
  }
  const spans=ribs*(lite?4:6)
  for(const inside of [false,true])
    grid(nacre,spans,inside?(lite?4:6):(lite?7:10),(s,t)=>valve(s,.5-.5*cos(t*PI),inside))
  grid(brass,spans,3,(s,t)=>{
    const p=valve(s,1,false,-.051*t)
    p[3]=.784+.641*sin(t*PI)
    return p
  })
  for(const s of [0,1])grid(brass,1,2,(t,v)=>valve(s,t,false,-.051*v))
  for(let i=0;i<=ribs;i++){
    const s=i/ribs
    const wide=i===4||i===11
    if(lite&&!wide&&i%2)continue
    grid(brass,2,lite?7:12,(u,v)=>{
      const width=(wide?.012:.004)*(.76+v*.36)
      const t=.5-.5*cos(v*PI)
      const p=valve(s+(u-.5)*width,t,false,.007+.009*sin(PI*u))
      p[3]=.63+.76*sin(PI*u)
      return p
    })
  }
  // A rotating miniature of the sun belongs inside the shell, under a
  // compass rose that only becomes visible when the lid is lifted.
  for(let i=0;i<12;i++){
    const a=tau*i/12
    grid(brass,2,5,(u,v)=>{
      const r=.088+(i%2?.157:.307)*v
      const x=r*cos(a)-(u-.5)*.043*sin(a)*sin(PI*v)
      const z=.511+r*sin(a)+(u-.5)*.043*cos(a)*sin(PI*v)
      const s=.5+Math.atan2(x,z)/PI
      const end=valve(s,1)
      const p=valve(s,Math.hypot(x,z)/Math.hypot(end[0],end[2]-hingeZ),true,-.009)
      p[3]=1.34
      return p
    })
  }
  drop(brass,0,1.041,.016,.127,.067,.127,1.1,16,5)
  drop(black,0,1.012,.016,.105,.052,.105,1.27,16,5)
  drop(brass,0,.899,-.483,.199,.143,.09,1.12,14,6)
  drop(nacre,0,.947,-.534,.11,.088,.092,1.7)

  // The same small star identifies the chest with and without a key.
  // The cut key has a hollow bow, turned shank and three separate wards.
  part=sign
  drop(light,0,0,0,.089,.113,.082,1.4,4,2)
  rim(light,0,0,0,.17,.007,1.07)
  const idle=index.length
  part=key
  rim(bone,0,0,0,.126,.027,1.36)
  rim(brass,0,0,0,.156,.009,2.09)
  for(let i=0;i<3;i++){
    const a=tau*i/3+PI*.5
    drop(bone,.159*cos(a),.159*sin(a),0,.038,.038,.031,1.25,7,4)
    drop(brass,.159*cos(a),.159*sin(a),.025,.021,.021,.015,1.7,6,3)
  }
  wire(bone,1,t=>[0,-.125-.408*t,0],.025,1.46,8)
  for(const y of [-.156,-.211,-.392,-.526])
    drop(brass,0,y,0,.041,.021,.041,2.07,8,4)
  for(const [y,w] of [[-.411,.105],[-.454,.067],[-.501,.118]])
    peg(bone,.012,w,y,0,.019,1.47)
  drop(light,0,0,0,.057,.092,.026,1.31,4,2)

  // Two strings of pearls lie alongside the instrument's sun well.
  part=body
  for(const side of [-1,1]){
    const loop=t=>[side*(.318+.251*sin(t*PI)),.555,.255*cos(PI*t)]
    wire(brass,9,loop,.014,1.06,4)
    for(let j=0;j<=8;j++){
      const [x,y,z]=loop(j/8)
      const r=j%2?.037:.051
      drop(j%2?nacre:bone,x,y,z,r,r,r,1.45,lite?5:7,3)
    }
  }

  // Three independently gimballed rings orbit a tiny captive sun.
  const keyed=index.length
  part=outer
  rim(brass,0,0,0,.387,.014,1.73,segments+8)
  rim(light,0,0,0,.369,.005,.92,segments+8)
  for(let j=0;j<16;j++){
    const a=tau*j/16
    if(j%4===0)drop(bone,.388*cos(a),.388*sin(a),0,.028,.028,.028,1.51,6,3)
    else wire(brass,1,t=>[(.354+.047*t)*cos(a),(.354+.047*t)*sin(a),0],.007,1.8,4)
  }
  part=inner
  rim(light,0,0,0,.301,.009,.89)
  drop(nacre,.301,0,0,.053,.053,.053,1.65)
  drop(brass,-.301,0,0,.038,.038,.038,1.8)
  part=moon
  rim(brass,0,0,0,.249,.013,2.37)
  drop(bone,0,.249,0,.04,.04,.04,1.37)
  part=sun
  drop(light,0,0,0,.097,.097,.097,2.12,lite?10:16,9)
  rim(light,0,0,0,.129,.007,1.79)
  const g=new T.BufferGeometry()
  g.setIndex(index)
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('ornament',new T.Float32BufferAttribute(ornament,4))
  g.computeVertexNormals()
  g.userData.idle=idle;g.userData.keyed=keyed
  g.boundingSphere=new T.Sphere(new T.Vector3(0,1,0),1.83)
  return g
}

// A tile of brushed metal, salt and fine scratches. The shell uses the
// same grain to vary the thickness of its iridescent layers.
function weather(){
  const n=128,pixels=new Uint8ClampedArray(n*n*4)
  let seed=736
  const rand=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296)
  const cloud=new Float32Array(n*n)
  for(let f=4;f<=64;f*=2){
    const grid=Float32Array.from({length:f*f},rand)
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const u=f*i/n,v=f*j/n,a=u|0,b=v|0
      const l=b*f,h=((b+1)%f)*f,r=(a+1)%f
      const fade=t=>t*t*(3-2*t)
      const lo=lerp(grid[l+a],grid[l+r],fade(u-a))
      const hi=lerp(grid[h+a],grid[h+r],fade(u-a))
      cloud[j*n+i]+=(lerp(lo,hi,fade(v-b))-.5)*sqrt(4/f)
    }
  }
  for(let i=0;i<n*n;i++){
    pixels[i*4]=128+204*cloud[i]
    pixels[i*4+1]=255*rand()
    pixels[i*4+2]=254*rand()
    pixels[i*4+3]=255
  }
  const map=new T.DataTexture(new Uint8Array(pixels.buffer),n,n)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=map.needsUpdate=true
  return map
}

const shared=`
  uniform mat4 pose[9];
  uniform float opened,treasure,charged,seconds;
`
const varying=`
  varying vec3 normalW,world,here;
  varying vec4 detail;
`
const vertexShader=shared+varying+`
  attribute vec4 ornament;
  void main(){
    mat4 joint=pose[int(ornament.x)];
    // A first-person camera can walk right over this prop. Ease the
    // hinge down at arm's length and keep the reticle free for combat.
    float range=distance(cameraPosition,(modelMatrix*vec4(0.,1.58,0.,1.)).xyz);
    float room=smoothstep(.682,1.55,range);
    vec3 local=position;
    if(ornament.x>2.5)local*=room;
    if(ornament.x==1.&&opened>0.&&room<1.){
      vec2 turn=normalize(mix(vec2(1.,0.),joint[1].yz,.095+.905*room));
      vec2 pivot=vec2(${hingeY},${hingeZ});
      joint[1].yz=turn;
      joint[2].yz=vec2(-turn.y,turn.x);
      joint[3].yz=pivot-mat2(joint[1].yz,joint[2].yz)*pivot;
    }
    vec4 p=modelMatrix*joint*vec4(local,1.);
    normalW=mat3(modelMatrix)*mat3(joint)*normal;
    world=p.xyz;
    here=position;
    detail=ornament;
    gl_Position=projectionMatrix*viewMatrix*p;
  }
`
const finish=`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`
const fragmentShader=shared+varying+`
  uniform sampler2D patina;
  void main(){
    vec3 view=normalize(cameraPosition-world);
    vec3 n=normalize(normalW);
    n=dot(n,view)<0.?-n:n;
    float kind=floor(detail.y+.5);
    float tint=detail.z;
    vec2 coord=here.xy+vec2(.473,.852)*here.z;
    vec3 salt=texture2D(patina,coord*1.127).rgb;
    vec3 cut=texture2D(patina,vec2(coord.x*1.84+salt.r*.027,coord.y*4.51)).rgb;
    float scratch=texture2D(patina,vec2(coord.x*.39,coord.y*7.15)).g;
    float age=.33*cut.r+.39*salt.r+.17*cut.b+.11*scratch;
    vec2 rough=(salt.gb-.5)*.063+(cut.gb-.5)*.083;
    n=normalize(n+vec3(rough,.379*(rough.x+rough.y)));
    vec3 ray=reflect(-view,n);
    float fresnel=pow(1.-clamp(dot(n,view),0.,1.),3.);
    float day=clamp(.361+.515*n.y+.251*n.z-.27*n.x,0.,1.);
    float glint=pow(max(0.,dot(ray,normalize(vec3(-.488,.88,.63)))),38.);
    float skim=pow(max(0.,dot(ray,normalize(vec3(.65,.57,-.78)))),57.);
    float band=exp(-11.*abs(ray.y-.24));
    float edge=exp(-58.*abs(ray.y-.48));
    float sky=smoothstep(-.15,.34,ray.y);
    vec3 metal=vec3(.028,.065,.074),reflection=vec3(.23,.362,.419);
    float gloss=.46;
    if(kind==1.){
      float verdigris=1.-smoothstep(.243,.442,age);
      metal=mix(vec3(.258,.107,.04),vec3(.036,.105,.086),verdigris);
      reflection=mix(vec3(.834,.441,.183),vec3(.146,.295,.277),verdigris);
      gloss=.923;
    }else if(kind==2.){
      float r=abs(detail.w);
      float growth=112.*r+.97*cut.r+1.07*salt.r;
      float amount=2.1*(1.-abs(dot(n,view)))+1.73*salt.r+cut.r*.92+3.2*r;
      vec3 prism=.5+.5*cos(vec3(2.61,.377,-.628)+amount*1.77+.261*sin(growth*.67));
      metal=vec3(.064,.115,.121)+vec3(.164,.157,.126)*prism;
      metal*=.819+.18*cut.r+.149*sin(growth)+.073*sin(growth*2.19);
      reflection=vec3(.292,.437,.461)+.42*prism;
      gloss=.92;
      if(detail.w<0.){
        metal*=vec3(1.283,1.24,1.13);
        gloss=.52;
      }
    }else if(kind==3.){
      metal=vec3(.74,.601,.475);
      gloss=.57;
    }else if(kind==5.||kind==6.){
      metal=vec3(.008,.019,.027);
      gloss=.075;
    }
    float arch=pow(max(0.,dot(ray,normalize(vec3(-.62,.34,-.081)))),26.);
    float scratchGlint=pow(max(0.,.691*scratch+.309*cut.b),9.);
    float softbox=smoothstep(-.02,.014,ray.y)*(1.-smoothstep(.182,.236,ray.y));
    float glimmer=.73*band+.387*edge+.16*softbox+.98*arch;
    glimmer*=.16+.721*pow(.51+.489*cos(14.*ray.x+age),2.);
    float surface=.033*sky+glimmer+.228*fresnel+2.46*glint+.91*skim+scratchGlint*.84;
    vec3 result=metal*(.061+.413*day+.059*sky)*(.083+1.38*age);
    result+=reflection*surface*gloss*(.145+1.254*age);
    result*=tint;
    float joint=floor(detail.x+.5);
    if(joint==0.){
      result*=.33+.67*smoothstep(.015,.38,here.y);
      if(kind==0.)result+=vec3(.012,.028,.032)*(.253+.76*age);
      if(kind==1.){
        float across=here.x+here.z;
        float cuts=abs(fract(across*23.)-.5);
        float line=min(abs(here.y-.704),abs(here.y-.123));
        float score=(1.-smoothstep(.006,.016,line))*(1.-smoothstep(.09,.216,cuts));
        result*=1.-.77*score*(1.-smoothstep(.016,.037,fwidth(across)));
      }
      if(kind==3.)result+=treasure*vec3(.263,.178,.091);
    }
    if(joint==1.&&detail.w<0.)result+=opened*vec3(.106,.041,.011)*(.56+.41*tint);
    if(joint==2.){
      result+=vec3(.038,.014,.004)*charged;
      if(kind==3.)result+=vec3(.115,.071,.043);
    }
    if(joint>=3.)result+=metal*(kind==3.?.57:.227);
    if(kind==4.)result=vec3(1.93,.914,.285)*tint;
    if(kind==6.)result=mix(vec3(.003,.007,.009),vec3(2.68,.97,.328),charged);
    if(kind==5.){
      vec2 p=here.xz;
      float r=length(p);
      float a=atan(p.y,p.x);
      float iris=cos(12.*a+23.*r+2.*seconds);
      float tick=smoothstep(.69,.94,cos(72.*a-2.*seconds));
      float dial=max(1.-smoothstep(.003,.009,abs(r-.24)),1.-smoothstep(.002,.005,abs(r-.301)));
      float etch=tick*(1.-smoothstep(.016,.028,abs(r-.27)));
      float hot=exp(-47.*r*r)+.21*exp(-3.5*r*r);
      hot*=.81+.17*iris;
      result+=treasure*vec3(1.81,.728,.203)*(hot+.56*dial+.38*etch);
    }
    gl_FragColor=vec4(result,1.);
    `+finish+`
  }
`

// One transparent pass for contact shadow and local halos. There is no
// extra point light to relight the whole court on a draw.
function reflections(uniforms,raised){
  const xyz=[],index=[]
  for(let j=0;j<=5;j++){
    const i=xyz.length/3
    xyz.push(-1,-1,j,1,-1,j,1,1,j,-1,1,j)
    index.push(i,i+1,i+2,i,i+2,i+3)
  }
  const g=new T.BufferGeometry()
  g.setIndex(index)
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.boundingSphere=new T.Sphere(new T.Vector3(0,1,0),1.83)
  const surface=new T.ShaderMaterial({
    uniforms,transparent:true,side:T.DoubleSide,depthWrite:false,forceSinglePass:true,
    blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
    vertexShader:shared+`
      varying vec3 film;
      varying float strength;
      void main(){
        film=position;
        float effect=position.z;
        vec2 p=position.xy;
        vec4 at;
        strength=1.;
        if(effect<.5){
          at=modelViewMatrix*vec4(p.x*1.41,${raised?'-.212':'.038'},p.y*.914,1.);
        }else if(effect<1.5){
          at=modelViewMatrix*pose[2]*vec4(0.,.022,.051,1.);
          at.xy+=p*.246;
          strength=charged*.47;
        }else if(effect<2.5){
          at=modelViewMatrix*pose[3]*vec4(0.,-.056,.017,1.);
          at.xy+=p*.362;
          strength=length(pose[3][0].xyz)*.34;
        }else if(effect<3.5){
          at=modelViewMatrix*pose[8]*vec4(0.,0.,0.,1.);
          at.xy+=p*.51;
          strength=treasure*.73;
        }else if(effect<4.5){
          at=modelViewMatrix*vec4(.83*p.x,.80+.027*p.y,.426*p.y,1.);
          strength=opened*.87;
        }else{
          at=modelViewMatrix*pose[4]*vec4(0.,0.,.026,1.);
          at.xy+=p*.26;
          strength=length(pose[4][0].xyz)*.23;
        }
        if(effect>1.5&&abs(effect-4.)>.5){
          float range=distance(cameraPosition,(modelMatrix*vec4(0.,1.58,0.,1.)).xyz);
          strength*=smoothstep(.682,1.55,range)*smoothstep(.1,.58,-at.z);
        }
        gl_Position=projectionMatrix*at;
      }
    `,
    fragmentShader:`
      varying vec3 film;
      varying float strength;
      void main(){
        vec2 q=film.xy;
        if(film.z<.5){
          float shadow=pow(max(0.,1.-pow(abs(q.x),4.)-pow(abs(q.y),4.)),2.16);
          gl_FragColor=vec4(0.,0.,0.,.89*shadow);
        }else{
          float r=length(q);
          float glow=pow(max(0.,1.-r),3.);
          if(abs(film.z-3.)<.5){
            float crossRay=exp(-91.*min(abs(q.x),abs(q.y)));
            glow+=crossRay*.27*max(0.,1.-r);
          }
          vec3 amber=vec3(1.,.572,.177);
          gl_FragColor=vec4(amber*glow*strength,0.);
        }
      }
    `
  })
  const mesh=new T.Mesh(g,surface)
  mesh.renderOrder=4
  return mesh
}

export function orreryChest(scene,spot,groundY=0,lite=false){
  const root=new T.Group(),raised=groundY>0
  root.name='The tide lock'
  root.position.set(spot.x,groundY+(raised?.25:0),spot.z)
  root.rotation.y=spot.x>0?-.5:.5
  root.userData.levelOnSlope=true
  const pose=Array.from({length:9},()=>new T.Matrix4())
  const grain=weather()
  const uniforms={pose:{value:pose},opened:{value:0},treasure:{value:0},
    charged:{value:0},seconds:{value:0},patina:{value:grain}}
  const metalwork=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,side:T.DoubleSide})
  const shell=new T.Mesh(coffer(lite,raised),metalwork)
  const sheen=reflections(uniforms,raised)
  root.add(shell,sheen)
  scene.add(root)
  const invPivot=new T.Matrix4().makeTranslation(0,-hingeY,-hingeZ)
  const rotation=new T.Euler(),scale=new T.Vector3()
  function turn(joint,x,y,z,a,b,c,r=1){
    rotation.set(a,b,c,'ZYX')
    pose[joint].makeRotationFromEuler(rotation).scale(scale.setScalar(r)).setPosition(x,y,z)
  }
  let lastOpen=0,started=0,used=false,firstKeys=0,secondKeys=0
  const animate=(time,open,d)=>{
    // Online counts are view-relative. A second local controller can
    // spend their own key, while a remote draw leaves this chest alone.
    const first=d?.[3274]||0
    const second=d?.[2438]===2&&!(d[2143]&(1<<18))?d[3275]||0:0
    const spent=first<firstKeys||second<secondKeys
    // Multiple purchases can extend one open interval. Keep the lid up
    // and the rings turning when a second controller draws straight away.
    if(open&&!lastOpen){started=time;used=spent}
    firstKeys=first;secondKeys=second;lastOpen=open
    const available=first+second>0
    const age=open?max(0,time-started):0
    const contact=used?.34:.028
    const closing=smoothstep(open,0,1)
    const twist=smoothstep(age,contact,contact+.128)*closing
    const raisedLid=smoothstep(age,contact+.074,contact+.337)*closing
    const lift=smoothstep(age,contact+.183,contact+.531)*smoothstep(closing,.31,1)
    const bob=.079*sin(time*2.5)
    const presented=used&&open>0
    const charge=presented?1-smoothstep(age,.53,.83):available&&!open?.74:0
    uniforms.opened.value=raisedLid
    uniforms.treasure.value=lift
    uniforms.charged.value=charge
    uniforms.seconds.value=time

    turn(lid,0,hingeY,hingeZ,-1.19*raisedLid,0,0)
    pose[lid].multiply(invPivot)
    turn(lock,0,height,face,0,0,twist*PI*.5)
    turn(sign,0,1.73+bob,0,.24,time*.82,.13,!open&&!available?1:0)
    // Tip the key into the escutcheon, press home, turn, then dissolve
    // the ivory into the light just as the two valves start to part.
    const travel=presented?smoothstep(age,.0,.282):0
    const press=presented?smoothstep(age,.249,.369):0
    const appear=presented?1-smoothstep(age,.447,.575):available&&!open?1:0
    const arc=sin(PI*travel)
    turn(key,-.257*arc,lerp(1.774+bob,height,travel)+.206*arc,1.201*travel+.686*arc-.331*press,
      .5*PI*travel,.57*sin(time*1.43)*(1-travel),-.814*(1-travel)+twist*PI*.5,appear)
    const g=shell.geometry
    g.setDrawRange(0,raisedLid>.01?g.index.count:appear>0?g.userData.keyed:g.userData.idle)
    const y=.674+lift*(.839+.044*sin(8*age))
    turn(outer,0,y,.126,.31,.65*sin(age*4),.27+age*2,lift)
    turn(inner,0,y,.126,1.17,age*3,.38,lift)
    turn(moon,0,y,.126,.31+age*5,1.19,-1.13,lift)
    turn(sun,0,y,.126,0,0,0,lift)
  }
  animate(0,0)
  animate.dispose=()=>{
    root.removeFromParent()
    shell.geometry.dispose();metalwork.dispose()
    sheen.geometry.dispose();sheen.material.dispose();grain.dispose()
  }
  return animate
}
