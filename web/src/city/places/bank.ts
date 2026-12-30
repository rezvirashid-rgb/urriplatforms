import * as THREE from 'three';
import { Kit, slab, type Materials } from '../kit';
import { acts } from '../act';
import { cue, hum } from '../cue';

const GOLD = '#ffc83d', DOOR = new THREE.Vector3(0, 4.35, 5.2), R = 2.9;

/** A bank with a round vault door in its front. The door opens when an officer approves the file. */
export function makeBank(mats: Materials, calm: boolean) {
  const k = new Kit(), act = acts(calm), group = new THREE.Group();
  k.solid(slab(19, 16, 0.3, 4), '#8573be', { at: [0, 0, 0] }); k.solid(slab(17, 13.6, 0.3, 3), '#d9c9fb', { at: [0, 0.3, 0] }); k.solid(slab(15.6, 12, 0.3, 2.4), '#f6f0ff', { at: [0, 0.6, 0] });
  // The hall, with a round opening in its front
  const wall = new THREE.Shape(); wall.moveTo(-6.6, 0).lineTo(6.6, 0).lineTo(6.6, 7.4).lineTo(-6.6, 7.4).lineTo(-6.6, 0);
  const hole = new THREE.Path(); hole.absarc(0, DOOR.y - 0.9, R, 0, Math.PI * 2, true); wall.holes.push(hole);
  k.solid(new THREE.ExtrudeGeometry(wall, { depth: 0.9, bevelEnabled: false, curveSegments: 40 }), '#efe6ff', { at: [0, 0.9, 4] });
  k.box(13.2, 7.4, 0.3, '#cbb8fb', [0, 0.9, -4.6]); for (const x of [-6.45, 6.45]) k.box(0.3, 7.4, 9, '#d9c9fb', [x, 0.9, 0]);
  k.box(12.8, 7.2, 0.3, '#2b1a5c', [0, 0.9, 0.4]);
  for (let i = 0; i < 6; i++) for (const z of [4.95, -4.95]) { const x = -5.9 + i * 2.36; if (z > 0 && Math.abs(x) < 3.2) continue; k.solid(new THREE.CylinderGeometry(0.42, 0.5, 6.6, 14), '#fdfaff', { at: [x, 4.3, z] }); k.box(1.15, 0.3, 1.15, GOLD, [x, 7.6, z]); }
  k.box(14.4, 0.9, 11.4, '#fdfaff', [0, 8.2, 0]); k.box(14.6, 0.16, 11.6, GOLD, [0, 8.55, 0]);
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) k.pane(0.9, 3.6, '#ffe0a8', 1.15, { at: [s * 6.62, 4.4, -3.6 + i * 1.44], rot: [0, (s * Math.PI) / 2, 0] });
  // Three glass steps rising behind it, with gold fins
  let y = 9.1;
  for (const [w, d, h] of [[10.4, 8, 5.2], [7.6, 6, 4.6], [4.8, 4, 3.6]]) {
    k.box(w, h, d, '#8f79cf', [0, y, -0.6]);
    const n = Math.round(w / 1.1), m = Math.round(d / 1.1);
    for (const z of [1, -1]) for (let i = 0; i <= n; i++) { const x = -w / 2 + (i * w) / n; k.box(0.12, h + 0.5, 0.3, GOLD, [x, y, -0.6 + z * (d / 2 + 0.1)]); if (i < n) for (let f = 0; f < h - 0.7; f += 1.05) k.pane((w / n) * 0.8, 0.8, (i * 7 + f * 3) % 5 > 1 ? '#ffe7bd' : '#5b479c', 1.05, { at: [x + w / n / 2, y + 0.7 + f, -0.6 + z * (d / 2 + 0.03)], rot: [0, z > 0 ? 0 : Math.PI, 0] }); }
    for (const s of [1, -1]) for (let i = 0; i < m; i++) for (let f = 0; f < h - 0.7; f += 1.05) k.pane((d / m) * 0.8, 0.8, (i * 5 + f * 3) % 4 > 1 ? '#ffe7bd' : '#5b479c', 1, { at: [s * (w / 2 + 0.03), y + 0.7 + f, -0.6 - d / 2 + (i + 0.5) * (d / m)], rot: [0, (s * Math.PI) / 2, 0] });
    y += h; k.box(w + 0.6, 0.3, d + 0.6, '#fdfaff', [0, y, -0.6]); y += 0.3;
  }
  // Bars of gold on the shelves inside
  for (let r = 0; r < 4; r++) for (let i = 0; i < 6; i++) k.glow(new THREE.BoxGeometry(0.72, 0.26, 0.3), GOLD, 1.25, { at: [-2.3 + i * 0.92, 2.6 + r * 1.05, 1.3] });
  group.add(k.build(mats, 'bank'));

  const coinKit = new Kit();
  coinKit.solid(new THREE.CylinderGeometry(1.7, 1.7, 0.36, 40), GOLD, { rot: [Math.PI / 2, 0, 0] });
  for (const z of [0.2, -0.2]) { coinKit.glow(new THREE.TorusGeometry(1.36, 0.07, 6, 40), '#fff3cf', 1.5, { at: [0, 0, z] }); for (const x of [-0.42, 0.42]) coinKit.glow(new THREE.BoxGeometry(0.24, 1.3, 0.08), '#fff3cf', 1.3, { at: [x, 0.08, z] }); coinKit.glow(new THREE.BoxGeometry(1.08, 0.24, 0.08), '#fff3cf', 1.3, { at: [0, -0.66, z] }); }
  const coin = coinKit.build(mats, 'coin'); coin.position.set(0, y + 2.3, -0.6); group.add(coin);

  // The door, hinged on its left edge
  const steel = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.55 });
  const d = new Kit(), face = (r: number, h: number, z: number, c: string) => d.solid(new THREE.CylinderGeometry(r, r, h, 48), c, { at: [0, 0, z], rot: [Math.PI / 2, 0, 0] });
  face(R - 0.04, 0.5, 0, '#cfc4ee'); face(R - 0.5, 0.2, 0.32, '#a996dd'); face(R - 1.05, 0.2, 0.46, '#e9e0fc');
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; d.solid(new THREE.CylinderGeometry(0.15, 0.15, 0.24, 10), GOLD, { at: [Math.cos(a) * 2.6, Math.sin(a) * 2.6, 0.3], rot: [Math.PI / 2, 0, 0] }); }
  const leaf = d.build({ ...mats, solid: steel }, 'door'), hinge = new THREE.Group(); hinge.position.set(-R, DOOR.y, DOOR.z - 0.2); leaf.position.x = R; hinge.add(leaf); group.add(hinge);
  const w = new Kit(); w.solid(new THREE.TorusGeometry(1.15, 0.13, 8, 36), GOLD); for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; w.solid(new THREE.CylinderGeometry(0.09, 0.09, 1.5, 8), GOLD, { at: [Math.cos(a) * 0.72, Math.sin(a) * 0.72, 0], rot: [0, 0, a + Math.PI / 2] }); w.solid(new THREE.SphereGeometry(0.2, 10, 8), '#fdfaff', { at: [Math.cos(a) * 1.5, Math.sin(a) * 1.5, 0] }); }
  const wheel = w.build({ ...mats, solid: steel }, 'wheel'); wheel.position.z = 0.8; leaf.add(wheel);

  // Light that pours out of the open door, and the message that leaves for the other bank
  const rays = new THREE.Mesh(new THREE.CylinderGeometry(R - 0.2, R + 3.4, 11, 40, 1, true), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uOn: { value: 0 } },
    vertexShader: 'varying float vV; void main(){ vV = uv.y; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float uOn; varying float vV; void main(){ gl_FragColor = vec4(1.,.8,.36, uOn*pow(vV,2.2)*.34);
      #include <colorspace_fragment>
    }`,
  }));
  rays.rotation.x = -Math.PI / 2; rays.position.set(0, DOOR.y, DOOR.z + 5.5); group.add(rays);
  const lamps = [0, 1, 2, 3].map((i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 10), new THREE.MeshBasicMaterial()); m.position.set(-3 + i * 2, 8.66, 5.9); group.add(m); return m; });
  const OFF = new THREE.Color('#6a589f'), YES = new THREE.Color('#5cf0b8').multiplyScalar(1.5), ASK = new THREE.Color('#ff7d6e').multiplyScalar(1.8);
  const lamp = (i: number, c: THREE.Color) => (lamps[i].material as THREE.MeshBasicMaterial).color.copy(c);
  const sk = new Kit(); sk.glow(new THREE.BoxGeometry(1.3, 1.75, 0.06), '#fffaf0', 1.1); for (let i = 0; i < 5; i++) for (const z of [0.05, -0.05]) sk.solid(new THREE.BoxGeometry(i ? 0.92 : 0.5, 0.1, 0.02), i ? '#7a6a9e' : '#4902bc', { at: [i ? 0 : -0.2, 0.58 - i * 0.28, z] });
  const first = sk.build(mats, 'paper'), papers = [first, first.clone(), first.clone(), first.clone()]; papers.forEach((x) => { x.visible = false; group.add(x); });
  const star = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(GOLD).multiplyScalar(2.4) })); star.visible = false; group.add(star);

  const rest = (i: number) => new THREE.Vector3(-3.6 + i * 2.4, 10.6 + (i % 2) * 0.5, 7.6);
  let turning = 0;
  const open = (u: number) => { hinge.rotation.y = -u * 1.95; (rays.material as THREE.ShaderMaterial).uniforms.uOn.value = Math.min(1, u * 1.4); };
  const api = {
    /** Four papers of the file arrive. */
    file() {
      papers.forEach((x, i) => { const to = rest(i); act.run(1.1, (u) => { x.visible = true; x.position.set(to.x + (1 - u) * -16, to.y + (1 - u) * 9 + Math.sin(u * Math.PI) * 2, to.z + (1 - u) * 8); x.rotation.set((1 - u) * 3, (1 - u) * 4, 0); }, { delay: i * 0.22, ease: 'power2.out' }); cue('paper', group, { delay: i * 0.22, rate: 1 + i * 0.05 }); });
    },
    check(i: number, ok: boolean) { lamp(i, ok ? YES : ASK); cue(ok ? 'ok' : 'ask', lamps[i], { rate: 1 + i * 0.06 }); const x = papers[i], z = rest(i).z; act.run(0.5, (u) => { x.position.z = z + Math.sin(u * Math.PI) * 1.2; }); },
    /** The officer says yes: the wheel turns, the bolts slide and the door swings. */
    approve(done: () => void) {
      cue('wheel', hinge); act.run(1.5, (u) => { turning = u * 9; }, { ease: 'power2.inOut' });
      cue('bolt', hinge, { delay: 1.45 }); cue('vault', hinge, { delay: 1.6 });
      papers.forEach((x) => { const a = x.position.clone(); act.run(1.1, (u) => { x.position.set(a.x * (1 - u), a.y + (DOOR.y - a.y) * u, a.z + (3 - a.z) * u); x.scale.setScalar(1 - u * 0.8); }, { delay: 1.9, done: () => { x.visible = false; x.scale.setScalar(1); } }); });
      act.run(2.2, open, { delay: 1.6, ease: 'power2.inOut', done: () => {
        cue('sent', star); star.visible = true; act.run(2.2, (u) => { star.position.set(u * 26, DOOR.y + u * 24 + Math.sin(u * Math.PI) * 5, DOOR.z + 3 + u * 10); star.scale.setScalar(1.4 - u); }, { ease: 'power1.in', done: () => { star.visible = false; } }); done();
      } });
    },
    refuse() { cue('refuse', hinge); act.run(0.7, (u) => { turning = Math.sin(u * Math.PI * 4) * 0.25; }); },
    reset() { act.stop(); open(0); turning = 0; star.visible = false; papers.forEach((x) => { x.visible = false; x.scale.setScalar(1); }); lamps.forEach((_, i) => lamp(i, OFF)); },
  };
  api.reset();
  hum('hum', coin, () => 0.35, () => 0.8);
  return { group, api, tick(t: number) { coin.rotation.y = t * 0.8; wheel.rotation.z = -turning; papers.forEach((x, i) => { if (x.visible) x.rotation.z = Math.sin(t * 1.3 + i) * 0.06; }); } };
}
