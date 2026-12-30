import * as THREE from 'three';
import { cue, hum } from '../cue';
import { Kit, slab, type Materials } from '../kit';
import { acts } from '../act';
import { ITEMS } from '../../data/demos';

const GOODS = ITEMS.map((i) => i.tone), PER_SHELF = 9;

/** Department store: open shelves on the ground floor, a till belt outside, a shopping bag on the roof. */
export function makeStore(mats: Materials, calm: boolean) {
  const k = new Kit(), act = acts(calm);
  const group = new THREE.Group();
  k.solid(slab(18, 15, 0.16, 2), '#6a589f', { at: [0, 0.03, 0.5] });

  // Ground floor: open to the front
  k.box(14, 0.25, 9, '#d9c9fb', [0, 0.1, -1.5]);
  k.box(14, 4.4, 0.4, '#8a75c4', [0, 0.3, -5.8]);
  for (const x of [-7, 7]) k.box(0.5, 4.4, 9, '#b6a0e8', [x, 0.3, -1.5]);
  k.glow(new THREE.PlaneGeometry(13, 4), '#ffe0b0', 0.95, { at: [0, 2.4, -5.55] });
  k.box(15, 0.6, 9.8, '#f6f0ff', [0, 4.6, -1.4]);
  for (const x of [-6.6, -2.2, 2.2, 6.6]) k.box(0.24, 4.3, 0.24, '#fdfaff', [x, 0.3, 2.9]);
  // Striped awning
  for (let i = 0; i < 14; i++) k.solid(new THREE.BoxGeometry(1.03, 0.12, 2), i % 2 ? '#fdfaff' : '#f97171', { at: [-6.7 + i * 1.03, 4.45, 3.9], rot: [0.32, 0, 0] });
  // Upper floor with tall display windows
  k.box(12.4, 3.6, 7.4, '#cbb8fb', [0, 5.2, -1.9]);
  for (let i = 0; i < 6; i++) {
    k.pane(1.6, 2.6, '#ffe9cb', 1.25, { at: [-5 + i * 2, 7, 1.83] });
    k.box(0.14, 3.6, 0.2, '#fdfaff', [-6 + i * 2, 5.2, 1.85]);
  }
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.pane(1.3, 2.2, '#ffd9a1', 1, { at: [s * 6.23, 7, -4.4 + i * 1.8], rot: [0, s * Math.PI / 2, 0] });
  k.box(13, 0.4, 8, '#f6f0ff', [0, 8.8, -1.9]);
  // Glass barrel roof
  for (let i = 0; i <= 6; i++) k.solid(new THREE.TorusGeometry(2.5, 0.09, 4, 14, Math.PI), '#fdfaff', { at: [-4.5 + i * 1.5, 9.2, -3], rot: [0, Math.PI / 2, 0] });
  k.glow(new THREE.CylinderGeometry(2.42, 2.42, 9, 14, 1, true, 0, Math.PI), '#f3b48a', 0.85, { at: [0, 9.2, -3], rot: [0, 0, Math.PI / 2] });

  // Shelving
  const shelfX = (p: number) => -4.95 + p * 3.3;
  for (let p = 0; p < 4; p++) {
    k.box(2.9, 3.4, 0.16, '#5b4a92', [shelfX(p), 0.35, 0.4]);
    for (let r = 0; r < 4; r++) k.box(2.9, 0.1, 1, '#f6f0ff', [shelfX(p), 0.35 + r * 1.1, 0.9]);
  }

  // The till: a belt outside, with a scanner arch in the middle
  k.box(10.4, 0.75, 1.5, '#5b4a92', [-0.6, 0.15, 6]);
  k.box(10, 0.08, 1.1, '#1f1642', [-0.6, 0.9, 6]);
  for (const z of [5.2, 6.8]) k.box(0.4, 2.5, 0.3, '#fdfaff', [0.4, 0.15, z]);
  k.box(0.4, 0.4, 1.9, '#fdfaff', [0.4, 2.6, 6]);
  k.box(1.9, 1.9, 1.4, '#cbb8fb', [6, 0.15, 6]);
  group.add(k.build(mats, 'store'));

  // Stock on the shelves
  const stockMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.78, 0.78, 0.7), new THREE.MeshStandardMaterial({ roughness: 0.55 }), 4 * PER_SHELF);
  stockMesh.castShadow = true; group.add(stockMesh);
  const levels: number[] = ITEMS.map((i) => i.stock);
  const o = new THREE.Object3D();
  const slot = (p: number, i: number) => new THREE.Vector3(shelfX(p) - 0.92 + (i % 3) * 0.92, 0.88 + Math.floor(i / 3) * 1.1, 1);
  function put(p: number, i: number, s: number) { o.position.copy(slot(p, i)); o.scale.setScalar(Math.max(s, 0.0001)); o.updateMatrix(); stockMesh.setMatrixAt(p * PER_SHELF + i, o.matrix); stockMesh.instanceMatrix.needsUpdate = true; }
  for (let p = 0; p < 4; p++) for (let i = 0; i < PER_SHELF; i++) { stockMesh.setColorAt(p * PER_SHELF + i, new THREE.Color(GOODS[p])); put(p, i, i < levels[p] ? 1 : 0); }

  // Items on their way to the bag
  const pool = Array.from({ length: 10 }, () => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.82, 0.72), new THREE.MeshStandardMaterial({ roughness: 0.5 })); m.visible = false; group.add(m); return m; });
  let nextItem = 0;
  const beam = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.7, 1.3), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff4b3e').multiplyScalar(2), transparent: true, opacity: 0.55, depthWrite: false }));
  beam.position.set(0.4, 1.8, 6); group.add(beam);
  let flash = 0;

  const bagShape = (s: number) => {
    const b = new Kit();
    b.box(3.2, 3.5, 1.9, '#f97171', [0, 0, 0]); b.box(3.3, 0.3, 2, '#ff9a8f', [0, 3.3, 0]);
    for (const z of [-0.6, 0.6]) b.solid(new THREE.TorusGeometry(0.8, 0.11, 6, 14, Math.PI), '#ffc83d', { at: [0, 3.5, z] });
    for (const z of [0.98, -0.98]) { for (const x of [-0.72, 0.72]) b.box(0.42, 1.35, 0.06, '#fdfaff', [x, 1.1, z]); b.box(1.86, 0.42, 0.06, '#fdfaff', [0, 0.72, z]); }
    const g = b.build(mats, 'bag'); g.scale.setScalar(s); return g;
  };
  const roofBag = bagShape(1.12); roofBag.position.set(3.9, 9.2, 0.4); group.add(roofBag);
  const tillBag = bagShape(0.52); tillBag.position.set(6, 2.05, 6); group.add(tillBag);

  // A long receipt that unrolls down the front
  const paper = new Kit();
  paper.solid(new THREE.BoxGeometry(2.5, 6.4, 0.08), '#fffdf8', { at: [0, -3.2, 0] });
  for (let i = 0; i < 9; i++) { paper.solid(new THREE.BoxGeometry(i === 8 ? 1.2 : 0.8 + (i * 37 % 5) * 0.12, 0.16, 0.04), i === 8 ? '#4902bc' : '#7a6a9e', { at: [-0.45, -0.8 - i * 0.55, 0.05] }); paper.solid(new THREE.BoxGeometry(0.42, 0.16, 0.04), i === 8 ? '#4902bc' : '#7a6a9e', { at: [0.8, -0.8 - i * 0.55, 0.05] }); }
  const receipt = paper.build(mats, 'receipt'); receipt.position.set(-4.4, 8.4, 4.1); receipt.visible = false; group.add(receipt);

  // Delivery van
  const v = new Kit();
  v.box(3.4, 1.9, 1.7, '#fdfaff', [-0.4, 0.4, 0]); v.box(1.2, 1.25, 1.6, '#4902bc', [1.85, 0.4, 0]); v.pane(0.9, 0.55, '#ffe9cb', 1.2, { at: [2.46, 1.3, 0], rot: [0, Math.PI / 2, 0] });
  v.box(3.42, 0.3, 1.74, '#f97171', [-0.4, 0.8, 0]);
  for (const x of [-1.4, 1.7]) for (const z of [-0.8, 0.8]) v.solid(new THREE.CylinderGeometry(0.38, 0.38, 0.25, 12), '#1f1642', { at: [x, 0.38, z], rot: [Math.PI / 2, 0, 0] });
  const van = v.build(mats, 'van'); van.visible = false; group.add(van);

  // Shoppers
  const N = 12, people = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.2, 0.5, 3, 7), new THREE.MeshStandardMaterial({ roughness: 0.7 }), N);
  people.frustumCulled = false; people.castShadow = true; group.add(people);
  ['#ffd9a1', '#f97171', '#ffffff', '#c7b1ff', '#7de0c8'].forEach((c, j) => { for (let i = j; i < N; i += 5) people.setColorAt(i, new THREE.Color(c)); });

  const api = {
    /** Sets the shelves at once, without movement. */
    stock(next: number[]) { next.forEach((n, p) => { levels[p] = Math.min(n, PER_SHELF); for (let i = 0; i < PER_SHELF; i++) put(p, i, i < levels[p] ? 1 : 0); }); },
    scan(p: number) {
      if (levels[p] <= 0) return;
      const i = --levels[p], from = slot(p, i), item = pool[nextItem++ % pool.length];
      put(p, i, 0);
      (item.material as THREE.MeshStandardMaterial).color.set(GOODS[p]);
      item.visible = true; item.scale.setScalar(1);
      let seen = false;
      act.run(1.9, (u) => {
        if (u < 0.32) { const a = u / 0.32; item.position.set(THREE.MathUtils.lerp(from.x, -5, a), from.y + (1.35 - from.y) * a + Math.sin(a * Math.PI) * 1.6, from.z + (6 - from.z) * a); item.rotation.y = a * Math.PI; }
        else if (u < 0.86) { const a = (u - 0.32) / 0.54; item.position.set(-5 + a * 9.4, 1.35, 6); item.rotation.y = 0; if (!seen && item.position.x > 0) { seen = true; flash = 1; cue('scan', item); } }
        else { const a = (u - 0.86) / 0.14; item.position.set(4.4 + a * 1.6, 1.35 + Math.sin(a * Math.PI) * 2.6 + a * 1.3, 6); item.scale.setScalar(1 - a * 0.7); }
      }, { ease: 'none', done: () => { item.visible = false; cue('bag', tillBag); act.run(0.35, (u) => { tillBag.scale.setScalar(0.52 * (1 + Math.sin(u * Math.PI) * 0.16)); }); } });
    },
    receipt(on: boolean) {
      receipt.visible = on;
      if (on) cue('printer', receipt);
      if (on) act.run(1.5, (u) => { receipt.scale.y = Math.max(u, 0.01); }, { ease: 'power2.out' });
    },
    /** A van arrives and the empty places fill up. */
    restock(next: number[], done: () => void) {
      receipt.visible = false; van.visible = true;
      act.run(2.2, (u) => { van.position.set(-13 + u * 10, 0.12, 8.6); van.scale.setScalar(Math.min(1, u * 5 + 0.01)); }, {
        ease: 'power2.out', done: () => {
          let n = 0, left = 0;
          next.forEach((goal, p) => { for (let i = levels[p]; i < Math.min(goal, PER_SHELF); i++) {
            const to = slot(p, i); left++;
            const box = pool[nextItem++ % pool.length], own = left <= pool.length;
            act.run(0.7, (u) => { if (own) { box.visible = u < 1; box.scale.setScalar(1); (box.material as THREE.MeshStandardMaterial).color.set(GOODS[p]); box.position.set(-4.4 + (to.x + 4.4) * u, 1.8 + (to.y - 1.8) * u + Math.sin(u * Math.PI) * 2, 8.4 + (to.z - 8.4) * u); } if (u === 1) put(p, i, 1); }, { delay: n++ * 0.14, done: () => { cue('carton', box, { gain: 0.8 }); if (--left === 0) finish(); } });
          } levels[p] = Math.max(levels[p], Math.min(goal, PER_SHELF)); });
          const finish = () => { done(); act.run(2.4, (u) => { van.position.x = -3 + u * 14; van.scale.setScalar(Math.max(0.01, Math.min(1, (1 - u) * 5))); }, { delay: 0.6, ease: 'power2.in', done: () => { van.visible = false; } }); };
          if (!left) finish();
        },
      });
    },
    reset() { act.stop(); pool.forEach((m) => { m.visible = false; }); receipt.visible = van.visible = false; tillBag.scale.setScalar(0.52); api.stock(ITEMS.map((i) => i.stock)); },
  };
  let vx = van.position.x, roll = 0; hum('van', van, () => (van.visible ? 0.25 + Math.min(0.75, roll * 0.12) : 0), () => 0.85 + Math.min(0.7, roll * 0.06));
  const m = new THREE.Matrix4();
  return {
    group, api,
    tick(t: number, dt: number) {
      flash = Math.max(0, flash - dt * 2.5); if (dt) { roll += (Math.abs(van.position.x - vx) / dt - roll) * 0.2; vx = van.position.x; }
      (beam.material as THREE.MeshBasicMaterial).opacity = 0.28 + Math.sin(t * 5) * 0.08 + flash * 0.6;
      roofBag.rotation.y = Math.sin(t * 0.5) * 0.7; roofBag.position.y = 9.2 + Math.sin(t * 1.1) * 0.12;
      for (let i = 0; i < N; i++) {
        const u = (t * (0.025 + (i % 3) * 0.008) + i / N) % 1, way = i % 2 ? 1 : -1;
        m.makeTranslation(way * (u * 17 - 8.5), 0.55 + Math.abs(Math.sin(t * 6 + i)) * 0.07, i % 3 ? 4.1 + (i % 4) * 0.22 : -2 - (i % 4) * 0.7);
        people.setMatrixAt(i, m);
      }
      people.instanceMatrix.needsUpdate = true;
    },
  };
}
