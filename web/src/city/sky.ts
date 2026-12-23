import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';

export const SUN = new THREE.Vector3(0.215, -0.018, -0.975).normalize();
export const HORIZON = new THREE.Color('#a8587f');

const c = (hex: string) => new THREE.Color(hex);
/** Shared by the sky and the river, so both change together with the time of day. */
export const skyUniforms = {
  uTop: { value: c('#140b2e') },
  uMid: { value: c('#5a2f9e') },
  uLow: { value: c('#e0708a') },
  uSun: { value: c('#ffc08a') },
  uSunDir: { value: SUN.clone() },
  uDeep: { value: c('#1a0f3d') },
  uMoonDir: { value: new THREE.Vector3(0, -1, 0) }, uCloud: { value: 0 }, uDark: { value: 0 }, uClock: { value: 0 },
};
const SKY_GLSL = /* glsl */ `
  uniform vec3 uTop, uMid, uLow, uSun, uSunDir;
  vec3 skyAt(vec3 d){
    float h = max(d.y + .055, 0.); // the water ends a little below eye level
    float toward = dot(normalize(d.xz + 1e-5), normalize(uSunDir.xz)) * .5 + .5;
    vec3 low = mix(mix(uMid, uLow, .35), uLow, pow(toward, 2.));
    low = mix(low, uSun, pow(toward, 26.) * .8);
    vec3 col = mix(low, uMid, smoothstep(0., .1, h));
    return mix(col, uTop, smoothstep(.05, .34, h));
  }`;

export function makeSky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyUniforms,
    vertexShader: `varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }`,
    fragmentShader: `varying vec3 vDir; uniform vec3 uMoonDir; uniform float uCloud, uDark, uClock; ${SKY_GLSL}
      float hash(vec3 p){ return fract(sin(dot(p, vec3(12.99, 78.23, 37.72))) * 43758.55); }
      float h2(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.55); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
      float puff(vec2 p){ return noise(p)*.5 + noise(p*2.1+7.)*.27 + noise(p*4.3+3.)*.15 + noise(p*8.7)*.08; }
      void main(){
        vec3 d = normalize(vDir);
        vec3 col = skyAt(d);
        float s = dot(d, uSunDir);
        col += uSun * smoothstep(.99915, .99925, s) * .9 + uSun * pow(max(s, 0.), 420.) * .3;
        vec3 cell = floor(d * 130.);
        float seed = hash(cell);
        float star = step(mix(.9975, .982, uDark), seed) * smoothstep(mix(.18, -.05, uDark), mix(.5, .1, uDark), d.y);
        star *= mix(1., .55 + .45 * sin(uClock * 1.6 + seed * 9000.), uDark);
        star *= smoothstep(.45, .1, length(fract(d * 130.) - .5));
        col += star * mix(.9, 1.5, uDark);
        if (uDark > 0.) { // the moon, with a soft ring and a few darker plains
          float m = dot(d, uMoonDir); vec2 q = (d.xy - uMoonDir.xy) * 60.;
          float plain = smoothstep(.52, .7, noise(q * 1.6 + 4.)) * .22;
          col = mix(col, vec3(1.05, 1., 1.12) * (1. - plain), smoothstep(.99945, .99953, m));
          col += vec3(.42, .38, .85) * (pow(max(m, 0.), 900.) * .42 + pow(max(m, 0.), 90.) * .16) * uDark;
        }
        if (uCloud > 0.) {
          vec2 q = vec2(atan(d.x, -d.z) * 9. + uClock * .012, d.y * 34.);
          float n = puff(q), lit = puff(q + vec2(.12, .45));
          float cover = smoothstep(.5, .62, n) * smoothstep(-.045, .0, d.y) * (1. - smoothstep(.22, .5, d.y));
          col = mix(col, mix(vec3(.80, .80, 1.), vec3(1.02, 1., 1.), smoothstep(-.06, .12, n - lit)), cover * uCloud * .9);
        }
        gl_FragColor = vec4(col, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 24), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return mesh;
}

/** The river. With `mirror` it reflects the city; without, only the sky. */
export function makeWater(mirror: boolean, size: number) {
  const geo = new THREE.CircleGeometry(700, 48);
  const shader = {
    name: 'River',
    uniforms: {
      color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null },
      uTime: { value: 0 }, ...skyUniforms,
    },
    vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vWorld;
      void main(){ vUv = textureMatrix * vec4(position,1.); vWorld = (modelMatrix * vec4(position,1.)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime; uniform vec3 uDeep; varying vec4 vUv; varying vec3 vWorld; ${SKY_GLSL}
      vec2 ripple(vec2 p){
        float a = sin(p.x*.55 + uTime*.7) + sin(p.y*.9 - uTime*.9 + p.x*.25) + .6*sin((p.x+p.y)*1.7 + uTime*1.3);
        float b = sin(p.y*.6 + uTime*.6) + sin(p.x*.8 + uTime*.8 - p.y*.35) + .6*sin((p.x-p.y)*1.9 - uTime*1.1);
        return vec2(a, b);
      }
      void main(){
        vec3 v = normalize(vWorld - cameraPosition);
        float dist = length(vWorld - cameraPosition);
        vec2 r = ripple(vWorld.xz) * smoothstep(420., 40., dist);
        vec3 n = normalize(vec3(r.x*.018, 1., r.y*.03));
        vec3 sky = skyAt(normalize(reflect(v, n)));
        #ifdef MIRROR
          vec4 uvp = vUv; uvp.xy += r * vec2(.0035, .007) * uvp.w;
          vec3 refl = texture2DProj(tDiffuse, uvp).rgb;
        #else
          vec3 refl = sky;
        #endif
        float f = .30 + .62 * pow(1. - max(dot(-v, n), 0.), 2.2);
        vec3 col = mix(uDeep, refl, f);
        col = mix(col, skyAt(vec3(v.x, -.055, v.z)), 1. - exp(-pow(dist * .0033, 2.4)));
        gl_FragColor = vec4(col, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  };
  let mesh: THREE.Mesh;
  if (mirror) {
    const r = new Reflector(geo, { textureWidth: size, textureHeight: size, clipBias: 0.02, multisample: 0, shader });
    (r.material as THREE.ShaderMaterial).defines = { MIRROR: 1 };
    Object.assign((r.material as THREE.ShaderMaterial).uniforms, skyUniforms); // the mirror copies its settings; share them again
    mesh = r;
  } else {
    shader.uniforms.textureMatrix = { value: new THREE.Matrix4() } as never;
    mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial(shader));
  }
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = -2.2;
  return { mesh, tick: (t: number) => { (mesh.material as THREE.ShaderMaterial).uniforms.uTime.value = t; } };
}
