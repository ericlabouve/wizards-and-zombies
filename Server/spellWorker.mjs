import { newQuickJSWASMModuleFromVariant } from 'quickjs-emscripten-core'
import release from '@jitl/quickjs-wasmfile-release-sync'

// This entire wrapper (including Function) runs inside QuickJS WebAssembly.
// Capture the serializer before the generated function can change its globals.
// Passing a string argument keeps the source out of the wrapper's own scope.
const wrapper=String.raw`((body,seed)=>{
  const stringify=JSON.stringify, finite=Number.isFinite, prototype=Object.getPrototypeOf
  const plain=Object.prototype, array=Array.isArray, fail=TypeError
  const design=Function('draft','"use strict";\n'+body)(JSON.parse(seed))
  if(design===undefined)throw fail('Use an explicit return with the spell data')
  return stringify(design,(_,v)=>{
    if(v===null||typeof v==='string'||typeof v==='boolean'||finite(v))return v
    if(typeof v==='object'&&(array(v)||prototype(v)===plain||prototype(v)===null))return v
    throw fail('Use only plain JSON data and finite numbers')
  })
})`

async function compile({source,seed}){
  const wasm=await newQuickJSWASMModuleFromVariant(release)
  const runtime=wasm.newRuntime()
  runtime.setMemoryLimit(8*1024*1024)
  runtime.setMaxStackSize(256*1024)
  // No host globals, module loader, filesystem, network or event loop.
  const vm=runtime.newContext({intrinsics:{BaseObjects:true,JSON:true,Eval:true,Promise:true}})
  let checks=0,interrupted=false
  const deadline=performance.now()+250
  runtime.setInterruptHandler(()=>interrupted ||= ++checks>1024||performance.now()>=deadline)
  const handles=[]
  function unwrap(result){
    if(result.error){
      handles.push(result.error)
      if(interrupted)throw Error('Spell execution timed out')
      const detail=vm.getString(result.error).replace(/[\x00-\x1f]/g,' ').slice(0,200)
      throw Error('Spell code error: '+(detail||'invalid result or memory limit exceeded'))
    }
    handles.push(result.value)
    return result.value
  }
  try{
    const build=unwrap(vm.evalCode(wrapper,'spell.js',{type:'global',strict:true}))
    const body=vm.newString(source)
    const draft=vm.newString(seed)
    handles.push(body,draft)
    const result=unwrap(vm.callFunction(build,vm.undefined,body,draft))
    if(interrupted)throw Error('Spell execution timed out')
    if(vm.typeof(result)!=='string')throw Error('Expected plain JSON data')
    const json=vm.getString(result)
    if(Buffer.byteLength(json)>49152)throw Error('Spell output exceeds 48 KiB')
    return json
  }finally{
    for(const handle of handles.reverse())handle.dispose()
    vm.dispose()
    runtime.dispose()
  }
}

process.once('message',async source=>{
  let response
  try{
    response={json:await compile(source)}
  }catch(error){
    response={error:/^Spell |^Expected plain/.test(error.message)?error.message:'Spell compiler failed or exceeded resource limits'}
  }
  process.send(response,()=>process.disconnect())
})
