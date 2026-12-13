import * as T from 'three';
import turfURL from './Art/meadow-turf.jpg';
import normalURL from './Art/pasture-earth.webp';
import {outdoorSoil} from './outdoorSoil.js';
import horizonURL from './Art/meadow-horizon.jpg';

export function meadowTexture(url,color=true) {
  const texture=new T.TextureLoader().load(url);
  texture.colorSpace=color?T.SRGBColorSpace:T.NoColorSpace;
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.anisotropy=4;
  return texture;
}

const walk = new T.CatmullRomCurve3([
  [-13,22],[-15.6,16.4],[-15.4,11.8],[-11.4,7.5],[-11,0],[-12.1,-6.4],
  [-10.3,-12.9],[-5.7,-14.2],[0,-12],[5.1,-11.3],[10.6,-9.3],
  [13.5,-5.5],[13,0],[11.6,5.7],[12.4,10.1],[14.7,15.1],[15,20]
].map(([x,z])=>new T.Vector3(x,0,z)));
const points=walk.getPoints(75);
const segments=points.slice(1).map((p,i)=>{
  const a=points[i],x=p.x-a.x,z=p.z-a.z;
  return {x:a.x,z:a.z,dx:x,dz:z,inv:1/(x*x+z*z)};
});

// Both the ground blend and planting use this centerline, so a worn path stays
// open beneath the flowers and bends naturally between the simulation's gates.
export function trailDistance(x,z){
  let nearest=1e8;
  for(const p of segments){
    const dx=x-p.x,dz=z-p.z,t=Math.max(0,Math.min(1,(dx*p.dx+dz*p.dz)*p.inv));
    const ox=dx-t*p.dx,oz=dz-t*p.dz;
    nearest=Math.min(nearest,ox*ox+oz*oz);
  }
  return Math.sqrt(nearest);
}

export function groundHeight(x,z){
  const edge=Math.max(Math.abs(x),Math.abs(z));
  const shoulder=T.MathUtils.smoothstep(edge,24,49);
  return -.005+shoulder*(1.9+1.4*Math.sin(x*.13+z*.029)+.7*Math.cos(z*.17-x*.07));
}

export function meadowGround(scene,layout) {
  const sky=meadowTexture(horizonURL);
  sky.wrapS=T.RepeatWrapping;sky.wrapT=T.ClampToEdgeWrapping;
  const dome=new T.Mesh(new T.SphereGeometry(1,36,18),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,depthTest:false,uniforms:{country:{value:sky}},
    vertexShader:`varying vec3 ray;
      void main(){ray=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position.z=gl_Position.w;}`,
    fragmentShader:`varying vec3 ray;uniform sampler2D country;
      void main(){
        vec3 d=normalize(ray);float v=asin(clamp(d.y,-1.,1.))*.98+.407;
        vec2 uv=vec2(atan(d.x,-d.z)/6.28318531+.25,clamp(v,0.,1.));
        vec3 col=texture2D(country,uv).rgb;
        col=mix(col,vec3(.245,.455,.68),smoothstep(.88,1.62,v));
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`
  }));
  dome.name='Starling foothills';dome.frustumCulled=false;dome.renderOrder=-100;scene.add(dome);
  const ground=new T.PlaneGeometry(112,112,112,112);
  ground.rotateX(-Math.PI/2);
  const pos=ground.attributes.position,weight=[],color=[];
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i);
    pos.setY(i,groundHeight(x,z));
    const fringe=.25*Math.sin(x*2.2+z*.8)+.13*Math.cos(z*2.7-x*.9);
    const wear=1-T.MathUtils.smoothstep(trailDistance(x,z)+fringe,.61,1.78);
    weight.push(wear);
    let contact=1;
    for(const wall of layout.blocks){
      const dx=Math.max(0,Math.abs(x-wall.x)-wall.w*.5),dz=Math.max(0,Math.abs(z-wall.z)-wall.d*.5);
      contact=Math.min(contact,.68+.32*T.MathUtils.smoothstep(dx*dx+dz*dz,.10,1.36));
    }
    const patch=contact*(.82+.12*Math.sin(x*.32+Math.sin(z*.24))+.07*Math.cos(z*.63-x*.24));
    color.push(patch*(.94+.06*wear),patch*(1.03-.03*wear),patch*(.85+.15*wear));
  }
  ground.setAttribute('trailWear',new T.Float32BufferAttribute(weight,1));
  ground.setAttribute('color',new T.Float32BufferAttribute(color,3));ground.computeVertexNormals();
  const turf=meadowTexture(turfURL),normals=meadowTexture(normalURL,false);
  turf.repeat.set(56,56);normals.repeat.copy(turf.repeat);
  const grass=new T.MeshStandardMaterial({map:turf,normalMap:normals,roughness:.94,
    normalScale:new T.Vector2(.82,.82),vertexColors:true});
  outdoorSoil(grass,false,meadowTexture);
  const earth=new T.Mesh(ground,grass);earth.receiveShadow=true;earth.name='Buttercup pasture and bridle path';scene.add(earth);
  return {sky,dispose(){sky.dispose();}};
}

// Hooves and runoff push loose flint toward the verge. Reuse the fieldstone
// batch already drawn for the brook so these stones need no extra draw call.
export function trailPebbles(set,layout){
  let state=52746;
  const next=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
  const flints=[0xb8ae92,0xa9ad94,0x8c9278,0xb7a794,0x878e81];
  for(let bank=0;bank<29;bank++){
    const station=(bank+.3+next()*.4)/30;
    const toe=walk.getPointAt(station),along=walk.getTangentAt(station);
    const side=next()<.5?-1:1;
    const count=2+Math.floor(next()*4);
    for(let i=0;i<count;i++){
      const offset=side*(.58+next()*.96),step=(next()-.5)*1.75;
      const x=toe.x+along.z*offset+along.x*step,z=toe.z-along.x*offset+along.z*step;
      if(Math.abs(x-layout.entrance.x)<2 && z>layout.entrance.z-1)continue;
      if(layout.blocks.some(b=>Math.abs(x-b.x)<b.w*.5+.16 && Math.abs(z-b.z)<b.d*.5+.16))continue;
      const length=(i===0?.12:.038)+next()*(i===0?.15:.082);
      const height=length*(.35+next()*.33),width=length*(.55+next()*.47);
      set.part('glacial',flints[Math.floor(next()*flints.length)],x,groundHeight(x,z)+height*.12,z,
        length,height,width,(next()-.5)*.58,next()*6.28,(next()-.5)*.4);
    }
  }
}
