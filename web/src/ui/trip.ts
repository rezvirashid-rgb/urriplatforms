import { TRIPS } from '../data/places';
import type { City } from '../city/city';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const bdt = (n: number) => `BDT ${new Intl.NumberFormat('en-IN').format(Math.round(n))}`;

/** The travel demo. It works with or without the 3D city behind it. */
export function setupTrip(getCity: () => City | null, calm: () => boolean, say: (t: string) => void) {
  const steps = [...document.querySelectorAll<HTMLElement>('#panel-travel .step')];
  const marks = [...$('steps').children] as HTMLElement[];
  let step = 0, pax = 2, timers: number[] = [];
  const chosen = () => TRIPS.find((t) => t.id === (document.querySelector<HTMLInputElement>('input[name=city]:checked')?.value)) ?? TRIPS[0];
  const people = () => `${pax} ${pax === 1 ? 'traveller' : 'travellers'}`;

  function quote() {
    const t = chosen(), rate = Number($<HTMLInputElement>('margin').value) / 100;
    const lines: [string, number][] = [['Return flights', t.cost.flight], [`Hotel, ${t.nights} nights`, t.cost.hotel], ['Airport transfers', t.cost.transfer], ['Visa service', t.cost.visa]];
    const cost = lines.reduce((s, [, n]) => s + n * pax, 0);
    $('qfor').textContent = `${t.city}, ${people()}`;
    $('qlines').replaceChildren(...lines.map(([name, n]) => {
      const tr = document.createElement('tr'), th = document.createElement('th'), td = document.createElement('td');
      th.scope = 'row'; th.textContent = name; td.textContent = bdt(n * pax); tr.append(th, td); return tr;
    }));
    $('marginv').textContent = `${Math.round(rate * 100)}%`;
    $('qprofit').textContent = bdt(cost * rate);
    $('qtotal').textContent = bdt(cost * (1 + rate));
  }

  function book() {
    const items = [...$('ticks').children] as HTMLElement[], issue = $<HTMLButtonElement>('issue');
    items.forEach((li) => li.classList.remove('done')); issue.disabled = true;
    document.querySelectorAll('[data-paxword]').forEach((e) => { e.textContent = people(); });
    const gap = calm() ? 0 : 850;
    items.forEach((li, i) => timers.push(window.setTimeout(() => {
      li.classList.add('done');
      if (i === items.length - 1) { issue.disabled = false; getCity()?.trip.ready(); say('Everything is confirmed. You can issue the tickets.'); }
    }, gap * (i + 1))));
  }

  function set(n: number, focus = true) {
    timers.forEach(clearTimeout); timers = [];
    step = n;
    steps.forEach((s, i) => { s.hidden = i !== n; });
    marks.forEach((m, i) => { m.classList.toggle('past', i < n); if (i === n) m.setAttribute('aria-current', 'step'); else m.removeAttribute('aria-current'); });
    const t = chosen(), city = getCity();
    if (n === 0) city?.trip.choose(t.id);
    if (n === 1) { quote(); city?.trip.quote(t.id); say(`Quote ready for ${t.city}.`); }
    if (n === 2) { city?.trip.book(); book(); say('The customer said yes.'); }
    if (n === 3) {
      $('pcode').textContent = t.code; $('pcity').textContent = t.city; $('ppax').textContent = String(pax);
      $('fly').textContent = city ? 'Tickets issued. Watch the runway.' : `Tickets issued. ${people()} on the way to ${t.city}.`;
      say('Tickets issued.');
      city?.trip.fly(t.id, () => { const msg = `Arrived in ${t.city}. One enquiry became a finished trip, and the accounts are already up to date.`; $('fly').textContent = msg; say(msg); });
    }
    const panel = $('panel-travel'); panel.scrollTop = 0;
    if (focus) (steps[n].querySelector<HTMLElement>('input:checked, button:not([disabled]), a') ?? $('t-travel')).focus({ preventScroll: true });
  }

  document.querySelectorAll('#panel-travel [data-next]').forEach((b) => b.addEventListener('click', () => set(Math.min(step + 1, 3))));
  document.querySelectorAll('input[name=city]').forEach((r) => r.addEventListener('change', () => getCity()?.trip.choose(chosen().id)));
  document.querySelectorAll<HTMLElement>('[data-pax]').forEach((b) => b.addEventListener('click', () => { pax = Math.min(9, Math.max(1, pax + Number(b.dataset.pax))); $('pax').textContent = String(pax); }));
  $('margin').addEventListener('input', quote);
  $('again').addEventListener('click', () => set(0));

  return {
    /** Start from the first step without moving the camera away from the airport yet. */
    begin() { timers.forEach(clearTimeout); if (step !== 0) { const c = getCity; getCity = () => null; set(0, false); getCity = c; } },
    rejoin() { if (step === 0) return; set(step, false); },
  };
}
