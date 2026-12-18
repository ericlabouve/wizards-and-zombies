import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// All masonry, fittings and runes join the arena's existing static batches.
export function breachFrame(index, theme, {part, beam}, width) {
  const r=width/2+.17, stone=theme.stone, metal=theme.metal;
  const sigil=[0x95dbff,0xffbc7b,0x92ffd3][index];
  const sill=1.12;
  if(index===2){
    // A root-bound fallen trunk leaves a rounded edge for the climbing hands.
    for(let i=0;i<3;i++)
      beam('trunk',0x52413d,[-r,.23+i*.34,-.05],[r,.26+i*.34,.03],.61-i*.049);
    for(const s of [-1,1]){
      part('slab',theme.stone,r*s,.24,.16,.93,.71,.78,-.06,s*.25);
      beam('limb',0x52413d,[s*.51,.09,.23],[s*1.25,.71,.16],.2);
    }
  }else{
    part('box',index===1?metal:theme.dark,0,sill*.42,0,width+.44,sill*.84,.54);
    part('box',index===1?metal:theme.trim,0,sill-.07,0,width+.51,.14,.60);
    if(index===1)for(let j=-4;j<=4;j++){
      part('box',theme.shadow,j*.28,.50,.278,.093,.47,.041,0,0,-.19);
      part('rivet',metal,j*.28,.89,.311,.081,.081,.055);
    }
  }
  // The alcove hides the spawn seam; the figure emerges from its dark mouth
  // and remains visible above the parapet during approach and ascent.
  part('box',theme.shadow,0,1.48,-3.85,width+.84,2.96,.37);
  // A black recess and chipped reveals make the far end read as a tunnel.
  part('box',0x272421,0,1.13,-3.63,1.89,2.26,.06);
  if(index===0)for(let i=0;i<=8;i++){
    const a=i*Math.PI/8;
    part('box',theme.trim,.99*Math.cos(a),1.95+.67*Math.sin(a),-3.52,.35,.26,.25,0,0,a-Math.PI*.5);
  }
  part('box',theme.dark,0,.01,-1.91,width+.84,.08,3.82);
  for(const side of [-1,1]){
    if(index===2){
      for(let k=0;k<4;k++){
        const z=-.47-k*.92;
        part('slab',theme.stone,side*(r+.12),.40,z,.72,1.13,1.21,.08,side*.11);
        beam('trunk',0x52413d,[side*(r+.21),.85,z-.56],[side*(r+.08),1.68,z+.29],.40);
      }
    }else{
      part('box',index===1?metal:theme.dark,side*(r+.03),1.10,-1.92,.39,2.20,3.84);
      part('box',theme.trim,side*(r+.03),2.20,-1.92,.45,.12,3.84);
    }

    const x=r*side;
    if(index===2){
      beam('trunk',0x52413d,[x+.23*side,-.12,0],[x,1.37,.07],.63);
      beam('trunk',0x52413d,[x,1.29,.07],[x+.34*side,2.32,-.06],.42);
      beam('limb',0x52413d,[x+.17*side,1.76,-.02],[x-.24*side,2.16,-.12],.23);
      part('peak',theme.trim,x+.35*side,2.41,-.06,.28,.50,.25,.05,0,-side*.28);
      part('fern',0xa4bb72,x+.31*side,.33,.27,.73,.69,1,0,side*1.19);
    }else{
      part(index===0?'prism':'box',stone,x,1.03,0,.51,2.06,.66);
      for (const y of [.17,.92,1.76,2.08])
        part('box',metal,x,y,0,.62,.11,.74);
      part('peak',metal,x,2.39,0,.5,.61,.52);
      if(index===1)for(const face of [-1,1])
        beam('box',metal,[x,.80,face*.29],[x+.31*side,1.92,face*.29],.105);
    }
    if(index!==2){
      const fixture=index===0?theme.trim:metal;
      beam('box',fixture,[x+.14*side,2.01,-.17],[x+.27*side,2.74,-.12],.18);
      part('peak',fixture,x+.29*side,2.88,-.12,.25,.59,.29,0,0,-side*.25);
    }
    for(const face of [-1,1]){
      part('prism',metal,x,1.46,face*.35,.30,.11,.30,Math.PI*.5);
      part('shard',sigil,x,1.47,face*.40,.15,.26,.061,0,0,0,true);
    }
  }
}

