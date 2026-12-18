import * as T from 'three'

// One instanced draw per pickup type and visibility layer. The simulation
// owns collection, lifetime and the scatter around each drop.
export function makeShardPickups(scene,groupMana=false){
  const shape=new T.OctahedronGeometry(1,0)
  const material=new T.ShaderMaterial({
    uniforms:{age:{value:0}},
    vertexShader:`
      attribute vec2 origin;
      uniform float age;
      varying vec3 facet;
      varying float tip;
      void main(){
        float phase=dot(origin,vec2(2.3,3.9));
        float t=age*1.3+phase;
        mat2 spin=mat2(cos(t),sin(t),-sin(t),cos(t));
        vec2 radial=spin*position.xz;
        float h=position.y*(position.y<0.0?.119:.078);
        vec3 world=vec3(origin.x+radial.x*.068+h*.20,
          .215+sin(t*1.6)*.030+h,origin.y+radial.y*.068);
        vec2 n=spin*normal.xz;
        facet=vec3(n.x,normal.y,n.y);
        tip=position.y;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(world,1.);
      }`,
    fragmentShader:`
      varying vec3 facet;
      varying float tip;
      void main(){
        float facing=dot(normalize(facet),normalize(vec3(.4,.8,.52)));
        vec3 color=mix(vec3(.014,.25,.46),vec3(.015,.95,.58),smoothstep(-.7,.56,facing));
        color=mix(color,vec3(.59,1.,.94),smoothstep(.54,.95,facing)*.87+smoothstep(.75,1.,tip)*.10);
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`
  })
  // Shade the sphere and its soft halo together on a camera-facing quad.
  // Even large drops need no individual lights or per-orb tick functions.
  const orbShape=new T.PlaneGeometry(2,2)
  const orbMaterial=new T.ShaderMaterial({
    uniforms:material.uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec2 origin;
      uniform float age;
      varying vec2 disc;
      varying float pulse;
      void main(){
        float phase=age*2.45+dot(origin,vec2(5.2,3.1));
        pulse=sin(phase);
        vec4 center=modelViewMatrix*vec4(origin.x,.30+.038*pulse,origin.y,1.);
        disc=position.xy*1.85;
        center.xy+=disc*.085;
        gl_Position=projectionMatrix*center;
      }`,
    fragmentShader:`
      varying vec2 disc;
      varying float pulse;
      void main(){
        float r=length(disc);
        float aa=clamp(fwidth(r)*.65,.015,.45);
        float body=1.-smoothstep(1.-aa,1.+aa,r);
        float z=sqrt(max(0.,1.-r*r));
        vec3 n=vec3(disc,z);
        float glint=max(0.,dot(n,vec3(-.36,.52,.7746)));
        vec3 glass=mix(vec3(.016,.035,.52),vec3(.055,.56,1.),clamp(.45-disc.y,0.,1.));
        glass+=vec3(.35,.71,1.)*pow(1.-z,2.)+vec3(.96,1.,1.)*pow(glint,36.);
        glass+=vec3(.11,.32,.65)*pow(z,5.)*(.88+.12*pulse);
        float halo=.52*(1.-smoothstep(.78,1.8,r));
        gl_FragColor=vec4(mix(vec3(.04,.29,1.),glass,body),mix(halo,1.,body));
        #include <colorspace_fragment>
      }`
  })
  function pileLayer(layer,name,geometrySource=shape,surface=material){
    const origin=new T.InstancedBufferAttribute(new Float32Array(896*12*2),2)
    origin.setUsage(T.DynamicDrawUsage)
    const geometry=new T.InstancedBufferGeometry()
    geometry.setIndex(geometrySource.index)
    geometry.setAttribute('position',geometrySource.getAttribute('position'))
    geometry.setAttribute('normal',geometrySource.getAttribute('normal'))
    geometry.setAttribute('origin',origin);geometry.instanceCount=0
    const mesh=new T.Mesh(geometry,surface)
    mesh.layers.set(layer);mesh.name=name;mesh.frustumCulled=false;mesh.visible=false
    scene.add(mesh)
    return {origin,geometry,mesh,count:0}
  }
  const shards=[],orbs=[]
  function addLayer(layer,name){
    shards.push(pileLayer(layer,name+' shards'))
    orbs.push(pileLayer(layer,name+' mana orbs',orbShape,orbMaterial))
  }
  addLayer(0,'Shared')
  function scatter(piles,data,base,p1,p2,offset){
    let remaining=p1|p2
    while(remaining){
      const bit=remaining & -remaining
      const j=31-Math.clz32(bit)
      const pile=piles.length===1||((p1&p2)&bit)?piles[0]:(p1&bit)?piles[1]:piles[2]
      pile.origin.setXY(pile.count++,data[base]+data[offset+j*2],data[base+1]+data[offset+j*2+1])
      remaining^=bit
    }
  }
  const falling=new T.InstancedMesh(shape,new T.MeshPhongMaterial({
    color:0x48f1c2,emissive:0x117e80,shininess:70,specular:0xafeeff
  }),12)
  falling.count=0;falling.visible=false;falling.frustumCulled=false
  falling.name='Shards falling from the dragon';scene.add(falling)
  const gem=new T.Object3D();gem.scale.set(.077,.116,.077)
  let revision=-1
  return {update(data,hideLoot){
    material.uniforms.age.value=data[10]
    let airCount=0
    if(data[1850]===9)for(let j=0;j<12;j++){
      const i=2000+3*j
      if(data[i+2]<0)continue
      gem.position.set(data[i],data[i+2],data[i+1])
      gem.rotation.set(.15*j+data[10]*1.7,data[10]*3+j,.22*Math.sin(j+data[10]))
      gem.updateMatrix();falling.setMatrixAt(airCount++,gem.matrix)
    }
    falling.count=airCount;falling.visible=airCount>0
    if(airCount)falling.instanceMatrix.needsUpdate=true
    if(hideLoot){
      if(revision!==-1)for(const pile of [...shards,...orbs])pile.mesh.visible=false
      revision=-1
      return
    }
    if(revision===data[4097])return
    revision=data[4097]
    const duo=data[2438]===2
    if(duo&&shards.length===1){addLayer(6,'Player one');addLayer(7,'Player two')}
    for(const pile of [...shards,...orbs])pile.count=0
    for(let i=0;i<data[4096];++i){
      const base=4098+i*3,p1=data[base+2],p2=duo?data[6800+i]:0
      // Two 12-bit masks fit exactly in one Float32 per player.
      scatter(shards,data,base,p1&4095,p2&4095,8050)
      // One visible bead per deposit in the Orrery. Anchor each player's
      // bead to a real remaining pickup. Keep unit values and reach intact.
      const a=p1>>>12,b=p2>>>12
      if(groupMana){
        const common=a&b
        if(common)scatter(orbs,data,base,common&-common,common&-common,8074)
        else scatter(orbs,data,base,a&-a,b&-b,8074)
      }else scatter(orbs,data,base,a,b,8074)
    }
    for(const {origin,geometry,mesh,count} of [...shards,...orbs]){
      geometry.instanceCount=count;mesh.visible=count>0
      if(count){
        origin.clearUpdateRanges();origin.addUpdateRange(0,count*2);origin.needsUpdate=true
      }
    }
  }}
}
