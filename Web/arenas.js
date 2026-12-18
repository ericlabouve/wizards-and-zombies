import * as THREE from 'three';
import {corruption} from './orreryHeight.js'
import {seaSeals} from './seaSeals.js'
import {depthsSky} from './depthsSky.js'
import {shoreMap} from './orreryRoutes.js'
import {orrerySky} from './orrerySky.js'
import {strandSky} from './strandSky.js'
import {strandWreck} from './strandWreck.js'
import {shoreWater} from './shoreWater.js'
import {orreryPalace} from './orreryPalace.js'
import {orreryTide} from './orreryTide.js'
import {consoleView} from './graphics.js'
import layouts from './endlessMaps.js';
import {breachCameraBlocks,breachFrame,breachWards,dragonGate,furnaceArcs,roamingPortal} from './breachArt.js';
import {woodlandParts} from './woodlandTrees.js';
import {fallenLeaves} from './groundDebris.js';
import {outdoorSoil,forestTrailWear} from './outdoorSoil.js';
import {moonwell} from './moonwell.js';
import {fieldstone, foliageCard} from './sceneryGeometry.js';

import abbeyFloor from './Art/abbey-floor.jpg';
import abbeyFloorNormal from './Art/abbey-floor-normal.jpg';
import abbeyHorizon from './Art/abbey-horizon.jpg';
import {basalt,mountPyre} from './mountPyre.js';
import forestFloor from './Art/forest-floor.jpg';
import forestFloorNormal from './Art/forest-earth.webp';
import forestHorizon from './Art/forest-horizon.jpg';
import stoneWall from './Art/stone-wall.jpg';
import stoneWallNormal from './Art/stone-wall-normal.jpg';
import rustyIron from './Art/rusty-iron.jpg';
import rustyIronNormal from './Art/rusty-iron-normal.jpg';
import treeBark from './Art/tree-bark.jpg';
import treeBarkNormal from './Art/tree-bark-normal.jpg';
import carvedStone from './Art/carved-stone.jpg';
import carvedStoneNormal from './Art/carved-stone-normal.jpg';
import foliageAtlas from './Art/foliage.png';
import forestSchist from './Art/forest-schist.jpg';
import forestSchistNormal from './Art/forest-schist-normal.jpg';

export const maps = layouts;

const themes = [
  {fog: 0x415263, key: 0xb2caef, fill: 0x9caec4, ground: 0x4e5362,
   floor: 0xb4c2d4, stone: 0xbcc1c5, dark: 0x797c80, trim: 0xc1b9a6, metal: 0xb59c7b,
   light: 0xffa45c, glass: 0x9cc5c4, shadow: 0x666c72, paving: abbeyFloor, relief: abbeyFloorNormal, horizon: abbeyHorizon},
  {fog: 0x7e4a4b, key: 0xffcc97, fill: 0xa7b6ef, ground: 0x9b3626,
   floor: 0xc9c2b9, stone: 0xada397, dark: 0x85817c, trim: 0xc7b8a3, metal: 0xa99682,
   light: 0xff721c, glass: 0xf58b43, shadow: 0x79716e, paving: forestSchist, relief: forestSchistNormal},
  {fog: 0x29424c, key: 0xbdd5d7, fill: 0x92a9bb, ground: 0x424d3c,
   floor: 0xb4c4bb, stone: 0xb1b8ab, dark: 0x898b81, trim: 0xbdb8a3, metal: 0xaa987c,
   light: 0x83d8b7, glass: 0x93bfa4, shadow: 0x777d75, paving: forestFloor, relief: forestFloorNormal, horizon: forestHorizon}
];

const tau = Math.PI * 2;
const up = new THREE.Vector3(0, 1, 0);


function makeCanvas(size) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  return canvas.getContext('2d');
}

const loader = new THREE.TextureLoader();
function texture(url, color = true, repeat = 1) {
  const map = loader.load(url);
  map.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  map.anisotropy = 4;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.setScalar(repeat);
  return map;
}

function skyDome(scene, theme) {
  const panorama = texture(theme.horizon);
  panorama.wrapS = THREE.MirroredRepeatWrapping;
  panorama.wrapT = THREE.ClampToEdgeWrapping;
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false,
    uniforms: {landscape: {value: panorama}, mist: {value: new THREE.Color(theme.fog)}},
    vertexShader: `
      varying vec3 dir;
      void main(){
        dir=position;
        gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position.z=gl_Position.w;
      }`,
    fragmentShader: `
      varying vec3 dir;
      uniform sampler2D landscape;
      uniform vec3 mist;
      void main(){
        vec3 ray=normalize(dir);
        vec2 uv=vec2(atan(ray.x,-ray.z)/3.14159+.5,asin(ray.y)/1.01+.23);
        vec3 col=texture2D(landscape,uv).rgb;
        col=mix(col,vec3(.008,.013,.020),smoothstep(.91,1.65,uv.y));
        col=mix(col,mist,.04+.2*(1.-smoothstep(-.09,.16,ray.y)));
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`
  }));
  sky.renderOrder = -100;
  sky.frustumCulled = false;
  scene.add(sky);
  return panorama;
}

