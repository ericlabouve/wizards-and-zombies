// A local eye offset only. Never feed this back to the simulation,
// crosshair targeting, spell creation, or other players.
export class MotionPreview {
  reset(){
    this.dx=this.dz=0
    this.valid=this.moving=false
  }
  constructor(){this.reset()}
  update(net,d,dt,canLean){
    const x=d[32],z=d[33],ax=x-this.x,az=z-this.z
    const rtt=net.room.pathMs
    if(!net.connected||net.queue.length||!(rtt>=20)||dt<=0||dt>.05||
       performance.now()-net.lastTickAt>100||net.casting||d[28]||d[40]||d[42]||
       d[36]<=0||d[1870]||d[1971]&&d[2451]===0||
       this.valid&&ax*ax+az*az>.25)return this.reset()
    const len=Math.hypot(net.moveX,net.moveZ)
    const speed=(net.sprint?7:5.1)/Math.max(1,len)
    const vx=net.moveX*speed,vz=net.moveZ*speed
    // Cancel confirmed movement as ticks arrive. Ease away residual
    // error on a release, wall contact, or change of direction.
    const gain=Math.min(.18/Math.max(1,len*speed),rtt*.001)
    const decay=Math.exp(-dt/.035)
    let dx=this.dx,dz=this.dz
    if(this.valid){dx+=vx*dt-ax;dz+=vz*dt-az}
    dx=dx*decay+vx*gain*(1-decay)
    dz=dz*decay+vz*gain*(1-decay)
    const first=len>0&&!this.moving&&Math.hypot(this.dx,this.dz)<.04
    const scale=Math.min(1,(first?.04:.18)/(Math.hypot(dx,dz)||1))
    dx*=scale;dz*=scale
    if(dx*dx+dz*dz<.000001||!canLean(dx,dz))dx=dz=0
    this.dx=dx;this.dz=dz;this.x=x;this.z=z
    this.moving=len>0;this.valid=true
  }
}
