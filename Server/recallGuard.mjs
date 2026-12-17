// Only veto a match proposed by the reviewer. It owns meaning and synonyms.
const cardinals='zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(' ')
const normalize=text=>text.normalize('NFKC').toLowerCase().trim().replace(/\s+/gu,' ').replace(/[.!?]+$/u,'')
const quantity=/(\d*\.\d+|\d+)(?:[\s-]*((?:milliseconds?|ms|seconds?|secs?|s|minutes?|mins?|meters?|metres?|m|feet|ft)\b|%))?/gu
const unsupported=/\b(?:thirty|forty|fifty|sixty|seventy|eighty|ninety|hundreds?|thousands?|millions?|dozens?|half|quarter|twice|thrice|double|triple)\b/u

function quantities(text){
  // One count and one time can be compared independently. Multiple values
  // of either kind could refer to different effects, so prefer a fresh build.
  const words=text.replace(/\b[a-z]+\b/gu,word=>{
    const n=cardinals.indexOf(word)
    return n<0?word:String(n)
  })
  if(unsupported.test(words)||/\d\s*(?:[-–—/,]|to|or)\s*\d/u.test(words))return null
  if(/\p{N}/u.test(words.replace(/\d/gu,'')))return null
  let count=null,seconds=null
  for(const [,value,unit=''] of words.matchAll(quantity)){
    const n=Number(value)
    if(!Number.isSafeInteger(Math.round(n*1000)))return null
    if(/^(?:s|ms|mil|min)/u.test(unit)){
      if(seconds!==null)return null
      seconds=unit.startsWith('min')?n*60:unit.startsWith('m')?n/1000:n
    }else{
      if(count!==null)return null
      count=n+unit
    }
  }
  // The reviewer can equate "a wolf", "a single wolf" and "one wolf".
  return {count:count==='1'?null:count,seconds,repeating:seconds!==null&&/\bevery\b/u.test(words)}
}

export function callsByName(request,candidate){
  const text=normalize(request),name=normalize(candidate.name)
  if(text===name)return !!name
  const command=text.match(/^(?:recall|cast|summon|use) (.+)$/u)
  return !!command&&(command[1]===name||command[1].replace(/^(?:my|the) /u,'')===name)
}

export function canReuse(request,brief,candidate){
  const text=normalize(request),review=normalize(brief),saved=normalize(candidate.spell)
  if(!text||!review)return false
  if(callsByName(request,candidate))return true
  if(!saved)return false
  const a=quantities(text),b=quantities(review),c=quantities(saved)
  if(!a||![b,c].every(q=>q&&a.count===q.count&&a.seconds===q.seconds&&a.repeating===q.repeating))return false
  if(a.seconds===null)return true
  // The stored description may promise a delay the actual program missed.
  if(candidate.burst!==null)return candidate.burst===a.seconds
  return !/\b(?:explod|explos|burst|detonat)/u.test([text,review,saved].join(' '))
}
