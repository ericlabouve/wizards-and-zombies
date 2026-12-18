import * as T from 'three'
import {stands} from './orreryRoutes.js'
import {courtHeight,corruption} from './orreryHeight.js'
import {nacreCliffs} from './nacreCliffs.js'

const {abs,sin,cos,pow,sqrt,min,max,PI}=Math,tau=2*PI
const {smoothstep,lerp}=T.MathUtils
// Keep each face in one surface family. A second batch handles only
// translucent water and spray, so no depth sorting is needed per shell.
const droplet=-3,feeler=-2,eye=-1,shell=0,brass=1,lip=2,stone=3,glass=4
const foam=5,water=6,shutter=7,pearl=8,lining=9,shore=10

// Two materials share the same relief-aware construction. The stonework
// picks up blue sky, warm interior bounce and the colour of a thin film
// along its growth lines. No extra light or reflection pass is needed.
const vertex=`
  attribute vec3 surface;
  varying vec3 P,N,s;
  varying vec2 plate;
  uniform float upper,blight;
  uniform float tide;
  void main(){
    P=position;N=normal;s=surface;plate=uv;
    float overhead=smoothstep(10.2,14.8,cameraPosition.y)*smoothstep(.58,.858,viewMatrix[1].z);
    if(upper>.5&&overhead>=.999){
      gl_Position=vec4(2.,2.,2.,1.);
      return;
    }
    if(surface.x==7.){
      float angle=(uv.x-.5)*.6283185+1.428*uv.y;
      float lift=smoothstep(.231,.764,blight);
      float curve=lift*(1.-uv.y);
      vec3 origin=vec3(-26.21,9.53,-34.38);
      P=mix(origin,P,.472+.528*lift);
      P+=vec3(1.821*cos(angle),1.596*sin(angle),-1.018*cos(angle))*curve;
    }
    if(surface.x<-.5){
      if(surface.x> -1.5){
        float lift=smoothstep(.243,.728,blight);
        P.y=mix(9.53,P.y,lift);
        P.xz-=vec2(.464,.886)*5.7*(1.-lift);
      }else{
        float grow=smoothstep(.271+.163*s.z,.898,blight);
        float sway=sin(1.29*tide+P.z*.58+s.z*2.);
        P.y+=(.27*sway-2.71*(1.-grow))*uv.x;
        P.x+=.124*sway*uv.x;
        vec3 anchor=vec3(-22.4,11.49+6.64*s.z,-35.71);
        P=mix(anchor,P,grow);
      }
    }
    if(surface.x==4.){
      float flutter=sin(1.07*tide+P.x*2.4+P.z*3.1);
      P.xz+=vec2(.019,.024)*flutter*uv.y;
    }
    gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
  }
`

const common=`
  uniform sampler2D grain;
  uniform float tide,night,blight,upper;
  varying vec3 P,N,s;
  varying vec2 plate;
  const vec3 sun=vec3(0.,.200629,-.979667);
  vec3 shade(vec3 c,float range){
    float haze=smoothstep(13.,88.,range);
    float mist=(1.-smoothstep(-.36,3.9,P.y))*smoothstep(18.,39.,range);
    vec3 fog=mix(vec3(.071,.133,.19),vec3(.027,.061,.121),night);
    fog=mix(fog,vec3(.022,.057,.051),blight);
    return mix(c,fog,min(.726,.211*haze+.342*mist));
  }
`
const finish=`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`

