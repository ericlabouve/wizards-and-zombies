import * as T from 'three'

const count=112, pop=1.02, duration=2.75
const clamp=t=>Math.min(1,Math.max(0,t))
const colors=['#ff7098','#ffa653','#fff6a2','#71ffad','#62edff','#9193ff','#ed91ff']
const plate=new Path2D('M-95 0L-80 -16H80L95 0L80 16H-80Z')

// All three-dimensional effects belong to the scene and share its disposal path.
// Draw text in the HUD so it stays legible from the shared overhead camera.
export function levelCelebration(scene,ground){
  const views=new Map(),point=new T.Vector3(),gem=new T.Object3D()
  const g=document.getElementById('hud').getContext('2d')
  const shape=new T.OctahedronGeometry(1)
  function start(seat,to){
    let v=views.get(seat)
    if(!v){
      const sparks=new T.InstancedMesh(shape,new T.MeshBasicMaterial({
        transparent:true,depthWrite:false,toneMapped:false,fog:false
      }),count)
      sparks.name='Level up • prism spiral'
      sparks.instanceMatrix.setUsage(T.DynamicDrawUsage)
      sparks.frustumCulled=false
      sparks.userData.levelOnSlope=true
      for(let i=0;i<count;i++)sparks.setColorAt(i,new T.Color(colors[Math.floor(i/4)%colors.length]))
      scene.add(sparks)
      views.set(seat,v={sparks,time:duration})
    }
    // Multiple consecutive LevelUp events can arrive in a single dragon reward.
    if(v.time>.12||v.to!==to-1)v.from=to-1
    v.time=0
    v.to=to
  }
  function update(actors,dt,movie,eyes,split){
    for(const [seat,v] of views){
      const mesh=v.sparks
      mesh.visible=false
      if(movie||v.time>=duration||!actors[seat])continue
      const t=v.time+=dt,burst=Math.max(0,t-pop)
      mesh.position.copy(actors[seat].root.position)
      mesh.position.y+=ground(mesh.position.x,mesh.position.z)
      if(burst>=1)continue
      // Split cameras use layers 6 and 7. Show the spiral only to the other seat.
      mesh.visible=split||!eyes||seat!==0
      mesh.layers.set(split?(seat===0?7:6):0)
      mesh.material.opacity=clamp(t*9)*clamp((1-burst)*1.6)
      const rise=clamp(t/pop)
      for(let i=0;i<count;i++){
        const u=Math.floor(i/2)/(count/2),seed=(i*37%101)/101
        const angle=(i%2)*Math.PI+rise*9-u*5.8+burst*(seed-.5)
        const r=(.84+.18*u)*(1-rise**6)+burst*(3.8-1.6*burst)*(.3+seed)
        const y=.1+2.35*rise-u*.98*Math.sin(Math.PI*rise)+burst*(4.6*(i*13%31)/31-1.5-3*burst)
        gem.position.set(Math.cos(angle)*r,Math.max(.04,y),Math.sin(angle)*r)
        gem.rotation.set(.35,-angle,burst*(i%7))
        const s=(.044+.028*seed)*(1-.65*u)*(1-burst)
        gem.scale.set(s,s*(1+burst*3),s*(1+2*r*(1-clamp(burst*6))))
        gem.updateMatrix()
        mesh.setMatrixAt(i,gem.matrix)
      }
      mesh.instanceMatrix.needsUpdate=true
    }
  }
  function banners(camera,eyes,split){
    const w=innerWidth,h=innerHeight,pane=split?w/2:w
    const k=Math.min(1.4,Math.max(.72,h/820),pane/220)
    const placed=[]
    for(const [seat,v] of views){
      const t=v.time
      if(t>=duration||eyes&&seat>=(split?2:1))continue
      let x=(seat+.5)*pane,y=h*.29
      if(!eyes){
        point.copy(v.sparks.position)
        point.y+=2.42
        point.project(camera)
        if(Math.abs(point.z)>1||Math.abs(point.x)>1||Math.abs(point.y)>1)continue
        x=Math.max(98*k,Math.min(w-98*k,(1+point.x)*w/2))
        y=Math.max(26*k,(1-point.y)*h/2-24*k)
        for(const [px,py] of placed)if(Math.abs(px-x)<194*k&&Math.abs(py-y)<36*k)y=py+37*k
        placed.push([x,y])
      }
      g.save()
      g.translate(x,y-8*t*k)
      g.scale(k,k)
      g.globalAlpha=clamp(t*8)*clamp((duration-t)*2.5)
      // In first person the wizard is below the camera. Echo the burst at the banner.
      if(eyes&&t<pop+.8){
        const b=Math.max(0,t-pop)
        for(let i=0;i<42;i++){
          const a=i*2.4+Math.min(t,pop)*5,r=1+b*(1+i%4)
          g.fillStyle=colors[i%colors.length]
          const s=3*(1-b)
          g.fillRect(Math.cos(a)*Math.min(99*r,pane/(2*k)-5),Math.sin(a)*23*r+46*b*b,s,s)
        }
      }
      g.fillStyle='#071021ed'
      g.fill(plate)
      g.strokeStyle='#f4cf87'
      g.lineWidth=1.5
      g.stroke(plate)
      g.font='bold 16px Georgia, serif'
      g.textBaseline='middle'
      g.textAlign='center'
      g.fillStyle='#fff1d1'
      g.fillText('Level '+v.from,-43,1)
      g.fillStyle='#ffd788'
      g.fillText('→',0,0)
      g.fillStyle='#89fbff'
      g.fillText('Level '+v.to,43,1)
      g.restore()
    }
  }
  return {start,update,banners}
}
