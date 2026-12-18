// Rigid sculptures in the same bind coordinates as the foundry. Pairs
// of tendons, teeth and broken ribs are deliberately asymmetric.
import {cast,remains} from './guardianFoundry.js'

const {sin,cos,PI}=Math
const {black,brass,bronze,edge,oxide,iron,ivory}=cast
const {bone,root,meat,sinew,clot,ghost}=remains
const vertical=[PI/2,0,0],zero=[0,0,0]

// The jaw pivots just under the ears. Each socket has a raised, flared
// orbital rim, a black floor and a pinpoint flame behind the brow.
export function deathMask(w,head,kind){
  const {joint,grid,part,cable,beam,lite}=w
  const skull=joint('Skull',head),jaw=joint('Mandible',skull)
  const prior=kind==='prior',keeper=kind==='keeper'
  w.sculpt(skull,'suture',[0,0,.012])
  const rows=[
    [-.162,.12,.09,.246],[-.126,.158,.125,.206],[-.094,.191,.194,.116],
    [-.027,.213,.239,.039],[.056,.235,.231,.033],[.115,.261,.286,.026],
    [.202,.262,.295,.016],[.288,.221,.249,.014],[.352,.143,.183,.008],
    [.381,.071,.099,.008],[.388,.004,.004,.008]
  ]
  grid(skull,bone,lite?18:30,rows.length-1,(u,v,i,j)=>{
    const [y,r,h,z]=rows[j],a=2*PI*u
    return [r*sin(a),y+.004*sin(5*a),z+h*cos(a)]
  })
  // Hairline split across the forehead, held by three surviving staples.
  cable(skull,clot,[[-.073,.373,.127],[-.035,.329,.222],[-.062,.274,.266],
    [-.018,.229,.305],[-.04,.177,.319],[-.02,.103,.318]],.007,{to:.003,steps:7})
  for(const [x,y,z] of [[-.047,.29,.261],[-.031,.249,.289],[-.036,.192,.315]]){
    beam(skull,brass,[x-.023,y+.004,z-.003],[x+.021,y-.005,z+.002],.005)
  }
  // Vaulted nasal opening, recessed dental bed and chin.
  part(skull,'orb',clot,[0,-.184,.25],[.149,.051,.084])
  part(jaw,'orb',root,[0,-.305,.216],[.132,.058,.108])
  part(jaw,'orb',bone,[0,-.32,.267],[.083,.047,.067])
  for(const s of [-1,1]){
    const angle=[0,.354*s,.246*s],x=.122*s
    part(skull,'orb',black,[x,.024,.279],[.105,.099,.059],angle)
    cable(skull,bone,[[s*.023,.086,.331],[s*.084,.113,.339],[s*.177,.125,.285],
      [s*.235,.114,.216],[s*.242,.021,.168]],.037,{to:.026,steps:9,sides:6})
    cable(skull,bone,[[s*.033,-.014,.327],[s*.094,-.057,.324],[s*.205,-.04,.253],
      [s*.248,.007,.155],[s*.247,.021,.008]],.018,{to:.046,steps:9,sides:5})
    cable(skull,bone,[[s*.121,-.146,.281],[s*.15,-.085,.281],[s*.226,-.042,.229],
      [s*.242,-.004,.102]],.016,{to:.039,steps:6})
    part(skull,'orb',ghost,[x,.022,.339],[.032,.032,.017],angle,1.24)
    part(skull,'gem',ghost,[x,.022,.341],[.012,.064,.012],angle,.68)
    part(skull,'orb',black,[s*.019,-.093,.337],[.022,.055,.018],[0,0,s*-.26])
    beam(skull,bone,[s*.016,.082,.321],[s*.007,-.074,.363],.021,'flute')
    cable(jaw,bone,[[s*.201,-.037,.065],[s*.192,-.139,.109],[s*.168,-.25,.116],
      [s*.124,-.291,.226],[s*.062,-.307,.273],[0,-.304,.289]],.043,{to:.034,steps:9,sides:5})
    for(let j=0;j<5;j++){
      const a=.146+j*.308,x=.14*sin(a)*s,z=.214+.114*cos(a)
      if(j!==3||s<0)part(skull,'bead',j===4?root:bone,[x,-.167,z],[.023,j===2?.053:.034,.021],[0,s*a,0])
      if(j!==1||s>0)part(jaw,'bead',bone,[x*.92,-.257,z-.017],[.022,.04,.023],[0,s*a,0])
    }
    if(s===(keeper?1:-1)){
      // Part of the masseter still hangs from one cheek.
      for(let i=0;i<5;i++){
        const z=.078+.033*i
        cable(skull,i%2?sinew:meat,[[s*.222,.094-i*.023,z],[s*.238,-.081,z],
          [s*.189,-.237+.021*cos(i*3.8),z+.016],[s*.16,-.31-.068*sin(i*2),z+.036]],
          .032,{to:.006,steps:6})
      }
    }
    if(prior){
      w.rim(skull,bronze,[s*.257,-.097,.051],.073,.017,[0,s*.61,0])
      cable(skull,oxide,[[s*.289,-.14,.034],[s*.316,-.341,.017],[s*.36,-.52,.043]],.029,{to:.006})
    }else if(keeper){
      cable(skull,edge,[[0,.176,.318],[s*.091,.218,.304],[s*.171,.325,.186],[s*.272,.526,.038]],
        .022,{to:.004,steps:6})
    }else{
      // The small brass meridian of the porcelain face is still fastened.
      cable(skull,brass,[[s*.081,.111,.328],[s*.14,.191,.291],[s*.149,.29,.221],[s*.112,.351,.142]],.009,{to:.002})
    }
  }
  if(!prior){
    // A porcelain shard still covers the Astronomer's left eye. The
    // keeper's shattered mask instead ends at the bridge of the nose.
    const slab=(u,v)=>{
      const y=.352-.691*v
      const r=.279*(.43+.57*sin(PI*(.066+v*.888))**.63)
      const a=keeper?1.438*(2*u-1):-1.221+u*(1.293-.063*sin(47*v)-.109*v)
      return [r*sin(a),y,.203+(.206-.103*(.49-v)**2)*cos(a)-.149*(1-v)**6-.05*v*v]
    }
    grid(skull,ivory,18,21,slab,{cut:(i,j)=>keeper?
      j>9+2*cos(i*4.8)+9*Math.exp(-((i-9.5)**2)/4):
      (j===9&&i>7&&i<17)||j>22-3*sin(i*4.17)-.023*(i-9)**2})
    cable(skull,clot,[[0,.329,.286],[-.072,.214,.379],[-.06,.182,.387],[-.121,.11,.369]],.009,{to:.003})
    if(keeper){
      w.rim(skull,brass,[0,.179,.399],.086,.014)
      part(skull,'bead',ghost,[0,.179,.411],[.063,.068,.021],null,.92)
    }else{
      part(skull,'orb',black,[-.124,.067,.359],[.078,.014,.023],[0,-.39,-.213])
    }
  }
  // Offsets are set only after the neutral skeleton has been bound.
  return ({t,wind,cast,stun,dead,voice=0})=>{
    skull.scale.set(prior?1.003:keeper?.908:.937,prior?1.038:keeper?1.084:1.024,prior?.973:1)
    skull.position.set(0,prior?-.396:keeper?-.033:0,prior?.476:.067)
    jaw.rotation.x=.061+.227*voice+.043*sin(t*4.3)+.234*wind+.39*cast+.28*stun+.19*dead
    jaw.rotation.z=.039*sin(t*2.73)
  }
}

