import * as THREE from 'three';
import { Kit, seeded, type Materials } from './kit';
import { LAND_R } from './blocks';

export const QUAY_R = 12.6;
/** Small islands beyond the river walk, each with a bridge to the main one. */
export function makeQuays(mats: Materials, spots: { x: number; z: number }[]) {
  const k = new Kit(), rnd = seeded(77);
  for (const { x, z } of spots) {
    k.solid(new THREE.CylinderGeometry(QUAY_R, QUAY_R - 0.8, 3, 64), '#4a3b80', { at: [x, -1.5, z] });
    const rim = new THREE.RingGeometry(QUAY_R - 1.5, QUAY_R - 0.1, 64); rim.rotateX(-Math.PI / 2); k.solid(rim, '#8d79c6', { at: [x, 0.05, z] });
    const d = Math.hypot(x, z), a = Math.atan2(x, z), len = d - LAND_R - QUAY_R + 3, mid = LAND_R - 1.5 + len / 2, ux = x / d, uz = z / d;
    k.solid(new THREE.BoxGeometry(4.4, 0.5, len), '#8d79c6', { at: [ux * mid, 0.05, uz * mid], rot: [0, a, 0] });
    for (const s of [-1, 1]) {
      const ox = Math.cos(a) * 2.1 * s, oz = -Math.sin(a) * 2.1 * s;
      k.solid(new THREE.BoxGeometry(0.16, 0.5, len), '#efe6ff', { at: [ux * mid + ox, 0.55, uz * mid + oz], rot: [0, a, 0] });
      const arch = new THREE.TorusGeometry(len / 2 - 0.4, 0.16, 6, 28, Math.PI); arch.rotateY(Math.PI / 2); k.solid(arch, '#ffc83d', { at: [ux * mid + ox, 0.2, uz * mid + oz], rot: [0, a, 0], scale: [1, 0.62, 1] });
    }
    for (let i = 0; i < 26; i++) {
      const b = (i / 26) * Math.PI * 2, c = Math.cos(b), s = Math.sin(b); if (-(c * ux + s * uz) > 0.96) continue;
      k.box(0.09, 0.9, 0.09, '#cbb8fb', [x + c * (QUAY_R - 0.4), 0, z + s * (QUAY_R - 0.4)]); k.glow(new THREE.SphereGeometry(0.17, 6, 5), '#ffd9a1', 2.2, { at: [x + c * (QUAY_R - 0.4), 1, z + s * (QUAY_R - 0.4)] });
      if (i % 5 === 2 && c * ux + s * uz < 0.3) { const h = 0.7 + rnd() * 0.4, tx = x + c * (QUAY_R - 1.5), tz = z + s * (QUAY_R - 1.5); k.solid(new THREE.CylinderGeometry(0.09, 0.13, 0.9, 5), '#5a4585', { at: [tx, 0.45 * h, tz], scale: h }); k.solid(new THREE.IcosahedronGeometry(0.72, 1), i % 2 ? '#4fa08a' : '#3f8f83', { at: [tx, 1.35 * h, tz], scale: [h, h * 1.2, h] }); }
    }
  }
  return k.build(mats, 'quays');
}
