// Offline recall uses these defaults. The personal launcher advertises the
// models and thinking levels available through the signed-in ChatGPT plan.
export const thinkingNames={default:'Model default',none:'None',minimal:'Minimal',low:'Low',medium:'Medium',high:'High',xhigh:'Extra high',max:'Max'}
const regular=['low','medium','high','xhigh']
export const baseModels=[
  {id:'gpt-6.3-astra',name:'GPT-6.3 Astra',levels:[...regular,'max']},
  {id:'gpt-6.2-astra',name:'GPT-6.2 Astra',levels:regular},
  {id:'gpt-6.2-sol',name:'GPT-6.2 Sol',levels:regular}
]
export function planModels(catalog){
  const models=[]
  for(const item of catalog?.models??[]){
    const id=item?.slug
    if(item?.visibility!=='list'||typeof id!=='string'||!/^[\w.-]{1,100}$/.test(id)||models.some(m=>m.id===id))continue
    const known=baseModels.find(m=>m.id===id)
    const name=typeof item.display_name==='string'&&item.display_name.trim()?item.display_name.trim().slice(0,80):known?.name??id
    const efforts=item.supported_reasoning_levels??item.supported_reasoning_efforts
    const available=Array.isArray(efforts)?efforts.map(e=>typeof e==='string'?e:e?.effort):[]
    const supported=Object.keys(thinkingNames).filter(e=>e!=='default'&&available.includes(e))
    const levels=supported.length?supported:known?.levels??(/^gpt-(5|6)/.test(id)?regular:['default'])
    const inputs=item.input_modalities
    const textOnly=Array.isArray(inputs)&&inputs.length&&!inputs.includes('image')
    models.push({id,name,levels,...(textOnly?{vision:false}:{})})
  }
  return models
}
export function selectGeneration(models,id,effort){
  const model=id===undefined?(models.find(m=>m.id===baseModels[0].id)??models[0]):models.find(m=>m.id===id)
  if(!model)return null
  const level=effort===undefined?(model.levels.includes('medium')?'medium':model.levels[0]):effort
  return model.levels.includes(level)?{model:model.id,effort:level,...(model.vision===false?{vision:false}:{})}:null
}
// Use only models actually advertised to this signed-in player. The artist
// and its effort are still the player's selection, including after a miss.
export function recallModel(models,artist){
  const luna=models.find(m=>m.id==='gpt-6-luna')??models.find(m=>/^gpt-[\d.]+-luna$/.test(m.id))
  return luna?selectGeneration(models,luna.id,luna.levels.includes('low')?'low':undefined):artist
}
export const timeLimit=({effort})=>['high','xhigh','max'].includes(effort)?1800000:1200000