const porcelain=common+`
  void main(){
    vec3 V=cameraPosition-P;
    float range=length(V);
    // Only the plate beside the lens can obscure its shoulder view.
    // A rising cutaway clears the boom on a jump. The full roof remains
    // visible from the manta above and from the opposite side below.
    if(upper>1.5&&cameraPosition.y<7.63){
      float roof=P.x<0.?5.231:3.58;
      float cut=smoothstep(roof,roof+.82,cameraPosition.y);
      if(range<cut*6.68)discard;
    }
    V/=max(.001,range);
    vec3 n=normalize(N);
    if(dot(n,V)<0.)n=-n;
    // Latitude on a growth plate and the three scales of salt erosion.
    float kind=floor(s.x+.5);
    vec2 p=P.xz+P.y*vec2(.417,.896);
    vec3 field=texture2D(grain,p*.217).rgb;
    vec3 ripple=texture2D(grain,p*.592+field.b*.048).rgb;
    vec3 grit=texture2D(grain,p*2.34).rgb;
    float relief=.416+(.181*ripple.b+.319*field.b+.139*grit.b);
    float line=plate.x+.032*field.b+.029*ripple.b;
    float seam=abs(fract(line)-.5);
    float soft=.003+min(.051,.406*fwidth(line));
    float fold=1.-smoothstep(.004,.046+soft,seam);
    float filament=1.-smoothstep(.004,.013+soft,seam);
    float vein=1.-smoothstep(.001,.008,abs(relief-.638));
    float shell=max(1.-step(.5,kind),step(6.5,kind));
    vec2 chop=(field.xy-.5)*.267+(ripple.xy-.5)*.173+(grit.xy-.5)*.113;
    n=normalize(n+vec3(chop.x,-.493*chop.x+.42*chop.y,chop.y));
    float facing=clamp(dot(n,V),0.,1.);
    float slope=1.-facing;
    float rim=slope*slope;
    vec3 R=reflect(-V,n);
    float window=smoothstep(-.19,.237,R.y);
    float opal=sin(8.78*slope+2.63*relief+1.72*field.b+3.1*plate.y+P.y*.147);
    vec3 pigment=mix(vec3(.091,.024,.046),vec3(.011,.067,.101),.5+.5*opal);
    float glaze=(.842+.127*field.b)*(.239+.542*rim+.137*window);
    float amber=clamp(.544*R.y-.67*R.z,0.,1.);
    vec3 reflected=mix(vec3(.006,.021,.026),vec3(.111,.149,.201),window);
    reflected+=vec3(.168,.089,.04)*amber;
    float sunward=pow(max(0.,dot(R,sun)),64.);
    vec3 key=vec3(1.47,.776,.299)*(sunward+pow(sunward,5.)*2.48);
    float bounce=.5+.5*n.y;
    vec3 diffuse=vec3(.009,.016,.023)+vec3(.048,.078,.117)*bounce;
    diffuse+=max(0.,dot(n,sun))*vec3(.361,.234,.142);
    diffuse+=max(0.,dot(n,vec3(-.41,.29,.861)))*vec3(.041,.049,.072);
    float age=.793+.112*field.b;
    vec3 body=diffuse*vec3(.889,.849,.783)+pigment*glaze;
    body+=reflected*(.105+.672*rim)+key*(.116+.862*rim);
    // Colour comes in narrow bands as the facets catch the light.
    float flank=pow(.5+.5*sin(6.283*line-.731),5.)*smoothstep(.572,.941,relief);
    float sheen=pow(max(0.,dot(R,vec3(.373,.581,.724))),23.);
    float shoal=(flank+.715*sheen)*(.29+.287*abs(opal))*(.093+.379*grit.b+.53*field.b);
    vec3 flash=.86+.78*cos(vec3(3.82,1.81,.222)+3.29*opal+2.76*relief);
    vec3 film=mix(flash,vec3(.723),.379)*shoal*(.321+1.69*rim+.367*amber);
    body+=film;
    float warm=max(0.,-n.y);
    float floorLight=pow(max(0.,dot(R,vec3(.361,-.572,.732))),8.);
    body+=vec3(.137,.103,.049)*(warm*.229+floorLight*.134);
    body+=vec3(.631,.412,.242)*sheen*(.171+.173*grit.b);
    float value=clamp(.292+.519*R.y-.337*R.z,0.,1.);
    vec3 gold=vec3(.129,.051,.016)*(.72+.65*n.y)+vec3(.622,.321,.108)*value*value;
    gold+=reflected*(.114+.32*rim)+key*.866;
    float foil=step(.5,kind)*(1.-step(1.5,kind));
    if(kind==2.){
      body=diffuse*vec3(.22,.326,.384)+reflected*(.138+.46*rim)+pigment*.081;
      body+=vec3(.016,.17,.19)*glaze;
    }
    if(kind==3.){
      body=diffuse*vec3(.41,.469,.507)+pigment*.207+reflected*rim*.371+key*.245;
    }
    if(kind==4.){
      float rib=pow(abs(plate.x*2.-1.),5.);
      float hue=.5+.5*cos(plate.y*3.1+P.z*1.13+P.x*1.763);
      vec3 coral=mix(vec3(.193,.107,.264),vec3(.047,.268,.362),hue);
      body=mix(vec3(.007,.027,.063),coral,plate.y);
      body+=plate.y*(rim+.666*rib)*vec3(.067,.233,.31)+pigment*.203;
      body+=vec3(.05,.206,.296)*pow(plate.y,3.);
    }
    vec3 col=mix(body,gold,foil);
    float worn=filament*shell*.856+.111*vein;
    col=mix(col,gold*(.43+1.12*age+1.27*sheen)+vec3(.179,.074,.022)*rim,worn);
    col*=s.y*(.479+.526*age+.077*grit.b)*(1.-.29*fold*shell);
    // Refraction from below the waterline, gathered at the damp edge.
    float wash=.38+.31*smoothstep(.531,.932,relief);
    col+=vec3(.009,.041,.048)*s.z*wash;
    col*=mix(vec3(1.),vec3(.56,.71,.92),night);
    vec3 dark=col*vec3(.127,.224,.146)+gold*(.391*foil+.38*worn)+vec3(.046,.054,.028)*rim;
    dark+=.521*film*shell*s.y;
    dark+=vec3(.042,.081,.043)*s.z*wash*.132;
    if(kind==4.)dark=vec3(.221,.376,.149)*plate.y*(.214+rim+.426*s.y);
    // Salt has eaten the silvering on the beach. Preserve the brass glints.
    float tarnish=clamp(.36+grit.b*.31+.17*age+.24*foil,.27,1.);
    col*=vec3(.94,.75,.66)*tarnish;
    col=mix(col,dark,blight);
    if(kind==10.){
      // Wet seams follow the receding lip, picking up the colour of
      // the foam. In the lee the basalt is pitted with old salt.
      float shelf=plate.y;
      float limit=.356+.063*cos(2.16*line);
      float salt=texture2D(grain,vec2(.453*line+.014*tide,shelf+.043*tide)).b;
      float trail=1.-smoothstep(.016,.122,abs(limit+.061*field.b-shelf));
      float waterMask=smoothstep(.38,.79,shelf)*(.369+.631*salt);
      vec3 darkStone=vec3(.013,.028,.046)*(.43+.96*field.b)+pigment*.083;
      vec3 tideLight=mix(vec3(.034,.279,.369),vec3(.162,.319,.103),blight);
      col=darkStone+(.139+.264*shelf)*(rim*reflected+film);
      col+=tideLight*(.096+trail*.329+waterMask*.823)*salt;
      col+=gold*(.296*filament+.443*trail*salt);
      col*=.31+.651*smoothstep(.0,.354,shelf);
    }
    if(kind==9.){
      float flute=pow(.5+.5*cos(line*6.2832),6.);
      float hot=flute*pow(plate.y,4.);
      vec3 lantern=mix(vec3(.458,.173,.024),vec3(.278,.491,.093),blight);
      col=col*.617+lantern*(.044+1.19*hot)*s.y;
      col+=lantern*.243*filament*plate.y;
    }
    if(kind==7.){
      col+=vec3(.428,.516,.064)*smoothstep(.31,.84,blight)
        *pow(1.-clamp(plate.y,0.,1.),4.)*(.263+rim+filament);
    }
    if(kind==8.){
      vec3 light=mix(vec3(.167,.161,.147),vec3(.129,.149,.067),blight);
      col=light*(.471+.731*rim+.818*pow(max(.0,n.y),3.))+reflected*rim+key*.5+film*.09;
      col+=vec3(.74)*pow(max(0.,dot(R,vec3(-.39,.777,.491))),62.);
      vec3 lustre=.5+.5*cos(vec3(.1,2.06,4.21)+5.93*slope+n.y*3.44+n.x*2.31);
      col+=lustre*(.013+.069*rim+.027*abs(n.y))*(1.-.681*blight);
      col+=vec3(.031,.062,.093)*pow(max(0.,-n.y),3.);
    }
    if(kind<-.5){
      if(kind== -1.){
        vec2 q=plate;
        float radius=length(q);
        q.x+=.171*q.y+.09*sin(.46*tide);
        float angle=atan(q.y,q.x+.0001);
        float iris=texture2D(grain,vec2(angle*1.591549,radius*.214)).b;
        float fine=.5+.5*sin(207.*angle+7.*sqrt(radius)+iris*6.28);
        float slit=abs(q.x)+pow(abs(q.y),1.57)*.242;
        float size=.153+.019*cos(.91*tide);
        float light=(.297+.546*iris+.353*fine)*(1.-smoothstep(.261,.845,radius));
        col=vec3(.009,.039,.014)+light*mix(vec3(.079,.417,.052),vec3(3.12,1.91,.164),1.-smoothstep(.23,.739,radius));
        col+=vec3(.79,.92,.226)*(.32+.51*iris)*(1.-smoothstep(.022,.127,abs(radius-.492)));
        col*=smoothstep(size-.02,size+.017,slit);
        col+=vec3(2.14,2.4,1.3)*(1.-smoothstep(.024,.089,length(q-vec2(-.224,.274))));
        col+=vec3(.035,.076,.029)*smoothstep(.29,.79,q.y);
        col*=1.-.88*smoothstep(.57,.837,radius);
        col+=vec3(.773,1.05,.317)*rim*.094;
        col*=smoothstep(.26,.83,blight);
      }else if(kind== -2.)col=gold*(.37+rim*2.2)+vec3(.167,.244,.047)*pow(plate.x,3.);
      else col=vec3(.57,1.16,.146)*plate.y*(.214+4.*rim+1.087*plate.y);
    }
    gl_FragColor=vec4(shade(col,range),1.);
    `+finish+`
  }
`

