// A local, map-only record of the final eight seconds. At most 81 short
// samples. Nothing is added to saved games, network packets or replays.
const capacity=81,people=4,foes=44
const fields=[10,1850,1851,1852,1970,1971,1972,1973,1976,2140,2141,3233,3415,3416,3427,3429,3430,3436,3449,3450,3451,2062,2070,2078,2086,2094,2102]
const wave=people*7+foes*3
export function lastWatch(){
  const records=Array.from({length:capacity},()=>new Float32Array(wave+fields.length))
  let write=0,count=0,last=-1,depth=-1,mask=-1
  const witness={mask:0,index:0,until:0}
  function observe(d){
    const now=d[10]
    // Track discoveries before the replay sampler decimates the frames.
    // A reconnect or rewind adopts the new state without replaying a catch.
    const maskNow=d[3283],found=maskNow&~witness.mask
    if(now<last||!d[3280]||(witness.mask&~maskNow)){
      witness.index=witness.until=0
    }else if(found&&last>=0){
      witness.index=31-Math.clz32(found)
      witness.until=now+3.4
    }
    witness.mask=maskNow
    // Never draw trails through sealed walls or over a previous shoreline.
    if(depth!==d[3412]||mask!==d[24]||now<last){
      last=-1;count=write=0;depth=d[3412];mask=d[24]
    }
    if(!d[9]&&now-last<.0999)return
    const r=records[write]
    for(let i=0;i<people;i++){
      const p=32+16*i
      for(let k=0;k<7;k++)r[i*7+k]=d[p+k]
    }
    for(let i=0;i<foes;i++){
      const p=96+16*i,b=people*7+3*i
      r[b]=d[p];r[b+1]=d[p+1]
      r[b+2]=d[p+4]>0&&d[3436]!==i+1?d[p+6]+1:0
    }
    for(let i=0;i<fields.length;i++)r[wave+i]=d[fields[i]]
    last=now;write=(write+1)%capacity;count=Math.min(capacity,count+1)
  }
  function ending(d){
    const frames=Array.from({length:count},(_,i)=>records[(write-count+i+capacity)%capacity])
    while(frames.length>1&&last-frames[0][wave]>8)frames.shift()
    const view=d.slice(0,3452)
    const time=i=>frames[i][wave]
    function show(i){
      const r=frames[i]
      for(let j=0;j<people;j++)for(let k=0;k<7;k++)view[32+16*j+k]=r[j*7+k]
      for(let k=0;k<fields.length;k++)view[fields[k]]=r[wave+k]
      return view
    }
    return {frames,time,show}
  }
  return {observe,ending,witness}
}

export function tracks(g,watch,index,unit,heroes){
  const {frames,show}=watch,view=show(index)
  g.save()
  g.lineCap='round'
  for(let i=0;i<view[2438];i++){
    const k=i*7
    g.beginPath()
    for(let j=0;j<=index;j++){
      const r=frames[j],a=frames[j-1]
      const x=r[k]*unit,y=r[k+1]*unit
      // A flyer taking the secret passage crosses the chart instantly.
      if(!a||a[k+4]<=0||(r[k]-a[k])**2+(r[k+1]-a[k+1])**2>9)g.moveTo(x,y)
      else g.lineTo(x,y)
    }
    g.lineWidth=7;g.strokeStyle='#021522';g.stroke()
    g.lineWidth=3.7;g.strokeStyle=heroes[view[38+i*16]].color;g.stroke()
  }
  const r=frames[index]
  for(let j=0;j<foes;j++){
    const k=people*7+3*j,kind=r[k+2]
    if(!kind)continue
    const x=r[k]*unit,y=r[k+1]*unit
    g.fillStyle=kind===3?'#ffbd7a':'#fc7c68'
    g.strokeStyle='#3d091b';g.lineWidth=1.5
    g.beginPath();g.arc(x,y,kind===3?6:4,0,Math.PI*2);g.fill();g.stroke()
  }
  g.restore()
  return view
}
