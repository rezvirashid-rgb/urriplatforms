import type { City, ViewId } from '../city/city';
import type { Time } from '../city/time';
import { setupTrip } from './trip';
import { DEMOS } from './demos';
import type { Demo } from './stepper';
import { setupContact } from './contact';
import { setupSign } from './sign';
import { setupFinder } from './finder';
import { setupChrome } from './chrome';
import { seen } from './seen';
import { spread, type Tag } from './labels';
import spots from '../data/labels.json';
import { address } from '../data/address';
import { industryOf, INDUSTRIES } from '../data/industries';
import type { Sound } from './sound';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const stage = $('stage'), body = document.body;
const preview = body.hasAttribute('data-preview'); // shown inside another page: leave its address alone
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const remember = (key: string) => ({ get: () => { try { return localStorage.getItem(key); } catch { return null; } }, set: (v: string) => { try { localStorage.setItem(key, v); } catch { /* private window */ } } });
const debug = location.search.includes('debug'); // the address changes when a building opens
const store = remember('urri-3d'), clock = remember('urri-time'), hearing = remember('urri-sound');

let city: City | null = null;
let view = (stage.dataset.view ?? 'home') as ViewId;
let opener: HTMLElement | null = null, over: string | null = null;
let sound: Sound | null = null;
const homeTitle = 'Urri Platforms: technology and business transformation solutions';

const contact = setupContact(() => reduced.matches, preview);
const say = (t: string) => { $('live').textContent = t; };
const sign = setupSign(stage);
setupFinder();
const demos: Record<string, Demo> = {};
/** A demo is set up the first time its building is opened. */
function demo(id: string) {
  if (demos[id] || !document.getElementById(`panel-${id}`)) return demos[id];
  const setup = id === 'travel' ? setupTrip : DEMOS[id];
  return (demos[id] = setup(() => city, () => reduced.matches, say));
}
/** The page arrives with the words and signs of its own industry only. The rest are unpacked on the first walk elsewhere. */
function unpack() {
  for (const [from, to] of [['tpl-panels', 'panels'], ['tpl-texts', 'texts']]) {
    const t = document.getElementById(from) as HTMLTemplateElement | null;
    if (t) { $(to).append(t.content); t.remove(); }
  }
}

