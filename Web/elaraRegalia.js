import * as T from 'three'

// All dimensions are metres in the bind pose. Every rigid fitting is
// batched with its parent garment, including the wirework and jewel facets.
const {sin,cos,PI,min,max}=Math,tau=2*PI
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const X=V(1),Y=V(0,1),Z=V(0,0,1)
const dye=hex=>new T.Color(hex)
const navy=dye(0x2a2957),satin=dye(0x303069)
const gold=dye(0xffcd78),brass=dye(0xb37c3f),glint=dye(0xffefb9),blue=dye(0x499aff)
const weave=0,metal=1,hair=2,glass=3,light=4
const at=(p,x,u,y=Y,w=0,z=Z,q=0)=>p.clone().addScaledVector(x,u).addScaledVector(y,w).addScaledVector(z,q)

function material(breeze){
  const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.76})
  mat.name='Elara · starlit velvet and spun silver'
  mat.onBeforeCompile=s=>{
    s.uniforms.breeze=breeze
    const shared='varying vec4 thread;uniform vec4 breeze;\n'
    s.vertexShader=shared+'attribute vec4 embroidery;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      thread=embroidery;
      float fall=thread.w;
      if(fall>0.){
        float drift=breeze.x*2.65-3.6*thread.y+position.x*8.;
        transformed.x+=fall*(breeze.y+.017*sin(drift)+.012*sin(.61*drift));
        transformed.z-=fall*(breeze.z+.013*cos(drift));
        transformed.y+=fall*(.18*breeze.z+.008*sin(drift*1.6));
      }
    `)
    s.fragmentShader=shared+s.fragmentShader.replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      float type=thread.z;
      float edge=max(0.,1.-abs(dot(normal,normalize(vViewPosition))));
      float shine=.22;
      if(type<.5){
        // Damask scrolls and their fine border share the cutting lines
        // of each fabric panel. Suppress smaller threads at long range.
        vec2 stitch=thread.xy*vec2(52.,31.);
        vec2 turn=stitch+vec2(1.7*sin(stitch.y),cos(stitch.x));
        float petal=cos(turn.y+sin(2.*turn.x))+.6*cos(turn.x*2.7+3.*cos(turn.y));
        float twist=sin(turn.x*3.+petal*4.2)*.23+.32*sin(7.4*petal);
        float border=1.-smoothstep(.048,.13,abs(petal));
        float slub=.18*cos(stitch.y*5.+turn.x*3.)+.16*sin(turn.x*11.1-9.*stitch.y);
        float filterWidth=length(fwidth(stitch));
        diffuseColor.rgb*=(1.+(twist+slub)/(1.+.22*filterWidth));
        diffuseColor.rgb+=vec3(.086,.05,.034)*border/(1.+.28*filterWidth);
        diffuseColor.rgb+=vec3(.036,.034,.080)*pow(edge,3.);
      }else if(type<1.5){
        roughnessFactor=.31;
        metalnessFactor=.63;
        shine=.34;
      }else if(type<2.5){
        roughnessFactor=.47;
        float lock=thread.x*38.+1.2*sin(13.*thread.y+thread.x*3.);
        float strand=sin(lock*1.71)*.37+.26*cos(lock*3.1)+.22*sin(lock*8.7);
        diffuseColor.rgb*=1.+strand/(1.+fwidth(lock)*.23);
        diffuseColor.rgb+=vec3(.18,.14,.094)*pow(abs(cos(22.*thread.y+lock*.09)),8.);
        shine=.18+.19*edge*edge;
      }else{
        roughnessFactor=.16;
        shine=type<3.5?.84+.47*edge:1.53+.77*sin(breeze.x*3.+thread.x)+breeze.w;
      }
      totalEmissiveRadiance+=diffuseColor.rgb*shine;
    `)
  }
  mat.customProgramCacheKey=()=> 'north-observatory'
  return mat
}

