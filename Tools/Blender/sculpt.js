import * as T from 'three'
import {secondToll as first} from 'original'
import {secondToll as last} from './Web/secondToll.js'
const el=x=>document.querySelector(x)
const names=['','Bell Prior','Sirocco','Asterion','The Syzygy','Last Astronomer','The Last Hour & Rime','','Ink Regent','Glass Newt']
let id=4,cycle=0,t=.63,playing=true,wire=false,x=0,y=0,pan=0,shift=0,drag,dirty=true
const views=[first,last].map((fn,i)=>{
  const r=new T.WebGLRenderer({alpha:true,antialias:true})
  const root=el(i?'#after':'#before'),v=fn(false)
  v.hall.visible=false;v.world.background=null
  root.append(r.domElement)
  return {r,root,v}
})
function pressed(node,on){node.setAttribute('aria-pressed',String(on))}
function reset(){x=y=pan=shift=0;el('input').value=1;dirty=true}
function select(index,turn){
  id=index;cycle=turn;dirty=true
  el('#pet').hidden=id!==6
  document.querySelectorAll('nav button').forEach(b=>pressed(b,b.textContent===names[id]))
  pressed(el('#alive'),!cycle);pressed(el('#dead'),!!cycle)
  el('h1').textContent=names[id]
}
names.forEach((name,k)=>{
  if(!name)return
  const b=document.createElement('button')
  b.textContent=name;b.onclick=()=>{select(k,cycle);reset()}
  el('nav').append(b)
})
select(id,0)
el('#alive').onclick=()=>select(id,0);el('#dead').onclick=()=>select(id,1)
function study(dx,dy,zoom){
  reset()
  pan=dx;shift=dy;el('input').value=zoom
}
el('#detail').onclick=()=>study(...[
  null,[0,1.08,2.05],[0,.58,2.2],[.55,.62,1.84],[0,.06,1.45],
  [0,1.09,3.72],[1.04,1.24,2.92],null,[0,.33,1.94],[0,.13,1.74]
][id])
el('#pet').onclick=()=>study(-1.18,-1.19,2.47)
el('#home').onclick=reset
el('#play').onclick=()=>{playing=!playing;el('#play').textContent=playing?'Pause':'Play'}
el('#mesh').onclick=()=>{wire=!wire;pressed(el('#mesh'),wire);dirty=true}
el('input').oninput=()=>dirty=true
const stage=el('main')
stage.onwheel=e=>{
  e.preventDefault();el('input').value=el('input').value*Math.exp(-.001*e.deltaY);dirty=true
}
stage.onpointerdown=e=>{drag=[e.clientX,e.clientY];stage.setPointerCapture(e.pointerId)}
stage.onlostpointercapture=()=>drag=null
stage.onpointermove=e=>{
  if(!drag)return
  const dx=e.clientX-drag[0],dy=e.clientY-drag[1];drag=[e.clientX,e.clientY]
  if(e.shiftKey){pan-=dx/65/el('input').value;shift+=dy/65/el('input').value}
  else{x-=.009*dx;y=T.MathUtils.clamp(y+.006*dy,-1.28,1.28)}
  dirty=true
}
window.onresize=()=>dirty=true
let prev=performance.now(),age=0
function paint(now){
  requestAnimationFrame(paint)
  const delta=playing?Math.min(.05,(now-prev)/1000):0;prev=now
  if(!playing&&!dirty)return
  age+=delta;t=.63+.23*Math.sin(age*1.28)
  for(const {v,root,r} of views){
    const w=root.clientWidth,h=root.clientHeight,aspect=w/h
    if(dirty){r.setPixelRatio(Math.min(devicePixelRatio,1.7));r.setSize(w,h,false)}
    v.pose(id,t,aspect,delta,cycle)
    if(dirty)v.world.traverse(o=>{if(o.material)o.material.wireframe=wire})
    const lens=v.lens
    const mid=[0,1.95,2.05,3.3,3.26,2.08,2.64,1.6,1.43,1.26][id]
    const radius=[0,7.6,12.65,14.3,13.82,10.4,13,11,7.6,8.5][id]*Math.max(1,1.14/aspect)
    const target=new T.Vector3((id===6?-.8:id===9?-.3:0)+pan*Math.cos(x),mid+shift,-pan*Math.sin(x))
    const angle=x+(id===3?.44:id===6?-.18:.055),tilt=y+.08
    lens.position.setFromSphericalCoords(radius,Math.PI*.5-tilt,angle).add(target)
    lens.lookAt(target);lens.fov=36/el('input').value;lens.updateProjectionMatrix()
    r.render(v.world,lens)
    if(dirty)root.querySelector('small').textContent=r.info.render.triangles.toLocaleString('en-US')+' triangles'
  }
  dirty=false
}
paint(prev)
