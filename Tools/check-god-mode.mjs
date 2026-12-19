// Offline smoke test. Exercise the real compiler, Blender, pose renderer,
// personal export and optionally Unreal, with no login or model requests.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {copyFileSync,mkdirSync,mkdtempSync,readFileSync,rmSync,symlinkSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {resolveSpell} from '../Server/pilot.mjs'
import {artStudio} from '../Server/artReview.mjs'

process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const spell='Summon a spinning frost star with an orbiting crystal belt.'
const belt={
  name:'Frost Star',duration:12,palette:['#54faff','#ffdd80','#9356ff'],
  parts:[[-1,'joint',0,0,1.6,0,1,1,1],[0,'star',1,0,0,0,1,1,.12],
    [0,'joint',0,0,0,0,1,1,1,0,0,30],
    ...Array.from({length:16},(_,i)=>[2,'star',i%2?0:2,1.25*Math.cos(i*Math.PI/8),0,1.25*Math.sin(i*Math.PI/8),.2,.24,.04])],
  program:[['wait',2,50,3],['frost',.7,65,4]],
  tracks:[[0,[[0,0,0,0,0,0,0,.5],[1,0,.45,0,0,0,90,1],[12,0,0,0,0,0,720,1]]],
          [2,[[0,0,0,0,0,0,0,.5],[1,0,0,0,0,-25,0,1],[12,0,0,0,0,-960,0,1]]]]
}
const pixel='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
const picture='https://upload.wikimedia.org/wikipedia/commons/thumb/3/30/Photo.png/500px-Photo.png'
function offline(url,options){
  if(url===picture)return new Response(Buffer.from(pixel,'base64'),{headers:{'content-type':'image/png'}})
  if(url.startsWith('https://commons.wikimedia.org/w/api.php?'))return Response.json({query:{pages:[]}})
  if(url.startsWith('https://en.wikipedia.org/w/api.php?'))return Response.json({query:{pages:[{thumbnail:{source:picture}}]}})
  assert.equal(url,'https://api.openai.com/v1/responses')
  const {instructions,input}=JSON.parse(options.body)
  const [body,...images]=input[0].content
  const data=JSON.parse(body.text)
  let delta
  if(instructions.startsWith('Review'))delta=JSON.stringify({spell,references:['crystal']})
  else if(instructions.startsWith('Independently assess')){
    assert.match(images.at(-1).image_url,/^data:image\/jpeg;base64,/)
    delta=JSON.stringify({silhouette:9,materials:9,motion:9,choreography:9,fidelity:9})
  }else if(data.draft){
    assert.equal(data.draft.tracks[0][1].length,3)
    delta='draft.parts[1][6]=1.15; return draft'
  }else delta='return '+JSON.stringify(belt)
  return new Response('data: '+JSON.stringify({type:'response.output_text.delta',delta})+'\n\ndata: {"type":"response.completed"}\n\n')
}

async function validate(dir){
  assert.ok(Number(process.versions.node.split('.')[0])>=22,'Install Node.js 22 or later')
  console.log('Blender executable',await artStudio.prepare())
  const renders=[]
  const studio={...artStudio,async render(design,signal){
    const sheet=await artStudio.render(design,signal)
    renders.push(design)
    return sheet
  }}
  const {design}=await resolveSpell(async()=>'offline',{type:'input_text',text:spell},
    offline,undefined,undefined,undefined,undefined,studio)
  assert.equal(renders.length,2)
  assert.deepEqual(design,renders.at(-1))
  assert.equal(design.parts[1][6],1.15)
  for(const [,keys] of design.tracks)assert.equal(keys.length,7)
  // Auto-clamped Bezier easing should differ from a linear one-third step.
  assert.ok(Math.abs(design.tracks[0][1][1][2]-.15)>.01)
  console.log('Passed draft and refinement with Blender motion and Chrome pose sheets.')
  const input=join(dir,'god-mode-spells.json'),output=join(dir,'native-spells.json')
  writeFileSync(input,JSON.stringify({version:1,entries:[{spellId:'frost-star',cast:design}]}))
  execFileSync(process.execPath,['Astra/Art/local-spells.mjs','--test-output',output,'--test-input',input])
  const {spells}=JSON.parse(readFileSync(output))
  assert.equal(spells.length,1)
  assert.deepEqual(spells[0].art.tracks,design.tracks)
  assert.equal(spells[0].tiers.length,10)
  console.log('Passed Unreal export with identical keyframes and all ten power tiers.')
  if(!process.argv.includes('--unreal'))return
  const app=process.env.ASTRA_OUTPUT?resolve(process.env.ASTRA_OUTPUT,'Astral.app'):
    execFileSync('bash',['Astra/Play.command','--print-app'],{encoding:'utf8'}).trim()
  symlinkSync(app,join(dir,'Astral.app'),'dir')
  execFileSync('python3',['Astra/verify.py','70'],{stdio:'inherit',
    env:{...process.env,ASTRA_OUTPUT:dir,NIGHTWARD_LOCAL_SPELLS:output}})
  const log=readFileSync(join(dir,'70.log'),'utf8')
  assert.match(log,/ASTRA LOCAL spells loaded 1 of 1/)
  assert.match(log,/ASTRA LOCAL cast slot 0 /)
  mkdirSync('.web-build',{recursive:true})
  copyFileSync(join(dir,'70.png'),'.web-build/GodModeCheck.png')
  console.log('Passed packaged Unreal cast. See .web-build/GodModeCheck.png')
}
const dir=mkdtempSync(join(tmpdir(),'nightward-check-'))
try{await validate(dir)}
catch(error){
  console.error(({blender:'Install Blender 4.4+ or set NIGHTWARD_BLENDER to the executable.',
    preview:'Check Google Chrome and WebGL support.'})[error.message]??error)
  process.exitCode=1
}finally{rmSync(dir,{recursive:true,force:true})}
