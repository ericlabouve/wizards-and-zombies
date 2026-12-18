import * as T from 'three'
import {inkRegent} from './inkRegent.js'
import {sight} from './bellDivers.js'

// A brush leaves an opaque spine with separated bristles. The thin line at
// either edge marks the real hit width from the first frame of the windup.
export function procession(scene,lite){
  const animate=inkRegent(scene,lite)
  const progress={value:new T.Vector4()}
  const material=new T.ShaderMaterial({
    uniforms:{stroke:progress},side:T.DoubleSide,forceSinglePass:true,transparent:true,depthWrite:false,
    vertexShader:`
      uniform vec4 stroke;
      varying vec3 v;
      void main(){
        v=position;
        vec3 p=position;
        p.x*=stroke.x;
        p.z*=stroke.y;
        p.y=.064+position.y*stroke.w*sin(stroke.z*3.14159)*2.1;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform vec4 stroke;
      varying vec3 v;
      float dust(vec2 cell){
        vec3 p=fract(cell.xyx*vec3(.13,.244,.166));
        p+=dot(p,p.zxy+33.33);
        return fract((p.x+p.y)*p.z);
      }
      void main(){
        float t=stroke.z,cut=stroke.w;
        float track=v.z*stroke.y;
        float a=abs(v.x);
        float tooth=sin(v.x*43.+track*1.3);
        float ink=.1+.8*smoothstep(track-.7,track+.25,stroke.y*(.18+min(t*1.43,1.)));
        float edge=1.-smoothstep(.02,.048,abs(a-.94));
        float lines=1.-smoothstep(.02,.05,abs(a-.82));
        float brush=smoothstep(a-.06,a+.05,.68+tooth*.05+.072*sin(6.*track+v.x*31.));
        float grain=dust(floor(vec2(v.x*55.,track*3.)));
        float seal=abs(mod(track+1.5,3.)-1.5)+a;
        float glyph=1.-smoothstep(.014,.049,abs(seal-.38));
        vec3 rim=vec3(2.14,.42,.09);
        vec3 midnight=vec3(.022,.007,.062);
        vec3 gold=vec3(2.1,1.35,.36);
        vec3 paint=mix(vec3(.85,.042,.09),midnight,brush*(.72+grain*.28));
        paint=mix(paint,gold,glyph*ink);
        paint+=rim*(edge+.47*lines)*(.84+.23*sin(t*23.));
        float alpha=max(edge,max(.31,ink));
        if(cut>.5){
          float tear=1.-smoothstep(.01,.19+t*.5,a);
          paint=mix(rim,vec3(3.,2.2,1.1),tear);
          alpha=1.-smoothstep(.35,1.,t);
          if(v.y>0.){
            alpha*=1.-smoothstep(.01,.47+grain*.53,v.y);
            paint=mix(vec3(.055,.003,.12),gold,step(.77,grain));
          }
        }
        gl_FragColor=vec4(paint,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const geo=new T.BufferGeometry()
  const vertices=[],indices=[]
  // Terrain rise is applied per vertex. Long quads bridge the ridges
  // and disappear into the floor just where a player needs the warning.
  for(const wall of [0,-1,1]){
    const cols=wall?1:8,rows=48
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const k=vertices.length/3
      vertices.push(wall||2*i/cols-1,wall?i:0,j/rows)
      if(i&&j)indices.push(k-cols-2,k-cols-1,k-1,k-1,k-cols-1,k)
    }
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.setIndex(indices)
  const stain=new T.Mesh(geo,material)
  stain.frustumCulled=false;stain.visible=false;stain.renderOrder=3;scene.add(stain)
  return (d,actors,dt)=>{
    animate(d,actors,dt)
    const phase=d[3263]
    stain.visible=phase===1||phase===2
    if(!stain.visible)return
    stain.position.set(d[3267],0,d[3268])
    stain.rotation.y=Math.atan2(d[3265],d[3266])
    progress.value.set(d[3270],d[3269],d[3264],phase-1)
  }
}

export function regentHUD(g,d,x,y,half=0){
  const index=d[3262]
  if(!index||d[9])return
  const a=96+16*(index-1),phase=d[3263]
  const width=half?Math.min(half-96,282):270
  for(let i=0;i<(half?2:1);i++){
    const p=32+i*16,dx=d[p]-d[a],dz=d[p+1]-d[a+1]
    if(d[p+4]<=0||dx*dx+dz*dz>256||sight(d[a],d[a+1],dx,dz,1,d)<.999)continue
    const along=dx*d[3265]+dz*d[3266]
    const unsafe=along>=0&&along<=d[3269]&&Math.abs(dx*d[3266]-dz*d[3265])<=d[3270]
    const left=i?2*half-x-width+12:x
    const cue=phase===1?(unsafe?'Sidestep the ink':'Hold clear'):phase===3?'Double damage':'Bait the horde'
    g.save()
    g.textAlign='left';g.font='600 16px Barlow'
    g.fillStyle='#160e2bde';g.fillRect(left-6,y-18,width,27)
    g.fillStyle=phase===3?'#88ffcc':phase===1&&unsafe?'#ffae99':'#ffe4a8'
    g.fillText('Ink Regent  ·  '+cue,left,y,width-12)
    g.fillRect(left-6,y+6,width*Math.max(0,d[a+4]/d[a+5]),3)
    g.restore()
  }
}