// Walls and ironwork share the same texel density across differently scaled pieces.
function surface(albedo, normal, roughness, metalness, worldScale) {
  const material = new THREE.MeshStandardMaterial({
    map: texture(albedo), normalMap: texture(normal, false), roughness, metalness,
    normalScale: new THREE.Vector2(0.86, 0.86)
  });
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 worldSurface;\n'+shader.vertexShader;
    shader.fragmentShader = 'varying vec3 worldSurface;\n'+shader.fragmentShader;
    if(albedo!==forestSchist)shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      float lum=dot(diffuseColor.rgb, vec3(.2126,.7152,.0722));
      diffuseColor.rgb=mix(vec3(lum),diffuseColor.rgb,${(albedo===stoneWall||albedo===carvedStone)?'.19':'.83'});
      float stain=(.5+.5*sin(worldSurface.x*1.7+worldSurface.z*.9+sin(worldSurface.y*2.7)))*(.5+.5*sin(worldSurface.z*3.3-worldSurface.x*2.9+sin(worldSurface.x*4.)));
      diffuseColor.rgb*=1.-.29*stain;
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.68,.81,.62),smoothstep(.2,.73,stain)*exp(-worldSurface.y*.55));`);
    shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>', `
      #include <uv_vertex>
      vec3 wp=(instanceMatrix*vec4(position,1.)).xyz;
      vec3 wn=abs(normalize(mat3(instanceMatrix)*(normal/max(vec3(.00001),vec3(
        dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),
        dot(instanceMatrix[1].xyz,instanceMatrix[1].xyz),
        dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz))))));
      vec2 projected = wn.y>max(wn.x,wn.z)?wp.xz:(wn.x>wn.z?wp.zy:wp.xy);
      worldSurface=wp;
      vMapUv = ${albedo===forestSchist ? 'uv * max(.30,(length(instanceMatrix[0].xyz)+length(instanceMatrix[2].xyz))*.24) + fract(instanceMatrix[3].xz*.171)' : (albedo===treeBark||albedo===carvedStone) ? 'uv * vec2(max(.5,length(instanceMatrix[0].xyz)*1.64),max(.5,length(instanceMatrix[1].xyz)*.91))' : 'projected * '+worldScale.toFixed(3)};
      vNormalMapUv = vMapUv;`);
  };
  material.customProgramCacheKey = () => String(worldScale);
  return material;
}

function hangingStandard() {
  const cloth = new THREE.PlaneGeometry(1,1,18,22);
  const positions = cloth.attributes.position;
  for (let i=0;i<positions.count;i++) {
    const x=positions.getX(i), y=positions.getY(i), drop=.5-y;
    const fray=.19*(.5+.5*Math.sin(x*98))*(.5+.5*Math.sin(x*47+1.5));
    positions.setXYZ(i,x+.036*drop*Math.sin(drop*6),y+drop**8*(fray+.17*Math.abs(x)),
      .067*Math.sin(x*18+.65*drop)+.033*Math.sin(x*32+drop*2));
  }
  cloth.computeVertexNormals();
  const ctx=makeCanvas(256);
  ctx.fillStyle='#4f2229';
  ctx.fillRect(0,0,256,256);
  for(let i=0;i<256;i++){
    ctx.fillStyle=i%2?'#8b737121':'#170e142d';
    ctx.fillRect(i,0,1,256);
    if(i%3===0)ctx.fillRect(0,i,256,1);
  }
  ctx.strokeStyle='#bc956366';
  ctx.lineWidth=2;
  ctx.strokeRect(12,5,232,245);
  ctx.strokeRect(18,5,220,237);
  ctx.translate(128,107);
  for(let j=0;j<8;j++){
    ctx.rotate(tau/8);
    ctx.beginPath();
    ctx.moveTo(0,-12);
    ctx.quadraticCurveTo(-12,-24,0,-47);
    ctx.quadraticCurveTo(10,-27,0,-12);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(0,0,29,0,tau);
  ctx.stroke();
  const color=new THREE.CanvasTexture(ctx.canvas);
  color.colorSpace=THREE.SRGBColorSpace;
  return {cloth, material:new THREE.MeshStandardMaterial({map:color,roughness:.99,side:THREE.DoubleSide})};
}

function gnarledLimb(endRadius, flare, sides, rings) {
  // The downward-facing base is buried in the terrain or the preceding fork.
  // Keep a top cap for exposed branch ends and remove the hidden base triangles.
  const geo = new THREE.CylinderGeometry(endRadius, 0.5, 1, sides, rings);
  const baseCap = geo.groups[2];
  geo.setIndex(Array.from(geo.index.array.slice(0,baseCap.start)));
  geo.clearGroups();
  const positions = geo.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
    const t = y + 0.5, angle = Math.atan2(z,x);
    const furrow = 1 + 0.095 * Math.cos(angle * 7 + t * 2.7) + flare * Math.exp(-t * 6) * (0.3 + Math.cos(angle * 5));
    positions.setXYZ(i, x * furrow + Math.sin(t * Math.PI) * 0.085, y, z * furrow + Math.sin(t * Math.PI) * 0.075);
  }
  geo.computeVertexNormals();
  return geo;
}

// Flames and their smoke use camera-facing quads in one draw per arena.
function hearths(scene, fires) {
  const material = new THREE.ShaderMaterial({
    uniforms: {t: {value:0}}, transparent:true, depthWrite:false,
    vertexShader:`
      varying vec2 vUv;
      varying float phase;
      void main(){
        vUv=uv;
        vec3 origin=instanceMatrix[3].xyz;
        phase=origin.x*2.87+origin.z*.87;
        vec4 view=modelViewMatrix*vec4(origin,1.);
        view.xy+=position.xy*vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:`
      varying vec2 vUv;
      varying float phase;
      uniform float t;
      float hash(vec2 p){return fract(sin(dot(p,vec2(12.9,73.8)))*43758.5453);}
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main(){
        float y=vUv.y, x=vUv.x-.5;
        float n=noise(vec2(x*7.+phase,y*5.-t*3.7))*.65+noise(vec2(x*19.,y*14.-t*6.1+phase))*.35;
        x+=(sin(y*7.-t*2.+phase)*.09+(n-.5)*.38)*y;
        float body=(.38-abs(x)*1.25-y*.43+n*.29)*3.;
        float density=smoothstep(.06,.56,body)*smoothstep(0.,.07,y)*(1.-smoothstep(.8,1.,y));
        vec3 fire=mix(vec3(.5,.055,.009),vec3(2.9,.6,.055),smoothstep(.13,.7,body));
        fire=mix(fire,vec3(3.6,2.2,.8),smoothstep(.59,1.3,body)*(1.-y));
        gl_FragColor=vec4(fire,density);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const mesh=new THREE.InstancedMesh(new THREE.PlaneGeometry(),material,fires.length);
  for(const [i,fire] of fires.entries())mesh.setMatrixAt(i,fire);
  mesh.frustumCulled=false;
  scene.add(mesh);
  return time=>{material.uniforms.t.value=time;};
}

// Build in local coordinates, then submit one draw per geometry and material pair.
function architecture(scene, theme) {
  const forms = {
    box: new THREE.BoxGeometry(),
    trunk: gnarledLimb(0.25, 0.38, 10, 3),
    limb: gnarledLimb(0.073, 0.09, 7, 2),
    pipe: new THREE.CylinderGeometry(0.5,0.5,1,16),
    boiler: new THREE.SphereGeometry(0.5,18,10),
    rivet: new THREE.SphereGeometry(0.5,8,4),
    link: new THREE.TorusGeometry(0.5,0.033,4,12),
    prism: new THREE.CylinderGeometry(0.5, 0.5, 1, 8),
    taper: new THREE.CylinderGeometry(0.29, 0.5, 1, 7),
    peak: new THREE.ConeGeometry(0.5, 1, 7),
    rock: fieldstone(.4),
    slab: fieldstone(2.7),
    pebble: new THREE.IcosahedronGeometry(.5),
    shard: new THREE.OctahedronGeometry(0.5),
    hoop: new THREE.TorusGeometry(0.5, 0.028, 4, 22)
  };
  if(theme===themes[1])forms.basalt=basalt();
  const woods=theme===themes[2] ? woodlandParts() : null;
  if(woods)Object.assign(forms,woods.forms);
  const carved = surface(carvedStone, carvedStoneNormal, 0.83, 0.015, 0.36);
  const stone = surface(stoneWall, stoneWallNormal, 0.88, 0.025, 0.31);
  const iron = surface(rustyIron, rustyIronNormal, 0.63, 0.33, 0.54);
  const bark = surface(treeBark, treeBarkNormal, 0.92, 0.015, 0.52);
  const forestRock = theme!==themes[0] ? surface(forestSchist,forestSchistNormal,.84,.01,.47) : carved;
  const windTime={value:0};
  const leaves = new THREE.MeshLambertMaterial({map: texture(foliageAtlas), alphaTest: 0.42, side: THREE.DoubleSide});
  if(theme===themes[2]){
    leaves.onBeforeCompile=shader=>{
      shader.uniforms.windTime=windTime;
      shader.vertexShader='uniform float windTime;\n'+shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 anchor=instanceMatrix[3].xyz;
        float phase=.38*anchor.x+.27*anchor.z;
        float blade=position.y+.5;
        float gust=sin(windTime*1.47+phase)+.31*sin(windTime*2.52+phase*1.9+position.x);
        transformed.x+=.043*blade*blade*gust;
        transformed.z+=.071*blade*gust;
      `);
    };
  }
  for (const [i,type] of ['oak','dryOak','fern','ivy'].entries()) forms[type]=foliageCard(i);
  const standard=theme===themes[0] ? hangingStandard() : null;
  if(standard)forms.banner=standard.cloth;
  if(theme===themes[2]){
    const moon=new THREE.Shape();
    moon.moveTo(.42,.49);
    moon.bezierCurveTo(-.78,.58,-.83,-.64,.44,-.46);
    moon.bezierCurveTo(-.24,-.32,-.32,.22,.42,.49);
    forms.crescent=new THREE.ExtrudeGeometry(moon,{depth:.10,bevelEnabled:true,
      bevelSegments:2,bevelSize:.019,bevelThickness:.012,curveSegments:18});
  }
  const luminous = new THREE.MeshBasicMaterial();
  const batches = new Map();
  const world = new THREE.Matrix4();
  const helper = new THREE.Object3D();
  const points = [], fires = [];
  function flame(x,y,z,w,h) {
    const center=new THREE.Vector3(x,y+h/2,z).applyMatrix4(world);
    fires.push(new THREE.Matrix4().makeScale(w,h,1).setPosition(center));
  }
  function local(x, z, yaw, draw) {
    const previous = world.clone();
    world.multiply(new THREE.Matrix4().makeRotationY(yaw).setPosition(x, 0, z));
    draw();
    world.copy(previous);
  }
  function part(form, color, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0, lit = false) {
    const outcrop = form==='rock' || form==='slab';
    if(outcrop){
      if(Math.max(w,h,d)<.56)form='pebble';
      else if((Math.round((x+world.elements[12])*3.73+(z+world.elements[14])*2.17)&1)===1)form='slab';
    }
    if(form==='boiler' && Math.max(w,h,d)<.25)form='rivet';
    if(form==='hoop' && Math.max(w,h)<.7)form='link';
    const wood = form === 'trunk' || form === 'limb';
    const leaf = ['oak', 'dryOak', 'fern', 'ivy'].includes(form);
    const material = form==='basalt'?forestRock:woods?.materials[form] ?? (form==='banner' ? standard.material : leaf ? leaves : lit ? luminous : outcrop ? forestRock : color === theme.metal || form === 'hoop' || form === 'link' || form === 'boiler' || form === 'rivet' || form === 'pipe' ? iron :
      wood || color === 0x52413d || color === 0x503540 || color === 0x523640 || color === 0x422e3b ? bark : color === theme.trim || form === 'prism' ? carved : stone);
    const key = form + material.id;
    if (!batches.has(key)) batches.set(key, {form, lit, material, instances: []});
    helper.position.set(x, y, z);
    helper.scale.set(w, h, d);
    if (rx.isQuaternion) helper.quaternion.copy(rx);
    else helper.rotation.set(rx, ry, rz);
    helper.updateMatrix();
    const tint = new THREE.Color(material === bark ? 0xf0e7d5 : outcrop && theme===themes[2] ? 0xd8d9c9 : color).multiplyScalar(lit ? 1.35 : 1.12);
    batches.get(key).instances.push([helper.matrix.clone().premultiply(world), tint]);
  }
  function beam(form, color, start, end, width, lit = false) {
    const a = new THREE.Vector3(...start);
    const b = new THREE.Vector3(...end);
    const delta = b.clone().sub(a);
    const length = delta.length();
    const rotation = new THREE.Quaternion().setFromUnitVectors(up, delta.normalize());
    const mid = a.lerp(b, 0.5);
    part(form, color, mid.x, mid.y, mid.z, width, length, width, rotation, 0, 0, lit);
  }
  function glow(x, y, z, radius, color) {
    points.push({position: new THREE.Vector3(x, y, z).applyMatrix4(world), radius, color});
  }
  function submit() {
    for (const {form, lit, material, instances} of batches.values()) {
      const mesh = new THREE.InstancedMesh(forms[form], material, instances.length);
      instances.forEach(([matrix, color], i) => {
        mesh.setMatrixAt(i, matrix);
        mesh.setColorAt(i, color);
      });
      mesh.castShadow = !lit && !['hoop','link','pebble','rivet'].includes(form);
      mesh.receiveShadow = !lit;
      scene.add(mesh);
    }
    batches.clear();
  }
  return {part, beam, local, glow, flame, fires, points, submit, windTime};
}

