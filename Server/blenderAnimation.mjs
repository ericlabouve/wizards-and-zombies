// Only the personal creator needs Blender. An approved rig supplies numbers,
// never Python, paths, URLs, user text, models, credentials or scene files.
import {execFile} from 'node:child_process'
import {access,constants,mkdtemp,readdir,rm} from 'node:fs/promises'
import {promisify} from 'node:util'
import {homedir,tmpdir} from 'node:os'
import {delimiter,isAbsolute,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {creation} from './creation.mjs'

const worker=fileURLToPath(new URL('./blenderAnimation.py',import.meta.url))
const run=promisify(execFile)
const accessible=exe=>access(exe,constants.X_OK).then(()=>true,()=>false)
export async function findBlender(){
  const override=process.env.NIGHTWARD_BLENDER||process.env.BLENDER
  if(override){
    if(isAbsolute(override)&&await accessible(override))return override
    throw Error('blender')
  }
  // Check both application folders. A versioned install can coexist with
  // Blender.app without changing the user's default app for .blend files.
  const releases=[]
  if(process.platform==='darwin'){
    for(const root of [join(homedir(),'Applications'),'/Applications']){
      for(const name of await readdir(root).catch(()=>[])){
        if(!/^Blender(?:[ -]\d+(?:\.\d+)*)?\.app$/i.test(name))continue
        const contents=join(root,name,'Contents')
        const exe=join(contents,'MacOS','Blender')
        if(!await accessible(exe))continue
        try{
          const {stdout}=await run('/usr/bin/plutil',['-extract','CFBundleShortVersionString','raw',join(contents,'Info.plist')])
          const [major,minor=0,patch=0]=stdout.trim().split('.').map(Number)
          if(major>4||major===4&&minor>=4)releases.push({major,minor,patch,exe})
        }catch{} // Skip incomplete bundles.
      }
    }
  }
  if(releases.length)return releases.sort((a,b)=>b.major-a.major||b.minor-a.minor||b.patch-a.patch)[0].exe
  const binary=process.platform==='win32'?'blender.exe':'blender'
  for(const folder of (process.env.PATH??'').split(delimiter).filter(isAbsolute)){
    const exe=join(folder,binary)
    if(await accessible(exe))return exe
  }
  throw Error('blender')
}

function runBlender(exe,cwd,tracks,signal){
  const env={HOME:cwd,TMPDIR:cwd,TEMP:cwd,TMP:cwd,USERPROFILE:cwd}
  for(const key of ['PATH','SystemRoot','WINDIR','LANG'])if(process.env[key])env[key]=process.env[key]
  return new Promise((resolve,reject)=>{
    const child=execFile(exe,['--background','--factory-startup','--disable-autoexec',
      '--threads','1','--python-exit-code','1','--python',worker],
    {cwd,env,signal,timeout:45000,killSignal:'SIGKILL',maxBuffer:1024*1024,windowsHide:true},(error,stdout)=>{
      if(error)return reject(error)
      try{
        const line=stdout.split(/\r?\n/).find(s=>s.startsWith('NIGHTWARD_BAKE '))
        resolve(JSON.parse(line.slice('NIGHTWARD_BAKE '.length)))
      }catch{reject(Error('blender'))}
    })
    child.stdin.on('error',()=>{}) // execFile reports early exits, including missing executables.
    child.stdin.end(JSON.stringify(tracks))
  })
}

// Preserve all authored poses and gameplay data. Add Blender in-betweens
// evenly across tracks, within the existing 48 KiB portable design budget.
function merge(design,baked){
  if(baked.length!==design.tracks.length)throw Error()
  const extras=[]
  const tracks=design.tracks.map(([id,keys],i)=>{
    const [index,rows]=baked[i]
    if(index!==id||!Array.isArray(rows))throw Error()
    const originals=new Map(keys.map(k=>[k[0],k]))
    const out=[]
    for(const row of rows){
      if(!Array.isArray(row)||row.length!==8||!row.every(Number.isFinite))throw Error()
      const key=originals.get(row[0])
      if(key){
        if(key.some((n,j)=>Math.abs(row[j]-n)>.0011))throw Error()
        originals.delete(row[0])
        out.push(key)
      }else extras.push({out,row})
    }
    if(originals.size)throw Error()
    return [id,out]
  })
  let budget=49152-Buffer.byteLength(JSON.stringify(design))
  // Spread samples over the animation instead of truncating its end.
  const stride=extras.length?Math.max(1,Math.ceil(extras.reduce((n,x)=>n+JSON.stringify(x.row).length+1,0)/Math.max(1,budget))):1
  for(let i=0;i<extras.length;i+=stride){
    const {out,row}=extras[i],bytes=JSON.stringify(row).length+1
    if(bytes<=budget){out.push(row);budget-=bytes}
  }
  for(const [,keys] of tracks)keys.sort((a,b)=>a[0]-b[0])
  const result=creation({...design,tracks})
  if(!result?.tracks)throw Error()
  return result
}

export async function bakeAnimation(input,signal){
  const design=creation(input)
  if(!design?.tracks)throw Error('animation')
  signal?.throwIfAborted()
  const exe=await findBlender()
  const dir=await mkdtemp(join(tmpdir(),'nightward-bake-'))
  try{
    const baked=await runBlender(exe,dir,design.tracks,signal)
    signal?.throwIfAborted()
    return merge(design,baked)
  }catch{
    signal?.throwIfAborted()
    throw Error('blender')
  }finally{await rm(dir,{recursive:true,force:true})}
}
