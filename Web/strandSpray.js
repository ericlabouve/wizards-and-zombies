import * as T from 'three'

// All fragments travel in the disk's frame of reference. Drive each
// ballistic arc from absolute scene progress, including on a late paint.
const vertex=`
  uniform float phase;
  attribute vec4 initial;
  varying vec2 panel;
  varying vec3 light;
  varying float alpha;
  void main(){
    float u=initial.x,v=initial.y,w=initial.z,kind=initial.w;
    float air=1.-smoothstep(.41,.535,phase);
    float ground=smoothstep(.387,.59,phase);
    panel=position.xy;
    float life=fract(u+phase*(1.66+v*1.23));
    vec2 forward=vec2(.802,-.597),right=vec2(.597,.802);
    vec2 offset;
    float h;
    vec2 size;
    if(kind<1.5){
      // Slivers of metal and the red-hot wake on the windward edge.
      float lane=sin(6.283*w);
      offset=right*(lane*(7.52+5.*life));
      offset-=forward*((v-.4)*5.7+life*49.);
      h=-1.54+lane*2.36+(16.7+11.*v)*life;
      if(kind<.5){
        offset-=forward*3.4;
        size=vec2(.029+.105*v,.16+v*v*2.34);
        light=mix(vec3(.57,.037,.013),vec3(4.,1.71,.28),w)*(1.-.88*life);
        alpha=air;
      }else{
        size=vec2(2.1+life*5.);
        light=mix(vec3(1.,.143,.05),vec3(.046,.03,.045),smoothstep(.08,.47,life));
        alpha=air*.43;
      }
    }else{
      // The two ridges of spray climb before cascading over the deck.
      float side=v<.5?-1.:1.;
      float base=(5.87+1.8*sin(56.*w))*(1.-.55*smoothstep(.72,1.,phase));
      offset=right*side*(base+4.*life*w);
      offset+=forward*(9.9+v*3.-27.*life);
      float impulse=16.+sin(12.61*v)*7.+10.*w;
      h=-1.68+life*impulse-life*life*43.;
      if(kind<2.5){
        size=vec2(.024+.136*w,.041+.246*v*v);
        light=mix(vec3(.062,.073,.097),vec3(2.42,1.84,1.52),w);
        alpha=ground;
      }else{
        h=-1.57+life*impulse*.39-life*life*7.;
        size=vec2(1.55+2.53*life);
        light=mix(vec3(.272,.309,.436),vec3(1.21,1.06,.97),w);
        alpha=.43*ground;
      }
    }
    vec4 centre=viewMatrix*vec4(offset.x,h,offset.y,1.);
    float a=kind<.5?.984:55.*v+life*4.;
    centre.xy+=mat2(cos(a),sin(a),-sin(a),cos(a))*(size*position.xy);
    alpha*=sin(life*3.141593)*smoothstep(.34,2.,-centre.z);
    panel.y+=mod(kind,2.)*4.;
    gl_Position=projectionMatrix*centre;
  }`
const fragment=`
  uniform sampler2D grain;
  uniform float phase;
  varying vec2 panel;
  varying vec3 light;
  varying float alpha;
  void main(){
    vec2 p=panel;
    float fade=alpha;
    if(p.y>2.){
      p.y-=4.;
      vec2 q=p*.319+vec2(.204,-.594)*phase;
      float n=.512*texture2D(grain,q).r+.488*texture2D(grain,q*3.43).g;
      fade*=smoothstep(.23,.82,n)*(1.-smoothstep(.06,.94,dot(p,p)));
    }else fade*=1.-smoothstep(.36,.99,abs(p.x)+abs(p.y)*.7);
    gl_FragColor=vec4(light,fade);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`

export function impactSpray(root,flow,tick,lite){
  const geometry=new T.BufferGeometry(),pos=[],init=[],tri=[]
  let seed=328
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  for(const k of [1,0,3,2]){
    const n=(lite?[191,48,56,302]:[520,107,147,836])[k]
    for(let i=0;i<n;i++){
      const u=rand(),v=rand(),w=rand(),a=pos.length/3
      for(let p=0;p<4;p++){
        pos.push(p%2*2-1,p<2?-1:1,0)
        init.push(u,v,w,k)
      }
      tri.push(a,a+1,a+2,a+2,a+1,a+3)
    }
  }
  geometry.setIndex(tri)
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geometry.setAttribute('initial',new T.Float32BufferAttribute(init,4))
  const shower=new T.Mesh(geometry,new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{phase:tick,grain:{value:flow}},
    vertexShader:vertex,fragmentShader:fragment
  }))
  shower.frustumCulled=false
  root.add(shower)
  const veil=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    transparent:true,depthWrite:false,depthTest:false,
    uniforms:{phase:tick,grain:{value:flow}},
    vertexShader:`
      varying vec2 screen;
      void main(){screen=uv;gl_Position=vec4(position.xy,0.,1.);}
    `,
    fragmentShader:`
      varying vec2 screen;
      uniform sampler2D grain;
      uniform float phase;
      void main(){
        vec2 p=(screen-.5)*vec2(1.8,1.);
        float frost=texture2D(grain,p*.726+phase*.49).r;
        frost+=.59*texture2D(grain,p*2.7+phase*.836).r;
        float surf=smoothstep(.75,1.,phase);
        float alpha=smoothstep(1.21,.0+1.99,surf*1.68+frost*.54+length(p)*.39);
        gl_FragColor=vec4(vec3(.624,.621,.694)+.214*frost,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }))
  veil.frustumCulled=false;veil.renderOrder=2100
  root.add(veil)
  return t=>{veil.visible=t>.71}
}