function motes(scene, lights, random, theme, index) {
  const positions = [], sizes = [], colors = [], paths = [];
  for (const {position, radius, color} of lights) {
    positions.push(...position.toArray());
    sizes.push(radius);
    paths.push(0,0,0);
    colors.push(...new THREE.Color(color).toArray());
  }
  // x, y, z, spread x/z, travel. Clear air between shafts, hearths and boughs.
  const clusters=[
    [[-3.8,5.1,-24.4,3.2,1.1,4.4],[5.3,1.1,-4.9,1.35,.75,3.2],[-6.9,1.2,3.2,1.6,1.1,2.8]],
    [[.3,.1,-2,8,8,6],[-5.5,.1,28,1.55,6,4.9],[5,.15,26,1.5,5,3.8],[.2,.1,14,4,6,6]],
    [[-3.1,2.8,-7,2.5,.82,2.1],[-8.5,.9,-15.2,1.83,1.8,1.58],[8.6,.8,7.7,1.38,2.07,1.7]]
  ][index];
  const palette=[[0xded0b7,0xc2bfb4],[0xe77e34,0xffb765],[0xb5bea0,0xd2c99a]][index];
  for(const [x,y,z,sx,sz,travel] of clusters) for(let i=0;i<[34,30,25][index];i++){
    const originY=index===2?y+random()*.81:y;
    positions.push(x+(random()+random()-1)*sx,originY,z+(random()+random()-1)*sz);
    sizes.push(-(.024+random()*.051)*(index===1?1.09:1));
    paths.push(random(),travel,.68+random()*.66);
    colors.push(...new THREE.Color(palette[i%2]).toArray());
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('radius', new THREE.Float32BufferAttribute(sizes, 1));
  geo.setAttribute('tint', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('pathInfo',new THREE.Float32BufferAttribute(paths,3));
  const material = new THREE.ShaderMaterial({
    uniforms: {clock: {value: 0}},
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
    vertexShader: `
      uniform float clock;
      attribute float radius;
      attribute vec3 tint,pathInfo;
      varying vec3 rgb;
      varying float intensity;
      void main(){
        vec3 p=position;
        float t=clock+position.x*7.+position.z;
        if(radius<0.){
          float phase=fract(pathInfo.x+clock*pathInfo.z*${[.064,.28,.092][index]});
          float life=smoothstep(0.,.13,phase)*(1.-smoothstep(.63,1.,phase));
          ${[
            'p.y+=(1.-phase)*pathInfo.y; p.x+=phase*1.35+sin(t*.32)*.17; p.z+=phase*.60; intensity=life*(.23+.15*sin(t*.9));',
            'p.y+=phase*pathInfo.y; p.x+=phase*phase*.52+sin(t*1.7)*(.07+.14*phase); p.z+=cos(t*1.23)*.11; intensity=life*(.76+.20*sin(t*4.3));',
            'p.y+=phase*pathInfo.y+sin(t*.64)*.17; p.x+=sin(t*.52+phase)*.62; p.z+=cos(t*.38)*.45; intensity=life*(.23+.44*pow(.5+.5*sin(t*2.13),4.));'
          ][index]}
        }else{
          intensity=.23+.035*sin(t*8.)+.025*sin(t*13.);
        }
        vec4 eye=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp(abs(radius)*870./max(-eye.z,.1),1.,radius<0.?6.:420.);
        rgb=tint;
        intensity*=smoothstep(.35,1.6,-eye.z)*(1.-smoothstep(24.,58.,-eye.z));
        if(radius<0.)intensity*=smoothstep(1.8,4.8,-eye.z);
      }`,
    fragmentShader: `
      varying vec3 rgb;
      varying float intensity;
      void main(){
        float radial=max(0.,1.-length(gl_PointCoord*2.-1.));
        gl_FragColor=vec4(rgb,radial*radial*intensity);
        #include <colorspace_fragment>
      }`
  });
  const mist = new THREE.Points(geo, material);
  mist.frustumCulled = false;
  scene.add(mist);
  return time => {material.uniforms.clock.value = time;};
}

const floorFields=new WeakMap();

function bakeFloorFields(pos,blocks,theme,index) {
  const cached=floorFields.get(blocks);
  if(cached)return cached;
  const tint = new THREE.Color();
  const colors=new Float32Array(pos.count*3);
  const weather=new Float32Array(pos.count*4);
  const trail=index===2?new Float32Array(pos.count):null;
  const warm = new THREE.Color(theme.light);
  const reflection = new THREE.Color();
  const baseTint = new THREE.Color(theme.floor);
  const residue = new THREE.Color([0xa9b29a,0xb39783,0x9aad79][index]);
  // Sample continuous fields on the existing floor vertices. Relatively wide
  // patches stay consistent across stone joints without per-pixel noise costs.
  function noise(x,z) {
    const ix=Math.floor(x),iz=Math.floor(z);
    const hash=(a,b)=>{
      let n=Math.imul(a+931*index,1597334677)^Math.imul(b+529,3812015801);
      n=Math.imul(n^(n>>>15),2246822519);
      return ((n^(n>>>13))>>>0)/4294967295;
    };
    const fx=x-ix,fz=z-iz,s=fx*fx*(3-2*fx),t=fz*fz*(3-2*fz);
    const a=hash(ix,iz),b=hash(ix+1,iz),c=hash(ix,iz+1),d=hash(ix+1,iz+1);
    return (a+(b-a)*s)*(1-t)+(c+(d-c)*s)*t;
  }
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    let distanceSq=Infinity;
    let pool = 0;
    for (const block of blocks) {
      const dx = Math.max(0, Math.abs(x - block.x) - block.w / 2);
      const dz = Math.max(0, Math.abs(z - block.z) - block.d / 2);
      const sq=dx*dx+dz*dz;
      distanceSq=Math.min(distanceSq,sq);
      if(sq<144)pool+=Math.exp(-sq/4);
    }
    const edge=Math.min(24-Math.max(Math.abs(x),Math.abs(z)),Math.sqrt(distanceSq));
    const falloff = THREE.MathUtils.smoothstep(edge, -0.4, 1.8);
    const macro=noise(x*.12,z*.12),patch=noise(x*.36+4,z*.36-1),localGrain=noise(x*.9,z*.9);
    const foot=1-THREE.MathUtils.smoothstep(edge,.14,2.1);
    const damp=THREE.MathUtils.smoothstep(macro*.49+patch*.34+localGrain*.17+foot*.19,.43,.75);
    const wear=THREE.MathUtils.smoothstep(noise(x*.21-7,z*.23+6)+falloff*.19,.52,.94);
    const deposit=(.28+.72*patch)*(.40*foot+.12*damp)*(1-.65*wear);
    tint.copy(baseTint).lerp(residue,deposit).multiplyScalar((.43+falloff*.67)*(.85+.22*macro+.06*wear));
    tint.add(reflection.copy(warm).multiplyScalar(pool * 0.035));
    tint.toArray(colors,i*3);
    const offset=i*4;
    if(trail)trail[i]=forestTrailWear(x,z);
    weather[offset]=damp;weather[offset+1]=wear;
    weather[offset+2]=(macro-.5)*.34;weather[offset+3]=(noise(x*.13+21,z*.14-3)-.5)*.34;
  }
  const fields={colors,weather,trail};
  floorFields.set(blocks,fields);
  return fields;
}

function courtyard(scene, theme, blocks, index) {
  const repeat = [14, 16, 18][index];
  const stone = texture(theme.paving, true, repeat);
  const relief = texture(theme.relief, false, repeat);
  const ground = new THREE.PlaneGeometry(54, 54, 112, 112).rotateX(-Math.PI / 2);
  const fields=bakeFloorFields(ground.attributes.position,blocks,theme,index);
  ground.setAttribute('color',new THREE.BufferAttribute(fields.colors,3));
  ground.setAttribute('weather',new THREE.BufferAttribute(fields.weather,4));
  const wornRoughness=[.56,.45,.70][index],wetRoughness=[.32,.27,.44][index];
  const floor = new THREE.Mesh(ground, new THREE.MeshStandardMaterial({
    map: stone, normalMap: relief, normalScale: new THREE.Vector2(0.95, 0.95),
    roughness: index === 1 ? 0.72 : 0.85, metalness: index === 1 ? 0.08 : 0.015, vertexColors: true
  }));
  floor.material.onBeforeCompile = shader => {
    shader.vertexShader='attribute vec4 weather; varying vec2 surfaceCondition;\n'+
      shader.vertexShader.replace('#include <uv_vertex>',`
        #include <uv_vertex>
        vMapUv+=weather.zw;
        vNormalMapUv+=weather.zw;
        surfaceCondition=weather.xy;`);
    shader.fragmentShader='varying vec2 surfaceCondition;\n'+shader.fragmentShader
      .replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=mix(roughnessFactor,${wornRoughness.toFixed(2)},surfaceCondition.y*.65);
      roughnessFactor=mix(roughnessFactor,${wetRoughness.toFixed(2)},surfaceCondition.x*.87);
      diffuseColor.rgb*=1.-.28*surfaceCondition.x;`)
      .replace('#include <normal_fragment_maps>',`
        vec3 dryPlane=normal;
        #include <normal_fragment_maps>
        normal=normalize(mix(normal,dryPlane,.37*surfaceCondition.x+.14*surfaceCondition.y));`);
  };
  floor.material.customProgramCacheKey=()=>`courtyard-weather-${index}`;
  if(fields.trail){
    ground.setAttribute('trailWear',new THREE.BufferAttribute(fields.trail,1));
    outdoorSoil(floor.material,true,texture);
    fallenLeaves(scene,stone,forestTrailWear,blocks);
  }
  floor.receiveShadow = true;
  scene.add(floor);

  const ctx = makeCanvas(1024);
  ctx.translate(512, 512);
  ctx.strokeStyle = maps[index].color;
  function ring(radius, width) {
    ctx.beginPath();
    ctx.lineWidth = width;
    ctx.arc(0, 0, radius, 0, tau);
    ctx.stroke();
  }
  for (const r of [105, 118, 339, 351, 410, 420, 488]) ring(r, r === 410 ? 6 : 2);
  for (let k = 0; k < 24; k++) {
    ctx.rotate(tau / 24);
    ctx.beginPath();
    ctx.moveTo(0, 487);
    ctx.lineTo(34, 420);
    ctx.lineTo(-34, 420);
    ctx.closePath();
    ctx.moveTo(-10, 365);
    ctx.lineTo(0, 394);
    ctx.lineTo(10, 367);
    ctx.moveTo(-15, 380);
    ctx.lineTo(11, 380 + (k % 3) * 5);
    if (k % 3 === 0) {
      ctx.moveTo(0, 339);
      ctx.lineTo(87, 87);
      ctx.lineTo(0, 117);
      ctx.lineTo(-87, 87);
      ctx.closePath();
    }
    ctx.stroke();
  }
  const seal = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(ctx.canvas), transparent: true, opacity: 0.08,
    blending: THREE.AdditiveBlending, depthWrite: false
  }));
  seal.position.set(0, 0.014, 2.35);
  seal.rotation.x = -Math.PI / 2;
  scene.add(seal);
}

function sigilCurtain(scene, gate, row, capacity, dragon=-1) {
  const ctx = makeCanvas(1024);
  ctx.canvas.height = 656;
  const color = maps[1].gates.includes(gate)&&dragon<0 ? '#ffdc88' : dragon<0 ? ['#a6cec9', '#b0a9cf', '#a1bcc8', '#b8c7bf', '#c5b395', '#ffbb77'][row]
    : ['#ffd072','#ff7335','#84ffad',null,'#82ffeb'][dragon];
  const pyre=maps[1].gates.includes(gate);
  if(pyre){
    const veil=ctx.createLinearGradient(0,0,0,656);
    veil.addColorStop(0,'#3e17247e');
    veil.addColorStop(.34,dragon>=0?'#38172c18':'#54203bc2');
    veil.addColorStop(.68,dragon>=0?'#471e2330':'#812b20c9');
    veil.addColorStop(1,'#db490ab0');
    ctx.fillStyle=veil;ctx.fillRect(0,0,1024,656);
    ctx.fillStyle='#ffb759';
    for(let i=0;i<96;i++){
      const h=2+10*Math.sin(1.93*i)**2;
      ctx.fillRect(i*10.7,648-313*Math.cos(.135*i)**6,2,h);
    }
  }
  const fringe = ctx.createLinearGradient(0, 0, 1024, 0);
  for (const [t, alpha] of [[0,'70'],[0.035,'13'],[0.23,'03'],[0.75,'04'],[0.963,'13'],[1,'70']]) {
    fringe.addColorStop(t, color + alpha);
  }
  ctx.fillStyle = fringe;
  ctx.fillRect(0, 0, 1024, 656);
  ctx.translate(512,dragon>=0?505:330);
  if(dragon>=0)ctx.scale(.73,.73);
  ctx.strokeStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 6;
  ctx.globalAlpha = pyre?.95:.58;
  for (let k = 0; k < 32; k++) {
    ctx.rotate(tau / 32);
    const r = 127 + 8 * Math.sin(k * 1.3);
    ctx.beginPath();
    ctx.moveTo(-3, -r);
    ctx.lineTo(0, -r - 12 - k % 8);
    ctx.lineTo(5, -r - 8);
    if (k % 3 === 0) {
      ctx.moveTo(-8, -r - 9);
      ctx.lineTo(6, -r - 14);
    }
    ctx.lineWidth = pyre?4:1.6;
    ctx.stroke();
    if (k % 3 !== 0) {
      ctx.beginPath();
      ctx.arc(0,0,160,Math.PI * 1.5, Math.PI * 1.5 + 0.14);
      ctx.stroke();
    }
  }
  if(dragon>=0){
    // A slit pupil on the seal identifies the guardian from either approach.
    // Keep the crest on the existing curtain so it breaks with the seal.
    ctx.globalAlpha=.95;ctx.lineWidth=4;ctx.shadowBlur=12;
    ctx.beginPath();ctx.moveTo(-111,0);
    ctx.quadraticCurveTo(0,-100,111,0);ctx.quadraticCurveTo(0,100,-111,0);
    ctx.fillStyle='#071022';ctx.fill();ctx.stroke();
    const iris=ctx.createRadialGradient(0,0,4,0,0,49);
    iris.addColorStop(0,'#fffbd2');iris.addColorStop(.72,color);iris.addColorStop(1,color+'38');
    ctx.fillStyle=iris;ctx.beginPath();ctx.arc(0,0,47,0,tau);ctx.fill();
    ctx.shadowBlur=0;ctx.fillStyle='#080916';
    ctx.beginPath();ctx.moveTo(0,-45);ctx.quadraticCurveTo(21,0,0,45);
    ctx.quadraticCurveTo(-21,0,0,-45);ctx.fill();
    // Giltmaw's crown, Kilnspine's lightning and Hollowbough's clutch.
    ctx.strokeStyle=color;ctx.lineWidth=5;ctx.lineJoin='round';
    for(const side of [-1,1]){
      ctx.save();ctx.scale(1,side);ctx.beginPath();
      if(dragon===0){
        ctx.moveTo(-55,53);ctx.lineTo(-72,94);ctx.lineTo(-25,72);
        ctx.lineTo(0,114);ctx.lineTo(25,72);ctx.lineTo(72,94);ctx.lineTo(55,53);
      }else if(dragon===1){
        for(const x of [-42,42]){
          ctx.moveTo(x+12,54);ctx.lineTo(x-13,83);ctx.lineTo(x+9,81);ctx.lineTo(x-10,110);
        }
      }else{
        for(const x of [-42,0,42]){
          ctx.moveTo(x+12,84);ctx.ellipse(x,84,12,20,0,0,tau);
        }
      }
      ctx.stroke();ctx.restore();
    }
  }else for (let j = 0; j < 3; j++) {
    ctx.rotate(tau / 3);
    ctx.beginPath();
    ctx.moveTo(0,-102);
    ctx.bezierCurveTo(23,-51,39,-21,74,42);
    ctx.bezierCurveTo(21,27,-8,6,0,-102);
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(ctx.canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const fabric = new THREE.MeshBasicMaterial({
    map: texture, side: THREE.DoubleSide, transparent: true, depthWrite: false,
    toneMapped: false, forceSinglePass: true
  });
  // A travelling glint outlines the entire sealed passage, including the
  // transparent section that lets players spot the sleeping guardian.
  fabric.userData.sealTime={value:0};
  if(pyre)fabric.onBeforeCompile=shader=>{
    shader.uniforms.sealTime=fabric.userData.sealTime;
    shader.fragmentShader='uniform float sealTime;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 p=vMapUv-.5;
      float crest=fract(vMapUv.y+.03*sin(18.*p.x+sealTime*2.)-.26*sealTime);
      float glow=pow(1.-crest,16.)+.34*pow(.5+.5*cos(75.4*p.x),24.);
      diffuseColor.rgb+=vec3(1.,.43,.09)*glow;
      diffuseColor.a=max(diffuseColor.a,.53*glow);
    `);
  };
  const plane = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 3.2,pyre?16:1), fabric, capacity);
  plane.frustumCulled = false;
  plane.renderOrder = 1;
  scene.add(plane);
  return plane;
}