export function dragonGate(index,theme,{part,beam,flame,glow},width) {
  const half=width/2, metal=theme.metal;
  const gold=0xdb9f49, bark=0x52413d, embers=0xff6929, brood=0x91da8b;
  // A hanging wyrm skull warns from both approaches, even with the seal down.
  const bone=[0xd9a64b,0x936e51,0xc9c19d][index];
  const eye=[0xff9223,0xff562c,0x67ef90][index],crown=[4.92,4.61,4.39][index];
  for(const face of [-1,1]){
    const f=face;
    part('prism',bone,0,crown,.36*f,1.09,.69,.71,Math.PI*.52*f);
    part('taper',bone,0,crown-.15,.68*f,.65,.68,.46,Math.PI*.50*f);
    part('slab',bone,0,crown-.43,.68*f,.54,.14,.66,-.13*f);
    for(const side of [-1,1]){
      const s=side;
      part('shard',eye,s*.34,crown+.013,.763*f,.235,.105,.10,0,0,-s*.36,true);
      glow(s*.34,crown+.013,.79*f,.54,eye);
      part('slab',bone,s*.36,crown+.151,.65*f,.48,.12,.28,0,0,s*.25);
      for(let j=0;j<3;j++)part('peak',bone,s*(.21+j*.011),crown-.34,(.56+j*.15)*f,.078,.22-j*.02,.075,Math.PI);
      beam('taper',bone,[s*.47,crown+.17,.22*f],[s*.74,crown+.51,.08*f],.26);
      part('peak',bone,s*.79,crown+.71,.078*f,.19,.65,.20,-f*.26,0,-s*.21);
      beam(index===2?'limb':'pipe',index===2?0x52413d:metal,[s*.53,crown+.11,.1*f],[s*1.59,crown-.34,.13*f],.13);
    }
  }
  // The shared jaws sit above the travel clearance and read from either side.
  for(const s of [-1,1]){
    const x=s*(half+.58);
    part('prism',theme.dark,x,.20,0,1.30,.40,1.28);
    for(const front of [-1,1]){
      const z=front*.46;
      for(let tooth=0;tooth<3;tooth++){
        const u=(tooth+.62)/3,tx=s*half*(1-u*.84),ty=3.77+.6*u;
        part('peak',index===0?gold:index===1?metal:0xbaad8f,tx,ty,z,.31-.05*u,.63+.27*(1-u),.23,Math.PI,0,-s*.16);
      }
      if(index===0){
        // Gilded wyvern heads, horns and hoard chains above the abbey buttresses.
        part('slab',gold,x,3.19,z,1.02,.78,.91,-.14*front,.13*s);
        part('taper',gold,x-s*.13,3.04,z+front*.45,.66,.48,.89,Math.PI/2);
        part('peak',gold,x+s*.24,3.79,z,.22,1.15,.23,front*.3,0,-s*.32);
        part('shard',0xffbe4b,x-s*.32,3.29,z+front*.24,.14,.13,.12,0,0,0,true);
        for(let j=0;j<6;j++)part('link',gold,x+s*.26,2.61-j*.23,z,.22,.35,.66,0,j%2?.91:.14);
        flame(x-s*.12,2.55,z+front*.69,.44,.93);
      }else if(index===1){
        // The insulated electrodes straddle a firebox behind a barred furnace grate.
        part('box',theme.shadow,x,1.30,z,.82,2.15,.54);
        for(let j=0;j<5;j++){
          part('box',embers,x,.75+j*.23,z+front*.285,.52,.09,.06,0,0,0,true);
          part('pipe',metal,x,2.76+j*.21,z,.72-.07*j,.11,.71-.07*j);
        }
        part('shard',0x8fe7ff,x,3.88,z,.32,.77,.32,0,0,0,true);
        flame(x,1.71,z+front*.25,.44,1.12);
      }else{
        // A petrified ribcage arches over the brood's clutch.
        let prev=[x+s*.24,-.03,z];
        for(const next of [[x,1.44,z-.11*front],[x+s*.41,2.86,z-.20*front],
           [x+s*.20,3.89,z-.07*front],[x-s*.58,4.68,z]]){
          beam('trunk',bark,prev,next,.46-Math.max(0,prev[1])*.064);prev=next;
        }
        for(let j=0;j<3;j++){
          const eggX=x+s*(.17+j*.21);
          part('boiler',j%2?0x6e9164:0x8da995,eggX,.45+j*.06,z+.13*front,.34,.58,.34,0,0,s*(j-1)*.32);
          part('shard',brood,eggX,.50+j*.06,z+.29*front,.057,.18,.045,0,0,s*.37,true);
        }
        part('hoop',metal,x,2.56,z+.15*front,.54,.74,.56);
        part('shard',brood,x,2.55,z+.19*front,.17,.50,.14,0,0,0,true);
      }
    }
    glow(x,index===1?3.91:2.66,0,index===1?1.73:1.23,[0xffb358,0x8bcffa,brood][index]);
  }
}

