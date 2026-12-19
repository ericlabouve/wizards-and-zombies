// Private launcher bridge. Read only the personal launcher's accepted library.
// No browser profile, model access, remote lookup, or logging of spell data.
// For verification use --test-output /tmp/<private-dir>/native-spells.json
// and optionally --test-input /tmp/<private-dir>/god-mode-spells.json.
import {pathToFileURL} from 'node:url'
import {homedir,tmpdir} from 'node:os'
import {dirname,basename,join,sep} from 'node:path'
import {lstatSync,readFileSync,realpathSync,renameSync,unlinkSync,writeFileSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {readSpells} from '../../Web/spellLibrary.mjs'
import {operations} from '../../Server/creation.mjs'
import {spellDetails} from '../../Web/spellDetails.mjs'
import {spellAtLevel} from '../../Server/power.mjs'

const sourceName='god-mode-spells.json',cacheName='native-spells.json'
const root=join(homedir(),'.nightward')
const source=join(root,sourceName)
const empty={version:1,spells:[]}

function snapshot(path){
  let file
  try{
    const stat=lstatSync(path)
    if(!stat.isFile()||stat.size>16*1024*1024)throw Error()
    file=JSON.parse(readFileSync(path,'utf8'))
  }catch(error){
    if(error.code==='ENOENT')return empty
    throw error
  }
  if(file?.version!==1||!Array.isArray(file.entries)||file.entries.length>60)throw Error()
  // readSpells also folds legacy browser edit rows into the pending slot.
  // Select only the active cast, and never copy the whole library record.
  const ids=new Set()
  const spells=readSpells(file.entries).map(item=>{
    const id=item.spellId
    if(!id||ids.has(id))throw Error()
    ids.add(id)
    return nativeSpell(item)
  })
  return {version:1,spells}
}

export function nativeSpell({spellId:id,cast,model,effort,original}){
    const {name,duration,palette,parts,profiles=[],tracks,loop=0,skins=[],countdown=false}=cast
    const art={duration,palette,parts,profiles,tracks,loop,skins,layers:cast.scaling?.layers??[],countdown}
    // Tiers use the same progression and opcode order as invokeCreation.
    const tiers=Array.from({length:10},(_,i)=>{
      const s=spellAtLevel(cast,2*i+1)
      const steps=s.program.map(([op,seconds,strength,radius],j)=>
        [operations.indexOf(op),seconds,strength,radius,s.impacts[j]])
      const {damage,categories}=spellDetails(s)
      return {damage,categories,radius:s.radius,duration:s.duration,health:s.health,mana:s.cost,members:s.count,scale:s.scale,tempo:s.tempo,steps}
    })
    return {id,name,art,tiers,design:JSON.stringify(cast),...(original?{notice:true}:{}),...(model&&effort?{model,effort}:{})}
}

function testPath(path,name){
  const dir=realpathSync(dirname(path))
  if(basename(path)!==name||![tmpdir(),'/tmp'].some(t=>dir.startsWith(realpathSync(t)+sep)))throw Error()
  return join(dir,name)
}

function convert(args){
  let input=source,output=join(root,cacheName)
  if(args.length){
    if(args[0]!=='--test-output'||!(args.length===2||args.length===4&&args[2]==='--test-input'))throw Error()
    output=testPath(args[1],cacheName)
    if(args.length===4)input=testPath(args[3],sourceName)
  }else{
    try{if(!lstatSync(root).isDirectory())throw Error()}
    catch(error){if(error.code==='ENOENT')return;throw error}
  }
  let data
  try{data=snapshot(input)}
  catch{data=empty;process.exitCode=1}
  // Atomic replacement prevents an interrupted refresh exposing half a file.
  const tmp=output+'.'+randomUUID()+'.tmp'
  try{
    writeFileSync(tmp,JSON.stringify(data),{mode:0o600,flag:'wx'})
    renameSync(tmp,output)
  }finally{
    try{unlinkSync(tmp)}catch(error){if(error.code!=='ENOENT')throw error}
  }
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)try{convert(process.argv.slice(2))}catch{process.exitCode=1}
