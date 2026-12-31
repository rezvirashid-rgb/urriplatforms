import { TRIPS } from '../data/places';
import type { City } from '../city/city';
import { stepper, rows, type Demo } from './stepper';
import { money } from '../data/site';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

/** The travel demo. It works with or without the 3D city behind it. */
export function setupTrip(getCity: () => City | null, calm: () => boolean, say: (t: string) => void): Demo {
  let pax = 2, muted = false;
  const city = () => (muted ? null : getCity());
  const chosen = () => TRIPS.find((t) => t.id === (document.querySelector<HTMLInputElement>('input[name=city]:checked')?.value)) ?? TRIPS[0];
  const people = () => `${pax} ${pax === 1 ? 'traveller' : 'travellers'}`;

  function quote() {
    const t = chosen(), rate = Number($<HTMLInputElement>('margin').value) / 100;
    const lines: [string, number][] = [['Return flights', t.cost.flight], [`Hotel, ${t.nights} nights`, t.cost.hotel], ['Airport transfers', t.cost.transfer], ['Visa service', t.cost.visa]];
    const cost = lines.reduce((s, [, n]) => s + n * pax, 0);
    $('qfor').textContent = `${t.city}, ${people()}`;
    $('qlines').replaceChildren(...rows(lines.map(([name, n]) => [name, money(n * pax)])));
    $('marginv').textContent = `${Math.round(rate * 100)}%`;
    $('qprofit').textContent = money(cost * rate);
    $('qtotal').textContent = money(cost * (1 + rate));
  }

  const s = stepper('travel', calm, (n) => {
    const t = chosen(), c = city();
    if (n === 0) c?.trip.choose(t.id);
    if (n === 1) { quote(); c?.trip.quote(t.id); say(`Quote ready for ${t.city}.`); }
    if (n === 2) {
      const issue = $<HTMLButtonElement>('issue'); issue.disabled = true;
      document.querySelectorAll('[data-paxword]').forEach((e) => { e.textContent = people(); });
      c?.trip.book(); say('The customer said yes.');
      s.tick('#ticks', 850, () => {}, () => { issue.disabled = false; city()?.trip.ready(); say('Everything is confirmed. You can issue the tickets.'); });
    }
    if (n === 3) {
      $('pcode').textContent = t.code; $('pcity').textContent = t.city; $('ppax').textContent = String(pax);
      $('fly').textContent = c ? 'Tickets issued. Watch the runway.' : `Tickets issued. ${people()} on the way to ${t.city}.`;
      say('Tickets issued.');
      c?.trip.fly(t.id, () => { const msg = `Arrived in ${t.city}. One enquiry became a finished trip, and the accounts are already up to date.`; $('fly').textContent = msg; say(msg); });
    }
  });

  document.querySelectorAll('input[name=city]').forEach((r) => r.addEventListener('change', () => getCity()?.trip.choose(chosen().id)));
  document.querySelectorAll<HTMLElement>('[data-pax]').forEach((b) => b.addEventListener('click', () => { pax = Math.min(9, Math.max(1, pax + Number(b.dataset.pax))); $('pax').textContent = String(pax); }));
  $('margin').addEventListener('input', quote);

  return {
    /** Start from the first step without moving the camera away from the airport yet. */
    begin() { if (s.step === 0) return; muted = true; s.set(0, false); muted = false; },
    rejoin() { if (s.step) s.set(s.step, false); },
  };
}
