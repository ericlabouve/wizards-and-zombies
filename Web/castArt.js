import * as T from 'three';

const TAU = Math.PI * 2;
const schools = [
  {name:'Starcaller', color:0x64cafa, edge:0xc9f5ff},
  {name:'Cinder Sage', color:0xff6328, edge:0xffcf75},
  {name:'Thornkeeper', color:0x62df97, edge:0xd7ef94},
  {name:'Veilbinder', color:0x9670fd, edge:0xf0b4ee}
];

// One monochrome atlas holds the four engraved seals. Each is drawn at the
// same physical scale, so its thin marks retain their weight at either camera distance.
function makeSeals() {
  const atlas = document.createElement('canvas');
  atlas.width = atlas.height = 1024;
  const ctx = atlas.getContext('2d');

  function stroke(path, width = 0.014, opacity = 1) {
    ctx.beginPath();
    path();
    ctx.lineWidth = width;
    ctx.strokeStyle = 'rgba(255,255,255,' + opacity + ')';
    ctx.stroke();
  }
  function arc(radius, start = 0, end = TAU, width, opacity) {
    stroke(() => ctx.arc(0,0,radius,start,end),width,opacity);
  }
  function line(points, width, opacity) {
    stroke(() => {
      ctx.moveTo(...points[0]);
      for (let i=1;i<points.length;i++) ctx.lineTo(...points[i]);
    },width,opacity);
  }
  function dot(x,y,radius) {
    ctx.beginPath();
    ctx.arc(x,y,radius,0,TAU);
    ctx.fillStyle='#fff';
    ctx.fill();
  }
  function around(count, draw) {
    for(let i=0;i<count;i++) {
      ctx.save();
      ctx.rotate(TAU*i/count);
      draw(i);
      ctx.restore();
    }
  }

  for(let school=0;school<4;school++){
    ctx.save();
    ctx.translate(256+(school%2)*512,256+Math.floor(school/2)*512);
    ctx.scale(242,242);
    ctx.lineJoin=ctx.lineCap='round';
    if(school===0){
      // An astrolabe, with sighting notches and a real constellation-like route.
      arc(.89,0,TAU,.019);
      arc(.82,0,TAU,.008,.78);
      around(48,i=>line([[0,-.88],[0,i%4===0?-.76:-.847]],i%4===0?.015:.009));
      around(4,()=>{
        line([[-.078,-.64],[0,-.786],[.078,-.64],[0,-.70],[-.078,-.64]],.017);
        dot(0,-.56,.022);
      });
      ctx.save();
      ctx.rotate(-.54);
      ctx.scale(1,.43);
      arc(.69,0,TAU,.02);
      ctx.restore();
      const stars=[[-.53,.24],[-.28,-.10],[-.12,.05],[.20,-.30],[.46,-.15],[.58,-.39]];
      line(stars,.013);
      stars.forEach(([x,y],i)=>dot(x,y,i%2?.029:.021));
    }else if(school===1){
      // The cinder mark is hammered into three angular dies separated by sparks.
      around(3,()=>{
        arc(.88,.12,1.92,.027);
        arc(.79,.18,1.52,.012);
        line([[0,-.94],[.11,-.77],[-.07,-.62],[.06,-.46]],.024);
        line([[-.55,.32],[0,-.65],[.55,.32]],.025);
        for(let i=0;i<4;i++)line([[.49+i*.08,.36],[.51+i*.08,.29]],.018);
      });
      line([[-.16,.2],[0,-.18],[.04,-.05],[.18,-.12],[.09,.22],[-.16,.2]],.032);
    }else if(school===2){
      // A living spiral. Small paired leaves grow from a continuous curved stem.
      around(5,()=>{
        stroke(()=>{
          ctx.moveTo(0,-.15);
          ctx.bezierCurveTo(-.03,-.75,.45,-.82,.72,-.47);
          ctx.bezierCurveTo(.35,-.63,.25,-.39,.31,-.29);
        },.023);
        for(let i=0;i<4;i++) {
          ctx.save();
          ctx.translate(.014+i*.112,-.46-i*.065);
          ctx.rotate(-.46+i*.30);
          stroke(()=>{
            ctx.moveTo(0,0);
            ctx.quadraticCurveTo(-.11,-.045,-.088,-.17);
            ctx.quadraticCurveTo(.008,-.088,0,0);
          },.012);
          ctx.restore();
        }
        arc(.86,.12,.88,.013,.77);
      });
      dot(0,0,.035);
    }else{
      // Offset crescents and descending threads evoke a ferryman's veil.
      around(3,()=>{
        stroke(()=>{
          ctx.moveTo(-.08,-.85);
          ctx.bezierCurveTo(.54,-.84,.80,-.41,.70,-.01);
          ctx.bezierCurveTo(.65,-.46,.31,-.66,-.08,-.85);
        },.020);
        arc(.9,.15,1.12,.01,.74);
        line([[0,-.70],[.025,-.57],[0,-.5],[-.025,-.57],[0,-.70]],.012);
      });
      stroke(()=>{
        ctx.moveTo(.12,-.55);
        ctx.bezierCurveTo(-.52,-.48,-.54,.43,.08,.53);
        ctx.bezierCurveTo(-.24,.36,-.22,-.19,.12,-.55);
      },.031);
      for(let i=0;i<5;i++)dot(.20+Math.sin(i*.85)*.11,-.36+i*.15,.020-i*.002);
    }
    ctx.restore();
  }
  const texture = new T.CanvasTexture(atlas);
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  return texture;
}

