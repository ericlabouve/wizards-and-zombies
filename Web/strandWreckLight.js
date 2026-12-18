import * as T from 'three'

// The play scene already carries a mipmapped field for the water and
// clouds. A small grain tile keeps the sculpture independently viewable.
function fieldMap(scene){
  for(const name of ['The eclipsed meridian','The terraced strand']){
    const map=scene.getObjectByName(name)?.material?.map
    if(map)return map
  }
  const size=128,data=new Uint8ClampedArray(size*size*4)
  let seed=579
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(let i=0;i<data.length;i++)data[i]=random()*255
  const tile=new T.DataTexture(new Uint8Array(data.buffer),size,size)
  tile.wrapS=tile.wrapT=T.RepeatWrapping
  tile.magFilter=T.LinearFilter;tile.minFilter=T.LinearMipmapLinearFilter
  tile.generateMipmaps=tile.needsUpdate=true
  return tile
}

const shared=`
  uniform sampler2D mineral;
  uniform float time;
  varying vec3 local,world,N;
  varying vec4 info;
`
const finish=`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`
const vertexShader=shared+`
  attribute vec4 stamp;
  void main(){
    info=stamp;
    local=position;
    N=mat3(modelMatrix)*normal;
    world=(modelMatrix*vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
  }
`

const fragmentShader=shared+`
  const vec3 horizon=vec3(.91,.451,.289);
  const vec3 west=vec3(-.29,.123,-.949);
  float sat(float x){return clamp(x,0.,1.);}
  float line(float x,float width){
    float aa=max(.00001,fwidth(x)*.53);
    return 1.-smoothstep(width-aa,width+aa,abs(x));
  }
  // Two scales read from opposite rims. The cut is black at the
  // bottom, with a thin lip of lit metal on its eastern edge.
  float graduations(float u,float v){
    float t=(u-.091)*88.;
    float stem=1.-smoothstep(.02,.451,abs(fract(t/4.+.5)-.5)*4.);
    float arm=1.-smoothstep(.02,.421,abs(fract(t/8.+.5)-.5)*8.);
    float width=.053+.026*stem+.027*arm;
    float stop=.25+.144*stem+.113*arm;
    float dx=fract(t+.5)-.5;
    float dv=fract(t*.5+.5)-.5;
    float ruled=max(line(v-.132,.011),line(v-.827,.011));
    ruled=max(ruled,line(v-.77,.006));
    float tick=line(dx,width)*smoothstep(.117,.135,v)*(1.-smoothstep(stop-.015,stop+.015,v));
    tick=max(tick,line(dv,width*.41)*smoothstep(.676-.082*arm,.701-.082*arm,v)*(1.-smoothstep(.826,.84,v)));
    float jewel=abs(dx)*.42+abs(v-.552);
    tick=max(tick,line(jewel-.041,.017)*stem);
    return max(ruled,tick)*(1.-smoothstep(.84,.98,u));
  }

  void main(){
    vec3 ray=cameraPosition-world;
    float dist=length(ray);
    vec3 V=ray/dist;
    vec3 n=normalize(N+vec3(.00001));
    if(dot(n,V)<0.)n=-n;
    float id=floor(info.w+.5),u=info.x,v=info.y;
    vec2 p=local.xy+local.z*vec2(.567,.843);
    vec4 ocean=texture2D(mineral,p*.071);
    vec4 spot=texture2D(mineral,p*.316+.137*ocean.rg);
    vec4 salt=texture2D(mineral,local.zy*.647+p*.849+.073*spot.rb);
    float freckle=.31*ocean.r+.41*spot.r+.28*salt.r;
    float stain=smoothstep(.478,.642,freckle);
    float pits=smoothstep(.491,.734,spot.g*.49+salt.g*.51);
    float lamp=.451*spot.r+.274*ocean.g+.275*salt.r;
    vec2 abrasion=.151*(spot.rg-.5)+.291*(salt.rg-.5);
    n=normalize(n+vec3(abrasion,.71*abrasion.y));
    vec3 r=reflect(-V,n);
    float key=sat(.38+.731*dot(n,west));
    float facing=abs(dot(V,n));
    float fresnel=pow(1.-sat(facing),3.5);
    float sky=sat(.54+.5*r.y);
    float rim=pow(sat(dot(r,west)),13.);
    float ice=smoothstep(.62,.803,.42*spot.g+.18*ocean.r+.41*salt.r);
    float scratch=1.-smoothstep(.0,.056,abs(salt.g-.677));
    float cover=smoothstep(.47,.79,n.y*.421+.359*lamp+.234*spot.g);
    float frost=smoothstep(.433,.801,n.y*.41+.27*ocean.r+.31*salt.r);
    vec3 blush=vec3(1.,.617,.417);
    vec3 pewter=vec3(.217,.23,.331);
    vec3 copper=vec3(.336,.119,.067);
    vec3 verdigris=vec3(.016,.059,.074);
    vec3 patina=mix(copper,verdigris,sat(stain+.228*pits));
    vec3 reflected=mix(vec3(.324,.29,.371),vec3(.033,.041,.101),sky);
    float glint=exp(-abs(r.y-.137)*8.16);
    vec3 col=patina*(.149+.639*key+.178*n.y+.249*lamp);
    col+=reflected*(.16+.24*fresnel+.097*ice);
    col+=horizon*(.124*glint+.943*rim);
    if(id<.5){
      float light=exp(-pow(abs(u-.599)*6.64,2.));
      float stroke=graduations(u,v);
      float worn=1.-.651*stain-.177*pits-.131*cover;
      float bow=pow(sat(1.-abs(v-.411)),2.);
      vec3 glow=vec3(1.,.481,.321);
      col+=glow*light*(.054+.256*bow+.292*lamp)*worn;
      col+=horizon*scratch*light*.124;
      col*=1.-stroke*(.693-.427*stain);
      col+=blush*.084*line(v-.146,.005)*(1.-stroke);
      #ifdef SALT_HAZE
        float bearing=sat(.5+.55*dot(V,vec3(.891,0.,.453)));
        float flash=exp(-abs(u-(.531+.192*bearing))*26.);
        col+=glow*flash*light*worn*(.53+.44*lamp)*(1.-.81*stroke);
        float crack=u-.328-.0115*abs(v-.5)-.0067*(spot.r+ocean.g);
        col*=1.-.61*line(crack,.00063)*smoothstep(.21,.83,v);
      #endif
    }else if(id<1.5){
      col+=horizon*.046*glint;
    }else if(id<2.5){
      col=col*.413+vec3(.013,.01,.019);
    }else if(id<3.5){
      col+=blush*(.093+.32*glint+.153*key+.778*rim)*(.919-.413*stain);
    }else if(id<4.5){
      // Orthogonal growth lines run over the rib rather than around
      // the whole coil. They survive as a glint between the salt folds.
      float crest=.5+.5*cos(6.28318*u);
      float seam=1.-smoothstep(.0,.173,abs(fract(u-.163)-.5));
      float vein=.5+.5*sin(219.*v+9.473*spot.r+4.16*u);
      float rings=pow(vein,6.)*smoothstep(.394,.744,salt.r);
      vec3 nacre=mix(vec3(.116,.057,.033),vec3(.34,.128,.046),crest);
      col=nacre*(.167+.54*key+.31*lamp)+.123*reflected;
      float amber=exp(-abs(dot(r,vec3(-.313,.593,-.742))-.324)*11.);
      float pearl=smoothstep(.49,.776,spot.g*.42+salt.g*.338+ocean.r*.261);
      col+=mix(pewter,blush,.729*crest)*(.167*amber+.317*pearl+.068*glint);
      col+=blush*(.469*rim+pow(crest,17.)*(.039+.329*key+.071*lamp));
      col+=pewter*(.268*rings+.197*ice+.236*fresnel);
      col*=1.-.352*seam;
      col=mix(col,verdigris,.69*stain);
    }else if(id<5.5){
      float slope=key+.209*n.y;
      float pattern=.184*(spot.r-.47)+.153*(ocean.r-.5)+.069*(salt.g-.45);
      col=mix(vec3(.133,.134,.22),vec3(.651,.517,.511),sat(slope+pattern));
      col+=pewter*(.314*fresnel+.095*ice+.053*scratch);
      float crust=smoothstep(.312,.662,spot.r*.75+ocean.g*.25);
      float scour=.46*spot.r+.34*salt.r+.2*ocean.g;
      float fault=1.-smoothstep(.007,.063,abs(scour-.561));
      col*=.774+.174*sat(n.y)+.176*crust;
      col+=vec3(.041,.039,.048)*fault*crust;
    }else if(id<6.5){
      col=.293*col+.067*pewter;
    }else if(id<7.5){
      col=mix(vec3(.019,.031,.091),vec3(.217,.187,.241),fresnel);
      col+=blush*(.837*glint+.613*pow(key,4.));
    }else{
      float y=(v-.333)*6.;
      float scale=1.-smoothstep(.48,.51,abs(y-.5));
      float band=fract(u*17.)-.5;
      float seam=scale*line(band,.014);
      float channel=scale*line(abs(y-.5)-.318,.027);
      float loop=scale*line(abs(band)*3.1+abs(y-.5)-.183,.029);
      col*=.887-.487*stain;
      col+=blush*.109*loop;
      col*=1.-.673*max(channel,seam);
    }
    if(id<4.5){
      col*=1.-.319*pits;
      float scab=smoothstep(.641,.83,salt.g*.56+spot.r*.44);
      col+=blush*(ice*(.225+.349*scratch)+.082*scratch*lamp+.231*scab);
      col=mix(col,vec3(.416,.392,.46),sat(.283*frost+.124*cover));
    }
    col*=info.z;
    #ifdef SALT_HAZE
    float pale=1.-smoothstep(-.5,7.,local.y);
    float fog=smoothstep(8.,109.,dist);
    vec3 haze=mix(vec3(.076,.078,.124),vec3(.341,.303,.349),pale);
    col=mix(col,haze,.128*fog+.127*pale);
    #endif
    gl_FragColor=vec4(col,1.);
`+finish+`
  }
`

