import * as THREE from 'three';
import { cue, hum } from '../cue';
import { Kit, slab, type Materials } from '../kit';
import { acts } from '../act';
import { GOODS_ONLINE } from '../../data/demos';

/** One delivery drone, with four rotors and a hook. */
function makeDrone(mats: Materials) {
  const k = new Kit();
  k.solid(slab(1.3, 1.3, 0.4, 0.45), '#fdfaff', { at: [0, 0, 0] }); k.glow(new THREE.SphereGeometry(0.16, 8, 6), '#ff9d7d', 2.2, { at: [0, 0.12, 0.66] });
  for (const x of [-1, 1]) for (const z of [-1, 1]) { k.solid(new THREE.BoxGeometry(1.1, 0.12, 0.14), '#5b4a92', { at: [x * 0.75, 0.25, z * 0.75], rot: [0, -x * z * Math.PI / 4, 0] }); k.solid(new THREE.CylinderGeometry(0.14, 0.14, 0.3, 8), '#4902bc', { at: [x * 1.1, 0.35, z * 1.1] }); }
  for (const x of [-0.45, 0.45]) k.solid(new THREE.BoxGeometry(0.08, 0.5, 0.08), '#5b4a92', { at: [x, -0.25, 0] });
  const group = k.build(mats, 'drone'); group.traverse((o) => { o.castShadow = false; });
  const disc = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.62, 0.62, 0.03, 16), new THREE.MeshBasicMaterial({ color: '#efe6ff', transparent: true, opacity: 0.4, depthWrite: false }), 4);
  const m = new THREE.Matrix4(); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([x, z], i) => disc.setMatrixAt(i, m.makeTranslation(x * 1.1, 0.52, z * 1.1))); group.add(disc);
  return group;
}

