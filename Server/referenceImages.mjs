const wikipedia='https://en.wikipedia.org/w/api.php'
const commons='https://commons.wikimedia.org/w/api.php'
const uploads='https://upload.wikimedia.org'
const agent='Nightward/1.0 (personal game server; player-requested art references)'

// Only the reviewer's public visual concepts may cross this boundary.
export function validConcept(value){
  return typeof value==='string'&&value.length<=48&&/^[a-z]+(?:[- ][a-z]+){0,4}$/i.test(value)
}

async function read(request,url,signal,type,limit){
  signal.throwIfAborted()
  const response=await request(url,{
    signal,redirect:'error',credentials:'omit',headers:{'User-Agent':agent,Accept:type}
  })
  const mime=response.headers.get('content-type')?.split(';')[0].trim().toLowerCase()
  if(response.status!==200||response.redirected||mime!==type||Number(response.headers.get('content-length'))>limit){
    await response.body?.cancel()
    throw Error('Unexpected Wikimedia response')
  }
  // Content-Length can be absent or describe the compressed representation.
  const bytes=Buffer.alloc(limit)
  let size=0
  for await(const chunk of response.body){
    signal.throwIfAborted()
    if(size+chunk.length>limit)throw Error('Oversize Wikimedia response')
    bytes.set(chunk,size)
    size+=chunk.length
  }
  return bytes.subarray(0,size)
}

