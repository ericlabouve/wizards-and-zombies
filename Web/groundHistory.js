import {groundTick} from './online.js'

// Four checkpoints retain the current five-second window plus three earlier
// boundaries. Recovery only reads this instance's own private memory and the
// server's ordered input frames. No state received from a peer is installed.
const interval=150, slots=4, capacity=interval*slots
// Match eventOwner in bridge.cpp. Salt Break (42) carries a wizard,
// while the adjacent BoulderImpact (41) is a world event.
const playerEvents=new Set([0,1,3,4,6,7,8,9,10,11,12,13,14,15,19,27,28,29,30,33,40,42])

// Hash float bits in canonical seat order. The local wizard always appears
// in renderer slot zero, but profiles stay in network order. Ignore local
// HUD, camera, private pickup masks and stale storage for inactive objects.
function digest(words,d,seat,count,tick,storyTicks){
  // Murmur3 word mixing rotates float sign bits into lower positions.
  // Two mirrored coordinates must not simply cancel each other's sign.
  let h=0,bytes=0
  const add=value=>{
    const k=Math.imul(value,0xcc9e2d51)
    h^=Math.imul((k<<15)|(k>>>17),0x1b873593)
    h=Math.imul((h<<13)|(h>>>19),5)+0xe6546b64
    bytes+=4
  }
  const row=(at,n)=>{for(let i=at;i<at+n;i++)add(words[i])}
  const swap=i=>i===0?seat:i===seat?0:i
  add(tick);add(storyTicks);add(count)
  for(const i of [0,1,4,6,9,10,12,24,26,2048,4096])add(words[i])
  for(let i=0;i<count;i++){
    const actor=swap(i)
    row(32+16*actor,16)
    row(2500+8*actor,8) // jump, gesture and seed sentry
    add(words[2532+actor])
    row(2540+4*i,4)
    row(3500+10*actor,10)
    row(3540+6*actor,6)
    add(words[3572+actor]);add(words[3576+actor])
  }
  // Tidal state excludes the four per-view outcomes, which swap with the camera.
  if(d[2140]||d[2141]){row(2140,7);row(2151,21);row(3449,3)}
  if(d[3200]){
    row(3200,32);row(3262,12);row(3278,22);row(3412,10);row(3426,21);row(3456,3)
    for(let i=0;i<count;i++){row(3250+3*swap(i),3);add(words[3274+swap(i)]);row(3380+8*swap(i),8);row(3459+10*swap(i),10)}
  }
  if(d[3232])row(3232,18)
  row(3600,52)
  if(d.length>8192)row(8192,1+17*d[8192])
  for(let i=0;i<44;i++){
    const p=96+16*i
    if(d[p+4]<=0)continue
    add(i);row(p,16);row(2200+4*i,4)
  }
  for(let p=800;p<800+8*d[12];p+=8){
    add(d[p])
    // Fall carries a monster kind. Only caster/victim events use seats.
    add(playerEvents.has(d[p])?swap(d[p+1]):d[p+1])
    row(p+2,6)
  }
  row(1850,17);add(swap(d[1867]))
  row(1868,12) // chapter, dialogue, duel and mirror state
  for(let i=0;i<d[1879];i++){
    const p=i<8?1880+9*i:2560+9*(i-8)
    row(p,7);add(swap(d[p+7]));add(words[p+8])
  }
  row(1952,5);row(1970,d[2140]?8:7);row(1980,5);row(1990,8);row(2000,36)
  if(d[1971])add(swap(d[2451]))
  row(2056,8*d[2048])
  row(3100,9)
  if(d[3300])row(3300,61) // crater and all 12 ballistic hazards
  for(let i=0;i<4;i++)row(3110+20*i,17)
  for(let i=0;i<d[4096];i++)row(4098+3*i,2)
  h^=bytes
  h=Math.imul(h^(h>>>16),0x85ebca6b)
  h=Math.imul(h^(h>>>13),0xc2b2ae35)
  return (h^(h>>>16))>>>0
}

export class GroundHistory {
  constructor(core,data,seat,count,creations=new Map()){
    this.creations=creations
    this.core=core
    this.data=data
    this.words=new Uint32Array(data.buffer,data.byteOffset,data.length)
    this.seat=seat
    this.count=count
    this.stride=4+10*count
    this.frames=new DataView(new ArrayBuffer(capacity*this.stride))
    // The freestanding game core uses fixed-size linear memory. Capture it
    // between calls only, preserving its internal caches and output array.
    this.memory=new Uint8Array(core.memory.buffer)
    this.points=Array.from({length:slots},()=>({bytes:new Uint8Array(this.memory.length)}))
    this.reset()
  }
  reset(){
    this.tick=this.storyTicks=0
    this.repairedDigest=undefined
    for(const p of this.points)p.tick=-1
    this.save(0)
  }
  save(tick){
    const p=this.points[(tick/interval)%slots]
    p.bytes.set(this.memory)
    p.tick=tick
    p.storyTicks=this.storyTicks
  }
  digest(){
    return digest(this.words,this.data,this.seat,this.count,this.tick,this.storyTicks)
  }
  advance(frame){
    const d=this.data,beat=d[1870]
    const next=beat&&++this.storyTicks>=225&&d[1875]!==1&&d[1875]!==3
    groundTick(this.core,frame,this.count,next?16:0,beat,this.creations)
    if(d[1870]!==beat||d[1871])this.storyTicks=0
  }
  step(frame){
    const tick=frame.getUint32(0,true)
    if(tick!==this.tick+1||frame.byteLength!==this.stride)throw Error('Unexpected ground input frame')
    const offset=(tick%capacity)*this.stride
    // The 10-byte seat records are only 2-byte aligned for odd parties.
    for(let i=0;i<this.stride;i+=2)this.frames.setUint16(offset+i,frame.getUint16(i,true),true)
    this.advance(frame)
    this.tick=tick
    if(tick%interval===0)this.save(tick)
    return this.storyTicks
  }
  repair(tick,expectedDigest){
    this.repairedDigest=undefined
    if(!Number.isInteger(tick)||tick<=0||tick>this.tick||this.memory.byteLength===0)return false
    // The newest checkpoint may itself contain drift. Start from the
    // oldest retained state strictly before the disputed tick.
    let base
    for(const p of this.points)if(p.tick>=0&&p.tick<tick&&(!base||p.tick<base.tick))base=p
    if(!base)return false
    const before=this.memory.slice(),beforeStory=this.storyTicks
    const replacements=[]
    let verified=false,atTick
    try{
      this.memory.set(base.bytes)
      this.storyTicks=base.storyTicks
      for(let i=base.tick+1;i<=this.tick;i++){
        const frame=new DataView(this.frames.buffer,i%capacity*this.stride,this.stride)
        if(frame.getUint32(0,true)!==i)return false
        this.advance(frame)
        if(i===tick){
          atTick=digest(this.words,this.data,this.seat,this.count,i,this.storyTicks)
          if(expectedDigest!==undefined&&expectedDigest!==atTick)return false
        }
        if(i%interval===0)replacements.push({tick:i,bytes:this.memory.slice(),storyTicks:this.storyTicks})
      }
      for(const p of replacements)this.points[(p.tick/interval)%slots]=p
      this.repairedDigest=atTick
      verified=true
      return true
    }finally{
      if(!verified){
        this.memory.set(before)
        this.storyTicks=beforeStory
      }
    }
  }
}
