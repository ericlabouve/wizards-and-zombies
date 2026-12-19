// Personal loopback pilot only. No Codex files, browser tokens or API keys.
import {createHash,createPublicKey,randomBytes,randomUUID,verify} from 'node:crypto'
import {mkdir,readFile,writeFile,rename,unlink} from 'node:fs/promises'
import {createServer as callbackServer} from 'node:http'
import {once} from 'node:events'
import {homedir} from 'node:os'
import {join} from 'node:path'
import {createServer} from '../Server/server.mjs'
import {planAccess} from '../Server/pilot.mjs'
import {planModels} from '../Server/generationSettings.mjs'
import {matchesClient} from './personalAudience.mjs'
import {nativeWorkshop} from './nativeWorkshop.mjs'
import {personalLibrary} from './personalLibrary.mjs'
import {createVerifier} from '../Server/password.mjs'

const issuer='https://auth.openai.com',resource='https://api.openai.com/v1'
const host='127.0.0.1',origin='http://'+host+':8427'
const dir=join(homedir(),'.nightward')
const random=()=>randomBytes(32).toString('base64url')
const check=ok=>{if(!ok)throw Error('ChatGPT authorization failed or no eligible models are available.')}
async function json(url,options){
  const result=await fetch(url,{...options,redirect:'error',signal:AbortSignal.timeout(12000)})
  check(result.ok)
  return result.json()
}
async function read(name){
  try{return await readFile(join(dir,name),'utf8')}catch(e){if(e.code!=='ENOENT')throw e}
}
let browserResponse
async function authorize(){
  await mkdir(dir,{recursive:true,mode:0o700})
  const id=await read('host')
  const ext_agent_host_id=id||'urn:uuid:'+randomUUID()
  if(!id)await writeFile(join(dir,'host'),ext_agent_host_id,{flag:'wx',mode:0o600})
  const existing=JSON.parse(await read('registration')||'null')
  const state=random(),nonce=random(),code_verifier=random()
  const discovery=await json(issuer+'/.well-known/openid-configuration')
  check(discovery.issuer===issuer)
  for(const key of ['authorization_endpoint','token_endpoint','jwks_uri','revocation_endpoint'])
    check(new URL(discovery[key]).origin===issuer)
  const callback=callbackServer()
  callback.listen(0,host)
  await once(callback,'listening')
  const authority=host+':'+callback.address().port
  const redirect_uri='http://'+authority+'/auth/callback'
  const query=new URLSearchParams({
    client_id:existing?.client_id||'dynamic_agent_client',...(!existing&&{agent_name_hint:'Nightward'}),
    ext_agent_host_id,response_type:'code',redirect_uri,resource,
    scope:'openid profile email offline_access resource.invoke chatgpt.tokens.use.direct',
    state,nonce,code_challenge_method:'S256',code_challenge:createHash('sha256').update(code_verifier).digest('base64url')
  })
  console.log('Sign in with ChatGPT in a browser on this computer. Using ChatGPT plan. Check app credit permissions at https://chatgpt.com/settings/usage before casting. Keep the sign-in link private.')
  const start='/start/'+randomUUID(),binding=random()
  const cookie='nightward-signin='+binding
  const path='; Path=/auth/callback; HttpOnly; SameSite=Lax'
  const seconds=20*60
  console.log('Open within 20 minutes: http://'+authority+start)
  const params=await new Promise((resolve,reject)=>{
    const timeout=setTimeout(()=>reject(Error('Sign-in expired. Restart npm run personal.')),seconds*1000)
    callback.on('request',(req,res)=>{
      res.setHeader('Cache-Control','no-store')
      res.setHeader('Referrer-Policy','no-referrer')
      res.setHeader('Content-Security-Policy',"default-src 'none'; frame-ancestors 'none'")
      if(req.method!=='GET'||req.headers.host!==authority||browserResponse)return res.writeHead(400).end()
      if(req.url===start){
        res.setHeader('Set-Cookie',cookie+path+'; Max-Age='+seconds)
        return res.writeHead(302,{Location:discovery.authorization_endpoint+'?'+query}).end()
      }
      const url=new URL(req.url,redirect_uri)
      if(url.pathname!=='/auth/callback'||url.searchParams.get('state')!==state||
         !(req.headers.cookie||'').split(/;\s*/).includes(cookie))
        return res.writeHead(400).end('Open the original sign-in link in this browser.')
      clearTimeout(timeout)
      browserResponse=res
      resolve(url.searchParams)
    })
  }).finally(()=>callback.close())
  const client_id=params.get('client_id')||existing?.client_id
  check(!params.has('error')&&params.get('code')&&client_id&&client_id!=='dynamic_agent_client'&&
    (!existing||existing.client_id===client_id)&&(!params.has('iss')||params.get('iss')===issuer))
  const exchange=fields=>json(discovery.token_endpoint,{method:'POST',body:new URLSearchParams({client_id,resource,...fields})})
  let token=await exchange({grant_type:'authorization_code',code:params.get('code'),code_verifier,redirect_uri})
  const decode=s=>JSON.parse(Buffer.from(s,'base64url'))
  const [header,body,signature,...extra]=token.id_token.split('.')
  const {kid,alg}=decode(header)
  check(!extra.length&&alg==='RS256'&&kid)
  const {keys}=await json(discovery.jwks_uri)
  const key=keys.find(k=>k.kid===kid&&k.kty==='RSA'&&(!k.use||k.use==='sig'))
  check(key&&verify('RSA-SHA256',Buffer.from(header+'.'+body),createPublicKey({key,format:'jwk'}),Buffer.from(signature,'base64url')))
  const claims=decode(body)
  check(claims.iss===issuer&&claims.sub&&(!existing||claims.sub===existing.sub)&&claims.nonce===nonce&&claims.exp>Date.now()/1000)
  if(!matchesClient(claims,client_id)){
    const audience=Array.isArray(claims.aud)?claims.aud:[claims.aud]
    const party=claims.azp===undefined?'absent':claims.azp===client_id?'matched':'mismatched'
    throw Error('ID token client check failed. Audience count '+audience.length+', includes client '+audience.includes(client_id)+', authorized party '+party+'.')
  }
  check(token.scope?.split(' ').includes('chatgpt.tokens.use.direct')&&token.access_token&&token.expires_in>0)
  if(!existing)await writeFile(join(dir,'registration'),JSON.stringify({client_id,sub:claims.sub}),{mode:0o600,flag:'wx'})
  // Keep the rotating session in memory only. The server never receives an ID or refresh token.
  let expires=Date.now()+token.expires_in*1000,pending
  const personalPlan=async()=>{
    if(Date.now()>expires-60000){
      check(token.refresh_token)
      pending??=exchange({grant_type:'refresh_token',refresh_token:token.refresh_token}).then(fresh=>{
        check(fresh.access_token&&fresh.expires_in>0&&(!fresh.scope||fresh.scope.split(' ').includes('chatgpt.tokens.use.direct')))
        token={...token,...fresh}
        expires=Date.now()+fresh.expires_in*1000
      }).finally(()=>{pending=null})
      await pending
    }
    return token.access_token
  }
  const revoke=async()=>{
    if(token.refresh_token)await fetch(discovery.revocation_endpoint,{method:'POST',redirect:'error',signal:AbortSignal.timeout(4000),
      body:new URLSearchParams({client_id,token:token.refresh_token,token_type_hint:'refresh_token'})})
  }
  try{
    const catalog=await json(resource+'/models',{headers:{Authorization:'Bearer '+await planAccess(personalPlan)}})
    const generationModels=planModels(catalog)
    check(generationModels.length)
    return {personalPlan,revoke,generationModels}
  }catch(error){await revoke();throw error}
}

