import layout from './orreryLayout.json'
import shoals from './orreryShoals.json'

// Compiled into WorldData by build.mjs. A seal may meet two or three
// different rooms. Keep the entire segment until all of them are open.
export const banks=shoals.map(list=>list.map(([x,z,w,d])=>({x,z,w,d,h:1.8,bank:true})))
export function stands(b,zone,mask){
  const seals=b.seals||0
  return b.sink>zone||(mask&seals)!==seals
}
const levels=banks.map(()=>[])
export function shoreMap(zone,mask){
  const level=levels[zone]
  if(!level[mask]){
    const blocks=layout.blocks.filter(b=>stands(b,zone,mask)).concat(banks[zone])
    level[mask]={...layout,blocks}
  }
  return level[mask]
}

// Choose a seal the party can actually buy. Look at both ends of a
// connecting gate (e.g. the Archive can be entered from the Crown).
const approaches=layout.gates.map(()=>[])
layout.gates.forEach((gate,i)=>{
  for(const gap of gate.openings){
    const add=(to,from)=>{
      const {name,cost}=layout.gates[to]
      approaches[to].push({to,from,gap,hint:name+'  ·  '+cost+' ◆'})
    }
    add(i,gap.from)
    if(gap.from>=0)add(gap.from,i)
  }
})
export function nextSeal(d){
  const target=d[1991],mask=d[24]
  if(d[1850]!==0||!d[1990]||mask&(1<<target))return null
  let closest=null,best=Infinity
  for(const route of approaches[target]){
    if(route.from>=0&&!(mask&(1<<route.from)))continue
    const dist=(route.gap.cx-d[32])**2+(route.gap.cz-d[33])**2
    if(dist<best){closest=route;best=dist}
  }
  // Only the two back chambers can lack a direct approach.
  return closest||approaches[approaches[target][0].from][0]
}
