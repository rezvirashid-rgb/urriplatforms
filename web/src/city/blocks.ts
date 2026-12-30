import * as THREE from 'three';
import { Kit, seeded, type Materials } from './kit';
import { RUNWAY_Z } from './airport';

export const LAND_R = 57;
const ROADS = [-5, 57, 117, 175, 235, 295].map((d) => (d * Math.PI) / 180);

/** Ground, streets, ordinary buildings, trees and the far shore. */
export function makeBlocks(mats: Materials, plots: { x: number; z: number; r?: number; look?: number }[]) {
  const k = new Kit();
  const rnd = seeded(42);
  const flat = (r1: number, r2: number, y: number, color: string) => {
    const g = new THREE.RingGeometry(r1, r2, 96, 1); g.rotateX(-Math.PI / 2); g.translate(0, y, 0); k.solid(g, color);
  };

  k.solid(new THREE.CylinderGeometry(LAND_R, LAND_R - 1, 3, 96), '#4a3b80', { at: [0, -1.5, 0] });
  k.box(118, 3, 14.5, '#4a3b80', [60, -3.02, RUNWAY_Z]);
  flat(LAND_R - 3.4, LAND_R - 0.1, 0.05, '#8d79c6');      // riverside walk
  flat(18.5, 21.5, 0.05, '#2c2154');                        // ring road
  flat(LAND_R - 7, LAND_R - 4.2, 0.04, '#2c2154');          // outer road
  flat(0, 18.4, 0.03, '#67559f');
  for (const a of ROADS) k.solid(new THREE.BoxGeometry(LAND_R - 26, 0.08, 2.4), '#2c2154', { at: [Math.cos(a) * 36, 0.02, Math.sin(a) * 36], rot: [0, -a, 0] });
  for (let i = 0; i < 90; i++) {
    const a = (i / 90) * Math.PI * 2, x = Math.cos(a) * (LAND_R - 0.5), z = Math.sin(a) * (LAND_R - 0.5);
    if (x > 30 && Math.abs(z - RUNWAY_Z) < 9) continue;
    k.box(0.09, 0.9, 0.09, '#cbb8fb', [x, 0, z]);
    k.glow(new THREE.SphereGeometry(0.17, 6, 5), '#ffd9a1', 2.2, { at: [x, 1, z] });
  }

  // Ordinary buildings fill the space between landmarks
  const walls = ['#a792dc', '#c4b4ee', '#efe4f7', '#8a74c6', '#f3c9b8', '#f0a09c', '#e9dcc9'];
  const placed: { x: number; z: number; r: number }[] = [];
  const free = (x: number, z: number, r: number) => {
    const d = Math.hypot(x, z);
    if (d - r < 22 || d + r > LAND_R - 7.5) return false;
    if ((x > 8 && z > 5 && !(x < 12 && z < 14)) || (x > 3 && z > 24)) return false; // airport and its view
    if (plots.some((p) => Math.hypot(p.x - x, p.z - z) < (p.r ?? 10.5) + r)) return false;
    if (placed.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + r + 0.35)) return false;
    return !ROADS.some((a) => { const u = x * Math.cos(a) + z * Math.sin(a); return u > 0 && Math.abs(-x * Math.sin(a) + z * Math.cos(a)) < r + 1.3; });
  };
  /** How far a spot stands in front of a landmark, as the visitor sees it. 0 when it is out of the way. */
  const inView = (x: number, z: number, r: number) => {
    let near = 0;
    for (const p of plots) if (p.look !== undefined) {
      const dx = x - p.x, dz = z - p.z, u = dx * Math.sin(p.look) + dz * Math.cos(p.look), side = Math.abs(dx * Math.cos(p.look) - dz * Math.sin(p.look));
      if (u > 0 && u < 46 && side < 9.5 + r) near = near ? Math.min(near, u) : u;
    }
    return near;
  };
  const trees: [number, number, number][] = [];
  for (let i = 0; i < 2600; i++) {
    const a = rnd() * 6.283, d = 22 + rnd() * 27, x = Math.cos(a) * d, z = Math.sin(a) * d;
    const w = 2.3 + rnd() * 2.2, dp = 2.3 + rnd() * 1.8, r = Math.hypot(w, dp) / 2;
    if (!free(x, z, r)) { if (i % 6 === 0 && free(x, z, 0.5) && !inView(x, z, 0)) { trees.push([x, z, 0.7 + rnd() * 0.6]); placed.push({ x, z, r: 0.4 }); } continue; }
    const seen = inView(x, z, r);
    if (seen && seen < 27) { if (seen > 13 && i % 3 === 0) { trees.push([x, z, 0.62]); placed.push({ x, z, r: 0.6 }); } continue; }
    if (rnd() < 0.12) { trees.push([x, z, 1.2]); placed.push({ x, z, r: 0.8 }); continue; }
    placed.push({ x, z, r });
    // lower towards the viewer so the landmarks stay visible
    const back = THREE.MathUtils.clamp((-z + 20) / 60, 0, 1);
    const h = seen ? 2.2 + rnd() * 1.2 : 2.4 + rnd() * 3.2 + back * rnd() * 5.5;
    const wall = walls[Math.floor(rnd() * walls.length)];
    k.origin({ at: [x, 0, z], rot: [0, -a + Math.PI / 2, 0] });
    building(k, rnd, w, h, dp, wall);
  }
  k.origin();

  // Trees in the plaza and along the river
  for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.283; if (Math.abs(Math.sin(a * 3)) > 0.35) trees.push([Math.cos(a) * 16.9, Math.sin(a) * 16.9, 0.9]); }
  for (let i = 0; i < 60; i++) { const a = (i / 60) * 6.283, x = Math.cos(a) * (LAND_R - 1.8), z = Math.sin(a) * (LAND_R - 1.8); if (!(x > 28 && z > 26)) trees.push([x, z, 0.75 + rnd() * 0.3]); }
  const greens = ['#3f8f83', '#4fa08a', '#5c7fae', '#d77f98'];
  trees.forEach(([x, z, s], i) => {
    k.solid(new THREE.CylinderGeometry(0.09, 0.13, 0.9, 5), '#5a4585', { at: [x, 0.45 * s, z], scale: s });
    k.solid(new THREE.IcosahedronGeometry(0.72, 1), greens[i % 9 === 0 ? 3 : i % 3], { at: [x, 1.35 * s, z], scale: [s, s * 1.2, s] });
  });

  const group = k.build(mats, 'blocks');

  // The far shore: dim towers across the river
  const far = new Kit();
  for (let i = 0; i < 130; i++) {
    const a = Math.PI + 0.12 + (i / 130) * (Math.PI - 0.24) + rnd() * 0.02, d = 235 + rnd() * 60;
    const x = Math.cos(a) * d, z = Math.sin(a) * d, h = 5 + rnd() ** 3 * 34, w = 4 + rnd() * 6;
    far.solid(new THREE.BoxGeometry(w, h, 5), '#5d4391', { at: [x, h / 2 - 2, z], rot: [0, -a + Math.PI / 2, 0] });
    for (let j = 0; j < h / 4; j++) if (rnd() > 0.35) far.pane(0.8, 0.8, '#ffcf9a', 1.1, { at: [x * 0.985 + (rnd() - 0.5) * w * 0.7, rnd() * (h - 3), z * 0.985], rot: [0, -a - Math.PI / 2, 0] });
  }
  far.solid(new THREE.TorusGeometry(262, 16, 3, 60, Math.PI), '#4d357d', { at: [0, -6, 0], rot: [-Math.PI / 2, 0, 0], scale: [1, 1, 0.35] });
  const shore = far.build(mats, 'shore');
  shore.traverse((o) => { o.castShadow = o.receiveShadow = false; });
  group.add(shore);

  // Traffic
  const cars = 46;
  const body = ['#fdfaff', '#f97171', '#ffc83d', '#a88cf0'];
  const bodyGeo = new THREE.BoxGeometry(0.5, 0.36, 1);
  const carMesh = new THREE.InstancedMesh(bodyGeo, new THREE.MeshStandardMaterial({ roughness: 0.4 }), cars);
  const headMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.44, 0.12, 0.08), new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff1cf').multiplyScalar(2.6) }), cars);
  const tailMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.44, 0.1, 0.08), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff5a4f').multiplyScalar(2.2) }), cars);
  for (let i = 0; i < cars; i++) carMesh.setColorAt(i, new THREE.Color(body[i % 4]));
  const lanes = Array.from({ length: cars }, (_, i) => {
    const outer = i % 2 === 0, dir = i % 4 < 2 ? 1 : -1;
    return { r: outer ? LAND_R - 5.6 + dir * 0.62 : 20 + dir * 0.66, dir, a: rnd() * 6.283, v: (outer ? 0.05 : 0.11) * (0.8 + rnd() * 0.4) };
  });
  for (const m of [carMesh, headMesh, tailMesh]) { m.frustumCulled = false; group.add(m); }

  const o = new THREE.Object3D(), off = new THREE.Matrix4(), out = new THREE.Matrix4();
  return {
    group,
    tick(t: number) {
      lanes.forEach((l, i) => {
        const a = l.a + l.dir * l.v * t;
        o.position.set(Math.cos(a) * l.r, 0.3, Math.sin(a) * l.r);
        o.rotation.y = -a + (l.dir > 0 ? 0 : Math.PI);
        // no road across the airfield: hide cars there
        const hide = l.r > 40 && o.position.x > 26 && o.position.z > 26;
        o.scale.setScalar(hide ? 0.0001 : 1);
        o.updateMatrix();
        carMesh.setMatrixAt(i, o.matrix);
        headMesh.setMatrixAt(i, out.multiplyMatrices(o.matrix, off.makeTranslation(0, -0.02, 0.5)));
        tailMesh.setMatrixAt(i, out.multiplyMatrices(o.matrix, off.makeTranslation(0, 0, -0.5)));
      });
      for (const m of [carMesh, headMesh, tailMesh]) m.instanceMatrix.needsUpdate = true;
    },
  };
}

