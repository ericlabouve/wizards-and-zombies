import test from 'node:test'
import assert from 'node:assert/strict'
import {register} from 'node:module'
import {creation} from './creation.mjs'

// The browser code is ESM even on Node versions that infer CommonJS for .js.
register('data:text/javascript,'+encodeURIComponent(`
  export function load(url,context,next){
    if(url.includes('/Web/')&&url.endsWith('.js'))context={...context,format:'module'}
    return next(url,context)
  }
`))
const {createdArt}=await import('../Web/createdArt.js')

const start=[0,0,0,0,0,0,0,1],end=[2,2,0,0,0,0,180,3]
const design={
  name:'Clockwork Lantern',duration:4,palette:['#123456','#FFFFFF'],
  parts:[[-1,'joint',0,0,0,0,1,1,1],[0,'flame',1,1,0,0,1,1,1]],
  program:[['wait',3,0,1],['burst',1,90,6]],
  tracks:[[0,[start,end]]]
}

test('canonical tracked designs have compact, stable wire data and default to no preset motion',()=>{
  const raw=structuredClone(design)
  raw.parts[0].push(0,0,0,'still',0,0,0)
  raw.parts[1].push(0,0,80)
  raw.tracks.unshift([1,[start,[1.4444,-12,0,12,3600,-3600,0,4]]])
  const validated=creation(raw)
  assert.deepEqual(validated.parts.map(p=>p.length),[9,12])
  assert.deepEqual(validated.tracks.map(t=>t[0]),[0,1])
  assert.equal(validated.tracks[1][1][1][0],1.444)
  assert.deepEqual(creation(JSON.parse(JSON.stringify(validated))),validated)
  raw.tracks[1][1][0][0]=10
  assert.equal(validated.tracks[0][1][0][0],0)
  raw.parts[0][12]='spin'
  assert.equal(creation(raw),null)
  delete raw.tracks
  assert.equal(creation(raw).parts[0][12],'spin')
})

test('reject invalid, ambiguous, static, empty and off-timeline motion',()=>{
  const invalid=[null,[],{},[[]],[[0,[start]]],[[0,[start,end],1]],[[1.5,[start,end]]],
    [[2,[start,end]]],[[0,[start,end]],[0,[start,end]]],[[0,[start,end.slice(0,7)]]],
    [[0,[start,[4,...start.slice(1)]]]],[[0,[end,start]]],[[0,[start,[.0003,...end.slice(1)]]]],
    [[0,[[0,0,0,0,0,0,0,0],[1,2,0,0,0,0,0,0]]]]]
  for(const [i,value] of [[0,4.01],[0,-.1],[1,12.1],[2,-12.1],[3,Infinity],[4,3601],
    [5,-3601],[6,'1'],[7,NaN],[7,-1],[7,4.1]])invalid.push([[0,[start,end.with(i,value)]]])
  for(const tracks of invalid)assert.equal(creation({...design,tracks}),null)
  const orphan=structuredClone(design)
  orphan.parts[1][0]=-1
  assert.equal(creation(orphan),null)
})

test('dense animation and large rigs share a single payload budget',()=>{
  const parts=Array.from({length:4},()=>[-1,'star',1,0,0,0,1,1,1])
  const makeTracks=counts=>counts.map((n,i)=>[i,Array.from({length:n},(_,k)=>[k/10,k/10,0,0,0,0,0,1])])
  assert.ok(creation({...design,parts,tracks:makeTracks([32,32,32,24])}))
  for(const counts of [[33],[32,32,32,25]])assert.ok(creation({...design,parts,tracks:makeTracks(counts)}))
  const big=Array.from({length:64},()=>[-1,'star',1,-4.123,-4.123,-4.123,5.123,5.123,5.123,-719.123,-719.123,-719.123])
  const tracks=makeTracks([30,30,30,30])
  for(const [,keys] of tracks)for(const key of keys)key.splice(2,6,-11.123,-11.123,-3599.123,-3599.123,-3599.123,3.999)
  assert.ok(creation({...design,parts:big}))
  assert.ok(creation({...design,parts,tracks}))
  assert.ok(creation({...design,parts:big,tracks}))
  assert.equal(creation({...design,parts:Array(10).fill(big).flat(),tracks}),null)
})

function sample(raw){
  const {root,update}=createdArt(creation(raw))
  assert.equal(root.children.length,1,'only the authored mesh, with no procedural VFX')
  return age=>{
    update(100,raw.duration-age,1,1)
    root.updateMatrixWorld(true)
    return root.children[0].skeleton.bones[0].matrixWorld.elements.slice()
  }
}
function close(a,b){
  assert.ok(Math.abs(a-b)<1e-8,a+' != '+b)
}

test('sample articulated transforms from age, with no automatic flame, timer or fade',()=>{
  const frame=sample(design),mid=frame(1)
  close(mid[12],1)
  close(mid[13],2)
  close(mid[1],2)
  close(frame(0)[12],1)
  close(frame(2)[12],-1)
  assert.deepEqual(frame(2),frame(3.99))
  assert.deepEqual(frame(1),mid)
})

test('nested child scale follows the parent through zero without exponential growth',()=>{
  const parts=Array.from({length:64},(_,i)=>[i-1,i===63?'orb':'joint',0,1,0,0,1,1,1])
  const tracks=Array.from({length:60},(_,i)=>[i,[start.with(7,0),[2,0,0,0,0,0,0,4]]])
  const frame=sample({...design,parts,tracks})
  close(frame(0)[0],0)
  close(frame(0)[12],1)
  close(frame(2)[0],4)
  close(frame(2)[12],1+63*4)
  close(frame(0)[0],0)
})