const falls=common+`
  void main(){
    vec3 col;
    float a;
    if(s.x>5.5){
      float x=plate.x,y=plate.y;
      vec2 p=vec2(2.71*x+.031*sin(tide*1.721+6.3*y),.648*y+.317*tide);
      float run=texture2D(grain,p).b;
      float threads=texture2D(grain,p*vec2(2.88,1.13)+vec2(.054,.519*tide)).b;
      float froth=smoothstep(.504,.916,run*.741+threads*.446+.062*sin(y*29.+5.79*tide)*run);
      a=(.132+.526*froth+.415*threads)*smoothstep(.0,.116,min(x,1.-x));
      col=mix(vec3(.079,.184,.265),vec3(.439,.796,.978),froth);
      col+=vec3(.473,.493,.506)*pow(max(0.,y),24.)*run;
    }else{
      vec2 q=plate*2.-1.;
      float drift=texture2D(grain,P.xz*vec2(.217,.31)+vec2(tide*.031,0.)+P.y*.264).b;
      float cloud=max(0.,1.-dot(q,q));
      a=cloud*cloud*(.179+.36*drift);
      col=vec3(.163,.279,.371)*(.67+.79*drift);
    }
    col=mix(col,vec3(.271,.612,.213)*(.29+col.g)*(.58+.91*a),blight);
    if(a*s.y<.007)discard;
    gl_FragColor=vec4(shade(col,length(cameraPosition-P)),s.y*a);
    `+finish+`
  }
`

