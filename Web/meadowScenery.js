import * as T from 'three';
import {fieldstone,foliageCard} from './sceneryGeometry.js';
import {meadowTexture,groundHeight} from './meadowGround.js';

import {woodlandParts} from './woodlandTrees.js';
import barkURL from './Art/elder-bark.jpg';
import barkNormal from './Art/elder-bark-normal.jpg';
import schistURL from './Art/forest-schist.jpg';
import schistNormal from './Art/forest-schist-normal.jpg';
import dressedURL from './Art/carved-stone.jpg';
import dressedNormal from './Art/carved-stone-normal.jpg';
import ivyURL from './Art/foliage.png';
import floraURL from './Art/meadow-flora.png';

const tau=Math.PI*2,up=new T.Vector3(0,1,0);
export function meadowRandom(seed){
  return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
}

function stoneWedge(){
  const r=1.63,R=2.18,a=Math.PI/13;
  const shape=new T.Shape();
  shape.moveTo(r,0);shape.lineTo(R,0);
  shape.absarc(0,0,R,0,a-.013,false);
  shape.lineTo(r*Math.cos(a-.013),r*Math.sin(a-.013));
  shape.absarc(0,0,r,a-.013,0,true);
  return new T.ExtrudeGeometry(shape,{depth:.73,bevelEnabled:true,bevelSize:.022,bevelThickness:.022,bevelSegments:1,curveSegments:4});
}

function sprayGeometry(cell){
  // Folded blades pick up the grazing light under the nearby hedgerows.
  const geo=new T.BufferGeometry(),pos=[],uv=[];
  const outline=[[.03,.18],[.18,.06],[.72,.025],[.965,.22],[.99,.62],[.83,.91],[.64,.99],[.25,.98],[.03,.75]];
  const u=cell*.5,v=.5;
  function point(x,y,z){pos.push(x-.5,y-.5,z);uv.push(u+x*.5,v+y*.5);}
  point(.50,.53,.088);
  for(const [x,y] of outline)point(x,y,0);
  const idx=outline.flatMap((_,i)=>[0,i+1,1+(i+1)%outline.length]);
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(idx);geo.computeVertexNormals();return geo;
}

