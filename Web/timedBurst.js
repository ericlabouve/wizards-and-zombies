import * as T from 'three'

const tau=Math.PI*2
const clamp=x=>Math.min(1,Math.max(0,x))

// Camera-relative quads retain their world depth in first person and split screen.
const billboard=`
  varying vec2 p;
  varying float height;
  void main(){
    p=uv*2.-1.;
    vec4 eye=modelViewMatrix*vec4(0.,0.,0.,1.);
    float extent=length(modelMatrix[0].xyz);
    #ifdef DIAL
      // Above-eye labels can be outside the first-person frustum. Fit the
      // timer to its upper edge when the player is standing close.
      float top=-eye.z/projectionMatrix[1][1];
      extent=clamp(extent,.08*max(top,0.),.23*max(top,0.));
      eye.y=min(eye.y,top-extent);
    #endif
    height=position.y*extent;
    eye.xy+=position.xy*extent;
    gl_Position=projectionMatrix*eye;
  }`

function surface(root,uniforms,fragmentShader,height,floor=false){
  const material=new T.ShaderMaterial({transparent:true,depthWrite:false,
    blending:T.AdditiveBlending,uniforms,fragmentShader,
    vertexShader:floor?`
      varying vec2 p;
      void main(){
        p=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`:billboard})
  const mesh=new T.Mesh(new T.PlaneGeometry(2,2),material)
  mesh.position.y=height
  if(floor)mesh.rotation.x=-Math.PI/2
  root.add(mesh)
  return mesh
}

function countdown(root,uniforms){
  // Draw the numeral only when the displayed second changes. The arc surrounding
  // it sweeps continuously from the simulation clock, including during replays.
  if(typeof document==='undefined')return ()=>{}
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=192
  const ctx=canvas.getContext('2d'),glyph=new T.CanvasTexture(canvas)
  ctx.font='600 114px Cinzel, Georgia, serif'
  ctx.fillStyle='#fff'
  ctx.textAlign='center'
  const dial=surface(root,{...uniforms,glyph:{value:glyph}},`
    uniform sampler2D glyph;
    varying vec2 p;
    uniform float charge;
    void main(){
      float r=length(p),a=atan(p.x,p.y);
      float aa=max(.008,fwidth(r));
      float ink=texture2D(glyph,p*.5+.5).a;
      float halo=1.-smoothstep(.56,.99,r);
      float rim=1.-smoothstep(.018,.018+aa,abs(r-.69));
      float scale=step(.72,cos(32.*a))*(1.-smoothstep(.036,.036+aa,abs(r-.79)));
      float corner=pow(max(cos(4.*a),0.),90.)*(1.-smoothstep(.1,.16,abs(r-.8)));
      float arc=step(fract(a/6.283185),1.-charge);
      vec3 amber=mix(vec3(1.,.79,.34),vec3(1.,.32,.08),charge*charge);
      vec3 color=vec3(.15,.035,.04)+amber*(.14*halo+.56*scale+rim*(.22+.85*arc)+corner);
      float alpha=max(halo*.9,max(corner,.8*scale));
      gl_FragColor=vec4(mix(color,vec3(1.,.97,.84),ink),max(alpha,ink));
    }`,3.26)
  dial.material.defines={DIAL:1}
  dial.material.blending=T.NormalBlending
  dial.material.addEventListener('dispose',()=>glyph.dispose())
  dial.renderOrder=4
  let lastDigit=0
  return remaining=>{
    dial.visible=remaining>0
    if(!dial.visible)return
    const digit=Math.ceil(remaining-1e-5)||1
    if(digit!==lastDigit){
      ctx.clearRect(0,0,192,192)
      const size=ctx.measureText(String(digit))
      ctx.fillText(String(digit),96,96+(size.actualBoundingBoxAscent-size.actualBoundingBoxDescent)*.5)
      glyph.needsUpdate=true
      lastDigit=digit
    }
    dial.scale.setScalar(.52+.068*Math.exp(-8*(digit-remaining)))
  }
}

// Tracked summons supply their own visual effects. This opt-in dial follows
// the moving root and samples simulation age, even when the game is paused.
export function countdownDial(root,delay,sound){
  const charge={value:0},dial=countdown(root,{charge})
  let lowest=4
  return age=>{
    const remaining=delay-age
    charge.value=clamp(age/delay)
    dial(remaining>1e-5?remaining:0)
    // Sound the final three beats and burst only once, even after a correction.
    const second=Math.max(0,Math.ceil(remaining-1e-5))
    if(second<lowest){
      lowest=second
      sound?.(second?'summonBell':'boom',second)
    }
  }
}

