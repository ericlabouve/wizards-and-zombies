// Extract the same rest sculpts and skeleton topology as the browser game.
// No DOM, textures, sound, or game loop is needed during the Blender build.
import {build} from 'esbuild'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
const root=fileURLToPath(new URL('../../',import.meta.url))
const compiled=await build({absWorkingDir:root,bundle:true,platform:'node',format:'esm',write:false,
  loader:{'.jpg':'empty'},stdin:{resolveDir:root,contents:`
    export {buildDragonGeometry,broodCrown} from './Web/dragon.js'
    export {keeperMesh} from './Web/groveSculpt.js'
    export {flowerWall,shoot,rootBurst,husk,cragRing} from './Web/forestGuardians.js'
  `},plugins:[{name:'restsculpts',setup(b){
    b.onLoad({filter:/\/(dragon|forestGuardians)\.js$/},({path})=>{
      const dragon=path.endsWith('/dragon.js')
      let src=readFileSync(path,'utf8')
      src=src.slice(0,src.indexOf(dragon?'function astralScales':'function moteTexture'))
      src=src.replace(/^import .*from '.\/audio\.js'/m,'')
      return {contents:src+'\nexport {'+(dragon?'broodCrown':'flowerWall,shoot,rootBurst,husk,cragRing')+'}'}
    })
  }}]})
const art=await import('data:text/javascript;base64,'+Buffer.from(compiled.outputFiles[0].contents).toString('base64'))
function add(name,mesh,rig=null){
  const {geometry:g}=mesh
  if(mesh.skeleton)rig=mesh.skeleton.bones.map(b=>({name:b.name,parent:b.parent.isBone?b.parent.name:null,p:b.matrixWorld.elements.slice(12,15)}))
  const res={name,rig,faces:Array.from(g.index.array)}
  for(const key of ['position','normal','color','uv','aGlow','spirit','skinIndex','skinWeight']){
    if(g.attributes[key])res[key]=Array.from(g.attributes[key].array)
  }
  process.stdout.write(JSON.stringify(res)+'\n')
}
for(let i=0;i<3;++i){
  const d=art.buildDragonGeometry(i)
  add('SBD'+i,d,d.rig)
  add('SBWall'+i,art.flowerWall(i))
}
// The flight guardian has a separate cerulean skin, crest and wing lattice.
const storm=art.buildDragonGeometry(0)
add('SBD3',storm,storm.rig)
for(let i=0;i<4;++i)add('SBK' +i,art.keeperMesh(i).mesh)
add('SBCrown',art.broodCrown(false));add('SBHorns',art.broodCrown(true))
add('SBShoot',art.shoot());add('SBCrag',art.cragRing())
add('SBRindL',art.husk(undefined,-1));add('SBRindR',art.husk(undefined,1))
add('SBThorns',art.rootBurst(undefined,true));add('SBVines',art.rootBurst(undefined,false))
