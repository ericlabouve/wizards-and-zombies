// Scores for the live ensemble. One character per bar, voiced from bass
// to soprano. F is F# minor, C its dominant, S its parallel major.
// Keeping the pivots F# and C# lets the gameplay bells ring over a cut.
const chord={
  F:[42,49,57,61],D:[38,45,54,61],A:[45,52,61,64],E:[40,47,56,59],
  B:[35,42,50,57],C:[37,44,53,59],M:[37,44,52,59],J:[35,42,51,61],
  T:[38,45,54,59],I:[37,45,52,57],X:[45,49,54,61],G:[43,50,59,62],
  S:[42,49,58,61],U:[37,44,54,61],H:[40,47,55,62]
}

// The Sea Above Us. The opening shore alone shares the recorded 48 bars
// from Tools/arrange-orrery.mjs. On the return the harp changes to 5/8.
const shore=[
  {meter:6,bpm:225,changes:'FDAEBXDCFDIJBFTCDEFITBMCFEDABXTCDEFITBMCFEDMBDCC',
    line:[[57,56,54],[49,54],[52,57,61],[59,56],[54,52,50],[49,54],[54,57,62],[61,56],
      [57,61,66],[64,62],[61,59,57],[54,51],[50,54,57],[61,57],[59,57,54],[53,49],
      [54,57,61],[59,56],[57,56,54],[52,49],[47,50,54],[57,54],[52,56,59],[61,53],
      [54,49],[47],[45,49],[52],[54,52,50],[49],[47,54],[53],
      [54,57,61],[64,59],[61,64,66],[61,57],[59,57,54],[50,54],[52,56,61],[59,56],
      [57,56,54],[52,47],[45,49,54],[52],[50,54,57],[54,50],[49,53,56],[49]]},
  // A suspended, nine-eighth lullaby. The third beat drifts into the
  // next bar. The opening shore's falling answer now turns upward.
  {meter:9,bpm:194,changes:'BTFMDEAFBDEIXTUC',
    line:[[66,68,69],[71,69],[73,69,66],[64],[66,69,73],[71,68],[69,73,76],[73],
      [74,73],[69,66,64],[68,71,76],[73,69],[66,69,73],[71,69],[68,66],[65,61]]},
  // An asymmetric escapement, answered by an ascending brass line.
  {meter:7,bpm:252,changes:'FGFCBDHCFEDMGBCU',
    line:[[54,49],[55,59,62],[61,57],[56,53],[54,57],[61,62],[64,62,59],[56],
      [57,61,66],[64,59],[57,54],[56,52],[55,59,62],[59,54],[53,56],[54]]},
  // A windswept waltz on the salt. Let the ninth ring over D.
  {meter:6,bpm:180,changes:'DAEFTIAEBADEBFUC',
    line:[[69,73,76],[73,69],[68,71,76],[73],[71,69,66],[64,61],[64,69,73],[71],
      [74,73,71],[69,64],[66,69,73],[76,71],[74,71],[69,66],[68,66],[65,61]]}
]
const returnShore=[
  {meter:5,bpm:244,changes:'FDCFBGUCFTEMDBCC',
    line:[[66,61,57],[62,61],[59,56],[57,54],[54,59,62],[67,62],[66,61],[65],
      [69,68,66],[62,59],[64,59,56],[61],[62,57],[59,54],[53,56,61],[65]]},
  {meter:6,bpm:214,changes:'BJEDBMFCTGHEBFMC',
    line:[[59,62,66],[63,59],[64,68,71],[69],[66,62],[64,61],[57,61,66],[65],
      [66,69,71],[67,62],[64,67,71],[68,64],[62,59],[57,54],[56,59],[61]]},
  {meter:8,bpm:282,changes:'CFGFHEBCFDJEBGCU',
    line:[[61,56,53],[54,61],[62,59],[57],[55,59,64],[68,64],[62,59],[56],
      [54,57,61],[62,57],[59,63,66],[64,59],[62,59,54],[55,59],[61,65],[66]]},
  {meter:8,bpm:234,changes:'MFDBXTCEFDJEBGUC',
    line:[[73,71,68],[69,66],[62,66,69],[71],[73,69],[66,62],[65,68,73],[71,68],
      [69,73,78],[76,74],[75,71],[68,64],[66,62],[67,62],[61,66],[65]]}
]

