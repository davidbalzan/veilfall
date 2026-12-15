import * as T from 'three'
import { waterline } from './landscape.js'

// Draw only the wet portion of the height field. Interpolated riverbed depth
// follows even the narrow inlets, including the shallows under the bridges.
export function river(scene, field, act, lib) {
  const { cols, rows, elevation, halfX, halfZ, bridgeShade } = field
  const g = new T.PlaneGeometry(halfX * 2, halfZ * 2, cols - 1, rows - 1)
  g.rotateX(-Math.PI / 2)
  const indices = []
  for (let i = 0; i < g.index.count; i += 3) {
    const [a, b, c] = g.index.array.subarray(i, i + 3)
    if (Math.min(elevation[a], elevation[b], elevation[c]) <= waterline) indices.push(a, b, c)
  }
  g.setIndex(indices)
  g.setAttribute('bed', new T.BufferAttribute(elevation, 1))
  g.setAttribute('shade', new T.BufferAttribute(bridgeShade, 1))
  const m = new T.ShaderMaterial({
    uniforms: {
      clock: { value: 0 },
      biome: { value: act },
      ripples: { value: lib['rock-normal.jpg'] },
      sky: { value: lib.hdr },
    },
    vertexShader: `
    varying vec3 world; varying vec2 uvEdge;
    varying float depth,light;
    attribute float bed,shade;
    void main(){
      vec4 p=modelMatrix*vec4(position,1.);
      world=p.xyz;uvEdge=uv;
      depth=p.y-bed;
      light=shade;
      gl_Position=projectionMatrix*viewMatrix*p;
    }`,
    fragmentShader: `
    varying vec3 world; varying vec2 uvEdge;
    varying float depth,light;
    uniform float clock;
    uniform int biome;
    uniform sampler2D ripples,sky;
    vec2 cellId(vec2 p){
      vec2 h=vec2(dot(p,vec2(123.4,345.12)),dot(p,vec2(542.1,309.92)));
      return fract(sin(h)*43758.54);
    }
    float fracture(vec2 p){
      vec2 i=floor(p),f=fract(p);
      float near=3.,next=3.;
      for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){
        vec2 o=vec2(float(x),float(y));
        float d=distance(o+cellId(i+o),f);
        next=min(next,max(near,d));near=min(near,d);
      }
      return next-near;
    }
    void main(){
      vec2 p=world.xz;
      float t=clock*(biome==2?.25:1.);
      vec2 waveA=texture2D(ripples,p*vec2(.073,.123)-vec2(.002,.047)*t).xy-.5;
      vec2 waveB=texture2D(ripples,p.yx*vec2(.23,.115)+vec2(-.024,.012)*t+waveA*.044).xy-.5;
      vec2 wave=waveA+waveB*.67;
      vec3 eye=normalize(cameraPosition-world);
      vec3 up=normalize(vec3(wave.x*.44,1.,wave.y*.47));
      vec3 reflected=reflect(-eye,up);
      vec2 polar=vec2(atan(reflected.z,reflected.x)*.15915494+.5,asin(clamp(reflected.y,-1.,1.))*.31830989+.5);
      vec3 skyLight=min(vec3(.48),textureLod(sky,polar,4.).rgb);
      float fresnel=pow(1.-clamp(dot(up,eye),0.,1.),3.);
      float deep=smoothstep(.0,.54,depth+wave.x*.14);
      float crest=sin(45.*depth+wave.y*12.-t*3.);
      float foam=(1.-smoothstep(.0,.18,depth))*(.25+.75*smoothstep(-.4,.85,crest+wave.x));
      vec3 pool=biome==1?vec3(.012,.053,.1):vec3(.003,.051,.056);
      vec3 shore=biome==1?vec3(.16,.38,.43):vec3(.062,.21,.156);
      vec3 color=mix(shore,pool,deep);
      float glint=pow(max(0.,dot(reflected,normalize(vec3(-.44,.68,-.65)))),98.);
      color+=(skyLight*vec3(.23,.36,.45)+vec3(.042,.083,.11))*(.26+1.48*fresnel);
      color+=foam*vec3(.25,.36,.33)+glint*vec3(.85,.59,.31);
      if(biome==2){
        vec2 shifted=p*1.14+wave*.21+vec2(.07,t*.13)+sin(p.yx*2.36+t)*.086;
        float cracks=fracture(shifted);
        float heat=exp(-cracks*6.4)+foam*.47;
        vec3 crust=mix(vec3(.066,.008,.003),vec3(.62,.023,.004),clamp(.65+waveA.y-cracks,0.,1.));
        color=crust+vec3(2.4,.36,.014)*heat*heat+vec3(1.,.51,.06)*pow(heat,8.);
      }
      float fade=smoothstep(.02,.2,min(min(uvEdge.x,1.-uvEdge.x),min(uvEdge.y,1.-uvEdge.y)));
      gl_FragColor=vec4(color*light*(.045+.955*fade),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  })
  const mesh = new T.Mesh(g, m)
  mesh.position.y = waterline
  scene.add(mesh)
  return (t) => (m.uniforms.clock.value = t)
}