function unsealing(scene,index){
  const slots=4,shards=52,lifetime=1.16;
  const seeds=[],groups=[],origins=Array.from({length:slots},()=>new THREE.Vector4());
  const born=new Float32Array(slots).fill(-100);
  for(let slot=0;slot<slots;slot++)for(let j=0;j<shards;j++){
    seeds.push((j+.5)/shards,(j*.618034)%1,(j*.414214)%1);
    groups.push(slot);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(seeds,3));
  geometry.setAttribute('groupId',new THREE.Float32BufferAttribute(groups,1));
  const material=new THREE.ShaderMaterial({
    uniforms:{origins:{value:origins},born:{value:born},clock:{value:0}},
    depthWrite:false,transparent:true,blending:THREE.AdditiveBlending,
    vertexShader:`
      uniform vec4 origins[4];uniform float born[4],clock;
      attribute float groupId;
      varying float strength,angle,hue;
      void main(){
        int id=int(groupId);vec4 gate=origins[id];float t=(clock-born[id])/1.16;
        if(t<0.||t>=1.){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;}
        float a=position.x*6.28318,r=position.y,scale=position.z;
        vec2 origin=vec2(cos(a)*gate.z*.21,1.64+sin(a)*.80);
        if(r>.78)origin=vec2(sign(cos(a))*gate.z*.47,.35+scale*2.65);
        float side=origin.x+(cos(a)*(.4+r)+sin(t*4.+a)*.16)*t;
        float y=origin.y+${[
          't*(.85+1.15*scale)-3.15*t*t',
          't*(1.07+1.21*scale)-.35*t*t',
          't*(.66+.55*scale)+sin(t*6.+a)*t*.34'
        ][index]};
        float front=(r-.5)*t*1.54;
        vec3 pos=vec3(gate.x+mix(side,front,gate.w),max(.05,y),gate.y+mix(front,side,gate.w));
        vec4 eye=modelViewMatrix*vec4(pos,1.);gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp((3.3+6.8*r)*(1.-.62*t)*5./max(.9,-eye.z),1.1,12.);
        strength=(1.-smoothstep(.27,1.,t))*(.64+.36*scale);
        angle=a+t*(2.8+r*3.);hue=r;
      }`,
    fragmentShader:`
      varying float strength,angle,hue;
      void main(){
        vec2 v=gl_PointCoord*2.-1.;
        v=mat2(cos(angle),-sin(angle),sin(angle),cos(angle))*v;
        float d=${['abs(v.x)*1.35+abs(v.y)*.94','abs(v.x)*2.35+abs(v.y)*.82','dot(v*vec2(1.65,.96),v*vec2(1.65,.96))'][index]};
        float edge=1.-smoothstep(.54,1.,d);
        vec3 tint=mix(${['vec3(.31,.50,.68),vec3(.94,.84,.64)','vec3(.94,.22,.04),vec3(1.,.79,.34)','vec3(.20,.55,.41),vec3(.81,.89,.49)'][index]},hue);
        gl_FragColor=vec4(tint*1.5,edge*strength);
        #include <colorspace_fragment>
      }`
  });
  const points=new THREE.Points(geometry,material);points.visible=false;points.frustumCulled=false;scene.add(points);
  let clock=0,slot=0,last=-100;
  return {
    burst(gate){
      origins[slot].set(gate.cx,gate.cz,gate.w,gate.vertical?1:0);
      last=born[slot]=clock;
      slot=(slot+1)%slots;points.visible=true;
    },
    update(time){
      clock=time;
      material.uniforms.clock.value=time;
      points.visible=time>=last && time-last<lifetime;
    }
  };
}

