// The photographic bodies are made of paired, UV-seamed half tubes. Reduce
// each half independently and reuse original vertices, normals and weights.
function rowError(geometry, first, last, row, count, scale) {
  const p=geometry.attributes.position, weights=geometry.attributes.skinWeight, bones=geometry.attributes.skinIndex
  const t=(p.getY(row)-p.getY(first))/(p.getY(last)-p.getY(first))
  // Within an undead ring every point has identical skin weights. Some
  // torso rings switch pairs at the neck, where zero influences overlap.
  const weightOn=(vertex,joint)=>(bones.getX(vertex)===joint?weights.getX(vertex):0)+(bones.getY(vertex)===joint?weights.getY(vertex):0)
  const deviation=joint=>weightOn(row,joint)-(1-t)*weightOn(first,joint)-t*weightOn(last,joint)
  const jointError=scale*Math.max(Math.abs(deviation(bones.getX(row))),Math.abs(deviation(bones.getY(row))))
  let error=0
  for(let column=0;column<count;column++){
    const a=first+column,b=last+column,current=row+column
    const dx=p.getX(current)-(p.getX(a)+(p.getX(b)-p.getX(a))*t)
    const dz=p.getZ(current)-(p.getZ(a)+(p.getZ(b)-p.getZ(a))*t)
    error=Math.max(error,dx*dx+dz*dz+jointError*jointError)
  }
  return error
}

function ringRows(geometry,patch,tolerance){
  const {start,rows,columns}=patch
  const keep=[0]
  function split(lo,hi){
    let largest=tolerance*tolerance,next=-1
    for(let j=lo+1;j<hi;j++){
      const error=rowError(geometry,start+lo*columns,start+hi*columns,start+j*columns,columns,.28)
      if(error>largest){next=j;largest=error}
    }
    if(next>=0){split(lo,next);keep.push(next);split(next,hi)}
  }
  split(0,rows-1);keep.push(rows-1)
  return keep
}

export function undeadIndices(geometry,patches,level) {
  const indices=[]
  for(const patch of patches){
    const {start,columns,torso}=patch,segments=columns-1
    const target=(torso?[12,9,7]:[7,5,5])[level-1]
    const ring=Array.from({length:target+1},(_,i)=>Math.round(i*segments/target))
    const rows=ringRows(geometry,patch,[.0035,.008,.011][level-1])
    for(let j=1;j<rows.length;j++){
      const upper=start+rows[j]*columns,lower=start+rows[j-1]*columns
      for(let i=1;i<ring.length;i++){
        const a=ring[i-1],b=ring[i]
        indices.push(lower+a,lower+b,upper+b,lower+a,upper+b,upper+a)
      }
    }
  }
  return indices
}
