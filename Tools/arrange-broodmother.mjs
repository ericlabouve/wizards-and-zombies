// When the Mountain Takes Wing. The four-bar horn call moves from D minor
// through its flattened second, then returns above a doubled string ostinato.
export function arrangeBroodmother(voice,bed,drums){
  const chords=[
    [38,41,45],[39,43,46],[34,38,41],[33,37,40],
    [38,41,45],[31,34,38],[39,43,46],[33,37,40],
    [34,38,41],[36,40,43],[38,41,45],[33,37,40],
    [31,34,38],[39,43,46],[33,37,40],[33,37,40]
  ]
  // Start beat, pitch, length in beats. Leave breaths between the brass calls.
  const melody=[
    [[0,62,1.38],[1.5,63,.32],[2,62,.62],[3,57,.83]],
    [[.5,58,1.33],[2,67,1.49]],
    [[0,65,.82],[1,62,.4],[1.5,60,.35],[2,58,1.58]],
    [[0,57,1.14],[1.5,61,.35],[2,64,.88],[3.5,61,.41]],
    [[0,62,1.16],[1.5,69,.45],[2,70,1.57]],
    [[0,67,.86],[1,65,.81],[2,62,1.55]],
    [[.5,63,.7],[1.5,67,.37],[2,70,.61],[3,67,.67]],
    [[0,64,.82],[1,61,.68],[2,57,1.48]],
    [[0,70,1.38],[1.5,69,.34],[2,65,1.6]],
    [[0,67,1.24],[1.5,72,1.97]],
    [[0,69,.88],[1,65,.38],[1.5,64,.38],[2,62,1.58]],
    [[0,61,.84],[1,64,.8],[2.5,69,1.12]],
    [[0,67,.86],[1.5,70,.37],[2,74,1.6]],
    [[0,75,1.30],[1.5,70,.38],[2,67,1.62]],
    [[0,69,1.45],[2,64,.83],[3,67,.67]],
    [[0,64,.68],[1,61,.66],[2.5,57,.38],[3,61,.81]]
  ]
  for(let bar=0;bar<32;bar++){
    const phrase=bar%16,section=Math.floor(bar/8)
    const [root,third,fifth]=chords[phrase]
    const play=(track,instrument,t,pitch,length,gain)=>voice(track,instrument,4*bar+t,pitch,length,gain)
    const pulse=[root,root+12,fifth+12,root+12,third+12,root+12,fifth,root+12]
    for(let n=0;n<pulse.length;n++){
      const offset=n*.5,accent=n===0||n===3||n===6
      play(bed,'spiccato',offset,pulse[n],accent?.39:.28,accent?.175:.119)
      if(section===1||section===3){
        play(bed,'fiddle',offset+.01,pulse[n]+12,.19,n%2===1?.059:.034)
        if(n===6||n===7)play(bed,'spiccato',offset+.255,third+12,.16,.056)
      }
    }
    play(bed,'roundbass',0,root-12,1.31,.19)
    play(bed,'roundbass',2,fifth-12,1.18,.145)
    for(const [at,pitch,length] of melody[phrase]){
      play(bed,section===2?'fiddle':'horn',at,pitch,length,section===2?.177:.199)
      if(section!==2)play(bed,'horn',at+.014,pitch-12,length*.97,.102)
      if(section===3)play(bed,'fiddle',at+.017,pitch+12,length*.93,.071)
    }
    if(section===1||section===2){
      play(bed,'bow',0,third+12,1.9,.086)
      play(bed,'bow',2,fifth+12,1.91,.080)
    }
    if(bar%4===0)play(bed,'iron',0,root+24,2.1,.045)
    const drumBeats=bar%2===0?[0,1.5,2.75,3.5]:[0,1.75,2.5,3]
    for(const [i,at] of drumBeats.entries()){
      play(drums,'warDrum',at,(i===0?33:39)+(bar%4===3?2:0),.94,i===0?.37:.256)
    }
    for(const at of [.5,1,2,3.5])play(drums,'skin',at,at===2?53:49,.43,at===2?.177:.106)
    if(section>=1)for(let i=0;i<8;i++)play(drums,'shaker',i*.5,81,.26,i%2?.092:.042)
    if(bar%4===3){
      for(let n=0;n<3;n++)play(drums,'skin',3+n/3,50-2*n,.34,.12+n*.035)
      if(section===3)play(drums,'iron',3.5,74,.75,.074)
    }
  }
}
