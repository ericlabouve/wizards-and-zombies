// OIDC allows a single audience as a string or a one-element array.
// Check any explicit authorized party and require it for multiple audiences.
export function matchesClient({aud,azp},client){
  const audiences=Array.isArray(aud)?aud:[aud]
  return typeof client==='string'&&client.length>0&&
    audiences.every(id=>typeof id==='string'&&id.length>0)&&audiences.includes(client)&&
    (azp===client||(azp===undefined&&audiences.length===1))
}
