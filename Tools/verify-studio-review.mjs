// Load a review into a separate temporary library. Never touch any live save.
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {titan} from './verify-titan.mjs'
import {personalLibrary} from './personalLibrary.mjs'
import {resolveEdit} from '../Web/spellLibrary.mjs'

const design=await titan()
const original={spellId:'test',cast:{name:design.name,duration:4,palette:['#778899','#abbccc'],
  parts:[[-1,'star',0,0,0,0,1,1,1]],program:[['wait',1,0,1]],
  tracks:[[0,[[0,0,0,0,0,0,0,1],[1,0,1,0,0,0,0,1]]]]}}
const dir=mkdtempSync(join(tmpdir(),'studio-test-'))
const path=join(dir,'library.json')
async function review(){
  const request=Object.assign([Buffer.from('{"changes":[]}')],{headers:{'content-type':'application/json'}})
  return personalLibrary(path)(request,(status,body)=>{
    assert.equal(status,200)
    return JSON.parse(body).entries[0]
  })
}
try{
  writeFileSync(path,JSON.stringify({version:1,entries:[original]}))
  const queue=hash=>writeFileSync(path+'.review',JSON.stringify({spellId:original.spellId,sha256:hash,cast:design}))
  queue('does not match')
  assert.equal((await review()).pending,undefined)
  const current=await review()
  queue(createHash('sha256').update(JSON.stringify(current.cast)).digest('hex'))
  const preview=await review()
  assert.equal(preview.pending.cast.parts.length,design.parts.length)
  assert.deepEqual(preview.cast,current.cast)
  assert.deepEqual(resolveEdit(preview,false),current)
  assert.equal(resolveEdit(preview,true).spellId,original.spellId)
  assert.equal(resolveEdit(preview,true).cast.mana,100)
  assert.equal(JSON.parse(readFileSync(path)).entries[0].pending.cast.duration,120)
  assert.deepEqual(await review(),preview)
  console.log('Studio revision passed · stale guard, approval, discard, restart, preserved spell ID')
}finally{rmSync(dir,{recursive:true,force:true})}
