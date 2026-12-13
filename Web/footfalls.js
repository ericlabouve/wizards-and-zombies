// Keep only recent near-field impressions. A landing is driven by the
// animated shoe, so a turn in place or a paused scene does not lay a trail.
export function footfalls(surface,waterStep){
  const tracked=new WeakMap(),limit=80,life=3.4
  const marks=new Float32Array(limit*8)
  let cursor=0,count=0
  function plant(sole,point,height,cos,sin,width,length,walking,style,time){
    let foot=tracked.get(sole)
    if(!foot){
      foot={x:point.x,z:point.z,time,last:time,up:false}
      tracked.set(sole,foot)
      return
    }
    if(time===foot.time)return
    const dx=point.x-foot.x,dz=point.z-foot.z,d2=dx*dx+dz*dz
    if(time-foot.time>.35||time<foot.time||d2>6.25){
      foot.x=point.x;foot.z=point.z;foot.last=time;foot.up=false
    }
    foot.time=time
    if(height>.12){foot.up=true;return}
    if(!walking||time-foot.last<.22||d2<.095)return
    // Shuffling walkers drag one foot and barely lift the toe.
    if(height>.083||!foot.up&&(height>.052||time-foot.last<.8))return
    foot.last=time;foot.up=false;foot.x=point.x;foot.z=point.z
    if(waterStep?.(point.x,point.z,time,width))return
    const strength=surface?.(point.x,point.z)??0
    if(strength<.06)return
    const i=cursor*8
    marks[i]=point.x;marks[i+1]=point.z
    marks[i+2]=width*.77;marks[i+3]=length*.76
    marks[i+4]=cos;marks[i+5]=sin;marks[i+6]=time;marks[i+7]=style+strength
    cursor=(cursor+1)%limit;count=Math.min(count+1,limit)
  }
  function draw(time,stamp){
    for(let n=0;n<count;n++){
      const i=n*8,t=(time-marks[i+6])/life
      if(t<0||t>=1)continue
      const packed=marks[i+7],style=Math.floor(packed)
      stamp(marks[i],marks[i+1],marks[i+2],marks[i+3],marks[i+4],marks[i+5],(packed-style)*(1-t)*(1-t),style)
    }
  }
  return {plant,draw,limit}
}
