import {regalia as asterDress} from './asterRegalia.js';
import {asterHair} from './asterHair.js';
import {regalia as orrenDress} from './orrenRegalia.js';
import {regalia as elaraDress} from './elaraRegalia.js';
import {regalia as ivaraDress} from './ivaraRegalia.js';
import {regalia as sableDress} from './sableRegalia.js';
import {buildWizardWardrobe} from './wizardWardrobe.js';
import * as THREE from 'three';
import scans from './Art/profiles.json';
import {lightFromFocus} from './actorFocus.js';
import {lightWizardFace} from './wizardFace.js';
import {sculptWizardHead} from './wizardSculpt.js';
import {undeadIndices} from './actorLod.js';
import {sculptUndead} from './undeadSculpt.js';
import {applyActorSkinning} from './actorSkinning.js';
import asterAtlas from '../Content/Data/aster.jpg';
import asterRelief from '../Content/Data/aster_normal.jpg';
import elara from '../Content/Data/actor0.jpg';
import orren from '../Content/Data/actor1.jpg';
import ivara from '../Content/Data/actor2.jpg';
import sable from '../Content/Data/actor3.jpg';
import walker from '../Content/Data/actor4.jpg';
import runner from '../Content/Data/actor5.jpg';
import brute from '../Content/Data/actor6.jpg';

import surface0 from '../Content/Data/actor0_normal.jpg';
import surface1 from '../Content/Data/actor1_normal.jpg';
import surface2 from '../Content/Data/actor2_normal.jpg';
import surface3 from '../Content/Data/actor3_normal.jpg';
import undeadDyes from './Art/undead-dyes.json';
import surface4 from '../Content/Data/actor4_normal.jpg';
import surface5 from '../Content/Data/actor5_normal.jpg';
import surface6 from '../Content/Data/actor6_normal.jpg';

const surfaces=[surface0,surface1,surface2,surface3,surface4,surface5,surface6];
const atlases=[elara,orren,ivara,sable,walker,runner,brute];
export const actorImages=id=>id===-1?[asterAtlas,asterRelief]:[atlases[id],surfaces[id]];
const accents=[0x7ce9ff,0xff9256,0x73f5ac,0xcd9aff,0xc0ff3c,0xffbd45,0x9aff49];
const vec=(x,y,z)=>new THREE.Vector3(x,y,z);
const tau=Math.PI*2;
const mix=THREE.MathUtils.lerp;
const clamp=THREE.MathUtils.clamp;
const smooth=(a,b,x)=>THREE.MathUtils.smoothstep(x,a,b);
// Pupil centres measured on each 512 × 1280 photographic albedo.
const eyeScans=[
  {left:248.5,right:270,y:45.5,radius:3.1},
  {left:244.5,right:266,y:49,radius:2.7},
  {left:236,right:259,y:45,radius:3.6}
];
const scansCache=new Map(),materials=new Map(),auras=new Map();
const white=new THREE.Color(0xffffff);

function sample(profile,t) {
  const f=clamp((t-profile[0][0])/(profile.at(-1)[0]-profile[0][0]),0,1)*(profile.length-1);
  const i=Math.min(Math.floor(f),profile.length-2);
  return profile[i].map((x,k)=>mix(x,profile[i+1][k],f-i));
}
function interpolate(t,profile){
  let j=1;
  while(j<profile.length-1 && profile[j][0]<t)j++;
  return mix(profile[j-1][1],profile[j][1],clamp((t-profile[j-1][0])/(profile[j][0]-profile[j-1][0]),0,1));
}
function band(t,mid,width){return Math.exp(-Math.pow((t-mid)/width,2));}

// The lowest point of a tipped boot changes from heel to toe as it rolls
// through a stride. Keep the few extremal vertices of each actual boot.
function bootContacts(geometry,joint,pivot){
  const {position,skinIndex,skinWeight}=geometry.attributes;
  const sole=[],indices=new Set();
  for(let i=0;i<position.count;i++)
    if(position.getY(i)<.145 && skinIndex.getX(i)===joint && skinWeight.getX(i)>.99)
      sole.push(vec(0,0,0).fromBufferAttribute(position,i).sub(pivot));
  for(let pitch=-.9;pitch<1.8;pitch+=.09)for(const roll of [-.18,0,.18]){
    const x=Math.sin(roll),y=Math.cos(pitch)*Math.cos(roll),z=-Math.sin(pitch);
    let lowest=Infinity,index=0;
    for(let i=0;i<sole.length;i++){
      const v=sole[i],height=x*v.x+y*v.y+z*v.z;
      if(height<lowest){lowest=height;index=i;}
    }
    indices.add(index);
  }
  return Array.from(indices,i=>sole[i]);
}

// Front and back scans must split their UVs at the profile. Join only their
// lighting normals so a turned shoulder or cheek retains its rounded edge.
function smoothScanSeams(geometry,seams){
  const normals=geometry.attributes.normal,average=vec(0,0,0),back=vec(0,0,0);
  for(let i=0;i<seams.length;i+=2){
    const a=seams[i],b=seams[i+1];
    average.fromBufferAttribute(normals,a).add(back.fromBufferAttribute(normals,b)).normalize();
    normals.setXYZ(a,average.x,average.y,average.z);
    normals.setXYZ(b,average.x,average.y,average.z);
  }
}

