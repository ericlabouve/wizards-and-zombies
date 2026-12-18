import {regalia,chased} from './ossuaryCast.js'
import {anatomy,chooseAnatomy,weathered} from './ossuary.js'
import * as T from 'three'

const {sin,cos,min,max,PI,sqrt,atan2,acos}=Math,tau=2*PI
const {smoothstep,clamp,lerp}=T.MathUtils
const gold=0xe5a540,bright=0xffdb83,brass=0xb16429,ink=0x101532,steel=0x234160,
  ivory=0xffebbc,blue=0x1d4ca4,vermilion=0xec3925,red=0xa31920,wine=0x510f20,
  gem=0x69fff3,black=0x07081b,pearl=0xffffef
const metal=1,china=2,eye=3,heart=4,sable=5,lacquer=6,soft=7,marrow=8,tissue=9,voided=10,ghost=11

// Kiln painting in cylindrical longitude. The curling waves share a continuous
// baseline around the shell. Smaller scallops return on the shoulders.
function porcelain(lite){
  const canvas=document.createElement('canvas')
  canvas.width=lite?768:1536;canvas.height=canvas.width/2
  const c=canvas.getContext('2d'),scale=canvas.width/1536
  c.scale(scale,scale)
  let seed=1931
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const white='#fff1c8',deep='#0b2165',azure='#286acc',gilt='#e69c31'
  c.fillStyle=white;c.fillRect(0,0,1536,768)
  c.lineJoin='round';c.lineCap='round'
  function stroke(color,width){c.strokeStyle=color;c.lineWidth=width;c.stroke()}
  function ring(x,y,r,color,w){
    c.beginPath();c.arc(x,y,r,0,tau);stroke(color,w)
  }
  for(const [y,height,color] of [[0,72,deep],[73,6,gilt],[91,5,deep],[477,291,deep],[486,9,gilt],[505,3,white]]){
    c.fillStyle=color;c.fillRect(0,y,1536,height)
  }
  for(let j=0;j<7;j++)for(let i=-1;i<22;i++){
    const x=76.8*(i+(j%2)*.5),y=143+40*j
    c.beginPath();c.arc(x,y,38.4,PI,tau);c.fillStyle=white;c.fill()
    for(const r of [10,21,32]){
      c.beginPath();c.arc(x,y,r,PI,tau);stroke(r===21?'#84a5b6':'#c7c4ac',2.5)
    }
  }
  for(let i=-1;i<7;i++){
    c.save();c.translate(i*256,0)
    c.beginPath();c.moveTo(-48,469);c.bezierCurveTo(-19,397,54,400,71,313)
    c.bezierCurveTo(87,211,178,157,232,256)
    c.bezierCurveTo(167,224,154,325,217,347)
    c.bezierCurveTo(274,367,298,318,331,288)
    c.lineTo(338,476);c.lineTo(-48,476);c.closePath()
    c.fillStyle=deep;c.fill();stroke(deep,4)
    for(let k=0;k<6;k++){
      c.beginPath();c.moveTo(-6+k*23,449+k*4)
      c.bezierCurveTo(64+k*15,399,75+k*10,179+k*9,202,236)
      stroke(k===2?gilt:k%2===0?azure:white,k===2?4:k%2===0?9:2.6)
    }
    c.beginPath();c.moveTo(77,313);c.bezierCurveTo(78,206,192,165,233,260)
    c.bezierCurveTo(211,244,194,273,209,284)
    c.bezierCurveTo(175,274,217,233,170,256)
    c.bezierCurveTo(176,244,168,235,152,239)
    c.bezierCurveTo(127,230,114,262,98,253)
    c.closePath();c.fillStyle=white;c.fill();stroke(deep,3)
    c.beginPath();c.moveTo(174,321);c.bezierCurveTo(190,408,289,347,332,283);stroke(azure,9)
    c.beginPath();c.moveTo(180,356);c.bezierCurveTo(215,416,305,352,318,339);stroke(white,5)
    for(let j=0;j<26;j++){
      const x=112+rand()*112,y=192+rand()*107
      c.beginPath();c.arc(x,y,1+rand()*4.5,0,tau)
      c.fillStyle=j%7?white:gilt;c.fill()
    }
    for(const x of [28,156]){
      ring(x,552,19,gilt,5);ring(x,552,12,azure,4)
    }
    c.restore()
  }
  // Repair a fired shell along a branching fracture. Gold follows the
  // crack, crossing the original glaze and the painted waves alike.
  function mend(x,y,angle,count,width){
    c.beginPath();c.moveTo(x,y)
    const paths=[]
    for(let i=0;i<count;i++){
      const a=angle+(rand()-.5)*1.72,h=6+9*rand()
      x+=cos(a)*h;y+=sin(a)*h;c.lineTo(x,y)
      if(width>2&&i%10===7)paths.push([x,y,angle+(rand()<.5?-1:1)*1.05])
    }
    stroke('#371e18',width+2);stroke(gilt,width);stroke('#ffe3a8',width*.27)
    for(const p of paths)mend(...p,8,1.3)
  }
  for(let i=0;i<10;i++)mend(i*163+23,0,1.24+.68*rand(),80,3+rand()*2)
  // Fine cobalt blossoms under the gilded repairs around the shoulder.
  for(let i=0;i<18;i++){
    c.save();c.translate(84*i+33,107+42*(i%3))
    for(let j=0;j<6;j++){
      c.rotate(PI/3)
      c.beginPath();c.ellipse(0,11,5.5,11,0,0,tau)
      c.fillStyle=i%2?deep:azure;c.fill();stroke(gilt,1.1)
    }
    ring(0,0,4,gilt,4);c.restore()
  }
  c.globalAlpha=.19
  for(let i=0;i<24000;i++){
    c.fillStyle=rand()<.56?deep:white;c.fillRect(rand()*1536,rand()*768,1+rand()*2,2)
  }
  const texture=new T.CanvasTexture(canvas)
  texture.wrapS=T.RepeatWrapping;texture.colorSpace=T.SRGBColorSpace
  texture.anisotropy=4
  return texture
}

