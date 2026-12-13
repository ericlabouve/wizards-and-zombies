import * as T from 'three'

// A stamp describes the whole motion in one 64-byte GPU record. Expiry compacts
// the live prefix, so a quiet frame submits only the spells still on screen.
export class SpellStamps {
  constructor(scene,name,cap,shape,clock,vertex,fragment,order=4){
    this.capacity=cap
    this.values=new Float32Array(cap*16)
    this.buffer=new T.InstancedInterleavedBuffer(this.values,16,1).setUsage(T.DynamicDrawUsage)
    this.geometry=new T.InstancedBufferGeometry()
    this.geometry.index=shape.index
    for(const [key,value] of Object.entries(shape.attributes))this.geometry.setAttribute(key,value)
    for(const [i,key] of ['source','motion','form','ink'].entries()){
      this.geometry.setAttribute(key,new T.InterleavedBufferAttribute(this.buffer,4,i*4))
    }
    this.geometry.instanceCount=0
    this.material=new T.ShaderMaterial({
      uniforms:{clock},
      vertexShader:`uniform float clock;attribute vec4 source,motion,form,ink;\n${vertex}`,
      fragmentShader:fragment,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      side:T.DoubleSide,forceSinglePass:true
    })
    this.mesh=new T.Mesh(this.geometry,this.material)
    this.mesh.name=name;this.mesh.renderOrder=order;this.mesh.visible=false
    this.mesh.frustumCulled=false
    scene.add(this.mesh)
    this.count=0;this.dirtyStart=cap;this.dirtyEnd=0
    this.nextExpiry=Infinity
  }
  write(time,life,x,y,z,vx,vy,vz,a,b,c,d,color,alpha=1){
    if(this.count>=this.capacity)return false
    const slot=this.count++
    const offset=slot*16,array=this.values
    array[offset]=x;array[offset+1]=y;array[offset+2]=z;array[offset+3]=time
    array[offset+4]=vx;array[offset+5]=vy;array[offset+6]=vz;array[offset+7]=life
    array[offset+8]=a;array[offset+9]=b;array[offset+10]=c;array[offset+11]=d
    array[offset+12]=color.r;array[offset+13]=color.g;array[offset+14]=color.b;array[offset+15]=alpha
    this.nextExpiry=Math.min(this.nextExpiry,array[offset+3]+array[offset+7])
    this.dirtyStart=Math.min(slot,this.dirtyStart);this.dirtyEnd=this.count
    return true
  }
  update(now){
    if(now>=this.nextExpiry){
      this.nextExpiry=Infinity
      let slot=0
      while(slot<this.count){
        const offset=slot*16,expiry=this.values[offset+3]+this.values[offset+7]
        if(now>=expiry){
          this.count--
          if(slot<this.count){
            this.values.copyWithin(offset,this.count*16,(this.count+1)*16)
            this.dirtyStart=Math.min(slot,this.dirtyStart)
            this.dirtyEnd=Math.max(slot+1,this.dirtyEnd)
          }
        }else{this.nextExpiry=Math.min(expiry,this.nextExpiry);slot++}
      }
    }
    this.geometry.instanceCount=this.count
    this.mesh.visible=this.count>0
    const end=Math.min(this.dirtyEnd,this.count)
    if(end>this.dirtyStart){
      // Keep pending writes when the renderer skipped the previous frame.
      this.buffer.addUpdateRange(this.dirtyStart*16,(end-this.dirtyStart)*16)
      this.buffer.needsUpdate=true
    }
    this.dirtyStart=this.capacity;this.dirtyEnd=0
  }
}

function strip(steps,radial=false){
  const shape=new T.BufferGeometry(),vertices=[],indices=[]
  for(let i=0;i<=steps;i++){
    const t=i/steps
    for(const side of [-1,1]){
      if(radial)vertices.push(Math.cos(t*Math.PI*2),side,Math.sin(t*Math.PI*2))
      else vertices.push(t,side,0)
    }
    if(i<steps){
      const a=i*2
      indices.push(a,a+2,a+1,a+1,a+2,a+3)
    }
  }
  shape.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  shape.setIndex(indices)
  return shape
}

const display=`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`

