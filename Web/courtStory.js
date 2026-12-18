// The seven pearl memories are optional. Make the family connection clear
// even for a party that ran straight to the Crown. All times are game time.
const prior='Bell Prior',girl='Shore child',clock='Last Hour',star='Last Astronomer'
export const testimony={
  beach:[girl,'I was building a castle when the sun stopped.'],
  bells:[girl,'Follow the eclipse. The bell ringer knows my father.'],
  ink:[prior,'The Regent writes the names of the drowned. Take his key.','That book still has a page for you.'],
  glass:[star,'There! Under the glass. Lure it onto the brass.','The floor remembers its footsteps. Watch the cracks.'],
  echo:[girl,'I remember this wave. This time, let the bell ring once.'],
  pilgrim:[clock,'Seven lanterns. All those years, and still they wait.','You brought them all back. Even the little one.'],
  '1in':[prior,'I rang twice for the drowned. Something rang back.', 'He dragged me back by the tongue of my bell.'],
  '1out':[prior,'Follow the rope. My bell is tied to the sea.', 'Cut the rope this time. Let me rest.'],
  sea:[girl,'That second toll was Father. He’s down there.', 'Hear that? Only one bell. You broke his hold.'],
  '2in':[girl,'Sirocco swallowed my last breath. Listen.', 'I can hear my breath rattling in those bones.'],
  '2out':[girl,'I can speak again! Look for the antlers.', 'My breath is mine. Now free the stag.'],
  '3in':[star,'Those antlers hold up an ocean. Mind where you stand.', 'He lashed the sky to its ribs this time.'],
  '3out':[star,'There! Through the roots, before the sea falls!', 'The sky is coming loose. Follow the light!'],
  engine:[star,'You’re inside my clock. The twins turn it.', 'Break the last two teeth in his wheel.'],
  '4in':[star,'One steals a day. The other buys a second.', 'The twins are feeding on their own shadows.'],
  '4out':[star,'You stopped the wheels. Why is it still ticking?', 'Silence. I’d forgotten how it sounded.'],
  '5in':[star,'I promised him a minute to save her. Stand aside.', 'I buried my heart inside this clock. Break it.'],
  '5out':[star,'He keeps drowning her. Every noon. The newt below us holds the ship together.', 'The newt has mended the hull. Split it open. Take me home.'],
  salt:[girl,'That’s my beach, under all that salt.', 'Seven lights. They kept a path open for us.'],
  '6in':[clock,'Her hand was in mine. Give me one more minute.', 'Even now, I can still feel her hand.'],
  '6out':[clock,'I can bring them back. All of them!', 'Go on, little one. I’ll let the minute pass.'],
  winding:[clock,'Rise!'],
  recall:[clock,'Bell ringer. Fetch me the tide.'],
  breath:[girl,'He’s winding them backwards.'],
  bone:[girl,'But only the bones remember.'],
  twins:[clock,'Turn the wheels!'],
  maker:[star,'He’s stolen my hands.'],
  keys:[girl,'Even the key bearers.'],
  hour:[clock,'Just one more minute.'],
  return:[girl,'Father! We’re the shadow over the beach!'],
  spring:[girl,'You let go. Look, Father. The tide’s going out.'],
  woods:[clock,'I’d forgotten the smell of rain.'],
  home:[girl,'It’s one minute past noon.']
}
export const rewind=['winding','recall','breath','bone','twins','maker','keys','hour','return']
const shores=['','The Inverted Sea','The Dead Engine',"Astra’s World"]
const echoes=['The Last Hour','The Bell Prior','Sirocco','Asterion','The Syzygy','The Last Astronomer','The Key Bearers','The Last Hour & Rime','The Salt Wake']
export function sceneLine(d){
  let key,title,t=d[1857]
  const next=d[3413],stage=d[1990],s=d[1850]
  if(next){
    t=d[3414]
    if(next===5){
      const time=t*14,i=time<5?0:time<9?1:2
      key=['spring','woods','home'][i];title=['The thaw','First rain','Astra’s World'][i]
      t=(time-[0,5,9][i])/[5,4,5][i]
    }else if(next===4){
      const time=t*20,i=Math.min(8,Math.floor(time/2))
      key=rewind[i];title=echoes[i];t=(time-i*2)/(i===8?4:2)
    }else{
      key=['','sea','engine','salt'][next];title=shores[next]
    }
  }else if(!d[3281]&&(s===2||s===9||s===7))key=stage+(s===2?'in':'out')
  const lines=testimony[key]
  if(!lines)return
  const [speaker,first,second]=lines
  return {speaker,line:d[3456]&&second?second:first,title,t}
}

// Short memories play under movement. Wait for a quiet beat and never
// displace an attack warning or play a reconnected party the opening again.
export function memoryTrail(){
  const heard=new Set()
  let after=0
  return (d,announce,speak)=>{
    const time=d[10],turn=d[3456]
    if(time<after||d[1850]===4||d[1850]===5||d[3281])return
    const say=id=>{
      if(heard.has(id))return
      const [voice,a,b]=testimony[id],line=turn&&b?b:a
      heard.add(id)
      announce(voice,'“'+line+'”',4.3);speak(voice,line)
      after=time+5
    }
    if(!turn&&d[3412]===0&&time>=3&&time<14)say(time<8?'beach':'bells')
    else if(turn&&d[3458]===d[0]&&d[1850]===0)say('echo')
    else if(d[3412]===2&&d[3427]>0&&d[3427]<7)say('glass')
    else if(d[3412]===3&&d[3457]&&d[0]===d[3457]+2&&d[1990]===5)say('pilgrim')
    else if(d[3262]&&d[3263]!==1)say('ink')
  }
}
