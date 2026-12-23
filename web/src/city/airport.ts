import * as THREE from 'three';
import { Kit, slab, type Materials } from './kit';
import { makePlane } from './plane';

export const RUNWAY_Z = 40;
const TERMINAL = { x: 33, z: 15 };
export const GATES = [22.5, 31.5, 40.5];

/** Arched roof section: a vault that rises towards the runway and overhangs it. */
function vault(w: number, d: number) {
  const nx = 14, nz = 12, t = 0.28;
  const pos: number[] = [], idx: number[] = [];
  const h = (b: number) => 3 + 2.7 * Math.sin(Math.PI * (0.12 + 0.6 * b));
  for (const layer of [0, 1]) for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const a = (i / nx) * 2 - 1, b = j / nz;
    const y = 1.4 + (h(b) - 1.4) * Math.sqrt(Math.max(0, 1 - a * a * 0.86));
    pos.push(a * w / 2, y - layer * t, (b - 0.5) * d);
  }
  const row = nx + 1, off = row * (nz + 1);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const p = j * row + i;
    idx.push(p, p + row, p + 1, p + 1, p + row, p + row + 1);
    idx.push(off + p, off + p + 1, off + p + row, off + p + 1, off + p + row + 1, off + p + row);
  }
  for (let i = 0; i < nx; i++) for (const j of [0, nz]) {
    const p = j * row + i, q = p + off;
    if (j) idx.push(p, q, p + 1, p + 1, q, q + 1); else idx.push(p, p + 1, q, p + 1, q + 1, q);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return { g, h };
}

