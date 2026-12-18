import * as T from 'three'

// The Bell Prior and the Last Astronomer. All motion is cosmetic. Combat,
// spell origins and the cadence of each gesture belong to OrreryCourt.inl.
const {sin,cos,abs,sqrt,PI}=Math,tau=2*PI
const {lerp,clamp}=T.MathUtils
const V=(...p)=>new T.Vector3(...p)
const Y=V(0,1,0)
const up=[PI/2,0,0]
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)}
const iron=0x273241,black=0x0a0a1a,brass=0xc9782f,gold=0xf2b457,pale=0xffdf96,
  bronze=0x94502b,jade=0x236564,patina=0x439988,oxblood=0x7c2337,
  ivory=0xf4ecdd,flame=0xff8037,lapis=0x283482,indigo=0x171744,
  glass=0x160f37,amethyst=0x873d9d,sky=0x74f8ff,rose=0xff81ae

// Bake pitting, thin fracture paths, and stars into one repeating tile. It
// stays attached to the metal or stone even as the limbs swing through space.
function enamel(){
  let seed=38729
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const size=192,n=9,sites=Float32Array.from({length:2*n*n},()=>rand())
  const bytes=new Uint8Array(size*size*4)
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const p=(i+j*size)*4,x=i*n/size,y=j*n/size
    let a=3,b=3
    for(let u=Math.floor(x)-1;u<=Math.floor(x)+1;u++){
      for(let v=Math.floor(y)-1;v<=Math.floor(y)+1;v++){
        const k=2*((u+n)%n+n*((v+n)%n))
        const d=(x-u-sites[k])**2+(y-v-sites[k+1])**2
        if(d<a){b=a;a=d}else if(d<b)b=d
      }
    }
    bytes[p]=(rand()*.85+.15*sqrt(a))*246
    bytes[p+1]=255*(1-smooth((sqrt(b)-sqrt(a))/.093))
    bytes[p+2]=rand()<.008?255:0
    const a0=x*tau/9,b0=y*tau/9
    bytes[p+3]=128+52*sin(a0*3+2*cos(b0*4)+sin(b0*9))+36*cos(8*b0+3*sin(a0*8))+23*cos(a0*18+sin(b0*12))
  }
  const tex=new T.DataTexture(bytes,size,size)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter
  tex.generateMipmaps=true;tex.needsUpdate=true
  return tex
}

