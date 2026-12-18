// node --experimental-default-type=module Tools/verify-frost-lizard.mjs
import assert from 'node:assert/strict'
import {Scene,Vector3} from 'three'
import {lastHour} from '../Web/lastHour.js'

for(const lite of [false,true]){
  const scene=new Scene(),update=lastHour(scene,lite),d=new Float32Array(3500)
  d[1990]=6
  d[3412]=3
  d[1850]=2
  update(d,0)
  const root=scene.getObjectByName('The Last Hour')
  const mesh=root.getObjectByName('The Last Hour • relics and vestments')
  const chain=mesh.skeleton.bones.filter(b=>b.name==='Tether')
  // Check the rendered skin, not just bone pivots. The plane is y=0
  // before the camera and floor receive the same terrace displacement.
  const ids=mesh.geometry.attributes.skinIndex,p=new Vector3()
  const boots=new Set(),feet=new Set()
  mesh.skeleton.bones.forEach((bone,id)=>{
    if(bone.name==='Hour sabaton')boots.add(id)
    if(bone.name==='Talon')feet.add(id)
  })
  assert.equal(boots.size,2)
  assert.equal(feet.size,6)
  function checkFloor(state){
    let boot=Infinity,claw=Infinity,low=Infinity
    for(let j=0;j<ids.count;j++){
      const id=ids.getX(j),y=mesh.getVertexPosition(j,p).y
      if(boots.has(id))boot=Math.min(boot,y)
      if(feet.has(id))claw=Math.min(claw,y)
      low=Math.min(low,y)
    }
    assert.ok(low>=-.01,'below floor in state '+state+' by '+(-low))
    assert.ok(boot<.025&&claw<.025,'feet lost contact in state '+state)
  }
  const hand=root.getObjectByName('Thirteenth hand'),neck=root.getObjectByName('Scutes')
  assert.equal(chain.length,17)
  for(let cycle=0;cycle<2;cycle++){
    d[3456]=cycle
    for(let state=2;state<=7;state++)for(let i=0;i<=100;i++){
      d[10]+=.017
      d[1850]=state
      d[1857]=i/100
      d[1860]=Math.sin(d[10])
      d[1861]=Math.cos(d[10])
      d[1865]+=.08
      d[1866]=state===3?5:0
      update(d,.017)
      scene.updateMatrixWorld()
      assert.ok(root.visible)
      if(state>=3&&state<=6&&i%5===0)checkFloor(state)
      // Test both anchors and every joint through the closing eclipse.
      const prev=hand.localToWorld(new Vector3(0,-.196,.062))
      for(const link of chain){
        const half=(link.scale.y*.146-.053*hand.scale.x)/2
        const end=side=>link.localToWorld(new Vector3(0,side*half/link.scale.y,0))
        assert.ok(prev.distanceTo(end(-1))<1e-5,'link disconnected in state '+state)
        prev.copy(end(1))
      }
      assert.ok(prev.distanceTo(neck.localToWorld(new Vector3(.141,.714,1.088)))<1e-5,'collar disconnected')
    }
    d[1850]=8
    update(d,0)
    assert.ok(!root.visible)
  }
  console.log(lite?'Lite':'Full','two loops of hand, tether and collar animation passed')
}
