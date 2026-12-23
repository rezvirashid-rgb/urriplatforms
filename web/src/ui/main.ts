import type { City, ViewId } from '../city/city';
import type { Time } from '../city/time';
import { setupTrip } from './trip';
import { DEMOS } from './demos';
import type { Demo } from './stepper';
import { setupContact } from './contact';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const stage = $('stage'), body = document.body;
const preview = body.hasAttribute('data-preview'); // shown inside another page: leave its address alone
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const remember = (key: string) => ({ get: () => { try { return localStorage.getItem(key); } catch { return null; } }, set: (v: string) => { try { localStorage.setItem(key, v); } catch { /* private window */ } } });
const store = remember('urri-3d'), clock = remember('urri-time');

let city: City | null = null;
let view = (stage.dataset.view ?? 'home') as ViewId;
let opener: HTMLElement | null = null;
/** Page titles, written into the page so that both ways of arriving show the same one. */
const titles = new Map([...document.querySelectorAll<HTMLElement>('#panels [data-title]')].map((p) => [p.dataset.panel, p.dataset.title!]));
const hasPage = (id: string) => !!document.querySelector(`#dock a[data-go="${id}"]`);

const contact = setupContact(() => reduced.matches, preview);
const say = (t: string) => { $('live').textContent = t; };
const demos: Record<string, Demo> = { travel: setupTrip(() => city, () => reduced.matches, say) };
for (const [id, setup] of Object.entries(DEMOS)) demos[id] = setup(() => city, () => reduced.matches, say);

function open(id: ViewId, how: 'click' | 'history' | 'first' = 'click') {
  const from = view;
  view = id; stage.dataset.view = id;
  $('hero').hidden = id !== 'home';
  document.querySelectorAll<HTMLElement>('[data-panel]').forEach((p) => { p.hidden = p.dataset.panel !== id; });
  document.querySelectorAll<HTMLElement>('[data-content]').forEach((c) => { c.hidden = c.dataset.content !== id; });
  document.querySelectorAll<HTMLElement>('#dock [data-go]').forEach((b) => { if (b.dataset.go === id) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
  demos[id]?.begin(); contact.place(id);
  city?.show(id, how === 'first');
  document.title = id === 'home' ? 'Urri Platforms: software for travel, retail and more' : titles.get(id)!;
  if (how === 'click') {
    if (!preview) history.pushState({ view: id }, '', hasPage(id) ? `/${id}/` : id === 'home' ? '/' : `/#${id}`);
    if (scrollY > 40) scrollTo({ top: 0, behavior: reduced.matches ? 'auto' : 'smooth' });
    if (id !== 'home') $(`t-${id}`).focus({ preventScroll: true });
    else if (from !== 'home') (opener?.isConnected && opener.offsetParent ? opener : document.querySelector<HTMLElement>(`#dock [data-go="${from}"]`))?.focus({ preventScroll: true });
  }
}
const fromAddress = (): ViewId => {
  const h = location.hash.slice(1);
  if (document.getElementById(`panel-${h}`)) return h as ViewId;
  const page = location.pathname.split('/')[1];
  return page && hasPage(page) ? (page as ViewId) : 'home';
};

document.addEventListener('click', (e) => {
  // Links to a part of this page only scroll. The address stays, so the building and its demo stay as they are.
  const part = (e.target as Element).closest<HTMLAnchorElement>('a[href="#contact"], a[href="#industries"]');
  if (part) {
    e.preventDefault();
    if (part.hash === '#contact') contact.ask(part.dataset.enquire, part.dataset.enquire === 'yours' ? $('ytrade').textContent! : undefined);
    else $('industries').scrollIntoView({ behavior: reduced.matches ? 'auto' : 'smooth' });
    return;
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
  city?.time(to);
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

// ---- 3D on and off ----
const toggle = $<HTMLButtonElement>('toggle3d');
function still(note?: string) {
  city?.destroy(); city = null; poster();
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
      onHover: (id) => { city?.hover(id); labels.forEach((l, k) => l.classList.toggle('hot', k === id)); },
      onSlow: () => { $('slow').hidden = false; },
    });
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); still('The 3D view stopped, so a still picture is shown.'); });
    if (view === 'home') city.intro(); else { city.show(view, true); demos[view]?.rejoin(); }
    stage.dataset.mode = 'live';
    requestAnimationFrame(() => requestAnimationFrame(() => stage.classList.add('live')));
    if (location.search.includes('debug')) (window as unknown as Record<string, unknown>).__city = city;
  } catch (why) {
    if (location.search.includes('debug')) console.error(why);
    still('3D is not available on this device, so a still picture is shown.');
  }
}
toggle.addEventListener('click', () => { if (stage.dataset.mode === 'still') { store.set('on'); void start(); } else { store.set('off'); still(); } });
$('slowOff').addEventListener('click', () => { store.set('off'); still(); });

if (!preview && location.hash && fromAddress() !== view) open(fromAddress(), 'first');
const choice = store.get();
if (choice === 'off' || (reduced.matches && choice !== 'on')) still();
else if ('requestIdleCallback' in window) requestIdleCallback(() => void start(), { timeout: 1200 });
else setTimeout(() => void start(), 200);
