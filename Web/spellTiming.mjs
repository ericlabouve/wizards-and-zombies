// Measure what the player waits for, including transport and the first token.
// Persist only the ordered stage durations in milliseconds alongside the spell.
const labels=['Review','Writing code','Running code','Validation','Repair','Design','Reference search','Image study','Design','Planning','Rendering poses','Art refinement','Visual review']
const typical=[4000,55000,150,60,9000,8000,2000,11000,8000,8000,2000,17000,13000]
export function readTiming(value){
  if(!Array.isArray(value)||!value.length||value.length>36)return
  const rows=[]
  for(const pair of value){
    if(!Array.isArray(pair)||pair.length!==2)return
    const [stage,ms]=pair
    if(!Number.isInteger(stage)||!labels[stage]||!Number.isInteger(ms)||ms<0||ms>1810000)return
    rows.push([stage,ms])
  }
  return rows
}

const seconds=ms=>ms<100?'<0.1s':(ms/1000).toFixed(1)+'s'
export const totalTime=rows=>seconds(rows.reduce((sum,[,ms])=>sum+ms,0))
export const timingText=rows=>rows.map(([id,ms])=>labels[id]+' '+seconds(ms)).join(' · ')

export function creationTimer(history,options,now=()=>performance.now()){
  const samples=typical.map(()=>[])
  for(const row of history){
    if(row.model!==options.model||row.effort!==options.effort||!row.timing)continue
    for(const [id,ms] of row.timing)if(ms>0)samples[id].push(ms)
  }
  const budget=typical.map((fallback,id)=>{
    const values=samples[id].sort((a,b)=>a-b)
    const mid=values.length>>1
    return values.length?(values[mid]+values[(values.length-1)>>1])/2:fallback
  })
  const started=now(),rows=[]
  let since=started,stage=0,percent=0,base=0,repair=false,refining=false
  function share(){
    const left=stage===0||stage===5?[6,7,1,2,3]:stage===6?[7,1,2,3]:
      stage===2?[3]:stage===3?[]:stage===1?[2,3]:[1,2,3]
    if(!refining&&stage!==10)left.push(10,11,1,2,3,10,12)
    else if(stage===10)left.splice(0,left.length,...(refining?[12]:[11,1,2,3,10,12]))
    else if(stage===12)left.length=0
    else left.push(10,12)
    const remaining=left.reduce((sum,id)=>sum+budget[id],0)
    return budget[stage]/(budget[stage]+remaining)
  }
  function measure(t){
    const expected=budget[stage]
    // Keep a reserve for slow generations and unexpected repair passes.
    const fraction=1-Math.exp(-(t-since)/expected)
    const target=base+(99-base)*share()*fraction
    percent=Math.max(percent,Math.min(99,target))
    return {stage,repair,percent:Math.max(1,Math.floor(percent)),elapsed:Math.floor((t-started)/1000)}
  }
  function save(t){
    rows.push([stage,Math.round(t-since)])
    since=t
  }
  return {
    get label(){return labels[stage]},
    snapshot:()=>measure(now()),
    advance(next){
      if(stage===next)return
      const t=now()
      measure(t)
      save(t)
      base=Math.max(percent,base+(98-base)*share())
      if(next===4)repair=true
      if(next===11)refining=true
      stage=next
    },
    finish(){
      save(now())
      return rows
    }
  }
}