/** Parcel warehouse with a sawtooth roof, a moving belt and delivery drones. `home` is the customer's door, in local coordinates. */
export function makeDepot(mats: Materials, calm: boolean, home: THREE.Vector3) {
  const k = new Kit(), act = acts(calm), group = new THREE.Group();
  k.solid(slab(19, 16, 0.16, 2), '#6a589f', { at: [0, 0.03, 1] });
  k.box(15, 5, 8.6, '#cbb8fb', [0, 0.15, -2.4]); k.box(15.3, 0.4, 8.9, '#f6f0ff', [0, 5.1, -2.4]);
  k.box(15.06, 0.7, 8.66, '#f97171', [0, 3.9, -2.4]);
  // Sawtooth roof
  const tooth = new THREE.Shape(); tooth.moveTo(0, 0).lineTo(3.6, 0).lineTo(0, 2.5).lineTo(0, 0);
  for (let i = 0; i < 4; i++) {
    k.solid(new THREE.ExtrudeGeometry(tooth, { depth: 8, bevelEnabled: false }), i % 2 ? '#e4d8fb' : '#f6f0ff', { at: [-7.2 + i * 3.6, 5.5, -6.4] });
    for (let j = 0; j < 5; j++) k.pane(1.35, 1.8, '#ffe2b3', 1.25, { at: [-7.23 + i * 3.6, 6.65, -5.6 + j * 1.6], rot: [0, -Math.PI / 2, 0] });
  }
  // Doors
  for (const x of [-5.4, 5.4]) { k.pane(2.9, 2.7, '#ffe0b0', 1.35, { at: [x, 1.6, 1.94] }); k.box(3.3, 0.3, 0.5, '#4902bc', [x, 3, 2]); }
  for (let i = 0; i < 4; i++) k.pane(1.1, 1.3, '#ffd9a1', 1, { at: [-2.4 + i * 1.6, 2.3, 1.94] });
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.pane(1.3, 1.2, '#ffd9a1', 1, { at: [s * 7.53, 2.3, -5.4 + i * 2], rot: [0, s * Math.PI / 2, 0] });
  // Belt: out of the left door, along the front, back in on the right
  const path = new THREE.CatmullRomCurve3([[-5.4, 1.5], [-5.4, 4.4], [-4.2, 5.7], [0, 5.9], [4.2, 5.7], [5.4, 4.4], [5.4, 1.5]].map(([x, z]) => new THREE.Vector3(x, 1.35, z)), false, 'centripetal');
  const SEG = 46;
  for (let i = 0; i < SEG; i++) {
    const p = path.getPointAt((i + 0.5) / SEG), d = path.getTangentAt((i + 0.5) / SEG), r = Math.atan2(d.x, d.z);
    k.solid(new THREE.BoxGeometry(1.5, 0.14, 0.4), i % 2 ? '#2b1f55' : '#1f1642', { at: [p.x, 0.85, p.z], rot: [0, r, 0] });
    for (const s of [-1, 1]) k.solid(new THREE.BoxGeometry(0.14, 0.36, 0.5), '#ffc83d', { at: [p.x + Math.cos(r) * s * 0.82, 0.86, p.z - Math.sin(r) * s * 0.82], rot: [0, r, 0] });
    if (i % 6 === 3) k.box(1.3, 0.7, 0.2, '#5b4a92', [p.x, 0.12, p.z], [0, r, 0]);
  }
  // Drone pads on the roof edge of the yard
  for (const x of [-7.6, 7.6]) { k.solid(new THREE.CylinderGeometry(1.4, 1.5, 0.3, 24), '#5b4a92', { at: [x, 0.3, 7] }); k.glow(new THREE.TorusGeometry(1.15, 0.07, 4, 28), '#ffc83d', 1.5, { at: [x, 0.47, 7], rot: [Math.PI / 2, 0, 0] }); }
  group.add(k.build(mats, 'depot'));

  // The customer's house
  const hk = new Kit();
  hk.solid(slab(8, 7, 0.16, 1.5), '#6a589f', { at: [0, 0.03, 0.4] }); hk.box(4.2, 2.6, 3.4, '#fdfaff', [0, 0.15, -0.6]);
  const gable = new THREE.Shape(); gable.moveTo(-2.6, 0).lineTo(2.6, 0).lineTo(0, 1.9).lineTo(-2.6, 0);
  hk.solid(new THREE.ExtrudeGeometry(gable, { depth: 3.9, bevelEnabled: false }), '#f97171', { at: [0, 2.7, -2.55] });
  hk.pane(0.9, 1.6, '#ffc83d', 1.6, { at: [0, 1, 1.12] }); for (const x of [-1.35, 1.35]) hk.pane(0.8, 0.8, '#ffe9cb', 1.4, { at: [x, 1.5, 1.12] });
  hk.glow(new THREE.TorusGeometry(0.95, 0.07, 4, 28), '#5cf0b8', 1.4, { at: [0, 0.24, 2.7], rot: [Math.PI / 2, 0, 0] });
  const house = hk.build(mats, 'home'); house.position.copy(home); group.add(house);

  // Everyday parcels
  const N = 9, everyday = new THREE.InstancedMesh(new THREE.BoxGeometry(0.85, 0.75, 0.85), new THREE.MeshStandardMaterial({ roughness: 0.7 }), N);
  for (let i = 0; i < N; i++) everyday.setColorAt(i, new THREE.Color(['#e0b98c', '#d3a674', '#efcfa6'][i % 3]));
  everyday.castShadow = true; everyday.frustumCulled = false; group.add(everyday);

  // The visitor's parcel
  const pk = new Kit(); pk.solid(new THREE.BoxGeometry(1.1, 0.95, 1.1), '#ffffff'); const parcel = pk.build(mats, 'parcel');
  const wrap = new THREE.MeshStandardMaterial({ roughness: 0.5 }); (parcel.children[0] as THREE.Mesh).material = wrap;
  const tk = new Kit(); tk.solid(new THREE.BoxGeometry(1.14, 0.98, 0.22), '#fdfaff'); tk.solid(new THREE.BoxGeometry(0.22, 0.98, 1.14), '#fdfaff'); parcel.add(tk.build(mats)); parcel.visible = false; group.add(parcel);

  const drones = [makeDrone(mats), makeDrone(mats), makeDrone(mats)]; drones.forEach((d) => group.add(d));
  const hero = drones[0], REST = new THREE.Vector3(7.6, 0.95, 7);
  const DROP = home.clone().add(new THREE.Vector3(0, 0, 0)); // on the ring in front of the door
  DROP.z += 2.7;
  let mode: 'idle' | 'belt' | 'fly' | 'done' = 'idle', on = 0, flight: THREE.CatmullRomCurve3;
  const ahead = new THREE.Vector3();
  const api = {
    hero, drop: DROP,
    /** Route through the city, given in this building's own coordinates. */
    route(points: THREE.Vector3[]) { flight = new THREE.CatmullRomCurve3([new THREE.Vector3(REST.x, 2.2, REST.z), ...points, new THREE.Vector3(DROP.x, 6, DROP.z), new THREE.Vector3(DROP.x, 1.7, DROP.z)], false, 'centripetal'); },
    choose(i: number) { wrap.color.set(GOODS_ONLINE[i].tone); },
    pack(i: number) { api.choose(i); mode = 'belt'; parcel.visible = true; parcel.scale.setScalar(1); cue('carton', parcel); cue('tape', parcel, { delay: 1.1 }); cue('carton', parcel, { delay: 3.5, rate: 1.1 }); act.run(3.6, (u) => { on = u; }, { ease: 'none' }); },
    fly(i: number, done: () => void) {
      api.choose(i); mode = 'fly'; parcel.visible = true; cue('whoosh', hero, { gain: 0.5, rate: 1.3 });
      act.run(11, (u) => {
        flight.getPointAt(u, hero.position); flight.getPointAt(Math.min(u + 0.01, 1), ahead);
        if (u < 0.96) hero.rotation.set(0.16 * Math.sin(u * Math.PI), Math.atan2(ahead.x - hero.position.x, ahead.z - hero.position.z), 0);
        parcel.position.copy(hero.position).y -= 0.75; parcel.rotation.y = hero.rotation.y;
      }, { ease: 'power1.inOut', done: () => {
        mode = 'done'; parcel.position.set(DROP.x, 0.65, DROP.z); cue('carton', parcel); cue('doorbell', parcel, { delay: 0.5 });
        act.run(2, (u) => { hero.position.y = 1.7 + u * 4; hero.rotation.x = 0; }); done();
      } });
    },
    reset() { act.stop(); mode = 'idle'; on = 0; parcel.visible = false; parcel.rotation.set(0, 0, 0); hero.position.copy(REST); hero.rotation.set(0, -0.4, 0); },
  };
  api.route([]); api.reset();
  hum('belt', everyday, () => (mode === 'belt' ? 0.9 : 0.35), () => (mode === 'belt' ? 1.12 : 1)); hum('drone', hero, () => (mode === 'fly' ? 0.9 : mode === 'done' ? 0.45 : 0.16), () => (mode === 'fly' ? 1.12 : 0.92)); hum('drone', drones[1], () => 0.18, () => 1.04);
  const o = new THREE.Object3D(), p = new THREE.Vector3();
  return {
    group, api,
    tick(t: number) {
      for (let i = 0; i < N; i++) { const u = (t * 0.045 + i / N) % 1; path.getPointAt(u, p); path.getTangentAt(u, ahead); o.position.copy(p); o.rotation.set(0, Math.atan2(ahead.x, ahead.z), 0); const near = mode === 'belt' && Math.abs(u - (0.04 + on * 0.62)) < 0.08; o.scale.setScalar(near ? 0.0001 : Math.min(1, u * 16, (1 - u) * 16) + 0.0001); o.updateMatrix(); everyday.setMatrixAt(i, o.matrix); }
      everyday.instanceMatrix.needsUpdate = true;
      if (mode === 'belt') {
        // along the belt, then a hop to the drone pad
        if (on < 0.8) { path.getPointAt(0.04 + (on / 0.8) * 0.66, parcel.position); parcel.position.y = 1.45; }
        else { const a = (on - 0.8) / 0.2; path.getPointAt(0.7, p); parcel.position.set(p.x + (REST.x - p.x) * a, 1.45 + Math.sin(a * Math.PI) * 1.6 - a * 0.45, p.z + (REST.z - p.z) * a); hero.position.y = REST.y + a * 0.9; }
      }
      drones.slice(1).forEach((d, i) => { const a = t * (0.32 + i * 0.09) + i * 2.6, r = 9 + i * 2.4; d.position.set(Math.sin(a) * r, 10.5 + i * 2 + Math.sin(t * 1.3 + i) * 0.4, Math.cos(a) * r * 0.75 - 1); d.rotation.set(0.1, a + Math.PI / 2, -0.12); });
      if (mode === 'idle') hero.position.y = REST.y + Math.max(0, Math.sin(t * 0.7)) * 0.5;
    },
  };
}
