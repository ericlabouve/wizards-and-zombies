import test from 'node:test'
import assert from 'node:assert/strict'
import {comparisonList,exactSpell,readSpells,rememberSpell,resolveEdit} from '../Web/spellLibrary.mjs'

const hash=n=>Array(32).fill(n).join('-')
const creation={
  name:'Sundial',duration:4,palette:['#ffaa00','#ff5500'],
  parts:[[-1,'star',1,0,0,0,1,1,1]],
  tracks:[[0,[[0,0,0,0,0,0,0,1],[3,0,.2,0,0,0,360,1]]]],
  program:[['wait',3,0,1],['burst',1,100,6]]
}
const item=n=>({digest:hash(n),cast:creation,brief:'A star bursts after three seconds.',model:'gpt-6.3-astra',effort:'medium'})

test('manual, semantic and exact recall share a single entry without losing alternate phrasings',()=>{
  const entry=item(1),other=item(4)
  let all=rememberSpell([other,entry],entry,hash(2))
  all=rememberSpell(all,entry,hash(3))
  all=rememberSpell(all,entry)
  const loaded=readSpells(JSON.parse(JSON.stringify(all)))
  assert.equal(loaded.length,2)
  for(const n of [1,2,3])assert.equal(exactSpell(loaded,hash(n)),loaded[0])
  assert.equal(exactSpell(loaded,hash(4)),loaded[1])
  for(let i=11;i<25;i++)all=rememberSpell(all,entry,hash(i))
  assert.equal(entry.aliases.length,8)
  assert.equal(exactSpell(all,hash(1)),entry)
  assert.equal(exactSpell(all,hash(2)),undefined)
})

test('reference attribution survives reload, follows the selected version and stays local',()=>{
  const ref={concept:'pendulum clock',url:'https://commons.wikimedia.org/wiki/File:Pendulum%20clock.JPG'}
  const other={concept:'star',url:'https://commons.wikimedia.org/wiki/File:Star.png'}
  const [entry]=readSpells([{...item(1),references:[{...ref,data:'raw image'}],pending:{...item(2),references:[other]}}])
  assert.deepEqual(resolveEdit(entry,false).references,[ref])
  assert.deepEqual(resolveEdit(entry,true).references,[other])
  assert.deepEqual(comparisonList([entry],entry.model,entry.effort).library,[{name:'Sundial',spell:entry.brief,burst:3}])
  for(const url of ['javascript:alert(1)','https://example.org/x.png',ref.url+'?tracking=1',ref.url+'/../foo.jpg']){
    assert.equal(readSpells([{...item(1),references:[{...ref,url}]}])[0].references,undefined)
  }
})

test('rebuilding an alias detaches only that alias, while rebuilding the main phrase replaces it',()=>{
  const entry=item(1),revised=item(2)
  let all=rememberSpell([entry],entry,hash(2))
  all=rememberSpell(all,entry,hash(3))
  all=rememberSpell(all,revised,hash(2))
  assert.deepEqual(entry.aliases,[hash(3)])
  assert.equal(exactSpell(all,hash(2)),revised)
  const replacement=item(1)
  all=rememberSpell(all,replacement,hash(1))
  assert.equal(exactSpell(all,hash(1)),replacement)
  assert.equal(exactSpell(all,hash(3)),undefined)
  assert.deepEqual(all,[replacement,revised])
})

test('the reviewer sees only compatible briefs, burst timing and names, even across a reload',()=>{
  const all=readSpells([{...item(1),effort:'high'},{...item(2),model:'other'},item(3),
    {cast:creation,digest:hash(4)},{cast:creation},null])
  const {entries,library}=comparisonList(all,'gpt-6.3-astra','medium')
  assert.deepEqual(entries,[all[2],all[3]])
  assert.deepEqual(library,[{name:'Sundial',spell:item(3).brief,burst:3},{name:'Sundial',spell:'',burst:3}])
  assert.equal(exactSpell(all,hash(4)),all[3])
  assert.equal(all.length,5)
})

test('the original wording survives edits and stays out of the comparison payload',()=>{
  const transcript='Summon a Sundial, please!'
  const pending={...item(2),revision:'Make the star gold.'}
  const [entry]=readSpells([{...item(1),transcript,pending}])
  const accepted=resolveEdit(entry,true)
  assert.equal(accepted.transcript,transcript)
  assert.equal(accepted.revision,pending.revision)
  assert.equal(resolveEdit(entry,false).revision,undefined)
  const {library}=comparisonList([accepted],entry.model,entry.effort)
  assert.deepEqual(library,[{name:'Sundial',spell:pending.brief,burst:3}])
  const [invalid]=readSpells([{...item(1),transcript:'x'.repeat(201),revision:{}}])
  assert.equal(invalid.transcript,undefined)
  assert.equal(invalid.revision,undefined)
})

test('unambiguous previous variations become pending, with recall and choice retained across reload',()=>{
  const base={...item(1),aliases:[hash(2)],requestTitle:true}
  const variation={...item(3),requestTitle:true,digest:'',cast:{...creation,name:'Sundial - Wider Ring',duration:8},effort:'high'}
  const entries=readSpells([variation,base])
  assert.equal(entries.length,1)
  const [loaded]=readSpells(JSON.parse(JSON.stringify(entries)))
  assert.equal(loaded.cast.duration,4)
  assert.equal(loaded.pending.cast.duration,8)
  assert.equal(comparisonList([loaded],base.model,base.effort).library.length,1)
  const accepted=resolveEdit(loaded,true)
  const original=resolveEdit(loaded,false)
  for(const entry of [accepted,original]){
    assert.equal(entry.pending,undefined)
    assert.equal(entry.cast.name,'Sundial')
    assert.equal(exactSpell([entry],hash(1)),entry)
    assert.equal(exactSpell([entry],hash(2)),entry)
  }
  assert.equal(accepted.cast.duration,8)
  assert.equal(accepted.effort,'high')
  assert.equal(original.cast.duration,4)
  assert.equal(original.effort,'medium')
  assert.equal(readSpells([variation,base,item(5)]).length,3)
  assert.equal(readSpells([variation,{...variation},base]).length,3)
  assert.equal(readSpells([{...variation,digest:hash(4)},base]).length,2)
})
