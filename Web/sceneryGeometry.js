import * as T from 'three';

// Separate cap UVs let the mineral grain travel around the flank and across the
// upper fracture plane. The beveled shoulder catches light as the camera moves.
export function fieldstone(seed) {
  const sides = 12, tau = Math.PI * 2;
  const elevations = [-.51, -.30, .12, .33, .46];
  const widths = [.63, .96, 1, .84, .49];
  const profiles = elevations.map((y, row) => Array.from({length:sides}, (_, i) => {
    const a = tau * i / sides + seed * .28;
    const crag = .91 + .12*Math.sin(a*3 + seed) + .066*Math.cos(a*5 - row*.43)
                 + .075*Math.sin(a*2 + row*.76 + seed);
    const r = .5 * widths[row] * crag;
    const x = r*Math.sign(Math.cos(a))*Math.pow(Math.abs(Math.cos(a)),.75);
    const z = r*Math.sign(Math.sin(a))*Math.pow(Math.abs(Math.sin(a)),.84);
    const shear = (y+.5) * (.1 + .044*Math.sin(seed));
    return new T.Vector3(x+shear-.045, y + .10*x-.14*z + .038*Math.sin(3*a+seed+row*.64), z-.06*y);
  }));
  const pos=[], uv=[], index=[];
  function vertex(p,u,v) { pos.push(p.x,p.y,p.z); uv.push(u,v); return pos.length/3-1; }
  for(let row=0;row<profiles.length;row++) {
    for(let i=0;i<=sides;i++){
      const p=profiles[row][i%sides];
      vertex(p, i/sides*1.38, p.y*.52+.4);
      if(row && i){
        const upper=row*(sides+1)+i,lower=upper-(sides+1);
        index.push(lower-1,upper-1,lower,lower,upper-1,upper);
      }
    }
  }
  for(const top of [false,true]) {
    const rim=profiles[top?profiles.length-1:0];
    const mid=rim.reduce((sum,p)=>sum.add(p),new T.Vector3()).divideScalar(sides);
    mid.y+=top?.024:-.021;
    const center=vertex(mid,mid.x*.58+.5,mid.z*.58+.5);
    const start=pos.length/3;
    for(const p of rim) vertex(p,p.x*.58+.5,p.z*.58+.5);
    for(let i=0;i<sides;i++){
      const a=start+i,b=start+(i+1)%sides;
      if(top)index.push(center,b,a);else index.push(center,a,b);
    }
  }
  const geo=new T.BufferGeometry();
  geo.name='Weathered fieldstone';
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  // Weld the shading across the UV seam while retaining the worn cap edge.
  const normals=geo.attributes.normal,n=new T.Vector3(),m=new T.Vector3();
  for(let row=0;row<profiles.length;row++){
    const a=row*(sides+1),b=a+sides;
    n.fromBufferAttribute(normals,a).add(m.fromBufferAttribute(normals,b)).normalize();
    normals.setXYZ(a,n.x,n.y,n.z);normals.setXYZ(b,n.x,n.y,n.z);
  }
  return geo;
}

// Conservative cutouts around the four photographic silhouettes. Coordinates
// are in each inset atlas cell. The small border keeps narrow stems in mipmaps.
const foliageOutlines = [
  [[.24,0],[.76,0],[.95,.18],[1,.32],[1,.87],[.91,.97],[.82,1],[.18,1],[.10,.97],[0,.71],[0,.18],[.07,.06]],
  [[0,0],[.16,0],[1,.345],[1,.82],[.95,.90],[.69,1],[.48,1],[.23,.90],[.115,.785],[0,.50]],
  [[.19,0],[.87,0],[.956,.03],[1,.15],[1,.87],[.943,1],[.41,1],[.24,.94],[.075,.77],[0,.58],[0,.25],[.042,.14]],
  [[.25,0],[.70,0],[.83,.12],[1,.55],[1,1],[.11,1],[.085,.96],[.085,.27],[.165,.077]]
];
export function foliageCard(cell) {
  const outline=foliageOutlines[cell], pos=[],uv=[],index=[];
  const u0=.008+(cell%2)*.5,v0=.008+(cell<2?.5:0);
  function point(u,v,depth){
    pos.push(u-.5,v-.5,depth);
    uv.push(u0+u*.484,v0+v*.484);
  }
  // A slightly bowed spray takes light from several angles instead of flipping
  // from brilliant to black across a single rigid plane as the player turns.
  point(.53,.54,.065);
  for(const [u,v] of outline) point(u,v,0);
  for(let i=0;i<outline.length;i++) index.push(0,i+1,1+(i+1)%outline.length);
  const geo=new T.BufferGeometry();
  geo.name=['Oak foliage','Bare oak spray','Fern frond','Hanging ivy'][cell];
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}
