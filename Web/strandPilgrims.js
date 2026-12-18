import * as T from 'three'

const start=-48,end=10,length=end-start
const heading=x=>-44+.138*x
const {min,max,sin,cos,PI,ceil,floor}=Math

// Trace the procession's path across the actual salt ridges just once.
// Each edge that crosses this line supplies a knot of the height profile.
function trail(ground){
  const p=ground.attributes.position,ids=ground.index.array
  const knots=[]
  for(let i=0;i<ids.length;i+=3){
    for(let j=0;j<3;j++){
      const a=ids[i+j],b=ids[i+(j+1)%3]
      const u=p.getX(a),v=p.getX(b)
      const da=p.getZ(a)-heading(u),db=p.getZ(b)-heading(v)
      if(da>=0||db<0)continue
      const t=da/(da-db)
      knots.push([u+t*(v-u),T.MathUtils.lerp(p.getY(a),p.getY(b),t)])
    }
  }
  knots.sort((a,b)=>a[0]-b[0])
  const heights=[]
  let k=1
  for(let i=0;i<=length*4;i++){
    const x=start+i*.25
    while(k<knots.length-1&&knots[k][0]<x)k++
    const [a,s]=knots[k-1],[b,t]=knots[k]
    heights.push(T.MathUtils.lerp(s,t,(x-a)/max(.0001,b-a)))
  }
  return x=>{
    const i=min(length*4,max(0,(x-start)*4))
    return T.MathUtils.lerp(heights[floor(i)],heights[ceil(i)],i%1)
  }
}

// Their profile recalls the hooded pilgrims on the shore. One lantern for
// each pearl, with a little trailing fabric to catch the upper wind.
function figure(){
  const points=[],parts=[],faces=[]
  function loft(loops,id,segments=12){
    const base=parts.length
    for(let j=0;j<loops.length;j++){
      const [x,y,z,w,r,flare=0]=loops[j]
      for(let i=0;i<segments;i++){
        const a=PI*2*i/segments,c=cos(a),s=sin(a),flute=sin(5*a+j*.51)*flare
        points.push(x+w*c+min(0,c)*flare*6,y+flute,z+(r+flute)*s)
        parts.push(id)
        if(!j)continue
        const a0=base+j*segments+i,b=base+j*segments+(i+1)%segments
        faces.push(a0-segments,b-segments,a0,a0,b-segments,b)
      }
    }
  }
  // Cloak, mantle and head
  loft([[-.35,.09,0,1.05,.86,.17],[-.28,.75,0,.96,.79,.14],[-.21,1.57,0,.79,.71,.075],
    [-.13,2.12,0,.58,.57,.04],[.05,3.28,0,.7,.81,.07],[.1,3.7,0,.54,.65],[.1,3.94,0,.1,.06]],0,17)
  loft([[-.21,2.05,0,.55,.86,.19],[.03,3.14,0,.86,1,.067],[.1,3.54,0,.69,.92,.034],[.2,3.89,0,.26,.33]],0,16)
  loft([[.13,3.52,0,.65,.57],[.31,4.13,0,.54,.514],[.25,4.53,0,.431,.359],[.1,4.82,0,0,0]],1)
  // Off-side legs use opposite phases, and the near arm carries a staff.
  for(const side of [-1,1])loft([[.35,-.16,.36*side,.355,.26],[.28,1.2,.36*side,.35,.211],[0,2,.36*side,.356,.29]],side<0?2:3,7)
  loft([[.68,1.96,.55,.27,.195,.066],[.81,2.82,.62,.47,.32],[.07,3.49,.59,.41,.37]],0)
  loft([[1.39,-.23,.62,.048,.048],[1.13,3.88,.62,.071,.071],[1.08,4.22,.62,.26,.17],[1.05,4.83,.62,.074,.066]],4,7)
  loft([[1.061,4.18,.62,0,0],[1.057,4.46,.62,.244,.243],[1.048,4.73,.62,0,0]],5,9)
  const mesh=new T.InstancedBufferGeometry()
  mesh.setAttribute('position',new T.Float32BufferAttribute(points,3))
  mesh.setAttribute('part',new T.Float32BufferAttribute(parts,1))
  mesh.setAttribute('walk',new T.InstancedBufferAttribute(new Float32Array(7*4),4).setUsage(T.DynamicDrawUsage))
  mesh.setIndex(faces)
  mesh.instanceCount=7
  return mesh
}

export function strandPilgrims(root,ground,time){
  const height=trail(ground)
  const g=figure(),stride=g.attributes.walk
  const material=new T.ShaderMaterial({
    side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,uniforms:{time},
    vertexShader:`
      attribute float part;
      attribute vec4 walk;
      uniform float time;
      varying vec3 where;
      varying float pearl,glow,coverage;
      void main(){
        float seed=float(gl_InstanceID);
        vec3 p=position;
        float beat=time*2.17+seed*4.;
        float stepX=sin(beat);
        float hem=1.-smoothstep(.25,2.96,p.y);
        if(part<1.){
          p.z+=hem*.21*sin(beat*1.36+2.17*p.x+p.z);
          p.x+=hem*(.24*sin(beat-p.y)+.14*cos(2.*beat+2.*p.z));
        }else if(part>1.5&&part<3.5){
          float side=part<2.5?-1.:1.;
          p.x+=stepX*side*hem*.74;
          p.y+=max(0.,side*cos(beat))*.36*hem;
        }
        if(part<3.5)p.y+=.058*sin(beat*2.)*smoothstep(0.,2.,p.y);
        else p.x+=.114*sin(beat);
        p*=.84+.104*sin(1.79*seed);
        where=p+walk.xyz;
        pearl=walk.w;
        glow=step(4.5,part);
        coverage=smoothstep(-48.,-39.,walk.x)*(1.-smoothstep(3.,10.,walk.x));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(where,1.);
      }`,
    fragmentShader:`
      varying vec3 where;
      varying float pearl,glow,coverage;
      void main(){
        vec3 n=normalize(cross(dFdx(where),dFdy(where)));
        float sun=max(0.,dot(n,vec3(-.51,.37,-.74)));
        float mist=smoothstep(20.,108.,length(where-cameraPosition));
        vec3 c=vec3(.03,.026,.047)+vec3(.244,.132,.118)*sun;
        c=mix(c,vec3(.58,.463,.448),.175+.69*mist);
        c+=glow*(.039+pearl*vec3(3.7,1.95,.416));
        gl_FragColor=vec4(c,coverage*(.76+.23*glow));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const march=new T.Mesh(g,material)
  march.frustumCulled=false
  march.name='The seven lanterns'
  march.renderOrder=-4
  root.add(march)
  return d=>{
    for(let i=0;i<7;i++){
      const x=start+(d[10]*.943+length*(1-i/7)+2.82+sin(i*1.68))%length
      const y=height(x)*.54+.23*(height(x-.67)+height(x+.67))
      stride.setXYZW(i,x,y,heading(x),(d[3283]>>i)&1)
    }
    stride.needsUpdate=true
  }
}
