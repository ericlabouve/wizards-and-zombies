import {execFileSync} from 'node:child_process'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const game=resolve('Play Nightward.html')
console.log('Opening '+game)
if(process.platform==='darwin'){
  try{execFileSync('open',['-a','Google Chrome',game])}
  catch{execFileSync('open',[game])}
}else if(process.platform==='win32'){
  execFileSync('rundll32.exe',['url.dll,FileProtocolHandler',pathToFileURL(game).href])
}else{
  execFileSync('xdg-open',[game])
}
