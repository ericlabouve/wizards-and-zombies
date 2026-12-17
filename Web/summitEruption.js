import * as T from 'three'
import {volcanicRocks} from './pyreRocks.js'

// Bursts share a clock with the guardian state. Reset/replay, split-screen
// and pause don't emit extra particles or require particles to catch up.
// All effect vertices are local to the crown, 6 m above the base trail.
const shared=`
uniform float progress,father,pyreTime,eruption;
uniform sampler2D ash;
const float TAU=6.2831853;
float hash(float s){return fract(sin(s*357.23)*4218.97);}
`
const finish=`
#include <tonemapping_fragment>
#include <colorspace_fragment>`

function jet(uniforms){
  const g=new T.CylinderGeometry(1,1,1,32,25,true)
  const mat=new T.ShaderMaterial({
    uniforms,side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,
    vertexShader:shared+`
      varying vec2 flow;
      varying float visibility;
      void main(){
        float t=position.y+.5;
        flow=uv;
        float strength=smoothstep(-.025,.095,progress)*(1.-smoothstep(.14,.58,progress));
        float n=texture2D(ash,uv*vec2(2.,.72)-vec2(0.,pyreTime*.67)).r;
        float radius=(.51+.45*n)*(.88+.52*sin(t*7.+progress*11.)+.44*t)*(1.+father)*(.55+strength);
        vec3 p=position*radius;
        p.y=t*(.65+(9.9+father*14.)*strength)*(.75+.57*n)-.14;
        p.x+=t*t*sin(progress*12.)*1.26;
        p.z+=t*t*.92;
        visibility=1.-smoothstep(.18,.62,progress);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:shared+`
      varying vec2 flow;
      varying float visibility;
      void main(){
        vec2 uv=flow*vec2(3.,.66)-vec2(.0,pyreTime*.57);
        float n=texture2D(ash,uv).r+.43*texture2D(ash,uv*4.1).r;
        float heat=smoothstep(.21,1.12,n-.21*flow.y);
        vec3 color=mix(vec3(.92,.06,.004),vec3(7.,2.35,.16),heat);
        float opacity=(1.-smoothstep(.52,1.,flow.y))*smoothstep(.22,.62,n)*visibility;
        gl_FragColor=vec4(color,opacity);
        `+finish+`
      }`
  })
  const tube=new T.Mesh(g,mat)
  tube.frustumCulled=false;tube.renderOrder=4
  return tube
}

// Lobbed ribbons peel off the plume and break into molten droplets.
function spray(uniforms){
  const count=46,segments=22,points=[],indices=[]
  for(let i=0;i<count;i++){
    for(let j=0;j<=segments;j++){
      const k=points.length/3
      points.push(i,j/segments,-1,i,j/segments,1)
      if(j)indices.push(k-2,k,k-1,k-1,k,k+1)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setIndex(indices)
  const mat=new T.ShaderMaterial({uniforms,side:T.DoubleSide,transparent:true,forceSinglePass:true,depthWrite:false,
    vertexShader:shared+`
      varying vec2 trail;
      varying float fade;
      void main(){
        float id=position.x,r=hash(id+1.),s=hash(id*1.56+97.),a=TAU*id/46.+.13*s;
        float u=position.y,w=position.z;
        float f=(progress-.14*s)/(mix(.32,.52,r)+.19*father);
        float t=clamp(f-u*(.27+.16*s),0.,1.);
        vec3 normal=vec3(sin(a),0.,cos(a));
        vec3 p=normal*(.32+t*(4.+7.*s)*(1.+.67*father));
        p.y=4.*t*(1.-t)*(2.+r*6.8)*(1.+.93*father);
        p.y+=.34*sin(id+t*11.)-.22;
        float pinch=smoothstep(0.,.096,u)*(1.-smoothstep(.76,1.,u));
        float ripples=.83+.17*sin(36.*t+id)+.13*sin(91.*t-id);
        float width=(.04+.2*r)*(1.-u*.75)*pinch*ripples;
        p+=vec3(normal.z,0.,-normal.x)*(.38*sin(t*5.+id)+w*width);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        trail=vec2(t*4.+r*4.,id*.155+w*.07);
        fade=smoothstep(.0,.045,u)*(1.-smoothstep(.57,1.,u))*smoothstep(0.,.08,t)*(1.-smoothstep(.93,1.,t));
      }`,
    fragmentShader:shared+`
      varying vec2 trail;
      varying float fade;
      void main(){
        float n=texture2D(ash,trail-vec2(pyreTime*.54,0.)).r;
        float gaps=texture2D(ash,vec2(trail.x*2.3+pyreTime*.13,trail.y*.16)).r;
        float breakup=smoothstep(.21,.43,gaps+.28*(n-.5));
        gl_FragColor=vec4(mix(vec3(1.9,.087,.007),vec3(5.,1.9,.08),n*n),fade*breakup*smoothstep(.22,.52,n));
        `+finish+`
      }`
  })
  const ribbons=new T.Mesh(g,mat)
  ribbons.renderOrder=5;ribbons.frustumCulled=false
  return ribbons
}

function debris(uniforms){
  // Fractured clinkers tumble under gravity, exposing hot seams.
  const count=156,g=new T.IcosahedronGeometry(.5,1)
  const attrs=new Float32Array(count)
  for(let i=0;i<count;i++)attrs[i]=i+1
  g.setAttribute('rockIndex',new T.InstancedBufferAttribute(attrs,1))
  const mat=new T.ShaderMaterial({uniforms,
    vertexShader:shared+`
      attribute float rockIndex;
      varying vec3 rock;
      varying float heat;
      void main(){
        float j=rockIndex,r=hash(j),s=hash(j+81.),a=j*2.4112;
        float age=progress-.083*hash(j+17.);
        float t=clamp(age/(.39+.21*r+.19*father),0.,1.);
        float angle=a+t*18.;
        mat2 spin=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
        rock=position+vec3(j*.157,j*.311,1.);
        float chips=sin(dot(rock,vec3(23.,41.,29.)));
        vec3 p=position*vec3(1.,.74+.27*r,.61+s*.33)*(.14+r*r*.74)*(.71+.41*father)*(1.+.29*chips);
        p*=1.-smoothstep(.78,.98,t);
        p.xy*=spin;p.yz*=spin;
        p.xz+=vec2(cos(a),sin(a))*(1.+t*(4.+11.*s)*(1.+.57*father));
        p.y+=4.*t*(1.-t)*(2.9+6.8*r)*(1.+1.1*father)-1.;
        heat=(.5+.56*s)*(.52+.48*abs(normal.z))*(1.-t*t);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:shared+`
      varying vec3 rock;
      varying float heat;
      void main(){
        vec2 uv=rock.xy+rock.z*vec2(.72,.42);
        float n=texture2D(ash,uv*.48).r;
        float seam=1.-smoothstep(.007,.062,abs(n-.5));
        vec3 basalt=vec3(.081,.033,.021)*(.48+heat);
        gl_FragColor=vec4(basalt+vec3(2.1,.13,.014)*(seam+.062)*heat,1.);
      `+finish+`
      }`
  })
  const chunks=new T.InstancedMesh(g,mat,count)
  chunks.frustumCulled=false
  return chunks
}

function sparks(uniforms){
  const count=1750,g=new T.BufferGeometry()
  const pos=new Float32Array(count*3)
  for(let i=0;i<count;i++)pos[3*i]=i+1
  g.setAttribute('position',new T.BufferAttribute(pos,3))
  const mat=new T.ShaderMaterial({uniforms,depthWrite:false,blending:T.AdditiveBlending,transparent:true,
    vertexShader:shared+`
      varying float age,light;
      void main(){
        float j=position.x,r=hash(j),s=hash(j+53.),a=j*3.83;
        bool warning=progress<0.;
        float t=warning?fract(pyreTime*(.61+s)+s):clamp((progress-r*.37)/(.4+s*.28),0.,1.);
        age=t;
        float dist=warning?(1.+(s+t*.3)*4.):(.54+t*(4.+hash(j+14.)*10.)*(1.+.54*father));
        vec3 p=vec3(cos(a)*dist,0.,sin(a)*dist);
        p.y=warning?t*(1.+3.*r):4.*t*(1.-t)*(1.+s*10.)*(1.+father*.9);
        vec4 q=modelViewMatrix*vec4(p,1.);
        light=smoothstep(.0,.12,t)*(1.-smoothstep(.74,1.,t))*(warning?.23:1.);
        gl_Position=projectionMatrix*q;
        gl_PointSize=clamp((warning?28.:85.)*(.4+s)*light/max(.1,-q.z),1.,20.);
      }`,
    fragmentShader:`
      varying float age,light;
      void main(){
        vec2 q=gl_PointCoord*2.-1.;
        float radial=max(0.,1.-dot(q,q));
        gl_FragColor=vec4(vec3(1.9,.21+.6*(1.-age),.026),radial*light);
        #include <colorspace_fragment>
      }`
  })
  const p=new T.Points(g,mat);p.frustumCulled=false;p.renderOrder=6
  return p
}

export function summitEruption(scene,uniforms){
  uniforms={...uniforms,progress:{value:0},father:{value:0}}
  const root=new T.Group()
  root.name='Mount Pyre • crown eruption';root.position.set(0,6,-2)
  root.visible=false
  const rocks=volcanicRocks(scene)
  const spout=jet(uniforms),ribbons=spray(uniforms),clinker=debris(uniforms)
  root.add(spout,ribbons,clinker,sparks(uniforms))
  for(const child of root.children)child.material.userData.flat=true
  scene.add(root)
  return data=>{
    const state=data[1850],p=data[1857],blast=state===12
    rocks(data)
    uniforms.collapse.value=data[3300]?(blast?T.MathUtils.smoothstep(p,.025,.32):1):0
    // Keep the vent alive between ballistic launches after the main blast.
    const simmer=data[3300]&&!blast&&data[1855]>0
    root.visible=state===11||blast||simmer
    if(simmer){
      uniforms.progress.value=-1
      uniforms.eruption.value=.2
      spout.visible=ribbons.visible=clinker.visible=false
      return
    }
    if(!root.visible){uniforms.eruption.value=0;return}
    const father=data[1990]===(blast?5:4)
    uniforms.father.value=+father
    uniforms.progress.value=blast?p:p-1.001
    uniforms.eruption.value=blast?(father?2.3:1.5)*(1.-T.MathUtils.smoothstep(p,.16,.77)):.45*p*p*(1.+.33*Math.sin(34*p))
    spout.visible=ribbons.visible=clinker.visible=blast
  }
}

