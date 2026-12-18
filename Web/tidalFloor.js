import * as T from 'three'
import {coastTexture,ridges} from './orreryBanks.js'
import {corruption,courtHeight} from './orreryHeight.js'

// One atlas for the whole causeway. Red stores shell plate brightness, green
// the thickness of the brass, blue the water channels, alpha the dial recesses.
const tau=Math.PI*2
const dials=[[0,2],[-16,4],[16,4],[-15,-14],[15,-14],[0,19],[0,-12]]
function atlas(lite,rand){
  const c=document.createElement('canvas')
  c.width=c.height=lite?1024:2048
  const ctx=c.getContext('2d')
  ctx.scale(c.width/48,c.width/48);ctx.translate(24,24)
  const pen=(rgb,width)=>{ctx.strokeStyle=rgb;ctx.lineWidth=width;ctx.stroke()}
  const fill=rgb=>{ctx.fillStyle=rgb;ctx.fill()}
  const arc=(r,start=0,end=tau)=>ctx.arc(0,0,r,start,end)
  const ring=(r,col,w)=>{ctx.beginPath();arc(r);pen(col,w)}
  const brass='#00ed00',shadow='#260000',edge='#ff0000'
  ctx.fillStyle='#930000';ctx.fillRect(-24,-24,48,48)
  // Lay large slightly mismatched courses of nacre, like the inside of
  // a shell. In the two side chambers the courses narrow to growth rings.
  function plates(x,z,step){
    ctx.save();ctx.translate(x,z)
    for(let r=.3;r<44;r+=step){
      const segments=Math.ceil(r*1.4),azimuth=rand()*tau
      for(let j=0;j<segments;j++){
        const a=azimuth+j*tau/segments,b=a+tau/segments
        ctx.beginPath();arc(r,a,b)
        ctx.arc(0,0,r+step,b,a,true);ctx.closePath()
        fill('rgb('+(123+rand()*47)+',0,0)')
        pen(shadow,.023);ctx.beginPath();arc(r+.027,a,b);pen(edge,.011)
      }
    }
    ctx.restore()
  }
  plates(0,2,2.28)
  for(const s of [-1,1]){
    ctx.save()
    ctx.beginPath();ctx.rect(s<0?-24:10,-24,14,38);ctx.clip()
    plates(s*22,-4,s<0?1.22:.72)
    ctx.restore()
  }
  for(const s of [-1,1]){
    // Two long, shallow tidal channels describe the route to the Crown.
    ctx.beginPath();ctx.moveTo(s*6.1,25)
    ctx.bezierCurveTo(s*4.1,9,s*7.3,6,s*4.6,0)
    ctx.bezierCurveTo(s*2.4,-5,s*3,-8,s*5.6,-12)
    ctx.bezierCurveTo(s*8,-16,s*6,-21,s*2,-25)
    pen(shadow,1.12);pen(brass,1.03);pen('#460000',.94);pen('#0000ff',.88)
    ctx.beginPath();ctx.moveTo(s*24,1)
    ctx.bezierCurveTo(s*12,7,s*9,6,s*6.2,6)
    pen(shadow,.19);pen(brass,.085)
  }
  for(const [x,z] of dials){
    ctx.save();ctx.translate(x,z)
    ctx.beginPath();arc(2.1);fill('#490000')
    ring(2.08,shadow,.24);ring(2.08,brass,.147)
    for(const r of [1.89,1.37,.94,.58,.33])ring(r,brass,.027)
    for(let i=0;i<72;i++){
      ctx.rotate(tau/72)
      ctx.beginPath();ctx.moveTo(0,2.04)
      ctx.lineTo(0,i%12===0?.33:i%3===0?1.76:1.93)
      pen(brass,i%12===0?.055:.024)
      if(i%12===0){ctx.beginPath();ctx.arc(0,1.37,.076,0,tau);fill(brass)}
    }
    ctx.beginPath();arc(.24);fill(brass);ctx.restore()
  }
  const map=new T.CanvasTexture(c)
  map.anisotropy=lite?4:8
  return map
}

