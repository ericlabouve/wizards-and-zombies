import * as T from 'three'

// One height field for the entire arena. Footfalls already know the point
// where each animated sole or hoof touches down. A stone thrown into the
// water excites the same field. Two local cameras see the very same waves.
export function shoreWater(lite){
  const n=lite?132:232,count=n*n,rate=lite?21:36
  const before=new Float32Array(count),current=new Float32Array(count)
  const data=new Uint8ClampedArray(count*4)
  const normals=new T.DataTexture(new Uint8Array(data.buffer),n,n)
  normals.magFilter=normals.minFilter=T.LinearFilter
  let a=before,b=current,zone=-1,last=-1,frame=-1,awake=0
  const {min,max,abs,sin,cos}=Math
  const airborne=new Uint8Array(4)
  function reset(){
    airborne.fill(0)
    a.fill(0);b.fill(0)
    data.fill(128)
    normals.needsUpdate=true
    awake=0
  }
  reset()

  function disturb(x,z,weight=1){
    if(zone<0||zone===2||!(weight>0)||abs(x)>24||abs(z)>24)return
    const u=(x/48+.5)*n-.5,v=(z/48+.5)*n-.5
    const span=1.78+min(1.6,.39*weight)
    for(let j=max(1,Math.ceil(v-span));j<=min(n-2,v+span);j++)
      for(let i=max(1,Math.ceil(u-span));i<=min(n-2,u+span);i++){
        const r=1-((u-i)**2+(v-j)**2)/(span*span)
        if(r<0)continue
        const k=j*n+i
        b[k]=max(-1.24,b[k]-.48*weight*r*r)
      }
    awake=rate*2
  }
  function isWet(x,z){
    if(!zone){
      const u=z-2
      const path=x-1.82*sin(.393*u)+.48*sin(.71*u)
      return min(max(path+3.66+.77*sin(u*.364),-13.45-x+2.41*sin(u*.291)),11.36-x-4.11*sin(.28*u-1.19)+1.21*sin(.43*x))<.08
    }
    if(zone===1)return abs(x+3.36*sin(.245*z+.871)+.59*sin(.541*z))<2.25
    if(zone===3){
      const width=2.067+.59*sin(.392*z-.54)+.297*cos(.757*z)
      return abs(x-3.56*sin(.304*z-1.84)+.81*sin(.548*z))<width||abs(.526*x+z-2.63*sin(.353*x+1.78)-5.51)<.91
    }
    return false
  }
  function step(x,z,time,width){
    if(!isWet(x,z))return false
    disturb(x,z,min(1.21,.26+width*3.5))
    return true
  }
  function tick(){
    // Damped 2-D wave equation. The squared Courant number stays below .5.
    // The perimeter texels stay still and the oscillation decays to rest.
    for(let j=1;j<n-1;j++)for(let i=n*j+1;i<n*j+n-1;i++){
      const v=b[i]
      a[i]=.996*v+.897*(v-a[i])+.399*(b[i-1]+b[i+1]+b[i-n]+b[i+n]-4*v)
    }
    const t=a;a=b;b=t
    awake--
  }
  function update(d){
    if(!d)return
    const t=d[10],depth=d[3412]|0
    if(depth!==zone||t<last||t-last>.25){
      reset()
      zone=depth;frame=Math.floor(t*rate)
    }
    // Stationary jumps and dismounting leave a wake even with both
    // soles invisible in first person. Read all four seats just once.
    if(last!==t&&zone!==2)for(let i=0;i<4;i++){
      const base=32+16*i
      const height=d[2500+8*i]+d[3381+8*i]
      if(d[base+4]<=0)airborne[i]=0
      else if(height>.23)airborne[i]=1
      else if(airborne[i]&&height<=.01){
        airborne[i]=0
        disturb(d[base],d[base+1],2.6)
      }
    }
    last=t
    const goal=Math.floor(t*rate)
    if(!awake||zone===2){frame=goal;return}
    if(goal<=frame)return
    while(frame<goal&&awake>0){tick();frame++}
    if(!awake){reset();return}
    for(let j=1;j<n-1;j++)for(let i=n*j+1;i<n*j+n-1;i++){
      const k=i*4
      data[k]=128+243*(b[i-1]-b[i+1])
      data[k+1]=128+243*(b[i-n]-b[i+n])
      data[k+2]=128+328*(b[i]-a[i])
      data[k+3]=128+156*b[i]
    }
    normals.needsUpdate=true
  }
  return {normals,step,disturb,update}
}
