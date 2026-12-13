import * as T from 'three';

export function reliquaryEntrance(scene,layout,set,random){
  const {part,beam,local}=set;
  const {x,z}=layout.entrance;
  const grey=0xd2cebb, shade=0x93978d, lichen=0xb1b699, ochre=0xddc9a4, brass=0x665944;
  local(x,z,0,()=>{
    const spring=2.02;
    // Successive stone arches carry weight to the piers on either side
    // of a genuinely open stairwell. Every stone is drawn in one wedge batch.
    for(const [depth,scale] of [[-.55,1],[.27,.98],[1.16,.94]]){
      for(let j=0;j<13;j++){
        const key=j===6,rotation=j*Math.PI/13;
        part('arch',key?ochre:j%3?grey:lichen,0,spring,depth,scale,key?scale*1.035:scale,.97,0,0,rotation);
      }
    }
    for(const side of [-1,1]){
      const cx=side*2.26;
      for(let row=0;row<6;row++){
        const h=.355,ledge=row===5?.13:0;
        part('stone',row%3?grey:lichen,cx,h*(row+.5)-.04,.44,1.29+ledge,h-.018,2.26+ledge);
        part('stone',row%2?grey:shade,side*1.77,h*(row+.5)-.06,-.44,.32,h-.019,.56);
      }
      for(const y of [.17,1.83,2.04]){
        part('stone',ochre,cx,y,.42,1.43,.14,2.36);
      }
      // A short broken watch tower rises from one surviving abutment.
      const upper=side<0?7:3;
      for(let row=0;row<upper;row++){
        for(let col=0;col<2;col++){
          if(row===upper-1 && col===1)continue;
          part('stone',row%3?grey:lichen,cx+(col-.5)*.64,2.25+row*.38,.53,
            .622,.364,1.94,0,0,row===upper-1?.032*side:0);
        }
      }
      part('glacial',lichen,side*2.53,.23,.68,.98,.82,1.83,.2,side*1.73,.12);
      for(let j=0;j<4;j++)part('ivy',0xcbd2ac,side*(2.42+.11*Math.sin(j)),1.45+j*.54,-.71-j*.014,
        .96+j*.075,1.37,.79,-.06,side*.17,side*.13*Math.sin(j));
      for(let j=0;j<(side<0?3:1);j++)part('ivy',0xc3c9a6,side*2.29+j*.24,side<0?3.83:2.8,-.56,.72,.98,.65,-.11,j*.07,side*.19);
      // Lanterns can be followed down the central stairway from either gate.
      beam('iron',brass,[cx,2.21,-.71],[cx,2.37,-1.15],.054);
      part('ring',brass,cx,2.27,-1.14,.142,.19,.12);
      part('cap',brass,cx,2.16,-1.14,.45,.23,.45);
      part('flame',0xffd777,cx,1.91,-1.14,.095,.245,.09,0,0,-.12);
      part('iron',brass,cx,1.73,-1.14,.31,.075,.31);
      for(let j=0;j<4;j++){
        const a=Math.PI/4+j*Math.PI/2;
        part('iron',brass,cx+.14*Math.cos(a),1.94,-1.14+.14*Math.sin(a),.029,.35,.029);
      }
    }
    for(let i=0;i<17;i++)
      part('stone',i%3?grey:lichen,0,-.085-i*.122,.23+i*.43,3.18,.16,.451);
    for(const side of [-1,1])
      part('stone',shade,side*1.73,.42,3.56,.29,4.98,7.34);
    part('stone',0x757b76,0,3.79,3.58,3.88,.45,7.63);
    // Diminishing portal ribs recede into a lightless stair instead of ending
    // at the collision backstop. A cold sliver at depth marks the turn below.
    for(const [j,depth] of [2.1,3.95,5.73].entries()){
      const drop=j*.45+.41;
      for(let k=0;k<13;k++)
        part('arch',j===2?0x58656a:0x8c9390,0,spring-drop,depth,.99,.99,.48,0,0,k*Math.PI/13);
      for(const side of [-1,1])part('stone',0x869190,side*1.70,.38-drop,depth,.29,3.19,.38);
    }
    for(let i=0;i<3;i++){
      part('stone',i%2?lichen:grey,-1.31+i*1.26,4.01+(.14*Math.sin(i)),.51,1.39,.42,2.13,0,0,.03*i);
      part('slab',lichen,-.91+i*.90,4.24,.65,.91+.31*random(),.43,.89,0,i*1.94,.13);
    }
  });
  const dark=new T.Mesh(new T.PlaneGeometry(3.84,7),new T.MeshBasicMaterial({color:0x080e12}));
  dark.rotation.y=Math.PI;dark.position.set(x,.52,z+7.61);dark.name='Lower stair turn';scene.add(dark);
  const glimmer=new T.PointLight(0x83bad7,4.2,5);
  glimmer.position.set(x+1.35,-.07,z+5.30);scene.add(glimmer);
  const lamp=new T.PointLight(0xf7b36e,5.2,3.7);
  lamp.position.set(x-.97,1.26,z+1.69);scene.add(lamp);
}