// Both APIs can advertise thumb.wikimedia.org with campaign parameters.
// Keep only a static Commons raster thumbnail path on the fixed upload host.
function thumbnail(source){
  if(typeof source!=='string'||source.length>2048||!URL.canParse(source))return
  const url=new URL(source)
  if((url.origin!==uploads&&url.origin!=='https://thumb.wikimedia.org')||url.username||url.password||url.hash)return
  const path=url.pathname
  if(/%(?:00|25|2f|5c)/i.test(path))return
  const match=/^\/wikipedia\/commons\/thumb\/([a-f0-9])\/\1[a-f0-9]\/([^/]+\.(jpe?g|png))\/([1-9]\d{0,2})px-\2$/i.exec(path)
  if(!match||Number(match[4])>500)return
  let name
  try{name=decodeURIComponent(match[2])}catch{return}
  if(Buffer.byteLength(name)>255||/[\p{C}<>:#?\[\]{}|]/u.test(name))return
  return {src:uploads+path,type:match[3].toLowerCase()==='png'?'image/png':'image/jpeg',
    url:'https://commons.wikimedia.org/wiki/File:'+encodeURIComponent(name)}
}

// The search engine also finds words in captions and credits. Only promote
// art when the filename actually names the subject, e.g. "Manta ray sketch".
// "Crew Dragon drawing" is a poor substitute for the article on dragons.
function rank(title,concept){
  const words=s=>s.toLowerCase().replace(/[^a-z]+/g,' ').trim().replace(/ches\b/g,'ch').replace(/([a-z]{2}[^s ])s\b/g,'$1')
  const name=words(title.slice(5).replace(/\.[^.]*$/,''))
  const subject=words(concept)
  if(!(' '+name+' ').includes(' '+subject+' '))return
  if(/\b(?:logo|flag|emblem|stamp|map|poster|screenshot|cosplay|portrait)\b/.test(name))return
  const art=/\b(?:illustration|drawing|sketch|diagram|painting|watercolou?r|engraving|woodcut|silhouette|tailpiece|anatomy|concept art|line art)\b/g
  const label=name.replace(art,' ').replace(/\b(?:of|the|a|an|line|ink|pencil)\b/g,' ').replace(/ +/g,' ').trim()
  if(art.test(name)&&(label===subject||label.startsWith(subject+' by ')))return 0
  if(name===subject)return 2
  if(name.startsWith(subject+' ')&&name.length<=subject.length+24)return 3
}

async function candidates(concept,signal,request){
  // Leave part of the shared five seconds for the actual downloads, even
  // when one metadata service is slow or offline.
  const deadline=AbortSignal.any([signal,AbortSignal.timeout(2200)])
  async function pages(api,params){
    const search=new URLSearchParams({action:'query',format:'json',formatversion:2,...params})
    const bytes=await read(request,api+'?'+search,deadline,'application/json',32768)
    const result=JSON.parse(bytes.toString())
    if(result?.error||!Array.isArray(result?.query?.pages))throw Error('Missing Wikimedia pages')
    return result.query.pages
  }
  // "redirects" resolves title aliases inside MediaWiki, never HTTP redirects.
  async function article(titles){
    const [page]=await pages(wikipedia,{prop:'pageimages|pageprops',ppprop:'disambiguation',titles,redirects:1,
      piprop:'thumbnail',pithumbsize:500,pilicense:'free'})
    // A bare fantasy subject such as "phoenix" can be a disambiguation
    // page. Try its mythology article once, never an arbitrary linked page.
    if(page?.pageprops?.disambiguation!==undefined){
      if(titles===concept&&!concept.includes(' '))return article(concept+' (mythology)')
      return
    }
    if(page&&!page.missing)return thumbnail(page.thumbnail?.source)
  }
  async function search(){
    const files=await pages(commons,{generator:'search',
      gsrsearch:'intitle:"'+concept+'" illustration OR drawing OR sketch OR diagram filetype:bitmap',
      gsrnamespace:6,gsrlimit:5,prop:'imageinfo',iiprop:'url|mime|thumbmime',iiurlwidth:500,iiurlheight:500})
    const matches=[]
    for(const file of files.slice(0,5)){
      if(typeof file?.title!=='string'||!file.title.startsWith('File:')||!Number.isInteger(file.index))continue
      const info=file.imageinfo?.[0]
      const image=thumbnail(info?.thumburl)
      if(!image||info.mime!==image.type||info.thumbmime!==image.type)continue
      const score=rank(file.title,concept)
      if(score!==undefined)matches.push({image,score,index:file.index})
    }
    return matches
  }
  // Always search for art. A failed search must not discard a good article
  // image, or vice versa. Do not retry a failed or rate-limited article API.
  const [matches,exact]=await Promise.all([search().catch(()=>[]),article(concept).catch(()=>null)])
  if(exact)matches.push({image:exact,score:1,index:0})
  else if(exact!==null&&!matches.length&&concept.includes(' ')){
    // "dandelion seeds" → "dandelion", "starry night sky" → "night sky".
    const detail=/ (?:seeds?|leaves|petals?|wings?|feathers?|scales?|fur|eyes?|tails?|horns?|shells?|texture)$/
    const broader=await article(detail.test(concept)?concept.replace(detail,''):concept.slice(concept.indexOf(' ')+1))
    if(broader)return [broader]
  }
  return matches.sort((a,b)=>a.score-b.score||a.index-b.index).map(item=>item.image)
}

async function download(image,signal,request){
  const bytes=await read(request,image.src,signal,image.type,256*1024)
  if(image.type==='image/jpeg'){
    if(bytes.length<16||bytes.readUIntBE(0,3)!==0xffd8ff||bytes.readUInt16BE(bytes.length-2)!==0xffd9)return
  }else if(bytes.length<57||bytes.toString('hex',0,12)!=='89504e470d0a1a0a0000000d'||
           bytes.toString('ascii',12,16)!=='IHDR'||!bytes.readUInt32BE(16)||!bytes.readUInt32BE(20)||
           bytes.toString('hex',bytes.length-12)!=='0000000049454e44ae426082')return
  return 'data:'+image.type+';base64,'+bytes.toString('base64')
}

export async function referenceImages(queries,signal,request=fetch){
  signal?.throwIfAborted()
  if(!Array.isArray(queries)||!queries.length)return []
  const concepts=new Set(queries.slice(0,2).filter(validConcept).map(q=>q.toLowerCase()))
  const timeout=AbortSignal.timeout(5000)
  const deadline=signal?AbortSignal.any([signal,timeout]):timeout
  const downloads=new Map()
  async function lookup(concept){
    const images=await candidates(concept,deadline,request)
    // One alternative when a thumbnail is broken or too large. Avoid a
    // second request when two subjects resolve to the same Commons file.
    const seen=new Set()
    for(const image of images){
      if(deadline.aborted||seen.size===2)break
      if(seen.has(image.url))continue
      seen.add(image.url)
      if(!downloads.has(image.url)){
        const attempt=images.length>1&&seen.size===1?AbortSignal.any([deadline,AbortSignal.timeout(1800)]):deadline
        downloads.set(image.url,download(image,attempt,request).catch(()=>null))
      }
      const data=await downloads.get(image.url)
      if(data)return {concept,url:image.url,data}
    }
  }
  const results=await Promise.all([...concepts].map(q=>lookup(q).catch(()=>null)))
  signal?.throwIfAborted()
  return results.filter((item,index)=>item&&(!index||item.data!==results[0]?.data))
}