function piece(parent,name,offset,mat,parts){
  const pos=[],rgb=[],st=[],index=[]
  function vertex(p,color,k=1,type=weave,u=0,v=0,free=0){
    pos.push(p.x,p.y,p.z)
    rgb.push(color.r*k,color.g*k,color.b*k)
    st.push(u,v,type,free)
    return pos.length/3-1
  }
  function grid(cols,rows,point,wrap=true){
    const count=cols+(wrap?0:1),start=pos.length/3
    for(let j=0;j<=rows;++j){
      for(let i=0;i<count;++i)point(i/cols,j/rows,i,j)
      if(j)for(let i=0;i<cols;i++){
        const a=start+count*(j-1)+i,b=start+count*(j-1)+(i+1)%count
        index.push(a,b,a+count,a+count,b,b+count)
      }
    }
  }
  // Transport a local frame along each lock, keeping the visible
  // highlight continuous through the tight reverse bends over the ears.
  function cord(points,radius,color=gold,type=metal,sides=3,squash=1,free=0){
    const n=points.length-1
    let axis=X.clone()
    grid(sides,n,(u,t,i,j)=>{
      if(!i){
        tangent.subVectors(points[min(n,j+1)],points[max(0,j-1)]).normalize()
        if(Math.abs(axis.dot(tangent))>.99)axis.copy(Math.abs(tangent.y)<.8?Y:Z)
        axis.addScaledVector(tangent,-axis.dot(tangent)).normalize()
        cross.crossVectors(tangent,axis)
      }
      const a=u*tau,r=typeof radius==='number'?radius:radius(t,j)
      const twist=type===hair?.9*sin(t*7)+t*1.6:0
      const p=at(points[j],axis,r*cos(a+twist),cross,r*squash*sin(a+twist))
      const shade=type===hair?(.62+.35*cos(a*3+t*1.8)+.24*sin(a*5+t*9))*(.6+.58*sin(t*PI)):
        .86+.26*sin(a*2+.3)+.14*cos(18*t)
      vertex(p,color,shade,type,u,t,t*t*free)
    })
  }
  const tangent=V(),cross=V()
  function circle(p,x,y,r,width,color=gold,sides=20){
    cord(Array.from({length:sides+1},(_,i)=>at(p,x,r*cos(i*tau/sides),y,r*sin(i*tau/sides))),width,color,metal,4)
  }
  function jewel(p,x,y,w,h,depth,color=blue,kind=glass){
    const z=V().crossVectors(x,y).normalize()
    const a=vertex(at(p,z,depth),color,2.2,kind),b=vertex(at(p,z,-depth),color,.39,kind)
    const rim=[]
    for(let i=0;i<8;i++){
      const t=i*PI/4,r=i%2?.81:1
      rim.push(vertex(at(p,x,w*cos(t)*r,y,h*sin(t)*r),color,i%2?.45:1.22,kind))
    }
    for(let i=0;i<8;i++){
      const c=rim[i],d=rim[(i+1)%8]
      index.push(a,c,d,b,d,c)
    }
  }
  function star(p,x,y,r,phase=0,sapphire=false){
    const z=V().crossVectors(x,y).normalize()
    const center=vertex(at(p,z,r*.15),glint,1,light,phase)
    const rim=[]
    for(let i=0;i<16;i++){
      const a=i*PI/8,d=r*(i%2?.19:i%4?.65:1)
      rim.push(vertex(at(p,x,d*cos(a),y,d*sin(a)),i%2?brass:gold,i%2?.62:1.44,r>.021?metal:light,phase))
    }
    for(let i=0;i<16;i++)index.push(center,rim[i],rim[(i+1)%16])
    if(sapphire){
      const c=at(p,z,r*.17)
      circle(c,x,y,r*.28,.0021,gold,14)
      jewel(c,x,y,r*.24,r*.24,r*.16)
    }
  }
  function finish(){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    geo.setAttribute('embroidery',new T.Float32BufferAttribute(st,4))
    geo.setIndex(index)
    geo.computeVertexNormals()
    const m=new T.Mesh(geo,mat)
    m.position.copy(offset)
    m.name='Elara · '+name
    m.frustumCulled=false
    parent.add(m)
    parts.push(m)
    return m
  }
  return {vertex,grid,cord,circle,jewel,star,finish}
}

