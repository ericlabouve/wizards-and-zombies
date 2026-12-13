import * as T from 'three'
import {lightGrip} from './gripLight.js'
import shape from './Art/grasp.json'
import skinUrl from './Art/grasp-skin.jpg'
import reliefUrl from './Art/grasp-relief.jpg'
import {embeddedBytes} from './embeddedBytes.js'

const molds=[],nails=[],finishes=new Map(),polishes=new Map()
let atlas,relief
// Dimensions are relative to the jointed source hand. Keep Orren’s
// broader silhouette and give each wizard an individual hand and finish.
const profiles=[
  {skin:0xfde0ce,span:.845,depth:.80,relief:.15,nail:0xffdbcc,extension:.00235},
  {skin:0xbd9882,span:1,depth:1,relief:.27,nail:0xd79c86,extension:0},
  {skin:0xd3b28b,span:.88,depth:.83,relief:.19,nail:0xf8c3b1,extension:.00215},
  {skin:0xd8b19a,span:.84,depth:.79,relief:.16,nail:0xeec5b2,extension:.0025}
]
const linear=Float32Array.from({length:256},(_,i)=>T.ColorManagement.toWorkingColorSpace(new T.Color().setRGB(i/255,0,0),T.SRGBColorSpace).r)
const unpack=(src,Type,scale)=>Float32Array.from(new Type(embeddedBytes(src).buffer),x=>x*scale)
const colors=src=>Float32Array.from(embeddedBytes(src),n=>linear[n])

export const graspWrist=broad=>new T.Vector3(...shape.hands[broad?1:0].wrist)

// Y follows the shaft. Narrow the finger rows along it and taper only
// flesh outside the contact cylinder. Blend back into the forearm
// around the existing wrist anchor to preserve the cuff seams. Apply
// this once to both skin and nails, including their authored seam normals.
function fitHand(g,index,profile){
  if(!index && profile.span===1)return
  const {position,normal}=g.attributes
  // A slightly wider zone stays fixed near the flared ends of the focus.
  const core=index ? .0144 : .015
  const [wx,wy,wz]=shape.hands[index].wrist
  const wristRadius=Math.hypot(wx,wz),span=wristRadius-.033
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
    const r=Math.sqrt(x*x+z*z)
    if(r<.0001||r>=wristRadius+.024)continue
    const t=T.MathUtils.clamp((r-.033)/span,0,1)
    const w=1-t*t*(3-2*t),slope=-6*t*(1-t)/span
    const sleeve=T.MathUtils.clamp((r-wristRadius)/.024,0,1)
    const cuff=1-sleeve*sleeve*(3-2*sleeve)
    const cuffSlope=-6*sleeve*(1-sleeve)/.024
    // Taper around the actual wrist centre rather than the handle as
    // the palm reaches the cuff, leaving the sleeve attachment in place.
    const narrow=index ? 0 : (1-profile.depth)*.76
    const wrist=narrow*(1-w)*cuff
    const wristSlope=narrow*((1-w)*cuffSlope-slope*cuff)
    const pad=Math.max(0,r-core)
    const lateral=1-(1-profile.depth)*w*pad/r
    const axial=1-(1-profile.span)*w-wrist
    position.setXYZ(i,x*lateral,y-(1-profile.span)*w*(y-.005)-wrist*(y-wy),z*lateral)

    // Inverse transpose of the taper in radial, tangent and axial axes.
    const ux=x/r,uz=z/r,nx=normal.getX(i),nz=normal.getZ(i)
    const dr=pad>0?1-(1-profile.depth)*(w+pad*slope):1
    const dy=(profile.span-1)*slope*(y-.005)-wristSlope*(y-wy)
    const up=normal.getY(i)/axial
    const radial=(ux*nx+uz*nz-dy*up)/dr,tangent=(ux*nz-uz*nx)/lateral
    normal.setXYZ(i,ux*radial-uz*tangent,up,uz*radial+ux*tangent)
  }
  if(index)fitFocusWrist(position,normal,profile)
  g.normalizeNormals()
}

// Shape the wrist cross section across the base of the hand, without
// moving the wrist centre. Carry the slope through the seam normals.
function fitFocusWrist(position,normal,profile){
  const wrist=graspWrist(true)
  // Local centreline from the joint into the heel of the palm.
  const axis=new T.Vector3(-.21,.59,-.78).normalize()
  const width=.022,amount=.115+(1-profile.depth)*1.26
  const offset=new T.Vector3(),n=new T.Vector3()
  for(let i=0;i<position.count;i++){
    offset.fromBufferAttribute(position,i).sub(wrist)
    const t=offset.dot(axis)
    const falloff=(t-.022)/width
    const pinch=amount*Math.exp(-falloff*falloff)
    const scale=1-pinch,slope=2*falloff*pinch/width
    offset.addScaledVector(axis,-t)
    n.fromBufferAttribute(normal,i)
    const along=n.dot(axis)
    n.addScaledVector(axis,-along).divideScalar(scale)
    n.addScaledVector(axis,along-slope*n.dot(offset))
    normal.setXYZ(i,n.x,n.y,n.z)
    offset.multiplyScalar(scale).addScaledVector(axis,t).add(wrist)
    position.setXYZ(i,offset.x,offset.y,offset.z)
  }
}

