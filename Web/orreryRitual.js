import * as T from 'three'

// Between encounters, the Crown's mosaic becomes a working instrument.
// Interleaved rings rise from the paving, then stretch up to catch a falling star.
const tau=2*Math.PI
const ease=(v,a,b)=>T.MathUtils.smoothstep(v,a,b)
function filigree(lite){
  const pos=[],index=[],tint=[]
  function point(r,a,y,c){
    pos.push(r*Math.cos(a),y,r*Math.sin(a))
    tint.push(...c)
  }
  function plate(r,a,w,l,c,h=.04){
    const k=pos.length/3
    point(r-l,a,0,c);point(r,a-w,0,c);point(r+l,a,0,c);point(r,a+w,0,c)
    point(r,a,h,c);point(r,a,-h,c)
    for(let i=0;i<4;i++)index.push(k+i,k+4,k+(i+1)%4,k+i,k+(i+1)%4,k+5)
  }
  const white=[1.55,1.37,.81],gold=[1.24,.54,.14],blue=[.23,1.1,1.7]
  for(let i=0;i<96;i++){
    const a=i*tau/96
    plate(1,a,.026,.022,i%4?gold:white,.024)
    if(!(i%2)||!lite)plate(.90,a,.009,i%4?.046:.09,white,.012)
    if(!(i%8)){
      plate(.76,a,.068,.19,gold)
      plate(.74,a,.035,.092,blue,.077)
      plate(1.06,a,.017,.132,blue)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('color',new T.Float32BufferAttribute(tint,3));g.setIndex(index)
  return g
}
export function orreryRitual(scene,lite){
  const group=new T.Group()
  group.name='Reckoning of the two suns';scene.add(group)
  const rings=new T.InstancedMesh(filigree(lite),new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true}),5)
  rings.frustumCulled=false
  group.add(rings)
  const node=new T.Object3D(),stars=lite?180:440
  const jewels=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial(),stars)
  const tint=new T.Color()
  for(let i=0;i<stars;i++)jewels.setColorAt(i,tint.setHex([0x8cfff9,0xffcc75,0xf2a6ef,0xfbf3cf][i%4]))
  jewels.frustumCulled=false;group.add(jewels)
  const pulse={value:0},seconds={value:0}
  const vortex=new T.Mesh(new T.CylinderGeometry(2.8,1.35,1,64,1,true),new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{seconds,pulse},
    vertexShader:`
      varying vec2 v;void main(){
        v=uv;vec3 p=position;
        p.xz*=1.-.38*sin(v.y*3.14159);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec2 v;uniform float seconds,pulse;
      void main(){
        float arc=v.x*6.283185;
        float a=arc+v.y*1.8-seconds*.89;
        float b=arc-v.y*1.25+seconds*.58;
        float silk=pow(.5+.5*cos(a*9.),7.)+.5*pow(.5+.5*cos(b*23.),9.);
        float filament=pow(.5+.5*cos(47.*a+v.y*25.),24.);
        float ripple=pow(.5+.5*sin(v.y*31.-seconds*11.),12.);
        vec3 tint=mix(vec3(.031,.62,1.55),vec3(1.7,.43,.19),.5+.5*cos(arc*3.+v.y*6.));
        gl_FragColor=vec4(tint+filament*.61,pulse*(.07+.6*silk+.15*ripple)*(1.-smoothstep(.52,1.,v.y)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }))
  group.add(vortex)
  const tilt=new T.Quaternion(),axis=new T.Vector3(1,0,0)
  return d=>{
    const state=d[1850],p=d[1857],arrive=state===12
    const last=state===7&&d[1990]===5
    group.visible=arrive||state===11||last
    if(!group.visible)return
    const sec=last?p*2.1:arrive?2.15+3*p:2.15*p
    const reveal=last?Math.sin(p*Math.PI):ease(sec,0,.6)*(1-ease(sec,4.65,5.15))
    group.position.set(last?d[1851]:0,.13,last?d[1852]:-16)
    const collapse=ease(sec,1.3,2.15),lift=arrive?(1-p)**2:0
    seconds.value=sec;pulse.value=reveal*(last?.35:arrive?.37:.70)
    const height=last?12:1.4+collapse*11+25*lift
    vortex.scale.set(.45+.68*reveal,height,.45+.68*reveal)
    vortex.position.y=height*.5
    const arc=arrive?Math.sin(p*Math.PI):0
    for(let i=0;i<5;i++){
      const a=i/4,r=(last?1+p*4:(1.15+4.6*a)*(1-.23*collapse)+arc)*reveal
      node.scale.setScalar(Math.max(.001,r))
      node.position.set(0,a*(.38+collapse*1.45)+lift*(8+30*a),0)
      node.rotation.set(0,(i%2?1:-1)*sec*(1.3-.18*i),0)
      tilt.setFromAxisAngle(axis,(i-2)*(.285*collapse+.39*arc))
      node.quaternion.premultiply(tilt)
      node.updateMatrix();rings.setMatrixAt(i,node.matrix)
    }
    rings.instanceMatrix.needsUpdate=true
    for(let j=0;j<stars;j++){
      const f=(j*.618034+sec*.31)%1,angle=j*71.45+sec*(1+f*2)
      const radius=last?p*(3+j%8):(1.5+3.6*((j*19)%113)/113)*(1-.79*f)
      const s=reveal*(.035+.036*Math.sin(Math.PI*f))*(.57+.56*(j%3))
      node.scale.set(s,s*(1+f*3),s)
      node.position.set(radius*Math.sin(angle),last?(5+j%9)*Math.sin(Math.PI*p):f*f*height,radius*Math.cos(angle))
      node.rotation.set(2*f,angle,.27)
      node.updateMatrix();jewels.setMatrixAt(j,node.matrix)
    }
    jewels.instanceMatrix.needsUpdate=true
  }
}
