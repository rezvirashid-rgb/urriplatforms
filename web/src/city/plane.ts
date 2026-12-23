import * as THREE from 'three';
import { Kit, type Materials } from './kit';

/** A small airliner, about 7 units long. Its nose points along +z. */
export function makePlane(mats: Materials, tail = '#f97171') {
  const k = new Kit();
  const flat = (pts: [number, number][], h: number) => {
    const s = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, z)));
    const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false });
    g.rotateX(Math.PI / 2); return g;
  };
  const body = new THREE.LatheGeometry(
    [[0, -2.35], [0.07, -2.25], [0.17, -1.7], [0.28, -0.9], [0.31, 0], [0.31, 1.25], [0.28, 1.7], [0.18, 2.05], [0.08, 2.2], [0, 2.24]].map(([r, y]) => new THREE.Vector2(r, y)), 14);
  body.rotateX(Math.PI / 2);
  k.solid(body, '#fdfaff');
  k.solid(flat([[0, 0.72], [2.15, -0.72], [2.15, -0.98], [0.3, -0.25], [-0.3, -0.25], [-2.15, -0.98], [-2.15, -0.72]], 0.06), '#d8ccf5', { at: [0, -0.1, 0] });
  k.solid(flat([[0, -1.55], [0.85, -2.1], [0.85, -2.26], [0, -2.1], [-0.85, -2.26], [-0.85, -2.1]], 0.04), '#d8ccf5', { at: [0, 0.08, 0] });
  const fin = new THREE.ExtrudeGeometry(new THREE.Shape([[-1.4, 0.2], [-2.1, 1.15], [-2.42, 1.15], [-2.2, 0.1]].map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.06, bevelEnabled: false });
  fin.rotateY(-Math.PI / 2);
  k.solid(fin, tail, { at: [0.03, 0, 0] });
  for (const s of [1, -1]) {
    k.solid(new THREE.CylinderGeometry(0.15, 0.12, 0.6, 10), '#4902bc', { at: [s * 0.86, -0.3, 0.22], rot: [Math.PI / 2, 0, 0] });
    k.solid(new THREE.BoxGeometry(0.05, 0.3, 0.26), tail, { at: [s * 2.15, 0.03, -0.86] });
    for (let i = 0; i < 13; i++) k.pane(0.09, 0.09, '#ffe2b3', 1.5, { at: [s * 0.312, 0.08, 1.3 - i * 0.2], rot: [0, s * Math.PI / 2, 0] });
  }
  k.solid(new THREE.BoxGeometry(0.3, 0.1, 0.16), '#1b1033', { at: [0, 0.14, 1.93], rot: [0.5, 0, 0] });
  const model = k.build(mats, 'plane');
  model.scale.setScalar(1.6);

  const lamp = (color: string, at: [number, number, number], r = 0.1) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 6, 5), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(2.6) }));
    m.position.set(...at); model.add(m); return m;
  };
  lamp('#ff5d5d', [-2.17, 0, -0.8], 0.06); lamp('#7dffb0', [2.17, 0, -0.8], 0.06);
  const strobe = lamp('#ffffff', [0, 0.36, 0], 0.07);
  const nose = lamp('#fff1cf', [0, -0.18, 2.1], 0.09);
  const group = new THREE.Group();
  group.add(model);
  return { group, blink(t: number) { strobe.visible = t % 1.2 < 0.12; }, lights(on: boolean) { nose.visible = on; } };
}