// The downbeat of each challenge takes the pitch of its entry bell.
// Drum accents identify the guardian even before its first windup.
const court=[null,
  {meter:6,bpm:268,hits:[0,1,3],changes:'FDFCBGUCDEFXBTCC',
    line:[[54,49,54],[57,54],[61,57,54],[53],[54,59],[62,59],[56,54],[53]]},
  {meter:7,bpm:271,hits:[0,3,5],changes:'EFBMDEUCBMFDTECC',
    line:[[52,56],[57,61,66],[62,59],[56],[54,57,62],[59,56],[61,66],[65,61]]},
  {meter:9,bpm:304,hits:[0,3,6,7.5],changes:'BDEFBGHCDFETBGUC',
    line:[[59,62,66],[69,66],[64,68,71],[73,69],[66,62],[67,62,59],[55,52],[53,56]]},
  {meter:8,bpm:302,hits:[0,1.5,3,6],changes:'CFEDBFGCCFDEBGUC',
    line:[[61,56,53],[54,57],[64,59],[57,54],[59,62,66],[61,57],[55,59,62],[61]]},
  {meter:7,bpm:314,hits:[0,2,4,5],changes:'FGFCHEBCFTJEBGUC',
    line:[[54,61],[62,59,55],[54,57,61],[65],[64,59],[56,59],[62,59,54],[53]]},
  {meter:12,bpm:360,hits:[0,3,4.5,6,8,10],changes:'CFGFDEBCCFJEBGUC',
    line:[[61,56,53],[54,61,66],[67,62],[61,57,54],[54,57,62],[64,59],[62,59,54],[53,56,61]]}
]

export function movement(d){
  const zone=d[3412]|0,echo=d[3456]>=1,state=d[1850],round=d[1990]|0
  const crossing=d[3413]|0
  if(crossing>=4)return ending(crossing,d[3414])
  if(crossing||d[3281]>0)return null
  if(state===7||state===9)return release(round,state,d[1857],echo)
  if(state>=2&&state<=6&&court[round]){
    const score=court[round]
    return {...score,id:'court'+round+echo,round,echo,bpm:echo?score.bpm*1.12:score.bpm}
  }
  const score=(echo?returnShore:shore)[zone]
  return {...score,id:'shore'+zone+echo,zone,echo,recorded:zone===0&&!echo}
}

