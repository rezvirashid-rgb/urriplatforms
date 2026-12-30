import * as THREE from 'three';
import { cue } from '../cue';
import { Kit, type Materials } from '../kit';
import { acts } from '../act';

export type Size = 'shop' | 'office' | 'works';
const TONES = [['#f97171', '#ffd6cf'], ['#8f6bff', '#e4d8fb'], ['#ffc83d', '#fff0c9'], ['#5cc9b8', '#d9f5ee']];

/** The visitor's own building. It drops onto the empty lot floor by floor, with their name on the sign. */
export function makeLot(mats: Materials, calm: boolean) {
  const act = acts(calm), group = new THREE.Group();
  let parts: { g: THREE.Object3D; y: number }[] = [];
  const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = 256;
  const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const face = new THREE.MeshBasicMaterial({ map: tex });

  function write(name: string, back: string) {
    const c = canvas.getContext('2d')!;
    c.fillStyle = back; c.fillRect(0, 0, 1024, 256);
    c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
    let px = 168; do { c.font = `400 ${px}px Anton, Impact, sans-serif`; px -= 6; } while (c.measureText(name).width > 930 && px > 40);
    c.fillText(name, 512, 138); tex.needsUpdate = true;
  }
  function clear() { act.stop(); parts.forEach(({ g }) => { group.remove(g); g.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); }); }); parts = []; }

  function floors(size: Size, main: string, pale: string) {
    const list: { k: Kit; y: number; h: number }[] = [];
    const [w, d, h, n] = size === 'shop' ? [11, 7.5, 3.6, 2] : size === 'office' ? [7.4, 6.4, 2.3, 6] : [12, 8, 4.4, 1];
    let y = 0.3;
    for (let f = 0; f < n; f++) {
      const k = new Kit(), s = size === 'shop' && f ? 0.72 : 1, ww = w * s, dd = d * s;
      k.box(ww, h, dd, f % 2 ? '#fdfaff' : pale, [0, 0, 0]); k.box(ww + 0.3, 0.25, dd + 0.3, main, [0, h - 0.12, 0]);
      const cols = Math.round(ww / 1.6), side = Math.round(dd / 1.7);
      for (let i = 0; i < cols; i++) for (const z of [1, -1]) k.pane((ww / cols) * 0.72, h * 0.58, '#ffe2b3', 1.25, { at: [-ww / 2 + (i + 0.5) * (ww / cols), h * 0.46, z * (dd / 2 + 0.02)], rot: [0, z > 0 ? 0 : Math.PI, 0] });
      for (let i = 0; i < side; i++) for (const x of [1, -1]) k.pane((dd / side) * 0.7, h * 0.58, '#ffd9a1', 1.05, { at: [x * (ww / 2 + 0.02), h * 0.46, -dd / 2 + (i + 0.5) * (dd / side)], rot: [0, (x * Math.PI) / 2, 0] });
      list.push({ k, y, h }); y += h;
    }
    if (size === 'works') {
      const roof = new Kit(), t = new THREE.Shape(); t.moveTo(0, 0).lineTo(4, 0).lineTo(0, 2.2).lineTo(0, 0);
      for (let i = 0; i < 3; i++) roof.solid(new THREE.ExtrudeGeometry(t, { depth: 8, bevelEnabled: false }), i % 2 ? pale : '#fdfaff', { at: [-6 + i * 4, 0.1, -4] });
      list.push({ k: roof, y, h: 2.2 });
      const st = new Kit(); st.solid(new THREE.CylinderGeometry(0.6, 0.8, 6, 14), main, { at: [4.4, 2.6, -2.6] }); st.solid(new THREE.CylinderGeometry(0.64, 0.64, 0.7, 14), '#fdfaff', { at: [4.4, 4.6, -2.6] }); list.push({ k: st, y, h: 0 }); 
    }
    return { list, top: y, front: d / 2 };
  }

  const api = {
    build(name: string, size: Size, done: () => void) {
      clear();
      const pick = TONES[[...name.toLowerCase()].reduce((s, c) => s + c.charCodeAt(0), 0) % TONES.length];
      const dark = { '#f97171': '#b3303a', '#8f6bff': '#4902bc', '#ffc83d': '#8a5200', '#5cc9b8': '#0f6b5c' }[pick[0]]!;
      write(name, dark);
      const { list, top, front } = floors(size, pick[0], pick[1]);
      for (const { k, y } of list) parts.push({ g: k.build(mats, 'floor'), y });
      const sign = new THREE.Group(), board = new THREE.Mesh(new THREE.PlaneGeometry(10, 2.5), face), back = new Kit();
      back.box(10.4, 2.9, 0.3, '#fdfaff', [0, -1.45, -0.18]); for (const x of [-3.4, 3.4]) back.box(0.25, 1.6, 0.25, '#5b4a92', [x, -2.9, -0.2]);
      sign.add(board, back.build(mats)); parts.push({ g: sign, y: top + (size === 'works' ? 3.6 : 2.7) });
      sign.position.z = size === 'works' ? front - 0.4 : front - 1.2;
      let left = parts.length;
      parts.forEach(({ g, y }, i) => {
        group.add(g); g.visible = false;
        act.run(0.8, (u) => { g.visible = true; g.position.y = y + (1 - u) * 16; }, { delay: 0.25 + i * 0.28, ease: 'bounce.out', done: () => { if (--left === 0) { cue('sent', g); done(); } } });
        cue('floor', g, { delay: calm ? 0 : 0.25 + i * 0.28 + 0.29, rate: 1 + i * 0.05 }); // the moment it first touches down
      });
    },
    reset() { clear(); },
  };
  return { group, api, built: () => parts.length > 0, tick(_t: number) { /* nothing moves here once it is built */ } };
}
