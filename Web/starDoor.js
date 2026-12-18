import * as T from 'three'

// The seven sockets on the Quay light in the same order as the chamber bits.
// The portal stays below the horizon until it has something to show.
const finish=`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`
const plane=`
  varying vec2 p;
  void main(){
    p=uv*2.-1.;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`
const gate=`
  varying vec2 p;
  uniform float tick,awake,glow;
  void main(){
    float r=length(p),a=atan(p.x,p.y);
    float curl=sin(7.*a+11.*r-tick*2.)*.027+sin(a*19.+tick)*.006;
    float d=r+curl*r*r;
    float rim=exp(-31.*abs(d-.89)),bend=pow(max(0.,d),4.);
    float veins=sin(d*29.-3.*a+3.*tick+1.4*sin(tick*2.+a*4.+5.*d));
    float surf=pow(.5+.5*veins,6.)*min(1.,bend);
    vec3 col=mix(vec3(.007,.048,.092),vec3(.06,.62,.81),smoothstep(-.72,.71,p.y));
    col+=vec3(.17,.48,.53)*bend+vec3(.34,.8,.61)*surf;
    col=mix(col,vec3(.018,.012,.029),1.-glow);
    col+=vec3(1.3,.861,.34)*rim;
    // A little ray swims across the surface ahead of the first flight.
    vec2 q=(p-vec2(0.,.17*sin(tick*.88)))*1.47;
    float x=abs(q.x);
    float wave=sin(tick*2.-2.*x)*x*.25;
    float fin=abs(q.y-wave+.15*x*x)-.26*pow(max(0.,1.-x),1.46);
    float tail=abs(q.x-.058*sin(q.y*4.+tick*2.)*q.y)-.014;
    float signet=1.-smoothstep(.0,.019,min(fin,max(max(tail,q.y),-.74-q.y)));
    col=mix(col,vec3(.006,.035,.069),signet*glow);
    gl_FragColor=vec4(col,awake*(1.-smoothstep(.92,.999,d))*(.47+.4*glow));
    ${finish}
  }`
const ripples=`
  varying vec2 p;
  uniform vec4 motion;
  void main(){
    float r=length(p),a=atan(p.x,p.y);
    float hit=motion.y;
    float edge=abs(r-.98);
    float ring=1.-smoothstep(.004,.016,edge);
    float tick=step(.52,cos(28.*a))*(1.-smoothstep(.01,.061,edge));
    float core=1.-smoothstep(.0,.32,r);
    float echo=exp(-18.*abs(r-1.+hit))*hit;
    float gild=step(abs(a),3.14159*motion.z);
    vec3 col=mix(vec3(.15,1.,1.21),vec3(1.9,1.07,.31),gild);
    float strength=(ring+.78*tick)*(.72+.24*gild)+echo+core*.47;
    gl_FragColor=vec4(col,min(1.,strength)*motion.w);
    ${finish}
  }`

export function starDoor(scene,lite){
  const root=new T.Group()
  root.name='The seven sockets of Manta Quay'
  root.position.set(0,1.38,21.6)
  scene.add(root)
  const portals=new T.Group()
  const gold=new T.MeshStandardMaterial({color:0xc99957,roughness:.36,metalness:.49})
  const shell=new T.MeshStandardMaterial({color:0x244956,roughness:.29,metalness:.22})
  for(const [r,w,m] of [[2.05,.132,shell],[1.926,.03,gold],[2.164,.045,gold]]){
    portals.add(new T.Mesh(new T.TorusGeometry(r,w,lite?6:12,lite?48:108),m))
  }
  const gem=new T.InstancedMesh(new T.SphereGeometry(.143,16,12),
    new T.MeshStandardMaterial({roughness:.14,metalness:.11}),7)
  const settings=new T.InstancedMesh(new T.TorusGeometry(.177,.037,7,20),gold,7)
  const matrix=new T.Matrix4()
  const color=new T.Color()
  for(let i=0;i<7;i++){
    const a=(i-3)*.52
    matrix.makeTranslation(2.05*Math.sin(a),2.05*Math.cos(a),-.12)
    gem.setMatrixAt(i,matrix);settings.setMatrixAt(i,matrix)
    gem.setColorAt(i,color.setHex(0x0a2227))
  }
  const u={tick:{value:0},awake:{value:0},glow:{value:0}}
  const screen=new T.Mesh(new T.PlaneGeometry(4.26,4.26),new T.ShaderMaterial({
    side:T.DoubleSide,transparent:true,forceSinglePass:true,depthWrite:false,
    uniforms:u,vertexShader:plane,fragmentShader:gate
  }))
  portals.add(settings,gem,screen);root.add(portals)
  const shade=new T.PlaneGeometry(2,2,24,24).rotateX(-Math.PI/2)
  const marks=Array.from({length:4},()=>{
    const m=new T.Mesh(shade,new T.ShaderMaterial({
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      uniforms:{motion:{value:new T.Vector4()}},vertexShader:plane,fragmentShader:ripples
    }))
    m.visible=false;m.renderOrder=3;m.frustumCulled=false;scene.add(m)
    return m
  })
  let previous=-1
  return (d,dt)=>{
    const mask=d[3283]
    root.visible=!!(d[24]&16)&&!!d[3280]&&!d[3281]
    if(root.visible){
      if(mask!==previous){
        for(let j=0;j<7;j++){
          const set=mask&(1<<j)
          gem.setColorAt(j,set?color.setHex(0x81fadd).multiplyScalar(2.9):color.setHex(0x091725))
        }
        previous=mask;gem.instanceColor.needsUpdate=true
      }
      u.tick.value=d[10]
      u.awake.value=d[3284]?Math.min(1,u.awake.value+dt*1.4):0
      u.glow.value=d[3382]?0:1
      screen.visible=!!u.awake.value
      portals.position.y=-1.28*(1-u.awake.value)
    }
    for(let i=0;i<4;i++){
      const m=marks[i],p=3380+i*8
      const left=d[p],burst=d[p+3],pulse=d[p+4],charge=d[p+7]
      m.visible=!!(burst||left)
      if(!m.visible)continue
      // The course snapshot clears at touchdown. Keep the seventh ring's
      // extra reach through the fading shock, then reset on the next ride.
      if(left)m.userData.overcharged=d[3459+10*i]===7
      const power=m.userData.overcharged?1.5:charge
      const locked=left<=.55,radius=locked?8+3*power:4.4
      const x=locked?d[p+5]:d[32+16*i],z=locked?d[p+6]:d[33+16*i]
      m.scale.setScalar(radius)
      m.position.set(x,.126,z)
      m.material.uniforms.motion.value.set(left,burst||pulse,charge,burst||1)
    }
  }
}
