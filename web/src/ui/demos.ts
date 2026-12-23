import { ITEMS, REORDER, CLAIMS, COVER, OFFICER_LIMIT, WARDS, GOODS_ONLINE, SPEEDS, EMAIL } from '../data/demos';
import { stepper, bdt, rows, type Demo } from './stepper';
import type { City } from '../city/city';

type Get = () => City | null;
type Setup = (city: Get, calm: () => boolean, say: (t: string) => void) => Demo;
const picked = (name: string) => Number(document.querySelector<HTMLInputElement>(`input[name=${name}]:checked`)?.value ?? 0);
const onPick = (name: string, fn: () => void) => document.querySelectorAll(`input[name=${name}]`).forEach((r) => r.addEventListener('change', fn));

/** Runs a step change with no city attached, so the camera stays where it is. */
function quiet(s: ReturnType<typeof stepper>, mute: (on: boolean) => void): Demo {
  return { begin() { mute(true); s.set(0, false); mute(false); }, rejoin() { if (s.step) s.set(s.step, false); } };
}

const retail: Setup = (getCity, calm, say) => {
  let muted = false, basket = ITEMS.map(() => 0);
  const city = () => (muted ? null : getCity()?.demo.retail);
  const left = () => ITEMS.map((it, i) => it.stock - basket[i]);
  const s = stepper('retail', calm, (n) => {
    if (n === 0) { basket = ITEMS.map(() => 0); city()?.till(left()); draw(); }
    if (n === 1) {
      const sold = ITEMS.map((it, i) => ({ it, q: basket[i] })).filter(({ q }) => q);
      const total = sold.reduce((t, { it, q }) => t + it.price * q, 0), given = Math.ceil(total / 500) * 500;
      s.find('#rlines').replaceChildren(...rows(sold.map(({ it, q }) => [`${it.name} × ${q}`, bdt(it.price * q)])));
      s.find('#rtotal').textContent = bdt(total); s.find('#rgiven').textContent = bdt(given); s.find('#rchange').textContent = bdt(given - total);
      city()?.receipt(left()); say(`Sold. Total ${bdt(total)}.`);
    }
    if (n === 2) { shelves('#slevels', left()); const low = left().filter((q) => q <= REORDER).length; s.find('#snote').textContent = low ? `${low === 1 ? 'One shelf is' : `${low} shelves are`} at the reorder level, so an order to the supplier is ready to send.` : 'Nothing has reached its reorder level yet. You can still top the shelves up.'; city()?.shelves(left()); say(s.find('#snote').textContent!); }
    if (n === 3) {
      const full = ITEMS.map((it) => it.full), done = () => { shelves('#dlevels', full); const m = 'Delivered and counted in. The shelves are full, and the supplier bill is in the accounts.'; s.find('#dnote').textContent = m; say(m); };
      shelves('#dlevels', left()); s.find('#dnote').textContent = 'The van is on its way.';
      const c = city(); if (c) c.restock(left(), full, done); else done();
    }
  });
  function shelves(sel: string, q: number[]) {
    s.find(sel).replaceChildren(...ITEMS.map((it, i) => {
      const li = document.createElement('li'), a = document.createElement('span'), b = document.createElement('b'), m = document.createElement('meter');
      a.textContent = it.name; b.textContent = `${q[i]} left`; m.min = 0; m.max = it.full; m.value = q[i]; m.ariaHidden = 'true'; li.classList.toggle('low', q[i] <= REORDER); li.append(a, b, m); return li;
    }));
  }
  function draw() {
    const count = basket.reduce((a, b) => a + b, 0), total = basket.reduce((t, q, i) => t + q * ITEMS[i].price, 0);
    s.panel.querySelectorAll<HTMLButtonElement>('[data-scan]').forEach((b, i) => { b.querySelector('small')!.textContent = `${bdt(ITEMS[i].price)}, ${left()[i]} left`; b.querySelector('i')!.textContent = basket[i] ? String(basket[i]) : ''; b.disabled = left()[i] === 0; });
    s.find('#tcount').textContent = count === 1 ? '1 item' : `${count} items`; s.find('#ttotal').textContent = bdt(total); s.find<HTMLButtonElement>('#tpay').disabled = !count;
  }
  s.panel.querySelectorAll<HTMLButtonElement>('[data-scan]').forEach((b, i) => b.addEventListener('click', () => { if (!left()[i]) return; basket[i]++; city()?.scan(i); draw(); say(`${ITEMS[i].name} scanned.`); }));
  draw();
  return quiet(s, (on) => { muted = on; });
};

