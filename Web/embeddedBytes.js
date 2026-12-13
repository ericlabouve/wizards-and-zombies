// Decode only the model or score in use. The rest of the offline bundle can
// stay in its compact representation until the player visits that location.
export function embeddedBytes(base64){
  if(base64 instanceof Uint8Array)return base64
  if(Uint8Array.fromBase64)return Uint8Array.fromBase64(base64)
  const text=atob(base64),bytes=new Uint8Array(text.length)
  for(let i=0;i<text.length;i++)bytes[i]=text.charCodeAt(i)
  return bytes
}
