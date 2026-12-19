export const wizards=['Elara','Orren','Ivara','Sable']
export const grounds={
  'Endless Survival':['Vesper Abbey','Mount Pyre','Cursed Elvin Forest',"Astra's World"],
  Adventure:['1 · The Drowned Reliquary','2 · Stormflight','3 · The Last Draw','4 · Beyond the Veil']
}
export function readIdea(input){
  const {idea,mode,wizards:party,levels:tags}=input??{}
  // Accept older packaged clients while storing only the current name.
  const levels=Array.isArray(tags)?tags.map(level=>level==='The Drowned Orrery'?grounds['Endless Survival'][3]:level):tags
  if(typeof idea!=='string'||!idea.trim()||idea.length>2500||
    typeof mode!=='string'||(mode!==''&&!Object.hasOwn(grounds,mode)))return
  const valid=(list,choices)=>Array.isArray(list)&&list.length<=choices.length&&list.every(x=>choices.includes(x))
  if(!valid(party,wizards)||!valid(levels,grounds[mode]??Object.values(grounds).flat()))return
  return {at:new Date().toISOString(),idea:idea.trim(),mode,wizards:[...new Set(party)],levels:[...new Set(levels)]}
}
