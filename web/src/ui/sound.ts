import type * as THREE from 'three';
import type { At, CueOptions } from '../city/cue';
import { hums, onCue } from '../city/cue';
import type { Time } from '../city/time';

/** Every rendered sound, by name. `?no-inline` keeps them as files, because the page may only fetch from its own address. */
const files = import.meta.glob<string>('../sound/*.mp3', { query: '?url&no-inline', import: 'default', eager: true });
const url = new Map(Object.entries(files).map(([p, u]) => [p.slice(p.lastIndexOf('/') + 1, -4), u]));
const variants = new Map<string, string[]>();
for (const n of url.keys()) { const base = n.replace(/\.\d$/, ''); variants.set(base, [...(variants.get(base) ?? []), n]); }

/** Loops are a circle of exactly this many seconds, starting PRE seconds into the file (see sound/render.py). */
const PRE = 0.15, BED = 24, HUM = 4;
type Room = 'open' | 'hall' | 'room' | 'plant';
const ROOM: Record<string, Room> = { travel: 'hall', banking: 'hall', insurance: 'hall', retail: 'room', hospitality: 'room', healthcare: 'room', business: 'room', logistics: 'plant', garments: 'plant', fitness: 'plant' };
const ROOMS: Record<Room, { s: number; dark: number; send: number }> = { open: { s: 1.6, dark: 0.55, send: 0.12 }, hall: { s: 3.2, dark: 0.35, send: 0.32 }, room: { s: 1.0, dark: 0.45, send: 0.2 }, plant: { s: 2.0, dark: 0.3, send: 0.26 } };
/** What each place is likely to need, fetched while the camera is on its way. */
const KIT: Record<string, string[]> = {
  travel: ['flaps', 'paper', 'chime', 'steps', 'belts', 'takeoff', 'h-jet'], banking: ['paper', 'ok', 'ask', 'wheel', 'bolt', 'vault', 'sent', 'refuse', 'h-hum'], retail: ['scan', 'bag', 'printer', 'carton', 'h-van'],
  logistics: ['carton', 'tape', 'whoosh', 'doorbell', 'h-belt', 'h-drone'], insurance: ['paper', 'ok', 'ask', 'dome', 'coins'], hospitality: ['lights', 'bell', 'lift', 'ding', 'kitchen', 'cloche'], healthcare: ['monitor', 'scanup', 'h-heli'],
  garments: ['dye', 'linestart', 'box', 'horn', 'h-sewing', 'h-engine'], fitness: ['steps', 'scan', 'gate', 'refuse', 'whistle', 'weight', 'h-running'], business: ['note', 'scanup', 'reply'], yours: ['floor', 'sent'],
};
/** Big moments. Everything else steps back for this many seconds, so they are felt rather than just louder. */
const BIG: Record<string, number> = { vault: 3.2, takeoff: 5, horn: 2.8, dome: 1.8, floor: 0.4 };

