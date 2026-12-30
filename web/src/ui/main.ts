import type { City, ViewId } from '../city/city';
import type { Time } from '../city/time';
import { setupTrip } from './trip';
import { DEMOS } from './demos';
import type { Demo } from './stepper';
import { setupContact } from './contact';
import { setupSign } from './sign';
import { setupFinder } from './finder';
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
/** Page titles, written into the page so that both ways of arriving show the same one. */
const titles = new Map([...document.querySelectorAll<HTMLElement>('#panels [data-title]')].map((p) => [p.dataset.panel, p.dataset.title!]));
const hasPage = (id: string) => !!document.querySelector(`#dock a[data-go="${id}"]`);

const contact = setupContact(() => reduced.matches, preview);
const say = (t: string) => { $('live').textContent = t; };
const sign = setupSign(stage);
setupFinder();
const demos: Record<string, Demo> = { travel: setupTrip(() => city, () => reduced.matches, say) };
for (const [id, setup] of Object.entries(DEMOS)) demos[id] = setup(() => city, () => reduced.matches, say);

function open(id: ViewId, how: 'click' | 'history' | 'first' = 'click') {
  const from = view;
  view = id; stage.dataset.view = id;
  $('hero').hidden = id !== 'home';
  document.querySelectorAll<HTMLElement>('[data-panel]').forEach((p) => { p.hidden = p.dataset.panel !== id; });
  document.querySelectorAll<HTMLElement>('[data-content]').forEach((c) => { c.hidden = c.dataset.content !== id; });
  document.querySelectorAll<HTMLElement>('#dock [data-go]').forEach((b) => { if (b.dataset.go === id) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
  tab(id, 'try'); demos[id]?.begin(); contact.place(id); sign.open(id);
  sound?.go(id); city?.show(id, how === 'first');
  document.title = id === 'home' ? 'Urri Platforms: software for travel, banking, retail and more' : titles.get(id)!;
  if (how === 'click') {
    if (!preview) history.pushState({ view: id }, '', hasPage(id) ? `/${id}/` : id === 'home' ? '/' : `/#${id}`);
    if (scrollY > 40) scrollTo({ top: 0, behavior: reduced.matches ? 'auto' : 'smooth' });
    if (id !== 'home') $(`t-${id}`).focus({ preventScroll: true });
    else if (from !== 'home') (opener?.isConnected && opener.offsetParent ? opener : document.querySelector<HTMLElement>(`#dock [data-go="${from}"]`))?.focus({ preventScroll: true });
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
  requestAnimationFrame(() => { g.scrollIntoView({ behavior: reduced.matches ? 'auto' : 'smooth' }); g.querySelector<HTMLElement>('h3')!.focus({ preventScroll: true }); });
}
document.querySelectorAll<HTMLElement>('[data-tab]').forEach((b) => b.addEventListener('click', () => { tab(b.closest<HTMLElement>('.panel')!.dataset.panel!, b.dataset.tab!); }));
document.querySelectorAll<HTMLElement>('[data-fold]').forEach((b) => b.addEventListener('click', () => { const p = b.closest<HTMLElement>('.panel')!; fold(p, !p.classList.contains('folded')); }));

const fromAddress = (): ViewId => {
  const h = location.hash.slice(1), good = h && document.getElementById(h)?.closest<HTMLElement>('[data-content]');
  if (good) return good.dataset.content as ViewId;
  if (h && document.getElementById(`panel-${h}`)) return h as ViewId;
  const page = location.pathname.split('/')[1];
  return page && hasPage(page) ? (page as ViewId) : 'home';
};

document.addEventListener('click', (e) => {
  // Links to a part of this page only scroll. The address stays, so the building and its demo stay as they are.
  const part = (e.target as Element).closest<HTMLAnchorElement>('a[href="#contact"], a[href="#industries"]');
  if (part) {
    e.preventDefault();
    if (part.hash === '#contact') contact.ask(part.dataset.enquire, part.dataset.enquire === 'yours' ? `We run: ${$('ytrade').textContent!}` : part.dataset.about && `We are interested in ${part.dataset.about}.`);
    else $('industries').scrollIntoView({ behavior: reduced.matches ? 'auto' : 'smooth' });
    return;
  }
  const good = (e.target as Element).closest<HTMLElement>('a[data-more]');
  if (good && !(e as MouseEvent).metaKey && !(e as MouseEvent).ctrlKey) {
    e.preventDefault(); const go = good.dataset.go as ViewId | undefined;
    if (go && go !== view) { open(go, 'click'); }
    more(good.dataset.more!); return;
  }
  const el = (e.target as Element).closest<HTMLElement>('[data-go]');
  if (!el || (e as MouseEvent).metaKey || (e as MouseEvent).ctrlKey) return;
  e.preventDefault();
  const id = el.dataset.go as ViewId;
  if (id !== 'home' && !el.closest('.labels')) opener = el;
  if (id !== view) open(id); else scrollTo({ top: 0 });
});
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
document.querySelectorAll<HTMLElement>('[data-dish]').forEach((b, i) => b.addEventListener('click', () => sound?.ui('tap', { rate: 0.95 + i * 0.09 })));

// ---- 3D on and off ----
const toggle = $<HTMLButtonElement>('toggle3d');
function still(note?: string) {
  city?.destroy(); city = null; poster(); sign.drop();
  stage.classList.remove('live'); stage.dataset.mode = 'still';
  toggle.textContent = 'Turn on 3D'; $('slow').hidden = true;
  if (note) say(note);
}
async function start() {
  stage.dataset.mode = 'loading'; toggle.textContent = 'Skip 3D';
  try {
    const { createCity } = await import('../city/city');
    if (stage.dataset.mode !== 'loading') return;
    const old = $<HTMLCanvasElement>('city'), canvas = old.cloneNode() as HTMLCanvasElement;
    old.replaceWith(canvas);
    const labels = new Map([...document.querySelectorAll<HTMLElement>('#labels [data-go]')].map((l) => [l.dataset.go!, l]));
    const quality = new URLSearchParams(location.search).get('quality');
    const coarse = matchMedia('(pointer: coarse)').matches;
    city = createCity({
      canvas, stage, labels, calm: reduced.matches, time,
      tier: quality === 'high' || quality === 'medium' || quality === 'low' ? quality : undefined,
      startTier: coarse ? 'medium' : 'high',
      onPick: (id) => { opener = null; open(id); },
      onHover: (id) => { if (id && id !== over && view === 'home') sound?.ui('hover', { rate: 0.8 + ([...labels.keys()].indexOf(id) % 6) * 0.08 }); over = id; city?.hover(id); labels.forEach((l, k) => l.classList.toggle('hot', k === id)); },
      onSlow: () => { $('slow').hidden = false; },
      onSign: sign.move,
      onFrame: (camera, dt) => sound?.frame(camera, dt),
    });
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); still('The 3D view stopped, so a still picture is shown.'); });
    sign.open(view); if (view === 'home') city.intro(); else { city.show(view, true); demos[view]?.rejoin(); }
    stage.dataset.mode = 'live';
    requestAnimationFrame(() => requestAnimationFrame(() => stage.classList.add('live')));
    if (debug) (window as unknown as Record<string, unknown>).__city = city;
  } catch (why) {
    if (debug) console.error(why);
    still('3D is not available on this device, so a still picture is shown.');
  }
}
toggle.addEventListener('click', () => { if (stage.dataset.mode === 'still') { store.set('on'); void start(); } else { store.set('off'); still(); } });
$('slowOff').addEventListener('click', () => { store.set('off'); still(); });

if (!preview && location.hash && fromAddress() !== view) open(fromAddress(), 'first');
if (!preview && document.getElementById(location.hash.slice(1))?.matches('[data-good]')) more(location.hash.slice(1));
const choice = store.get();
if (choice === 'off' || (reduced.matches && choice !== 'on')) still();
else if ('requestIdleCallback' in window) requestIdleCallback(() => void start(), { timeout: 1200 });
else setTimeout(() => void start(), 200);
