import {spellAtLevel} from './power.mjs'
// Model output, disk cache and WebSocket frames share one data format.
// 38..117 leave room for the 10-slot offset in the signed ground input byte.
export const firstCreation=38, lastCreation=117
export const shapes=['orb','box','cone','crystal','ring','cylinder','wing','blade','star','flame','joint']
export const motions=['still','pitch','yaw','roll','spin','bob','pulse','strike']
// Order is part of the WASM ABI in Invocations.inl.
export const operations=['seek','guard','dash','orbit','wait','strike','burst','frost','pull','push','chain','heal','shield','mark','rain','barrier','fly','pack','reflect','convert','raise','slowTime','revive','cataclysm']
const number=(n,min,max)=>Number.isFinite(n)&&min<=n&&n<=max
const index=(i,min,max)=>Number.isInteger(i)&&number(i,min,max)
const list=(xs,n=Infinity)=>Array.isArray(xs)&&xs.length>0&&xs.length<=n
const compact=n=>typeof n==='number'?Math.round(n*1000)/1000:n

// Each authored key is [seconds, dx, dy, dz, rx, ry, rz, scale]. Validate
// timestamps after rounding too, so a replay never divides by a zero interval.
function canonicalTracks(tracks,duration,rig){
  if(!list(tracks,rig.length))return null
  const seen=new Set(),result=[]
  const visible=rig.map(part=>part[1]!=='joint')
  for(let i=rig.length-1;i>=0;i--)
    if(visible[i]&&rig[i][0]>=0)visible[rig[i][0]]=true
  let animated=false
  for(const track of tracks){
    if(!Array.isArray(track)||track.length!==2)return null
    const [part,keys]=track
    if(!index(part,0,rig.length-1)||seen.has(part)||!list(keys)||keys.length<2)return null
    seen.add(part)
    const rows=[]
    for(const key of keys){
      if(!Array.isArray(key)||key.length!==8||!number(key[0],0,duration)||!number(key[7],0,4))return null
      for(let k=1;k<=6;k++){
        const limit=k<=3?12:3600
        if(!number(key[k],-limit,limit))return null
      }
      const row=key.map(compact)
      if(rows.length){
        const prior=rows.at(-1)
        if(row[0]<=prior[0])return null
        if(visible[part]&&(row[7]||prior[7])&&row.some((v,k)=>k>0&&v!==prior[k]))animated=true
      }
      rows.push(row)
    }
    result.push([part,rows])
  }
  return animated?result.sort((a,b)=>a[0]-b[0]):null
}

// The simulation applies burst damage on entry to that program step.
// Derive the clock from canonical step lengths, never a second timing field.
export function firstBurstDelay(program){
  let elapsed=0
  for(const [op,seconds] of program){
    if(op==='burst')return compact(elapsed)
    elapsed+=seconds
  }
  return null
}