// The outer pair of shock fronts travels to the actual action radius.
const floorShader=`
  varying vec2 p;
  uniform float age,charge,blast;
  void main(){
    float r=length(p),a=atan(p.y,p.x);
    float aa=max(.004,fwidth(r));
    float outer=abs(r-.86);
    float line=1.-smoothstep(.005,.005+aa,outer);
    float haze=exp(-27.*outer);
    float light;
    if(blast<0.){
      float ticks=step(.54,cos(48.*(a-age*.39)))*(1.-smoothstep(.018,.018+aa,abs(r-.78)));
      float petal=abs(r-.58-.13*cos(8.*a+age*3.));
      float bloom=1.-smoothstep(.005,.005+aa,petal);
      light=(.74*line+.42*haze+.48*ticks+.55*bloom+.21*exp(-5.*r))
          *smoothstep(0.,.22,age)*(.67+.33*charge);
    }else{
      float rib=exp(-53.*abs(r-.73+.045*sin(a*8.+age*9.)));
      light=(line+.81*haze+.72*rib+.44*(1.-smoothstep(.1,.92,r)))
          *(1.-smoothstep(.33,1.,blast));
    }
    gl_FragColor=vec4(1.,.46+.35*light,.09+.33*light,light);
  }`

// Soft luminous core with a molten, rolling rim. A narrow horizontal streak
// expands with the corona, while the shock wave and embers travel in 3D.
const coronaShader=`
  varying vec2 p;
  varying float height;
  uniform float age,charge,blast;
  void main(){
    float r=length(p),a=atan(p.y,p.x);
    float body=exp(-6.*r);
    float flare=exp(-54.*abs(p.y)-2.6*abs(p.x));
    float light;
    if(blast<0.){
      light=(body+flare*.6)*(.22+charge*charge)*smoothstep(0.,.42,age);
    }else{
      float filaments=sin(9.*a-9.*blast)+.58*sin(17.*a+13.*blast)+.29*cos(31.*a-17.*blast);
      float edge=abs(r-.46-.06*filaments);
      float fire=exp(-16.*edge)*(1.-smoothstep(.11,.83,blast));
      float rays=pow(.5+.5*sin(21.*a+.8*sin(7.*a)),4.)*exp(-3.*r);
      light=(body*2.9+fire*.78+rays*.65+flare*1.65)*(1.-smoothstep(.05,.91,blast));
    }
    light*=smoothstep(-1.6,-1.,height)*(1.-smoothstep(.74,1.,r));
    gl_FragColor=vec4(1.,.25+.59*light,.035+.28*light,light);
  }`

