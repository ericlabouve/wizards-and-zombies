import {readFileSync} from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {godButtons,godLoadout} from '../Web/godLoadout.mjs'

const xbox={summon:'Pad3',godPrev:'Pad12',godNext:'Pad13'}
test('God Mode pad handles tap, hold, cancellation and D-pad edges independently',()=>{
  const pad=godButtons(),other=godButtons()
  const y={3:true}
  assert.equal(pad(true,y,xbox,100),undefined)
  assert.equal(pad(true,{},xbox,250),'tap')
  assert.equal(pad(true,y,xbox,500),undefined)
  assert.equal(pad(true,y,xbox,800),'hold')
  assert.equal(pad(true,y,xbox,1100),undefined)
  assert.equal(other(true,{12:true},xbox,1150),-1)
  assert.equal(other(true,{12:true},xbox,1160),undefined)
  assert.equal(other(true,{13:true},xbox,1170),1)
  assert.equal(pad(true,{},xbox,1500),'release')
  pad(true,y,xbox,1600)
  pad(false,y,xbox,1610)
  assert.notEqual(pad(true,{},xbox,1620),'tap')
  pad(true,y,xbox,1700)
  assert.notEqual(pad(true,null,xbox,1730),'tap')
})

test('a named player keeps their selection across matches and device reopens, separate from both couch players',async()=>{
  const old={primary:'Pad7',focus:'Pad6',ward:'Pad4',special:'Pad5',jump:'Pad1',sprint:'Pad10',use:'Pad2',prev:'Pad14',next:'Pad15',book:'Pad3',pause:'Pad9',summon:'Pad11'}
  globalThis.localStorage={nightwardControls:JSON.stringify({layouts:{xbox:old},secondXbox:{...old,jump:'Pad12'}})}
  const {useControlProfile,playerProfile,bindings}=await import('data:text/javascript;base64,'+readFileSync(new URL('../Web/controls.js',import.meta.url)).toString('base64'))
  const pad=bindings('xbox')
  assert.equal(pad.book,undefined)
  assert.equal(pad.jump,'Pad1')
  for(const [action,key] of Object.entries(xbox))assert.equal(pad[action],key)
  const second=bindings('xbox',1)
  assert.equal(second.jump,'Pad12')
  assert.equal(new Set(Object.values(second)).size,Object.keys(second).length)
  const a={spellId:'a'},b={spellId:'b'},history=[a,b]
  const load=(seat=0)=>godLoadout(playerProfile(seat),history)
  load().select(a)
  assert.deepEqual(load(1).entries,[])
  load(1).select(b)
  useControlProfile('Alex')
  assert.deepEqual(load().entries,[])
  load().select(b)
  load().select(a)
  load().select(b)
  useControlProfile('Sam')
  assert.deepEqual(load().entries,[])
  useControlProfile()
  assert.deepEqual(load().entries,[a])
  assert.deepEqual(load(1).entries,[b])
  useControlProfile('ALEX')
  const edited={spellId:'b',changed:true}
  const {entries,index}=godLoadout(playerProfile(0),[edited,a])
  assert.deepEqual(entries,[edited,a])
  assert.equal(index,0)
  assert.deepEqual(godLoadout(playerProfile(0),[a]).entries,[a])
})