function workshop(scene,lite,grain,tide){
  const night={value:0},blight={value:0}
  function material(upper,clear){
    const m=new T.ShaderMaterial({
      uniforms:{grain:{value:grain},tide,night,blight,upper:{value:upper}},
      vertexShader:vertex,fragmentShader:clear?falls:porcelain,
      side:T.DoubleSide,transparent:clear,depthWrite:!clear,forceSinglePass:true
    })
    // World heights already include the relief at each footing.
    m.userData.flat=true
    m.grain=grain
    return m
  }
  const deck=material(0,false),upper=material(1,false),roof=material(2,false),spray=material(0,true)
  function batch(){return {xyz:[],uv:[],attr:[],index:[]}}
  const solid=batch(),clear=batch()
  // Each profile returns x, height, z, light, wetness, growth and latitude.
  // Positions are baked once. Only the eye, fronds and spray move in play.
  function grid(type,cols,rows,fn){
    const {xyz,uv,attr,index}=type===foam||type===water?clear:solid
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const u=i/cols,v=j/rows,k=xyz.length/3
      const p=fn(u,v,i,j)
      xyz.push(p[0],p[1],p[2])
      attr.push(type,p[3]??1,p[4]??0)
      uv.push(p[5]??u,p[6]??v)
      if(i&&j){
        const h=k-cols-2
        index.push(h,h+1,k-1,k-1,h+1,k)
      }
    }
  }
  function flush(name,high=false){
    for(const b of [solid,clear]){
      if(!b.index.length)continue
      const g=new T.BufferGeometry()
      for(const [id,array,dim] of [['position',b.xyz,3],['surface',b.attr,3],['uv',b.uv,2]]){
        g.setAttribute(id,new T.Float32BufferAttribute(array,dim))
        array.length=0
      }
      g.setIndex(b.index);b.index.length=0
      g.computeVertexNormals()
      const m=new T.Mesh(g,b===clear?spray:high===2?roof:high?upper:deck)
      m.name=name+(b===clear?' • spindrift':'')
      m.renderOrder=b===clear?2:0
      scene.add(m)
    }
  }
  const shop={grid,flush,lite,night,blight,paint:{shell,stone,water,shore},
    spray:(...args)=>sprayAt(shop,...args),
    fan:(...args)=>fan(shop,...args)}
  return shop
}

// The spiral grows by a constant ratio per revolution. Each chamber is
// rolled around its own tangent, leaving a flared opening at the last turn.
function nautilus(b,X,Y,Z,yaw,radius,turns=2.83,large=true){
  const {grid,lite}=b
  const C=cos(yaw),S=sin(yaw),sweep=tau*turns
  const cols=Math.round(turns*(large?(lite?48:78):(lite?25:39)))
  const rows=large?(lite?17:27):(lite?9:13)
  const count=turns*14
  function coil(u,v,depth=1){
    const a=.234+sweep*(1-u),t=tau*v
    const r=radius*Math.exp(-.1963*(1-u)*sweep)
    const chamber=u*count-.396*cos(t)+.561*sin(t)
    const ridge=.046*cos(chamber*tau)-.011*cos(chamber*2*tau)
    const inflation=1+.11*smoothstep(u,.952,1)
    const breadth=.568*r*(1+ridge)*inflation*depth
    const reach=r+breadth*cos(t)
    const flare=smoothstep(u,.899,1)
    const x=reach*cos(a)
    const y=reach*sin(a)+flare*r*(.317*sin(t)+.092*cos(t))
    const z=breadth*sin(t)*.894-.191*r*flare*pow(max(0.,sin(t)),.71)
    const light=(.223+.793*max(0,sin(t))+.193*cos(chamber*tau))*(large?1:.418)
    return [X+x*C+z*S,Y+y,Z-x*S+z*C,light,.21,chamber,v]
  }
  grid(shell,cols,rows,(u,v)=>coil(u,v))
  grid(lining,12,rows,(u,v)=>{
    const p=coil(.913+.087*u,v,.953+.018*u)
    p[3]=.187+.593*pow(u,2);p[6]=u
    return p
  })
  grid(brass,1,rows,(u,v)=>coil(1,v,.969+u*.031))
  // A continuous brass wire sits just inside the rolled rim.
  grid(brass,cols,1,(u,v)=>{
    const p=coil(u,.437+.004*v,1.018)
    p[3]=.84
    return p
  })
}

function sprayAt(b,x,y,z,r){
  for(let j=0;j<3;j++){
    const a=j*PI/3
    b.grid(foam,1,1,(u,v)=>{
      const dx=(u-.5)*r*(2.87+.38*sin(j))
      return [x+dx*cos(a),y+(v-.45)*r*1.16,z+dx*sin(a),.764]
    })
  }
}

function waterfall(b,x,y,z,w,angle){
  const C=cos(angle),S=sin(angle)
  b.grid(water,b.lite?8:13,b.lite?4:8,(u,v)=>{
    const t=1-v
    const spill=w*(u-.5)*(.98-.19*sin(t*PI)+.28*t*t)
    const forward=.095+.71*pow(t,.35)+.157*t+.088*sin(57*u)*t
    const wave=(.031+.016*cos(u*12))*sin(31*u)
    return [x+spill*C+forward*S,y+.082-1.19*(y+1.51)*t*t+wave,z-spill*S+forward*C,
      .72+.27*sin(u*53)]
  })
  sprayAt(b,x+S,-1.03,z+C,w*1.29)
}

// Low, translucent fans grow in the wet seams. Only the ends pick up light.
function fan(b,x,y,z,r,a,close=false){
  const {grid,lite}=b
  const n=lite?4:6
  for(let j=0;j<n;j++){
    const q=j/(n-1),angle=a+q*2.56-1.28+.231*sin(a+j*7.81)
    const width=r*(.168+.059*cos(5*j)),h=r*(.497+.219*sin(q*PI)+.149*cos(j*1.22+a))
    grid(glass,2,close&&!lite?6:3,(u,v)=>{
      const spread=(q-.5)*r*.726*v+r*.096*sin(5*v+angle)*v
      const w=(u-.5)*width*(.14+pow(max(0,sin(PI*v)),.741))
      const curl=r*(.219*v*v+.141*v*sin(3*j)+.121*sin(PI*v))+.069*r*sin(u*PI)*sin(PI*v)
      return [x+w*cos(angle)+spread*cos(a)+curl*sin(angle),y+h*v,
        z-w*sin(angle)-spread*sin(a)+curl*cos(angle),(.351+.56*v)*(.824+.161*cos(angle*3)),.68,u,v]
    })
  }
}

