// Reproducible studio design. This script never edits a library or
// substitutes a fixture for a generated response.
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {compileSpell} from '../Server/spellCompiler.mjs'
import {creation} from '../Server/creation.mjs'
import {fitAnimation} from '../Server/fitAnimation.mjs'
import {spellAtLevel} from '../Server/power.mjs'

export const prompt='Tear open the sky, summon a celestial titan and bombard the battlefield with meteors while healing my allies.'

// No closures, assets or host calls. The same isolated QuickJS worker that
// receives artists' code builds the mesh, animation, behavior and progression.
function generate(){
  const parts=[],tracks=[],layers=[],pi=Math.PI,cos=Math.cos,sin=Math.sin
  const ink=0,ice=1,blue=2,deep=3,gold=4,ivory=5,brass=6,sky=7,mint=8,heart=9,
    coal=10,ember=11,sun=12,flare=13,purple=14,azure=15,pearl=16,mist=17,white=18,lace=19
  const palette=['#131435','#9afaff','#4263b1','#251c57','#eeb750','#fff2c6','#966538',
    '#3adaff','#52ffc2','#ddffde','#2f1828','#ff4531','#ff9e29','#ffeb9d','#7756e8',
    '#398bff','#aabceb','#4a86a5','#fffce9','#2a365f']
  const panel=[]
  for(let y=0;y<16;y++)for(let x=0;x<16;x++){
    const n=Math.abs(x%8-4),stitch=n===Math.abs(y%8-4)
    panel.push(y===1||y===14?gold:stitch?(y%4?mist:ivory):n===0&&y%8===4?sky:y%4?deep:ink)
  }
  const skins=[[lace,16,panel]]
  const profiles=[
    [[-1,0,0,.42,.38],[-.42,0,0,.54,.48],[.12,0,0,.82,.62],[.63,0,0,1,.68],[.86,0,0,.83,.52],[1,0,0,.42,.4]],
    [[-1,0,0,.14,.18],[-.65,0,-.12,.6,.44],[.1,0,0,.88,.68],[.53,0,0,.96,.8],[.79,0,.05,.77,.73],[1,0,.14,.15,.32]],
    [[-1,0,0,.07,.04],[-.83,0,-.04,.72,.4],[-.5,0,0,1,.62],[.14,0,0,.69,.42],[.8,0,.2,.36,.29],[1,0,.25,.25,.23]],
    [[-1,0,0,.01,.04],[-.48,0,.03,.69,.37],[.16,0,0,.93,.84],[.58,0,0,1,.93],[.84,0,.1,.72,.6],[1,0,.28,.08,.21]],
    [[-1,0,0,.88,.83],[-.88,0,0,1,1],[-.6,0,.03,.78,.8],[0,0,.08,.56,.51],[.7,0,.26,.37,.39],[1,0,.55,.01,.01]],
    [[-1,0,0,.33,.38],[-.5,0,0,.54,.51],[.23,0,-.04,.88,.84],[.83,0,.09,1,.94],[1,0,.1,.84,.85]]
  ]
  const trim=v=>typeof v==='number'?Math.round(v*1000)/1000:v
  function put(p,k,c,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    const a=[p,k,c,x,y,z,w,h,d]
    if(rx||ry||rz)a.push(rx,ry,rz)
    return parts.push(a.map(trim))-1
  }
  const hub=(p,x=0,y=0,z=0,rx=0,ry=0,rz=0)=>put(p,'joint',ink,x,y,z,1,1,1,rx,ry,rz)
  const key=(t,dx=0,dy=0,dz=0,rx=0,ry=0,rz=0,s=1)=>[t,dx,dy,dz,rx,ry,rz,s].map(trim)
  function move(p,...keys){tracks.push([p,keys]);return p}
  function tier(p,m){layers.push([p,m]);return p}
  function pulse(p,t0,t1,t2,s=1){
    return move(p,key(t0,0,0,0,0,0,0,0),key(t1,0,0,0,0,0,0,s),key(t2,0,0,0,0,0,0,0))
  }
  const ring=(p,c,y,r,w)=>put(p,'ring',c,0,y,0,r,r,w,90)
  const axis=hub(-1)
  // Separate the center of gravity from the torso. The hips recoil just
  // before the final strike, the shoulders fall, then the cloth catches up.
  const hips=hub(axis,0,2.45,0),body=hub(hips)
  move(hips,key(0),key(.44,.07,-.085),key(1.37,.16,.14,.06,1,6,-2),
    key(2.84,-.09,.32,0,-2,-5,3),key(3.21,-.14,-.03,-.12,3,-7,2),
    key(3.73,-.038,.065,.02),key(4.31,.14,.18,0,0,3,-3),key(5.42,-.02,.1),key(6))
  move(body,key(0),key(.37,0,0,0,-6,5),key(1.29,0,0,0,3,-10,5),
    key(2.91,0,0,0,8,13,-6),key(3.19,0,0,0,-17,10,-3),key(3.47,0,0,0,-9,7,-2),
    key(4.38,0,0,0,4,-8,5),key(5.31,0,0,0,-1,-4,2),key(6))
  // Midnight robes, fluted gold girdle and shoulder mantle.
  put(hips,'profile2',ink,0,-.86,0,1.7,2.09,1.21)
  put(body,'profile0',blue,0,.82,0,2.21,1.69,1.23)
  put(body,'profile0',lace,0,.98,0,2.37,1.36,1.39)
  put(body,'profile0',brass,0,.39,0,1.17,.8,.92)
  put(body,'profile0',gold,0,1.41,0,1.49,.42,1.06)
  put(body,'profile1',ink,0,1.67,0,.6,.64,.58)
  for(let i=0;i<10;i++){
    const a=i*36,strip=hub(hips,0,.04,0,0,a),lag=.12*sin(i*pi/5)
    const h=1.56+.42*(i%2)
    put(strip,'profile2',i%2?lace:blue,0,-h*.5,-.59,.5,h,.19,13)
    put(strip,'blade',i%2?gold:pearl,0,-h*.61,-.74,.13,h*.69,.08,193)
    put(strip,'blade',ivory,0,-h*.39,-.713,.081,h*.37,.063,191,0,0)
    put(strip,'crystal',i%2?sky:gold,0,-h*.91,-.89,.16,.29,.12)
    move(strip,key(0),key(1.56+lag,0,0,0,7+2*cos(i),0,5),key(3.17+lag,0,0,0,-3,0,-3),
      key(3.51+lag,0,0,0,17+5*sin(i),0,4),key(4.78+lag,0,0,0,5),key(6))
  }
  for(let i=0;i<3;i++)put(body,'cylinder',i===1?gold:brass,0,.02+i*.14,0,1.23+.09*i,.12,.97+.045*i)
  for(const side of [-1,1]){
    const chest=hub(body,0,.91,side*.58,0,side===1?180:0)
    for(const f of [-1,1]){
      for(let i=0;i<3;i++){
        put(chest,'profile1',i===2?gold:i===1?pearl:blue,f*(.39+.088*i),-.15+i*.123,.015,
          .37,.97,.27,0,0,-f*(52+i*3))
      }
    }
    for(let j=0;j<12;j++){
      const a=j*pi/6
      put(chest,'crystal',j%3?ivory:sky,.436*sin(a),.436*cos(a),-.187,.046,j%3?.092:.23,.082,0,0,-j*30)
    }
    put(chest,'ring',brass,0,0,-.1,1,1,.21)
    put(chest,'ring',gold,0,0,-.14,.89,.89,.14)
    put(chest,'orb',ink,0,0,-.115,.76,.76,.27)
    const core=put(chest,'star',ice,0,0,-.28,.64,.64,.075)
    move(core,key(0),key(1.8,0,0,0,0,0,90,.76),key(3.125,0,0,0,0,0,180,1.18),key(4.6,0,0,0,0,0,270,.8),key(6,0,0,0,0,0,360))
    put(chest,'orb',white,0,0,-.31,.23,.23,.18)
    put(chest,'crystal',gold,0,-.87,.015,.38,.71,.18)
    put(chest,'crystal',sky,0,-.87,-.053,.22,.47,.17)
  }
  // Sculpted crown, inlaid dark mask and illuminated eye slits.
  const face=hub(body,0,2.03,-.07)
  move(face,key(0),key(.27,0,0,0,-9,6,-3),key(.9,0,0,0,2,22,-6),key(1.64,0,0,0,-5,10),
    key(2.3,0,.02,0,6,-13,4),key(2.76,0,.03,0,17,-19,4),key(3.14,0,0,0,-11,-1),
    key(3.54,0,0,0,-6,-11),key(4.28,0,.02,0,-4,-18,4),key(5.31,0,0,0,2,7),key(6))
  put(face,'profile1',gold,0,0,0,.95,1.17,.97)
  put(face,'profile1',deep,0,-.02,-.085,.85,1.04,.89)
  put(face,'profile1',ink,0,-.075,-.196,.709,.93,.79)
  put(face,'blade',gold,0,.37,-.486,.27,.98,.21,7)
  put(face,'crystal',ice,0,.228,-.589,.105,.38,.12)
  put(face,'blade',ivory,0,-.25,-.531,.105,.53,.102,191)
  for(const side of [-1,1]){
    const eye=put(face,'crystal',ice,side*.18,.012,-.574,.28,.067,.078,0,side*-24,side*19)
    move(eye,key(0),key(2.74,0,.01,0,0,0,0,.71),key(3.06,0,-.01,0,0,0,0,1.31),
      key(3.64),key(4.74),key(4.83,0,0,0,0,0,0,.16),key(4.94),key(6))
    put(face,'blade',pearl,side*.227,.105,-.509,.067,.398,.089,0,-side*23,-side*59)
    put(face,'blade',gold,side*.265,.234,-.435,.148,.75,.17,0,0,-side*54)
    put(face,'profile4',gold,side*.51,.36,-.013,.24,.97,.34,-15,0,-side*27)
    put(face,'profile4',ivory,side*.361,.46,-.17,.142,.7,.254,-9,0,-side*16)
    put(face,'crystal',brass,side*.328,-.185,-.375,.176,.68,.24,-6,0,-side*24)
    put(face,'orb',blue,side*.404,.054,.025,.22,.43,.41)
    put(face,'crystal',ice,side*.474,.04,.02,.12,.33,.16)
  }
  // Rotating astrolabe behind the head, independent of head articulation.
  const clock=hub(body,0,2.1,.66)
  put(clock,'ring',gold,0,0,0,2.16,2.16,.12)
  put(clock,'ring',sky,0,0,-.01,1.86,1.86,.075)
  move(clock,key(0),key(6,0,0,0,0,0,90))
  for(let i=0;i<20;i++){
    const j=hub(clock,0,0,0,0,0,i*18)
    put(j,'crystal',i%5?ivory:gold,0,1.085,0,.098,i%5?.26:.64,.103)
    if(i%5===0)put(j,'star',ice,0,1.371,0,.188,.188,.05)
  }
  for(const s of [-1,1]){
    // Layered flying buttresses pivot at each scapula.
    const fan=tier(hub(body,s*.56,1.09,.48),30)
    move(fan,key(0),key(1.4,0,0,0,0,s*8,s*6),key(2.96,0,0,0,0,-s*14,s*15),key(3.3,0,0,0,0,s*7,-s*10),key(4.35,0,0,0,0,-s*14,s*5),key(6))
    for(let i=0;i<7;i++){
      const feather=hub(fan,s*.17,0,i*.066,8,s*9,-s*(46+i*12))
      const h=2.64+.45*sin(.87*i)-.114*i
      put(feather,'profile3',i%2?blue:deep,0,h*.49,0,.53,h,.25,180)
      put(feather,'blade',gold,0,h*.56,-.1,.184,h*.91,.12)
      put(feather,'blade',i%2?ice:azure,0,h*.52,-.17,.095,h*.8,.068)
      put(feather,'crystal',sky,0,h+.17,0,.11,.29,.093)
      // The long outer vanes open in sequence, overshoot on the downbeat
      // and settle back into position after the shoulder has stopped.
      if(i<4){
        const lag=.065*i
        move(feather,key(0),key(1.2+lag,0,0,0,-3,0,s*(7-i*2)),
          key(3.06+lag,0,0,0,-7,0,s*(13-3*i)),key(3.46+lag,0,0,0,6,0,-s*(13-i)),
          key(4.28+lag,0,0,0,-5,0,s*6),key(6))
      }
      if(i>3)tier(feather,60)
    }
    const shoulder=hub(body,s*1.02,1.28,-.08)
    put(shoulder,'orb',ink,0,-.06,0,.875,.92,.92)
    put(shoulder,'profile3',gold,s*.11,.135,0,1.09,.8,1.09,0,0,s*24)
    put(shoulder,'profile3',blue,s*.155,.214,0,1.011,.746,1.03,0,0,s*24)
    put(shoulder,'profile3',ivory,s*.17,.269,0,.858,.69,.925,0,0,s*24)
    put(shoulder,'ring',gold,s*.13,.104,0,1.19,1.155,.113,90,24*s,0)
    put(shoulder,'ring',ivory,s*.123,.033,0,1.153,1.08,.049,90,24*s,0)
    for(const k of [-1,1])put(shoulder,'blade',ivory,s*.07+k*.174,-.087,-.481,.085,.451,.105,0,0,-s*36)
    put(shoulder,'crystal',gold,s*.074,-.045,-.508,.46,.75,.21,0,0,-s*32)
    put(shoulder,'crystal',ice,s*.074,-.045,-.59,.245,.49,.14,0,0,-s*32)
    const arm=hub(shoulder,0,0,0,0,0,s*30)
    put(arm,'profile5',lace,0,-.501,0,.582,1.04,.601)
    put(arm,'cylinder',gold,0,-.64,0,.624,.123,.63)
    const elbow=hub(arm,0,-1.01,0,60,0,s*38)
    put(elbow,'orb',brass,0,0,0,.56,.56,.56)
    put(elbow,'profile5',lace,0,-.538,0,.683,.94,.683)
    for(let i=0;i<3;i++)put(elbow,'cylinder',i===1?sky:gold,0,-.79-.081*i,0,.624-i*.033,.07,.62-i*.033)
    put(elbow,'profile3',gold,0,-.41,-.33,.47,.871,.187,0,0,180)
    put(elbow,'crystal',ivory,0,-.432,-.41,.19,.62,.121)
    const palm=hub(elbow,0,-1.146,0,16)
    move(palm,key(0),key(.51,0,0,0,-11,s*22,0),key(1.29,0,0,0,8,s*19,s*9),
      key(2.97,0,0,0,-18,s*24,s*11),key(3.36,0,0,0,18,-s*24,-s*8),
      key(4.42,0,0,0,2,s*26,0),key(6))
    put(palm,'orb',ink,0,0,0,.541,.532,.29)
    put(palm,'orb',gold,0,0,-.084,.5,.465,.239)
    for(let j=0;j<4;j++){
      const f=hub(palm,(j-1.5)*.117,-.13,0,-15,0,(j-1.5)*11),dt=j*.034
      const l=.232+.069*sin(j)
      put(f,'profile5',pearl,0,-l*.47,0,.101,l,.118)
      put(f,'profile5',gold,0,-l-.048,.039,.109,.187,.118,-32)
      move(f,key(0),key(.47+dt,0,0,0,-36),key(1.18+dt,0,0,0,11),
        key(2.78+dt,0,0,0,-34),key(3.23+dt,0,0,0,12),key(4.46+dt,0,0,0,-19),key(6))
    }
    const thumb=put(palm,'profile5',ivory,s*.249,-.032,.034,.151,.411,.161,-27,0,s*49)
    move(thumb,key(0),key(1.2,.03*s,0,.05,-22),key(2.86,-.11*s,0,.144,-17),
      key(3.38,.044*s,0,0,11),key(6))
    const sphere=hub(palm,0,-.29,.554)
    put(sphere,'orb',s===1?sun:mint,0,0,0,.368,.368,.368)
    put(sphere,'ring',s===1?flare:heart,0,0,0,.592,.592,.052,36)
    move(sphere,key(0),key(1.44,0,-.18,.182,0,180,0,1.2),key(2.9,0,0,0,0,360,0,1.36),
      key(3.25,0,-.13,.26,0,390,0,.4),key(4.52,0,0,.1,0,524,0,s===1?.8:1.42),key(6,0,0,0,0,720))
    move(arm,key(0),key(1.12,0,0,0,12,-s*6,s*18),key(2.86,0,0,0,14,s*24,s*57),key(3.25,0,0,0,6,0,-s*9),key(4.35,0,0,0,6,0,s*22),key(6))
    move(elbow,key(0),key(1.12,0,0,0,10,0,s*20),key(2.9,0,0,0,-30,s*6,s*6),key(3.31,0,0,0,2,0,-s*8),key(4.35,0,0,0,17,0,s*7),key(6))
  }
  // The edge of a dark star field tears apart into two fissures.
  const skyAnchor=hub(axis,0,4.75,.415)
  const rift=hub(skyAnchor,0,1.88,0,62,0,-6)
  put(rift,'orb',ink,0,0,0,5.52,2.4,.114)
  for(let j=0;j<33;j++){
    const a=j*2*pi/33,v=.6+.41*sin(14*a),w=.85+.15*cos(13*a)
    put(rift,'crystal',j%3?purple:azure,2.6*sin(a),1.13*cos(a),-.022,.45,.9*v,.18,0,0,-a*180/pi)
    put(rift,'crystal',j%2?sky:ice,2.45*sin(a),1.045*cos(a),-.081,.23,.86*v,.137,0,0,26-a*180/pi)
    put(rift,'crystal',j%2?ice:azure,(2.81+.33*v)*sin(a),(1.36+.36*v)*cos(a),-.08,.058,.31*w,.089,0,0,14-a*180/pi)
  }
  put(rift,'ring',purple,0,0,0,5.71,2.46,.11)
  put(rift,'ring',ice,0,0,-.014,5.32,2.31,.12)
  put(rift,'ring',azure,0,0,-.04,4.69,1.88,.082)
  move(rift,key(0,0,0,0,0,0,0,.12),key(.51,0,0,0,-5,0,0,1),key(2.94,0,.17,0,5,0,8,1.16),
    key(3.32,0,0,0,0,0,0,.88),key(4.42,0,0,0,0,0,-5,1.07),key(5.49),key(6,0,0,0,0,0,0,.12))
  const galaxy=tier(hub(rift,0,0,-.111),50)
  for(let i=0;i<23;i++){
    const a=2.4*i,r=.11+.042*i
    put(galaxy,i%4?'orb':'star',i%2?ice:ivory,r*2*cos(a),r*.72*sin(a),0,.085,.085,.036)
  }
  for(const s of [-1,1]){
    const fault=tier(hub(rift,s*2.55,0,.03),70)
    for(let k=0;k<5;k++){
      put(fault,'crystal',k%2?ice:azure,(k+.5)*s*.362,.042*k,0,.637,.116,.071,0,0,(k%2?35:-25)*s)
      if(k%2)put(fault,'blade',sky,(k+.19)*s*.362,.5,0,.071,.782,.053,0,0,-23*s)
    }
  }
  const eddy=tier(hub(rift,0,0,-.16),70)
  move(eddy,key(0),key(6,0,0,0,0,0,360))
  put(eddy,'star',ice,0,0,0,.68,.68,.065)
  put(eddy,'star',white,0,0,-.046,.53,.53,.07,0,0,38)
  for(let j=0;j<16;j++){
    const a=j*.3927
    put(eddy,'crystal',j%2?purple:sky,.55*sin(a),.55*cos(a),0,.09,.44,.084,0,0,43-j*22.5)
  }
  // Curving, incandescent boulders and their trailing streams converge on
  // the ground in time with the corresponding rain command.
  const schedule=[[.62,-1,3.55,1.3,10],[1.12,1,3.49,-.76,30],[1.62,-1,2.42,-1.94,50],
    [2.12,1,2.28,1.95,20],[2.62,-1,3.1,-.24,10],[3.12,1,3.72,-1.5,40],
    [3.75,-1,2.87,.7,60],[4.37,1,2.23,-2.2,20],[5,-1,3.67,-1.35,30],[5.5,1,3.64,1.34,10]]
  for(const [impact,s,r,z,m] of schedule){
    const x=s*r,meteor=hub(axis,x,.24,z,0,0,s*13)
    if(m>10)tier(meteor,m)
    const rock=hub(meteor)
    put(rock,'crystal',coal,0,.035,0,.694,.808,.73,14,35,21)
    put(rock,'crystal',sun,0,.04,0,.661,.727,.69,14,63,23)
    put(rock,'ring',ember,0,.064,0,.68,.68,.121,65)
    put(meteor,'flame',ember,0,.948,.1,.601,2.54,.567)
    put(meteor,'flame',sun,0,1,-.112,.52,2.108,.433)
    put(meteor,'flame',flare,0,.82,-.217,.312,1.756,.305)
    for(let i=0;i<4;i++)put(meteor,'crystal',i%2?ember:sun,(i%2?1:-1)*(.24+i*.09),.6+.43*i,.02,.061,.634,.065,0,0,(i%2?1:-1)*(17-i))
    const start=Math.max(.03,impact-1.31),sx=-s*1.35
    move(rock,key(start),key(impact,0,0,0,111,192,72))
    move(meteor,key(start,sx,6.35,-z*.5,0,0,0,0),key(start+.22,sx*.93,5.67,-z*.39,0,0,0,.77),
      key(impact,0,0,0,0,0,0,1.13),key(impact+.09,0,-.24,0,0,0,0,0))
    const splash=hub(axis,x,.089,z)
    if(m>10)tier(splash,m)
    ring(splash,sun,0,1.23,.062)
    for(const j of [-1,1])put(splash,'flame',ember,j*.3,.23,0,.163,.714,.18,0,0,-j*27)
    pulse(splash,impact-.012,impact+.105,impact+.42,1.4)
  }
  // A ring of verdant sparks ripples out from the titan's base upon healing.
  const focus=tier(hub(axis,0,.068,0),40)
  ring(focus,mint,0,3.45,.066)
  ring(focus,heart,0,3.11,.029)
  for(let k=0;k<10;k++){
    const angle=k*.2*pi
    const glow=hub(focus,1.47*cos(angle),.4,1.47*sin(angle),0,k*36)
    put(glow,'box',mint,0,0,0,.061,.26,.061)
    put(glow,'box',heart,0,.019,0,.214,.06,.061)
    put(glow,'orb',mint,.013,.29,0,.061,.061,.061)
    put(glow,'crystal',mint,-.018,.43,0,.058,.123,.058)
  }
  move(focus,key(0,0,0,0,0,0,0,.02),key(1.1,0,0,0,0,0,0,.14),key(1.46,0,0,0,0,36,0,1.02),
    key(2.36,0,.19,0,0,72,0,1.45),key(2.74,0,.24,0,0,100,0,.02),key(4.35,0,0,0,0,132,0,.04),
    key(4.83,0,0,0,0,175,0,1.1),key(5.48,0,.16,0,0,211,0,1.53),key(6,0,0,0,0,252,0,.02))
  // Concentric waves only accompany the battlefield-wide impact.
  const shock=tier(hub(axis,0,.07,0),100)
  ring(shock,ivory,0,3.5,.088)
  ring(shock,sky,.03,3,.103)
  ring(shock,azure,.04,2.3,.133)
  pulse(shock,3.12,3.61,4.32,3.04)
  const program=[['wait',.62,0,1],['rain',.5,96,19],['heal',.5,100,32],['rain',.5,84,15],
    ['rain',.5,85,15],['rain',.5,95,18],['cataclysm',.63,100,40],['rain',.62,80,15],
    ['heal',.63,100,32],['rain',.5,90,18],['rain',.5,95,20]]
  return {name:'Celestial Titan',mana:100,duration:120,loop:6,parts,profiles,tracks,palette,skins,program,
    scaling:{size:[.45,1],layers,actions:[10,10,40,50,20,10,100,60,40,30,10]}}
}