// One transparent draw for every active ward. Each pane has real edges so it
// can separate from its neighbours and tumble away when the masonry gives out.
export function breachWards(scene,sites) {
  const positions=[], centers=[], slots=[], seeds=[], corners=[], indices=[];
  const states=sites.map(()=>new THREE.Vector4(0,0,-100,-100));
  const yBase=1.12, radius=.22, stepX=Math.sqrt(3)*radius;
  for(const [i,site] of sites.entries()){
    const {x,z,yaw,width}=site;
    const c=Math.cos(yaw),s=Math.sin(yaw);
    for(let row=0;row<7;row++){
      for(let col=-7;col<=7;col++){
        const lx=(col+(row%2)*.5)*stepX;
        if(Math.abs(lx)>width*.5+.17)continue;
        const y=yBase+row*radius*1.5,seed=(Math.sin(i*732+row*142+col*83+3)*15572.15)%1;
        const start=positions.length/3;
        for(let j=-1;j<6;j++){
          const a=Math.PI/3*j+Math.PI/6;
          const dx=j<0?0:Math.cos(a)*radius,dy=j<0?0:Math.sin(a)*radius;
          const px=Math.max(-width*.5,Math.min(width*.5,lx+dx));
          positions.push(x+c*px,Math.max(yBase,y+dy),z-s*px);
          centers.push(x+c*lx,y,z-s*lx);
          slots.push(i);seeds.push(Math.abs(seed));corners.push(j<0?0:1);
        }
        for(let j=0;j<6;j++)indices.push(start,start+j+1,start+(j+1)%6+1);
      }
    }
  }
  const geometry=new THREE.BufferGeometry();
  for(const [key,values,size] of [['position',positions,3],['center',centers,3],['slot',slots,1],['seed',seeds,1],['edge',corners,1]])
    geometry.setAttribute(key,new THREE.Float32BufferAttribute(values,size));
  geometry.setIndex(indices);
  const material=new THREE.ShaderMaterial({
    uniforms:{states:{value:states},time:{value:0}},side:THREE.DoubleSide,transparent:true,
    depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:`
      uniform vec4 states[${Math.max(1,sites.length)}];uniform float time;
      attribute vec3 center;attribute float slot,seed,edge;
      varying float rim,spark,grain,height;
      void main(){
        vec4 state=states[int(slot)];
        float hp=state.x, build=state.y, age=time-state.z;
        bool debris=hp<=0. && build<=0. && age>=0. && age<.78;
        float fill=hp>0.?1.:build;
        float panel=(center.y-1.09)/2.22;
        if(!debris && (fill<=0. || panel>fill+.05 || (hp>0. && seed>hp*.80+.20))){
          gl_Position=vec4(2.,2.,2.,1.); return;
        }
        vec3 pt=position;
        if(debris){
          vec3 offset=pt-center;
          float twist=age*(seed-.47)*14.,co=cos(twist),si=sin(twist);
          offset.xz=mat2(co,-si,si,co)*offset.xz;
          pt=center+offset*(1.-smoothstep(.31,.78,age));
          pt+=vec3(sin(seed*41.)*1.27,1.9*seed-4.4*age,cos(seed*27.)*1.12)*age;
        }
        float hit=max(0.,1.-(time-state.w)*4.);
        spark=debris?1.-age/.78:clamp(hit+(build>0.?max(0.,1.-abs(fill-panel)*12.)*.5:0.),0.,1.);
        grain=seed;rim=edge;height=pt.y;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(pt,1.);
      }`,
    fragmentShader:`
      uniform float time;varying float rim,spark,grain,height;
      void main(){
        float seam=smoothstep(.85,.996,rim);
        float pulse=.5+.5*sin(height*8.-time*3.2+grain*.4);
        vec3 tint=mix(vec3(.002,.17,.24),vec3(.015,.64,.78),seam);
        // Claw strikes chase a strip of turquoise light across the remaining panes.
        float wave=.5+.5*cos(height*6.-time*8.+grain*.36);
        tint=mix(tint,vec3(.012,.82,.47),spark*(.12+.50*wave));
        gl_FragColor=vec4(tint,.095+.58*seam+.065*pulse+.09*spark);
        #include <colorspace_fragment>
      }`
  });
  const mesh=new THREE.Mesh(geometry,material);mesh.name='Summoned breach wards';mesh.visible=false;scene.add(mesh);
  let visible=false;
  return {
    begin(time){material.uniforms.time.value=time;visible=false;},
    set(i,hp,build,hit){
      const st=states[i],time=material.uniforms.time.value;
      if(hit>0)st.w=Math.max(st.w,time-(1.-Math.min(1,hit))*.25);
      if(st.x>0 && hp<st.x){st.w=time;if(hp<=0)st.z=time;}
      st.x=hp;st.y=build;
      if(hp>0||build>0||time-st.z<.78)visible=true;
    },
    end(){mesh.visible=visible;}
  };
}


