import {shorelineRelics} from './noon.js'
import {makeFloor} from './tidalFloor.js'
import * as T from 'three'
import {nacreShores} from './nacreShores.js'

// Periodic fBm. Reuse a single small tile for marble veins, tarnish and
// the slopes of crossing ripples. No simulation or render target per eye.
function grain(rand) {
  const n=256, h=new Float32Array(n*n)
  for(let f=4;f<=n;f*=2){
    const lattice=Float32Array.from({length:f*f},()=>rand()-.5)
    const weight=Math.pow(4/f,.72)
    for(let y=0;y<n;y++){
      const v=y*f/n,j=v|0,t=(v-j)**2*(3-2*(v-j)),k=(j+1)%f
      for(let x=0;x<n;x++){
        const u=x*f/n,i=u|0,s=(u-i)**2*(3-2*(u-i)),l=(i+1)%f
        h[x+y*n]+=weight*((1-t)*((1-s)*lattice[i+j*f]+s*lattice[l+j*f])+t*((1-s)*lattice[i+k*f]+s*lattice[l+k*f]))
      }
    }
  }
  const pixels=new Uint8ClampedArray(n*n*4)
  for(let i=0;i<n*n;i++){
    const j=i*4
    pixels[j]=128+680*(h[(i&~255)+((i+1)&255)]-h[i])
    pixels[j+1]=128+680*(h[(i+n)%(n*n)]-h[i])
    pixels[j+2]=128+188*h[i]
    pixels[j+3]=255
  }
  const map=new T.DataTexture(new Uint8Array(pixels.buffer),n,n)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.needsUpdate=true
  return map
}

export function orreryPalace(scene,layout,lite,water){
  let seed=13759
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const clock={value:0}
  const texture=grain(rand)
  const floor=makeFloor(scene,layout,lite,texture,clock,rand,water)
  const relics=shorelineRelics(scene,lite)
  const shores=nacreShores(scene,layout,lite,texture,clock)
  return function update(timeSeconds,mask,snapshot){
    clock.value=timeSeconds
    floor(snapshot)
    shores(snapshot)
    relics(timeSeconds,snapshot)
  }
}
