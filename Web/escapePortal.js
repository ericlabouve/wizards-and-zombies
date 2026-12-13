import * as T from 'three'
import farShore from './Art/Selection/level0.webp'

// The opening uses a narrow section of the Abbey vista. Upload just the
// visible part, including guard pixels for the ripples at the doorway.
function portalVista(hasPlate){
  if(typeof document==='undefined')return null
  const texture=new T.Texture()
  texture.colorSpace=T.SRGBColorSpace
  let disposed=false
  texture.addEventListener('dispose',()=>{disposed=true})
  new T.ImageLoader().load(farShore,source=>{
    if(disposed)return
    const view=document.createElement('canvas');view.width=512;view.height=640
    const ctx=view.getContext('2d')
    if(!ctx)return
    ctx.drawImage(source,source.width*.416,0,source.width*.388,source.height*.79,0,0,view.width,view.height)
    texture.image=view;texture.needsUpdate=true;hasPlate.value=1
  })
  return texture
}

export function makeEscapePortal(scene){
  const hasPlate={value:0},vista=portalVista(hasPlate)
  const uniforms={clock:{value:0},aperture:{value:0},vista:{value:vista},hasPlate}
  // The upright aperture and its reflected light on the floor share a draw.
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute([
    -1.875,-2.85,0,1.875,-2.85,0,1.875,2.85,0,-1.875,2.85,0,
    -1.9,-2.50,-2.65,1.9,-2.50,-2.65,1.9,-2.50,2.65,-1.9,-2.50,2.65],3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,1,0,0,1,0,1,1,0,1],2))
  geometry.setAttribute('floorLight',new T.Uint8BufferAttribute([0,0,0,0,1,1,1,1],1))
  geometry.setIndex([0,1,2,0,2,3,4,5,6,4,6,7])
  const material=new T.ShaderMaterial({uniforms,side:T.DoubleSide,forceSinglePass:true,transparent:true,depthWrite:true,
    vertexShader:`attribute float floorLight;uniform float aperture;varying vec2 uv0;varying float spill;
    void main(){uv0=uv;spill=floorLight;
      vec3 p=position;p.x*=mix(aperture,.30+.70*aperture,spill);
      if(spill<.5)p.y*=.2+.8*sqrt(aperture);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
    fragmentShader:`varying vec2 uv0;varying float spill;uniform float clock,aperture,hasPlate;uniform sampler2D vista;
    void main(){
      vec2 p=uv0*2.-1.;vec3 color;float alpha;
      if(spill>.5){
        float lengthwise=abs(p.y);
        float pool=max(0.,1.-p.x*p.x*(1.12+.8*lengthwise)-lengthwise*.96);
        float grain=sin(42.*p.y+3.*sin(p.x*7.+p.y*6.)+clock*1.4);
        float thread=smoothstep(.72,.98,grain);
        alpha=pool*pool*aperture*(.10+.13*thread);
        color=mix(vec3(.13,.42,.60),vec3(.62,.31,.13),smoothstep(-.5,.8,p.x*1.5+p.y));
        if(alpha<.012)discard;
      }else{
        float a=atan(p.y,p.x),r=length(p);
        float edge=.89+.013*sin(a*11.+clock*2.7)+.008*sin(a*21.-clock*3.1);
        if(r>edge+.105)discard;
        if(hasPlate>.5){
          vec2 uv=vec2(.61+.18*p.x,.63+.39*p.y);
          uv.x+=.0025*sin(p.y*24.+clock*2.5+p.x*1.8)*smoothstep(.40,.94,r);
          vec3 bank=texture2D(vista,(uv-vec2(.416,.21))/vec2(.388,.79)).rgb;
          color=bank*vec3(1.25,1.40,1.65)+vec3(.004,.008,.018);
        }else{
          float hills=-.21+.075*sin(p.x*5.4)+.04*sin(p.x*13.);
          color=mix(vec3(.10,.12,.26),vec3(.025,.035,.075),1.-smoothstep(hills-.02,hills+.01,p.y));
          float spire=.069*max(0.,1.-max(0.,p.y+.07)/.46);
          color=mix(color,vec3(.01,.014,.04),step(abs(p.x+.13),spire)*step(-.51,p.y)*step(p.y,.39));
        }
        float veins=.5+.5*sin(a*16.-clock*6.+7.*r+2.5*sin(7.*a+clock));
        color+=exp(-38.*abs(r-edge))*mix(vec3(.18,.79,1.48),vec3(1.45,.60,.16),veins*veins);
        color+=vec3(.23,.39,.89)*exp(-50.*abs(r-edge+.055))*(.3+.7*veins);
        alpha=1.-smoothstep(edge+.015,edge+.105,r);
      }
      gl_FragColor=vec4(color,alpha);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`})
  const mesh=new T.Mesh(geometry,material);mesh.name='Threshold to the Black Spire';mesh.visible=false;scene.add(mesh)
  function update(d){
    const t=d[1956]*7.4
    mesh.visible=d[1875]===3&&t>.35&&t<7.15
    if(!mesh.visible)return
    mesh.position.set(d[1952],2.54,d[1953])
    mesh.rotation.y=Math.atan2(d[1853],d[1854])
    uniforms.aperture.value=T.MathUtils.smoothstep(t,.35,2.15)*(1-T.MathUtils.smoothstep(t,5.55,7.15))
    uniforms.clock.value=t
  }
  function dispose(){mesh.removeFromParent();geometry.dispose();material.dispose();vista?.dispose()}
  return {mesh,update,dispose}
}
