import * as T from 'three'

// Same order and crossing planes as Simulation::AbbeyPairs. An observer
// walks toward the outer wall and emerges still facing the same heading.
export const mirrorSites=[
  [-22.65,7,Math.PI/2,2], [22.65,10,-Math.PI/2,3],
  [-5.3,22.65,Math.PI,4], [-5.3,-22.65,0,1]
]
const cx=2.09,cy=2.29,mid=2.02,tau=Math.PI*2
const {sin,cos}=Math

// One shared, indexed goldsmith's frame. Sweep an oval moulding, chased
// bands, pearls and carved leaf finials into a single vertex-coloured mesh.
function chasedFrame(){
  const pos=[],tri=[],tint=[],normal=[],jewel=[]
  const gold=0xbc8043,shade=0x472f22,silver=0xedc78e,iron=0x302535
  const color=new T.Color()
  function point(x,y,z,nx,ny,nz,c,stone=0){
    color.setHex(c)
    pos.push(x,y,z);normal.push(nx,ny,nz);tint.push(color.r,color.g,color.b);jewel.push(stone)
  }
  function strip(n,a,b){
    for(let i=0;i<n;i++)tri.push(a+i,a+i+1,b+i,a+i+1,b+i+1,b+i)
  }
  function border(radius,depth,girth,c,n=84){
    const start=pos.length/3
    for(let j=0;j<=6;j++){
      const bend=tau*j/6,d=radius+girth*cos(bend)
      for(let i=0;i<=n;i++){
        const a=tau*i/n
        point((cx+d)*cos(a),mid+(cy+d)*sin(a),depth+girth*sin(bend),
              cos(bend)*cos(a),cos(bend)*sin(a),sin(bend),c)
      }
      const row=start+(n+1)*j
      if(j)strip(n,row-n-1,row)
    }
  }
  // The studs and pinions have diamond-cut cross sections.
  function gem(x,y,z,rx,ry,rz,a,c,stone=0){
    const offset=pos.length/3
    const turn=(dx,dy,dz,nx,ny,nz)=>point(x+dx*cos(a)-dy*sin(a),y+dx*sin(a)+dy*cos(a),z+dz,nx*cos(a)-ny*sin(a),nx*sin(a)+ny*cos(a),nz,c,stone)
    for(let i=0;i<=4;i++){
      const b=i*tau/4
      turn(rx*cos(b),ry*sin(b),0,cos(b),sin(b),.1)
      turn(.57*rx*cos(b),.57*ry*sin(b),.69*rz,.64*cos(b),.64*sin(b),.78)
    }
    turn(0,0,rz,0,0,1)
    for(let i=0;i<8;i+=2){
      const k=i+offset
      tri.push(k,k+2,k+1,k+1,k+2,k+3,k+1,k+3,offset+10)
    }
  }
  border(.135,-.03,.202,iron)
  border(.28,.045,.079,shade)
  border(.27,.095,.051,gold)
  border(.207,.162,.017,silver)
  border(.045,.109,.06,gold)
  border(-.018,.132,.017,silver)
  for(let i=0;i<60;i++){
    const a=tau*i/60
    gem((cx+.14)*cos(a),mid+(cy+.14)*sin(a),.17,.038,.062,.03,a,i%3?gold:silver)
  }
  for(let i=0;i<12;i++){
    const a=tau*i/12,x=(cx+.13)*cos(a),y=mid+(cy+.13)*sin(a)
    const size=i===3?1.58:i%3===0?1.22:.84
    if(y<.22)continue
    for(const s of [-1,1]){
      gem(x+s*.185*sin(a),y-s*.185*cos(a),.194,.069,.185,.04,a+s*.47,silver)
      gem(x+.23*size*cos(a+s*.051),y+.23*size*sin(a+s*.051),.131,.23*size,.069,.063,a+s*.58,gold)
    }
    gem(x+.25*size*cos(a),y+.25*size*sin(a),.126,.4*size,.108*size,.13,a,gold)
    gem(x,y,.177,.231*size,.156*size,.10,a,silver)
    gem(x,y,.219,.167*size,.113*size,.127,a,0xffffff,1)
  }
  const g=new T.BufferGeometry()
  for(const [name,array,width] of [['position',pos,3],['normal',normal,3],['tint',tint,3],['jewel',jewel,1]]){
    g.setAttribute(name,new T.Float32BufferAttribute(array,width))
  }
  g.setIndex(tri)
  return g
}

