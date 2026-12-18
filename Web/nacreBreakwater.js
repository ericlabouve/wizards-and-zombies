import * as T from 'three'

const {sin,cos,PI,pow}=Math
const {smoothstep}=T.MathUtils
const tau=2*PI
export const umbilicus=[-32.7,11.9,-48.4,.57]
const [X,Y,Z,yaw]=umbilicus,C=cos(yaw),S=sin(yaw)
// The shell and the remains of its breathing pipes use the same local
// coordinates. Positive depth looks back towards the arrival beach.
function world(x,y,z){
  return [X+C*x+S*z,Y+y,Z-S*x+C*z]
}

// Advance by a whole number of chambers, bending the dividing sutures as
// they cross the whorl. Give the trailing edges a thin overhanging lip.
function spiral({grid,lite,paint}){
  const plates=48,around=lite?14:22
  // At the centre each full chamber is only a few pixels across.
  const big=lite?[0,.19,.51,.83,.936]:[0,.11,.25,.52,.77,.917,.965]
  const small=lite?[0,.54,.91]:[0,.18,.52,.886,.955]
  const stations=[]
  for(let k=0;k<plates;k++){
    for(const t of k<25?small:big)stations.push(k+t)
  }
  const cols=stations.length
  stations.push(plates)
  function profile(i,v,inside=0){
    const cell=stations[i],phase=cell%1
    const t=tau*v
    const a=(plates-cell)*tau/15-1.046-.323*cos(t)+.18*sin(t)
    const r=20.26*Math.exp(-.207*(a+1.046))
    const raised=.94+.107*sin(PI*.701*phase)+.044*phase*phase
    const age=.019*sin(3*a+4*t)+.009*cos(11*a-t*2)
    const breadth=r*(raised+age-inside)*(.57+.021*smoothstep(cell,38,48))
    const reach=r+breadth*cos(t)
    const x=reach*cos(a),y=reach*sin(a)
    const depth=breadth*1.21*sin(t)-.214*r
    const shadow=.64+.36*sin(t)-.28*inside
    return [...world(x,y,depth),shadow,0,cell,v]
  }
  grid(paint.shell,cols,around,(u,v,i)=>profile(i,v))
  // Dark inner horn folds back below the water, with a bronze cut edge.
  const n=big.length*3
  grid(paint.shell,n,around,(u,v,i)=>{
    const q=profile(cols-n+i,v,.092)
    q[3]*=.05+.31*u
    return q
  })
  grid(paint.brass,1,around,(u,v)=>profile(cols,v,.092*u))
}

// Flared sockets in the calcified flank. Heavy pipes curve out towards
// the shore before dipping into the water under their own weight.
function manifold({grid,lite,paint},x,y,z,radius,span,k){
  const start=new T.Vector3(x,y,z)
  const pipe=new T.CubicBezierCurve3(start,
    new T.Vector3(x-.34,y-.49,z+.47*span),
    new T.Vector3(x+1.9,-11.86,z+.38*span),
    new T.Vector3(x+4.68+.57*k,-15.4,z+span))
  const around=lite?9:14
  function ring(u,v,w=1){
    const p=pipe.getPoint(u),n=pipe.getTangent(u)
    const side=new T.Vector3(0,1,0).cross(n).normalize()
    const up=new T.Vector3().crossVectors(n,side)
    const a=tau*v
    const taper=1-.47*u+.216*pow(1-u,4)
    const r=radius*w*taper*(1+.031*cos(7*a))
    p.addScaledVector(side,r*cos(a)).addScaledVector(up,r*sin(a))
    return [...world(p.x,p.y,p.z),.73+.18*sin(a),w-1,u*6,v]
  }
  grid(paint.brass,lite?12:19,around,(u,v)=>ring(u,v))
  for(const t of [.07,.163,.398,.723]){
    const size=t<.15?.324:.179
    grid(paint.brass,4,around,(u,v)=>ring(t+u*.068,v,1+size*(1-pow(2*u-1,4))))
  }
}