// Slim humeri and femora flare at the joints. Forearms and shanks
// carry two separated shafts with an open gap between them.
export function longBones(w,upper,lower,size,seed){
  const {turn,part,cable,lite}=w
  const c=cos(seed),s=sin(seed),r=size
  turn(upper,bone,zero,[[0,r],[.104,r*.96],[.178,r*.673],[.41,r*.49],
    [.697,r*.421],[.867,r*.629],[.95,r*.839],[1,r*.68]],lite?7:10,.91,.06)
  part(upper,'bead',root,[0,.015,0],[r*1.12,.124,r*1.12])
  for(const k of [-1,1]){
    part(upper,'bead',bone,[k*r*.46,.971,0],[r*.69,.1,r*.78])
    cable(lower,k===1?bone:root,[[k*r*.49,.043,0],[k*r*.59,.21,k*r*.18],
      [k*r*.59,.491,k*r*.13],[k*r*.44,.752,-k*r*.075],[k*r*.36,.988,-k*r*.27]],
      r*(k===1?.486:.39),{to:r*.269,steps:6,sides:lite?4:6})
    part(lower,'bead',bone,[k*r*.372,.962,-k*r*.22],[r*.46,.062,r*.51])
  }
  for(let i=0;i<4;i++){
    const a=seed+i*.491,x=r*cos(a),z=r*sin(a)
    cable(upper,i%2?meat:sinew,[[x*.74,.03,z*.79],[x*1.02,.212,z],[x*.846,.414,z*.79],
      [x*.61,.619+.194*cos(i*3.44+seed),z*.61]],r*.411,{to:r*.047,steps:5})
  }
  cable(lower,meat,[[-r*.74,.096,r*.61],[-r,.241,r*.81],[-r*.71,.47,r*.46],[-r*.43,.834,.021]],
    .34*r,{to:.005,steps:6})
  cable(lower,sinew,[[r*.63,.12,r*.44],[r*.59,.42,r*.61],[r*c,.734,r*s],[r*.44,.95,0]],
    .21*r,{to:.006,steps:5})
  // Torn brachial insertion. The ends cling to one condyle in a
  // ragged fan, leaving the opposite side of the joint exposed.
  w.grid(upper,clot,lite?4:7,lite?4:7,(u,v)=>{
    const a=seed+2.981*u-.473,radius=r*(.748+.129*sin(13*u+7*v)+.46*v*v)
    const length=.468+.199*sin(23.631*u+seed)+.091*cos(5*u)
    return [radius*cos(a),.958-length*v,radius*sin(a)]
  },{cut:(i,j)=>j>2&&(i*3+j*7)%11===0})
  turn(lower,bronze,zero,[[.809,r*.702],[.84,r*.871],[.904,r*.824],[.91,r*.711]],lite?7:12)
  w.rim(lower,brass,[0,.845,0],r*.866,.009,vertical)
}

