// Tempest, 188 BPM. The fiddle vaults a fourth, then dives back through
// the same notes. Horns answer over a half-time passage before the reprise.
export function arrangeTempest(voice,bed,drums){
  const Dm=[38,41,45], Bb=[34,38,41], F=[41,45,48], C=[36,40,43]
  const Gm=[31,34,38], A=[33,37,40]
  // Each gesture pairs a chord with [beat, MIDI pitch, duration] notes.
  const flight=[
    [Dm,[0,69,.4],[.5,74,.84],[1.5,76,.38],[2,77,.94],[3,76,.4],[3.5,74,.4]],
    [Bb,[0,77,1.36],[1.5,74,.86],[2.5,70,.39],[3,69,.36],[3.5,70,.42]],
    [F,[0,72,.42],[.5,77,.85],[1.5,79,.4],[2,81,1.36],[3.5,77,.39]],
    [C,[0,76,.86],[1,74,.36],[1.5,72,1.31],[3,67,.39],[3.5,69,.4]],
    [Dm,[0,69,.4],[.5,74,.84],[1.5,76,.38],[2,77,.88],[3,81,.86]],
    [Bb,[0,82,1.42],[1.5,81,.4],[2,77,.9],[3,74,.81]],
    [Gm,[0,79,.89],[1,77,.41],[1.5,74,.87],[2.5,70,.41],[3,67,.79]],
    [A,[0,69,.9],[1,73,.34],[1.5,76,1.21],[3,73,.41],[3.5,69,.41]]
  ]
  const pursuit=[
    [Gm,[0,74,.43],[.5,79,.86],[1.5,81,.38],[2,82,.88],[3,81,.4],[3.5,79,.42]],
    [Dm,[0,81,1.37],[1.5,77,.85],[2.5,74,.4],[3,72,.38],[3.5,74,.43]],
    [Bb,[0,70,.4],[.5,74,.85],[1.5,77,.4],[2,82,1.36],[3.5,81,.4]],
    [A,[0,76,.81],[1,73,.4],[1.5,69,1.27],[3,73,.38],[3.5,76,.4]],
    [Dm,[0,77,.85],[1,76,.38],[1.5,74,.84],[2.5,69,.38],[3,74,.87]],
    [F,[0,72,.85],[1,77,.4],[1.5,81,1.35],[3,79,.43],[3.5,77,.43]],
    [C,[0,79,.84],[1,76,.4],[1.5,72,.86],[2.5,67,.38],[3,72,.78]],
    [A,[0,73,1.37],[1.5,76,.43],[2,81,1.4]]
  ]
  const ascent=[
    [Bb,[0,70,1.4],[1.5,77,2.26]],
    [C,[0,76,1.83],[2,72,.85],[3,76,.8]],
    [Dm,[0,77,1.35],[1.5,76,.38],[2,74,1.8]],
    [F,[0,72,1.33],[1.5,77,.89],[2.5,81,1.3]],
    [Gm,[0,79,1.84],[2,74,.83],[3,79,.82]],
    [Bb,[0,82,1.41],[1.5,81,.43],[2,77,1.77]],
    [A,[0,76,.91],[1,79,.9],[2,81,1.8]],
    [A,[0,76,.8],[1,73,.85],[2,69,.85],[3,73,.37],[3.5,76,.4]]
  ]
  const score=[...flight,...pursuit,...ascent,...flight.slice(0,7),
    [A,[0,69,.89],[1,73,.39],[1.5,76,.84],[2.5,79,.38],[3,76,.41],[3.5,73,.4]]]
  for(const [bar,[[root,third,fifth],...line]] of score.entries()){
    const lift=bar>=16&&bar<24,finale=bar>=24,fill=bar%4===3
    const play=(type,at,pitch,len,gain)=>voice(bed,type,bar*4+at,pitch,len,gain)
    const hit=(type,at,len,gain,pitch=38)=>voice(drums,type,bar*4+at,pitch,len,gain)
    for(const [at,pitch,len] of line){
      play('fiddle',at,pitch,len,lift?.091:.157)
      play('horn',at+.014,pitch-12,len*.98,lift?.192:finale?.147:.105)
      if(lift)play('horn',at+.026,pitch-24,len*.98,.085)
    }

    // Offbeat bass leaves room for the downbeat kick. Keep the bass
    // roots in the C1 to B1 octave as the chord changes.
    const bass=root>=36?root-12:root
    play('reese',.12,bass,lift?3.65:1.24,.155)
    if(!lift){
      play('reese',1.5,bass,.69,.135)
      play('reese',2.45,bass,.48,.138)
      play('reese',3,fifth-12,.8,.12)
    }
    const strings=[root,root+12,fifth,third+12,root+12,fifth,fifth+12,third+12]
    for(const [i,note] of strings.entries()){
      const at=i/2,accent=i===0||i===3||i===6
      play('spiccato',at,note,accent?.47:.36,accent?.184:.127)
      if((bar>=8&&!lift)||bar===23){
        play('spiccato',at+.25,(i%2?fifth:root)+12,.23,i%2?.089:.063)
      }
      if(finale&&accent)play('cittern',at+.018,note+12,.77,.071)
    }
    if(lift){
      play('bow',0,third+12,4,.102)
      play('bow',0,fifth+12,4,.083)
    }
    if(bar%4===0){
      play('iron',0,root+36,2.6,.053)
      hit('crash',0,3.5,bar%8===0?.235:.138)
    }

    const kicks=lift?[0,1.5,3.5]:bar%2?[0,.75,2.5]:[0,1.5,2.75]
    for(const at of kicks)hit('kick',at,.79,at===0?.57:.51)
    if(finale&&!fill)hit('kick',3.5,.65,.46)
    for(const at of lift?[2]:[1,3])hit('snare',at,.69,.45)
    if(!lift&&!fill)hit('snare',bar%2?1.75:3.75,.32,.116)
    for(let i=0;i<8;i++){
      hit('hats',i/2,i%2?.36:.21,i%2?.151:.084)
      if((finale||bar%8===7)&&i%2)hit('hats',i/2+.25,.19,.07)
    }
    if(lift||bar%2===0){
      for(const at of [0,1.5,3])hit('warDrum',at,.91,at===0?.214:.149,at===3?41:36)
    }
    if(fill){
      for(let i=0;i<4;i++)hit('skin',3+i/4,.36,.133+i*.024,54-i*3)
      if(bar%8===7){
        for(let i=0;i<4;i++)hit('snare',2+i/4,.32,.11+i*.047)
        hit('warDrum',3.5,.92,.247,33)
      }
    }
  }
}