// Each photographic view covers half of an elliptical cross section. The
// front silhouette determines the volume, and rear scanline bounds correct
// for cloth moving slightly between photographs.
function makeRig(id,appearance='wizard') {
  const spec=scans[id],h=spec.h,dead=id>3,giant=id===6,aster=appearance==='aster';
  const joints=[],names={},origins={};
  function joint(name,p,parent) {
    names[name]=joints.length;
    origins[name]=p;
    joints.push({name,position:p.toArray(),parent});
  }
  const midpoint=(part,t)=>{
    const row=sample(spec[part],t);
    return vec(h*(row[1]+row[2])*.5,t*h,0);
  };
  const neck=spec.eye-.071, elbow=dead?.641:.631;
  joint('hips',vec(0,h*.47,0));
  joint('body',vec(0,h*.548,0),'hips');
  joint('head',midpoint('trunk',neck),'body');
  joint('cloak',vec(0,h*.719,-h*.056),'body');
  if(!dead)for(const side of [-1,1]){
    joint('hem'+side,vec(side*.09*h,.405*h,-.095*h),'cloak');
  }
  for(const s of [-1,1]){
    const leg='leg'+s,arm='arm'+s;
    joint('thigh'+s,vec((giant?.093:.067)*s*h,h*.476,0),'hips');
    joint('shin'+s,midpoint(leg,.253),'thigh'+s);
    joint(arm,midpoint(arm,spec.shoulder-.013),'body');
    joint('fore'+s,midpoint(arm,elbow),arm);
  }
  const hand=s=>midpoint('arm'+s,spec['arm'+s][0][0]+.032);
  const casting=hand(-1);
  const focus=hand(1);
  const wandDir=vec(-.06,.77,.64).normalize(),orbDir=vec(.05,.88,.46).normalize();
  const tip=casting.clone().addScaledVector(wandDir,.49);
  const orb=focus.clone().addScaledVector(orbDir,.202);
  if(!dead){
    // Wrist pivots keep the focus, wand and cast origin attached to their hands.
    joint('wrist-1',casting,'fore-1');
    joint('wrist1',focus,'fore1');
  }
  joint('focus',orb,dead?'fore1':'wrist1');
  if(aster)joint('jaw',vec(origins.head.x,h*.921,.008),'head');
  if(dead)joint('jaw',vec(origins.head.x,(spec.eye-.013)*h,.034*h),'head');

  const xyz=[],uv=[],rgb=[],glow=[],skin=[],weights=[],idx=[],patches=[],seams=[];
  function vertex(p,u,v,color,light,a,b=a,w=0){
    const k=glow.length;
    // Shape the whole fitted garment together, including lining and fastenings.
    let x=p.x,z=p.z;
    if(modeledWizard&&(a==='hips'||a==='body'||a==='cloak')){
      const y=p.y/h;
      const belt=smooth(.325,.514,y)*(1-smooth(.545,.721,y));
      const flare=1-smooth(.11,.37,y);
      x*=1-belt*[.138,.075,.122,.176][id]+flare*[.085,.023,.04,-.045][id];
      z*=1-belt*[.11,.04,.12,.135][id];
    }
    xyz.push(x,p.y,z);uv.push(u,v);rgb.push(color.r,color.g,color.b);
    glow.push(light);skin.push(names[a],names[b],0,0);
    const jointMix=Math.round(w*65535);weights.push(65535-jointMix,jointMix,0,0);
    return k;
  }
  function weightsAt(part,t,z,x){
    if(part.startsWith('arm')){
      const s=part.slice(3);
      if(!dead){
        const wrist=spec[part][0][0]+.04;
        if(t<wrist+.018)return ['wrist'+s,'fore'+s,smooth(wrist-.02,wrist+.018,t)];
      }
      return ['fore'+s,part,smooth(elbow-.046,elbow+.039,t)];
    }
    if(part.startsWith('leg')){
      const s=part.slice(3);
      return ['shin'+s,'thigh'+s,smooth(.215,.285,t)];
    }
    if(t>=neck-.012)return ['body','head',smooth(neck-.012,neck+.02,t)];
    if(!dead && t<.75 && z<0 && t>.09){
      const cloak=(1-smooth(.61,.753,t))*smooth(0,.06,-z);
      const hem=smooth(.96,1,cloak)*(1-smooth(.20,.46,t))*smooth(.005,.079,Math.abs(x));
      if(hem>.001)return ['cloak','hem'+(x<0?-1:1),hem];
      return ['hips','cloak',cloak];
    }
    return ['hips','body',smooth(.43,.62,t)];
  }
  function torsoDepth(t,width){
    if(dead) {
      const v=interpolate(t,[[.32,.079],[.46,.080],[.59,.066],[.74,.084],[.81,.069],[.855,.042],[.9,.052],[.95,.059],[.98,.046],[1,.003]]);
      return Math.min(width*(giant?.98:1.21),v*(giant?1.39:1));
    }
    const v=interpolate(t,[[.05,.125],[.16,.13],[.36,.105],[.49,.089],[.61,.06],[.71,.084],[.77,.078],[neck,.051],[spec.eye,.060],[spec.eye+.033,.054],[1,.002]]);

    return Math.min(width*1.10,v);
  }
  const modeledWizard=!dead&&appearance==='wizard',modeledHead=modeledWizard||appearance==='aster',faceCells=[];
  function basePoint(pixelX,pixelY){
    const t=clamp(1-(pixelY-8)/624,0,1),row=sample(spec.trunk,t),radius=Math.max(.001,(row[2]-row[1])*.5);
    const x=(pixelX-256)/624;
    const side=clamp((x-(row[1]+row[2])*.5)/radius,-1,1);
    return vec(x*h,t*h,Math.sqrt(1-side*side)*torsoDepth(t,radius)*h);
  }
  const coreTint=new THREE.Color();
  function bodyPart(part){
    const trunk=part==='trunk',arm=part.startsWith('arm');
    const rows=aster&&arm?spec[part].filter(row=>row[0]>=spec[part][0][0]+.05):modeledWizard&&trunk?spec[part].filter(row=>row[0]>=spec.shoulder+.020 && (id!==0 || row[0]<=.925) && (id!==1 || row[0]<=.963)):spec[part];
    const sides=trunk?(dead?17:24):(dead?9:11);
    const start=glow.length,back=start+rows.length*(sides+1);
    for(let j=0;j<rows.length;j++){
      const row=j*(sides+1);
      seams.push(start+row,back+row+sides,start+row+sides,back+row);
    }
    for(let face=0;face<2;face++){
      const base=glow.length;
      if(dead)patches.push({start:base,rows:rows.length,columns:sides+1,torso:trunk});
      for(let j=0;j<rows.length;j++){
        const [t,l,r,bl,br]=rows[j],radius=Math.max(.001,(r-l)*.5);
        for(let i=0;i<=sides;i++){
          // Around +Z on the front, -Z on the back.
          const angle=(-.5+i/sides+face)*Math.PI, sx=Math.sin(angle), cz=Math.cos(angle);
          const q=.5+.5*sx,x=mix(l,r,q);
          let depth,zc=0,offsetY=0;
          if(trunk){
            depth=torsoDepth(t,radius);
            if(dead)zc+=.045*smooth(.54,.87,t);
            else zc-=.021*(1-smooth(.14,.67,t));
            if(cz>0&&!modeledHead){
              const xx=x-(giant?-.008:0);
              const nose=band(xx,0,.011)*band(t,spec.eye-.021,.017);
              const chin=band(xx,0,.023)*band(t,spec.eye-.06,.016);
              const cheeks=band(Math.abs(xx),.026,.015)*band(t,spec.eye-.014,.02);
              depth+=(.018*nose+.006*chin+.004*cheeks)*cz;
              if(dead && t>.88){
                const eyes=eyeScans[id-4];
                const pixel=256+x*624,ey=1-(eyes.y-8)/624;
                const socket=band(Math.min(Math.abs(pixel-eyes.left),Math.abs(pixel-eyes.right)),0,8);
                depth+=socket*cz*(.0045*band(t,ey+.013,.007)-.007*band(t,ey,.009));
              }
            }
            if(!dead && t<.685){
              const cloth=1-smooth(.36,.685,t);
              depth*=1+cloth*(.064*Math.sin(angle*13+3*t)+.035*Math.sin(angle*19-5*t));
              offsetY=(1-smooth(spec.hem,spec.hem+.061,t))*(.008*Math.sin(angle*7)+.006*Math.sin(angle*13));
            }
          }else if(arm){
            depth=clamp(radius*(dead?.94:.93),.010,giant?.073:.05);
            zc=.015*smooth(.73,.84,t);
          }else{
            depth=clamp(radius*(dead?.97:.93),.014,giant?.075:.054);
            zc=.026*(1-smooth(.025,.102,t));
            depth+=.028*(1-smooth(.03,.10,t));
          }
          const z=zc+cz*depth;
          // Turning exposes the cloth edge. Sample slightly further into its
          // weave at grazing angles to keep stretched edge pixels off camera.
          const safeQ=.5+(q-.5)*(1-.18*(1-Math.abs(cz))**3);
          const sourceX=face===0?mix(l,r,safeQ):mix(br,bl,safeQ);
          const u=(256+624*sourceX)/512;
          const vv=1-(face*640+8+(1-t)*624)/1280;
          const [a,b,w]=weightsAt(part,t,z,x);
          // Grazing angles catch less baked studio light than the two main views.
          const shade=1-.075*Math.pow(1-Math.abs(cz),3);
          coreTint.setRGB(shade,shade,shade);
          vertex(vec(x*h,(t+offsetY)*h,z*h),u,vv,coreTint,0,a,b,w);
          const k=base+j*(sides+1)+i;
          if(i&&j){
            if(trunk && modeledHead && face===0 && t>spec.eye-.13)faceCells.push([k-sides-2,k-sides-1,k,k-1]);
            else idx.push(k-sides-2,k-sides-1,k,k-sides-2,k,k-1);
          }
        }
      }
    }
  }
  if(!dead)bodyPart('trunk');
  if(!dead)for(const part of ['leg-1','leg1','arm-1','arm1'])bodyPart(part);
  const sculptLod=dead?sculptUndead({id,spec,eye:eyeScans[id-4],sample,weightsAt,vertex,indices:idx,joinSeams:seams}):null;
  if(modeledHead)sculptWizardHead(appearance==='aster'?4:id,{basePoint,skullRing:py=>{
    const t=clamp(1-(py-8)/624,0,1),row=sample(spec.trunk,t),radius=(row[2]-row[1])*.5;
    return {x:(row[1]+row[2])*.5*h,y:t*h,rx:radius*h,rz:torsoDepth(t,radius)*h};
  },vertex,faceCells,position:xyz,uv,triangles:idx,faceVertex:(p,u,v)=>{
    const [a,b,w]=weightsAt('trunk',p.y/h,p.z/h,p.x/h);
    return vertex(p,u,v,white,0,a,b,w);
  }});

  if(aster){
    // Bind the lower lip, chin and whiskers to one hinge, preserving the
    // cheek attachments at the temples. Only the lower lip crosses the seam.
    for(let i=0;i<glow.length;i++){
      if(skin[i*4]!==names.head&&skin[i*4+1]!==names.head)continue;
      const y=8+(1-xyz[i*3+1]/h)*624,x=Math.abs(xyz[i*3]),z=xyz[i*3+2];
      const weight=smooth(68.8,72.4,y)*(1-smooth(82,91,y))*smooth(.019,.083,z)*(1-smooth(.033,.078,x));
      if(weight<.001)continue;
      skin[i*4]=names.head;skin[i*4+1]=names.jaw;
      weights[i*4+1]=Math.round(65535*weight);weights[i*4]=65535-weights[i*4+1];
    }
  }
  if(modeledWizard)buildWizardWardrobe({id,h,spec,vertex,indices:idx,weightsAt,sample,torsoDepth});
  else if(!dead){
    // A thickness-modelled capelet sits over the robe at the shoulders.
    // Its camera-facing surface samples the matching panel of the costume.
    const base=glow.length,columns=40,rows=9;
    const binding=[0xa99c77,0xa97648,0x777d4d,0x9e9aa9][id];
    const trimColor=new THREE.Color(binding);
    for(let j=0;j<=rows;j++)for(let i=0;i<=columns;i++){
      const side=i/columns, angle=Math.PI*(.51+.98*side);
      const mid=Math.sin(Math.PI*side);
      const scallop=[.016*Math.cos(2*tau*side),.010*Math.cos(3*tau*side),.019*Math.cos(5*tau*side),.034*Math.sin(tau*side)][id];
      const bottom=[.660,.627,.636,.642][id]+.047*(1-mid)+scallop;
      const top=.754+.025*mid;
      const t=mix(bottom,top,Math.max(0,(j-2)/(rows-2)));
      const [,l,r,bl,br]=sample(spec.trunk,t);
      const cz=Math.cos(angle),sx=Math.sin(angle),q=.5+.5*sx;
      const edge=(1-smooth(.67,top+.01,t))*.008+.003;
      const outset=j===0?.0005:edge;
      const x=mix(l,r,q)+outset*sx;
      const wave=Math.cos(12*angle+2*t)*.003*mid;
      const z=(torsoDepth(t,(r-l)*.5)+outset+wave)*cz-.006;
      const border=j===0||j===1;
      const u=border?.014:(256+624*mix(br,bl,q))/512;
      const vv=border?.994:1-(648+(1-t)*624)/1280;
      const color=border?trimColor:coreTint.setRGB(.96,.96,.96);
      vertex(vec(x*h,t*h,z*h),u,vv,color,border?.075:0,'body');
      const k=base+j*(columns+1)+i;
      if(i&&j)idx.push(k-columns-2,k-columns-1,k,k-columns-2,k,k-1);
    }
  }


  // Small metal and timber attachments share the same material. Their UV is
  // the white swatch reserved in the albedo sheet.
  // Keep the gloved grip when exchanging the focus for a potion or pipe.
  // Boxing cuts at the wrist joint, so these leave with the discarded gloves.
  if(aster)for(const side of [-1,1]){
    const center=side<0?casting:focus,d=side<0?wandDir:orbDir,bone='wrist'+side;
    const across=vec(1,0,0).addScaledVector(d,-d.x).normalize();
    const front=across.clone().cross(d);
    const grip=(length,x,z)=>center.clone().addScaledVector(d,length).addScaledVector(across,x*side).addScaledVector(front,z);
    const hide=0x53345c,shadow=0x20182e;
    const cuff=midpoint('arm'+side,.535),up=cuff.clone().sub(center).normalize();
    ringMesh([grip(-.053,.015,-.011),grip(-.029,.021,-.013),grip(.008,.02,-.016),grip(.037,.014,-.021),cuff],
      [.003,.03,.037,.036,.034],hide,bone,12,0,shadow);
    along(cuff,up,[-.035,-.029,-.009,.016],[.034,.04,.039,.035],shadow,bone,12);
    for(const t of [-.03,-.005])along(cuff,up,[t-.003,t,t+.003],[.039,.042,.039],0xd6ad72,bone,12,.03,0x795442);
    for(let i=0;i<4;i++){
      const t=.031-.021*i,r=i===3?.0095:.0115;
      const curl=[-.88,-.33,.16,.65,1.2,1.78,2.31,2.76,3.02].map(a=>grip(t-.002*Math.sin(a),(.032-.005*a)*Math.cos(a),.027*Math.sin(a)));
      ringMesh(curl,[r,r*1.07,r*1.16,r,r*.94,r,r*.91,r*.72,.001],0x694562,bone,8,.01,shadow);
    }
    ringMesh([grip(.006,-.005,-.026),grip(.038,-.026,-.017),grip(.047,-.03,.011),grip(.038,-.022,.031),grip(.024,-.011,.036),grip(.019,-.008,.035)],
      [.021,.018,.015,.013,.011,.002],0x664361,bone,9,0,shadow);
  }
  const propVertexStart=glow.length;
  function ringMesh(centers,radii,color,bone,segments=10,light=0,patina,swatch){
    const c=new THREE.Color(color),base=glow.length;
    const aged=patina?new THREE.Color(patina):null,mottled=new THREE.Color();
    for(let j=0;j<centers.length;j++){
      const tangent=centers[Math.min(centers.length-1,j+1)].clone().sub(centers[Math.max(0,j-1)]).normalize();
      let axis=vec(1,0,0);
      if(Math.abs(tangent.x)>.9)axis=vec(0,1,0);
      axis.addScaledVector(tangent,-axis.dot(tangent)).normalize();
      const y=tangent.clone().cross(axis);
      for(let i=0;i<=segments;i++){
        const ang=tau*i/segments;
        const p=centers[j].clone().addScaledVector(axis,radii[j]*Math.cos(ang)).addScaledVector(y,radii[j]*Math.sin(ang));
        const hue=aged?mottled.copy(c).lerp(aged,.32+.17*Math.cos(ang*3-j*.8)+.12*Math.sin(ang+j*1.9)):c;
        const u=swatch?(swatch[0]+swatch[2]*Math.cos(ang))/512:.014;
        const v=swatch?1-(swatch[1]+swatch[3]*(2*j/(centers.length-1)-1))/1280:.994;
        vertex(p,u,v,hue,light,bone);
        if(j&&i){const k=base+j*(segments+1)+i;idx.push(k-segments-2,k-segments-1,k,k-segments-2,k,k-1);}
      }
    }
  }
  function along(p,d,lengths,radii,color,bone,count,light,patina,swatch){
    ringMesh(lengths.map(l=>p.clone().addScaledVector(d,l)),radii,color,bone,count,light,patina,swatch);
  }
  if(!dead){
    const stock=aster?0x352539:[0x49352e,0x493023,0x57482f,0x3c2837][id];
    const setting=aster?0xdabb81:[0xad854a,0x947450,0xa09361,0xb3a8b6][id];
    const crystal=aster?0xc389ff:[0x96dfff,0xffab47,0xa4e36c,0xbd8bee][id];
    const wrist='wrist-1',palm='wrist1';
    const outward=d=>vec(1,0,0).addScaledVector(d,-d.x).normalize();
    const wandAcross=outward(wandDir),wandFront=wandAcross.clone().cross(wandDir);
    const across=outward(orbDir),front=across.clone().cross(orbDir);
    const inset=(length,x,z)=>focus.clone().addScaledVector(orbDir,length).addScaledVector(across,x).addScaledVector(front,z);
    const shaft=(length,x,z)=>casting.clone().addScaledVector(wandDir,length).addScaledVector(wandAcross,x).addScaledVector(wandFront,z);

    // A hammered band has two bevels on each side. Its crest still catches
    // a highlight when an arc turns edge-on during a cast.
    function metalArc(center,horizontal,vertical,radius,width,start,end,steps,metal,crescent=false){
      const normal=horizontal.clone().cross(vertical).normalize();
      const colors=[.50,1,.79,.55].map(v=>new THREE.Color(metal).multiplyScalar(v));
      const base=glow.length,thickness=crescent?.0042:.0022;
      const shade=new THREE.Color(),oxide=new THREE.Color(crescent?0x776984:id===0?0x656c4c:0x726254);
      for(let j=0;j<=steps;j++){
        const t=j/steps,a=mix(start,end,t);
        const radial=horizontal.clone().multiplyScalar(Math.cos(a)).addScaledVector(vertical,Math.sin(a));
        const breadth=width*(crescent?Math.sin(Math.PI*t)**.78:1);
        const outer=radius,inner=radius-breadth,mid=(outer+inner)*.5;
        const radii=[inner,mid,outer,mid];
        for(let i=0;i<4;i++){
          const point=center.clone().addScaledVector(radial,radii[i])
            .addScaledVector(normal,(i===1?1:i===3?-1:0)*thickness*(crescent?Math.sin(Math.PI*t):1));
          shade.copy(colors[i]).lerp(oxide,(i===1?.08:.25)*(.9+.7*Math.cos(3*a+.4)));
          // The lunar crescent uses silver relief from Sable's actual shoulder clasp.
          const u=crescent?(302+2.1*Math.cos(a*3)+i*.4)/512:.014;
          const v=crescent?1-(140+3.2*Math.sin(a*2)+i*.7)/1280:.994;
          vertex(point,u,v,shade,.025,palm);
        }
        if(j)for(let i=0;i<4;i++){
          const k=base+4*(j-1),next=(i+1)%4;
          idx.push(k+i,k+4+next,k+4+i,k+i,k+next,k+4+next);
        }
      }
    }

    // Flat facet normals and two depths of pigment give the moving jewel
    // internal contrast at the same layer and draw cost as the handle.
    function cutGem(profile,colors,sides){
      const palette=colors.map(color=>new THREE.Color(color));
      const facetColor=new THREE.Color(),faceTint=new THREE.Color(),offset=vec(0,0,0);
      function point(row,side){
        const [length,radius]=profile[row];
        const ang=tau*(side+(row%2)*.32)/sides;
        return orb.clone().addScaledVector(orbDir,length)
          .addScaledVector(across,radius*Math.cos(ang)).addScaledVector(front,radius*Math.sin(ang));
      }
      function facet(a,b,c,ring,side,triangle){
        const grade=(side*11+ring*5+triangle*7)%17;
        const t=grade/16;
        facetColor.copy(palette[0]).lerp(palette[1],.18+.82*t);
        if(grade>12)facetColor.lerp(palette[2],(grade-12)/5);
        const start=glow.length;
        for(const p of [a,b,c]){
          offset.copy(p).sub(orb);
          const x=offset.dot(across),y=offset.dot(orbDir);
          // The lighter vein lives inside the stone and follows it as it turns.
          const caustic=Math.max(0,1-Math.abs(y+.72*x-.010)/.023);
          faceTint.copy(facetColor).lerp(palette[2],.31*caustic);
          vertex(p,.014,.994,faceTint,.22+.39*t+.66*caustic,'focus');
        }
        idx.push(start,start+1,start+2);
      }
      for(let j=1;j<profile.length;j++)for(let i=0;i<sides;i++){
        const a=point(j-1,i),b=point(j-1,i+1),c=point(j,i+1),d=point(j,i);
        if(profile[j-1][1]>0)facet(a,c,b,j,i,0);
        if(profile[j][1]>0)facet(a,d,c,j,i,1);
      }
    }

    // Engraving on the shaft is raised wire or a live, winding twig.
    function winding(from,to,r0,r1,twist,angle,width,color){
      const points=[],radii=[];
      for(let i=0;i<=12;i++){
        const t=i/12,a=angle+twist*t,r=mix(r0,r1,t);
        points.push(shaft(mix(from,to,t),r*Math.cos(a),r*Math.sin(a)));
        radii.push(mix(width,width*.45,t));
      }
      ringMesh(points,radii,color,wrist,4);
    }
    along(casting,wandDir,[-.073,-.055,.053,.10,.26,.407,.483],[.003,.018,.016,.018,.011,.005,.002],stock,wrist,7,0,0x261f1d);
    for(const dist of [-.042,.068,.106]){
      along(casting,wandDir,[dist-.005,dist,dist+.005],[.017,.021,.017],setting,wrist,7,0,0x615746);
    }
    along(casting,wandDir,[.46,.476,.49],[.003,.0065,0],crystal,wrist,5,1.8);
    along(focus,orbDir,[-.083,-.069,.036,.062,.095,.112],[.003,.016,.015,.019,.015,.027],stock,palm,7,0,0x292223);
    along(focus,orbDir,[.068,.073,.079],[.016,.020,.016],setting,palm,7,0,0x5f514e);

    if(aster){
      // Three talons close around a suspended violet soul. The open spaces
      // show through when the keeper turns his wrist towards the camera.
      const bone=0xceba9f,bronze=0x99734b;
      along(focus,orbDir,[.092,.117,.132,.139],[.019,.04,.052,.041],bronze,palm,12,.02,0x5c4949);
      cutGem([[-.06,0],[-.028,.035],[.008,.04],[.031,.026],[.065,0]],[0x34145c,0x9452fe,0xeacaff],9);
      for(let k=0;k<3;k++){
        const arc=k*tau/3;
        const points=[],radii=[];
        for(let j=0;j<=16;j++){
          const t=j/16,a=arc+.93*t,r=.039+.034*Math.sin(Math.PI*t)-.015*t;
          points.push(inset(.127+.154*t,Math.cos(a)*r,Math.sin(a)*r));
          radii.push(.001+.008*(1-t)+.003*Math.cos(3*Math.PI*t)**2*(1-t));
        }
        ringMesh(points,radii,bone,palm,6,.04,bronze);
        winding(.104,.404,.018,.008,4.1,arc,.0044,bronze);
        ringMesh([shaft(.364,0,0),shaft(.425,.019*Math.cos(arc),.019*Math.sin(arc)),
          shaft(.481,.009*Math.cos(arc),.009*Math.sin(arc))],[.008,.005,.0004],bone,wrist,6,.05,bronze);
      }
      along(casting,wandDir,[.408,.442,.489],[.002,.012,.001],crystal,wrist,7,1.45);
      along(focus,orbDir,[-.122,-.089,-.076],[0,.022,.007],bone,palm,6,.03,bronze);
    }else if(id===0){
      // Three oblique orbits cross over a suspended pale-blue star.
      winding(.115,.447,.016,.004,tau*.85,-.7,.0033,setting);
      cutGem([[-.035,0],[-.024,.026],[.007,.034],[.026,.024],[.035,0]],[0x164469,0x4687a6,0xa3dbde],8);
      const meridian=orbDir.clone().multiplyScalar(.96).addScaledVector(front,.28);
      metalArc(orb,across,meridian,.077,.007,0,tau,20,setting);
      metalArc(orb,front,orbDir,.068,.006,0,tau,16,0x9b753c);
      const ecliptic=orbDir.clone().multiplyScalar(.34).addScaledVector(front,.94);
      metalArc(orb,across,ecliptic,.079,.009,0,tau,18,0xd1a862);
      for(const d of [-.079,.079]){
        const axis=orb.clone().addScaledVector(orbDir,d);
        along(axis,orbDir,[-.009,.001,.01],[.002,.009,.002],setting,palm,6);
      }
    }else if(id===1){
      // Iron lantern, copper feet, a banked coal and a swung carrying loop.
      // The chamber and its lid carry the rubbed engraving of Orren's pauldron.
      const chamber=[184,154,17,15],iron=0xb7b3b3;
      winding(.124,.439,.017,.004,tau*1.15,-1.4,.0036,0xb67f50);
      along(casting,wandDir,[.11,.126,.146],[.003,.016,.002],0xe9722e,wrist,6,.58);
      along(focus,orbDir,[.101,.116,.137,.143],[.022,.046,.052,.046],iron,palm,8,0,0x948e91,chamber);
      along(focus,orbDir,[.141,.147,.151],[.044,.049,.045],setting,palm,8,0,0x5f514e);
      for(let j=0;j<6;j++){
        const a=tau*j/6,x=Math.cos(a),z=Math.sin(a);
        ringMesh([inset(.143,.045*x,.045*z),inset(.214,.051*x,.051*z),inset(.239,.046*x,.046*z)],
          [.004,.003,.005],j%2?0x5a534d:0x926b4d,palm,5);
      }
      along(focus,orbDir,[.233,.242,.253,.267,.273],[.048,.055,.038,.019,.009],iron,palm,8,0,0x948e91,chamber);
      along(focus,orbDir,[.238,.242,.246],[.052,.056,.049],setting,palm,8,0,0x5f514e);
      metalArc(inset(.283,0,0),across,orbDir,.014,.004,0,tau,12,0x9c765c);
      ringMesh([inset(.148,0,0),inset(.164,.003,.002),inset(.182,-.002,0),inset(.200,.005,-.002),inset(.215,.002,0)],
        [.007,.024,.019,.010,0],0xfc6322,'focus',7,.89,0xec3721);
      along(orb,orbDir,[-.038,-.029,-.009],[.012,.023,.001],0xffbd57,'focus',6,1.64);
    }else if(id===2){
      // A living amber-green seed rests inside three uneven willow stems.
      winding(.098,.470,.018,.005,tau*1.92,.12,.0065,0x76834b);
      winding(.111,.442,.014,.005,tau*1.28,2.3,.0044,0x9b8958);
      for(const [d,side] of [[.218,1],[.314,-1]]){
        const p=shaft(d,side*.013,0),bulb=shaft(d+.025,side*.025,.006);
        ringMesh([p,bulb,shaft(d+.046,side*.036,.003)],[.001,.008,.0006],0x78914f,wrist,4);
      }
      cutGem([[-.048,0],[-.026,.025],[.006,.032],[.027,.021],[.049,0]],[0x31521f,0x81a040,0xd2d97a],7);
      for(let j=0;j<3;j++){
        const points=[],radii=[];
        for(let k=0;k<=8;k++){
          const t=k/8,a=tau*j/3+t*(2.2+j*.24),r=.010+.047*Math.sin(Math.PI*t);
          points.push(inset(.110+.158*t,r*Math.cos(a),r*Math.sin(a)));
          radii.push(.0063-.002*t+.0014*Math.sin(3*t+j));
        }
        ringMesh(points,radii,j===1?0x98885f:0x776741,palm,6,0,0x4e5836);
      }
      along(focus,orbDir,[.251,.264,.277],[.009,.013,.001],0x91a456,palm,5,.14);
    }else{
      // An asymmetric silver crescent encloses a suspended amethyst orrery.
      winding(.111,.393,.017,.007,tau*1.21,.15,.0034,setting);
      along(casting,wandDir,[.11,.127,.144],[.014,.020,.012],0x814da4,wrist,7,.32);
      metalArc(orb,across,orbDir,.084,.026,Math.PI*.27,Math.PI*1.73,25,setting,true);
      const tilt=orbDir.clone().multiplyScalar(.23).addScaledVector(front,.973);
      metalArc(orb,across,tilt,.068,.0048,0,tau,18,0x9d8ba5);
      metalArc(orb,front,orbDir,.050,.0043,0,tau,16,0xa795b5);
      cutGem([[-.034,0],[-.022,.023],[.008,.031],[.025,.022],[.037,0]],[0x402451,0x77479b,0xb086c6],8);
      along(focus,orbDir,[-.106,-.093,-.08],[0,.012,.003],0x9762b0,palm,6,.38);
    }

  }

  const g=new THREE.BufferGeometry();
  g.userData.propVertexStart=propVertexStart;
  g.setIndex(idx);
  for(const [name,array,size] of [['position',xyz,3],['color',rgb,3],['aGlow',glow,1]])g.setAttribute(name,new THREE.Float32BufferAttribute(array,size));
  // 16-bit UVs resolve ~1/50 of a source texel. The joint IDs fit in a byte
  // and integer normalized weights retain both influences for CPU picking.
  g.setAttribute('uv',new THREE.Uint16BufferAttribute(uv.map(v=>Math.round(v*65535)),2,true));
  g.setAttribute('skinIndex',new THREE.Uint8BufferAttribute(skin,4));
  g.setAttribute('skinWeight',new THREE.Uint16BufferAttribute(weights,4,true));
  g.computeVertexNormals();smoothScanSeams(g,seams);g.computeBoundingSphere();
  const packedNormals=Int16Array.from(g.attributes.normal.array,v=>Math.round(v*32767));
  g.setAttribute('normal',new THREE.Int16BufferAttribute(packedNormals,3,true));
  g.boundingSphere.radius+=.44;
  const boots=dead?null:[-1,1].map(side=>bootContacts(g,names['shin'+side],origins['shin'+side]));
  return {geometry:g,joints,origins,tip,orb,seams,boots,lod:dead?[1,2,3].map(level=>new THREE.Uint16BufferAttribute(undeadIndices(g,patches,level).concat(sculptLod[level-1]),1)):null};
}

