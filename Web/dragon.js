import * as T from 'three'
import {clone as poseClone} from 'three/addons/utils/SkeletonUtils.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import dragonAtlas from '../Content/Data/dragon.jpg'
import dragonRelief from '../Content/Data/dragon_normal.jpg'

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const tau=2*Math.PI
const clamp=T.MathUtils.clamp
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)}
const lerp=T.MathUtils.lerp
const themes=[
  {hide:0x9e9697,belly:0xbbaca2,bone:0xe7cf99,horn:0xad957b,wing:0x997e79,ridge:0x9b8262,trim:0xeec778,fire:0xffd87c,eye:0xffedb0},
  {hide:0x8b7973,belly:0x98877f,bone:0xb4a394,horn:0x7c7776,wing:0x97716c,ridge:0x86685c,trim:0xb18d75,fire:0xff6d27,eye:0xffbb66},
  {hide:0x899e83,belly:0xadba9c,bone:0xd7d2ac,horn:0x987f65,wing:0x899a83,ridge:0x777c58,trim:0xaa9b70,fire:0x8ef7c9,eye:0xc3ffcc},
  null,
  {hide:0x92bfd8,belly:0xc9f9fc,bone:0xe9a348,horn:0xffe4a8,wing:0x6359ce,ridge:0x6eeee1,trim:0xffc766,fire:0x6bffed,eye:0xff9c32}
]
const colorCache=new Map()
function color(code){
  if(!colorCache.has(code))colorCache.set(code,new T.Color(code))
  return colorCache.get(code)
}
// Joint coordinates are in metres at rest. The native export reads the same array.
function skeletonPlan(){
  const rig=[]
  function bone(name,parent,x,y,z){rig.push({name,parent,p:[x,y,z]})}
  bone('body',null,0,1.90,-.35);bone('neck','body',0,2.27,.34)
  bone('neck2','neck',0,2.76,.82);bone('head','neck2',0,3.02,1.34);bone('jaw','head',0,2.98,1.56)
  bone('tail1','body',0,1.81,-1.44);bone('tail2','tail1',.08,1.53,-2.65);bone('tail3','tail2',.28,1.35,-3.98)
  for(const s of [-1,1]){
    const k=s<0?'L':'R'
    bone('wing'+k,'body',s*.49,2.37,-.03);bone('sail'+k,'wing'+k,s*2.49,3.82,.04)
    bone('fore'+k,'body',s*.53,2.14,.16);bone('wrist'+k,'fore'+k,s*.69,.95,.12)
    bone('hind'+k,'body',s*.55,1.95,-1.24);bone('hock'+k,'hind'+k,s*.79,1.04,-1.52)
  }
  return rig
}
const unitX=V(1,0,0),unitY=V(0,1,0)
export function buildDragonGeometry(map){
  if(!themes[map])map=0
  const celestial=map===4
  const t=themes[map],rig=skeletonPlan(),indices=Object.fromEntries(rig.map((b,i)=>[b.name,i]))
  const eyeSpans=[]
  let handStart=0,handEnd=0
  const vertices=[],normGlow=[],uv=[],skin=[],weight=[],colors=[],faces=[]
  // Four quadrants of a common material atlas: scale, horn, membrane, plain.
  function vert(p,bone,tint,kind,u,v,glow=0,value=1,other=bone,w=0){
    const rgb=color(tint),i=vertices.length/3
    vertices.push(p.x,p.y,p.z);colors.push(rgb.r*value,rgb.g*value,rgb.b*value)
    const col=kind%2,row=kind<2?1:0
    uv.push((col+.025+.95*u)*.5,(row+.025+.95*v)*.5)
    skin.push(indices[bone],indices[other],0,0);weight.push(1-w,w,0,0);normGlow.push(glow)
    return i
  }
  function tri(a,b,c){faces.push(a,b,c)}
  // Parallel-transported sections follow a curved tendon or horn without a twist at its tip.
  function tube(points,radii,bones,tint,kind=1,sides=9,glow=0){
    const rings=[],u=V(),up=V(),axis=V()
    for(let j=0;j<points.length;j++){
      const p=points[j],r=radii[j],b=Array.isArray(bones)?bones[j]:bones
      axis.subVectors(points[Math.min(points.length-1,j+1)],points[Math.max(0,j-1)]).normalize()
      if(j===0)u.copy(Math.abs(axis.x)>.85?unitY:unitX)
      u.addScaledVector(axis,-u.dot(axis)).normalize();up.crossVectors(axis,u).normalize()
      const row=[],lastRow=rings.at(-1)
      for(let i=0;i<=sides;i++){
        const f=i/sides,a=tau*f,rx=Array.isArray(r)?r[0]:r,ry=Array.isArray(r)?r[1]:r
        const q=p.clone().addScaledVector(u,Math.cos(a)*rx).addScaledVector(up,Math.sin(a)*ry)
        const v=vert(q,b,tint,kind,f,j/(points.length-1),glow,1)
        row.push(v)
        if(lastRow&&i) {tri(lastRow[i-1],lastRow[i],row[i-1]);tri(lastRow[i],row[i],row[i-1])}
      }
      rings.push(row)
    }
    for(const k of [0,points.length-1]){
      const b=Array.isArray(bones)?bones[k]:bones,mid=vert(points[k],b,tint,kind,.5,.5,glow)
      for(let i=0;i<sides;i++)if(k===0)tri(mid,rings[k][i+1],rings[k][i]);else tri(mid,rings[k][i],rings[k][i+1])
    }
  }
  function curved(points,radii,bones,tint,kind=1,sides=9,light=0){
    tube(points.map(p=>V(...p)),radii,bones,tint,kind,sides,light)
  }
  function oval(p,rx,ry,rz,b,tint,kind=0,sides=16,rings=9,glow=0){
    const rows=[]
    for(let j=0;j<=rings;j++){
      const f=j/rings,a=(f-.5)*Math.PI,row=[]
      for(let i=0;i<=sides;i++){
        const u=i/sides,h=tau*u,co=Math.cos(a)
        row.push(vert(V(p[0]+rx*Math.cos(h)*co,p[1]+ry*Math.sin(a),p[2]+rz*Math.sin(h)*co),b,tint,kind,u,f,glow))
        if(j&&i){tri(rows[j-1][i-1],row[i-1],rows[j-1][i]);tri(rows[j-1][i],row[i-1],row[i])}
      }
      rows.push(row)
    }
  }
  // A continuously skinned loft forms the chest, haunches and rising S-shaped neck.
  function loft(rows,tint,kind=0,sides=32,belly=null){
    let last
    for(let j=0;j<rows.length;j++){
      const [z,y,rx,ry,b,other=b,w=0,cx=0]=rows[j],row=[]
      for(let i=0;i<=sides;i++){
        const f=i/sides,a=tau*f,v=Math.sin(a),cross=Math.cos(a)
        const c=belly&&v<-.55?belly:tint
        row.push(vert(V(cx+rx*cross,y+ry*v,z),b,c,kind,f,j/(rows.length-1),0,1-.045*Math.cos(a*6),other,w))
        if(last&&i){tri(last[i-1],last[i],row[i-1]);tri(last[i],row[i],row[i-1])}
      }
      last=row
    }
  }
  loft([[-1.94,1.76,.034,.053,'tail1'],[-1.72,1.79,.41,.39,'tail1','body',.68],[-1.48,1.86,.61,.55,'body'],[-1.19,1.91,.72,.66,'body'],[-.83,1.9,.70,.70,'body'],[-.39,1.98,.76,.80,'body'],[-.04,2.04,.77,.85,'body'],[.22,2.1,.67,.77,'body'],[.41,2.16,.50,.60,'body','neck',.42],[.56,2.30,.41,.46,'neck'],[.68,2.49,.365,.40,'neck'],[.79,2.68,.325,.36,'neck','neck2',.42],[.91,2.82,.295,.32,'neck2'],[1.05,2.92,.28,.275,'neck2'],[1.25,3.00,.285,.25,'neck2','head',.36],[1.45,3.04,.24,.2,'head']],t.hide,0,36,t.belly)
  // Central breast shields overlap as the neck bends. Their exposed lip
  // breaks the otherwise solid barrel silhouette between the front shoulders.
  for(let j=0;j<10;j++){
    const q=j/9,b=j<4?'body':j<7?'neck':'neck2'
    const rows=[[.19,1.47,.235],[.28,1.53,.265],[.38,1.64,.254],[.455,1.77,.233],[.55,1.95,.215],[.645,2.14,.195],[.76,2.33,.177],[.88,2.52,.156],[1.00,2.68,.141],[1.13,2.78,.128]]
    const [z,y,width]=rows[j]
    const previous=rows[Math.max(0,j-1)],next=rows[Math.min(9,j+1)]
    const dy=next[1]-previous[1],dz=next[0]-previous[0],n=Math.hypot(dy,dz)
    const py=y-.075*dz/n,pz=z+.075*dy/n
    curved([[-width,py+.046,pz-.046],[-width*.58,py+.019,pz+.006],[0,py-.04,pz+.042],[width*.58,py+.019,pz+.006],[width,py+.046,pz-.046]],
      [.018,.045+.020*(1-q),.061+.023*(1-q),.045+.020*(1-q),.018],b,j%3===0?t.horn:t.belly,1,8)
  }
  const tail=[[-1.56,1.80,.45,.41,'body','tail1',.56,0],[-1.93,1.73,.40,.34,'tail1','tail1',0,.015],[-2.32,1.65,.31,.29,'tail1','tail2',.16,.04],[-2.69,1.52,.26,.22,'tail2','tail1',.32,.09],[-3.04,1.44,.21,.18,'tail2','tail2',0,.15],[-3.40,1.37,.17,.145,'tail2','tail2',0,.21],[-3.79,1.34,.13,.115,'tail2','tail3',.47,.26],[-4.14,1.35,.10,.09,'tail3','tail3',0,.30],[-4.55,1.41,.066,.061,'tail3','tail3',0,.38],[-4.92,1.52,.03,.03,'tail3','tail3',0,.48],[-5.17,1.63,.006,.006,'tail3','tail3',0,.60]]
  loft(tail.reverse(),t.hide,0,22,t.belly)
  // Skull has a heavy brow, keeled nasal bridge, flared nostrils and a separately hinged mandible.
  loft([[1.19,3.05,.10,.14,'head'],[1.31,3.11,.28,.25,'head'],[1.47,3.15,.39,.30,'head'],[1.62,3.16,.41,.26,'head'],[1.78,3.13,.34,.20,'head'],[1.93,3.095,.29,.145,'head'],[2.08,3.09,.248,.13,'head'],[2.21,3.075,.19,.105,'head'],[2.27,3.077,.035,.04,'head']],[0xc1b184,0xb2a7aa,0x9fae8c,0,0xafe7fa][map],0,30)
  loft([[1.49,2.965,.16,.10,'jaw'],[1.61,2.92,.31,.115,'jaw'],[1.76,2.885,.30,.09,'jaw'],[1.94,2.875,.258,.074,'jaw'],[2.09,2.89,.21,.065,'jaw'],[2.22,2.925,.13,.058,'jaw'],[2.25,2.94,.03,.028,'jaw']],t.horn,0,26)
  oval([0,2.94,1.91],.244,.047,.29,'jaw',0x421e26,3)
  // Overlapping keeled scutes run from the nasal bridge to the horn roots.
  // Each scale has a shaded bevel and a raised ridge that catches side light.
  function browScute(x,y,z,width,length,slope,tint){
    const outline=[[0,.60],[.82,.26],[1,-.12],[.53,-.40],[0,-.58],[-.53,-.40],[-1,-.12],[-.82,.26]];
    const rim=outline.map(([u,v])=>vert(V(x+u*width,y+slope*u*width+.012*v,z+v*length),'head',tint,0,.48+u*.19,.51+v*.27,0,.76));
    const crest=vert(V(x,y+.032+width*.25,z-.08*length),'head',tint,0,.51,.58,0,1.35);
    for(let i=0;i<rim.length;i++)tri(rim[i],rim[(i+1)%rim.length],crest)
  }
  const high=[0xc2b49b,0xb6afb2,0xb3b69a,0,0xe0e8ff][map],low=[0xaca38b,0x978d8c,0x8a9a7e,0,0x76aecc][map];
  const plates=[[1.39,3.418,.078,.185],[1.53,3.428,.082,.182],[1.67,3.385,.074,.162],[1.80,3.295,.064,.151],[1.94,3.231,.054,.135],[2.065,3.20,.043,.128]];
  for(const [z,y,w,l] of plates){
    browScute(0,y,z,w,l,0,high)
    for(const side of [-1,1])browScute(side*w*1.44,y-.034,z-.048,w*.85,l*.91,-side*.36,low)
  }
  for(const s of [-1,1]){
    const k=s<0?'L':'R'
    oval([s*.238,3.143,2.066],.048,.029,.078,'head',0x281e21,3)
    const eyeStart=vertices.length/3
    oval([s*.316,3.188,1.73],.054,.092,.125,'head',0x211a1d,3)
    if(celestial){
      // The amber limbus surrounds a white-hot iris and a narrow black pupil.
      oval([s*.351,3.192,1.78],.041,.052,.082,'head',0xff5519,3,14,7,1.65)
      oval([s*.365,3.192,1.798],.035,.041,.06,'head',t.eye,3,12,6,3.8)
      oval([s*.395,3.192,1.819],.01,.039,.011,'head',0x170d20,3,8,6)
      oval([s*.399,3.21,1.83],.007,.01,.012,'head',0xfff2cc,3,7,4,5)
    }else{
      oval([s*.352,3.192,1.768],.029,.034,.060,'head',[0xc79b40,0xe49333,0x8fc770][map],3,14,7,1.08)
      oval([s*.380,3.192,1.776],.008,.029,.010,'head',0x201b15,3,8,6)
      oval([s*.383,3.205,1.788],.004,.005,.005,'head',0xffeab0,3,7,4,.72)
    }
    curved([[s*.29,3.225,1.84],[s*.35,3.239,1.79],[s*.374,3.244,1.736],[s*.362,3.221,1.66]],
      [.009,.025,.027,.008],'head',t.ridge,1,8)
    curved([[s*.317,3.155,1.84],[s*.35,3.150,1.773],[s*.36,3.162,1.705]],
      [.006,.014,.006],'head',t.horn,1,7)
    eyeSpans.push([eyeStart,vertices.length/3])
    // Nasal ridges bound the nostrils; a crest of small fused plates crosses the forehead.
    curved([[s*.13,3.162,2.206],[s*.155,3.204,2.10],[s*.17,3.211,1.99],[s*.209,3.265,1.86],[s*.223,3.345,1.70]],
      [.016,.034,.026,.036,.015],'head',map===0?t.trim:t.horn,1,9)
    for(let j=0;j<3;j++){
      const z=1.44+j*.09,y=3.36-j*.016
      curved([[0,y+.06,z],[s*.15,y+.03,z-.018],[s*.247,y-.005,z-.050]],
        [.015,.026,.006],'head',map===0?t.trim:t.ridge,1,8)
    }
    curved([[s*.15,3.32,1.92],[s*.28,3.335,1.81],[s*.371,3.31,1.66],[s*.42,3.285,1.46],[s*.50,3.32,1.29]],
      [.023,.062,.083,.067,.006],'head',t.bone,1,11)
    curved([[s*.29,3.08,1.92],[s*.35,3.07,1.71],[s*.42,3.095,1.52],[s*.55,3.11,1.32]],[.026,.047,.060,.005],'head',t.bone)
    for(let j=0;j<8;j++){
      const p=j/7,z=1.63+.54*p,x=s*(.314-.13*p),y=3.015+.003*p
      const len=(j===1||j===5?.166:.078)+.020*Math.cos(j*2.4)
      curved([[x,y,z],[x*1.015,y-len*.47,z+.006],[x*.965,y-len,z-.027]],[.027-.005*p,.017,.001],'head',0xe7d8b7,1,7)
      if(j%2===0)curved([[x*.94,2.92,z+.032],[x*.97,2.98,z+.027],[x*.94,3.02,z+.006]],[.021,.012,.001],'jaw',0xd9c7a6,1,7)
    }
    const crown=map===0?1.14:map===1?.82:1.04
    curved([[s*.275,3.30,1.43],[s*.38,3.47,1.28],[s*.50,3.49+.07*crown,1.10],[s*.58,3.48+.20*crown,.85],[s*.585,3.51+.26*crown,.60],[s*.525,3.57+.32*crown,.43]],
      [.13,.108,.081,.052,.024,.001],'head',t.horn,1,12)
    for(let i=0;i<3;i++){
      const z=1.43-i*.12
      curved([[s*.27,3.13-i*.035,z],[s*(.41+.036*i),3.13+.021*i,z-.13],[s*(.55+.064*i),3.18+.016*i,z-.28]],[.069,.046,.001],'head',t.bone,1,9)
    }
    if(map===2){
      for(let i=0;i<3;i++){
        const x=.41+i*.06,z=1.21-i*.21
        curved([[s*x,3.48+i*.07,z],[s*(x+.10),3.66+i*.06,z-.08],[s*(x+.13),3.79+i*.05,z-.04]], [.046,.029,.001],'head',t.horn)
      }
    }
    // Curved, individually tapered ribs expose a shadowed thorax beneath.
    for(let j=0;j<8;j++){
      const f=j/7,z=.29-1.55*f,w=.66+.087*Math.sin(Math.PI*f),mid=2.02-.14*f
      curved([[s*.27,mid+.62,z],[s*(w-.09),mid+.39,z-.02],[s*w,mid+.10,z-.07],[s*(w+.002),mid-.16,z-.13],[s*(w-.115),mid-.36,z-.18],[s*(w-.285),mid-.54,z-.19]],
        [.054,.061,.053,.048,.036,.013],'body',j%3===0?t.horn:t.bone,1,9)
    }
    // Forelimbs plant beneath the shoulder. Hindlimbs fold through a high hock.
    for(const front of [true,false]){
      const bone=(front?'fore':'hind')+k,lower=(front?'wrist':'hock')+k
      const z=front?.28:-1.14,footZ=front?.56:-1.42,px=front?.73:.84
      const pts=front?[[s*.46,2.17,z],[s*.63,1.92,.24],[s*.72,1.55,.03],[s*.71,1.20,-.01],[s*.69,.94,.12],[s*.68,.67,.28],[s*.69,.36,.38],[s*px,.20,footZ]]:
        [[s*.48,2.01,z],[s*.67,1.84,-1.12],[s*.81,1.57,-.97],[s*.87,1.28,-1.11],[s*.79,1.04,-1.52],[s*.77,.79,-1.79],[s*.79,.55,-1.84],[s*.80,.30,-1.65],[s*px,.16,footZ]]
      const radii=front?[.19,.24,.175,.137,.145,.115,.093,.116]:[.21,.33,.30,.23,.17,.15,.12,.09,.125]
      curved(pts,radii,pts.map((_,i)=>i<4?bone:lower),t.hide,0,15)
      curved(pts.slice(3),radii.slice(3).map((d,i)=>d*(i%2?.61:.79)),pts.slice(3).map((_,i)=>i===0?bone:lower),t.belly,1,9)
      oval([s*px,.151,footZ],.18,.10,.21,lower,t.hide)
      for(let j=-1;j<=1;j++){
        const x=s*px+j*.105,off=j*.064,zz=footZ+.07-.036*Math.abs(j)
        curved([[x,.135,zz],[x+off*.48,.116,zz+.15],[x+off,.091,zz+.26]],[.065,.052,.032],lower,t.horn,1,8)
        curved([[x+off,.091,zz+.24],[x+off*1.12,.079,zz+.32],[x+off*1.16,.023,zz+.39]],[.036,.025,.001],lower,t.bone,1,9)
      }
      curved([[s*(px-.09),.29,footZ-.015],[s*(px-.17),.24,footZ+.03],[s*(px-.21),.15,footZ+.01]],[.046,.027,.002],lower,t.bone)
    }
    // Six articulated finger spars fan out from the carpal joint. Survivors
    // of an old tear carry visibly disconnected strips at the trailing edge.
    const wing='wing'+k,sail='sail'+k,hub=V(s*2.49,3.82,.04)
    curved([[s*.43,2.38,-.06],[s*.84,2.60,-.05],[s*1.36,2.91,-.14],[s*1.71,3.07,-.28],[s*2.05,3.45,-.14],[s*2.49,3.82,.04]],
      [.234,.177,.105,.14,.087,.096],wing,t.hide,0,15)
    curved([[s*1.31,2.96,-.11],[s*1.71,3.13,-.28],[s*2.12,3.55,-.1],[s*2.49,3.86,.04]],
      [.053,.095,.051,.056],wing,t.bone,1,10)
    curved([[s*2.46,3.82,.03],[s*2.55,3.99,.13],[s*2.51,4.11,.24],[s*2.43,4.14,.27]],[.083,.050,.024,.001],sail,t.horn)
    // Long swept points and an intact trailing edge give Asterion
    // a manta silhouette without changing the wing or flight joints.
    const rays=celestial?
      [[5.37,3.12,-1.13],[4.55,2.34,-1.8],[3.69,1.93,-2.51],[2.82,1.66,-2.98],[1.89,1.51,-2.69],[.79,1.79,-1.40]]:
      [[4.87,2.50,-.64],[4.51,1.95,-1.55],[3.76,1.69,-2.28],[2.77,1.57,-2.73],[1.91,1.51,-2.66],[.79,1.79,-1.40]]
    function finger(j,r){
      const e=rays[j],q=hub.clone().lerp(V(s*e[0],e[1],e[2]),r)
      q.y+=Math.sin(Math.PI*r)*(.18+.13*j/5)
      q.x+=s*Math.sin(Math.PI*r)*(.18-j*.025)
      return q
    }
    for(let j=0;j<rays.length;j++){
      const sizes=j===0?[.098,.076,.061,.044,.023,.001]:[.072,.056,.043,.029,.015,.001]
      tube(sizes.map((_,n)=>finger(j,n/5)),sizes,j===5?[sail,sail,sail,wing,wing,'body']:sail,t.horn,1,10)
      if(j===0)continue
      const cols=11,rows=15,grid=[]
      for(let v=0;v<=rows;v++){
        const r0=v/rows,row=[]
        for(let u=0;u<=cols;u++){
          const f=u/cols,wave=Math.sin(f*Math.PI),r=r0-wave*(celestial?.069:.100+.034*j)*r0**4
          const q=finger(j-1,r).lerp(finger(j,r),f)
          q.y-=wave*Math.sin(Math.PI*r)*(.05+.012*j)
          const edgeW=j===5?smooth((f-.37)/.63)*smooth((r-.39)/.61):0
          const tint=.78+.17*wave+.06*Math.sin(17*r+7*f+.65*j)*wave
          row.push(vert(q,sail,t.wing,2,.015+.97*(f+j-1)/5,.025+.95*r,0,tint,'body',edgeW))
          if(v&&u){
            const ss=(u-.5)/cols,rr=(v-.5)/rows
            const cx=.44+.13*Math.sin(j*4+map),cy=.66+.10*Math.cos(1.77*j+s)
            const hole=((ss-cx)/(.078+.034*(j%2)))**2+((rr-cy)/(.079+.041*(j%2)))**2<1
            const fray=rr>.82+.3*Math.abs(ss-(j%2?.32:.68))*2&&Math.abs(ss-(j%2?.32:.68))<(.085+.045*(j%2))
            if(celestial||!hole&&!fray){
              const a=grid[v-1][u-1],b=grid[v-1][u],c=row[u-1],d=row[u]
              if(s>0){tri(a,b,c);tri(b,d,c)}else{tri(b,a,c);tri(d,b,c)}
            }
          }
        }
        grid.push(row)
      }
      // Raised collagen bands travel from the wing knuckle into the membrane.
      for(const fraction of [.32,.68]){
        const pts=[.12,.37,.62,.84].map(r=>{const q=finger(j-1,r).lerp(finger(j,r),fraction);q.y-=.035*Math.sin(r*Math.PI);return q})
        tube(pts,[.017,.012,.007,.001],sail,t.ridge,1,5)
      }
    }
    // A triangular arm web closes the lead spar to the shoulder.
    const wrist=V(s*2.49,3.82,.04),shoulder=V(s*.51,2.4,-.08),flank=V(s*.67,1.88,-1.36)
    let last
    for(let j=0;j<=8;j++){
      const f=j/8,row=[]
      for(let i=0;i<=11;i++){
        const u=i/11,q=flank.clone().lerp(wrist,f).lerp(shoulder.clone().lerp(wrist,f),u)
        q.y-=.085*Math.sin(u*Math.PI)*(1-f)
        const w=smooth((f-.25)/.70)
        row.push(vert(q,'body',t.wing,2,.04+.10*u,.12+.74*f,0,.80+.14*u,wing,w))
        if(last&&i){if(s<0){tri(last[i-1],last[i],row[i-1]);tri(last[i],row[i],row[i-1])}
          else{tri(last[i],last[i-1],row[i-1]);tri(row[i],last[i],row[i-1])}}
      }
      last=row
    }
    if(map===0){
      // Hammered funerary collars carry thin links and suspended gold seals.
      for(let i=0;i<5;i++){
        const z=.63+i*.115,y=2.45+i*.097,x=s*(.33-i*.013)
        curved([[x*.77,y+.18,z-.06],[x,y+.02,z],[x*.88,y-.15,z+.05]],[.029,.034,.019],'neck',t.trim,1,7)
      }
      for(let i=0;i<3;i++){
        const z=.38-i*.31,x=s*(.64+.055*i),y=2.33-.034*i
        curved([[x,y+.13,z],[x+s*.031,y-.005,z+.05],[x,y-.14,z+.03]],[.020,.011,.018],'body',t.trim,1,7)
        oval([x,y-.18,z+.03],.038,.064,.019,'body',t.trim,1,10,6)
      }
    }else if(map===1){
      for(let j=0;j<5;j++){
        const z=.12-j*.23,xx=s*(.60+.10*Math.sin(j*.7)),y=2.38+.07*Math.cos(j*.6)
        curved([[xx,y,z],[xx+s*.04,y-.12,z-.035],[xx+s*.09,y-.21,z+.015]], [.029,.020,.003],'body',t.fire,3,7,1.45)
      }
      for(let i=0;i<3;i++){
        const x=s*(.38+i*.034),y=3.03+i*.045,z=1.34-i*.11
        curved([[x,y,z],[x+s*.13,y-.15,z-.03],[x+s*.19,y-.24,z-.09]], [.078,.048,.009],'head',t.trim,1,8)
      }
    }else if(celestial){
      // Swept gill fins with luminous veins, hung from the temporal horns.
      // Their roots sit behind the eyelids so they never follow the blink.
      const rays=[
        [.855,3.61,.96],[1.072,3.26,.88],[.977,2.993,.85],[.725,2.714,1.01],[.463,2.636,1.29]
      ]
      function gill(i,f){
        const [x,y,z]=rays[i]
        const pt=V(s*.31,3.26-i*.047,1.55).lerp(V(s*x,y,z),f)
        pt.x+=s*.096*Math.sin(Math.PI*f)
        pt.z+=.085*Math.sin(Math.PI*f)
        return pt
      }
      for(let i=0;i<rays.length;i++){
        const spine=Array.from({length:7},(_,j)=>gill(i,j/6))
        tube(spine,[.037,.033,.029,.023,.018,.012,.001],'head',i%2?t.horn:t.trim,1,6,.27)
        if(!i)continue
        let last
        for(let j=0;j<=4;j++){
          const q=j/4,wave=Math.sin(Math.PI*q),row=[]
          for(let k=0;k<=6;k++){
            const f=k/6-.203*wave*(k/6)**3
            const p=gill(i-1,f).lerp(gill(i,f),q)
            p.z-=wave*f*.028
            row.push(vert(p,'head',0x3fbfc7,2,.1+(i-1+q)*.104,.22+f*.68,0,.84))
            if(last&&k){
              tri(last[k-1],row[k-1],last[k])
              tri(last[k],row[k-1],row[k])
            }
          }
          last=row
        }
      }
      // Paired cephalic fins curl up from the jaws into a gold-edged hook.
      const tendril=[[s*.244,3.081,1.94],[s*.39,3.015,1.913],[s*.56,2.984,1.84],
        [s*.73,3.01,1.76],[s*.91,3.089,1.72],[s*1.09,3.29,1.66]]
      curved(tendril,[[.032,.047],[.061,.05],[.068,.046],[.056,.042],.023,.001],'head',t.trim,1,8,.32)
      curved(tendril.slice(1).map(([x,y,z],j)=>[x,y+.009,z+[.044,.041,.033,.013,0][j]]),[.016,.018,.009,.005,.001],'head',0xffeeae,3,5,.77)
      for(let i=0;i<3;i++){
        const z=.54-.124*i,y=2.46-.054*i
        curved([[s*.26,y+.21,z-.23],[s*.397,y+.047,z],[s*.366,y-.19,z+.09],[s*.22,y-.35,z+.14],[0,y-.45,z+.166]],
          [.026,.042,.037,.024,.025],'neck',i%2?t.ridge:t.trim,1,7,.25)
      }
      // Enamel cuffs follow the wrists through foot planting and claw swipes.
      for(let j=0;j<3;j++){
        const r=[.132,.147,.138][j],z=[.284,.277,.241][j],y=.642+j*.073
        const loop=Array.from({length:11},(_,i)=>V(s*.687+r*Math.sin(i*tau/10),y+.046*Math.cos(i*tau/10),z+.92*r*Math.cos(i*tau/10)))
        tube(loop,loop.map(()=>j===1?.027:.019),'wrist'+k,j===1?t.ridge:t.trim,1,5,.25)
      }
      // A tapered, forked fluke on the tail's final joint.
      const fluke=[[.34,1.39,-4.29],[.47+s*.28,1.45,-4.52],[.51+s*.6,1.60,-4.99],[.55+s*.26,1.53,-4.82],[.61,1.62,-5.19]]
      const keel=vert(V(.46+s*.14,1.55,-4.71),'tail3',0x4a87de,3,.5,.5,.42)
      const edge=fluke.map((p,i)=>vert(V(...p),'tail3',t.ridge,3,i/5,.4,.7))
      for(let i=0;i<edge.length;i++)tri(keel,edge[i],edge[(i+1)%edge.length])
      curved(fluke.slice(0,3),[.066,.046,.002],'tail3',t.trim,1,7,.35)
    }else{
      for(let j=0;j<5;j++){
        const z=.25-j*.30,x=s*(.46+.11*Math.sin(j)),y=2.60+.08*Math.cos(j)
        curved([[x,y,z],[x+s*.14,y+.24,z-.11],[x+s*.17,y+.32,z-.31],[x+s*.13,y+.46,z-.36]],[.069,.048,.022,.001],'body',t.horn)
        curved([[x+s*.14,y+.24,z-.11],[x+s*.22,y+.34,z-.13],[x+s*.26,y+.42,z-.10]],[.034,.020,.001],'body',t.ridge)
        oval([x+s*.24,y+.39,z-.11],.038,.065,.022,'body',t.trim,0,8,5)
      }
    }
  }
  if(celestial){
    // An openwork eclipse diadem. Its broad rim, minute teeth, and dark
    // sun are part of the head skin, including in a frozen fallen pose.
    const dial=(a,r,z)=>V(Math.sin(a)*r,3.735+Math.cos(a)*r,z)
    for(const [r,z,width,tint,glow] of [
      [.574,1.18,.019,t.trim,.47],[.525,1.182,.009,t.horn,.68],
      [.20,1.473,.019,t.bone,.77],[.155,1.479,.016,0xffb347,2.87]
    ]){
      const count=r>.3?48:32
      const points=Array.from({length:count+1},(_,j)=>dial(tau*j/count,r,z))
      tube(points,points.map(()=>width),'head',tint,3,5,glow)
    }
    oval([0,3.735,1.47],.155,.155,.066,'head',0x170c2a,3,18,10)
    oval([.09,3.61,1.498],.024,.024,.024,'head',0xffdfa6,3,8,4,3.9)
    for(let j=0;j<40;j++){
      const a=tau*j/40
      const peak=j%5===0?.72:j%2===0?.621:.588
      const left=vert(dial(a-.037,.541,1.184),'head',0xe58b36,3,0,0,.33)
      const right=vert(dial(a+.037,.541,1.184),'head',0xffcb78,3,1,0,.52)
      const tip=vert(dial(a,peak,1.157),'head',0xffefa7,3,.5,1,1.)
      tri(left,right,tip)
      if(j%5===0){
        tube([dial(a,.547,1.18),dial(a,.618,1.19),dial(a,peak,1.15)],[.029,.027,.001],'head',t.trim,3,5,.46)
        tube([dial(a,.193,1.47),dial(a,.265,1.395),dial(a,.34,1.32)],[.022,.016,.001],'head',t.trim,3,5,.62)
      }
    }
    // The hour hand and its counterweight pivot in head space before skinning.
    handStart=vertices.length/3
    tube([dial(0,.21,1.482),dial(0,.409,1.312),dial(0,.531,1.221)],[.012,.027,.005],'head',t.trim,3,6,.87)
    for(let i=0;i<3;i++){
      const pos=dial(i*tau/3,.542,1.209)
      oval(pos.toArray(),.046,.046,.036,'head',i?t.ridge:t.horn,3,8,5,1.63)
    }
    handEnd=vertices.length/3
    for(const side of [-1,1]){
      curved([[0,3.43,1.735],[side*.116,3.474,1.61],[side*.31,3.53,1.43],
        [side*.47,3.64,1.23],[side*.554,3.76,1.155],[side*.55,3.99,1.13]],
        [.028,.038,.057,.049,.025,.002],'head',t.trim,1,7,.57)
      curved([[side*.2,3.47,1.54],[side*.235,3.626,1.50],[side*.22,3.77,1.47],
        [side*.21,3.89,1.41],[side*.29,4.07,1.28],[side*.387,4.18,1.175]],
        [.047,.036,.028,.02,.014,.003],'head',t.horn,1,6,.32)
      oval([side*.31,3.518,1.46],.05,.075,.053,'head',0x7cfff5,3,8,5,1.33)
    }
    oval([0,3.448,1.68],.066,.093,.063,'head',0x25b9ed,3,10,5,.96)
    oval([0,2.017,.761],.123,.164,.072,'neck',0xf3b85f,1,10,6,.6)
    oval([0,2.017,.796],.103,.125,.069,'neck',0x38efe6,3,10,6,1.08)
  }
  // The saw-backed silhouette changes along the spine and the tail narrows to a barbed tip.
  const spines=[[.52,2.68,.20,'neck'],[.31,2.78,.28,'body'],[.05,2.86,.36,'body'],[-.22,2.87,.44,'body'],[-.51,2.78,.45,'body'],[-.82,2.64,.38,'body'],[-1.14,2.56,.33,'body'],[-1.44,2.42,.28,'body'],[-1.8,2.16,.22,'tail1'],[-2.13,1.98,.18,'tail1'],[-2.48,1.86,.15,'tail1'],[-2.9,1.69,.14,'tail2'],[-3.34,1.56,.12,'tail2'],[-3.8,1.47,.10,'tail2'],[-4.21,1.46,.09,'tail3']]
  for(const [z,y,rad,b] of spines){
    const x=z<-1.6?Math.max(0,(-z-1.65)*.115):0
    const h=rad*(map===1?1.42:1)
    curved([[x,y-.046,z],[x,y+h*.42,z-.02],[x,y+h*.80,z-.087],[x,y+h,z-.22]],[[rad*.28,rad*.47],[rad*.24,rad*.38],[rad*.14,rad*.24],.002],b,t.ridge,1,10)
    if(map===1)curved([[x+.021,y+.006,z+.042],[x+.022,y+h*.49,z+.005],[x+.009,y+h*.77,z-.08]],[.024,.014,.001],b,t.fire,3,7,1)
  }
  for(const s of [-1,1])curved([[.41,1.49,-4.66],[.48+s*.09,1.54,-4.86],[.55+s*.16,1.65,-5.05]],[.064,.043,.002],'tail3',t.bone)
  const geometry=new T.BufferGeometry()
  geometry.setIndex(faces)
  const lid=new Uint8Array(vertices.length/3)
  for(const [start,end] of eyeSpans)lid.fill(1,start,end)
  geometry.setAttribute('aLid',new T.Uint8BufferAttribute(lid,1))
  if(celestial){
    const hand=new Uint8Array(lid.length)
    hand.fill(1,handStart,handEnd)
    geometry.setAttribute('aHand',new T.BufferAttribute(hand,1))
  }
  for(const [name,array,size] of [['position',vertices,3],['color',colors,3],['uv',uv,2],['skinWeight',weight,4],['aGlow',normGlow,1]])geometry.setAttribute(name,new T.Float32BufferAttribute(array,size))
  geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(skin,4));geometry.computeVertexNormals();geometry.computeBoundingBox();geometry.computeBoundingSphere()
  return {geometry,rig}
}

