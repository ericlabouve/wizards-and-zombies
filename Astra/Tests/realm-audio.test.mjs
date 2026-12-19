// Run after node Astra/Art/realms-audio.mjs. No Unreal install required.
import {readFileSync,mkdtempSync,rmSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {unpackStems} from '../../Web/scoreCodec.mjs'

function bank(name,magic){
  const bytes=readFileSync(new URL('../Content/AstraData/'+name+'.pcm',import.meta.url))
  const clips=new Map()
  assert.equal(bytes.toString('ascii',0,4),magic)
  assert.equal(bytes.readUInt32LE(4),24000)
  let p=12
  while(p<bytes.length){
    const key=bytes.toString('ascii',p,p+32).split('\0')[0]
    assert(key&&!clips.has(key),key)
    const length=bytes.readUInt32LE(p+32)
    const count=length&0x7fffffff,packed=!!(length>>>31)
    const size=count*(packed?1:2)
    p+=36
    assert(count>0&&p+size<=bytes.length,key)
    clips.set(key,{count,packed,bytes:bytes.subarray(p,p+size)})
    p+=Math.ceil(size/4)*4
  }
  assert.equal(p,bytes.length)
  assert.equal(clips.size,bytes.readUInt32LE(8))
  return clips
}
const original=bank('Tide','AUD1'),extra=bank('Realms','AUD2')
for(const key of extra.keys())assert(!original.has(key),key)
const ns=[...extra.keys()]
assert.equal(ns.length,112)
for(const key of ['xbough','xtread','xbranch','xblossom']){
  const clip=extra.get(key)
  assert(clip&&!clip.packed&&clip.count>12000,key)
  const samples=new Int16Array(clip.bytes.buffer,clip.bytes.byteOffset,clip.count)
  const power=samples.reduce((acc,v)=>acc+v*v,0)/samples.length
  assert(power>330**2&&power<6500**2,key)
  assert(Math.abs(samples[0])<10&&Math.abs(samples.at(-1))<300,key)
}
assert.equal(ns.filter(k=>k.startsWith('v0')).length,56)

// Time windows in Adventure.inl, Stormflight, and LastDrawSimulation.inl.
// Zero denotes a caption that advances on player input.
const windows={
  ar:[0,0,0,0,1.75,2.4,2.6,2.65,2.6,2.15],
  af:[4.42,4.42,3.15,2.4,4.6,4.6,3.3,4.5],
  ad:[5.2,6.3,5.9,5.2,4.5,4.5,5.1,5.6,4.8,6.4,0,0,0,3.4]
}
let margin=Infinity
for(const [act,cues] of Object.entries(windows))for(const [index,seconds] of cues.entries()){
  const hero=act==='ar'?[1,4].includes(index):act==='af'&&index<6
  for(const suffix of hero?['w0','w1','w2','w3']:['']){
    const key='v0'+act+(index+1)+suffix,clip=extra.get(key)
    assert(clip&&!clip.packed&&clip.count>12000,key)
    if(seconds){
      const spare=seconds-clip.count/24000
      assert(spare>.08,key+' overran caption')
      margin=Math.min(margin,spare)
    }
  }
}

// Verify actual Unreal decode at every sample, including the loop boundary.
const dir=mkdtempSync(join(tmpdir(),'nightward-scores-')),exe=join(dir,'decode')
let frames=0,themes=0,worstSeam=0
try{
  execFileSync(process.env.CXX||'c++',['-std=c++20','-O2','-x','c++','-I',
    fileURLToPath(new URL('../Source/Astral/',import.meta.url)),'-','-o',exe],{input:`
    #include "RealmCodec.inl"
    #include <cstdio>
    int main(){
      unsigned char in[4096]; short out[8192]; FRealmCodec lo,hi;
      while(int n=fread(in,1,sizeof(in),stdin)){
        for(int i=0;i<n;i++){out[i*2]=lo.Read(in[i]&15);out[i*2+1]=hi.Read(in[i]>>4);}
        fwrite(out,1,n*4,stdout);
      }
    }`})
  for(const [name,{packed,count,bytes}] of extra){
    if(!packed)continue
    const a=new Float32Array(count),b=new Float32Array(count)
    unpackStems(bytes,a,b)
    const raw=execFileSync(exe,{input:bytes,maxBuffer:count*4+1024})
    assert.equal(raw.length,count*4)
    const seam=Math.max(Math.abs(a.at(-1)-a[0]),Math.abs(b.at(-1)-b[0]))
    assert(seam<.001,name+' discontinuous loop')
    worstSeam=Math.max(worstSeam,seam)
    for(let i=0;i<count;i++)if(raw.readInt16LE(i*4)!==32768*a[i]||raw.readInt16LE(i*4+2)!==32768*b[i]){
      assert.fail(name+' decoder mismatch at '+i)
    }
    frames+=count;themes++
  }
}finally{
  rmSync(dir,{recursive:true,force:true})
}
assert.equal(themes,29)
console.log({clips:original.size+extra.size,themes,frames,worstSeam,minVoiceMargin:margin})
