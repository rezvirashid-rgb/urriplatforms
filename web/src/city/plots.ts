import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Kit, slab, type Materials } from './kit';

export type PlotId = 'retail' | 'insurance' | 'healthcare' | 'ecommerce' | 'yours';
export const PLOTS: Record<PlotId, { x: number; z: number; h: number }> = {
  yours: { x: -3, z: 36, h: 8 },
  retail: { x: -33, z: 19, h: 10 },
  insurance: { x: -35, z: -17, h: 12 },
  healthcare: { x: -3, z: -38, h: 14 },
  ecommerce: { x: 33, z: -20, h: 9 },
};

type Part = [THREE.BufferGeometry, number, number, number];
const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0): Part => [new THREE.BoxGeometry(w, h, d, Math.ceil(w / 3), Math.ceil(h / 2), Math.ceil(d / 3)), x, y + h / 2, z];

const drawings: Record<PlotId, () => Part[]> = {
  yours: () => [box(8, 5, 6), box(5, 3, 4, 0, 5)],
  retail: () => [box(12, 5, 8), box(9, 3, 6, 0, 5), [new THREE.CylinderGeometry(3, 3, 9, 14, 3, true, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2), 0, 8, 0]],
  insurance: () => [[new THREE.CylinderGeometry(6, 6.4, 3.4, 20, 2), 0, 1.7, 0], [new THREE.SphereGeometry(5.6, 20, 7, 0, 6.3, 0, Math.PI / 2), 0, 3.4, 0], [new THREE.CylinderGeometry(0.7, 0.9, 2, 8), 0, 9.8, 0]],
  healthcare: () => [box(4.4, 11, 11), box(11, 11, 4.4), [new THREE.CylinderGeometry(3.4, 3.4, 0.5, 24), 0, 11.6, 0]],
  ecommerce: () => [box(13, 4.4, 9), ...[-4.3, 0, 4.3].map((x): Part => [new THREE.CylinderGeometry(2.5, 2.5, 9, 3).rotateX(Math.PI / 2), x, 5.6, 0]), box(3, 2.4, 2, -4, 0, 5.4), box(3, 2.4, 2, 0, 0, 5.4), box(3, 2.4, 2, 4, 0, 5.4)],
};