function broodCrown(father=false){
  const parts=[]
  function spike(from,to,width,tip,tint){
    const axis=to.clone().sub(from),shape=new T.CylinderGeometry(tip,width,axis.length(),7)
    shape.applyQuaternion(new T.Quaternion().setFromUnitVectors(unitY,axis.normalize()))
    const mid=from.clone().lerp(to,.5);shape.translate(mid.x,mid.y,mid.z)
    const count=shape.getAttribute('position').count,colors=new Float32Array(count*3)
    const c=color(tint)
    for(let i=0;i<count;i++)c.toArray(colors,i*3)
    shape.setAttribute('color',new T.BufferAttribute(colors,3));parts.push(shape)
  }
  if(father){
    // Wide, forward-hooking horns with brass collars and swept cheek tusks.
    for(const side of [-1,1]){
      const root=V(.22*side,.25,.16),heel=V(.59*side,.46,-.02)
      const bend=V(.88*side,.63,.15),hook=V(.92*side,.83,.47)
      spike(root,heel,.185,.156,0x422435)
      spike(heel,bend,.155,.114,0x955448)
      spike(bend,hook,.114,.073,0xdeae79)
      spike(hook,V(.75*side,1.02,.71),.073,.002,0xffe9ba)
      spike(heel.clone().lerp(root,.26),heel,.18,.173,0xec9540)
      spike(bend.clone().lerp(heel,.17),bend,.139,.13,0xfad27a)
      const jaw=V(.35*side,.05,.22),spur=V(.55*side,-.19,.29)
      spike(jaw,spur,.105,.072,0x97524a)
      spike(spur,V(.59*side,-.36,.57),.072,.003,0xf5d4a1)
    }
    spike(V(0,.32,.28),V(0,.60,.39),.105,.003,0xff733a)
  }else{
    for(const side of [-1,1]){
      for(let j=0;j<4;j++){
        const root=V(side*(.12+j*.057),.26-j*.026,.36-j*.11)
        const joint=V(root.x+side*(.08+j*.035),.44+j*.025,root.z-.10)
        spike(root,joint,.066,.047,0xad874f)
        spike(joint,V(joint.x+side*.073,joint.y+.18+j*.042,joint.z-.13),.047,.002,0xe1c78e)
      }
      spike(V(0,.29,.40),V(.28*side,.22,.20),.037,.056,0x986536)
    }
    spike(V(0,.17,.402),V(0,.34,.424),.025,.075,0xb02e40)
    spike(V(0,.34,.424),V(0,.455,.403),.075,.002,0xf56649)
  }
  const mesh=new T.Mesh(mergeGeometries(parts),new T.MeshPhongMaterial({vertexColors:true,shininess:58}))
  for(const g of parts)g.dispose()
  mesh.visible=false;mesh.name=father?'Big Daddy • hooked horns':'Brood crown';return mesh
}