export function beamStamps(scene,clock){
  return new SpellStamps(scene,'Spell rays',96,strip(27),clock,`
    varying vec3 dye;
    varying vec4 ray;
    varying float school;
    void main(){
      float t=position.x,edge=position.y;
      float age=clamp((clock-source.w)/motion.w,0.,1.);
      vec3 path=motion.xyz-source.xyz;
      vec3 at=mix(source.xyz,motion.xyz,t);
      vec3 right=cross(path,cameraPosition-at);
      float sq=dot(right,right);
      right=sq<.000001?vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]):right*inversesqrt(sq);
      school=form.y;
      float envelope=4.*t*(1.-t);
      float coil=t*19.+form.z;
      float drift=(school==1.?sin(coil*2.+age*3.):school==2.?sin(coil+age*2.):school==3.?sin(coil*.57-age*3.):0.);
      at+=right*envelope*form.x*(.45+age)*drift;
      float front=(t-age*2.15)*4.;
      float wake=exp(-front*front);
      float radius=form.x*(2.45+1.7*wake)*(.84+.16*envelope);
      at+=right*radius*edge;
      gl_Position=projectionMatrix*viewMatrix*vec4(at,1.);
      ray=vec4(t,edge,age,form.z);
      dye=ink.rgb;
    }`,`
    varying vec3 dye;varying vec4 ray;varying float school;
    void main(){
      float t=ray.x,e=ray.y,age=ray.z;
      float fade=(1.-age)*(1.-age);
      float peak=(t-age*2.15)*4.;
      float packet=exp(-peak*peak);
      float a=abs(e);
      float thread=1.-smoothstep(.025,.33,a);
      float halo=max(0.,1.-e*e);halo*=halo;
      float fringe=0.;
      if(school==0.)fringe=.26*exp(-30.*abs(a-.48))*(.5+.5*cos(63.*t+ray.w));
      if(school==1.)fringe=.32*exp(-14.*abs(e-.42*sin(48.*t+ray.w+age*7.)));
      if(school==2.)fringe=.53*exp(-18.*abs(a-.52*abs(sin(t*14.+ray.w+age*3.))));
      if(school==3.)fringe=.48*exp(-19.*abs(e-.55*cos(10.*t+ray.w-age*4.)));
      float power=fade*(thread*(.54+.42*packet)+halo*(.15+.19*packet)+fringe);
      float hot=thread*(.42+.39*packet);
      gl_FragColor=vec4(mix(dye*1.96,vec3(1.75,1.59,1.31),hot),min(.95,power));
      ${display}
    }`)
}

export function waveStamps(scene,clock){
  return new SpellStamps(scene,'Expanding spell waves',32,strip(72,true),clock,`
    varying vec4 wave;varying vec3 dye;varying float stroke;
    void main(){
      float age=clamp((clock-source.w)/motion.w,0.,1.);
      float tail=1.-age;
      float spread=1.-tail*tail;
      float radius=form.x*spread;
      vec2 radial=position.xz;
      float width=min(.22,.022+.026*form.x)*(.34+spread*.66);
      vec3 at=source.xyz+vec3(radial.x,0.,radial.y)*(radius+position.y*width);
      at.y+=sin(age*3.14159)*form.y;
      gl_Position=projectionMatrix*viewMatrix*vec4(at,1.);
      wave=vec4(radial,position.y,tail);dye=ink.rgb;stroke=form.z;
    }`,`
    varying vec4 wave;varying vec3 dye;varying float stroke;
    void main(){
      float e=wave.z,tail=wave.w;
      float core=exp(-8.*abs(e));
      float rim=1.-smoothstep(.02,1.,abs(e));
      float tooth=pow(abs(wave.x*wave.y)*2.,2.);
      float fine=exp(-22.*abs(abs(e)-.56))*(.36+.64*tooth);
      float opacity=tail*(.20*rim+.55*core+.33*fine)*(.78+.22*stroke);
      gl_FragColor=vec4(mix(dye*1.49,vec3(1.38),core*.27),opacity);
      ${display}
    }`,3)
}

