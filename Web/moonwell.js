import * as T from 'three'

// A spring seeps from the eastern boundary into a shallow, walkable pool.
// The flowing surface reflects the existing forest panorama in a single draw.
export function moonwell(scene, panorama, {local,part,beam,glow}, theme) {
  const x=22.15,z=6.9,rx=1.65,rz=2.88
  local(x,z,0,()=>{
    for(let i=0;i<25;i++){
      const a=i*Math.PI*2/25, px=rx*Math.cos(a),pz=rz*Math.sin(a)
      const height=.10+.095*(.5+.5*Math.cos(a))
      part('rock',theme.dark,px,height*.22,pz,.43+.13*Math.sin(i*5),height,.57,0,-a+.17,i%3*.06)
      if(i%3===0)part('fern',0xa6b895,px+.12,.18,pz,.52,.4,1,0,i*1.24,0)
    }
    // The fallen crown on the bank doubles as the water spout.
    const foot=[1.46,.05,.03],fork=[1.47,1.31,-.06],spout=[.96,.89,-.07]
    beam('trunk',0x52413d,foot,fork,.48)
    beam('limb',0x52413d,fork,spout,.19)
    for(let i=0;i<5;i++){
      const side=i-2
      const last=[1.58+side*.045,1.72+(.28*(2-Math.abs(side))),side*.3]
      beam('limb',0x52413d,fork,last,.13)
      part('shard',theme.metal,...last,.096,.26,.1,0,0,side*.21)
      part('shard',0x9fb3a3,last[0]-.041,last[1]+.015,last[2],.034,.103,.048,0,0,side*.21,true)
    }
    beam('pipe',0x8c9c9a,spout,[.945,.63,-.07],.020,true)
    beam('pipe',0x9aacaa,[.945,.63,-.07],[.89,.07,-.07],.013,true)
    glow(.89,.16,-.07,.48,0xc4e8d6)
  })
  const time={value:0}
  const surface=new T.Mesh(new T.CircleGeometry(1,56),new T.ShaderMaterial({
    uniforms:{clock:time,sky:{value:panorama}},transparent:true,depthWrite:false,
    vertexShader:`
      varying vec3 world;
      void main(){ world=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(world,1.); }
    `,
    fragmentShader:`
      uniform float clock;
      uniform sampler2D sky;
      varying vec3 world;
      void main(){
        vec2 p=world.xz-vec2(22.15,6.9),dp=p-vec2(.89,-.07);
        float r=length(dp), envelope=exp(-1.8*r);
        vec2 rings=(dp/max(r,.002))*sin(r*34.-clock*8.)*envelope*.056;
        vec2 normals=rings+vec2(cos(5.2*p.x+2.3*p.y+clock*.72),sin(p.y*4.1-p.x*3.2-clock*.91))*.016;
        vec3 n=normalize(vec3(normals.x,1.,normals.y)),eye=normalize(cameraPosition-world);
        vec3 ray=reflect(-eye,n);
        vec2 uv=vec2(atan(ray.x,-ray.z)/3.141593+.5,asin(clamp(ray.y,-1.,1.))/1.01+.23);
        float shore=length(p/vec2(1.65,2.88))+.019*sin(p.y*12.+p.x*7.)+.011*cos(p.x*15.);
        float depth=1.-smoothstep(.66,1.,shore);
        float fresnel=.23+.63*pow(1.-max(0.,dot(eye,n)),3.);
        vec3 col=mix(mix(vec3(.045,.052,.039),vec3(.009,.043,.048),depth),texture2D(sky,uv).rgb,fresnel);
        float foam=smoothstep(.81,.995,cos(r*34.-clock*8.))*envelope;
        col+=vec3(.31,.55,.43)*foam*.24+vec3(.11,.19,.13)*exp(-100.*r*r);
        gl_FragColor=vec4(col,.87*(1.-smoothstep(.81,1.,shore)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  }))
  surface.name='Moonwell spring'
  surface.rotation.x=-Math.PI/2
  surface.scale.set(rx,rz,1)
  surface.position.set(x,.036,z)
  scene.add(surface)
  // Lily pads cup slightly upward at the rim. A missing wedge and a pale
  // midrib break the outline against the reflection; all pads share one mesh.
  const vertices=[],colors=[]
  function face(a,b,c,inkA,inkB=inkA,inkC=inkA){
    vertices.push(...a,...b,...c)
    for(const color of [inkA,inkB,inkC]){
      const tint=new T.Color(color)
      colors.push(tint.r,tint.g,tint.b)
    }
  }
  const pads=[[-.68,-1.72,.21,.5],[-.52,-1.38,.15,2],[-.9,-1.21,.19,3.7],[-.35,-1.92,.14,5],
    [.15,2.11,.23,.8],[-.17,1.86,.18,1.9],[.34,1.69,.14,4.3]]
  for(const [px,pz,r,angle] of pads){
    const hub=[px,.008,pz]
    function point(a,m=1){
      const scallop=1+.037*Math.sin(a*7+px)+.023*Math.cos(a*11+pz)
      return [px+r*m*scallop*Math.cos(a),.012+.009*m*Math.cos(a*3),pz+r*.83*m*scallop*Math.sin(a)]
    }
    for(let i=0;i<31;i++){
      const a=angle+.15+i*.193
      const shade=Math.sin(a+px)>.4?0x557b50:0x466e52
      face(hub,point(a+.193),point(a),0x385e4a,shade,shade)
      if(i%4===0){
        const vein=point(a,.86),mid=point(a+.017,.48)
        face([px,.014,pz],[vein[0],vein[1]+.004,vein[2]],[mid[0],mid[1]+.004,mid[2]],0x98a277,0x58795e,0x87966a)
      }
    }
  }
  // One open water lily grows amongst the leaves, with the outer petals
  // spreading horizontally and the inner whorl still cupped around the pollen.
  const blossom=[.02,.035,2.04]
  for(let row=0;row<3;row++){
    const number=9-row*2
    for(let i=0;i<number;i++){
      const a=i*Math.PI*2/number+row*.58,dx=Math.cos(a),dz=Math.sin(a)
      const length=.134-row*.027,h=.045+row*.022
      const vertex=(radius,y,offset)=>[blossom[0]+dx*radius-dz*offset,blossom[1]+y,blossom[2]+dz*radius+dx*offset]
      const base=vertex(.007,row*.006,0),l=vertex(length*.56,h*.65,.022),r=vertex(length*.56,h*.65,-.022)
      const spine=vertex(length*.57,h*.38,0),tip=vertex(length,h,0)
      face(base,l,spine,0xb89e79,0xdfd5bc,0xc7c2ae);face(base,spine,r,0xb89e79,0xc7c2ae,0xdfd5bc)
      face(spine,l,tip,0xc7c2ae,0xdfd5bc,0xffefd5);face(spine,tip,r,0xc7c2ae,0xffefd5,0xdfd5bc)
    }
  }
  const leaves=new T.BufferGeometry()
  leaves.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  leaves.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  leaves.computeVertexNormals()
  const lilies=new T.Mesh(leaves,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
  lilies.position.copy(surface.position);lilies.position.y+=.011
  scene.add(lilies)
  return t=>{time.value=t}
}