const path=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n,i))
// Elara's brim rises at her left temple and curls down behind the neck.
// Sections at the top turn through 122 degrees to make the hooked tip.
function hat(b){
  function brim(a,u,y=0){
    const r=1+u*(.053*sin(3*a+.4)+.022*cos(5*a-.7))
    const lip=u*u*(.071*sin(a)+.036*cos(a)-.029+.018*cos(3*a+.83))
    return V(sin(a)*(.091+.273*u)*r,y+lip-.011*sin(u*PI)+u*.005*cos(5*a+u*2),cos(a)*(.088+.196*u)*r-.01)
  }
  for(const s of [1,-1]){
    b.grid(60,7,(u,v)=>{
      const a=tau*u
      b.vertex(brim(a,v,s*.0036),s>0?satin:navy,(s>0?.8:1.05)+.27*sin(3*a+.47)+.09*cos(11*a+v*5)+.11*sin(v*17),weave,u,v)
    })
  }
  b.cord(path(68,u=>brim(tau*u,1)),.0052,gold,metal,5)
  b.cord(path(68,u=>brim(tau*u,.958,.0041)),.00145,brass)
  b.cord(path(68,u=>brim(tau*u,.956,-.0041)),.00155,gold)
  const profile=[
    [0,-.016,0,.121,.109,.0],[0,.005,0,.119,.106,.0],
    [-.004,.032,-.001,.112,.103,.04],[-.012,.049,-.006,.099,.094,.09],
    [-.017,.062,-.009,.104,.091,.1],[-.023,.079,-.011,.083,.076,.14],
    [-.028,.089,-.013,.094,.078,.32],[-.035,.105,-.014,.086,.073,.32],
    [-.05,.127,-.02,.069,.063,.54],[-.057,.144,-.021,.079,.068,.63],
    [-.067,.155,-.021,.064,.059,.72],[-.084,.176,-.024,.065,.054,.9],
    [-.102,.18,-.024,.049,.046,1.18],[-.115,.191,-.028,.052,.041,1.37],
    [-.131,.186,-.033,.033,.031,1.55],[-.156,.19,-.034,.036,.032,1.74],
    [-.171,.181,-.033,.032,.028,1.84],[-.183,.169,-.031,.023,.023,2.05],
    [-.196,.165,-.026,.026,.024,2.19],[-.213,.142,-.024,.014,.017,2.46],
    [-.221,.123,-.023,.009,.011,2.65],[-.221,.107,-.022,.001,.001,2.94]
  ]
  function felt(a,j,extra=0){
    const [x,y,z,w,d,tilt]=profile[j]
    const ripple=1+.055*sin(a*5+j*.62)+.049*cos(a*3+j*.43)+.033*cos(8*a-j*.21)
    const lateral=sin(a)*(w*ripple+extra)
    return V(x*1.07+lateral*cos(tilt),y*1.13+lateral*sin(tilt)+.004*sin(4*a+j)*w/.1,z+cos(a)*(d*ripple+extra))
  }
  b.grid(38,profile.length-1,(u,v,i,j)=>{
    const a=tau*u
    const k=.96+.24*sin(5*a+j*.37)+.12*cos(12*a+j*.42)+.27*sin(j*2.7)
    b.vertex(felt(a,j),navy,k,weave,u,v)
  })
  function band(a,t,extra=0){
    return V(-.003*t+(.13-.011*t+extra)*sin(a),.006+.044*t+.008*sin(a+.52),(.121-.01*t+extra)*cos(a)-.002)
  }
  b.grid(48,3,(u,v)=>b.vertex(band(u*tau,v),brass,.48+.08*cos(u*44),metal,u,v))
  for(const t of [0,1])b.cord(path(54,u=>band(u*tau,t)),.0035)
  for(const sign of [-1,1])b.cord(path(112,u=>band(tau*u,.5+sign*.32*sin(14*tau*u),.001)),.00155,gold)
  const badge=band(.12,.76,.015)
  b.circle(badge,X,Y,.031,.0028)
  b.star(badge,X,Y,.059,0,true)
  // Raised, irregular lines of embroidery trace the stars on both sides.
  for(let i=0;i<8;++i){
    const arc=[]
    for(let j=0;j<5;++j){
      const a=.7854*(i+.05+j*.18),u=.59+.21*sin(7*i+j*4.33)
      const p=brim(a,u,-.0058)
      b.star(p,X,Z,j%3?.006:.011,i+j)
      arc.push(p)
    }
    b.cord(arc,.00125,brass,metal,3)
    for(let j=0;j<5;j++){
      const p=arc[j];p.y+=.012
      b.star(p,X,Z,j%2?.008:.013,i+j)
    }
    b.cord(arc,.00125,gold,metal,3)
  }
  for(let j=3;j<15;j+=2)for(let i=0;i<7;++i){
    const a=tau*(i+.29*cos(j*8+i))/7,p=felt(a,j,.0019)
    const tangent=V(cos(a),0,-sin(a))
    const up=V(-sin(profile[j][5]),cos(profile[j][5]),0)
    b.star(p,tangent,up,i%3?.005:.009,i+j)
  }
}