const actorDepth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});
actorDepth.onBeforeCompile=applyActorSkinning;
actorDepth.customProgramCacheKey=()=>'nightward-actor-depth';

function photoMaterial(id,aster=false){
  const key=aster?'aster':id;
  if(materials.has(key))return materials.get(key);
  const loader=typeof document==='undefined'?null:new THREE.TextureLoader();
  const map=loader?.load(aster?asterAtlas:atlases[id])??null;
  const normalMap=loader?.load(aster?asterRelief:surfaces[id])??null;
  if(map){map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;}
  const mat=new THREE.MeshStandardMaterial({map,normalMap,vertexColors:true,side:THREE.DoubleSide,roughness:.85,metalness:0});
  mat.normalScale.set(id>=4?.76:.67,1);
  mat.onBeforeCompile=shader=>{
    applyActorSkinning(shader);
    shader.vertexShader='attribute float aGlow; varying float vGlow;\n'+shader.vertexShader.replace('#include <color_vertex>','#include <color_vertex>\nvGlow=aGlow;');
    const surfaceResponse=`
float costumeGloss=.18;
#ifdef USE_NORMALMAP_TANGENTSPACE
if(normalScale.x>.0001){
  vec3 surfaceData=texture2D(normalMap,vNormalMapUv).rgb;
  vec2 relief=(surfaceData.rg*2.-1.)*normalScale.x;
  float z=sqrt(max(.015,1.-dot(relief,relief)));
  normal=normalize(tbn*vec3(relief,z));
  costumeGloss=mix(costumeGloss,surfaceData.b,normalScale.y);
}
#endif`;
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <normal_fragment_maps>',surfaceResponse+`
if(dot(emissive,vec3(1.))>.0001){
  // Status light catches the silhouette and shoulder, while dark weave,
  // hair and facial features keep their underlying colour and contrast.
  float rim=1.-saturate(dot(normal,normalize(vViewPosition)));
  float response=.045+.80*rim*rim;
  #ifdef USE_MAP
    vec2 shoulder=vec2((vMapUv.x-.35)*6.,(fract((1.-vMapUv.y)*2.)-.25)*7.);
    response+=.27*max(0.,1.-dot(shoulder,shoulder));
  #endif
  vec3 pigment=clamp(vec3(.24)+1.6*diffuseColor.rgb,vec3(.24),vec3(.95));
  totalEmissiveRadiance*=response*pigment;
}`)
      .replace('#include <lights_physical_fragment>',`
roughnessFactor=mix(.94,.21,costumeGloss);
metalnessFactor=.70*smoothstep(.48,.83,costumeGloss);
#include <lights_physical_fragment>`);
    shader.fragmentShader='varying float vGlow;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*(.11+vGlow);');
  };
  if(id>=4){
    const eyes=eyeScans[id-4],light=new THREE.Color(accents[id]);
    const baseShader=mat.onBeforeCompile;
    mat.onBeforeCompile=shader=>{
      baseShader(shader);
      // Use the photographed eyelid and iris positions. The pupil stays
      // dark inside the luminous rim, including when the head turns.
      const iris=`
#ifdef USE_MAP
if (vMapUv.y>0.939 && vMapUv.y<0.982 && vMapUv.x>0.406 && vMapUv.x<0.59) {
  vec2 px=vec2(vMapUv.x*512.,(1.-vMapUv.y)*1280.);
  float center=px.x<${((eyes.left+eyes.right)/2).toFixed(2)}?${eyes.left.toFixed(2)}:${eyes.right.toFixed(2)};
  vec2 eye=(px-vec2(center,${eyes.y.toFixed(2)}))/vec2(${eyes.radius.toFixed(2)},${(eyes.radius*.71).toFixed(2)});
  float radius=length(eye);
  float soft=max(.15,min(1.,fwidth(radius)));
  float socket=1.-smoothstep(1.,3.05,length(eye*vec2(.9,.72)));
  // Phosphorescence scatters into the two orbital ridges. The lit skin
  // keeps its photographed veins and the pupil remains distinct up close.
  vec2 orbital=eye*vec2(.23,.15)+vec2(0.,.21);
  float halo=max(0.,1.-dot(orbital,orbital));
  diffuseColor.rgb*=1.-0.30*socket;
  totalEmissiveRadiance+=vec3(${light.r.toFixed(4)},${light.g.toFixed(4)},${light.b.toFixed(4)})*halo*halo*(.018+.60*diffuseColor.rgb);
  float iris=(1.-smoothstep(.86-soft*.4,1.+soft,radius))*smoothstep(.17,.38+soft*.45,length(eye*vec2(1.55,1.)));
  float glint=1.-smoothstep(.06,.27+soft*.25,length(eye+vec2(.32,.33)));
  totalEmissiveRadiance+=vec3(${light.r.toFixed(4)},${light.g.toFixed(4)},${light.b.toFixed(4)})*(2.4*iris+.08*socket)+glint*1.8;
}
#endif
`;
      shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n'+iris);
    };
    mat.customProgramCacheKey=()=>'nightward-photographic-eyes-'+id;
  }
  materials.set(key,mat);return mat;
}

