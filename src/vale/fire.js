import * as T from 'three'
// Two octaves of drifting noise shear each plume, with a bright core and a
// separate amber edge. Sprite billboards face the camera throughout an orbit.
export function flame(parent, x, y, z, offset) {
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { t: { value: 0 } },
    vertexShader: `
    varying vec2 vUv;
    void main(){
      vUv=uv;
      vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.);
      gl_Position=projectionMatrix*(c+vec4(position.xy,0.,0.));
    }`,
    fragmentShader: `
    varying vec2 vUv;
    uniform float t;
    float hash(vec2 p){return fract(sin(dot(p,vec2(113.41,77.13)))*13758.64);}
    float noise(vec2 p){
      vec2 i=floor(p),f=fract(p);
      f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
                 mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.)),f.x),f.y);
    }
    void main(){
      vec2 p=vUv;
      vec2 q=vec2(p.x*4.,p.y*2.7-t*1.9);
      float n=noise(q)*.65+noise(q*2.3)*.35;
      float x=(p.x-.5)*2.+sin(t*3.+p.y*4.)*.18*p.y+(n-.5)*.8*p.y;
      float f=1.-length(vec2(x*1.35,p.y*1.27+.11))+(n-.5)*.84;
      float a=smoothstep(.04,.31,f)*smoothstep(0.,.07,p.y)*(1.-smoothstep(.72,.99,p.y));
      vec3 color=mix(vec3(1.,.11,.008),vec3(1.,.7,.14),smoothstep(.1,.45,f));
      gl_FragColor=vec4(mix(color,vec3(1.,.99,.74),smoothstep(.4,.83,f)),a);
    }`,
  })
  const plane = new T.Mesh(new T.PlaneGeometry(1.05, 1.3), mat)
  plane.position.set(x, y + 0.58, z)
  parent.add(plane)
  return (time) => {
    mat.uniforms.t.value = time + offset
  }
}