// Paired arc flashes jump from the forge insulators to the suspended skull.
// The metal silhouette stays visible between strikes; all gates share a draw.
export function furnaceArcs(scene,gates){
  const positions=[],params=[];
  for(const [i,{cx,cz,w,yaw}] of gates.entries()){
    const c=Math.cos(yaw),s=Math.sin(yaw);
    for(const side of [-1,1])for(const face of [-1,1]){
      const seed=i*2.67+side*1.3+face*.71;
      for(let j=0;j<9;j++)for(const t of [j/9,(j+1)/9]){
        const lx=side*((w*.5+.58)*(1-t)+.76*t),lz=face*(.46*(1-t)+.13*t);
        positions.push(cx+c*lx+s*lz,4.16+.95*t+.19*Math.sin(t*Math.PI),cz-s*lx+c*lz);
        params.push(t,seed);
      }
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('phase',new THREE.Float32BufferAttribute(params,2));
  const material=new THREE.ShaderMaterial({
    uniforms:{clock:{value:0}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:`
      uniform float clock;attribute vec2 phase;varying float light;
      void main(){
        float tick=floor((clock+phase.y)*18.);
        float env=sin(phase.x*3.14159);
        vec3 v=position;
        v.y+=env*.14*sin(phase.x*64.+tick*2.99+phase.y);
        v.xz+=env*.11*vec2(cos(phase.x*87.+tick),sin(phase.x*56.-tick));
        light=.06+.94*smoothstep(.59,.83,sin(clock*4.35+phase.y)+.21*sin(tick*1.57));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);
      }`,
    fragmentShader:`varying float light;void main(){
      gl_FragColor=vec4(.41,.86,1.,light);
      #include <colorspace_fragment>
    }`
  });
  const arcs=new THREE.LineSegments(geometry,material);arcs.name='Caldera arc flashes';scene.add(arcs);
  return time=>{material.uniforms.clock.value=time;};
}


export function breachCameraBlocks(breaches,low=false){
  const blocks=[];
  for(const {x,z,yaw,width} of breaches){
    const sx=Math.round(Math.sin(yaw)),sz=Math.round(Math.cos(yaw));
    function box(lateral,depth,w,d,h){
      blocks.push({x:x+sx*depth+sz*lateral,z:z+sz*depth-sx*lateral,w:sx?d:w,d:sx?w:d,h});
    }
    if(low){
      box(0,0,width,.35,1.12)
      box(0,-1.67,width,3.04,1.65)
      continue
    }
    const side=width/2+.17;
    for(const sign of [-1,1]){
      box(sign*(side+.03),-1.92,.45,3.84,2.26);
      box(sign*side,0,.61,.70,2.74);
    }
    box(0,-3.85,width+.84,.37,2.96);
    box(0,0,width,.60,1.12);
  }
  return blocks;
}

// The summoning stones travel to the new lair between rounds. Their geometry
// is shared across every location; only the group's transform changes.
export function roamingPortal(scene,index){
  const root=new THREE.Group(),bits=[]
  root.name='Dragon lair summoning stones';scene.add(root)
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6
    const stone=new THREE.CylinderGeometry(.12,.15,.09+(i%3)*.035,5)
    stone.rotateY(a);stone.translate(Math.cos(a)*1.06,.071,Math.sin(a)*1.06);bits.push(stone)
  }
  const band=new THREE.TorusGeometry(.95,.043,6,48);band.rotateX(Math.PI/2);band.translate(0,.045,0);bits.push(band)
  const minerals=new THREE.Mesh(mergeGeometries(bits),new THREE.MeshPhongMaterial({color:0x74636e,specular:0xa89081,shininess:52}))
  for(const bit of bits)bit.dispose()
  root.add(minerals)
  const glyphs=[]
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6
    const stroke=new THREE.BoxGeometry(.033,.026,.20)
    stroke.rotateY(a);stroke.translate(Math.sin(a)*.78,.05,Math.cos(a)*.78);glyphs.push(stroke)
  }
  const arc=new THREE.RingGeometry(.808,.83,48);arc.rotateX(-Math.PI/2);arc.translate(0,.04,0)
  // Convert these small mixed shapes to an unindexed ring-and-ticks mesh.
  glyphs.push(arc)
  const ink=new THREE.Mesh(mergeGeometries(glyphs),new THREE.MeshBasicMaterial({color:[0xffcb6a,0xff854e,0x9bffee][index]}))
  for(const glyph of glyphs)glyph.dispose()
  root.add(ink)
  root.visible=false
  return root
}