function glowTexture(){
  const n=48,data=new Uint8Array(n*n*4);
  for(let i=0;i<n*n;i++){
    const x=((i%n)+.5)*2/n-1,y=(Math.floor(i/n)+.5)*2/n-1;
    const a=Math.pow(Math.max(0,1-Math.hypot(x,y)),3);
    data.set([255,255,255,255*a],i*4);
  }
  const map=new THREE.DataTexture(data,n,n);map.magFilter=THREE.LinearFilter;map.needsUpdate=true;
  return map;
}
const auraMap=glowTexture();
function halo(anchor,id,size){
  if(!auras.has(id))auras.set(id,new THREE.SpriteMaterial({map:auraMap,color:accents[id],blending:THREE.AdditiveBlending,transparent:true,depthWrite:false,toneMapped:false}));
  const s=new THREE.Sprite(auras.get(id));s.scale.setScalar(size);anchor.add(s);return s;
}

// Angles are authored in degrees. Each key describes the casting shoulder
// (lift, spread), elbow bend, wrist pitch/roll, focus-arm lift/spread, torso
// twist and knee bend. The rig supplies secondary motion between these keys.
const gestures = {
  thrust: {
    gather: [-8,32,42,-24,-42,27,8,-24,0.045],
    strike: [46,3,-48,79,18,11,25,21,0.008],
    follow: [28,-5,-30,57,29,15,19,15,0.012]
  },
  cut: {
    gather: [42,-21,19,-29,53,16,22,-39,0.06],
    strike: [35,47,-45,63,-48,28,-18,35,0.014],
    follow: [18,59,-26,31,-61,19,-10,41,0.022]
  },
  seal: {
    gather: [27,-19,33,-13,28,34,-19,-14,0.047],
    strike: [60,16,-29,41,-13,58,18,8,0.055],
    follow: [47,26,-18,28,-23,49,27,10,0.043]
  },
  gather: {
    gather: [42,39,13,-28,-47,41,47,-13,0.04],
    strike: [40,-26,16,46,52,46,-27,18,0.071],
    follow: [36,-16,29,26,62,47,-18,21,0.045]
  },
  circle: {
    gather: [52,25,30,-31,48,26,-16,-24,0.031],
    strike: [48,-11,-23,54,-26,42,13,22,0.014],
    follow: [30,-19,-5,29,-46,29,20,26,0.017]
  },
  hammer: {
    gather: [79,23,40,-42,19,56,9,-27,0.016],
    strike: [12,-1,-37,67,-20,19,31,26,0.107],
    follow: [-2,-12,-21,48,-35,8,36,30,0.081]
  },
  bless: {
    gather: [-4,-15,46,-9,34,7,-18,-9,0.066],
    strike: [55,27,3,30,-34,64,32,9,0.004],
    follow: [66,35,1,27,-40,70,35,15,0.009]
  },
  evade: {
    gather: [25,-29,39,-17,54,24,-25,-41,0.092],
    strike: [40,41,-30,51,-29,6,44,34,0.054],
    follow: [24,55,-15,35,-41,-4,51,41,0.036]
  }
};
const spellKinds=['bolt','burst','chain','cone','drain','pierce','nova','freeze','ward','heal','storm','repel','sentry','haste','vortex','meteor','curse','sanctuary'];
// Each spell retains a recognizable release direction within its gesture family.
const spellGestures={
  bolt:['thrust',0,0], burst:['thrust',7,9], chain:['circle',17,19],
  cone:['cut',15,0], drain:['gather',-6,10], pierce:['thrust',-11,19],
  nova:['cut',-12,19], freeze:['seal',15,-9], ward:['seal',0,0],
  heal:['bless',0,0], storm:['circle',-12,11], repel:['seal',-12,18],
  sentry:['gather',14,9], haste:['circle',8,-13], vortex:['gather',13,11],
  meteor:['hammer',0,0], curse:['circle',-16,-15], sanctuary:['bless',-16,12]
};
// Derive each release from the gesture appropriate to the object being
// conjured. Angles control the shoulder arc and wrist drive in degrees.
const signatureGestures=[
  [null,['seal',-8,6],['gather',17,5],['circle',-17,14],['hammer',11,-12],
   ['hammer',-12,17],['thrust',-4,23],['bless',19,-8],['circle',23,-11],['seal',15,12]],
  [null,['seal',-17,8],['thrust',4,22],['seal',6,-13],['circle',-13,12],
   ['hammer',2,23],['gather',-20,14],['thrust',-18,4],['cut',20,-5],['bless',-14,17]],
  [null,['bless',9,5],['gather',-11,15],['bless',-14,-8],['thrust',-12,17],
   ['circle',-16,12],['seal',16,-9],['cut',20,11],['hammer',-8,-9],['gather',22,9]],
  [null,['cut',-16,7],['gather',-14,-5],['circle',17,-9],['thrust',9,17],
   ['seal',-21,4],['circle',-19,8],['bless',15,-8],['gather',17,11],['cut',25,18]]
]
const rad=Math.PI/180;
// Shoulder-led, weighted, focus-led and close-to-body casting styles.
const schoolMotion=[
  {size:1, arc:15, roll:10, off:9, turn:1.02, sink:.87},
  {size:1.12, arc:-5, roll:-12, off:-6, turn:1.19, sink:1.30},
  {size:.95, arc:8, roll:5, off:23, turn:.79, sink:.92},
  {size:.91, arc:-18, roll:24, off:4, turn:1.22, sink:1.11}
];
const gaitPaces=[1,1.7,2.65,3.75,5];
// Radians per second, thigh swing, knee lift, arm pump, body lean and hip lift.
const gaits=[
  [5.0,.36,.50,.13,.045,.019],
  [6.9,.49,.69,.23,.092,.027],
  [8.9,.66,.85,.41,.159,.039],
  [10.8,.84,1.04,.60,.238,.054],
  [12.6,1.01,1.20,.78,.305,.069]
];
function gaitAt(pace,out){
  let end=1;
  while(end<gaitPaces.length-1 && pace>gaitPaces[end])end++;
  const a=end-1,f=clamp((pace-gaitPaces[a])/(gaitPaces[end]-gaitPaces[a]),0,1);
  for(let i=0;i<out.length;i++)out[i]=mix(gaits[a][i],gaits[end][i],f);
}

