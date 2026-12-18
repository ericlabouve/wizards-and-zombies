import * as T from 'three'
import {banks} from './orreryRoutes.js'

// Envelope of the collision terraces. Carve off the square tips, let
// adjoining rock faces meet in one smooth, asymmetric ridge and mirror
// that profile in the floor shader so the surf can run into the inlets.
export function coastTexture(){
  const n=256,bytes=new Uint8Array(n*n*4)
  for(let i=0;i<n*n;i++){
    const x=48*((i%n+.5)/n-.5),z=48*((Math.floor(i/n)+.5)/n-.5)
    for(let j=0;j<banks.length;j++){
      let r=2
      for(const b of banks[j]){
        const u=Math.abs(x-b.x)-b.w*.5+.29,v=Math.abs(z-b.z)-b.d*.5+.29
        const d=Math.sqrt(Math.max(u,0)**2+Math.max(v,0)**2)+Math.min(Math.max(u,v),0)-.29
        r=Math.min(r,d)-Math.max(0,.53-Math.abs(r-d))**2/2.12
      }
      bytes[4*i+j]=Math.min(255,Math.max(0,128+63*r))
    }
  }
  const field=new T.DataTexture(bytes,n,n)
  field.minFilter=field.magFilter=T.LinearFilter
  field.needsUpdate=true
  return field
}