// Folded wing coordinates follow the membrane around every articulated spar.
// The star map and nacre are confined to the Orrery's material variant.
function astralScales(shader,skyTime){
  shader.uniforms.skyTime=skyTime
  shader.vertexShader='varying vec2 chart; attribute float aHand; uniform float skyTime;\n'+shader.vertexShader
    .replace('#include <uv_vertex>','#include <uv_vertex>\nchart=uv*2.;')
    .replace('#include <begin_vertex>',`#include <begin_vertex>
      if(aHand>.5){
        float a=-.46*skyTime;
        vec2 origin=vec2(0.,3.735);
        transformed.xy=origin+mat2(cos(a),sin(a),-sin(a),cos(a))*(position.xy-origin);
      }`)
  shader.fragmentShader='varying vec2 chart; uniform float skyTime;\n'+shader.fragmentShader
    .replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      float face=clamp(abs(dot(normal,normalize(vViewPosition))),.0,1.);
      float pearl=(1.-face)*(1.-face);
      if(chart.x<1.&&chart.y<1.){
        // Aurora and constellations in the dark silk between the gold ribs.
        vec2 p=(chart-.025)/.95;
        vec2 sky=p*vec2(48.,26.);
        vec2 cell=floor(sky);
        vec3 seed=fract(vec3(cell.xyx)*vec3(.1031,.1030,.0973));
        seed+=dot(seed,seed.yzx+33.33);
        vec3 stars=fract((seed.xxy+seed.yzz)*seed.zyx);
        vec2 delta=abs(fract(sky)-.22-.56*stars.xy);
        float spark=1.-smoothstep(.017,.106,length(delta));
        float crossRay=1.-smoothstep(.03,.28,length(delta)+4.*min(delta.x,delta.y));
        float twinkle=smoothstep(.64,.93,stars.z)*(spark+.71*crossRay);
        twinkle*=.77+.23*cos(2.93*skyTime+seed.y*12.);
        float f=p.y+.093*sin(p.x*12.+.3)+.04*sin(p.x*28.);
        float fogBand=1.-smoothstep(.0,.26,abs(f-.57));
        vec3 veil=mix(vec3(.051,.023,.194),vec3(.035,.32,.39),fogBand);
        veil+=vec3(.155,.04,.113)*sin(p.x*7.+p.y*2.)*sin(p.x*7.+p.y*2.);
        float wavelet=abs(f-.62);
        float stripe=1.-smoothstep(.002,.008,min(wavelet,abs(wavelet-.044)));
        float dash=1.-smoothstep(.005,.016,abs(p.y-.869+.088*abs(sin(p.x*15.708))));
        vec3 ink=vec3(.62,.317,.08)*(dash+.56*stripe);
        diffuseColor.rgb=veil*.63+ink;
        totalEmissiveRadiance+=veil*(.62+pearl*.95)+ink*.66+
          twinkle*vec3(.93,1.37,1.54)*min(dragonHeat+.46,1.32);
      }else if(chart.x<1.){
        // Scales flash turquoise at the grazing angle, violet near the root.
        diffuseColor.rgb*=vec3(1.82,1.92,1.71);
        float sea=sin(31.*chart.y+5.*sin(6.28*chart.x));
        totalEmissiveRadiance+=mix(vec3(.027,.023,.061),vec3(.105,.268,.32),pearl);
        totalEmissiveRadiance+=vec3(.013,.089,.072)*max(.0,sea)*gap;
      }else if(chart.y>1.){
        diffuseColor.rgb*=1.24;
        totalEmissiveRadiance+=vec3(.11,.052,.019)*(.52+pearl);
      }`)
}

export function createDragon(scene,map){
  map=map===4?4:clamp(map|0,0,2)
  const {geometry,rig}=buildDragonGeometry(map)
  const texture=typeof document==='undefined'?null:new T.TextureLoader().load(dragonAtlas)
  if(texture){texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4}
  const relief=typeof document==='undefined'?null:new T.TextureLoader().load(dragonRelief)
  const heat={value:1},eyeOpen={value:0},material=new T.MeshPhongMaterial({map:texture,normalMap:relief,vertexColors:true,side:T.DoubleSide,shininess:26,specular:0x484844})
  const furnace=[0xea772c,0xff551b,0x86ab49,0,0x42e2ff][map],throatFire={value:new T.Color(furnace)}
  material.onBeforeCompile=shader=>{
    shader.uniforms.eyeOpen=eyeOpen;shader.uniforms.dragonHeat=heat;shader.uniforms.throatFire=throatFire
    shader.vertexShader='uniform float eyeOpen;attribute float aLid;attribute float aGlow;varying float dgGlow,throat;\n'+shader.vertexShader.replace('#include <color_vertex>',`#include <color_vertex>
      dgGlow=aGlow*mix(1.,eyeOpen,aLid);
      // Fissures follow the gullet and beak in bind space as the neck bends.
      throat=smoothstep(.1,.85,position.z)*(1.-smoothstep(2.08,2.29,position.z))
        *smoothstep(2.18,2.7,position.y)*(1.-smoothstep(3.09,3.37,position.y));`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        transformed.y=mix(transformed.y,3.192+(transformed.y-3.192)*eyeOpen,aLid);
        transformed.x*=1.-aLid*.045*(1.-eyeOpen);`)
    shader.fragmentShader='varying float dgGlow,throat;uniform float dragonHeat;uniform vec3 throatFire;\n'+shader.fragmentShader
      .replace('#include <normal_fragment_maps>',`
        float gap=0.;
        #ifdef USE_NORMALMAP_TANGENTSPACE
          vec3 relief=texture2D(normalMap,vNormalMapUv).rgb;
          vec2 xy=relief.rg*2.-1.;normal=normalize(tbn*vec3(xy,sqrt(max(.02,1.-dot(xy,xy)))));
          gap=relief.b;
        #endif`)
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        totalEmissiveRadiance+=diffuseColor.rgb*(.088+dgGlow*dragonHeat);
        totalEmissiveRadiance+=throatFire*(.05+2.4*max(0.,dragonHeat-.73))*gap*throat;`)
  }
  const skyTime={value:0}
  if(map===4){
    const dragonMaterial=material.onBeforeCompile
    material.onBeforeCompile=shader=>{dragonMaterial(shader);astralScales(shader,skyTime)}
    material.customProgramCacheKey=()=>'Asterion'
    material.shininess=47
    material.specular.setHex(0x789fa7)
  }
  const mesh=new T.SkinnedMesh(geometry,material),root=new T.Group(),bones={}
  mesh.name=['Giltmaw','Kilnspine','Hollowbough',null,'Asterion'][map];root.name=mesh.name+' encounter'
  mesh.castShadow=true;mesh.receiveShadow=true
  for(const def of rig){
    const bone=new T.Bone();bone.name=def.name;bone.position.set(...def.p)
    const parent=def.parent?bones[def.parent]:mesh
    if(def.parent){const rest=rig.find(b=>b.name===def.parent).p;bone.position.x-=rest[0];bone.position.y-=rest[1];bone.position.z-=rest[2]}
    parent.add(bone);bones[def.name]=bone
  }
  const skeleton=new T.Skeleton(Object.values(bones));mesh.bind(skeleton)
  // The enlarged culling sphere covers wings and the longest curved tail at all poses.
  mesh.boundingSphere=new T.Sphere(V(0,1.96,-.85),6.9)
  const mouthHinge=new T.Object3D(),mouth=new T.Object3D()
  mouthHinge.position.copy(bones.jaw.position);bones.head.add(mouthHinge)
  mouth.name='Breath origin';mouth.position.set(0,.007,2.205-1.56);mouthHinge.add(mouth)
  root.visible=false;root.add(mesh);scene.add(root)
  const strideLength=1.72
  let stride=0,walk=0,lastState=-1,time=0,turn=0,track=0,sleepYaw=0
  const eyeColor=themes[map].fire
  const crown=broodCrown(),horns=broodCrown(true);bones.head.add(crown,horns)
  let remains=null
  function clearRemains(){
    if(!remains)return
    const fallen=remains.getObjectByProperty('isSkinnedMesh',true)
    fallen.skeleton.dispose();fallen.material.dispose();scene.remove(remains)
    remains=null
  }
  // A two-link solve plants each foot during travel and prevents the toes
  // from sinking into the ground when the dragon folds its legs to sleep.
  const hip=V(),knee=V(),toe=V(),target=V(),dir=V(),pole=V(),newKnee=V(),aDir=V(),bDir=V(),sample=V()
  const beforeQ=new T.Quaternion(),deltaQ=new T.Quaternion(),parentQ=new T.Quaternion()
  const plants=[],soles=[]
  for(const side of [-1,1])for(const front of [true,false]){
    const k=side<0?'L':'R',upper=bones[(front?'fore':'hind')+k],lower=bones[(front?'wrist':'hock')+k]
    const px=front?.73:.84,z=front?.56:-1.42
    const rest=rig.find(b=>b.name===lower.name).p
    const points=[[-.165,.025,z+.42],[.165,.025,z+.42],[0,.023,z+.46],[0,.055,z-.04]].map(([xx,y,zz])=>V(px*side+xx-rest[0],y-rest[1],zz-rest[2]))
    plants.push({upper,lower,points,restTip:V(px*side,.023,z+.46),offset:(side<0?0:.5)+(front?0:.25)})
    soles.push({bone:lower,local:V(px*side-rest[0],.033-rest[1],z+.14-rest[2])})
  }
  function turnBone(bone,from,to){
    if(from.lengthSq()<1e-9||to.lengthSq()<1e-9)return
    deltaQ.setFromUnitVectors(from.normalize(),to.normalize())
    bone.getWorldQuaternion(beforeQ);bone.parent.getWorldQuaternion(parentQ)
    bone.quaternion.copy(parentQ.invert().multiply(deltaQ).multiply(beforeQ)).normalize()
    bone.updateWorldMatrix(false,true)
  }
  function plantFeet(){
    root.updateMatrixWorld(true)
    for(const {upper,lower,points,restTip,offset} of plants){
      let lowest=points[2]
      if(!walk){
        let floor=Infinity
        for(const pt of points){
          sample.copy(pt).applyMatrix4(lower.matrixWorld)
          if(sample.y<floor){floor=sample.y;lowest=pt}
        }
        if(floor>=.010)continue
      }
      hip.setFromMatrixPosition(upper.matrixWorld);knee.setFromMatrixPosition(lower.matrixWorld)
      if(walk){
        // Four beats, hind leg leading the foreleg on each side. For 60% of
        // the cycle the toe slides back in local space exactly as far as the
        // body advances. Ease it forward in a lifted arc for the other 40%.
        const phase=(stride+offset)%1,swing=clamp((phase-.6)/.4,0,1)
        toe.copy(lowest).applyMatrix4(lower.matrixWorld)
        target.copy(restTip)
        target.z+=strideLength*(.3-phase+smooth(swing))
        target.y+=.19*Math.sin(Math.PI*swing)**2
        target.applyMatrix4(root.matrixWorld).lerp(toe,1-walk)
      }else{
        toe.copy(lowest).applyMatrix4(lower.matrixWorld);target.copy(toe);target.y=.016
      }
      const l1=hip.distanceTo(knee),l2=knee.distanceTo(toe)
      dir.subVectors(target,hip)
      const reach=clamp(dir.length(),Math.abs(l1-l2)+.001,l1+l2-.001);dir.normalize()
      const along=(reach*reach+l1*l1-l2*l2)/(2*reach)
      pole.subVectors(knee,hip);pole.addScaledVector(dir,-pole.dot(dir))
      if(pole.lengthSq()<1e-8)pole.copy(unitX).applyQuaternion(root.quaternion)
      pole.normalize()
      newKnee.copy(hip).addScaledVector(dir,along).addScaledVector(pole,Math.sqrt(Math.max(0,l1*l1-along*along)))
      turnBone(upper,aDir.subVectors(knee,hip),bDir.subVectors(newKnee,hip))
      knee.setFromMatrixPosition(lower.matrixWorld);toe.copy(lowest).applyMatrix4(lower.matrixWorld)
      turnBone(lower,aDir.subVectors(toe,knee),bDir.subVectors(target,knee))
      let remaining=0
      for(const pt of points)remaining=Math.max(remaining,-sample.copy(pt).applyMatrix4(lower.matrixWorld).y)
      if(remaining>.001){
        // When the foot rolls from toe to heel, lift the folded leg just
        // enough to clear the new contact point.
        sample.set(0,remaining/root.scale.y,0).applyQuaternion(upper.parent.getWorldQuaternion(parentQ).invert())
        upper.position.add(sample);upper.updateWorldMatrix(false,true)
      }
    }
  }
  function update(data,dt){
    // Pose the sleeping dragon even before the gate starts its wake timer.
    const state=data[1850]===0&&data[1990]>0?1:data[1850]|0,p=clamp(data[1857]||0,0,1)
    dt=clamp(Number.isFinite(dt)?dt:0,0,.15)
    if(state===0||state===10){root.visible=false;lastState=state;return}
    const mother=data[1990]===4,father=data[1990]===5,scale=data[1992]||1,altitude=data[1993]||0
    // Freeze only the last defeated dragon. Share vertex buffers and atlas.
    if(map!==1 && state===12 && lastState===11){
      clearRemains()
      remains=poseClone(root)
      remains.name=father?'Fallen Big Mamma':'Fallen guardian';scene.add(remains)
      const fallen=remains.getObjectByProperty('isSkinnedMesh',true)
      fallen.material=material.clone();fallen.material.color.setHex(0x85817e)
      fallen.material.emissive.setHex(0)
    }
    crown.visible=mother;horns.visible=father
    material.color.setHex(father?0xf5a5ac:0xffffff)
    throatFire.value.setHex(father?0xff321b:furnace)
    const x=data[1851],z=data[1852],dx=data[1853]||0,dz=data[1854]||0
    let yaw=dx||dz?Math.atan2(dx,dz):turn
    const swoop=father&&state===12&&map!==1
    if(state===1||state===12)sleepYaw=yaw
    if(state===2)yaw=sleepYaw+Math.atan2(Math.sin(yaw-sleepYaw),Math.cos(yaw-sleepYaw))*smooth(p/.72)
    // Ease sharp waypoint changes while walking. Attack windups still
    // match their exact telegraphed direction from the very first frame.
    if(state===3&&lastState===3){
      const delta=Math.atan2(Math.sin(yaw-turn),Math.cos(yaw-turn))
      yaw=turn+clamp(delta,-dt*tau,dt*tau)
    }
    if(state===8&&lastState===8&&root.position.x===x&&root.position.z===z)return
    root.visible=true;root.position.set(x,altitude,z);root.scale.setScalar(scale);turn=yaw
    // The simulation keeps the landing target fixed. Bank through a curved
    // approach whose position and horizontal velocity settle to zero there.
    if(swoop){
      const u=1-p,back=36*u*u,side=40*p*u*u*u
      root.position.x+=side*dz-back*dx;root.position.z-=side*dx+back*dz
      yaw+=Math.atan2(40*u*(1-4*p),72)
    }
    root.rotation.y=yaw
    time+=dt
    // Tie step length to the simulated distance and the size of the model.
    // Let a stopped guardian put its foot down even while still pursuing.
    const moving=state===3&&data[1866]>.01
    if(state===3)stride=(data[1865]/(scale*strideLength))%1
    walk=state===3||state===4||state===13?clamp(walk+dt*(moving?7:-8),0,1):0
    const wake=state===1?0:state===2?smooth(p/.74):1
    const dead=(state===8||state===11)?1:state===7?smooth(p):0
    const asleep=1-wake
    if(map===4)skyTime.value+=dt*(.2+.8*wake)*(1-dead)
    const inhale=state===4?smooth(p):0,exhale=state===5?1:0,stagger=state===6?Math.sin(Math.PI*p)*(1-.54*p):0
    const step=walk*Math.sin(tau*stride),raise=state===2?Math.sin(Math.PI*p):0
    const roar=state===2?smooth((p-.16)/.23)*(1-smooth((p-.70)/.24)):0
    eyeOpen.value=state===1?.025:state===2?.025+.975*smooth(p/.20):1-dead*.94
    const hit=clamp(data[1863]||0,0,1)
    const idle=Math.sin(time*(state===1?.69:1.68)+map)*(1-dead)
    const mass=(.032+.016*asleep)*idle-.76*asleep-.09*stagger+.18*raise-.91*dead-walk*(.11+.022*Math.cos(2*tau*stride))
    bones.body.position.set(.034*step,1.90+mass,-.35-.073*stagger)
    bones.body.rotation.set(.12*asleep-.072*inhale+.033*exhale-.068*stagger+.23*dead,.037*step,.032*step+.08*stagger+.52*dead)
    const attacking=state===4||state===5||state===13,prey=data[1867]===1?48:32
    const aimX=attacking?data[1860]:data[prey]-x,aimZ=attacking?data[1861]:data[prey+1]-z
    const targetYaw=Math.atan2(aimX||0,aimZ||0)
    const desired=wake*(1-dead)*clamp(Math.atan2(Math.sin(targetYaw-yaw),Math.cos(targetYaw-yaw)),-.49,.49)
    track=lerp(track,desired,lastState<=0?1:1-Math.exp(-dt*4.3))
    bones.neck.rotation.set(.73*asleep-.30*raise-.165*inhale-.027*exhale+.17*stagger+.39*dead+.016*idle,track*.31+.16*asleep+.035*step,-.15*asleep-.16*dead)
    bones.neck2.rotation.set(.50*asleep-.18*raise-.105*inhale-.008*exhale+.17*stagger+.39*dead+.021*step,track*.37+.30*asleep,.046*step+.15*dead)
    bones.head.rotation.set(-.28*asleep-.13*roar+.034*Math.sin(p*18)*roar+.064*inhale+.007*exhale-.20*stagger+.13*dead,track*.32+.21*asleep,.055*stagger+.17*dead)
    bones.jaw.rotation.x=.010+wake*(.020+.039*(idle+1))+.45*inhale+.50*exhale+roar*(.66+.046*Math.sin(p*32))+.18*stagger+.20*dead
    mouthHinge.rotation.x=bones.jaw.rotation.x*.44
    for(let i=1;i<=3;i++){
      const b=bones['tail'+i],sway=Math.sin(time*(.92+.06*i)-i*.61+map)
      b.rotation.y=(.031+.018*i)*sway*(1-dead)+(.045+.028*i)*step+.50*asleep+.11*dead
      b.rotation.x=.014*i*idle+.029*i*inhale+.025*i*dead
    }
    for(const side of [-1,1]){
      const k=side<0?'L':'R',wing=bones['wing'+k],sail=bones['sail'+k]
      const fold=.24+.30*walk+.86*asleep-.37*raise-.18*inhale-.13*exhale+.43*dead
      wing.rotation.y=side*fold
      wing.rotation.z=side*(-.19-.14*asleep+.57*raise+.34*inhale+.16*exhale+.13*stagger-.38*dead+.032*idle)
      wing.rotation.x=.055*step*side-.18*dead
      sail.rotation.y=side*(.16+.43*asleep+.26*dead-.14*raise)
      sail.rotation.z=side*(-.10-.12*asleep+.14*inhale+.05*exhale+.033*Math.sin(time*3-side)*exhale-.17*dead)
      const f=bones['fore'+k],w=bones['wrist'+k],h=bones['hind'+k],a=bones['hock'+k]
      f.position.set(side*.53,.24,.51);h.position.set(side*.55,.05,-.89)
      f.rotation.y=0;w.rotation.y=0;w.rotation.z=0;h.rotation.y=0;a.rotation.y=0;a.rotation.z=0
      f.rotation.x=-.26*asleep-.08*stagger+.30*dead
      w.rotation.x=.55*asleep-.42*dead
      h.rotation.x=.27*asleep+.19*dead
      a.rotation.x=-.49*asleep-.43*dead
      f.rotation.z=side*(.062*raise+.34*asleep+.41*dead)
      h.rotation.z=side*(.23*asleep+.24*dead)
    }
    const flying=state===9||state===12||state===15
    if(flying){
      const rising=state===9, airborne=state===15?Math.sin(Math.PI*p):rising?smooth(p/.18):1-smooth((p-.79)/.21)
      const beat=p*(rising?3.15:swoop?2.5:3.55)*tau
      // Rotate the arm at its shoulder first. The membrane follows a beat later.
      for(const side of [-1,1]){
        const k=side<0?'L':'R'
        bones['wing'+k].rotation.z=side*(.26+.70*Math.cos(beat))*airborne
        bones['wing'+k].rotation.y=side*(.13+.21*Math.sin(beat))*airborne
        bones['sail'+k].rotation.z=side*(-.15+.43*Math.cos(beat-.74))*airborne
        bones['fore'+k].rotation.x-=.56*airborne;bones['wrist'+k].rotation.x+=.92*airborne
        bones['hind'+k].rotation.x+=.67*airborne;bones['hock'+k].rotation.x-=.87*airborne
      }
      if(state===15){
        bones.body.rotation.z-=.53*airborne
        bones.body.rotation.x-=.3*Math.sin(tau*p)
      }else if(swoop){
        bones.body.rotation.x+=(.52-.69*smooth((p-.44)/.34))*airborne
        bones.body.rotation.z-=.35*Math.sin(Math.PI*p)*airborne
      }else bones.body.rotation.x+=(rising?-.22:.17)*airborne
      bones.tail2.rotation.x-=.13*airborne
    }else if(state===14){
      const coil=smooth(p/.36)*(1-smooth((p-.36)/.39))
      const turn=smooth((p-.35)/.47)
      root.rotation.y+=tau*turn-.6*coil
      bones.body.rotation.x+=.25*coil
      bones.tail1.rotation.y+=.81*coil
      bones.tail2.rotation.y+=.63*Math.sin(tau*p)
      bones.tail1.rotation.x-=.46*Math.sin(Math.PI*p)
    }else if(state===13){
      // Telegraph high and outside, slash diagonally across the chest at 55%,
      // then drop back onto the same planted wrist.
      const wind=smooth(p/.43),sweep=smooth((p-.43)/.18),release=1-smooth((p-.63)/.37)
      bones.body.rotation.y+=(.22*wind-.56*sweep)*release
      bones.foreR.rotation.x-= (.82*wind-.29*sweep)*release
      bones.foreR.rotation.z+= (.83*wind-1.54*sweep)*release
      bones.wristR.rotation.x+= (.70*wind-1.12*sweep)*release
      bones.head.rotation.y+=(.2*wind-.37*sweep)*release
      bones.jaw.rotation.x+=.36*release*wind
    }
    if(!flying||Math.abs(altitude)<.09)plantFeet()
    else root.updateMatrixWorld(true)
    heat.value=(.88-.64*asleep+.48*roar+.16*idle+inhale*.84+exhale*.60+hit*.44)*(1-.93*dead)
    material.emissive.setHex(eyeColor).multiplyScalar(hit*.12)
    lastState=state
  }
  return {root,mesh,mouth,soles,update,dispose(){
    clearRemains()
    for(const accessory of [crown,horns]){accessory.geometry.dispose();accessory.material.dispose()}
    scene.remove(root);skeleton.dispose();geometry.dispose();texture?.dispose();relief?.dispose();material.dispose()
  }}
}
