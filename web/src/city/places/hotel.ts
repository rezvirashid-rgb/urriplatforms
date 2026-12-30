import * as THREE from 'three';
import { Kit, slab, type Materials } from '../kit';
import { acts } from '../act';
import { cue } from '../cue';

const COLS = 8, FLOORS = 11, W = 12.4, D = 5, Y0 = 5.4, FH = 1.55;
/** Which floors each kind of room is on: city side, river side, suites at the top. */
const BANDS = [[0, 3], [4, 8], [9, 10]];

/** A hotel with every room on its front, a glass lift outside, a pool on the roof and a restaurant on the terrace. */
export function makeHotel(mats: Materials, calm: boolean) {
  const k = new Kit(), act = acts(calm), group = new THREE.Group(), top = Y0 + FLOORS * FH;
  k.solid(slab(21, 18, 0.3, 7), '#8573be', { at: [0, 0, 0] }); k.solid(slab(18, 15, 0.2, 6), '#efe6ff', { at: [0, 0.3, 0] });
  // Lobby and restaurant
  k.box(14.4, 4, 7.6, '#fdfaff', [0, 0.5, -1.2]); k.box(15.2, 0.35, 8.6, '#f97171', [0, 4.5, -1]); k.box(13.4, 0.5, 6, '#cbb8fb', [0, 4.85, -1.2]);
  for (const z of [2.62, -5.02]) for (let i = 0; i < 9; i++) k.pane(1.28, 2.9, i === 4 ? '#ffc83d' : '#ffdca6', i === 4 ? 1.5 : 1.25, { at: [-6 + i * 1.5, 2.3, z], rot: [0, z > 0 ? 0 : Math.PI, 0] });
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.pane(1.3, 2.9, '#ffdca6', 1.15, { at: [s * 7.22, 2.3, -3.8 + i * 1.7], rot: [0, (s * Math.PI) / 2, 0] });
  // The tower
  k.box(W, FLOORS * FH, D, '#f3ecff', [0, Y0, -1.4]);
  for (let f = 0; f <= FLOORS; f++) k.solid(slab(W + 0.9, D + 1.1, 0.16, 1.2), f % 2 ? '#d9c9fb' : '#fdfaff', { at: [0, Y0 + f * FH - 0.08, -1.4] });
  for (const s of [-1, 1]) for (let f = 0; f < FLOORS; f++) for (let i = 0; i < 3; i++) k.pane(1.1, 0.95, (f * 3 + i) % 4 ? '#ffd9a1' : '#4a3888', 1, { at: [s * (W / 2 + 0.03), Y0 + (f + 0.52) * FH, -2.9 + i * 1.5], rot: [0, (s * Math.PI) / 2, 0] });
  k.solid(slab(W + 1.4, D + 1.6, 0.4, 1.4), '#fdfaff', { at: [0, top, -1.4] });
  k.solid(slab(8, 3.4, 0.5, 1.4), '#e4d8fb', { at: [1.4, top + 0.4, -1.4] }); k.glow(slab(7.2, 2.6, 0.1, 1.1), '#5fe3ee', 1.15, { at: [1.4, top + 0.86, -1.4] });
  for (const x of [-4.8, -3.8]) { k.solid(new THREE.ConeGeometry(1, 0.6, 8), '#f97171', { at: [x * 1.05, top + 2.4, -1.4 + (x + 4.3) * 2.4] }); k.solid(new THREE.CylinderGeometry(0.05, 0.05, 1.8, 5), '#ffffff', { at: [x * 1.05, top + 1.3, -1.4 + (x + 4.3) * 2.4] }); }
  k.box(1.9, top + 1.4, 0.2, '#d9c9fb', [-W / 2 - 1.2, 0.4, -1.4]); // lift shaft
  for (const z of [-0.7, 0.7]) k.box(0.1, top + 1.4, 0.1, '#ffc83d', [-W / 2 - 1.95, 0.4, -0.9 + z * 0.4]);
  // Terrace
  const seats: [number, number][] = [[-6, 5.4], [-2.4, 6.3], [2.4, 6.3], [6, 5.4]];
  seats.forEach(([x, z], i) => { k.solid(new THREE.CylinderGeometry(0.85, 0.85, 0.1, 20), '#fdfaff', { at: [x, 1.25, z] }); k.solid(new THREE.CylinderGeometry(0.08, 0.08, 3, 6), '#8d78bd', { at: [x, 2, z] }); k.solid(new THREE.ConeGeometry(1.7, 0.8, 8), i % 2 ? '#ffc83d' : '#f97171', { at: [x, 3.6, z] }); for (let j = 0; j < 4; j++) { const a = j * 1.57 + 0.78; k.box(0.42, 0.55, 0.42, '#6b57a6', [x + Math.cos(a) * 1.3, 0.5, z + Math.sin(a) * 1.3]); } });
  group.add(k.build(mats, 'hotel'));

  // Every room on both long sides is one window that can be lit by itself
  const rooms = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial(), COLS * FLOORS * 2), o = new THREE.Object3D();
  const DARK = new THREE.Color('#5a479c'), WARM = new THREE.Color('#ffd9a1'), HOT = new THREE.Color('#ffc83d').multiplyScalar(2.2), CALM = new THREE.Color('#8f79cf'), c = new THREE.Color();
  const base = (n: number) => ((n * 7919) % 11 > 4 ? WARM : DARK);
  for (let f = 0; f < FLOORS; f++) for (let i = 0; i < COLS; i++) for (const side of [0, 1]) {
    const n = f * COLS + i; o.position.set(-W / 2 + (i + 0.5) * (W / COLS), Y0 + (f + 0.54) * FH, -1.4 + (side ? -1 : 1) * (D / 2 + 0.03)); o.rotation.y = side ? Math.PI : 0; o.scale.set((W / COLS) * 0.72, 1, 1); o.updateMatrix(); rooms.setMatrixAt(n + side * COLS * FLOORS, o.matrix);
  }
  rooms.computeBoundingSphere(); group.add(rooms);
  const paint = (fn: (f: number, i: number, n: number) => THREE.Color) => { for (let f = 0; f < FLOORS; f++) for (let i = 0; i < COLS; i++) { const n = f * COLS + i; rooms.setColorAt(n, fn(f, i, n)); rooms.setColorAt(n + COLS * FLOORS, base(n)); } rooms.instanceColor!.needsUpdate = true; };

  // Sign down the side, written once on a canvas
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 640; const g = cv.getContext('2d')!; g.fillStyle = '#2b1158'; g.fillRect(0, 0, 128, 640); g.fillStyle = '#ffd98a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '400 118px Anton, Impact, sans-serif'; [...'HOTEL'].forEach((ch, i) => g.fillText(ch, 64, 70 + i * 126));
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const plate = new Kit(); plate.box(2.3, 11, 0.3, '#f97171', [0, -5.5, 0]); const sign = plate.build(mats, 'sign'); sign.position.set(W / 2 + 1.7, 15.4, 1); for (const z of [0.17, -0.17]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 10.6), new THREE.MeshBasicMaterial({ map: tex })); m.position.z = z; if (z < 0) m.rotation.y = Math.PI; sign.add(m); } group.add(sign);

  const lift = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.5, 1.1), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe9c4').multiplyScalar(1.7) })); lift.position.set(-W / 2 - 1.2, 1.4, -0.75); group.add(lift);
  // Silver covers on the tables, with steam once dinner is served
  const covers = seats.map(([x, z]) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.55, 20, 10, 0, 6.3, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#efe9ff', roughness: 0.2, metalness: 0.6 })); m.position.set(x, 1.3, z); group.add(m); return m; });
  const steam = new THREE.InstancedMesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.34, depthWrite: false }), 24); steam.visible = false; steam.frustumCulled = false; group.add(steam);
  let chosen = -1, busy = false, served = 0;

  const show = () => paint((f, i, n) => (n === chosen ? HOT : base(n)));
  const api = {
    /** Shows where this kind of room is. */
    pick(kind: number) { const [a, b] = BANDS[kind]; paint((f) => (f >= a && f <= b ? c.set('#ffb27d').multiplyScalar(1.3) : CALM)); cue('lights', group, { rate: 0.9 + kind * 0.1 }); },
    /** The lift takes the guest up, and the lamp in their room goes on. */
    checkin(kind: number, done: () => void) {
      busy = true; const [a, b] = BANDS[kind], f = Math.round((a + b) / 2); chosen = f * COLS + (kind * 2 + 3) % COLS; paint((_f, _i, n) => base(n));
      cue('bell', group); cue('lift', lift, { delay: 0.5 }); const from = lift.position.y;
      act.run(2.3, (u) => { lift.position.y = from + (Y0 + (f + 0.5) * FH - from) * u; }, { delay: 0.5, ease: 'power2.inOut', done: () => { cue('ding', lift); show(); act.run(0.7, () => {}, { done }); } });
    },
    dinner(done: () => void) {
      cue('kitchen', group); let left = covers.length;
      covers.forEach((m, i) => { act.run(0.9, (u) => { m.position.y = 1.3 + u * 1.5; m.rotation.z = u * 1.1; m.visible = u < 1; }, { delay: 0.7 + i * 0.3, ease: 'back.in(1.4)', done: () => { if (--left === 0) done(); } }); cue('cloche', m, { delay: 0.7 + i * 0.3, rate: 1 + i * 0.07 }); });
      act.run(1, (u) => { served = u; }, { delay: 1 }); steam.visible = true;
    },
    reset() { act.stop(); chosen = -1; busy = false; served = 0; steam.visible = false; covers.forEach((m, i) => { m.visible = true; m.position.set(seats[i][0], 1.3, seats[i][1]); m.rotation.z = 0; }); lift.position.y = 1.4; paint((_f, _i, n) => base(n)); },
  };
  api.reset();
  return {
    group, api,
    tick(t: number) {
      if (!busy && !calm) lift.position.y = 1.4 + (Math.sin(t * 0.35) * 0.5 + 0.5) * (top - 3);
      if (steam.visible) { for (let i = 0; i < 24; i++) { const u = (t * 0.4 + i / 24) % 1, s = seats[i % 4]; o.position.set(s[0] + Math.sin(i * 3 + u * 4) * 0.25, 1.5 + u * 2, s[1] + Math.cos(i * 5 + u * 3) * 0.25); o.rotation.set(0, 0, 0); o.scale.setScalar((0.4 + u) * (1 - u) * 2 * served + 0.0001); o.updateMatrix(); steam.setMatrixAt(i, o.matrix); } steam.instanceMatrix.needsUpdate = true; }
    },
  };
}
