// A party playing the release WASM. No writes to the snapshot, no test
// exports, one local HUD per controller. React five times a second, ten on the faster return.
import assert from 'node:assert/strict'
import layout from '../Web/orreryLayout.json'
import {nextSeal} from '../Web/orreryRoutes.js'

const directions=Array.from({length:16},(_,i)=>[Math.cos(i*Math.PI/8),Math.sin(i*Math.PI/8)])
function decide(c){
  const {d,seat,core}=c,x=d[32],z=d[33]
  const dist=(a,b)=>Math.hypot(a-x,b-z)
  const open=(a,b)=>core.canLean(a-x,b-z)
  const guardian=d[1850]>=2&&d[1850]<=6
  const danger=[],goal=nextSeal(d)
  let nearest=Infinity,enemy=-1
  for(let i=96;i<800;i+=16)if(d[i+4]>0){
    const range=dist(d[i],d[i+1])
    if(range<nearest&&open(d[i],d[i+1])){enemy=i;nearest=range}
    if(range<7)danger.push(i)
  }
  const rematch=d[3456]&&guardian&&d[1990]>=5
  if(guardian&&(nearest>4||rematch&&open(d[1851],d[1852])))enemy=1851
  let tx=0,tz=2,use=-1
  if(goal&&d[2]>=layout.gates[goal.to].cost){
    tx=goal.gap.cx;tz=goal.gap.cz
    use=goal.to===5?13:goal.to+1
  }else if(guardian||d[1850]===1){
    const dx=x-d[1851],dz=z-d[1852],r=Math.max(.1,dist(d[1851],d[1852]))
    tx=d[1851];tz=d[1852]
    if(r<14&&open(tx,tz)){
      const side=seat%2?-1:1
      tx+=(8*dx+side*4*dz)/r;tz+=(8*dz-side*4*dx)/r
    }
  }else{
    let best=Infinity
    for(let j=0;j<d[4096];j++){
      const i=4098+j*3,mask=d[i+2]&4095
      if(!mask&&(!d[i+2]||d[1963]>18))continue
      const score=dist(d[i],d[i+1])+(mask?mask&(mask-1)?-4:0:4)
      if(score<best&&open(d[i],d[i+1])){best=score;tx=d[i];tz=d[i+1]}
    }
    if(best===Infinity&&enemy>=0){tx=d[enemy];tz=d[enemy+1]}
  }
  // In a rematch a single sweep can decide the fight. Move onto a
  // nearby brass dial when the clock winds up, then resume attacking.
  if(d[3456]&&guardian&&(d[3233]===4||d[3233]===6)&&(d[1850]===4||d[1850]===5)){
    let safe=8
    for(let j=2151;j<2172;j+=3){
      const a=d[j],b=d[j+1],r=dist(a,b)
      if(r<safe&&open(a,b)){safe=r;tx=a;tz=b}
    }
  }
  // Find a line around the back of the Crown and the sealed southern bay.
  if(!open(tx,tz)&&Math.abs(x)>11&&Math.abs(tx)<10){
    tx=x<0?-10:11.8;tz=x<0?7.75:.5
  }
  let best=-Infinity,mx=0,mz=0
  for(const [a,b] of directions){
    const px=x+a*1.5,pz=z+b*1.5
    if(!open(px,pz))continue
    let score=dist(tx,tz)-Math.hypot(px-tx,pz-tz)
    if(c.stick)score+=.33*(a*c.stick.mx+b*c.stick.mz)
    for(const i of danger)score-=.91*Math.max(0,3.45-Math.hypot(px-d[i],pz-d[i+1]))
    if((d[3452]<0||rematch&&d[1850]===4)&&(d[3233]===2||d[3233]===5)){
      for(let j=0;j<d[3236];j++){
        score-=2*Math.max(0,3.8-Math.hypot(px-d[3242+2*j],pz-d[3243+2*j]))
      }
    }
    if(score>best){best=score;mx=a;mz=b}
  }
  const aim=enemy<0?[mx,mz]:[d[enemy]-x,d[enemy+1]-z]
  const yaw=Math.atan2(aim[0],-aim[1])*32768/Math.PI
  let slot=enemy<0?-1:0
  if(d[1963]>17){
    if(d[38]===2&&d[36]<d[37]-35&&!d[15])slot=1
    else if(d[38]===0&&d[44]<10&&!d[15]&&enemy>=0)slot=1
    else if(guardian&&d[38]===3&&d[5]&8&&!d[17])slot=3
    else if(nearest<5&&!d[16])slot=2
  }
  return {mx,mz,yaw,slot,use}
}

