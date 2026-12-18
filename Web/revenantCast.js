// Tools/Blender/court.py exports indexed pieces in joint space. Decode at
// construction only. All instances go into the same skin and shadow draw.
import {BufferGeometry,Float32BufferAttribute} from 'three'
import models from './Art/Court.json' with {type:'json'}

const decoded = new Map()

function geometry(encoded){
  const binary=atob(encoded)
  const bytes=Uint8Array.from(binary,c=>c.charCodeAt(0))
  const input=new DataView(bytes.buffer),n=input.getUint16(0,true)*3
  const position=new Float32Array(n),index=[]
  for(let i=0;i<n;i++)position[i]=input.getInt16(2+i*2,true)/8192
  let id=0
  for(let i=n*2+2;i<bytes.length;){
    let code=0,offset=0,chunk
    do{
      chunk=bytes[i++]
      code|=(chunk&127)<<offset
      offset+=7
    }while(chunk&128)
    id+=(code>>>1)^-(code&1)
    index.push(id)
  }
  const mesh=new BufferGeometry()
  mesh.setAttribute('position',new Float32BufferAttribute(position,3))
  mesh.setIndex(index)
  mesh.computeVertexNormals()
  return mesh
}

export function casting(name,low){
  const keyName=low?name+'-lite':name
  if(!decoded.has(keyName)){
    const entries=[]
    for(const [key,data] of Object.entries(models[name])){
      const full=key.startsWith('+'),lite=key.startsWith('-')
      if(low?full:lite)continue
      entries.push({key:full||lite?key.slice(1):key,mesh:geometry(data)})
    }
    decoded.set(keyName,entries)
  }
  return decoded.get(keyName)
}