export function makeFloor(scene,layout,lite,texture,clock,rand){
  const steps=lite?64:112
  const geo=new T.PlaneGeometry(48,48,steps,steps).rotateX(-Math.PI/2)
  const pos=geo.attributes.position,field=new Float32Array(pos.count*3)
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i)
    let near=24-Math.max(Math.abs(x),Math.abs(z))
    for(const b of layout.blocks){
      const dx=Math.max(0,Math.abs(x-b.x)-b.w/2),dz=Math.max(0,Math.abs(z-b.z)-b.d/2)
      near=Math.min(near,Math.sqrt(dx*dx+dz*dz))
    }
    field[3*i]=.28+.72*T.MathUtils.smoothstep(near,-.25,2.5)
    field[3*i+1]=courtHeight(x,z)
    field[3*i+2]=T.MathUtils.smoothstep(z,14,19)
  }
  geo.setAttribute('shore',new T.BufferAttribute(field,3))
  const mat=new T.MeshStandardMaterial({map:atlas(lite,rand),roughness:.49,metalness:.17})
  const shadow={value:0},depthIndex={value:0},coastMap={value:coastTexture()}
  const setBanks=ridges(scene,lite,texture,coastMap.value,clock,depthIndex)
  mat.saltMap=texture
  mat.customProgramCacheKey=()=>'daughter of the tide'
  mat.onBeforeCompile=s=>{
    s.uniforms.coastMap=coastMap;s.uniforms.depthIndex=depthIndex;s.uniforms.tideClock=clock;s.uniforms.eclipseShade=shadow;s.uniforms.saltMap={value:texture}
    s.vertexShader='attribute vec3 shore; varying vec3 coast;\n'+s.vertexShader.replace(
      '#include <uv_vertex>','#include <uv_vertex>\ncoast=shore;')
    s.fragmentShader='varying vec3 coast; uniform sampler2D saltMap,coastMap; uniform float depthIndex; uniform float eclipseShade,tideClock;\n'+s.fragmentShader
      .replace('#include <map_fragment>',`
        vec2 p=vec2(vMapUv.x-.5,.5-vMapUv.y)*48.;
        vec3 shell=texture2D(map,vMapUv).rgb;
        vec3 salt=texture2D(saltMap,p*.17).rgb;
        vec3 tile=texture2D(saltMap,p*1.72).rgb;
        vec2 drift=vec2(tideClock*.026,tideClock*.048);
        vec3 sea=texture2D(saltMap,p*vec2(.12,.53)+drift).rgb;
        vec3 foam=texture2D(saltMap,p*vec2(.35,1.13)-drift.yx).rgb;
        float depth=smoothstep(.28,.74,salt.b+.13*tile.b+.054*sea.b+coast.z*.44);
        float wet=max(depth,shell.b);
        float brass=shell.g*(.73+.27*salt.r);
        float caustic=1.-smoothstep(.012,.083,abs(sea.b+.34*foam.b-.71));
        vec3 tint=mix(vec3(.077,.143,.197),vec3(.034,.054,.065),eclipseShade);
        vec3 pearl=.5+.5*sin(vec3(0.,2.09,4.19)+8.*salt.b+1.52*tile.b);
        vec3 glint=mix(vec3(.006,.33,.4),vec3(.075,.28,.104),eclipseShade);
        float alcove=smoothstep(11.,19.,abs(p.x))*(1.-smoothstep(6.,10.,abs(p.y-3.)));
        tint*=mix(vec3(1.),vec3(.36,.56,.63),alcove);
        vec3 body=tint*pow(max(.01,shell.r),1.38)*(.59+.44*salt.b+.3*tile.b);
        body+=.044*pearl*pearl*salt.b;
        body=mix(body,vec3(.012,.069,.086),shell.b);
        vec3 banks=texture2D(coastMap,p/48.+.5).rgb;
        float shoreDist=(depthIndex<.5?banks.r:depthIndex<1.5?banks.g:banks.b)-.5;
        float rimLight=1.-smoothstep(0.,.26,shoreDist);
        float radius=length(p);
        float shellAngle=atan(p.y,p.x);
        if(depthIndex<.5){
          // A strip of wet nacre winding through rough black sand.
          float strip=abs(p.x+2.56*sin(.21*p.y+.75))+.84*salt.b;
          float runnel=abs(strip-2.86+.55*sea.b);
          float foamEdge=1.-smoothstep(.06,.38,runnel+.24*tile.b);
          float sand=smoothstep(1.7,3.65,strip);
          float ripples=.5+.5*cos(37.*strip+7.*p.y+17.*salt.b);
          body*=vec3(.78,.61,.54);
          body=mix(body,vec3(.022,.018,.017)*(.23+tile.b*.86+.45*salt.b+.08*ripples),sand);
          wet=mix(wet,.19+.38*salt.b,sand);
          wet=max(wet,foamEdge);
          body+=vec3(.21,.22,.20)*foamEdge*(.13+foam.b*caustic);
          brass*=1.-sand*.54;
          body+=rimLight*.033*vec3(.69,.79,.76)*foam.b;
          glint*=.37;
        }else if(depthIndex<1.5){
          // A salt shelf crossed by a moving black channel.
          float bend=p.x+5.2*sin(.23*p.y)+.85*(foam.b-.5);
          float shelf=smoothstep(2.,4.6,abs(bend)+salt.b*1.78);
          float lightwell=pow(max(0.,1.-abs(foam.b+sea.b-.98)),21.);
          glint=vec3(.04,.46,.4);
          body=mix(vec3(.004,.023,.026),vec3(.13,.171,.154)*(.48+.32*tile.b+salt.b*.6),shelf);
          body+=glint*(lightwell*.12+.058*rimLight);
          wet=mix(.97,.37,shelf);
          brass*=.25;
        }else{
          float turn=abs(fract(radius*.127-shellAngle/6.2831853)-.5);
          float channel=1.-smoothstep(.02,.032+fwidth(turn),turn);
          float rivets=step(.986,cos(48.*shellAngle))*step(.925,cos(radius*9.));
          glint=vec3(.473,.079,.019);
          body=vec3(.123,.061,.036)*(.22+.6*salt.b+.24*tile.b);
          body*=.4+.75*shell.r;
          body+=glint*(.63*channel+.109*rimLight+.094*rivets);
          wet=.32;brass*=.4;
        }
        diffuseColor.rgb=coast.x*mix(body,vec3(.45,.238,.07),brass);
      `)
      .replace('#include <roughnessmap_fragment>',`
        float roughnessFactor=mix(.57+.19*(salt.b-.5),.37,wet); `)
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=.11+brass*.52;')
      .replace('#include <normal_fragment_maps>',`
        vec2 wave=mix((tile.rg-.5)*.21,(sea.rg+foam.rg-1.)*vec2(.24,.44),wet);
        vec3 up=normalize(vec3(wave.x,1.,wave.y));
        normal=mat3(viewMatrix)*up;
      `)
      .replace('#include <opaque_fragment>',`
        vec3 ray=reflect(normalize(vec3(p.x,coast.y,p.y)-cameraPosition),up);
        float rim=pow(1.-clamp(ray.y,0.,1.),2.);
        float facing=max(0.,-ray.z);
        float path=exp(-34.*ray.x*ray.x)*facing*facing;
        float sun=max(0.,dot(ray,vec3(0.,.20063,-.97967)));
        float flare=(pow(sun,87.)*.46+pow(sun,800.)*3.9+path*.32);
        vec3 light=mix(vec3(1.,.575,.25),vec3(.8,.99,.17),eclipseShade);
        vec3 sky=mix(vec3(.07,.148,.237),vec3(.02,.085,.072),eclipseShade);
        if(depthIndex>.5){
          light=depthIndex>1.5?vec3(.93,.226,.038):vec3(.134,.51,.524);
          sky=light*.18;
        }else flare*=.46;
        outgoingLight+=coast.x*(1.-.68*alcove)*(.08+.66*wet+.24*brass)*(
          light*flare+rim*sky+glint*caustic*(.04+shell.b*.9+coast.z*.19));
        outgoingLight+=glint*shell.b*(.086+.29*foam.b);
        outgoingLight+=brass*coast.x*vec3(.074,.037,.013);
        #include <opaque_fragment>
      `)
  }
  const floor=new T.Mesh(geo,mat)
  floor.name='Mother of pearl';floor.receiveShadow=true
  scene.add(floor)
  return d=>{shadow.value=corruption(d);depthIndex.value=d?.[3412]|0;setBanks(depthIndex.value)}
}