const html=await readFile(new URL('../Play Nightward.html',import.meta.url))
const password=random()
const ticket=random(),ticketPath=join(dir,'native-ticket')
async function retire(){
  try{if(await readFile(ticketPath,'utf8')===ticket)await unlink(ticketPath)}catch{}
}
let game,session
try{
  session=await authorize()
  const {personalPlan,generationModels}=session
  const spellLibrary=personalLibrary(join(dir,'god-mode-spells.json'))
  const native=nativeWorkshop({library:spellLibrary,dir,models:generationModels,ticket,origin})
  game=createServer({origin,verifier:await createVerifier(password),html,personalPlan,generationModels,native,spellLibrary,deviceFile:join(dir,'personal-devices.json')})
  game.listen(8427,host)
  await once(game,'listening')
  const temp=ticketPath+'.'+randomUUID()
  await writeFile(temp,ticket,{mode:0o600,flag:'wx'})
  await rename(temp,ticketPath)
  // Commit a local page before navigating. A cross-site redirect alone
  // would withhold the Strict game cookie on the first request.
  game.rememberPersonalBrowser(browserResponse)
  const target=origin+'/personal'
  browserResponse.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Connection':'close'})
  browserResponse.end('<!doctype html><title>Nightward</title><meta http-equiv="refresh" content="0;url='+target+'"><a href="'+target+'">Open God Mode</a>')
}catch(error){
  if(browserResponse&&!browserResponse.headersSent)browserResponse.writeHead(500).end('Nightward could not finish sign-in. Check the personal launcher and try again.')
  game?.close()
  await retire()
  if(session)await session.revoke()
  throw error
}
console.log('Open',origin,'on this computer. Temporary game password',password)
console.log('Enable God Mode in Settings. Press Ctrl+C here to disconnect your plan.')
for(const signal of ['SIGINT','SIGTERM'])process.once(signal,async()=>{game.close();await retire();try{await session.revoke()}finally{process.exit()}})
