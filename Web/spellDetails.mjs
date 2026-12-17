import {mana} from '../Server/power.mjs'
import {creation} from '../Server/creation.mjs'

// Keep the subject as spoken, without dictation punctuation, commands or
// trailing instructions. The saved description keeps the full request separately.
export function spellTitle(text,base=''){
  const words=text.normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*/gu)||[]
  const start=/^(?:please|can|could|you|i|would|like|want|to|me|my|some|a|an|the|create|cast|call|forth|make|conjure|summon|spawn|give|bring|send|up|let|it|its|more|add|build|generate|use|spell|of)$/
  while(words.length>1&&start.test(words[0]))words.shift()
  // A long lead-in can otherwise consume the entire title (e.g. 'Tear
  // open the sky, summon a…'). Keep the requested subject intact.
  const summon=words.indexOf('summon')
  if(summon>0&&summon+1<words.length){
    words.splice(0,summon+1)
    while(words.length>1&&start.test(words[0]))words.shift()
  }
  const end=words.findIndex((w,i)=>i>0&&/^(?:that|which|who|with|to|for|when|then|but|while|and|from|at|into|after|before|in|on|against)$/.test(w))
  const title=words.slice(0,end<0?6:Math.min(6,end)).map((w,i)=>
    i&&['of','the','a'].includes(w)?w:w.replace(/(^|-)\p{L}/gu,c=>c.toUpperCase())).join(' ')
  const name=base&&title?base+' - '+title:title
  const fit=Array.from(name).slice(0,48).join('')
  return (name.length>fit.length&&fit.includes(' ')?fit.slice(0,fit.lastIndexOf(' ')):fit).trim()
}

export function namedDesign(design,text,base){
  const cast=creation(design)
  if(!cast?.tracks)return null
  // Respect the socket frame limit even if the new title takes more bytes.
  let name=spellTitle(text,base)
  while(name){
    const updated=creation({...cast,name})
    if(updated)return updated
    name=Array.from(name).slice(0,-1).join('').trim()
  }
  return cast
}

export const creationCost={mana,cooldown:0}

// Invocations.inl executes on step entry, looping until the authored
// duration expires. Work in milliseconds, matching creation() precision.
const roles={burst:'Attack',strike:'Attack',rain:'Attack',chain:'Attack',
  frost:'Control',push:'Control',pull:'Control',heal:'Healing',shield:'Defense',barrier:'Defense',mark:'Support',
  fly:'Summon',pack:'Summon',reflect:'Defense',convert:'Control',raise:'Summon',slowTime:'Control',
  revive:'Healing',cataclysm:'Attack'}
const amounts={burst:32,strike:48,rain:24,chain:36,frost:12,push:8,pull:8}
const fmt=n=>Number(n.toFixed(2))
export function spellDetails({duration,program,health,impacts,count=1}){
  const categories=new Set(),effects=new Map()
  const life=Math.round(duration*1000)
  let damage=0,hits=0,elapsed=0
  for(let index=0;elapsed<life;index=(index+1)%program.length){
    const [op,seconds,strength,radius]=program[index]
    const start=elapsed
    elapsed+=Math.round(seconds*1000)
    if(!roles[op]||(!strength&&op!=='barrier'))continue
    categories.add(roles[op])
    const power=strength/100*Math.min(1,seconds*2)
    let unit=amounts[op]??0
    if(op==='burst'&&!effects.size&&index===program.length-1&&elapsed+1>=life&&
      program.slice(0,index).every(([op])=>!roles[op])){
      unit=Math.min(120,Math.max(32,start*.032))
    }
    const value=op==='cataclysm'?1.2*strength*Math.min(seconds,(life-start)/1000):impacts?.[index]??unit*power
    const amount=fmt(value)
    if(value){damage+=value*count;hits+=count}
    const range=fmt(radius)+' m'
    const line={
      fly:'Fly toward enemies within '+range,
      pack:'Hunt in a group of '+count+' within '+range,
      reflect:'Reflect '+fmt(strength)+'% of incoming enemy damage',
      convert:'Charm a zombie within '+range+' for up to '+fmt(4+strength*.08)+'s',
      raise:'Restore a guardian or raise a fallen zombie within '+range,
      slowTime:'Slow nearby zombies by '+fmt(.75*strength)+'% and dragons by '+fmt(.4*strength)+'% within '+range,
      revive:'Revive a teammate at '+fmt(25+.75*strength)+'% health within '+range+' · 12s between rescues',
      cataclysm:amount+' terrain damage and '+fmt(.35*strength)+'% slow within '+range,
      strike:amount+' damage to one enemy within '+range,
      chain:amount+' damage to the first enemy within '+range+', then 25% less per jump · up to 5 enemies',
      burst:amount+' burst damage within '+range,
      rain:amount+' rain damage within '+range,
      frost:amount+' damage · freeze for '+fmt(.9*power)+'s within '+range,
      push:amount+' damage · push up to '+fmt(5*power)+' m within '+range,
      pull:amount+' damage · pull up to '+fmt(5*power)+' m within '+range,
      heal:'Restore up to '+fmt(10*power)+' HP per ally within '+range,
      shield:'Shield allies within '+range+' for '+fmt(40*power)+' HP · up to 2s',
      barrier:'Block all incoming damage and repel zombies within '+range+' for '+fmt(Math.min(seconds,(life-start)/1000))+'s',
      mark:'Enemies within '+range+' take '+fmt(45*power)+'% more damage for '+fmt(4*power)+'s'
    }[op]
    effects.set(line,(effects.get(line)||0)+1)
  }
  if(health)categories.add('Defense')
  if(!categories.size)categories.add('Summon')
  const lines=Array.from(effects,([line,count])=>(count>1?count+'× ':'')+line)
  if(health)lines.unshift('Guardian · '+health+' HP · absorbs your damage within 6 m until defeated')
  if(count>1)lines.unshift(count+' companions · individual effects below, combined damage above')
  if(!lines.length)lines.push('No direct damage or status effects')
  return {categories:[...categories],lines,damage:fmt(damage),hits}
}
