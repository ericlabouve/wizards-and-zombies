import * as T from 'three';
import {groundHeight,trailDistance} from './meadowGround.js';

const tau=2*Math.PI;
const grassColors=[0x293d24,0x354c27,0x405d31,0x56723a,0x739046,0x94a358,0xa69c63].map(c=>new T.Color(c));
const flowerColors=[0x3d5b2e,0x678742,0x536d39,0xffaa04,0xffdc27,0xffe967,0xb2730b,0xe4b330].map(c=>new T.Color(c));

export function meadowFlowers(scene,layout,random){
  const groups=new Map(),size=8,time={value:0};
  function group(x,z){
    const ix=Math.floor(x/size),iz=Math.floor(z/size),id=ix+32*iz;
    if(!groups.has(id))groups.set(id,{x:(ix+.5)*size,z:(iz+.5)*size,p:[],n:[],c:[],bend:[],fade:[],index:[]});
    return groups.get(id);
  }
  function vertex(g,x,y,z,nx,ny,nz,c,bend,fade){
    g.p.push(x,y,z);g.n.push(nx,ny,nz);g.c.push(c.r,c.g,c.b);g.bend.push(bend);g.fade.push(fade);
    return g.bend.length-1;
  }
  const awayFromDoor=(x,z)=>Math.abs(x-layout.entrance.x)>2.65||z<layout.entrance.z-1.18||z>layout.entrance.z+8.5;
  // Blade bases emerge throughout the underlying meadow grass. A few blades
  // share a root and lean into the wind, with finer, shorter growth on the road.
  for(let seed=0;seed<14300;seed++){
    const x=(random()-.5)*48.5,z=(random()-.5)*48.5,dist=trailDistance(x,z);
    if(dist<.60 || !awayFromDoor(x,z))continue;
    const verge=T.MathUtils.smoothstep(dist,.60,1.71);
    if(random()>.17+.83*verge)continue;
    const g=group(x,z),rootY=groundHeight(x,z),cluster=2+Math.floor(random()*6);
    const broad=.76+.24*Math.sin(x*.45+z*.34),baseAngle=random()*tau;
    const leafBase=grassColors[random()>.4?0:1],middle=grassColors[2+Math.floor(random()*3)],tip=grassColors[4+Math.floor(random()*3)];
    for(let i=0;i<cluster;i++){
      const a=baseAngle+i*2.38+(random()-.5)*.8,dr=.07*random(),px=x+Math.cos(a)*dr,pz=z+Math.sin(a)*dr;
      const h=(.032+.18*random())*(.3+.7*verge)*broad,lean=h*(.24+.76*random());
      const dx=Math.cos(a),dz=Math.sin(a),sw=(.004+.009*random())*broad;
      const sx=-dz*sw,sz=dx*sw,nx=-dz*.30,ny=.91,nz=dx*.30;
      const lo=vertex(g,px-sx,rootY,pz-sz,nx,ny,nz,leafBase,0,17);
      vertex(g,px+sx,rootY,pz+sz,nx,ny,nz,leafBase,0,17);
      vertex(g,px+dx*lean*.30+sx*.65,rootY+h*.63,pz+dz*lean*.30+sz*.65,nx,ny,nz,middle,h*.40,17);
      vertex(g,px+dx*lean*.30-sx*.65,rootY+h*.63,pz+dz*lean*.30-sz*.65,nx,ny,nz,middle,h*.40,17);
      vertex(g,px+dx*lean,rootY+h,pz+dz*lean,nx,ny,nz,tip,h,17);
      g.index.push(lo,lo+1,lo+2,lo,lo+2,lo+3,lo+3,lo+2,lo+4);
    }
  }
  function stem(g,x,y,z,tx,ty,tz,w,before,after){
    const theta=Math.atan2(tx-x,tz-z)+.64,dx=Math.cos(theta)*w,dz=-Math.sin(theta)*w;
    const first=vertex(g,x-dx,y,z-dz,0,1,0,flowerColors[0],before,29);
    vertex(g,x+dx,y,z+dz,0,1,0,flowerColors[0],before,29);
    vertex(g,tx+dx*.51,ty,tz+dz*.51,0,1,0,flowerColors[1],after,29);
    vertex(g,tx-dx*.51,ty,tz-dz*.51,0,1,0,flowerColors[1],after,29);
    g.index.push(first,first+1,first+2,first,first+2,first+3);
  }
  function cup(g,x,y,z,r,angle,tilt,bend){
    const nx=Math.sin(tilt)*Math.cos(angle),ny=Math.cos(tilt),nz=Math.sin(tilt)*Math.sin(angle);
    function petalPoint(a,rad,rise,color){
      const ox=rad*Math.cos(a),oz=rad*Math.sin(a);
      return vertex(g,x+ox,y-(nx*ox+nz*oz)/ny+rise,z+oz,nx,ny,nz,color,bend,29);
    }
    const center=petalPoint(0,0,-.002,flowerColors[6]);
    for(let i=0;i<5;i++){
      const a=angle+i*tau/5,root=petalPoint(a,r*.19,.003,flowerColors[3]);
      const left=petalPoint(a-.43,r*.72,r*.13,flowerColors[4]);
      const right=petalPoint(a+.43,r*.72,r*.13,flowerColors[4]);
      const rimL=petalPoint(a-.255,r,r*.31,flowerColors[5]);
      const rimR=petalPoint(a+.255,r*.98,r*.30,flowerColors[4]);
      g.index.push(root,left,right,left,rimL,rimR,left,rimR,right,center,root,left);
    }
  }
  function flower(x,z,scale){
    const g=group(x,z),y=groundHeight(x,z),a=random()*tau;
    const h=(.24+random()*.18)*scale,jx=x+.029*Math.cos(a),jz=z+.029*Math.sin(a);
    stem(g,x,y,z,jx,y+h*.57,jz,.0058,0,h*.4);
    for(let i=0;i<3;i++){
      const angle=a+i*2.31,dx=Math.cos(angle),dz=Math.sin(angle),r=(.075+.045*random())*scale,w=.02*scale;
      const root=vertex(g,x,y+h*.17,z,0,1,0,flowerColors[0],h*.13,29);
      vertex(g,x+dx*r*.50-dz*w,y+h*.27,z+dz*r*.50+dx*w,-.15,.98,0,flowerColors[2],h*.22,29);
      vertex(g,x+dx*r,y+h*.33,z+dz*r,0,.98,.15,flowerColors[1],h*.28,29);
      vertex(g,x+dx*r*.55+dz*w,y+h*.245,z+dz*r*.55-dx*w,0,1,0,flowerColors[2],h*.22,29);
      g.index.push(root,root+1,root+2,root,root+2,root+3);
    }
    const blooms=1+Math.floor(random()*2.55);
    for(let i=0;i<blooms;i++){
      const angle=a+i*2.83,span=(.034+.075*random())*scale;
      const fx=jx+Math.cos(angle)*span,fz=jz+Math.sin(angle)*span,fy=y+h*(.78+random()*.21);
      stem(g,jx,y+h*.57,jz,fx,fy,fz,.0038,h*.4,h);
      cup(g,fx,fy,fz,(.023+.015*random())*scale,angle,.17+random()*.79,h);
    }
  }
  // Buttercups grow in irregular colonies along both verges. Empty green areas
  // between colonies are as important as the denser patches around the trail.
  for(let i=0;i<240;i++){
    const cx=(random()-.5)*47,cz=(random()-.5)*47,dist=trailDistance(cx,cz);
    if(dist<1.15||dist>4.5&&random()>.58)continue;
    const r=.45+random()*2.61,s=.48+random()*1.41;
    const count=5+Math.floor(random()*12);
    for(let j=0;j<count;j++){
      const x=cx+(random()+random()-1)*r,z=cz+(random()+random()-1)*s;
      if(trailDistance(x,z)>.98 && awayFromDoor(x,z))flower(x,z,.67+random()*.63);
    }
  }
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  material.onBeforeCompile=s=>{
    s.uniforms.breeze=time;
    s.vertexShader='uniform float breeze;attribute float stalk;attribute float fadeAt;\n'+s.vertexShader
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        float fade=1.-smoothstep(fadeAt,fadeAt+4.,length(position.xz-cameraPosition.xz));
        float gust=sin(position.x*.86+position.z*.37+breeze*1.53)+.35*sin(position.z*.79-breeze*1.17);
        transformed.xz+=vec2(.11,.047)*stalk*gust;
        transformed.y=mix(-.008,position.y,fade);`);
    s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n normal *= faceDirection;');
  };
  const chunks=[];
  for(const b of groups.values()){
    const geo=new T.BufferGeometry();
    // Geometry is static. Pack directions, colors and wind weights so crossing
    // a field boundary uploads small vertex buffers on an integrated GPU.
    geo.setAttribute('position',new T.Float32BufferAttribute(b.p,3));
    geo.setAttribute('normal',new T.Int8BufferAttribute(Int8Array.from(b.n,v=>Math.round(v*127)),3,true));
    geo.setAttribute('color',new T.Uint8BufferAttribute(Uint8Array.from(b.c,v=>Math.round(v*255)),3,true));
    geo.setAttribute('stalk',new T.Uint8BufferAttribute(Uint8Array.from(b.bend,v=>Math.round(v*255)),1,true));
    geo.setAttribute('fadeAt',new T.Uint8BufferAttribute(b.fade,1));
    geo.setIndex(b.index);geo.computeBoundingSphere();
    const mesh=new T.Mesh(geo,material);mesh.name='Pasture grasses and buttercups';mesh.receiveShadow=true;scene.add(mesh);
    chunks.push({mesh,x:b.x,z:b.z});
  }
  const camera=scene.getObjectByProperty('isCamera',true);
  let lastX=-1e8,lastZ=-1e8;
  return t=>{
    time.value=t;
    if(!camera)return;
    const {x,z}=camera.position;
    if(Math.abs(x-lastX)+Math.abs(z-lastZ)<.75)return;
    lastX=x;lastZ=z;
    for(const c of chunks)c.mesh.visible=(x-c.x)**2+(z-c.z)**2<39.8**2;
  };
}
