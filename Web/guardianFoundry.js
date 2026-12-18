import {sunScars} from './sunScars.js'
import {casting} from './revenantCast.js'
import * as T from 'three'

const {sin,cos,sqrt,PI}=Math,tau=2*PI
const V=(...p)=>new T.Vector3(...p),Y=V(0,1,0)
const {clamp}=T.MathUtils
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)}

// Both guardians are products of the same foundry. Only the mask has
// escaped the salt water. The swatch also tells the shader how it wears.
export const cast={
  black:0x09090b,iron:0x34353a,steel:0x565351,bronze:0x855135,brass:0xa56e43,
  copper:0xbd8152,edge:0xdca676,oxide:0x435652,tar:0x181a1b,
  weed:0x293330,hemp:0x383532,wool:0x22242a,cloth:0x31282a,
  ivory:0xe2d7c6,ash:0x9a8f81,ember:0xfd5f19,fire:0xffbf72,sun:0x1c0e09
}
const {black,iron,steel,bronze,brass,copper,edge,oxide,tar,weed,hemp,wool,cloth,ivory,ash,ember,fire,sun}=cast
export const rime={hide:0x303461,plate:0x525881,scale:0x858abe,glacier:0x50deff,split:0x867fea,ice:0xd2fbff}
export const remains={bone:0xdfd2bd,root:0xa08b73,meat:0x762138,sinew:0xa63e47,clot:0x421328,ghost:0x6effda}
const patina={...cast,...rime,...remains}
function coating(c){
  if(c===remains.bone||c===remains.root)return 8
  if(c===remains.meat||c===remains.sinew||c===remains.clot)return 9
  if(c===remains.ghost)return 10
  if(c===rime.hide||c===rime.plate||c===rime.scale)return 6
  if(c===rime.glacier||c===rime.split||c===rime.ice)return 7
  if([iron,steel,bronze,brass,copper,edge,oxide].includes(c))return 1
  if([tar,weed,hemp,wool,cloth].includes(c))return 2
  if(c===ivory||c===ash)return 3
  if(c===ember||c===fire)return 4
  if(c===sun)return 5
  return 0
}

// Fractal corrosion, stress fractures, pits, and a separate high-frequency
// grain share one periodic tile. The coordinates below are in joint space.
export function enamel(){
  let seed=38729
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const size=256,n=9,sites=Float32Array.from({length:2*n*n},()=>rand())
  const bytes=new Uint8ClampedArray(size*size*4)
  const ridges=new Float32Array(size*size)
  for(let count=4;count<=128;count*=2){
    const lattice=Float32Array.from({length:count*count},()=>rand()-.5)
    const amp=Math.pow(4/count,.67)
    for(let j=0;j<size;j++)for(let i=0;i<size;i++){
      const x=i*count/size,y=j*count/size,u=x|0,v=y|0,s=smooth(x-u),t=smooth(y-v)
      const w=(u+1)%count,k=((v+1)%count)*count,l=v*count
      ridges[i+j*size]+=amp*((1-t)*((1-s)*lattice[l+u]+s*lattice[l+w])+t*((1-s)*lattice[k+u]+s*lattice[k+w]))
    }
  }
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
    bytes[p]=128+159*ridges[i+j*size]
    bytes[p+1]=255*(1-smooth((sqrt(b)-sqrt(a))/.063))
    bytes[p+2]=255*(1-smooth(sqrt(a)/.161))
    bytes[p+3]=255*rand()
  }
  const tex=new T.DataTexture(new Uint8Array(bytes.buffer),size,size)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter
  tex.generateMipmaps=true;tex.needsUpdate=true
  return tex
}

