// Run the Thunderhead. A leaping fiddle call over a two-step break.
// The middle eight open out into a brass climb, then rebuild in sixteenths.
export function arrangeStormflight(voice,bed,drums){
  const harmony=[
    [38,41,45],[34,38,41],[41,45,48],[36,40,43],
    [38,41,45],[34,38,41],[31,34,38],[33,37,40]
  ]
  const call=[
    [[0,69,1.28],[1.5,65,.43],[2,62,.5],[2.75,65,.42],[3.5,69,.45]],
    [[0,70,1.75],[2,69,.4],[2.5,65,.45],[3,62,.8]],
    [[0,60,.45],[.5,65,.44],[1,69,.75],[2,72,1.38],[3.5,69,.44]],
    [[0,67,1.45],[1.5,64,.44],[2,60,.9],[3.25,64,.63]],
    [[0,65,.65],[.75,69,.58],[1.5,74,1.3],[3,72,.5],[3.5,69,.43]],
    [[0,70,1.3],[1.5,65,.45],[2,62,.75],[3,65,.43],[3.5,69,.45]],
    [[0,70,.73],[.75,69,.65],[1.5,67,.91],[2.5,62,.45],[3,58,.81]],
    [[0,61,.84],[1,64,.43],[1.5,69,1.27],[3,67,.45],[3.5,64,.42]]
  ]
  for(let bar=0;bar<48;bar++){
    const section=bar>>3,i=bar%8,bridge=section===2,finale=section>=4
    const line=(i+([1,3].includes(section)?4:0))%8
    const [r,m,v]=harmony[line],p=bar*4
    const note=(type,t,key,len,amp)=>voice(bed,type,p+t,key,len,amp)
    const beat=(type,t,len,amp,key=45)=>voice(drums,type,p+t,key,len,amp)
    const pulse=[r+12,v+12,r+24,m+12,v+12,r+12,m+12,v+12]
    for(let j=0;j<8;j++){
      const accent=j===0||j===3||j===6
      note('spiccato',j/2,pulse[j],accent?.43:.32,accent?.16:.101)
      if(finale||section===1||bridge&&i>=6)
        note('cittern',j/2+.25,pulse[(j+2)%8]+12,.25,j%2?.052:.076)
    }
    for(const t of [0,1.5,2.5,3.5])note('reese',t+.04,t===3.5?v:r,t===0?1.27:t===3.5?.46:.81,.19)
    note('bow',0,m+12,3.95,.082)
    if(bridge||section===3){
      note('horn',0,v+12,1.43,.17)
      note('horn',1.5,r+24,2.28,.144)
      note('bow',0,r+12,3.88,.11)
    }
    for(const [t,k,d] of call[line]){
      note(bridge?'woodflute':section===1?'reedpipe':'fiddle',t,k,d,.177)
      if(!bridge)note('horn',t+.008,k-12,d,.105)
      if(section===5||section===3&&i>3)note('whistle',t+.015,k+12,d,.056)
    }
    if(i%4===0){beat('crash',0,3,.225);note('bell',0,r+36,2.32,.07)}
    const build=bridge&&i>4
    for(const t of (bridge?[0,2]:i%2?[0,.75,2.5,3.5]:[0,1.75,2.5])){
      beat('kick',t,.7,t===0?.62:.51)
      if(t===0||finale)beat('warDrum',t,.85,.16,38)
    }
    for(const t of (bridge?[2]:[1,3]))beat('snare',t,.65,.47)
    if(!bridge)beat('snare',i%2?.5:2.25,.33,.112)
    for(let j=0;j<8;j++){
      beat('hats',j*.5,.31,j%2?.246:.131)
      if((j%4===3&&finale)||build)beat('hats',j*.5+.25,.23,.139)
    }
    if(i%4===3||build){
      const count=i===7?8:4
      for(let j=0;j<count;j++)beat(j%2?'snare':'skin',4-(count-j)*.25,.28,.117+.185*j/count,55-j)
    }
  }
}