function building(k: Kit, rnd: () => number, w: number, h: number, d: number, wall: string) {
  const roofs = ['#efe6ff', '#cbb8fb', '#f7b6b0'];
  k.box(w, h, d, wall, [0, 0, 0]);
  k.box(w + 0.14, 0.18, d + 0.14, roofs[Math.floor(rnd() * 3)], [0, h, 0]);
  let top = h + 0.18;
  if (h > 6 && rnd() > 0.4) { const h2 = 1.2 + rnd() * 2.6; k.box(w * 0.64, h2, d * 0.64, wall, [0, top, 0]); top += h2; k.box(w * 0.7, 0.14, d * 0.7, '#efe6ff', [0, top, 0]); }
  else if (rnd() > 0.45) { k.box(0.7, 0.45, 0.6, '#5d4b95', [-w * 0.2, top, d * 0.15]); k.box(0.5, 0.35, 0.8, '#d8ccf5', [w * 0.2, top, -d * 0.1]); }
  else k.box(w * 0.72, 0.12, d * 0.72, '#4fa08a', [0, top, 0]);
  if (h > 9) k.solid(new THREE.CylinderGeometry(0.04, 0.07, 2, 5), '#efe6ff', { at: [0, top + 1, 0] });

  const lit = 0.42 + rnd() * 0.3, tint = rnd() > 0.75 ? '#dccbff' : '#ffd49b';
  const face = (fw: number, off: number, ry: number) => {
    const cols = Math.max(2, Math.floor(fw / 0.78)), rows = Math.max(1, Math.floor((h - 1.1) / 0.98));
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const on = rnd() < lit;
      const x = (c + 0.5) * (fw / cols) - fw / 2, y = 1.45 + r * 0.98;
      if (y > h - 0.35) continue;
      const s = Math.sin(ry), co = Math.cos(ry);
      k.pane(fw / cols * 0.56, 0.52, on ? tint : '#3a2a6e', on ? 0.85 + rnd() * 0.8 : 0.8, { at: [co * x + s * off, y, -s * x + co * off], rot: [0, ry, 0] });
    }
    // shop fronts
    if (rnd() > 0.35) { const s = Math.sin(ry), co = Math.cos(ry); k.pane(fw * 0.74, 0.55, rnd() > 0.7 ? '#ff9d8d' : '#ffe0b0', 1.5, { at: [s * off, 0.5, co * off], rot: [0, ry, 0] }); }
  };
  face(w, d / 2 + 0.015, 0); face(w, d / 2 + 0.015, Math.PI); face(d, w / 2 + 0.015, Math.PI / 2); face(d, w / 2 + 0.015, -Math.PI / 2);
}
