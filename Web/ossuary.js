// Living tissue | shared fittings | skeleton. Each incarnation draws one
// contiguous slice, including shadow passes, with no second skinning pass.
// The builder assigns one material to an entire triangle.
export function anatomy(g,index,layer){
  // Let Three choose the index width, then partition into its upload
  // buffer. No duplicate vertex buffers or per-frame index rebuilds.
  g.setIndex(index)
  const out=g.index.array,counts=[0,0,0],group=new Uint8Array(index.length/3)
  for(let i=0;i<group.length;i++){
    const part=1+layer(index[i*3])
    group[i]=part
    counts[part]+=3
  }
  const cursor=[0,counts[0],counts[0]+counts[1]]
  for(let i=0;i<group.length;i++){
    const part=group[i],j=cursor[part]
    out[j]=index[3*i]
    out[j+1]=index[3*i+1]
    out[j+2]=index[3*i+2]
    cursor[part]+=3
  }
  g.userData.anatomy=counts
  chooseAnatomy(g,false)
}

export function chooseAnatomy(g,returned){
  const [flesh,shared,bones]=g.userData.anatomy
  g.setDrawRange(returned?flesh:0,shared+(returned?bones:flesh))
}

// Mineral stains and fine fractures stay in bind space even where fins
// fold back on themselves. Artists supply their own local grain sample.
export const weathered=`
  const vec3 wisp=vec3(.35,1.53,1.21);
  float faults(vec2 p,float grit){
    vec2 q=p+sin(p.yx*12.)*.021+sin(p*41.)*.009+.06*grit;
    float seam=abs(sin(q.x*7.6+q.y*4.7)+.56*cos(q.y*11.));
    float aa=max(.025,fwidth(seam));
    return (1.-smoothstep(.01,.03+aa,seam))*min(1.,.094/aa);
  }
  vec3 chalk(float grit,float fault){
    return mix(vec3(.198,.119,.082),vec3(1.,.947,.756),smoothstep(.23,.69,grit))*(1.-.73*fault);
  }
  vec3 bronze(float grit,float fault){
    return mix(vec3(.36,.144,.047),vec3(.018,.084,.079),smoothstep(.34,.61,grit))*(1.-.86*fault);
  }
  vec3 sinew(float grit,float fibre){
    return mix(vec3(.049,.004,.013),vec3(.391,.039,.067),smoothstep(.19,.77,grit))*(.79+.21*sin(fibre+grit*7.));
  }
`
