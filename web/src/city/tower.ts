import * as THREE from 'three';
import { Kit, slab, seeded, type Materials } from './kit';
import { acts } from './act';
import { cue } from './cue';

/** The Urri tower: a letter U made of stacked platforms. */
export function makeTower(mats: Materials, calm: boolean, homes: THREE.Vector3[]) {
  const k = new Kit();
  const rnd = seeded(7);
  const depth = 9, leg = 6.6, half = 10, floor = 1.05;
  const tops = [43, 37]; // left and right legs
  const bowl = 18;       // height where the two legs separate fully

  // Plaza: three wide steps and a glowing pool under the U
  k.solid(slab(34, 26, 0.35, 9), '#7a66b4', { at: [0, 0, 0] });
  k.solid(slab(28, 20, 0.35, 7), '#8d79c6', { at: [0, 0.35, 0] });
  k.solid(slab(20, 13, 0.35, 5), '#a08cd6', { at: [0, 0.7, 0] });
  k.glow(new THREE.RingGeometry(8.6, 8.85, 64), '#ffb48a', 1.6, { at: [0, 0.74, 0], rot: [-Math.PI / 2, 0, 0] });

  const addFloor = (cx: number, w: number, y: number, t: number) => {
    if (w < 0.8) return;
    const tone = new THREE.Color('#5a21c4').lerp(new THREE.Color('#b69cf5'), t);
    k.solid(slab(w, depth, 0.62, 2.2), tone, { at: [cx, y, 0] });
    // Recessed band of light between platforms, in short runs so it reads as offices
    const n = Math.max(2, Math.round(w / 1.1));
    for (const side of [1, -1]) {
      for (let i = 0; i < n; i++) {
        const on = rnd();
        if (on < 0.12) continue;
        const col = on > 0.9 ? '#ff9d7d' : on > 0.45 ? '#ffe0b0' : '#e6d6ff';
        k.pane(w / n * 0.93, 0.4, col, 0.9 + rnd() * 0.9, {
          at: [cx - w / 2 + (i + 0.5) * (w / n), y + 0.83, side * (depth / 2 - 0.32)], rot: [0, side > 0 ? 0 : Math.PI, 0],
        });
      }
    }
    for (const side of [1, -1]) for (let i = 0; i < 6; i++) {
      if (rnd() < 0.15) continue;
      k.pane(1.05, 0.4, rnd() > 0.5 ? '#ffe0b0' : '#e6d6ff', 0.9 + rnd() * 0.8, {
        at: [cx + side * (w / 2 - 0.3), y + 0.83, -depth / 2 + 1.7 + i * 1.12], rot: [0, side * Math.PI / 2, 0],
      });
    }
    k.solid(slab(w - 0.9, depth - 0.9, 0.43, 1.8), '#2c1560', { at: [cx, y + 0.62, 0] });
  };

  for (let y = 1.1; y < Math.max(...tops); y += floor) {
    const t = y / 43;
    const lower = Math.min(1, (y - 1.1) / 7.5);
    const outer = 4.6 + (half - 4.6) * Math.sqrt(1 - (1 - lower) ** 2);
    const gapMax = half - leg;
    const g = y < 9 ? 0 : y > bowl ? gapMax : gapMax * Math.sqrt(1 - ((bowl - y) / (bowl - 9)) ** 2);
    if (g < 0.3) addFloor(0, outer * 2, y, t);
    else [-1, 1].forEach((side, i) => { if (y < tops[i]) addFloor(side * (g + outer) / 2, outer - g, y, t); });
  }

  // Crowns
  [-1, 1].forEach((side, i) => {
    const cx = side * (half - leg / 2), y = tops[i] + 0.9;
    k.solid(slab(leg + 0.5, depth + 0.5, 0.5, 2.4), '#efe6ff', { at: [cx, y, 0] });
    k.solid(slab(leg - 2, depth - 3, 0.9, 1.4), '#cbb8fb', { at: [cx, y + 0.5, 0] });
    k.glow(slab(leg + 0.6, depth + 0.6, 0.14, 2.4), i ? '#ff8d7e' : '#ffd27a', 2, { at: [cx, y - 0.16, 0] });
  });
  k.solid(new THREE.CylinderGeometry(0.06, 0.16, 7, 6), '#d9ccff', { at: [-half + leg / 2, 48.4, 0] });

  const group = k.build(mats, 'tower');

  // Glass lifts sliding up the inside faces
  const lifts = [0, 1, 2, 3].map((i) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.3, 1.1), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe9c4').multiplyScalar(1.9) }));
    m.position.set((i % 2 ? 1 : -1) * (half - leg - 0.25), 14, i < 2 ? -2 : 2);
    group.add(m); return m;
  });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff8d7e' }));
  beacon.position.set(-half + leg / 2, 52, 0);
  group.add(beacon);

  // Messages fly in from the buildings, a ring of light reads them, and answers fly back
  const act = acts(calm), TONES = ['#5cf0b8', '#ffc83d', '#ff8d7e', '#9db4ff'];
  const notes = homes.map((h, i) => {
    const n = new Kit(); n.glow(new THREE.BoxGeometry(2.3, 1.5, 0.3), TONES[i % 4], 1.5); n.glow(new THREE.BoxGeometry(1.5, 0.18, 0.34), '#ffffff', 1.6, { at: [0, 0.22, 0] }); n.glow(new THREE.BoxGeometry(1, 0.18, 0.34), '#ffffff', 1.6, { at: [-0.25, -0.2, 0] });
    const g = n.build(mats, 'note'); g.visible = false; group.add(g);
    return { g, path: new THREE.CatmullRomCurve3([new THREE.Vector3(h.x, h.y + 4, h.z), new THREE.Vector3(h.x * 0.6, 34 + (i % 3) * 5, h.z * 0.6), new THREE.Vector3(0, 27, 0)]) };
  });
  const ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#5cf0b8').multiplyScalar(1.8), transparent: true, opacity: 0, depthWrite: false });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(12.6, 0.22, 6, 90), ringMat); ring.rotation.x = Math.PI / 2; ring.scale.y = 0.72; group.add(ring);
  const api = {
    /** Messages arrive from all over the city. The chosen channel sets the colour of the reading light. */
    ask(ch: number) {
      ringMat.color.set(TONES[ch]).multiplyScalar(1.8);
      notes.forEach(({ g, path }, i) => { act.run(2, (u) => { g.visible = u < 1; path.getPointAt(u, g.position); g.rotation.y = u * 5; g.scale.setScalar(1.15 - u * 0.75); }, { delay: i * 0.18, ease: 'sine.in' }); cue('note', g, { delay: i * 0.18 + 1.8, rate: 0.9 + i * 0.07 }); });
    },
    read() { cue('scanup', group); act.run(2.6, (u) => { ring.position.y = 3 + u * 40; ringMat.opacity = Math.sin(u * Math.PI); }, { ease: 'sine.inOut' }); },
    reply() { cue('reply', group); notes.forEach(({ g, path }, i) => act.run(2.2, (u) => { g.visible = u < 1; path.getPointAt(1 - u, g.position); g.rotation.y = -u * 4; g.scale.setScalar(0.4 + u * 0.75); }, { delay: i * 0.08, ease: 'power1.out' })); },
    reset() { act.stop(); notes.forEach(({ g }) => { g.visible = false; }); ringMat.opacity = 0; },
  };

  return {
    group, api,
    tick(t: number) {
      lifts.forEach((m, i) => { m.position.y = 14 + (Math.sin(t * (0.32 + i * 0.07) + i * 1.9) * 0.5 + 0.5) * (i % 2 ? 21 : 27); });
      (beacon.material as THREE.MeshBasicMaterial).color.set('#ff8d7e').multiplyScalar(0.6 + 2.4 * Math.max(0, Math.sin(t * 2.2)) ** 6);
    },
  };
}