export function meadowScenery(scene){
  const forms={
    timber:new T.BoxGeometry(), stone:new T.BoxGeometry(), band:new T.BoxGeometry(),
    slab:fieldstone(.4), glacial:fieldstone(2.7), arch:stoneWedge(),
    cap:new T.ConeGeometry(.5,1,6), iron:new T.CylinderGeometry(.5,.5,1,8),
    flame:new T.SphereGeometry(.5,9,7),
    ivy:foliageCard(3), ring:new T.TorusGeometry(.5,.055,5,18)
  };
  const standard=(map,norm,roughness)=>new T.MeshStandardMaterial({
    map:meadowTexture(map),normalMap:meadowTexture(norm,false),roughness,normalScale:new T.Vector2(.64,.64)
  });
  const bark=standard(barkURL,barkNormal,.92);
  const rock=standard(schistURL,schistNormal,.87);
  const dressed=standard(dressedURL,dressedNormal,.82);
  // Instance dimensions drive texel density on small gate timbers and large piers alike.
  for(const [mat,kind] of [[bark,'bark'],[rock,'schist'],[dressed,'ashlar']]){
    mat.onBeforeCompile=shader=>{
      if(kind==='ashlar')shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
        float masonryLuma=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
        diffuseColor.rgb=mix(vec3(masonryLuma)*vec3(.95,.99,.96),diffuseColor.rgb,.26);`);
      const uvSource=kind==='ashlar'?
        `vec3 p=worldAt.xyz;vMapUv=abs(normal.y)>.7?p.xz*.32:abs(normal.x)>.7?p.zy*.32:p.xy*.32;`:
        kind==='bark'?`vMapUv=uv*vec2(max(.36,length(instanceMatrix[0].xyz)*1.6),max(.32,length(instanceMatrix[1].xyz)*.69));`:
        `vMapUv=uv*max(.35,(length(instanceMatrix[0].xyz)+length(instanceMatrix[2].xyz))*.29)+fract(worldAt.xz*.237);`;
      shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
        vec4 worldAt=instanceMatrix*vec4(position,1.);${uvSource}
        vNormalMapUv=vMapUv;`);
    };
    mat.customProgramCacheKey=()=>kind;
  }
  const bronze=new T.MeshStandardMaterial({color:0xffffff,roughness:.55,metalness:.58});
  const light=new T.MeshBasicMaterial({color:0xffc05c,toneMapped:false});
  const foliage=new T.MeshLambertMaterial({map:meadowTexture(floraURL),alphaTest:.43,side:T.DoubleSide,
    emissive:0x27311c,emissiveIntensity:.32});
  foliage.map.wrapS=foliage.map.wrapT=T.ClampToEdgeWrapping;
  const timer={value:0};
  foliage.onBeforeCompile=s=>{
    s.uniforms.meadowTime=timer;
    s.vertexShader='uniform float meadowTime;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      vec3 root=instanceMatrix[3].xyz;
      float h=position.y+.5,w=sin(root.x*.51+root.z*.31+meadowTime*1.58);
      transformed.x+=h*h*(.034*w+.012*sin(root.z*.98-meadowTime*2.27));
      transformed.z+=.035*h*w;`);
  };
  const materials={timber:bark,slab:rock,glacial:rock,arch:dressed,stone:dressed,
    band:bronze,cap:bronze,iron:bronze,ring:bronze,flame:light,ivy:new T.MeshLambertMaterial({map:meadowTexture(ivyURL),side:T.DoubleSide,alphaTest:.43})};
  const trees=woodlandParts();Object.assign(forms,trees.forms);Object.assign(materials,trees.materials);
  for(const [i,n] of ['oak','hawthorn'].entries()){forms[n]=sprayGeometry(i);materials[n]=foliage;}
  const batches=new Map(),matrix=new T.Matrix4(),obj=new T.Object3D(),white=new T.Color();
  function local(x,z,yaw,draw){
    const previous=matrix.clone();matrix.multiply(new T.Matrix4().makeRotationY(yaw).setPosition(x,0,z));
    draw();matrix.copy(previous);
  }
  function part(n,color,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    obj.position.set(x,y,z);obj.scale.set(w,h,d);
    if(rx.isQuaternion)obj.quaternion.copy(rx);else obj.rotation.set(rx,ry,rz);
    obj.updateMatrix();
    if(!batches.has(n))batches.set(n,[]);
    batches.get(n).push([obj.matrix.clone().premultiply(matrix),white.setHex(color).clone()]);
  }
  function beam(n,color,start,end,r){
    const a=new T.Vector3(...start),b=new T.Vector3(...end),d=b.clone().sub(a),len=d.length();
    if(len<.001)return;
    const q=new T.Quaternion().setFromUnitVectors(up,d.normalize());a.lerp(b,.5);
    part(n,color,a.x,a.y,a.z,r,len,r,q);
  }
  function submit(){
    for(const [n,parts] of batches){
      const mesh=new T.InstancedMesh(forms[n],materials[n],parts.length);
      mesh.name='Meadow '+n;
      parts.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c);});
      mesh.castShadow=!['flame','ring','band'].includes(n);
      mesh.receiveShadow=true;scene.add(mesh);
    }
    // Dispose unused geometries too; they never enter the scene traversal.
    for(const [n,geo] of Object.entries(forms))if(!batches.has(n))geo.dispose();
    batches.clear();
  }
  return {part,beam,local,submit,timer};
}

export function plantMeadow(layout,set,random){
  const {part,local}=set;
  function oak(x,z,h,w,yaw){
    const base=groundHeight(x,z);
    const species=(Math.round((x+z)*3.4)&1);
    const width=h*(species?.81:.91)*(w>1.2?1.04:.91);
    part('woodlandTrunk'+species,0xddd5b9,x,base,z,width,h,width,0,yaw,0);
    part('woodlandCrown'+species,0xe3e5c4,x,base,z,width,h,width,0,yaw,0);
  }
  // Mature trees grow into the actual hedge and outer boundaries.
  for(const [x,z,h,w,a] of [[-25,7,8.2,1.49,.74],[-25,-12,10.1,1.73,2.1],[-25,22,7.2,1.22,2.7],
    [-19,-25,8.7,1.36,.41],[-6,-26,7.6,1.16,.9],[6,-28,10.3,1.62,1.1],[23,-25,8.9,1.31,.1],
    [27,-14,10.2,1.6,2.7],[26,6,10.2,1.57,.46],[25,22,8.4,1.36,.72],
    [1,26,9.4,1.45,1.17],[-18,27,6.9,1.38,1.41],[-20,0,6.8,.85,1.0],[0,9.5,6.2,.85,1.64],[5.7,0,6.7,.83,-1.2],[0,-21.2,6.8,.91,.35]])oak(x,z,h,w,a);
  function hedge(x,z,length,yaw,outside){
    local(x,z,yaw,()=>{
      const count=Math.ceil(length/(outside?2.5:1.32)),step=length/count;
      for(let i=0;i<count;i++){
        const px=-length*.5+(i+.5)*step,depth=outside?1.45:.83;
        const wx=x+Math.cos(yaw)*px,wz=z-Math.sin(yaw)*px;
        if(Math.abs(wx-layout.entrance.x)<3.7 && wz>layout.entrance.z)continue;
        const h=outside?1.05+random()*.86:1.25+random()*.66;
        part(i%3?'slab':'glacial',0xe1d9bd,px,h*.21,0,step*1.27,h*.81,depth,.05*random(),random()*.36,.07*random());
        for(let j=0;j<3;j++){
          const high=h*(.84+.22*random());
          part(i%4===0?'oak':'hawthorn',i%2?0xb8caa2:0xd2cfa5,px+(random()-.5)*step*.7,high*.78,
            (random()-.5)*depth*.8,step*(1.63+.32*random()),high,1.1,-.16+random()*.36,j*1.03,random()*.23-.11);
        }
      }
    });
  }
  for(const b of layout.blocks)if(b.barrier)hedge(b.x,b.z,Math.max(b.w,b.d),b.d>b.w?Math.PI/2:0,false);
  for(const [x,z,width,yaw] of [[0,-25,51,0],[0,25,51,0],[-25,0,51,Math.PI/2],[25,0,51,Math.PI/2]])
    hedge(x,z,width,yaw,true);
}
