import * as THREE from 'three';
import { cue, hum } from '../cue';
import { Kit, slab, type Materials } from '../kit';
import { acts } from '../act';

const H = 11.6, W = 2.7, L = 6.2, FLOORS = 4;

/** Hospital: a cross-shaped block with a heartbeat running round it and a helicopter on the roof. */
export function makeHospital(mats: Materials, calm: boolean) {
  const k = new Kit(), act = acts(calm), group = new THREE.Group();
  k.solid(slab(19, 17, 0.16, 3), '#6a589f', { at: [0, 0.03, 0.6] });
  k.box(L * 2, H, W * 2, '#fdfaff', [0, 0.2, 0]); k.box(W * 2, H, L * 2, '#f1e9ff', [0, 0.2, 0]);
  k.box(L * 2 + 0.5, 0.5, W * 2 + 0.5, '#cbb8fb', [0, H + 0.2, 0]); k.box(W * 2 + 0.5, 0.52, L * 2 + 0.5, '#cbb8fb', [0, H + 0.2, 0]);
  // Entrance canopy
  k.box(5, 0.35, 2.6, '#f97171', [0, 2.6, L + 1.2]); for (const x of [-2.2, 2.2]) k.box(0.2, 2.5, 0.2, '#fdfaff', [x, 0.15, L + 2.2]);
  k.pane(3.6, 2.1, '#fff0d0', 1.7, { at: [0, 1.35, L + 0.03] });
  // Helipad
  k.solid(new THREE.CylinderGeometry(4, 3.4, 0.5, 36), '#5b4a92', { at: [0, H + 1.7, 0] }); k.solid(new THREE.CylinderGeometry(1.1, 1.6, 1.2, 12), '#b6a0e8', { at: [0, H + 1, 0] });
  k.glow(new THREE.TorusGeometry(3.3, 0.1, 4, 44), '#ffc83d', 1.5, { at: [0, H + 1.98, 0], rot: [Math.PI / 2, 0, 0] });
  for (const x of [-0.75, 0.75]) k.glow(new THREE.PlaneGeometry(0.4, 2.3), '#ffffff', 1.1, { at: [x, H + 1.97, 0], rot: [-Math.PI / 2, 0, 0] });
  k.glow(new THREE.PlaneGeometry(1.4, 0.4), '#ffffff', 1.1, { at: [0, H + 1.97, 0], rot: [-Math.PI / 2, 0, 0] });
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; k.glow(new THREE.SphereGeometry(0.13, 6, 5), '#ff6b5e', 2.4, { at: [Math.sin(a) * 3.8, H + 2, Math.cos(a) * 3.8] }); }
  group.add(k.build(mats, 'hospital'));

  // Outline of the cross, used for the windows and the heartbeat
  const out = (e: number): [number, number][] => { const w = W + e, l = L + e; return [[-w, l], [w, l], [w, w], [l, w], [l, -w], [w, -w], [w, -l], [-w, -l], [-w, -w], [-l, -w], [-l, w], [-w, w]]; };
  const spots: { m: THREE.Matrix4; floor: number }[] = [];
  out(0.03).forEach(([x1, z1], i, all) => {
    const [x2, z2] = all[(i + 1) % all.length], len = Math.hypot(x2 - x1, z2 - z1), n = Math.max(2, Math.round(len / 1.25)), a = Math.atan2(-(z2 - z1), x2 - x1);
    for (let f = 0; f < FLOORS; f++) for (let j = 0; j < n; j++) {
      const u = (j + 0.5) / n; if (f === 0 && i === 0) continue;
      spots.push({ floor: f, m: new THREE.Matrix4().compose(new THREE.Vector3(x1 + (x2 - x1) * u, 1.6 + f * 2.25, z1 + (z2 - z1) * u), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), a), new THREE.Vector3((len / n) * 0.74, 1.25, 1)) });
    }
  });
  const windows = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mats.pane, spots.length); group.add(windows);
  const WARM = [new THREE.Color('#ffd9a1'), new THREE.Color('#ffe9cb'), new THREE.Color('#8f79cf')], BUSY = new THREE.Color('#ff8f7d').multiplyScalar(1.9), DIM = new THREE.Color('#7f6ac0');
  function paint(floor: number) { spots.forEach((s, i) => windows.setColorAt(i, floor < 0 ? WARM[(i * 7) % 5 === 0 ? 2 : i % 2] : s.floor === floor ? BUSY : DIM)); windows.instanceColor!.needsUpdate = true; }
  spots.forEach((s, i) => windows.setMatrixAt(i, s.m)); paint(-1); windows.computeBoundingSphere();

  // Heartbeat ribbon
  const pts = out(0.34), pos: number[] = [], us: number[] = [], idx: number[] = []; let run = 0;
  pts.concat([pts[0]]).forEach(([x, z], i, all) => { if (i) run += Math.hypot(x - all[i - 1][0], z - all[i - 1][1]); for (const v of [0, 1]) { pos.push(x, 9.75 + v * 1.9, z); us.push(run, v); } if (i) { const b = i * 2; idx.push(b - 2, b, b - 1, b - 1, b, b + 1); } });
  const ribbon = new THREE.BufferGeometry();
  ribbon.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); ribbon.setAttribute('uv', new THREE.Float32BufferAttribute(us, 2)); ribbon.setIndex(idx);
  const beat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { uX: { value: 0 }, uLen: { value: run }, uGain: { value: 1 } },
    vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float uX,uLen,uGain; varying vec2 vU;
      float bump(float x,float c,float w){ return max(0.,1.-abs(x-c)/w); }
      float wave(float x){ x=fract(x/6.)*6.; return .42+.1*bump(x,1.6,.35)-.14*bump(x,2.25,.16)+.5*bump(x,2.55,.2)-.3*bump(x,2.88,.18)+.13*bump(x,3.7,.45); }
      void main(){ float d=abs(vU.y-wave(vU.x)), slope=abs(wave(vU.x+.04)-wave(vU.x-.04))/.08; d/=sqrt(1.+slope*slope*3.);
        float tail=fract((vU.x-uX)/(uLen*.5)); float g=.25+pow(tail,3.)*1.8;
        float line=smoothstep(.06,.02,d)+smoothstep(.22,0.,d)*.25;
        gl_FragColor=vec4(mix(vec3(.028,.012,.085),vec3(1.,.27,.24)*g*uGain,clamp(line,0.,1.)),1.);
        #include <colorspace_fragment>
      }`,
  });
  group.add(new THREE.Mesh(ribbon, beat));
  let pulse = 1;

  // Cross sign
  const c = new Kit(); c.solid(new THREE.BoxGeometry(2.9, 0.95, 0.7), '#f97171'); c.solid(new THREE.BoxGeometry(0.95, 2.9, 0.7), '#f97171');
  for (const z of [0.37, -0.37]) { c.glow(new THREE.PlaneGeometry(2.4, 0.5), '#fff2ee', 1.3, { at: [0, 0, z] }); c.glow(new THREE.PlaneGeometry(0.5, 2.4), '#fff2ee', 1.3, { at: [0, 0, z] }); }
  const cross = c.build(mats, 'cross'); cross.position.set(5.6, 4.6, 6); group.add(cross);
  const pole = new Kit().box(0.3, 3.2, 0.3, '#fdfaff', [5.6, 0.1, 6]).build(mats); group.add(pole);

  // Ambulance
  const a = new Kit();
  a.box(3, 1.6, 1.5, '#fdfaff', [-0.3, 0.35, 0]); a.box(1, 1.1, 1.45, '#fdfaff', [1.65, 0.35, 0]); a.box(4, 0.24, 1.54, '#f97171', [0.1, 0.85, 0]); a.pane(0.75, 0.5, '#ffe9cb', 1.2, { at: [2.16, 1.15, 0], rot: [0, Math.PI / 2, 0] });
  for (const x of [-1.1, 1.5]) for (const z of [-0.7, 0.7]) a.solid(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 12), '#1f1642', { at: [x, 0.34, z], rot: [Math.PI / 2, 0, 0] });
  const van = a.build(mats, 'ambulance'); van.position.set(-5.8, 0.15, 7.2); group.add(van);
  const siren = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.25, 1), new THREE.MeshBasicMaterial()); siren.position.set(0.9, 2.05, 0); van.add(siren);

  // Helicopter
  const h = new Kit();
  h.solid(new THREE.SphereGeometry(1, 16, 12), '#fdfaff', { scale: [1.5, 1, 1.05] }); h.solid(new THREE.CylinderGeometry(0.16, 0.34, 3, 8), '#fdfaff', { at: [-2.6, 0.2, 0], rot: [0, 0, Math.PI / 2] });
  h.solid(new THREE.BoxGeometry(0.7, 1.1, 0.12), '#f97171', { at: [-4, 0.6, 0], rot: [0, 0, 0.3] }); h.solid(new THREE.CylinderGeometry(0.12, 0.12, 0.6, 6), '#5b4a92', { at: [0, 1.2, 0] });
  h.glow(new THREE.SphereGeometry(0.74, 14, 10), '#ffe2b3', 1.1, { at: [0.72, 0.1, 0] }); h.solid(new THREE.BoxGeometry(2.4, 0.3, 2.14), '#f97171', { at: [-0.1, -0.35, 0] });
  for (const z of [-0.8, 0.8]) { h.solid(new THREE.BoxGeometry(2.6, 0.1, 0.12), '#5b4a92', { at: [0, -1.35, z] }); h.solid(new THREE.BoxGeometry(0.1, 0.6, 0.1), '#5b4a92', { at: [0.5, -1.1, z] }); h.solid(new THREE.BoxGeometry(0.1, 0.6, 0.1), '#5b4a92', { at: [-0.6, -1.1, z] }); }
  const heli = h.build(mats, 'helicopter'), rotor = new THREE.Group(); heli.traverse((x) => { x.castShadow = false; });
  const blade = new THREE.MeshStandardMaterial({ color: '#d9ccff' }); for (const r of [0, Math.PI / 2]) { const b = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.06, 0.26), blade); b.rotation.y = r; rotor.add(b); }
  rotor.position.y = 1.5; heli.add(rotor); group.add(heli);
  const PAD = new THREE.Vector3(0, H + 3.45, 0); heli.position.copy(PAD);

  // Three routes of light, one for each quote
  const routes = [[-34, 30], [4, 40], [36, 26]].map(([x, z]) => {
    const curve = new THREE.CatmullRomCurve3([PAD.clone(), new THREE.Vector3(x * 0.3, 22, z * 0.3), new THREE.Vector3(x * 0.7, 25, z * 0.7), new THREE.Vector3(x, 23, z)]);
    const mat = new THREE.MeshBasicMaterial({ color: '#ffb27d', transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending });
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.12, 5), mat), end = new THREE.Mesh(new THREE.SphereGeometry(0.7, 14, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc83d').multiplyScalar(1.6) }));
    end.position.set(x, 23, z); mesh.visible = end.visible = false; group.add(mesh, end); return { curve, mesh, mat, end };
  });
  const ahead = new THREE.Vector3();
  let spin = 1.5;

  const api = {
    heli,
    floor(i: number) { paint(i); },
    visit() { pulse = 2.6; cue('monitor', cross); act.run(1.2, (u) => { cross.scale.setScalar(1 + Math.sin(u * Math.PI * 3) * 0.12); }); },
    compare(pick: number) { pulse = 1.5; cue('scanup', routes[pick].end, { rate: 0.9 + pick * 0.08, gain: 0.7 }); routes.forEach((r, i) => { r.mesh.visible = r.end.visible = true; act.run(0.4, (u) => { r.mat.opacity = i === pick ? 0.35 + u * 0.6 : 0.22; r.end.scale.setScalar(i === pick ? 1 + u * 0.7 : 0.7); }); }); },
    fly(pick: number, done: () => void) {
      routes.forEach((r, i) => { r.mesh.visible = r.end.visible = i === pick; });
      act.run(1.4, (u) => { spin = 1.5 + u * 24; });
      act.run(7, (u) => { const r = routes[pick].curve; r.getPointAt(Math.min(u, 0.985), heli.position); r.getPointAt(Math.min(u + 0.01, 1), ahead); const y = heli.position.y; heli.rotation.set(0, Math.atan2(-(ahead.z - heli.position.z), ahead.x - heli.position.x), -Math.sin(u * Math.PI) * 0.16); heli.position.y = y; routes[pick].end.scale.setScalar(Math.max(0.001, 1.7 * Math.min(1, (0.94 - u) * 8))); }, { delay: 1.2, ease: 'power1.inOut', done });
    },
    reset() { act.stop(); pulse = 1; spin = 1.5; paint(-1); cross.scale.setScalar(1); heli.position.copy(PAD); heli.rotation.set(0, 0.5, 0); routes.forEach((r) => { r.mesh.visible = r.end.visible = false; }); },
  };
  api.reset(); hum('heli', heli, () => Math.max(0, (spin - 1.6) / 24), () => 0.55 + (spin / 25.5) * 0.45);
  const RED = new THREE.Color('#ff5a4f').multiplyScalar(2.4), BLUE = new THREE.Color('#8f9bff').multiplyScalar(2);
  return {
    group, api,
    tick(t: number, dt: number) {
      beat.uniforms.uX.value += dt * 9 * pulse; beat.uniforms.uGain.value = 0.8 + pulse * 0.35;
      cross.rotation.y = t * 0.6; rotor.rotation.y += dt * spin;
      (siren.material as THREE.MeshBasicMaterial).color.copy(Math.floor(t * 3) % 2 ? RED : BLUE);
    },
  };
}
