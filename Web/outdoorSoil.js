import {CatmullRomCurve3,Vector3,MathUtils} from 'three';
import trailColor from './Art/meadow-trail.jpg';
import trailSurface from './Art/trail-earth.webp';

// The shortcuts meet at the casting circle. The longer track passes through
// each opening in the outer glades, including the second approach to Moonwell.
const forestTracks=[
  [[-1,21],[-1,15],[1.3,9],[.3,3],[-1.7,-1],[-3,-7],[-5.5,-12],[-6,-15.5]],
  [[-19,4],[-15.8,3.3],[-9,3.8],[-4.7,4.2],[.3,3],[3.5,4.7],[5.2,8.2],[8,10],[13,10],[17,9]],
  [[-1,19],[-8,19],[-16,15],[-16.7,10.5],[-14.5,4],[-15.3,-2],[-16,-7],[-17,-12],[-14,-18],[-5.8,-15.6],[1,-16.5],[8,-15],[15.8,-14],[17.2,-8],[15,0],[16.4,4.2],[17,9],[13.6,16.6],[8,19],[-1,19]]
];
const trackCells=new Map();
const cellKey=(x,z)=>(x+16)*64+z+16;
for(const route of forestTracks){
  const line=new CatmullRomCurve3(route.map(([x,z])=>new Vector3(x,0,z))).getPoints(route.length*3);
  for(let i=1;i<line.length;i++){
    const a=line[i-1],b=line[i],dx=b.x-a.x,dz=b.z-a.z;
    const sector={x:a.x,z:a.z,dx,dz,inv:1/(dx*dx+dz*dz)};
    const minX=Math.floor((Math.min(a.x,b.x)-2.3)/4),maxX=Math.floor((Math.max(a.x,b.x)+2.3)/4);
    const minZ=Math.floor((Math.min(a.z,b.z)-2.3)/4),maxZ=Math.floor((Math.max(a.z,b.z)+2.3)/4);
    for(let x=minX;x<=maxX;x++)for(let z=minZ;z<=maxZ;z++){
      const key=cellKey(x,z);
      if(!trackCells.has(key))trackCells.set(key,[]);
      trackCells.get(key).push(sector);
    }
  }
}
export function forestTrailWear(x,z){
  const segments=trackCells.get(cellKey(Math.floor(x/4),Math.floor(z/4)));
  if(!segments)return 0;
  let nearest=6;
  for(const s of segments){
    const ox=x-s.x,oz=z-s.z,t=Math.max(0,Math.min(1,(ox*s.dx+oz*s.dz)*s.inv));
    nearest=Math.min(nearest,(ox-s.dx*t)**2+(oz-s.dz*t)**2);
  }
  const feather=.23*Math.sin(x*1.23+z*.65)+.13*Math.sin(z*1.91-x*.53);
  return 1-MathUtils.smoothstep(Math.sqrt(nearest)+feather,.29,1.63);
}

// R/G are tangent normals, B is height, and A is roughness. The path uses
// the matching scan for both its shading and the height of its pebbles.
export function outdoorSoil(material,forest,load){
  const soilColor=load(trailColor,true),soilDetail=load(trailSurface,false);
  // Keep the auxiliary maps visible to the existing level resource disposer.
  material.trailAlbedo=soilColor;
  material.trailSurface=soilDetail;
  material.onBeforeCompile=shader=>{
    shader.uniforms.trailAlbedo={value:soilColor};
    shader.uniforms.trailDetail={value:soilDetail};
    const varyings='varying vec2 groundXZ;varying vec2 groundWeather;varying vec2 soilUv;varying float trailAmount;';
    shader.vertexShader=varyings+'attribute float trailWear;\n'+(forest?'attribute vec4 weather;\n':'')+shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      groundXZ=position.xz;
      trailAmount=trailWear;
      ${forest?`vMapUv+=weather.zw;
        vNormalMapUv+=weather.zw;
        groundWeather=weather.xy;`:`float brookEdge=1.-smoothstep(1.,5.,length((position.xz-vec2(7.6,-11.1))*vec2(.60,1.)));
        groundWeather=vec2(.20+.10*sin(.30*position.x+.21*position.z)+.06*cos(.52*position.z-.17*position.x)+.58*brookEdge,trailWear);`}
      soilUv=vec2(position.x,-position.z)*${forest?'.68':'.72'}+vec2(.055*sin(position.z*.42),.07*cos(position.x*.48));
    `);
    shader.fragmentShader=varyings+'uniform sampler2D trailAlbedo,trailDetail;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',`
        ${forest?'':'if(abs(groundXZ.x-15.)<1.58 && groundXZ.y>18.10 && groundXZ.y<26.2)discard;'}
        vec2 coverUv=vMapUv,pathUv=soilUv;
        // A single bounded offset gives stones and leaves a little parallax
        // at boot-level angles. Distant and grazing pixels keep stable mips.
        float nearField=1.-smoothstep(4.,11.,vViewPosition.z);
        float amount=trailAmount;
        vec2 gdx=dFdx(coverUv),gdy=dFdy(coverUv),pdx=dFdx(pathUv),pdy=dFdy(pathUv);
        if(nearField>0.){
          vec2 toward=cameraPosition.xz-groundXZ;
          vec2 ray=vec2(toward.x,-toward.y)/max(1.,length(toward)*.32+cameraPosition.y);
          float height=amount>.55?textureGrad(trailDetail,pathUv,pdx,pdy).b:textureGrad(normalMap,coverUv,gdx,gdy).b;
          vec2 shift=ray*(height-.49)*nearField;
          coverUv+=shift*${forest?'.014':'.011'};
          pathUv+=shift*.013;
        }
        vec4 cover=vec4(.5,.5,.5,.9),path=cover;
        vec3 litter=vec3(0.),stone=vec3(0.);
        if(${forest?'true':'amount<.999'}){
          cover=textureGrad(normalMap,coverUv,gdx,gdy);
          litter=textureGrad(map,coverUv,gdx,gdy).rgb;
        }
        if(amount>.001){
          path=textureGrad(trailDetail,pathUv,pdx,pdy);
          stone=textureGrad(trailAlbedo,pathUv,pdx,pdy).rgb;
        }
        // Tall leaf tips and grass blades project into the edge of the track.
        // Dark spaces between blades fill with exposed soil first.
        float ruggedEdge=(path.b-cover.b)*2.45*amount*(1.-amount);
        float bare=smoothstep(.08,.94,amount+ruggedEdge)${forest?'*.92':''};
        vec4 groundDetail=mix(cover,path,bare);
        float wet=smoothstep(.11,.78,groundWeather.x)*(1.-smoothstep(.21,.65,groundDetail.b));
        vec3 loam=stone*${forest?'vec3(.84,.72,.63)':'vec3(.93,.87,.75)'};
        diffuseColor.rgb*=mix(litter,loam,bare)*(1.-wet*${forest?'.34':'.22'});
      `).replace('#include <normal_fragment_maps>',`
        vec2 xy=(groundDetail.rg*2.-1.)*normalScale;
        xy*=1.-wet*.50;
        normal=normalize(tbn*vec3(xy,sqrt(max(.06,1.-dot(xy,xy)))));
      `).replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor=mix(groundDetail.a,.23,wet*${forest?'.97':'.78'});
      `);
  };
  material.customProgramCacheKey=()=>forest?'forest-leaf-mould':'meadow-bridleway';
}