const insurance: Setup = (getCity, calm, say) => {
  let muted = false;
  const city = () => (muted ? null : getCity()?.demo.insurance);
  const amount = () => Number(s.find<HTMLInputElement>('#camount').value);
  const work = () => { const c = CLAIMS[picked('claim')], bill = amount(), covered = Math.min(bill, COVER), pay = Math.max(0, covered - c.share); return { c, bill, covered, pay, over: bill > COVER, manager: pay > OFFICER_LIMIT }; };
  const s = stepper('insurance', calm, (n) => {
    const { c, bill, covered, pay, over, manager } = work();
    if (n === 0) city()?.reset();
    if (n === 1) {
      const lines = ['The policy was active on the day', `${c.what} is covered`, over ? `Bill is above the ${bdt(COVER)} limit, so it is capped` : `Bill is within the ${bdt(COVER)} limit`, 'No matching claim was paid before'];
      s.panel.querySelectorAll('#checks li').forEach((li, i) => { li.textContent = lines[i]; li.classList.toggle('ask', i === 2 && over); });
      const b = s.find<HTMLButtonElement>('#toperson'); b.disabled = true; b.textContent = manager ? 'Send to a claims manager' : 'Send to a claims officer';
      city()?.file(); s.after(1500, () => s.tick('#checks', 800, (i) => city()?.check(i, !(i === 2 && over)), () => { b.disabled = false; say('All rules checked.'); }));
    }
    if (n === 2) {
      s.find('#dwho').textContent = manager ? 'Approved by the claims manager' : 'Approved by the claims officer';
      s.find('#dwhy').textContent = manager ? `Payouts above ${bdt(OFFICER_LIMIT)} need a manager.` : `An officer may approve up to ${bdt(OFFICER_LIMIT)}.`;
      s.find('#dlines').replaceChildren(...rows([['Bill', bdt(bill)], ...(over ? [['Above the limit', `− ${bdt(bill - covered)}`] as [string, string]] : []), ['Customer’s share', `− ${bdt(c.share)}`]]));
      s.find('#dpay').textContent = bdt(pay); city()?.decide(); say(`Approved. ${bdt(pay)} to pay.`);
    }
    if (n === 3) {
      s.find('#paid').textContent = bdt(pay); s.find('#pnote').textContent = 'A second person has released the payment.';
      const done = () => { const m = 'Paid. The bill, the rules and both approvals stay on record, so anyone can see why.'; s.find('#pnote').textContent = m; say(m); };
      const k = city(); if (k) k.pay(done); else done();
    }
  });
  const show = () => { s.find('#cval').textContent = bdt(amount()); };
  s.find('#camount').addEventListener('input', show); show();
  onPick('claim', () => { s.find<HTMLInputElement>('#camount').value = String(CLAIMS[picked('claim')].bill); show(); });
  return quiet(s, (on) => { muted = on; });
};

const healthcare: Setup = (getCity, calm, say) => {
  let muted = false, order: number[] = [];
  const city = () => (muted ? null : getCity()?.demo.healthcare);
  const ward = () => WARDS[picked('ward')];
  function sort() {
    const by = picked('sortby') ? 'nights' : 'cost', q = ward().quotes, was = s.panel.querySelector<HTMLInputElement>('input[name=quote]:checked')?.value;
    order = q.map((_, i) => i).sort((a, b) => q[a][by] - q[b][by]);
    s.find('#quotes').replaceChildren(...order.map((i, at) => {
      const l = document.createElement('label'), r = document.createElement('input'), box = document.createElement('span'), b = document.createElement('b'), small = document.createElement('small'), cost = document.createElement('em');
      r.type = 'radio'; r.name = 'quote'; r.value = String(i); r.checked = was ? was === String(i) : at === 0;
      b.textContent = q[i].place; small.textContent = `${q[i].nights} nights, flights and stay included`; cost.textContent = bdt(q[i].cost); box.append(b, cost, small); l.append(r, box); return l;
    }));
  }
  const s = stepper('healthcare', calm, (n) => {
    const w = ward();
    if (n === 0) city()?.floor(picked('ward'));
    if (n === 1) {
      const b = s.find<HTMLButtonElement>('#tocompare'); b.disabled = true; s.find('#vtime').textContent = document.querySelector<HTMLInputElement>('input[name=slot]:checked')!.value; s.find('#vadvice').textContent = '';
      city()?.visit(picked('ward'));
      s.tick('#visit', 850, () => {}, () => { const m = `The doctor advises ${w.treatment} and asks you to compare hospitals abroad.`; s.find('#vadvice').textContent = m; b.disabled = false; say(m); });
    }
    if (n === 2) { s.find('#cfor').textContent = w.treatment; sort(); city()?.compare(picked('quote')); say('Three quotes to compare.'); }
    if (n === 3) {
      const q = w.quotes[picked('quote')]; s.find('#jplace').textContent = q.place; s.find('#jcost').textContent = bdt(q.cost); s.find('#jnights').textContent = String(q.nights); s.find('#jfor').textContent = w.name;
      s.find('#jnote').textContent = 'Everything is arranged. Watch the helipad.';
      const done = () => { const m = `On the way to ${q.place}. Your own doctor sees you again when you are home.`; s.find('#jnote').textContent = m; say(m); };
      const c = city(); if (c) c.fly(picked('quote'), done); else done();
    }
  });
  onPick('ward', () => city()?.floor(picked('ward')));
  onPick('sortby', () => { sort(); city()?.compare(picked('quote')); });
  s.find('#quotes').addEventListener('change', () => city()?.compare(picked('quote')));
  return quiet(s, (on) => { muted = on; });
};