function crags({grid,lite,paint}){
  let seed=7425
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  // Three submerged reefs catch the leading waves. The flanks of the
  // largest rock form the cradle of the outward-facing shell aperture.
  for(const [x,z,r,h] of [[17,4,8.6,8.4],[23,7,5.9,4.8],[27,6,4.3,3.4],
    [7,3.6,9.1,9.9],[2,7,5.6,5.1],[-11,3,7.2,6.1],[-16,6,5.6,4.4],[-5,1,8.9,9.1]]){
    const count=lite?5:7
    seed=(7425+Math.round(327*x))>>>0
    for(let j=0;j<count;j++){
      const axis=rand()*tau,scale=j===0?1:.24+rand()*.351
      const width=r*scale,reach=h*scale*(.81+.29*rand())
      const a=x+(j?r*.96*cos(axis):0)
      const b=z+(j?r*.71*sin(axis):0)
      const tilt=rand()-.63
      grid(paint.stone,lite?6:9,4,(u,v)=>{
        const q=tau*u+.34*v
        const stratum=axis+q*3.0+.72*v
        const m=width*(1.11+.261*sin(stratum)+.163*cos(q*5))*(1.137-.716*v-.421*pow(v,6))
        const p=a+m*cos(q)+width*tilt*v
        const y=-15.6+v*(reach+2.4)+m*(.19*sin(q+.71)+.11*sin(4*q))
        const d=b+m*.71*sin(q)
        return [...world(p,y,d),.43+.52*v,.1,3*u+axis,v*1.31]
      })
    }
  }
}

const finish=`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`
const metal=`
  varying vec3 P,N,s;
  varying vec2 plate;
  uniform sampler2D grain;
  uniform float blight;
  void main(){
    vec3 V=cameraPosition-P;
    float distanceToEye=length(V);
    V=normalize(V);
    vec3 n=normalize(N+vec3(.00001));
    if(dot(n,V)<0.)n=-n;
    vec2 p=s.x>1.5&&s.x<3.5?plate*11.:vec2(.812*P.x-.613*P.z,P.y+.16*P.z);
    vec3 vein=texture2D(grain,p*.054).rgb;
    vec2 q=s.x>1.5&&s.x<3.5?P.xz+.38*P.y:vec2(P.x+.185*P.z,P.y-.33*P.z);
    vec3 scale=texture2D(grain,q*.29+vein.b*.073).rgb;
    vec3 dust=texture2D(grain,p*1.042+scale.b*.117).rgb;
    vec2 film=(scale.xy-.5)*.18+(vein.xy-.5)*.12+(dust.xy-.5)*.078;
    n=normalize(n+vec3(film,-.46*film.x+.73*film.y));
    vec3 R=reflect(-V,n);
    float fresnel=pow(1.-clamp(dot(n,V),0.,1.),3.);
    float sky=smoothstep(-.18,.31,R.y);
    float polish=.798+.162*vein.b+.29*(scale.b-.5)+.22*(dust.b-.5);
    vec3 glow=vec3(.93,.471,.279);
    vec3 white=vec3(.662,.75,.897);
    float light=max(0.,dot(R,normalize(vec3(.94,.4,-.31))));
    float crest=max(0.,dot(R,normalize(vec3(.27,.41,.873))));
    float glint=pow(crest,53.);
    float west=pow(max(0.,dot(R,normalize(vec3(-.69,.73,.47)))),37.);
    vec3 cloud=vec3(.018,.027,.039)*(.31+sky*.84);
    cloud+=white*(.528*glint+.41*west)*polish;
    cloud+=glow*(.72*pow(light,16.)+2.6*pow(light,152.));
    float rust=smoothstep(.44,.71,.42*vein.b+.43*scale.b+.19*dust.b);
    vec3 base=mix(vec3(.008,.013,.019),vec3(.018,.016,.019),rust)*polish;
    vec3 c=base+cloud*(.19+.59*fresnel+.059*sky);
    if(s.x<.5){
      float chamber=plate.x+.019*(vein.b-.5)+.012*(scale.b-.5);
      float aa=min(.11,.52*fwidth(chamber));
      float edge=abs(fract(chamber+.025)-.5);
      float line=1.-smoothstep(.001,.009+aa,.5-edge);
      float shadow=smoothstep(.001,.153,fract(chamber));
      float band=fract(chamber+.093);
      float scratch=1.-smoothstep(.001,.009+aa,abs(band-.935));
      float chip=smoothstep(.48,.71,.74*scale.b+.31*dust.b);
      c*=.25+.75*shadow;
      float ring=smoothstep(.51,.842,.51*scale.b+.39*dust.b+.21*vein.b);
      float trail=abs(fract(71.*plate.y+.092*vein.b+.13*dust.b)-.5);
      float notch=(1.-smoothstep(.014,.097,trail))*(1.-smoothstep(.004,.017,fwidth(plate.y)));
      float flash=.021+.234*ring+.056*chip+.67*glint+.19*fresnel;
      c+=glow*flash*(line+.32*scratch*rust+.058*notch*chip);
      c+=white*pow(crest,211.)*(.19+.66*ring);
      c*=.796+.263*polish+.17*ring;
      // Wet folds reflect the sky. The innermost edge disappears
      // into deep shade beneath the adjacent turn of the spiral.
      float lip=1.-smoothstep(.003,.026,abs(plate.y-.133));
      c+=white*(.02+.14*chip+.41*glint)*lip*(.057+.26*ring);
      if(s.z<.5)c*=1.-.79*smoothstep(.312,.456,plate.y);
      else c+=white*(.012+.018*rust+.063*lip);
    }else if(s.x<1.5){
      float bolt=1.-smoothstep(.004,.033,abs(s.z-.116));
      float joint=1.-smoothstep(.093,.111,abs(fract(plate.y*12.)-.5));
      float slot=1.-smoothstep(.016,.078,abs(fract(plate.x*2.)-.5));
      c*=1.-slot*.633;
      c+=glow*(.009+.023*rust+.263*s.z+.49*bolt*joint)*(.09+sky*.73+glint*1.8);
      c+=white*(.273*bolt+.026*slot)*rust;
    }else if(s.x>3.5){
      float rib=pow(.5+.5*cos(6.283*plate.x),5.);
      c+=glow*(.024+.171*rust*plate.y)*rib+.036*glint;

    }else{
      vec3 face=normalize(cross(dFdx(P),dFdy(P)));
      float flake=smoothstep(.31,.81,dust.b);
      float split=.193*P.x-.519*P.y+.262*P.z+.713*scale.b+.189*dust.b;
      float fissure=1.-smoothstep(.002,.086+fwidth(split),abs(fract(split)-.5));
      c=base*.63+cloud*(.19+fresnel*.26)*flake;
      c+=vec3(.032,.042,.047)*max(.0,face.y)*(.17+.64*scale.b);
      c*=.42+.61*polish;
      c*=1.-.44*fissure;
      c+=vec3(.328,.186,.098)*glint*pow(flake,3.);
      c+=vec3(.038,.063,.073)*(.21+.47*flake)*max(.0,face.y)*rust;
    }
    c*=s.y*polish;
    c*=vec3(1.)-blight*vec3(.51,.38,.52);
    float haze=smoothstep(24.,92.,distanceToEye);
    float foam=1.-smoothstep(-2.,8.,P.y+1.24*vein.b);
    c=mix(c,vec3(.052,.077,.096),.157*haze+.23*foam);
    gl_FragColor=vec4(c,1.);
    ${finish}
  }
`