// The generator samples each nail from cuticle to tip on a 15 × 13
// grid. Shape each free edge in the fitted finger's local frame so it
// follows the pose and scales with the nail, including the little finger.
function finishNails(g,index,extension){
  const {position,normal,color,uv}=g.attributes
  const columns=15,rows=13,half=(columns-1)/2
  // On the wand the thumb rolls behind the grip. A raised thumbnail
  // would show through the shaft at the web. Keep just the skin there.
  if(!index)g.setIndex(new T.BufferAttribute(g.index.array.filter(i=>i>=columns*rows),1))
  const point=new T.Vector3(),n=new T.Vector3()
  for(let base=0;base<position.count;base+=columns*rows){
    const at=(row,col=half)=>new T.Vector3().fromBufferAttribute(position,base+row*columns+col)
    const mid=at(6),end=at(12)
    const forward=at(9).sub(at(2)).normalize()
    const across=at(6,14).sub(at(6,0))
    const width=across.length()*.45
    across.addScaledVector(forward,-across.dot(forward)).normalize()
    const up=new T.Vector3().crossVectors(across,forward)
    if(up.dot(n.fromBufferAttribute(normal,base+6*columns+half))<0)up.negate()
    const length=mid.distanceTo(end)*2,reach=end.sub(mid).dot(forward)
    const offset=new T.Vector3()
    const overhang=extension*Math.min(1,width/.004)
    // Work from the tip back so a short trim can sample the untouched
    // preceding row and stay flush against the rounded fingertip.
    for(let row=rows-1;row>=0;row--)for(let col=0;col<columns;col++){
      const i=base+row*columns+col,u=col/half-1,t=row/(rows-1)
      const oval=1-u*u,tip=T.MathUtils.smoothstep(t,.55,1)
      point.fromBufferAttribute(position,i)
      n.fromBufferAttribute(normal,i)
      if(extension){
        // Leave a nearly straight leading edge with eased corners.
        const corner=u**6
        offset.copy(point).sub(mid)
        const advance=overhang+reach-offset.dot(forward)
        const delta=advance-(1-t)*length-width*(.07*u*u+.20*corner)
        point.addScaledVector(forward,tip*delta)
          .addScaledVector(across,tip*(width*u*(1-.06*corner)-offset.dot(across)))
          .addScaledVector(up,tip*(.00048-.0002*u*u))
        n.lerp(up,.67*tip).addScaledVector(across,.34*u).addScaledVector(forward,.11*(2*t-1))
      }else if(tip>0){
        const trim=tip*(.85+.12*u*u)
        point.lerp(offset.fromBufferAttribute(position,i-columns),trim)
        n.lerp(offset.fromBufferAttribute(normal,i-columns),trim)
      }
      point.addScaledVector(n,.00032*oval*Math.sin(Math.PI*t))
      position.setXYZ(i,point.x,point.y,point.z)
      n.normalize()
      normal.setXYZ(i,n.x,n.y,n.z)
      // A small, neutral patch of the same atlas carries fine grain.
      // Let the nail geometry define the pink bed and translucent rim
      // instead of inheriting a second tip and cuticle from the skin.
      uv.setXY(i,.301+.005*u,.705+.012*(t-.5))
      const edge=extension ? T.MathUtils.smoothstep(t,.87,.98) : .75*T.MathUtils.smoothstep(t,.87,1)
      const bed=.56+.38*oval
      const cuticle=.48+.52*T.MathUtils.smoothstep(t,0,.29)
      // A soft transition between the vascular bed and the paler tip.
      const crescent=Math.exp(-81*(t-.16)**2)*oval
      const shade=(.64+.27*color.getX(i))*bed*cuticle*(.91+.15*t+.14*crescent)
      color.setXYZ(i,shade*(1+.50*edge),shade*(.93+1.04*edge),shade*(.95+1.06*edge))
    }
  }
}

