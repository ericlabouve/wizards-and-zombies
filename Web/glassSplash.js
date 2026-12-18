import * as T from 'three'

// A crown of liquid metal, with an everted rim and detached sprays that
// continue on ballistic arcs. Everything is evaluated from encounter time
// so two eyes and a recovered client see exactly the same spray.
export function glassSplash(clock,lite){
  const points=[],indices=[]
  const {sin,cos,PI}=Math
  const tau=2*PI
  function skin(n,m,at){
    for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
      const k=points.length/3
      points.push(...at(i/n,j/m))
      if(i&&j)indices.push(k-m-2,k-m-1,k-1,k-1,k-m-1,k)
    }
  }
  skin(lite?112:232,10,(x,y)=>[x*tau,y,0])
  // Distribute stems by the golden angle so consecutive droplets don't
  // produce obvious waves of identical spray around the edge.
  for(let i=1;i<=(lite?68:176);i++)skin(5,3,(u,v)=>{
    const a=u*tau,b=v*PI
    return [cos(a)*sin(b),-cos(b),sin(a)*sin(b)+4*i]
  })
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geo.setIndex(indices)
  const water=new T.ShaderMaterial({
    uniforms:{clock},side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,
    vertexShader:`
    uniform vec4 clock;
    varying vec4 surface;
    void main(){
      float id=floor(position.z*.25+.5);
      float t=clock.y;
      float shatter=step(6.5,clock.x);
      float plunge=step(5.5,clock.x)*(1.-shatter);
      t=mix(t,max(0.,t-.12)*1.136,plunge);
      float a=position.x,v=position.y;
      vec3 p;
      if(id<.5){
        float blade=pow(.5+.5*sin(a*17.+1.34*sin(a*6.)+1.2*sin(a*13.)),4.);
        float peak=.39+.29*sin(8.*a+cos(3.*a))+1.22*blade;
        float h=max(.0,4.*t*(1.-t))*v;
        float width=.58+1.54*t+.27*sin(a*5.+v)*h;
        float r=width+h*h*(.5+.36*peak)+.067*sin(a*32.+v*5.);
        p=vec3(cos(a)*r,h*(.5+peak),sin(a)*r);
        float sheet=smoothstep(.28,.82,t)*.61;
        surface=vec4(a,v,peak,(1.-sheet)*smoothstep(.0,.09,t)*(1.-smoothstep(.51,1.,t)));
      }else{
        float f=fract(sin(id*12.9898)*1391.347);
        float s=fract(sin(id*9.691)*2648.14);
        float u=max(0.,t-.14*s);
        float speed=.8+3.*fract(sin(id*3.446)*1278.5);
        float r=.76+u*speed;
        float h=u*(7.9+7.*f-17.*u);
        a=id*2.39996;
        vec3 unit=position-vec3(0.,0.,4.*id);
        float size=.012+.026*s;
        p=vec3(cos(a)*r,h,sin(a)*r)+unit*size*vec3(1.,1.+abs(4.+4.*f-11.*u),1.);
        surface=vec4(0.,unit.y,4.,smoothstep(.0,.11,h)*(1.-smoothstep(.71,.99,t)));
      }
      p*=1.-.54*plunge;
      if(shatter>.5)p.y+=.73*(1.-t);
      vec4 eye=modelViewMatrix*vec4(p,1.);
      surface.w*=smoothstep(.44,1.68,-eye.z);
      gl_Position=projectionMatrix*eye;
    }`,
    fragmentShader:`
    uniform vec4 clock;
    varying vec4 surface;
    void main(){
      float a=surface.x,v=surface.y;
      float stripe=sin(47.*a+2.*sin(11.*a+4.*v)-v*2.);
      float comb=smoothstep(.1,.99,stripe);
      float rim=smoothstep(.90,.99,v);
      vec3 shade=vec3(.063,.022,.08);
      vec3 metal=mix(vec3(1.6,.634,.25),vec3(.27,1.,.84),clock.w);
      vec3 color=mix(shade,metal,.26+.57*comb+.16*v);
      color+=vec3(2.4,1.81,1.37)*(rim+pow(comb,7.)*.43);
      float alpha=.41+.22*comb+.32*rim;
      if(surface.z>3.){
        color=mix(shade,metal,v*.5+.61)+vec3(2.3,1.8,1.41)*smoothstep(.32,.72,v);
        alpha=1.;
      }
      gl_FragColor=vec4(color,alpha*surface.w);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  })
  const foam=new T.Mesh(geo,water)
  foam.renderOrder=4
  foam.frustumCulled=false
  return foam
}
