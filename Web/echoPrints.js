import * as T from 'three'

// Store the first few strides away from spawn. This lives only as long
// as the scene and uses locally rendered samples, never network packets.
const side=18,steps=18,pace=.61
function imprint(g,x,z,angle,heel,order){
  g.save()
  g.translate(x,z);g.rotate(angle)
  g.translate(.104*heel,0)
  g.scale(heel*1.17,1.13)
  const blue=Math.round(255*(order+1)/(steps+1))
  g.beginPath()
  g.moveTo(-.068,-.024)
  g.bezierCurveTo(-.087,-.155,-.042,-.18,.001,-.18)
  g.bezierCurveTo(.07,-.18,.087,-.076,.069,-.018)
  g.lineTo(.054,.044);g.lineTo(-.052,.044);g.closePath()
  g.moveTo(-.052,.074);g.lineTo(.054,.074)
  g.bezierCurveTo(.056,.205,-.067,.205,-.052,.074)
  g.closePath()
  g.fillStyle='rgb(226,19,'+blue+')';g.fill()
  g.lineWidth=.019;g.strokeStyle='rgb(184,242,'+blue+')';g.stroke()
  g.clip()
  g.strokeStyle='rgb(244,88,'+blue+')'
  for(let i=0;i<3;i++){
    const v=-.114+i*.057
    g.beginPath();g.moveTo(-.068,v);g.lineTo(0,v+.037);g.lineTo(.068,v);g.stroke()
  }
  g.restore()
}

export function echoPrints(lite){
  const paper=document.createElement('canvas')
  paper.height=paper.width=lite?384:768
  const g=paper.getContext('2d')
  g.scale(paper.width/side,paper.width/side)
  const plate=new T.CanvasTexture(paper)
  plate.flipY=false
  const age={value:-1}
  const tracks=Array.from({length:4},()=>({x:0,z:0,n:0}))
  let previous=-1,since=0,visible=false
  function update(d){
    if(!d?.[3200]){age.value=-1;return}
    const now=d[10],cycle=d[3456]
    if(previous!==cycle){
      g.clearRect(0,0,side,side)
      visible=false
      for(const line of tracks){
        if(previous===cycle-1&&cycle>0&&line.n){
          for(let i=0;i<line.n;i++){
            const {x,z,a}=line[i]
            imprint(g,9+x,2+z,a,i%2?1:-1,i)
          }
          visible=true
        }
        line.n=0
      }
      if(visible)plate.needsUpdate=true
      previous=cycle;since=now
    }
    age.value=visible&&now-since<13?now-since:-1
    if(d[3412]||now-since>20)return
    for(let i=0;i<d[2438];i++){
      const t=tracks[i],j=32+16*i
      if(t.n>=steps)continue
      const x=d[j],z=d[j+1],dx=x-t.x,dz=z-t.z,r=Math.hypot(dx,dz)
      if(d[j+4]<=0||d[2500+i*8]>.04||d[3380+i*8]||r>1.8||
         Math.abs(x)>8.6||z< -1.6||z>15.6){
        t.x=x;t.z=z;continue
      }
      if(r<pace)continue
      t[t.n++]={x,z,a:Math.atan2(dx,-dz)}
      t.x=x;t.z=z
    }
  }
  return {update,age,map:{value:plate},dispose:()=>plate.dispose()}
}

export const impressions=`
  if(depthIndex<.5&&echoAge>=0.){
    vec3 printInk=texture2D(echoMap,(p+vec2(9.,2.))/18.).rgb;
    float outline=printInk.g;
    float run=echoAge*.56-printInk.b;
    float light=exp(-abs(run)*6.);
    float trace=(1.-smoothstep(8.,13.,echoAge))*(1.-dial);
    float sole=trace*printInk.r;
    relief-=.044*sole;
    scuff=mix(scuff,.039,sole);
    body*=1.-.78*sole;
    bounce+=trace*vec3(1.,.539,.149)*(.19+light*1.25)*
      (.62*printInk.r+1.49*outline)*(.96+.79*fine);
  }
`
