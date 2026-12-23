import * as THREE from 'three';
import { Kit, seeded, type Materials } from './kit';

export type PlaceId = 'kathmandu' | 'bangkok' | 'dubai' | 'male';
export const ISLAND_AT = new THREE.Vector3(150, 30, 12);

const lathe = (pts: [number, number][], n: number) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n);
const cone = (r: number, h: number, n = 6) => new THREE.ConeGeometry(r, h, n);

function rock(k: Kit, top: string, seed: number) {
  const rnd = seeded(seed);
  const g = lathe([[0, -9], [1.4, -7.6], [3, -6.2], [4.1, -4], [7, -2.4], [9.2, -0.8], [10, 0]], 11);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) < -0.1) { const s = 1 + (rnd() - 0.5) * 0.12; p.setX(i, p.getX(i) * s); p.setZ(i, p.getZ(i) * s); }
  const f = g.toNonIndexed(); f.computeVertexNormals();
  k.solid(f, '#7d63b0');
  k.solid(new THREE.CylinderGeometry(10.1, 9.9, 0.7, 22), top, { at: [0, 0.2, 0] });
}
const palm = (k: Kit, x: number, z: number, h: number) => {
  k.solid(new THREE.CylinderGeometry(0.08, 0.14, h, 5), '#a77b6a', { at: [x, 0.5 + h / 2, z], rot: [0, 0, 0.12] });
  for (let i = 0; i < 6; i++) { const a = i * 1.05; k.solid(new THREE.BoxGeometry(1.3, 0.05, 0.3), '#3fa287', { at: [x - h * 0.06 + Math.cos(a) * 0.55, 0.45 + h, z - Math.sin(a) * 0.55], rot: [0, a, -0.45] }); }
};

