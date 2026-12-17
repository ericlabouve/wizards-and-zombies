import * as T from 'three'

// The sharp nose and translucent trailing vanes share one instance so the
// returning spell reads as a direction even when it crosses the camera.
function comet(){
  const shape=[[-.64,.004,.04,.32],[-.37,.057,.22,.62],[-.14,.083,.54,1.0],[-.055,.10,.85,1.32],[.095,.002,.94,1.8]]
  const positions=[],colors=[],indices=[],sides=6
  for(const [j,[y,r,alpha,light]] of shape.entries())for(let i=0;i<sides;i++){
    const a=Math.PI*2*i/sides
    positions.push(Math.cos(a)*r,y,Math.sin(a)*r)
    const sheen=light*(i%2?.68:1)
    colors.push(sheen,sheen*(.93+.07*j/4),sheen,alpha)
    if(j){
      const k=j*sides+i,next=j*sides+(i+1)%sides
      indices.push(k-sides,k,next-sides,next-sides,k,next)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,4))
  g.setIndex(indices);return g
}

export function createMirrorBolts(scene,heroes){
  const maxBolts=68,geometry=comet()
  const material=new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.92,depthWrite:false,blending:T.AdditiveBlending})
  const mesh=new T.InstancedMesh(geometry,material,maxBolts)
  mesh.name='Returning spells';mesh.count=0;mesh.visible=false;mesh.frustumCulled=false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const transform=new T.Object3D(),direction=new T.Vector3(),up=new T.Vector3(0,1,0)
  const pearl=new T.Color(0xe0fcff)
  const tints=heroes.map(hero=>new T.Color(hero.color).lerp(pearl,.16).multiplyScalar(1.35))
  const relic=new T.Color(0xffcd70).multiplyScalar(1.35)
  mesh.setColorAt(0,pearl);mesh.instanceColor.setUsage(T.DynamicDrawUsage)
  const buffers=[mesh.instanceMatrix,mesh.instanceColor]
  scene.add(mesh)
  function update(d){
    // The bridge packs active rows across two free snapshot regions.
    const count=Math.min(maxBolts,d[1879])
    mesh.visible=count>0
    if(!mesh.visible){mesh.count=0;return}
    for(let i=0;i<count;i++){
      const o=i<8?1880+i*9:2560+(i-8)*9
      const dx=d[o+3]-d[o+1],dz=d[o+4]-d[o+2],length2=dx*dx+dz*dz
      const p=length2>.000001?T.MathUtils.clamp(((d[o+5]-d[o+1])*dx+(d[o+6]-d[o+2])*dz)/length2,0,1):1
      const height=d[1875]===2?2.85:1.48,dy=1.18-height
      const y=height+dy*p+.6*Math.sin(p*Math.PI)
      direction.set(dx,dy+.6*Math.PI*Math.cos(p*Math.PI),dz).normalize()
      transform.quaternion.setFromUnitVectors(up,direction)
      transform.position.set(d[o+5],y,d[o+6]);transform.updateMatrix()
      mesh.setMatrixAt(i,transform.matrix)
      mesh.setColorAt(i,d[o+8]>=7?relic:tints[d[38+16*d[o+7]]])
    }
    mesh.count=count
    for(const buffer of buffers){
      buffer.clearUpdateRanges()
      buffer.addUpdateRange(0,count*buffer.itemSize)
      buffer.needsUpdate=true
    }
  }
  function dispose(){mesh.removeFromParent();mesh.dispose();geometry.dispose();material.dispose()}
  return {update,dispose}
}