// Reuse the rig's positions, indices, skin weights, UVs and texture atlas.
// Each wardrobe uses just one extra vertex-color buffer, shared across slots.
const wornGeometry=new Map();
const wardrobes=[
  {coat:[.69,.91,.68],skin:[.89,.99,.83]},   // stained olive
  {coat:[1.19,.76,.58],skin:[1.02,.86,.76]}, // rust and ochre
  {coat:[.69,.87,1.15],skin:[.87,.94,1.03]}, // faded field blue
  {coat:[.96,.69,.79],skin:[1.04,.86,.90]},  // washed oxblood
  {coat:[1.18,1.06,.82],skin:[1.02,.98,.82]},// weathered canvas
  {coat:[.70,.72,.74],skin:[.93,.96,1.03]}   // soot-stained gray
];
function slotHash(slot,salt){
  let bits=Math.imul(slot+1,0x9e3779b9)^salt;
  bits=Math.imul(bits^(bits>>>16),0x21f0aaad);
  bits=Math.imul(bits^(bits>>>15),0x735a2d97);
  return ((bits^(bits>>>15))>>>0)/4294967296;
}
function wardrobeCoverage(id,geometry){
  if(geometry.userData.wardrobeCoverage)return geometry.userData.wardrobeCoverage;
  const width=32,height=80,grid=atob(undeadDyes[id-4]);
  const uv=geometry.attributes.uv,coverage=new Uint8Array(uv.count*2);
  for(let i=0;i<uv.count;i++){
    const x=clamp(uv.getX(i)*width-.5,0,width-1),y=clamp((1-uv.getY(i))*height-.5,0,height-1);
    const ix=Math.floor(x),iy=Math.floor(y),nextX=Math.min(ix+1,width-1),nextY=Math.min(iy+1,height-1);
    const a=grid.charCodeAt(iy*width+ix),b=grid.charCodeAt(iy*width+nextX);
    const c=grid.charCodeAt(nextY*width+ix),d=grid.charCodeAt(nextY*width+nextX);
    const interp=(p,q,r,s)=>Math.round(17*mix(mix(p,q,x-ix),mix(r,s,x-ix),y-iy));
    coverage[2*i]=interp(a>>4,b>>4,c>>4,d>>4);
    coverage[2*i+1]=interp(a&15,b&15,c&15,d&15);
  }
  geometry.userData.wardrobeCoverage=coverage;
  return coverage;
}
function weatheredRig(id,base,wardrobe){
  const key=id*wardrobes.length+wardrobe;
  if(wornGeometry.has(key))return wornGeometry.get(key);
  const copy=new THREE.BufferGeometry();
  copy.setIndex(base.index);
  for(const [name,attr] of Object.entries(base.attributes))copy.setAttribute(name,attr);
  copy.boundingSphere=base.boundingSphere;
  const coords=base.attributes.position,color=base.attributes.color,coverage=wardrobeCoverage(id,base);
  // Half floats retain dyes above 1.0 and share their buffers at all distances.
  const rgba=new THREE.Float16BufferAttribute(new Uint16Array(coords.count*3),3);
  const {coat,skin}=wardrobes[wardrobe],height=scans[id].h,side=wardrobe%2===0?1:-1;
  for(let i=0;i<coords.count;i++){
    const y=coords.getY(i)/height,x=coords.getX(i)/height;
    const tatteredEdge=.43+x*side*.28+.015*(wardrobe%3);
    // The drawn garment boundaries keep dye off the brute's iron and bare chest,
    // and off the runner's gold emblems, bones, straps and luminous eyes.
    const fabric=coverage[2*i]/255,exposed=coverage[2*i+1]/255;
    const sleeveDirt=smooth(.035,.135,x*side)*smooth(.51,.64,y)*(1-smooth(.79,.86,y));
    const hemDirt=1-smooth(.015,.080,Math.abs(y-tatteredEdge));
    const dirt=1-(.20*sleeveDirt+.13*hemDirt)*(.24+.76*fabric);
    const baseTone=(1-fabric-exposed)*dirt,coatTone=fabric*dirt,skinTone=exposed*dirt;
    rgba.setXYZ(i,color.getX(i)*(baseTone+coat[0]*coatTone+skin[0]*skinTone),
      color.getY(i)*(baseTone+coat[1]*coatTone+skin[1]*skinTone),
      color.getZ(i)*(baseTone+coat[2]*coatTone+skin[2]*skinTone));
  }
  copy.setAttribute('color',rgba);
  wornGeometry.set(key,copy);
  return copy;
}

