// Legacy wire IDs for replay. Only the numeric ID is sent to peers.
export const forms=['wolf','fire lizard','meteor']
export const elements=['frost','flame','storm','dusk']
export const aspects=['swift','titan','radiant']
export const channel=37
export function recipe({form,element,aspect}={}){
  const f=forms.indexOf(form),e=elements.indexOf(element),a=aspects.indexOf(aspect)
  return f<0||e<0||a<0?0:1+f+3*e+12*a
}
export function describe(code){
  if(!Number.isInteger(code)||code<1||code>=channel)return
  const n=code-1
  return {form:forms[n%3],element:elements[Math.floor(n/3)%4],aspect:aspects[Math.floor(n/12)]}
}