// Three cantilevered shells open onto the water. As the decks recede the
// underside of the previous one becomes the next chamber's ceiling.
function terraces(b){
  const {grid,lite}=b
  for(let i=0;i<3;i++){
    const width=14.32-2.08*i
    const h=3.41+4.373*i
    function stage(u,v){
      const front=.84*sin(PI*u)-.91*sin(9.49*u)+.716*i
      const x=-18.04+width*u-v*1.2
      const y=h+.37*sin(PI*u+.63*i)-.69*u*u
      const z=-26.161-6.32*pow(u,1.71)-front-v*6.37
      return [x,y,z,.63+.11*sin(8*u),.73,u*6,v]
    }
    grid(lip,lite?21:35,2,stage)
    for(const [type,down,up,depth] of [
      [stone,-.846,-.471,-.162],[shell,-.471,-.055,.041],
      [brass,-.103,.015,.071],[lip,.015,.072,.044]
    ])grid(type,lite?21:43,1,(u,v)=>{
      const p=stage(u,0)
      p[1]+=lerp(down,up,v)
      p[2]+=depth
      p[3]=.49+.31*v
      return p
    })
    const bays=4-i
    for(let k=0;k<bays;k++){
      const f=(k+.5)/bays
      const [x,y,z]=stage(f,.323)
      // Tilted calyx rising into a broad, rippled fan below each deck.
      grid(lining,lite?12:21,lite?5:7,(u,v)=>{
        const a=tau*u+.43*v
        const r=.392+.711*pow(1-v,4)+2.03*pow(v,3)
        const l=r*(1+.077*cos(7*a))
        return [x+.847*v+l*cos(a),y-5.21+4.79*v,z+l*sin(a)*.93,
          .25+.196*sin(PI*v)+.126*cos(a),.61,u*7,v]
      })
      if((k+i)%3!==1){
        const [cx,cy,cz]=stage(f,.106)
        fan(b,cx,cy,cz,.54+.32*sin(k*2.63),.21)
      }
    }
    // A deep lining makes the honey-coloured mouth read as a hollow.
    grid(lining,24,2,(u,v)=>{
      const p=stage(u,.869)
      p[1]-=v*4.76
      p[3]=.64+.321*v;p[2]-=1.17*sin(PI*u);p[6]=1-v
      return p
    })
    for(const f of [i===0?.791:i===1?.714:.736,.267]){
      const [x,y,z]=stage(f,0)
      waterfall(b,x,y,z,f<.3?.777:1.597,.221+f*.37)
    }
  }
}

// Long fluted lips twist out of the sea on the opposite bank. The space
// between the upper and lower valves remains open to the horizon.
function sail(b,angle,sweep,radius,height,seed){
  const {grid,lite}=b
  const cols=lite?58:108
  function line(u,v){
    const crown=pow(max(0.,sin(PI*u)),2.21)*(.937+.122*cos(13.6*u+seed)+.063*cos(19*u))
    const fold=u*11.74+.949*v+.311*sin(u*12.7+seed)-.164*v*v
    const rib=.49+.51*cos(fold*tau)
    const a=angle+u*sweep-(.127+.098*cos(4.3*u+seed))*v*crown
    const r=radius+1.63*cos(PI*v)+(1.283+1.79*v)*rib+
      4.11*sin(PI*v)*crown+1.312*sin(8.2*u+seed)*crown
    const y=-1.682+3.86*sin(u*PI)+v*(height*crown+.31+.171*rib)+1.267*sin(PI*v)*rib*crown
    const brightness=(.227+.415*v+.212*pow(max(0,rib),2))*(.81+.19*cos(9*u+seed))
    return [r*sin(a),y,-r*cos(a),brightness,.52,fold,v]
  }
  grid(shell,cols,lite?8:16,line)
  // The inner face is kept darker and turns back just before the edge.
  grid(shell,cols,lite?3:7,(u,v)=>{
    const p=line(u,.764+.236*v)
    p[0]*=1+.086*(1.-v)
    p[1]-=1.21*(1-v)
    p[2]*=1+.086*(1.-v)
    p[3]*=.48
    return p
  })
  for(const v of [0,1]){
    grid(brass,cols,1,(u,w)=>{
      const p=line(u,v)
      p[1]-=w*.087;p[3]=1
      return p
    })
  }
  grid(lip,cols,2,(u,v)=>{
    const p=line(u,0)
    const d=1-.076*v
    p[0]*=d;p[2]*=d;p[1]-=.23*v
    return p
  })
  for(let j=0;j<12;j++){
    const f=(j+.5)/12,[x,y,z]=line(f,0)
    const a=Math.atan2(x,-z)
    grid(lining,lite?8:12,lite?4:6,(u,v)=>{
      const t=tau*u+.43*v
      const r=(.283+.214*cos(v*PI)+2.041*v*v*v)*(.93+.157*cos(j))
      return [x+cos(t)*r+sin(a)*v,y-5.429+v*5.472,z+sin(t)*r-cos(a)*v,
        .312+.089*sin(t*5.+v),.817,u*5,v]
    })
    if(j%4===2&&y>.041)waterfall(b,x*.926,y-.199,z*.926,1.79,-a)
    if(j%3===1)sprayAt(b,x*.932,-1.356,z*.932,2.91)
  }
}

