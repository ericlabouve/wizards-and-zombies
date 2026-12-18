import {build} from 'esbuild'
import {resolve} from 'node:path'
import {writeFileSync,readFileSync} from 'node:fs'
if(!process.argv[2])throw Error('Pass a project folder containing the earlier Web/ actors')
const root=resolve(process.argv[2],'Web')
const result=await build({
  stdin:{contents:readFileSync('Tools/Blender/sculpt.js','utf8'),resolveDir:process.cwd()},
  plugins:[{name:'previous',setup(b){
    b.onResolve({filter:/^original$/},()=>({path:'prior',namespace:'before'}))
    b.onLoad({filter:/.*/,namespace:'before'},()=>({
      contents:readFileSync('Web/secondToll.js','utf8').replace("'./noon.js'","'"+resolve('Web/noon.js')+"'"),
      resolveDir:root,loader:'js'
    }))
  }}],bundle:true,write:false,minify:true,format:'iife'
})
const js=result.outputFiles[0].text.replaceAll('</script','<\\/script')
writeFileSync('.web-build/BlenderReview.html',readFileSync('Tools/Blender/sculpt.html','utf8')+'<script>'+js+'</script>')
