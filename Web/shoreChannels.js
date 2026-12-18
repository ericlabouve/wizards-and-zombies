// The CPU side of the shoreline. Echo the broad curves of the floor
// shader on the nautical chart and use the same waterline underfoot.
const {sin,cos,abs,min,max}=Math
export const pathX=z=>1.82*sin(.393*(z-2))-.48*sin(.71*(z-2))
export const pathWidth=z=>2.156+.229*cos((z-2)*.641)
export const beach=z=>pathX(z)-3.66-.77*sin((z-2)*.364)
export const outer=z=>-13.45+2.41*sin((z-2)*.291)
export const east=z=>11.36-4.11*sin(.28*(z-2)-1.19)
export const current=z=>-3.36*sin(.245*z+.871)-.59*sin(.541*z)
export const salt=z=>3.56*sin(.304*z-1.84)-.81*sin(.548*z)
export const width=z=>2.067+.59*sin(.392*z-.54)+.297*cos(.757*z)
export const stream=x=>-.526*x+2.63*sin(.353*x+1.78)+5.51

export const pools=[
    [5.93,6.4,3.36,2.32,-.71],[7.6,4.13,1.33,1.87,.33],[-10.3,-6.62,4.86,2.35,.67],
    [-5.25,-5.15,1.75,1.27,-.53],[14.6,-4.08,5.28,2.86,-.51],
    [-14,10,5.47,2.09,.937],[21.6,10.6,3.85,4.15,.4],
    [-20.7,-10.8,3.57,1.84,-1.17],[8.36,-17.1,2.92,5.41,.522],
    [20,-16,2.37,4.22,-.93],[-5.61,-17.75,3.22,2.67,-.6],[-7.32,16,2.67,5.69,-.58],
    [12.85,18,4.21,2.26,.22],[16.21,17.28,1.83,1.12,-.28]
  ]
const basins=pools.map(([x,z,w,d,a])=>({x,z,c:cos(a),s:sin(a),w,d}))
export function isWet(zone,x,z){
  if(!zone)return min(max(outer(z)-x,x-beach(z)),east(z)-x+1.21*sin(.43*x))<.08
  if(zone===3)return abs(x-salt(z))<width(z)||abs(z-stream(x))<.91
  if(zone!==1)return false
  if(abs(x-current(z))<2.25)return true
  // Stay inside the scalloped lip of the smaller pools.
  for(const b of basins){
    const u=x-b.x,v=z-b.z
    if(abs(u)>6||abs(v)>6)continue
    const dx=(u*b.c+v*b.s)/b.w,dz=(v*b.c-u*b.s)/b.d
    if(dx*dx+dz*dz<.8)return true
  }
  return false
}