function surface(texture,pulse){
  const mat=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,
    shininess:53,specular:0x71665b})
  mat.enamel=texture
  mat.onBeforeCompile=s=>{
    s.uniforms.enamel={value:texture}
    s.uniforms.pulse=pulse
    s.uniforms.revolutions=pulse.turns
    s.vertexShader='attribute vec2 finish; varying vec2 glaze; varying vec3 localPos;\n'+s.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nglaze=finish; localPos=position;')
    s.fragmentShader=sunScars+'uniform vec3 pulse; uniform sampler2D enamel; varying vec2 glaze; varying vec3 localPos;\n'+s.fragmentShader
      .replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        vec2 p=localPos.xy+localPos.z*vec2(-.517,.742);
        vec4 salt=texture2D(enamel,p*.927);
        vec4 cut=texture2D(enamel,p*vec2(3.14,1.93)+salt.r*.18);
        vec4 scratch=texture2D(enamel,p*vec2(7.2,.83)+cut.r*.08);
        float type=floor(glaze.y+.5);
        float gloss=.017;
        float activeLight=glaze.x*pulse.x;
        vec3 tint=diffuseColor.rgb;
        vec3 eye=normalize(vViewPosition);
        float d=clamp(abs(dot(normal,eye)),0.,1.);
        float rim=(1.-d)*(1.-d);
        vec3 spark=vec3(1.,.276,.062);
        float flakes=.517*salt.r+.314*cut.r+.162*scratch.r;
        float pit=smoothstep(.489,.718,flakes+.136*cut.b+.119*salt.g+.058*scratch.g);
        vec3 light=tint*.047;
        if(type==1.){
          // Separate the hammered sheen, the eaten edge and the green
          // crust, so glancing light catches the surviving high spots.
          vec2 grit=vec2(salt.a+cut.g,cut.a+scratch.b)-.57;
          normal=normalize(normal+.173*vec3(grit,.34*grit.x));
          vec3 ray=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
          float h=ray.y+.027*(salt.a-.5);
          float edge=exp(-23.*abs(h-.107));
          float high=pow(max(0.,dot(ray,vec3(-.713,.47,.52))),13.);
          float torch=pow(max(0.,dot(ray,vec3(.179,.216,.96))),34.);
          float wet=clamp(.531+.652*cut.a-.82*pit-.59*cut.b,.056,1.);
          float polish=tint.r*1.2+.143;
          vec3 rust=mix(vec3(.039,.011,.004),vec3(.012,.052,.039),smoothstep(.51,.788,salt.r));
          diffuseColor.rgb=mix(tint*vec3(.82,.659,.551)*(.55+.704*scratch.r),rust,.936*pit);
          diffuseColor.rgb+=vec3(.021,.057,.046)*pit*scratch.g;
          diffuseColor.rgb*=1.-.419*cut.b-.157*scratch.g;
          vec3 sky=mix(vec3(.009,.014,.021),vec3(.071,.087,.104),smoothstep(-.198,.309,h));
          sky+=vec3(.263,.122,.064)*edge+vec3(.512,.282,.137)*high+vec3(.65,.323,.137)*torch;
          light+=sky*(.174+polish+.73*rim)*wet;
          light+=vec3(.193,.063,.021)*rim*(.19+.838*salt.a);
          gloss=.133+.843*wet;
        }else if(type==2.){
          float fibre=.5+.5*cos(497.*p.x+4.*cut.r);
          diffuseColor.rgb*=.623+.86*salt.r+.319*scratch.r+.142*fibre;
          float fray=.62+.618*cut.a+.36*scratch.g;
          float seam=.853*salt.r+.521*scratch.r;
          float glean=smoothstep(.677,1.09,seam)*fray;
          light+=rim*vec3(.127,.084,.059)*(.38+1.388*glean);
          light+=tint*(.318+.219*cut.a)+vec3(.002,.004,.005)*fray;
          light+=vec3(.013,.007,.004)*pit;
          gloss=.071+.617*glean;
        }else if(type==3.){
          // Crazed porcelain. Keep the brightest surface on the mask.
          float side=smoothstep(.083,.221,abs(localPos.x));
          float edge=smoothstep(.169,.357,abs(localPos.y));
          float eyeShadow=length((vec2(abs(localPos.x),localPos.y)-vec2(.111,.057))*vec2(6.,18.));
          float ao=1.-.391*side-.392*edge-.215*(1.-smoothstep(.119,1.,eyeShadow));
          float clay=.863-.417*salt.g*pit-.151*cut.g+.173*salt.r;
          vec3 shade=mix(vec3(.516,.458,.389),vec3(1.064,.962,.833),smoothstep(-.229,.087,localPos.x));
          diffuseColor.rgb*=shade*ao*clay;
          light+=tint*ao*(.071+.067*rim);
          gloss=.463;
        }else if(type==4.){
          light+=tint*(.079+.176*rim);
          gloss=.33;
        }else if(type==5.){
          float r=length(localPos.xy)/.145;
          float a=atan(localPos.y,localPos.x);
          float cloud=.466+.268*cos(8.*a+pulse.z*.48)+.41*salt.r;
          float arc=smoothstep(.748,.998,r+.021*cloud+.067*(cut.r-.5));
          light+=spark*arc*arc*cloud*(.089+1.157*pulse.x);
          light+=vec3(.083,.043,.021)*salt.g*scratch.r*pulse.x;
          gloss=.271;
          diffuseColor.rgb*=.149;
        }else if(type==6.){
          // The lizard's scutes have a dark seam and a raised, silver lip.
          vec2 uv=p*vec2(10.,14.);
          uv.x+=.5*mod(floor(uv.y),2.);
          vec2 tile=fract(uv)-.5;
          float lip=tile.y-.24+1.35*tile.x*tile.x;
          float bevel=(1.-smoothstep(.01,.08,abs(lip)))*.62+.21*salt.g;
          normal=normalize(normal+vec3(.22*(cut.a-.5),.09*bevel,.07*salt.r));
          diffuseColor.rgb*=.37+.53*salt.r+.29*cut.r-.19*bevel+.26*tile.y;
          light+=vec3(.032,.053,.121)*cut.b+vec3(.024,.026,.061)*scratch.r*salt.r;
          light+=vec3(.47,.55,.93)*(.19*rim+.13*bevel*(1.-pit));
          gloss=.39+.51*scratch.r;
        }else if(type==7.){
          vec3 facet=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));
          float flash=pow(abs(dot(facet,normalize(vec3(.4,.7,1.)))),7.);
          float ray=.5+.5*sin(15.*p.y+5.*p.x+2.*pulse.z+salt.r*.64);
          diffuseColor.rgb*=.18+.42*ray;
          light+=tint*(.04+.175*ray+.52*rim)*(.44+.24*pulse.x)
                +vec3(.66,.89,1.)*(.72*flash+.28*salt.g+.067*cut.g);
          gloss=.99;
        }else if(type==8.){
          // Salt bleached bone. Stain the fractures and the open pores.
          float stain=smoothstep(.35,.72,flakes+.41*cut.b+.28*salt.g+.17*scratch.g);
          normal=normalize(normal+.19*vec3(cut.a-.5,salt.g-.1,scratch.a-.5));
          diffuseColor.rgb*=mix(vec3(.981,.959,.903),vec3(.18,.127,.109),stain);
          light+=diffuseColor.rgb*(.112+.162*rim);
          gloss=.19;
        }else if(type==9.){
          float strand=.5+.5*sin(284.*p.x+15.*cut.r+18.*salt.r);
          diffuseColor.rgb*=.326+.514*strand+.531*salt.r-.231*cut.b;
          light+=diffuseColor.rgb*(.243+.31*rim)+vec3(.036,.004,.002)*scratch.g;
          gloss=.117+.43*strand;
        }else if(type==10.){
          float flash=.5+.5*sin(4.*pulse.z+13.*localPos.y);
          light+=tint*(.67+.46*flash)+vec3(.315)*pow(d,5.);
          gloss=.35;
        }
        vec3 weld=sunScars(p*.87,salt.r,pulse.z,pulse.x);
        if(type==1.){
          if(revolutions>=1.){
            diffuseColor.rgb*=vec3(.62,.78,.73);
            light*=.66;
          }
          light+=weld*.157;
        }else if(type==2.)light+=weld*.026;
        totalEmissiveRadiance+=light+tint*activeLight+vec3(.23,.064,.019)*pulse.y;
      `)
      .replace('#include <lights_phong_fragment>',`
        #include <lights_phong_fragment>
        material.specularStrength*=gloss;
      `)
  }
  return mat
}


// Stock polyhedra have a separate vertex per face for flat normals and
// UV seams. The very small rounded rivets only need one per corner.
function rivet(lite){
  const g=lite?new T.OctahedronGeometry(1):new T.IcosahedronGeometry(1)
  const pos=g.attributes.position
  const table=new Map(),xyz=[],index=[]
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
    const key=[x,y,z].join(',')
    if(!table.has(key)){
      table.set(key,xyz.length/3)
      xyz.push(x,y,z)
    }
    index.push(table.get(key))
  }
  g.dispose()
  const out=new T.BufferGeometry()
  out.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  out.setAttribute('normal',new T.Float32BufferAttribute(xyz,3))
  out.setIndex(index)
  return out
}

// Rigid components are authored in joint space. Identity bind poses let a
// single indexed draw cover all the independently animated pieces of a boss.
export function workshop(scene,name,lite,map){
  const positions=[],normals=[],colors=[],skin=[],weights=[],finish=[]
  // One contiguous draw per cycle. The overlap contains all shared parts,
  // including the leash and the animated mechanisms. Depth uses it too.
  const first=[],common=[],returned=[]
  let indices=common,draw,previous=false,firstCount,returnCount,sharedCount
  function form(name){
    indices=name==='first'?first:name==='return'?returned:common
  }
  const joints=[],swatches=new Map()
  const pulse={value:V(1,0,0),turns:{value:0}}
  const root=new T.Group()
  root.name=name;root.visible=false;scene.add(root)
  function joint(label,parent){
    const b=new T.Bone()
    b.name=label
    if(parent)parent.add(b)
    joints.push(b)
    return b
  }
  const n=lite?7:10
  const forms={
    block:new T.BoxGeometry(),
    orb:new T.SphereGeometry(1,n,lite?4:6),
    bead:new T.SphereGeometry(1,lite?5:7,lite?3:4),
    gem:new T.OctahedronGeometry(1),
    stud:rivet(lite),
    flute:new T.CylinderGeometry(.4,1,1,n,1,true),
    spike:new T.CylinderGeometry(.018,1,1,lite?4:6,1,true),
    rod:new T.CylinderGeometry(1,1,1,n),
    pin:new T.CylinderGeometry(1,1,1,lite?4:6),
    stay:new T.CylinderGeometry(1,1,1,lite?4:5,1,true),
    cuff:new T.CylinderGeometry(1,1,1,n,1,true)
  }
  const matrix=new T.Matrix4(),norm=new T.Matrix3(),pos=V(),dir=V()
  const scale=V(),q=new T.Quaternion(),e=new T.Euler()
  function add(b,src,c,p,s,r,glow=0,drift=null){
    const a=src.attributes.position,m=src.attributes.normal
    const base=positions.length/3,k=joints.indexOf(b),j=drift?joints.indexOf(drift):0
    const rotation=r?.isQuaternion?r:q.setFromEuler(e.set(...(r||[0,0,0])))
    matrix.compose(pos.fromArray(p),rotation,scale.fromArray(s))
    norm.getNormalMatrix(matrix)
    // Baked reflections reverse triangle winding before the double-sided
    // material flips its back-face normals.
    if(s[0]*s[1]*s[2]<0)norm.multiplyScalar(-1)
    let palette=swatches.get(c)
    if(!palette){
      palette={t:new T.Color(c),type:coating(c)}
      swatches.set(c,palette)
    }
    const {t,type}=palette
    for(let i=0;i<a.count;i++){
      pos.fromBufferAttribute(a,i).applyMatrix4(matrix)
      dir.fromBufferAttribute(m,i).applyMatrix3(norm).normalize()
      positions.push(pos.x,pos.y,pos.z);normals.push(dir.x,dir.y,dir.z)
      colors.push(t.r,t.g,t.b);finish.push(glow,type)
      const amount=drift?src.attributes.drift.getX(i):0
      skin.push(k,j,0,0);weights.push(1-amount,amount,0,0)
    }
    if(src.index)for(const i of src.index.array)indices.push(base+i)
    else for(let i=0;i<a.count;i++)indices.push(base+i)
  }
  function sculpt(b,name,p=[0,0,0],s=[1,1,1],r=null,colors={}){
    for(const {key,mesh} of casting(name,lite)){
      const c=colors[key]??patina[key]
      const glow=c===fire||c===remains.ghost?.73:c===rime.glacier?.14:0
      add(b,mesh,c,p,s,r,glow)
    }
  }
  function part(b,key,c,p,s,r,glow){add(b,forms[key],c,p,s,r,glow)}
  function rim(b,c,p,radius,tube,rotation,glow=0,arc=tau,steps=0){
    const count=steps||(radius>.48?(lite?22:40):radius>.21?(lite?14:26):(lite?9:15))
    const g=new T.TorusGeometry(radius,tube,lite?3:4,count,arc)
    add(b,g,c,p,[1,1,1],rotation,glow)
    g.dispose()
  }
  const v=V(),end=V(),orient=new T.Quaternion()
  function beam(b,c,a,d,r,key='stay',glow=0){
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
  // Warp the cloth on joints, so its shadow and the visible motion agree.
  // The optional fourth component is the influence of the trailing joint.
  function grid(b,c,cols,rows,fn,{glow=0,drift,cut}={}){
    const g=new T.BufferGeometry(),xyz=[],mix=[],index=[]
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const p=fn(i/cols,j/rows,i,j)
      const n=xyz.length/3
      xyz.push(p[0],p[1],p[2])
      if(drift)mix.push(p[3]??(j/rows)**2)
      if(!i||!j||cut?.(i,j))continue
      const start=n-cols-2
      index.push(start,start+1,n-1,n-1,start+1,n)
    }
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    if(drift)g.setAttribute('drift',new T.Float32BufferAttribute(mix,1))
    g.setIndex(index)
    g.computeVertexNormals()
    add(b,g,c,[0,0,0],[1,1,1],null,glow,drift)
    g.dispose()
  }
  function cable(b,c,path,r,{to=r,glow=0,drift,steps,sides}={}){
    const line=new T.CatmullRomCurve3(path.map(p=>V(...p)))
    steps??=Math.ceil((path.length-1)*(lite?1:1.4))
    sides??=lite?3:4
    const frame=line.computeFrenetFrames(steps,false)
    const centers=line.getPoints(steps)
    grid(b,c,sides,steps,(u,t,i,j)=>{
      const a=tau*u,size=r+(to-r)*t
      const p=centers[j].clone()
      p.addScaledVector(frame.normals[j],size*cos(a))
      p.addScaledVector(frame.binormals[j],size*sin(a))
      return [p.x,p.y,p.z,t*t]
    },{glow,drift})
  }
  const trails=[]
  function trail(parent,seed,weight=1){
    const b=joint('Undertow',parent)
    trails.push({b,seed,weight})
    return b
  }
  function current({t,dormant,walk,wind,cast,flare,stun,dead}){
    const after=pulse.turns.value>=1
    if(after!==previous){
      previous=after
      draw.setDrawRange(after?firstCount:0,sharedCount+(after?returnCount:firstCount))
    }
    for(const {b,seed,weight} of trails){
      const wave=1.53*t+seed
      const force=weight*(1-.621*dormant+.618*walk+.913*wind+1.039*cast)
      const lift=.056*sin(wave)+.241*wind+.173*flare+.093*stun+.077*dead
      b.position.set((.077*sin(wave)+.047*sin(wave*2.1+seed))*force,
        lift*weight,force*(.067*cos(wave*1.23)-.119*walk-.181*wind+.086*flare))
      b.rotation.set(.047*cos(wave)*force,.069*sin(wave)*force,.036*sin(wave*1.31)*force)
    }
  }
  function geometry(){
    const geo=new T.BufferGeometry()
    for(const [name,arr,size] of [['position',positions,3],['normal',normals,3],['color',colors,3],
      ['finish',finish,2],['skinWeight',weights,4]]){
      geo.setAttribute(name,new T.Float32BufferAttribute(arr,size))
      arr.length=0
    }
    geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(skin,4))
    geo.setIndex(first.concat(common,returned))
    firstCount=first.length;returnCount=returned.length;sharedCount=common.length
    geo.setDrawRange(0,firstCount+sharedCount)
    first.length=common.length=returned.length=0
    draw=geo
    skin.length=0
    for(const g of Object.values(forms))g.dispose()
    return geo
  }
  function rigid(){
    const geo=geometry()
    geo.deleteAttribute('skinIndex')
    geo.deleteAttribute('skinWeight')
    root.removeFromParent()
    return geo
  }
  function submit(radius=4.8){
    const geo=geometry()
    const mesh=new T.SkinnedMesh(geo,surface(map,pulse))
    mesh.name=name+' • relics and vestments'
    for(const bone of joints)if(!bone.parent)mesh.add(bone)
    const skeleton=new T.Skeleton(joints)
    mesh.bind(skeleton)
    mesh.boundingSphere=new T.Sphere(V(0,2.2,0),radius)
    mesh.castShadow=mesh.receiveShadow=true
    root.add(mesh)
    geo.addEventListener('dispose',()=>skeleton.dispose())
  }
  return {sculpt,form,rigid,joint,part,rim,beam,turn,grid,cable,trail,current,lite,submit,root,pulse}
}