function banks(b){
  nautilus(b,-26.21,9.53,-34.38,.509,14.489)
  terraces(b)
  b.flush('The first shell')
  sleeper(b,-26.21,9.53,-34.38,.509)
  sail(b,.358,1.486,38.2,26.72,0)
  b.flush('Windward lip')
  sail(b,-2.318,1.16,38.1,11.914,.692)
  b.flush('Western reef')
  nautilus(b,29.3,6.781,36.734,3.807,10.639,2.47,false)
  sail(b,2.963,1.28,39.9,14.158,.767)
  b.flush('The lee shore')
}

// Long shell valves carry a thin metal lining. The lower band is continuous
// so the boundary remains readable even when the co-op camera cuts away.
function wall(b,{x,z,w,d},high){
  const length=max(w,d),width=min(w,d)*.5
  const bays=Math.round(length*.839)
  const columns=bays*(b.lite?2:3)
  const north=z===-7&&w>d
  const sign=(w>d?x:z)>0?1:-1
  const seed=abs(x+z)*.87
  // Roll each end back into the barrier's footprint as it rises.
  function point(u,side,h,light,v=0){
    const s=.024+.117*side*side+.15*max(0,h)
    const t=sign*(u-.5)*(length-2*s)
    const X=x+(w>d?t:width*side)
    const Z=z+(w>d?width*side:t)
    return [X,courtHeight(X,Z)+h,Z,light,.62,bays*u-.317*v,v]
  }
  function bed(u){
    return .44+.101*cos(u*5.26)+.133*sin(u*10.27+seed)
  }
  function height(u){
    const fan=pow(1-u,7)+.56*pow(u,6)
    const swell=sin(u*6.4+seed)
    return .698+.125*swell+fan*(north?.75:1.23)
  }
  function fin(u,v,side){
    const phase=bays*u-.317*v
    const lobe=.5+.5*cos(phase*tau)
    const weight=pow(1-v,.59)
    const r=.109+(.403-.14*sin(PI*v)+.131*lobe)*weight
    const y=bed(u)-.079+v*(height(u)-bed(u)+.079)+.019*lobe*v
    return point(u,side*r,y,.246+.154*v+.25*lobe*v,v)
  }
  if(!high){
    // Tapered, almost black root mass. The top is visible from above.
    for(const side of [-1,1]){
      b.grid(lip,columns,b.lite?2:3,(u,v)=>{
        const edge=.926-.229*sin(PI*v)+.072*cos(bays*u*tau+v)
        return point(u,edge*side,lerp(-.18,bed(u),v),.31+.324*v,v)
      })
    }
    for(const u of [0,1]){
      b.grid(lip,3,b.lite?2:3,(v,t)=>{
        const edge=.926-.229*sin(PI*t)+.072*cos(bays*u*tau+t)
        return point(u,edge*(2*v-1),lerp(-.18,bed(u),t),.34+.318*t,t)
      })
    }
    b.grid(stone,columns,1,(u,v)=>point(u,(2*v-1)*(.926+.072*cos(bays*u*tau+1)),bed(u),.687))
    return
  }
  for(const side of [-1,1]){
    b.grid(shell,columns,b.lite?3:5,(u,v)=>fin(u,v,side))
  }
  for(const u of [0,1])b.grid(stone,3,b.lite?3:5,(w,v)=>fin(u,v,2*w-1))
  // Rounded rail, tapered to a tip at its ends and lined with a bright
  // thread of metal on the upper shoulder.
  function cap(u,v){
    const edge=.231+.369*pow(sin(PI*u),.418)
    const a=v*tau
    const span=.392+.328*pow(1-u,4)
    const h=height(u)+.01+sin(a)*edge*.206
    return point(u,cos(a)*span,h,.44+.303*max(0,sin(a)),1)
  }
  b.grid(stone,columns,b.lite?4:6,cap)
  for(const u of [0,1])b.grid(stone,1,8,(a,v)=>{
    const p=cap(u,v),mid=point(u,0,height(u)+.01,.55)
    for(let i=0;i<3;i++)p[i]=lerp(p[i],mid[i],.998*a)
    return p
  })
  for(const side of [-1,1])b.grid(brass,columns,1,(u,v)=>{
    const p=cap(u,(side===1?.107:.358)+.042*v)
    p[1]+=.012
    return p
  })
  // Low beds of sea glass nestled in the shadow line of the cornice.
  for(const u of (length>8?[.074,.334,.94]:[.117,.83])){
    const [X,Y,Z]=point(u,.01,bed(u),1)
    fan(b,X,Y-.082,Z,.461+.186*cos(u*21+seed),w>d?0:PI/2)
  }
}

// Blue glass cradles the pearls formed by each upwelling. Fluted ribs
// wind around the upper chambers, each one opening toward the sea.
const lowShell=({x,z})=>abs(x)<9&&z>=0&&z<14

