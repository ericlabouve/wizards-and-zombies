import * as T from 'three';
import contours from './Art/forest-leaf-shapes.json';

function forestLeafShapes(){
  return contours.map(rows=>{
    const first=rows[0][1],last=rows.at(-1)[1];
    const dx=last[0]-first[0],dy=last[1]-first[1],len=Math.hypot(dx,dy);
    const cx=(first[0]+last[0])*.5,cy=(first[1]+last[1])*.5;
    return rows.flatMap((row,i)=>row.map(([u,v],j)=>{
      const a=u-cx,b=v-cy;
      return {x:(dx*a+dy*b)/(len*len),z:(dx*b-dy*a)/(len*len),u:u/768,v:1-v/768,t:i/(rows.length-1),edge:j-1};
    }));
  });
}

// A shallow fold along each midrib and occasional turned-up tips give leaf
// banks a silhouette at foot level. All leaves share geometry and one draw.
export function fallenLeaves(scene,map,trailWear,blocks){
  const shapes=forestLeafShapes(),pos=[],uv=[],colors=[],idx=[];
  let seed=26782483;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const bank=(x,z,count,spread)=>{
    for(let i=0;i<count;i++){
      const px=x+(rand()+rand()-1)*spread,pz=z+(rand()+rand()-1)*spread;
      if(Math.abs(px)>24||Math.abs(pz)>24||blocks.some(b=>Math.abs(px-b.x)<b.w*.5 && Math.abs(pz-b.z)<b.d*.5))continue;
      if(trailWear(px,pz)>.85&&rand()>.28)continue;
      const shape=shapes[Math.floor(rand()*shapes.length)],length=.070+.102*rand(),angle=6.283*rand();
      const cs=Math.cos(angle),sn=Math.sin(angle),curl=.021+.11*rand(),tilt=(rand()-.5)*.11;
      const warmth=.82+.32*rand(),shade=.74+.25*rand(),base=pos.length/3;
      for(const p of shape){
        const sx=p.x*length,sz=p.z*length;
        const mid=Math.sin(Math.PI*p.t),edge=Math.abs(p.edge);
        const lift=.002+length*(curl*(edge*mid+.66*p.t*p.t*p.t)+tilt*p.edge*mid+.038*(1-edge)*mid);
        pos.push(px+cs*sx-sn*sz,Math.max(.0015,lift),pz+sn*sx+cs*sz);
        uv.push(p.u,p.v);
        const ridge=shade*(1.-.11*(1-edge)*mid);
        colors.push(ridge*warmth,ridge*.99,ridge*.88);
      }
      for(let row=0;row<6;row++)for(let across=0;across<2;across++){
        const a=base+3*row+across;
        if(row)idx.push(a,a+1,a+3);
        if(row<5)idx.push(a+1,a+4,a+3);
      }
    }
  };
  for(let i=0;i<180;i++){
    const x=(rand()-.5)*47,z=(rand()-.5)*47,wear=trailWear(x,z);
    bank(x,z,wear>.24?7:3,1.65);
  }
  for(const b of blocks)if(!b.barrier && b.h>3){
    for(let side=0;side<5;side++){const a=6.283*rand();bank(b.x+Math.cos(a)*(b.w*.5+.43),b.z+Math.sin(a)*(b.d*.5+.43),8,1.1)}
  }
  // Prevailing wind gathers litter on the lee sides of the casting circle.
  for(const [x,z] of [[-2.7,.5],[1.6,2],[1.7,4.5],[-2.8,4.3],[2.1,8.8],[-3,-4],[-9,5.1]])bank(x,z,14,1.57);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(idx);geo.computeVertexNormals();
  const mat=new T.MeshStandardMaterial({map,color:0xd2c4a9,roughness:.77,vertexColors:true,side:T.DoubleSide});
  mat.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n vMapUv=uv;');};
  const debris=new T.Mesh(geo,mat);debris.name='Folded beech litter';debris.receiveShadow=true;scene.add(debris);
}
