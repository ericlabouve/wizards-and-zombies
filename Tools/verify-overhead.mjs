import assert from 'node:assert/strict'
import {Scene,FogExp2,PerspectiveCamera,Vector3} from 'three'
import {readFileSync} from 'node:fs'
const source=readFileSync(new URL('../Web/coopView.js',import.meta.url),'utf8')
  .replace("'three'",JSON.stringify(import.meta.resolve('three')))
const {overheadView}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'))

const scene=new Scene(),eye=new PerspectiveCamera(55,1,.07,190),point=new Vector3()
scene.fog=new FogExp2(0x29424c,.026)
const view=overheadView(scene,{endless:true})
const frame=new Float32Array(64)
frame[36]=frame[52]=100
function check(x,z,u,v){
  frame[32]=x;frame[33]=z;frame[48]=u;frame[49]=v
  view.update(eye,frame,1/60)
  for(const i of [32,48])if(frame[i+4]>0){
    for(const y of [0,3.8]){
      point.set(frame[i],y,frame[i+1]).project(eye)
      assert(Math.abs(point.x)<=.90001&&point.y>=-.68001&&point.y<=.70001&&Math.abs(point.z)<1,JSON.stringify({point,x,z,u,v,aspect:eye.aspect}))
    }
  }
}
for(const aspect of [21/9,16/9,16/10,4/3,1,9/16]){
  eye.aspect=aspect;eye.updateProjectionMatrix()
  view.enabled(true)
  check(0,0,0,0)
  const height=eye.position.y
  for(let n=0;n<60;n++)check(n/15,0,-n/15,0)
  assert.equal(eye.position.y,height)
  // Move out to every boundary and test hard cuts between corners.
  for(const a of [-1,0,1])for(const b of [-1,0,1]){
    for(let n=0;n<=230;n++)check(a*n/10,b*n/10,-a*n/10,-b*n/10)
    check(-23*a,-23*b,23*a,23*b)
  }
  frame[36]=0
  for(let n=0;n<300;n++)check(23,23,-23,-23)
  assert(Math.abs(eye.position.y-height)<.1)
  frame[36]=100
  check(23,23,-23,-23)
  assert(eye.position.y>height)
  view.enabled(false)
  assert.equal(scene.fog.density,.026)
}
console.log('Endless camera kept both living wizards framed through full-arena travel, falls and revivals at six aspect ratios.')
