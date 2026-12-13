// IMA adaptive differential PCM. Each byte advances the two independent stems.
const steps=[7,8,9,10,11,12,13,14,16,17,19,21,23,25,28,31,34,37,41,45,50,55,60,66,73,80,88,97,107,118,130,143,157,173,190,209,230,253,279,307,337,371,408,449,494,544,598,658,724,796,876,963,1060,1166,1282,1411,1552,1707,1878,2066,2272,2499,2749,3024,3327,3660,4026,4428,4871,5358,5894,6484,7132,7845,8630,9493,10442,11487,12635,13899,15289,16818,18500,20350,22385,24623,27086,29794,32767]
const change=[-1,-1,-1,-1,2,4,6,8]
// Only 89 step sizes and 16 possible codes occur. Precompute their
// deltas once so a cold score decode needn't repeat the bit arithmetic for
// every sample in both stems. The next row offset already includes its stride.
const deltas=new Int32Array(steps.length*16)
const nextRow=new Uint16Array(deltas.length)
for(let i=0;i<steps.length;i++){
  const step=steps[i]
  for(let code=0;code<16;code++){
    const level=code&7,at=i*16+code
    const delta=(step>>3)+(level&4?step:0)+(level&2?step>>1:0)+(level&1?step>>2:0)
    deltas[at]=code&8?-delta:delta
    nextRow[at]=Math.max(0,Math.min(88,i+change[level]))*16
  }
}
const clampPCM=value=>Math.max(-32768,Math.min(32767,value))
export function packScore(pcm){
  const out=new Uint8Array(pcm.length/4),states=[{row:0,level:0},{row:0,level:0}]
  for(let i=0;i<out.length;i++)for(let ch=0;ch<2;ch++){
    const s=states[ch],delta=pcm.readInt16LE(i*4+ch*2)-s.level
    const code=(delta<0?8:0)|Math.min(7,Math.floor(Math.abs(delta)*4/steps[s.row>>4]))
    out[i]|=code<<(ch*4)
    const index=s.row+code
    s.level=clampPCM(s.level+deltas[index]);s.row=nextRow[index]
  }
  return out
}
export function unpackStems(bytes,bed,drums){
  let bedRow=0,drumRow=0,bedLevel=0,drumLevel=0
  for(let i=0;i<bytes.length;i++){
    const frame=bytes[i]
    const melody=bedRow+(frame&15),beat=drumRow+(frame>>4)
    bedLevel=clampPCM(bedLevel+deltas[melody]);bedRow=nextRow[melody]
    drumLevel=clampPCM(drumLevel+deltas[beat]);drumRow=nextRow[beat]
    bed[i]=bedLevel/32768;drums[i]=drumLevel/32768
  }
}
