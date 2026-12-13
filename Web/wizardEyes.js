// Distances are measured in the portrait atlas. Filter narrow strokes as
// bands of coverage so the lashes and tear film recede with the camera.
export const eyeShader = `
float eyeStroke(float d, float halfWidth, float blur){
  return smoothstep(-blur,blur,d+halfWidth)-smoothstep(-blur,blur,d-halfWidth);
}

vec3 wizardEye(vec3 skin, vec2 eye, float side, float blink, vec2 gaze,
               vec3 iris, float age, float pixel, float portrait, out float wet){
  float aa=clamp(.67*pixel,.055,1.6);
  float x=side*eye.x, u=clamp(x/5.4,-1.,1.);
  float span=max(0.,1.-u*u);
  // Match the curved corneal mesh. Peak of upper lid sits slightly nasal,
  // lowest point of lower lid slightly temporal. The inside corner dips.
  float ivara=portrait==2.?1.:0., sable=portrait==3.?1.:0.;
  float arc=.46*sqrt(span)+.54*span;
  float tilt=(.30*age-.32-.22*sable-.11*ivara)*u+.22*smoothstep(.54,1.,-u);
  float high=tilt-arc*(1.50-.27*age-.07*sable-.33*u-.17*ivara*u);
  float low=tilt+arc*(1.49-.16*age-.12*ivara+.18*u);
  low-=.46*blink*arc;
  float top=mix(high,low,blink);
  float above=top-eye.y, below=eye.y-low;
  float lidWidth=1.-smoothstep(4.1,6.05,abs(x));
  float outer=smoothstep(-3.8,4.7,x);
  float fold=eye.y-high-blink*.62*arc+1.54-.51*age+.32*u+.27*sable;
  vec3 flesh=skin;
  // Socket, soft crease, little convex roll of the mobile lid and the
  // subtler second crease that follows the cheek below the eye.
  flesh*=1.-lidWidth*vec3(.35,.49,.41)*eyeStroke(fold,.91,1.25+aa);
  flesh*=1.-lidWidth*(.54+.13*age)*eyeStroke(fold,.18,.24+aa);
  flesh*=1.+lidWidth*.30*eyeStroke(fold-.64,.31,.46+aa);
  flesh*=1.-lidWidth*(.41+.19*age)*eyeStroke(below-1.26-.31*outer,.23,.46+aa);
  flesh*=1.-lidWidth*vec3(.38,.51,.46)*eyeStroke(below-.6,.47,.81+aa);
  flesh*=1.-(.49+.22*sable)*eyeStroke(above,.67,.98+aa)*(1.-smoothstep(4.6,7.,abs(x-.26)));
  float rim=lidWidth*eyeStroke(below-.15,.17,.12+aa);
  flesh=mix(flesh,skin*vec3(.98,.58,.57)+vec3(.047,.018,.017),.75*rim);
  flesh*=1.-lidWidth*(.34+.48*outer)*(1.-.38*age)*eyeStroke(below-.39,.17,.17+aa);

  float opening=smoothstep(-aa,aa,-above)-smoothstep(-aa,aa,below);
  wet=max(0.,opening);
  if(wet>0.){
    // Cool ivory sclera, warmer in the corners, with a small tear duct.
    vec3 white=mix(vec3(.38,.335,.301),vec3(.105,.059,.044),smoothstep(.36,1.05,abs(u)));
    white*=1.-.12*ivara+.11*age;
    float duct=smoothstep(3.62-aa,4.03+aa,-x+.27*eye.y);
    white=mix(white,vec3(.235,.062,.043),duct);
    vec2 p=eye-gaze+vec2(.24*side,.23);
    float r=length(p);
    float rimIris=1.-smoothstep(2.21-aa,2.45+aa,r);
    vec3 color=white;
    if(rimIris>0.){
      // Radial stromal fibres radiate from an irregular amber collarette.
      // Fade each octave before the spokes get narrower than a pixel.
      float a=atan(p.y,p.x+.00001)+.37*side;
      float scallop=sin(11.*a+.88*sin(7.*a));
      float detail=1.-smoothstep(.12,.52,pixel);
      float spokes=sin(24.*a+2.*scallop+.75*r)*detail;
      float fine=sin(61.*a+2.5*spokes-r*3.)*(1.-smoothstep(.045,.17,pixel));
      float corona=1.51+.12*scallop*detail+.08*spokes;
      float ring=eyeStroke(r-corona,.135,.16+aa);
      vec3 stroma=mix(iris,vec3(.38,.22,.064),.38*ring);
      stroma*=max(.09,.57+.29*p.y+.19*spokes+.15*fine+.26*ring);
      stroma*=.47+.29*age+.19*ivara;
      stroma=mix(stroma,.034*iris+vec3(.005,.005,.007),smoothstep(1.73-aa,2.17+aa,r));
      #ifdef ASTER
        stroma+=iris*(.39+.29*ring)*(1.-smoothstep(1.86,2.26,r));
      #endif
      float pupil=1.-smoothstep(1.17-aa,1.38+aa,r+.10*age);
      color=mix(white,mix(stroma,vec3(.002,.002,.004),pupil),rimIris);
    }
    // Occlusion under the lash line and moist reflections on the cornea.
    color*=.10+.90*smoothstep(0.,2.46-.41*age-.18*ivara,-above);
    color*=.50+.50*smoothstep(0.,.87,-below);
    color+=vec3(.091,.052,.049)*duct*eyeStroke(below+.33,.11,.13+aa);
    vec2 h=p+vec2(.69,.60);
    float glint=1.-smoothstep(.24-aa,.36+aa,length(h*vec2(.90,1.13)));
    float sky=1.-smoothstep(.0,1.26+aa,length(h*vec2(.72,1.38)));
    color+=vec3(.81,.92,1.)*(1.15*glint*min(1.,.35/aa)+.047*sky);
    color+=vec3(.08,.09,.10)*eyeStroke(below+.12,.05,.09+aa)*lidWidth;
    flesh=mix(flesh,color,wet);
  }

  // A tapered fringe extending beyond the outer corner. Let the lashes
  // travel with the upper lid while the pupil remains fixed during blinks.
  float fringe=smoothstep(-5.45,-3.27,x)*(1.-smoothstep(5.12,6.88+.46*sable,x));
  float line=above-.20-.42*max(x-5.28,0.);
  float width=(.214+(.27+.14*sable)*outer)*(1.-.33*age);
  float liner=eyeStroke(line,width,aa+.07);
  float lashHeight=max(0.,line-width);
  float roots=x-(.32+outer+.28*lashHeight)*lashHeight;
  float lashes=sin(10.*roots+sin(3.*roots+side));
  float tips=(1.-smoothstep(.11,.62+.74*outer+.22*sin(8.*roots),lashHeight))
             *smoothstep(0.,.19,line);
  float hairs=smoothstep(.12,.84,lashes)*(1.-smoothstep(.19,.52,pixel));
  float ink=fringe*max(liner,tips*(.27+.73*hairs))*(1.-.24*age);
  wet*=1.-ink;
  flesh=mix(flesh,vec3(.006,.003,.006)+age*vec3(.018,.011,.01),ink);
  float fade=smoothstep(5.6,7.94,abs(x));
  fade=max(fade,smoothstep(4.55,5.98,abs(eye.y)));
  return mix(flesh,skin,fade);
}
`
