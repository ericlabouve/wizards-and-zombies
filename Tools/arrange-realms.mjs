// Each pair specifies a MIDI note and its length in eighth notes. A negative
// pitch leaves a rest. The last eight bars reprise the tune with a new counterline.
export const realms=[
  {
    name:'vesper',title:'Bells at First Light',bpm:132,meter:4,lead:'fiddle',reply:'whistle',
    harmony:[[50,54,57],[48,52,55],[43,47,50],[45,49,52],[50,54,57],[43,47,50],[45,49,52],[50,54,57],
             [47,50,54],[43,47,50],[50,54,57],[45,49,52],[43,47,50],[48,52,55],[45,49,52],[50,54,57]],
    tune:[
      [69,1,74,2,73,1,74,1,78,2,76,1], [72,2,67,1,69,1,72,2,76,2],
      [71,1,74,1,79,2,78,1,74,1,71,2], [73,3,69,1,64,2,67,2],
      [69,1,74,2,73,1,74,1,78,2,81,1], [79,3,78,1,74,2,71,2],
      [73,1,76,1,81,2,79,1,76,1,73,2], [74,4,-1,2,69,1,73,1],
      [78,2,76,1,74,1,71,3,73,1], [74,2,71,1,69,1,67,2,71,2],
      [69,1,74,1,78,2,81,3,78,1], [76,2,73,1,69,1,64,2,69,2],
      [71,2,74,1,79,1,83,3,81,1], [79,2,76,2,72,1,74,1,76,2],
      [73,2,69,1,73,1,76,1,81,1,79,2], [78,2,74,3,-1,1,67,1,69,1]]
  },
  {
    name:'cinder',title:'The Bellows Hop',bpm:146,meter:4,swing:.15,lead:'cittern',reply:'fiddle',
    harmony:[[43,46,50],[46,50,53],[48,52,55],[43,46,50],[51,55,58],[53,57,60],[38,42,45],[43,46,50],
             [48,52,55],[43,46,50],[46,50,53],[53,57,60],[51,55,58],[48,52,55],[38,42,45],[43,46,50]],
    tune:[
      [-1,1,67,1,70,1,74,2,70,1,67,2], [65,1,70,1,74,2,77,1,74,2,70,1],
      [72,2,76,1,79,2,76,1,72,2], [74,1,70,1,67,3,-1,1,65,1,66,1],
      [67,1,70,1,75,2,79,2,77,1,75,1], [77,2,72,1,69,1,65,2,69,2],
      [69,1,74,1,78,2,81,1,78,1,74,2], [79,3,74,1,70,2,67,2],
      [72,3,74,1,76,1,79,1,76,2], [74,2,70,1,67,1,62,2,67,2],
      [70,3,74,1,77,1,82,1,77,2], [81,2,77,1,72,1,69,3,72,1],
      [79,2,75,1,70,1,67,2,70,2], [76,1,72,1,67,2,64,2,67,2],
      [66,1,69,1,74,2,78,1,74,1,69,2], [67,3,-1,1,62,1,65,1,66,2]]
  },
  {
    name:'moonwell',title:'Foxfire Jig',bpm:165,meter:3,lead:'whistle',reply:'fiddle',
    harmony:[[43,47,50],[38,42,45],[40,43,47],[48,52,55],[43,47,50],[45,48,52],[38,42,45],[43,47,50],
             [48,52,55],[43,47,50],[45,48,52],[38,42,45],[40,43,47],[48,52,55],[38,42,45],[43,47,50]],
    tune:[
      [71,1,74,1,79,1,78,1,74,1,71,1], [69,2,74,1,78,2,76,1],
      [71,1,76,1,79,1,83,2,81,1], [79,2,76,1,72,2,69,1],
      [71,1,74,1,79,1,83,1,81,1,79,1], [76,2,72,1,69,2,71,1],
      [74,1,76,1,78,1,81,1,78,1,74,1], [79,3,67,2,69,1],
      [72,3,76,2,79,1], [83,2,81,1,79,1,74,1,71,1],
      [72,2,76,1,81,2,79,1], [78,3,74,2,69,1],
      [71,1,76,1,79,1,83,1,86,1,83,1], [84,2,79,1,76,1,72,1,69,1],
      [74,1,78,1,81,1,86,1,81,1,78,1], [79,3,-1,1,74,1,69,1]]
  },
  {
    name:'reliquary',title:'The Lantern Thief',bpm:147,meter:3,lead:'reedpipe',reply:'cittern',
    harmony:[[50,53,57],[46,50,53],[43,46,50],[45,49,52],[50,53,57],[48,52,55],[45,49,52],[50,53,57],
             [53,57,60],[48,52,55],[46,50,53],[45,49,52],[43,46,50],[46,50,53],[45,49,52],[50,53,57]],
    tune:[
      [69,1,74,1,77,3,76,1], [74,2,70,1,65,1,70,2],
      [67,1,70,1,74,3,77,1], [76,2,73,2,69,2],
      [69,1,74,1,77,1,81,2,79,1], [76,2,72,1,67,1,72,2],
      [73,1,76,1,79,2,76,1,73,1], [74,3,-1,1,64,1,67,1],
      [69,2,72,1,77,2,81,1], [79,2,76,1,72,2,67,1],
      [70,2,74,1,77,1,82,2], [81,2,76,1,73,2,69,1],
      [70,1,74,1,79,3,77,1], [77,2,74,1,70,2,65,1],
      [64,1,69,1,73,1,76,1,79,2], [77,2,74,2,67,1,69,1]]
  },
  {
    name:'starling',title:'Over the Starling Stile',bpm:136,meter:4,lead:'woodflute',reply:'cittern',
    harmony:[[45,49,52],[42,45,49],[50,54,57],[52,56,59],[45,49,52],[50,54,57],[47,50,54],[52,56,59],
             [42,45,49],[50,54,57],[45,49,52],[52,56,59],[47,50,54],[50,54,57],[52,56,59],[45,49,52]],
    tune:[
      [-1,1,69,1,73,2,76,3,73,1], [78,2,76,1,73,1,69,2,66,2],
      [69,1,74,1,78,2,81,2,78,1,76,1], [76,3,71,1,68,2,-1,2],
      [-1,1,69,1,73,2,76,2,80,1,81,1], [78,3,74,1,69,2,66,2],
      [71,2,74,1,78,1,74,3,71,1], [68,2,71,2,76,3,-1,1],
      [73,2,69,1,66,1,69,2,73,2], [74,3,78,1,76,1,74,1,69,2],
      [73,1,76,1,81,2,80,1,76,1,73,2], [71,2,68,2,64,2,-1,2],
      [66,1,71,1,74,2,78,2,74,2], [74,1,76,1,78,2,81,2,83,2],
      [80,3,76,1,71,1,68,1,71,2], [73,2,69,3,-1,1,64,1,68,1]]
  }
]