const vertex=`
  varying vec2 vUv;
  varying vec3 viewRay,axis;
  #ifdef FRAME
    attribute vec3 tint;
    attribute float jewel;
    varying vec3 metal,n,locale;
    varying float stone;
  #endif
  void main(){
    vec4 world=modelMatrix*vec4(position,1.);
    viewRay=cameraPosition-world.xyz;
    axis=mat3(modelMatrix)*vec3(0.,0.,1.);
    vUv=uv;
    #ifdef FRAME
      metal=tint;stone=jewel;locale=position;
      n=mat3(modelMatrix)*normal;
    #endif
    gl_Position=projectionMatrix*viewMatrix*world;
    // Shoulder cameras may be pushed just behind an outer wall. Cut the
    // mirror away there, while keeping both faces in the overhead camera.
    #ifndef FLOOR
      if(cameraPosition.y<8. && dot(axis,cameraPosition-modelMatrix[3].xyz)<0.)
        gl_Position=vec4(2.,2.,2.,1.);
    #endif
  }`

const shared=`
  varying vec3 viewRay,axis;
  varying vec2 vUv;
  uniform float time,lit,flash;
  uniform vec3 first,second,third;
  float band(float x,float w){return 1.-smoothstep(0.,w,abs(x));}`

const frame=shared+`
  varying vec3 metal,n,locale;
  varying float stone;
  void main(){
    vec3 normal=normalize(n),v=normalize(viewRay);
    vec3 l=normalize(vec3(.55,.72,.33)+axis*.37);
    float h=max(0.,dot(normal,normalize(l+v)));
    float edge=pow(1.-max(0.,dot(v,normal)),3.);
    float grain=.9+.10*sin(89.*locale.x+.94*sin(137.*locale.y))*sin(136.*locale.z);
    vec3 col=grain*metal*(.25+.71*max(0.,dot(normal,l))+.29*edge);
    col+=vec3(1.,.85,.69)*(.17*pow(h,12.)+1.23*pow(h,86.));
    col+=first*lit*(.095+flash)*max(0.,1.-dot(normal,axis));
    col=mix(col,first*(.08+lit*(.78+.21*sin(time*3.5)+flash))+.36*vec3(pow(h,24.)),stone);
    gl_FragColor=vec4(col,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`

// The dormant silver reflects the existing Abbey panorama. The open portal
// winds ribbons inward at different rates to suggest depth without a second
// camera or a framebuffer for every exit.
const glass=shared+`
  uniform sampler2D sky;
  void main(){
    vec2 p=2.*vUv-1.;
    float r=length(p);
    vec3 v=normalize(viewRay);
    vec3 col=vec3(0.);
    if(lit<1.){
      vec3 normal=normalize(axis+vec3(p.x*axis.z,p.y,-p.x*axis.x)*.14);
      vec3 ray=reflect(-v,normal);
      vec2 coord=vec2(atan(ray.x,-ray.z)/3.14159+.5,asin(ray.y)*.69+.37);
      vec3 reflection=texture2D(sky,coord).rgb;
      col=reflection*.59+vec3(.025,.043,.059);
      col+=vec3(.11,.14,.19)*smoothstep(.72,1.,r);
      col+=vec3(.07,.1,.13)*band(p.x-.62*p.y-.25-v.x*.47,.27);
      col+=vec3(.2,.23,.24)*band(r-.946,.012);
    }
    if(lit>0.){
      float t=time*1.19;
      float a=atan(p.y,p.x+.000001);
      float spiral=a-3.75*log(.19+r)-t;
      float wave=.13*sin(5.*a+r*10.+t*2.)+.07*sin(9.*a-r*22.-t*1.26);
      float thread=spiral+wave*.64;
      float channel=.5+.5*cos(3.*thread+.45*sin(6.*spiral+.3*t));
      float lace=band(sin(10.*thread+r*4.+t),.15);
      float river=.5+.5*cos(6.*thread+.65*cos(4.*a+8.*r-t));
      vec3 ink=mix(first,second,.5+.5*sin(2.*spiral+t*1.3+r*4.));
      vec3 flow=mix(third,ink,channel)*(.18+1.32*channel*channel+.26*river);
      flow+=ink*lace*(.3+.9*channel);
      flow+=vec3(.59,.84,1.)*pow(max(0.,river*channel),8.);
      flow*=smoothstep(.04,.29,r);
      flow+=ink*(.52*band(r-.15,.11)+1.7*band(r-.969,.13));
      flow+=vec3(.8,.95,1.)*(2.1*band(r-.972,.021)+band(r-.15,.016));
      // Small glints entrained in the two currents. Filter them away as
      // the camera pulls back so the distant threshold doesn't shimmer.
      float stars=sin(spiral*31.+r*14.+t*12.+wave)*sin(r*55.+a*3.+t*3.+wave*2.);
      float fade=1.-smoothstep(.008,.032,fwidth(r));
      flow+=vec3(1.,.93,.82)*1.95*smoothstep(.84,1.,stars)*smoothstep(.25,.72,r)*fade;
      flow+=first*flash*(.8+band(r-1.+flash,.24)*2.);
      col=mix(col,flow,lit);
    }
    // From the high shared view, keep the figure under the glass legible.
    gl_FragColor=vec4(col,gl_FrontFacing?1.:.42);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`

