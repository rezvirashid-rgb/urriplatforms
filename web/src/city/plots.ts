import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Kit, slab, type Materials } from './kit';
import { makeStore } from './places/store';
import { makeVault } from './places/vault';
import { makeHospital } from './places/hospital';
import { makeDepot } from './places/depot';
import { makeLot } from './places/lot';
import { makeBank } from './places/bank';
import { makeHotel } from './places/hotel';
import { makeMill } from './places/mill';
import { makeGym } from './places/gym';

export type PlotId = 'retail' | 'insurance' | 'healthcare' | 'logistics' | 'yours' | FarId;
/** These four stand on small islands of their own and look out to sea. */
export type FarId = 'banking' | 'hospitality' | 'garments' | 'fitness';
const far = (deg: number, h: number, turn = 0) => { const a = (deg * Math.PI) / 180, x = Math.cos(a) * 78, z = Math.sin(a) * 78; return { x, z, h, face: Math.atan2(x, z) + turn }; };
const FAR = { garments: far(-20, 18), fitness: far(-52, 17), hospitality: far(-82, 24), banking: far(-105, 26) };
export const FAR_IDS = Object.keys(FAR) as FarId[];
/** Where each building stands, how tall it is, and which way its front looks (`face`, in radians). */
export const PLOTS: Record<PlotId, { x: number; z: number; h: number; face: number }> = {
  yours: { x: -3, z: 36, h: 9, face: -0.15 },
  retail: { x: -33, z: 19, h: 13, face: -0.6 },
  insurance: { x: -35, z: -17, h: 13, face: -0.5 },
  healthcare: { x: -3, z: -38, h: 17, face: -0.75 },
  logistics: { x: 33, z: -20, h: 9, face: 0.5 },
  ...FAR,
};
/** The house where the sample parcel is delivered. */
export const HOME = { x: -18, z: 43, r: 4.6 };
const UP = new THREE.Vector3(0, 1, 0);
/** From a building's own coordinates to the city's. */
export const toCity = (id: PlotId, x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyAxisAngle(UP, PLOTS[id].face).add(new THREE.Vector3(PLOTS[id].x, 0, PLOTS[id].z));
const toPlace = (id: PlotId, x: number, y: number, z: number) => new THREE.Vector3(x - PLOTS[id].x, y, z - PLOTS[id].z).applyAxisAngle(UP, -PLOTS[id].face);

type Part = [THREE.BufferGeometry, number, number, number];
const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0): Part => [new THREE.BoxGeometry(w, h, d, Math.ceil(w / 3), Math.ceil(h / 2), Math.ceil(d / 3)), x, y + h / 2, z];