const scenes: Record<PlaceId, (k: Kit) => void> = {
  kathmandu(k) {
    rock(k, '#6f9a8b', 3);
    ([[-3.6, -4.6, 4.2, 9.5], [1.2, -5.4, 5, 12.5], [5.4, -3.8, 3.6, 8]] as const).forEach(([x, z, r, h], i) => {
      k.solid(cone(r, h, 6).toNonIndexed(), '#8f7cc4', { at: [x, 0.5 + h / 2, z], rot: [0, i, 0] });
      k.solid(cone(r * 0.44, h * 0.42, 6), '#ffffff', { at: [x, 0.56 + h * 0.795, z], rot: [0, i, 0] });
    });
    k.solid(new THREE.CylinderGeometry(3.4, 3.7, 0.8, 20), '#efe6ff', { at: [0, 0.9, 3.2] });
    k.solid(new THREE.SphereGeometry(2.6, 24, 12, 0, 6.3, 0, Math.PI / 2), '#ffffff', { at: [0, 1.3, 3.2] });
    k.box(1.5, 1.1, 1.5, '#ffc83d', [0, 3.7, 3.2]);
    for (const s of [-1, 1]) k.solid(new THREE.BoxGeometry(0.34, 0.12, 0.05), '#2c1560', { at: [s * 0.32, 4.4, 3.98] });
    k.solid(cone(0.85, 2.6, 12), '#ffb52e', { at: [0, 6.1, 3.2] });
    const flags = ['#5a8dff', '#ffffff', '#f97171', '#4fc08d', '#ffc83d'];
    for (const s of [-1, 1]) for (let i = 1; i < 11; i++) { const u = i / 11; k.solid(new THREE.BoxGeometry(0.32, 0.3, 0.03), flags[i % 5], { at: [s * u * 6.6, 6.6 - u * 5.4 - Math.sin(u * 3.1) * 0.7, 3.2 + u * 1.5] }); }
  },
  bangkok(k) {
    rock(k, '#77a58f', 5);
    const prang = (x: number, z: number, s: number) => {
      const pts: [number, number][] = [];
      for (let i = 0; i <= 16; i++) { const u = i / 16; const r = (1 - u) ** 0.8 * 2.6 + 0.12; pts.push([r + 0.22, u * 11], [r, u * 11 + 0.35]); }
      k.solid(lathe(pts, 10), '#f4c873', { at: [x, 1.1, z], scale: s });
      k.solid(cone(0.16, 1.8, 6), '#fff1c9', { at: [x, 1.1 + 11.9 * s, z], scale: s });
    };
    k.box(9.5, 0.7, 9.5, '#efe6ff', [0, 0.5, 0]);
    prang(0, 0, 1); for (const a of [-3.4, 3.4]) for (const b of [-3.4, 3.4]) prang(a, b, 0.45);
    const roof = new THREE.CylinderGeometry(1.7, 1.7, 5, 3); roof.rotateZ(Math.PI / 2);
    k.box(4.6, 1.5, 2.2, '#ffffff', [0, 0.5, 7]); k.solid(roof, '#f97171', { at: [0, 2.6, 7], scale: [1, 0.8, 0.9] });
    for (let i = 0; i < 5; i++) k.pane(0.45, 0.8, '#ffd9a1', 1.8, { at: [-1.7 + i * 0.85, 1.25, 8.12] });
    [[-7.5, 3], [7.4, 2], [-6.8, -4.5], [7, -4]].forEach(([x, z]) => palm(k, x, z, 2.2));
  },
  dubai(k) {
    rock(k, '#e2b48f', 9);
    let y = 0.5;
    [2.1, 1.75, 1.4, 1.05, 0.7, 0.4].forEach((r, i) => {
      const h = 4.4 - i * 0.42;
      for (let j = 0; j < 3; j++) { const a = j * 2.094 + i * 0.35; k.solid(new THREE.CylinderGeometry(r * 0.72, r * 0.72, h * (1 - j * 0.12), 10), i % 2 ? '#cfc0f4' : '#efe6ff', { at: [Math.cos(a) * r * 0.62, y + h * (1 - j * 0.12) / 2, Math.sin(a) * r * 0.62] }); }
      k.glow(new THREE.TorusGeometry(r * 1.3, 0.05, 4, 24), '#ffd27a', 2, { at: [0, y + h * 0.72, 0], rot: [Math.PI / 2, 0, 0] });
      y += h * 0.8;
    });
    k.solid(new THREE.CylinderGeometry(0.04, 0.16, 4, 6), '#ffffff', { at: [0, y + 1.8, 0] });
    const rnd = seeded(4);
    for (let i = 0; i < 11; i++) {
      const a = i * 0.571 + 0.2, r = 5.2 + rnd() * 2.6, h = 2.4 + rnd() * 4.6, x = Math.cos(a) * r, z = Math.sin(a) * r;
      k.box(1.5, h, 1.5, i % 3 ? '#a08cd6' : '#d8ccf5', [x, 0.5, z]);
      for (let f = 0; f < h - 1; f += 0.8) k.pane(1.1, 0.35, '#ffe0b0', 1.4, { at: [x, 1.2 + f, z + 0.77] });
    }
  },
  male(k) {
    rock(k, '#5cc6c9', 11);
    k.solid(new THREE.SphereGeometry(4.6, 24, 8, 0, 6.3, 0, Math.PI / 2), '#ffe3bd', { at: [-1.5, 0.3, -1], scale: [1.15, 0.2, 0.9] });
    [[-3, -2, 3.4], [-1, -3, 2.8], [0.6, -1.4, 3.8], [-4, 0.6, 2.6], [-1.6, 0.4, 3.1]].forEach(([x, z, h]) => palm(k, x, z, h + 0.4));
    for (let i = 0; i < 6; i++) {
      const a = 1.9 - i * 0.42, x = Math.cos(a) * 7.4, z = Math.sin(a) * 7.4;
      k.box(1.5, 0.12, 1.5, '#a77b6a', [x, 1, z]); k.box(1.1, 0.8, 1.1, '#fdfaff', [x, 1.1, z]);
      k.solid(cone(1.15, 1, 4), '#c98f63', { at: [x, 2.4, z], rot: [0, Math.PI / 4, 0] });
      k.pane(0.6, 0.45, '#ffd9a1', 2, { at: [x, 1.5, z + 0.56] });
      for (const s of [-0.6, 0.6]) k.box(0.1, 0.6, 0.1, '#7d5c55', [x + s, 0.5, z + s]);
      const b = 1.9 - (i + 0.5) * 0.42; if (i < 5) k.box(0.4, 0.08, 2, '#a77b6a', [Math.cos(b) * 7.4, 1, Math.sin(b) * 7.4], [0, -b, 0]);
    }
  },
};

/** One floating destination at a time, built the first time it is asked for. */
export function makeIslands(mats: Materials) {
  const group = new THREE.Group();
  group.position.copy(ISLAND_AT);
  group.visible = false;
  const built = new Map<PlaceId, THREE.Group>();

  const clouds = new Kit();
  const rnd = seeded(21);
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * 6.28, r = 11 + rnd() * 6, y = -5 + rnd() * 4;
    for (let j = 0; j < 4; j++) clouds.solid(new THREE.IcosahedronGeometry(1.3 + rnd() * 1.3, 2), j % 2 ? '#f3dcef' : '#d9c6f2', { at: [Math.cos(a) * r + (j - 1.5) * 1.7, y + rnd() * 0.8, Math.sin(a) * r + rnd() * 2], scale: [1, 0.62, 1] });
  }
  const puff = clouds.build(mats, 'clouds');
  puff.traverse((o) => { o.castShadow = o.receiveShadow = false; });
  group.add(puff);

  return {
    group,
    show(id: PlaceId) {
      if (!built.has(id)) {
        const k = new Kit(); scenes[id](k);
        const g = k.build(mats, id);
        g.traverse((o) => { o.castShadow = o.receiveShadow = false; });
        built.set(id, g); group.add(g);
      }
      built.forEach((g, key) => { g.visible = key === id; });
      group.visible = true;
    },
    tick(t: number) { if (group.visible) { puff.rotation.y = t * 0.02; group.position.y = ISLAND_AT.y + Math.sin(t * 0.6) * 0.4; } },
  };
}