export const titanSource='return ('+generate.toString()+')()'
export async function titan(){
  const raw=await compileSpell(titanSource)
  const {design,reason}=fitAnimation(raw)
  assert.ok(design,'Titan failed spell validation: '+reason)
  assert.equal(design.duration,120)
  assert.equal(design.loop,6)
  assert.deepEqual(creation(JSON.parse(JSON.stringify(design))),design)
  return design
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const design=await titan()
  assert.ok(design.scaling?.layers?.length)
  assert.equal(design.scaling.actions.length,design.program.length)
  assert.equal(design.program.reduce((ms,[,sec])=>ms+Math.round(sec*1000),0),6000)
  const apprentice=spellAtLevel(design,1),master=spellAtLevel(design,19)
  assert.equal(apprentice.cost,10)
  assert.equal(apprentice.duration,5)
  assert.equal(apprentice.scale,.45)
  assert.equal(master.cost,100)
  assert.equal(master.scale,1)
  assert.equal(master.duration,120)
  assert.ok(master.parts===apprentice.parts && master.tracks===apprentice.tracks)
  for(const op of ['rain','heal','cataclysm']){
    assert.ok(master.program.some(p=>p[0]===op))
    assert.ok(!apprentice.program.some(p=>p[0]===op))
  }
  console.log('Celestial Titan passed', {sourceBytes:Buffer.byteLength(titanSource),
    designBytes:Buffer.byteLength(JSON.stringify(design)),parts:design.parts.length,
    tracks:design.tracks.length,keys:design.tracks.reduce((n,[,rows])=>n+rows.length,0)})
}