// Each player receives the same bar and beat clock. Keep dynamics on
// the note, so a warning can suppress only the busy inner voices.
export function writeBar(score,bar){
  const {meter,changes,line,zone,round,echo}=score
  const k=bar%changes.length,phrase=k%8,pass=Math.floor(bar/changes.length)
  const [root,fifth,third,top]=chord[changes[k]],bass=root>40?root-12:root
  const side=(pass+Math.floor(k/4))%2?1:-1
  const events=[]
  function add(beat,part,key,span,volume,pan=0,accent=false){
    events.push({beat:bar*meter+beat,part,key,span,volume,pan,accent})
  }
  function sing(part,keys,volume,pan,offset=.035){
    const rhythm=keys.length===3?[0,1/3,1/2]:keys.length===2?[0,1/2]:[0]
    keys.forEach((key,i)=>{
      const beat=rhythm[i]*meter,next=(rhythm[i+1]??1)*meter
      add(beat+offset,part,key,next-beat+.17,volume*(i===1?.86:1),pan)
    })
  }
  function run(part,beats,keys,span,volume,accent=false){
    beats.forEach((t,j)=>add(t+.015+.022*(j%2),part,keys[j%keys.length],span,
      volume*(j===0?1:j%2?.76:.89),(j%2?.36:-.43)*side,accent))
  }
  if(score.scene){
    if(bar<changes.length)sceneBar(score,k,add,sing,run)
  }else if(round){
    // In the second cycle reverse the opening call. In the answering
    // eight bars keep the rhythm and chase the bass up through the chord.
    const answer=phrase%2?[top,third]:[third,top,fifth+12]
    const call=k<8?line[k]:answer
    const melody=echo?[...call].reverse():call
    const high=round===2||round===4
    const solo=high?'strings':'horn'
    add(0,'keel',bass,meter+.25,.216)
    if(!(phrase%4))add(.018,'buoy',root,meter+2,.159,-.36*side)
    if(phrase!==7||echo)sing(solo,melody,.231,.21*side)
    if(echo||phrase>=4)sing(high?'horn':'strings',melody.map(p=>p+(high?-12:12)),.14,-.39*side,.114)
    else add(.15,'vowel',third,meter,.14,-.35*side)
    const bassline=echo?[root,fifth,root+12,fifth,third,root+12]:[root,root,fifth,root+12,fifth,third]
    const beats=Array.from({length:meter},(_,j)=>j)
    run('wire',beats,bassline,.92,.19)
    for(const t of score.hits){
      add(t,'hide',t?38:33,t?2.3:3.6,t?.265:.369)
      add(t+.06,round>3?'iron':'rim',t?55:49,1.18,.16,.19*side,true)
    }
    if(round===1&&phrase%2===0)add(3,'buoy',fifth,6,.184,.51)
    if(round===2)run('gut',[.53,2.53,4.53],[top,fifth+12,third+12],2.84,.179)
    if(round===3)add(.71,'glass',top+12,8.43,.164,-.4*side)
    if(round===4||round===6)run('hammer',beats.filter(j=>j%2),[top,third+12,fifth+12],1.88,.127)
    if(round===5)run('press',[.14,4.14],[32,38],2.42,.174)
    if(round===6&&phrase%2===0)add(.26,'vowel',third,11.53,.168,-.372*side)
    if(phrase%4===3)run('rim',[meter-2,meter-1,meter-.5],[55,54,51],.81,.21,true)
    if(echo)run('hammer',beats.map(j=>j+.5),[third+12,top,fifth+12,top+12],1.26,.112,true)
  }else{
    const reply=(Math.floor(k/4)+pass)%4===2
    const phraseNotes=line[k]
    const arpeggio=[root+12,fifth+12,third,top,third+12,top]
    if(score.recorded){
      if(!(phrase%4))add(.037,'buoy',root,11,.168,-.28*side)
      run('gut',pass%2?[0,1,2.5,3.5,5]:[0,1.5,3,4,5],arpeggio,3.87,.159)
      if(!reply)sing('reed',phraseNotes,.146,-.23*side)
    }else{
      add(.028,'keel',bass,meter+.37,zone===1?.182:.205)
      if(phrase!==7)add(.06,zone===2?'wire':'vowel',third,meter+.33,.174,-.36*side)
      const lead=['reed','glass','horn','strings'][zone]
      if(!reply)sing(lead,phraseNotes,.221,.27*side)
      else sing(zone===2?'reed':'strings',[fifth+12,third],.193,.24*side)
      if(zone===0){
        run('gut',[0,1,2,3,4],arpeggio,2.96,.207)
        add(.08,'strings',top,5.5,.136,.43*side)
      }else if(zone===1){
        add(1.26,'strings',fifth,meter-.34,.151,.38*side)
        run('hammer',echo?[0,1,3,4.5]:[.22,3.1,5.98,7.52],[top+12,third+12,fifth+12,top],4.4,.152)
        if(!(phrase%4))add(.083,'buoy',root,meter+3,.204,-.41)
      }else if(zone===2){
        const gears=echo?[0,3,6]:[0,2,4]
        run('wire',gears,[root,fifth,third-12],1.85,.23)
        run('press',gears,[33,38,35],2.24,.233)
        run('iron',gears.map(j=>j+.5),[fifth+12,third,top],1.35,.161)
        if(phrase%2)add(1.51,'glass',top+12,5.6,.14,.47*side)
      }else{
        add(.34,'vowel',top,meter+.53,.168,.42*side)
        run('gut',echo?[0,1.5,3,4,5.5,7]:[0,2,3,4,5],arpeggio,3.98,.192)
        if(phrase%2===0)sing('hammer',phraseNotes,.131,-.38*side,.083)
      }
      if(echo){
        const accents=[[0,3],[0,2.5,4],[0,1.5,3,6],[0,3,4,6.5]][zone]
        run('hide',accents,[34,39,42,38],2.51,.239)
        run('wire',accents,[root,fifth,root+12,fifth],1.31,.178)
      }
    }
    // A skirmish intensifies the accompaniment in place. No key or
    // tempo jump if the Regent arrives in the middle of another wave.
    run('hide',[0,meter/2,meter-1],[34,40,38],2.5,.245,true)
    run('wire',[.5,meter/2+.5,meter-1.5],[fifth,root+12,third],1.39,.151,true)
  }
  return events.sort((a,b)=>a.beat-b.beat)
}

