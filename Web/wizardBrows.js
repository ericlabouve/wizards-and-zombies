// Heights above the eye in atlas pixels. The peak moves toward the temple
// on Sable and toward the bridge on Orren, whose brow is fuller and flatter.
const brows=[
  {root:5.4,peak:7.4,tip:4.4,arch:2.65,width:1.65,lift:.17,tones:[0x503a35,0x604a44,0x765c52,0x927770]},
  {root:3.3,peak:6.05,tip:4.35,arch:2.1,width:2.95,lift:-.12,tones:[0x9d846c,0xd0ba9c,0xe0c8af,0xffefda]},
  {root:5.65,peak:7.25,tip:5.1,arch:2.15,width:1.95,lift:-.20,tones:[0x38221e,0x452c23,0x57392e,0x69463a]},
  {root:4.8,peak:6.55,tip:5.4,arch:3.15,width:1.5,lift:.24,tones:[0x49323d,0x5d434d,0x795b68,0x947382]},
  {root:3.4,peak:5.7,tip:4.75,arch:2.4,width:2.16,lift:.19,tones:[0x554b4c,0x817674,0xb2a8a3,0xdad2ca]}
]

// Longer hairs fan out from the bridge. Above the arch, tips sweep down
// into the tail. Each entry gives start and end x, offsets from the brow
// in half-widths, and the strand's shade.
const hairs=[
  [-7.65,-6.65,-.35, .85,1],[-7.22,-5.55,-.64,1.08,2],
  [-6.90,-4.19,-.90, .42,1],[-6.15,-3.24,-.34, .93,3],
  [-5.23,-1.13,-.88, .26,2],[-4.44,-.32, .18,1.05,1],
  [-3.94,  .94,-.29, .52,2],[-2.69,1.67,-.96,-.25,1],
  [-1.79, 2.56, .46, .95,3],[ -.83,3.82,-.61, .16,2],
  [  .33, 4.41, .30,-.18,1],[ 1.86,5.69, .91, .33,2],
  [ 2.96, 6.57,-.31,-.84,1],[ 4.35,7.86, .47,-.33,2]
]

export function sculptBrows({id,eyes,surface,sweep}){
  const brow=brows[id]
  if(!brow)return
  const {root,peak,tip,arch,width,lift,tones}=brow
  const start=-7.45,end=7.9
  for(let e=0;e<2;e++){
    const side=2*e-1,ex=eyes[2*e],ey=eyes[2*e+1]
    const scale=Math.abs(surface(ex,ey).y-surface(ex,ey+1).y)
    function radius(x){
      const t=Math.max(0,Math.min(1,(x-start)/(end-start)))
      return width*.5*Math.min(1,Math.sqrt(7*t))*(1-t**2.6)
    }
    function point(x,offset,z){
      const inner=x<arch
      const u=(x-arch)/((inner?start:end)-arch)
      const fall=(peak-(inner?root:tip))*u**2
      const height=peak+side*lift*(1-u*u)-fall+offset*radius(x)
      return surface(ex+side*x,ey-height,z)
    }

    // Two overlapping tapered sections keep the silhouette continuous at
    // game distance. Sample the skull under both edges on the steep brow.
    for(const layer of [0,1]){
      const path=[],w=[],d=[]
      for(const x of [start,-6.95,-6.1,-4.7,-3.1,-1.3,.6,2.1,3.55,5.15,6.6,end]){
        const r=radius(x)*scale
        path.push(point(x,layer ? .33 : -.30,-.00008+r*.17))
        w.push(.000035+r*.69)
        d.push(.00004+r*.31)
      }
      sweep(path,w,d,tones[layer],5)
    }
    for(const [n,[a,b,base,tipOffset,shade]] of hairs.entries()){
      const path=[],w=[],d=[]
      const phase=n*2.7+side*1.3
      for(const t of [0,.28,.64,1]){
        const bend=Math.sin(t*Math.PI)
        const x=a+(b-a)*t
        const r=radius(x)*scale
        const offset=base+(tipOffset-base)*t+.18*bend+.075*Math.sin(phase+t)
        const thickness=.00003+r*(.13+.03*Math.sin(phase))*bend
        path.push(point(x,offset,-.00016+r*(.22*t+.48*bend)))
        w.push(thickness)
        d.push(thickness*.77)
      }
      sweep(path,w,d,tones[shade],4)
    }
  }
}
