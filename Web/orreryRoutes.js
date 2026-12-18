import layout from './orreryLayout.json'
import shoals from './orreryShoals.json'

// Compiled into WorldData by build.mjs. A seal may meet two or three
// different rooms. Keep the entire segment until all of them are open.
export const banks=shoals.map(list=>list.map(([x,z,w,d])=>({x,z,w,d,h:1.8,bank:true})))
export function stands(b,zone,mask){
  const seals=b.seals||0
  return b.sink>zone||(mask&seals)!==seals
}
const levels=[[],[],[]]
export function shoreMap(zone,mask){
  const level=levels[zone]
  if(!level[mask]){
    const blocks=layout.blocks.filter(b=>stands(b,zone,mask)).concat(banks[zone])
    level[mask]={...layout,blocks}
  }
  return level[mask]
}