// Film bars are clocked by the snapshot. Six notes in a two-second
// measure give each returning guardian one bar to remember its bell.
function ending(which,progress){
  const heal=which===5
  return {scene:heal?'heal':'rise',id:'film'+which,meter:6,bpm:180,
    changes:heal?'FDJUCSS':'FFEBCFBCUC',
    progress}
}

function release(round,state,progress,echo){
  const duration=state===9?2.8:round===5?6.8:round===6?3:2.1
  const changes=round===5?'USSS':round===6?(echo?'UF':'UC'):'U'
  return {scene:'clear',id:'clear'+round,round,echo,progress,
    meter:6,bpm:360*changes.length/duration,changes}
}

function sceneBar(score,k,add,sing,run){
  const [root,fifth,third,top]=chord[score.changes[k]]
  const bass=root>40?root-12:root
  if(score.scene==='clear'){
    // An open fifth under the clear cue, then the soprano brightens
    // the dawn over the Astronomer's existing F# major peal.
    add(0,'keel',bass,6.3,.163)
    add(.24,'strings',third,5.97,.148,-.37)
    add(.49,'vowel',top,5.7,.128,.38)
    if(score.round===5&&k>0)add(.12,'glass',[0,61,66,70][k],6.43,.116)
    if(score.round===6&&k===1)add(.21,'horn',fifth,5.8,.122)
  }else if(score.scene==='rise'){
    const bell=[49,54,52,59,49,42,47,49,49,49][k]
    add(0,'keel',bass,6.19,.195)
    add(.021,'buoy',bell,6.57,.195,-.18)
    add(.154,'vowel',third,6.08,.178,.35)
    add(.19,'strings',top,6.11,.162,-.32)
    if(k>0){
      add(.016,'hide',34,3.91,.263)
      add(.036,'horn',bell,3.74,.19)
      const pulses=k<4?[3,5]:k<7?[1,2,3,4,5]:[.5,1,1.5,2,2.5,3,3.5,4,4.5,5,5.5]
      run('wire',pulses,[root,fifth,third,root+12],1.02,.174)
      if(k>=7)run('hammer',[0,1.5,3,4.5],[third+12,top+12,top,fifth+12],2.95,.146)
    }
  }else{
    // The opening three notes, now climbing through the raised third.
    // The upper strings sustain across the first tonic; the harp circles
    // them once more and falls quiet before the end card.
    const phrase=[[57,56,54],[54,57,61],[63,66],[68,66],[65,68,73],[70,68,66],[66]]
    const lift=k<2?.72:k===6?.8:1
    add(0,'keel',bass,6.36,.181*lift)
    add(.02,'vowel',third,6.63,.214*lift,-.42)
    add(.16,'strings',top,6.25,.206*lift,.38)
    if(k>=2)add(.27,'strings',fifth,6.41,.146*lift,-.25)
    sing(k<2?'reed':'glass',phrase[k],.225*lift,.17)
    if(k===5){
      add(.004,'buoy',42,11.3,.193)
      add(.14,'horn',54,6.67,.167,-.136)
    }
    if(k<6){
      run('gut',[0,1,2,3,4,5],[root+12,fifth+12,third,top,third+12,top],4.35,.184*lift)
      if(k>=2)run('hammer',[.51,2.5,3.5,5.46],[third+12,top+12,fifth+12,top],4.6,.149*lift)
    }else run('hammer',[0,.4,.86,1.34,1.86],[54,61,66,70,78],6,.167)
  }
}
