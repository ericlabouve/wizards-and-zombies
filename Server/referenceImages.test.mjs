import test from 'node:test'
import assert from 'node:assert/strict'
import {referenceImages,validConcept} from './referenceImages.mjs'

const uploads='https://upload.wikimedia.org/wikipedia/commons/thumb/3/30/'
const ray=uploads+'Ray.JPG/500px-Ray.JPG'
const sky=uploads+'Sky.png/500px-Sky.png'
const jpeg=Buffer.from('ffd8ffe000104a46494600010101004800480000ffd9','hex')
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64')
const page=source=>Response.json({query:{pages:[{thumbnail:{source}}]}})
const photo=(bytes=jpeg,type='image/jpeg')=>new Response(bytes,{headers:{'Content-Type':type}})
const data='data:image/jpeg;base64,'+jpeg.toString('base64')
const skyData='data:image/png;base64,'+png.toString('base64')
const link='https://commons.wikimedia.org/wiki/File:'
const article='https://en.wikipedia.org/w/api.php?'
const commons='https://commons.wikimedia.org/w/api.php?'
const results=(...pages)=>Response.json({query:{pages}})
const file=(index,title,thumburl,mime='image/jpeg')=>({index,title:'File:'+title,
  imageinfo:[{url:'https://example.org/original',thumburl,mime,thumbmime:mime}]})
const empty=()=>results({missing:true})

test('only short reviewed concepts can start requests',async()=>{
  assert.equal(validConcept('Blue-green Coral'),true)
  const invalid=[null,{},123,'',' ',' two','ray\n','-ray','ice--blue','a'.repeat(49),
    'send the whole player request here','x=y','https://example.org','file:foo','a@b.c','555-1234']
  let calls=0
  for(const value of invalid){
    assert.equal(validConcept(value),false)
    assert.deepEqual(await referenceImages([value],null,()=>calls++),[])
  }
  for(const input of [undefined,[],'manta ray',{references:['sky']}]){
    assert.deepEqual(await referenceImages(input,null,()=>calls++),[])
  }
  assert.equal(calls,0)
})