function glaze(lite,pulse){
  const m=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:59,specular:0x766879})
  m.waves=porcelain(lite)
  m.onBeforeCompile=s=>{
    s.uniforms.turns=pulse.turns
    s.uniforms.waves={value:m.waves};s.uniforms.inkState=pulse
    const vary='varying vec2 panel;flat varying float finish;varying vec3 grain;\n'
    s.vertexShader=vary+'attribute float coat;\n'+s.vertexShader.replace('#include <uv_vertex>',
      '#include <uv_vertex>\npanel=uv;finish=coat;grain=position;')
    s.fragmentShader=weathered+chased+vary+'uniform float turns;uniform vec3 inkState;uniform sampler2D waves;\n'+s.fragmentShader
      .replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        vec3 viewDir=normalize(vViewPosition);
        vec3 ray=inverseTransformDirection(reflect(-viewDir,normal),viewMatrix);
        float rim=pow(1.-max(.0,dot(normal,viewDir)),3.);
        float band=exp(-16.*abs(ray.y-.15));
        float sky=pow(max(.0,dot(ray,normalize(vec3(-.18,.241,-1.)))),86.);
        vec3 light=vec3(.116,.181,.261)*(.24+.76*smoothstep(.0,.65,ray.y))
            +vec3(.33,.239,.139)*band+vec3(1.,.67,.42)*sky;
        vec2 tile=grain.xy+grain.z*vec2(.448,-.787);
        float mottling=.5+.5*cos(43.*tile.x+6.*sin(tile.y*12.))*sin(tile.y*57.);
        float salt=.5+.5*sin(dot(tile,vec2(189.,336.))+6.2*sin(tile.y*95.));
        float wear=smoothstep(.637,.821,.44*salt+.56*mottling);
        if(panel.y<-.5){
          vec3 n=inverseTransformDirection(normal,viewMatrix);
          vec3 v=inverseTransformDirection(viewDir,viewMatrix);
          vec3 c=regaliaColor(panel.x,grain,n,v,mottling,turns,inkState.z);
          diffuseColor.rgb=.56*c;
          totalEmissiveRadiance+=.51*c;
          specularStrength*=.14;
        }else if(turns>=1.&&finish!=4.&&finish!=5.){
          float detail=1.-smoothstep(.003,.016,length(fwidth(tile)));
          float grit=.46+.19*sin(6.*tile.x+4.57*tile.y)+.37*mottling-.22*mix(.5,salt,detail);
          float cut=faults(tile*1.421,grit);
          if(finish==2.){
            // Keep chips of the cobalt glaze between exposed septa.
            float arc=sin(23.*panel.x+4.8*cos(panel.y*7.)+.14*sin(42.*tile.x));
            float hole=arc+.63*cos(27.*panel.y)+.021*salt;
            if(hole>.226&&panel.y<.869)discard;
            vec3 china=texture2D(waves,panel).rgb;
            diffuseColor.rgb=mix(china*vec3(.57,.6,.73),vec3(.013,.019,.129),.61);
            diffuseColor.rgb=mix(diffuseColor.rgb,chalk(grit,cut),smoothstep(.021,.16,hole));
            totalEmissiveRadiance+=.23*light+rim*.041;
          }else if(finish==8.){
            diffuseColor.rgb=chalk(grit,cut);
            totalEmissiveRadiance+=diffuseColor.rgb*(.123+.136*rim);
          }else if(finish==9.||finish==6.){
            diffuseColor.rgb=sinew(grit,59.*panel.y);
            totalEmissiveRadiance+=diffuseColor.rgb*(.19+.33*rim);
          }else if(finish==11.||finish==3.){
            float spark=pow(max(0.,dot(normal,viewDir)),4.);
            diffuseColor.rgb=wisp*.064;
            totalEmissiveRadiance+=wisp*(finish==11.?.119+spark*(1.417+.23*sin(inkState.z*3.7)):.3);
          }else if(finish==1.){
            diffuseColor.rgb=bronze(grit,cut);
            totalEmissiveRadiance+=light*.51+.063*rim+diffuseColor.rgb*.137;
          }else{
            diffuseColor.rgb*=.37;
            totalEmissiveRadiance+=.049*light;
          }
          specularStrength*=.34;
        }else if(finish==1.){
          diffuseColor.rgb*=.53+.32*ray.y-.17*wear;
          float gleam=pow(max(0.,dot(ray,normalize(vec3(-.67,.19,.821)))),12.);
          totalEmissiveRadiance+=light*vec3(1.83,1.14,.56)*(1.-.66*wear)+vec3(.25,.163,.046)*rim
            +vec3(1.22,.66,.195)*gleam;
        }else if(finish==2.){
          vec3 china=texture2D(waves,panel).rgb;
          diffuseColor.rgb=china*(.87+.13*mottling-.23*wear);
          totalEmissiveRadiance+=vec3(.52,.27,.02)*max(0.,china.r-china.b-.31);
          totalEmissiveRadiance+=light*.41+vec3(.19,.17,.12)*rim;
        }else if(finish==3.){
          totalEmissiveRadiance+=diffuseColor.rgb*(.83+rim*.71);
        }else if(finish==4.){
          vec3 core=mix(vec3(.039,.543,.616),vec3(2.8,.31,.026),inkState.x);
          diffuseColor.rgb=core*.23;
          totalEmissiveRadiance+=core*(.67+.26*sin(inkState.z*12.)+rim);
        }else if(finish==5.){
          float strand=.5+.5*cos(106.812*panel.y+sin(panel.x*6.));
          float drop=smoothstep(.37,.95,panel.x);
          diffuseColor.rgb=mix(vec3(.28,.192,.131),vec3(.004,.006,.027),smoothstep(.14,.45,panel.x));
          totalEmissiveRadiance+=vec3(.037,.257,.96)*(.11+.76*strand+rim)*(.16+inkState.y*drop*1.74);
        }else if(finish==6.||finish==7.){
          float fleck=.5+.5*sin(112.*grain.y+6.*sin(52.*grain.x+grain.z*17.));
          diffuseColor.rgb*=vec3(.65,.49,.53)*(.65+.25*fleck+.37*mottling);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.29,.117,.041),wear*.55);
          totalEmissiveRadiance+=vec3(.55,.27,.07)*wear*pow(fleck,3.)*.29;
          float gleam=pow(max(0.,dot(ray,normalize(vec3(1.,.66,.53)))),19.);
          totalEmissiveRadiance+=light*.33+diffuseColor.rgb*(.052+.34*rim)
            +vec3(1.,.58,.32)*gleam*.47;
        }else totalEmissiveRadiance+=light*.26;
      `)
  }
  return m
}

// The shell, clockwork and limbs share a single draw. Hard plates ride a
// single joint, so moving a pincer never stretches its painted trim.
function workshop(lite){
  const pos=[],norm=[],rgb=[],uv=[],coat=[],joints=[],weight=[],index=[],bones=[]
  const vec=new T.Vector3(),normal=new T.Vector3(),tint=new T.Color()
  const N=lite?8:13
  function bone(parent,x=0,y=0,z=0){
    const b=new T.Bone()
    b.position.set(x,y,z)
    b.rest=b.position.clone()
    if(parent){parent.add(b);b.rest.add(parent.rest)}
    b.slot=bones.length;bones.push(b)
    return b
  }
  function place(b,g,color,finish=0){
    const attr=g.attributes,start=pos.length/3
    tint.setHex(color)
    const x=b.rest.x,y=b.rest.y,z=b.rest.z
    for(let i=0;i<attr.position.count;i++){
      vec.fromBufferAttribute(attr.position,i);pos.push(x+vec.x,y+vec.y,z+vec.z)
      normal.fromBufferAttribute(attr.normal,i);norm.push(normal.x,normal.y,normal.z)
      rgb.push(tint.r,tint.g,tint.b)
      uv.push(attr.uv.getX(i),attr.uv.getY(i));coat.push(finish)
      joints.push(b.slot,0,0,0);weight.push(1,0,0,0)
    }
    if(g.index)for(const id of g.index.array)index.push(id+start)
    else for(let i=0;i<attr.position.count;i++)index.push(i+start)
  }
  function orb(b,p,r,color,kind=0,detail=N,rz=0){
    const g=new T.SphereGeometry(1,detail,max(5,Math.round(detail*.69)))
    place(b,g.scale(...r).rotateZ(rz).translate(...p),color,kind)
  }
  function jewel(b,p,r,color,kind=eye){
    place(b,new T.OctahedronGeometry(1).scale(...r).translate(...p),color,kind)
  }
  function ring(b,p,r,t,color,rx=0,ry=0){
    place(b,new T.TorusGeometry(r,t,lite?4:5,r>.24?N*2:N).rotateX(rx).rotateY(ry).translate(...p),color,metal)
  }
  function rod(b,a,end,r1,r2,color,kind=metal,count=lite?6:9){
    const v=new T.Vector3(...a),w=new T.Vector3(...end),delta=w.clone().sub(v)
    const g=new T.CylinderGeometry(r2,r1,delta.length(),count,1,false)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize()))
    place(b,g.translate(...v.lerp(w,.5).toArray()),color,kind)
  }
  function curve(b,marks,thickness,color,kind=metal,steps=marks.length*2){
    const path=new T.CatmullRomCurve3(marks.map(p=>new T.Vector3(...p)))
    place(b,new T.TubeGeometry(path,steps,thickness,lite?4:6,false),color,kind)
  }
  // Sweep a fluted, tapered profile over a curved centreline.
  function horn(b,marks,radii,color,kind=lacquer,flatten=1,sides=N){
    const path=new T.CatmullRomCurve3(marks.map(p=>new T.Vector3(...p)))
    const n=(marks.length-1)*(lite?2:3),frames=path.computeFrenetFrames(n,false)
    const g=new T.TubeGeometry(path,n,1,sides,false)
    const v=g.attributes.position
    for(let row=0;row<=n;row++){
      const a=row/n,cell=a*(radii.length-1),i=min(radii.length-2,Math.floor(cell))
      const r=max(.001,lerp(radii[i],radii[i+1],cell-i)),center=path.getPointAt(a)
      for(let j=0;j<=sides;j++){
        const t=j*tau/sides
        vec.copy(center).addScaledVector(frames.normals[row],-r*cos(t))
          .addScaledVector(frames.binormals[row],r*flatten*sin(t))
        v.setXYZ(row*(sides+1)+j,vec.x,vec.y,vec.z)
      }
    }
    g.computeVertexNormals()
    place(b,g,color,kind)
  }
  function finish(material){
    const g=new T.BufferGeometry()
    for(const [name,size,list] of [['position',3,pos],['normal',3,norm],['color',3,rgb],['uv',2,uv],['coat',1,coat],['skinWeight',4,weight]]){
      g.setAttribute(name,new T.Float32BufferAttribute(list,size))
    }
    g.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4))
    anatomy(g,index,i=>coat[i]===soft?-1:coat[i]>=marrow?1:0)
    const m=new T.SkinnedMesh(g,material)
    m.name='The Ink Regent'
    m.add(bones[0])
    const skeleton=new T.Skeleton(bones)
    m.bind(skeleton);m.castShadow=true;m.receiveShadow=true
    m.boundingSphere=new T.Sphere(new T.Vector3(0,1.32,0),3.35)
    g.addEventListener('dispose',()=>skeleton.dispose())
    return m
  }
  return {bone,orb,jewel,ring,rod,curve,horn,place,finish,N}
}

function carapace(shop,body,lite){
  const {bone,orb,jewel,horn,ring,curve,rod,N}=shop
  const shell=bone(body,0,.773,-.452)
  orb(shell,[0,0,0],[.969,.932,.862],ivory,china,lite?28:48)
  // A gold volute follows the curve of the nautilus on the far side.
  const whorl=[],edge=[]
  for(let i=0;i<=70;i++){
    const q=i/70,t=-.54+q*12.69,r=.033+.923*q,x=r*cos(t),y=r*sin(t)
    const z=-.866*sqrt(1-r*r)
    whorl.push([x*.974,y*.934,z]);edge.push([x*.974,y*.934,z-.028])
  }
  curve(shell,whorl,.047,ink,0,108)
  curve(shell,edge,.027,bright,metal,108)
  ring(shell,[0,0,-.88],.127,.026,gold)
  jewel(shell,[0,0,-.908],[.088,.139,.072],gem)
  for(let j=0;j<12;j++){
    const t=tau*j/12,x=.877*cos(t),y=.877*sin(t)
    rod(shell,[.91*x,.91*y,-.41],[x,y,-.44],.045,.077,gold)
  }
  // Miniature bronze shrine on its back. Ridges turn up at the
  // corners like the shell's own lip.
  for(let i=0;i<3;i++){
    const y=.945+i*.114,r=.31-.067*i
    for(const s of [-1,1]){
      for(const f of [-1,1]){
        const a=[s*r,y+.052,f*r*.65-.21],b=[s*r,y-.011,-.21]
        rod(shell,[a[0]*.68,y-.16,a[2]],a,.014,.016,brass)
        if(f===1)curve(shell,[a,b,[s*r,y+.052,-f*r*.65-.21]],.013,gold,5)
        rod(shell,[0,y+.077,-.21],a,.063,.009,brass)
      }
      curve(shell,[[-r,y+.052,s*r*.65-.21],[0,y-.02,s*r*.65-.21],
        [r,y+.052,s*r*.65-.21]],.014,bright,7)
    }
    orb(shell,[0,y-.03,-.205],[r*.85,.085,r*.56],ink,0,10)
  }
  rod(shell,[0,1.14,-.21],[0,1.467,-.21],.069,.003,gold)
  // Scalloped collar and the raised ribs of the shell.
  for(let i=0;i<2;i++)ring(shell,[0,0,-.084*i],.943,.027,i?bright:brass)
  for(let j=-5;j<=5;j++){
    const t=j*.331,x=sin(t),y=cos(t)
    const h=.125+(j%2?.053:.134)
    const p=[.923*x,.915*y,-.022]
    horn(shell,[p,[1.045*x,1.039*y,-.056],[(.95+h)*x,(.941+h)*y,-.236]],
      [.088,.073,0],gold,metal,1,8)
    orb(shell,[.93*x,.91*y,.122],[.055,.059,.045],bright,metal,8)
    if(!lite){
      const arc=[]
      for(let i=0;i<=9;i++){
        const b=.074+i*.077
        arc.push([.973*x*cos(b),.938*y*cos(b),.867*sin(b)])
      }
      curve(shell,arc,.012,brass)
    }
  }
  // The office of regent is marked by a three-pointed diadem.
  for(const s of [-1,1]){
    curve(shell,[[0,.476,.754],[s*.259,.553,.667],[s*.46,.597,.509],[s*.698,.602,.281]],.032,gold)
    horn(shell,[[s*.077,.548,.711],[s*.21,.721,.591],[s*.335,.823,.53],[s*.417,.984,.436]],
      [.054,.075,.062,0],bright,metal,.72,9)
    jewel(shell,[s*.182,.636,.675],[.066,.108,.053],blue,0)
  }
  jewel(shell,[0,.716,.666],[.138,.308,.101],gold,metal)
  jewel(shell,[0,.72,.743],[.074,.157,.06],gem)
  return shell
}

function face(shop,body,lite){
  const {bone,orb,jewel,ring,rod,curve,horn,N}=shop
  orb(body,[0,-.035,.134],[.809,.483,.684],ink,0,N+5)
  orb(body,[0,.203,.204],[.846,.418,.655],red,soft,N+8)
  for(let i=0;i<3;i++){
    const y=-.272+i*.092
    curve(body,[[-.549,y,.478],[-.318,y-.036,.733],[0,y-.055,.78],[.318,y-.036,.733],[.549,y,.478]],.026,i%2?brass:gold)
  }

  // Raised enamel mask and the central screw fastening it to the helm.
  orb(body,[0,.316,.633],[.393,.196,.251],ink,0,N)
  orb(body,[0,.314,.683],[.326,.134,.232],blue,0,N)
  for(const s of [-1,1]){
    curve(body,[[s*.439,.324,.784],[s*.201,.432,.829],[s*.089,.418,.881],[0,.276,.933]],.026,bright)
    curve(body,[[s*.403,.249,.743],[s*.266,.229,.831],[s*.115,.216,.9],[0,.161,.897]],.015,brass)
    for(let j=0;j<3;j++){
      const x=.136+.094*j
      orb(body,[s*x,.314,.910-.314*x],[.027,.024,.032],gold,metal,7)
    }
  }
  jewel(body,[0,.324,.926],[.078,.143,.047],gold,metal)
  jewel(body,[0,.323,.962],[.04,.064,.029],gem)
  const eyes=[],gates=[],feelers=[]
  for(const s of [-1,1]){
    orb(body,[s*.504,.169,.547],[.326,.206,.236],vermilion,soft,N,-.32*s)
    curve(body,[[s*.24,.293,.794],[s*.435,.259,.833],[s*.703,.218,.765],[s*.793,.179,.626]],.036,bright)
    horn(body,[[s*.661,.21,.397],[s*.807,.318,.451],[s*.925,.506,.387]],
      [.091,.083,0],bright,metal,1,8)
    const stalk=bone(body,s*.327,.346,.577)
    rod(stalk,[0,0,0],[0,.246,.115],.099,.067,brass)
    orb(stalk,[0,.197,.068],[.112,.107,.111],gold,metal,9)
    const lens=bone(stalk,0,.278,.113)
    orb(lens,[0,0,0],[.192,.175,.184],ink,0,N)
    ring(lens,[0,0,.083],.149,.034,gold)
    orb(lens,[0,0,.11],[.137,.128,.087],black)
    ring(lens,[0,0,.181],.081,.013,bright)
    orb(lens,[0,.002,.185],[.078,.077,.03],0x26e9dd,eye)
    orb(lens,[0,0,.212],[.025,.064,.013],black,0,9)
    orb(lens,[-.024,.036,.222],[.019,.019,.015],pearl,eye,7)
    // Heavy armoured brows over luminous slit pupils.
    orb(lens,[.013*s,.132,.111],[.19,.062,.084],vermilion,lacquer,11,.328*s)
    curve(lens,[[-.144*s,.065,.174],[0,.108,.205],[.133*s,.149,.161],[s*.218,.212,.097]],.019,bright)
    eyes.push({s,stalk,lens})

    const cheek=bone(body,s*.181,.255,.692)
    horn(cheek,[[0,0,0],[.078*s,-.077,.166],[.103*s,-.196,.257],[.039*s,-.251,.327]],
      [.055,.073,.051,0],ivory,lacquer,.7,9)
    // Long gilded whiskers frame the dial.
    horn(cheek,[[s*.13,.09,.07],[s*.48,.588,.24],[s*.93,.679,.387],
      [s*1.21,.49,.389],[s*1.49,-.095,.33]],[.034,.021,.014,.011,.002],brass,metal,1,6)
    curve(cheek,[[.148*s,.046,0],[.376*s,.154,.135],[.576*s,.389,.102],[.684*s,.646,-.044]],.012,gold)
    jewel(cheek,[s*.684,.646,-.044],[.024,.054,.025],bright,metal)
    feelers.push({s,cheek})

    const gate=bone(body,s*.36,-.019,.789)
    orb(gate,[-s*.157,0,.13],[.173,.236,.094],vermilion,lacquer,12)
    curve(gate,[[s*.003,.013,.16],[-s*.098,.166,.17],[-s*.261,.184,.155],[-s*.294,0,.184],[-s*.21,-.186,.167]],.019,gold)
    for(let j=0;j<3;j++)orb(gate,[-s*.16,(j-1)*.088,.214],[.023,.023,.02],bright,metal,7)
    gates.push({s,gate})
  }
  ring(body,[0,-.018,.827],.253,.047,brass)
  ring(body,[0,-.018,.877],.195,.023,bright)
  orb(body,[0,-.018,.846],[.189,.194,.068],black)
  ring(body,[0,-.018,.916],.142,.012,gold)
  jewel(body,[0,-.018,.923],[.135,.168,.118],gem,heart)
  for(let j=0;j<8;j++){
    const a=j*tau/8
    orb(body,[.239*cos(a),-.018+.239*sin(a),.896],[.03,.03,.028],bright,metal,7)
  }
  return {eyes,gates,feelers}
}

function legs(shop,root,lite){
  const {bone,orb,ring,horn,rod,curve}=shop
  const legs=[]
  for(const s of [-1,1])for(let i=0;i<3;i++){
    const x=.465*s,z=.348-i*.351
    const hip=bone(root,x,.672,z),knee=bone(hip,0,0,.572),toe=bone(knee,0,0,.866)
    horn(hip,[[0,0,0],[0,.043,.25],[0,.026,.431],[0,0,.56]],
      [.094,.143,.109,.069],red,soft,1,9)
    rod(hip,[0,0,.42],[0,0,.476],.128,.119,gold)
    curve(hip,[[0,.086,0],[0,.184,.213],[0,.147,.382],[0,.086,.553]],.017,bright)
    orb(knee,[0,0,0],[.14,.135,.132],steel,0,10)
    rod(knee,[-.143,0,0],[.143,0,0],.081,.081,brass)
    for(const side of [-1,1])orb(knee,[.143*side,0,0],[.035,.048,.048],bright,metal,7)
    horn(knee,[[0,0,.024],[0,.045,.186],[0,.086,.332],[0,.054,.601],[0,0,.842]],
      [.084,.124,.119,.071,.028],vermilion,soft,.84,10)
    curve(knee,[[0,.098,.078],[0,.182,.212],[0,.181,.411],[0,.084,.665]],.017,gold)
    horn(knee,[[0,.114,.225],[0,.236,.167],[0,.309,.031]],[.065,.049,0],bright,metal,1,7)
    rod(knee,[0,.017,.72],[0,.008,.761],.073,.068,brass)
    orb(toe,[0,0,0],[.063,.055,.067],gold,metal,7)
    horn(toe,[[0,0,0],[0,-.014,.089],[0,-.052,.171]],[.06,.051,0],ink,0,1,7)
    legs.push({s,i,x,z,hip,knee,toe})
  }
  return legs
}

function stylus(shop,claw,lite){
  const {bone,orb,jewel,horn,rod,ring,curve}=shop
  const pen=bone(claw,0,.196,-.023)
  rod(pen,[0,-.721,0],[0,.859,0],.048,.061,ink,0,12)
  orb(claw,[0,.177,0],[.154,.126,.129],brass,metal,9)
  rod(pen,[0,-.069,0],[0,.147,0],.091,.091,gold,metal,10)
  for(let i=0;i<3;i++){
    const a=i*tau/3
    rod(pen,[.048*cos(a),-.668,.048*sin(a)],[.059*cos(a),.804,.059*sin(a)],.008,.008,gold)
  }
  for(const y of [-.674,.38,.71,.762])ring(pen,[0,y,0],.059,.017,bright,PI/2)
  rod(pen,[0,.791,0],[0,.968,0],.082,.117,brass)
  rod(pen,[0,.833,0],[0,.905,0],.102,.114,ivory)
  ring(pen,[0,.959,0],.115,.022,bright,PI/2)
  jewel(pen,[0,-.741,0],[.082,.145,.082],gold,metal)
  const nib=bone(pen,0,.957,0)
  horn(nib,[[0,0,0],[.007,.147,.011],[.036,.263,.024],[.097,.405,.014],[.136,.511,-.043]],
    [.093,.141,.127,.054,0],ink,sable,1,lite?11:23)
  for(let i=0;i<(lite?5:12);i++){
    const a=i*tau/(lite?5:12),x=cos(a),z=sin(a)
    curve(nib,[[.087*x,.014,.087*z],[.14*x,.132,.14*z],[.037+.123*x,.273,.125*z],[.114+.047*x,.404,.049*z]],
      .006,i%3?blue:ivory,i%3?sable:metal)
  }
  const drop=bone(nib,.127,.515,-.044)
  orb(drop,[0,0,0],[.042,.065,.041],blue,sable,9)
  const knot=bone(pen,0,-.794,0)
  curve(knot,[[0,0,0],[.047,-.078,-.022],[0,-.147,-.027],[-.047,-.078,-.022],[0,0,0]],.012,gold)
  for(let j=-2;j<=2;j++){
    curve(knot,[[0,-.142,-.028],[.008*j,-.214,-.035],[.024*j,-.342,-.059]],.012,red,lacquer)
  }
  return {pen,nib,drop,knot}
}

function arms(shop,body,lite){
  const {bone,orb,jewel,horn,ring,rod,curve,N}=shop,arms=[]
  for(const s of [-1,1]){
    const writing=s===1
    const upper=bone(body,s*.573,.116,.256)
    const wrist=bone(upper,s*.571,.094,.602)
    horn(upper,[[0,0,0],[s*.296,-.112,.112],[s*.503,-.144,.226],[s*.571,.055,.612]],
      [.163,.148,.198,.138],wine,soft)
    orb(upper,[s*.423,-.051,.271],[.216,.195,.212],ivory,china,N)
    ring(upper,[s*.41,-.07,.333],.193,.026,bright)
    rod(upper,[s*.472,-.104,.322],[s*.551,.003,.495],.169,.147,brass)
    rod(upper,[s*.534,-.011,.456],[s*.569,.056,.579],.165,.186,ink,0)
    ring(upper,[s*.565,.038,.551],.179,.026,gold,-.41)
    const claw=bone(wrist)
    // Distinct opposing jaws. The dactyl pivots around the gold side pin.
    orb(claw,[0,-.026,0],[.401,.334,.278],red,soft,N+5)
    horn(claw,[[s*.063,-.174,0],[s*.231,.112,0],[s*.308,.358,0],[s*.246,.605,0],[s*.096,.781,.015]],
      [.134,.227,.159,.109,.041],vermilion,soft,1,N)
    horn(claw,[[s*.204,.639,0],[s*.121,.757,0],[-s*.014,.829,.019]],
      [.09,.077,0],ivory,metal,1,10)
    curve(claw,[[s*.307,.059,.191],[s*.378,.287,.153],[s*.343,.484,.107],[s*.227,.642,.085]],.014,bright)
    const jaw=bone(claw,-s*.18,.022,.03)
    horn(jaw,[[0,0,0],[-s*.115,.21,0],[-s*.113,.406,0],[s*.012,.579,.022]],
      [.093,.137,.108,.045],vermilion,soft,1,12)
    horn(jaw,[[-s*.035,.485,.016],[s*.014,.594,.021],[s*.121,.659,.013]],
      [.085,.063,0],ivory,metal,1,9)
    for(let i=0;i<3;i++){
      const y=.221+i*.118
      rod(jaw,[-s*.043,y,0],[s*.082,y+.06,0],.057,.001,ivory,metal,7)
      rod(claw,[s*.206,y+.089,0],[s*.075,y+.074,0],.062,.001,ivory,metal,7)
    }
    for(let i=0;i<7;i++){
      const a=(i-3)*.34,p=[s*.329*cos(a),.254*sin(a),.138]
      const end=[s*.408*cos(a),.361*sin(a)+.052,.25]
      rod(claw,p,end,.055,.014,i%2?wine:brass,i%2?lacquer:metal,7)
      orb(claw,p,[.042,.053,.05],gold,metal,6)
    }
    // Brass bezels with an eight-pointed insignia inset in the lacquer.
    const p=[-.018*s,-.049,.264]
    ring(claw,p,.193,.028,brass)
    ring(claw,[p[0],p[1],.282],.158,.012,bright)
    orb(claw,p,[.176,.176,.037],ink)
    for(let j=0;j<8;j++){
      const a=tau*j/8,r=j%2?.109:.156
      rod(claw,[p[0],p[1],.305],[p[0]+r*cos(a),p[1]+r*sin(a),.299],.035,.001,bright,metal,5)
    }
    jewel(claw,[p[0],p[1],.319],[.063,.081,.044],gem)
    for(let j=0;j<3;j++){
      const y=j*.112+.024
      horn(claw,[[s*.357,y,0],[s*.456,y+.044,0],[s*.515,y+.104,0]],
        [.059,.044,0],gold,metal,1,7)
    }
    arms.push({s,upper,wrist,claw,jaw,brush:writing?stylus(shop,claw,lite):null})
  }
  return arms
}

// A cracked nautilus with the chamber walls still attached. Leave the
// shrine, brush and opening heart in place so all tells survive the molt.
function relic(shop,body,shell,mask,limbs,pincers){
  const {orb,horn}=shop
  function bone(j,path,width,ratio=1){
    horn(j,path,width,pearl,marrow,ratio,7)
  }
  function meat(j,path,width){
    horn(j,path,width,wine,tissue,.73,6)
  }
  for(let i=0;i<19;i++){
    const a=i*tau/19
    const rib=[]
    for(let j=0;j<8;j++){
      const v=(j-3.5)*.37,t=a+.214*v
      rib.push([.933*cos(t)*cos(v),.901*sin(t)*cos(v),.808*sin(v)])
    }
    if(i%5===3)rib.splice(5)
    bone(shell,rib,[.057,.047,.033,.051,.036,.012])
    if(i<10&&i%3!==0){
      const [x,y,z]=rib[4]
      meat(shell,[rib[3],rib[4],[x*.953,y*.88,z+.14],[x*.936,y*.49-.188,z+.204]],
        [.023,.079,.041,0])
    }
  }
  orb(shell,[0,.023,.09],[.391,.421,.357],wine,tissue,12)
  for(const {lens,s} of mask.eyes){
    orb(lens,[0,.009,.039],[.217,.198,.17],pearl,marrow,11)
    orb(lens,[0,0,.156],[.17,.152,.087],black,voided,12)
    orb(lens,[0,.001,.247],[.083,.088,.066],gem,ghost,13)
    bone(lens,[[s*.181,.012,.139],[s*.123,.14,.178],[s*.021,.16,.197],
      [-s*.109,.116,.19],[-s*.183,.036,.163]],[.029,.069,.046,.043,.029])
    const arch=[[s*.224,.388,.644],[s*.457,.417,.676],[s*.753,.256,.49],[s*.901,.11,.389]]
    bone(body,arch,[.077,.143,.114,.017],.77)
    for(let i=0;i<3;i++){
      const x=s*(.217-.058*i)
      bone(body,[[x,.209,.963],[x,.135,1.039],[x*.91,.037-.024*sin(i),1.063]],[.044,.028,0])
      bone(body,[[x,-.224,.942],[x,-.176,1.032],[x*.96,-.103,1.061]],[.036,.024,0])
    }
    for(let i=0;i<4;i++){
      const x=.289+i*.096,y=.301-.044*i,z=.764-.04*i
      bone(body,[[s*x,y,z],[s*(x+.041),y-.122,z+.042],[s*x,y-.242-.063*cos(3*i),z+.061]],
        [.061,.042,.002])
    }
    for(let i=0;i<5;i++){
      const z=.512-.188*i
      bone(body,[[s*.31,.29,z],[s*.723,.213,z-.069],[s*.797,-.082,z-.083],[s*.596,-.312,z-.17]],
        [.071,.068,.059,.027])
    }
  }
  for(const {hip,knee,s,i} of limbs){
    bone(hip,[[0,0,0],[0,.03,.218],[0,.048,.38],[0,0,.562]],[.108,.061,.082,.076])
    bone(knee,[[0,0,0],[0,.047,.207],[0,.084,.367],[0,.043,.604],[0,0,.863]],
      [.116,.084,.061,.043,.039])
    bone(knee,[[0,0,.071],[s*.067,-.019,.242],[s*.083,-.029,.431],[0,.016,.68]],[.032,.043,.023,.038])
    meat(hip,[[0,0,0],[s*.011,.061,.193],[s*.074,.019,.351],[s*.122,-.149,.441]],
      [.062,.13,.073,0])
    meat(knee,[[0,.061,.022],[s*.063,.114,.186],[s*.085,.076,.321],[s*.138,-.063,.57-.066*i]],
      [.08,.091,.067,.004])
  }
  for(const {s,upper,claw,jaw} of pincers){
    bone(upper,[[0,0,0],[s*.281,-.102,.091],[s*.47,-.111,.269],[s*.576,.039,.553]],
      [.137,.086,.114,.092])
    meat(upper,[[0,.053,0],[s*.282,-.053,.183],[s*.366,-.196,.271],[s*.463,-.384,.301]],
      [.106,.146,.082,0])
    // Two serrated jaws grow from a pierced exoskeleton. A separate
    // ligament bridges the pin and leaves the tips free to close.
    for(const k of [-1,1]){
      bone(claw,[[-s*.172,-.004,0],[s*.044,-.244,.097*k],[s*.284,-.037,.146*k],
        [s*.346,.264,.082*k],[s*.281,.541,.044*k],[s*.146,.722,0]],
        [.092,.088,.091,.073,.061,.062])
      bone(jaw,[[0,0,0],[-s*.119,.167,.061*k],[-s*.116,.371,.041*k],[s*.009,.571,0]],
        [.078,.064,.047,.062])
    }
    meat(claw,[[-s*.183,-.029,0],[s*.069,.089,.082],[s*.284,.167,.089],[s*.294,.51,.039]],
      [.103,.177,.118,.02])
    for(let i=0;i<3;i++){
      const x=s*(.055+.088*i)
      meat(claw,[[x,.048,.031],[x,-.131,.064],[x+.033,-.284,.023],[x-.031,-.394-.101*cos(12*i+s),0]],
        [.081,.067,.041,0])
    }
  }
}

function contact(){
  const m=new T.Mesh(new T.PlaneGeometry(3.94,2.87).rotateX(-PI/2),new T.ShaderMaterial({
    uniforms:{pads:{value:Array.from({length:6},()=>new T.Vector3())}},
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
    vertexShader:`varying vec2 q;void main(){q=2.*uv-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      varying vec2 q;
      uniform vec3 pads[6];
      void main(){
        float a=max(0.,1.-1.35*dot(q,q));
        float ink=.64*a*a;
        for(int i=0;i<6;i++){
          vec2 delta=q*vec2(1.97,-1.435)-pads[i].xy;
          float foot=max(0.,1.-21.*dot(delta,delta));
          ink+=pads[i].z*foot*foot;
        }
        gl_FragColor=vec4(.002,.003,.006,min(.74,ink));
      }`
  }))
  m.position.y=.026;m.renderOrder=-2
  return m
}

const base=3262
export function inkRegent(scene,lite){
  const shop=workshop(lite),root=shop.bone(null),body=shop.bone(root,0,.84,0)
  const shell=carapace(shop,body,lite),mask=face(shop,body,lite)
  const limbs=legs(shop,root,lite),pincers=arms(shop,body,lite)
  relic(shop,body,shell,mask,limbs,pincers)
  regalia('regent',lite,g=>shop.place(shell,g,pearl))
  for(const {s,claw} of pincers)regalia('claws',lite,g=>shop.place(claw,g,pearl),s)
  const spray=Array.from({length:lite?5:9},(_,i)=>{
    const b=shop.bone(root)
    shop.orb(b,[0,0,0],[.042,.071,.039],i%3?ink:blue,i%3?lacquer:sable,7)
    return b
  })
  const pulse={value:new T.Vector3(),turns:{value:0}},crab=shop.finish(glaze(lite,pulse)),shade=contact()
  shell.scale.set(1.143,1.064,1.22)
  scene.add(crab,shade);crab.visible=shade.visible=false

  const local=new T.Matrix4(),orientation=new T.Matrix4(),grip=new T.Quaternion(),angle=new T.Euler()
  const pivot=new T.Vector3()
  let wearer=0,hidden,visible=false,step=0,time=0,pace=0
  function restore(){
    if(hidden){hidden.visible=visible;hidden=undefined}
    wearer=0
  }
  return function update(d,actors,dt){
    const id=d[base]?d[base]+3:wearer,a=actors[id]
    const fading=!d[base]&&a?.fall>0&&d[36+16*id]<=0
    if(!id||a?.type!==2||!a.root.visible||(!d[base]&&!fading)){
      restore();crab.visible=shade.visible=false;return
    }
    const target=a.root.children[0]
    if(target!==hidden||wearer!==id){
      restore()
      hidden=target;visible=target?.visible;wearer=id
      step=pace=0
    }
    if(hidden)hidden.visible=false
    const p=32+16*id,stage=d[base+1],u=d[base+2]
    const entry=2200+4*(id-4),climbing=d[entry]===2||d[entry]===3
    const moving=climbing?1:clamp(d[p+7],0,1)
    const delta=d[p+10]>0||d[1995]?0:clamp(dt||0,0,.1)
    pace=lerp(pace,moving,1-Math.exp(-delta*14))
    time+=delta;step+=delta*(4+pace*8)
    // Damage is applied at the start of Sever. Land the stroke then,
    // leaving the rest of the half-second to follow through and open up.
    const strike=stage===1?smoothstep(u,.804,1):stage===2?1-smoothstep(u,.021,.839):0
    const wind=stage===1?smoothstep(u,0,.714)*(1-strike):0
    const slump=stage===3?1-smoothstep(u,.68,1):stage===2?smoothstep(u,.29,1):0
    const lift=.028*sin(time*2.62)+pace*.044*sin(2*step)-.225*slump+.126*wind
    const dying=fading?clamp(a.fall/.43,0,1):0
    const actor=a.root
    crab.visible=true
    pulse.turns.value=d[3456]||0
    chooseAnatomy(crab.geometry,d[3456]>=1)
    crab.position.copy(actor.position)
    const dx=d[base+3],dz=d[base+4]
    const yaw=stage&&dx*dx+dz*dz>.01?atan2(dx,dz):actor.rotation.y
    crab.rotation.set(-.94*dying,yaw,actor.rotation.z*.52+.51*dying,'YXZ')
    crab.scale.setScalar(1-.69*dying)
    shade.visible=!climbing&&actor.position.y<.23
    shade.position.x=actor.position.x;shade.position.z=actor.position.z
    shade.rotation.y=yaw;shade.scale.setScalar(crab.scale.x)
    pulse.value.set(slump,max(wind,strike),time)
    const frost=clamp(d[p+10]*5,0,1),hex=clamp(d[p+11]*3,0,1)*(1-frost),hurt=clamp(d[p+9]*7.15,0,1)
    crab.material.color.setRGB(1-.41*frost,1-.35*hex,1+.25*frost+.22*hex)
    crab.material.emissive.setRGB(.04*frost+.056*hex+.286*hurt,.15*frost+.056*hurt,.25*frost+.157*hex+.02*hurt)

    body.position.y=.84+lift
    body.rotation.set(.03*sin(time)+.07*strike+.157*slump,-.17*wind+.35*strike,.045*pace*sin(step)+.064*wind)
    shell.rotation.set(-.066*wind-.31*slump,.043*sin(time*1.6),.039*sin(time*1.7))
    for(const {s,stalk,lens} of mask.eyes){
      stalk.rotation.z=-s*(.185+.38*slump+.033*sin(time*2.51+s))
      stalk.rotation.x=.064*sin(time*2.1+s)-.19*wind+.54*slump
      lens.scale.setScalar(d[3456]>=1?.749:.831)
      lens.rotation.y=-s*.083+.166*sin(time*1.41)
    }
    for(const {s,gate} of mask.gates)gate.rotation.y=s*lerp(d[3456]>=1?.577:.088,1.378,slump)
    for(const {s,cheek} of mask.feelers){
      cheek.rotation.z=s*(.068*sin(time*6+s)+.072*wind)
      cheek.rotation.x=.094*sin(time*3.74+s)
    }

    // Solve the two segments to a ground target. Alternating tripods stay
    // planted while their opposites scuttle through the air.
    let foot=0
    for(const {s,i,x,z,hip,knee,toe} of limbs){
      const swing=step+PI*i+(s<0?PI:0),up=max(0,sin(swing))
      const dx=s*((i===0?.558:i===1?1.172:.978)+.064*slump)
      const dz=(i===0?.615:i===1?-.036:-.636)+.191*pace*cos(swing)
      const down=.674+lift*.76-.163-.237*pace*up
      const horizontal=Math.hypot(dx,dz),reach=clamp(Math.hypot(horizontal,down),.305,1.435)
      const upper=.572,lower=.866
      const theta=atan2(down,horizontal)-acos(clamp((upper*upper+reach*reach-lower*lower)/(2*upper*reach),-1,1))
      const bend=PI-acos(clamp((upper*upper+lower*lower-reach*reach)/(2*upper*lower),-1,1))
      shade.material.uniforms.pads.value[foot++].set(x+dx,z+dz,.68*(1-pace*up))
      hip.position.set(x,.674+lift*.76,z)
      hip.rotation.set(theta,atan2(dx,dz),0,'YXZ')
      knee.rotation.x=bend;toe.rotation.x=1.28-theta-bend+.24*pace*up
    }

    for(const {s,upper,wrist,claw,jaw,brush} of pincers){
      upper.rotation.set(.074*sin(3.4*time+s)+.31*slump-.316*wind,
        s*(.124+.19*slump)-.74*strike,.066*sin(time*2.3+s)+s*(.17*wind-.16*slump))
      wrist.rotation.set(-.11+.27*slump+.19*strike,-s*.23,.107*s*sin(2.37*time))
      claw.scale.setScalar(brush?.704:1.126)
      claw.rotation.z=s*(.075+.15*slump)
      jaw.rotation.z=s*(brush?-.38:.09+.146*sin(3.46*time)+.38*wind+.223*slump)
      if(brush){
        const {pen,nib,drop,knot}=brush
        // Solve the brush relative to the grip, independent of the claw's
        // recoil. The dipped nib sweeps across the paving then rests on it.
        claw.updateWorldMatrix(true,false)
        local.copy(crab.matrixWorld).invert().multiply(claw.matrixWorld)
        pivot.copy(pen.position).applyMatrix4(local)
        grip.setFromRotationMatrix(orientation.extractRotation(local)).invert()
        const drawn=stage===1?strike:stage===2?1:slump
        const pitch=PI/2+Math.asin(clamp((pivot.y-.118)/1.49,-1,1))
        const sweep=.41*wind-1.26*strike+.45*slump
        angle.set(lerp(.016-.57*wind,pitch,drawn),sweep,(-.291-.244*wind)*(1-drawn),'YXZ')
        pen.scale.setScalar(1.43)
        pen.quaternion.setFromEuler(angle).premultiply(grip)
        nib.rotation.z=-.32*strike+.026*sin(time*2.)
        knot.rotation.x=-.36*drawn
        knot.rotation.z=.202*sin(time*2.7)+.49*strike
        drop.position.y=.515+.06*wind+.033*strike
        drop.scale.setScalar(.63+wind+strike)
        for(let i=0;i<spray.length;i++){
          const b=spray[i],age=clamp((u-.021*i)*1.54,0,1)
          const size=stage===2?sin(PI*age)*(.66+.31*sin(6.64*i)):0
          b.scale.setScalar(max(.0001,size))
          b.position.set(sin(i*23.69)*age*.85,.065+(.24+.19*cos(5.3*i))*sin(age*PI),1.35+age*(.66+.49*cos(i)))
          b.rotation.z=.57*sin(i*23.69)
        }
      }
    }
  }
}
