import * as T from 'three'

// One point batch carries short-lived embers, leaves, ice splinters and veil wisps.
export class SpellLight {
  constructor(scene) {
    this.capacity=1800;this.cursor=0;this.time=0;this.uploadedCursor=0;this.firstLive=0
    const g=new T.BufferGeometry()
    // A doubled index ring lets a single draw cross the physical buffer seam.
    const indices=new Uint16Array(this.capacity*2)
    for(let i=0;i<indices.length;i++)indices[i]=i%this.capacity
    g.setIndex(new T.BufferAttribute(indices,1))
    g.setDrawRange(0,0)
    const add=(name,dim)=>{
      const a=new T.BufferAttribute(new Float32Array(this.capacity*dim),dim).setUsage(T.DynamicDrawUsage)
      g.setAttribute(name,a);return a
    }
    this.pos=add('position',3);this.vel=add('velocity',3);this.color=add('tint',3);this.info=add('details',4)
    this.info.array.fill(-10)
    this.uniforms={clock:{value:0},pixelHeight:{value:900}}
    const mat=new T.ShaderMaterial({
      uniforms:this.uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,
      vertexShader:`
        uniform float clock,pixelHeight;
        attribute vec3 velocity,tint;
        attribute vec4 details;
        varying vec3 color;
        varying float duration,shape,turn;
        void main(){
          float age=clock-details.x, life=details.y;
          duration=clamp(age/max(life,.001),0.,1.);
          shape=details.w;turn=position.x*3.+position.z+age*(shape==2.?5.:1.6);
          float alive=step(.0,age)*step(age,life);
          color=tint;
          vec3 p=position+velocity*(age*(1.-.25*duration));
          p.y+=age*age*(shape==1.?.54:shape==2.?-.43:shape==3.?.37:-1.2);
          if(shape>1.5)p.xz+=vec2(sin(turn*1.4),cos(turn))*.12*duration;
          vec4 mv=modelViewMatrix*vec4(p,1.);
          gl_Position=projectionMatrix*mv;
          gl_PointSize=clamp(details.z*pixelHeight*projectionMatrix[1][1]/max(.08,-mv.z),1.,104.)*alive;
          if(alive<.5)gl_Position=vec4(2.,2.,2.,1.);
        }`,
      fragmentShader:`
        varying vec3 color;
        varying float duration,shape,turn;
        void main(){
          vec2 q=gl_PointCoord*2.-1.;
          float cs=cos(turn),sn=sin(turn);
          q=mat2(cs,-sn,sn,cs)*q;
          float r=length(q);
          float fade=pow(1.-duration,1.4)*smoothstep(0.,.035,duration+.02);
          float glow=exp(-5.2*r*r)*.27,core=0.;
          if(shape<.5){
            core=exp(-9.*(abs(q.x)*2.7+abs(q.y)*.42));
            core+=.45*exp(-11.*(abs(q.x)*.42+abs(q.y)*2.7));
          }else if(shape<1.5){
            core=exp(-4.*(q.x*q.x*4.+q.y*q.y*1.35))*(.83+.17*sin(q.y*13.+turn));
          }else if(shape<2.5){
            float leaf=abs(q.x+.19*q.y*q.y)*3.+q.y*q.y;
            core=(1.-smoothstep(.6,1.,leaf))*(.57+.43*smoothstep(.012,.05,abs(q.x)));
          }else{
            float swirl=r+.1*sin(atan(q.y,q.x)*3.+turn*3.);
            core=exp(-20.*abs(swirl-.44))*.55+exp(-7.*r*r)*.5;
          }
          float value=clamp((core+glow)*fade,0.,1.)*(1.-smoothstep(.8,1.,r));
          if(value<.008)discard;
          gl_FragColor=vec4(color*(.7+core*.65),value);
        }`
    })
    this.points=new T.Points(g,mat);this.points.frustumCulled=false;this.points.renderOrder=4;this.points.visible=false;scene.add(this.points)
    this.palette=[
      ['#a5eaff','#e7f8ff','#79bdff'],['#ff9e43','#ffda79','#ef5232'],
      ['#8ad68f','#c6ef92','#519b7b'],['#b797fe','#d6bcff','#9778e7']
    ].map(list=>list.map(v=>new T.Color(v)))
    this.from=new T.Vector3();this.to=new T.Vector3()
  }
  mote(x,y,z,vx,vy,vz,life,size,hero,delay=0) {
    const i=this.cursor++%this.capacity
    this.pos.setXYZ(i,x,y,z);this.vel.setXYZ(i,vx,vy,vz)
    const c=this.palette[hero][i%3];this.color.setXYZ(i,c.r,c.g,c.b)
    this.info.setXYZW(i,this.time+delay,life,size,hero)
  }
  cast(from,to,hero,kind,large,hit=true){
    const delta=this.to.copy(to).sub(from),length=delta.length()
    if(length<.01)return
    delta.normalize()
    const normal=this.from.set(-delta.z,0,delta.x).normalize()
    const count=Math.min(60,Math.round(length*3.4)+8)
    const returnFlow=kind==='drain'
    const travel=Math.min(.18,.022+length*(kind==='pierce'?.0018:.004))
    const turns=[1.3,1.8,1.1,2.8][hero],amplitude=[.046,.085,.105,.068][hero]
    for(let i=0;i<count;i++){
      const t=i/(count-1),angle=t*turns*Math.PI*2
      const width=Math.sin(t*Math.PI)*amplitude*(large>1?1.5:1)
      const offset=hero===1?Math.sin(angle*2.2)*width:Math.cos(angle)*width
      const x=from.x+delta.x*length*t+normal.x*offset
      const y=from.y+delta.y*length*t+Math.sin(angle)*width
      const z=from.z+delta.z*length*t+normal.z*offset
      const filigree=(i%4)!==0, drift=returnFlow?-.85:1.15
      const advance=returnFlow?1-t:t
      this.mote(x,y,z,delta.x*drift+normal.x*offset*3,delta.y*drift+.1,delta.z*drift+normal.z*offset*3,
        (filigree?.12:.23)+Math.random()*.11,(filigree?.043:.087)*(hero===1?1.15:1),hero,advance*travel)
    }
    if(!hit)return
    const n=kind==='drain'?14:20
    for(let j=0;j<n;j++){
      const a=Math.random()*Math.PI*2,r=.6+2.3*Math.random()
      this.mote(to.x,to.y,to.z,Math.cos(a)*r,(Math.random()-.18)*3.8,Math.sin(a)*r,.19+Math.random()*.38,.045+Math.random()*.12,hero,returnFlow?0:travel)
    }
  }
  field(x,z,r,hero,kind){
    const count=kind==='meteor'?130:kind==='storm'?28:65
    for(let j=0;j<count;j++){
      const a=Math.random()*Math.PI*2,dist=r*Math.sqrt(Math.random()),c=Math.cos(a),s=Math.sin(a)
      let px=x+c*dist,pz=z+s*dist,py=.12+Math.random()*.23
      let vx=c*(1.1+Math.random()*1.4),vy=.6+Math.random()*2.4,vz=s*(1.1+Math.random()*1.4)
      if(kind==='vortex'){vx=-c*dist*1.9-s*1.8;vz=-s*dist*1.9+c*1.8;vy=.9+Math.random()}
      if(kind==='freeze'){vy=2.5+Math.random()*2}
      if(kind==='storm'){py=3.5+Math.random()*2.4;vy=-5-Math.random()*2}
      if(kind==='ward'||kind==='heal'||kind==='sanctuary'){vx=-s*.27;vz=c*.27;vy=1.4+Math.random()}
      if(kind==='meteor'){px=x+c*dist*.23;pz=z+s*dist*.23;vx=c*dist*1.7;vz=s*dist*1.7;vy=2+Math.random()*6}
      this.mote(px,py,pz,vx,vy,vz,.38+Math.random()*.7,.055+Math.random()*(kind==='meteor'?.26:.14),hero,Math.random()*.1)
    }
  }
  update(dt,height){
    this.time+=dt;this.uniforms.clock.value=this.time;this.uniforms.pixelHeight.value=height*.52
    const now=Math.fround(this.time),details=this.info.array
    this.firstLive=Math.max(this.firstLive,this.cursor-this.capacity)
    while(this.firstLive<this.cursor){
      const offset=(this.firstLive%this.capacity)*4
      if(now<=details[offset]+details[offset+1])break
      this.firstLive++
    }
    const live=this.cursor-this.firstLive
    this.points.visible=live>0
    this.points.geometry.setDrawRange(this.firstLive%this.capacity,live)
    const added=this.cursor-this.uploadedCursor
    if(!added)return
    const count=Math.min(added,this.capacity)
    const first=(this.cursor-count)%this.capacity
    const tail=Math.min(count,this.capacity-first)
    for(const a of [this.pos,this.vel,this.color,this.info]){
      a.addUpdateRange(first*a.itemSize,tail*a.itemSize)
      if(count>tail)a.addUpdateRange(0,(count-tail)*a.itemSize)
      a.needsUpdate=true
    }
    this.uploadedCursor=this.cursor
  }
}