function pendant(b){
  b.circle(V(),X,Y,.008,.0022,gold,12)
  b.cord([V(0,-.006),V(0,-.029)],.0022)
  const p=V(0,-.061)
  b.cord([V(0,-.027),V(.019,-.06),V(0,-.095),V(-.019,-.06),V(0,-.027)],.0028)
  b.jewel(p,X,Y,.015,.028,.011)
  for(const s of [-1,1])b.star(V(s*.019,-.06),X,Y,.009,s)
}

function tresses(b){
  const colors=[0xc8b4b0,0x88778e,0xefdeca,0xa897a9,0xbeb1ba].map(dye)
  function wisp(stream,s,wind,r){
    const n=stream.length-1
    const line=stream.map((p,j)=>{
      const t=j/n
      return V(p.x+s*r*sin(12*t+.9),p.y+r*cos(15*t),p.z+(p.z<0?-1:1)*r*(.53+.74*cos(13*t)))
    })
    b.cord(line,t=>.0042*(1-t*t),colors[2],hair,3,.49,wind)
  }
  // The back locks divide at the nape, lift clear of the cloak and
  // counter-rotate near their tips. The brow locks are pinned more tightly.
  for(let i=0;i<12;i++){
    const side=(i-5.5)/5.5,phase=i*2.44
    const len=.394+.069*cos(phase*.64)+.047*sin(i*2)
    const stream=path(20,t=>{
      const curl=sin(t*(11+cos(phase))+i*.9)
      return V(side*(.094+.133*t)+(.021+.025*t)*curl-.076*t*t,
        -.006-t*len+.045*t*t*sin(i*.8+t*13),
        -.093+.052*side*side-.201*t+.028*sin(phase+t*13))
    })
    b.cord(stream,t=>.028*(1-t**1.72)*(.88+.23*sin(t*11+phase)),colors[i%5],hair,6,.49,.95)
    // Narrow, tapering bands cross the silhouette of each broad lock.
    // Each ribbon varies its pitch and narrows as it twists toward camera.
    for(let k=0;k<3;k++){
      b.grid(1,20,(u,t,_,j)=>{
        const a=phase+k*2.09+t*(9+k*1.7),p=stream[j]
        const r=.022*(1-.59*t)+.014*t*sin(11*t+phase)
        const w=(.0016+.0042*cos(a)**2)*(1-t*t)
        const strand=V(p.x+r*cos(a)+w*(u-.5),p.y+.015*sin(a),p.z-.012-r*sin(a))
        b.vertex(strand,k===1?colors[0]:colors[2],.71+.46*sin(t*PI)+.26*cos(a),hair,u,t,.95*t*t)
      },false)
    }
  }
  for(const s of [-1,1]){
    function curl(points,r,c,wind=.48){
      const curve=new T.CatmullRomCurve3(points.map(([x,y,z])=>V(s*x,y,z)))
      const stream=curve.getPoints(28)
      b.cord(stream,t=>r*(1-.988*t**1.36)*(.99+.23*cos(16*t+s)),colors[c],hair,6,.46,wind)
      if(c!==3)wisp(stream,s,wind,r*.62)
    }
    curl([[.04,.016,.074],[.082,-.043,.065],[.117,-.09,.037],[.141,-.152,.064],[.154,-.194,.079],
      [.146,-.232,.121],[.186,-.277,.152],[.165,-.327,.189],[.205,-.375,.186],[.184,-.414,.192]],.03,0)
    curl([[.014,.02,.087],[.064,-.017,.084],[.084,-.058,.096],[.107,-.094,.082],
      [.099,-.126,.094],[.116,-.156,.109],[.108,-.19,.114]],.014,2,.15)
    curl([[.09,.01,.016],[.114,-.069,-.019],[.114,-.139,.011],[.17,-.192,.051],
      [.224,-.187,.061],[.253,-.156,.042],[.301,-.153,.018],[.309,-.187,-.015],[.278,-.189,-.021]],.017,0)
    curl([[.067,.02,.046],[.114,-.061,.029],[.129,-.154,.012],[.211,-.218,.079],
      [.248,-.172,.075],[.291,-.181,.061],[.34,-.206,.04],[.372,-.175,.018],[.344,-.137,-.005]],.007,2)
    curl([[.095,.012,.017],[.106,-.083,.045],[.141,-.13,.038],[.158,-.178,.052],
      [.138,-.226,.093],[.21,-.242,.127],[.213,-.296,.148],[.154,-.311,.17],[.153,-.356,.20]],.009,3)
    if(s<0){
      curl([[.052,.012,.067],[.092,-.022,.065],[.121,-.131,.072],[.176,-.22,.135],
        [.236,-.217,.148],[.259,-.267,.152],[.296,-.302,.165],[.348,-.295,.175],
        [.376,-.337,.184],[.349,-.364,.18],[.322,-.353,.168]],.019,0,.65)
      curl([[.07,.006,.032],[.111,-.105,.033],[.12,-.21,.074],[.182,-.243,.129],[.241,-.294,.147],
        [.262,-.364,.164],[.306,-.398,.171],[.281,-.456,.152],[.231,-.469,.121],[.258,-.517,.113]],.021,4)
      curl([[.069,.003,.092],[.114,-.075,.056],[.13,-.156,.096],[.17,-.194,.127],[.156,-.235,.153],
        [.21,-.288,.171],[.29,-.285,.132],[.314,-.315,.149],[.305,-.35,.166]],.016,2)
    }
    const stud=V(s*.105,-.114,.092)
    b.cord([stud,at(stud,Y,-.035)],.0017)
    b.star(at(stud,Y,-.037),X,Y,.016,s)
  }
}