const common = `
  uniform vec3 tip, palm, aim, across, rise, tint, ice;
  uniform float charge, recovery, released, clock, school, span, small, support, impulse;
  uniform float travel,beats;
  vec2 packets(float along,float strand){
    vec2 light=vec2(0.);
    for(int i=0;i<3;i++){
      float n=float(i);
      float age=travel-n-along-strand*.029;
      float front=exp(-age*age*150.);
      float wake=smoothstep(-.035,.025,age)*exp(-max(0.,age)*6.);
      light+=vec2(front,wake)*step(n+.5,beats);
    }
    return min(light,vec2(1.))*(1.-smoothstep(.03,.66,recovery));
  }
  const float tau=6.2831853;
  float hash(float x) {return fract(sin(x*93.17+44.53)*2381.991);}
  vec3 basis(float angle) { return across*cos(angle)+rise*sin(angle); }
  vec3 flux(float along, float strand) {
    float arc=sin(along*3.141593);
    float spin=clock*(school==1.?6.1:3.7)+strand*tau/3.+along*(3.3+school*.53);
    float ripple=sin(along*12.-clock*5.+strand)*.015;
    vec3 middle=mix(palm,tip,along);
    middle+=arc*span*(aim*(.12+.055*support)-rise*.065);
    float braid=.069+ripple+.035*support;
    if(school==0.)spin=floor(spin*1.3)*.38+spin*.5;    // astrolabe arcs
    if(school==2.)braid+=sin(along*8.-clock*1.8)*.036; // opening tendrils
    if(school==3.)spin+=along*3.-clock*1.4;            // tightly wound veil
    middle+=basis(spin)*arc*span*braid;
    if(school==1.)middle+=rise*sin(along*16.+strand*4.+clock*4.)*.025*span*arc;
    return middle;
  }
  vec3 anchor(float which) {
    return which<.5 ? tip+aim*span*(.055+.22*recovery*(1.-support)) : palm;
  }
`;

