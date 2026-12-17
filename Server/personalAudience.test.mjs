import test from 'node:test'
import assert from 'node:assert/strict'
import {matchesClient} from '../Tools/personalAudience.mjs'

test('personal sign-in accepts a single issued audience in both OIDC encodings',()=>{
  for(const aud of ['client',['client']]){
    assert.ok(matchesClient({aud},'client'))
    assert.ok(matchesClient({aud,azp:'client'},'client'))
    assert.equal(matchesClient({aud,azp:'other'},'client'),false)
  }
})

test('personal sign-in rejects unrelated audiences and ambiguous authorized parties',()=>{
  const aud=['client','other']
  assert.ok(matchesClient({aud,azp:'client'},'client'))
  for(const claims of [{aud},{aud,azp:'other'},{aud:'other'},{aud:['other'],azp:'client'},
    {aud:[]},{aud:[null,'client'],azp:'client'},{aud:'client',azp:null},{}])
    assert.equal(matchesClient(claims,'client'),false)
})
