import * as T from 'three'

// One shared linear-light pass for travel and combat. Only pixels outside the
// focus band need the spiral aperture samples. DOM labels stay full resolution.
export function miniatureLens(renderer) {
  const resolution = new T.Vector2()
  const hdr = renderer.extensions.has('EXT_color_buffer_float')
  const uniforms = {
    image: { value: null },
    resolution: { value: resolution },
    radius: { value: 0 },
    lite: { value: false },
    focus: { value: 0 },
  }
  const material = new T.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: `
    varying vec2 coord;
    void main(){coord=uv; gl_Position=vec4(position.xy,0.,1.);}
   `,
    fragmentShader: `
    varying vec2 coord;
    uniform sampler2D image;
    uniform vec2 resolution;
    uniform float radius;
    uniform bool lite;
    uniform float focus;
    void main(){
      vec3 color=texture2D(image,coord).rgb;
      float distanceFromBand=abs(coord.y-.515+.045*(coord.x-.5));
      float coc=mix(smoothstep(.145,.535,distanceFromBand),1.25,focus)*radius;
      if(coc>.45){
        float lod=max(0.,log2(coc*.36));
        float weight=1.;
        int count=lite?10:24;
        vec2 ray=vec2(1.,0.);
        for(int i=0;i<24;i++){
          if(i>=count)break;
          ray=mat2(-.73737,.67549,-.67549,-.73737)*ray;
          vec2 offset=ray*sqrt((float(i)+.5)/float(count))*coc/resolution;
          vec3 sampleLight=textureLod(image,coord+offset,lod).rgb;
          float w=1.+min(2.4,dot(sampleLight,vec3(.2126,.7152,.0722))*.85);
          color+=sampleLight*w;
          weight+=w;
        }
        color/=weight;
      }
      color=mix(color, color*vec3(.09,.145,.19) + vec3(.002,.005,.009), focus);
      gl_FragColor=vec4(color,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
   `,
  })
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), material)
  quad.frustumCulled = false
  const lensCamera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  let target
  return (scene, camera, enabled, sampleCount, overhead = false, focus = 0) => {
    const low = sampleCount === 0
    const blur = enabled && !overhead
    if (!blur && !focus) {
      if (!enabled && target) {
        target.dispose()
        target = null
      }
      renderer.render(scene, camera)
      return
    }
    renderer.getDrawingBufferSize(resolution)
    const samples = Math.min(sampleCount, renderer.capabilities.maxSamples)
    if (!target || target.samples !== samples) {
      target?.dispose()
      target = new T.WebGLRenderTarget(resolution.x, resolution.y, {
        type: hdr ? T.HalfFloatType : T.UnsignedByteType,
        samples,
        generateMipmaps: true,
        minFilter: T.LinearMipmapLinearFilter,
      })
      uniforms.image.value = target.texture
    }
    target.setSize(resolution.x, resolution.y)
    uniforms.focus.value = focus
    uniforms.radius.value = blur ? Math.min(low ? 5 : 12, resolution.y * 0.01) : 0
    uniforms.lite.value = low
    renderer.setRenderTarget(target)
    renderer.render(scene, camera)
    renderer.setRenderTarget(null)
    renderer.render(quad, lensCamera)
  }
}
