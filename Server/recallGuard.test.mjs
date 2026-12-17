import test from 'node:test'
import assert from 'node:assert/strict'
import {callsByName,canReuse} from './recallGuard.mjs'

const clock={name:'Ember Tick',spell:'A walking clock that bursts after 3s.',burst:3}
const request='Summon a walking clock, explodes in three seconds!'
const brief='A walking clock that explodes after 3 seconds.'

test('a proposed match permits paraphrases and equivalent countdown units',()=>{
  for(const delay of ['three seconds','3.0 s','3 secs','3000ms','3-second countdown']){
    assert.equal(canReuse(request.replace('three seconds',delay),brief,clock),true,delay)
  }
  const wolf={name:'Ashfang',spell:'Call in a wolf that attacks my enemies.',burst:null}
  assert.equal(canReuse('Summon a wolf to fight for me','A wolf that fights enemies.',wolf),true)
})

test('a changed or omitted time vetoes reuse even if the reviewer lost the change',()=>{
  for(const delay of ['five seconds','5s','3.5s','3 minutes','3 hits','3 or 5s']){
    assert.equal(canReuse(request.replace('three seconds',delay),brief,clock),false,delay)
  }
  assert.equal(canReuse(request,'A walking clock',clock),false)
  assert.equal(canReuse(request,brief,{...clock,spell:'A walking clock'}),false)
  assert.equal(canReuse(request,brief,{...clock,spell:'A clock that bursts after 5s'}),false)
  assert.equal(canReuse('A walking clock','A walking clock',clock),false)
  assert.equal(canReuse('A clock bursting every 3s',brief,clock),false)
})

test('a timed explosion requires the actual first burst at the requested time',()=>{
  for(const burst of [null,0,2.999,5])assert.equal(canReuse(request,brief,{...clock,burst}),false)
  const shield={name:'Sunrise',spell:'Shield me for 3 seconds',burst:null}
  assert.equal(canReuse('Shield me for three seconds','A 3-second shield',shield),true)
})

test('counts stay separate from durations and ambiguous values require generation',()=>{
  const pair={name:'Twin Moons',spell:'Two lights for 3 seconds',burst:null}
  assert.equal(canReuse('For three seconds summon 2 lights',pair.spell,pair),true)
  for(const text of ['Three lights for 2 seconds','4 lights for 3s','Lights for 3 seconds','Two lights for 3s every 5s','Lights for 2-3 seconds']){
    assert.equal(canReuse(text,pair.spell,pair),false,text)
  }
  const ambiguous='Two lights for 3 seconds every 5 seconds'
  assert.equal(canReuse(ambiguous,ambiguous,{...pair,spell:ambiguous}),false)
})

test('an explicit singular can match an implied singular but never a pair',()=>{
  const wolf={name:'Luna',spell:'One wolf that attacks enemies.',burst:null}
  assert.equal(canReuse('Call a wolf','A single wolf',wolf),true)
  assert.equal(canReuse('Call 1 wolf','One wolf',{...wolf,spell:'A wolf'}),true)
  assert.equal(canReuse('Call two wolves','A single wolf',wolf),false)
  assert.equal(canReuse('Call one wolf','A wolf',{...wolf,spell:'Two wolves'}),false)
})

test('full names work for both generations and are required for legacy entries',()=>{
  const old={...clock,spell:''}
  for(const text of ['Ember Tick','Cast Ember Tick!','recall my ember tick','summon Ember Tick']){
    assert.equal(callsByName(text,clock),true,text)
    assert.equal(canReuse(text,'Ember Tick',old),true,text)
    assert.equal(canReuse(text,'Ember Tick',clock),true,text)
  }
  for(const text of ['Ember','Ember Ticks','Recall Tick','Cast Ember Tick after 5 seconds',request]){
    assert.equal(callsByName(text,clock),false,text)
    assert.equal(canReuse(text,'Ember Tick',old),false,text)
  }
})
