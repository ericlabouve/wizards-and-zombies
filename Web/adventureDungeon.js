import * as THREE from 'three';
import {buildArena} from './arenas.js';
import layout from './adventureLayout.json';

const halfTurn=Math.PI, quarter=Math.PI/2;
const bayCentres=[0,-15.75,-15.75,0,15.75,15.75];
const bayDepths=[12,12,-12,-12,-12,12];
const lanternColors=[0xc4cbb5,0xe6aa69,0x86bba8,0xc7a279,0x87c7cf,0xb595c9];

// A single translucent batch covers the little hollows beneath leaking vaults.
// Each surface uses its nearest torch as a virtual reflection source.
function buildSeepage(scene){
  const patches=[
    [-3.9,3.4,2.5,1.65,-5.9,1.15], [3.6,6.3,1.8,3.1,5.9,1.15],
    [-18.3,18.9,3.0,1.9,-22.4,22.5], [-14.4,-18.1,3.1,1.75,-22.4,-22.5],
    [1.4,-15.2,2.7,1.9,5.9,-22.5], [19.5,-9.8,1.8,2.5,22.4,-22.5],
    [19.1,18.6,2.4,2.7,22.4,22.5], [12.0,10.6,2.5,1.6,9.1,22.5]
  ];
  const positions=[],uvs=[],params=[],sources=[],index=[];
  for(const [i,[x,z,rx,rz,lx,lz]] of patches.entries()){
    for(const drop of [0,1]){
      const first=positions.length/3;
      for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
        positions.push(drop?x:x+u*rx,.032,drop?z:z+v*rz);
        uvs.push(u,v);params.push(rx,rz,i*.331,drop);sources.push(lx,lz);
      }
      index.push(first,first+2,first+1,first,first+3,first+2);
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setIndex(index);
  for(const [name,array,size] of [['position',positions,3],['uv',uvs,2],['bed',params,4],['lamp',sources,2]])
    geo.setAttribute(name,new THREE.Float32BufferAttribute(array,size));
  // Shader-positioned droplets fall from the arched ceiling.
  geo.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,3.5,0),35);
  const time={value:0};
  const landings=Array.from({length:patches.length*2},()=>new THREE.Vector4(0,0,-10,0));
  const next=new Uint8Array(patches.length);
  const mat=new THREE.ShaderMaterial({
    uniforms:{time,landings:{value:landings}},transparent:true,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true,
    vertexShader:`
      uniform float time;
      uniform vec4 landings[16];
      attribute vec4 bed;attribute vec2 lamp;
      varying vec4 landingA,landingB;
      varying vec2 coord,scale,lightXZ;varying vec3 world;varying float phase,drop;
      void main(){
        int pocket=int(floor(bed.z/.331+.5))*2;
        landingA=landings[pocket];landingB=landings[pocket+1];
        coord=uv;scale=bed.xy;lightXZ=lamp;drop=bed.w;phase=fract(time*.43+bed.z);
        world=position;
        if(drop>.5){
          float fall=clamp(phase/.46,0.,1.);
          world.y+=6.9*(1.-fall*fall);
          vec2 right=vec2(viewMatrix[0][0],viewMatrix[2][0]);
          world.xz+=right*uv.x*.013;
          world.y+=uv.y*mix(.025,.13,fall);
        }
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:`
      uniform float time;
      varying vec4 landingA,landingB;
      vec3 wake(vec2 p,vec4 foot){
        float elapsed=time-foot.z;
        if(elapsed<0. || elapsed>1.12)return vec3(0.);
        vec2 offset=p-foot.xy;
        float distance=length(offset),front=elapsed*1.85-distance;
        float packet=smoothstep(-.06,.055,front)*(1.-smoothstep(.09,.46,front))*(1.-elapsed/1.12);
        float wave=sin(front*35.)*packet*foot.w;
        return vec3(offset/max(.07,distance)*wave,wave);
      }
      varying vec2 coord,scale,lightXZ;varying vec3 world;varying float phase,drop;
      void main(){
        if(drop>.5){
          if(phase>=.46)discard;
          float alpha=max(0.,1.-dot(coord,coord));
          gl_FragColor=vec4(.48,.63,.68,.38*alpha);
        }else{
          vec2 w=world.xz;
          float shore=length(coord)+.09*sin(w.x*3.7+sin(w.y*2.1))+.055*sin(w.y*6.3+w.x);
          float mask=1.-smoothstep(.78,1.,shore);
          if(mask<.015)discard;
          vec2 local=coord*scale;
          float radius=length(local),age=fract(phase+.54);
          float front=age*2.35-radius;
          float packet=smoothstep(-.09,.04,front)*(1.-smoothstep(.04,.54,front))*(1.-age);
          float ripple=cos(front*29.)*packet;
          vec2 slope=local/max(.01,radius)*ripple*.15+
              .018*vec2(sin(w.y*11.+w.x*2.+time),cos(w.x*8.-time*.7));
          vec3 shoe=wake(w,landingA)+wake(w,landingB);
          slope+=shoe.xy*.27;ripple+=shoe.z*.52;
          vec3 n=normalize(vec3(-slope.x,1.,-slope.y));
          vec3 eye=normalize(cameraPosition-world);
          vec3 light=normalize(vec3(lightXZ.x-world.x,2.6,lightXZ.y-world.z));
          float shine=pow(max(0.,dot(n,normalize(eye+light))),68.);
          float fresnel=pow(1.-max(0.,dot(n,eye)),3.);
          vec3 colour=mix(vec3(.041,.066,.061),vec3(.19,.255,.27),fresnel);
          colour+=vec3(.91,.54,.27)*shine+vec3(.19,.25,.26)*max(0.,ripple);
          gl_FragColor=vec4(colour,mask*(.36+.29*fresnel+.24*shine));
        }
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const water=new THREE.Mesh(geo,mat);
  water.name='Vault seepage';water.renderOrder=-1;scene.add(water);
  function disturb(x,z,clock,size){
    for(let i=0;i<patches.length;i++){
      const p=patches[i],dx=(x-p[0])/p[2],dz=(z-p[1])/p[3];
      if(dx*dx+dz*dz>.84)continue;
      landings[i*2+next[i]].set(x,z,clock,Math.min(1.35,.7+size*2));
      next[i]^=1;return true;
    }
    return false;
  }
  return {time,disturb};
}

export function buildAdventureDungeon(scene){
  const lamps=[],camera=scene.getObjectByProperty('isCamera',true);
  let nearestRoom=-1,lights;
  function dress({local,part,beam,glow,flame,brazier,theme,practicals}){
    lights=practicals;
    scene.fog.color.setHex(0x34424a);
    scene.fog.density=.029;
    const {stone,dark,trim,metal,shadow}=theme;
    const damp=0x647d79, mortar=0x6f7378, basalt=0x696573, bone=0xc7c3ad;
    const gold=0xac8d58, copper=0x8b6a51, patina=0x608b85, parchment=0xc8b996;
    const box=(color,x,y,z,w,h,d,rz=0)=>part('box',color,x,y,z,w,h,d,0,0,rz);
    const lit=(form,color,x,y,z,w,h,d,rx=0,ry=0,rz=0)=>part(form,color,x,y,z,w,h,d,rx,ry,rz,true);

    // Solid masonry follows the very same extents as the navigation walls.
    function masonry(width,height,depth){
      box(mortar,0,height/2,0,width,height,depth);
      box(damp,0,.25,0,width,.49,depth+.13);
      box(trim,0,.6,0,width,.12,depth+.18);
      box(damp,0,1.78,0,width,.085,depth+.035);
      box(trim,0,4.87,0,width,.17,depth+.16);
      const bays=Math.ceil(width/4);
      for(let i=0;i<bays;i++){
        const x=(i+.5)*width/bays-width/2;
        box(stone,x,2.42,0,.39,4.85,depth+.19);
        box(trim,x,4.67,0,.64,.28,depth+.36);
      }
    }
    for(const b of layout.blocks.filter(b=>b.barrier)){
      local(b.x,b.z,b.w<b.d?quarter:0,()=>masonry(Math.max(b.w,b.d),b.h,Math.min(b.w,b.d)));
    }
    for(let i=0;i<4;i++)local(0,0,i*quarter,()=>local(0,-24.15,0,()=>masonry(49.2,7.8,1.35)));
    // Headers fill the masonry above the five passable pointed doorways.
    for(const gate of layout.gates)local(gate.x,gate.z,gate.vertical?quarter:0,()=>{
      box(mortar,0,6.37,0,4.9,2.13,.88);
      box(trim,0,5.3,0,4.92,.16,1.06);
    });

    // A barrel shell and five transverse ribs per hall leave the floor entirely open.
    function vault(width,depth){
      const radius=width*.5, segments=8;
      for(let i=0;i<segments;i++){
        const a=i*Math.PI/segments,b=(i+1)*Math.PI/segments;
        const x0=radius*Math.cos(a),x1=radius*Math.cos(b);
        const y0=5.25+2.85*Math.sin(a),y1=5.25+2.85*Math.sin(b);
        const theta=Math.atan2(y1-y0,x1-x0);
        box(i%3?0x797d80:0x848b8d,(x0+x1)*.5,(y0+y1)*.5,0,Math.hypot(x1-x0,y1-y0)+.065,.31,depth,theta);
        for(let j=0;j<5;j++){
          const z=(j-2)*depth/4.75;
          beam('box',trim,[x0,y0-.22,z],[x1,y1-.22,z],.26);
        }
      }
      for(const s of [-1,1])box(trim,s*(radius-.15),5.12,0,.49,.22,depth);
    }
    function torch(x,z,yaw,accent){
      local(x,z,yaw,()=>{
        box(metal,0,2.2,0,.24,.75,.14);
        beam('pipe',metal,[0,2.09,.02],[0,2.32,.29],.09);
        part('taper',gold,0,2.43,.31,.38,.29,.38,halfTurn);
        flame(0,2.53,.31,.33,.72);
        for(const side of [-1,1])beam('pipe',metal,[side*.15,2.48,.31],[side*.10,3.06,.31],.035);
        glow(0,2.59,.31,1.41,accent);
      });
    }
    for(let room=0;room<6;room++){
      const cx=bayCentres[room],cz=bayDepths[room],width=room===0||room===3?15:16.5;
      local(cx,cz,0,()=>{
        vault(width,24);
        // Lamps sit along the outer end, clear of every doorway and spell lane.
        const end=room===0?-11.29:cz>0?10.99:-10.99,yaw=room===0?0:cz>0?halfTurn:0;
        for(const side of [-1,1])torch(side*(width*.5-1.58),end,yaw,lanternColors[room]);
      });
      lamps.push([-1,1].map(side=>[cx+side*(width*.5-1.58),2.7,cz+(room===0?-10.85:cz>0?10.55:-10.55)]));
    }

    // A blind memorial arch fills the initial camera sightline. Four extinguished
    // lanterns flank the surviving fifth flame, the thread leading into the crypt.
    local(0,.52,0,()=>{
      box(shadow,0,2.7,0,6.15,4.5,.075);
      for(const side of [-1,1]){
        box(trim,side*3.16,2.04,.08,.37,3.9,.25);
        box(trim,side*3.16,.42,.14,.66,.62,.39);
        const contour=[[3.16,3.88],[2.62,4.79],[1.52,5.42],[0,5.92]];
        for(let i=1;i<contour.length;i++){
          const [xa,ya]=contour[i-1],[xb,yb]=contour[i];
          beam('box',trim,[side*xa,ya,.09],[side*xb,yb,.09],.30);
          beam('box',gold,[side*xa,ya-.20,.20],[side*xb,yb-.20,.20],.048);
        }
      }
      for(const [r,depth,col] of [[2.45,.16,gold],[2.15,.18,patina],[1.74,.18,gold]])
        part('hoop',col,0,3.55,depth,r,r,.65);
      for(let i=0;i<12;i++){
        const a=i*halfTurn/6;
        part('shard',gold,Math.sin(a)*1.37,3.55+Math.cos(a)*1.37,.18,.11,i%3?.27:.51,.10,0,0,-a);
      }
      for(let i=-2;i<=2;i++){
        const x=i*.90,y=1.53+.18*Math.abs(i);
        beam('pipe',metal,[x,y+.58,.23],[x,2.4,.22],.035);
        part('taper',metal,x,y,.26,.37,.28,.38,halfTurn);
        part('hoop',gold,x,y+.23,.26,.38,.47,.34);
        if(i===0){flame(0,y+.08,.28,.25,.45);glow(0,y+.25,.28,1.45,0x9bbbaa);}
      }
    });

    // Dress each cover block without enlarging its physical footprint.
    function column(w,h,d){
      box(dark,0,.15,0,w,.3,d);
      part('prism',trim,0,.40,0,w*.91,.22,d*.91);
      part('prism',stone,0,h*.52,0,w*.65,h-.68,d*.65);
      for(let i=0;i<6;i++)local(0,0,i*halfTurn/3,()=>part('prism',trim,0,h*.5,.3*w,.15,h-.71,.15));
      for(const y of [.61,h-.48,h-.16])part('prism',trim,0,y,0,w*.95,.23,d*.95);
    }
    function tomb(w,h,d){
      box(shadow,0,.16,0,w,.30,d);
      box(stone,0,.57,0,w*.9,.77,d*.93);
      box(trim,0,h-.17,0,w,.24,d);
      part('rock',trim,0,h+.10,-d*.21,w*.3,.30,.44);
      part('taper',trim,0,h+.085,d*.052,w*.48,.17,d*.56);
      for(const s of [-1,1])box(gold,0,.67,s*(d*.46),w*.53,.20,.05);
    }
    function boneRack(w,h,d){
      box(dark,0,.15,0,w,.28,d);
      for(const s of [-1,1])box(stone,s*(w/2-.12),h/2,0,.25,h,d);
      for(let row=0;row<3;row++){
        const y=.35+row*.81;box(trim,0,y,0,w,.14,d);
        for(const face of [-1,1])for(let i=0;i<6;i++){
          const x=(i-2.5)*w*.134,z=face*(d*.5-.19);
          part('rock',bone,x,y+.26,z,.26,.31,.27,0,i*.49,0);
          for(const s of [-1,1])part('rock',shadow,x+s*.056,y+.29,z+face*.104,.07,.075,.06);
          box(bone,x,y+.11,z+.02,.14,.11,.15);
        }
      }
      box(trim,0,h-.1,0,w,.19,d);
    }
    function desk(w,h,d){
      for(const s of [-1,1])box(copper,s*w*.35,h*.45,0,.14,h*.90,d*.79);
      box(copper,0,h-.05,0,w,.15,d);
      for(let i=0;i<5;i++){
        const x=(i-2.1)*w*.15;
        box(i%2?0x584135:0x694b47,x,h+.10,i%2?.25:-.18,.35,.15,.46);
        box(parchment,x,h+.18,i%2?.25:-.18,.31,.025,.43);
      }
    }
    function engine(){
      part('prism',dark,0,.24,0,2.78,.48,2.78);
      part('prism',trim,0,.55,0,2.4,.16,2.4);
      part('taper',metal,0,1.35,0,1.32,1.45,1.32);
      for(const [r,rx,rz] of [[2.65,.13,-.22],[2.15,.72,.58],[1.77,-.57,-.48]]){
        part('hoop',gold,0,3.01,0,r,r,r,rx,.18,rz);
      }
      lit('shard',0x85c8bd,0,3.01,0,.66,1.07,.66);
      beam('pipe',metal,[0,1.75,0],[0,3,0],.085);glow(0,3.02,0,2.2,0x75c8b7);
    }
    for(const {x,z,w,h,d,fixture} of layout.blocks)if(fixture)local(x,z,0,()=>{
      if(fixture==='column')column(w,h,d);
      if(fixture==='tomb')tomb(w,h,d);
      if(fixture==='bones')boneRack(w,h,d);
      if(fixture==='desk')desk(w,h,d);
      if(fixture==='engine')engine();
    });

    // Occupied wall recesses tell each hall apart from the preceding one.
    function ossuaryWall(){
      for(let bay=0;bay<5;bay++){
        const x=(bay-2)*2.8;
        for(let row=0;row<2;row++){
          const y=1.24+row*1.6;
          box(shadow,x,y,0,2.38,1.16,.07);
          box(trim,x,y-.61,.03,2.56,.14,.20);
          for(let i=0;i<5;i++){
            const xx=x+(i-2)*.40;
            part('rock',bone,xx,y-.28,.12,.27,.31,.29,0,i*.89,0);
            for(const s of [-1,1])box(shadow,xx+s*.057,y-.245,.249,.065,.067,.02);
            box(bone,xx,y-.42,.17,.125,.13,.12);
          }
        }
      }
    }
    local(-15.65,-23.43,0,ossuaryWall);
    local(0,-23.42,0,()=>{
      const leather=[0x714945,0x7f7154,0x506258,0x645d68,0x817376];
      for(let bay=0;bay<4;bay++){
        const x=(bay-1.5)*2.65;
        box(dark,x,2.15,0,2.6,3.7,.10);
        for(const side of [-1,1])box(copper,x+side*1.23,2.18,.12,.15,3.88,.33);
        for(let row=0;row<4;row++){
          const y=.57+row*.91;box(copper,x,y,.13,2.58,.11,.36);
          for(let i=0;i<9;i++){
            const h=.49+((i*5+row*3+bay*2)%7)*.043,xx=x+(i-4)*.24;
            box(leather[(row*3+i+bay)%5],xx,y+.07+h/2,.17,.18,h,.26);
            box(gold,xx,y+.19,.313,.145,.027,.015);
          }
        }
      }
    });
    // The stone courtroom is an open circular fighting floor; no raised collision.
    local(layout.boss.x,layout.boss.z,0,()=>{
      for(const r of [4.9,5.26,6.4])part('hoop',patina,0,.021,0,r,r,.28,quarter);
      for(let i=0;i<24;i++)local(0,0,i*halfTurn/12,()=>{
        box(i%3?patina:gold,0,.028,2.9,.075,.021,i%3?.3:.62);
      });
    });
    local(15.7,23.42,halfTurn,()=>{
      for(let i=-3;i<=3;i++){
        const h=2.35+2.25*(1-Math.abs(i)/4);
        part('prism',basalt,i*.85,h/2,.03,.65,h,.33);
        part('peak',gold,i*.85,h+.24,.03,.38,.48,.34);
      }
      part('hoop',gold,0,4.85,.14,2.42,2.42,.85);
      for(let i=0;i<8;i++){
        const a=i*halfTurn/4;
        lit('shard',0xac89bc,Math.cos(a)*1.18,4.85+Math.sin(a)*1.18,.19,.09,.12,.08);
      }
    });
  }
  const water=buildSeepage(scene);
  const arena=buildArena(scene,0,{layout,dress,update(time){
    water.time.value=time;
    if(!camera||!lights)return;
    let nearest=0,distance=Infinity;
    for(let i=0;i<6;i++){
      const dx=camera.position.x-bayCentres[i],dz=camera.position.z-bayDepths[i],sq=dx*dx+dz*dz;
      if(sq<distance){distance=sq;nearest=i;}
    }
    if(nearest===nearestRoom)return;
    nearestRoom=nearest;
    for(let i=0;i<2;i++){
      const light=lights[i];
      light.source.position.set(...lamps[nearest][i]);
      light.source.color.setHex(lanternColors[nearest]);
      light.power=nearest===5?56:42;
    }
  }});
  arena.disturbWater=water.disturb;
  return arena;
}
