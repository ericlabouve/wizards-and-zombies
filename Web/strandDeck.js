import * as T from 'three'
import {foundry} from './strandWreck.js'

// The engraved limb is still intact in flight. Construct it as three
// contiguous castings, then separate the joints when the prow strikes.
const {sin,cos,PI}=Math,tau=2*PI
const brass=1,umber=2,edge=3,iron=6,quartz=7
function disc(lite){
  const b=foundry(lite),{grid,rail,rod,bead}=b
  const polar=(r,y,t)=>[r*cos(t),y,r*sin(t)]
  const count=lite?80:156
  const ring=(material,r,y,w)=>rail(material,count,t=>polar(r,y,t*tau),w)
  grid(umber,count,6,(u,v)=>polar(.01+9.83*v,-.09,u*tau))
  // Shell scales fit closer together toward the centre of the astrolabe.
  for(let row=0;row<3;row++){
    const n=[8,16,32][row]
    for(let j=0;j<n;j++){
      const base=(j+.13*row)*tau/n
      const spoke=(u,v)=>polar(.11+row*3.2+v*3.19,-.025+.022*cos((u-.5)*5),base+u*tau/n+.066*v)
      grid(brass,lite?6:13,4,(u,v)=>[...spoke(.009+.982*u,v),.83+.155*sin(131*j+row)])
      rail(edge,6,v=>spoke(.018,v),.019)
      for(const side of [-1,1]){
        rail(umber,8,t=>spoke(.5+side*.384*sin(t*PI),.11+.735*t),.026)
      }
      bead(edge,spoke(.5,.14),.076,.086,.076)
    }
  }
  for(const r of [.3,3.29,6.51,9.73]){
    ring(umber,r,.011,.076);ring(edge,r-.09,.04,.029)
    ring(edge,r+.09,.04,.029)
  }
  for(let i=0;i<104;i++){
    const a=tau*i/104
    rod(iron,polar(i%4?9.21:8.76,.016,a),polar(9.5,.016,a),.032)
    if(i%4===0)bead(brass,polar(9.7,.03,a),.13,.11,.13)
  }
  // Swept keel and the dark sockets of the escapement.
  grid(iron,count,7,(u,v)=>polar(9.8*(1-v*v),-.2-2.94*v,u*tau))
  for(const r of [9.86,9.67,8.31,6.1]){
    const d=Math.sqrt(1-r/10)
    ring(brass,r,-.1-3*d,.189)
  }
  for(let i=0;i<36;i++){
    const a=tau*i/36
    rail(i%3?brass:edge,7,u=>polar(9.91*(1-u*u),-.08-3.27*u,a+.4*u),.092)
    bead(i%3?brass:quartz,polar(9.88,-.4,a),.203,.23,.203)
  }
  // Each end is pivoted through a bearing on the outer band.
  for(const side of [-1,1]){
    rod(iron,[8.52*side,.15,0],[11.85*side,.15,0],.28)
    for(const x of [9.32,10.65,11.71])bead(brass,[x*side,.15,0],.49,.71,.71)
  }
  return b.cast()
}
function arc(lite,begin,end){
  const b=foundry(lite),{rail,grid,rod,bead}=b
  const n=lite?30:57
  const place=(t,r,z)=>{
    const a=begin+(end-begin)*t
    return [cos(a)*r,sin(a)*r,z]
  }
  // A warm, double-beveled band. The master's scale is engraved on both sides.
  for(const side of [-1,1]){
    grid(0,n,4,(u,v)=>place(u,9.68+v*1.051,side*.172))
    for(const r of [9.66,10.76])rail(edge,n,u=>place(u,r,side*.172),.051)
    grid(umber,n,1,(u,v)=>place(u,10.21+side*.524,(v-.5)*.377))
  }
  for(let i=1;i<40;i+=4){
    const t=i/40
    bead(umber,place(t,10.83,0),.139,.15,.2)
    if(i%8===1)rod(brass,place(t,10.76,0),place(t,11.18,0),.078)
  }
  for(const u of [0,1]){
    for(let i=0;i<7;i++){
      const q=9.71+.147*i
      rod(i%2?brass:edge,place(u,q,.05),place(u+(.012+.021*sin(9*i))*(u?1:-1),q-.02,.082),.07)
    }
  }
  return b.cast()
}

export function strandDeck(material,lite){
  const root=new T.Group(),axis=new T.Group(),orbit=new T.Group()
  root.add(axis,orbit)
  axis.add(new T.Mesh(disc(lite),material))
  const band=(from,to)=>new T.Mesh(arc(lite,from,to),material)
  const a=band(-.19,1.056),b=band(1.056,2.31),c=band(2.31,3.35)
  orbit.add(a,b,c)
  const balance=foundry(lite)
  for(let i=0;i<4;i++){
    const phase=i*.5*PI
    const point=t=>[11.59*cos(phase+1.52*t),11.59*sin(phase+1.52*t),0]
    balance.rail(brass,24,point,.095)
    balance.bead(i===1?quartz:brass,point(.64),.52,.52,.52)
  }
  const hand=new T.Mesh(balance.cast(),material)
  root.add(hand)
  const S=(a,b,t)=>T.MathUtils.smoothstep(t,a,b)
  function animate(t){
    const land=S(.426,.76,t),breaks=S(.463,.818,t)
    const pitch=-.24+.251*land
    root.rotation.set(pitch,-.94+.16*sin(t*3),-.32+.391*land+.022*sin(t*49)*land,'YXZ')
    axis.rotation.y=-.12-.36*t
    orbit.rotation.x=-.64-.61*t
    hand.rotation.set(.19+t*.42,.53+.2*t,.278-t*.26)
    hand.position.set(-8*breaks,3*breaks,-9*breaks)
    a.rotation.set(.096*breaks,-.222*breaks,-.584*breaks)
    a.position.set(4*breaks,-1*breaks,-5*breaks)
    b.rotation.set(-.123*breaks,1.41*breaks,.63*breaks)
    b.position.set(8*breaks,3*breaks,-7*breaks)
    c.rotation.set(-.21*breaks,-.81*breaks,.23*breaks)
    c.position.set(-2*breaks,-2*breaks,-3*breaks)
  }
  return {root,axis,animate}
}
