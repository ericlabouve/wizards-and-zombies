// The wing, shoulder, hock and tail pivots remain separate. Both colourways
// share positions, topology, and articulation in the native renderer.
import {build} from 'esbuild'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const result=await build({stdin:{contents:"export {skyUnicorn} from './Web/skyUnicorn.js'",resolveDir:process.cwd()},
  target:'node20',platform:'node',format:'cjs',bundle:true,write:false,loader:{'.jpg':'empty','.webp':'empty','.bin':'empty','.png':'empty'}})
const module={exports:{}}
new Function('module',result.outputFiles[0].text)(module)
const read=dark=>{
  const nodes=[]
  module.exports.skyUnicorn(dark).root.traverse(o=>{
    if(o.isMesh&&o.geometry.getAttribute('color').itemSize===3)nodes.push(o)
  })
  return nodes
}
const white=read(false),dark=read(true),chunks=[]
assert.equal(white.length,12)
for(const [i,node] of white.entries()){
  const {position,normal,color}=node.geometry.attributes
  const other=dark[i].geometry.attributes
  assert.deepEqual(position.array,other.position.array)
  const indices=node.geometry.index.array
  assert(indices instanceof Uint16Array)
  const buf=Buffer.alloc(24+position.count*16+indices.byteLength)
  buf.writeUInt32LE(position.count,0);buf.writeUInt32LE(indices.length,4)
  buf.writeInt32LE(white.indexOf(node.parent),8)
  node.position.toArray().forEach((n,k)=>buf.writeFloatLE(n,12+k*4))
  for(let j=0;j<position.count;j++){
    const at=24+j*16
    for(let k=0;k<3;k++){
      const l=3*j+k
      buf.writeInt16LE(Math.round(position.array[l]*4096),at+2*k)
      buf.writeInt8(Math.round(normal.array[l]*127),at+6+k)
      buf[at+9+k]=Math.round(255*Math.min(1,color.array[l]))
      buf[at+12+k]=Math.round(255*Math.min(1,other.color.array[l]))
    }
  }
  buf.set(new Uint8Array(indices.buffer,indices.byteOffset,indices.byteLength),24+position.count*16)
  chunks.push(buf)
}
writeFileSync('Content/Data/unicorns.bin',Buffer.concat(chunks))
console.log(white.map(n=>[white.indexOf(n.parent),n.position.toArray(),n.geometry.attributes.position.count]))