function mantle(b){
  for(const s of [-1,1]){
    // Each shoulder sweeps into a plunging lapel. The gathers radiate
    // from the shoulder medallion so the velvet reads even in low light.
    function fold(t,v,lift=0){
      const inset=.011*sin(v*PI*5+2.9*t)*sin(t*PI)
      const width=.132+.049*sin(t*PI)
      const x=-.017+.039*t+v*width+.093*t*t
      const y=1.121+.539*t-.038*t*t+.036*sin(t*PI)-v*.039*t
      const z=.223-.089*t*t-.039*v*t-.044*v*v+.064*sin(t*PI)+inset+lift+(s>0?.002:0)
      return V(s*x,y,z)
    }
    b.grid(12,12,(u,v)=>b.vertex(fold(u,v),navy,1.12+.50*sin(v*PI*5+u*1.4)+.18*cos(19*u-4*v),weave,u,v),false)
    for(const v of [0,.11,.95])b.cord(path(19,t=>fold(t,v,.002)),v===0?.0035:.0018,v===.95?brass:gold)
    for(let i=0;i<9;i++)b.star(fold(.16+.09*i,.44+.16*sin(i*8),.004),X,Y,i%3?.0055:.011,i)
    function shawl(u,v,lift=0){
      const a=u*PI,r=.089+.167*v+.023*sin(v*PI)
      const crease=sin(v*17+2.6*cos(a)+.36*sin(6*a))
      const x=.103+.019*v+sin(a)*r
      const y=1.647-.158*v*v-.097*cos(a)**2+.014*crease+lift
      const z=cos(a)*(.13+.081*v+.009*crease+lift)
      return V(s*x,y,z)
    }
    b.grid(20,14,(u,v)=>{
      const crease=sin(v*17+2.6*cos(PI*u)+.36*sin(6*PI*u))
      b.vertex(shawl(u,v),satin,1.08+.46*crease+.13*cos(u*53-v*11),weave,u,v)
    },false)
    for(const v of [.04,.18,.86,1])b.cord(path(24,t=>shawl(t,v,.003)),v===1?.0036:.0018,gold)
    for(let i=0;i<10;i++){
      const t=(i+.45)/10,a=t*PI
      b.star(shawl(t,.63+.16*cos(i*3),.005),V(s*cos(a),0,-sin(a)),Y,i%2?.011:.017,i)
    }
    const clasp=V(s*.164,1.478,.22)
    b.jewel(at(clasp,Z,-.004),X,Y,.043,.043,.005,navy,metal)
    b.circle(clasp,X,Y,.043,.0042)
    b.circle(clasp,X,Y,.035,.0025,brass)
    b.star(at(clasp,Z,.005),X,Y,.041,s,true)
    b.cord(path(13,t=>V(s*t*.106,1.333+.248*t,.29-.155*t*t)),.0023)
  }
  const gem=V(0,1.321,.291)
  b.star(gem,X,Y,.054,0,true)
}

