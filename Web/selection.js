import stormflight from './Art/Selection/stormflight.webp'
import starling from './Art/Selection/starling.webp'
import meadow from './adventureMeadowLayout.json'
import abbey from './Art/Selection/level0.webp'
import mountPyre from './Art/Selection/level1.webp'
import grove from './Art/Selection/level2.webp'
import elara from './Art/Selection/hero0.webp'
import orren from './Art/Selection/hero1.webp'
import ivara from './Art/Selection/hero2.webp'
import sable from './Art/Selection/hero3.webp'
import duo01 from './Art/Selection/duo01.webp'
import duo02 from './Art/Selection/duo02.webp'
import duo03 from './Art/Selection/duo03.webp'
import duo12 from './Art/Selection/duo12.webp'
import duo13 from './Art/Selection/duo13.webp'
import duo23 from './Art/Selection/duo23.webp'
import heroes from './magic.json'
import maps from './layouts.json'
const levels=[abbey,mountPyre,grove,starling,stormflight],portraits=[elara,orren,ivara,sable]
const art=document.getElementById('selectionArt'),scene=document.getElementById('selectionLevel'),figure=document.getElementById('selectionHero')
const party=document.getElementById('selectionParty'),pair=document.getElementById('selectionPair')
const captions=[document.getElementById('selectionP1'),document.getElementById('selectionP2')]
const paintings={'01':duo01,'02':duo02,'03':duo03,'12':duo12,'13':duo13,'23':duo23}
let previousMap=-1,previousHero=-1,requestedPair='',revision=0
function showPainting(hero,partner){
  const key=String(Math.min(hero,partner))+Math.max(hero,partner)
  pair.style.transform=hero>partner?'scaleX(-1)':'none'
  pair.dataset.p1=String(hero);pair.dataset.p2=String(partner)
  if(requestedPair===key)return
  requestedPair=key
  const current=++revision
  pair.dataset.painting=key;pair.dataset.ready='pending'
  pair.src=paintings[key]
  pair.decode().then(()=>{
    if(current===revision)pair.dataset.ready='true'
  }).catch(error=>{
    if(current!==revision)return
    requestedPair='';pair.dataset.ready='failed'
    console.error('Could not decode wizard painting',error)
  })
}
export function preview(active,hero,map,partner=-1){
  art.hidden=!active
  document.body.classList.toggle('choosing',active)
  if(!active)return
  if(map!==previousMap){scene.src=levels[map];previousMap=map}
  const primaryPicked=hero>=0&&hero<heroes.length,partnerPicked=partner>=0&&partner<heroes.length
  const duo=primaryPicked&&partnerPicked&&hero!==partner
  const place=map===4?'Storm Peak':map===3?meadow.name:maps[map].name
  const single=primaryPicked?hero:partnerPicked?partner:-1
  party.hidden=!duo;figure.hidden=duo||single<0
  if(!duo){
    if(single>=0&&single!==previousHero){figure.src=portraits[single];previousHero=single}
    art.setAttribute('aria-label',single<0?place:(primaryPicked?'':'Player 2, ')+heroes[single].name+' in '+place)
    return
  }
  if(pair.dataset.p1!==String(hero)||pair.dataset.p2!==String(partner)){
    for(const [i,id] of [hero,partner].entries()){
      captions[i].lastElementChild.textContent=heroes[id].name
      captions[i].style.setProperty('--school',heroes[id].color)
    }
  }
  showPainting(hero,partner)
  art.setAttribute('aria-label','Player 1, '+heroes[hero].name+', and Player 2, '+heroes[partner].name+' in '+place)
}
