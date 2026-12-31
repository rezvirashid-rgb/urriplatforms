import { spread as arrange, type Tag } from '../ui/labels';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import gsap from 'gsap';
import { makeMaterials, lightLine } from './kit';
import { makeSky, makeWater, HORIZON } from './sky';
import { makeTower } from './tower';
import { makeAirport, GATES } from './airport';
import { makeBlocks } from './blocks';
import { makePlots, toCity, PLOTS, HOME, FAR_IDS, type FarId, type PlotId } from './plots';
import { makeQuays } from './quays';
import { cue, hum, hums } from './cue';
import type { Size } from './places/lot';
import { makeTime, DIAL, type Time } from './time';
import { makeIslands, ISLAND_AT, type PlaceId } from './islands';

export type ViewId = 'home' | 'business' | 'travel' | PlotId;
type Tier = 'high' | 'medium' | 'low';
interface Shot { x: number; y: number; z: number; az: number; el: number; r: number }

const SHOTS: Record<string, Shot> = {
  home: { x: 6, y: 17, z: 4, az: -0.4, el: 0.19, r: 172 },
  business: { x: 0, y: 21, z: 0, az: -0.3, el: 0.2, r: 118 },
  travel: { x: 31, y: 5, z: 26, az: 0.42, el: 0.34, r: 84 },
  route: { x: 92, y: 17, z: 18, az: -0.87, el: 0.16, r: 172 },
  gate: { x: 38, y: 3, z: 26, az: 0.75, el: 0.3, r: 40 },
  runway: { x: 22, y: 2.5, z: 38, az: -0.75, el: 0.2, r: 44 },
  arrival: { x: ISLAND_AT.x, y: ISLAND_AT.y + 3.5, z: ISLAND_AT.z, az: 0.5, el: 0.22, r: 82 },
};
/** A camera position aimed at a point given in a building's own coordinates. */
const near = (id: PlotId, x: number, y: number, z: number, az: number, el: number, r: number): Shot => { const p = toCity(id, x, y, z); return { x: p.x, y: p.y, z: p.z, az, el, r }; };
const away = (id: FarId, y: number, turn: number, el: number, r: number): Shot => ({ x: PLOTS[id].x, y, z: PLOTS[id].z, az: PLOTS[id].face + turn, el, r });
Object.assign(SHOTS, {
  retail: near('retail', 0, 5.4, 2, -0.36, 0.27, 56), till: near('retail', 0.4, 2.6, 4.6, -0.5, 0.24, 38), shelves: near('retail', 0, 3, 2, -0.62, 0.17, 33),
  insurance: near('insurance', 0, 5, 1.5, -0.3, 0.27, 58), claim: near('insurance', 0, 4.6, 4, -0.46, 0.22, 44), payout: near('insurance', 0, 5, 4, -0.36, 0.3, 46),
  healthcare: near('healthcare', 0, 7.6, 0, -0.6, 0.24, 62), ward: near('healthcare', 0, 6.6, 1, -0.86, 0.18, 48), quotes: near('healthcare', 0, 14, 6, -0.66, 0.2, 92),
  logistics: near('logistics', 0, 4, 2, 0.3, 0.32, 56), belt: near('logistics', 0.6, 2.4, 4.6, 0.42, 0.3, 38), door: { x: HOME.x, y: 2.4, z: HOME.z + 1, az: -0.3, el: 0.26, r: 32 },
  // the islands are seen from the sea, with the whole city behind them
  banking: away('banking', 12.5, -0.42, 0.15, 80), vault: away('banking', 6, -0.28, 0.12, 44), hospitality: away('hospitality', 11, 0.4, 0.15, 70), terrace: away('hospitality', 5, 0.3, 0.2, 48),
  garments: away('garments', 8, -0.35, 0.2, 62), line: away('garments', 7, -0.6, 0.16, 48), quay: away('garments', 5, -0.2, 0.2, 66), fitness: away('fitness', 7.6, 0.35, 0.2, 58), door6: away('fitness', 4, 0.12, 0.16, 40),
  inbox: { x: 0, y: 24, z: 0, az: 0.35, el: 0.24, r: 138 },
  yours: near('yours', 0, 6.4, 0, 0.06, 0.24, 58), built: near('yours', 0, 8.5, 0, -0.42, 0.16, 60),
} satisfies Record<string, Shot>);
const ANCHORS: Record<Exclude<ViewId, 'home'>, [number, number, number]> = {
  business: [0, 47, 0], travel: [33, 8.5, 18],
  ...(Object.fromEntries(Object.entries(PLOTS).map(([id, p]) => [id, [p.x, p.h + 3, p.z]])) as unknown as Record<PlotId, [number, number, number]>),
};