function constellations(b,h){
  // Trace the cut of the Starcaller's mantle in wizardWardrobe. Only the
  // middle panel between the articulated hem and collar is rigidly bound
  // to the cloak. Keep all the embroidery inside that panel.
  function surface(u,v){
    const a=PI*(.36+1.28*u),fall=sin(PI*u),drop=1-v
    const hem=.19+.31*(1-fall)+.04*Math.exp(-((u-.5)**2)/.003)
    const y=hem*drop+(.789-.025*(1-fall))*v
    const gather=sin(a*11+v*1.3+sin(3*a))*.012*drop
    const x=.14-.069*v**4+.013+.025*sin(PI*v)+gather
    const z=(.115+.037*drop)*(1-v**4)+.056*v**4+.017+.009*sin(PI*v)+gather
    return V(h*sin(a)*x,h*y,h*(cos(a)*z-.027*drop)-.011)
  }
  const embroidery=[
    [[.291,.702],[.345,.745],[.374,.679],[.322,.618],[.375,.544],[.424,.578],[.453,.506]],
    [[.709,.735],[.678,.634],[.615,.666],[.661,.588],[.596,.54],[.546,.503]],
    [[.345,.745],[.4,.792],[.443,.775]],[[.678,.634],[.745,.579],[.7,.536]],
    [[.291,.702],[.322,.618]],[[.709,.735],[.615,.666],[.581,.75]]
  ]
  for(const [j,line] of embroidery.entries()){
    for(const [i,[u,v]] of line.entries()){
      if(i){
        const [x,y]=line[i-1]
        b.cord(path(4,t=>surface(x+(u-x)*t,y+(v-y)*t)),.0015,brass)
      }
      if(j>=4||(j>=2&&!i))continue
      const p=surface(u,v),horiz=surface(u-.002,v).sub(p).normalize()
      const vert=surface(u,v+.002).sub(p).normalize()
      b.star(p,horiz,vert,(i+j)%3?.009:.017,i+j)
    }
  }
  b.star(surface(.5,.495),X,Y,.024,1,true)
}

