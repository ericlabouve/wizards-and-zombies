import {buildWand,buildFocus} from './firstPersonImplements.js';
import {applyImplementSurface,applyGemInclusions} from './implementSurface.js';
import * as T from 'three';
import {lightGrip} from './gripLight.js';
import {graspSkin,graspWrist} from './graspSkin.js';

const v=(x,y,z)=>new T.Vector3(x,y,z);
const vec=p=>Array.isArray(p)?v(...p):p.clone();
const clamp=T.MathUtils.clamp;
const TAU=2*Math.PI;
const schools=[
  {skin:0xc38b6d,nail:0xc79988,cloth:0x194177,leather:0x523b34,trim:0xb39755,gem:0x74ddff,wood:0x584134},
  {skin:0xa2684d,nail:0xbc8872,cloth:0x73352b,leather:0x4b3128,trim:0xc98c4e,gem:0xff934d,wood:0x5b352c},
  {skin:0x936048,nail:0xab7965,cloth:0x265546,leather:0x46372b,trim:0xaa945b,gem:0x72dfab,wood:0x51412a},
  {skin:0xb08072,nail:0xb88d89,cloth:0x513b6b,leather:0x49374c,trim:0xa0a9b7,gem:0xc993fa,wood:0x342b3b}
];
const rightGrip=v(0.304,-0.112,-0.417);
const leftGrip=v(-0.271,-0.126,-0.424);
const wandLength=0.315;
const jewelHeight=0.139;
const profiles={
  cloth: {roughness:0.96,metalness:0.0},
  hide:  {roughness:0.76,metalness:0.0},
  metal: {roughness:0.33,metalness:0.62},
  wood:  {roughness:0.52,metalness:0.0},
  gem:   {roughness:0.22,metalness:0.07},
};

const materials=new Map();
function material(name,p) {
  const key=name==='gem'?name+p.gem:name;
  if(materials.has(key))return materials.get(key);
  const mat=new T.MeshStandardMaterial({...profiles[name],vertexColors:true,side:T.DoubleSide});
  if(name==='gem'){mat.emissive.setHex(p.gem).multiplyScalar(.085);mat.emissiveIntensity=.86;applyGemInclusions(mat,schools.indexOf(p));}
  applyImplementSurface(mat,name);
  lightGrip(mat,name);
  materials.set(key,mat);
  return mat;
}

class Builder{
  constructor(p){this.p=p;this.parts=new Map();}
  surface(mat,color,n,w,point,shade=()=>1,uvAt=null){
    if(!this.parts.has(mat))this.parts.set(mat,{pos:[],rgb:[],uv:[],idx:[]});
    const {pos,rgb,uv,idx}=this.parts.get(mat),base=pos.length/3;
    const c=new T.Color(color);
    for(let j=0;j<=n;j++)for(let i=0;i<=w;i++){
      const u=i/w,t=j/n,k=base+j*(w+1)+i;
      const pt=point(u,t);
      pos.push(pt.x,pt.y,pt.z);
      if(uvAt)uv.push(...uvAt(u,t));
      else uv.push(u*(mat==='cloth'?3:2),(pt.y+.4*pt.z+.17*pt.x)*16);
      const q=shade(u,t);
      rgb.push(c.r*q,c.g*q,c.b*q);
      if(j&&i)idx.push(k-w-2,k-w-1,k,k-w-2,k,k-1);
    }
  }
  finish(name){
    const group=new T.Group();group.name=name;
    for(const [kind,data] of this.parts){
      const g=new T.BufferGeometry();
      g.setIndex(data.idx);g.setAttribute('position',new T.Float32BufferAttribute(data.pos,3));
      g.setAttribute('color',new T.Float32BufferAttribute(data.rgb,3));g.setAttribute('uv',new T.Float32BufferAttribute(data.uv,2));g.computeVertexNormals();
      // Average the normals at closed ring seams. Open trim patches have no coincident edges.
      const norm=g.attributes.normal, sums=new Map();
      for(let i=0;i<norm.count;i++){
        const key=data.pos.slice(3*i,3*i+3).map(n=>Math.round(n*1e6)).join(',');
        const near=sums.get(key)||{n:v(0,0,0),indices:[]};
        near.n.add(v(norm.getX(i),norm.getY(i),norm.getZ(i)));near.indices.push(i);sums.set(key,near);
      }
      for(const {n,indices} of sums.values())if(kind!=='gem' && indices.length>1){
        n.normalize(); for(const i of indices)norm.setXYZ(i,n.x,n.y,n.z);
      }
      const mesh=new T.Mesh(g,material(kind,this.p));mesh.name=kind;
      mesh.frustumCulled=false;group.add(mesh);
    }
    return group;
  }
}

