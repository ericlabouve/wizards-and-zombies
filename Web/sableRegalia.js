// The Veilbinder's travelling dress. Tailoring coordinates are fractions
// of her standing height, converted to each joint's bind space at upload.
import * as T from 'three'

const {PI,sin,cos,abs,max,min,pow}=Math,turn=2*PI
const {lerp,smoothstep}=T.MathUtils
const sides=[-1,1],v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const gold=0xe7b675,champagne=0xffddac,silver=0xe6dcff,violet=0xc592ff
const curve=knots=>{
  const c=new T.CatmullRomCurve3(knots.map(a=>v(...a)))
  return t=>c.getPoint(t)
}

// Shape changes travel from root to tip on free locks, mantle edges and
// wisps. Stitches share the motion weight of the cloth underneath them.
function fabric(clock,glow){
  const m=glow?new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,
    depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}):
    new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.86,metalness:.03})
  m.forceSinglePass=true
  m.customProgramCacheKey=()=>glow?'sableVeil':'sableVelvet'
  m.onBeforeCompile=shader=>{
    shader.uniforms.wind=clock
    const vary='varying vec3 embroidery; varying vec3 weave; uniform vec4 wind;\n'
    shader.vertexShader=vary+'attribute vec3 dress;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      weave=position;
      embroidery=dress;
      float wave=wind.x*2.64+position.y*16.+position.x*11.;
      transformed.x+=dress.x*(.014*sin(wave)-.021*wind.y-.028*wind.z+.025*wind.w);
      transformed.y+=dress.x*(.009*cos(wave*.84)+.013*wind.y+.037*wind.z);
      transformed.z+=dress.x*(.015*cos(wave)-.058*wind.y-.024*wind.z);
    `)
    shader.fragmentShader=vary+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float stitch=embroidery.y;
      ${glow?`
        float wisp=.63+.37*cos(wind.x*3.+weave.y*31.+weave.x*17.);
        diffuseColor.rgb*=mix(.7,1.26,wisp)+wind.z;
        diffuseColor.a*=embroidery.z;
      `:`
        float detail=1.-smoothstep(.0002,.004,length(fwidth(weave)));
        float nap=fract(1031.*sin(dot(floor(weave*913.),vec3(1.89,5.71,3.33))));
        diffuseColor.rgb*=1.+detail*(nap-.5)*.36;
        if(stitch<.05) {
          vec2 thread=vec2(weave.x+weave.z*.47,weave.y)*101.;
          thread.x+=.74*cos(thread.y*.57)+.37*sin(thread.y*.26);
          float fold=sin(thread.x*1.63+sin(thread.y*.46))*.16
            +sin(thread.x*.57+thread.y*.47)*.14;
          vec2 motif=fract(thread*.14)-.5;
          float leaf=.29+motif.x*motif.y*sin(atan(motif.x,motif.y)*6.);
          float damask=1.-smoothstep(.008,.052,abs(length(motif)-leaf));
          diffuseColor.rgb*=.89+fold+detail*(.18*damask+.095*sin(thread.y*4.+.3*cos(thread.x)));
          diffuseColor.rgb+=vec3(.018,.009,.024)*detail*damask;
        }
      `}
    `)
    if(!glow)shader.fragmentShader=shader.fragmentShader
      .replace('#include <lights_physical_fragment>',`
        roughnessFactor=mix(.84,.32,stitch);
        metalnessFactor=.36*stitch;
        #include <lights_physical_fragment>
      `)
      .replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        float rim=pow(max(0.,1.-abs(dot(normal,normalize(vViewPosition)))),2.);
        totalEmissiveRadiance+=diffuseColor.rgb*(.16+.15*stitch+embroidery.z+.24*rim)
          +vec3(.021,.006,.035)*rim;
      `)
  }
  return m
}

function tailor(){
  const pos=[],color=[],dress=[],indices=[],hue=new T.Color()
  function net(n,m,point){
    const start=pos.length/3
    for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
      const [p,tint,value=1,wind=0,metal=0,light=0]=point(i/n,j/m,i,j)
      pos.push(p.x,p.y,p.z)
      hue.set(tint).multiplyScalar(value)
      color.push(hue.r,hue.g,hue.b);dress.push(wind,metal,light)
      if(i&&j){
        const k=start+i*(m+1)+j
        indices.push(k-m-2,k-m-1,k,k-m-2,k,k-1)
      }
    }
  }
  function cord(path,width,tint,n=20,m=4,style=null){
    const points=Array.from({length:n+1},(_,i)=>path(i/n))
    const tangent=v(),side=v(0,0,1),up=v()
    net(n,m,(u,w,i,j)=>{
      if(!j){
        tangent.subVectors(points[min(i+1,n)],points[max(i-1,0)]).normalize()
        if(abs(side.dot(tangent))>.998)side.set(1,0,0)
        up.crossVectors(tangent,side).normalize()
        side.crossVectors(up,tangent).normalize()
      }
      const [size=1,value=1,sway=0,metal=1,light=0,flat=1]=style?style(u,w):[]
      const p=points[i].clone().addScaledVector(side,width*size*cos(turn*w)*flat)
        .addScaledVector(up,width*size*sin(turn*w))
      return [p,tint,value*(.89+.17*cos(turn*w)),sway,metal,light]
    })
  }
  function ring(p,r,width,tint=gold){
    cord(u=>v(p.x+r*cos(u*turn),p.y+r*sin(u*turn),p.z),width,tint,20)
  }
  function gem(p,w,h,d,tint=violet,power=1){
    net(w<.003?2:4,w<.003?4:8,(u,a)=>[v(p.x+w*cos(turn*a)*sin(PI*u),p.y+h*cos(PI*u),
      p.z+d*sin(turn*a)*sin(PI*u)),tint,power*(.8+.36*sin(PI*u)),0,.56,.25])
  }
  function moon(point,rad,turning=1){
    net(26,6,(u,w)=>{
      const a=PI*(.254+1.492*u),r=rad*(1-.21*sin(PI*u)*(1+cos(turn*w)))
      const p=point.clone()
      p.x+=r*cos(a)*turning;p.y+=r*sin(a);p.z+=.099*rad*sin(turn*w)*sin(PI*u)
      return [p,silver,1+.26*cos(turn*w),0,.78,.26]
    })
  }
  function finish(h,origin){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(color,3))
    geo.setAttribute('dress',new T.Float32BufferAttribute(dress,3))
    geo.setIndex(indices)
    geo.scale(h,h,h)
    geo.translate(-origin.x,-origin.y,-origin.z)
    geo.computeVertexNormals();geo.computeBoundingSphere()
    geo.boundingSphere.radius+=.15
    return geo
  }
  return {net,cord,ring,gem,moon,finish}
}

// Looped tendrils and pairs of pointed leaves, laid directly over the
// surface so the gilt vine follows every turn in a hem.
function edging(b,edge,from,to,count,flutter=0){
  b.cord(t=>edge(lerp(from,to,t),.016),.00124,gold,count*3,3,()=>[1,1,flutter,.87])
  b.net(count*3,1,(t,w)=>[edge(lerp(from,to,t),.154+.011*w),gold,.93,flutter,.83])
  for(let k=0;k<count;k++){
    const at=(t,w)=>edge(lerp(from,to,(k+t)/count),w)
    b.net(6,1,(t,w)=>[at(t,.08+.033*sin(turn*t)+.012*w),gold,1,flutter,.9])
    for(const s of sides)b.net(2,1,(t,w)=>[at(.51+s*.23*t,.086+s*.06*t+.028*(w-.5)*sin(t*PI)),
      champagne,1,flutter,.9])
  }
}

function hood(b){
  // A continuous raised crown and open, rolled sides. The front rounds
  // outward over the ears before turning in towards the clasp.
  const outline=curve([[0,1.006,.052],[.027,.996,.062],[.051,.972,.060],
    [.078,.946,.049],[.096,.93,.037],[.102,.904,.019],[.1,.873,.027],
    [.111,.843,.048],[.108,.818,.063],[.078,.797,.075]])
  for(const s of sides){
    function fold(u,w){
      const p=outline(u)
      const dome=sin(w*PI),swell=smoothstep(u,0,.33)
      const ripple=.0035*sin(12*u+5*w)*swell
      const x=(p.x+(.019+ripple)*dome*swell)*cos(w*PI/2)
      const y=p.y-.047*w*w*(1-u)+.009*dome-.011*w*u+.0025*sin(14*w)*swell
      const z=lerp(p.z,-.072-.032*swell,w)+.01*sin(turn*w)*swell
      return v(s*x,y,z)
    }
    b.net(32,15,(u,w)=>{
      const shadow=.88+.19*cos(u*17+9*w)+.11*sin(27*w+5*u)
      return [fold(u,w),w<.047?0x52265e:0x66316e,shadow,0,0,.05]
    })
    b.cord(u=>fold(u,0),.0058,0x522051,32,6,u=>[.87+.33*sin(u*8),1,0,0])
    edging(b,(u,w)=>{
      const p=fold(u,w*.69)
      p.z+=.004*(1-w*2);p.x+=s*.0026;p.y+=.0038*(1-u)
      return p
    },0,.962,9)
  }
}

function hair(b){
  // The large wave escapes from under the left brim. Smaller curls follow
  // the temple and neck on the opposite side, leaving the ears exposed.
  const silverWaves=[
    [[.012,.977,.047],[-.016,.966,.065],[-.044,.94,.064],[-.06,.912,.066],[-.085,.884,.07],[-.132,.864,.062],[-.16,.86,.049],[-.185,.839,.041],[-.174,.81,.053],[-.151,.805,.068],[-.153,.824,.074],[-.19,.815,.062],[-.208,.782,.043]],
    [[-.006,.972,.043],[-.029,.949,.064],[-.05,.931,.063],[-.07,.893,.065],[-.111,.862,.082],[-.157,.84,.082],[-.17,.808,.069],[-.168,.788,.073],[-.199,.755,.068],[-.221,.757,.029]],
    [[-.037,.95,.056],[-.051,.923,.061],[-.065,.89,.077],[-.056,.85,.088],[-.078,.828,.114],[-.113,.809,.126],[-.133,.781,.126],[-.122,.756,.121],[-.136,.733,.117],[-.16,.714,.109]],
    [[.009,.978,.047],[.025,.966,.064],[.037,.943,.063],[.061,.928,.049],[.079,.921,.048],[.092,.899,.049],[.083,.877,.045]],
    [[.025,.962,.054],[.045,.935,.066],[.052,.91,.062],[.045,.886,.074],[.054,.861,.087],[.074,.837,.09],[.063,.811,.099],[.05,.803,.111],[.06,.784,.116]],
    [[.042,.94,.053],[.065,.91,.044],[.071,.878,.058],[.061,.85,.077],[.089,.83,.096],[.093,.804,.109],[.081,.786,.122],[.072,.764,.131]],
    [[-.03,.95,.05],[-.058,.925,.063],[-.086,.9,.049],[-.125,.899,.057],[-.171,.883,.064],[-.198,.861,.055],[-.203,.83,.041],[-.186,.826,.025],[-.17,.811,.012]],
    [[-.05,.929,.056],[-.072,.9,.068],[-.094,.86,.088],[-.146,.828,.11],[-.168,.802,.112],[-.158,.778,.102],[-.166,.747,.098],[-.19,.737,.071],[-.209,.724,.052]]
  ]
  for(let j=0;j<silverWaves.length;j++){
    const strand=curve(silverWaves[j]),flow=j<2||j>5
    for(let k=0;k<5;k++){
      const width=[.011,.0065,.0042,.0021,.00112][k]*(flow?1:.85)*(j===6?.44:1)
      const tint=[0x51405c,0x77607d,0x9e829a,0xc3a8b6,0xe6ccce][k]
      b.cord(u=>{
        const p=strand(u)
        const wave=sin(u*PI),q=turn*u*1.84+k*.91+j
        p.x+=wave*(.004+.0023*k)*cos(q)
        p.y+=wave*(.005+.0027*k)*sin(q)
        p.z+=.0021*k+.0025*wave*cos(q+2)
        if(flow&&k>2){p.x-=u*.004*k;p.y+=.006*sin(u*11)*u*k}
        return p
      },width,tint,flow?28:20,k<2?5:3,(u,w)=>[
        (.19+.85*smoothstep(u,0,.26))*(1-pow(u,3.3)),.8+.14*cos(3*turn*w)+.26*sin(10*u+k),
        smoothstep(u,.31,.94)*(flow?1.02:.27),.09,.08,.64])
    }
  }
}

function shawl(b){
  // Two bias-cut panels meet at the moonstone on her sternum. Their
  // scallops are out of phase, so the lower lining shows on the turn.
  for(const s of sides)for(let j=0;j<2;j++){
    function panel(u,w){
      const a=PI*u,side=sin(a),front=cos(a),flank=side*side
      const sweep=smoothstep(u,0,.38)
      const length=(j?.069:.129)+.013*sin(6*a+j+1)
      const reach=.17+.017*(1-j)+.005*cos(a*7-j)
      const y=.783+.035*flank+.016*sweep+.012*j
        -w*((.034+.021*(1-j))*(1-sweep)+.44*length*sweep)-pow(w,3)*length*.63*sweep
        +.003*sin(a*8+w*4)*w
      const fold=.004*cos(a*12-4*w+1)*w
      const x=side*(lerp(.084,reach,sin(w*PI*.52))+fold)
      const z=front*(lerp(.081,.139+.018*sweep,w)+.043*w*side+fold+.009*j)
      return v(s*x,y,z)
    }
    const color=j?0x6b396b:0x4b194b
    b.net(34,9,(u,w)=>{
      const pleat=.86+.146*sin(28*u+3*w)+.09*sin(57*u-4*w)
      return [panel(u,w),color,pleat,.15*w*w,0,.11]
    })
    edging(b,(u,w)=>{
      const p=panel(u,1-w)
      p.y+=.0028
      p.x+=s*.0032*sin(u*PI);p.z+=.0037*cos(u*PI)
      return p
    },.013,.999,18,.15)
    if(s===1&&j===1){
      // Turn the crescent with the curvature of the embroidered yoke.
      b.net(20,5,(u,w)=>{
        const a=PI*(.218+1.564*u),r=1-.21*sin(PI*u)*(1+cos(turn*w))
        const p=panel(.24+.043*cos(a)*r,.71-.236*sin(a)*r)
        const relief=.006+.002*sin(turn*w)
        p.z+=relief;p.y+=relief;p.x+=relief
        return [p,champagne,1+.31*cos(turn*w),.065,.82,.21]
      })
    }
    if(!j){
      const roll=curve([[0,.778,.105],[s*.049,.805,.093],[s*.098,.819,.054],
        [s*.122,.824,.014],[s*.096,.829,-.042],[s*.051,.825,-.079],[0,.818,-.085]])
      b.cord(roll,.018,0x6c2663,22,8,(u,w)=>[.65+.45*sin(PI*u),.87+.18*sin(turn*w*3+u*10),0,0])
    }
  }
  const clasp=v(0,.755,.152)
  b.ring(clasp,.02,.0031)
  b.ring(clasp,.015,.001,champagne)
  b.gem(clasp,.014,.015,.006,0x62245e)
  for(let j=0;j<12;j++){
    const a=turn*j/12
    b.gem(v(.02*sin(a),.755+.02*cos(a),.154),.0017,.002,.0014,champagne)
  }
  for(const s of sides){
    b.cord(t=>v(s*(.014-.006*t),.739-.041*t,.152+.002*t),.0011,champagne,3)
    b.cord(t=>v(s*(.012+.049*t),.755-.006*sin(PI*t)+.009*t,.149-.01*t),.0021,gold,7)
  }
  const pendant=v(0,.69,.15)
  b.ring(pendant,.013,.0024)
  b.gem(pendant,.009,.011,.006)
  b.cord(t=>v(0,.678-.026*t,.15),.0009,gold,4)
  b.gem(v(0,.65,.15),.0035,.008,.003,champagne)
}

function mantle(b){
  // Soft overlapping swags fan out from the base of the cowl and
  // settle against the existing overskirt just above the saddle.
  for(const s of sides){
    function swag(u,w){
      const x=u*(.126+.065*w+.025*sin(w*PI))
      const depth=.093+.097*sin(w*PI*.54)-u*u*(.016+.078*w)
      const length=.339-.127*u+.019*cos(2*PI*u)+.014*sin(14*u)+.032*s*u
      const ripple=.009*sin(u*13+w*2)+.004*cos(u*25-w*3)
      return v(x*s,.746-length*w,-depth-ripple)
    }
    b.net(20,12,(u,w)=>[swag(u,w),0x5b235f,.84+.22*sin(u*13+w*2),.32*w*w,0,.06])
    for(const side of [0,1])b.cord(t=>swag(side?t:1,side?1:t),.0022,gold,23,4,
      t=>[1,.89,side?.32:.32*t*t])
    b.net(68,1,(t,w)=>{
      const p=swag(t,.952+.011*sin(t*67)+.007*w)
      p.z-=.003
      return [p,champagne,1,.32,.9]
    })
    const dart=curve([[0,.701,-.142],[s*.062,.649,-.166],[s*.097,.583,-.193],
      [s*.113,.544,-.188],[s*.093,.518,-.182]])
    b.cord(dart,.0014,gold,15,3,t=>[1-t*t,.91,.16*t])
  }
  b.moon(v(0,.576,-.197),.048)
  b.gem(v(-.008,.574,-.201),.006,.014,.004,violet,1.91)
}

function halo(b){
  // A sliver of evening sky and two uneven lengths of spun starlight.
  for(const s of sides){
    b.cord(u=>{
      const a=PI*u*.967
      return v(s*.137*sin(a),.902+.132*cos(a),-.055-.064*sin(a))
    },.00125,0xe3b4ff,30,3,(t,w)=>[1,1.53,0,0,.67*sin(PI*(t*.8+.2))])
    const a=s<0?.693:1.184
    const star=v(s*.137*sin(a),.902+.132*cos(a),-.055-.064*sin(a))
    for(const axis of ['x','y']){
      b.cord(t=>{const p=star.clone();p[axis]+=(t-.5)*(axis==='x'?.019:.03);return p},
        .0029,0xffddff,5,3,t=>[pow(1-abs(2*t-1),2),2,0,0,.93])
    }
  }
}
function mist(b){
  for(const s of sides)for(let j=0;j<3;j++){
    b.net(32,4,(u,w)=>{
      const a=.76+u*5.31+j*.36,spread=.21+.044*sin(PI*u)+.011*j
      const taper=sin(PI*u)
      const p=v(s*(.152+.05*cos(a*1.58)+.026*sin(a*3+j*.38))+s*.029*j,
        .26+.595*u+.024*sin(a*2+.44*j)+.029*(w-.5)*taper,
        sin(a)*spread-.055+.023*w)
      return [p,w===.5?0xe4afff:0xad52ef,1.28+.26*cos(5*a),.82,0,
        taper*(w===.5?.32:.17*sin(PI*w))]
    })
    for(let k=0;k<9;k++){
      const t=(k+.61)/9,a=.76+t*5.31+j*.36
      const p=v(s*(.152+.05*cos(a*1.58)+.026*sin(a*3+j*.38))+s*.029*j,.26+.595*t+.024*sin(a*2+.44*j)+.019*sin(a*13),
        sin(a)*(.21+.044*sin(PI*t)+.011*j)-.03)
      b.net(2,4,(u,w)=>[v(p.x+.0018*sin(PI*u)*sin(turn*w),p.y+.0047*cos(PI*u),
        p.z+.0018*sin(PI*u)*cos(turn*w)),0xffdfff,1.36,.82,0,.86])
    }
  }
}

function crown(b,wand){
  const axis=wand?v(-.06,.77,.64):v(.05,.88,.46)
  axis.normalize()
  const side=v(1,0,0).addScaledVector(axis,-axis.x).normalize()
  const cross=axis.clone().cross(side)
  for(let j=0;j<5;j++){
    const path=u=>{
      const p=axis.clone().multiplyScalar((wand?.18:.189)*u-(wand?.14:.115))
      const a=turn*j/5+1.7*u
      const r=(wand?.029:.054)*sin(PI*u)**2+.006+.006*u
      return p.addScaledVector(side,r*cos(a)).addScaledVector(cross,r*sin(a))
    }
    b.cord(path,.0036,gold,12,4,u=>[.96-.63*u,1.35])
  }
  if(wand)b.gem(v(),.015,.029,.017,violet,1.93)
}

export function regalia({bones,origins,h,tip,focusAnchor}){
  const clock={value:new T.Vector4()},velvet=fabric(clock,false),light=fabric(clock,true),items=[]
  function wear(parent,origin,height,design,material=velvet){
    const b=tailor()
    design(b)
    const mesh=new T.Mesh(b.finish(height,origin),material)
    mesh.name='Sable '+design.name
    if(material===light)mesh.renderOrder=3
    parent.add(mesh);items.push(mesh)
  }
  wear(bones.head,origins.head,h,hood)
  wear(bones.head,origins.head,h,hair)
  wear(bones.body,origins.body,h,shawl)
  wear(bones.cloak,origins.cloak,h,mantle)
  wear(bones.head,origins.head,h,halo,light)
  wear(bones.cloak,origins.cloak,h,mist,light)
  wear(tip,v(),1,b=>crown(b,true))
  wear(bones.wrist1,focusAnchor.position.clone().negate(),1,b=>crown(b,false))
  function update({t,speed,step,stride,gesture,attack,jumpHeight}){
    const power=max(gesture,attack),rest=1-power
    const breath=sin(t*1.66),strideRoll=cos(stride)*speed
    clock.value.set(t,speed,power,step)
    // Her wand leads as the off hand cradles the orrery. Step roll
    // settles into the shoulders without moving either planted boot.
    bones.body.rotation.y+=-.112*rest-.063*step+.092*power
    bones.body.rotation.z+=.021*breath*rest-.025*strideRoll-.063*power
    bones.body.rotation.x-=.021*rest+.025*speed+.043*power
    bones.head.rotation.y+=.084*rest+.065*step-.11*power
    bones.head.rotation.x-=.052*rest+.047*power
    bones.head.rotation.z+=.029*cos(t*1.57)+.035*power
    bones['arm-1'].rotation.z-=.13*rest+.038*power
    bones['arm-1'].rotation.x-=(.051+.043*breath-.053*step)*rest
    bones['fore-1'].rotation.x-=.137*rest
    bones.arm1.rotation.z+=.059*rest+.105*power
    bones.arm1.rotation.x+=(.07+.091*step)*rest
    bones.fore1.rotation.x-=(.29-.066*breath)*rest+.092*power
    bones.wrist1.rotation.z+=.14*rest
    bones['wrist-1'].rotation.x+=.326*rest
    // Gather the wand across her body, leaving the moon hand free.
    const idle=rest*(1-speed)
    bones.body.rotation.y-=.225*idle
    bones.head.rotation.y+=.203*idle
    bones['arm-1'].rotation.y+=.49*idle
    bones['fore-1'].rotation.x-=.128*idle
    bones['wrist-1'].rotation.z-=.93*idle
    bones.arm1.rotation.x-=.29*idle
    bones.wrist1.rotation.x+=.39*idle
    bones.cloak.rotation.x+=.028*speed+.033*power+.071*min(1,jumpHeight)
  }
  function dispose(){
    for(const mesh of items){mesh.removeFromParent();mesh.geometry.dispose()}
    velvet.dispose();light.dispose()
  }
  return {update,dispose}
}