export function breakwater(b,grain,tide){
  spiral(b)
  crags(b)
  manifold(b,-9.3,-1.3,-2.3,1.57,20,0)
  manifold(b,-12.4,-1.4,-2.9,1.22,17,-5)
  manifold(b,-5.8,-3.1,-1.4,1.04,15,2)
  const uniforms={grain:{value:grain},tide,blight:b.blight}
  const shell=new T.ShaderMaterial({
    side:T.DoubleSide,uniforms,fragmentShader:metal,
    vertexShader:`
      attribute vec3 surface;
      varying vec3 P,N,s;
      varying vec2 plate;
      void main(){
        P=position;N=normal;s=surface;plate=uv;
        gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
      }
    `
  })
  shell.userData.flat=true
  b.flush('The first shell',false,shell)

  surge(b,-13,15,9.2,6.6,2.47)
  surge(b,-4.1,13,8.6,6.1,.741)
  surge(b,5.4,12,8.2,6.2,-.569)
  surge(b,13.7,13,12.7,8.4,-1.6)
  surge(b,22.4,13,8.1,6.7,-3.4)
  surge(b,26,7.2,7.9,5.1,-4.1)
  const mist=new T.ShaderMaterial({
    side:T.DoubleSide,uniforms,vertexShader:plume,fragmentShader:surf,
    transparent:true,forceSinglePass:true,depthWrite:false
  })
  mist.userData.flat=true
  b.flush('Surge',false,null,mist)
  return shell
}