/** The industry buildings, plus one empty lot drawn in light for the visitor's own. */
export function makePlots(mats: Materials, calm: boolean) {
  const group = new THREE.Group();
  const store = makeStore(mats, calm), vault = makeVault(mats, calm), hospital = makeHospital(mats, calm), lot = makeLot(mats, calm);
  const depot = makeDepot(mats, calm, toPlace('logistics', HOME.x, 0, HOME.z));
  depot.api.route([[43, 13, -2], [40, 20, 16], [22, 23, 33], [2, 20, 42], [-12, 13, 45]].map(([x, y, z]) => toPlace('logistics', x, y, z)));
  const bank = makeBank(mats, calm), hotel = makeHotel(mats, calm), mill = makeMill(mats, calm), gym = makeGym(mats, calm);
  const places = { banking: bank, hospitality: hotel, garments: mill, fitness: gym, retail: store, insurance: vault, healthcare: hospital, logistics: depot, yours: lot };
  for (const [id, p] of Object.entries(places) as [PlotId, { group: THREE.Group }][]) { p.group.position.set(PLOTS[id].x, 0, PLOTS[id].z); p.group.rotation.y = PLOTS[id].face; group.add(p.group); }

  // The empty lot
  const k = new Kit();
  const uniforms = { uTime: { value: 0 }, uSoft: { value: 0 }, uFade: { value: 1 }, uGain: { value: 1 }, uH: { value: 8 }, uColor: { value: new THREE.Color('#ffb27d') } };
  k.solid(slab(17, 14, 0.16, 2), '#5a4a92'); k.solid(slab(15, 12, 0.1, 1.5), '#3b2c6e', { at: [0, 0.16, 0] });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.glow(new THREE.BoxGeometry(0.4, 0.5, 0.4), '#ffc83d', 1.8, { at: [sx * 7.9, 0.4, sz * 6.4] });
  const base = k.build(mats, 'lot');
  const parts = [box(9, 5, 6), box(5.6, 3, 4, 0, 5)];
  parts.forEach(([g, x, h, z]) => g.translate(x, h, z));
  const make = (face: boolean) => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms,
    vertexShader: 'varying float vY; void main(){ vY = position.y; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float uTime,uH,uGain,uSoft,uFade; uniform vec3 uColor; varying float vY;
      void main(){ float s = fract(uTime*.12)*1.5*uH; float band = smoothstep(1.6,0.,abs(vY-s)); float below = step(vY,s);
        float a = ${face ? '.05 + band*.14' : '.4 + below*.25 + band'};
        gl_FragColor = vec4(uColor*(1.+band*1.6)*uGain, a*uFade);
        gl_FragColor.a *= mix(1.,.5,uSoft); gl_FragColor.rgb = mix(gl_FragColor.rgb, uColor*uColor*1.3, uSoft); // no glow pass: keep the colour from burning out
        #include <colorspace_fragment>
      }`,
  });
  const drawing = new THREE.Group(); drawing.position.y = 0.26;
  drawing.add(new THREE.LineSegments(mergeGeometries(parts.map(([g]) => quads(g))), make(false)), new THREE.Mesh(mergeGeometries(parts.map(([g]) => g)), make(true)));
  lot.group.add(base, drawing);

  // A crane beside the empty lot
  const mast = new Kit(), H = 15;
  for (let h = 0; h < H; h += 1.2) { for (const sx of [-0.35, 0.35]) for (const sz of [-0.35, 0.35]) mast.box(0.1, 1.2, 0.1, '#ffc83d', [sx, h, sz]); mast.box(0.8, 0.08, 0.8, '#ffc83d', [0, h, 0]); }
  const crane = mast.build(mats, 'crane'); crane.position.set(-8.6, 0, -4.4);
  const a = new Kit();
  a.box(0.8, 0.9, 0.8, '#fdfaff', [0, 0, 0]); a.box(11, 0.16, 0.16, '#ffc83d', [3.6, 1, 0.25]); a.box(11, 0.16, 0.16, '#ffc83d', [3.6, 1, -0.25]); a.box(10, 0.12, 0.12, '#ffc83d', [3.3, 1.7, 0]);
  for (let i = 0; i < 10; i++) a.box(0.08, 0.8, 0.08, '#ffc83d', [-1.4 + i * 1.05, 1, 0], [0, 0, i % 2 ? 0.5 : -0.5]);
  a.box(1.1, 0.9, 0.9, '#6b57a6', [-1.6, 0.4, 0]); a.box(0.04, 3, 0.04, '#efe6ff', [6.6, -2, 0]); a.box(1.4, 0.3, 0.5, '#f97171', [6.6, -2.3, 0]);
  a.glow(new THREE.SphereGeometry(0.16, 6, 5), '#ff6b5e', 2.4, { at: [9, 1.4, 0] });
  const arm = a.build(mats, 'arm'); arm.position.y = H; crane.add(arm); lot.group.add(crane);

  // A ring of light under the building the visitor points at
  const halo = new THREE.Mesh(new THREE.RingGeometry(10.4, 10.9, 72), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc83d').multiplyScalar(1.5), transparent: true, opacity: 0.9, depthWrite: false }));
  halo.rotation.x = -Math.PI / 2; halo.visible = false; group.add(halo);

  return {
    group, store: store.api, vault: vault.api, hospital: hospital.api, depot: depot.api, lot: lot.api, bank: bank.api, hotel: hotel.api, mill: mill.api, gym: gym.api,
    highlight(id: string | null) {
      const p = PLOTS[id as PlotId]; halo.visible = !!p; if (p) halo.position.set(p.x, 0.32, p.z);
      uniforms.uGain.value = id === 'yours' ? 2.2 : 1;
    },
    /** True when the picture has no glow pass. */
    soft(on: boolean) { uniforms.uSoft.value = on ? 1 : 0; },
    tick(t: number, dt: number) {
      uniforms.uTime.value = t; arm.rotation.y = Math.sin(t * 0.11) * 1.1 - 0.4; drawing.visible = !lot.built();
      store.tick(t, dt); vault.tick(t); hospital.tick(t, dt); depot.tick(t); bank.tick(t); hotel.tick(t); mill.tick(t, dt); gym.tick(t, dt);
    },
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
  return new THREE.WireframeGeometry(q);
}