// A section carries radius in two orthogonal directions. Points use anatomical
// landmarks, interpolated along the length to keep skin continuous at each knuckle.
function sweep(b,mat,color,centers,radii,reference,options={}) {
  const curve=new T.CatmullRomCurve3(centers.map(vec),false,'centripetal');
  const steps=options.steps??Math.max(8,centers.length*4), sides=options.sides??18;
  function frame(t) {
    const c=curve.getPoint(t),d=curve.getTangent(t).normalize();
    let n=typeof reference==='function'?reference(c,t):vec(reference);
    n.addScaledVector(d,-n.dot(d));
    if(n.lengthSq()<1e-6){n=v(1,0,0);n.addScaledVector(d,-n.dot(d));}
    n.normalize();
    const l=t*(radii.length-1),j=Math.min(radii.length-2,Math.floor(l)),f=l-j;
    const eased=f*f*(3-2*f);
    const [r0,w0]=radii[j],[r1,w1]=radii[j+1];
    return {c,n,u:d.clone().cross(n).normalize(),r:T.MathUtils.lerp(r0,r1,eased),w:T.MathUtils.lerp(w0,w1,eased)};
  }
  const frames=Array.from({length:steps+1},(_,i)=>frame(i/steps));
  function at(f,angle,extra=0) {
    return f.c.clone().addScaledVector(f.n,(f.r+extra)*Math.cos(angle)).addScaledVector(f.u,(f.w+extra)*Math.sin(angle));
  }
  if(mat)b.surface(mat,color,steps,sides,(u,t)=>at(frames[Math.round(t*steps)],u*TAU),options.shade);
  return {curve,frame,surface:(t,a,d=0)=>at(frame(t),a,d)};
}

function wire(b,mat,color,points,r,sides=8){
  const pts=points.map(vec);
  const delta=pts.at(-1).clone().sub(pts[0]).normalize();
  const ref=Math.abs(delta.y)>0.8?v(1,0,0):v(0,1,0);
  sweep(b,mat,color,pts,pts.map(()=>[r,r]),ref,{sides,steps:Math.max(5,pts.length*2)});
}
function oval(b,mat,color,c,r,n=18){
  c=vec(c);b.surface(mat,color,n,n*2,(u,t)=>{
    const a=u*TAU,lat=t*Math.PI,rad=Math.sin(lat);
    return v(c.x+r[0]*rad*Math.sin(a),c.y-r[1]*Math.cos(lat),c.z+r[2]*rad*Math.cos(a));
  });
}
function turned(b,mat,color,levels,sides=28,facet=false){
  for(let j=1;j<levels.length;j++){
    const [y0,r0]=levels[j-1],[y1,r1]=levels[j];
    b.surface(mat,color,1,sides,(u,t)=>{
      const a=u*TAU,r=T.MathUtils.lerp(r0,r1,t);
      return v(r*Math.sin(a),T.MathUtils.lerp(y0,y1,t),r*Math.cos(a));
    },(u,t)=>facet?(0.72+0.24*(Math.round(u*sides)%3)/2+0.08*t):1);
  }
}

