// A single local campaign is shared by all wizard pairs. Individual XP
// and grimoire records remain keyed by wizard, even after switching seats.
const key='nightwardAdventureCleared'
const marksKey='nightwardAdventureMarks'
let cleared=0,marks=0,stored=true
try{
  const level=Number(localStorage.getItem(key))
  if(Number.isInteger(level)&&level>=1&&level<=4){
    cleared=level
    // Older saves only allowed sequential play.
    const savedMarks=localStorage.getItem(marksKey)
    marks=savedMarks===null?(1<<level)-1:Number(savedMarks)&15
  }
}catch{stored=false}
export const progress={
  get cleared(){return cleared},
  get saved(){return stored},
  has(level){return !!(marks&(1<<(level-1)))},
  complete(level){
    marks|=1<<(level-1)
    cleared=Math.max(cleared,level)
    try{localStorage.setItem(key,String(cleared));localStorage.setItem(marksKey,String(marks));stored=true}catch{stored=false}
  },
  reset(careers){
    try{
      localStorage.removeItem(key)
      localStorage.removeItem(marksKey)
      careers.forEach((_,id)=>localStorage.removeItem('nightwardWizard'+id))
      stored=true
    }catch{stored=false}
    cleared=marks=0
    for(const c of careers){c.xp=0;c.chest=0}
  }
}