test('uneven keys ease into holds and never overshoot or wrap full rotations',()=>{
  const keys=[start,[.1,1,0,0,0,0,360,4],[2,1,0,0,0,0,360,0],[3,1,0,0,0,0,360,1]]
  const frame=sample({...design,tracks:[[0,keys]]})
  assert.ok(frame(.05)[0]<-1)
  for(let i=0;i<400;i++){
    const m=frame(i/100),scale=Math.hypot(m[0],m[1])
    assert.ok(scale<=4+1e-8)
    if(i>200)assert.ok(scale<=1+1e-8)
  }
})

test('only tracked summons with time before a reachable first burst can show the dial',()=>{
  const request={...design,countdown:true}
  const valid=creation(request)
  assert.equal(valid.countdown,true)
  assert.deepEqual(creation(JSON.parse(JSON.stringify(valid))),valid)
  assert.ok(!('countdown' in creation(design)))
  for(const countdown of [3,'3','true',null,{}])assert.equal(creation({...design,countdown}),null)
  assert.equal(creation({...request,tracks:undefined}),null)
  const [wait,burst]=design.program
  for(const program of [[wait],[burst,wait,burst],[['wait',4,0,1],burst],[wait,wait,burst]])
    assert.equal(creation({...request,program}),null)
})

test('dial follows the summon and rings once per beat before the first burst only',t=>{
  const oldDocument=globalThis.document
  t.after(()=>{if(oldDocument===undefined)delete globalThis.document;else globalThis.document=oldDocument})
  const digits=[],sounds=[]
  const context={
    clearRect(){},
    measureText:()=>({actualBoundingBoxAscent:85,actualBoundingBoxDescent:2}),
    fillText:digit=>digits.push(digit)
  }
  globalThis.document={createElement:()=>({getContext:()=>context})}
  const play=(...args)=>sounds.push(args)
  const [wait,burst]=design.program
  const spec=creation({...design,duration:6,countdown:true,program:[['seek',.7,0,4],['wait',.3,0,1],wait,burst,burst]})
  const {root,update}=createdArt(spec,play)
  assert.equal(root.children.length,2,'only mesh and dial')
  const [mesh,dial]=root.children
  const frame=age=>update(77,spec.duration-age,0,0)
  frame(0)
  assert.equal(dial.visible,true)
  assert.deepEqual(sounds,[])
  root.position.set(8,1,-3)
  root.updateMatrixWorld(true)
  close(dial.matrixWorld.elements[12],8)
  close(dial.matrixWorld.elements[13],4.26)
  close(dial.matrixWorld.elements[14],-3)
  for(const age of [1,1,1.2,2,2.1,3,3.99])frame(age)
  assert.deepEqual(digits,['4','3','2','1'])
  assert.equal(dial.visible,true)
  for(const age of [4,4,4.2,5,3.95,4.1,5.99])frame(age)
  assert.equal(dial.visible,false)
  assert.equal(mesh.visible,true,'authored pose remains in control of the effect')
  assert.deepEqual(sounds,[['summonBell',3],['summonBell',2],['summonBell',1],['boom',0]])
  const plain=createdArt(creation(design),play)
  plain.update(77,.5)
  assert.equal(plain.root.children.length,1)
  assert.equal(sounds.length,4)
})

test('long looping art, palette images, extra colors, solids and overlapping barrier rigs',async()=>{
  const {divineArt}=await import('../Web/godArt.js')
  const {Scene}=await import('three')
  const raw={...design,duration:120,loop:2,program:[['barrier',1,100,8]],
    profiles:Array(6).fill([[-1,0,0,.1,.1],[1,0,0,.5,.5]]),
    palette:[...design.palette,...Array(8).fill('#44aaee')],
    skins:[[9,2,[0,1,1,0]]],
    parts:[...design.parts,...Array(70).fill([0,'profile5',9,0,1,0,.1,.2,.2])]}
  const spell=creation(raw)
  assert.deepEqual(creation(spell),spell)
  for(const invalid of [{duration:121},{loop:1},{health:3001},{skins:[[9,2,[0,1,1,10]]]},{skins:[[0,3,[0,1]]]}])
    assert.equal(creation({...raw,...invalid}),null)
  const scene=new Scene(),d=new Float32Array(8210)
  const render=divineArt(scene,()=>0,new Map([[1,spell],[2,creation(design)]]))
  d[3500]=38;d[3564]=1;d[3506]=119;d[3540]=15;d[3545]=8
  d[8192]=1;d[8193]=4;d[8194]=38;d[8202]=2;d[8200]=3
  render(d,[])
  assert.equal(scene.children.length,2)
  const [rig,dome]=scene.children[0].children
  assert.ok(dome.visible&&dome.scale.x===8)
  assert.ok(rig.material.map.isDataTexture)
  assert.equal(rig.geometry.attributes.uv.count,rig.geometry.attributes.position.count)
  const first=rig.children[0].position.clone()
  d[3506]=3;d[8192]=0;render(d,[])
  assert.deepEqual(rig.children[0].position,first)
  assert.equal(scene.children.length,1)
  d[3500]=0;render(d,[])
  assert.equal(scene.children.length,0)
})
