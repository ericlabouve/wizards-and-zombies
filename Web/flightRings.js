import * as T from 'three'

// Each route and its ring share a horizontal ribbon. Point the chevrons
// all the way back to the rider, even when a tight eye camera can't see
// the destination. Positions and catch radii come from the running game.
const vertex=`
  uniform vec2 start,goal;
  uniform float radius;
  varying vec2 p;
  varying float reach;
  void main(){
    vec2 delta=goal-start;
    reach=length(delta);
    vec2 dir=reach>.001?delta/reach:vec2(0.,1.);
    float edge=radius*1.45;
    p=vec2(position.x*2.*edge, mix(-reach-edge,edge,uv.y));
    vec2 q=goal+p.y*dir+p.x*vec2(dir.y,-dir.x);
    gl_Position=projectionMatrix*viewMatrix*vec4(q.x,5.3,q.y,1.);
  }
`
const fragment=`
  uniform float radius,age,flash;
  uniform vec3 tint;
  varying vec2 p;
  varying float reach;
  float line(float a,float w){
    return 1.-smoothstep(w,w+max(.006,fwidth(a)),abs(a));
  }
  void main(){
    float r=length(p);
    float a=atan(p.y,p.x+.00001);
    float fromStart=reach+p.y;
    float tail=smoothstep(.22,.95,fromStart)*smoothstep(radius+.12,radius+.66,-p.y);
    float arrow=fract((fromStart+.75*abs(p.x)-2.4*age)*.59)-.5;
    float marks=tail*(1.-smoothstep(.39,.5,abs(p.x)))*line(arrow,.075);
    float thread=tail*line(p.x,.019);
    float band=line(r-radius,.057);
    float dial=line(r-radius+.23,.024)*smoothstep(-.6,.15,sin(8.*a-3.*age));
    vec2 spoke=abs(vec2(r-radius,r*sin(4.*a+age*.9)*.25));
    float stars=1.-smoothstep(.18,.37,spoke.x+spoke.y+5.*min(spoke.x,spoke.y));
    float center=abs(p.x)+abs(p.y);
    float gem=line(center-.47,.056)+line(center-.22,.045);
    float edge=exp(-4.*abs(r-radius));
    float ink=1.-smoothstep(.11,.22,abs(r-radius));
    float light=band+dial+stars+gem+marks;
    float alpha=clamp(.77*ink+.47*edge+.37*thread+light+.09*step(r,radius),0.,1.);
    vec3 col=mix(vec3(.005,.024,.064),tint,clamp(edge+.8*light+.67*thread-ink,0.,1.));
    col+=tint*(.36*light+flash*.74)+vec3(.88)*(stars+.4*gem+.3*band);
    gl_FragColor=vec4(col,alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`
export function flightRings(scene){
  const plane=new T.PlaneGeometry()
  const rings=Array.from({length:4},(_,i)=>{
    const gold=i%2===1
    const material=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,
      transparent:true,depthTest:false,depthWrite:false,side:T.DoubleSide,
      uniforms:{start:{value:new T.Vector2()},goal:{value:new T.Vector2()},radius:{value:1},
        age:{value:0},flash:{value:0},tint:{value:new T.Color(gold?0xffb132:0x39f5ff)}}})
    material.forceSinglePass=true
    const ring=new T.Mesh(plane,material)
    ring.name=gold?'Drifting sun':'Still moon'
    ring.frustumCulled=false
    ring.visible=false
    ring.renderOrder=8
    scene.add(ring)
    return ring
  })
  const update=d=>{
    const duo=d[2438]===2&&!(d[2143]&(1<<18))
    for(let i=0;i<4;i++){
      const seat=i>>1,ring=rings[i],r=3459+10*seat,p=32+16*seat,j=r+4+3*(i%2)
      ring.visible=(!seat||duo)&&d[j+2]>0&&d[3380+8*seat]>0
      if(!ring.visible)continue
      const u=ring.material.uniforms
      u.start.value.set(d[p],d[p+1])
      u.goal.value.set(d[j],d[j+1])
      u.radius.value=d[j+2]
      u.age.value=d[10]
      u.flash.value=Math.max(0,d[r+2]*6-5)
    }
  }
  update.eye=who=>{
    for(let i=0;i<4;i++)rings[i].layers.set(who>=0&&(i>>1)!==who?31:0)
  }
  return update
}