const transform = `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;

function shader(uniforms, vertexShader, fragmentShader) {
  return new T.ShaderMaterial({
    uniforms, vertexShader:`${common}\n${vertexShader}`, fragmentShader:`${common}\n${fragmentShader}`,
    side:T.DoubleSide, forceSinglePass:true, transparent:true, blending:T.AdditiveBlending,
    depthTest:true, depthWrite:false
  });
}

// Each quad has a layer index and keeps its own facing or tilt within one draw.
function quads(count) {
  const position=[],uv=[],layer=[],index=[];
  for(let i=0;i<count;i++) {
    const start=position.length/3;
    position.push(-1,-1,0, 1,-1,0, 1,1,0, -1,1,0);
    uv.push(0,0,1,0,1,1,0,1); layer.push(i,i,i,i);
    index.push(start,start+1,start+2,start,start+2,start+3);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(position,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setAttribute('layer',new T.Float32BufferAttribute(layer,1));
  geo.setIndex(index);
  return geo;
}

function sealMaterial(uniforms) {
  return shader(uniforms,`
    attribute float layer;
    varying vec2 coord;
    varying float plate;
    void main(){
      plate=layer;
      float offhand=step(1.5,layer);
      float witness=step(.5,layer)*(1.-offhand);
      vec3 axis=aim;
      if(offhand>.5)axis=normalize(aim+rise*.28-across*.24);
      vec3 right=normalize(cross(axis,rise)), up=normalize(cross(right,axis));
      float angle=clock*(offhand>.5?-.31:.47)+charge*.74+impulse*.34;
      float c=cos(angle),s=sin(angle);
      vec2 q=mat2(c,-s,s,c)*position.xy;
      float size=mix(.34,.26,small)*span*(.65+.35*charge);
      size*=1.+.44*support;
      vec3 center=anchor(offhand);
      if(witness>.5){
        center+=axis*(.075+.13*recovery)*span;
        q=mat2(.93,-.37,.37,.93)*q;
        size*=.71+.18*recovery;
      }
      if(offhand>.5)size*=.72;
      size*=1.+released*recovery*.70;
      vec3 world=center+(right*q.x+up*q.y+axis*(q.x*.12*witness))*size;
      gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      coord=uv;
    }`,`
    uniform sampler2D atlas;
    varying vec2 coord;
    varying float plate;
    void main(){
      vec2 p=coord*2.-1.;
      float r=length(p);
      float angle=fract(atan(p.y,p.x)/tau+.5);
      vec2 tile=vec2(mod(school,2.),1.-floor(school*.5));
      float ink=texture2D(atlas,(tile+coord)*.5).a;
      if(plate>.5 && plate<1.5)ink*=smoothstep(.59,.79,r);
      float trace=smoothstep(-.08,.035,charge*1.12-angle);
      float fade=mix(.34+.66*trace,1.,released)*(1.-recovery);
      float glow=ink*fade*(plate>.5&&plate<1.5?.49:.89);
      gl_FragColor=vec4(mix(tint,ice,ink*.56)*1.96,glow);
      ${transform}
    }`);
}

function ribbonGeometry() {
  const geo=new T.BufferGeometry(), positions=[], indices=[];
  const divisions=36;
  for(let strip=0;strip<3;strip++){
    const off=positions.length/3;
    for(let i=0;i<=divisions;i++){
      const t=i/divisions;
      positions.push(t,-1,strip,t,1,strip);
      if(i<divisions){
        const a=off+i*2;
        indices.push(a,a+2,a+1,a+1,a+2,a+3);
      }
    }
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setIndex(indices);
  return geo;
}

function ribbonMaterial(uniforms) {
  return shader(uniforms,`
    varying float along,edge;varying vec2 wave;
    void main(){
      along=position.x;edge=position.y;float lane=position.z;
      vec3 middle=flux(along,lane);
      vec3 tangent=flux(min(1.,along+.015),lane)-flux(max(0.,along-.015),lane);
      tangent/=max(.00001,length(tangent));
      vec3 normal=cross(tangent,normalize(cameraPosition-middle));
      normal/=max(.001,length(normal));
      wave=packets(along,lane);
      float width=span*(.0028+.011*wave.x+.004*wave.y)*(lane>.5?.67:1.);
      middle+=normal*edge*width;
      gl_Position=projectionMatrix*viewMatrix*vec4(middle,1.);
    }`,`
    varying float along,edge;varying vec2 wave;
    void main(){
      float crossSection=max(0.,1.-edge*edge);
      float thread=pow(crossSection,2.);
      float core=pow(crossSection,8.)*wave.x;
      float endFade=smoothstep(0.,.032,along)*(1.-smoothstep(.96,1.,along));
      float energy=(.065*charge*(1.-recovery)+.42*wave.y+.54*wave.x)*thread*endFade;
      vec3 pigment=mix(tint,ice,.18+.52*core);
      gl_FragColor=vec4(pigment*(1.55+1.55*core),energy);
      ${transform}
    }`);
}

function coreMaterial(uniforms) {
  return shader(uniforms,`
    attribute float layer;
    varying vec2 disc;
    varying float side,front;
    void main(){
      disc=position.xy;side=layer;front=packets(side>.5?0.:1.,0.).x;
      vec4 view=viewMatrix*vec4(anchor(layer),1.);
      float size=span*mix(.145,.112,small)*(.74+.29*charge+impulse*.85);
      if(layer>.5)size*=.82;
      view.xy+=position.xy*size;
      gl_Position=projectionMatrix*view;
    }`,`
    varying vec2 disc;
    varying float side,front;
    void main(){
      float r=length(disc);
      if(r>1.)discard;
      float a=atan(disc.y,disc.x);
      float flare=sin(a*(3.+school)+clock*(side>.5?-2.3:3.7)+r*8.);
      float shell=exp(-22.*abs(r-(.34+.049*flare)));
      float veil=exp(-6.*r)*.40;
      float heart=exp(-9.*r)*(1.8+impulse);
      if(school==0.)heart+=.18*exp(-abs(disc.x)*44.-abs(disc.y)*3.)+.18*exp(-abs(disc.y)*46.-abs(disc.x)*3.);
      if(school==3.)heart*=.48;
      float focusEnergy=side>.5?(.22+front*.36):(.15+.41*front+.40*impulse);
      float energy=(veil*.68+heart+shell*.26)*focusEnergy*(1.-recovery);
      float whiteHot=clamp(heart*.38+impulse*.24,0.,.77);
      gl_FragColor=vec4(mix(tint,ice,whiteHot)*(1.47+.90*front),min(.90,energy));
      ${transform}
    }`);
}

function dustGeometry() {
  const coordinates=[];
  for(let i=0;i<96;i++)coordinates.push((i+.5)/96,(i*31%97)/97,i);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(coordinates,3));
  return geo;
}

function dustMaterial(uniforms) {
  return shader(uniforms,`
    uniform float rasterHeight;
    varying float glint, hot;
    void main(){
      float seed=position.x, k=position.z;
      float p=fract(seed+clock*(.49+.39*position.y));
      float angle=tau*(p+.79*seed)+clock*.64+k;
      vec3 at;
      if(k<32.) {
        at=flux(p,mod(k,3.));
        at+=basis(angle)*span*.015;
      }else{
        float hand=step(69.,k);
        vec3 center=anchor(hand);
        float distance=(1.-p)*(.16+.32*position.y);
        at=center+basis(angle*mix(1.8,.78,step(2.5,school)))*span*distance;
        at+=aim*span*(.09*sin(angle)+distance*.18);
        if(school==1.)at.y+=span*(p-.5)*.16;
        if(released>.5){
          float outward=recovery*(.24+.27*position.y);
          at=center+(basis(angle)*outward+aim*(outward+.14*recovery))*span;
        }
      }
      vec4 eye=viewMatrix*vec4(at,1.);
      gl_Position=projectionMatrix*eye;
      float diameter=span*(.008+.016*position.y)*(.52+charge*.48);
      gl_PointSize=clamp(diameter*projectionMatrix[1][1]*rasterHeight/max(.01,-2.*eye.z),1.,12.);
      hot=hash(k+9.);
      glint=sin(p*3.14159)*(.26+.74*hot)*(.35+.65*charge)*(1.-recovery);
    }`,`
    varying float glint,hot;
    void main(){
      vec2 p=gl_PointCoord*2.-1.;
      float r=dot(p,p);
      if(r>1.)discard;
      float shape=(1.-r)*(1.-r);
      gl_FragColor=vec4(mix(tint,ice,hot*.9)*2.7,shape*glint);
      ${transform}
    }`);
}

// The charge cycle is normalized to the actual simulation cast duration.
const pulses={sentry:2,chain:2,curse:2,drain:2,haste:2,ward:2,heal:2,storm:3,vortex:3,meteor:3,sanctuary:3};
const categories = {
  ward:1,heal:1,haste:1,sanctuary:1,freeze:.64,vortex:.64,repel:.5,meteor:.44,storm:.44
};

export function createCastArt(scene) {
  const uniforms = {
    tip:{value:new T.Vector3()},palm:{value:new T.Vector3()},aim:{value:new T.Vector3()},
    across:{value:new T.Vector3()},rise:{value:new T.Vector3()},
    tint:{value:new T.Color()},ice:{value:new T.Color()},atlas:{value:makeSeals()},
    travel:{value:0},beats:{value:1},clock:{value:0},charge:{value:0},recovery:{value:0},released:{value:0},
    school:{value:0},span:{value:1},small:{value:0},support:{value:0},impulse:{value:0},rasterHeight:{value:720}
  };
  const root=new T.Group();
  root.name='Player casting effects';
  root.visible=false;
  const plates=new T.Mesh(quads(3),sealMaterial(uniforms));
  const filaments=new T.Mesh(ribbonGeometry(),ribbonMaterial(uniforms));
  const cores=new T.Mesh(quads(2),coreMaterial(uniforms));
  const dust=new T.Points(dustGeometry(),dustMaterial(uniforms));
  root.add(plates,filaments,cores,dust);
  for(const piece of root.children){
    piece.frustumCulled=false;
    piece.renderOrder=4;
  }
  const viewport=new T.Vector4();
  dust.onBeforeRender=renderer=>{
    renderer.getCurrentViewport(viewport);
    uniforms.rasterHeight.value=viewport.w;
  };
  scene.add(root);

  function update({time,stage,phase,kind,hero,slot=0,origin,focus,target,firstPerson}) {
    root.visible=Boolean((stage===1||stage===2) && origin && focus && target);
    if(!root.visible)return;
    const school=typeof hero==='number'?hero:schools.findIndex(s=>s.name===hero?.title);
    const id=Math.max(0,Math.min(3,school|0));
    const progress=T.MathUtils.clamp(phase||0,0,1);
    const releasing=stage===2;
    const u=uniforms;
    u.clock.value=time;
    u.school.value=id;
    u.small.value=firstPerson?1:0;
    u.charge.value=releasing?1:.16+.84*T.MathUtils.smoothstep(progress,0,.9);
    u.recovery.value=releasing?progress:0;
    u.released.value=releasing?1:0;
    u.impulse.value=releasing?Math.exp(-progress*8):0;
    const effect=typeof kind==='string'?kind:kind?.kind;
    u.support.value=categories[effect]||0;
    u.beats.value=(pulses[effect]||1)+(slot>=7?1:0);
    // Draw heat inward before Magma Bloom erupts, then flash white.
    if(id===1&&slot===6){
      u.beats.value=3;
      u.charge.value=releasing?1:.12+.88*progress*progress;
    }
    u.travel.value=releasing?u.beats.value+.03+progress*.54:
      u.beats.value*progress*(.82+.18*progress);
    u.tint.value.setHex(schools[id].color);
    u.ice.value.setHex(schools[id].edge);
    u.tip.value.copy(origin);
    u.palm.value.copy(focus);
    u.aim.value.subVectors(target,origin);
    if(u.aim.value.lengthSq()<1e-6)u.aim.value.set(0,0,-1);
    u.aim.value.normalize();
    u.across.value.set(0,1,0);
    if(Math.abs(u.aim.value.y)>.96)u.across.value.set(0,0,1);
    u.across.value.cross(u.aim.value).normalize();
    u.rise.value.crossVectors(u.aim.value,u.across.value).normalize();
    u.span.value=(slot>=7?1.11:1)*T.MathUtils.clamp(origin.distanceTo(focus),firstPerson?.28:.48,firstPerson?.81:1.25);
    if(releasing && progress>=.998)root.visible=false;
  }

  function dispose() {
    scene.remove(root);
    for(const piece of root.children){
      piece.geometry.dispose();
      piece.material.dispose();
    }
    uniforms.atlas.value.dispose();
    root.clear();
  }
  return {update,dispose};
}