function controls(frame,tick,c){
  const {seat,d}=c,p=4+10*seat
  if(!c.stick||tick%(d[3456]?3:6)===0)c.stick=decide(c)
  const {mx,mz,yaw,slot,use}=c.stick
  const eta=(d[32]*d[3449]+d[33]*d[3450]+d[3451])/d[2140]-d[2141]
  let flags=4|256|(seat%2?512:0)
  const jumpSweep=d[3456]&&d[1990]>=5&&d[3233]===1&&d[1850]===4&&d[1857]>.89
  if((jumpSweep||d[3424]||eta>0&&eta<.31)&&!d[7])flags|=1
  if(use>=0&&d[25]===use)flags|=2|((use+1)<<10)
  frame.setInt8(p+2,Math.round(mx*127))
  frame.setInt8(p+3,Math.round(mz*127))
  frame.setInt16(p+4,yaw,true)
  frame.setInt8(p+6,-10)
  frame.setInt8(p+7,slot)
  frame.setUint16(p+8,flags,true)
}

export function expedition(clients,advance,compare,cycles=0){
  const d=clients[0].d,seen=new Set(),battles=new Set()
  const seconds=[0,0,0,0,0,0],moves=seconds.map(()=>new Set())
  let after=0,depth=0,falling=0,lap=0,inventory
  const inventoryBySeat=()=>clients.map(({d})=>[d[2],d[3],d[4],d[5],d[11],d[38],d[1960],d[3274],d[3283]])
  for(let tick=1;tick<=30*60*24&&!d[9];tick++){
    const frame=new DataView(new ArrayBuffer(4+10*clients.length))
    frame.setUint32(0,tick,true)
    for(const c of clients)controls(frame,tick,c)
    for(const c of clients){
      advance(c,frame,tick)
      if(c.seat)compare(d,c,4,tick)
    }
    // Request local recovery at each change of shore, even in the
    // middle of a checkpoint window. No transfer of client memory.
    if(tick%150===0||depth!==d[3412]||falling!==d[3413]||d[12]){
      const digest=clients[0].history.digest()
      for(const c of clients.slice(1))assert.equal(c.history.digest(),digest)
      if(depth!==d[3412])assert.ok(clients.at(-1).history.repair(tick,digest))
    }
    if(cycles&&d[3413]===4&&falling!==4)inventory=inventoryBySeat()
    if(cycles===2&&d[1871]){
      assert.equal(lap,1)
      assert.equal(falling,5)
      assert.deepEqual([...seen],[0,1,2,3])
      assert.deepEqual([...battles],[1,2,3,4,5,6])
      for(const c of clients)assert.equal(c.d[1871],1)
      console.log(clients.length,'players healed the world on wave',d[0])
      return
    }
    if(cycles&&lap!==d[3456]){
      assert.deepEqual(inventoryBySeat(),inventory)
      assert.equal(d[3456],++lap)
      assert.equal(falling,4)
      assert.equal(d[0],after+1)
      assert.deepEqual([...seen],[0,1,2,3])
      assert.deepEqual([...battles],[1,2,3,4,5,6])
      assert.deepEqual([d[24],d[26],d[1850],d[1990],d[3412]],[0,0,0,1,0])
      assert.equal(d[1856],3200*(1+.75*(clients.length-1))*(1+.5*lap))
      assert.deepEqual(clients.map(c=>c.d[32]),[0,-1.5,1.5,0].slice(0,clients.length))
      console.log(clients.length,'players returned on wave',d[0],'cycle',lap+1,'HP',d[1856])
      if(cycles===1)return
      assert.equal(lap,1)
      battles.clear();seen.clear();after=0
    }
    depth=d[3412];falling=d[3413]
    const index=d[1990]-1
    if(d[1850]>=3&&d[1850]<=6)seconds[index]+=1/30
    if(d[1850]===5)moves[index].add(d[3233])
    seen.add(d[3412])
    if(d[1850]===4)battles.add(d[1990])
    if(d[3412]===3){
      if(!after)after=d[0]+2
      if(!cycles&&d[0]>=after)break
    }
  }
  if(cycles)assert.fail('Stopped on wave '+d[0]+', cycle '+(lap+1)+', stage '+d[3412]+', boss '+d[1990]+', over '+d[9])
  const last=clients.at(-1)
  // Payload only for simulated inputs. Excludes WebSockets, TLS and transport.
  const rate=Math.round(30*last.bytes/last.history.tick)
  console.log('Party',clients.length,'wave',d[0],d[4],'kills',rate,'B/s',seconds.map(t=>Math.round(t*10)/10).join('/'),moves.map(m=>[...m].join('')).join('/'))
  assert.ok(moves[0].has(1)&&moves[0].has(2),'Bell Prior fell before using both moves')
  assert(moves.slice(0,5).every(m=>m.size>0))
  assert.equal(d[1997],5)
  assert.equal(d[9],0)
  assert.deepEqual([...battles],[1,2,3,4,5])
  assert.deepEqual([...seen],[0,1,2,3])
  assert.equal(d[0],after)
}