function open(id: ViewId, how: 'click' | 'history' | 'first' = 'click') {
  const from = view;
  if (id !== 'home' && !document.getElementById(`panel-${id}`)) unpack();
  view = id; stage.dataset.view = id;
  const own = id === 'home' ? undefined : industryOf(id);
  document.querySelectorAll<HTMLElement>('#hero, [data-home-only]').forEach((e) => { e.hidden = id !== 'home'; });
  document.querySelectorAll<HTMLElement>('[data-panel]').forEach((p) => { p.hidden = p.dataset.panel !== id; });
  document.querySelectorAll<HTMLElement>('[data-content]').forEach((c) => { c.hidden = c.dataset.content !== own?.id; });
  if (id !== 'home') { demo(id); tab(id, 'try'); demos[id]?.begin(); }
  contact.place(id); sign.open(id); pin();
  sound?.go(id); city?.show(id, how === 'first');
  document.title = own ? `${own.title} | Urri Platforms` : id === 'home' ? homeTitle : document.title;
  if (how === 'click') {
    if (!preview) { history.pushState({ view: id }, '', address(id)); seen('view'); }
    if (scrollY > 40) scrollTo({ top: 0, behavior: reduced.matches ? 'auto' : 'smooth' });
    if (id !== 'home') $(`t-${id}`).focus({ preventScroll: true });
    else if (from !== 'home') (opener?.isConnected && opener.offsetParent ? opener : document.querySelector<HTMLElement>(`#labels [data-go="${from}"]`))?.focus({ preventScroll: true });
  }
}
/** Switches a sign between its demo and its products. */
function tab(id: string, to: string) {
  const p = document.getElementById(`panel-${id}`); if (!p) return;
  if (!p.querySelector(`[data-pane=${to}]`)) to = 'try';
  p.querySelectorAll<HTMLElement>('[data-pane]').forEach((x) => { x.hidden = x.dataset.pane !== to; });
  p.querySelectorAll<HTMLElement>('[data-tab]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tab === to)));
  fold(p, false);
}
/** Hides everything but the name, so nothing stands in front of the city. */
function fold(p: HTMLElement, on: boolean) {
  p.classList.toggle('folded', on); stage.classList.toggle('folded', on);
  const b = p.querySelector<HTMLElement>('[data-fold]')!; b.textContent = on ? 'Show text' : 'Hide text'; b.setAttribute('aria-expanded', String(!on));
}
/** Scrolls to the full text of one product. */
function more(id: string) {
  const g = document.getElementById(id); if (!g) return;
  document.querySelectorAll('.good.shown').forEach((x) => x.classList.remove('shown')); g.classList.add('shown');
  requestAnimationFrame(() => { g.scrollIntoView({ behavior: reduced.matches ? 'auto' : 'smooth' }); g.querySelector<HTMLElement>('.gname')!.focus({ preventScroll: true }); });
}

/** The building an address points at: /industry/, /industry/#building or /industry/#product. */
const fromAddress = (): ViewId => {
  const h = location.hash.slice(1), page = INDUSTRIES.find((i) => location.pathname.replace(/\.html$/, '').split('/').includes(i.id));
  if (h) {
    if (!page) unpack();
    const good = document.getElementById(h)?.matches('[data-good]') ? document.getElementById(h)! : null;
    if (good) return good.dataset.place as ViewId;
    if (document.querySelector(`#labels [data-go="${CSS.escape(h)}"]`)) return h as ViewId;
  }
  return (page?.places[0] ?? 'home') as ViewId;
};

document.addEventListener('click', (e) => {
  const at = e.target as Element, plain = !(e as MouseEvent).metaKey && !(e as MouseEvent).ctrlKey && !(e as MouseEvent).shiftKey;
  const tabbed = at.closest<HTMLElement>('[data-tab]'); if (tabbed) { tab(tabbed.closest<HTMLElement>('.panel')!.dataset.panel!, tabbed.dataset.tab!); return; }
  const folding = at.closest<HTMLElement>('[data-fold]'); if (folding) { const p = folding.closest<HTMLElement>('.panel')!; fold(p, !p.classList.contains('folded')); return; }
  const dish = at.closest<HTMLElement>('[data-dish]'); if (dish) sound?.ui('tap', { rate: 0.95 + [...dish.parentElement!.children].indexOf(dish) * 0.09 });
  const good = at.closest<HTMLElement>('a[data-more]');
  if (good && plain) { e.preventDefault(); more(good.dataset.more!); return; }
  if (at.closest('[data-next]')) seen('demo');
  const el = at.closest<HTMLElement>('[data-go]');
  if (!el || !plain) return;
  e.preventDefault();
  const id = el.dataset.go as ViewId;
  if (id !== 'home' && !el.closest('.labels')) opener = el;
  if (id !== view) open(id); else scrollTo({ top: 0 });
});
setupChrome(contact, () => reduced.matches, (place) => (place === 'yours' ? `We run: ${document.getElementById('ytrade')?.textContent ?? ''}` : ''));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && view !== 'home') open('home'); });
if (!preview) addEventListener('popstate', () => open(fromAddress(), 'history'));

document.querySelectorAll<HTMLElement>('[data-tool]').forEach((b) => b.addEventListener('click', () => {
  const t = b.dataset.tool;
  if (t === 'left') city?.turn(-0.45); if (t === 'right') city?.turn(0.45);
  if (t === 'in') city?.zoom(0.78); if (t === 'out') city?.zoom(1.28);
}));

// ---- time of day ----
const times = [...document.querySelectorAll<HTMLButtonElement>('.times [data-time]')];
const isTime = (v: string | null | undefined): v is Time => v === 'day' || v === 'dusk' || v === 'night';
let time: Time = 'dusk';
function setTime(to: Time) {
  time = to; stage.dataset.time = to;
  times.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.time === to)));
  sound?.hour(to); city?.time(to); if (view !== 'home') sign.open(view);
  if (!city) poster();
}
/** The still picture for this time. It is fetched only when somebody will see it. */
function poster() {
  const pick = (url: string) => url.replace(/(city-(?:wide|tall))(?:-\w+)?\.webp/, `$1${time === 'dusk' ? '' : `-${time}`}.webp`);
  const small = document.querySelector<HTMLSourceElement>('.poster source')!, img = document.querySelector<HTMLImageElement>('.poster img')!;
  small.srcset = pick(small.getAttribute('srcset')!); img.src = pick(img.getAttribute('src')!);
}
times.forEach((b) => b.addEventListener('click', () => {
  setTime(b.dataset.time as Time); clock.set(time); say(`${b.title}.`);
  if (!b.offsetParent) times.find((o) => o.offsetParent)?.focus({ preventScroll: true }); // phones show one button at a time
}));
const asked = new URLSearchParams(location.search).get('time'), kept = clock.get();
if (isTime(asked)) setTime(asked); else if (isTime(kept) && kept !== 'dusk') setTime(kept);

