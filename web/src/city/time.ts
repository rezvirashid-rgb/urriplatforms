import * as THREE from 'three';
import type { Materials } from './kit';
import { skyUniforms, SUN } from './sky';
import { Kit } from './kit';

export type Time = 'day' | 'dusk' | 'night';
/** Position on the dial. Day to night always passes through sunset. */
export const DIAL: Record<Time, number> = { day: 0, dusk: 1, night: 2 };

/** Colours are hex; everything else is a plain number or a list of numbers. */
const LOOKS = {
  top: ['#3f68e6', '#140b2e', '#04030f'], mid: ['#79aaff', '#5a2f9e', '#150e3f'], low: ['#ffd6cb', '#e0708a', '#40277c'],
  sun: ['#fff0d4', '#ffc08a', '#5b3fa6'], deep: ['#2f5fd0', '#1a0f3d', '#080520'], fog: ['#bcc6fb', '#a8587f', '#241853'],
  hemiSky: ['#eef1ff', '#cdbcff', '#6f78dc'], hemiGround: ['#c8a4dc', '#7a4a86', '#2f1c5e'],
  key: ['#fff1d6', '#ffa070', '#a8b6ff'], fill: ['#dfe3ff', '#c3b6ff', '#8378e6'],
} as const;
const LEVELS = {
  hemi: [1.65, 2.1, 1.35], key: [4.9, 5.2, 1.7], fill: [0.9, 1.7, 0.75], haze: [0.0012, 0.0024, 0.0021],
  exposure: [1, 1.02, 1.06], bloom: [0.1, 0.34, 0.46], glow: [0.82, 1, 1.12], cloud: [1, 0, 0], dark: [0, 0, 1],
} as const;
const KEY_AT = [[-58, 92, 46], [-62, 46, -52], [-40, 78, -30]].map(([x, y, z]) => new THREE.Vector3(x, y, z));
const PANE = [[0.6, 0.78, 1.06], [1, 1, 1], [1.24, 1.16, 1.06]].map(([r, g, b]) => new THREE.Color(r, g, b));

const looks = Object.fromEntries(Object.entries(LOOKS).map(([k, v]) => [k, v.map((h) => new THREE.Color(h))])) as Record<keyof typeof LOOKS, THREE.Color[]>;
const step = THREE.MathUtils.smoothstep;

export interface Rig { renderer: THREE.WebGLRenderer; fog: THREE.FogExp2; hemi: THREE.HemisphereLight; key: THREE.DirectionalLight; fill: THREE.DirectionalLight; mats: Materials }

