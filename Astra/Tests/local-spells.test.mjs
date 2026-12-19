import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {mkdtempSync,readFileSync,rmSync,statSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import test from 'node:test'
import {fileURLToPath} from 'node:url'
import {invokeCreation} from '../../Server/creation.mjs'

const script=fileURLToPath(new URL('../Art/local-spells.mjs',import.meta.url))

test('local spell snapshot preserves accepted programs without copying private requests or pending edits',t=>{
  const dir=mkdtempSync(join(tmpdir(),'nightward-local-'))
  t.after(()=>rmSync(dir,{force:true,recursive:true}))
  const source=join(dir,'god-mode-spells.json')
  const output=join(dir,'native-spells.json')
  function run(status=0){
    const result=spawnSync(process.execPath,[script,'--test-output',output,'--test-input',source])
    assert.equal(result.status,status)
    assert.equal(result.stdout.length+result.stderr.length,0)
    if(process.platform!=='win32')assert.equal(statSync(output).mode&0o777,0o600)
    return JSON.parse(readFileSync(output,'utf8'))
  }
  const empty={version:1,spells:[]}
  assert.deepEqual(run(),empty)
  const cast={name:'Star',duration:7,health:220,mana:100,palette:['#ffaa00','#eeeeee'],
    parts:[[-1,'star',1,0,.5,0,1,1,1]],
    tracks:[[0,[[0,0,0,0,0,0,0,1],[1,0,1,0,0,0,0,1]]]],loop:1,
    program:[['burst',.5,80,15],['heal',.5,30,3],['cataclysm',1,50,30]]}
  const entry={spellId:'original',cast,transcript:'private words',pending:{cast:{...cast,health:1}}}
  const body=JSON.stringify({version:1,entries:[entry]})
  writeFileSync(source,body)
  const snapshot=run()
  assert.equal(readFileSync(source,'utf8'),body)
  assert.equal(snapshot.spells.length,1)
  const [spell]=snapshot.spells
  assert.deepEqual(Object.keys(spell).sort(),['art','design','id','name','tiers'])
  assert.equal(JSON.parse(spell.design).health,cast.health)
  assert.deepEqual(spell.art.parts,cast.parts)
  assert.deepEqual(spell.art.tracks,cast.tracks)
  assert.equal(spell.tiers.length,10)
  for(let level=1;level<=21;level++){
    const tier=spell.tiers[Math.min(9,(level-1)>>1)],steps=[]
    const browser={
      beginCreation(seat,id,seconds,art,hp,mana,count){
        assert.deepEqual([seconds,hp,mana,count],[tier.duration,tier.health,tier.mana,tier.members])
        return 1
      },
      creationStep(seat,...args){return steps.push(args)},
      invoke(){}
    }
    invokeCreation(browser,0,38,cast,0,level)
    assert.deepEqual(steps,tier.steps)
  }
  writeFileSync(source,JSON.stringify({version:1,entries:[{...entry,original:true,model:'studio',effort:'high'}]}))
  const [preview]=run().spells
  assert.equal(preview.model,'studio')
  assert.equal(preview.effort,'high')
  assert.equal(preview.notice,true)
  assert.ok(!JSON.stringify(preview).includes('private words'))
  for(const t of preview.tiers){
    assert.ok(t.categories.length)
    assert.ok(t.damage>=0&&t.radius>=0)
  }
  writeFileSync(source,'{')
  assert.deepEqual(run(1),empty)
})