/** Buildings that do not exist yet: drawn as light, scanned from the ground up. */
export function makePlots(mats: Materials) {
  const group = new THREE.Group();
  const k = new Kit();
  const uniforms = { uTime: { value: 0 }, uSoft: { value: 0 } };
  const lines = new Map<PlotId, THREE.ShaderMaterial>();

  (Object.keys(PLOTS) as PlotId[]).forEach((id, n) => {
    const p = PLOTS[id];
    k.solid(slab(17, 14, 0.16, 2), '#5a4a92', { at: [p.x, 0, p.z] });
    k.solid(slab(15, 12, 0.1, 1.5), '#3b2c6e', { at: [p.x, 0.16, p.z] });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.glow(new THREE.BoxGeometry(0.4, 0.5, 0.4), '#ffc83d', 1.8, { at: [p.x + sx * 7.9, 0.4, p.z + sz * 6.4] });

    const edges: THREE.BufferGeometry[] = [], faces: THREE.BufferGeometry[] = [];
    for (const [g, x, y, z] of drawings[id]()) {
      g.translate(x, y, z);
      edges.push(g.type === 'BoxGeometry' ? new THREE.WireframeGeometry(quads(g)) : new THREE.EdgesGeometry(g, 8));
      const f = g.toNonIndexed(); f.deleteAttribute('uv'); faces.push(f);
    }
    const make = (face: boolean) => new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { ...uniforms, uH: { value: p.h }, uShift: { value: n * 0.19 }, uGain: { value: 1 }, uColor: { value: new THREE.Color(id === 'yours' ? '#ffb27d' : '#a98bff') } },
      vertexShader: 'varying float vY; void main(){ vY = position.y; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform float uTime,uH,uShift,uGain,uSoft; uniform vec3 uColor; varying float vY;
        void main(){ float s = fract(uTime*.12+uShift)*1.5*uH; float band = smoothstep(1.6,0.,abs(vY-s)); float below = step(vY,s);
          float a = ${face ? '.05 + band*.14' : '.4 + below*.25 + band'};
          gl_FragColor = vec4(uColor*(1.+band*1.6)*uGain, a);
          gl_FragColor.a *= mix(1.,.5,uSoft); gl_FragColor.rgb = mix(gl_FragColor.rgb, uColor*uColor*1.3, uSoft); // no glow pass: keep the colour from burning out
          #include <colorspace_fragment>
        }`,
    });
    const wire = new THREE.LineSegments(mergeGeometries(edges), make(false));
    const skin = new THREE.Mesh(mergeGeometries(faces), make(true));
    lines.set(id, wire.material as THREE.ShaderMaterial);
    for (const o of [wire, skin]) { o.position.set(p.x, 0.26, p.z); group.add(o); }
  });

  // Cranes: a mast on two lots, with an arm that turns
  const arms: THREE.Group[] = [];
  for (const [x, z, h] of [[-9.6, 33.4, 13], [-39.4, 14.6, 16], [26.5, -24.5, 15]]) {
    for (let y = 0; y < h; y += 1.2) for (const sx of [-0.35, 0.35]) for (const sz of [-0.35, 0.35]) k.box(0.1, 1.2, 0.1, '#ffc83d', [x + sx, y, z + sz]);
    for (let y = 0; y < h; y += 1.2) { k.box(0.8, 0.08, 0.8, '#ffc83d', [x, y, z]); }
    const a = new Kit();
    a.box(0.8, 0.9, 0.8, '#fdfaff', [0, 0, 0]); a.box(11, 0.16, 0.16, '#ffc83d', [3.6, 1, 0.25]); a.box(11, 0.16, 0.16, '#ffc83d', [3.6, 1, -0.25]); a.box(10, 0.12, 0.12, '#ffc83d', [3.3, 1.7, 0]);
    for (let i = 0; i < 10; i++) a.box(0.08, 0.8, 0.08, '#ffc83d', [-1.4 + i * 1.05, 1, 0], [0, 0, i % 2 ? 0.5 : -0.5]);
    a.box(1.1, 0.9, 0.9, '#6b57a6', [-1.6, 0.4, 0]); a.box(0.04, 5, 0.04, '#efe6ff', [6.6, -4, 0]); a.box(1.4, 0.3, 0.5, '#f97171', [6.6, -4.3, 0]);
    a.glow(new THREE.SphereGeometry(0.16, 6, 5), '#ff6b5e', 2.4, { at: [9, 1.4, 0] });
    const g = a.build(mats); g.position.set(x, h, z); arms.push(g); group.add(g);
  }
  group.add(k.build(mats, 'plots'));

  return {
    group,
    highlight(id: string | null) { lines.forEach((m, key) => { m.uniforms.uGain.value = key === id ? 2.2 : 1; }); },
    /** True when the picture has no glow pass. */
    soft(on: boolean) { uniforms.uSoft.value = on ? 1 : 0; },
    tick(t: number) { uniforms.uTime.value = t; arms.forEach((a, i) => { a.rotation.y = Math.sin(t * 0.11 + i * 2) * 1.3 + i; }); },
  };
}

/** Grid lines of a segmented box without the diagonal of every triangle. */
function quads(g: THREE.BufferGeometry) {
  const idx = g.index!, out: number[] = [];
  for (let i = 0; i < idx.count; i += 6) {
    // BoxGeometry writes a,b,d,b,c,d for each cell
    const [a, b, d, , c] = [0, 1, 2, 3, 4].map((o) => idx.getX(i + o));
    out.push(a, b, a, b, c, b, c, d, c, d, a, d);
  }
  const q = new THREE.BufferGeometry();
  q.setAttribute('position', g.attributes.position); q.setIndex(out);
  return q;
}