// Movement profiles are evaluated before foot planting. The weight transfer
// and trailing cloth respond to each stride without changing gameplay speed.
const asterMotion={dress:asterDress,cadence:8.01,reach:.59,lift:.71,sway:.014,tilt:.024,turn:.127,breath:1.76};
const wizardMotion=[
  {dress:elaraDress,cadence:9.22,reach:.55,lift:.69,sway:.014,tilt:.022,turn:.14,breath:1.85},
  {dress:orrenDress,cadence:8.64,reach:.61,lift:.74,sway:.027,tilt:.041,turn:.10,breath:1.63},
  {dress:ivaraDress,cadence:10.45,reach:.53,lift:.86,sway:.018,tilt:.029,turn:.15,breath:1.94},
  {dress:sableDress,cadence:9.85,reach:.50,lift:.62,sway:.010,tilt:.016,turn:.084,breath:1.66},
];
function actor(id,fixedPhase=null,slot=null,appearance='wizard') {
  const key=appearance==='wizard'?id:appearance+id;
  if(!scansCache.has(key))scansCache.set(key,makeRig(id,appearance));
  const {geometry,joints,origins,tip:wandPoint,orb,seams,boots,lod}=scansCache.get(key),dead=id>=4;
  const root=new THREE.Group();root.name=(dead?'undead':'wizard')+id;
  // Each figure has its own animated material values, while sharing the
  // atlas, shader program, skeleton geometry and GPU buffers with its cohort.
  const aster=appearance==='aster';
  const template=photoMaterial(id,aster),surface=template.clone();
  surface.onBeforeCompile=template.onBeforeCompile;
  surface.customProgramCacheKey=template.customProgramCacheKey;
  const individual=dead&&slot!==null;
  const wardrobe=individual?Math.floor(slotHash(slot,0x211f31)*wardrobes.length):0;
  const wardrobeGeometry=individual?weatheredRig(id,geometry,wardrobe):geometry;
  const body=new THREE.SkinnedMesh(wardrobeGeometry,surface);
  body.customDepthMaterial=actorDepth;
  if(individual){
    let colorIndices;
    // The moon and sun shadow maps resolve about 4–5 cm per texel. A
    // shadow-only index buffer retains a bent knee, chin or lifted arm there.
    // Three has already captured the geometry in its shadow pass callback.
    // Swap its index for this draw and restore it before the next draw.
    body.onBeforeShadow=(_renderer,_mesh,_camera,_shadowCamera,drawGeometry)=>{
      colorIndices=drawGeometry.index;
      drawGeometry.setIndex(lod[2]);
    };
    body.onAfterShadow=(_renderer,_mesh,_camera,_shadowCamera,drawGeometry)=>{
      drawGeometry.setIndex(colorIndices);
    };
  }
  body.castShadow=true;body.receiveShadow=true;body.boundingSphere=geometry.boundingSphere.clone();root.add(body);
  const bones={};
  for(const {name,position,parent} of joints){
    const b=new THREE.Bone();b.name=name;b.position.set(...position);
    if(parent)b.position.sub(origins[parent]);
    (parent?bones[parent]:body).add(b);bones[name]=b;
  }
  const skeleton=new THREE.Skeleton(Object.values(bones));body.bind(skeleton);
  const tip=new THREE.Object3D(),joint=dead?'head':'wrist-1';
  if(dead){
    const {h}=scans[id],eyes=eyeScans[id-4];
    const eye=1-(eyes.y-8)/624,cx=((eyes.left+eyes.right)*.5-256)/624;
    tip.position.set(cx*h,eye*h,(id===6?.127:.101)*h);
  }else tip.position.copy(wandPoint);
  tip.position.sub(origins[joint]);bones[joint].add(tip);
  const wand=dead?null:halo(tip,id,.24);
  if(!dead)lightFromFocus(body,halo(bones.focus,id,.39),wand);
  const animateFace=dead?null:lightWizardFace(surface,appearance==='aster'?4:id,scans[id].h);
  const focusAnchor=dead?tip:bones.focus;
  const motion=aster?asterMotion:appearance==='wizard'&&!dead?wizardMotion[id]:null;
  const hair=aster?asterHair({bones,origins,h:scans[id].h}):null;
  const costume=motion?.dress?.({bones,origins,root,h:scans[id].h,tip,focusAnchor});
  const phase=fixedPhase??(individual?slotHash(slot,0x54db1c):Math.random())*tau;
  const list=individual?(slotHash(slot,0x244d27)-.5)*2:0;
  const guardedSide=individual&&slotHash(slot,0x872e3e)>.5?1:-1;
  const elbowSet=individual?slotHash(slot,0x374a1b):0;
  const cadVariation=individual?mix(.92,1.08,slotHash(slot,0x4547b9)):1;
  const bent=individual?slotHash(slot,0x7a2b53):0;
  const hitch=individual?.16+.63*slotHash(slot,0x499c8a):0;
  const searchPeriod=individual?mix(2.7,5.8,slotHash(slot,0x63ac05)):4;
  let poseClock=phase,undeadYaw=root.rotation.y,turnLead=0;
  const demeanor=Math.sin(phase*1.71);
  if(dead && fixedPhase===null){
    // Small independent differences in stature and gait break formation.
    body.scale.set(1+.046*demeanor,1+.024*Math.cos(phase),1+.051*Math.sin(phase));
  }
  let stride=phase,speed=0,flinch=0,frost=0;
  const tone=dead?.96+.055*Math.sin(phase):1, warmth=dead?.055*Math.cos(phase):0;
  function status(stun=0,hex=0,hurt=0){
    frost=clamp(stun*5,0,1);flinch=clamp(hurt*7.15,0,1);
    const marked=clamp(hex*3,0,1)*(1-frost);
    surface.color.setRGB(tone+warmth-.40*frost+.09*marked,tone+.08*frost-.35*marked,tone-warmth+.25*frost+.29*marked);
    surface.emissive.setRGB(.02*frost+.056*marked+.225*flinch,.13*frost+.013*marked+.049*flinch,.21*frost+.10*marked+.017*flinch);
  }
  status();
  const gait=new Float32Array(6), pose=new Float32Array(9);
  const style=aster?{size:.96,arc:10,roll:14,off:16,turn:1.08,sink:.79}:schoolMotion[id];
  let voice=0,word=0;
  function speak(amplitude){voice=clamp(amplitude,0,1);}
  let gesture=spellGestures.bolt, stage=0, progress=0;
  let lastYaw=root.rotation.y,clothTurn=0,clothTrail=0;
  const clothWeight=dead?1:[.87,1.28,1.03,.73][id];
  let cloakX=0,cloakZ=0,paceNow=id===5?2.65:1.7;
  const basePace=paceNow;
  function castPose(kind,nextStage,phase01,slot=0){
    if(dead)return;
    const selected=typeof kind==='number'?spellKinds[kind]:kind;
    gesture=signatureGestures[id]?.[slot]??spellGestures[selected]??spellGestures.bolt;
    stage=nextStage===1||nextStage===2?nextStage:0;
    progress=clamp(phase01||0,0,1);
  }
  function castMotion(dt) {
    const [name,arc,accent]=gesture, clip=gestures[name];
    let gather=0,release=0,carry=0,tracing=0,snap=0;
    if(stage===1){
      const settle=smooth(0,.65,progress);
      const flick=smooth(.78,1,progress);
      gather=settle*(1-flick);release=flick;
      tracing=Math.sin(Math.PI*progress)*settle;
      snap=band(progress,.91,.09);
    }else if(stage===2){
      const follow=smooth(0,.34,progress);
      const relax=1-smooth(.26,1,progress);
      release=(1-follow)*relax;carry=follow*relax;
      snap=(1-smooth(0,.24,progress))*.38;
    }
    const strength=gather+release+carry;
    for(let i=0;i<pose.length;i++)pose[i]=clip.gather[i]*gather+clip.strike[i]*release+clip.follow[i]*carry;
    const swirl=name==='circle'||name==='gather';
    const roll=tracing*Math.sin(progress*tau*(swirl?1.22:.53));
    const flourish=tracing*Math.cos(progress*tau*(swirl?1.22:.53));
    const drive=pose[0]*style.size+roll*(swirl?23:7)+accent*release;
    const spread=pose[1]+style.arc*gather+arc*(release+carry)+flourish*(swirl?18:4);
    const off=pose[5]+style.off*strength;
    const turn=pose[7]*style.turn;
    const bend=pose[8]*style.sink;
    const right=bones['arm-1'],wandElbow=bones['fore-1'],wrist=bones['wrist-1'];
    const left=bones.arm1,focusElbow=bones.fore1,focusWrist=bones.wrist1;
    right.rotation.x-=rad*drive;
    right.rotation.z-=rad*spread;
    right.rotation.y+=rad*(-.24*turn+roll*7);
    wandElbow.rotation.x-=rad*pose[2];
    wandElbow.rotation.z+=rad*(.21*spread+.26*turn);
    wrist.rotation.set(rad*(pose[3]+18*snap),rad*(.31*spread+roll*12),rad*(pose[4]+style.roll*strength+roll*18));
    left.rotation.x-=rad*off;
    left.rotation.z+=rad*(pose[6]+flourish*9);
    left.rotation.y+=rad*(.34*turn-.2*pose[6]);
    focusElbow.rotation.x+=rad*(.30*off-24*gather-8*tracing);
    focusElbow.rotation.z+=rad*(.17*pose[6]+9*roll);
    focusWrist.rotation.set(rad*(off*.31-12*gather),rad*(19*tracing+turn*.26),rad*(pose[6]*.43+18*roll));
    bones.body.rotation.y+=rad*turn*.84;
    bones.body.rotation.x+=rad*(6*gather-4*release+9*carry);
    bones.body.rotation.z+=rad*(-.19*turn-5*tracing);
    bones.hips.position.x+=.019*turn/30;
    bones.hips.position.z+=.026*(release+carry)-.014*gather;
    bones.hips.position.y-=bend;
    bones.hips.rotation.y+=rad*.30*turn;
    bones.head.rotation.y-=rad*.67*turn;
    bones.head.rotation.x+=rad*(-7*gather+3*release);
    // Both feet retain their gait; the casting knee absorbs extra weight.
    bones['thigh-1'].rotation.x-=bend*2.8;
    bones['shin-1'].rotation.x+=bend*5.5;
    bones.thigh1.rotation.x-=bend*1.3;
    bones.shin1.rotation.x+=bend*2.7;
    const trail=1-Math.exp(-dt*8);
    cloakX+=(rad*(.14*drive+7*snap)-cloakX)*trail;
    cloakZ+=(rad*(-.27*turn-5*tracing)-cloakZ)*trail;
    // The lower cloak trails the rib cage and keeps its weight over the feet.
    bones.cloak.rotation.y=-rad*turn*.51;
    bones.cloak.rotation.x+=cloakX;
    bones.cloak.rotation.z+=cloakZ;
    bones.focus.rotation.y+=rad*(60*gather-85*release+50*roll);
    return strength;
  }
  // The simulation applies melee damage on the first active attack frame.
  // Strike at that instant, then follow through and let the opposite arm recover.
  let lastAttack=0,strikingSide=demeanor<0?-1:1;
  const limbs=[-1,1].map(side=>{
    const thigh=bones['thigh'+side],shin=bones['shin'+side];
    const hipHeight=origins['thigh'+side].y,kneeHeight=origins['shin'+side].y;
    return {side,thigh,shin,arm:bones['arm'+side],fore:bones['fore'+side],hem:bones['hem'+side],
      rest:thigh.position.clone(),hipHeight,kneeHeight,anchor:dead?vec(0,0,0):null};
  });
  const soles=limbs.map(limb=>({bone:limb.shin,local:vec(0,-limb.kneeHeight+.007,.032)}));
  const bootSpace=dead?null:new THREE.Matrix4();
  let motionX=root.position.x,motionZ=root.position.z,groundPace=0,groundCorrection=0;
  function plantWizard(dt,wave){
    const dx=root.position.x-motionX,dz=root.position.z-motionZ;
    motionX=root.position.x;motionZ=root.position.z;
    const distance=Math.hypot(dx,dz);
    const travel=dt>0 && distance<dt*10?distance/dt:0;
    groundPace=THREE.MathUtils.damp(groundPace,travel,9,dt);
    groundCorrection=0;
    if(dt<=0 || speed<.003)return;
    let floor=Infinity;
    bones.hips.updateMatrix();
    for(let i=0;i<limbs.length;i++){
      const {thigh,shin}=limbs[i];
      thigh.updateMatrix();shin.updateMatrix();
      const e=bootSpace.multiplyMatrices(bones.hips.matrix,thigh.matrix).multiply(shin.matrix).elements;
      let foot=Infinity;
      for(const v of boots[i]){
        const y=e[1]*v.x+e[5]*v.y+e[9]*v.z+e[13];
        if(y<foot){foot=y;soles[i].local.copy(v);}
      }
      floor=Math.min(floor,foot);
    }
    // Only a real sprint has a short aerial phase. Focused and normal walks
    // keep a support shoe on the ground throughout the transfer of weight.
    const flight=.041*smooth(5.25,6.8,groundPace)*smooth(.72,1,Math.abs(wave));
    groundCorrection=clamp(floor-.003-flight,-.045,.24)*smooth(0,.10,speed);
    bones.hips.position.y-=groundCorrection;
  }
  const footProbe=dead?vec(0,0,0):null;
  const plantedSpace=dead?new THREE.Matrix4():null;
  function ankleInHips(limb,out){
    const {thigh,shin,kneeHeight}=limb;
    thigh.updateMatrix();shin.updateMatrix();
    return out.set(0,-kneeHeight+.007,.032).applyMatrix4(shin.matrix).applyMatrix4(thigh.matrix);
  }
  function melee(attack){
    if(attack>lastAttack+.19)strikingSide=-strikingSide;
    lastAttack=attack;
    if(attack<=0)return;
    const contact=smooth(.45,.97,attack);
    const hook=Math.sin(Math.PI*(1-attack))*smooth(.015,.34,attack);
    const lift=Math.sin(Math.PI*(1-attack)*1.6)*smooth(.02,.42,attack);
    const mass=id===6?1.32:id===5?.83:1;
    const s=strikingSide;
    bones.hips.updateMatrix();
    for(const limb of limbs){
      ankleInHips(limb,limb.anchor).applyMatrix4(bones.hips.matrix);
    }
    bones.hips.position.x+=s*(.019*contact+.012*hook)*mass;
    bones.hips.position.y-=(.031*contact+.012*hook)*mass;
    bones.hips.position.z+=(.05*contact+.013*hook)*mass;
    const pivot=s*(-.16*contact+.10*hook),roll=s*(.052*contact-.035*hook);
    bones.hips.rotation.y+=pivot;
    bones.hips.rotation.z+=roll;
    bones.body.rotation.y+=s*(-.31*contact+.20*hook);
    bones.body.rotation.x+=(.18*contact-.084*hook)*mass;
    bones.body.rotation.z-=s*(.082*contact+.037*hook);
    bones.head.rotation.x+=.069*contact-.037*hook;
    bones.head.rotation.y-=s*(-.19*contact+.14*hook);
    const {arm,fore}=limbs[(s+1)/2],opposite=limbs[(1-s)/2];
    arm.rotation.set(arm.rotation.x-(.48*contact+.17*hook),
      arm.rotation.y-s*(.20*contact-.11*hook),arm.rotation.z+s*(.31*contact-.23*hook));
    fore.rotation.set(fore.rotation.x+(.54*contact-.42*hook),fore.rotation.y,fore.rotation.z+s*.16*lift);
    opposite.arm.rotation.set(opposite.arm.rotation.x+(.26*contact-.14*hook),opposite.arm.rotation.y,
      opposite.arm.rotation.z-s*.11*contact);
    opposite.fore.rotation.x-=.27*contact;
    bones.hips.updateMatrix();
    plantedSpace.copy(bones.hips.matrix).invert();
    for(const limb of limbs){
      const {side,thigh,shin}=limb;
      const knee=(side===s?.12:.071)*contact*mass;
      thigh.rotation.x-=knee;shin.rotation.x+=knee;
      thigh.rotation.y-=pivot;thigh.rotation.z-=roll;
      // Hold each sole at its locomotion position while the knees absorb
      // the pelvis shift. The moving root remains controlled by collision.
      const planted=limb.anchor.applyMatrix4(plantedSpace);
      ankleInHips(limb,footProbe);
      thigh.position.add(planted.sub(footProbe));
    }
  }
  function update(time,dt,move,cast,pace=basePace,jumpHeight=0){
    if(individual)poseClock+=dt;
    const t=individual?poseClock:time+phase;
    speed+=(clamp(move||0,0,1)-speed)*Math.min(1,dt*14);
    const attack=clamp(cast||0,0,1);
    if(dead){
      const targetPace=Number.isFinite(pace)?clamp(pace,1,5):basePace;
      paceNow+= (targetPace-paceNow)*(1-Math.exp(-dt*9));
      gaitAt(paceNow,gait);
    }
    const run=dead?smooth(1.55,4.7,paceNow):0;
    const cadence=dead?gait[0]*(id===6?.91:id===5?1.045:1)*cadVariation:(motion?.cadence??9.8);
    stride+=dt*(1-frost)*cadence*(.19+.81*speed);
    // Compress the swing on the dragging side and prolong its support phase.
    // The bias fades as the creature runs. A full cycle still takes one stride.
    const legPhase=individual?stride+guardedSide*hitch*(1-run)*Math.cos(stride):stride;
    const wave=Math.sin(legPhase),step=wave*speed,bounce=Math.abs(step),cosStride=Math.cos(legPhase);
    bones.hips.position.copy(origins.hips);
    bones.hips.position.y+=(dead?gait[5]:.032)*bounce+.0045*Math.sin(t*(motion?.breath??2.5));
    bones.hips.position.x=dead?cosStride*speed*mix(.030,.012,run):cosStride*speed*(motion?.sway??0);
    bones.hips.rotation.x=0;
    bones.hips.rotation.y=step*(dead?mix(.102,.23,run):(motion?.turn??.115));
    bones.hips.rotation.z=dead?-cosStride*speed*mix(.065,.029,run):-cosStride*speed*(motion?.tilt??0);
    bones.body.rotation.y=step*(dead?-mix(.13,.27,run):-.141)+(dead?.063*Math.sin(t*3.1):attack*.16);
    bones.body.rotation.x=dead?.05+speed*gait[4]+.045*Math.sin(t*3.3)*(1-run)+attack*.12:.045*speed-.035*attack;
    bones.body.rotation.z=(dead?(.043-.022*run)*cosStride:step*.021)+flinch*.10*demeanor;
    bones.body.rotation.x-=flinch*.12;
    bones.head.rotation.set(-bones.body.rotation.x*(dead?.50:.59),.075*Math.sin(t*1.62),dead?.083*Math.sin(t*2.5)*(1-run):.016*Math.cos(t*1.8));
    // The resting asymmetry resolves before contact so attack reach and timing stay consistent.
    const habit=individual?(1-smooth(.1,.72,attack))*(1-.56*run):0;
    bones.body.rotation.z+=habit*list*.052;
    bones.head.rotation.z+=habit*list*.12;
    bones.head.rotation.y+=habit*list*.083;
    if(individual){
      const yaw=root.rotation.y;
      const delta=Math.atan2(Math.sin(yaw-undeadYaw),Math.cos(yaw-undeadYaw));
      undeadYaw=yaw;
      const rate=dt>0?clamp(delta/dt,-4,4):0;
      turnLead+=((dt>0?rate:0)-turnLead)*(1-Math.exp(-9*dt));
      // The eyes lead a turn. Between steps a cautious walker looks aside
      // and lingers, while the rest of its weight stays on the planted leg.
      const moment=t/searchPeriod,beat=Math.floor(moment),progress=moment-beat;
      const glance=Math.sin(beat*1.79+phase)*(smooth(.05,.31,progress)-smooth(.62,.89,progress));
      const resting=habit*(1-.92*speed);
      bones.jaw.rotation.x=.045+.036*Math.sin(t*3.4+phase)+.24*attack;
      bones.head.rotation.y+=glance*resting*(.33+.31*bent)+turnLead*.105*(1-attack);
      bones.head.rotation.x+=resting*(.055+.104*bent)+habit*.037*Math.sin(t*1.41+phase);
      bones.body.rotation.x+=habit*(bent-.36)*.22;
      bones.body.rotation.y+=.12*glance*resting+turnLead*.035*(1-attack);
      bones.body.rotation.z+=habit*guardedSide*.047*Math.sin(legPhase-.73)*speed;
    }
    for(const {side:s,thigh,shin,arm,fore,rest} of limbs){
      const toeOff=Math.max(0,s*cosStride);
      const dragging=dead&&s===guardedSide ? 1-(.16+.20*hitch)*(1-run):1;
      thigh.position.copy(rest);
      thigh.rotation.set(.022+s*step*(dead?gait[1]*dragging:(motion?.reach??.56)),0,dead?s*(.03+.037*speed*(1-run)):0);
      shin.rotation.set(.031+speed*toeOff*(dead?gait[2]*dragging:(motion?.lift??.78)),0,0);
      const armX=dead?-.82+.22*s*demeanor+s*wave*gait[3]*speed+.31*run*speed+.09*(1-run)*s:-.32-s*step*.197+.027*Math.sin(t*2.06)-attack*(s<0?.39:.15);
      const armY=dead?-s*(.15+.066*cosStride) : 0;
      const armZ=dead?-s*(.37-.19*run+.105*Math.sin(t*2.9+s)*(1-run)):-s*(.037+attack*.065);
      const foreX=dead?-.51-.14*s*demeanor+.09*Math.cos(stride+s)-.42*run*speed:-.77+.066*Math.cos(t*1.85)-attack*(s<0?.21:.12);
      const shoulder=habit*(s===guardedSide?1:-.55);
      arm.rotation.set(armX-shoulder*(.13+.42*elbowSet),armY,armZ-s*shoulder*.16);
      fore.rotation.set(foreX-shoulder*(.12+.31*elbowSet),fore.rotation.y,s*shoulder*.11);
    }
    if(dead && speed>.005){
      // Keep the stance foot on the floor. Hip and knee rotations otherwise
      // shorten both legs at mid-stride and make a fast runner float.
      let floor=Infinity;
      for(const limb of limbs){
        const thigh=limb.thigh.rotation.x,ankle=thigh+limb.shin.rotation.x;
        const hip=limb.hipHeight,knee=limb.kneeHeight;
        const foot=hip+(knee-hip)*Math.cos(thigh)-knee*Math.cos(ankle)
          -Math.max(.068*Math.sin(ankle),-.035*Math.sin(ankle));
        floor=Math.min(floor,foot);
      }
      const flight=run*.035*Math.max(0,(Math.abs(wave)-.7)/.3);
      bones.hips.position.y-=speed*clamp(floor-flight,-.055,.31);
    }
    if(dead)melee(attack);
    if(!dead){
      bones.cloak.rotation.x=.02+speed*(.085+.024*Math.sin(stride*2))+.006*Math.cos(t*2.4);
      bones.cloak.rotation.z=.012*Math.sin(t*1.91)+.018*step;
      bones.focus.rotation.y=t;
      bones.focus.position.y=orb.y-origins.wrist1.y+.005*Math.sin(t*3.3);
      const gestureStrength=castMotion(dt);
      if(jumpHeight>0){
        // Draw up the knees in flight, then extend the legs toward the landing.
        const tuck=smooth(0,.65,jumpHeight);
        for(const {side,thigh,shin} of limbs){
          thigh.rotation.x=mix(thigh.rotation.x,side<0?-.69:-.42,tuck);
          shin.rotation.x=mix(shin.rotation.x,side<0?1.03:.76,tuck);
        }
        groundCorrection=0;
      }else plantWizard(dt,wave);
      // The lining and the outer hem settle after a stop or a change of bearing.
      // No per-frame vertices or additional material passes are needed.
      const yaw=root.rotation.y-lastYaw;
      const angularSpeed=dt>0?clamp(Math.atan2(Math.sin(yaw),Math.cos(yaw))/dt,-5,5):0;
      lastYaw=root.rotation.y;
      clothTurn=THREE.MathUtils.damp(clothTurn,angularSpeed,6/clothWeight,dt);
      clothTrail=THREE.MathUtils.damp(clothTrail,speed,3.4/clothWeight,dt);
      for(const {side:s,hem} of limbs){
        const ripple=Math.sin(stride*1.9+s*.72)*clothTrail;
        hem.rotation.x=clothTrail*.125+(.031*ripple+.017*clothTurn*s)/clothWeight;
        hem.rotation.y=-clothTurn*.081*clothWeight+.047*clothTrail*s;
        hem.rotation.z=s*.028*clothTrail+.018*ripple;
      }
      if(aster){
        // The quieter left shoulder cradles the focus. Aster sizes up his
        // opponent over a tucked chin, then straightens into the release.
        const rest=(1-gestureStrength)*(1-speed*.68);
        const breath=Math.sin(t*1.76),shift=Math.sin(t*.86);
        word=THREE.MathUtils.damp(word,voice,voice>word?42:23,dt);
        bones.jaw.rotation.x=.108*word;
        bones.body.rotation.x+=rest*(.068+.016*breath)-.047*attack;
        bones.body.rotation.y+=rest*(.15+.038*shift);
        bones.body.rotation.z-=rest*.029;
        bones.head.rotation.y-=rest*.151;
        bones.head.rotation.x+=rest*(.016-.021*breath)-word*.031;
        bones.head.rotation.z+=rest*(.049+.027*shift);
        bones.arm1.rotation.z+=rest*.17;
        bones.fore1.rotation.x-=rest*(.32+.051*breath);
        bones['arm-1'].rotation.z-=rest*.12;
        bones['fore-1'].rotation.x+=rest*(.18+.057*shift);
        bones['wrist-1'].rotation.z+=rest*.19;
      }
      animateFace(time,gestureStrength,word);
      costume?.update({time,t,dt,speed,stride,step,attack,gesture:gestureStrength,jumpHeight});
      wand.scale.setScalar(.23+.027*Math.cos(t*5.3)+.25*attack+.31*gestureStrength);
    }
  }
  function panicPose(t){
    const look=1.2*smooth(.02,.23,t)-2.4*smooth(.34,.6,t)+1.2*smooth(.72,.93,t)
    const fear=1-smooth(.9,1.35,t)
    bones.head.rotation.y+=look
    bones.head.rotation.x-=fear*(.18+.05*Math.sin(38*t))
    bones.body.rotation.y+=.31*look
    bones.body.rotation.x+=.23*(1-fear)
    if(bones.jaw)bones.jaw.rotation.x+=.5*fear
    for(const {side,arm,fore} of limbs){
      arm.rotation.z-=side*fear*(.44+.09*Math.cos(24*t))
      fore.rotation.x-=.76*fear
    }
  }
  function ascend(f){
    bones.head.rotation.x-=.42*f
    bones.body.rotation.x-=.09*f
    for(const {side,arm,fore} of limbs){
      arm.rotation.set(mix(arm.rotation.x,-.13,f),arm.rotation.y*(1-f),mix(arm.rotation.z,side*1.34,f))
      fore.rotation.set(mix(fore.rotation.x,-.12,f),0,side*.09*f)
    }
  }
  function screamPose(progress){
    const stretch=smooth(.015,.23,progress)*(1-smooth(.66,1,progress))
    bones.head.rotation.x-=stretch*.63
    if(bones.jaw)bones.jaw.rotation.x+=stretch*.55
    bones.body.rotation.x-=stretch*.19
    for(const {side,arm,fore} of limbs){
      arm.rotation.z-=side*stretch*.46
      fore.rotation.x-=stretch*.17
    }
  }
  function breachPose(stage,progress,time){
    if(stage===2){
      const beat=time*5.4+phase;
      for(const {side,arm,fore} of limbs){
        const rake=(1+Math.sin(beat+side*1.6))*.5;
        arm.rotation.x=-.83-rake*.86;
        fore.rotation.x=-.18-(1-rake)*.60;
        arm.rotation.z=-side*(.14+.11*rake);
      }
      bones.body.rotation.x=.18+.10*Math.cos(beat*2);
      return;
    }
    // Reach and load the elbows, lead with one knee, then extend into the landing.
    const t=clamp(progress,0,1);
    const weight=smooth(0,.19,t)*(1-smooth(.80,1,t));
    const crest=smooth(.12,.46,t)*(1-smooth(.53,.87,t));
    bones.body.rotation.x=mix(bones.body.rotation.x,.32+.36*crest,weight);
    bones.head.rotation.x-=.20*weight;
    for(const {side,arm,fore,thigh,shin} of limbs){
      const lead=side===guardedSide;
      const knee=lead?crest:smooth(.32,.59,t)*(1-smooth(.65,.92,t));
      arm.rotation.x=mix(arm.rotation.x,-1.58+1.4*smooth(.23,.69,t),weight);
      arm.rotation.z=mix(arm.rotation.z,-side*.26,weight);
      fore.rotation.x=mix(fore.rotation.x,-.18-.64*crest,weight);
      thigh.rotation.x=mix(thigh.rotation.x,-.25-1.19*knee,weight);
      thigh.rotation.z+=side*.22*knee;
      shin.rotation.x=mix(shin.rotation.x,.27+1.36*knee,weight);
    }
  }
  let currentLod=0;
  function setProjection(focalPixels,view,cameraPosition,resolution=1){
    const at=root.position,worldHeight=scans[id].h*root.scale.y*body.scale.y;
    let depth=-(view[2]*at.x+view[6]*(at.y+worldHeight*.5)+view[10]*at.z+view[14]);
    if(depth<.001)depth=at.distanceTo(cameraPosition);
    const pixels=worldHeight*focalPixels/Math.max(.001,depth-worldHeight*.18);
    // At long range the moving normal relief is less than one output pixel.
    // Blend out the response across the transition, then skip its texture tap.
    const relief=smooth(105,192,pixels);
    surface.normalScale.set(.76*relief,relief);
    // Once adaptive resolution steps down, simplify distant silhouettes
    // a little earlier. Keep the full rig and all nearby facial relief.
    const detail=pixels/(1+Math.max(0,.92-resolution)*1.8);
    const next=detail>(currentLod===0?173:201)?0:detail>(currentLod===2?91:77)?1:2;
    if(next===currentLod)return;
    currentLod=next;
    if(next===0){body.geometry=wardrobeGeometry;return;}
    // Each wardrobe keeps its colour buffer; all six share a species' index
    // buffers and vertex data. No geometry rebuild when passing an LOD boundary.
    const levels=wardrobeGeometry.userData.lod || (wardrobeGeometry.userData.lod=[]);
    if(!levels[next]){
      const reduced=new THREE.BufferGeometry();
      for(const [key,attribute] of Object.entries(wardrobeGeometry.attributes))reduced.setAttribute(key,attribute);
      reduced.setIndex(lod[next-1]);reduced.boundingSphere=wardrobeGeometry.boundingSphere;
      levels[next]=reduced;
    }
    body.geometry=levels[next];
  }
  let saddleRobe;
  function ride(seatHeight,bodyYaw,aimYaw){
    costume?.ride?.(!!seatHeight);
    if(!seatHeight){body.geometry=geometry;return;}
    if(!saddleRobe){
      // The robe parts over the rider's knees, and the back hem spans the croup.
      // Only the rider owns this fitted mesh; the party keeps the walking costume.
      saddleRobe=geometry.clone();
      const p=saddleRobe.attributes.position,skin=saddleRobe.attributes.skinIndex,h=scans[id].h;
      for(let i=0;i<p.count;i++){
        const bone=joints[skin.getX(i)].name;
        if(!['hips','cloak','hem-1','hem1'].includes(bone))continue;
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
        const drape=1-smooth(.22*h,.54*h,y);
        if(!drape)continue;
        const side=clamp(x/.23,-1,1),rear=clamp(-z/.18,0,1),front=clamp(z/.16,0,1);
        p.setXYZ(i,x*(1-.16*drape)+side*.18*drape,
          y+drape*(.22+.12*rear+.25*front*(1-Math.abs(side))),
          z+drape*(.19*front-.38*rear));
      }
      // Rebuild in float precision. Accumulating into the packed Int16 normal
      // attribute rounds small facial triangles to zero and blackens the face.
      saddleRobe.deleteAttribute('normal');
      saddleRobe.computeVertexNormals();smoothScanSeams(saddleRobe,seams);saddleRobe.computeBoundingSphere();
    }
    body.geometry=saddleRobe;
    bones.hips.position.y+=groundCorrection;groundCorrection=0;
    root.position.y=seatHeight-origins.hips.y+.025;
    root.rotation.y=bodyYaw;
    const turn=Math.atan2(Math.sin(aimYaw-bodyYaw),Math.cos(aimYaw-bodyYaw));
    bones.hips.rotation.set(-.055,0,0);
    bones.body.rotation.y+=clamp(turn,-1.39,1.39);
    bones.head.rotation.y+=clamp(turn-bones.body.rotation.y,-.37,.37);
    for(const {side,thigh,shin} of limbs){
      thigh.rotation.set(-.90,0,side*.68);
      shin.rotation.set(1.29,0,-side*.64);
    }
  }
  update(0,0,0,0);
  return {root,tip,focusAnchor,soles,update,speak,status,castPose,breachPose,screamPose,panicPose,ascend,ride,setProjection:individual?setProjection:null,dispose:()=>{hair?.dispose();costume?.dispose();saddleRobe?.dispose();skeleton.dispose();surface.dispose();}};
}
export function createAster(){return actor(1,null,null,'aster');}
export function createWizard(index,appearance='wizard'){return actor(index,null,null,appearance);}
export function createZombie(type,slot=0){return actor(4+type,null,slot);}