export function makeAirport(mats: Materials) {
  const k = new Kit();
  const { x: X, z: Z } = TERMINAL;

  // Apron, taxiway and runway
  k.box(38, 0.12, 21, '#54468a', [33, 0, 25]);
  k.box(112, 0.14, 7.4, '#2c2154', [62, 0, RUNWAY_Z]);
  k.box(112, 0.1, 12.5, '#4c3f80', [62, 0, RUNWAY_Z]);
  for (let x = 14; x < 112; x += 5) k.glow(new THREE.PlaneGeometry(2.6, 0.22), '#fff4df', 1, { at: [x, 0.16, RUNWAY_Z], rot: [-Math.PI / 2, 0, 0] });
  for (let i = 0; i < 6; i++) k.glow(new THREE.PlaneGeometry(3, 0.42), '#fff4df', 1, { at: [9, 0.16, RUNWAY_Z - 2.6 + i * 1.04], rot: [-Math.PI / 2, 0, 0] });
  for (let x = 7; x <= 117; x += 2.75) for (const s of [1, -1]) k.glow(new THREE.SphereGeometry(0.13, 5, 4), x > 100 ? '#ff6b5e' : '#ffe1a0', 2.4, { at: [x, 0.25, RUNWAY_Z + s * 3.9] });
  for (const gx of GATES) {
    k.glow(new THREE.PlaneGeometry(0.16, 9), '#ffc83d', 1.1, { at: [gx, 0.14, 28.4], rot: [-Math.PI / 2, 0, 0] });
  }
  k.glow(new THREE.PlaneGeometry(34, 0.16), '#ffc83d', 1.1, { at: [25, 0.14, 33], rot: [-Math.PI / 2, 0, 0] });
  k.glow(new THREE.PlaneGeometry(0.16, 7), '#ffc83d', 1.1, { at: [8.1, 0.16, 36.5], rot: [-Math.PI / 2, 0, 0] });

  // Terminal: five vaults side by side with tall lit glass
  const n = 5, w = 6.1, d = 10;
  for (let i = 0; i < n; i++) {
    const cx = X + (i - (n - 1) / 2) * w;
    const { g, h } = vault(w, d);
    k.solid(g, i % 2 ? '#e4d8fb' : '#f6f0ff', { at: [cx, 0, Z] });
    const top = h(0.88);
    // glass wall made of panes that follow the arch
    const cols = 8;
    for (let c = 0; c < cols; c++) {
      const a = ((c + 0.5) / cols) * 2 - 1;
      const y = 1.4 + (top - 1.4) * Math.sqrt(1 - a * a * 0.86) - 0.45;
      const rows = Math.max(2, Math.round(y / 1.1));
      for (let r = 0; r < rows; r++) {
        const warm = r === 0 ? '#ffd9a1' : '#ffe9cb';
        k.pane(w / cols * 0.88, y / rows * 0.9, warm, 1.35 - r * 0.12, { at: [cx + a * w / 2, (r + 0.5) * y / rows + 0.12, Z + d / 2 - 1.3] });
      }
    }
    // rear wall and slim columns
    k.box(w, 2.6, 0.3, '#8a75c4', [cx, 0, Z - d / 2 + 0.6]);
    for (let c = 0; c < 5; c++) k.pane(0.7, 1.1, '#ffd9a1', 1, { at: [cx - 2.2 + c * 1.1, 1.4, Z - d / 2 + 0.42], rot: [0, Math.PI, 0] });
    k.solid(new THREE.CylinderGeometry(0.11, 0.11, 2.2, 6), '#ffffff', { at: [cx - w / 2, 1.1, Z + d / 2 - 0.5] });
  }
  k.solid(new THREE.CylinderGeometry(0.11, 0.11, 2.2, 6), '#ffffff', { at: [X + n * w / 2, 1.1, Z + d / 2 - 0.5] });
  k.box(n * w + 1, 0.3, d + 1, '#9d8ad2', [X, 0, Z]);

  // Jet bridges
  for (const gx of GATES) {
    k.box(0.9, 0.85, 4.6, '#cfc0f4', [gx + 1.5, 1.35, Z + d / 2 + 1.6]);
    k.pane(4.2, 0.34, '#ffe2b3', 1.3, { at: [gx + 1.98, 1.85, Z + d / 2 + 1.6], rot: [0, Math.PI / 2, 0] });
    k.box(1.4, 1.05, 1.1, '#f97171', [gx + 1.2, 1.25, Z + d / 2 + 4.2]);
    k.box(0.3, 1.3, 0.3, '#6b57a6', [gx + 1.5, 0, Z + d / 2 + 3.4]);
  }

  // Service vehicles
  [[19, 27], [27.4, 25.5], [36.2, 26.2], [45.5, 29]].forEach(([vx, vz], i) => {
    k.box(1.5, 0.55, 0.75, i % 2 ? '#ffc83d' : '#f6f0ff', [vx, 0.2, vz]);
    k.box(0.5, 0.4, 0.7, '#4902bc', [vx + 0.45, 0.75, vz]);
  });

  // Control tower
  const tx = 13.2, tz = 26;
  k.solid(new THREE.CylinderGeometry(3, 3.2, 1.2, 8), '#8a75c4', { at: [tx, 0.6, tz] });
  k.solid(new THREE.CylinderGeometry(0.75, 1.35, 12, 12), '#efe6ff', { at: [tx, 6.5, tz] });
  for (let i = 0; i < 6; i++) k.glow(new THREE.TorusGeometry(1.24 - i * 0.085, 0.045, 4, 20), '#ff9d7d', 1.6, { at: [tx, 2.6 + i * 1.7, tz], rot: [Math.PI / 2, 0, 0] });
  k.solid(new THREE.CylinderGeometry(2.3, 0.8, 1.4, 12), '#cbb8fb', { at: [tx, 12.9, tz] });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    k.pane(1.1, 1.1, '#fff0d0', 1.8, { at: [tx + Math.sin(a) * 2.2, 14.2, tz + Math.cos(a) * 2.2], rot: [-0.14, a, 0] });
  }
  k.solid(new THREE.CylinderGeometry(2.7, 2.5, 0.4, 12), '#fdfaff', { at: [tx, 15, tz] });
  k.solid(new THREE.CylinderGeometry(0.09, 0.09, 2.4, 6), '#d9ccff', { at: [tx, 16.3, tz] });

  const group = k.build(mats, 'airport');

  const radar = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.5, 0.12), new THREE.MeshStandardMaterial({ color: '#f97171', roughness: 0.5 }));
  radar.position.set(tx, 16.2, tz);
  group.add(radar);

  // Parked planes, nose in. The one at the last gate is the visitor's.
  const parked = [makePlane(mats, '#4902bc'), makePlane(mats, '#ffc83d')];
  parked.forEach((p, i) => { p.group.position.set(GATES[i], 0.95, 26.2); p.group.rotation.y = Math.PI; p.lights(false); group.add(p.group); });
  const hero = makePlane(mats);
  hero.group.traverse((o) => { o.castShadow = false; });
  group.add(hero.group);

  // Travellers walking out along the jet bridge
  const walkers = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.13, 0.3, 3, 6), new THREE.MeshBasicMaterial(), 14);
  const dress = ['#ffd9a1', '#f97171', '#ffffff', '#c7b1ff'];
  for (let i = 0; i < 14; i++) walkers.setColorAt(i, new THREE.Color(dress[i % 4]).multiplyScalar(1.3));
  walkers.visible = false; walkers.frustumCulled = false;
  group.add(walkers);
  const m = new THREE.Matrix4();

  return {
    group, hero, walkers,
    tick(t: number) {
      radar.rotation.y = t * 1.4;
      parked.forEach((p, i) => p.blink(t + i * 0.4));
      hero.blink(t);
      if (walkers.visible) for (let i = 0; i < 14; i++) {
        const u = (t * 0.16 + i / 14) % 1;
        m.makeTranslation(GATES[2] + 2.4 - u * 1.9 + Math.sin(i * 7) * 0.12, 0.42 + Math.abs(Math.sin(t * 9 + i)) * 0.05, 20.6 + u * 4.6);
        walkers.setMatrixAt(i, m);
        walkers.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
