import test from 'node:test'
import assert from 'node:assert/strict'
import {compileSpell} from './spellCompiler.mjs'

test('executes generated geometry code and returns decoded data, even with altered globals',async()=>{
  const data=await compileSpell(`
    const parts=[]
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2
      parts.push([Math.round(Math.cos(a)),Math.round(Math.sin(a))])
    }
    JSON.stringify=()=>'"ignored"'
    return {name:"Lunar Compass",parts,program:[["wait",3,0,1]]}
  `)
  assert.deepEqual(data,{name:'Lunar Compass',parts:[[1,0],[0,1],[-1,0],[0,-1]],program:[['wait',3,0,1]]})
})

test('simultaneous builds use fresh guests with no host APIs',async()=>{
  const build=id=>compileSpell(`
    const before=typeof globalThis.cast
    globalThis.cast=${id}
    return [before,cast,typeof process,typeof require,typeof fetch,typeof Worker,typeof WebAssembly]
  `)
  const results=await Promise.all([build(1),build(2)])
  for(const id of [1,2])assert.deepEqual(results[id-1],['undefined',id,...Array(5).fill('undefined')])
  assert.equal(await compileSpell('return typeof globalThis.cast'),'undefined')
})

test('reports syntax, runtime and non-JSON errors for repair',async()=>{
  await assert.rejects(compileSpell('return {name:'),/SyntaxError/)
  await assert.rejects(compileSpell('throw Error("bad geometry")'),/bad geometry/)
  await assert.rejects(compileSpell('const name="no result"'),/explicit return/)
  for(const code of ['return {bad:undefined}','return [Infinity]','return () => 42','return 1n','return import("node:fs")']){
    await assert.rejects(compileSpell(code),/plain JSON/)
  }
  await assert.rejects(compileSpell('const a={}; a.ref=a; return a'),/circular/)
})

test('bounds source and output in bytes and rejects NUL truncation',async()=>{
  await assert.rejects(compileSpell('return {} //'+ '💥'.repeat(8192)),/32 KiB/)
  await assert.rejects(compileSpell('return {}\0'),/function body/)
  await assert.rejects(compileSpell('return "💥".repeat(12288)'),/48 KiB/)
})

test('interrupts loops including during serialization, and limits heap and stack',async()=>{
  await assert.rejects(compileSpell('while(true){}'),/timed out/)
  await assert.rejects(compileSpell('return {get value(){for(;;){}}}'),/timed out/)
  await assert.rejects(compileSpell('return "x".repeat(16*1024*1024)'),/memory|resource limits/)
  await assert.rejects(compileSpell('function f(){return f()} return f()'),/stack|resource limits/)
  assert.deepEqual(await compileSpell('return {name:"after"}'),{name:'after'})
})

test('cancelling one request leaves its neighbor running',async()=>{
  await assert.rejects(compileSpell('return 1',{signal:AbortSignal.abort()}),{name:'AbortError'})
  const controller=new AbortController()
  const pending=compileSpell('while(true){}',{signal:controller.signal})
  const neighbor=compileSpell('return [42]')
  controller.abort(new Error('cancelled by caller'))
  await assert.rejects(pending,/cancelled by caller/)
  assert.deepEqual(await neighbor,[42])
})