export function buildArena(scene, index, interior, snapshot) {
  const map = interior?.layout ?? maps[index];
  const celestial=index===4;
  const style=celestial?0:index;
  const theme = celestial ? {...themes[0],fog:0x537581,key:0xffdaab,fill:0xa7ceea,ground:0x346673,
    stone:0xdcdee8,trim:0xffcc79,metal:0xfbc673,glass:0x7dfff4,light:0x7effed,dark:0x415778} : themes[index];
  let seed = 457 + index;
  const random = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const abbey = index === 0, forge = index === 1, grove = index === 2;
  scene.background = new THREE.Color(theme.fog);
  scene.fog = new THREE.FogExp2(theme.fog, celestial?.018:[0.021, 0.017, 0.026][index]);
  const {part, beam, local, glow, flame, fires, points, submit, windTime} = architecture(scene, theme);
  const pyre=forge?mountPyre(scene,map,{part,local,beam,glow,flame},random,texture(theme.paving,true,16),texture(theme.relief,false,16)):null;
  const skyStart=scene.children.length
  const sky=celestial&&orrerySky(scene,consoleView)
  const horizon=celestial&&scene.children.slice(skyStart)
  const depths=celestial&&depthsSky(scene,consoleView)
  const strand=celestial&&strandSky(scene,consoleView)
  const wreck=celestial&&strandWreck(scene,consoleView)
  const water=celestial?shoreWater(consoleView):null
  const palace=celestial&&orreryPalace(scene,map,consoleView,water)
  const tide=celestial&&orreryTide(scene,consoleView)
  const abyss=new THREE.Color(0x183732)
  const morningMist=new THREE.Color(0xc0a0ac),daylight=new THREE.Color(0xffe1bb)
  const panorama=celestial?null:pyre?.panorama??skyDome(scene,theme);
  const moonlight = new THREE.DirectionalLight(theme.key, 2.35);
  moonlight.position.set(19, 30, -17);
  moonlight.castShadow = true;
  moonlight.shadow.mapSize.set(1536, 1536);
  Object.assign(moonlight.shadow.camera, {near: 1, far: 98, left: -34, right: 34, top: 34, bottom: -34});
  if(forge){moonlight.position.set(-28,47,-31);Object.assign(moonlight.shadow.camera,{far:140,left:-51,right:51,top:47,bottom:-47});}
  moonlight.shadow.camera.updateProjectionMatrix();
  moonlight.shadow.bias = -0.00032;
  moonlight.shadow.normalBias = 0.045;
  const fill = new THREE.DirectionalLight(abbey ? 0xdbb387 : 0xc0cddd, forge?.77:.36);
  fill.position.set(-9, 9, 13);
  scene.add(moonlight, fill, new THREE.HemisphereLight(theme.fill, theme.ground, 1.18));
  // Two practical pools give the caster and nearby paths motivated fill light.
  const practicals = [];
  const lanterns = celestial ? [[-5,2,4,0x63e7ff,26],[5,2,-6,0xffb267,23]] : [ [[-5.05,1.15,3.75,0xf1b680,19],[4.9,3.1,-4.5,0x9daec8,30]],
         [[.2,1.45,-2,0xff6e21,35],[-3.8,1.6,24,0xff762a,21]],
         [[-4.8,2.1,-1.3,0x93c8ba,34],[5.1,2.4,8.5,0xa2bad2,14]] ][index];
  for (const [x, y, z, radiance, power] of lanterns) {
    const source=new THREE.PointLight(radiance,power,13);
    source.position.set(x,y,z);
    scene.add(source);
    practicals.push({source,power});
  }
  if(!forge&&!celestial)courtyard(scene, theme, map.blocks, index);
  const {stone, dark, trim, metal, light, glass, shadow} = theme;
  const box = (...args) => part('box', ...args);
  const lit = (shape, c, x, y, z, w, h, d, roll = 0) => part(shape, c, x, y, z, w, h, d, 0, 0, roll, true);

  function brazier(x, y, z, scale = 1) {
    part('prism', metal, x, y + 0.16 * scale, z, 0.33 * scale, 0.32 * scale, 0.33 * scale);
    part('taper', dark, x, y + 0.4 * scale, z, 0.82 * scale, 0.37 * scale, 0.82 * scale, Math.PI);
    part('prism', metal, x, y + 0.61 * scale, z, 0.88 * scale, 0.1 * scale, 0.88 * scale);
    if (grove) {
      const bead = 0xbba979;
      for (let k=0;k<4;k++) {
        const angle=k*tau/4;
        beam('pipe',metal,[x+Math.cos(angle)*0.3*scale,y+0.59*scale,z+Math.sin(angle)*0.3*scale],
          [x+Math.cos(angle)*0.17*scale,y+1.2*scale,z+Math.sin(angle)*0.17*scale],0.045);
      }
      flame(x,y+0.59*scale,z,0.31*scale,0.51*scale);
      part('taper',bead,x,y+1.19*scale,z,.45*scale,.15*scale,.45*scale);
    } else flame(x,y+0.57*scale,z,1.18*scale,1.38*scale);
    glow(x, y + .88*scale, z, 2.8 * scale, grove ? 0xe2a768 : light);
  }

  function tree(height, width, crown) {
    const species=random()>.51?1:0,angle=random()*tau;
    const horizontal=height*(crown?.92:1.01)*(species?.88:1.02);
    const base=-.11;
    part('woodlandTrunk'+species,0xd3d1bd,0,base,0,horizontal,height,horizontal,0,angle,0);
    part('woodlandCrown'+species,0xb0be96,0,base,0,horizontal,height,horizontal,0,angle,0);
    if(!crown){
      // Glacial stones and ferns settle between the roots at the blocked base.
      for(let i=0;i<4;i++){
        const a=i*tau/4+.41*random(),r=width*(.26+.08*random());
        part('rock',stone,Math.cos(a)*r,.13,Math.sin(a)*r,.63,.47,.70,.07,a,.16);
      }
    }
  }

  function boundary() {
    box(dark, 0, 0.58, -24.7, 49.6, 1.16, 1.6);
    box(trim, 0, 1.18, -24.7, 49.6, 0.16, 1.76);
    for (let x = -24; x <= 24; x += 6) {
      if (grove) {
        if(x % 12 !== 0) local(x, -27, random() * tau, () => tree(8 + random() * 6, 3 + random(), true));
        part('rock', stone, x + 2.5, 0.8, -25, 5, 3, 2.3, 0, random(), 0.29);
      } else {
        box(stone, x, 2.65, -24.75, 1.24, 5.3, 1.3);
        for (const y of [1.38, 4.25, 5.2]) box(trim, x, y, -24.75, 1.58, 0.23, 1.63);
        if (abbey) {
          part('peak', shadow, x, 6.41, -24.75, 1.74, 2.36, 1.74);
          if (x < 24) {
            for (const s of [-1, 1]) {
              const base = [x + 3 + s * 2.65, 4.22, -24.75];
              const mid = [x + 3 + s * 1.83, 5.92, -24.75];
              beam('box', stone, base, mid, 0.63);
              beam('box', stone, mid, [x + 3, 7.46, -24.75], 0.63);
            }
            for (let j = 0; j < 10; j++) {
              const px = x + 0.87 + j * 0.475;
              box(shadow, px, 2.1, -24.76, 0.062, 1.8, 0.064);
              part('shard', metal, px, 3.05, -24.76, 0.18, 0.44, 0.19);
            }
            box(shadow, x + 3, 2.52, -24.76, 5.12, 0.08, 0.11);
          }
        } else {
          part('peak', metal, x, 5.96, -24.75, 1.32, 1.5, 1.32);
          if (x < 24) {
            for (let i = 0; i < 4; i++) {
              const px = x + 1.13 + i * 1.25, height = 2 + random() * 2;
              part('prism', shadow, px, height / 2, -25, 1.5, height, 1.5);
              part('prism', metal, px, height - 0.24, -25, 1.53, 0.08, 1.53);
            }
          }
        }
      }
      if (x % 18 === 0) brazier(x, 1.3, -23.7, 1.1);
    }
  }

  if (!interior&&!forge&&!celestial) for (let side = 0; side < 4; side++) local(0, 0, side * Math.PI / 2, boundary);

  // The surviving choir gable rises behind the northern cloister. The rose is
  // open tracery: the skyline and stained glass show through the stone ribs.
  if (abbey && !interior) local(-3.8, -26.8, 0, () => {
    const center = 9.45, radius = 2.6;
    const point = (angle, r, face = 0) => [Math.sin(angle)*r, center + Math.cos(angle)*r, face];
    for (const side of [-1,1]) {
      const x = side*3.62;
      box(stone,x,5.46,0,1.05,10.92,1.72);
      box(trim,x,10.82,0,1.26,.27,1.83);
      part('taper',stone,x,11.8,0,.94,1.8,1.16);
      part('peak',trim,x,13.21,0,.56,1.14,.66);
      beam('box',stone,[side*3.56,10.65,0],[0,13.69,0],.53);
      beam('box',trim,[side*3.75,10.74,.06],[0,13.98,.06],.19);
      beam('box',stone,[side*5.25,5.63,0],[x,8.41,0],.69);
      box(stone,side*5.25,2.82,0,.71,5.64,1.13);
    }
    for (let k=0;k<28;k++) {
      const a=k*tau/28, b=(k+1)*tau/28;
      beam('box',k%4?trim:stone,point(a,radius),point(b,radius),.30);
      beam('box',trim,point(a,radius-.19,.14),point(b,radius-.19,.14),.09);
    }
    for(let k=0;k<8;k++){
      const a=k*tau/8;
      const petal=[point(a,.47),point(a-.26,1.30),point(a-.19,1.91),
        point(a,2.29),point(a+.19,1.91),point(a+.26,1.30),point(a,.47)];
      for(let j=1;j<petal.length;j++)beam('box',trim,petal[j-1],petal[j],.105);
    }
    part('hoop',metal,0,center,.08,.98,.98,1.19);
    const ctx=makeCanvas(256);
    ctx.translate(128,128);
    const panes=['#596d78','#745344','#5a7584','#695452','#88805d','#4c6578'];
    for(let k=0;k<8;k++){
      ctx.save();
      ctx.rotate(k*tau/8);
      for(let i=0;i<4;i++){
        if((k===2&&i<2)||(k===6&&i===3))continue;
        const y=-34-i*17, width=[8,17,19,12][i];
        ctx.beginPath();
        ctx.moveTo(-width,y);ctx.lineTo(0,y+9);ctx.lineTo(width,y);
        ctx.lineTo(width*.7,y-13);ctx.lineTo(0,y-20);ctx.lineTo(-width*.65,y-12);
        ctx.closePath();
        ctx.fillStyle=panes[(k+i*2)%panes.length];ctx.fill();
        ctx.lineWidth=1.6;ctx.strokeStyle='#292c2d';ctx.stroke();
      }
      ctx.restore();
    }
    const map=new THREE.CanvasTexture(ctx.canvas);
    map.colorSpace=THREE.SRGBColorSpace;
    const glazing=new THREE.Mesh(new THREE.PlaneGeometry(5.2,5.2),
      new THREE.MeshBasicMaterial({map,alphaTest:.4,side:THREE.DoubleSide}));
    glazing.position.set(-3.8,center,-26.87);
    scene.add(glazing);
  });

  // A hammered moon hangs above the first route into Whispering Glade.
  // Both old trees are rooted in the existing boundary masonry.
  if(grove)local(-3,-7,0,()=>{
    const bark=0x52413d;
    for(const side of [-1,1]){
      const foot=side*3.55;
      const root=[foot,1.65,-.05],knee=[side*3.46,3.64,.06],
        fork=[side*2.73,4.89,-.11],elbow=[side*1.54,5.36,.09],
        tip=[side*.75,6.02,-.04];
      beam('trunk',bark,root,knee,.89);
      beam('trunk',bark,knee,fork,.73);
      beam('limb',bark,fork,elbow,.52);
      beam('limb',bark,elbow,tip,.29);
      for(let i=0;i<3;i++){
        const spread=side*(2.68+i*.49);
        const bend=[spread,5.15+i*.26,-.30-i*.15],end=[spread+side*.45,5.8+i*.48,-.45-i*.18];
        beam('limb',bark,fork,bend,.25-i*.028);
        beam('limb',bark,bend,end,.15-i*.025);
        if(i!==1)part('dryOak',0xa6a997,end[0],end[1]-.12,end[2],1.37,.97,1,-.13,i*.36,side*.41);
      }
      for(let i=0;i<3;i++){
        const x=side*(1.31+i*.51),y=5.39-i*.14,drop=.35+i*.13;
        beam('pipe',metal,[x,y,.09],[x-.03,y-drop,.10],.033);
        part('taper',metal,x-.03,y-drop-.12,.10,.105,.28,.10,Math.PI);
      }
      beam('pipe',metal,[side*1.03,5.70,.05],[side*.48,5.77,.05],.052);
    }
    part('crescent',metal,0,6.34,.025,1.76,1.78,1,0,-.07,-.45);
    part('hoop',metal,-.05,5.50,0,.22,.22,.34);
    for(let i=0;i<7;i++){
      const a=-1.12+i*.36;
      const x=-Math.cos(a)*.65-.035,y=6.32+Math.sin(a)*.72;
      lit('prism',0x93b9a5,x,y,.145,.045,.055,.026,a);
    }
  });

  // The wardable sills stay put. The summoning portal follows the current lair.
  const entries=[];
  if (!interior && snapshot) for(let i=0;i<snapshot[2048];i++){
    const p=2056+8*i;
    entries.push({x:snapshot[p],z:snapshot[p+1],yaw:Math.atan2(snapshot[p+2],snapshot[p+3]),width:2.8,portal:!!snapshot[p+5]});
  }
  const breaches=entries.filter(entry=>!entry.portal);
  const wards=breaches.length?breachWards(scene,breaches):null;
  const seals=celestial?seaSeals(scene,consoleView,breaches,map):null
  if(!celestial)for (const site of breaches)
    local(site.x,site.z,site.yaw,()=>breachFrame(style,theme,{part,beam},site.width));
  const portalIndex=entries.findIndex(entry=>entry.portal)
  const portal=portalIndex>=0?roamingPortal(scene,style):null
  const portalSites=interior?map.spawns:[];
  for (const {x, z} of portalSites) {
    local(x, z, random() * tau, () => {
      part('prism', shadow, 0, 0.005, 0, 2.48, 0.016, 2.48);
      part('hoop', metal, 0, 0.035, 0, 1.75, 1.75, 0.24, Math.PI / 2);
      glow(0, 0.15, 0, 1.05, glass);
      for (let i = 0; i < 8; i++) {
        local(0, 0, i * tau / 8, () => {
          box(metal,0,.028,.88,.048,.025,.35);
          if (i % 3) part('rock', dark, 0, 0.02, 1.19, 0.34, 0.35, 0.28, random(), random(), random());
        });
      }
    });
  }

  // Keep the silhouettes of sealed passages readable, even with a crowd in front.
  const links = map.gates.flatMap(gate => gate.openings);
  const lairRow=interior ? -1 : map.gates.reduce((best,gate,i)=>gate.cost>map.gates[best].cost?i:best,0);
  const curtains = celestial?[]:map.gates.map((gate, row) => {
    const incoming = links.filter(gap => gap.from === row).length;
    return sigilCurtain(scene, gate, row, incoming + gate.openings.length, row===lairRow?index:-1);
  });
  const passages = [], lairGates=[];
  for (const [row, gate] of map.gates.entries()) {
    const region = map.regions[row];
    for (const {cx, cz, vertical, w, from} of gate.openings) {
      const yaw = vertical ? Math.sign(cx - region.x) * Math.PI / 2 : cz < region.z ? Math.PI : 0;
      const scale = new THREE.Vector3(w, 1, 1);
      const face = angle => new THREE.Matrix4().makeRotationY(angle).scale(scale).setPosition(cx, 1.6, cz);
      passages.push({row, from,cx,cz,w,vertical,front: face(yaw), back: face(yaw + Math.PI)});
      if(!interior && (row===lairRow || from===lairRow))lairGates.push({cx,cz,w,yaw});
      if(!celestial)local(cx, cz, yaw, () => {
        archway(w);
        if (!interior && (row===lairRow || from===lairRow)) dragonGate(style,theme,{part,beam,flame,glow},w);
      });
    }
  }
  const updateArcs=forge && lairGates.length?furnaceArcs(scene,lairGates):null;
  let currentMask = -1;
  const sealBreak=unsealing(scene,style);
  function setGates(mask) {
    if (currentMask === mask) return;
    const previous=currentMask,added=mask&~previous;
    const purchase=previous>=0 && (mask|previous)===mask && added!==0 && (added&(added-1))===0;
    currentMask = mask;
    for (const curtain of curtains) curtain.count = 0;
    for (const passage of passages) {
      const {row, from, front, back}=passage;
      const primaryOpen = mask & (1 << row);
      if (primaryOpen && (from < 0 || (mask & (1 << from)))) {
        if(purchase && (!(previous&(1<<row)) || (from>=0 && !(previous&(1<<from)))))sealBreak.burst(passage);
        continue;
      }
      if(celestial)continue;
      const curtain = curtains[primaryOpen ? from : row];
      curtain.setMatrixAt(curtain.count++, primaryOpen ? back : front);
    }
    for (const curtain of curtains) {
      curtain.visible = curtain.count > 0;
      curtain.instanceMatrix.needsUpdate = true;
    }
  }
  setGates(0);

  function archway(w) {
      const half = w / 2;
      if(forge){
        for(const side of [-1,1]){
          const x=side*(half+.48);
          part('basalt',0xb69589,x,2.16,0,1.46,4.94,1.58,0,.21);
          for(const y of [.34,3.62,4.29])part('prism',metal,x,y,0,1.54,.21,1.56);
          beam('prism',0x89767e,[x,3.73,0],[x*1.22,5.75,0],.82);
          part('peak',metal,x*1.22,5.98,0,.78,1,.83,0,0,-side*.4);
          for(const face of [-1,1]){
            beam('box',metal,[side*(half-1.12),4.19,face*.33],[x,3.12,face*.33],.18);
            part('shard',0xff7a22,x,2,face*.72,.24,2.19,.12,0,0,0,true);
            glow(x,2,face*.83,1.84,0xff5531);
          }
          flame(x,4.08,0,1.08,1.47);
        }
        box(stone,0,4.12,0,w+1.2,.55,.82);
        box(metal,0,4.43,0,w+1.47,.13,.86);
        for(let j=-3;j<=3;j++)part('basalt',0xafa0a2,j*w/7,4.15,0,w*.148,.74+.34*Math.cos(j*1.12),1.01,0,0,-.06*j);
        return;
      }
      if(grove) {
        for(const sign of [-1,1]) {
          const foot=sign*(half+.21);
          beam('trunk',0x52413d,[foot,-.11,0],[foot+sign*.29,2.4,.05],.91);
          beam('trunk',0x52413d,[foot+sign*.24,2.03,.04],[sign*1.37,3.98,-.06],.62);
          beam('limb',0x52413d,[sign*1.49,3.83,-.04],[-sign*.35,4.27,.04],.37);
          part('ivy',0xa6b0a0,sign*1.98,3.69,.14,1.12,1.58,1,0,sign*.3,.16);
          part('oak',0xadbaa0,foot+sign*.82,3.7,-.12,2.5,2.7,1,.28,sign*.47,sign*.31);
          part('fern',0xc3c9a7,foot,.66,.4,1.59,1.4,1,0,sign*.56,0);
        }
        part('prism',metal,0,3.84,0,.03,.71,.03);
        part('hoop',trim,0,3.41,0,.27,.31,.58);
        return;
      }
      for (const s of [-1, 1]) {
        const foot = (half + 0.33) * s;
        const base = [foot, 3.1, 0];
        const elbow = [1.85 * s, 4.25, 0];
        const apex = [0, 5.34, 0];
        beam('box', stone, base, elbow, 0.58);
        beam('box', stone, elbow, apex, 0.54);
        for (const face of [-1, 1]) {
          const front = face * 0.32;
          beam('box', metal, [foot, 3.1, front], [1.85 * s, 4.25, front], 0.105);
          beam('box', metal, [1.85 * s, 4.25, front], [0, apex[1], front], 0.105);
        }
        part('prism', dark, foot, 1.94, 0, 0.88, 3.85, 0.94);
        for (const py of [0.16, 0.46, 2.95, 3.3, 3.78]) {
          part('prism', py === 0.46 || py === 3.3 ? metal : trim, foot, py, 0, 1.03, 0.16, 1.04);
        }
          part('taper',trim,foot,4.39,0,.88,1.22,.88);
          part('peak',trim,foot,5.21,0,.31,.56,.31);
          for(let j=0;j<6;j++){
            const t=(j+.5)/6;
            part('prism',trim,foot*(1-t),3.31+2.02*Math.sin(t*1.48),.012,.49,.42,.77,0,0,s*(.4+t*.69));
          }
      }
      const height = 4.43;
      part('hoop', metal, 0, height, 0, 1.08, 1.08, 1.08);
      part('prism',metal,0,height,0,.05,.94,.05);
      box(metal,0,height,0,.63,.05,.05);
      box(stone, 0, 0.02, 0, w, 0.039, 1.22);
      for (const side of [-1, 1]) box(metal, 0, 0.044, side * 0.52, w, 0.015, 0.055);
  }

  function partition(width) {
    const sections = width > 8 ? 5 : 3;
    const spacing = width / sections;
    if (grove) {
      for(let i=0;i<sections;i++) {
        const left=-width*.5+i*spacing, right=left+spacing, mid=(left+right)*.5;
        part('rock',stone,mid,.44,0,spacing*1.19,1.27,.93,.11,random()*.34,.06);
        beam('limb',0x52413d,[left,.89,.14],[right,1.38,-.08],.46);
        beam('limb',0x52413d,[mid-.24,.51,-.11],[mid+.35,2.28+random()*.64,.04],.24);
        beam('limb',0x52413d,[mid+.22,1.56,.04],[right-.16,2.72,-.13],.12);
        part('dryOak',0xbabda3,mid+.27,2.01,0,2.62,2.94,1,.22,random()*2,.49);
        for(const side of [-1,1]) {
          const tall=.73+random()*.87;
          part('fern',0xb1b99b,mid+.23*side,tall*.43,.41*side,tall*1.6,tall,1,0,side*random(),0);
        }
      }
      return;
    }
    box(dark, 0, 0.63, 0, width, 1.26, 0.78);
    box(trim, 0, 0.18, 0, width, 0.26, 0.89);
    box(stone, 0, 1.32, 0, width, 0.18, 0.87);
    for (let i = 0; i <= sections; i++) {
      const px = (i - sections / 2) * spacing;
      if (i > 0 && i < sections) {
        box(stone, px, 1.47, 0, 0.44, 2.94, 0.84);
        box(metal, px, 2.9, 0, 0.57, 0.13, 0.86);
        if (i === 1) brazier(px, 2.94, 0, 0.64);
        else part('peak', dark, px, 3.4, 0, 0.62, 1, 0.62);
      }
      if (i === sections) break;
      const mid = px + spacing * 0.5;
      {
        for (let j = -2; j <= 2; j++) {
          const height = 1.45 - Math.abs(j) * 0.18;
          box(shadow, mid + 0.29 * j, 1.38 + height / 2, 0, 0.063, height, 0.085);
          part('shard', metal, mid + 0.29 * j, 1.38 + height, 0, 0.16, 0.35, 0.16);
        }
        box(metal, mid, 1.74, 0, spacing, 0.08, 0.11);
        part('hoop', metal, mid, 2.05, 0, 0.67, 0.67, 0.67);
      }
      for (const face of [-1, 1]) {
        box(stone, mid, 0.77, face * 0.397, spacing - 0.46, 0.74, 0.065);
        part('shard', metal, mid, 0.78, face * 0.45, 0.31, 0.62, 0.12);
      }
    }
  }

  const treasures = [];
  function shrine(point, ancient) {
    const color = ancient ? 0xdab06b : 0x76bfb8;
    local(point.x, point.z, 0, () => {
      part('prism', dark, 0, 0.08, 0, 2.6, 0.16, 2.6);
      part('prism', trim, 0, 0.21, 0, 2.07, 0.16, 2.07);
      part('taper', stone, 0, 0.56, 0, 1.49, 0.64, 1.49);
      for (const h of [0.36, 0.91]) part('prism', metal, 0, h, 0, 1.46, 0.11, 1.46);
      part('prism',metal,0,1,0,1.21,.08,1.21);
      if(ancient){
        // The relic's fork supports an armillary rather than a cut stone.
        for(const side of [-1,1]){
          beam('pipe',metal,[side*.23,1.02,0],[side*.49,1.29,0],.075);
          beam('pipe',metal,[side*.49,1.29,0],[side*.49,1.49,0],.075);
          part('boiler',metal,side*.49,1.49,0,.14,.14,.14);
        }
        for(let j=0;j<12;j++)local(0,0,j*tau/12,()=>{
          box(metal,0,1.055,.49,.032,.032,j%3?.095:.16);
        });
      } else {
        // Water and a silvered lip sit in a shallow votive bowl.
        part('taper',metal,0,1.09,0,1.58,.24,1.58,Math.PI);
        lit('pipe',0x548e88,0,1.206,0,1.14,.014,1.14);
        part('hoop',metal,0,1.21,0,1.41,1.41,.64,Math.PI/2);
      }
      for (let i = 0; i < 8; i++) local(0, 0, i * tau / 8, () => {
        part('peak', metal, 0, 0.87, 0.66, 0.19, 1, 0.19, 0.26);
        lit('shard', color, 0, 0.42, 0.92, 0.05, 0.18, 0.06);
      });
      glow(0, 1.37, 0, 1.7, color);
    });
    const jewel = new THREE.Group();
    if(ancient){
      const band=new THREE.MeshStandardMaterial({color:0xc7a05d,roughness:.39,metalness:.64,
        emissive:0x39240b,emissiveIntensity:.22});
      const orb=new THREE.Mesh(new THREE.SphereGeometry(.13,20,12),
        new THREE.MeshStandardMaterial({color:0x9a7249,roughness:.35,metalness:.63,emissive:0x6f4014,emissiveIntensity:.3}));
      jewel.add(orb);
      const meridian=new THREE.Mesh(new THREE.TorusGeometry(.385,.023,7,48),band);
      const ecliptic=new THREE.Mesh(new THREE.TorusGeometry(.283,.030,6,44),band);
      ecliptic.rotation.set(1.21,.42,.43);
      jewel.add(meridian,ecliptic);
    }else{
      const outline=new THREE.Shape();
      outline.moveTo(0,.31);outline.quadraticCurveTo(.13,.21,.25,.22);
      outline.bezierCurveTo(.24,-.025,.18,-.19,0,-.33);
      outline.bezierCurveTo(-.18,-.19,-.24,-.025,-.25,.22);
      outline.quadraticCurveTo(-.13,.21,0,.31);
      const profile=new THREE.ExtrudeGeometry(outline,{depth:.045,bevelSize:.018,bevelThickness:.012,
        bevelSegments:2,curveSegments:10});
      const rim=new THREE.Mesh(profile,new THREE.MeshStandardMaterial({color:0xb0b3a6,metalness:.65,roughness:.39}));
      const face=new THREE.Mesh(profile,new THREE.MeshStandardMaterial({color:0x72bfb5,metalness:.30,roughness:.31,
        emissive:0x397d77,emissiveIntensity:.54}));
      face.scale.set(.84,.83,1.1);face.position.z=.014;
      jewel.add(rim,face);
    }
    jewel.position.set(point.x, 1.92, point.z);
    scene.add(jewel);
    treasures.push(jewel);
  }
  shrine(map.altar, false);
  shrine(map.relic, true);

  if (interior) interior.dress({scene, local, part, beam, glow, flame, brazier, theme, practicals});
  else if(!forge&&!celestial)for (const {x, z, w, d, h, barrier} of map.blocks) {
    const width = Math.max(w, d), depth = Math.min(w, d);
    local(x, z, w < d ? Math.PI / 2 : 0, () => {
      if (barrier) {
        partition(width);
        return;
      }
      if (grove && h > 3) {
        tree(h + 0.8, width, false);
        for (let k=0;k<14;k++) {
          const angle=random()*tau;
          const dist=width*(.29+random()*.22);
          const px=Math.cos(angle)*dist, pz=Math.sin(angle)*dist;
          const size=.75+random()*1.21;
          if(k%4===0)part('rock',dark,px,.12,pz,.71,.53,.87,random(),random(),random());
          part('fern',0xc0c09a,px,size*.44,pz,size,size,1,random()*.12,angle,random()*.24-.12);
        }
      } else if (grove) {
        // A broken natural outcrop lies fully inside the old low obstruction.
        part('rock',stone,-width*.12,h*.30,0,width*.78,h*1.47,depth*.96,.04,.06,-.09);
        part('slab',stone,width*.23,h*.17,.06,width*.48,h*1.05,depth*.79,-.13,-.22,.17);
        for(const side of [-1,1]){
          part('fern',0xcdc4a2,width*.22*side,.29,depth*.43*side,.94,.73,1,.09,side*1.23,-.15);
          brazier(side*(width*.5-.37),.08,.03,.66);
        }
      } else if (h > 3) {
          box(stone,0,.24,0,width,.48,depth);
          box(trim,0,.56,0,width*.89,.17,depth*.89);
          part('prism',stone,0,h*.47,0,width*.67,h*.85,depth*.67);
          for(let k=0;k<8;k++)local(0,0,k*tau/8,()=>{
            part('prism',trim,0,h*.51,width*.275,width*.16,h*.81,width*.16);
            part('prism',stone,0,.84,width*.275,width*.25,.37,width*.25);
            part('taper',trim,0,h-.57,width*.29,width*.25,.63,width*.25,Math.PI);
          });
          for(const [py,wide] of [[.48,.87],[1.04,.74],[h-1.12,.76],[h-.37,.86],[h-.17,.91]]){
            part('prism',trim,0,py,0,width*wide,.12,depth*wide);
          }
          for(let j=0;j<5;j++){
            const z=depth*.42+random()*.19, x=(random()-.5)*.66, tall=.14+.36*random();
            part('prism',0xcca875,x,tall/2,z,.08,tall,.08);
            flame(x,tall,z,.055,.11);
          }
          if (x < 0) {
            const drop=1.36+0.45*random();
            beam('pipe',metal,[-width*.31,h-.81,width*.40],[width*.31,h-.81,width*.40],.065);
            part('banner',0xf3e7cf,0,h-.83-drop*.5,width*.41,width*.48,drop,1,0,.02,0);
          }
          part('ivy',0xc8c9af,width*.25,h*.61,width*.35,.62,h*.26,1,0,.33,.15);
      } else {
        box(dark, 0, h * 0.49, 0, width, h * 0.96, depth);
        for (const y of [0.17, h - 0.15]) {
          box(trim, 0, y, 0, width + 0.08, 0.26, depth + 0.08);
        }
        const steps = Math.floor(width / 0.64);
        for (let i = 0; i < steps; i++) {
          const px = (i + 0.5 - steps / 2) * width / steps;
          box(stone, px, h / 2, 0, width / steps - 0.042, h - 0.5, depth + 0.05);
        }
        // Inset the west brazier on Bell Court's sarcophagus so the
        // approaching wizard can see the path into the Sanctum mirror.
        const bellCourt=abbey&&x===0&&z===19.5;
        for (const s of [-1, 1]) brazier(bellCourt&&s<0?-.45:s*(width/2-.5),h-.09,0,.72);
      }
      for (let i = 0; i < 30; i++) {
        const px = (random() - 0.5) * (width + 1.5);
        const pz = (i % 2 ? -1 : 1) * (depth / 2 + random() * 0.72);
        const size = random() * 0.37;
        if (grove || (abbey && i % 3 === 0)) {
          if(i%3===0)part('fern',0x9e9d7c,px,size*.52,pz,size*1.65,size*1.4,1,.04,random()*tau,.04);
          else part('rock',dark,px,.018,pz,size*.56,.06,size*.71,.1,random()*tau,.13);
        } else {
          part('rock', i % 3 ? dark : trim, px, 0.02, pz, size, size * 0.61, size * 1.4, 0, random() * tau);
        }
      }
    });
  }
  const spring=grove && !interior ? moonwell(scene,panorama,{local,part,beam,glow},theme) : null;
  submit();
  const fireTime = hearths(scene, fires);
  const drift = motes(scene, points, random, theme, style);
  const sills=breaches.length?breachCameraBlocks(breaches,celestial):[]
  const cameraBlocks=map.blocks.concat(sills)
  const lenses=new WeakMap()
  return {
    environmentTexture: panorama,
    erupt:pyre?.erupt,
    disturbWater:water?.step,
    plunge:water?.disturb,
    printStrength(x,z){
      if(celestial)return [.19,.095,.075,.276][snapshot[3412]|0];
      if(pyre)return .09;
      const column=Math.max(0,Math.min(112,Math.round((x+27)*112/54)));
      const row=Math.max(0,Math.min(112,Math.round((z+27)*112/54)));
      const wet=floorFields.get(map.blocks).weather[(row*113+column)*4];
      return grove?.13+.15*wet:Math.max(0,wet-.46)*.43;
    },
    get blocks(){
      if(!celestial)return cameraBlocks
      const shape=shoreMap(snapshot[3412]|0,snapshot[24])
      if(!lenses.has(shape))lenses.set(shape,shape.blocks.concat(sills))
      return lenses.get(shape)
    },
    spawns: map.spawns, chest: map.chest,
    setGates,
    update(time,dt=0) {
      if(celestial){
        const zone=snapshot[3412]|0
        scene.fog.color.setHex(zone===2?0x66443c:zone===1?0x577374:theme.fog)
        if(!zone)scene.fog.color.lerp(abyss,corruption(snapshot))
        moonlight.color.setHex(zone===2?0xffaa79:zone===1?0x9fd9df:theme.key)
        const dawn=THREE.MathUtils.smoothstep(snapshot[3426],.28,.88)
        if(dawn){
          scene.fog.color.lerp(morningMist,dawn)
          moonlight.color.lerp(daylight,dawn)
        }
        fill.intensity=.36+.34*dawn
        const ashore=zone===3
        scene.fog.density=ashore?.012:.018
        if(ashore){
          moonlight.color.setHex(0xffdece)
          moonlight.position.set(-16,21,-32)
          scene.fog.color.setHex(0xb8aeba)
        }else moonlight.position.set(19,30,-17)
        strand(time,snapshot,zone)
        wreck(time,snapshot,zone)
        for(const obj of horizon)obj.visible=!zone
        if(!zone)sky(time,snapshot)
        depths(time,snapshot,zone)
        palace(time,currentMask,snapshot);tide(snapshot,dt);seals(snapshot)
      }
      pyre?.update(time);
      windTime.value=time;
      if(portal){
        const offset=2056+portalIndex*8;
        portal.position.set(snapshot[offset],0,snapshot[offset+1]);
        portal.visible=!!snapshot[offset+4];
      }
      updateArcs?.(time);
      if(wards){
        wards.begin(time);
        let ward=0;
        for(let i=0;i<entries.length;i++){
          if(entries[i].portal)continue;
          const p=2056+8*i;
          wards.set(ward++,snapshot[p+6],i===snapshot[2049]?snapshot[2050]:0,snapshot[p+7]);
        }
        wards.end();
      }
      spring?.(time);
      interior?.update?.(time);
      drift(time);
      sealBreak.update(time);
      fireTime(time);
      practicals.forEach(({source,power},i)=>{source.intensity=(i===0&&pyre?power+pyre.flare():power)*(.97+.02*Math.sin(time*3.4+i)+.01*Math.sin(time*8.5));});
      curtains.forEach((plane, i) => {plane.material.userData.sealTime.value=time;plane.material.opacity = 0.97 + Math.sin(time * 2.4 + i) * 0.03;});
      treasures.forEach((object, i) => {
        object.position.y = 1.53 + 0.046 * Math.sin(time * 1.8 + i);
        object.rotation.y = time * 0.82 + i;
      });
    },
    dispose() {
      pyre?.dispose();
      panorama?.dispose();
      moonlight.shadow.dispose();
    }
  };
}