function surface(texture,pulse){
  const mat=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,
    shininess:52,specular:0x55515b})
  mat.enamel=texture
  mat.onBeforeCompile=s=>{
    s.uniforms.enamel={value:texture}
    s.uniforms.pulse=pulse
    s.vertexShader='attribute vec2 finish; varying vec2 glaze; varying vec3 localPos;\n'+s.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nglaze=finish; localPos=position;')
    s.fragmentShader='uniform vec3 pulse; uniform sampler2D enamel; varying vec2 glaze; varying vec3 localPos;\n'+s.fragmentShader
      .replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        vec4 noiseTile=texture2D(enamel,localPos.xy*.78+localPos.z*vec2(-.62,.39));
        vec3 tint=diffuseColor.rgb;
        float rim=pow(max(0.,1.-abs(dot(normal,normalize(vViewPosition)))),2.);
        float shine=glaze.x;
        float type=glaze.y;
        float tarnish=.82+.36*noiseTile.r;
        diffuseColor.rgb*=tarnish;
        totalEmissiveRadiance+=tint*(.119+.105*rim+shine*pulse.x);
        totalEmissiveRadiance+=vec3(.28,.095,.05)*pulse.y;
        if(type>3.5){
          // An embroidered sky across the fluted lower half of the robe.
          float latitude=localPos.y;
          float longitude=atan(localPos.x,localPos.z);
          float tide=.09*sin(12.*longitude);
          float aurora=exp(-8.*abs(latitude-.63-tide-.22*noiseTile.a));
          float thread=1.-smoothstep(.004,.019,abs(latitude-.71-tide));
          vec3 silk=mix(vec3(.19,.062,.27),vec3(.013,.32,.29),noiseTile.a);
          totalEmissiveRadiance+=silk*(.29*rim+.045+.63*aurora)+vec3(.52,.231,.06)*thread;
          totalEmissiveRadiance+=noiseTile.b*vec3(.73,.83,1.1);
        }else if(type>2.5){
          // Pinpricks of starlight inside fractured obsidian.
          float glint=.5+.5*sin(7.*localPos.y+3.4*localPos.x+pulse.z);
          totalEmissiveRadiance+=mix(vec3(.18,.039,.31),vec3(.13,.27,.65),glint)
            *(.54*rim+.46*noiseTile.g*pulse.x)+noiseTile.b*vec3(.8,1.2,1.8);
        }else if(type>1.5){
          totalEmissiveRadiance+=vec3(.078,.044,.135)*rim+tint*noiseTile.b*1.55;
          diffuseColor.rgb*=.63+.58*noiseTile.a+.094*cos(localPos.y*197.);
        }else if(type>.5){
          // Warm reflected light above the facets and cool sea light below.
          vec3 ray=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
          float h=ray.y+.053*(noiseTile.r-.5);
          float band=exp(-14.*abs(h-.13));
          float streak=pow(max(0.,dot(ray,normalize(vec3(-.75,.38,.36)))),21.);
          float sun=pow(max(0.,dot(ray,normalize(vec3(-.18,.24,-1.)))),38.);
          vec3 gleam=mix(vec3(.035,.084,.116),vec3(.38,.226,.087),smoothstep(-.19,.36,h));
          gleam*=.42+.58*abs(ray.x);
          gleam+=vec3(.8,.54,.31)*band+vec3(.83,.78,.661)*(streak+sun);
          float shineMask=.58+.42*noiseTile.a;
          float wear=smoothstep(.57,.95,noiseTile.a+.14*noiseTile.g);
          diffuseColor.rgb*=.78*(1.-.28*noiseTile.g)*shineMask;
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.011,.109,.108),.48*wear);
          totalEmissiveRadiance+=gleam*(.115+.72*rim+.43*tint)*shineMask;
        }
      `)
  }
  return mat
}

// Rigid components are authored in joint space. Identity bind poses let a
// single indexed draw cover all the independently animated pieces of a boss.
function workshop(scene,name,lite,map){
  const positions=[],normals=[],indices=[],colors=[],skin=[],weights=[],finish=[]
  const joints=[],swatches=new Map()
  const pulse={value:V(1,0,0)}
  const root=new T.Group()
  root.name=name;root.visible=false;scene.add(root)
  const mat=surface(map,pulse)
  function joint(label,parent){
    const b=new T.Bone()
    b.name=label
    if(parent)parent.add(b)
    joints.push(b)
    return b
  }
  const n=lite?8:12
  const forms={
    block:new T.BoxGeometry(),
    orb:new T.SphereGeometry(1,n,lite?6:8),
    gem:new T.OctahedronGeometry(1),
    stud:new T.IcosahedronGeometry(1),
    flute:new T.CylinderGeometry(.4,1,1,n),
    spike:new T.CylinderGeometry(.018,1,1,lite?5:7),
    rod:new T.CylinderGeometry(1,1,1,n),
    pin:new T.CylinderGeometry(1,1,1,lite?5:7)
  }
  const matrix=new T.Matrix4(),norm=new T.Matrix3(),pos=V(),dir=V()
  const scale=V(),q=new T.Quaternion(),e=new T.Euler()
  function add(b,src,c,p,s,r,glow=0){
    const a=src.attributes.position,m=src.attributes.normal
    const base=positions.length/3,k=joints.indexOf(b)
    const rotation=r?.isQuaternion?r:q.setFromEuler(e.set(...(r||[0,0,0])))
    matrix.compose(pos.fromArray(p),rotation,scale.fromArray(s))
    norm.getNormalMatrix(matrix)
    let palette=swatches.get(c)
    if(!palette){
      const type=c===indigo?4:c===glass?3:[lapis,oxblood,amethyst].includes(c)?2:
        [gold,pale,brass,bronze,patina,jade].includes(c)?1:0
      palette={t:new T.Color(c),type}
      swatches.set(c,palette)
    }
    const {t,type}=palette
    for(let i=0;i<a.count;i++){
      pos.fromBufferAttribute(a,i).applyMatrix4(matrix)
      dir.fromBufferAttribute(m,i).applyMatrix3(norm).normalize()
      positions.push(pos.x,pos.y,pos.z);normals.push(dir.x,dir.y,dir.z)
      colors.push(t.r,t.g,t.b);finish.push(glow,type)
      skin.push(k,0,0,0);weights.push(1,0,0,0)
    }
    if(src.index)for(const i of src.index.array)indices.push(base+i)
    else for(let i=0;i<a.count;i++)indices.push(base+i)
  }
  function part(b,key,c,p,s,r,glow){add(b,forms[key],c,p,s,r,glow)}
  function rim(b,c,p,radius,tube,rotation,glow=0,arc=tau,steps=0){
    const count=steps||(radius>.48?(lite?28:48):radius>.21?(lite?16:28):(lite?10:15))
    const g=new T.TorusGeometry(radius,tube,lite?4:5,count,arc)
    add(b,g,c,p,[1,1,1],rotation,glow)
    g.dispose()
  }
  const v=V(),end=V(),orient=new T.Quaternion()
  function beam(b,c,a,d,r,key='pin',glow=0){
    v.fromArray(a);end.fromArray(d).sub(v)
    const h=end.length()
    v.addScaledVector(end,.5)
    orient.setFromUnitVectors(Y,end.normalize())
    part(b,key,c,v.toArray(),[r,h,r],orient,glow)
  }
  function turn(b,c,p,profile,sides=lite?18:32,depth=1,pleat=0,glow=0){
    const g=new T.LatheGeometry(profile.map(([y,r])=>new T.Vector2(r,y)),sides)
    if(pleat){
      const pos=g.attributes.position
      for(let i=0;i<pos.count;i++){
        const a=Math.atan2(pos.getX(i),pos.getZ(i))
        const f=1+pleat*cos(a*sides/2)
        pos.setXYZ(i,pos.getX(i)*f,pos.getY(i),pos.getZ(i)*f)
      }
      g.computeVertexNormals()
    }
    add(b,g,c,p,[1,1,depth],null,glow)
    g.dispose()
  }
  function submit(){
    const geo=new T.BufferGeometry()
    for(const [name,arr,size] of [['position',positions,3],['normal',normals,3],['color',colors,3],
      ['finish',finish,2],['skinWeight',weights,4]]){
      geo.setAttribute(name,new T.Float32BufferAttribute(arr,size))
      arr.length=0
    }
    geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(skin,4))
    geo.setIndex(indices)
    indices.length=skin.length=0
    const mesh=new T.SkinnedMesh(geo,mat)
    mesh.name=name+' • vestments and regalia'
    for(const bone of joints)if(!bone.parent)mesh.add(bone)
    const skeleton=new T.Skeleton(joints)
    mesh.bind(skeleton)
    mesh.boundingSphere=new T.Sphere(V(0,2.2,0),4.8)
    mesh.castShadow=mesh.receiveShadow=true
    root.add(mesh)
    geo.addEventListener('dispose',()=>skeleton.dispose())
    for(const g of Object.values(forms))g.dispose()
  }
  return {joint,part,rim,beam,turn,submit,root,pulse}
}

// Two rigid links meet at an elbow or knee in a specified bend plane. Use
// the same solver for the reaching celestial hands and the Prior's stride.
const axis=V(),bend=V(),middle=V(),delta=V()
function link(b,a,d){
  delta.subVectors(d,a)
  b.position.copy(a)
  b.scale.y=delta.length()
  b.quaternion.setFromUnitVectors(Y,delta.normalize())
}
function reach(first,second,a,b,pole,length){
  axis.subVectors(b,a)
  const h=Math.min(axis.length()*.5,length*1.075)
  axis.normalize()
  b.copy(a).addScaledVector(axis,h*2)
  bend.copy(pole).addScaledVector(axis,-axis.dot(pole)).normalize()
  middle.lerpVectors(a,b,.5).addScaledVector(bend,sqrt(Math.max(.003,length*length-h*h)))
  link(first,a,middle);link(second,middle,b)
}

// One very soft contact stamp also works with the compact renderer.
function contact(scene,size){
  const material=new T.ShaderMaterial({transparent:true,depthWrite:false,
    uniforms:{opacity:{value:.44}},
    vertexShader:`varying vec2 p; void main(){
      p=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:`varying vec2 p; uniform float opacity; void main(){
      float t=max(0.,1.-dot(p,p)); gl_FragColor=vec4(.017,.003,.039,t*t*opacity);
    }`})
  const mesh=new T.Mesh(new T.PlaneGeometry(size,size).rotateX(-PI/2),material)
  mesh.name='Court • contact shadow';mesh.renderOrder=-3;mesh.visible=false
  scene.add(mesh)
  return mesh
}