export function ribCage(w,b,{top,width,depth,height,count,front=0,curve=.25}){
  const {cable,part,lite}=w
  const gap=height/count
  cable(b,root,[[0,top+.14,-depth*.49],[0,top-height*.49,-depth*.61],[0,top-height-.19,-depth*.42]],
    .087,{to:.059,steps:7,sides:6})
  for(let i=0;i<=count;i++){
    const y=top-i*gap
    part(b,'bead',bone,[0,y,-depth*.53],[.133,gap*.42,.104])
    if(i===count)break
    for(const s of [-1,1]){
      const v=i/(count-1),x=width*s*(.87+.146*sin(PI*(v+.13))-.196*v*v)
      const tip=(i===count-2&&s===1)?.59:i===count-1?.47:.081
      const r=.051+.008*cos(3.31*i)
      cable(b,bone,[[0,y,-depth*.5],[x*.63,y+.044,-depth*.46],[x,y-.021,depth*.087],
        [x*.894,y-.119,depth*.691+front*.711],[x*.52,y-.133-curve*.208,depth*.947+front],
        [x*tip,y-.061-curve*(.224+v),depth+front]],r*1.26,{to:tip>.3?.012:.032,steps:lite?7:11,sides:lite?4:6})
    }
  }
  for(const s of [-1,1]){
    const x=width*s
    cable(b,bone,[[0,top-.224,front+depth],[x*.321,top-.126,front+depth*.92],
      [x*.698,top+.033,front+depth*.649],[x*1.21,top+.081,.04]],.039,{to:.084,steps:8,sides:6})
    for(let j=0;j<5;j++){
      const a=.67+j*.042,h=.46+.229*cos(j*4.6+s)
      cable(b,j===1?sinew:j%2?clot:meat,[[x*.24,top-.109,depth*.871+front],
        [x*a,top+.029,depth*.714+front],[x*(a+.149),top-.125,depth*.566+front],
        [x*(a+.019),top-h,depth*.484+front]],.061,{to:.011,steps:7})
    }
  }
}

// The bell has lost its lower front edge. Jagged lips and broken
// rolled edges leave a recess for the skull and the swinging clapper.
export function splitBell(w,b){
  const {grid,part,cable,rim,lite}=w
  const rows=[[-.526,.923],[-.406,.88],[-.307,.801],[-.213,.775],
    [.074,.729],[.33,.667],[.476,.631],[.568,.608],[.648,.577]]
  const point=(u,j,depth=0)=>{
    const [y,r]=rows[j],split=[.53,.498,.389,.239,.033,.018,.031,.014,.003][j]
    const a=split+u*(2*PI-2*split)+.077*sin(j*3.76)
    return [(r+depth)*sin(a),y,(r+depth)*cos(a)]
  }
  for(const d of [0,-.072])grid(b,d?iron:bronze,lite?22:36,rows.length-1,(u,v,i,j)=>point(u,j,d))
  for(const s of [0,1]){
    grid(b,oxide,1,rows.length-1,(u,v,i,j)=>point(s,j,-.072*u))
    cable(b,brass,rows.map((p,j)=>point(s,j)),.026,{to:.011})
    for(let j=0;j<3;j++){
      const p=point(s,j)
      w.beam(b,j%2?bronze:oxide,p,[p[0]*.893,p[1]-.128,p[2]+.061],.057,'spike')
    }
  }
  w.turn(b,bronze,zero,[[.634,.589],[.702,.493],[.753,.389],[.788,.232],[.793,.018]],lite?22:36)
  for(const [j,r] of [[0,.935],[2,.814],[3,.78],[6,.638]]){
    cable(b,j===0?brass:oxide,Array.from({length:27},(_,i)=>point(i/26,j,r-rows[j][1])),
      j===0?.049:.023,{steps:28,sides:6})
  }
  for(let i=0;i<17;i++){
    const p=point((i+.5)/17,1,.015)
    part(b,'stud',brass,p,[.032,.031,.032])
    if(i%4===2){
      const q=point((i+.5)/17,4,.019)
      rim(b,brass,q,.069,.018,[0,Math.atan2(q[0],q[2]),0])
      part(b,'bead',black,q,[.052,.052,.052])
    }
  }
}
