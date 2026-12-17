// One immutable drawing and program per spell. Resolve it at cast time on each
// peer, from the caster's simulated level (never the observing player's HUD).
const lifetime=[5,15,30,60,120,120,120,120,120,120]
const guardian=[50,100,200,350,500,750,1000,1500,2000,3000]
const range=[3,5,8,12,18,22,26,30,35,40]
const group=[1,1,2,2,3,4,5,6,8,10]
const dps=[10,20,35,50,65,85,110,140,180,225]
export const unlock={seek:30,burst:20,frost:30,push:30,pull:30,chain:30,heal:40,mark:30,rain:20,
  barrier:50,fly:40,pack:30,reflect:60,convert:70,raise:80,slowTime:80,revive:90,cataclysm:100}
export const levelCap=level=>10*Math.min(10,Math.max(1,Math.ceil((level||1)/2)))
const tier=(curve,value)=>10*(curve.findIndex(x=>x>=value)+1)
const round=n=>Math.round(n*1000)/1000
const impact={strike:48,burst:32,rain:24,chain:36,frost:12,pull:8,push:8}
const supportive=['heal','reflect','raise','revive','barrier']
const motion=['seek','dash','orbit','guard','fly','pack']

// The author can request a stronger ceiling but can never price down a
// powerful program. No part counts, texture sizes or animation keys enter it.
export function fullCost({duration,health=0,program,scaling,mana=10}){
  let floor=Math.max(mana,tier(lifetime,duration),tier(guardian,health))
  for(const [,min] of scaling?.layers??[])floor=Math.max(floor,min)
  let load=0,peak=0,time=0
  for(const [i,[op,seconds,strength,radius]] of program.entries()){
    const min=scaling?.actions?.[i]??10
    floor=Math.max(floor,unlock[op]??10,min)
    if(op==='wait')continue
    if(op==='pack')floor=Math.max(floor,tier(group,Math.max(2,Math.ceil(strength/10))))
    floor=Math.max(floor,tier(range,radius))
    const moving=motion.includes(op)
    const intensity=op==='barrier'?1:moving?.25:strength/100
    const weight=intensity*(.55+.45*radius/40)
    load+=weight*(moving||op==='barrier'?seconds:Math.min(.5,seconds))
    peak=Math.max(peak,weight)
    time+=seconds
  }
  const pressure=time?(.35*peak+.65*load/time):0
  const points=10+duration/8+health/75+pressure*32
  return Math.min(100,Math.max(floor,Math.round(points/10)*10))
}
export function mana(design,level=19,limit=100){
  return Math.min(fullCost(design),levelCap(level),limit)
}
export function spellAtLevel(design,level=19,limit=100){
  const maxCost=fullCost(design),cost=Math.min(maxCost,levelCap(level),limit)
  const rank=cost/10-1,progress=maxCost===10?1:(cost-10)/(maxCost-10)
  const {scaling={},program:source}=design
  const {size=[.56,1],curves={}}=scaling
  const grow=(stat,min)=>min+(1-min)*Math.pow(progress,curves[stat]??1)
  const scale=round(size[0]+(size[1]-size[0])*Math.pow(progress,curves.size??1))
  const duration=round(Math.min(lifetime[rank],Math.max(1,design.duration*(design.countdown?1:grow('duration',.3)))))
  const health=design.health?Math.min(guardian[rank],Math.max(1,Math.round(design.health*grow('health',.25)))):0
  // Fit the whole authored sequence when shortening a spell, including
  // a delayed final hit. Preserve the 100ms minimum on each instruction.
  const cycle=source.reduce((n,row)=>n+Math.round(row[1]*1000),0)
  const window=duration===design.duration?cycle:Math.min(cycle,Math.round(duration*1000))
  const flexible=cycle-100*source.length
  const fit=flexible?Math.max(0,window-100*source.length)/flexible:1
  const program=[]
  let count=1,radius=0,at=0,end=0
  for(const [i,[original,seconds,s,r]] of source.entries()){
    end+=100+(Math.round(seconds*1000)-100)*fit
    const ms=Math.round(end)-at
    at+=ms
    let op=original
    if(cost<(scaling.actions?.[i]??10))op='wait'
    else if(cost<(unlock[op]??10)){
      op=motion.includes(op)?'guard':supportive.includes(op)?'shield':'strike'
    }
    const reach=round(Math.min(range[rank],Math.max(.25,r*grow('radius',.4))))
    const amount=round(s*grow('strength',.35))
    if(op==='pack')count=Math.min(group[rank],Math.max(2,Math.ceil(s/10)))
    if(op!=='wait')radius=Math.max(radius,reach)
    program.push([op,ms/1000,amount,reach])
  }
  // A design with only upper-tier layers still gets a lesser working cast.
  if(program.every(([op])=>motion.includes(op)||op==='wait')){
    const i=source.findIndex(([op])=>!motion.includes(op)&&op!=='wait')
    if(i>=0){
      program[i][0]=supportive.includes(source[i][0])?'shield':'strike'
      radius=Math.max(radius,program[i][3])
    }
  }
  // Share direct damage between members and account for quick repetitions,
  // including partial final cycles. Control, terrain and team utility are
  // resolved separately. Changing the artwork cannot change this calculation.
  const impacts=program.map(([op,seconds,s],i)=>{
    let base=impact[op]??0
    if(op==='burst'&&i===program.length-1&&at<=Math.round(duration*1000)+1&&at>=Math.round(duration*1000)-1&&
       program.slice(0,i).every(([op])=>op==='wait'||motion.includes(op)))
      base=Math.max(32,Math.min(120,(at/1000-seconds)*32))
    return base*s/100*Math.min(1,seconds*2)*Math.max(1,dps[rank]/65)
  })
  let requested=0,terrain=0
  for(let t=0,i=0;t<Math.round(duration*1000);i=(i+1)%program.length){
    const [op,sec,s]=program[i]
    requested+=impacts[i]
    if(op==='cataclysm')terrain+=1.2*s*Math.min(sec,duration-t/1000)
    t+=Math.round(sec*1000)
  }
  const weight=requested?Math.min(1,Math.max(0,dps[rank]*duration-terrain)/requested):1
  for(let i=0;i<program.length;i++){
    impacts[i]=round(impacts[i]*weight/count)
    if(!motion.includes(program[i][0]))program[i][2]=round(program[i][2]/count)
  }
  const tempo=cycle>window&&design.duration>duration?cycle/window:
    !design.loop&&design.duration>duration?design.duration/duration:1
  return {...design,maxCost,cost,rank,scale,tempo,duration,health,radius,count,program,impacts}
}