// Load future enemy atlases and uniforms while the loading screen is visible.
// The shared geometry survives these temporary skeletons.
export function prepareUndead(scene,types){
  const previews=types.map(type=>{
    const id=4+type,preview=createZombie(type,0);
    const geometry=scansCache.get(id).geometry;
    for(let palette=0;palette<wardrobes.length;palette++)weatheredRig(id,geometry,palette);
    const body=preview.root.children[0];
    body.material=photoMaterial(id);
    body.frustumCulled=false;
    preview.root.position.y=-1000;
    scene.add(preview.root);
    return preview;
  });
  return ()=>{
    for(const preview of previews){preview.root.removeFromParent();preview.dispose();}
  };
}

// Deterministic casting-ready pose used by the native mesh exporter.
export function createExportPose(index,appearance='wizard'){
  const result=actor(index,0,null,appearance);
  if(index>=4)return result;
  const mesh=result.root.children[0], joints=mesh.skeleton.bones;
  // Native actors group each arm and hand together. In the idle export pose
  // the wrist rotation is neutral, so both sets of vertices share the forearm.
  const geometry=mesh.geometry.clone(), idx=geometry.attributes.skinIndex;
  const native=joints.map((joint,i)=>{
    if(joint.name.startsWith('hem'))return joints.findIndex(b=>b.name==='cloak');
    if(joint.name==='wrist-1')return joints.findIndex(b=>b.name==='fore-1');
    if(joint.name==='wrist1')return joints.findIndex(b=>b.name==='fore1');
    return i;
  });
  for(let i=0;i<idx.array.length;i++)idx.array[i]=native[idx.array[i]];
  mesh.geometry=geometry;
  const dispose=result.dispose;
  result.dispose=()=>{geometry.dispose();dispose();};
  return result;
}