// The sea plane lies 1.765 m below the sand. Place each plume between
// rocks, and let its timing follow the wave travelling along the shelf.
function surge({grid,lite,paint},x,z,height,span,seed){
  const [a,,b]=world(x,0,z)
  const n=lite?13:24
  grid(paint.foam,n,4,(u,v)=>{
    const t=u*tau,r=span*(.16+1.21*v)*(1+.113*sin(3*t+seed)+.07*cos(5*t))
    const y=-1.14-.51*v
    return [a+r*cos(t),y,b+r*sin(t)*.78,0,seed,u,v]
  })
  // Foaming water folds over on itself before the spray separates.
  grid(paint.foam,n,4,(u,v)=>{
    const t=u*tau,r=span*(.42+.37*v-.047*sin(PI*v))*(.81+.17*cos(t*5))
    const y=-2.11+height*v*(.317+.094*cos(t*5+seed)+.061*sin(t*9))
    return [a+r*cos(t),y,b+r*sin(t)*.73,1,seed,u,v]
  })
  const sheets=lite?3:4
  for(let j=0;j<sheets;j++){
    const angle=j*2.383+seed
    const w=span*(j===0?1.12:.69+.26*sin(angle))
    const h=height*(j===0?1.09:.82+.294*cos(angle))
    const side=j===0?0:span*.51
    grid(paint.foam,1,1,(u,v)=>[a+side*cos(angle),-2.62+h*v,b+side*sin(angle),
      w,seed+j*.371,u,v])
  }
}

const vapor=`
  uniform float tide;
  varying vec2 plate;
  varying vec3 s,P;
  varying float beat;
`
const plume=vapor+`
  attribute vec3 surface;
  void main(){
    s=surface;
    P=position;
    plate=uv;
    float phase=1.412*tide+surface.z;
    float tideHeight=.5+.5*cos(phase);
    beat=tideHeight*tideHeight;
    if(surface.y>1.5){
      // Only the mist faces the lens. The breaking crest is volumetric.
      vec2 V=normalize(cameraPosition.xz-position.xz);
      P.xz+=vec2(V.y,-V.x)*surface.y*(uv.x-.5)*1.54;
      P.y+=.221*sin(.89*tide+s.z)+(.386*beat-.17)*uv.y*surface.y;
      P.x+=(.211+.127*sin(phase))*surface.y*uv.y;
    }else{
      float wave=1.29*position.x+.41*position.z-2.61*tide;
      if(surface.y>.5){
        P.y+=uv.y*(.67*sin(wave)-.39+1.27*beat);
        P.xz+=uv.y*vec2(.76,.34)*cos(phase);
      }else{
        P.y+=.22*sin(wave)+.19*cos(phase+8.*uv.y);
      }
    }
    gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
  }
`
const surf=vapor+`
  uniform sampler2D grain;
  void main(){
    vec3 pearl=vec3(.572,.643,.727);
    vec3 surf=vec3(.068,.126,.147);
    vec3 c;
    float a;
    if(s.y>1.5){
      vec2 q=plate*2.-1.;
      float t=tide*.103;
      vec2 drift=plate*.856+vec2(s.z-.23*t,-t+.38*s.z);
      vec3 m=texture2D(grain,drift).rgb;
      vec3 cloud=texture2D(grain,drift*1.754+.14*m.b+vec2(0.,-.56*t)).rgb;
      vec3 mist=texture2D(grain,drift*4.38+vec2(.69*t,.39*t)).rgb;
      float curl=.547*m.b+.372*cloud.b+.213*mist.b;
      float mass=1.-smoothstep(.01,1.,dot(q,q));
      float spume=smoothstep(.49,.902,curl+.146*mass);
      a=spume*(.421+.32*beat)*mass+.099*mass*mass;
      float lip=smoothstep(.48,.927,curl+mass*.103);
      c=mix(vec3(.045,.072,.086),pearl,lip*(.229+.511*plate.y));
      c+=vec3(.12)*smoothstep(.77,.98,mist.b)*mass;
    }else{
      vec2 p=P.xz*.172-vec2(.031,.12)*tide;
      float rough=texture2D(grain,p+P.y*.083).b;
      float spray=texture2D(grain,1.941*p+vec2(.053,-.017)*tide+rough*.171).b;
      float fold=plate.y+.23*rough+.09*spray;
      float line=.5+.5*sin(19.*fold-2.4*tide);
      float froth=smoothstep(.46,.78,.49*spray+.42*rough+.17*line);
      if(s.y>.5){
        a=1.-smoothstep(.32,.98,plate.y+.17*(1.-rough));
        a*=.17+.66*froth;
        c=mix(surf,pearl,(.14+.46*froth)*smoothstep(.17,.49,plate.y));
      }else{
        float ring=1.-smoothstep(.021,.129,abs(fold-.82-.089*beat));
        a=(.083+.71*froth+.192*ring)*(1.-smoothstep(.49,.93,plate.y));
        c=mix(surf,pearl,.82*froth+.17*ring);
      }
    }
    if(a<.012)discard;
    gl_FragColor=vec4(c,min(.96,a));
    ${finish}
  }
`