// ---- sound ----
// Nothing is loaded or played before the visitor's first click, tap or key. After that the button decides, and it is remembered.
const ear = $<HTMLButtonElement>('sound'), saver = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
let ctx: AudioContext | null = null, wanted = hearing.get() ? hearing.get() === 'on' : !saver, hears = false;
function showEar(on: boolean) { hears = on; ear.classList.toggle('playing', on); ear.querySelector('span')!.textContent = on ? 'Sound on' : 'Sound off'; ear.title = on ? 'Turn sound off (M)' : 'Turn sound on (M)'; }
/** Has to run inside a click, tap or key press, or the browser keeps the sound back. */
async function listen() {
  if (!('AudioContext' in window)) { ear.hidden = true; return; }
  ctx ??= new AudioContext({ latencyHint: 'interactive' }); void ctx.resume(); showEar(true);
  try {
    const { createSound } = await import('./sound');
    if (!sound) { sound = createSound(ctx, matchMedia('(pointer: coarse)').matches); sound.hour(time); sound.go(view); if (debug) (window as unknown as Record<string, unknown>).__sound = sound; }
    sound.on(hears); reading();
  } catch (why) { if (debug) console.error(why); showEar(false); }
}
function toggleSound() { wanted = !hears; hearing.set(wanted ? 'on' : 'off'); if (wanted) void listen(); else { showEar(false); sound?.on(false); } say(wanted ? 'Sound is on.' : 'Sound is off.'); }
ear.addEventListener('click', toggleSound);
const wake = (e: Event) => {
  if (e instanceof KeyboardEvent && (['Escape', 'Tab', 'Shift', 'Control', 'Alt', 'Meta'].includes(e.key) || e.key.toLowerCase() === 'm')) return;
  removeEventListener('click', wake, true); removeEventListener('keydown', wake, true);
  if (wanted && !hears && !(e.target instanceof Element && e.target.closest('#sound'))) void listen();
};
addEventListener('click', wake, true); addEventListener('keydown', wake, true);
document.addEventListener('keydown', (e) => { if (e.key.toLowerCase() === 'm' && !e.metaKey && !e.ctrlKey && !e.altKey && !(e.target as Element).matches('input:not([type=radio], [type=range]), textarea, select')) toggleSound(); });
document.addEventListener('visibilitychange', () => { if (hears) sound?.on(!document.hidden); });
const reading = () => sound?.reading(stage.getBoundingClientRect().bottom < innerHeight * 0.35);
addEventListener('scroll', reading, { passive: true });
// small sounds for the controls: quiet, and never two at once with a building's own
document.addEventListener('click', (e) => { const b = (e.target as Element).closest<HTMLElement>('button, .btn, summary, a[href]'); if (b && b !== ear && !b.matches('[data-dish], [data-member]')) sound?.ui('tap', { rate: b.matches('.btn') ? 0.88 : 1.05 }); });
let ticked = 0;
document.addEventListener('input', (e) => { const t = e.target as HTMLInputElement; if (t.type === 'range' && performance.now() - ticked > 45) { ticked = performance.now(); sound?.ui('tick', { rate: 0.75 + ((Number(t.value) - Number(t.min)) / (Number(t.max) - Number(t.min))) * 0.6 }); } else if (t.type === 'radio') sound?.ui('tap', { rate: 1.2, gain: 0.8 }); });