// Return a fresh canonical copy. Never merge an input object into a scene node.
export function creation(value){
  const {name,duration,palette,parts,program}=value??{}
  if(typeof name!=='string'||!/^[\p{L}\p{N} '\u2019-]{1,48}$/u.test(name)||!name.trim()||
     !number(duration,1,120)||!list(palette)||palette.length<2||
     !palette.every(c=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c))||
     !list(parts)||!list(program,16))return null
  // Optional curved solids are described by their cross sections, from base to tip.
  const profiles=[]
  if(value.profiles!==undefined){
    if(!list(value.profiles))return null
    for(const profile of value.profiles){
      if(!list(profile,12)||profile.length<2)return null
      const rings=[]
      let last=-2
      for(const ring of profile){
        if(!Array.isArray(ring)||ring.length!==5||
           !ring.slice(0,3).every(n=>number(n,-1,1))||
           !ring.slice(3).every(n=>number(n,.01,1))||compact(ring[0])<=last)return null
        last=compact(ring[0])
        rings.push(ring.map(compact))
      }
      profiles.push(rings)
    }
  }
  const solids=new Set(shapes.concat(profiles.map((_,i)=>'profile'+i)))
  const rig=[]
  let visible=0
  for(const part of parts){
    if(!Array.isArray(part)||![9,12,16].includes(part.length))return null
    const [parent,shape,color,x,y,z,w,h,d,rx=0,ry=0,rz=0,motion='still',amplitude=0,hz=0,phase=0]=part
    if(!index(parent,-1,rig.length-1)||!solids.has(shape)||!index(color,0,palette.length-1)||
       ![x,y,z].every(n=>number(n,-5,5))||![w,h,d].every(n=>number(n,.01,6))||
       ![rx,ry,rz,phase].every(n=>number(n,-720,720))||
       !motions.includes(motion)||!number(hz,0,6))return null
    const limit=motion==='pulse'?.95:motion==='bob'||motion==='strike'?4:720
    if(!number(amplitude,-limit,limit))return null
    if(shape!=='joint')visible++
    const row=[parent,shape,color,x,y,z,w,h,d,rx,ry,rz].map(compact)
    if(value.tracks!==undefined){
      if(motion!=='still'||amplitude||hz||phase)return null
      if(!row[9]&&!row[10]&&!row[11])row.length=9
    }else row.push(motion,compact(amplitude),compact(hz),compact(phase))
    rig.push(row)
  }
  if(!visible)return null
  const steps=[]
  for(const step of program){
    if(!Array.isArray(step)||step.length!==4)return null
    const [op,seconds,strength,radius]=step
    if(!operations.includes(op)||!number(seconds,.1,8)||!number(strength,0,100)||!number(radius,.25,40))return null
    steps.push(step.map(compact))
  }
  const design={name:name.trim(),duration:compact(duration),palette:palette.map(c=>c.toLowerCase()),...(profiles.length?{profiles}:{}),parts:rig,program:steps}
  if(value.health!==undefined){
    if(!index(value.health,1,3000))return null
    design.health=value.health
  }
  const tier=n=>index(n,10,100)&&n%10===0
  if(value.mana!==undefined){
    if(!tier(value.mana))return null
    design.mana=value.mana
  }
  if(value.scaling!==undefined){
    const a=value.scaling
    if(!a||typeof a!=='object'||Array.isArray(a))return null
    const out=design.scaling={}
    if(a.size!==undefined){
      if(!Array.isArray(a.size)||a.size.length!==2||!number(a.size[0],.2,1)||!number(a.size[1],a.size[0],2))return null
      out.size=a.size.map(compact)
    }
    if(a.layers!==undefined){
      if(!Array.isArray(a.layers)||a.layers.length>rig.length)return null
      const used=new Set()
      out.layers=[]
      for(const pair of a.layers){
        if(!Array.isArray(pair)||pair.length!==2||!index(pair[0],0,rig.length-1)||used.has(pair[0])||!tier(pair[1]))return null
        used.add(pair[0]);out.layers.push(pair.slice())
      }
      const shown=[],limits=new Map(out.layers)
      if(!rig.some(([parent,shape],i)=>{
        shown[i]=(limits.get(i)??10)===10&&(parent===-1||shown[parent])
        return shown[i]&&shape!=='joint'
      }))return null
    }
    if(a.actions!==undefined){
      if(!Array.isArray(a.actions)||a.actions.length!==steps.length||!a.actions.every(tier))return null
      out.actions=a.actions.slice()
    }
    if(a.curves!==undefined){
      if(!a.curves||typeof a.curves!=='object'||Array.isArray(a.curves))return null
      out.curves={}
      for(const [key,n] of Object.entries(a.curves)){
        if(!['strength','size','radius','health','duration'].includes(key)||!number(n,.25,4))return null
        out.curves[key]=compact(n)
      }
    }
  }
  if(value.countdown!==undefined){
    const delay=firstBurstDelay(steps)
    if(value.countdown!==true||value.tracks===undefined||!delay||delay>=design.duration)return null
    design.countdown=true
  }
  if(value.tracks!==undefined){
    design.tracks=canonicalTracks(value.tracks,duration,rig)
    if(!design.tracks)return null
  }
  if(value.loop!==undefined){
    if(!design.tracks||!number(value.loop,.1,design.duration)||
       design.tracks.some(([,keys])=>keys.at(-1)[0]>compact(value.loop)))return null
    design.loop=compact(value.loop)
  }
  // Palette-indexed image tiles are inert and deterministic on every peer.
  // The shape's color index selects its optional tile. Never accept URLs.
  if(value.skins!==undefined){
    if(!list(value.skins,palette.length))return null
    const used=new Set()
    design.skins=[]
    for(const tile of value.skins){
      if(!Array.isArray(tile)||tile.length!==3)return null
      const [color,width,pixels]=tile
      if(!index(color,0,palette.length-1)||used.has(color)||!index(width,1,256)||
         !list(pixels,width*256)||pixels.length%width||!pixels.every(i=>index(i,0,palette.length-1)))return null
      used.add(color)
      design.skins.push([color,width,pixels.slice()])
    }
  }
  // One aggregate payload budget for every representation, including old rigs.
  if(new TextEncoder().encode(JSON.stringify(design)).length>49152)return null
  return design
}

// A reduced spending limit travels only with a cast. Never save it in the library.
export function castDesign(raw){
  const design=creation(raw)
  if(!design||raw.castLimit===undefined)return design
  if(!index(raw.castLimit,10,100)||raw.castLimit%10)return null
  return {...design,castLimit:raw.castLimit}
}

export function invokeCreation(core,seat,id,design,art=0,level=core.godLevel?.(seat)??19,limit=design?.castLimit??100){
  if(!design||!index(id,firstCreation,lastCreation))throw Error('Missing summon design')
  const spell=spellAtLevel(design,level,limit)
  if(core.beginCreation(seat,id,spell.duration,art,spell.health,spell.cost,spell.count)===0)return
  for(const [i,[op,seconds,strength,radius]] of spell.program.entries())
    if(core.creationStep(seat,operations.indexOf(op),seconds,strength,radius,spell.impacts[i])===0)return
  core.invoke(seat,id)
}
