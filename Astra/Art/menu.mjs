// Build the native menu from Nightward's web originals. Requires npm install
// and a Playwright Chromium install. No external requests or Unreal editor.
import assert from 'node:assert/strict'
import {copyFileSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {inflateSync} from 'node:zlib'
import {chromium} from 'playwright'

const root = fileURLToPath(new URL('../../', import.meta.url))
const output = root + 'Astra/Content/AstraData/Menu/'
mkdirSync(output, {recursive:true})
copyFileSync(root+'Content/Data/title.jpg', output+'title.jpg')
for(let i=0;i<4;i++){
  const copy=name=>copyFileSync(root+'Content/Data/'+name,output+name)
  copy('grip'+i+'.png')
  for(let j=i+1;j<4;j++)copyFileSync(root+'Content/Data/Selection/duo'+i+j+'.png',output+'duo'+i+j+'.png')
}

for(const name of ['trio012','trio013','trio023','trio123','quartet']){
  execFileSync('/usr/bin/sips',['-s','format','png',root+'Web/Art/Selection/'+name+'.webp','--out',output+name+'.png'])
}

// Restore sfnt tables from the same Latin WOFF files the web build ships.
// Keeping the original fonts avoids making Typography depend on the OS.
function unpackTTF(data) {
  assert.equal(data.toString('ascii',0,4), 'wOFF')
  assert.equal(data.readUInt32BE(4), 0x10000)
  const count=data.readUInt16BE(12), ttf=Buffer.alloc(data.readUInt32BE(16))
  const shift=Math.floor(Math.log2(count)), range=16*(1<<shift)
  ttf.writeUInt32BE(0x10000,0)
  ttf.writeUInt16BE(count,4)
  ttf.writeUInt16BE(range,6)
  ttf.writeUInt16BE(shift,8)
  ttf.writeUInt16BE(count*16-range,10)
  let offset=12+16*count, head
  for(let i=0;i<count;i++){
    const from=44+i*20, to=12+i*16
    const start=data.readUInt32BE(from+4), len=data.readUInt32BE(from+8)
    const orig=data.readUInt32BE(from+12)
    const bytes=data.subarray(start,start+len)
    const decoded=len<orig?inflateSync(bytes):bytes
    assert.equal(decoded.length,orig)
    data.copy(ttf,to,from,from+4)
    ttf.writeUInt32BE(data.readUInt32BE(from+16),to+4)
    ttf.writeUInt32BE(offset,to+8)
    ttf.writeUInt32BE(orig,to+12)
    decoded.copy(ttf,offset)
    if(data.toString('ascii',from,from+4)==='head')head=offset
    offset+=(orig+3)&~3
  }
  assert.equal(ttf.length,offset)
  assert(head)
  ttf.writeUInt32BE(0,head+8)
  let sum=0
  for(let i=0;i<ttf.length;i+=4)sum=(sum+ttf.readUInt32BE(i))>>>0
  ttf.writeUInt32BE((0xB1B0AFBA-sum)>>>0,head+8)
  return ttf
}
for (const name of ['Cinzel','Barlow']){
  const family=name.toLowerCase()
  const source=root+'node_modules/@fontsource/'+family+'/'
  copyFileSync(source+'LICENSE',output+name+'-OFL.txt')
  writeFileSync(output+name+'.ttf',unpackTTF(readFileSync(source+'files/'+family+'-latin-600-normal.woff')))
}

const browser=await chromium.launch({headless:true})
try {
  const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:2})
  const html=readFileSync(root+'Web/game.js','utf8')
  const mark=html.match(/<div class="emblem">.*?<\/h1>/)?.[0]
  assert(mark,'Missing web title lockup')
  const css=readFileSync(root+'Web/game.css','utf8')
    .replace(/url\((node_modules\/[^)]+\.woff2)\)/g,(_,name)=>
      'url(data:font/woff2;base64,'+readFileSync(root+name).toString('base64')+')')
  await page.setContent(`<!doctype html><style>${css}
    html,body{background:transparent;color-scheme:normal}
    body{display:grid;width:832px;height:314px;place-items:center}
    .home{margin:0;padding:0;filter:none}
    </style><div class="home">${mark}<div class="rule">Endless Vigil</div></div>`)
  await page.evaluate(async()=>{
    await document.fonts.ready
    if(!document.fonts.check('600 28px Cinzel')||!document.fonts.check('600 20px Barlow'))
      throw new Error('Title typefaces missing')
  })
  await page.screenshot({path:output+'logo.png',omitBackground:true,clip:{x:0,y:0,width:832,height:314}})
  const hud=readFileSync(root+'Web/hud.js','utf8')
  const shapes=hud.match(/const glyph=\[([\s\S]*?)\n\]/)?.[1].match(/M[^']+/g)
  const svg=hud.match(/export const sigil=i=>'(.*?)'/)?.[1]
  assert.equal(shapes?.length,4)
  assert(svg)
  // White on transparent, tint at draw time to match each wizard's school.
  for(const [i,path] of shapes.entries()){
    await page.setContent(`<!doctype html><style>body{margin:0;background:transparent;color:white}svg{display:block;width:128px;height:128px}</style>${svg}${path}"/></svg>`)
    await page.screenshot({path:output+'sigil'+i+'.png',omitBackground:true,clip:{x:0,y:0,width:128,height:128}})
  }
  for(const name of ['starling','level4','hero0','hero1','hero2','hero3']){
    const data=readFileSync(root+'Web/Art/Selection/'+name+'.webp').toString('base64')
    const ext=name.startsWith('hero')?'png':'jpg'
    const url=await page.evaluate(async({data,ext})=>{
      const image=new Image()
      image.src='data:image/webp;base64,'+data
      await image.decode()
      const canvas=document.createElement('canvas')
      canvas.width=image.naturalWidth
      canvas.height=image.naturalHeight
      canvas.getContext('2d').drawImage(image,0,0)
      return canvas.toDataURL(ext==='jpg'?'image/jpeg':'image/png',.96)
    },{data,ext})
    writeFileSync(output+(name==='starling'?'level3':name)+'.'+ext,Buffer.from(url.split(',')[1],'base64'))
  }
} finally {
  await browser.close()
}