export function arrangeRealm(score,voice,bed,drums){
  const {name,meter,tune,harmony,swing=0}=score
  for(let bar=0;bar<24;bar++){
    const phrase=bar%16,at=bar*meter,bridge=bar>=8&&bar<16,final=bar>=16
    const [root,third,fifth]=harmony[phrase],parts=tune[phrase]
    const swung=eighths=>eighths*.5+(eighths%2?swing:0)
    const play=(stem,instrument,offset,note,length,volume)=>voice(stem,instrument,at+offset,note,length,volume)
    let eighth=0
    for(let i=0;i<parts.length;i+=2){
      const note=parts[i],span=parts[i+1],offset=swung(eighth)
      const length=(swung(eighth+span)-offset)*.9
      if(note>=0){
        const instrument=bridge?score.reply:score.lead
        const velocity=(eighth===0||eighth===3&&name==='moonwell'?1:.90)*(span>=3?1.05:1)
        play(bed,instrument,offset,note,length,.174*velocity)
        if(final&&span>=2)play(bed,score.reply,offset+.025,note-12,length*.96,.058)
      }
      eighth+=span
    }
    if(eighth!==meter*2)throw Error(name+' bar '+(bar+1)+' has '+eighth+' eighth notes')

    if(name==='vesper'){
      for(const [offset,pitch] of [[0,root],[2,fifth]])play(bed,'roundbass',offset,pitch-12,.93,.18)
      for(const offset of [.5,1.5,2.5,3.5]){
        play(bed,'lute',offset,offset%2<1?third+12:fifth+12,.42,.117)
        play(bed,'lute',offset+.026,root+12,.36,.065)
      }
      if(bar%4===0||bar%4===3)play(bed,'bell',bar%4===0?0:3,fifth+24,1.24,.058)
      for(const offset of [0,1,2,3,3.5])play(drums,offset%2===0?'skin':'shaker',offset,offset%2===0?39:83,.44,offset%2===0?.23:.095)
    }else if(name==='cinder'){
      for(const [offset,pitch] of [[0,root],[1+swing,root+12],[2,fifth],[3.5+swing,bar%2?third:fifth]]){
        play(bed,'roundbass',offset,pitch-12,.65,.205)
      }
      for(const offset of [1,3]){
        play(bed,'lute',offset,third+12,.38,.116)
        play(bed,'lute',offset+.023,fifth+12,.45,.095)
      }
      for(const [offset,instrument,pitch,gain] of [[0,'skin',35,.27],[1,'hammer',64,.17],[1.5+swing,'shaker',80,.085],[2,'skin',41,.22],[2.5+swing,'skin',46,.12],[3,'hammer',67,.145],[3.5+swing,'shaker',80,.10]])
        play(drums,instrument,offset,pitch,.47,gain)
    }else if(name==='moonwell'){
      play(bed,'roundbass',0,root-12,1.3,.18)
      play(bed,'roundbass',1.5,fifth-12,1.05,.13)
      const harp=[root,third,fifth,root+12,fifth,third]
      for(let n=0;n<6;n++)play(bed,'lute',n*.5,harp[n]+12,.91,n%3===0?.114:.087)
      for(const offset of [0,1.5])play(drums,'skin',offset,offset?44:39,.61,offset?.16:.24)
      for(const offset of [.5,1,2,2.5])play(drums,'shaker',offset,80,.28,offset===1||offset===2.5?.114:.068)
    }else if(name==='starling'){
      play(bed,'roundbass',0,root-12,1.3,.15)
      play(bed,'roundbass',2,fifth-12,.93,.105)
      const picking=[root, fifth, third+12, fifth, root+12, third, fifth, third+12]
      for(let i=0;i<8;i++)play(bed,'lute',i*.5+(i%2?.035:0),picking[i]+12,.62,i%2?.076:.095)
      // The flute leaves a breath at the phrase endings. A two-note horn
      // response sits beneath it at the stile and the return to the meadow.
      if(bar%4===3){
        play(bed,'horn',2.48,third+12,.64,.058)
        play(bed,'horn',3.23,fifth+12,.55,.046)
      }
      for(const at of [0,2.5])play(drums,'skin',at,at===0?45:49,.42,at===0?.17:.109)
      for(const at of [.53,1.52,2.53,3,3.53])play(drums,'shaker',at,84,.2,at===3?.068:.045)
      play(drums,'wood',1,76,.19,.064);play(drums,'wood',3,81,.16,.05)
    }else{
      play(bed,'roundbass',0,root-12,1.14,.198)
      play(bed,'lute',1,third+12,.40,.115)
      play(bed,'lute',1.024,fifth+12,.4,.073)
      play(bed,'lute',2,fifth+12,.45,.105)
      if(bar%2===1)play(bed,'bell',2.5,root+24,.78,.06)
      for(const offset of [0,1,2,2.5])play(drums,offset===0?'skin':'wood',offset,offset===0?38:76,.42,offset===0?.23:offset===2.5?.072:.116)
    }
    // A descending answer below the main tune announces the final phrase.
    if(final&&bar%2===0){
      for(const [i,pitch] of [fifth,third,root].entries())
        play(bed,'fiddle',i*meter/3,pitch+12,meter/3*.84,.050)
    }
  }
}