// Sparks and spirals share one indexed draw. Each segment has two world
// endpoints. The vertex shader expands its width in the current eye's plane.
function sparks(root){
  const count=224,geometry=new T.BufferGeometry()
  function attribute(name,size){
    const b=new T.BufferAttribute(new Float32Array(count*4*size),size)
    geometry.setAttribute(name,b.setUsage(T.DynamicDrawUsage))
    return b
  }
  const from=attribute('position',3),to=attribute('tip',3),look=attribute('profile',3)
  const indices=[],uv=[]
  for(let i=0;i<count;i++){
    const k=i*4
    indices.push(k,k+1,k+2,k,k+2,k+3)
    uv.push(0,-1,1,-1,1,1,0,1)
  }
  geometry.setIndex(indices)
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  const material=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec3 tip,profile;
      varying vec2 v;
      varying float alpha,trail;
      void main(){
        vec4 a=modelViewMatrix*vec4(position,1.),b=modelViewMatrix*vec4(tip,1.);
        vec4 eye=mix(a,b,uv.x);
        vec2 d=b.xy-a.xy;
        eye.xy+=uv.y*profile.x*vec2(-d.y,d.x)/max(.001,length(d));
        alpha=profile.y*smoothstep(.24,1.8,-eye.z);
        trail=profile.z;
        v=uv;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying vec2 v;
      varying float alpha,trail;
      void main(){
        float core=exp(-10.*abs(v.y));
        float edge=pow(1.-abs(v.y),2.);
        float shape=mix(1.,(1.-smoothstep(.86,1.,v.x))*v.x,trail);
        float energy=(edge*.54+core)*shape;
        gl_FragColor=vec4(1.,.35+.6*energy,.08+.56*core,energy*alpha);
      }`})
  const mesh=new T.Mesh(geometry,material)
  mesh.frustumCulled=false
  root.add(mesh)
  let n=0
  function line(x,y,z,X,Y,Z,width,intensity,tail=1){
    for(let i=0;i<4;i++){
      from.setXYZ(n,x,y,z)
      to.setXYZ(n,X,Y,Z)
      look.setXYZ(n++,width,intensity,tail)
    }
  }
  return (age,charge,blast,radius)=>{
    n=0
    if(blast<0){
      const spin=age*(2.65+charge*1.4),power=(.55+.45*charge)*clamp(age*3)
      // Threads rise from the seal, narrowing towards the luminous heart.
      for(let arm=0;arm<4;arm++){
        let x,y,z
        for(let j=0;j<=26;j++){
          const p=j/26,a=spin+arm*tau/4+p*4.6
          const r=(1.35-.21*charge)*(1-p*p)
          const X=r*Math.cos(a),Y=.065+1.52*p,Z=r*Math.sin(a)
          if(j)line(x,y,z,X,Y,Z,.046,power*(.43+.31*Math.sin(tau*p-age*6)),0)
          x=X;y=Y;z=Z
        }
      }
      for(let j=0;j<94;j++){
        const p=(j*.7236+age*(.49+.07*(j%5)))%1,a=j*2.4+spin*.45+p
        const d=1.52*(1-p)+.1,c=Math.cos(a),s=Math.sin(a),h=.09+p*(1.69+(j%7)*.12)
        line(c*d,h,s*d,c*(d-.09),h+.075+j%6*.025,s*(d-.09),.028+.01*(j%3),Math.sin(Math.PI*p)*power*2)
      }
    }else{
      for(let j=0;j<count;j++){
        const ray=j<36,a=j*2.399963,r=(j*.754878)%1,h=(j*.414214)%1
        const p=clamp(blast*(ray?1.85:1+.63*h))
        const end=Math.min(radius,ray?5.4:7)*(.23+.77*r)
        const dist=end*p*(2-p),x=Math.cos(a)*dist,z=Math.sin(a)*dist
        const y=1.6+(h-.37)*p*4+(ray?0:p*(1-p)*5)-p*p*1.44
        const tail=ray?.62+.22*p:.07+.11*r
        line(x*(1-tail),1.6+(y-1.6)*(1-tail),z*(1-tail),x,y,z,
          (ray?.087:.031)*(1+r),clamp(1-p*p)*(ray?1.11:1.65))
      }
    }
    from.needsUpdate=to.needsUpdate=look.needsUpdate=true
    geometry.setDrawRange(0,n/4*6)
  }
}

export function timedBurst(root,design,sound){
  const [wait,burst]=design.program
  if(design.program.length!==2||wait[0]!=='wait'||wait[2]!==0||wait[3]!==1||
     burst[0]!=='burst'||design.duration>wait[1]+burst[1]+.001||design.duration<=wait[1])return
  const delay=wait[1],radius=burst[3]
  const uniforms={age:{value:0},blast:{value:-1},charge:{value:0}}
  const dial=countdown(root,uniforms),dust=sparks(root)
  const floor=surface(root,uniforms,floorShader,.062,true)
  const corona=surface(root,uniforms,coronaShader,1.6)
  let previous
  return (age,mesh)=>{
    const remaining=delay-age
    const charge=clamp(age/delay)
    const blast=remaining>1e-5?-1:clamp(-remaining/(design.duration-delay))
    const second=Math.max(0,Math.ceil(remaining-1e-5))
    if(previous!==second){
      if(second<=3)sound?.(second?'summonBell':'boom',second)
      previous=second
    }
    uniforms.age.value=age
    uniforms.blast.value=blast
    uniforms.charge.value=charge
    mesh.visible=blast<0
    dial(blast<0?remaining:0)
    floor.scale.setScalar(blast<0?1.55:1.55+(radius/.86-1.55)*blast*(2-blast))
    corona.scale.setScalar(blast<0?1.3:1.18+2.65*(1-Math.pow(1-blast,4)))
    dust(age,charge,blast,radius)
  }
}