// The tapered pool on the paving remains readable from the co-op camera.
const threshold=shared+`
  void main(){
    vec2 p=vec2(vUv.x*2.-1.,1.-vUv.y);
    float r=length(p);
    float ripple=band(fract(r*3.+time*.68)-.5,.076);
    float seal=band(r-.66,.012)+.5*band(r-.72,.01);
    float mark=band(abs(p.x)-p.y+.24,.019)*band(p.x,.23);
    mark+=band(abs(p.x)-p.y+.37,.019)*band(p.x,.17);
    vec3 col=mix(first,second,.5+.5*sin(p.x*6.+r*4.-time*2.));
    float light=(1.-smoothstep(.04,1.,r))*(.38+.34*ripple+flash)+1.31*mark+.48*seal;
    gl_FragColor=vec4(col*light*lit,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`

export function abbeyMirrors(scene,environmentTexture){
  const ring=chasedFrame(),disk=new T.CircleGeometry(1,80).scale(cx,cy,1)
  const pool=new T.PlaneGeometry(6.5,3.65)
  const time={value:0},sky={value:environmentTexture}
  const gateways=mirrorSites.map(([x,z,yaw,room],i)=>{
    const root=new T.Group()
    root.position.set(x,0,z);root.rotation.y=yaw
    const tint=c=>({value:new T.Color(c)})
    const uniforms={time,sky,lit:{value:0},flash:{value:0},
      first:tint(i<2?0x45ffff:0xffb146),second:tint(i<2?0xc349ff:0xff3476),third:tint(i<2?0x102c96:0x711565)}
    function part(geometry,fragmentShader,extra){
      const m=new T.Mesh(geometry,new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader,...extra}))
      root.add(m)
      return m
    }
    part(ring,frame,{defines:{FRAME:1}})
    part(disk,glass,{side:T.DoubleSide,transparent:true,forceSinglePass:true}).position.y=mid
    const floor=part(pool,threshold,{defines:{FLOOR:1},transparent:true,depthWrite:false,blending:T.AdditiveBlending})
    floor.renderOrder=-1 // retain the chevrons under translucent rear glass
    floor.rotation.x=-Math.PI/2
    floor.position.set(0,.026,1.81)
    floor.visible=false
    scene.add(root)
    return {root,uniforms,floor,room,mask:(1<<room)|(1<<mirrorSites[i^1][3])}
  })
  return {
    update(data,dt){
      time.value=data[10]
      const opened=data[24]
      for(const {root,mask,room,uniforms,floor} of gateways){
        root.visible=!!(opened&(1<<room))
        if(!root.visible)continue
        const live=(opened&mask)===mask
        uniforms.lit.value=live?Math.min(1,uniforms.lit.value+dt*2.8):0
        uniforms.flash.value=Math.max(0,uniforms.flash.value-dt*2)
        floor.visible=live
      }
    },
    cross(x,z,tx,tz){
      for(const {root,uniforms} of gateways){
        const p=root.position
        if((p.x-x)**2+(p.z-z)**2<9||(p.x-tx)**2+(p.z-tz)**2<9)uniforms.flash.value=1
      }
    },
    dispose(){
      for(const {root} of gateways){
        root.removeFromParent()
        for(const child of root.children)child.material.dispose()
      }
      ring.dispose();disk.dispose();pool.dispose()
    }
  }
}