function bellPrior(scene,lite,map){
  const {joint,part,rim,beam,turn,submit,root,pulse}=workshop(scene,'The Bell Prior',lite,map)
  const shell=joint('The great bell'),head=joint('Visor',shell),clapper=joint('Clapper',shell)
  const hammer=joint('The tolling hammer')
  // A real bell section, from inner lip to shoulder, with a blackened interior
  // and bright wear at the strike line. The clapper remains free to swing.
  turn(shell,bronze,[0,0,0],[
    [.145,.832],[.01,.971],[.015,1.018],[.086,1.037],[.149,1.007],
    [.208,.888],[.327,.816],[.525,.735],[.94,.67],[1.15,.646],
    [1.246,.588],[1.342,.47],[1.391,.305],[1.392,.03]
  ],lite?24:42)
  turn(shell,iron,[0,0,0],[[.02,.94],[.22,.79],[.6,.647],[1.13,.56],[1.24,.01]])
  for(const [y,r,w,c] of [[.061,1.028,.029,pale],[.147,1.01,.03,brass],[.245,.87,.028,gold],
    [.42,.782,.026,gold],[1.037,.66,.032,brass],[1.137,.649,.039,gold],[1.34,.467,.034,pale]])
    rim(shell,c,[0,y,0],r,w,up)
  turn(shell,jade,[0,0,0],[[.251,.865],[.334,.821],[.415,.783]],lite?24:42)
  const count=lite?14:22
  for(let j=0;j<count;j++){
    const a=j*tau/count,x=sin(a),z=cos(a)
    part(shell,'gem',gold,[x*.831,.328,z*.831],[.057,.078,.03],[0,a,0])
    beam(shell,brass,[x*.79,.421,z*.79],[x*.67,1.034,z*.67],.018)
    if(!lite){
      const l=a+.5*tau/count
      beam(shell,gold,[x*.79,.417,z*.79],[sin(l)*.729,.584,cos(l)*.729],.011)
      beam(shell,gold,[x*.67,1.04,z*.67],[sin(l)*.729,.584,cos(l)*.729],.011)
    }
  }
  beam(clapper,iron,[0,0,0],[0,-.646,0],.064)
  part(clapper,'orb',brass,[0,-.661,0],[.162,.196,.162])
  rim(clapper,flame,[0,-.661,0],.161,.018,up,1.7)
  // The cathedral rose window is also the centre of the resonant attack.
  part(shell,'orb',iron,[0,.783,.676],[.397,.4,.126])
  rim(shell,brass,[0,.782,.728],.367,.047)
  rim(shell,pale,[0,.782,.773],.312,.016)
  for(let i=0;i<8;i++){
    const a=i*tau/8,x=sin(a),y=cos(a)
    part(shell,'gem',flame,[.206*x,.782+.206*y,.799],[.052,.113,.031],[0,0,-a],1.41)
    beam(shell,gold,[.115*x,.782+.115*y,.832],[.31*x,.782+.31*y,.786],.013)
    part(shell,'stud',jade,[.365*x,.782+.365*y,.772],[.031,.031,.025])
  }
  rim(shell,gold,[0,.782,.812],.126,.028)
  part(shell,'orb',pale,[0,.782,.839],[.106,.106,.071],null,2.7)
  // The cowl is hollow behind a split barbute. Twin embers are sheltered
  // under the brow, with a row of vertical mouth vents below.
  turn(head,patina,[0,0,0],[
    [-.214,.426],[-.13,.416],[.12,.365],[.267,.306],[.392,.177],[.47,.01]
  ],lite?16:24,.88)
  part(head,'orb',iron,[0,.04,.125],[.322,.38,.285])
  part(head,'orb',black,[0,.061,.258],[.297,.23,.183])
  turn(head,brass,[0,.077,.045],[[.066,.424],[.111,.403],[.27,.309],[.351,.168],[.38,.003]],lite?16:24)
  rim(head,gold,[0,.16,.046],.418,.029,up)
  beam(head,gold,[0,.12,.469],[0,-.146,.422],.033,'flute')
  for(let j=-2;j<=2;j++){
    const x=j*.041
    beam(head,brass,[x,-.071,.426],[x*.86,-.231+.019*abs(j),.339],.013)
  }
  for(const s of [-1,1]){
    part(head,'gem',flame,[s*.139,.057,.423],[.126,.044,.033],[0,.35*s,.22*s],4.16)
    part(head,'gem',pale,[s*.129,.052,.44],[.034,.035,.019],null,3.06)
    beam(head,gold,[s*.259,.094,.342],[s*.101,-.262,.316],.081,'flute')
    part(head,'rod',bronze,[s*.35,.023,.05],[.155,.123,.155],[0,0,PI/2])
    part(head,'gem',gold,[s*.412,.023,.05],[.069,.122,.114])
    // The votive spires continue the arches of the palace.
    beam(head,brass,[s*.261,.233,-.04],[s*.446,.58,-.044],.071,'spike')
    beam(head,gold,[s*.146,.29,.04],[s*.276,.69,.026],.055,'spike')
  }
  rim(head,brass,[0,.109,-.29],.596,.037)
  rim(head,pale,[0,.109,-.29],.532,.012)
  for(let j=-5;j<=5;j++){
    const a=j*.31,x=sin(a),y=cos(a)
    beam(head,j%2?brass:gold,[x*.58,.109+y*.58,-.29],[x*.733,.109+y*.733,-.29],.036,'spike')
  }
  beam(head,brass,[0,.349,.09],[0,.789,.085],.112,'spike')
  part(head,'gem',pale,[0,.391,.206],[.062,.126,.045],null,.39)
  // A cast-in chevron across the helm and a cabochon at the bridge.
  for(const s of [-1,1]){
    beam(head,pale,[0,.137,.479],[s*.29,.19,.328],.027,'flute')
    beam(head,gold,[s*.29,.19,.328],[s*.362,.283,.151],.024,'flute')
  }
  part(head,'gem',oxblood,[0,.197,.451],[.061,.091,.038])
  part(head,'gem',flame,[0,.198,.476],[.026,.047,.025],null,1.43)
  const limbs=[]
  for(const s of [-1,1]){
    const thigh=joint('Thigh'),shin=joint('Greave'),boot=joint('Sabatons')
    const upper=joint('Arm'),lower=joint('Gauntlet'),hand=joint('Grip')
    const shoulder=joint('Shoulder bell',shell),sash=joint('Prayer stole',shell)
    limbs.push({s,thigh,shin,boot,upper,lower,hand,shoulder,sash,hip:V(),ankle:V(),
      palm:V(),socket:V(),pole:V(s*.15,0,1),elbow:V(s,-.24,-.6)})
    for(const b of [thigh,upper]){
      part(b,'rod',iron,[0,.5,0],[.134,1,.134])
      part(b,'rod',patina,[0,.46,0],[.181,.49,.181])
      part(b,'rod',brass,[0,.282,0],[.192,.113,.192])
      part(b,'stud',bronze,[0,1,0],[.225,.285,.225])
    }
    for(const b of [shin,lower]){
      part(b,'rod',iron,[0,.49,0],[.147,1,.147])
      turn(b,jade,[0,0,0],[[.09,.192],[.17,.246],[.35,.221],[.86,.169],[.904,.122]],lite?8:12)
      for(const [y,r] of [[.18,.247],[.267,.23],[.832,.186]])part(b,'rod',gold,[0,y,0],[r,.055,r])
      part(b,'rod',bronze,[0,.92,0],[.171,.122,.171])
    }
    part(boot,'block',iron,[0,.07,.068],[.457,.14,.765])
    part(boot,'orb',jade,[0,.171,.094],[.247,.164,.412])
    for(const z of [.20,.318,.431])part(boot,'block',brass,[0,.194,z],[.429,.157,.091],[.187,0,0])
    part(boot,'gem',gold,[0,.19,.485],[.103,.08,.044])
    for(const x of [-.171,.171])part(boot,'stud',pale,[x,.189,.472],[.029,.031,.029])
    for(const b of [lower,shin]){
      const count=lite?4:7
      for(let i=0;i<count;i++){
        const a=i*tau/count,x=sin(a),z=cos(a)
        part(b,'gem',brass,[.208*x,.466,.208*z],[.041,.18,.027],[0,a,0])
        part(b,'stud',pale,[.24*x,.212,.24*z],[.027,.037,.027])
      }
    }
    part(hand,'orb',iron,[0,0,0],[.193,.202,.164])
    for(let j=0;j<4;j++){
      const y=.118-j*.078
      part(hand,'orb',j%2?bronze:brass,[0,y,.102],[.173,.051,.108])
      part(hand,'stud',gold,[s*.111,y,.139],[.052,.046,.058])
    }
    part(hand,'orb',brass,[-s*.123,.054,.15],[.075,.128,.093],[0,0,s*.26])
    turn(shoulder,jade,[0,0,0],[[-.206,.418],[-.116,.391],[.073,.341],[.186,.293],[.266,.155],[.29,.002]],lite?12:18)
    rim(shoulder,gold,[0,-.179,0],.417,.035,up)
    rim(shoulder,brass,[0,.184,0],.282,.032,up)
    part(shoulder,'gem',brass,[0,.021,.379],[.137,.159,.057])
    part(shoulder,'gem',flame,[0,.022,.418],[.069,.089,.031],null,1.23)
    for(let i=0;i<8;i++){
      const a=i*tau/8,x=sin(a),z=cos(a)
      beam(shoulder,brass,[.407*x,-.16,.407*z],[.303*x,.167,.303*z],.014)
      if(!lite)part(shoulder,'stud',gold,[.393*x,-.093,.393*z],[.032,.032,.032])
    }
    for(let j=-1;j<=1;j++)beam(shoulder,gold,[j*.146,.156,0],[j*.249,.397-.096*abs(j),-.082],.051,'spike')
    // Narrow enamel-edged streamers under the two shoulder bells.
    part(sash,'block',oxblood,[0,-.69,0],[.251,1.38,.056])
    part(sash,'gem',oxblood,[0,-1.365,0],[.156,.257,.04])
    for(const x of [-.107,.107])part(sash,'block',gold,[x,-.686,.034],[.019,1.38,.016])
    for(let j=0;j<4;j++)part(sash,'gem',pale,[0,-.35-j*.295,.038],[.059,.117,.024])
  }
  // Forged as a single moving tool. The gilt striking face is also the rest
  // for his hands when the Prior kneels to pray.
  beam(hammer,iron,[0,-.34,0],[0,1.14,0],.071,'rod')
  for(const y of [-.32,.272,.765])part(hammer,'rod',gold,[0,y,0],[.103,.089,.103])
  part(hammer,'gem',brass,[0,-.404,0],[.128,.174,.128])
  part(hammer,'block',jade,[0,1.09,0],[.95,.49,.472])
  for(const s of [-1,1]){
    part(hammer,'rod',brass,[s*.438,1.09,0],[.368,.178,.368],[0,0,PI/2])
    part(hammer,'rod',iron,[s*.55,1.09,0],[.338,.093,.338],[0,0,PI/2])
    part(hammer,'rod',gold,[s*.574,1.09,0],[.354,.053,.354],[0,0,PI/2])
    part(hammer,'block',gold,[s*.278,1.09,0],[.054,.552,.534])
    // Concentric die and perimeter studs read from the side of the impact.
    part(hammer,'rod',bronze,[s*.602,1.09,0],[.281,.018,.281],[0,0,PI/2])
    part(hammer,'rod',iron,[s*.616,1.09,0],[.203,.015,.203],[0,0,PI/2])
    part(hammer,'gem',flame,[s*.627,1.09,0],[.026,.16,.101],null,1.69)
    for(let i=0;i<10;i++){
      const a=i*tau/10,y=cos(a),z=sin(a)
      part(hammer,'stud',gold,[s*.614,1.09+.236*y,.236*z],[.019,.018,.018])
      part(hammer,'gem',pale,[s*.443,1.09+.366*y,.366*z],[.068,.034,.036],[a,0,0])
    }
    beam(hammer,brass,[.246*s,1.362,-.23],[-.247*s,1.362,.23],.017)
    part(hammer,'gem',brass,[0,1.365,0],[.153,.035,.147])
    part(hammer,'gem',flame,[0,1.391,0],[.084,.031,.079],null,1.27)
  }
  for(const z of [-.251,.251]){
    rim(hammer,gold,[0,1.09,z],.219,.032)
    part(hammer,'gem',flame,[0,1.09,z],[.139,.181,.079],null,1.9)
  }
  submit()
  let gait=0
  return {root,pulse,pose(d,f){
    const {state,t,dt,wake,dormant,arrive,stun,dead,walk,wind,cast,flare,move}=f
    const fly=state===9?smooth(f.p/.21):0
    gait=lerp(gait,walk,1-Math.exp(-dt*11))
    const toll=move===1,slam=move===2
    const stride=d[1865]/1.97,roll=sin(stride*tau)*gait
    const bob=.022*sin(t*1.8)-.072*gait*abs(roll)
    const height=1.345+bob-.598*dormant-.2*stun-.87*dead+.114*wind-.123*flare
    shell.position.set(.082*roll,height,0)
    shell.rotation.set(.028+.19*dormant-.107*wind+.18*flare+.14*stun+.23*dead,
      -.094*roll-.15*wind+.16*cast,-.076*roll+.17*stun+.43*dead)
    head.position.set(0,1.484,.155)
    head.rotation.set(.393*dormant-.199*arrive+.143*stun+.37*dead-.29*fly,.075*roll,.019*sin(2*t))
    clapper.position.set(0,.392,0)
    clapper.rotation.z=.11*roll+cast*sin(f.p*PI*5)*1.17+fly*sin(f.p*PI*8)*.38
    for(const row of limbs){
      const {s,thigh,shin,boot,upper,lower,hand,shoulder,sash,hip,ankle,palm,socket,pole,elbow}=row
      const phase=(stride+(s<0?.5:0))%1
      const swing=clamp((phase-.61)/.39,0,1)
      const advance=(.305-phase+smooth(swing))*1.97*gait
      const lift=.235*sin(PI*swing)**2*gait
      hip.set(s*.41+shell.position.x,height+.032,0)
      boot.position.set(s*.425,lift,advance-dormant*.65-.067*dead)
      boot.rotation.x=.145*sin(swing*tau)*gait+.095*dormant+.78*fly
      ankle.copy(boot.position);ankle.y+=.228
      reach(thigh,shin,hip,ankle,pole,.673)
      shoulder.position.set(s*.866,1.146,.038)
      shoulder.rotation.z=s*(.125+.116*wind+.058*roll)
      sash.position.set(s*.578,.98,.471)
      sash.rotation.set(-.279-.14*roll*s-.081*sin(3*t+s),s*.36,s*(.062+.071*sin(2*t)+fly*(.124+.052*sin(11*t))))
      socket.copy(shoulder.position).applyQuaternion(shell.quaternion).add(shell.position)
      const unroll=smooth(wake*1.69)
      palm.set(s*(1.212+.165*wind+.317*cast),1.417+.105*roll*s,.563-s*.29*roll)
      if(s>0){
        if(slam){
          palm.y+=1.864*wind+.055*cast
          palm.z+=.666*cast-.38*wind
          palm.x-=.656*cast
        }else if(toll){
          palm.y+=.874*wind+.627*cast
          palm.x-=.398*wind
          palm.z+=.461*wind
        }
      }else{
        palm.y+=.48*wind+.255*cast
        palm.z+=.27*wind+.66*cast
      }
      palm.y-=.342*stun+.76*dead
      palm.x=lerp(s*.144,palm.x,unroll)
      palm.y=lerp(1.467,palm.y,unroll)
      palm.z=lerp(1.424,palm.z,unroll)
      palm.y+=.399*arrive+fly*(s>0?1.87:.434)
      if(s>0&&slam)palm.y=lerp(palm.y,1.374,cast)
      palm.z+=.22*fly
      reach(upper,lower,socket,palm,elbow,.782)
      hand.position.copy(palm)
      hand.rotation.set(-.096*wind,s*.266,s*(.148+.18*wind))
      if(s>0){
        hammer.position.copy(palm)
        const angle=1.772-.08*roll+(toll?-.948*wind-.75*cast:-2.08*wind+.985*cast)-.65*dead-1.92*fly
        hammer.rotation.set(lerp(PI,angle,unroll),.192*roll-.153*cast,-unroll*(.225*(1-cast)+.24*wind))
      }
    }
  }}
}

