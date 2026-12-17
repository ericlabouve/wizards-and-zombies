import * as T from 'three'
import {lane,laneScale,tunnelOffset,tunnelRadius} from './embersTrial.js'

const {PI,cos,sin,sqrt}=Math, tau=PI*2
const ease=T.MathUtils.smoothstep
export const enemyColors=[0xcd89ff,0xffbb4b,0x4dffdc]
const pigments=list=>list.map(hex=>new T.Color(hex))
const enemies=pigments(enemyColors),spells=pigments([0xff922e,0x40fdda,0xca4aff])
const [soot,ash,silver]=pigments([0x41414a,0x96989e,0xe0e2e4])
const [white,red,night,mist,ice]=pigments([0xfff7dd,0xff2944,0x170332,0xe4cffa,0x79eaff])

// One dynamic draw for both instruments' smoke, the tunnel, spell trails
// and the fission sequence. Soft additive highlights sit over a denser core.
export function emberSmoke(scene,colors){
  const players=pigments(colors).map(c=>c.offsetHSL(0,.04,-.13)),g=new T.BufferGeometry(),size=new T.Vector2()
  const capacity=8192
  function attribute(name,n){
    const a=new T.BufferAttribute(new Float32Array(capacity*n),n).setUsage(T.DynamicDrawUsage)
    g.setAttribute(name,a);return a
  }
  const xyz=attribute('position',3),tint=attribute('tint',4),form=attribute('form',2)
  const mat=new T.ShaderMaterial({
    depthWrite:false,transparent:true,premultipliedAlpha:true,
    uniforms:{height:{value:1},clock:{value:0}},
    vertexShader:`
      attribute vec4 tint;
      attribute vec2 form;
      uniform float height;
      uniform float clock;
      varying vec4 color;
      varying float density;
      varying vec2 flow;
      void main() {
        vec4 p=modelViewMatrix*vec4(position,1.);
        color=tint;
        density=form.y;
        flow=vec2(clock*3.+position.x*5.,position.y*6.-clock*5.);
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp(height*form.x*projectionMatrix[1][1]/max(.01,-p.z),1.,240.);
      }`,
    fragmentShader:`
      varying vec4 color;
      varying float density;
      varying vec2 flow;
      void main(){
        vec2 p=gl_PointCoord*2.-1.;
        float d=dot(p,p);
        if(d>=1.)discard;
        float haze=1.-d;
        float a=haze*haze;
        if(density>0.){
          vec2 w=sin(flow+p.yx*5.3+1.3*cos(p*6.1-flow));
          a*=.77+.2*w.x+.17*w.y;
        }else{
          a*=.28+.72*exp(-d*24.);
        }
        gl_FragColor=vec4(color.rgb,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor*=a*color.a;
        gl_FragColor.a*=density;
      }`
  })
  const points=new T.Points(g,mat)
  points.name='Woven vapour'
  points.frustumCulled=false;points.renderOrder=7
  points.onBeforeRender=r=>{mat.uniforms.height.value=.5*r.getDrawingBufferSize(size).y}
  scene.add(points)
  let n=0,t=0
  function puff(x,y,z,c,r,a,d=.84){
    if(n>=capacity||a<=0||r<=0)return
    xyz.setXYZ(n,x,y,z);tint.setXYZW(n,c.r,c.g,c.b,a);form.setXY(n++,r,d)
  }
  function begin(time){n=0;t=time;mat.uniforms.clock.value=time}
  function end(){
    points.visible=n>0;g.setDrawRange(0,n)
    if(!n)return
    for(const a of [xyz,tint,form]){
      a.clearUpdateRanges();a.addUpdateRange(0,n*a.itemSize);a.needsUpdate=true
    }
  }

  function channel(actor,seat,q,pulse,enemy=false){
    const color=(enemy?enemies:players)[seat],{bowl,lip,root}=actor
    if(q>0){
      const r=.07+.37*q
      puff(bowl.x,bowl.y+.09,bowl.z,color,r*2.4,.48,0)
      for(let i=0;i<46;i++){
        const f=i/46,a=3*tau*f-6*t+seat
        const radius=r*(.45+f*.58)
        puff(bowl.x+cos(a)*radius,bowl.y+.07+r*(f-.54)*1.45,bowl.z+sin(a)*radius,
          i%7?ash:silver,r*(1.14-.48*f),.5*(1-f),.96)
      }
    }
    if(pulse>0){
      const yaw=root.rotation.y,dx=sin(yaw),dz=cos(yaw)
      for(let i=0;i<48;i++){
        const f=i/48,a=t*8+f*2*tau,r=(1-pulse)*(.21+.033*sin(a*3))
        const d=(1-pulse)*(.82+.17*sin(3*a))+.09
        puff(lip.x+dx*d+cos(a)*dz*r,lip.y+sin(a)*r+d*d*.34,lip.z+dz*d-cos(a)*dx*r,
          i%4?silver:ash,.065+.28*(1-pulse),.25*pulse*(1-pulse*.8))
      }
    }
  }
  function tunnel(game,lip){
    const {age,players:party,tunnelDir}=game,scale=laneScale(party.length)
    const width=tunnelRadius*scale
    for(const [i,p] of party.entries()){
      const seat=lane(party.length,i),center=seat+game.tunnelX
      const c=p.inside?players[i]:red
      // Each section reaches the player at exactly the time used for scoring.
      // Fade the roof into wisps so the whole route remains readable overhead.
      for(let j=0;j<=76;j++){
        const u=j/76,z=lip.z+(p.z-lip.z)*u,born=ease(u,0,.24)
        const path=seat+scale*tunnelOffset(age+(p.z-z)/5,tunnelDir)
        const x=lip.x+(path-lip.x)*born,r=.045+(width-.045)*born
        const height=lip.y+(1.13-lip.y)*born
        for(let k=0;k<19;k++){
          const a=tau*k/19+.5*sin(u*6-t*3)+.1*j
          const f=sin(a),edge=cos(a),roll=sin(j*.62-t*7+3*a)
          const density=(.09+.34*edge*edge)*(1-.8*Math.max(0,f))
          const tone=roll<-.36?ash:silver
          puff(x+edge*r*(1+.075*roll),height+f*born*(1.02+.09*roll),z,
            tone,(.15+.51*born+.115*roll)*sqrt(scale),density,1)
        }
        for(const side of [-1,1]){
          puff(x+side*r,height+.12*cos(8*u+t),z,players[i],.145,.42,0)
          if(j%3===0)puff(x+side*r,height+.18*sin(36*u-t*9),z,silver,.32,.62,1)
        }
      }
      // The two bright ends mark the exact safe span at the wizard's feet.
      for(let j=-28;j<=28;j++){
        const x=center+width*j/28
        puff(x,.09,p.z,c,.22,.52,0)
        if(Math.abs(j)===28)puff(x,.1,p.z,c,.65,.96,0)
      }
      for(let j=0;j<80;j++){
        const a=tau*j/80
        puff(center+width*cos(a),1.13+1.07*sin(a),p.z,c,.13,.52,0)
      }
    }
  }

  function reticle(p,i){
    const dx=sin(p.aim),dz=-cos(p.aim),c=players[i]
    const x=p.x+dx*2.05,z=p.z+dz*2.05
    for(let j=0;j<36;j++){
      const a=tau*j/36
      puff(x+.24*cos(a),1.15,z+.24*sin(a),c,.13,.92,0)
    }
    puff(x,1.15,z,white,.26,1,0)
  }

  function shots(bolts){
    for(const b of bolts){
      const {x,z,charge:q,spell,owner}=b
      const c=owner<0?red:spells[spell]??players[owner]
      const r=(.23+.32*q)*(spell===2?1.68:spell===1?.73:1)
      const velocity=Math.hypot(b.vx,b.vz)||1,dx=b.vx/velocity,dz=b.vz/velocity
      const length=Math.min(velocity*(2.3-b.life),1.78+1.53*q)
      const y=1.2+.07*sin(t*11+x+z)
      const count=spell===1?49:104
      for(let j=0;j<count;j++){
        const f=j/count,a=j*2.4+f*9-4*t
        const side=r*cos(a)*(.7+.46*f+.33*sin(f*17))
        const depth=length*f,swirl=sin(j*.93+4*t)
        const shade=j%4===0?soot:j%3===0?silver:ash
        puff(x-depth*dx+side*dz,y+r*sin(a)+.47*f*f,z-depth*dz-side*dx,
          shade,r*(1.8+.83*f+.64*swirl),.54*(1-f*f),1)
      }
      // Only the leading embers carry the caster's color.
      for(let j=0;j<12;j++){
        const a=j*tau/12+t*5,d=r*cos(a)
        puff(x+d*dz+.25*dx,y+r*sin(a),z-d*dx+.25*dz,c,r*.59,.73,0)
      }
    }
  }

  function sigil(enemy,i,strength=1){
    const {x,z}=enemy,c=enemies[i]
    // Echoes carry a sun and crescent. Aster retains the stellar diadem.
    const y=1.83,s=.74*strength
    for(let j=0;j<110;j++){
      const f=j/110,a=tau*f+t*.55
      const r=s*(i===1?1+.19*Math.pow(.5+.5*cos(14*a-4*t),4):i===0?1+.22*cos(a*5-t*2):1)
      const b=i===2?f*PI*1.46-.23*PI:a
      puff(x+cos(b)*r,y+sin(b)*r*.78,z-.47-sin(b)*r*.63,c,.21,.48*strength,0)
      if(i===2)puff(x+cos(b)*r*.73,y+.27+sin(b)*r*.57,z-.67-sin(b)*r*.46,c,.186,.24*strength,0)
      puff(x+cos(a)*.72,.08,z+sin(a)*.72,c,.16,.44*strength,0)
    }
    puff(x,y,z-.41,c,3.39,.57*strength,0)
  }
  function atom(age,z){
    const ramp=ease(age,0,.52),compression=ease(age,1.48,1.79)
    const r=ramp*(1-.71*compression)
    const spread=ease(age,1.77,2.68),x=-.78*(1-spread),y=1.56+.06*ramp,sz=z+.74
    if(age<=1.8){
      for(let k=0;k<3;k++){
        const c=enemies[k],phase=k*tau/3+age*.62
        const spin=age*(3.4+age*2.5)+k*2
        for(let j=0;j<175;j++){
          const f=j/175,a=f*tau+spin
          const u=cos(a)*r*.93,v=sin(a)*r*.37
          const px=x+u*cos(phase)-v*sin(phase),py=u*sin(phase)+v*cos(phase)
          const pz=sz+r*.45*sin(a)
          puff(px,y+py,pz,c,(.055+.068*f*f)*(.52+.48*r),(.32+.47*f*f)*ramp,0)
          if(j>161)puff(px,y+py,pz,white,.064,.52*ramp,0)
          if(j===0)puff(px,y+py,pz,c,.58,1.3*ramp,0)
        }
      }
      for(let i=0;i<49;i++){
        const a=2.4*i+5*t,b=i/24-1
        const radius=.164*sqrt(1-b*b)*r
        puff(x+cos(a)*radius,y+b*.18*r,sz+sin(a)*radius,i%2?ice:spells[0],.105,.8*ramp,.71)
      }
      puff(x,y,sz,white,ramp*(.53+.29*compression),.88,0)
    }
    if(age>=1.77){
      const glare=1-ease(age,1.79,2.03)
      puff(x,y,sz,ice,1.24*glare,glare*.81,0)
      for(let i=0;i<360;i++){
        const a=2.4*i,f=i/179.5-1,d=(.13+.91*spread)*(1+2*(1+sin(i*3.2)))
        const radius=sqrt(1-f*f)*d
        puff(x+cos(a)*radius,y+f*d,sz+.71*sin(a)*radius,enemies[i%3],.087+.025*glare,.66*(1-spread),0)
      }
      for(let k=0;k<3;k++){
        const target=k===0?0:k===1?-4:4,c=enemies[k]
        const power=ease(age,1.79,2.09)*(1-ease(age,2.34,3.05))
        for(let j=0;j<112;j++){
          const u=j/112,a=u*13-t*10,s=spread*(1-.7*u)
          puff(x+target*s+.35*sin(a),y+.47*cos(a)-.51*s,z+.3*sin(a*2),
            c,.46,.23*power*(1-u),.78)
        }
        puff(x+target*spread,y-.33,z,c,2.72,.82*power,0)
      }
    }
    return ramp*(1.23+4.2*(1-ease(Math.abs(age-1.8),0,.29)))
  }
  function dispose(){points.removeFromParent();g.dispose();mat.dispose()}
  return {begin,end,channel,shots,sigil,tunnel,reticle,atom,dispose}
}
