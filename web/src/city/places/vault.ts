import * as THREE from 'three';
import { cue, hum } from '../cue';
import { Kit, slab, type Materials } from '../kit';
import { acts, spring } from '../act';

const PETALS = 8, R = 5.5, RIM = 4.2, POSTS = 4;
const postAt = (i: number) => { const a = -0.78 + (i / (POSTS - 1)) * 1.56; return new THREE.Vector3(Math.sin(a) * 8, 0, Math.cos(a) * 8); };

/** Domed vault: eight petals that open, under a shield of light. */
export function makeVault(mats: Materials, calm: boolean) {
  const k = new Kit(), act = acts(calm), group = new THREE.Group();
  k.solid(slab(19, 19, 0.16, 9), '#6a589f', { at: [0, 0.03, 0] });
  k.solid(new THREE.CylinderGeometry(6.9, 7.3, 0.5, 40), '#efe6ff', { at: [0, 0.4, 0] });
  k.solid(new THREE.CylinderGeometry(6.4, 6.8, 0.4, 40), '#d9c9fb', { at: [0, 0.8, 0] });
  k.solid(new THREE.CylinderGeometry(4.9, 4.9, 3, 32, 1, true), '#7a65b4', { at: [0, 2.4, 0] });
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a);
    k.solid(new THREE.CylinderGeometry(0.24, 0.28, 2.9, 8), '#fdfaff', { at: [s * 5.7, 2.4, c * 5.7] });
    const b = a + Math.PI / 20;
    k.pane(0.95, 2, i === 0 || i === 19 ? '#ffc83d' : '#ffdcae', i === 0 || i === 19 ? 1.5 : 1.1, { at: [Math.sin(b) * 4.96, 2.3, Math.cos(b) * 4.96], rot: [0, b, 0] });
  }
  k.solid(new THREE.CylinderGeometry(6.1, 6.1, 0.45, 40, 1), '#f6f0ff', { at: [0, 4.05, 0] });
  k.solid(new THREE.CylinderGeometry(4.7, 4.7, 0.1, 32), '#3b2c6e', { at: [0, 4.3, 0] });
  k.glow(new THREE.TorusGeometry(6.05, 0.07, 5, 60), '#ffb27d', 1.8, { at: [0, 4.05, 0], rot: [Math.PI / 2, 0, 0] });
  for (let i = 0; i < POSTS; i++) { const p = postAt(i); k.solid(new THREE.CylinderGeometry(0.34, 0.5, 2.2, 8), '#cbb8fb', { at: [p.x, 1.2, p.z] }); }
  group.add(k.build(mats, 'vault'));

  // Petals, hinged at the rim
  const skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.25, side: THREE.DoubleSide });
  const petals = Array.from({ length: PETALS }, (_, i) => {
    const w = (Math.PI * 2) / PETALS, mid = i * w, p = new Kit();
    const px = Math.sin(mid) * R, pz = Math.cos(mid) * R;
    // three.js measures the sphere from -x, so shift it to centre on `mid`
    p.solid(new THREE.SphereGeometry(R, 7, 9, mid + Math.PI / 2 - w / 2 + 0.015, w - 0.03, 0, Math.PI / 2), i % 2 ? '#8f6bff' : '#e4d8fb', { at: [-px, 0, -pz] });
    const g = p.build({ ...mats, solid: skin }, 'petal'), hinge = new THREE.Group();
    hinge.position.set(px, RIM + 0.1, pz); hinge.add(g); group.add(hinge);
    return { hinge, axis: new THREE.Vector3(pz, 0, -px).normalize() };
  });
  let openness = 0;
  const setOpen = (u: number) => { openness = u; petals.forEach(({ hinge, axis }) => hinge.quaternion.setFromAxisAngle(axis, u * 1.05)); };

  // Emblem inside
  const s = new THREE.Shape();
  s.moveTo(0, 1.7).bezierCurveTo(0.6, 1.35, 1.1, 1.2, 1.45, 1.2).lineTo(1.45, 0.1).bezierCurveTo(1.45, -0.9, 0.7, -1.5, 0, -1.9).bezierCurveTo(-0.7, -1.5, -1.45, -0.9, -1.45, 0.1).lineTo(-1.45, 1.2).bezierCurveTo(-1.1, 1.2, -0.6, 1.35, 0, 1.7);
  const e = new Kit();
  const ext = (depth: number) => new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 8 });
  e.solid(ext(0.5), '#ffc83d', { at: [0, 0, -0.25], scale: 1.25 }); e.solid(ext(0.7), '#4902bc', { at: [0, 0, -0.35] });
  for (const z of [0.4, -0.4]) { e.glow(new THREE.BoxGeometry(0.34, 1, 0.08), '#ffffff', 1.5, { at: [-0.5, -0.25, z], rot: [0, 0, 0.75] }); e.glow(new THREE.BoxGeometry(0.34, 1.8, 0.08), '#ffffff', 1.5, { at: [0.35, 0.1, z], rot: [0, 0, -0.6] }); }
  const emblem = e.build(mats, 'emblem'); group.add(emblem);

  // The shield of light
  const shieldMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uGain: { value: 1 }, uColor: { value: new THREE.Color('#a98bff') } },
    vertexShader: 'varying vec3 vN, vV, vP; void main(){ vP=position; vN=normalize(normalMatrix*normal); vec4 m=modelViewMatrix*vec4(position,1.); vV=normalize(-m.xyz); gl_Position=projectionMatrix*m; }',
    fragmentShader: `uniform float uTime,uGain; uniform vec3 uColor; varying vec3 vN,vV,vP;
      void main(){ float f=pow(1.-abs(dot(normalize(vN),normalize(vV))),2.6); float band=smoothstep(.35,0.,abs(fract(vP.y*.09-uTime*.12)-.5));
        float a=atan(vP.z,vP.x)*12./3.14159, g=max(smoothstep(.06,0.,abs(fract(a)-.5)),smoothstep(.07,0.,abs(fract(vP.y*.75)-.5)));
        gl_FragColor=vec4(uColor*(.7+band*.6),(f*.55+g*(.05+band*.12))*uGain);
        #include <colorspace_fragment>
      }`,
  });
  const shield = new THREE.Mesh(new THREE.SphereGeometry(8.9, 48, 20, 0, Math.PI * 2, 0, Math.PI / 2), shieldMat);
  shield.position.y = 0.3; group.add(shield);

  // The claim, the lamps it passes, and the payout
  const d = new Kit();
  d.glow(new THREE.BoxGeometry(1.5, 2, 0.08), '#fffaf0', 1.15); d.solid(new THREE.BoxGeometry(1.62, 2.12, 0.05), '#f97171', { at: [0, 0, 0] });
  for (let i = 0; i < 5; i++) for (const z of [0.06, -0.06]) d.solid(new THREE.BoxGeometry(i === 0 ? 0.6 : 1.05, 0.12, 0.02), i ? '#7a6a9e' : '#4902bc', { at: [i === 0 ? -0.22 : 0, 0.66 - i * 0.32, z] });
  const doc = d.build(mats, 'claim'); doc.visible = false; group.add(doc);
  const lampGeo = new THREE.SphereGeometry(0.52, 14, 10);
  const OFF = new THREE.Color('#6a589f'), YES = new THREE.Color('#5cf0b8').multiplyScalar(1.5), ASK = new THREE.Color('#ffc83d').multiplyScalar(1.8);
  const lamps = Array.from({ length: POSTS }, (_, i) => { const l = new THREE.Mesh(lampGeo, new THREE.MeshBasicMaterial({ color: OFF })); l.position.copy(postAt(i)).setY(2.7); group.add(l); return l; });
  const lamp = (i: number, c: THREE.Color) => (lamps[i].material as THREE.MeshBasicMaterial).color.copy(c);

  const COINS = 44, coins = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.34, 0.34, 0.1, 14), new THREE.MeshStandardMaterial({ color: '#ffc83d', emissive: '#a86400', roughness: 0.3, metalness: 0.4 }), COINS);
  coins.visible = false; coins.frustumCulled = false; group.add(coins);
  const o = new THREE.Object3D();
  function pour(u: number) {
    for (let i = 0; i < COINS; i++) {
      const a = THREE.MathUtils.clamp(u * 1.9 - (i / COINS) * 0.9, 0, 1), stack = i % 11, col = Math.floor(i / 11);
      const x = (-1.5 + col) * 1.05, y = 0.3 + stack * 0.13;
      o.position.set(x * a + Math.sin(i * 5) * (1 - a) * 0.8, 7 + (y - 7) * a * a + Math.sin(a * Math.PI) * 4.2, 9 * a);
      o.rotation.set((1 - a) * i, (1 - a) * i * 2, 0); o.scale.setScalar(a > 0 && a <= 1 ? 1 : 0.0001); o.updateMatrix(); coins.setMatrixAt(i, o.matrix);
    }
    coins.instanceMatrix.needsUpdate = true;
  }
  const spot = new THREE.Vector3(), from = new THREE.Vector3();
  const above = (i: number) => spot.copy(postAt(i)).setY(4.9);
  let busy = false, face = 0;

  const api = {
    /** The claim arrives from the city. */
    file() {
      busy = true; doc.visible = true; doc.scale.setScalar(1); cue('paper', doc, { delay: 0.2 }); cue('paper', doc, { delay: 1.3, gain: 0.7 });
      act.run(1.8, (u) => { const p = above(0); doc.position.set(-15 + (p.x + 15) * u, 13 + (p.y - 13) * u + Math.sin(u * Math.PI) * 2, 13 + (p.z - 13) * u); }, { ease: 'power2.out' });
      act.run(0.8, (u) => setOpen(openness * (1 - u)));
    },
    /** One rule has been checked. `ok` false means a person has to look. */
    check(i: number, ok: boolean) { busy = true; doc.visible = true; cue(ok ? 'ok' : 'ask', lamps[i], { rate: 1 + i * 0.06, delay: calm ? 0 : 0.35 }); from.copy(above(i)); const a = doc.position.clone(), b = from.clone(); act.run(0.5, (u) => { doc.position.lerpVectors(a, b, u); if (u > 0.7) lamp(i, ok ? YES : ASK); }); },
    decide() {
      busy = true; cue('dome', emblem);
      act.run(1.6, setOpen, { ease: spring });
      const a = doc.position.clone(); act.run(1.5, (u) => { doc.position.set(a.x * (1 - u), a.y + (6 - a.y) * u + Math.sin(u * Math.PI) * 6, a.z * (1 - u)); doc.scale.setScalar(1 - u * 0.95); }, { delay: 0.4, done: () => { doc.visible = false; } });
    },
    pay(done: () => void) { busy = true; doc.visible = false; setOpen(1); coins.visible = true; cue('coins', emblem); act.run(3.2, pour, { ease: 'none', done }); },
    reset() { act.stop(); busy = false; doc.visible = coins.visible = false; lamps.forEach((_, i) => lamp(i, OFF)); setOpen(0); },
  };
  setOpen(0);
  return {
    group, api,
    tick(t: number) {
      if (!busy && !calm) setOpen(Math.max(0, Math.sin(t * 0.42)) ** 2 * 0.75);
      face += ((busy && openness > 0.5 ? 1 : 0) - face) * 0.04; // turns to the visitor once a decision is made
      emblem.rotation.y = (1 - face) * ((t * 0.7) % (Math.PI * 2)) + face * Math.sin(t * 0.9) * 0.45; emblem.position.y = 6.5 + openness * 4.6 + Math.sin(t * 1.2) * 0.15;
      doc.rotation.y = Math.sin(t * 1.4) * 0.4 + 0.1; shieldMat.uniforms.uTime.value = t; shieldMat.uniforms.uGain.value = 1 - openness * 0.55;
    },
  };
}
