import model from './Art/Beasts.json' with {type:'json'}
import * as T from 'three'

// See Tools/Blender/beasts.py. Coordinates are signed 1/4096 units.
// Expand a Mirror modifier directly into the owner's vertex batch. Keep
// the local UV pair [alloy index,-1] free for the pre-existing shaders.
export function regalia(key,lite,put,hand=0){
  for(const [material,flags,count,encoded] of model[key]){
    if(lite&&(flags&1))continue
    const data=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))
    const xyz=new Int16Array(data.buffer,0,3*count)
    const Index=count<=256?Uint8Array:Uint16Array
    const faces=new Index(data.buffer,6*count)
    const points=new Float32Array(count*6),uv=new Float32Array(count*4)
    const ids=new Uint16Array(faces.length*2)
    for(let i=0;i<count;i++){
      const p=i*3,q=p+count*3
      points[p]=xyz[p]/4096;points[q]=-points[p]
      points[p+1]=points[q+1]=xyz[p+1]/4096
      points[p+2]=points[q+2]=xyz[p+2]/4096
      uv[2*i]=uv[2*(i+count)]=material
      uv[2*i+1]=uv[2*(i+count)+1]=-1
    }
    ids.set(faces)
    for(let i=0;i<faces.length;i+=3){
      const j=i+faces.length
      ids[j]=count+faces[i]
      ids[j+1]=count+faces[i+2]
      ids[j+2]=count+faces[i+1]
    }
    const first=hand<0?count:0,end=hand>0?count:count*2
    const range=hand?ids.subarray(hand>0?0:faces.length,hand>0?faces.length:ids.length):ids
    if(hand<0)for(let j=0;j<range.length;j++)range[j]-=count
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.BufferAttribute(points.subarray(3*first,3*end),3))
    g.setAttribute('uv',new T.BufferAttribute(uv.subarray(2*first,2*end),2))
    g.setIndex(new T.BufferAttribute(range,1))
    g.computeVertexNormals()
    put(g,material,flags&2)
  }
}

// Attach rigid chased metal to an existing bone in bind space. The rays
// instead use their wing vertex shader, the crab its shell's local origin.
export function bindRegalia(key,lite,slot,{pos,norm,skin,weight,idx},mark){
  regalia(key,lite,(g,material)=>{
    const first=pos.length/3
    const {position,normal}=g.attributes
    for(let i=0;i<position.count;i++){
      pos.push(position.getX(i),position.getY(i),position.getZ(i))
      norm.push(normal.getX(i),normal.getY(i),normal.getZ(i))
      skin.push(slot,0,0,0);weight.push(1,0,0,0)
      mark(material)
    }
    for(const id of g.index.array)idx.push(first+id)
  })
}

// Materials correspond to the five workshop swatches. Keep gaze lights
// brighter than the inlaid stones. The dim gilding breaks into verdigris
// on the return without hiding each creature's moving attack signal.
export const chased=`
  vec3 regaliaColor(float id,vec3 p,vec3 n,vec3 view,float grit,float cycle,float time){
    float metal=floor(id+.5);
    vec3 N=faceforward(n,-view,n);
    float edge=pow(1.-clamp(dot(N,view),0.,1.),2.);
    vec3 reflected=reflect(-view,N);
    float sky=.251+.657*max(.0,dot(N,normalize(vec3(-.49,.673,.55))));
    float glint=pow(max(0.,dot(reflected,normalize(vec3(.29,.403,.882)))),28.);
    float band=exp(-19.*abs(reflected.y+.29*reflected.x-.17));
    float patina=smoothstep(.34,.74,grit+.117*sin(27.*p.x+17.*p.z));
    // A chased relief sits below the polished surface. Fade the finer
    // tooling as its width falls below a pixel in the play camera.
    vec2 st=p.xy+p.z*vec2(.492,.862);
    float scale=1.-smoothstep(.009,.039,length(fwidth(st)));
    float flute=sin(st.x*64.+sin(27.*st.y+st.x*13.)*2.14);
    float hatch=scale*exp(-9.*abs(flute+.37*sin(37.*st.y)));
    vec3 pearl=mix(vec3(.36,.594,.613),vec3(.89,.807,.694),.329+.443*grit+.22*edge);
    vec3 warm=mix(vec3(.529,.188,.039),vec3(1.09,.563,.133),grit);
    vec3 ground=metal==0.?pearl:metal==1.?warm:metal==3.?vec3(.019,.067,.196):vec3(.27,.104,.029);
    vec3 hilite=metal==1.||metal==4.?vec3(1.,.738,.367):vec3(.553,.799,.994);
    if(cycle>=1.){
      ground=mix(ground,metal==0.?vec3(.594,.451,.287):vec3(.019,.126,.116),.344+.495*patina);
      ground*=.61+.41*grit;
      ground*=1.-.79*faults(st,grit);
    }
    if(metal==2.)return vec3(.122,.831,.764)*(.331+.116*sin(time*2.74+p.y*5.)+.384*sky+.32*edge)+.63*glint;
    float reflection=.72*glint+.24*band+.216*edge;
    return ground*sky*(.687+.387*grit-.41*hatch)+hilite*(reflection+.088*hatch);
  }
`
