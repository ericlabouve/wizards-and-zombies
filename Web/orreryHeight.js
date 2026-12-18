// Low water at the quay, a stepped climb to the Crown. The eastern
// arcade sits at the waterline. The Loom catches the last light above it.
// Share the exact cubic ramps between the lens, projections and surfaces.
const corruptionByBoss=[0,.14,.42,.78,1,0]
const ramps=[
  ['z',-13,-1,-3.12],
  ['x',-14,-7,-1.24],
  ['x',7,14,-.76],
  ['z',11,18,-1.14]
]
const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
export function courtHeight(x,z){
  const slope=i=>{const [axis,a,b,w]=ramps[i];return w*smooth(((axis==='x'?x:z)-a)/(b-a))}
  return -ramps[0][3]+slope(0)+slope(3)+(-ramps[1][3]+slope(1)+slope(2))*(1+ slope(3)/1.14)
}
const terms=ramps.map(([axis,a,b,w])=>w+'*smoothstep('+a+'.0,'+b+'.0,ground.'+(axis==='z'?'y':'x')+')')
export const courtRise=`(${-ramps[0][3]}+(${terms[0]})+(${terms[3]})+
   (${-ramps[1][3]}+(${terms[1]})+(${terms[2]}))*(1.+(${terms[3]})/1.14))`

// Each broken seal in the court gives the thing beneath the palace
// another breath. Defeating the Astronomer drives it back into the sea.
export function corruption(d){
  if(!d)return 0
  const beat=corruptionByBoss,count=Math.min(5,d[1997]|0)
  if(count>0&&(d[1850]===7||d[1850]===9)){
    return beat[count-1]+(beat[count]-beat[count-1])*smooth(d[1857])
  }
  return beat[count]
}
