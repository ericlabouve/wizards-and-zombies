// One asynchronous timer samples just the world and film passes. The renderer
// keeps its conservative size when the browser does not expose GPU timing.
export function createGpuBudget(renderer){
  const gl=renderer.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
  if(!ext)return null
  const query=gl.createQuery()
  if(!query)return null
  let tick=0,pending=false,measuring=false,peak=0,count=0,lastSample=0
  function reset(){
    tick=0;peak=count=lastSample=0
    // The query may still be in flight from the previous scene. Discard its
    // result instead of blocking on it or mistaking menu time for world load.
    ignorePending=pending
  }
  let ignorePending=false
  function begin(){
    if(++tick%10!==0||gl.isContextLost())return
    if(pending){
      if(!gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE))return
      const disjoint=gl.getParameter(ext.GPU_DISJOINT_EXT)
      if(disjoint){peak=count=lastSample=0}
      else if(!ignorePending){
        const ms=gl.getQueryParameter(query,gl.QUERY_RESULT)*1e-6
        if(ms>0&&Number.isFinite(ms)){
          lastSample=ms;peak=Math.max(ms,peak*.96);count++
        }
      }
      pending=false;ignorePending=false
    }
    gl.beginQuery(ext.TIME_ELAPSED_EXT,query);measuring=true
  }
  function end(){
    if(!measuring)return
    gl.endQuery(ext.TIME_ELAPSED_EXT);pending=true;measuring=false
  }
  return {begin,end,reset,get pressure(){return count>=6?peak:0},get sample(){return lastSample}}
}