export function makeTime(rig: Rig) {
  const group = new THREE.Group();

  // Three balloons that go up in the daytime
  const spots = [[-52, 44, -96, 1.25, '#4902bc'], [58, 45, -74, 1, '#f97171'], [92, 38, -30, 0.8, '#ffc83d']] as const;
  const balloons = spots.map(([x, y, z, s, color]) => {
    const k = new Kit();
    for (let i = 0; i < 12; i++) {
      k.solid(new THREE.SphereGeometry(4, 3, 12, (i / 12) * Math.PI * 2, Math.PI / 6, 0, Math.PI * 0.7), i % 2 ? '#fdfaff' : color, { scale: [1, 1.12, 1] });
      const a = ((i + 0.5) / 12) * Math.PI * 2;
      if (i % 3 === 0) k.solid(new THREE.CylinderGeometry(0.03, 0.03, 3.1, 4), '#8d78bd', { at: [Math.cos(a) * 1.9, -4.1, Math.sin(a) * 1.9], rot: [-Math.sin(a) * 0.75, 0, Math.cos(a) * -0.75] });
    }
    k.solid(new THREE.CylinderGeometry(3.25, 1.5, 2.2, 24, 1, true), color, { at: [0, -3.7, 0] });
    k.box(1.5, 1.1, 1.5, '#a9714f', [0, -6.6, 0]); k.box(1.7, 0.2, 1.7, '#ffe3bd', [0, -5.6, 0]);
    const g = k.build(rig.mats, 'balloon');
    g.traverse((o) => { o.castShadow = o.receiveShadow = false; }); g.position.set(x, y, z); group.add(g);
    return { g, x, y, z, s };
  });

  // Two beams from the tops of the tower, only at night
  const beamMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uOn: { value: 0 } },
    vertexShader: 'varying float vV; varying vec3 vN, vE; void main(){ vV = uv.y; vec4 p = modelViewMatrix * vec4(position,1.); vN = normalMatrix * normal; vE = -p.xyz; gl_Position = projectionMatrix * p; }',
    fragmentShader: `uniform float uOn; varying float vV; varying vec3 vN, vE;
      void main(){ float edge = pow(abs(dot(normalize(vN), normalize(vE))), 1.6); gl_FragColor = vec4(vec3(.62,.55,1.), uOn * edge * pow(1. - vV, 1.7) * .32);
        #include <colorspace_fragment>
      }`,
  });
  const cone = new THREE.CylinderGeometry(6.5, 0.4, 90, 28, 1, true); cone.translate(0, 45, 0);
  const beams = [-5.6, 5.6].map((x, i) => { const m = new THREE.Mesh(cone, beamMat); m.position.set(x, i ? 40 : 46, 0); m.frustumCulled = false; m.renderOrder = 3; group.add(m); return m; });

  let s = -1, up = 0;
  const mix = <T>(list: readonly T[], blend: (a: T, b: T, f: number) => void) => { const i = Math.min(Math.floor(s), 1); blend(list[i], list[i + 1], s - i); };
  const num = (k: keyof typeof LEVELS) => { const v = LEVELS[k], i = Math.min(Math.floor(s), 1); return THREE.MathUtils.lerp(v[i], v[i + 1], s - i); };
  const tint = (out: THREE.Color, list: THREE.Color[]) => mix(list, (a, b, f) => out.lerpColors(a, b, f));

  return {
    group,
    get bloom() { return num('bloom'); },
    /** Sets the hour: 0 day, 1 sunset, 2 night, and anything between. */
    set(next: number, glow = true) {
      s = next; const u = skyUniforms;
      tint(u.uTop.value, looks.top); tint(u.uMid.value, looks.mid); tint(u.uLow.value, looks.low); tint(u.uSun.value, looks.sun); tint(u.uDeep.value, looks.deep);
      tint(rig.fog.color, looks.fog); rig.fog.density = num('haze');
      tint(rig.hemi.color, looks.hemiSky); tint(rig.hemi.groundColor, looks.hemiGround); rig.hemi.intensity = num('hemi');
      tint(rig.key.color, looks.key); rig.key.intensity = num('key'); mix(KEY_AT, (a, b, f) => rig.key.position.lerpVectors(a, b, f));
      tint(rig.fill.color, looks.fill); rig.fill.intensity = num('fill');
      tint(rig.mats.pane.color, PANE); rig.mats.glow.color.setScalar(num('glow'));
      rig.renderer.toneMappingExposure = num('exposure') * (glow ? 1 : 1 + num('dark') * 0.28); // without the glow pass, night needs a little more light
      // The sun climbs by day and sinks into the river before the moon comes up
      u.uSunDir.value.set(SUN.x, SUN.y + (1 - Math.min(s, 1)) * 0.62 - step(s, 1, 1.6) * 0.16, SUN.z).normalize();
      u.uMoonDir.value.set(0.17, -0.12 + step(s, 1.4, 2) * 0.128, -0.98).normalize();
      u.uCloud.value = num('cloud'); u.uDark.value = num('dark'); beamMat.uniforms.uOn.value = step(s, 1.5, 2);
      up = 1 - step(s, 0, 0.8); balloons.forEach(({ g, s: size }) => { g.visible = up > 0.01; g.scale.setScalar(size * Math.max(up, 0.01)); });
      beams.forEach((b) => { b.visible = s > 1.5; });
      group.visible = s < 0.8 || s > 1.5;
    },
    tick(t: number) {
      skyUniforms.uClock.value = t;
      if (!group.visible) return;
      balloons.forEach(({ g, x, y, z }, i) => { g.position.set(x + Math.sin(t * 0.05 + i * 2) * 7, y - (1 - up) * 26 + Math.sin(t * 0.35 + i) * 1.2, z); g.rotation.y = t * 0.08 + i; });
      beams.forEach((b, i) => { b.rotation.set(Math.sin(t * 0.21 + i * 2.4) * 0.34, 0, (i ? -1 : 1) * (0.3 + Math.sin(t * 0.17 + i) * 0.3)); });
    },
  };
}