function belt(b){
  // A hanging astrolabe and a smaller calibrated pointer, each suspended
  // from its own gold ring on the leather sash.
  const o=V(-.114,.935,.319)
  for(let i=0;i<3;i++)b.circle(o,X,Y,.061-.017*i,i?.0019:.004,i?brass:gold,24)
  for(let i=0;i<8;i++){
    const a=tau*i/8
    const p=at(o,X,.053*cos(a),Y,.053*sin(a))
    b.star(p,X,Y,.007,i)
  }
  b.star(o,X,Y,.055,0,true)
  for(let i=0;i<2;i++){
    const p=V(-.099+i*.069,1.084,.238+i*.025)
    b.circle(p,X,Y,.016,.003,gold,12)
    b.cord([at(p,Y,-.016),at(p,Y,-.052,X,-.006,Z,.032),at(p,Y,-.094,X,-.015,Z,i?.054:.081)],.0024)
    if(i){
      b.jewel(at(p,Y,-.058,X,-.006,Z,.038),X,Y,.013,.029,.008)
      b.star(at(p,Y,-.104,X,-.016,Z,.054),X,Y,.023,0,true)
    }
  }
  for(let i=0;i<2;i++)b.cord(path(17,t=>V(.044+.18*t,1.084-.012*i-(.14+.031*i)*sin(PI*t),.257-.097*t*t+.092*sin(PI*t))),.0027)
  for(let i=0;i<4;i++){
    const t=.2+i*.2
    b.star(V(.044+.18*t,1.072-.171*sin(PI*t),.264-.097*t*t+.092*sin(PI*t)),X,Y,.012,i)
  }
}

function bell(b,d){
  const x=V().crossVectors(Z,d).normalize()
  function fold(a,t,raise=0){
    const pleat=cos(5*a+t*.73)
    const r=.073+.032*t*t+(.003+.011*t)*pleat+raise
    const p=d.clone().multiplyScalar(-.081+t*(.85+.057*cos(a*2+.7)+.073*sin(a)))
    return at(p,x,r*cos(a),Z,(r+.077*t*t)*sin(a)-.085*t*t)
  }
  b.grid(32,8,(u,t)=>b.vertex(fold(u*tau,t),navy,1.18+.48*cos(5*u*tau+t*.73)+.11*sin(t*32),weave,u,t))
  for(const t of [.77,.91,1])b.cord(path(38,u=>fold(u*tau,t,.001)),t===1?.004:.0019,gold)
  b.cord(path(45,u=>fold(u*tau,.84+.061*sin(u*tau*10),.002)),.0015,brass)
  for(let i=0;i<5;i++){
    const a=i*tau/5
    b.star(fold(a,.59,.003),at(V(),x,-sin(a),Z,cos(a)),d.clone().normalize(),.022,i)
  }
}

function wand(b,tip){
  const y=tip.position.clone().normalize(),x=V().crossVectors(y,Z).normalize()
  const z=V().crossVectors(x,y)
  const stone=at(V(),y,-.013)
  b.jewel(stone,x,y,.027,.05,.018,blue,light)
  for(let i=0;i<4;i++){
    const a=i*PI*.5
    const edge=at(V(),x,cos(a),z,sin(a))
    b.cord([at(stone,y,-.095),at(stone,y,-.047,edge,.014),at(stone,edge,.029),at(stone,y,.032,edge,.009)],.0027)
    b.star(at(stone,edge,.029),i%2?x:z,y,.012,i)
  }
  for(let i=0;i<2;i++){
    b.cord(path(35,t=>{
      const a=t*tau*3.5+i*PI,r=.012-.004*t
      return at(V(),y,-.381+t*.303,x,cos(a)*r,z,sin(a)*r)
    }),.0028,i?brass:gold)
  }
}

function orrery(b){
  const y=V(0,.76,.65).normalize()
  b.circle(V(),X,y,.094,.0045,gold,36)
  b.circle(V(),X,y,.085,.0018,brass,36)
  for(let i=0;i<24;i++){
    const a=tau*i/24,radial=at(V(),X,cos(a),y,sin(a))
    const cross=at(V(),X,-sin(a),y,cos(a))
    const p=radial.clone().multiplyScalar(.092)
    if(i%6===0)b.star(p,cross,radial,.023,i,true)
    else b.cord([p,radial.multiplyScalar(.082)],.0015)
  }
}

