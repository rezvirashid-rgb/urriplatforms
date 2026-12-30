import * as THREE from 'three';
import { Kit, slab, type Materials } from '../kit';
import { acts } from '../act';
import { cue, hum } from '../cue';

export const DYES = ['#f97171', '#8f6bff', '#ffc83d', '#2fb8a4'];
const N = 26;

/** A garment factory: a giant needle and spool, shirts on an overhead rail, and a ship at the quay. */
export function makeMill(mats: Materials, calm: boolean) {
  const k = new Kit(), act = acts(calm), group = new THREE.Group();
  k.solid(slab(22, 18, 0.3, 6), '#8573be', { at: [0, 0, 0] }); k.solid(slab(19.6, 15, 0.15, 4), '#cbb8fb', { at: [0, 0.3, 0] });
  // The hall with a saw-tooth roof
  k.box(14, 4.6, 8.4, '#fdfaff', [-1.6, 0.45, -1.2]); k.box(14.3, 0.4, 8.7, '#2fb8a4', [-1.6, 4.7, -1.2]);
  const tooth = new THREE.Shape(); tooth.moveTo(0, 0).lineTo(3.4, 0).lineTo(0, 2.6).lineTo(0, 0);
  for (let i = 0; i < 4; i++) { k.solid(new THREE.ExtrudeGeometry(tooth, { depth: 8.4, bevelEnabled: false }), i % 2 ? '#d9c9fb' : '#efe6ff', { at: [-8.4 + i * 3.45, 5.1, -5.4] }); k.pane(8, 1.9, '#ffe0a8', 1.25, { at: [-8.44 + i * 3.45, 6.3, -1.2], rot: [0, -Math.PI / 2, 0] }); }
  for (const z of [3.02, -5.42]) for (let i = 0; i < 8; i++) k.pane(1.3, 2.3, i % 3 ? '#ffe0a8' : '#bff2e6', 1.2, { at: [-7.7 + i * 1.72, 2.6, z], rot: [0, z > 0 ? 0 : Math.PI, 0] });
  // The spool and the arm of the machine
  k.box(5, 0.8, 6, '#4902bc', [8, 0.45, -1.4]); k.box(1.9, 13.6, 1.9, '#6b3fd0', [8.7, 1.2, -3]); k.box(2.2, 2.2, 8.4, '#8f6bff', [8.7, 13.6, 0]); k.box(2.4, 3, 2.4, '#6b3fd0', [8.7, 12.4, 3.6]); k.box(2.3, 0.26, 8.5, '#ffc83d', [8.7, 14.2, 0]);
  group.add(k.build(mats, 'mill'));
  const dye = new THREE.MeshStandardMaterial({ roughness: 0.55 }), color = new THREE.Color(DYES[0]);
  const sp = new Kit(); for (const y of [0, 4.1]) sp.solid(new THREE.CylinderGeometry(1.5, 1.5, 0.34, 28), '#e0b98c', { at: [0, y, 0] }); sp.solid(new THREE.CylinderGeometry(0.4, 0.4, 5.2, 12), '#a9714f', { at: [0, 2.2, 0] });
  const spool = sp.build(mats, 'spool'); const yarn = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 3.8, 28), dye); yarn.position.y = 2.05; yarn.castShadow = true; spool.add(yarn);
  for (let i = 0; i < 9; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.07, 5, 28), dye); r.rotation.x = Math.PI / 2 + 0.05; r.position.y = 0.4 + i * 0.41; spool.add(r); }
  spool.position.set(8.7, 16, -2.4); group.add(spool);
  const nk = new Kit(); nk.solid(new THREE.CylinderGeometry(0.16, 0.16, 7, 10), '#efe9ff', { at: [0, 0, 0] }); nk.solid(new THREE.ConeGeometry(0.16, 1.4, 10), '#efe9ff', { at: [0, -4.2, 0], rot: [Math.PI, 0, 0] }); const needle = nk.build({ ...mats, solid: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.6, roughness: 0.25 }) }, 'needle'); needle.position.set(8.7, 9.4, 3.6); group.add(needle);
  const thread = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[8.7, 18, -1.2], [8.7, 17.2, 1.6], [8.7, 15.8, 4.5], [8.7, 11.6, 5.1], [8.7, 7.4, 3.9]].map(([x, y, z]) => new THREE.Vector3(x, y, z))), 40, 0.09, 5), dye); group.add(thread);

  // Cloth that runs under the needle and along the front
  const CW = 48, cloth = new THREE.PlaneGeometry(17, 2.6, CW, 1); cloth.rotateX(-Math.PI / 2); const sheet = new THREE.Mesh(cloth, new THREE.MeshStandardMaterial({ roughness: 0.8, side: THREE.DoubleSide })); sheet.position.set(1.4, 1.6, 5.2); sheet.castShadow = true; group.add(sheet);
  const st = new THREE.InstancedMesh(new THREE.BoxGeometry(0.42, 0.06, 0.12), new THREE.MeshBasicMaterial({ color: '#ffffff' }), 22); st.frustumCulled = false; group.add(st);
  const legs = new Kit(); for (let i = 0; i < 5; i++) legs.box(0.24, 1.2, 2.4, '#6b57a6', [-6.4 + i * 3.8, 0.3, 5.2]); group.add(legs.build(mats));

  // Shirts on the rail
  const s = new THREE.Shape(); s.moveTo(-0.55, -1).lineTo(0.55, -1).lineTo(0.55, 0.3).lineTo(0.95, 0).lineTo(1.2, 0.42).lineTo(0.6, 0.95).lineTo(0.28, 1).quadraticCurveTo(0, 0.72, -0.28, 1).lineTo(-0.6, 0.95).lineTo(-1.2, 0.42).lineTo(-0.95, 0).lineTo(-0.55, 0.3).lineTo(-0.55, -1);
  const shirts = new THREE.InstancedMesh(new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: false, curveSegments: 5 }), new THREE.MeshStandardMaterial({ roughness: 0.75, side: THREE.DoubleSide }), N); shirts.frustumCulled = false; shirts.castShadow = true; group.add(shirts);
  const rail = new THREE.CatmullRomCurve3([[-10.4, 9.8, 4.6], [-2, 10.6, 6.2], [5, 9.8, 5.4], [6.4, 10.4, -2], [3, 10.8, -7.4], [-5, 10, -7.6], [-10.6, 10.6, -3]].map(([x, y, z]) => new THREE.Vector3(x, y, z)), true, 'centripetal');
  group.add(new THREE.Mesh(new THREE.TubeGeometry(rail, 120, 0.08, 5, true), new THREE.MeshStandardMaterial({ color: '#ffc83d' })));
  const posts = new Kit(); for (let i = 0; i < 7; i++) { const q = rail.getPointAt(i / 7); posts.box(0.18, q.y - 0.4, 0.18, '#8d78bd', [q.x, 0.4, q.z]); } group.add(posts.build(mats));

  // The ship
  const b = new Kit(), hull = new THREE.Shape(); hull.moveTo(-7, 0).lineTo(5.4, 0).lineTo(7.6, 2.2).lineTo(-7.6, 2.2).lineTo(-7, 0);
  b.solid(new THREE.ExtrudeGeometry(hull, { depth: 3.6, bevelEnabled: false }), '#4902bc', { at: [0, -0.6, -1.8] }); b.box(14.6, 0.16, 3.7, '#f97171', [-0.2, 1.6, 0]); b.box(2, 3.2, 3, '#fdfaff', [-6, 1.6, 0]); for (let i = 0; i < 3; i++) b.pane(0.7, 0.5, '#ffe0a8', 1.5, { at: [-4.98, 4, -1 + i], rot: [0, Math.PI / 2, 0] }); b.solid(new THREE.CylinderGeometry(0.4, 0.5, 1.8, 12), '#f97171', { at: [-6.2, 5.6, 0] });
  const ship = b.build(mats, 'ship'), AT = new THREE.Vector3(1, -0.4, 13.2); ship.position.copy(AT); group.add(ship);
  const boxes = Array.from({ length: 8 }, (_, i) => { const m = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.1, 1.5), new THREE.MeshStandardMaterial({ color: ['#ffc83d', '#2fb8a4', '#f97171', '#cbb8fb'][i % 4], roughness: 0.6 })); m.position.set(-3.3 + (i % 4) * 2.45, 2.3 + Math.floor(i / 4) * 1.12, 0); m.castShadow = true; ship.add(m); return m; });

  let speed = 0.35, run = 0, dyed = 1, was = new THREE.Color(DYES[0]), sail = 0;
  const o = new THREE.Object3D(), q = new THREE.Vector3(), tan = new THREE.Vector3(), mix = new THREE.Color(), white = new THREE.Color('#fdfaff');
  const api = {
    dye(i: number) { was = color.clone(); color.set(DYES[i]); dyed = 0; act.run(1.2, (u) => { dyed = u; }); cue('dye', group, { rate: 0.9 + i * 0.08 }); },
    line() { act.run(1, (u) => { speed = 0.35 + u * 1.9; }); cue('linestart', group); },
    /** Containers drop into place, then the ship leaves. */
    ship(done: () => void) {
      act.run(1, (u) => { speed = 2.25 - u * 1.9; }); let left = boxes.length;
      boxes.forEach((m, i) => { const y = 2.3 + Math.floor(i / 4) * 1.12; act.run(0.6, (u) => { m.visible = true; m.position.y = y + (1 - u) * 11; }, { delay: 0.2 + i * 0.2, ease: 'bounce.out', done: () => { if (--left === 0) { cue('horn', ship); act.run(9, (u) => { sail = u; ship.position.set(AT.x + u * u * 60, AT.y, AT.z + u * 6); }, { ease: 'sine.in' }); done(); } } }); cue('box', m, { delay: 0.42 + i * 0.2, rate: 0.9 + (i % 4) * 0.06 }); });
    },
    empty() { boxes.forEach((m) => { m.visible = false; }); },
    reset() { act.stop(); speed = 0.35; sail = 0; dyed = 1; ship.position.copy(AT); boxes.forEach((m, i) => { m.visible = true; m.position.y = 2.3 + Math.floor(i / 4) * 1.12; }); },
  };
  hum('sewing', needle, () => Math.min(1, speed / 2), () => 0.75 + speed * 0.16); hum('engine', ship, () => (sail > 0 && sail < 1 ? 0.8 : 0));
  const pos = cloth.attributes.position as THREE.BufferAttribute;
  return {
    group, api,
    tick(t: number, dt: number) {
      run += dt * speed; mix.copy(was).lerp(color, dyed); dye.color.copy(mix); (sheet.material as THREE.MeshStandardMaterial).color.copy(mix);
      spool.rotation.y = run * 2.2; needle.position.y = 8.1 + Math.abs(Math.sin(run * 6)) * 2; ship.rotation.z = Math.sin(t * 0.8) * 0.012; ship.position.y = AT.y + Math.sin(t * 0.7) * 0.12;
      for (let i = 0; i <= CW; i++) { const x = pos.getX(i), y = Math.sin(x * 1.1 + run * 4) * 0.13; pos.setY(i, y); pos.setY(i + CW + 1, y); } pos.needsUpdate = true;
      for (let i = 0; i < 22; i++) { const x = 8.4 - ((run * 1.6 + i * 0.75) % 16.5); o.position.set(x, 1.68 + Math.sin((x - 1.4) * 1.1 + run * 4) * 0.13, 5.2); o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.updateMatrix(); st.setMatrixAt(i, o.matrix); } st.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < N; i++) { const u = (run * 0.02 + i / N) % 1; rail.getPointAt(u, q); rail.getTangentAt(u, tan); o.position.set(q.x, q.y - 1.25, q.z); o.rotation.set(0, Math.atan2(-tan.z, tan.x), Math.sin(t * 2 + i) * 0.06); o.scale.setScalar(1.05); o.updateMatrix(); shirts.setMatrixAt(i, o.matrix); shirts.setColorAt(i, i % 3 === 2 ? white : mix); }
      shirts.instanceMatrix.needsUpdate = true; if (shirts.instanceColor) shirts.instanceColor.needsUpdate = true;
    },
  };
}
