import {nacreFossil} from './nacreFossil.js'
import {saltWake} from './coastline.js'
import {courtHeight} from './orreryHeight.js'

const {PI,sin,cos,abs,pow,sqrt,min,max}=Math
const tau=2*PI

// Walk the four sides in order, beginning at the northwest corner.
// Only this function knows the outline of the playable deck. The lip
// rolls outwards and down straight away, exposing no false walkable land.
function coast(u){
  const side=Math.floor(u)%4,t=48*(u%1)-24
  const x=[t,24,-t,-24][side]
  const z=[-24,t,24,-t][side]
  const d=sqrt(x*x+z*z),nx=x/d,nz=z/d
  const a=tau*u/4
  const breaking=.5+.5*cos(7*a+.62*sin(11*a)+.74)
  const scale=pow(nx**6+nz**6,-1/6)
  const reach=max(.7,(27.31+.66*breaking)*scale-d)-.041
  const margin=1.-min(.96,.33+.32*cos(4*a-.91)+.27*sin(9*a+.28))
  const ridge=22*u/4+.141*cos(13*a)+.193*sin(4*a)
  const scallop=.5+.5*cos(tau*ridge)
  const length=(.23+.33*margin+.161*scallop+.21*breaking)*reach+.526
  const crest=.139+margin*(.067+.284*pow(scallop,2))+.031*cos(61*a)
  const h=courtHeight(x,z)
  const bottom=.268+margin*.362+.11*sin(14*a)
  function sample(offset,lift,shade,line,v){
    return [x+offset*nx,h+lift,z+offset*nz,shade,.876,ridge*2.978+line,v]
  }
  function shelf(v){
    const rise=crest*(.217+.994*sin(PI*v))-.068-.396*v*v+.064*cos(ridge*4.931)*v
    return sample((length+.364)*v-.364,rise,.352+.182*scallop+.23*v,-.196*v,v)
  }
  function wall(v){
    const p=shelf(1)
    const flutes=(.674+.226*cos(10.23*ridge-2.73*v))*(.517+.441*scallop)
    const step=v*PI
    const width=length-bottom*(sin(step)*flutes+.279*v)
    const y=p[1]*(1-v)-2.141*v
    return sample(width,y-h,.257+.192*scallop+.27*flutes,-.196-.5*v,1-v)
  }
  return {shelf,wall,nx,nz}
}

function breaker(b,u,width){
  const {grid,paint,lite}=b
  grid(paint.water,lite?6:12,lite?5:8,(s,v)=>{
    const t=1-v
    const edge=coast(u+(s-.5)*width/192)
    const [x,h,z]=edge.shelf(1)
    const run=.049+.611*pow(t,.49)+.071*t*sin(81*s)
    return [x+edge.nx*run,h+.023-(h+1.77)*t*t,z+edge.nz*run,.72+.212*cos(36*s),0,s,v]
  })
  const {nx,nz,shelf}=coast(u)
  const [x,,z]=shelf(1)
  b.spray(x+.67*nx,-1.18,z+.67*nz,min(2.1,width)*1.072)
}

// These broken teeth cluster at the corners and never cross into the
// court. Some of their tips are still visible above the swell at the quay.
function tooth(b,u,height,span,direction){
  const {grid,paint,lite}=b
  const {nx,nz,shelf}=coast(u)
  const [x,h,z]=shelf(.674)
  grid(paint.shell,lite?8:12,lite?4:6,(s,v)=>{
    const a=tau*s+.713*v
    const rib=.5+.5*cos(4*a+v)
    const r=span*(.017+pow(1-v,.69))*(.79+.201*rib)
    const curve=height*(.523*v*v-.077*v)
    const reach=curve+r*cos(a)*.47
    const side=direction*(.309*v+.566*height*v*v)+r*sin(a)
    return [x+nx*reach+nz*side,h-.631+(height+.631)*v,z+nz*reach-nx*side,
      .157+.291*v+.071*pow(rib,3),.72,s*4+.43*v,v]
  })
}

export function nacreCliffs(b,scene,texture,clock){
  const start=scene.children.length
  const {grid,paint,lite}=b
  const segments=lite?156:268
  const profiles=Array.from({length:segments+1},(_,i)=>coast(4*i/segments))
  // A thin rolled rim rises from the water. Luminance falls away under it.
  grid(paint.shore,segments,lite?4:6,(u,v,i)=>profiles[i].shelf(v))
  grid(paint.stone,segments,lite?3:5,(u,v,i)=>profiles[i].wall(v))

  for(const [u,w] of [[.069,2.57],[.298,1.39],[.401,2.41],[.594,.876],[.741,1.73],
    [.864,3.38],[1.19,1.74],[3.324,1.68],[3.61,2.18],[3.917,3.06]]){
    breaker(b,u,w)
  }
  for(const [u,h] of [[.029,1.57],[.857,1.971],[1.076,.83],
    [1.798,1.718],[2.057,1.42],[2.882,1.13],[3.041,1.97],[3.806,1.03]]){
    const sign=u<1.5?-1:1
    tooth(b,u,h,.687,sign)
    tooth(b,u+.018,h*.68,.496,sign)
    if(!lite)tooth(b,u-.017,h*.43,.392,sign)
    const [x,y,z]=coast(u+.031).shelf(.471)
    b.fan(x,y-.072,z,.561,u*tau)
  }
  b.flush('The drowned shelves')

  const deepRim=scene.children.slice(start)
  const wake=saltWake(scene,lite,texture,clock)
  const fossil=nacreFossil(scene,lite,texture,clock)
  const update=zone=>{
    fossil.visible=zone===1
    for(const m of deepRim)m.visible=zone===1||zone===2
    wake(zone===0)
  }
  update(0)
  return update
}