function astronomer(scene,lite,map){
  const {joint,part,rim,beam,turn,submit,root,pulse}=workshop(scene,'The Last Astronomer',lite,map)
  const robe=joint('Firmament'),body=joint('Gorget',robe),face=joint('The midnight mask',body)
  const orbit=joint('Planetary wheel'),hours=joint('Sun gear'),hand=joint('Meridian hand')
  const arms=[],panels=[]
  // The rear zodiac and front minute train turn independently. Split bands
  // frame an open sky and keep the eclipse silhouette legible at distance.
  for(const [r,w,c] of [[1.598,.029,pale],[1.519,.058,brass],[1.372,.018,gold],[1.103,.034,gold]]){
    rim(orbit,c,[0,0,0],r,w)
  }
  for(let j=0;j<12;j++){
    const a=tau*j/12,x=sin(a),y=cos(a)
    const point=(r,z)=>[r*x,r*y,z]
    part(orbit,'block',lapis,point(1.42,.013),[.343,.242,.079],[0,0,-a])
    part(orbit,'gem',gold,point(1.423,.057),[.127,.184,.041],[0,0,-a])
    part(orbit,'gem',j%3?sky:rose,point(1.423,.091),[.059,.118,.045],[0,0,-a],1.05)
    beam(orbit,gold,point(1.56,0),point(j%3?1.858:2.07,.0),j%3?.068:.088,'spike')
    beam(orbit,pale,point(1.373,0),point(1.101,0),.024)
    if(!lite){
      const b=a+PI/12
      const p=[1.15*sin(b),1.15*cos(b),-.018]
      beam(orbit,brass,point(1.38,.006),p,.014)
      beam(orbit,gold,[1.38*sin(a+PI/6),1.38*cos(a+PI/6),.006],p,.014)
      part(orbit,'stud',gold,p,[.053,.053,.056])
    }
  }
  rim(hours,brass,[0,0,0],1.006,.049)
  rim(hours,pale,[0,0,.014],.903,.014)
  rim(hours,lapis,[0,0,-.034],.789,.068)
  rim(hours,gold,[0,0,.042],.746,.024)
  for(let i=0;i<60;i++){
    const a=tau*i/60,x=sin(a),y=cos(a)
    const r=i%5?.993:.96
    part(hours,'block',i%5?gold:pale,[x*r,y*r,.028],[i%5?.025:.053,i%5?.123:.26,.072],[0,0,-a])
    if(i%5===0)part(hours,'gem',i%3?sky:ivory,[x*.798,y*.798,.07],[.032,.061,.039],[0,0,-a],1.53)
  }
  beam(hand,gold,[0,-.716,0],[0,1.265,0],.023)
  part(hand,'gem',pale,[0,1.176,0],[.105,.257,.034],null,.35)
  part(hand,'gem',rose,[0,1.17,.036],[.042,.161,.022],null,1.62)
  rim(hand,gold,[0,-.744,0],.08,.021)
  // Dark, pleated glass under gold-hemmed silk. The flexible front panels
  // hang from the girdle and swing separately as the figure glides forward.
  const folds=lite?24:44
  turn(robe,indigo,[0,0,0],[
    [.11,.87],[.13,.958],[.237,.913],[.47,.827],[.89,.648],
    [1.32,.527],[1.57,.408],[1.93,.325]
  ],folds,.78,.084)
  turn(robe,brass,[0,0,0],[[.108,.948],[.17,.966],[.211,.928]],folds,.78,.084)
  turn(robe,gold,[0,0,0],[[.31,.885],[.349,.874]],folds,.78,.084)
  turn(robe,glass,[0,0,0],[[.012,.31],[.082,.738],[.184,.81],[.57,.636]],folds,.74,.07)
  for(let j=0;j<10;j++){
    const a=tau*j/10,x=sin(a),z=cos(a)
    const edge=[.864*x,.474,.681*z]
    part(robe,'gem',j%2?amethyst:lapis,edge,[.106,.199,.071],[0,a,0],.1)
    part(robe,'gem',pale,[x*.916,.45,z*.71],[.049,.127,.048],[0,a,0])
    if(!lite){
      for(const side of [-1,1]){
        const b=a+side*.28
        beam(robe,brass,[x*.855,.434,z*.667],[.803*sin(b),.631,.632*cos(b)],.012)
        beam(robe,pale,[.803*sin(b),.631,.632*cos(b)],[.57*x,1.272,.447*z],.009)
      }
    }
  }
  for(const s of [-1,1]){
    const panel=joint('Sash of hours',robe)
    panels.push({panel,s})
    part(panel,'block',lapis,[0,-.691,0],[.21,1.383,.036])
    part(panel,'gem',amethyst,[0,-1.34,0],[.131,.243,.062])
    for(const x of [-.097,.097])part(panel,'block',gold,[x,-.689,.021],[.014,1.38,.024])
    for(let j=0;j<4;j++){
      part(panel,'gem',j%2?gold:sky,[0,-.286-.303*j,.023],[.064,.117,.031],null,.36)
    }
    part(panel,'gem',pale,[0,-1.416,.04],[.052,.154,.025])
  }
  // The rib cage is a polished cuirass, open around a small eclipsed sun.
  turn(body,lapis,[0,0,0],[
    [-.54,.376],[-.37,.348],[-.08,.424],[.16,.523],[.294,.48],[.367,.209]
  ],lite?18:30,.742)
  for(const [y,r,c] of [[-.46,.404,brass],[-.412,.39,pale],[-.334,.372,gold],[.305,.467,brass]]){
    turn(body,c,[0,0,0],[ [y-.028,r],[y+.028,r] ],lite?16:24,.80)
  }
  part(body,'gem',brass,[0,-.409,.308],[.159,.206,.062])
  part(body,'gem',rose,[0,-.409,.349],[.092,.144,.044],null,1.55)
  rim(body,gold,[0,.041,.35],.248,.036)
  rim(body,flame,[0,.041,.387],.192,.019,null,2.74)
  part(body,'orb',glass,[0,.041,.386],[.173,.173,.076])
  for(let j=0;j<12;j++){
    const a=tau*j/12,x=sin(a),y=cos(a)
    beam(body,pale,[x*.226,.041+y*.226,.36],[x*(j%2?.31:.364),.041+y*.333,.317],.033,'spike')
  }
  // A fan of hammered gold and deep blue enamel rises behind the mask.
  part(body,'rod',glass,[0,.403,0],[.193,.342,.163])
  for(let j=-5;j<=5;j++){
    const a=j*.37,x=sin(a),z=-cos(a)
    const root=[.364*x,.315,.312*z],tip=[.757*x,.869+.20*cos(a),.611*z]
    beam(body,gold,root,tip,.096,'spike')
    const mid=[.551*x,.59,.45*z]
    part(body,'gem',lapis,mid,[.121,.281,.059],[.44,-a,0])
    part(body,'stud',pale,tip,[.036,.044,.039],null,.57)
  }
  // A black mirror instead of a mouth. Two fine side cuts and the central
  // third eye trace the same shape as the gear's large hour markers.
  turn(face,glass,[0,0,0],[
    [-.302,.013],[-.211,.14],[-.086,.228],[.072,.263],
    [.213,.244],[.331,.145],[.386,.024]
  ],lite?10:16,.871)
  for(const s of [-1,1]){
    const a=.283*s
    part(face,'gem',pale,[s*.111,.063,.203],[.136,.039,.034],[0,s*.38,a])
    part(face,'gem',sky,[s*.117,.042,.217],[.109,.022,.028],[0,s*.38,a],3.66)
    beam(face,gold,[s*.224,.066,.126],[s*.157,-.157,.118],.022)
    beam(face,pale,[s*.157,-.157,.118],[0,-.312,.034],.019)
    beam(face,brass,[s*.118,.231,.112],[s*.336,.489,-.046],.082,'flute')
    beam(face,gold,[s*.336,.489,-.046],[s*.365,.697,-.113],.047,'spike')
    part(face,'gem',brass,[s*.272,.028,0],[.071,.177,.104])
    rim(face,gold,[s*.288,-.14,0],.066,.016)
    part(face,'gem',rose,[s*.286,-.246,.007],[.039,.089,.042],null,1.36)
  }
  for(const s of [-1,1]){
    beam(face,pale,[0,-.29,.074],[s*.067,-.168,.154],.014,'flute')
    beam(face,gold,[s*.067,-.168,.154],[s*.092,-.042,.195],.011,'flute')
    part(face,'gem',gold,[s*.177,.17,.174],[.048,.093,.034],[0,s*.451,-s*.34])
    for(let i=0;i<4;i++){
      const x=s*(.287+.062*i),y=.251-.061*i
      beam(face,i%2?gold:brass,[s*.194,y-.055,.064],[x,y+.091,-.037],.036,'spike')
    }
  }
  turn(face,brass,[0,.217,0],[[0,.253],[.042,.276],[.093,.22]],18,.908)
  part(face,'gem',gold,[0,.279,.229],[.094,.213,.062])
  part(face,'gem',rose,[0,.232,.267],[.052,.084,.031],null,2.69)
  beam(face,gold,[0,.307,0],[0,.818,-.029],.104,'spike')
  rim(face,pale,[0,.594,-.012],.129,.016)
  part(face,'gem',sky,[0,.586,.048],[.049,.088,.049],null,2.25)
  for(const s of [-1,1])for(let i=0;i<3;i++){
    const upper=joint('Upper arm'),fore=joint('Bracer'),palm=joint('Palm'),gift=joint('Planetary seal')
    const socket=V(),wrist=V()
    arms.push({s,i,upper,fore,palm,gift,socket,wrist,pole:V(s*.66,-.64,-.34)})
    const jewel=i===0?sky:i===1?rose:pale
    part(upper,'orb',brass,[0,.014,0],[.207,.235,.209])
    part(upper,'orb',lapis,[0,.09,0],[.212,.267,.203])
    part(upper,'rod',brass,[0,.173,0],[.213,.083,.213])
    turn(upper,glass,[0,0,0],[[.196,.154],[.48,.132],[.74,.106],[1,.091]],lite?8:12)
    part(upper,'rod',gold,[0,.37,0],[.152,.091,.152])
    part(upper,'rod',gold,[0,.702,0],[.124,.032,.124])
    part(upper,'stud',brass,[0,.997,0],[.141,.171,.146])
    turn(fore,lapis,[0,0,0],[[0,.105],[.205,.153],[.372,.146],[.854,.079],[1,.068]],lite?8:12)
    for(const [y,r] of [[.186,.164],[.299,.154],[.788,.107],[.912,.096]]){
      part(fore,'rod',y===.299?jewel:gold,[0,y,0],[r,.047,r],null,.19)
    }
    for(let j=0;j<(lite?3:6);j++){
      const a=tau*j/(lite?3:6),x=sin(a),z=cos(a)
      part(fore,'gem',gold,[.138*x,.47,.138*z],[.043,.185,.019],[0,a,0])
      if(!lite)part(fore,'gem',jewel,[.151*x,.455,.151*z],[.021,.081,.012],[0,a,0],.59)
    }
    part(palm,'orb',glass,[0,.022,0],[.118,.159,.067])
    part(palm,'gem',jewel,[0,.035,.071],[.058,.089,.021],null,1.52)
    for(let j=0;j<4;j++){
      const x=(j-1.5)*.047,len=.096-.016*abs(j-1.32)
      const knuckle=[x,.092,.013],bend=[x*1.34,.102+len,.034]
      const tip=[x*1.51,.112+len*1.97,.113]
      beam(palm,glass,knuckle,bend,.023)
      beam(palm,gold,bend,tip,.025,'flute')
    }
    beam(palm,gold,[-s*.058,.003,0],[-s*.16,.082,.067],.035)
    beam(palm,pale,[-s*.16,.082,.067],[-s*.164,.146,.129],.026,'flute')
    if(i===0){
      // The upper pair balances a waxing and a waning moon.
      rim(gift,gold,[0,0,0],.175,.027,[0,0,s<0?.953:PI+.953],.44,4.38)
      rim(gift,pale,[0,0,0],.239,.009)
      part(gift,'orb',s<0?glass:sky,[0,0,0],[.106,.106,.106],null,.75)
    }else if(i===1){
      for(let j=0;j<3;j++)part(gift,'gem',jewel,[0,0,0],[.058,.218,.048],[0,0,j*PI/3],1.92)
      rim(gift,brass,[0,0,0],.137,.017)
    }else{
      for(const k of [-1,1]){
        part(gift,'rod',gold,[0,k*.171,0],[.107,.035,.107])
        beam(gift,sky,[0,k*.154,0],[0,-k*.016,0],.103,'spike',1.09)
        beam(gift,gold,[k*.096,-.17,0],[k*.096,.17,0],.009)
      }
    }
  }
  submit()
  let angle=0
  const wheels=[orbit,hours,hand]
  const offsets=[1.437,1.843,1.323],levels=[3.37,2.28,1.155],cant=[.256,1.04,2.08]
  return {root,pulse,pose(d,f){
    const {state,t,p,dt,walk,wake,dormant,arrive,stun,dead,move,wind,cast,flare}=f
    const sweeping=(move===4||move===6)&&state===5
    const strike=move===2||move===5
    const spin=sweeping?Math.atan2(d[3240],d[3241])-root.rotation.y:0
    const swing=Math.atan2(sin(spin),cos(spin))*(1-smooth((p-.86)/.14))
    const close=smooth((dead-.14)/.71)
    const fall=.38*dormant+.24*stun+1.21*dead
    const hover=.28+.078*sin(1.75*t)-fall+.171*wind+.128*arrive
    robe.position.set(0,hover,0)
    robe.rotation.set(.049*walk+.144*stun-.071*wind+.096*flare,.062*sin(t)*wake,-.059*walk+.41*dead)
    body.position.set(0,2.126,.009)
    body.rotation.set(.231*dormant-.032*wind,.213*wind+.46*swing,.086*stun)
    face.position.set(0,.764,.026)
    face.scale.setScalar(1.08)
    face.rotation.set(.04+.51*dormant-.16*arrive-.036*wind+.23*dead+.221*stun,
      .133*sin(t*.94)*wake-.125*wind,.054*sin(t*1.32))
    for(const {panel,s} of panels){
      panel.position.set(s*.23,1.711,.228)
      panel.rotation.set(-.361-.135*walk+.04*sin(t*2+s),.155*s,s*(.07+.068*sin(t*2.56+s)+wind*.113))
    }
    angle+=dt*(.084+.189*wake+wind*.481+cast*.73)*(1-dead)
    for(const ring of wheels){
      ring.position.set(0,2.91+hover,ring===orbit?-.899:ring===hours?-.792:-.711)
      // On defeat the opposing trains disengage, folding the clock into
      // a final armillary sphere before its six planetary seals return.
      const phase=ring===orbit?angle*.43+close*2.49:ring===hours?-angle-close*4.03:angle*1.75
      ring.rotation.set(.027*sin(t*1.34)+stun*.12+(ring===orbit?1.32:-.81)*close,
        .081*sin(t*.83)+close*(ring===hours?1.51:0),phase)
      ring.scale.setScalar(1-.57*close)
    }
    hand.rotation.z-=swing
    for(const a of arms){
      const {i,s,upper,fore,palm,gift,socket,wrist,pole}=a
      const row=1-i
      const w=t*1.61+i*.807+s*.53
      const reachOut=cast*(strike?1.22:.828)
      socket.set(s*(i===1?.559:.431),2.144+.261*row,-.04-.13*abs(row))
      socket.applyQuaternion(robe.quaternion).add(robe.position)
      // Arms fold in a prayer stack on sleep and bloom from the top down.
      const open=smooth((wake-i*.086)/.76)
      const x=offsets[i]+.086*sin(w)+.159*cast
      const y=levels[i]+.087*sin(w)+.123*arrive
      wrist.set(s*lerp(.221,x-.471*wind-(strike?.667*cast:0),open),
        lerp(2.634-i*.46,y+wind*(strike?.718:.221)-.213*flare,open)+hover,
        lerp(.858,.437+.118*cos(w)+.294*wind+reachOut,open))
      // A different signal for each wind-up. Stars lift to the sky, the
      // hammer falls in one fist and the toll gathers at the breastplate.
      if(move===5){
        wrist.y+=.36*wind-.58*cast
        wrist.x+=s*(.345*wind-.054*cast)
      }else if(move===2){
        wrist.y+=(s>0?.34:-.61)*wind-(s>0?.69:.1)*cast
        wrist.x+=s*(s>0?-.027:.47)*wind
      }else if(move===1){
        wrist.x-=s*(.452*wind-.135*cast)
        wrist.z+=.23*wind
      }else if(move===4&&s>0&&i===1){
        wrist.x-=1.19*cast
        wrist.z+=.49*cast
      }else if(move===6){
        wrist.y+=row*.226*cast
        wrist.x-=s*row*row*.199*cast
      }
      if(sweeping){
        const angle=.799*swing
        const x=wrist.x,z=wrist.z
        wrist.x=x*cos(angle)+z*sin(angle)
        wrist.z=z*cos(angle)-x*sin(angle)
      }
      if(dead>0){
        wrist.x=lerp(wrist.x,s*.36,close)
        wrist.y=lerp(wrist.y,2.327+row*.331+hover,close)
        wrist.z=lerp(wrist.z,1.,close)
      }
      reach(upper,fore,socket,wrist,pole,.946)
      palm.position.copy(wrist)
      const spread=lerp(-.48,cant[i],open)-wind*.537
      palm.rotation.set(-.19+.098*wind,-s*.214+swing*.53,-s*spread)
      const levitate=.523+.049*sin(w*1.29)
      gift.position.set(0,levitate,.14).applyQuaternion(palm.quaternion).add(wrist)
      gift.rotation.set(.311*cos(w),.46*sin(w),i===1?t*s:.253*sin(w))
      if(dead>0){
        const phase=s*(close*PI+i*.54)
        gift.position.x=lerp(gift.position.x,.61*sin(phase),close)
        gift.position.z=lerp(gift.position.z,.53+.51*cos(phase),close)
        gift.position.y=lerp(gift.position.y,2.14+hover,close)
      }
      gift.scale.setScalar(Math.max(.001,open*(1+.32*wind-.36*flare)*(1-close)))
    }
  }}
}

