// Daybreak is painted in the sky shader, so both eyes see the same sun
// at any distance. The eclipse, its two pieces and the light it hid all
// use the tangent plane of the original meridian.
export const daybreak = `
  const vec3 sunrise=vec3(1.,.315,.103);
  const vec3 honey=vec3(1.,.54,.261);
  const vec3 rose=vec3(.979,.341,.249);
  const vec3 blue=vec3(.243,.311,.661);
  vec2 meridian(vec3 d){
    return vec2(d.x,d.y*.979667+d.z*.200629)/max(.13,dot(d,north));
  }

  // The two nearest seeds determine the boundary of each obsidian
  // plate. Bend both edges together before lighting the broken seams.
  vec3 plates(vec2 p){
    vec2 id=floor(p),uv=fract(p);
    float first=5.,second=5.,slab=0.;
    for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){
      vec2 cell=vec2(x,y);
      vec3 h=fract((id+cell).xyx*vec3(.1737,.2177,.2183));
      h+=dot(h,h.yzx+31.311);
      vec2 seed=fract((h.xx+h.yz)*h.zy);
      vec2 r=cell+.091+.818*seed-uv;
      float dist=dot(r,r);
      if(dist<first){second=first;first=dist;slab=seed.x;}
      else second=min(second,dist);
    }
    return vec3(sqrt(second)-sqrt(first),slab,sqrt(first));
  }

  // A deep fissure with splintered edges. Evaluating the same fault
  // on the original two-dimensional surface preserves the silhouette
  // of every tooth as the two halves turn away from one another.
  float fault(vec2 p){
    vec3 bend=texture2D(flow,vec2(.352,.416)+p*.341).rgb;
    float edge=drift(p*1.16+.041*bend.g);
    float tooth=drift(p*4.71+.061*edge);
    return .234*p.y+.078*sin(p.y*6.77)+.03*sin(p.y*11.723+.51)
      +.207*(bend.r-.523)+.129*(edge-.436)+.072*(tooth-.491);
  }

  // The halves part along the same fault, then rise and cant outward.
  // Inside the split the exposed metal is hotter than the original rim.
  vec3 splitMoon(vec3 sky,vec2 q,float pixel){
    float p=morning;
    float open=smoothstep(.298,.718,p);
    float sweep=smoothstep(.401,.931,p);
    float radius=.059+.096*smoothstep(.0,.226,p)+.067*smoothstep(.183,.52,p);
    vec2 offset=vec2(.277*open+.208*sweep,.063*open+.307*sweep);
    // Reject empty sky before sampling the fault and rock strata.
    vec2 bound=vec2(abs(q.x),q.y)-offset;
    if(dot(bound,bound)>2.93*radius*radius)return sky;
    float angle=.037*open+.696*sweep;
    vec2 uv=vec2((q.x-offset.x)/radius,(q.y-offset.y)/radius);
    float arc=cos(angle),turn=sin(angle);
    vec2 right=mat2(arc,turn,-turn,arc)*uv;
    float seam=fault(right),slot=right.x-seam;
    if(slot<.0){
      uv.x=(q.x+offset.x)/radius;
      uv=mat2(arc,-turn,turn,arc)*uv;
      float left=fault(uv)-uv.x;
      if(left>slot)slot=left;
      else uv=right;
    }else uv=right;
    float r=length(uv);
    float glow=max(.0,r-1.);
    if(slot<-.46||r>1.71)return sky;
    float aa=clamp(pixel/radius,.001,.042);
    float wave=smoothstep(.004,.172,p)*2.44-1.22;
    float released=smoothstep(-.18,.09,wave-uv.y);
    float line=slot-released*(.004+.008*smoothstep(.15,.265,p));
    float cut=max(r-1.,-line);
    float ball=sqrt(max(.0,1.-r*r));
    // The surface is mapped through the curvature of the shell, so
    // both the strata and their highlights turn with each fragment.
    vec2 stone=uv*.47+ball*vec2(.09,-.061);
    vec3 dust=texture2D(flow,stone*.931+.183).rgb;
    vec2 chip=texture2D(flow,stone*3.5+.183*dust.r).rg;
    vec2 grain=texture2D(flow,stone*15.191+.079*chip.x).rg;
    vec3 cell=plates(uv*3.14+.241*dust.rg+.177*chip+.093*grain);
    float crack=cell.x;
    float seamLight=1.-smoothstep(.002,.017+.63*aa,crack);
    float damage=.462*dust.r+.233*chip.g+.193*grain.r+.112*cell.y;
    float front=peak(crack-.034,47.)*cell.y;
    vec3 cool=mix(vec3(.035,.021,.021),vec3(.031,.029,.057),open);
    vec3 surface=cool*(.427+.617*damage+.93*damage*damage+.24*front);
    surface*=1.-.667*seamLight;
    surface+=vec3(.039,.024,.016)*pow(1.-ball,2.);
    surface+=blue*.032*open*(.24+.713*cell.y)*ball;
    // A little depth on the exposed inner edge. The seam itself goes
    // dark as the rock cools, leaving a few hot pockets in the rind.
    float rind=max(.0,.066*open*(.74+.59*ball)-abs(line-.042));
    float split=peak(rind-.061,67.);
    float lava=peak(grain.y-.672,9.)*(.497+.492*chip.x);
    surface=mix(surface,vec3(.171,.047,.009)*(.26+2.75*lava),split*open);
    float broken=peak(slot,3.473)*released;
    float fire=broken*peak(crack,64.)*smoothstep(.497,.738,damage+.183*cell.y);
    surface+=sunrise*(.087*front+(.738+.233*open)*fire+.14*broken*seamLight);
    float slide=.593*chip.r+.493*grain.g;
    float run=(.467+damage)*(.226+.897*slide);
    float heat=released*peak(line,28.)*run;
    float vein=released*peak(line,8.3)*(.179+.277*run);
    float rim=peak(r-1.,52.);
    surface+=sunrise*(heat+vein*.587+.218*rim);
    surface+=honey*peak(line,173.)*released*1.42;
    // The corona thins as the shell turns away from the light.
    float a=atan(uv.y,uv.x+.0000001)*.15915494;
    float flare=drift(vec2(a*18.+.291*grain.r,glow*2.17-p*.74));
    float plasma=.37+.63*flare+.447*grain.r;
    float outside=max(.0,-line);
    vec3 behind=sky;
    behind+=sunrise*peak(glow+outside,16./plasma)*plasma*(1.16-.93*open);
    behind+=honey*peak(glow+outside,64.)*(1.46-1.33*open);
    float inside=1.-smoothstep(-aa*.71,aa*.56,cut);
    vec3 result=mix(behind,surface,inside);
    float deep=peak(line,23.)*released*peak(glow,24.);
    result+=(sunrise*run*.58+honey*.367)*deep;
    result+=honey*(.31+2.97*run)*released*peak(glow,49.)*peak(line,106.);
    float pocket=.721*peak(damage-.449,19.)+.537*chip.y;
    float chipLight=(.119+2.99*lava)*pocket*peak(line-.038,69.)*peak(glow,49.);
    result+=sunrise*chipLight*released;
    return result;
  }

  // Ice, shell and ash in the upper wind. Keep the broad forms tied
  // to the sky. Only the finer scale billows drift during play.
  vec3 stormFront(vec2 uv,float tick){
    vec3 peak=texture2D(flow,uv).rgb;
    vec2 q=uv+.074*(peak.gr-.52);
    vec2 bulb=texture2D(flow,q+.021).rg;
    vec2 scud=texture2D(flow,3.*q+vec2(.067*bulb.r,tick)).rg;
    #ifdef LIGHT_SKY
      vec2 film=scud;
    #else
      vec2 film=texture2D(flow,11.*q+.057*scud.r+tick*1.67).rg;
    #endif
    float mass=.393*peak.b+.314*peak.r+.293*bulb.r;
    float lace=.301*(bulb.g-.57)+.161*(scud.g-.57)+.126*(scud.r-.48)
      +.084*(film.g-.57)+.041*(film.r-.5);
    return vec3(mass+lace,lace,scud.g);
  }

  vec3 firstLight(vec3 d,vec2 q,float h,float a,float range,float pixel){
    float p=morning;
    float bright=smoothstep(.233,.654,p);
    float calm=smoothstep(.42,.879,p);
    float wide=abs(a),glow=exp(-8.91*range);
    float tick=.009*p-.012*sin(time*.019);
    float curve=.132*(1.-cos(a*2.))+.024*sin(a*6.3)*exp(-3.*wide);
    float height=h-.202;
    float side=height-curve*calm;
    vec2 uv=vec2(a*.63661977,h*1.161+side*side*.214)+vec2(.436,.665);
    vec3 cloud=stormFront(uv, tick);
    // Break the high storm around the captive sun. At dawn it opens
    // into a pale bowl with a vaulted, pearl pink ceiling.
    float storm=.568*cloud.x+.257*cloud.y+.174*cloud.z-.432;
    float open=.2+smoothstep(.12,.38,p)*.08;
    // A second curtain rips open behind the disk. This aligns the
    // brightest filaments with the opening between the two halves.
    float gap=smoothstep(.221,.362,p)*(1.-smoothstep(.538,.688,p));
    float cover=storm+.51*(range-open);
    float swath=peak(side-.011,9.3);
    float ridge=.15+.121*cloud.y+.41*storm-.282*swath+.211*side;
    float curtain=mix(cover,ridge,calm);
    float lift=1.-smoothstep(-.191,.061,curtain);
    float silver=peak(curtain+.013,31.);
    float sparks=peak(curtain-.027,123.);
    float northLight=exp(-1.3*wide);
    float hot=exp(-11.1*max(.0,range-.132));
    float around=peak(range-.191,14.3);
    vec3 dark=mix(vec3(.019,.014,.019),vec3(.048,.036,.061),bright);
    dark*=.42+.832*cloud.x+.33*cloud.z;
    vec3 veil=dark+vec3(.072,.062,.079)*lift;
    veil+=rose*.091*glow*(.46+lift);
    vec3 light=mix(sunrise,rose,.437*calm+.231*(1.-hot));
    veil+=light*hot*(.091+.062*bright+.517*silver+.337*sparks);
    veil+=honey*around*silver*(.117+.193*cloud.z);
    vec3 vault=vec3(.129,.077,.121)*(.62+lift)+blue*.078;
    vault+=rose*.221*swath+.087*sunrise*glow;
    vec3 lit=mix(veil,vault,calm*lift*.63);
    lit+=vec3(.073,.073,.104)*bright*(.13+cloud.z*.628)*northLight;
    lit+=light*bright*(.107+.271*lift)*glow;
    lit+=honey*(.117+.171*bright)*exp(-10.*range);
    // White-hot photosphere with a soft apricot limb. Some of the
    // corona shows through the fracture before the plates fly free.
    float r=length(q),extent=.091;
    float fire=.487;
    if(range<.117){
      float pore=drift(q*2.82+vec2(tick,.38));
      vec2 eddy=texture2D(flow,q*12.91+.116*pore+tick).rg;
      fire=.371*pore+.384*eddy.x+.245*eddy.y;
    }
    float focus=peak(r,11.37);
    float crack=smoothstep(.101,.283,p);
    float reveal=smoothstep(.48,.774,p);
    vec3 white=mix(vec3(1.67,.714,.259),vec3(4.11,2.283,1.37),fire);
    white+=blue*peak(fire-.616,26.)*.879;
    white+=honey*2.65*peak(r-extent,182.);
    float disk=1.-smoothstep(extent-pixel,extent+pixel,r);
    lit+=honey*focus*(.138+.417*bright);
    lit+=honey*peak(r-extent,24.)*.29*reveal;
    lit=mix(lit,white,disk*reveal);
    lit+=sunrise*crack*peak(r,26.)*1.14;
    lit+=sunrise*peak(r-.091,31.)*.47*reveal;
    lit+=blue*.311*calm*peak(side+.021,37.)*peak(wide-.436,6.7)*cloud.z;
    // The shaft cuts a window through the higher storm. Light on
    // each layer points back toward the star behind it.
    if(range<.77){
      vec2 driftUV=vec2(q.x*.977,q.y*1.34)+vec2(.187,.039)+vec2(.011,-.067)*p;
      vec3 wisps=stormFront(driftUV+.041*cloud.gr,tick);
      float wall=.711*wisps.x+.17*wisps.z+.271*wisps.y-.413;
      float arch=wall+.237*max(.0,.14-abs(q.y))-.201*peak(q.x-.073*q.y,21.);
      float flameRim=peak(arch+.027,39.);
      float glare=peak(arch+.043,191.);
      float mask=1.-smoothstep(.421,.753,range);
      float tint=smoothstep(-.127,.119,arch);
      float hot=peak(range-.023,8.71);
      float edge=peak(range-.157,14.);
      float swish=peak(q.x-.191*q.y,4.61);
      vec3 dusty=mix(vec3(.027,.026,.037),vec3(.137,.107,.151),bright);
      dusty*=.526+.82*wisps.z+.289*cloud.x;
      lit=mix(lit,dusty,tint*mask*(.523-.197*calm)*(1.-disk*reveal));
      vec3 godray=vec3(1.,.492,.264)*(.367+flameRim*1.832+.943*glare);
      lit+=godray*hot*gap*(.518+.947*swish)*mask;
      lit+=godray*edge*(.153+.337*gap)*mask;
      lit+=sunrise*gap*peak(q.x-.167*q.y,38.)*peak(q.y,7.)*.652;
      lit+=honey*gap*peak(q.x,63.)*peak(q.y-.034,67.)*2.61;
      lit+=rose*mask*peak(q.x+.14*q.y,23.)*hot*gap*.428;
    }
    // The first frame blends from the live, unmoved eclipse. All
    // subsequent motion is a pure function of the shared beat.
    if(range<1.211)lit=splitMoon(lit,q,pixel);
    lit*=vec3(.901,.783,.967)*(.56+.37*bright);
    lit+=honey*peak(q.x,84.)*peak(q.y,2.39)*peak(p-.369,17.)*.218;
    lit=mix(lit,vec3(.024,.023,.043),smoothstep(.72,1.47,h));
    if(h>.59)return lit;

    // The lower bank has a different scale and path. It covers the
    // bottom of both the eclipse and the rising sun. Apricot light
    // catches the upper edges and falls away toward the foreground.
    float horizon=height-.108*(1.-cos(a*2.));
    vec2 path=vec2(.63661977*a,2.291*horizon)+vec2(.46,-.198+tick*.113);
    vec3 bank=stormFront(path,tick+.097);
    float chop=.126*(bank.x-.452)+.287*bank.y+.067*cloud.y;
    float folds=drift(path*vec2(7.,4.)+.102*bank.x)-.5;
    chop+=.029*folds;
    float level=horizon+.069-.092*calm;
    float edge=level-.616*chop;
    float low=1.-smoothstep(-.079,.022,edge);
    float rim=peak(edge+.014,97.);
    float amber=exp(-6.161*wide);
    float lace=peak(edge+.073,105.);
    float lower=peak(edge+.113,36.);
    vec3 deck=mix(vec3(.047,.032,.038),vec3(.119,.067,.091),bright);
    deck*=.61+.86*bank.x+.87*bank.y;
    deck+=rose*(.048+.096*bank.z)*bright*(.32+amber);
    deck+=honey*(.014+.791*rim+.392*lace)*northLight*(.219+1.16*bank.z);
    deck+=sunrise*amber*(.163+.637*bright)*(.277+rim+.66*lower);
    // Small tongues of gold in the lower cumulonimbus. Keep the
    // foreground layer the darkest, with a clean pocket around the sun.
    float tier=.026+.041*folds+.812*edge+.059*bank.y;
    float selvage=peak(tier,167.)+.311*peak(tier-.011,281.);
    float strands=peak(folds+.092,31.)*peak(edge+.048,37.);
    float shade=smoothstep(.29,.564,bank.x+.279*bank.y);
    deck*=.716+.361*shade+.129*folds;
    deck+=honey*(.407*selvage+.193*strands)*(.36+shade)*northLight*(.37+bright);
    float semi=.619+.372*smoothstep(-.07,.076,-edge);
    lit=mix(lit,deck*vec3(.893,.838,.936),low*semi);
    lit+=honey*(.319*selvage+.169*strands)*northLight*(.37+bright);
    vec3 air=mix(vec3(.083,.056,.057),vec3(.167,.113,.157),bright);
    air=air*(.54+.52*bank.x+.319*bank.z)+honey*amber*(.043+.237*calm);
    float haze=1.-smoothstep(-.071,.091,h+.151*bank.y);
    lit=mix(lit,air,haze*.892);
    return lit;
  }

  // A catenary carries seven points across the meridian. Only the
  // closest point and the link beneath this pixel need to be sampled.
  float starAltitude(float i){
    return .419-.032*i-.00227*i*i;
  }
  vec3 diadem(vec2 sky,float pixel){
    float x=abs(sky.x)/.128,y=sky.y;
    float nearest=floor(x+.5);
    float left=floor(x);
    float local=x-nearest,u=x-left;
    float from=starAltitude(left),to=starAltitude(left+1.);
    float hanging=mix(from,to,u)-.089*u*(1.-u);
    float arc=abs(y-hanging);
    float aa=max(.00039,pixel);
    float vertical=abs(local)*.128;
    float rise=smoothstep(.0,.044,morning-.651-.054*nearest);
    float cord=peak(arc,239.)*.21;
    cord+=.73*(1.-smoothstep(.00016,aa+.00019,arc));
    cord*=1.-smoothstep(2.987,3.001,x);
    float ember=1.-smoothstep(.0,.063,abs(morning-.696-.054*x));
    float draw=1.-smoothstep(-.023,.03,.646+.054*x-morning);
    vec3 col=honey*cord*draw*(.223+.379*ember);
    // The center star feeds a thread directly into the rising sun.
    vec2 dist=vec2(vertical,y-starAltitude(nearest));
    float core=length(dist);
    float thread=1.-smoothstep(.00011,aa+.00017,vertical);
    float carrier=nearest<.5?.57:.224;
    float falloff=peak(dist.y,11.)*(1.-smoothstep(3.11,3.38,x));
    col+=honey*thread*carrier*falloff*rise;
    float shine=peak(vertical,1021.)*peak(dist.y,129.)+
        peak(dist.y,1391.)*peak(vertical,151.);
    float pulse=.879+.121*sin(time*2.71+nearest*3.13);
    float size=1.+.344*ember-.081*nearest;
    vec3 jewel=mix(sunrise,vec3(.423,.636,1.),smoothstep(2.,3.,nearest));
    float power=.714*peak(core,114./size)+.176*peak(core,41./size);
    float facet=1.-smoothstep(.0017*size,.0037*size+aa,core);
    float diffraction=min(abs(dist.x),abs(dist.y));
    float spike=peak(diffraction,841.)*peak(core,97./size);
    vec3 spark=jewel*(power*pulse+.531*spike+shine*.537);
    spark+=mix(honey,vec3(.676,.793,1.),step(2.5,nearest))*(5.32*facet+1.66*spike+.917*shine);
    return col+spark*rise*(1.+1.14*ember)*(1.-smoothstep(3.14,3.45,x));
  }
  vec3 sunriseSky(vec3 d,float range,float a){
    vec2 q=meridian(d);
    float h=asin(clamp(d.y,-1.,1.));
    float pixel=clamp(fwidth(d.y),.000247,.0037);
    vec3 lit=firstLight(d,q,h,a,range,pixel);
    if(morning>.634&&abs(a)<.465&&h>.131&&h<.891)lit+=diadem(vec2(a,h),pixel);
    return lit;
  }
`