test('searches only two reviewed subjects in parallel and returns clean source links and inline bytes',async()=>{
  const calls=[]
  const images=await referenceImages(['Manta ray','aurora borealis','extra'],undefined,(url,options)=>{
    calls.push({url,options})
    if(url===ray)return photo()
    if(url===sky)return photo(png,'image/png')
    if(url.startsWith(commons))return results()
    const title=new URL(url).searchParams.get('titles')
    return page(title==='manta ray'?ray.replace('upload.','thumb.')+'?utm_source=test':sky)
  })
  assert.deepEqual(images,[{concept:'manta ray',url:link+'Ray.JPG',data},
    {concept:'aurora borealis',url:link+'Sky.png',data:skyData}])
  assert.equal(calls.length,6)
  const terms=['manta ray','aurora borealis']
  const params=api=>calls.slice(0,4).filter(({url})=>url.startsWith(api)).map(({url})=>new URL(url).searchParams)
  assert.deepEqual(params(article).map(q=>q.get('titles')),terms)
  assert.deepEqual(params(commons).map(q=>q.get('gsrsearch')),
    terms.map(q=>'intitle:"'+q+'" illustration OR drawing OR sketch OR diagram filetype:bitmap'))
  for(const q of params(commons)){
    assert.equal(q.get('gsrnamespace'),'6')
    assert.equal(q.get('iiurlwidth'),'500')
    assert.equal(q.get('iiurlheight'),'500')
  }
  for(const {url,options} of calls){
    assert.ok(url===ray||url===sky||url.startsWith(article)||url.startsWith(commons))
    assert.equal(options.redirect,'error')
    assert.equal(options.credentials,'omit')
    assert.deepEqual(Object.keys(options.headers).sort(),['Accept','User-Agent'])
    assert.match(options.headers['User-Agent'],/^Nightward\//)
  }
})

test('a relevant sketch, drawing or diagram beats a subject photo even when the article succeeds',async()=>{
  const mock=uploads+'Manta_ray_%C3%A9tude%2C_1922.png/500px-Manta_ray_%C3%A9tude%2C_1922.png'
  for(const title of ['Manta ray sketch.png','Drawing of a manta ray.png','Manta ray diagram.png','Manta ray illustration by X.png']){
    const calls=[]
    const images=await referenceImages(['Manta ray','MANTA RAY'],undefined,url=>{
      calls.push(url)
      if(url.startsWith(article))return page(ray)
      if(url.startsWith(commons))return results(null,
        file(2,'Manta ray.jpg',ray),file(1,'Moon sketch.jpg',ray),
        file(4,title,mock+'?utm_campaign=test','image/png'),file(3,'Manta ray logo illustration.jpg',ray))
      return url===mock?photo(png,'image/png'):photo()
    })
    assert.deepEqual(images,[{concept:'manta ray',url:link+'Manta_ray_%C3%A9tude%2C_1922.png',data:skyData}])
    assert.equal(calls.length,3)
    assert.equal(calls[2],mock)
  }
})

test('article failure leaves the best safe Commons result, ignoring mismatched MIME, original URLs and malformed rows',async()=>{
  const calls=[]
  const images=await referenceImages(['brass clockwork'],undefined,url=>{
    calls.push(url)
    if(url.startsWith(article))throw Error('offline')
    if(url.startsWith(commons))return results(
      file(4,'Brass clockwork drawing.png',sky,'image/png'),file(2,'Brass clockwork sketch.jpg',ray,'image/svg+xml'),
      file(1,'Brass clockwork illustration.jpg','https://example.org/'),{title:{}},file(3,'Brass clockwork drawing.jpg',ray))
    return photo()
  })
  assert.deepEqual(images,[{concept:'brass clockwork',url:link+'Ray.JPG',data}])
  assert.equal(calls.length,3)
  assert.equal(calls[2],ray)
})

test('a subject photo wins over unrelated or ambiguous artwork',async()=>{
  for(const [concept,art] of [
    ['starry night sky','Starry Night - Google Art Project.jpg'],['dandelion seeds','Dandelion seeds MET DP1069.jpg'],
    ['wolf','Zoological sketches by Joseph Wolf - The thylacine.jpg'],['dragon','Crew Dragon drawing.jpg']
  ]){
    const images=await referenceImages([concept],undefined,url=>{
      if(url.startsWith(article))return page(ray)
      if(url.startsWith(commons))return results(file(1,art,sky,'image/png'))
      return url===ray?photo():photo(png,'image/png')
    })
    assert.deepEqual(images,[{concept,url:link+'Ray.JPG',data}])
  }
})

test('when search is busy, retries one shorter article title per missing or ambiguous concept',async()=>{
  const titles=[]
  const images=await referenceImages(['starry night sky','dandelion seeds'],undefined,url=>{
    if(url===ray)return photo()
    if(url===sky)return photo(png,'image/png')
    const title=new URL(url).searchParams.get('titles')
    if(!title)return Response.json({error:{code:'cirrussearch-too-busy-error'}})
    titles.push(title)
    if(title==='starry night sky')return results({pageprops:{disambiguation:''},thumbnail:{source:ray}})
    return title==='night sky'?page(sky):title==='dandelion'?page(ray):empty()
  })
  assert.deepEqual(titles.sort(),['dandelion','dandelion seeds','night sky','starry night sky'])
  assert.deepEqual(images,[{concept:'starry night sky',url:link+'Sky.png',data:skyData},{concept:'dandelion seeds',url:link+'Ray.JPG',data}])
})

test('a broken thumbnail gets one alternative and never more than two download attempts',async()=>{
  for(const valid of [true,false]){
    const calls=[]
    const images=await referenceImages(['ray'],undefined,url=>{
      if(url.startsWith(article))return page(ray)
      if(url.startsWith(commons))return results(file(1,'Ray sketch.png',sky,'image/png'),
        file(2,'Ray beach.jpg',ray.replaceAll('Ray','Last')))
      calls.push(url)
      return valid&&url===ray?photo():new Response('not an image',{status:404})
    })
    assert.deepEqual(calls,[sky,ray])
    assert.deepEqual(images,valid?[{concept:'ray',url:link+'Ray.JPG',data}]:[])
  }
})

test('aliases share a single download and identical pixels are included just once in subject order',async()=>{
  for(const same of [true,false]){
    const calls=[]
    const images=await referenceImages(['ray','manta ray'],undefined,url=>{
      if(url.startsWith(article))return page(same||url.includes('titles=ray')?ray:ray.replaceAll('Ray','Copy'))
      if(url.startsWith(commons))return results()
      calls.push(url)
      return photo()
    })
    assert.equal(calls.length,same?1:2)
    assert.deepEqual(images,[{concept:'ray',url:link+'Ray.JPG',data}])
  }
})

test('no arbitrary URLs, redirects, originals, SVGs or oversized thumbnail requests',async()=>{
  for(const source of [
    'not a URL',ray.replace('https:','http:'),ray.replace('upload.','user@upload.'),
    ray.replace('.org/','.org.invalid/'),ray.replace('.org/','.org:8443/'),ray.replace('/thumb/','/'),
    ray.replaceAll('Ray.JPG','Ray.svg'),ray.replaceAll('Ray','Ray%0Ax'),ray.replaceAll('Ray','Ray%FF'),
    ray.replaceAll('Ray','Ray%23x'),ray.replaceAll('Ray','Ray%25x'),ray.replaceAll('Ray','Ray%5Cx'),ray.replaceAll('Ray','Ray%2Fx'),ray.replace('500px','999px'),
    ray.replace('500px-Ray.JPG','500px-Other.JPG'),ray+'#fragment'
  ]){
    const calls=[]
    assert.deepEqual(await referenceImages(['sky'],undefined,url=>{
      calls.push(new URL(url).hostname)
      return url.startsWith(article)?page(source):results(file(1,'Sky illustration.jpg',source))
    }),[])
    assert.deepEqual(calls,['commons.wikimedia.org','en.wikipedia.org'])
  }
})

test('rejects bad status, bad MIME, invalid signatures, truncated and oversized streams',async()=>{
  for(const result of [
    Response.redirect('https://example.org'),photo(jpeg,'text/html'),photo(png),photo(jpeg.subarray(0,-2)),
    new Response(jpeg,{headers:{'Content-Type':'image/jpeg','Content-Length':'262145'}}),
    photo(new ReadableStream({start(c){c.enqueue(Buffer.alloc(256*1024));c.enqueue(jpeg);c.close()}}))
  ])assert.deepEqual(await referenceImages(['ray'],undefined,url=>url===ray?result:page(ray)),[])
  for(const response of [new Response('error',{status:503}),Response.json({text:'x'.repeat(32768)}),
    new Response('{',{headers:{'Content-Type':'application/json'}})]){
    assert.deepEqual(await referenceImages(['sky'],undefined,()=>response),[])
  }
})

test('one unavailable provider preserves the other result, local timeout returns no bytes',async t=>{
  assert.deepEqual(await referenceImages(['sky','ray'],undefined,url=>{
    if(url.includes('titles=sky'))throw Error('offline')
    return url===ray?photo():page(ray)
  }),[{concept:'ray',url:link+'Ray.JPG',data}])
  const controller=new AbortController()
  t.mock.method(AbortSignal,'timeout',()=>controller.signal)
  let calls=0
  const images=await referenceImages(['sky'],undefined,()=>{
    calls++
    controller.abort()
    return page(sky)
  })
  assert.equal(calls,1)
  assert.deepEqual(images,[])
})

test('caller cancellation stops work before or during a search',async()=>{
  let calls=0
  await assert.rejects(referenceImages(['sky'],AbortSignal.abort(),()=>calls++),{name:'AbortError'})
  const controller=new AbortController()
  const pending=referenceImages(['sky'],controller.signal,(_url,{signal})=>{
    calls++
    return new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true}))
  })
  controller.abort(new Error('player disconnected'))
  await assert.rejects(pending,/player disconnected/)
  assert.equal(calls,2)
})

test('a bare ambiguous creature can resolve to the folklore article without following links',async()=>{
  const titles=[]
  const images=await referenceImages(['phoenix'],undefined,url=>{
    if(url.startsWith(commons))return results(file(1,'Phoenix lander diagram during the mission.png',sky,'image/png'))
    if(url===ray)return photo()
    titles.push(new URL(url).searchParams.get('titles'))
    return titles.length===1?results({pageprops:{disambiguation:''},thumbnail:{source:sky}}):page(ray)
  })
  assert.deepEqual(titles,['phoenix','phoenix (mythology)'])
  assert.deepEqual(images,[{concept:'phoenix',url:link+'Ray.JPG',data}])
})