export interface CityOptions {
  canvas: HTMLCanvasElement;
  stage: HTMLElement;
  labels: Map<string, HTMLElement>;
  calm: boolean;
  time: Time;
  /** Fixes the quality. Without it the city starts at `startTier` and lowers itself when needed. */
  tier?: Tier;
  startTier: Tier;
  onPick(id: ViewId): void;
  onHover(id: string | null): void;
  onSlow(): void;
  /** Called every frame while a building is open, so its sign can move with it. */
  onSign?(at: Sign): void;
  /** Called every frame with the camera, for the sound. */
  onFrame?(camera: THREE.PerspectiveCamera, dt: number): void;
}
/** `x` and `y` are where the building is on the stage, in pixels; `rx`, `ry` where it rests. `turn` is how far the camera has moved around it. */
export interface Sign { x: number; y: number; rx: number; ry: number; turn: number; tilt: number; zoom: number; seen: boolean }

/** Lets the page answer the visitor between two parts of the build. */
const breathe = () => new Promise<void>((done) => setTimeout(done, 0));

/** Built a part at a time, so a slow phone never freezes for long. */
export async function createCity(opt: CityOptions) {
  const { canvas, stage } = opt;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const scene = new THREE.Scene();
  const fog = scene.fog = new THREE.FogExp2(HORIZON.getHex(THREE.SRGBColorSpace), 0.0024);
  const camera = new THREE.PerspectiveCamera(28, 1, 1, 1500);
  const mats = makeMaterials();

  // Light: a low coral sun behind the city, cool sky from above, soft violet from the viewer
  const sky = makeSky();
  scene.add(sky);
  const hemi = new THREE.HemisphereLight('#cdbcff', '#7a4a86', 2.1);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#ffa070', 5.2);
  sun.position.set(-62, 46, -52);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -92, right: 92, top: 92, bottom: -92, near: 5, far: 300 });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.12;
  scene.add(sun);
  const fill = new THREE.DirectionalLight('#c3b6ff', 1.7);
  fill.position.set(-30, 50, 90);
  scene.add(fill);

  // The hour changes the sky, the river, every light and every window together
  const hour = makeTime({ renderer, fog, hemi, key: sun, fill, mats }), dial = { s: DIAL[opt.time] };
  scene.add(hour.group);
  let turning = false;
  function setHour() { hour.set(dial.s, tier === 'high'); if (bloom) bloom.strength = hour.bloom; renderer.shadowMap.needsUpdate = true; }
  function time(to: Time) {
    gsap.killTweensOf(dial);
    if (opt.calm) { dial.s = DIAL[to]; setHour(); return; }
    turning = true;
    gsap.to(dial, { s: DIAL[to], duration: 1.4 + Math.abs(DIAL[to] - dial.s) * 1.3, ease: 'sine.inOut', onUpdate: setHour, onComplete: () => { turning = false; warm = 0; } });
  }

  await breathe();
  const tower = makeTower(mats, opt.calm, [[33, 8, 18], ...(['retail', 'insurance', 'healthcare', 'logistics', 'yours', 'fitness'] as PlotId[]).map((id) => [PLOTS[id].x, PLOTS[id].h, PLOTS[id].z])].map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  await breathe();
  const airport = makeAirport(mats);
  await breathe();
  const plots = makePlots(mats, opt.calm), NEAR = (Object.keys(PLOTS) as PlotId[]).filter((id): id is Exclude<PlotId, FarId> => !(FAR_IDS as string[]).includes(id));
  await breathe();
  const blocks = makeBlocks(mats, [...NEAR.map((id) => ({ x: PLOTS[id].x, z: PLOTS[id].z, look: (SHOTS[id].az + (SHOTS[{ retail: 'till', insurance: 'claim', healthcare: 'ward', logistics: 'belt', yours: 'built' }[id]].az)) / 2 })), HOME]);
  await breathe();
  const islands = makeIslands(mats);
  await breathe();
  scene.add(tower.group, airport.group, plots.group, blocks.group, islands.group, makeQuays(mats, FAR_IDS.map((id) => PLOTS[id])));
  scene.traverse((o) => { if (o instanceof THREE.Mesh && o.material === mats.glow) o.castShadow = false; });

  // Lines of light from the tower to every building
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const links = [{ x: 24, z: 12, c: '#ff9d7d' }, ...NEAR.map((id) => ({ x: PLOTS[id].x * 0.78, z: PLOTS[id].z * 0.78, c: '#a98bff' })), ...FAR_IDS.map((id) => ({ x: PLOTS[id].x * 0.86, z: PLOTS[id].z * 0.86, c: '#ffc83d', far: true }))].map(({ x, z, c, far }: { x: number; z: number; c: string; far?: boolean }) => {
    const d = Math.hypot(x, z), nx = x / d, nz = z / d;
    const l = lightLine(far ? [V(nx * 54, 0.4, nz * 54), V(nx * 60, 0.62, nz * 60), V(x, 0.5, z)] : [V(nx * 9, 0.95, nz * 9), V(nx * 14, 0.6, nz * 14), V(nx * 20, 0.35, nz * 20), V(x, 0.4, z)], c, 0.13, 2);
    scene.add(l.mesh); return l;
  });
  const route = lightLine([V(41, 5, 15), V(70, 27, 14), V(112, 43, 11), V(ISLAND_AT.x, 40, ISLAND_AT.z)], '#ffb27d', 0.16, 4, 90);
  route.mesh.visible = false;
  scene.add(route.mesh);

  // ---- quality ----
  let tier: Tier = opt.tier ?? opt.startTier;
  let composer: EffectComposer | null = null;
  let bloom: UnrealBloomPass | null = null;
  let water = makeWater(false, 0);
  scene.add(water.mesh);
  let W = 1, H = 1;

  function applyTier(next: Tier) {
    tier = next;
    stage.dataset.quality = tier;
    plots.soft(tier !== 'high');
    scene.remove(water.mesh);
    water.mesh.geometry.dispose(); (water.mesh.material as THREE.Material).dispose();
    if ('dispose' in water.mesh) (water.mesh as unknown as { dispose(): void }).dispose();
    water = makeWater(tier !== 'low', tier === 'high' ? 1024 : 512);
    scene.add(water.mesh);
    composer?.dispose(); composer = null; bloom = null;
    if (tier === 'high') {
      const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
      composer = new EffectComposer(renderer, target);
      composer.addPass(new RenderPass(scene, camera));
      bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.34, 0.55, 0.92);
      composer.addPass(bloom);
      composer.addPass(new OutputPass());
    }
    setHour();
    resize();
  }

  // ---- camera ----
  const cam: Shot & { ox: number; oy: number } = { ...SHOTS.home, ox: 0, oy: 0 };
  const drag = { az: 0, el: 0, zoom: 1, taz: 0, tel: 0, tzoom: 1 };
  let view: ViewId = 'home';
  let shotNow = 'home';
  const follow = { v: 0, of: airport.hero.group as THREE.Object3D };
  const portrait = () => W / H < 0.95;

  function shotFor(name: string): Shot {
    const s = { ...SHOTS[name] };
    if (portrait()) {
      s.r *= name === 'home' ? 1.14 : name === 'route' ? 1.35 : name === 'travel' || name === 'quote' ? 1.2 : 1.3;
      if (name === 'home') { s.x = 3; s.y = 18; s.az = -0.3; s.el = 0.26; }
    } else if (W / H < 1.35) s.r *= 1.18;
    return s;
  }
  function offsets(name: string) {
    const css = getComputedStyle(stage);
    const px = (v: string) => parseFloat(css.getPropertyValue(v)) || 0;
    if (name === 'home') return { ox: 0, oy: 0 }; // nothing stands in front of the city
    return portrait() ? { ox: 0, oy: (px('--sheet') - 40) / 2 / H } /* the space above the sheet */ : { ox: px('--panel') / 2 / W, oy: 0 };
  }
  function go(name: string, seconds = 2.4, ease = 'power2.inOut') {
    shotNow = name;
    gsap.killTweensOf(cam);
    drag.taz = drag.tel = 0; drag.tzoom = 1;
    const to = { ...shotFor(name), ...offsets(view) };
    // turn the short way round
    while (to.az - cam.az > Math.PI) cam.az += Math.PI * 2;
    while (to.az - cam.az < -Math.PI) cam.az -= Math.PI * 2;
    if (opt.calm || seconds === 0) Object.assign(cam, to);
    else gsap.to(cam, { ...to, duration: seconds, ease });
  }

  const target = new THREE.Vector3(), planePos = new THREE.Vector3();
  function placeCamera(t: number, dt: number) {
    const k = 1 - Math.exp(-dt * 7);
    drag.az += (drag.taz - drag.az) * k; drag.el += (drag.tel - drag.el) * k; drag.zoom += (drag.tzoom - drag.zoom) * k;
    const sway = opt.calm ? 0 : Math.sin(t * 0.13) * (view === 'home' ? 0.09 : 0.035);
    const az = cam.az + drag.az + sway, el = THREE.MathUtils.clamp(cam.el + drag.el, 0.07, 1.15), r = cam.r * drag.zoom;
    target.set(cam.x, cam.y, cam.z);
    if (follow.v > 0) target.lerp(follow.of.getWorldPosition(planePos), follow.v);
    camera.position.set(target.x + Math.sin(az) * Math.cos(el) * r, Math.max(1.5, target.y + Math.sin(el) * r), target.z + Math.cos(az) * Math.cos(el) * r);
    camera.lookAt(target);
    camera.setViewOffset(W, H, cam.ox * W, cam.oy * H, W, H);
  }

  /** Keeps something that moves in the middle of the picture. */
  function chase(of: THREE.Object3D, to: Partial<Shot>, seconds = 2) {
    follow.of = of; gsap.killTweensOf(follow); gsap.killTweensOf(cam); drag.taz = drag.tel = 0; drag.tzoom = 1;
    if (opt.calm) return;
    gsap.to(follow, { v: 1, duration: 1.4, ease: 'sine.inOut' });
    gsap.to(cam, { ...to, ...(to.r ? { r: to.r * (portrait() ? 1.25 : 1) } : {}), duration: seconds, ease: 'sine.inOut' });
  }
  function land(name: string, seconds = 2.6) { gsap.killTweensOf(follow); if (opt.calm) follow.v = 0; else gsap.to(follow, { v: 0, duration: seconds, ease: 'sine.inOut' }); go(name, seconds); }

  // ---- the visitor's trip ----
  const hero = airport.hero;
  const plane = { taxi: 0, fly: 0, loop: 0, mode: 'gate' as 'gate' | 'taxi' | 'fly' | 'loop' };
  const taxiPath = new THREE.CatmullRomCurve3([V(GATES[2], 0.95, 33), V(33, 0.95, 33), V(14, 0.95, 33), V(9.2, 0.95, 35), V(8.6, 0.95, 38), V(11, 0.95, 40), V(15, 0.95, 40)], false, 'centripetal');
  const loopR = 19, loopC = V(ISLAND_AT.x, 39, ISLAND_AT.z);
  const flyPath = new THREE.CatmullRomCurve3([V(15, 0.95, 40), V(40, 0.95, 40), V(66, 1.1, 40), V(88, 8, 39.6), V(112, 21, 37), V(134, 34, 32.5), V(loopC.x, loopC.y, loopC.z + loopR)], false, 'centripetal');
  const ahead = new THREE.Vector3(), tl = { now: null as gsap.core.Timeline | null };
  function posePlane() {
    const g = hero.group;
    const along = (c: THREE.Curve<THREE.Vector3>, u: number) => {
      c.getPointAt(Math.min(u, 0.998), g.position); c.getPointAt(Math.min(u + 0.002, 1), ahead);
      g.rotation.z = 0; g.lookAt(ahead);
    };
    if (plane.mode === 'gate') { g.position.set(GATES[2], 0.95, 26.2); g.rotation.set(0, Math.PI, 0); }
    else if (plane.mode === 'taxi') {
      if (plane.taxi < 0.18) { const u = plane.taxi / 0.18; g.position.set(GATES[2], 0.95, 26.2 + u * 6.8); g.rotation.set(0, Math.PI + (Math.PI / 2) * u * u, 0); }
      else along(taxiPath, (plane.taxi - 0.18) / 0.82);
    } else if (plane.mode === 'fly') { along(flyPath, plane.fly); if (plane.fly > 0.6) g.rotateZ(-(plane.fly - 0.6) * 0.8); }
    else {
      const a = plane.loop;
      g.position.set(loopC.x + Math.sin(a) * loopR, loopC.y, loopC.z + Math.cos(a) * loopR);
      ahead.set(loopC.x + Math.sin(a + 0.05) * loopR, loopC.y, loopC.z + Math.cos(a + 0.05) * loopR);
      g.lookAt(ahead); g.rotateZ(-0.32);
    }
  }
  hum('jet', hero.group, () => (plane.mode === 'taxi' ? 0.45 : plane.mode === 'fly' ? 0.55 + Math.sin(Math.min(1, plane.fly * 1.6) * Math.PI) * 0.45 : plane.mode === 'loop' ? 0.3 : hero.group.visible && view === 'travel' ? 0.12 : 0), () => (plane.mode === 'gate' ? 0.6 : plane.mode === 'taxi' ? 0.72 : 0.8 + Math.min(1, plane.fly * 2) * 0.3));
  function stopTrip() { tl.now?.kill(); tl.now = null; gsap.killTweensOf(route.mat.uniforms.uReveal); gsap.killTweensOf(plane); }

  const trip = {
    reset() {
      stopTrip(); gsap.killTweensOf(follow); follow.v = 0; plane.mode = 'gate'; plane.taxi = plane.fly = plane.loop = 0;
      airport.walkers.visible = false; route.mesh.visible = false; islands.group.visible = false; hero.lights(false);
    },
    /** Show the destination in the sky and draw the route to it. */
    choose(id: PlaceId) {
      trip.reset(); islands.show(id); route.mesh.visible = true; cue('flaps', airport.group);
      route.mat.uniforms.uReveal.value = opt.calm ? 1 : 0;
      if (!opt.calm) gsap.to(route.mat.uniforms.uReveal, { value: 1, duration: 2.2, delay: 0.5, ease: 'power1.inOut' });
      go('route', 2.2);
    },
    /** Works from any state, so a visitor can keep the city that was already selected. */
    quote(id: PlaceId) { trip.reset(); islands.show(id); hero.lights(true); cue('paper', hero.group, { delay: 0.3 }); go('gate', 2.6); },
    book() {
      airport.walkers.visible = true; cue('chime', airport.hero.group); for (let i = 0; i < 2; i++) cue('steps', airport.hero.group, { delay: 0.8 + i * 1.7 });
      go('gate', 1.2);
    },
    ready() {
      airport.walkers.visible = false; plane.mode = 'taxi'; plane.taxi = 0;
      cue('belts', hero.group, { delay: 0.6 }); go('runway', 5);
      gsap.to(plane, { taxi: 1, duration: opt.calm ? 0 : 6.5, ease: 'sine.inOut' });
    },
    fly(id: PlaceId, onArrive: () => void) {
      islands.show(id);
      gsap.killTweensOf(plane); gsap.killTweensOf(cam);
      airport.walkers.visible = false; route.mesh.visible = false;
      if (opt.calm) { plane.mode = 'loop'; plane.loop = 0.6; go('arrival', 0); onArrive(); return; }
      plane.mode = 'fly'; plane.fly = 0; cue('takeoff', hero.group, { delay: 0.6 });
      follow.of = airport.hero.group;
      const f = follow, off = offsets(view), wide = portrait() ? 1.25 : 1;
      const line = gsap.timeline();
      tl.now = line;
      line.to(f, { v: 1, duration: 1.4, ease: 'sine.inOut' }, 0)
        .to(cam, { az: -0.95, el: 0.13, r: 34 * wide, ...off, duration: 2.4, ease: 'sine.inOut' }, 0)
        .to(plane, { fly: 1, duration: 10, ease: 'power1.in' }, 0.5)
        .to(cam, { az: 0.35, el: 0.24, r: 46 * wide, duration: 6, ease: 'sine.inOut' }, 3)
        .call(() => { shotNow = 'arrival'; }, undefined, 9.4)
        .call(() => { plane.mode = 'loop'; plane.loop = 0; cue('belts', null); onArrive(); }, undefined, 10.5)
        .to(f, { v: 0, duration: 3.2, ease: 'sine.inOut' }, 9.4)
        .to(cam, { ...shotFor('arrival'), duration: 3.2, ease: 'sine.inOut' }, 9.4);
    },
  };

  // ---- the other buildings ----
  const { store, vault, hospital, depot, lot, bank, hotel, mill, gym } = plots, hq = tower.api;
  const demo = {
    retail: {
      till(stock: number[]) { store.reset(); store.stock(stock); go('till', 2); },
      scan(p: number) { if (shotNow !== 'till') go('till', 1.6); store.scan(p); },
      receipt(stock: number[]) { store.stock(stock); store.receipt(true); go('retail', 2); },
      shelves(stock: number[]) { store.receipt(false); store.stock(stock); go('shelves', 1.8); },
      restock(before: number[], after: number[], done: () => void) { store.stock(before); store.restock(after, done); go('till', 1.8); },
      reset: store.reset,
    },
    insurance: {
      file() { vault.reset(); vault.file(); go('claim', 2); },
      check: vault.check,
      decide() { vault.decide(); go('insurance', 1.8); },
      pay(done: () => void) { vault.pay(done); go('payout', 1.8); },
      reset: vault.reset,
    },
    healthcare: {
      floor(i: number) { hospital.reset(); hospital.floor(i); go('ward', 1.8); },
      visit(i: number) { hospital.reset(); hospital.floor(i); hospital.visit(); go('ward', 1.6); },
      compare(pick: number) { hospital.compare(pick); if (shotNow !== 'quotes') go('quotes', 2.2); },
      fly(pick: number, done: () => void) { hospital.fly(pick, done); chase(hospital.heli, { az: -0.95, el: 0.2, r: 44 }, 3); },
      reset() { hospital.reset(); },
    },
    logistics: {
      choose(i: number) { depot.reset(); depot.choose(i); },
      pack(i: number) { depot.reset(); depot.pack(i); go('belt', 1.8); },
      fly(i: number, done: () => void) { depot.fly(i, () => { land('door', 2); done(); }); chase(depot.hero, { az: 0.25, el: 0.3, r: 40 }, 3); if (opt.calm) go('door', 0); },
      reset: depot.reset,
    },
    banking: {
      file() { bank.reset(); bank.file(); go('banking', 1.8); },
      check: bank.check,
      decide(ok: boolean, done: () => void) { go('vault', 1.8); if (ok) bank.approve(done); else { bank.refuse(); done(); } },
      reset: bank.reset,
    },
    hospitality: {
      pick(kind: number) { hotel.pick(kind); if (shotNow !== 'hospitality') go('hospitality', 1.8); },
      checkin(kind: number, done: () => void) { hotel.checkin(kind, done); go('hospitality', 1.8); },
      dinner(done: () => void) { hotel.dinner(done); go('terrace', 2); },
      reset: hotel.reset,
    },
    garments: {
      dye(i: number) { mill.dye(i); },
      line(i: number) { mill.reset(); mill.empty(); mill.dye(i); mill.line(); go('line', 2.2); },
      ship(done: () => void) { mill.ship(done); go('quay', 2.2); },
      reset: mill.reset,
    },
    fitness: {
      scan(ok: boolean) { gym.scan(ok); if (shotNow !== 'door6') go('door6', 1.4); },
      train(kind: number) { gym.train(kind); go('fitness', 1.8); },
      reset: gym.reset,
    },
    business: {
      ask(ch: number) { hq.reset(); hq.ask(ch); if (shotNow !== 'inbox') go('inbox', 2.4); },
      read: hq.read, reply: hq.reply, reset: hq.reset,
    },
    yours: {
      build(name: string, size: Size, done: () => void) { lot.build(name, size, done); go('built', 2.4); },
      reset: lot.reset,
    },
  };

  // A second plane keeps the runway busy while nobody is on a trip
  // (it reuses the hero, so nothing extra is drawn).
  let idleAt = 7;
  function idleFlight(t: number) {
    if (opt.calm || view === 'travel' || tl.now || route.mesh.visible || plane.mode !== 'gate' || t < idleAt) return;
    plane.mode = 'fly'; plane.fly = 0;
    gsap.to(plane, { fly: 1, duration: 13, ease: 'power1.in', onComplete: () => { if (plane.mode === 'fly' && !tl.now) { plane.mode = 'gate'; plane.fly = 0; idleAt = clock + 16; } } });
  }

  // ---- views ----
  function show(id: ViewId, instant = false) {
    if ((view === 'travel') !== (id === 'travel')) trip.reset();
    if (view !== id) { gsap.killTweensOf(follow); if (follow.v) gsap.to(follow, { v: 0, duration: opt.calm ? 0 : 1.2 }); if (view in demo) demo[view as keyof typeof demo].reset(); }
    view = id; stage.dataset.view = id;
    if (stage.clientWidth !== W || stage.clientHeight !== H) resize();
    plots.highlight(null);
    go(id, instant ? 0 : 2.6);
  }

  // ---- pointer ----
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const hits: THREE.Object3D[] = [];
  const hit = (id: ViewId, w: number, h: number, d: number, x: number, z: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d)); m.position.set(x, h / 2, z); m.userData.id = id; m.updateMatrixWorld(); hits.push(m);
  };
  hit('business', 21, 46, 11, 0, 0); hit('travel', 40, 12, 32, 32, 25);
  for (const [id, p] of Object.entries(PLOTS)) hit(id as PlotId, (FAR_IDS as string[]).includes(id) ? 19 : 15, p.h + 1, (FAR_IDS as string[]).includes(id) ? 19 : 13, p.x, p.z);
  const pickAt = (e: PointerEvent) => {
    const b = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    return (ray.intersectObjects(hits, false)[0]?.object.userData.id as ViewId | undefined) ?? null;
  };
  const pointers = new Map<number, { x: number; y: number }>();
  let moved = 0, pinch = 0;
  const spread = () => { const [a, b] = [...pointers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) moved = 0; else { moved = 99; pinch = spread(); }
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) { if (e.pointerType === 'mouse') opt.onHover(pickAt(e)); return; }
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    if (pointers.size === 2) { const s = spread(); zoom(pinch / Math.max(s, 1)); pinch = s; return; }
    moved += Math.abs(dx) + Math.abs(dy);
    if (moved > 5) {
      drag.taz = THREE.MathUtils.clamp(drag.taz - dx * 0.005, -2.4, 2.4);
      if (e.pointerType === 'mouse') drag.tel = THREE.MathUtils.clamp(drag.tel + dy * 0.003, -0.25, 0.7);
      stage.classList.add('dragging');
    }
  });
  const release = (e: PointerEvent, click: boolean) => {
    if (!pointers.delete(e.pointerId)) return;
    stage.classList.remove('dragging');
    if (click && moved <= 5) { const id = pickAt(e); if (id && id !== view) opt.onPick(id); }
  };
  canvas.addEventListener('pointerup', (e) => release(e, true));
  canvas.addEventListener('pointercancel', (e) => release(e, false));
  canvas.addEventListener('pointerleave', () => opt.onHover(null));
  canvas.addEventListener('wheel', (e) => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); zoom(1 + e.deltaY * 0.004); } }, { passive: false });
  function zoom(f: number) { drag.tzoom = THREE.MathUtils.clamp(drag.tzoom * f, 0.45, 1.35); }

  // ---- labels ----
  const lp = new THREE.Vector3(), tags: (Tag & { id: string })[] = [...opt.labels].map(([id, el]) => ({ id, el, x: 0, y: 0, w: 0, h: 0, lift: 0 }));
  function placeLabels(dt: number) {
    if (view !== 'home') return;
    for (const t of tags) {
      lp.set(...ANCHORS[t.id as keyof typeof ANCHORS]).project(camera);
      t.x = ((lp.x + 1) / 2) * W; t.y = ((1 - lp.y) / 2) * H;
      t.el.classList.toggle('off', lp.z > 1 || t.x < -30 || t.x > W + 30);
    }
    arrange(tags, W, H, 1 - Math.exp(-dt * 10));
  }

  // ---- the sign beside the open building ----
  const sp = new THREE.Vector3(), still = new THREE.PerspectiveCamera(28, 1, 1, 1500), sign: Sign = { x: 0, y: 0, rx: 0, ry: 0, turn: 0, tilt: 0, zoom: 1, seen: false };
  function placeSign() {
    if (view === 'home' || !opt.onSign) return;
    const chasing = follow.v > 0.5; // the sign follows whatever the camera follows: a plane, a drone, a helicopter
    if (chasing) follow.of.getWorldPosition(sp); else { const a = ANCHORS[view]; sp.set(a[0], a[1] * 0.72, a[2]); }
    sp.project(camera);
    sign.x = ((sp.x + 1) / 2) * W; sign.y = ((1 - sp.y) / 2) * H; sign.seen = sp.z < 1 && sign.x > -40 && sign.x < W + 40 && sign.y > 0 && sign.y < H;
    // where it would be if the camera had arrived and nobody had turned the city
    if (chasing) { sign.rx = W * (0.5 - cam.ox); sign.ry = H * (0.5 - cam.oy); }
    else {
      const to = shotFor(shotNow), off = offsets(view); still.fov = camera.fov; still.aspect = camera.aspect; still.setViewOffset(W, H, off.ox * W, off.oy * H, W, H);
      still.position.set(to.x + Math.sin(to.az) * Math.cos(to.el) * to.r, Math.max(1.5, to.y + Math.sin(to.el) * to.r), to.z + Math.cos(to.az) * Math.cos(to.el) * to.r); still.lookAt(to.x, to.y, to.z); still.updateMatrixWorld();
      const a = ANCHORS[view]; sp.set(a[0], a[1] * 0.72, a[2]).project(still); sign.rx = ((sp.x + 1) / 2) * W; sign.ry = ((1 - sp.y) / 2) * H;
    }
    sign.turn = drag.az; sign.tilt = drag.el; sign.zoom = drag.zoom; opt.onSign(sign);
  }

  // ---- loop ----
  let clock = 0, last = 0, raf = 0, running = false, onScreen = true;
  let samples = 0, spent = 0, warm = 0, strikes = 0;
  function render() { if (composer) composer.render(); else renderer.render(scene, camera); }
  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    const real = last ? (now - last) / 1000 : 0.016;
    last = now;
    const dt = Math.min(real, 0.1);
    clock += dt * (opt.calm ? 0.25 : 1);
    tower.tick(clock); airport.tick(clock); plots.tick(clock, dt * (opt.calm ? 0.25 : 1)); blocks.tick(clock); hour.tick(clock); islands.tick(clock); water.tick(clock);
    links.forEach((l) => { l.mat.uniforms.uTime.value = clock; });
    route.mat.uniforms.uTime.value = clock;
    if (plane.mode === 'loop') plane.loop += dt * 0.32;
    idleFlight(clock); posePlane(); placeCamera(clock, dt); placeLabels(dt); placeSign(); opt.onFrame?.(camera, dt); render();
    watch(real);
  }
  /** Lower the quality before the movement starts to stutter. */
  function watch(real: number) {
    if (opt.tier || turning || real > 0.5) return;
    if (warm < 50) { warm++; return; }
    samples++; spent += real;
    if (samples < 70) return;
    const avg = spent / samples; samples = 0; spent = 0;
    if (avg <= 1 / 42) { strikes = 0; return; }
    if (++strikes < 2) return;
    strikes = 0; warm = 0;
    if (tier === 'high') applyTier('medium');
    else if (tier === 'medium') applyTier('low');
    else if (avg > 1 / 18) opt.onSlow();
  }
  function setRunning() {
    const want = onScreen && !document.hidden;
    if (want === running) return;
    running = want; last = 0;
    if (want) raf = requestAnimationFrame(frame); else cancelAnimationFrame(raf);
  }
  function resize() {
    W = stage.clientWidth || 1; H = stage.clientHeight || 1;
    for (const t of tags) { t.w = t.el.offsetWidth; t.h = t.el.offsetHeight; }
    const cap = { high: 1.75, medium: 1.25, low: 0.9 }[tier];
    const dpr = Math.min(window.devicePixelRatio || 1, cap);
    renderer.setPixelRatio(dpr); renderer.setSize(W, H, false);
    composer?.setPixelRatio(dpr); composer?.setSize(W, H);
    bloom?.resolution.set(W / 2, H / 2);
    camera.fov = portrait() ? 40 : 28; camera.aspect = W / H; camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(() => { const w = W, h = H; resize(); if ((w !== W || Math.abs(h - H) > 120) && !tl.now) go(shotNow, 0); });
  const io = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; setRunning(); });
  document.addEventListener('visibilitychange', setRunning);

  await breathe();
  applyTier(tier);
  go('home', 0);
  // Shaders are made ready off the main thread where the browser can, so the first frame does not stall.
  if (composer) renderer.setRenderTarget((composer as EffectComposer).renderTarget1);
  const ready = renderer.compileAsync(scene, camera);
  renderer.setRenderTarget(null);
  await ready;
  ro.observe(stage); io.observe(stage);

  return {
    show, trip, demo, zoom, time,
    /** Jump to a named camera position (used by the picture and test scripts). */
    view: (name: string) => go(name, 0),
    hover(id: string | null) { if (view === 'home') plots.highlight(id); stage.classList.toggle('pick', !!id && id !== view); },
    /** A slow opening move, from high above the river down to the city. */
    intro() { if (opt.calm) return; Object.assign(cam, { az: -1.15, el: 0.62, r: cam.r * 1.35 }); go('home', 4.2, 'power3.out'); },
    turn(by: number) { drag.taz = THREE.MathUtils.clamp(drag.taz + by, -2.4, 2.4); },
    destroy() {
      hums.length = 0;
      stopTrip(); gsap.killTweensOf(cam); gsap.killTweensOf(dial); cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
      document.removeEventListener('visibilitychange', setRunning);
      composer?.dispose(); renderer.dispose();
    },
    /** The hour on the dial now: 0 day, 1 sunset, 2 night. */
    hour: () => dial.s,
    /** Where a building sits on screen, 0 to 1 from the top left. */
    where(id: keyof typeof ANCHORS) { lp.set(...ANCHORS[id]).project(camera); return { x: (lp.x + 1) / 2, y: (1 - lp.y) / 2 }; },
    stats: () => { renderer.setRenderTarget(null); renderer.render(scene, camera); return { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }; },
  };
}
export type City = Awaited<ReturnType<typeof createCity>>;
