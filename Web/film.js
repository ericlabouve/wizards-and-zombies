import * as T from 'three'

// Bake the eight golden-angle contact-shadow offsets into shader constants.
const aoSamples=Array.from({length:8},(_,i)=>{
  const angle=i*2.39996,r=.48+.52*(i+1)/8
  return 'ao+=occluder(p,radius*vec2('+ (Math.cos(angle)*r).toFixed(8)+','+(Math.sin(angle)*r).toFixed(8)+'),center,slope);'
}).join('\n')
const grades=[[.97,1.01,1.06],[1.04,1,.95],[.94,1.025,1.02],[1.02,1.018,1.055],[1.035,1.018,.976]]

// Resolve soft contact shadows and light scatter before the final display transform.
export class Film {
  constructor(renderer, camera) {
    this.renderer=renderer
    this.camera=camera
    // All downstream passes read RGB. Packed floating point keeps HDR
    // highlights and source-alpha blending while halving color storage.
    const gl=renderer.getContext()
    const supported=gl.getInternalformatParameter(gl.RENDERBUFFER,gl.R11F_G11F_B10F,gl.SAMPLES)
    const hdr=supported?.includes(2)
      ? {type:T.HalfFloatType,format:T.RGBFormat,internalFormat:'R11F_G11F_B10F'}
      : {type:T.HalfFloatType}
    this.color=new T.WebGLRenderTarget(1,1,{...hdr,samples:2})
    this.color.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType)
    this.light=new T.WebGLRenderTarget(1,1,{...hdr,depthBuffer:false})
    this.blurBuffer=this.light.clone()
    this.glow=this.light.clone()
    this.scene=new T.Scene()
    this.ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
    const vert='varying vec2 p;void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}'
    const makeBlur=texture=>new T.ShaderMaterial({
      depthTest:false,depthWrite:false,uniforms:{source:{value:texture},pixel:{value:new T.Vector2()}},
      vertexShader:vert,fragmentShader:`
      varying vec2 p;uniform sampler2D source;uniform vec2 pixel;
      void main(){
        vec3 v=texture2D(source,p).rgb*.228;
        v+=(texture2D(source,p+pixel*1.39).rgb+texture2D(source,p-pixel*1.39).rgb)*.308;
        v+=(texture2D(source,p+pixel*3.27).rgb+texture2D(source,p-pixel*3.27).rgb)*.078;
        gl_FragColor=vec4(v,1.);
      }`})
    // Every source pixel contributes to a four-pixel-wide bloom footprint.
    this.filter=new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{
      source:{value:this.color.texture},pixel:{value:new T.Vector2()}
    },vertexShader:vert,fragmentShader:`
      varying vec2 p;uniform sampler2D source;uniform vec2 pixel;
      vec3 extractEnergy(vec2 uv){
        vec3 c=texture2D(source,uv).rgb;
        // A single invalid HDR sample would spread across both blur passes.
        if(any(isnan(c))||any(isinf(c)))return vec3(0.);
        float signal=mix(dot(c,vec3(.2126,.7152,.0722)),max(max(c.r,c.g),c.b),.31);
        float excess=max(signal-.65,0.),energy=excess*excess/(excess+.44);
        return c*(energy/(1.+.19*energy))/max(.001,signal);
      }
      void main(){
        vec2 crosswise=vec2(pixel.x,-pixel.y);
        vec3 sum=extractEnergy(p+pixel)+extractEnergy(p-pixel)+extractEnergy(p+crosswise)+extractEnergy(p-crosswise);
        gl_FragColor=vec4(sum*.25,1.);
      }`})
    this.blurX=makeBlur(this.light.texture)
    this.blurY=makeBlur(this.blurBuffer.texture)
    this.composite=new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{
      world:{value:this.color.texture},depthMap:{value:this.color.depthTexture},glow:{value:this.glow.texture},
      view:{value:new T.Vector2()},nearFar:{value:new T.Vector2(camera.near,camera.far)},grade:{value:new T.Vector3()}
    },vertexShader:vert,fragmentShader:`
      varying vec2 p;
      uniform sampler2D world,depthMap,glow;
      uniform vec2 view,nearFar;
      uniform vec3 grade;
      float dist(vec2 uv){float d=texture2D(depthMap,uv).x;return nearFar.x*nearFar.y/(nearFar.y-d*(nearFar.y-nearFar.x));}
      float occluder(vec2 uv,vec2 off,float center,vec2 slope){
        // Subtract the screen-space depth change expected on a flat slab.
        float delta=center-dist(uv+off)+clamp(dot(slope,off),-.16,.16);
        return smoothstep(.027,.21,delta)*(1.-smoothstep(.33,1.03,delta));
      }
      void main(){
        const vec3 luma=vec3(.2126,.7152,.0722);
        vec3 col=max(vec3(0.),texture2D(world,p).rgb);
        float lum=dot(col,luma),peak=max(max(col.r,col.g),col.b);
        float ao=0.;
        float deviceDepth=texture2D(depthMap,p).x;
        float center=nearFar.x*nearFar.y/(nearFar.y-deviceDepth*(nearFar.y-nearFar.x));
        vec2 slope=vec2(dFdx(center),dFdy(center))*view;
        if(deviceDepth<.999999&&lum<1.85){
          vec2 radius=vec2(view.y/view.x,1.)*clamp(.11/max(center,1.),.002,.024);
          ${aoSamples}
        }
        float occlusion=ao*.029*mix(.50,1.,smoothstep(.018,.16,lum));
        col*=1.-occlusion*(1.-smoothstep(.76,1.85,lum));
        col*=1.+.07*(1.-smoothstep(.016,.17,lum));
        col+=texture2D(glow,p).rgb*mix(.25,.095,smoothstep(.65,2.4,peak));
        col*=mix(grade,vec3(1.),.78*smoothstep(.83,2.7,peak));
        float chroma=(peak-min(min(col.r,col.g),col.b))/max(peak,.001);
        col=mix(vec3(dot(col,luma)),col,mix(.94,1.,smoothstep(.26,.74,chroma)));
        // Give the display transform headroom in the bright coloured core.
        col/=1.+.075*max(peak-1.5,0.)*smoothstep(.24,.78,chroma);
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        // Fixed screen-space dither breaks up 8-bit bands in dark fog.
        float noise=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
        gl_FragColor.rgb+=vec3((noise-.5)/255.);
      }`})
    // Clipping this oversized triangle covers the complete target with continuous UVs.
    const screen=new T.BufferGeometry()
    screen.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
    screen.setAttribute('uv',new T.Float32BufferAttribute([0,0,2,0,0,2],2))
    this.screenMesh=new T.Mesh(screen,this.blurX)
    this.screenMesh.frustumCulled=false;this.scene.add(this.screenMesh)
    this.grade=-1
  }
  size(w,h){
    this.color.setSize(w,h)
    // Exact 2:1 footprints keep thin beams from falling between rows at
    // odd drawing-buffer sizes, including the laptop’s 900-pixel viewport.
    const glowWidth=Math.max(1,Math.ceil(w/8)),glowHeight=Math.max(1,Math.ceil(h/8))
    this.light.setSize(2*glowWidth,2*glowHeight)
    this.blurBuffer.setSize(glowWidth,glowHeight)
    this.glow.setSize(glowWidth,glowHeight)
    this.filter.uniforms.pixel.value.set(1/w,1/h)
    this.blurX.uniforms.pixel.value.set(2.25/this.light.width,0)
    this.blurY.uniforms.pixel.value.set(0,2.25/this.light.height)
    this.composite.uniforms.view.value.set(w,h)
  }
  draw(scene,index,camera=this.camera){
    const r=this.renderer
    r.setRenderTarget(this.color);r.render(scene,camera)
    r.setRenderTarget(this.light);this.screenMesh.material=this.filter
    r.render(this.scene,this.ortho)
    r.setRenderTarget(this.blurBuffer);this.screenMesh.material=this.blurX
    r.render(this.scene,this.ortho)
    r.setRenderTarget(this.glow);this.screenMesh.material=this.blurY
    r.render(this.scene,this.ortho)
    r.setRenderTarget(null);this.screenMesh.material=this.composite
    if(this.grade!==index){
      this.composite.uniforms.grade.value.fromArray(grades[index]||grades[0])
      this.grade=index
    }
    r.render(this.scene,this.ortho)
  }
}

// A small, prefiltered copy of the far scenery supplies reflections on iron and wet stone.
export function bakeReflections(renderer,scene,panorama) {
  if(!panorama?.image||!renderer.extensions.has('EXT_color_buffer_float'))return null
  const surface=document.createElement('canvas')
  surface.width=512;surface.height=256
  const ctx=surface.getContext('2d')
  ctx.drawImage(panorama.image,0,0,surface.width,surface.height)
  const source=new T.CanvasTexture(surface)
  source.mapping=T.EquirectangularReflectionMapping
  source.colorSpace=T.SRGBColorSpace
  const filter=new T.PMREMGenerator(renderer)
  const map=filter.fromEquirectangular(source)
  scene.environment=map.texture;scene.environmentIntensity=.34
  source.dispose();filter.dispose()
  return map
}