export function wreckSurface(scene,fog=true){
  const field=fieldMap(scene),time={value:0}
  const surface=new T.ShaderMaterial({
    side:T.DoubleSide,defines:fog?{SALT_HAZE:1}:{},uniforms:{mineral:{value:field},time},
    vertexShader,fragmentShader
  })
  surface.map=field
  return {surface,time,field}
}

// One translucent mesh for loose salt lifting from the instrument. No
// particles or timers. The wind flows in from the same horizon as the sun.
export function saltMist(lite,field,time){
  const points=[],uv=[],index=[]
  const rows=[[-8,.31,8.61,18.1,5.4],[6.1,.61,9.73,8.68,4.2],[7,12,5.17,9,2.8]]
  if(!lite)rows.push([12,16.9,4.37,12,3.81],[-4,.36,9.67,8,2.64],[-17,1,1.24,6,3])
  rows.forEach(([x,y,z,w,h],j)=>{
    for(let a=0;a<3;a++)for(let b=0;b<=12;b++){
      const i=b/12,t=a/2,k=points.length/3
      points.push(x+(i-.5)*2*w,y+(t-.42)*2*h+i*i*w*.26,z+.68*Math.sin(i*3.14)+i*.717)
      uv.push(i,t,j)
      if(a&&b)index.push(k-14,k-13,k-1,k-1,k-13,k)
    }
  })
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geometry.setAttribute('drift',new T.Float32BufferAttribute(uv,3))
  geometry.setIndex(index)
  const material=new T.ShaderMaterial({
    uniforms:{mineral:{value:field},time},transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`
      attribute vec3 drift;
      varying vec3 shroud;
      varying float face;
      void main(){
        shroud=drift;
        vec4 p=modelMatrix*vec4(position,1.);
        face=smoothstep(.18,.72,dot(mat3(modelMatrix)[2],normalize(cameraPosition-p.xyz)));
        gl_Position=projectionMatrix*viewMatrix*p;
      }
    `,
    fragmentShader:`
      uniform sampler2D mineral;
      uniform float time;
      varying vec3 shroud;
      varying float face;
      void main(){
        vec2 uv=shroud.xy,p=uv-.5;
        float phase=shroud.z*1.391;
        vec2 dir=vec2(.24*uv.x-.016*time+phase,.446*uv.y-.016*phase);
        vec4 n=texture2D(mineral,dir);
        float wisps=texture2D(mineral,dir*vec2(3.,4.)+.129*n.bg+vec2(.009*time,phase)).r;
        float density=smoothstep(.358,.714,n.r*.518+wisps*.482);
        float fade=1.-smoothstep(.09,.51,length(p));
        float alpha=face*fade*density*(shroud.z>1.5?.153:.318);
        gl_FragColor=vec4(.671,.564,.559,alpha);
    `+finish+`
      }
    `
  })
  material.forceSinglePass=true
  const mesh=new T.Mesh(geometry,material)
  mesh.renderOrder=31
  return mesh
}