export function ridges(scene,lite,grain,field,clock,depth){
  const n=lite?112:202
  const geometry=new T.PlaneGeometry(48,48,n,n).rotateX(-Math.PI/2)
  // Draw only the triangles where this chapter's ridges break the surface.
  // The height shader is submerged beyond 0.611 on the distance field.
  const indices=[],ranges=[],verts=geometry.attributes.position
  const rim=new Uint8Array(verts.count),texels=field.image.data
  const size=field.image.width
  for(let z=0;z<banks.length;z++){
    const first=indices.length,all=geometry.index.array
    for(let i=0;i<rim.length;i++){
      // The beach has its own surf-sculpted headlands over these blocks.
      if(z===0&&Math.abs(verts.getZ(i))>14&&Math.abs(verts.getX(i))>10){rim[i]=0;continue}
      const u=(verts.getX(i)/48+.5)*size-.5,v=(verts.getZ(i)/48+.5)*size-.5
      const x=Math.max(0,Math.floor(u)),y=Math.max(0,Math.floor(v))
      const j=(y*size+x)*4+z,right=x===size-1?0:4,down=y===size-1?0:4*size
      rim[i]=Math.min(texels[j],texels[j+right],texels[j+down],texels[j+right+down])<158
    }
    for(let i=0;i<all.length;i+=3){
      const a=all[i],b=all[i+1],c=all[i+2]
      if(rim[a]||rim[b]||rim[c])indices.push(a,b,c)
    }
    ranges.push([first,indices.length-first])
  }
  geometry.setIndex(indices)
  geometry.setDrawRange(...ranges[0])
  const mat=new T.ShaderMaterial({
    uniforms:{grain:{value:grain},field:{value:field},clock,depth,morning:{value:0}},
    vertexShader:`
      uniform sampler2D grain,field;
      uniform float depth;
      varying vec3 local;
      varying vec3 surface;
      void main(){
        vec2 p=position.xz;
        vec4 dist=texture2D(field,p/48.+.5);
        float d=depth<.5?dist.r:depth<1.5?dist.g:depth<2.5?dist.b:dist.a;
        float g=texture2D(grain,p*.22).b;
        float stepper=texture2D(grain,p*.47).b;
        float inset=depth>1.5?0.:.061*(g-.5);
        float rim=1.-smoothstep(.25,.58,d+inset);
        float shoulder=.52+.36*sin(.65*p.x+.21*p.y)+.24*g;
        float h=depth>1.5?.61+shoulder*.29:.52+shoulder*.88+g*.47+stepper*.24;
        if(depth<1.5){
          float crag=sin(2.7*p.x-.59*p.y+g*1.84);
          h+=crag*(.088+stepper*.108)+.14*sin(p.x+1.58*p.y+.87*shoulder);
        }
        if(depth>2.5){
          // Windward edge and soft lee of a newly upturned salt shelf.
          rim=1.-smoothstep(.166,.613,d+.11*(stepper-.5));
          h=.8+.86*shoulder+.39*(stepper-.5)+.072*cos(p.x*11.+p.y*13.);
        }
        local=vec3(p.x,mix(-.29,h,rim),p.y);
        vec4 eye=modelViewMatrix*vec4(local,1.);
        surface=vec3(d,g,-eye.z);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      uniform sampler2D grain;
      uniform float depth,clock,morning;
      varying vec3 local,surface;
      void main(){
        if(local.y<.001)discard;
        vec3 n=normalize(cross(dFdx(local),dFdy(local)));
        if(n.y<0.)n=-n;
        vec2 uv=local.xz+vec2(.21,.7)*local.y;
        float rust=texture2D(grain,uv*.24).b;
        float fleck=texture2D(grain,uv*2.).b;
        if(depth<1.5){
          // Project across the face of steep ledges. On the flanks the
          // ground projection alone stretches one texel into a curtain.
          vec3 w=n*n;w*=w;w/=max(.001,w.x+w.y+w.z);
          vec2 a=local.zy+vec2(.27,-.41)*local.x;
          vec2 b=local.xy+vec2(-.47,.24)*local.z;
          rust=w.y*rust+w.x*texture2D(grain,a*.41).b+w.z*texture2D(grain,b*.41).b;
          fleck=w.y*fleck+w.x*texture2D(grain,a*1.97).b+w.z*texture2D(grain,b*1.97).b;
        }
        float layer=local.y*1.64+.782*uv.x-.398*uv.y+.81*rust+.122*fleck+.23*sin(.56*uv.y-.81*uv.x);
        float light=.2+.62*max(0.,dot(n,normalize(vec3(.51,.71,-.64))));
        vec3 rock=mix(vec3(.006,.011,.019),vec3(.055,.077,.094),rust);
        vec3 edge=vec3(.186,.128,.093);
        if(depth>.5){
          rock*=vec3(.65,1.,.91);
          edge=vec3(.053,.184,.177);
        }
        if(depth>1.5){
          layer=local.y*3.;
          rock=mix(vec3(.22,.095,.043),vec3(.32,.219,.234),morning)*(.38+.7*rust);
          edge=mix(vec3(1.,.228,.028),vec3(.94,.76,.53),morning)*(.84+.22*sin(uv.x+clock));
        }
        float seam=1.-smoothstep(.02,.072+fwidth(layer),abs(fract(layer)-.5));
        vec3 c=rock*light*(.6+fleck*.65);
        if(depth<1.5){
          float exposure=smoothstep(.03,.69,n.y);
          float worn=smoothstep(.35,.71,rust+.24*(fleck-.5));
          float fracture=(1.-smoothstep(.037,.132,abs(fract(layer+.08)-.5)));
          c*=.86+.26*fleck-.42*fracture;
          c+=edge*seam*worn*(.125+.46*exposure)*(1.-smoothstep(.19,.56,fwidth(layer)));
          c+=vec3(.024,.037,.048)*exposure*(.273+rust*fleck);
          c+=vec3(.045,.085,.097)*pow(1.-clamp(local.y*3.,0.,1.),2.)*worn;
        }else{
          c+=edge*seam*(.11+smoothstep(.44,.78,rust)*.67);
          c+=edge*pow(1.-clamp(local.y*3.,0.,1.),2.)*.38;
        }
        c=mix(c,vec3(.083,.135,.14),smoothstep(10.,68.,surface.z)*.67);
        if(depth>2.5){
          float plates=(local.y+.048*uv.y-.074*uv.x)*7.+1.17*rust+.34*fleck;
          float shadow=smoothstep(.33,.64,fract(plates));
          float veil=smoothstep(.1,.74,n.y);
          vec3 cold=vec3(.104,.137,.196)*(.72+.27*rust+.17*shadow);
          vec3 hot=vec3(.81,.699,.647)*(.83+.19*fleck);
          float sun=dot(n,normalize(vec3(-.52,.54,-.68)));
          c=mix(cold,mix(vec3(.318,.429,.585),hot,smoothstep(-.22,.71,sun)),veil);
          float cut=1.-smoothstep(.009,.084+fwidth(plates),abs(fract(plates)-.052));
          c=mix(c,vec3(.213,.127,.153),cut*(1.-.85*veil)*.55);
          c*=.68+.35*smoothstep(.0,.319,local.y);
          c+=vec3(.135,.106,.094)*max(sun,0.)+.084*smoothstep(.59,.86,rust)*shadow;
          c=mix(c,vec3(.53,.459,.458),smoothstep(11.,74.,surface.z)*.63);
        }
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  mat.map=field
  mat.userData.shoreline=true
  const mesh=new T.Mesh(geometry,mat)
  mesh.name='The broken shore'
  mesh.frustumCulled=false
  scene.add(mesh)
  return (zone,dawn=0)=>{
    mat.uniforms.morning.value=dawn
    geometry.setDrawRange(...ranges[zone])
  }
}
