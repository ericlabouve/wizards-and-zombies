// Decode only the model or score in use. The rest of the offline bundle can
// stay in its compact representation until the player visits that location.
export function embeddedBytes(base64){
  if(base64 instanceof Uint8Array)return base64
  if(base64.startsWith('data:'))base64=base64.slice(base64.indexOf(',')+1)
  if(Uint8Array.fromBase64)return Uint8Array.fromBase64(base64)
  const text=atob(base64),bytes=new Uint8Array(text.length)
  for(let i=0;i<text.length;i++)bytes[i]=text.charCodeAt(i)
  return bytes
}

// Optional scene resources must not stall the loading screen indefinitely.
export async function fetchAsset(url,type){
  const controller=new AbortController()
  const timeout=setTimeout(()=>controller.abort(),30000)
  try{
    const res=await fetch(url,{mode:'same-origin',priority:'high',signal:controller.signal})
    if(!res.ok||res.headers.get('content-type')!==type)throw Error('Asset unavailable')
    const bytes=new Uint8Array(await res.arrayBuffer())
    if(!bytes.length)throw Error('Empty asset')
    return bytes
  }finally{clearTimeout(timeout)}
}