export function orreryIcons(scene,lite){
  const texture=enamel()
  const prior=bellPrior(scene,lite,texture),last=astronomer(scene,lite,texture)
  const shade=contact(scene,3.75)
  let time=0
  const f={}
  return (d,dt)=>{
    const round=d[1990]|0,state=d[1850]|0
    const boss=round===1?prior:round===5?last:null
    const visible=!!boss&&state!==8&&state!==10&&state!==11
    prior.root.visible=visible&&boss===prior
    last.root.visible=visible&&boss===last
    shade.visible=visible
    if(!visible)return
    const {root,pulse}=boss
    const p=clamp(d[1857]||0,0,1)
    const height=d[1993]||0,scale=d[1992]||1
    const attack=state===4||state===5
    const dx=attack?d[1860]:d[1853],dz=attack?d[1861]:d[1854]
    root.position.set(d[1851],height,d[1852])
    root.rotation.y=dx||dz?Math.atan2(dx,dz):0
    dt=clamp(Number.isFinite(dt)?dt:0,0,.125)
    time+=dt
    f.t=time;f.dt=dt;f.state=state;f.p=p;f.move=d[3233]|0
    f.walk=state===3&&d[1866]>.01?1:0
    f.stun=state===6?sin(p*PI):0
    f.dead=state===7?smooth(p):0
    f.wake=state<=1?0:state===2?smooth(p/.84):state===12?1-smooth(p):1
    f.dormant=1-f.wake
    f.arrive=state===2?sin(PI*p):state===12?sin(PI*smooth(p)):0
    // A ground impact must be visible on the first damaging frame, so the
    // hammer starts its downswing during the last fifth of the warning.
    const drop=f.move===2||f.move===5
    const release=drop?smooth((p-.79)/.21):0
    f.wind=state===4?smooth(p/.74)*(1-release):state===5&&!drop?1-smooth(p/.22):0
    f.cast=state===4?release:state===5?(drop?1:smooth(p/.21))*(1-smooth((p-.64)/.36)):0
    f.flare=state===5?1-smooth(p/.38):0
    root.scale.setScalar(scale*(1-.999*smooth((f.dead-.72)/.28)))
    shade.position.set(d[1851],.024,d[1852]);shade.scale.setScalar(scale)
    shade.material.uniforms.opacity.value=.51*(1-smooth(height/5))*(1-f.dead)
    const finalLight=state===9?sin(PI*p)*.53:state===7?sin(PI*f.dead)**4:0
    pulse.value.set((.092+f.wake*(.849+.114*sin(time*2))+.69*f.wind+f.flare*1.55)*(1-f.dead)+1.6*finalLight,
      clamp(d[1863]||0,0,1)+.43*finalLight,time)
    boss.pose(d,f)
  }
}
