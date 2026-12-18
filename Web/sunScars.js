// The eclipsed sun solders the guardians back together. Split the surface
// in its rest pose so the repair follows each bone, including folded fins.
// Use the same noise as the existing patina and keep the first trip intact.
export const sunScars=`
  uniform float revolutions;
  vec3 sunScars(vec2 plate,float grit,float clockTime,float charge){
    if(revolutions<.5)return vec3(0.);
    vec2 uv=plate+vec2(.048,-.064)*(grit-.5);
    uv+=.042*sin(uv.yx*15.+uv*3.7)+.013*sin(uv*41.-uv.yx*9.);
    vec2 base=floor(uv);
    vec2 f=fract(uv);
    vec2 nearest=vec2(6.);
    for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
      vec2 delta=vec2(float(i),float(j));
      vec2 key=base+delta;
      vec3 h=fract(key.xyx*vec3(.2187,.3271,.1591));
      h+=dot(h,h.yzx+31.61);
      vec2 center=.18+.64*fract((h.xx+h.yz)*h.zy);
      vec2 r=delta+center-f;
      float d=dot(r,r);
      nearest=vec2(min(nearest.x,d),min(nearest.y,max(nearest.x,d)));
    }
    float joint=nearest.y-nearest.x;
    float width=.022+.015*grit+.003*min(4.,revolutions-1.);
    float aa=clamp(fwidth(joint)*.54,.002,.16);
    float seam=(1.-smoothstep(max(0.,width-aa),width+aa,joint))*min(1.,width*1.8/aa);
    float bevel=exp(-21.*joint);
    float glint=sin(4.4*uv.y+1.7*uv.x-clockTime*2.8);
    float flash=pow(max(0.,glint),10.);
    vec3 fill=vec3(1.53,.603,.106)*(.72+.38*grit);
    fill+=vec3(1.83,1.36,.714)*(flash+.32*charge);
    return seam*fill+bevel*vec3(.38,.089,.007)*(.62+charge);
  }
`