export function shardStamps(scene,clock){
  return new SpellStamps(scene,'Spell fragments',176,new T.OctahedronGeometry(1),clock,`
    varying vec3 dye;varying float alpha;varying vec2 bladeFace;
    void main(){
      float age=clamp(clock-source.w,0.,motion.w),p=age/motion.w,left=1.-p;
      bladeFace=vec2(-2.,0.);
      if(form.w>=2.){
        // The lance and its swept-back thorn barbs use the same eight faces
        // as a spark. Anchor their tips to the path between wand and impact.
        vec3 path=motion.xyz-source.xyz;
        float reach=max(length(path),.0001);
        vec3 axis=path/reach;
        vec3 reference=abs(axis.y)>.95?vec3(1.,0.,0.):vec3(0.,1.,0.);
        vec3 side=normalize(cross(axis,reference)),up=cross(side,axis);
        vec3 face=side*cos(form.z)+up*sin(form.z);
        vec3 across=cross(axis,face);
        float head=p*reach;
        bool barb=form.w>2.5;
        float blade=min(form.y,reach*.28);
        float along=max(0.,head-(barb?.27*blade:0.)-blade*(1.-position.y)*.5);
        float growth=smoothstep(0.,blade,head);
        vec3 section=form.x*(face*position.x+across*position.z);
        if(barb)section+=face*blade*.32*(1.-position.y)*.5;
        vec3 at=source.xyz+axis*along+section*growth;
        gl_Position=projectionMatrix*viewMatrix*vec4(at,1.);
        float facet=.5+.5*dot(normalize(normal),vec3(.58,.58,.57));
        dye=ink.rgb*(.68+.79*facet);
        bladeFace=vec2(position.y,position.x);
        alpha=ink.a*(.44+.45*facet);
        return;
      }
      bool flying=form.w<.5;
      vec3 at=source.xyz+motion.xyz*age;
      if(flying)at.y-=2.5*age*age;
      float phase=form.z+age*(flying?5.5:.65);
      float c=cos(phase),s=sin(phase);mat2 spin=mat2(c,-s,s,c);
      vec3 shard=position;shard.xz=spin*shard.xz;
      shard*=vec3(form.x,form.y,form.x)*(flying?left:1.);
      if(flying)shard.xz+=shard.y*motion.xz*.19;
      else shard.xz+=shard.y*vec2(c,s)*.4;
      at+=shard;
      gl_Position=projectionMatrix*viewMatrix*vec4(at,1.);
      float bevel=.5+.5*dot(normalize(vec3(.35,.72,.61)),normalize(vec3((spin*normal.xz).x,normal.y,(spin*normal.xz).y)));
      float tip=clamp(position.y+.22,0.,1.);
      dye=mix(ink.rgb*(.58+.87*bevel),vec3(1.34,1.25,1.04),tip*bevel*.41);
      alpha=left*(.46+.54*bevel)*ink.a;
    }`,`
    varying vec3 dye;varying float alpha;varying vec2 bladeFace;
    void main(){
      vec3 light=dye;
      float opacity=alpha;
      if(bladeFace.x>=-1.){
        float ridge=1.-smoothstep(.025,.31,abs(bladeFace.y));
        float head=smoothstep(.45,.97,bladeFace.x);
        light+=vec3(.47,.60,.58)*(ridge*.46+head);
        opacity*=.56+.44*ridge;
      }
      gl_FragColor=vec4(light,opacity);
      ${display}
    }`)
}

export function impactStamps(scene,clock){
  return new SpellStamps(scene,'Spell impacts',32,new T.PlaneGeometry(2,2),clock,`
    varying vec2 p;varying vec3 dye;varying float age,school;
    void main(){
      age=clamp((clock-source.w)/motion.w,0.,1.);
      school=form.y;dye=ink.rgb;
      vec3 incoming=motion.xyz;
      // Place the mark on the front shell of the struck figure, where light
      // can spill across its silhouette without showing through other bodies.
      vec4 eye=viewMatrix*vec4(source.xyz-incoming*.30,1.);
      float radius=form.x*(.32+.68*(1.-(1.-age)*(1.-age)));
      float a=form.z+age*(school==3.?-.42:.26);
      vec2 turn=vec2(cos(a),sin(a));
      p=mat2(turn.x,-turn.y,turn.y,turn.x)*position.xy;
      eye.xy+=position.xy*radius;
      gl_Position=projectionMatrix*eye;
    }`,`
    varying vec2 p;varying vec3 dye;varying float age,school;
    void main(){
      float sq=dot(p,p);
      if(sq>1.)discard;
      float r=sqrt(sq),a=atan(p.y,p.x),tail=1.-age;
      float waist=.29+.38*age,aa=max(.015,fwidth(r));
      float mark,edge;
      if(school==0.){
        // The star splits along two long and two short diffraction axes.
        vec2 q=abs(p);
        float rays=exp(-min(q.x,q.y)*29.)*(1.-smoothstep(.3,.98,r));
        mark=rays*(.3+.7*tail);
        edge=abs(r-waist*(.64+.36*pow(abs(cos(a*2.)),8.)));
      }else if(school==1.){
        // A broken, scalloped ember crown lifts off the hot core.
        float sector=a*7.+sin(a*3.);
        mark=smoothstep(.3,.85,sin(sector))*exp(-abs(r-waist)*12.);
        edge=abs(r-waist*(.94+.14*cos(sector+age*2.)));
      }else if(school==2.){
        // Five narrow, pointed leaves open away from the knot of roots.
        float petals=abs(cos(2.5*a));
        edge=abs(r-waist*(.29+.86*petals*petals));
        mark=pow(petals,16.)*smoothstep(.09,.22,r)*(1.-smoothstep(.5,.85,r));
      }else{
        // The lip of the outward crescent is eclipsed by a second arc.
        float moon=length(p-vec2(.19,.045)*age);
        edge=abs(r-waist);
        mark=(1.-smoothstep(.016,.075,abs(moon-waist*.89)))*smoothstep(.06,.6,-p.x+.4);
      }
      float line=1.-smoothstep(.012,aa+.045,edge);
      float flash=exp(-sq*35.)*exp(-age*8.);
      float light=(flash+.62*line+.55*mark)*tail*(1.-smoothstep(.82,1.,r));
      gl_FragColor=vec4(mix(dye*1.98,vec3(1.8,1.6,1.4),.65*flash),min(.94,light));
      ${display}
    }`,5)
}
