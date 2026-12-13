import {BufferGeometry,Float32BufferAttribute,IcosahedronGeometry,Vector3} from 'three'

// The dual of an 80-face icosphere has 30 six-sided panes and 12 five-sided
// caps. Neighbouring cells share the exact arc, even across the poles.
export function wardGeometry(radius){
  const seed=new IcosahedronGeometry(1,1),vertices=seed.attributes.position
  const sites=new Map(),positions=[],normals=[],panes=[],insets=[],indices=[]
  for(let i=0;i<vertices.count;i+=3){
    const tri=[]
    for(let j=i;j<i+3;j++){
      const v=new Vector3().fromBufferAttribute(vertices,j)
      const key=v.toArray().map(n=>Math.round(n*100000)).join(',')
      if(!sites.has(key))sites.set(key,{n:v,corners:[]})
      tri.push(sites.get(key))
    }
    const corner=tri[0].n.clone().add(tri[1].n).add(tri[2].n).normalize()
    for(const site of tri)site.corners.push(corner)
  }
  seed.dispose()
  for(const {n,corners} of sites.values()){
    const u=new Vector3(0,Math.abs(n.y)<.9?1:0,Math.abs(n.y)<.9?0:1).cross(n).normalize()
    const v=n.clone().cross(u)
    corners.sort((a,b)=>Math.atan2(a.dot(v),a.dot(u))-Math.atan2(b.dot(v),b.dot(u)))
    const outer=[]
    for(let i=0;i<corners.length;i++){
      outer.push(corners[i],corners[i].clone().add(corners[(i+1)%corners.length]).normalize())
    }
    function vertex(point,inset){
      const id=insets.length
      positions.push(point.x*radius,point.y*radius,point.z*radius)
      normals.push(point.x,point.y,point.z);panes.push(n.x,n.y,n.z);insets.push(inset)
      return id
    }
    const center=vertex(n,1)
    const mid=outer.map(p=>vertex(n.clone().lerp(p,.52).normalize(),.48))
    const edge=outer.map(p=>vertex(p,0))
    for(let i=0;i<outer.length;i++){
      const j=(i+1)%outer.length
      indices.push(center,mid[i],mid[j],mid[i],edge[i],edge[j],mid[i],edge[j],mid[j])
    }
  }
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3))
  geometry.setAttribute('normal',new Float32BufferAttribute(normals,3))
  geometry.setAttribute('facet',new Float32BufferAttribute(panes,3))
  geometry.setAttribute('inset',new Float32BufferAttribute(insets,1))
  geometry.setIndex(indices)
  return geometry
}