// ---- names on the still picture ----
/** Puts each building's name where that building is in the picture behind it, however the picture is cropped. */
function pin() {
  if (stage.dataset.mode === 'live' || view !== 'home') return;
  const W = stage.clientWidth, H = stage.clientHeight, tall = matchMedia('(max-aspect-ratio: 19/20)').matches;
  const { size: [iw, ih], at } = (spots as unknown as Record<'wide' | 'tall', { size: number[]; at: Record<string, { x: number; y: number }> }>)[tall ? 'tall' : 'wide'];
  const k = Math.max(W / iw, H / ih), left = (W - iw * k) / 2, top = (H - ih * k) / 2;
  const tags: Tag[] = [...document.querySelectorAll<HTMLElement>('#labels [data-go]')].flatMap((el) => {
    const s = at[el.dataset.go!]; el.classList.toggle('off', !s);
    return s ? [{ el, x: left + (s.x / 100) * iw * k, y: top + (s.y / 100) * ih * k, w: el.offsetWidth, h: el.offsetHeight, lift: 0 }] : [];
  });
  spread(tags, W, H);
}
new ResizeObserver(pin).observe(stage);
void document.fonts.ready.then(pin);

// ---- 3D on and off ----
const toggle = $<HTMLButtonElement>('toggle3d');
let builds = 0;
function still(note?: string) {
  builds++; city?.destroy(); city = null; poster(); sign.drop();
  stage.classList.remove('live'); stage.dataset.mode = 'still';
  toggle.textContent = 'Turn on 3D'; $('slow').hidden = true;
  pin(); if (note) say(note);
}
async function start() {
  const build = ++builds;
  stage.dataset.mode = 'loading'; toggle.textContent = 'Skip 3D'; pin();
  try {
    const { createCity } = await import('../city/city');
    if (build !== builds) return;
    const old = $<HTMLCanvasElement>('city'), canvas = old.cloneNode() as HTMLCanvasElement;
    old.replaceWith(canvas);
    const labels = new Map([...document.querySelectorAll<HTMLElement>('#labels [data-go]')].map((l) => [l.dataset.go!, l]));
    const quality = new URLSearchParams(location.search).get('quality');
    const coarse = matchMedia('(pointer: coarse)').matches;
    const from = time, made = await createCity({
      canvas, stage, labels, calm: reduced.matches, time: from,
      tier: quality === 'high' || quality === 'medium' || quality === 'low' ? quality : undefined,
      startTier: coarse ? 'medium' : 'high',
      onPick: (id) => { opener = null; open(id); },
      onHover: (id) => { if (id && id !== over && view === 'home') sound?.ui('hover', { rate: 0.8 + ([...labels.keys()].indexOf(id) % 6) * 0.08 }); over = id; city?.hover(id); labels.forEach((l, k) => l.classList.toggle('hot', k === id)); },
      onSlow: () => { $('slow').hidden = false; },
      onSign: sign.move,
      onFrame: (camera, dt) => sound?.frame(camera, dt),
    });
    if (build !== builds) { made.destroy(); return; }
    city = made; if (time !== from) city.time(time);
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); still('The 3D view stopped, so a still picture is shown.'); });
    sign.open(view); if (view === 'home') city.intro(); else { city.show(view, true); demo(view)?.rejoin(); }
    stage.dataset.mode = 'live';
    requestAnimationFrame(() => requestAnimationFrame(() => stage.classList.add('live')));
    if (debug) (window as unknown as Record<string, unknown>).__city = city;
  } catch (why) {
    if (debug) console.error(why);
    if (build !== builds) return;
    still('3D is not available on this device, so a still picture is shown.');
  }
}
toggle.addEventListener('click', () => { if (stage.dataset.mode === 'still') { store.set('on'); void start(); } else { store.set('off'); still(); } });
$('slowOff').addEventListener('click', () => { store.set('off'); still(); });

// The page opens on its industry's first building. A # in the address may name another one, or a product.
demo(view);
if (location.hash && fromAddress() !== view) open(fromAddress(), 'first');
if (document.getElementById(location.hash.slice(1))?.matches('[data-good]')) more(location.hash.slice(1));
// Someone saving data gets the still picture, unless they asked for 3D.
const saving = !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
const choice = store.get();
if (choice === 'off' || ((reduced.matches || saving) && choice !== 'on')) still();
else if ('requestIdleCallback' in window) requestIdleCallback(() => void start(), { timeout: 1200 });
else setTimeout(() => void start(), 200);
