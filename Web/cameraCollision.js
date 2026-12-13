// Intersect the shoulder-camera segment with expanded wall boxes and the arena edge.
// The 0.07 backoff and 0.1 minimum retain the original close-camera framing.
export function cameraClearance(x,z,dx,dz,height,blocks,limit=23){
  const edge=limit+.52, rise=height-1.6
  const invX=dx===0?0:1/dx,invZ=dz===0?0:1/dz
  const endX=x+dx,endZ=z+dz
  let first=Infinity
  if(Math.abs(endX)>edge)first=((dx>0?edge:-edge)-x)*invX
  if(Math.abs(endZ)>edge)first=Math.min(first,((dz>0?edge:-edge)-z)*invZ)
  const minX=Math.min(x,endX),maxX=Math.max(x,endX)
  const minZ=Math.min(z,endZ),maxZ=Math.max(z,endZ)
  for(let i=0;i<blocks.length;i++){
    const b=blocks[i],halfW=b.w*.5+.19,halfD=b.d*.5+.19
    const left=b.x-halfW,right=b.x+halfW,front=b.z-halfD,back=b.z+halfD
    if(maxX<=left||minX>=right||maxZ<=front||minZ>=back)continue
    let enter=0,leave=1
    if(dx!==0){
      enter=Math.max(enter,((dx>0?left:right)-x)*invX)
      leave=Math.min(leave,((dx>0?right:left)-x)*invX)
    }
    if(dz!==0){
      enter=Math.max(enter,((dz>0?front:back)-z)*invZ)
      leave=Math.min(leave,((dz>0?back:front)-z)*invZ)
    }
    if(enter>=leave||enter>=first||b.h<=1.33+rise*enter)continue
    first=enter
    if(first<=.1)return .1
  }
  // Match the old framing increments. Grazing corners between increments now retract too.
  return first<=1?Math.max(.1,(Math.floor(first*20)+1)*.05-.07):1
}
