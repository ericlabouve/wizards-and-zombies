import { fork } from 'node:child_process'

// Pass generator source and optional canonical, inert rig data to the disposable worker. The caller validates the returned
// data against the game's schema before it can be cached or shared.
export async function compileSpell(source,{signal,draft=null}={}){
  signal?.throwIfAborted()
  if(typeof source!=='string'||!source.trim()||source.includes('\0'))throw Error('Expected a JavaScript function body with an explicit return')
  if(Buffer.byteLength(source)>32768)throw Error('Spell source exceeds 32 KiB')
  const seed=JSON.stringify(draft)
  if(Buffer.byteLength(seed)>49152)throw Error("Spell draft exceeds 48 KiB")
  const json=await new Promise((resolve,reject)=>{
    // Use a separate process. Node 22 can hang in WASM teardown in worker
    // threads and block subsequent builds in the same process.
    const worker=fork(new URL('./spellWorker.mjs',import.meta.url),[],{
      env:{},execArgv:['--max-old-space-size=32','--max-semi-space-size=4'],
      stdio:['ignore','ignore','ignore','ipc']
    })
    // Also covers startup, compilation and guest built-ins which may not
    // reach an interpreter interrupt check while running.
    const timeout=setTimeout(()=>stop(Error('Spell compiler timed out')),2000)
    const abort=()=>stop(signal.reason)
    function stop(error){
      clearTimeout(timeout)
      signal?.removeEventListener('abort',abort)
      worker.kill('SIGKILL')
      reject(error)
    }
    let response
    worker.once('message',result=>{response=result})
    worker.on('error',()=>stop(Error('Spell compiler unavailable')))
    worker.once('exit',code=>{
      clearTimeout(timeout)
      signal?.removeEventListener('abort',abort)
      if(code!==0||!response)reject(Error('Spell compiler failed or exceeded resource limits'))
      else if(response.error)reject(Error(response.error))
      else resolve(response.json)
    })
    signal?.addEventListener('abort',abort,{once:true})
    worker.send({source,seed})
  })
  return JSON.parse(json)
}
