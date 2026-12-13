import * as T from 'three';
import atlasURL from './Art/meadow-skyline.webp';
import {groundHeight,meadowTexture} from './meadowGround.js';

// Trees on the far slope are beyond every playable boundary. Their anchored
// impostors supply a second layer of parallax between the modeled oaks and hills.
export function meadowSkyline(scene,random){
  const atlas=meadowTexture(atlasURL);atlas.wrapS=atlas.wrapT=T.ClampToEdgeWrapping;
  const points=[];
  for(const [angle,radius,count] of [[.15,43,3],[.85,46,4],[1.58,42,2],[2.33,48,3],[3.08,45,4],[3.83,47,2],[4.48,42,4],[5.34,47,3],[5.92,44,2]]){
    for(let i=0;i<count;i++){
      const a=angle+(i-count*.5)*.082,r=radius+random()*5;
      const x=Math.cos(a)*r,z=Math.sin(a)*r,species=(i+Math.round(angle*3))%3;
      const height=4.9+random()*5.1;
      points.push({x,z,y:groundHeight(x,z)-.17,w:height*(species===1?.76:1.02),h:height,species,flip:random()>.5?1:-1});
    }
  }
  const g=new T.PlaneGeometry(1,1),cell=new Float32Array(points.length),mirror=new Float32Array(points.length);
  const mat=new T.ShaderMaterial({uniforms:{fieldTrees:{value:atlas},haze:{value:scene.fog.color}},side:T.DoubleSide,
    vertexShader:`attribute float cell,mirror;varying vec2 sampleUV;varying float fogFactor;
      void main(){
        vec3 foot=instanceMatrix[3].xyz;
        vec2 side=normalize(vec2(cameraPosition.z-foot.z,foot.x-cameraPosition.x));
        vec3 p=foot+vec3(side.x*position.x*instanceMatrix[0][0],(position.y+.5)*instanceMatrix[1][1],side.y*position.x*instanceMatrix[0][0]);
        sampleUV=vec2((cell+.5+(uv.x-.5)*mirror)/3.,uv.y);
        fogFactor=1.-exp(-.000125*dot(cameraPosition-p,cameraPosition-p));
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`uniform sampler2D fieldTrees;uniform vec3 haze;varying vec2 sampleUV;varying float fogFactor;
      void main(){
        vec4 c=texture2D(fieldTrees,sampleUV);
        if(c.a<.43)discard;
        gl_FragColor=vec4(mix(c.rgb*vec3(.81,.92,.83),haze,clamp(fogFactor,.13,.65)),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.InstancedMesh(g,mat,points.length);
  for(const [i,p] of points.entries()){
    mesh.setMatrixAt(i,new T.Matrix4().makeScale(p.w,p.h,p.w).setPosition(p.x,p.y,p.z));
    cell[i]=p.species;mirror[i]=p.flip;
  }
  g.setAttribute('cell',new T.InstancedBufferAttribute(cell,1));g.setAttribute('mirror',new T.InstancedBufferAttribute(mirror,1));
  mesh.name='Trees beyond the field';mesh.frustumCulled=false;scene.add(mesh);
  return ()=>atlas.dispose();
}
