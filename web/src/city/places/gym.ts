import * as THREE from 'three';
import { Kit, slab, type Materials } from '../kit';
import { acts } from '../act';
import { cue, hum } from '../cue';

const RUNNERS = 14, TRACK = 8;
/** A round gym with a running track around it, a barbell over the roof, and a gate that knows its members. */
export function makeGym(mats: Materials, calm: boolean) {
  const k = new Kit(), act = acts(calm), group = new THREE.Group();
  k.solid(new THREE.CylinderGeometry(10.6, 11, 0.4, 56), '#8573be', { at: [0, 0.2, 0] }); k.solid(new THREE.CylinderGeometry(7.6, 7.8, 0.3, 48), '#efe6ff', { at: [0, 0.5, 0] });
  const drum = (r: number, h: number, y: number, n: number, tone: string) => {
    k.solid(new THREE.CylinderGeometry(r, r, h, 48), tone, { at: [0, y + h / 2, 0] });
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; k.pane(((Math.PI * 2 * r) / n) * 0.8, h * 0.72, i % 5 === 0 ? '#ff9d7d' : i % 3 ? '#ffe0a8' : '#d5c8ff', 1.2, { at: [Math.sin(a) * (r + 0.05), y + h / 2, Math.cos(a) * (r + 0.05)], rot: [0, a, 0] }); }
    k.solid(new THREE.CylinderGeometry(r + 0.5, r + 0.5, 0.4, 48), '#fdfaff', { at: [0, y + h + 0.2, 0] });
  };
  drum(6.4, 4.4, 0.6, 24, '#3b2c6e'); drum(4.9, 3.6, 7, 18, '#3b2c6e');
  // The track floats around the first roof
  const ring = (a: number, b: number, y: number, c: string, h: number) => { const s = new THREE.Shape(); s.absarc(0, 0, b, 0, Math.PI * 2, false); const q = new THREE.Path(); q.absarc(0, 0, a, 0, Math.PI * 2, true); s.holes.push(q); const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 40 }); g.rotateX(-Math.PI / 2); k.solid(g, c, { at: [0, y, 0] }); };
  ring(6, 9.5, 5.4, '#f97171', 0.35); ring(9.4, 9.7, 5.4, '#fdfaff', 0.75);
  for (const r of [7.4, 8.6]) k.glow(new THREE.TorusGeometry(r, 0.045, 4, 80), '#ffffff', 1.1, { at: [0, 5.78, 0], rot: [Math.PI / 2, 0, 0] });
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + 0.31; k.box(0.3, 5.1, 0.3, '#ffc83d', [Math.sin(a) * 9, 0.4, Math.cos(a) * 9]); }
  // Gate
  for (const x of [-1.5, 1.5]) k.box(0.7, 3.4, 0.9, '#4902bc', [x, 0.4, 9]); k.box(3.9, 0.7, 1, '#4902bc', [0, 3.8, 9]);
  group.add(k.build(mats, 'gym'));
  const RED = new THREE.Color('#ff5a4f').multiplyScalar(2), GREEN = new THREE.Color('#5cf0b8').multiplyScalar(1.7), WAIT = new THREE.Color('#cbb8fb');
  const light = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.3, 1.06), new THREE.MeshBasicMaterial({ color: WAIT.clone() })); light.position.set(0, 4.15, 9); group.add(light);
  const lm = light.material as THREE.MeshBasicMaterial, arm = new THREE.Group(); arm.position.set(-1.2, 1.7, 9); const bar = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.2, 0.2), new THREE.MeshStandardMaterial({ color: '#ffc83d' })); bar.position.x = 1.15; arm.add(bar); group.add(arm);
  const guest = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 1, 6, 14), new THREE.MeshStandardMaterial({ color: '#ffc83d', roughness: 0.6 })); guest.castShadow = true; guest.visible = false; group.add(guest);
  const scan = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.08, 0.08), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffffff').multiplyScalar(2) })); scan.visible = false; group.add(scan);

  // Barbell
  const b = new Kit(); b.solid(new THREE.CylinderGeometry(0.2, 0.2, 12.4, 12), '#efe9ff', { rot: [0, 0, Math.PI / 2] }); ([[3.6, 2.1, '#f97171'], [4.35, 1.75, '#ffc83d'], [5, 1.3, '#8f6bff']] as const).forEach(([x, r, c]) => { for (const s of [-1, 1]) b.solid(new THREE.CylinderGeometry(r, r, 0.56, 32), c, { at: [s * x, 0, 0], rot: [0, 0, Math.PI / 2] }); });
  const bell = b.build(mats, 'barbell'); group.add(bell); const rods = [-1.6, 1.6].map((x) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 1, 10), new THREE.MeshStandardMaterial({ color: '#cbb8fb' })); m.position.x = x; group.add(m); return m; });
  const runners = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.28, 0.7, 4, 8), new THREE.MeshStandardMaterial({ roughness: 0.6 }), RUNNERS); runners.frustumCulled = false; runners.castShadow = true; ['#ffd9a1', '#8f6bff', '#ffffff', '#2fb8a4'].forEach((c, j) => { for (let i = j; i < RUNNERS; i += 4) runners.setColorAt(i, new THREE.Color(c)); }); group.add(runners);

  let pace = 0.5, want = 0.5, run = 0, lift = 0, last = 0;
  const m = new THREE.Matrix4();
  const api = {
    /** A member shows a card. The arm lifts only for an active membership. */
    scan(ok: boolean) {
      act.stop(); guest.visible = scan.visible = true; lm.color.copy(WAIT); arm.rotation.z = 0; (guest.material as THREE.MeshStandardMaterial).color.set(ok ? '#ffc83d' : '#cbb8fb'); cue('steps', guest);
      act.run(1, (u) => { guest.position.set(0, 1.4 + Math.abs(Math.sin(u * 14)) * 0.12, 15 - u * 4); }, { ease: 'power1.out' });
      cue('scan', scan, { delay: 0.95 }); act.run(0.8, (u) => { scan.position.set(0, 0.8 + Math.sin(u * Math.PI) * 2.6, 10.2); }, { delay: 0.8, done: () => {
        scan.visible = false; lm.color.copy(ok ? GREEN : RED); cue(ok ? 'gate' : 'refuse', arm);
        if (ok) { act.run(0.5, (u) => { arm.rotation.z = u * 1.35; }, { ease: 'back.out(1.5)' }); act.run(1.3, (u) => { guest.position.set(0, 1.4 + Math.abs(Math.sin(u * 16)) * 0.12, 11 - u * 4.6); guest.scale.setScalar(1 - Math.max(0, u - 0.8) * 4); }, { delay: 0.35, ease: 'none', done: () => { guest.visible = false; guest.scale.setScalar(1); act.run(0.4, (u) => { arm.rotation.z = 1.35 * (1 - u); }); } }); }
        else act.run(0.6, (u) => { guest.position.x = Math.sin(u * Math.PI * 4) * 0.18; });
      } });
    },
    train(kind: number) { want = [2.6, 1.6, 0.35][kind]; cue('whistle', group); },
    reset() { act.stop(); want = 0.5; guest.visible = scan.visible = false; arm.rotation.z = 0; lm.color.copy(WAIT); guest.scale.setScalar(1); },
  };
  hum('running', runners, () => Math.min(1, pace / 2.4), () => 0.8 + pace * 0.16);
  return {
    group, api,
    tick(t: number, dt: number) {
      pace += (want - pace) * Math.min(1, dt * 1.5); run += dt * pace; lift += dt * (0.5 + pace * 0.6);
      const up = Math.max(0, Math.sin(lift * 1.6)) ** 0.7; bell.position.y = 13.4 + up * 2.6; rods.forEach((r) => { const h = bell.position.y - 11; r.scale.y = h; r.position.y = 11 + h / 2; });
      const beat = Math.floor((lift * 1.6) / (Math.PI * 2)); if (beat !== last) { last = beat; cue('weight', bell, { gain: 0.5 + pace * 0.2 }); }
      for (let i = 0; i < RUNNERS; i++) { const a = -run * (0.22 + (i % 3) * 0.04) + (i / RUNNERS) * Math.PI * 2, r = TRACK + ((i % 3) - 1) * 0.95; m.makeTranslation(Math.sin(a) * r, 6.5 + Math.abs(Math.sin(run * 9 + i)) * 0.16, Math.cos(a) * r); runners.setMatrixAt(i, m); } runners.instanceMatrix.needsUpdate = true;
      if (scan.visible) scan.scale.x = 0.9 + Math.sin(t * 30) * 0.1;
    },
  };
}
