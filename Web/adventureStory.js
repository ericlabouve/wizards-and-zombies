import * as T from 'three'
import {cameraClearance} from './cameraCollision.js'
export const chambers=['Flooded Vestibule','Lantern Gallery','Ossuary','Scriptorium','Astral Engine','Pale Tribunal']
export const clues=[
  'Aster’s lantern is still warm. Follow the lights west.',
  'Someone has relit the lamps in the order you taught him.',
  'The dead are wearing the silver knots of your old company.',
  'Beside each name in Aster’s ledger is a home address.',
  'The great bell is ringing below the Tribunal.',
  'Aster is waiting by the bell. Approach him to speak.'
]
const lines=[
  "I raised the gravedigger first. Guess who dug up the rest?",
  "Come home, Aster. Let them rest. You can still stop this.",
  "Stop? I sent a dead man home last night. His wife opened the door.",
  "Oh, that scream! I’ll raise the whole city just to hear it again.",
  "Aster? No pulse.",
  "You should know better by now.",
  "Next time, I’m raising you.",
  "You won this time. Think I’m running scared?",
  "I’m leaving so I can break you on my terms.",
  "Catch me if you can, lil’ bitches!"
]
export function caption(beat,hero){return {speaker:beat===2||beat===5?hero:'Aster',line:lines[beat-1]}}
const a=new T.Vector3(),b=new T.Vector3(),eye=new T.Vector3(),target=new T.Vector3()
const candidate=new T.Vector3(),offset=new T.Vector3(),axis=new T.Vector3(),sideways=new T.Vector3()
const angles=[0,.32,-.32,.66,-.66]
let activeBoss,previousBeat,side=1,angle=0

function setupShot(beat,distance,progress){
  if(beat===1){
    target.lerpVectors(a,b,.48);target.y-=.12
    offset.set(distance*.19,.47,Math.max(2.35,distance*1.13+.8)-.2*progress)
  }else if(beat===5){
    target.lerpVectors(a,b,.22);target.y-=.12
    offset.set(1.9,.48,2.7-.38*progress)
  }else if(beat===6){
    // Leave room for the vial and forearm in profile against the face.
    target.copy(a);target.y-=.16
    offset.set(1.04,.13,1.48-.22*progress)
  }else if(beat===7){
    target.copy(a);target.y*=.68
    offset.set(2.6+progress*.5,-.38,3.2+progress*1.3)
  }else{
    target.copy(beat===2?b:a);target.y-=.07
    const length=(beat===2?2.05:beat===3?2.4:1.72)-.22*progress
    offset.set((beat===2?-1:1)*length*.85,.10,length*.68)
  }
}
function placeCamera(side,angle,blocks){
  const c=Math.cos(angle),s=Math.sin(angle)
  const axial=offset.x*c-offset.z*s, lateral=Math.max(.15,offset.x*s+offset.z*c)*side
  candidate.copy(target).addScaledVector(axis,axial).addScaledVector(sideways,lateral)
  const dx=candidate.x-target.x,dz=candidate.z-target.z
  const clearance=cameraClearance(target.x,target.z,dx,dz,target.y+offset.y,blocks)
  candidate.x=target.x+dx*clearance;candidate.z=target.z+dz*clearance
  candidate.y=target.y+offset.y
  return clearance
}
// Distance from an actor to the visible camera-to-speaker segment in plan.
function obstruction(p){
  const dx=candidate.x-target.x,dz=candidate.z-target.z
  const k=((p.x-target.x)*dx+(p.z-target.z)*dz)/Math.max(.0001,dx*dx+dz*dz)
  if(k<.06||k>1.18)return 0
  const gap=Math.hypot(p.x-target.x-k*dx,p.z-target.z-k*dz)
  return Math.max(0,.72-gap)
}
function bestAngle(beat,side,actors,blocks){
  let best=-Infinity
  for(const test of angles){
    let score=placeCamera(side,test,blocks)*3-Math.abs(test)*.14
    if(beat>1)score-=obstruction(beat===2?a:b)*4
    if(score>best){best=score;angle=test}
  }
  return best
}
function escapeCamera(camera,boss,actors,beat,seconds,blocks,data){
  // Track the crossing from beside the path so both the running silhouette and doorway read clearly.
  axis.set(data[1853],0,data[1854]);sideways.set(-axis.z,0,axis.x)
  a.set(data[1954],1.82,data[1955]);b.set(data[1952],2.12,data[1953])
  target.lerpVectors(a,b,beat===8?.34:beat===9?.54+.33*Math.min(1,seconds/2.6):1)
  const range=beat===10?4.4:Math.max(5.8,a.distanceTo(b)*1.32)
  offset.set(-range*.63,.62,range*.84)
  if(previousBeat!==beat){
    const left=bestAngle(1,-1,actors,blocks),right=bestAngle(1,1,actors,blocks)
    side=right>=left?1:-1;bestAngle(1,side,actors,blocks);previousBeat=beat
  }
  placeCamera(side,angle,blocks);camera.position.copy(candidate);camera.lookAt(target)
  if(obstruction(actors[0].root.position)>.22)actors[0].root.visible=false
  if(camera.fov!==54){camera.fov=54;camera.updateProjectionMatrix()}
}
export function storyCamera(camera,boss,actors,beat,seconds,blocks,data){
  if(beat>=8){escapeCamera(camera,boss,actors,beat,seconds,blocks,data);return}
  const player=actors[0].root,position=boss.root.position
  axis.subVectors(player.position,position);axis.y=0
  let distance=axis.length()
  if(distance<.001)axis.set(0,0,-1);else axis.multiplyScalar(1/distance)
  sideways.set(-axis.z,0,axis.x)
  if(distance<1.65){
    // Choose separate stage marks even when the interaction was triggered at the lectern.
    distance=1.65;player.position.x=position.x+distance*axis.x;player.position.z=position.z+distance*axis.z
  }
  boss.root.rotation.y=Math.atan2(axis.x,axis.z);player.rotation.y=Math.atan2(-axis.x,-axis.z)
  boss.face.getWorldPosition(a);player.getWorldPosition(b);b.y+=1.59
  const newScene=activeBoss!==boss
  if(newScene){
    // Choose one side of the line of action for the entire conversation.
    setupShot(1,distance,0)
    const right=bestAngle(1,1,actors,blocks),left=bestAngle(1,-1,actors,blocks)
    side=right>=left?1:-1;activeBoss=boss
  }
  const duration=beat===5?1.75:beat===6?2.4:beat===7?2.6:7.5
  const t=Math.min(1,seconds/duration)
  setupShot(beat,distance,t*t*(3-2*t))
  if(newScene||previousBeat!==beat){bestAngle(beat,side,actors,blocks);previousBeat=beat}
  placeCamera(side,angle,blocks);eye.copy(candidate)
  camera.position.copy(eye);camera.lookAt(target)
  const fov=beat===7?52:beat===1?56:beat===4||beat===6?39:45
  if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix()}
}
