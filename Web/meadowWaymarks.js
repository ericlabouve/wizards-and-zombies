import * as T from 'three';
import signURL from './Art/meadow-sign.jpg';

function fitted(ctx,text,font,size,maxWidth,weight=600){
  ctx.font=`${weight} ${size}px ${font}`;
  const width=ctx.measureText(text).width;
  if(width>maxWidth)ctx.font=`${weight} ${Math.floor(size*maxWidth/width)}px ${font}`;
}

function ink(ctx,text,x,y,font,size,limit,color,weight=600){
  fitted(ctx,text,font,size,limit,weight);
  ctx.fillStyle=color;ctx.fillText(text,x,y);
}

// Letters are painted into the diegetic boards at the active device's bindings.
// They remain legible up close in first person and update independently of the HUD.
export function teachingBoards(scene,layout,set,getBindings){
  const panels=[];
  const lessons=[
    ['Move & look','Move','move','Aim','look'],
    ['Spellcasting','Cast','cast','Change spell','cycle'],
    ['On the trail','Jump','jump','Open a seal','use']
  ];
  let face=null,last='';
  for(const [i,sign] of layout.signs.entries()){
    const yaw=Math.atan2(layout.start.x-sign.x,layout.start.z-sign.z)*.47;
    const width=3.1,ht=1.55,center=1.62;
    set.local(sign.x,sign.z,yaw,()=>{
      for(const side of [-1,1]){
        const x=side*1.21;
        set.part('timber',0xac926b,x,1.19,-.06,.16,2.45,.19);
        set.part('band',0xa59a74,x,.56,-.045,.185,.08,.205);
        set.part('cap',0xb49154,x,2.47,-.055,.25,.22,.26);
      }
      set.part('timber',0xbba47b,0,center,.015,width,.17,.14);
      set.part('timber',0x827156,0,center,-.014,width+.035,ht+.03,.18);
    });
    const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=512;
    const ctx=canvas.getContext('2d');
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
    const material=new T.MeshStandardMaterial({map,roughness:.91,
      emissiveMap:map,emissive:0xbeb088,emissiveIntensity:.16});
    const board=new T.Mesh(new T.PlaneGeometry(width,ht),material);
    board.name='Trail sign — '+lessons[i][0];
    board.position.set(sign.x+.09*Math.sin(yaw),center,sign.z+.09*Math.cos(yaw));
    board.rotation.y=yaw;board.receiveShadow=true;scene.add(board);
    panels.push({ctx,map});
  }
  function repaint(force=false){
    const keys=getBindings();
    const signature=JSON.stringify(keys);
    if(!force && signature===last)return;
    last=signature;
    panels.forEach(({ctx,map},i)=>{
      const [title,a,bindA,b,bindB]=lessons[i];
      ctx.clearRect(0,0,1024,512);
      if(face)ctx.drawImage(face,0,0,1024,512);
      else{ctx.fillStyle='#233526';ctx.fillRect(0,0,1024,512);}
      ctx.textAlign='center';ctx.textBaseline='middle';
      // Recessed lettering sits inside the photographed oak-leaf border.
      ctx.shadowColor='#162316';ctx.shadowBlur=2;ctx.shadowOffsetY=3;
      ink(ctx,title,512,104,'Georgia, serif',82,780,'#ffe5a5',700);
      ctx.shadowBlur=0;ctx.shadowOffsetY=0;
      ctx.fillStyle='#aa9160';ctx.fillRect(135,160,754,2);
      const row=(label,binding,y)=>{
        ctx.textAlign='left';
        ink(ctx,label,98,y,'Georgia, serif',59,378,'#e9deb8',500);
        ctx.textAlign='right';
        ink(ctx,binding,925,y,'Georgia, serif',67,437,'#fff6d9',700);
      };
      row(a,keys[bindA],237);row(b,keys[bindB],342);
      map.needsUpdate=true;
    });
  }
  repaint();
  new T.ImageLoader().load(signURL,image=>{face=image;repaint(true);});
  return ()=>repaint();
}