export type Sound = ReturnType<typeof createSound>;
/** The sound of the city. `light` keeps the cost down on phones: simpler direction, one shared room. */
export function createSound(ctx: AudioContext, light: boolean) {
  const gain = (v: number, to?: AudioNode) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  const ease = (p: AudioParam, v: number, t = 0.5, at = ctx.currentTime) => { p.cancelScheduledValues(at); p.setTargetAtTime(v, at, t / 3); };

  // sources -> group -> (muffle) -> master -> limiter
  const limiter = ctx.createDynamicsCompressor(); Object.assign(limiter.threshold, { value: -9 }); limiter.knee.value = 8; limiter.ratio.value = 12; limiter.attack.value = 0.003; limiter.release.value = 0.22;
  const out = gain(0.58, ctx.destination); limiter.connect(out); // a browser's limiter turns itself up by about this much
  const master = gain(0, limiter), muffle = ctx.createBiquadFilter(); muffle.type = 'lowpass'; muffle.frequency.value = 20000; muffle.Q.value = 0.4; muffle.connect(master);
  const beds = gain(1, muffle), music = gain(0.34, muffle), world = gain(0.42, muffle), touch = gain(0.34, master), mark = gain(0.4, muffle);

  // ---- the room everything rings in ----
  const irs = new Map<Room, AudioBuffer>();
  function ir(r: Room) {
    let b = irs.get(r); if (b) return b;
    const { s, dark } = ROOMS[r], n = Math.round(s * ctx.sampleRate); b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c); let low = 0;
      for (let i = 0; i < n; i++) { const u = i / n, k = dark * (1 - u * 0.75); low += ((Math.random() * 2 - 1) - low) * k; d[i] = low * Math.exp(-6.9 * u) * Math.min(1, i / 700); }
      for (let e = 0; e < 8; e++) d[Math.floor((0.006 + Math.random() * 0.055) * ctx.sampleRate)] += (Math.random() < 0.5 ? -1 : 1) * (0.5 - e * 0.045); // the first walls
    }
    irs.set(r, b); return b;
  }
  const send = gain(0.15); let echo: { node: ConvolverNode; out: GainNode } | null = null, room: Room | null = null;
  function enter(r: Room) {
    if (r === room) return; room = r; ease(send.gain, ROOMS[r].send, 1);
    const old = echo, node = ctx.createConvolver(); node.buffer = ir(r); const out = gain(0, muffle); send.connect(node); node.connect(out); ease(out.gain, 1, 1.6); echo = { node, out };
    if (old) { ease(old.out.gain, 0, 1.6); setTimeout(() => { send.disconnect(old.node); old.node.disconnect(); old.out.disconnect(); }, 4500); }
  }
  world.connect(send); mark.connect(send);

  // ---- files ----
  const cache = new Map<string, Promise<AudioBuffer | null>>(), ready = new Map<string, AudioBuffer>(), order: string[] = [];
  function load(name: string) {
    let p = cache.get(name);
    if (!p) {
      const from = url.get(name);
      p = from ? fetch(from).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status))))).then((b) => ctx.decodeAudioData(b)).then((b) => { ready.set(name, b); return b; }).catch(() => { cache.delete(name); return null; }) : Promise.resolve(null);
      cache.set(name, p);
    }
    return p;
  }
  const fetchAll = (names: string[]) => names.forEach((n) => (variants.get(n) ?? []).forEach((v) => void load(v)));
  /** Long loops are large once unpacked, so only the last few are kept. */
  function keepBed(name: string) {
    const i = order.indexOf(name); if (i >= 0) order.splice(i, 1); order.push(name);
    while (order.length > (light ? 4 : 6)) { const old = order.shift()!; cache.delete(old); ready.delete(old); }
  }

  // ---- layers that cross-fade: the place, and the music under it ----
  function layer(out: GainNode, fade: number) {
    let now: { name: string; src: AudioBufferSourceNode; g: GainNode } | null = null, want = '';
    return {
      get name() { return now?.name ?? ''; },
      async to(name: string, level = 1) {
        want = name; if (now?.name === name) { ease(now.g.gain, level, 1); return; }
        const b = await load(name); if (!b || want !== name || now?.name === name) return;
        keepBed(name); const src = ctx.createBufferSource(), g = gain(0, out), t = ctx.currentTime, off = Math.random() * BED;
        src.buffer = b; src.loop = true; src.loopStart = PRE; src.loopEnd = PRE + BED; src.connect(g); src.start(t, PRE + off);
        // equal power: the middle of the change is as loud as both ends
        const up = Float32Array.from({ length: 33 }, (_, i) => Math.sin((i / 32) * Math.PI / 2) * level); g.gain.setValueCurveAtTime(up, t, fade);
        const old = now; now = { name, src, g };
        if (old) { const from = old.g.gain.value, down = Float32Array.from({ length: 33 }, (_, i) => Math.cos((i / 32) * Math.PI / 2) * from); old.g.gain.cancelScheduledValues(t); try { old.g.gain.setValueCurveAtTime(down, t, fade); } catch { ease(old.g.gain, 0, fade); } old.src.stop(t + fade + 0.3); old.src.onended = () => old.g.disconnect(); }
      },
    };
  }
  const place = layer(beds, 2.4), under = layer(music, 4.5);

  // ---- single sounds, each at its own spot in the city ----
  const spot = (reach: number, near = false) => {
    const p = ctx.createPanner(); p.panningModel = light || !near ? 'equalpower' : 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = reach; p.rolloffFactor = 1.1; return p;
  };
  const setAt = (p: PannerNode, x: number, y: number, z: number, soft = false) => {
    if (!p.positionX) { p.setPosition(x, y, z); return; }
    const t = ctx.currentTime; if (soft) { p.positionX.setTargetAtTime(x, t, 0.03); p.positionY.setTargetAtTime(y, t, 0.03); p.positionZ.setTargetAtTime(z, t, 0.03); } else { p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; }
  };
  const turn = new Map<string, number>(); let live = 0; const waiting = new Set<AudioBufferSourceNode>(); let round = 0;
  let camera: THREE.PerspectiveCamera | null = null;
  const v = { x: 0, y: 0, z: 0 };
  function where(at: At) {
    if (!at) return null;
    if ('isVector3' in at) { v.x = at.x; v.y = at.y; v.z = at.z; } else { at.updateWorldMatrix(true, false); const e = at.matrixWorld.elements; v.x = e[12]; v.y = e[13]; v.z = e[14]; }
    return v;
  }
  function play(name: string, out: GainNode, at: At = null, o: CueOptions & { exact?: boolean; pan?: number } = {}) {
    const list = variants.get(name); if (!list || (live > (light ? 14 : 28) && !BIG[name])) return;
    const i = ((turn.get(name) ?? Math.floor(Math.random() * list.length)) + 1) % list.length; turn.set(name, i); // never the same take twice in a row
    const pick = list[i], asked = ctx.currentTime, mine = round;
    const go = (b: AudioBuffer | null) => {
      if (!b || mine !== round) return; const late = ctx.currentTime - asked, delay = (o.delay ?? 0) - late; if (delay < (o.exact ? -2.5 : -0.25)) return; // too late to match the picture
      const src = ctx.createBufferSource(), loud = o.exact ? 1 : 0.86 + Math.random() * 0.22, g = gain((o.gain ?? 1) * loud, undefined), t = ctx.currentTime + Math.max(0, delay);
      src.buffer = b; src.playbackRate.value = (o.rate ?? 1) * (o.exact ? 1 : 0.975 + Math.random() * 0.05); src.connect(g);
      let last: AudioNode = g; const p = where(at);
      if (p) { const s = spot(BIG[name] ? 90 : 55, true); setAt(s, p.x, p.y, p.z); g.connect(s); last = s; }
      else if (o.pan) { const s = ctx.createStereoPanner(); s.pan.value = o.pan; g.connect(s); last = s; }
      last.connect(out); src.start(t); live++; if (delay > 0.05) waiting.add(src);
      src.onended = () => { live--; waiting.delete(src); last.disconnect(); };
      if (BIG[name]) duck(BIG[name], t);
    };
    const b = ready.get(pick); if (b) go(b); else void load(pick).then(go);
  }
  let calmTill = 0;
  function duck(s: number, t: number, to = 0.42) { calmTill = Math.max(calmTill, t + s); for (const [g, base] of [[beds, 1], [music, 0.34]] as const) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(base * to, t, 0.12); g.gain.setTargetAtTime(base, calmTill, 0.7); } }

  // ---- engines, belts and rotors ----
  interface Voice { src: AudioBufferSourceNode; g: GainNode; p: PannerNode; far: number }
  const voices = new Map<object, Voice>(); let beat = 0;
  function engines(dt: number) {
    if (!camera) return; const c = camera.matrixWorld.elements;
    for (const h of hums) {
      const level = h.level(); let voice = voices.get(h);
      const p = where(h.of)!, d = Math.hypot(p.x - c[12], p.y - c[13], p.z - c[14]), heard = level * (45 / (45 + Math.max(0, d - 45) * 1.6));
      if (!voice) {
        if (heard < 0.05 || voices.size > (light ? 3 : 7)) continue; const b = ready.get(`h-${h.name}`); if (!b) { void load(`h-${h.name}`); continue; }
        const src = ctx.createBufferSource(), g = gain(0), pan = spot(45, true); pan.rolloffFactor = 1.6; src.buffer = b; src.loop = true; src.loopStart = PRE; src.loopEnd = PRE + HUM; src.connect(g); g.connect(pan); pan.connect(world); setAt(pan, p.x, p.y, p.z); src.start(0, PRE + Math.random() * HUM);
        voice = { src, g, p: pan, far: d }; voices.set(h, voice);
      }
      if (heard < 0.02) { ease(voice.g.gain, 0, 0.3); voice.src.stop(ctx.currentTime + 0.5); const gone = voice; voice.src.onended = () => gone.p.disconnect(); voices.delete(h); continue; }
      setAt(voice.p, p.x, p.y, p.z, true); voice.g.gain.setTargetAtTime(level * 0.8, ctx.currentTime, 0.08);
      const speed = dt > 0 ? (d - voice.far) / dt : 0; voice.far = d; // coming closer raises the pitch, leaving lowers it
      const bend = Math.max(0.86, Math.min(1.16, 1 / (1 + Math.max(-60, Math.min(60, speed)) / 420)));
      voice.src.playbackRate.setTargetAtTime((h.rate?.() ?? 1) * bend, ctx.currentTime, 0.12);
    }
    for (const [h, voice] of voices) if (!hums.includes(h as (typeof hums)[number])) { voice.src.stop(); voice.p.disconnect(); voices.delete(h); }
  }
  function ears() {
    if (!camera) return; const e = camera.matrixWorld.elements, l = ctx.listener, t = ctx.currentTime;
    if (!l.positionX) { l.setPosition(e[12], e[13], e[14]); l.setOrientation(-e[8], -e[9], -e[10], e[4], e[5], e[6]); return; }
    const s = (p: AudioParam, x: number) => p.setTargetAtTime(x, t, 0.03);
    s(l.positionX, e[12]); s(l.positionY, e[13]); s(l.positionZ, e[14]); s(l.forwardX, -e[8]); s(l.forwardY, -e[9]); s(l.forwardZ, -e[10]); s(l.upX, e[4]); s(l.upY, e[5]); s(l.upZ, e[6]);
  }

  let view = '', time: Time = 'dusk', first = true, open = false, away = false, marked = 0;
  function settle() { ease(master.gain, open ? (away ? 0.3 : 0.9) : 0, open ? 1.2 : 0.35); ease(muffle.frequency, away ? 750 : 20000, 0.8); }
  function scene() {
    const home = view === 'home', bed = home ? `city-${time}` : view;
    void place.to(bed, home ? 1 : 0.85); void under.to(`pad-${time}`, home ? 1 : 0.5); enter(ROOM[view] ?? 'open');
  }
  fetchAll(['tap', 'hover', 'tick', 'step', 'whoosh', 'back', 'm-home']);
  onCue((name, at, o) => { if (open && !away) play(name, name === 'step' ? touch : world, name === 'step' ? null : at, o); });

  return {
    ctx,
    /** Another building, or back to the city. */
    go(id: string) {
      if (id === view) return; const back = id === 'home'; view = id; round++; waiting.forEach((s) => { try { s.stop(); } catch { /* not started */ } }); waiting.clear();
      fetchAll([`m-${id}`, ...(KIT[id] ?? [])]); scene();
      if (!first && open) play(back ? 'back' : 'whoosh', world, null, { gain: 0.8 });
      const mine = ++marked; setTimeout(() => { if (mine === marked && open && !away) { duck(1.6, ctx.currentTime, 0.7); play(`m-${id}`, mark, null, { exact: true }); } }, first ? 500 : 1500); // the four notes land as the camera does
      first = false;
    },
    hour(t: Time) { if (t === time && !first) return; const changed = !first; time = t; if (view) scene(); if (changed && open) play(`time-${t}`, mark, null, { gain: 0.8 }); },
    ui(name: string, o: CueOptions & { pan?: number } = {}) { if (open) play(name, touch, null, o); },
    /** Someone scrolled down to read: the city goes on, as if through a window. */
    reading(on: boolean) { if (on !== away) { away = on; settle(); } },
    on(is: boolean) { open = is; settle(); if (is) void ctx.resume(); else setTimeout(() => { if (!open) void ctx.suspend(); }, 700); },
    frame(cam: THREE.PerspectiveCamera, dt: number) { camera = cam; if (!open || ctx.state !== 'running' || ++beat % (light ? 3 : 2)) return; ears(); engines(dt * (light ? 3 : 2)); },
    /** For the tests. */
    state: () => ({ open, away, bed: place.name, music: under.name, view, room, voices: voices.size, live, loaded: [...ready.keys()], context: ctx.state }),
    /** Measures what is really leaving the speakers, in dB. */
    meter() { const a = ctx.createAnalyser(); a.fftSize = 8192; out.connect(a); const d = new Float32Array(a.fftSize); return () => { a.getFloatTimeDomainData(d); let s = 0, p = 0; for (const x of d) { s += x * x; p = Math.max(p, Math.abs(x)); } return { rms: 10 * Math.log10(s / d.length + 1e-12), peak: p }; }; },
  };
}
