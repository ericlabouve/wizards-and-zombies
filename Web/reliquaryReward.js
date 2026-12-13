import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Bound spellbook. All of its leather, gilt, paper and tooling share a draw.
export function makeReliquaryReward(){
  const parts=[]
  function tint(geometry,hex){
    const color=new T.Color(hex), count=geometry.getAttribute('position').count
    const colors=new Float32Array(count*3)
    for(let i=0;i<count;i++)color.toArray(colors,i*3)
    geometry.setAttribute('color',new T.BufferAttribute(colors,3))
    parts.push(geometry)
  }
  function block(x,y,z,w,h,d,color,angle=0){
    tint(new T.BoxGeometry(w,h,d).rotateZ(angle).translate(x,y,z),color)
  }
  const leather=0x087772, gold=0xe4a547, bright=0xffdc84
  block(0,0,0,.367,.484,.071,0xe5cb91)
  block(0,0,-.044,.404,.524,.022,leather)
  block(0,0,.044,.404,.524,.022,leather)
  tint(new T.CylinderGeometry(.049,.049,.525,10).translate(-.19,0,0),0x14564d)
  for(const y of [-.209,-.145,.145,.209]){
    tint(new T.CylinderGeometry(.052,.052,.014,10).translate(-.19,y,0),gold)
  }
  for(const z of [-.019,.004,.022])block(.184,0,z,.003,.478,.003,0xc1a274)
  // Corners clasp both covers so the book still reads when it turns.
  for(const sx of [-1,1])for(const sy of [-1,1]){
    block(sx*.162,sy*.253,.001,.080,.020,.117,gold)
    block(sx*.192,sy*.217,.001,.020,.075,.117,gold)
  }
  block(.196,0,0,.020,.070,.122,0x785832)
  block(.164,0,.062,.072,.054,.011,gold)
  for(const sx of [-1,1])block(sx*.151,0,.057,.005,.410,.005,gold)
  for(const sy of [-1,1])block(0,sy*.205,.057,.305,.005,.005,gold)
  tint(new T.TorusGeometry(.088,.005,4,32).translate(0,0,.059),gold)
  for(let i=0;i<8;i++){
    const angle=i*Math.PI/4
    const lance=new T.ConeGeometry(i%2?.013:.020,i%2?.083:.125,4)
    lance.translate(0,i%2?.057:.071,0).rotateZ(angle).scale(1,1,.28).translate(0,0,.063)
    tint(lance,bright)
  }
  tint(new T.OctahedronGeometry(.035).scale(1,1.26,.60).translate(0,0,.07),0x4af7d1)
  const geometry=mergeGeometries(parts.map(part=>part.index?part.toNonIndexed():part))
  const book=new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,roughness:.54,metalness:.22}))
  book.name='Reliquary spellbook'
  book.visible=false
  return book
}
