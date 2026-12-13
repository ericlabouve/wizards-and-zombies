import * as T from 'three';
import trees from './Art/woodland-trees.json';
import barkA from './Art/woodland-bark-01.jpg';
import barkB from './Art/woodland-bark-02.jpg';
import crownA from './Art/woodland-crown-01.webp';
import crownB from './Art/woodland-crown-02.webp';
import {embeddedBytes} from './embeddedBytes.js';

// Two scanned trees retain their continuous trunks and major forks. Fine
// twigs and leaves were depth-rasterized per canopy volume in three directions.
// The resulting layered geometry has parallax and casts an alpha-tested shadow.
const crownY=t=>.76*t+.24*(-Math.expm1(-6*t))/.99752125;
function array(text,Type){
  const data=embeddedBytes(text);return new Type(data.buffer,data.byteOffset,data.byteLength/Type.BYTES_PER_ELEMENT);
}
function trunkGeometry(tree){
  const geo=new T.BufferGeometry(),p=array(tree.positions,Int16Array);
  for(let i=1;i<p.length;i+=3)p[i]=Math.max(-32767,Math.min(32767,Math.round(crownY(p[i]/32767)*32767)));
  geo.setAttribute('position',new T.BufferAttribute(p,3,true));
  geo.setAttribute('normal',new T.BufferAttribute(array(tree.normals,Int8Array),3,true));
  geo.setAttribute('uv',new T.BufferAttribute(array(tree.uv,Uint16Array),2,true));
  geo.setIndex(new T.BufferAttribute(array(tree.indices,Uint16Array),1));
  geo.name='Scanned trunk and boughs';
  return geo;
}
function canopyGeometry(tree){
  const pos=[],normal=[],uv=[],index=[];
  for(const [x,y,z,w,h,dx,dz,u0,v0,u1,v1] of tree.panels){
    const start=pos.length/3;
    const n=new T.Vector3(x,.15+Math.max(0,y-.45),z-.05).normalize();
    for(const [s,t,u,v] of [[-1,-1,u0,v0],[1,-1,u1,v0],[1,1,u1,v1],[-1,1,u0,v1]]){
      pos.push(x+s*.5*w*dx,crownY(y+t*.5*h),z+s*.5*w*dz);
      normal.push(n.x,n.y,n.z);uv.push(u,v);
    }
    index.push(start,start+1,start+2,start,start+2,start+3);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('normal',new T.Float32BufferAttribute(normal,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(index);
  geo.name='Layered scanned canopy';return geo;
}
export function woodlandParts(){
  const forms={},materials={},loader=new T.TextureLoader();
  function map(url){const texture=loader.load(url);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;return texture;}
  for(let i=0;i<trees.length;i++){
    const trunk='woodlandTrunk'+i,crown='woodlandCrown'+i;
    forms[trunk]=trunkGeometry(trees[i]);forms[crown]=canopyGeometry(trees[i]);
    materials[trunk]=new T.MeshStandardMaterial({map:map(i?barkB:barkA),roughness:.94});
    const leaves=new T.MeshLambertMaterial({map:map(i?crownB:crownA),alphaTest:.32,side:T.DoubleSide});
    // Lighting follows the whole canopy shape on either leaf face. Ambient
    // occlusion inside a spray is already in its captured diffuse texture.
    leaves.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\n normal *= faceDirection;');};
    materials[crown]=leaves;
  }
  return {forms,materials};
}