function arm(b,p,id,side,transform){
  const inv=transform.clone().invert();
  const toLocal=pt=>pt.applyMatrix4(inv);
  const wrist=graspWrist(side<0);
  const elbow=toLocal(side<0?v(-.429,-.309,-.202):v(.308,-.356,-.115));
  // Draw the rolled cuff up over the wrist crease.
  wrist.addScaledVector(wrist.clone().sub(elbow).normalize(),side<0 ? .030 : .010);
  const fore=elbow.clone().lerp(wrist,.57);
  const mids=[elbow,elbow.clone().lerp(fore,.52),fore,wrist.clone().lerp(fore,.34),wrist,wrist.clone().addScaledVector(wrist.clone().sub(fore).normalize(),.016),wrist.clone().addScaledVector(wrist.clone().sub(fore).normalize(),.03)];
  const ref=v(0,0,1).transformDirection(inv);
  // Narrow the tailoring gradually from the elbow into the wrist.
  const taper=(side<0?[.63,.86,.66,.62]:[.89,1,.93,.88])[id];
  const profile=[[.048,.055],[.045,.051],[.040,.045],[.030,.035],[.026,.032],[.026,.032],[.022,.028]]
    .map((pair,i)=>pair.map(radius=>radius*T.MathUtils.lerp(1,taper,Math.min(1,i/3))));
  const limb=sweep(b,null,p.skin,mids,profile,ref,
    {steps:48,sides:26,shade:(u,t)=>.93+.07*Math.cos(u*TAU)+.035*Math.sin(t*Math.PI)});
  const strap=new T.Color(p.leather).lerp(new T.Color(0x72513a),.2).getHex();
  const oldSilver=id===2?0xb4b6a9:p.trim;
  const woven=id===2?0x474d2c:p.cloth;
  const thread=id===2?0xa78754:p.trim;

  // Cut rings perpendicular to the forearm. Profile rows carry axial position,
  // thickness in mm and baked contact shade. V follows the fabric over each roll.
  const drape=a=>.008*Math.sin(2*a+side)+.005*Math.cos(3*a+.4);
  const fold=(a,h)=>.00062*Math.cos(7*a+9*h)+.00036*Math.sin(4*a-13*h);
  function wrap(mat,col,profile,warp=drape,fluting=1){
    const last=profile.length-1;
    const row=t=>profile[Math.round(t*last)];
    b.surface(mat,col,last,40,(u,t)=>{
      const [h,r]=row(t),a=TAU*(u-.5);
      return limb.surface(h+warp(a),a,r*.001+fluting*fold(a,h));
    },(u,t)=>row(t)[2]*(.95+.08*Math.cos(7*u*TAU+9*row(t)[0])),
      (u,t)=>[u*5,6*row(t)[0]+.027*t*last]);
  }
  wrap('cloth',woven,[
    [.018,7,.84],[.17,8,.95],[.26,6,.58],[.29,10,1],[.32,8,.64],
    [.345,6,.82],[.386,6,.96],[.418,4,.67],[.45,6,.8],[.482,4,.57],
    [.502,3,.43],[.53,4,.59],[.565,3,.5],[.587,3,.5],[.598,5,.85],
    [.608,5.5,1.08],[.617,4.5,.84],[.624,4,.73],[.631,5,.98],
    [.637,4,.85],[.64,1,.52],[.63,-1,.41]
  ]);
  // Rib knit along the turned edge. Its underside sinks back into the cuff.
  const hem=[[.596,4],[.603,5.6],[.611,5.7],[.619,4.1]];
  b.surface('cloth',woven,3,112,(u,t)=>{
    const [h,r]=hem[Math.round(3*t)],a=-2.32+4.04*u+.023*t;
    const rib=Math.cos(TAU*56*u);
    return limb.surface(h+drape(a),a,(r+.37*rib)*.001+fold(a,h));
  },(u,t)=>.82+.26*Math.cos(TAU*56*u)+.07*Math.sin(9*t+85*u),
    (u,t)=>[5*u,.29*t]);
  // A soft welt folds back over the embroidered edge, underneath the bindings.
  const welt=a=>drape(a)+(id===2?.022:-.012)+.015*Math.sin(a+.55);
  wrap('cloth',woven,[[.424,3,.53],[.428,8,.7],[.436,10,1.1],[.447,10,.92],[.455,6,.8],[.46,3,.5]],welt);
  wrap('hide',strap,[
    [.536,3,.3],[.541,6,.5],[.546,6.8,1.15],[.551,6.5,.78],
    [.562,6,.62],[.577,6,.81],[.584,6.7,1.04],[.589,6.3,.76],[.593,3,.44]
  ],drape,.55);
  // Two strands cross over and under one another. Only model the visible arc.
  if(id===2)for(const strand of [-1,1]){
    const cord=[];
    for(let j=0;j<=48;j++){
      const a=-2.32+j*.085,twist=13*a+.7*side;
      const h=.524+drape(a)+.009*Math.sin(a)+strand*.005*Math.sin(twist);
      const lift=.00515+fold(a,h)+strand*.00127*Math.cos(twist);
      cord.push(limb.surface(h,a,j===0||j===48?0:lift));
    }
    wire(b,'hide',strand<0?0x684d34:0x3c2d24,cord,.00170,5);
  }
  for(let j=-11;j<=10;j++){
    b.surface('cloth',thread,3,3,(u,t)=>{
      const a=j*.176+.116*t,h=.573+.00165*(2*u-1)-.002*Math.sin(Math.PI*t);
      const lift=.0057+.00064*Math.sin(Math.PI*t)+.00033*Math.sin(Math.PI*u);
      return limb.surface(h+drape(a),a,lift+.55*fold(a,h));
    });
  }
  const panel=(u,t,lift=0)=>{
    const a=(2*u-1)*(.43+.22*Math.sin(Math.PI*t));
    // Keep each crest on the camera-facing side, close to the wrist.
    if(id===2)return limb.surface(.307+.12*t+welt(a),a,.0075+fold(a,.4)+lift);
    const front=a-(side<0?.46:.22);
    return limb.surface(.451+.094*t+drape(front),front,.0059+lift);
  };
  if(id!==1)b.surface('cloth',woven,9,10,(u,t)=>panel(u,t));
  if(id!==1)for(const u of [0,1]){
    const pts=[];for(let j=0;j<=9;j++)pts.push(panel(u,j/9,.0005));wire(b,'cloth',thread,pts,.00074,6);
  }
  function chasing(points,gauge,color=oldSilver){
    wire(b,'metal',color,points.map(([u,t])=>panel(u,t,.00115)),gauge,6);
  }
  if(id===2){
    chasing([[.47,.14],[.46,.31],[.51,.52],[.57,.71],[.53,.89]],.0011);
    for(const sign of [-1,1])for(const [k,t] of [.30,.49,.65].entries()){
      // Domed hammered leaves have a crease and a tapered point at both ends.
      b.surface('metal',oldSilver,6,4,(u,f)=>{
        const width=Math.sin(Math.PI*f)*.067*(1-.12*k),mid=.50+sign*.22*f;
        return panel(mid+(2*u-1)*width,t+.18*f,.0012+.0013*Math.sin(Math.PI*f)*(1-Math.abs(2*u-1)));
      },(u,f)=>.74+.18*(1-Math.abs(2*u-1))+.1*f);
    }
    // Keep the chain and leaf outside the flared sleeve as the wrist tapers.
    const hook=side<0 ? -.53 : -.21;
    const root=.563+drape(hook);
    const charm=(dh,angle,lift)=>limb.surface(root-dh,hook+angle,.007+lift);
    for(let i=0;i<2;i++){
      const pts=[];
      for(let j=0;j<=12;j++){
        const a=TAU*j/12;
        pts.push(charm(i*.011+.008*Math.cos(a),(i ? .033 : .062)*Math.sin(a),i ? .0017+.0015*Math.sin(a) : 0));
      }
      wire(b,'metal',oldSilver,pts,.00072,6);
    }
    const point=(t,s,lift=0)=>{
      const curve=Math.sin(Math.PI*t);
      return charm(.017+t*.045,-t*.22+s*.118*curve**.82,.002+.0026*curve*(1-Math.abs(s))+lift);
    };
    b.surface('metal',oldSilver,10,6,(u,t)=>point(t,2*u-1),
      (u,t)=>.43+.32*(1-Math.abs(2*u-1))+.13*Math.sin(Math.PI*t));
    wire(b,'metal',0xd1cbb3,[0,.25,.5,.75,1].map(t=>point(t,0,.0001)),.00035,5);
    for(const branch of [-1,1])for(const t of [.16,.37,.56]){
      wire(b,'metal',0x344437,[point(t,0,.00015),point(t+.055,branch*.43,.00015),point(t+.14,branch*.77,.00012)],.00035,4);
    }
  }else if(id===1){
    for(let row=0;row<3;row++)for(let col=0;col<9;col++){
      const off=TAU*(col+.5*(row%2))/9;
      b.surface('metal',col%2?0xa6744d:0x986343,5,8,(u,t)=>{
        const a=off+(u-.5)*.69,leaf=Math.sin(Math.PI*u);
        return limb.surface(.448+.034*row+.036*t-.015*leaf*(1-t)+drape(a),a,.0065+.0026*leaf*(1-t));
      },(u,t)=>.46+.51*Math.sin(Math.PI*u)+.39*(1-t)**6);
    }
  }else if(id===0){
    for(let i=0;i<8;i++){
      const a=TAU*i/8,reach=i%2?.24:.34;
      chasing([[.5,.52],[.5+.10*Math.sin(a+.20),.52+.10*Math.cos(a+.20)],[.5+reach*Math.sin(a),.52+reach*Math.cos(a)]],i%2?.00077:.00105);
    }
  }else{
    const moon=[];for(let i=0;i<=18;i++){
      const t=i/18,a=Math.PI*T.MathUtils.lerp(.25,1.75,t);moon.push([.50+.27*Math.cos(a),.54+.28*Math.sin(a)]);
    }
    chasing(moon,.0017);
    chasing([[.57,.40],[.58,.50],[.66,.55],[.58,.59],[.57,.70],[.54,.59],[.47,.55],[.54,.50],[.57,.40]],.00075);
  }

}