function skinGeometry(index,key,profile){
  if(molds[key])return molds[key]
  const pose=shape.hands[index],g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(unpack(pose.position,Int16Array,.00001),3))
  g.setAttribute('normal',new T.BufferAttribute(unpack(pose.normal,Int8Array,1/127),3))
  g.setAttribute('uv',new T.BufferAttribute(unpack(shape.uv,Uint16Array,1/65535),2))
  g.setAttribute('color',new T.BufferAttribute(colors(shape.pigment),3))
  g.setAttribute('contactShade',new T.BufferAttribute(embeddedBytes(pose.shade),1,true))
  g.setIndex(new T.BufferAttribute(new Uint16Array(embeddedBytes(shape.indices).buffer),1))
  fitHand(g,index,profile)
  molds[key]=g
  return g
}
function nailGeometry(index,key,profile){
  if(nails[key])return nails[key]
  const surface=shape.hands[index].nails,g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(unpack(surface.position,Int16Array,.00001),3))
  g.setAttribute('normal',new T.BufferAttribute(unpack(surface.normal,Int8Array,1/127),3))
  g.setAttribute('color',new T.BufferAttribute(colors(surface.colors),3))
  g.setAttribute('uv',new T.BufferAttribute(unpack(surface.uv,Uint16Array,1/65535),2))
  g.setIndex(new T.BufferAttribute(new Uint16Array(embeddedBytes(surface.indices).buffer),1))
  fitHand(g,index,profile)
  finishNails(g,index,profile.extension)
  nails[key]=g
  return g
}
export function graspSkin(hero,broad,schoolColor){
  if(!atlas&&typeof document!=='undefined'){
    const loader=new T.TextureLoader()
    atlas=loader.load(skinUrl);atlas.colorSpace=T.SRGBColorSpace;atlas.anisotropy=8
    relief=loader.load(reliefUrl);relief.anisotropy=8
  }
  const index=Number(broad),key=hero*2+index,profile=profiles[hero]
  if(!finishes.has(key)){
    const mat=new T.MeshStandardMaterial({map:atlas??null,normalMap:relief??null,normalScale:new T.Vector2(profile.relief,profile.relief),color:profile.skin,roughness:.60,metalness:0})
    const tint=new T.Color(schoolColor)
    mat.onBeforeCompile=shader=>{
      shader.uniforms.gripInk={value:tint}
      shader.vertexShader='attribute float contactShade;varying float gripAO;varying vec3 graspPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ngraspPoint=position;gripAO=contactShade;')
      shader.fragmentShader='varying vec3 graspPoint;varying float gripAO;uniform vec3 gripInk;\n'+shader.fragmentShader
        .replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=mix(.09,1.,gripAO*gripAO);')
        .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
          #ifdef USE_NORMALMAP_TANGENTSPACE
            // Second scale of skin relief sampled from the inner palm.
            // Keep texture gradients continuous across the wrapped patch.
            vec2 fineUV=vNormalMapUv*vec2(4.8,5.4);
            vec2 pore=textureGrad(normalMap,vec2(.25,.36)+.16*fract(fineUV/.16),
              dFdx(fineUV),dFdy(fineUV)).rg-.5;
            normal=normalize(normal+tbn*vec3(pore*(3.52*normalScale.x),0.));
            diffuseColor.rgb*=clamp(1.+8.5*normalScale.x*pore.y,.75,1.22);
          #endif`)
        .replace('#include <opaque_fragment>',`
          // A broad, soft reflection over curved knuckles and finger pads.
          vec3 eye=normalize(vViewPosition);
          vec3 sky=vec3(-.24,.91,.34);
          float facing=max(0.,dot(normal,normalize(eye+sky)));
          float grazing=1.-clamp(dot(normal,eye),0.,1.);
          float sheen=.033*pow(facing,24.)+.035*grazing*grazing*max(0.,dot(normal,sky));
          outgoingLight+=vec3(1.,.91,.78)*sheen*gripAO;
          #include <opaque_fragment>`)
        .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
          vec3 d=graspPoint-vec3(0.,${broad?'.139':'.315'},0.);
          float nearLamp=1./(1.+160.*dot(d,d));
          totalEmissiveRadiance+=diffuseColor.rgb*gripAO*(vec3(.026,.017,.012)+.29*gripInk*nearLamp);`)
    }
    mat.customProgramCacheKey=()=>broad?'grasp-focus':'grasp-wand'
    lightGrip(mat,'skin');finishes.set(key,mat)
  }
  if(!polishes.has(hero)){
    const nailMat=new T.MeshStandardMaterial({map:atlas??null,color:profile.nail,vertexColors:true,roughness:profile.extension ? .33 : .48})
    nailMat.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
          vec3 reflection=reflect(-normalize(vViewPosition),normal);
          // A narrow, soft sky reflection follows the transverse arch.
          float band=reflection.y-.48;
          float gloss=exp(-band*band*${profile.extension?'48.':'19.'});
          outgoingLight+=vec3(1.,.92,.85)*gloss*max(0.,reflection.x)*${profile.extension?'.16':'.070'};
          #include <opaque_fragment>`)
    }
    nailMat.customProgramCacheKey=()=>profile.extension?'filed':'trimmed'
    lightGrip(nailMat,'nail');polishes.set(hero,nailMat)
  }
  const mesh=new T.Mesh(skinGeometry(index,key,profile),finishes.get(key))
  mesh.name='Sculpted hand';mesh.frustumCulled=false
  const nailBed=new T.Mesh(nailGeometry(index,key,profile),polishes.get(hero));nailBed.name='Nail beds';nailBed.frustumCulled=false
  mesh.add(nailBed)
  return mesh
}