function conch(b,block,high){
  const {x,z,w,h}=block
  const sign=x<0?-1:1
  const landing=lowShell(block)
  const level=courtHeight(x,z)
  const reach=min(landing?1.47:h,7.16-level,abs(x)<8?2.46:h)
  const foot=min(w*.253,.55)
  const n=landing?(b.lite?20:38):(b.lite?15:25)
  const size=w*.5,yaw=x*.71+z*.469
  if(!high){
    function base(u,v,r){
      const a=u*tau
      const fluted=.928+.068*cos(a*9+v)
      const square=pow(pow(cos(a),6)+pow(sin(a),6),1/6)
      const l=fluted*r*size/lerp(square,1,v)
      const X=x+cos(a)*l,Z=z+sin(a)*l
      const y=lerp(courtHeight(X,Z)-.29,level+foot,v)
      return [X,y,Z,.279+.298*v,.71,9*u,v]
    }
    b.grid(lip,n,2,(u,v)=>base(u,v,1-.253*v))
    b.grid(stone,n,1,(u,v)=>{
      const p=base(u,1,.747-.746*v)
      p[3]=.43+.327*v
      p[6]=v
      return p
    })
    const m=landing?5:3
    for(let j=0;j<m;j++){
      const a=yaw+tau*j/m,r=size*.801
      const X=x+r*cos(a),Z=z+r*sin(a)
      fan(b,X,courtHeight(X,Z)+.02,Z,size*(.924+.197*cos(a)),PI*.5-a,landing)
    }
    return
  }
  if(abs(x)===14||abs(x)===18.5){
    const crown=abs(x)===18.5
    const cap=(sign<0?5.864:4.116)
    const spring=level+foot-.017
    b.grid(lining,n,b.lite?7:12,(u,v)=>{
      const a=u*tau+.725*v
      const rib=.5+.5*cos(6*a+.837*v)
      const head=pow(v,4)
      const spread=.389+.124*rib+.163*pow(1-v,3)+(1.89+.379*rib)*head
      const X=x+sign*(1.373*head+spread*cos(a))
      const Z=z+spread*sin(a)*(crown?.776:.89)+head*(crown?.58:-.478)
      const y=lerp(spring,cap+.414+.352*rib,v)
      return [X,y,Z,.397+.328*rib,.23,u*6+.217*v,v]
    })
    return
  }
  const f=landing?.612:.832
  function valve(u,v,inner=0){
    const a=tau*u+.742*v+yaw,fold=6*u-.31*v
    const lobe=.5+.5*cos(fold*tau)
    const scale=.517-.247*sin(PI*v)+.226*v
    const r=size*(scale+.124*lobe-.071*inner)
    const incline=.12*sign*sin(PI*v)-.063*sign*v*v
    const rise=.745+.202*sin(a+.7*yaw)+.053*lobe
    const y=level+foot-.116+(reach-foot+.116)*v*lerp(1,rise,v)
    return [x+size*incline+r*cos(a),y,z+r*sin(a),(.31+.204*lobe+.242*v)*f*(1-.47*inner),.49,fold,v]
  }
  // The inner and outer profiles share latitudes, including in the
  // reduced mesh. Long chords across a narrow fold can break the lining.
  const steps=b.lite?5:8,heel=b.lite?2:3
  b.grid(shell,n,steps,(u,v)=>valve(u,v))
  b.grid(brass,n,1,(u,v)=>valve(u,1,v))
  b.grid(stone,n,steps-heel,(u,v)=>valve(u,lerp(heel/steps,1,v),1))
  b.grid(lip,n,1,(u,v)=>{
    const p=valve(u,heel/steps,1)
    p[0]=lerp(p[0],x,v*.999)
    p[2]=lerp(p[2],z,v*.999)
    return p
  })
  const r=size*(landing?.241:.216)
  const heart=level+foot-.116+.612*(reach-foot+.116)
  b.grid(pearl,landing?(b.lite?14:24):(b.lite?9:14),landing?(b.lite?8:13):(b.lite?5:8),(u,v)=>{
    const a=tau*u,t=.01+(PI-.02)*v
    return [x+r*cos(a)*sin(t),heart+r*cos(t),z+r*sin(a)*sin(t),.69,.27,u,v]
  })
  fan(b,x,heart-r*1.71,z,.513*size,yaw,landing)
}

// A pair of hollow lips spill over the outer courts. Their trusses use
// the same two footprints that already hold the tall trumpet shells.
function vault(b,side){
  const {grid,lite}=b
  const level=side<0?5.864:4.116
  const columns=lite?34:65
  const rows=lite?7:11
  function contour(u,v){
    const span=sin(u*PI)
    const root=lerp(17.72,12.96,u)
    const curl=pow(abs(2*u-1),9)
    const edge=root-.736+.317*sin(u*15.12)+9.874*curl
    const ray=10*u-.63*v+.217*sin(5.8*u+side*.791)+v*v*.413
    const rib=.5+.5*cos(tau*ray)
    const x=lerp(edge,27.73+1.321*span,v)
    const y=level+.673*span-.39*curl+.56*sin(PI*v)+.23*rib-.82*v*v*v+.091*sin(14*u)
    const z=-6.73+19.877*u+v*(.96-2.18*u)+span*(1.3*sin(v*PI)+side*.431)
    const flame=.337+.739*pow(rib,3)
    return [side*x,y,z,flame,.38,ray,v]
  }
  grid(lining,columns,rows,contour)
  // Return the rim to the outside, so from the reverse the lip has
  // thickness and from below a continuous metallic reveal.
  function roll(u,v){
    const p=contour(u,0)
    p[0]-=side*.298*sin(PI*v)
    p[1]+=.267*v
    p[3]=.449+.311*pow(v,3)
    return p
  }
  grid(stone,columns,lite?3:5,roll)
  grid(brass,columns,1,(u,v)=>{
    const p=roll(u,.32+.221*v)
    p[0]-=side*.02
    return p
  })
  grid(shell,columns,lite?3:5,(u,v)=>{
    const p=contour(u,v)
    p[1]+=.267
    p[3]*=.711
    return p
  })
  for(const boundary of [0,1])grid(stone,2,rows,(u,v)=>{
    const p=contour(boundary,v)
    p[1]+=.267*u
    return p
  })
  // Cascades curve away from the game space, visible through the bays.
  for(const [u,w] of [[.26,1.13],[.71,2.17],[.922,.61]]){
    const [x,y,z]=contour(u,1)
    waterfall(b,x,y+.197,z,w,side*PI*.5)
  }
  for(const u of [.12,.514,.875]){
    const [x,y,z]=contour(u,1)
    grid(lining,lite?10:16,lite?5:7,(u,v)=>{
      const a=u*tau+.72*v
      const r=.264+.62*pow(1-v,4)+1.27*pow(v,4)
      return [x+r*cos(a)-side*v*.812,y-(y+2.)*(1-v)+.294*v,z+r*sin(a),
        .37+.072*sin(6*a),.68,u*6,v]
    })
  }
  b.flush(side<0?'The ebbing gallery':'The rising gallery',2)
}