function gateLeafHalf(length,sign){
  const positions=[],normals=[],uv=[],colors=[],tri=[];
  const tmp=new T.Color(),transform=new T.Matrix4(),rot=new T.Quaternion(),q=new T.Vector3();
  function plank(x,y,w,h,d,tilt,color,z=0){
    const geo=new T.BoxGeometry(w,h,d);
    rot.setFromAxisAngle(new T.Vector3(0,0,1),tilt);
    transform.makeRotationFromQuaternion(rot);transform.setPosition(x,y,z);geo.applyMatrix4(transform);
    const offset=positions.length/3;
    positions.push(...geo.attributes.position.array);normals.push(...geo.attributes.normal.array);
    for(let i=0;i<geo.attributes.position.count;i++){
      q.fromBufferAttribute(geo.attributes.position,i);
      uv.push(q.x*.73+.4,q.y*.91);
      tmp.setHex(color);colors.push(tmp.r,tmp.g,tmp.b);
    }
    for(const index of geo.index.array)tri.push(index+offset);geo.dispose();
  }
  for(const y of [.5,1.02,1.56])plank(sign*length*.5,y,length,.13,.095,0,0x948363);
  for(const f of [.06,.97])plank(sign*length*f,1.01,.15,1.36,.15,0,0xb6a07a);
  plank(sign*length*.51,1.01,Math.hypot(length*.87,1.04),.097,.135,sign*Math.atan2(1.04,length*.87),0x95876b);
  for(const y of [.52,1.52])plank(sign*length*.16,y,length*.29,.065,.161,0,0x6f735c);
  const geo=new T.BufferGeometry();
  for(const [name,data,size] of [['position',positions,3],['normal',normals,3],['uv',uv,2],['color',colors,3]])
    geo.setAttribute(name,new T.Float32BufferAttribute(data,size));
  geo.setIndex(tri);return geo;
}

export function fieldGates(scene,layout,set){
  const rows=[];
  const timber=new T.MeshStandardMaterial({roughness:.91,vertexColors:true});
  const doorLength=2.27;
  function label(gate,open,ctx,texture){
    const w=768,h=160;
    ctx.fillStyle='#233627';ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='#b1985c';ctx.lineWidth=3;ctx.strokeRect(6,6,w-12,h-12);
    ctx.textAlign='center';ctx.textBaseline='middle';
    ink(ctx,gate.name,384,54,'Georgia, serif',61,708,'#fff0b8',700);
    ink(ctx,open?'Passage open':gate.cost+' mana shards',384,117,'Georgia, serif',41,680,'#e8dbaf',500);
    texture.needsUpdate=true;
  }
  for(const [i,g] of layout.gates.entries()){
    const yaw=i===0?0:i===1?-Math.PI/2:Math.PI;
    const rig=new T.Group();rig.name=g.name+' gate';rig.position.set(g.x,0,g.z);rig.rotation.y=yaw;scene.add(rig);
    const leaves=[];
    for(const side of [-1,1]){
      const half=new T.Mesh(gateLeafHalf(doorLength,-side),timber);
      half.position.x=side*doorLength;half.castShadow=true;half.receiveShadow=true;
      rig.add(half);leaves.push(half);
    }
    set.local(g.x,g.z,yaw,()=>{
      for(const side of [-1,1]){
        set.part('slab',0xe1d6b1,side*2.55,.26,0,.88,.8,.87,-.06,side*.33,.13);
        set.part('timber',0xb4a182,side*2.50,1.40,0,.27,2.86,.30);
        set.part('band',0x877858,side*2.50,2.47,0,.32,.10,.36);
        set.part('cap',0xc5a868,side*2.50,2.92,0,.37,.33,.40);
      }
      set.part('timber',0xb5a083,0,2.62,0,5.27,.16,.23);
    });
    const canvas=document.createElement('canvas');canvas.width=768;canvas.height=160;
    const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
    const ctx=canvas.getContext('2d');label(g,false,ctx,tex);
    const plaque=new T.Mesh(new T.PlaneGeometry(2.86,.59),new T.MeshStandardMaterial({
      map:tex,roughness:.92,emissive:0x88816a,emissiveMap:tex,emissiveIntensity:.1
    }));
    plaque.name=g.name+' inscription';plaque.position.set(0,2.52,.145);rig.add(plaque);
    rows.push({leaves,gate:g,open:false,phase:0,ctx,tex});
  }
  return {
    setGates(mask){
      rows.forEach((r,i)=>{
        const open=!!(mask&(1<<i));
        if(open!==r.open){r.open=open;label(r.gate,open,r.ctx,r.tex);}
      });
    },
    update(dt){
      for(const r of rows){
        const target=r.open?1:0;
        if(target===r.phase)continue;
        r.phase=T.MathUtils.clamp(r.phase+(target?1:-1)*Math.min(.1,dt)*1.52,0,1);
        const t=T.MathUtils.smoothstep(r.phase,0,1)*1.53;
        r.leaves[0].rotation.y=t;r.leaves[1].rotation.y=-t;
      }
    }
  };
}