export function campWard(layout,set){
  const z=layout.safeLine;
  const {part}=set;
  for(let i=0;i<26;i++){
    const x=-23.3+i*.89,phase=i*1.91;
    part(i%3?'slab':'glacial',0xded6b9,x,.009,z+.12*Math.sin(phase),
      .57,.082,.27,.06,Math.sin(phase)*.29,.03);
    if(i%5===0 && Math.abs(x+14)>1.7){
      part('stone',0xc7c9af,x,.19,z,.25,.46,.25);
      part('cap',0x9a9e76,x,.47,z,.29,.16,.29);
    }
  }
}

// The shallow brook crosses the path in the second field. Its banks and
// stepping stones are ankle-high, matching the walkable simulation surface.
export function kingfisherBrook(scene,set,sky){
  const curve=new T.CatmullRomCurve3([[3.8,-23.7],[4.32,-18.2],[6.1,-15.39],[7.47,-11.4],
    [9.36,-8.79],[14.08,-7.62],[18.66,-8.28],[24.3,-6.06]].map(([x,z])=>new T.Vector3(x,.019,z)));
  const pts=curve.getPoints(90),pos=[],uv=[],index=[];
  for(let i=0;i<pts.length;i++){
    const p=pts[i],tan=curve.getTangent(i/(pts.length-1)),r=.63+.16*Math.sin(i*.13)+.053*Math.cos(i*.71);
    for(const s of [-1,1]){
      pos.push(p.x+tan.z*r*s,p.y,p.z-tan.x*r*s);uv.push(s,i/(pts.length-1));
    }
    if(i)index.push(i*2-2,i*2,i*2-1,i*2-1,i*2,i*2+1);
    if(i%4===0){
      const s=i%8?1:-1;
      set.part(i%3?'slab':'glacial',0xb3b9a8,p.x+tan.z*r*s,.036,p.z-tan.x*r*s,.51,.19,.29,-.03,i*.67,.08);
    }
  }
  for(const [x,z,w] of [[6.55,-11.18,.73],[7.23,-10.98,.69],[7.91,-10.85,.69],[8.55,-10.67,.55]])
    set.part('glacial',0xd4ccb1,x,.038,z,w,.17,.67,.08,x*.47,.05);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(index);
  const time={value:0};
  const mat=new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,
    uniforms:{sky:{value:sky},clock:time},
    vertexShader:`varying vec3 world;varying vec2 ribbon;
      void main(){world=position;ribbon=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform sampler2D sky;uniform float clock;varying vec3 world;varying vec2 ribbon;
      void main(){
        vec2 p=world.xz;
        vec2 wave=vec2(cos(4.*p.x+6.*p.y+1.6*clock),sin(7.*p.y-3.*p.x-1.98*clock));
        vec3 n=normalize(vec3(.052*wave.x,1.,.048*wave.y));
        vec3 eye=normalize(cameraPosition-world),ray=reflect(-eye,n);
        vec2 uv=vec2(atan(ray.x,-ray.z)/6.28318531+.25,asin(clamp(ray.y,-1.,1.))*.98+.407);
        float fresnel=.20+.59*pow(1.-max(.02,dot(eye,n)),3.);
        float depth=1.-ribbon.x*ribbon.x;
        vec3 c=mix(mix(vec3(.21,.22,.11),vec3(.034,.145,.12),depth),texture2D(sky,uv).rgb,fresnel);
        c+=.42*pow(max(0.,dot(n,normalize(eye+normalize(vec3(-.56,.86,-.32))))),96.);
        gl_FragColor=vec4(c,.78*smoothstep(.0,.21,depth));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const surface=new T.Mesh(geo,mat);surface.name='Kingfisher Brook';scene.add(surface);
  return t=>{time.value=t;};
}