// The oldest chamber opens into a living eye. Its tear-shaped lures
// unfurl from the lip as the tide poisons the falls.
function sleeper(b,X,Y,Z,yaw){
  const C=cos(yaw),S=sin(yaw)
  function world(x,y,z){return [X+x*C+z*S,Y+y,Z-x*S+z*C]}
  b.grid(eye,b.lite?26:42,b.lite?6:10,(u,v)=>{
    const a=tau*u,r=.001+v
    const x=2.714*r*cos(a),y=2.176*r*sin(a)
    return [...world(x,y,2.171+1.35*sqrt(max(0,1-v*v))),1,0,x/2.714,y/2.176]
  })
  // Iris blades interlock like the separate chambers of the larger coil.
  for(let k=0;k<10;k++){
    b.grid(shutter,b.lite?4:7,b.lite?6:11,(u,v)=>{
      const t=k+1.089*u
      const a=t*tau/10+1.428*v
      const h=sin(u*PI),ridge=sin(v*PI)
      const r=(4.892+.86*sin(a-.76))*v+.05+.246*ridge*h
      const z=3.521+.921*ridge+.46*h*ridge-1.71*pow(v,4)
      return [...world(r*cos(a),r*sin(a),z),.57+.31*h,.1,t+.5,v]
    })
  }
  for(let j=0;j<7;j++){
    const a=j*tau/7
    const origin=3.91+.879*j
    const rise=3.21+1.31*sin(a)+.295*j
    const arc=10.68+3.37*cos(a)
    const depth=2.57+1.68*sin(a+2.5)
    const reach=.143+.247*pow(max(0,sin(a*1.822)),2)
    function thread(u){
      return world(origin+arc*sin(PI*.5*u),2.19+1.13*j+rise*sin(PI*.998*u)-.809*u,
        depth+u*2.841)
    }
    b.grid(feeler,b.lite?15:24,b.lite?4:5,(u,v)=>{
      const r=.052+.278*pow(1-u,3)
      const [x,y,z]=thread(u)
      return [x+r*cos(v*tau),y+.42*r*cos(v*tau),z+r*sin(v*tau),.32+u,.17*j,u,v]
    })
    const [x,y,z]=thread(1)
    b.grid(droplet,b.lite?7:11,b.lite?5:7,(u,v)=>{
      const r=reach*(.016+pow(sin(PI*v),.61))*(.51+.99*v)
      return [x+r*cos(u*tau),y+.027-4.18*v*reach,z+r*sin(u*tau),.74+v,.17*j,1,v]
    })
  }
  b.flush('The sleeper')
}

export function nacreShores(scene,layout,lite,texture,clock){
  const b=workshop(scene,lite,texture,clock)
  const layers=[],start=scene.children.length
  banks(b)
  vault(b,-1)
  vault(b,1)
  const coast=scene.children.slice(start)
  const wake=nacreCliffs(b,scene,texture,clock)
  b.flush('Cliff edge')
  // A breakwater sinks when the rooms on both sides open. Segments
  // sharing a release condition also share the same draw calls.
  const batches=new Map()
  for(const block of layout.blocks){
    const key=block.sink*64+(block.seals||0)
    if(!batches.has(key))batches.set(key,[])
    batches.get(key).push(block)
  }
  for(const list of batches.values()){
    const begin=scene.children.length
    for(const block of list){
      if(block.barrier){
        wall(b,block,false)
        wall(b,block,true)
      }else{
        conch(b,block,false)
        if(lowShell(block))conch(b,block,true)
      }
    }
    b.flush('Tideline')
    for(const block of list)if(!block.barrier&&!lowShell(block))conch(b,block,true)
    b.flush('Nacre crests',true)
    layers.push({block:list[0],items:scene.children.slice(begin)})
  }
  return d=>{
    const zone=d?.[3412]|0,mask=d?.[24]|0
    for(const m of coast)m.visible=!zone
    wake?.(zone)
    for(const {block,items} of layers){
      const visible=stands(block,zone,mask)
      for(const m of items)m.visible=visible
    }
    const fraction=d?.[1850]===7||d?.[1850]===9?smoothstep(d[1857],0,1):1
    const rank=max(0,(d?.[1997]||0)-1+fraction)
    b.night.value=.25*min(4,rank)*(1-smoothstep(rank,4,5))
    b.blight.value=corruption(d)
  }
}
