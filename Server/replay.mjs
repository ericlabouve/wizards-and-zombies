import {packFrame} from './wire.mjs'

// On resume there is no connection baseline. Thus a multi-byte first
// packet with no changed-seat bits cannot be an ordinary or entropy frame.
// Keep live frames unchanged. One ordered message avoids a burst of up
// to 1200 browser tasks and shrinks repeated ticks to a run length.
export function packReplay(history,capacity,first,last) {
  const count=last-first+1
  if (count<1||count>capacity||count>1200) throw Error('Invalid replay range')
  const out=new Uint8Array(7+count*42), header=new DataView(out.buffer)
  header.setUint32(1,first,true)
  header.setUint16(5,count,true)
  let prev,at=7,repeat=0
  for(let tick=first;tick<=last;tick++){
    const frame=history[tick%capacity]
    const bytes=packFrame(frame,prev,3)
    prev=frame
    if(bytes.length===1&&tick!==first){
      if(repeat&&out[repeat]<255)out[repeat]++
      else {repeat=at;out[at++]=128}
    }else{
      repeat=0
      out[at++]=bytes.length
      out.set(bytes,at)
      at+=bytes.length
    }
  }
  return out.subarray(0,at)
}

export function splitReplay(bytes,first) {
  if(bytes.length<9||bytes[0]!==0)throw Error('Invalid replay header')
  const header=new DataView(bytes.buffer,bytes.byteOffset,bytes.length)
  const count=header.getUint16(5,true)
  if(!count||count>1200||header.getUint32(1,true)!==first)throw Error('Invalid replay tick')
  const frames=[]
  for(let at=7;at<bytes.length;){
    const n=bytes[at++]
    if(n>=128){
      const total=frames.length+n-127
      if(!frames.length||total>count)throw Error('Invalid repeated frame')
      while(frames.length<total)frames.push(Uint8Array.of((first+frames.length)<<4))
    }else{
      if(!n||n>41||at+n>bytes.length||frames.length>=count)throw Error('Invalid replay frame')
      frames.push(bytes.subarray(at,at+n))
      at+=n
    }
  }
  if(frames.length!==count)throw Error('Missing replay frames')
  return frames
}