const ecommerce: Setup = (getCity, calm, say) => {
  let muted = false;
  const city = () => (muted ? null : getCity()?.demo.ecommerce);
  const sum = () => { const g = GOODS_ONLINE[picked('good')], d = SPEEDS[picked('speed')]; return { g, d, total: g.price + d.fee }; };
  const show = () => { const { total } = sum(); s.find('#ototal').textContent = bdt(total); };
  const s = stepper('ecommerce', calm, (n) => {
    const { g, d, total } = sum(), i = picked('good');
    if (n === 0) city()?.choose(i);
    if (n === 1) { const b = s.find<HTMLButtonElement>('#ship'); b.disabled = true; s.find('#pwhat').textContent = g.name; city()?.pack(i); s.tick('#packing', 850, () => {}, () => { b.disabled = false; say('Packed and labelled.'); }); }
    if (n === 2) {
      const b = s.find<HTMLButtonElement>('#open'), items = [...s.panel.querySelectorAll('#track li')]; b.disabled = true; items.forEach((li, k) => li.classList.toggle('done', k === 0));
      const done = () => { items.forEach((li) => li.classList.add('done')); b.disabled = false; say('Delivered to the door.'); }, c = city();
      if (c) { c.fly(i, done); [3200, 7600].forEach((ms, k) => s.after(ms, () => items[k + 1].classList.add('done'))); } else done();
    }
    if (n === 3) { s.find('#fwhat').textContent = g.name; s.find('#fspeed').textContent = d.name; s.find('#ftotal').textContent = bdt(total); say('Order complete.'); }
  });
  onPick('good', () => { show(); city()?.choose(picked('good')); }); onPick('speed', show); show();
  return quiet(s, (on) => { muted = on; });
};

const yours: Setup = (getCity, calm, say) => {
  let muted = false;
  const city = () => (muted ? null : getCity()?.demo.yours);
  const input = () => s.find<HTMLInputElement>('#trade'), size = () => document.querySelector<HTMLInputElement>('input[name=size]:checked')!.value as 'shop' | 'office' | 'works';
  const s = stepper('yours', calm, (n) => {
    if (n === 0) { city()?.reset(); return; }
    const name = input().value.trim();
    s.find('#ytrade').textContent = name; s.find<HTMLAnchorElement>('#ymail').href = `mailto:${EMAIL}?subject=${encodeURIComponent(`Software for ${name}`)}&body=${encodeURIComponent(`We run: ${name}\nWhat slows us down: `)}`;
    city()?.build(name, size(), () => {}); say(`${name} is on the map.`);
  });
  s.find<HTMLFormElement>('#yform').addEventListener('submit', (e) => {
    e.preventDefault(); const ok = input().value.trim().length > 1; s.find('#yerr').hidden = ok; input().ariaInvalid = ok ? 'false' : 'true';
    if (ok) s.set(1); else input().focus();
  });
  return quiet(s, (on) => { muted = on; });
};

export const DEMOS: Record<string, Setup> = { retail, insurance, healthcare, ecommerce, yours };
