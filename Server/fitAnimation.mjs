import {creation} from './creation.mjs'

// Artist output only. Never rewrite a network packet, saved asset or combat
// instruction. Repair rounding at key boundaries without stripping animation detail.
export function fitAnimation(raw){
  const design=creation(raw)
  if(design?.tracks)return {design}
  const fail=reason=>({reason})
  if(!raw||typeof raw!=='object'||!Array.isArray(raw.parts))return fail('animation')
  const probe=[[0,[[0,0,0,0,0,0,0,1],[.1,0,1,0,0,0,0,1]]]]
  const visible=raw.parts.findIndex(p=>Array.isArray(p)&&p[1]!=='joint')
  if(visible<0)return fail('rig')
  probe[0][0]=visible
  const rig=creation({...raw,tracks:probe})
  if(!rig){
    const stripped={...raw,tracks:probe,program:[['wait',1,0,1]],countdown:undefined}
    return fail(creation(stripped)?'program':'rig')
  }
  if(!Array.isArray(raw.tracks)||!raw.tracks.length)return fail('poses')
  const seen=new Set(),tracks=[]
  for(const track of raw.tracks){
    if(!Array.isArray(track)||track.length!==2)return fail('poses')
    const [id,keys]=track
    if(!Number.isInteger(id)||!rig.parts[id]||seen.has(id)||!Array.isArray(keys)||keys.length<2)return fail('poses')
    seen.add(id)
    const poses=[]
    for(const k of keys){
      if(!Array.isArray(k)||k.length!==8||!k.every(Number.isFinite)||
        k[0]<0||k[0]>raw.duration+.00001||k[7]<0||k[7]>4||
        k.slice(1,4).some(v=>Math.abs(v)>12)||k.slice(4,7).some(v=>Math.abs(v)>3600))return fail('poses')
      const time=Math.min(rig.duration,Math.round(k[0]*1000)/1000)
      if(time<poses.at(-1)?.[0])return fail('poses')
      if(time===poses.at(-1)?.[0])poses.pop()
      poses.push([time,...k.slice(1)])
    }
    if(poses.length<2)return fail('poses')
    tracks.push([id,poses])
  }
  const fitted=creation({...raw,tracks})
  return fitted?{design:fitted}:fail('poses')
}
