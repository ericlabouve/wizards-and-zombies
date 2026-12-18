// The radar is player-relative, the chart north-up. Draw in world space
// before applying either camera. The far corner of a diagonal can be 34 m
// from the centre line, beyond the reach of the 24 m radial chart.
export const tideFront=d=>d[2140]*d[2141]-d[3451]

export function drawBearing(g,d,unit,large=false){
  const front=tideFront(d),x=d[3449],z=d[3450]
  if(!d[2140]||(!x&&!z)||Math.abs(front)>(x&&z?34:24))return
  const q=front*unit,r=24*unit,h=large?7:3
  g.save()
  g.beginPath();g.rect(-r,-r,2*r,2*r);g.clip()
  // Transform (across, forward) into (east, south).
  g.transform(z,-x,x,z,q*x,q*z)
  g.strokeStyle=large?'#73e4efaf':'#69efff'
  g.lineWidth=large?2.6:2
  g.beginPath();g.moveTo(-1.42*r,0);g.lineTo(1.42*r,0)
  for(let i=-4;i<=4;i++){
    const v=i*8*unit
    g.moveTo(v-h,h);g.lineTo(v,2*h);g.lineTo(v+h,h)
  }
  g.stroke()
  g.restore()
}

// Match the pause chart. Show offerings only after their rooms are open.
// Pin a distant one to the rim once the last seals fall.
export function offeringMark(g,d,unit,site,relic){
  if(!(d[24]&(relic?4:8))||d[26]&(relic?2:1))return
  const dx=site.x-d[32],dz=site.z-d[33],range=Math.hypot(dx,dz)
  if(range<2.8||d[3412]<2&&range*unit>56)return
  const scale=Math.min(unit,56/range)
  g.save()
  g.translate(dx*scale,dz*scale)
  g.beginPath();g.arc(0,0,6,0,Math.PI*2)
  g.fillStyle='#071321';g.fill()
  g.strokeStyle=relic?'#ffe1a4':'#aceeee';g.lineWidth=1;g.stroke()
  g.lineWidth=1.6
  if(relic){
    g.rotate(Math.PI/4);g.strokeRect(-2.2,-2.2,4.4,4.4)
  }else{
    g.beginPath();g.moveTo(-3.6,0);g.lineTo(3.6,0)
    g.moveTo(0,-3.6);g.lineTo(0,3.6);g.stroke()
  }
  g.restore()
}