export function regalia({bones,origins,root,h,tip,focusAnchor}){
  const parts=[],breeze={value:new T.Vector4()},mat=material(breeze)
  const mount=(parent,name,offset,build,...args)=>{
    const b=piece(parent,name,offset,mat,parts)
    build(b,...args)
    return b.finish()
  }
  const brow=V(.009,h*(1-74.35/624)+.076,0).sub(origins.head)
  const crown=mount(bones.head,'Firmament',brow,hat)
  const drop=mount(crown,'Pole star',V(-.2365,.121,-.022),pendant)
  mount(bones.head,'Silver curls',brow,tresses)
  mount(bones.body,'Gathered mantle',origins.body.clone().negate(),mantle)
  mount(bones.hips,'Astrolabe',origins.hips.clone().negate(),belt)
  mount(bones.cloak,'Star chart',origins.cloak.clone().negate(),constellations,h)
  for(const s of [-1,1]){
    const fore='fore'+s,d=origins['wrist'+s].clone().sub(origins[fore])
    mount(bones[fore],'Bell sleeve',V(),bell,d)
  }
  mount(tip,'Sapphire wand',V(),wand,tip)
  const orbit=mount(focusAnchor,'Orrery',V(),orrery)
  orbit.scale.setScalar(1.2)
  let yaw=root.rotation.y,turn=0,trail=0
  return {
    update({time,t,dt,speed,stride,step,attack,gesture,jumpHeight}){
      const cast=min(1,max(gesture,attack)),rest=1-cast,idle=rest*(1-speed)
      const breath=sin(t*1.85),gaze=sin(t*.78+.6),beat=cos(stride)*speed
      // The starcaller balances her armillary in the crook of the left arm.
      // Resolve this stance into the actual spell gesture at full release.
      bones.body.rotation.y+=(-.098+.023*breath)*idle+.043*step*rest
      bones.body.rotation.z+=.023*idle*cos(.97*t)-.029*beat*rest
      bones.head.rotation.x-=.097*idle+.018*breath+.032*gesture
      bones.head.rotation.y+=idle*(.242+.091*gaze)+.029*step
      bones.head.rotation.z+=idle*(.036+.021*cos(1.4*t))-.036*gesture
      bones['arm-1'].rotation.z-=.086*rest+.061*gesture
      bones['fore-1'].rotation.x-=.367*idle+.196*rest+.055*step*rest
      bones['wrist-1'].rotation.x+=.59*idle+.217*rest
      bones['wrist-1'].rotation.z-=.105*idle
      bones.arm1.rotation.z+=.055*rest+.075*gesture
      bones.fore1.rotation.x-=.494*idle+.162*rest+.053*rest*cos(t*2.2)
      bones.wrist1.rotation.x+=.525*idle+.186*rest
      // Trace a slow orbit with the armillary and follow it with her eyes.
      const orbitLift=idle*(.5+.5*sin(t*1.32))
      bones.fore1.rotation.x-=.30*orbitLift
      bones.arm1.rotation.y-=.19*idle+.10*orbitLift
      bones.wrist1.rotation.x+=.23*orbitLift
      bones.head.rotation.y+=.14*orbitLift
      bones['arm-1'].rotation.x+=.14*idle
      bones['wrist-1'].rotation.z+=.18*idle
      const delta=root.rotation.y-yaw
      yaw=root.rotation.y
      turn=T.MathUtils.damp(turn,dt>0?max(-5,min(5,Math.atan2(sin(delta),cos(delta))/dt)):0,6,dt)
      trail=T.MathUtils.damp(trail,speed+.46*gesture+.32*min(jumpHeight,1),4,dt)
      breeze.value.set(time,.012*turn-.032*trail,.079*trail,gesture)
      drop.rotation.set(.19*breath+.21*step-.58*trail,.18*gaze,.14*sin(2.23*t)+.12*turn+.23*beat)
      crown.rotation.z=.011*breath+.017*beat-.018*gesture
      orbit.rotation.set(.35*sin(1.4*t),t*.51+gesture*1.7,.36*cos(t*1.13))
    },
    dispose(){
      for(const p of parts){p.removeFromParent();p.geometry.dispose()}
      mat.dispose()
    }
  }
}