const implementTools={sweep,wire,turned};
function wand(b,p,id){buildWand(b,p,id,implementTools);}
function focus(b,p,id){buildFocus(b,p,id,implementTools);}

const bank=new Map();
function makeSide(id,side){
  const p=schools[id],b=new Builder(p),left=side<0;
  const pos=left?leftGrip:rightGrip;
  const dir=(left?v(-.005,.977,-.175):v(-.516,.786,-.37)).normalize();
  const right=dir.clone().cross(v(0,0,1)).normalize();
  const back=right.clone().cross(dir).normalize();
  const base=new T.Matrix4().makeBasis(right.multiplyScalar(side),dir,back).setPosition(pos);
  arm(b,p,id,side,base);if(left)focus(b,p,id);else wand(b,p,id);
  const hand=b.finish(left?'L':'R');
  hand.add(graspSkin(id,left,p.gem));
  hand.applyMatrix4(base);
  return hand;
}

function rig(id){
  if(!bank.has(id))bank.set(id,[makeSide(id,-1),makeSide(id,1)]);
  return bank.get(id).map(hand=>hand.clone());
}

export function createHands(index){
  const root=new T.Group();
  root.name='First-person hands';
  const [left,right]=rig(index);
  root.add(left,right);
  const tip=new T.Object3D();tip.position.y=wandLength;right.add(tip);
  const focusAnchor=new T.Object3D();focusAnchor.position.y=jewelHeight;left.add(focusAnchor);
  const leftBase=left.quaternion.clone(),rightBase=right.quaternion.clone();
  const rot=new T.Quaternion(),angles=new T.Euler();
  let kick=0;
  function update(time,dt,move,cast){
    const breathing=Math.sin(time*1.76),stride=Math.sin(time*10.5);
    kick=T.MathUtils.damp(kick,clamp(cast,0,1),cast>kick?31:14,dt);
    left.position.copy(leftGrip);right.position.copy(rightGrip);
    left.position.y+=.0027*breathing+.005*move*stride+.005*kick;
    right.position.y+=.002*breathing-.005*move*stride+.008*kick;
    right.position.z-=.041*kick;right.position.x-=.009*kick;
    left.quaternion.copy(leftBase).premultiply(rot.setFromEuler(angles.set(.005*breathing,.013*stride*move,0)));
    right.quaternion.copy(rightBase).premultiply(rot.setFromEuler(angles.set(-.066*kick,.018*kick+.01*stride*move,.009*breathing)));
  }
  return {root,tip,focusAnchor,update,dispose:()=>root.clear()};
}
