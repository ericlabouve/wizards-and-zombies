import * as T from 'three';
import layout from './adventureMeadowLayout.json';
import {meadowGround,trailDistance,trailPebbles} from './meadowGround.js';
import {meadowScenery,meadowRandom,plantMeadow} from './meadowScenery.js';
import {meadowSkyline} from './meadowSkyline.js';
import {meadowFlowers} from './meadowFlowers.js';
import {fieldGates,teachingBoards} from './meadowWaymarks.js';
import {campWard,kingfisherBrook,reliquaryEntrance} from './meadowLandmarks.js';

export function buildAdventureMeadow(scene,{getTutorialBindings}){
  scene.background=new T.Color(0xb4c7ca);
  scene.fog=new T.FogExp2(0xb7c8c0,.0105);
  const sun=new T.DirectionalLight(0xffe3ad,2.58);
  sun.position.set(-24,34,-14);sun.castShadow=true;
  sun.shadow.mapSize.set(1536,1536);
  Object.assign(sun.shadow.camera,{near:1,far:121,left:-37,right:37,top:37,bottom:-37});
  sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00028;sun.shadow.normalBias=.035;
  const skyFill=new T.HemisphereLight(0xd7ecff,0x819452,1.31);
  scene.add(sun,skyFill);
  const ground=meadowGround(scene,layout),set=meadowScenery(scene),random=meadowRandom(220619);
  const clearSkyline=meadowSkyline(scene,meadowRandom(1608));
  plantMeadow(layout,set,random);
  const flowers=meadowFlowers(scene,layout,random);
  campWard(layout,set);
  const brook=kingfisherBrook(scene,set,ground.sky);
  reliquaryEntrance(scene,layout,set,random);
  const gates=fieldGates(scene,layout,set);
  const refreshSigns=teachingBoards(scene,layout,set,getTutorialBindings);
  trailPebbles(set,layout);
  set.submit();
  return {
    blocks:layout.blocks,spawns:layout.spawns,chest:null,environmentTexture:ground.sky,
    refreshSigns,printStrength:(x,z)=>.18*(1-T.MathUtils.smoothstep(trailDistance(x,z),.46,1.4)),
    setGates:mask=>gates.setGates(mask),
    dispose(){ground.dispose();clearSkyline();sun.shadow.dispose();},
    update(time,dt=1/60){set.timer.value=time;flowers(time);brook(time);gates.update(dt);}
  };
}
