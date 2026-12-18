import * as T from 'three'

// The six hands wind up the orrery. On the final blow, each lets go of
// a thread. Draw the core, moving beads and their halo in one mesh.
export function strings(scene,arms,lite){
  const n=lite?42:76,pos=[],index=[]
  for(let k=0;k<arms.length;k++){
    for(let j=0;j<=n;j++){
      const i=pos.length/3
      pos.push(j/n,-1,k,j/n,1,k)
      if(j<n)index.push(i,i+1,i+2,i+1,i+3,i+2)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setIndex(index)
  const points=arms.map(()=>new T.Vector3())
  const uniforms={wrists:{value:points},time:{value:0},size:{value:1}}
  const mesh=new T.Mesh(geo,new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,
    forceSinglePass:true,blending:T.AdditiveBlending,
    vertexShader:`
    varying vec3 uvw;
    uniform vec3 wrists[6];
    uniform float time,size;
    void main(){
      float lane=position.z;
      float s=lane<3.?-1.:1.;
      float tier=mod(lane,3.);
      float t=time;
      float slip=smoothstep(.62+.034*lane,1.,t);
      float q=mix(slip*.61,1.,position.x);
      float spin=q*6.28318+lane*1.643-t*3.7;
      vec3 p=wrists[int(lane)]*size;
      float radius=(.3+.12*tier+1.1*t*t)*sin(3.14159*q);
      vec3 endPoint=vec3(.25*s,18.,-.35);
      vec3 b=vec3(s*(5.+.88*tier),5.+1.3*tier,.3);
      vec3 c=vec3(s*(1.8-2.*t),12.-tier,-1.6);
      float a=1.-q;
      vec3 point=a*a*a*p+3.*a*a*q*b+3.*a*q*q*c+q*q*q*endPoint;
      point.xz+=radius*vec2(sin(spin),cos(spin));
      vec4 cp=modelViewMatrix*vec4(point,1.);
      vec3 tangent=(modelViewMatrix*vec4(a*a*(b-p)+2.*q*a*(c-b)+q*q*(endPoint-c)
        +2.09*radius*vec3(cos(spin),.0,-sin(spin)),0.)).xyz;
      vec2 across=normalize(vec2(-tangent.y,tangent.x)+.00001);
      cp.xy+=across*position.y*(.175+.12*radius+.39*t*t);
      gl_Position=projectionMatrix*cp;
      uvw=vec3(position.y,position.x,lane);
    }`,
    fragmentShader:`
    varying vec3 uvw;
    uniform float time;
    void main(){
      float strand=abs(uvw.x);
      float l=uvw.y*8.5-time*(4.+uvw.z*.37)+uvw.z*1.317;
      float dotY=abs(fract(l+.5)-.5);
      float grain=exp(-310.*dotY*dotY);
      float bead=grain*exp(-24.*strand);
      float thread=exp(-41.*strand)*(.81+.38*sin(l*4.));
      float glow=exp(-4.1*strand)*(.14+.65*grain);
      float reach=smoothstep(-.02,.18,time-.063*mod(uvw.z,3.)-.35*uvw.y);
      float a=reach*(1.-smoothstep(.66,1.,time))*(1.-smoothstep(.7,1.,uvw.y));
      vec3 color=mix(vec3(1.,.39,.08),vec3(1.,.93,.54),clamp(2.*thread+bead,0.,1.));
      gl_FragColor=vec4(color,a*min(1.,thread+glow+bead));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  }))
  mesh.name='The six unbound hours'
  mesh.frustumCulled=false
  mesh.visible=false
  scene.add(mesh)
  return (root,t)=>{
    mesh.visible=t>0&&t<1
    if(!mesh.visible)return
    mesh.position.copy(root.position)
    mesh.rotation.copy(root.rotation)
    uniforms.time.value=t
    uniforms.size.value=root.scale.x
    for(let i=0;i<arms.length;i++)points[i].copy(arms[i].wrist)
  }
}
