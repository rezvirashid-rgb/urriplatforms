import { ITEMS, REORDER, CLAIMS, COVER, OFFICER_LIMIT, WARDS, GOODS_ONLINE, SPEEDS, IMPORTS, SHIPDATES, ROOMS, DISHES, SHIRTS, LINE_A_DAY, DEADLINE, FOB, MAKING, FABRIC_KG, PER_CARTON, MEMBERS, RENEWAL, CLASSES, CHANNELS } from '../data/demos';
import { stepper, rows, type Demo } from './stepper';
import { money } from '../data/site';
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
      s.find('#rlines').replaceChildren(...rows(sold.map(({ it, q }) => [`${it.name} × ${q}`, money(it.price * q)])));
      s.find('#rtotal').textContent = money(total); s.find('#rgiven').textContent = money(given); s.find('#rchange').textContent = money(given - total);
      city()?.receipt(left()); say(`Sold. Total ${money(total)}.`);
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
    s.panel.querySelectorAll<HTMLButtonElement>('[data-scan]').forEach((b, i) => { b.querySelector('small')!.textContent = `${money(ITEMS[i].price)}, ${left()[i]} left`; b.querySelector('i')!.textContent = basket[i] ? String(basket[i]) : ''; b.disabled = left()[i] === 0; });
    s.find('#tcount').textContent = count === 1 ? '1 item' : `${count} items`; s.find('#ttotal').textContent = money(total); s.find<HTMLButtonElement>('#tpay').disabled = !count;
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
      const lines = ['The policy was active on the day', `${c.what} is covered`, over ? `Bill is above the ${money(COVER)} limit, so it is capped` : `Bill is within the ${money(COVER)} limit`, 'No matching claim was paid before'];
      s.panel.querySelectorAll('#checks li').forEach((li, i) => { li.textContent = lines[i]; li.classList.toggle('ask', i === 2 && over); });
      const b = s.find<HTMLButtonElement>('#toperson'); b.disabled = true; b.textContent = manager ? 'Send to a claims manager' : 'Send to a claims officer';
      city()?.file(); s.after(1500, () => s.tick('#checks', 800, (i) => city()?.check(i, !(i === 2 && over)), () => { b.disabled = false; say('All rules checked.'); }));
    }
    if (n === 2) {
      s.find('#dwho').textContent = manager ? 'Approved by the claims manager' : 'Approved by the claims officer';
      s.find('#dwhy').textContent = manager ? `Payouts above ${money(OFFICER_LIMIT)} need a manager.` : `An officer may approve up to ${money(OFFICER_LIMIT)}.`;
      s.find('#dlines').replaceChildren(...rows([['Bill', money(bill)], ...(over ? [['Above the limit', `− ${money(bill - covered)}`] as [string, string]] : []), ['Customer’s share', `− ${money(c.share)}`]]));
      s.find('#dpay').textContent = money(pay); city()?.decide(); say(`Approved. ${money(pay)} to pay.`);
    }
    if (n === 3) {
      s.find('#paid').textContent = money(pay); s.find('#pnote').textContent = 'A second person has released the payment.';
      const done = () => { const m = 'Paid. The bill, the rules and both approvals stay on record, so anyone can see why.'; s.find('#pnote').textContent = m; say(m); };
      const k = city(); if (k) k.pay(done); else done();
    }
  });
  const show = () => { s.find('#cval').textContent = money(amount()); };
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
      b.textContent = q[i].place; small.textContent = `${q[i].nights} nights, flights and stay included`; cost.textContent = money(q[i].cost); box.append(b, cost, small); l.append(r, box); return l;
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
      const q = w.quotes[picked('quote')]; s.find('#jplace').textContent = q.place; s.find('#jcost').textContent = money(q.cost); s.find('#jnights').textContent = String(q.nights); s.find('#jfor').textContent = w.name;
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

const logistics: Setup = (getCity, calm, say) => {
  let muted = false;
  const city = () => (muted ? null : getCity()?.demo.logistics);
  const sum = () => { const g = GOODS_ONLINE[picked('good')], d = SPEEDS[picked('speed')]; return { g, d, total: g.price + d.fee }; };
  const show = () => { const { total } = sum(); s.find('#ototal').textContent = money(total); };
  const s = stepper('logistics', calm, (n) => {
    const { g, d, total } = sum(), i = picked('good');
    if (n === 0) city()?.choose(i);
    if (n === 1) { const b = s.find<HTMLButtonElement>('#ship'); b.disabled = true; s.find('#pwhat').textContent = g.name; city()?.pack(i); s.tick('#packing', 850, () => {}, () => { b.disabled = false; say('Packed and labelled.'); }); }
    if (n === 2) {
      const b = s.find<HTMLButtonElement>('#open'), items = [...s.panel.querySelectorAll('#track li')]; b.disabled = true; items.forEach((li, k) => li.classList.toggle('done', k === 0));
      const done = () => { items.forEach((li) => li.classList.add('done')); b.disabled = false; say('Delivered to the door.'); }, c = city();
      if (c) { c.fly(i, done); [3200, 7600].forEach((ms, k) => s.after(ms, () => items[k + 1].classList.add('done'))); } else done();
    }
    if (n === 3) { s.find('#fwhat').textContent = g.name; s.find('#fspeed').textContent = d.name; s.find('#ftotal').textContent = money(total); say('Order complete.'); }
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
    s.find('#ytrade').textContent = name;
    city()?.build(name, size(), () => {}); say(`${name} is on the map.`);
  });
  s.find<HTMLFormElement>('#yform').addEventListener('submit', (e) => {
    e.preventDefault(); const ok = input().value.trim().length > 1; s.find('#yerr').hidden = ok; input().ariaInvalid = ok ? 'false' : 'true';
    if (ok) s.set(1); else input().focus();
  });
  return quiet(s, (on) => { muted = on; });
};

const num = (n: number) => new Intl.NumberFormat('en-US').format(n);

const banking: Setup = (getCity, calm, say) => {
  let muted = false;
  const city = () => (muted ? null : getCity()?.demo.banking);
  const s = stepper('banking', calm, (n) => {
    const c = IMPORTS[picked('import')], late = picked('shipdate') === 1, date = SHIPDATES[picked('shipdate')];
    if (n === 0) city()?.reset();
    if (n === 1) {
      const lines = ['Amount matches the invoice', `${c.name} matches the purchase order`, late ? `Shipment on ${date} is after the LC expires` : `Shipment on ${date} is before the LC expires`, 'Limit and name screening are clear'], b = s.find<HTMLButtonElement>('#toofficer');
      s.panel.querySelectorAll('#lcchecks li').forEach((li, i) => { li.textContent = lines[i]; li.classList.toggle('ask', i === 2 && late); });
      b.disabled = true; city()?.file(); s.after(1500, () => s.tick('#lcchecks', 750, (i) => city()?.check(i, !(i === 2 && late)), () => { b.disabled = false; say(late ? 'One problem found.' : 'All checks are clear.'); }));
    }
    if (n === 2) {
      s.find('#lcwho').textContent = late ? 'Sent back by the officer' : 'Approved by the officer';
      s.find('#lcwhy').textContent = late ? `An LC that expires on 10 April cannot cover a shipment on ${date}.` : 'The AI prepared the file. A person decided.';
      s.find('#lclines').replaceChildren(...rows([['Goods', c.name], ['Amount', money(c.usd)], ['Latest shipment', date], ['Expiry', '10 April']]));
      const end = late ? 'Nothing left the bank. The importer already knows which date to change.' : 'The MT700 is on its way to the other bank, and every step is on record.';
      s.find('#lcnote').textContent = late ? end : 'The vault is opening.';
      const done = () => { s.find('#lcnote').textContent = end; say(end); }, k = city(); if (k) k.decide(!late, done); else done();
    }
  });
  return quiet(s, (on) => { muted = on; });
};

const hospitality: Setup = (getCity, calm, say) => {
  let muted = false, nights = 2, order = DISHES.map(() => 0);
  const city = () => (muted ? null : getCity()?.demo.hospitality), room = () => ROOMS[picked('room')], food = () => order.reduce((t, q, i) => t + q * DISHES[i].price, 0);
  function draw() {
    const n = order.reduce((a, b) => a + b, 0); s.panel.querySelectorAll('[data-dish] i').forEach((e, i) => { e.textContent = order[i] ? String(order[i]) : ''; });
    s.find('#dcount').textContent = n ? `${n} ${n === 1 ? 'dish' : 'dishes'}` : 'Nothing yet'; s.find('#dtotal').textContent = money(food()); s.find<HTMLButtonElement>('#tokitchen').disabled = !n;
  }
  const s = stepper('hospitality', calm, (n) => {
    if (n === 0) city()?.reset();
    if (n === 1) {
      const b = s.find<HTMLButtonElement>('#todinner'); b.disabled = true; s.find('#roomno').textContent = String(room().no); s.find('#keynote').textContent = '';
      s.tick('#arrive', 700, () => {}, () => { const done = () => { b.disabled = false; const m = `The light in ${room().no} is on. The guest is hungry.`; s.find('#keynote').textContent = m; say(m); }, k = city(); if (k) k.checkin(picked('room'), done); else done(); });
    }
    if (n === 2) { order = DISHES.map(() => 0); draw(); }
    if (n === 3) {
      s.find('#hlines').replaceChildren(...rows([[`${room().name} room, ${nights} ${nights === 1 ? 'night' : 'nights'}`, money(room().price * nights)], ...DISHES.flatMap((d, i) => (order[i] ? [[`${d.name} × ${order[i]}`, money(d.price * order[i])] as [string, string]] : []))]));
      s.find('#htotal').textContent = money(room().price * nights + food()); s.find('#hnote').textContent = 'Dinner is on its way from the kitchen.';
      const done = () => { const m = 'Served. Room and dinner are on one bill, and the kitchen stock is already updated.'; s.find('#hnote').textContent = m; say(m); }, k = city(); if (k) k.dinner(done); else done();
    }
  });
  onPick('room', () => city()?.pick(picked('room')));
  s.panel.querySelectorAll<HTMLElement>('[data-night]').forEach((b) => b.addEventListener('click', () => { nights = Math.min(14, Math.max(1, nights + Number(b.dataset.night))); s.find('#nights').textContent = String(nights); }));
  s.panel.querySelectorAll<HTMLElement>('[data-dish]').forEach((b, i) => b.addEventListener('click', () => { order[i] = Math.min(9, order[i] + 1); draw(); say(`${DISHES[i].name} added.`); }));
  return quiet(s, (on) => { muted = on; });
};

const garments: Setup = (getCity, calm, say) => {
  let muted = false, lines = 1;
  const city = () => (muted ? null : getCity()?.demo.garments), pieces = () => Number(s.find<HTMLInputElement>('#pieces').value), days = () => Math.ceil(pieces() / (lines * LINE_A_DAY));
  function plan() {
    const d = days(), late = d > DEADLINE; s.find('#piecesv').textContent = num(pieces()); s.find('#lines').textContent = String(lines);
    s.find('#plandays').textContent = late ? `${d} days: too late` : `${d} ${d === 1 ? 'day' : 'days'}: on time`; s.find('#planwhy').textContent = late ? `The ship leaves after ${DEADLINE} days. Add a sewing line.` : `Ready before the ship leaves on day ${DEADLINE}.`; s.find('#plan').classList.toggle('late', late);
  }
  const s = stepper('garments', calm, (n) => {
    const c = SHIRTS[picked('dye')], q = pieces(), d = days(), late = d > DEADLINE;
    if (n === 0) { city()?.reset(); plan(); }
    if (n === 1) { const b = s.find<HTMLButtonElement>('#toship'); b.disabled = true; s.find('#cloth').textContent = `${num(Math.round(q * FABRIC_KG))} kg`; s.find('#cartons').textContent = num(Math.ceil(q / PER_CARTON)); city()?.line(picked('dye')); s.tick('#sew', 1100, () => {}, () => { b.disabled = false; say('Packed and ready to load.'); }); }
    if (n === 2) {
      s.find('#shipday').textContent = late ? `${d - DEADLINE} ${d - DEADLINE === 1 ? 'day' : 'days'} late` : `Ready on day ${d}`; s.find('#spieces').textContent = `${num(q)}, ${c.toLowerCase()}`; s.find('#svalue').textContent = money(q * FOB); s.find('#scost').textContent = money(q * MAKING); s.find('#sleft').textContent = money(q * (FOB - MAKING)); s.find('#shipnote').textContent = 'Loading the containers.';
      const done = () => { const m = late ? 'This order missed its ship and waits for the next one. The plan showed it before a single shirt was cut.' : 'On board and on time. The packing list and the export papers went with it.'; s.find('#shipnote').textContent = m; say(m); }, k = city(); if (k) k.ship(done); else done();
    }
  });
  onPick('dye', () => city()?.dye(picked('dye'))); s.find('#pieces').addEventListener('input', plan);
  s.panel.querySelectorAll<HTMLElement>('[data-line]').forEach((b) => b.addEventListener('click', () => { lines = Math.min(4, Math.max(1, lines + Number(b.dataset.line))); plan(); })); plan();
  return quiet(s, (on) => { muted = on; });
};

const fitness: Setup = (getCity, calm, say) => {
  let muted = false, inside = new Set<number>(), stopped = 0, renewed = false;
  const city = () => (muted ? null : getCity()?.demo.fitness), buttons = () => [...s.panel.querySelectorAll<HTMLButtonElement>('[data-member]')];
  function draw() {
    buttons().forEach((b, i) => { b.disabled = inside.has(i); b.querySelector('em')!.textContent = inside.has(i) ? 'Inside' : i === 1 && stopped ? `Renew, ${money(RENEWAL)}` : ''; });
    s.find<HTMLButtonElement>('#toclass').disabled = !inside.size && !stopped;
  }
  const s = stepper('fitness', calm, (n) => {
    const c = CLASSES[picked('gymclass')], full = c.taken >= c.seats;
    if (n === 0) { inside = new Set(); stopped = 0; renewed = false; s.find('#doornote').textContent = 'Tap a member to scan their card.'; draw(); city()?.reset(); }
    if (n === 1) join();
    if (n === 2) {
      s.find('#gclass').textContent = `${c.name} class`; s.find('#gin').textContent = String(inside.size); s.find('#gout').textContent = String(stopped); s.find('#gmoney').textContent = renewed ? money(RENEWAL) : 'Nobody'; s.find('#gseats').textContent = `${full ? c.taken : c.taken + 1} of ${c.seats}`;
      const m = 'Entry, classes and money agree, and nobody wrote anything down.'; s.find('#gnote').textContent = m; say(m);
    }
  });
  function join() { const c = CLASSES[picked('gymclass')], m = c.taken >= c.seats ? `${c.name} is full, so the next member goes on the waiting list.` : `One more seat is booked in ${c.name}.`; s.find('#classnote').textContent = m; city()?.train(picked('gymclass')); say(m); }
  onPick('gymclass', join);
  buttons().forEach((b, i) => b.addEventListener('click', () => {
    let m: string;
    if (i === 1 && !stopped) { stopped = 1; city()?.scan(false); m = `The door stays shut. ${MEMBERS[1].name}’s membership ended last week, so a renewal link goes to their phone.`; }
    else { if (i === 1) renewed = true; inside.add(i); city()?.scan(true); m = i === 1 ? `${MEMBERS[1].name} renewed at the door and walks in.` : `Welcome, ${MEMBERS[i].name}. The visit is counted.`; }
    s.find('#doornote').textContent = m; say(m); draw(); if (b.disabled) s.find<HTMLButtonElement>('#toclass').focus({ preventScroll: true });
  }));
  return quiet(s, (on) => { muted = on; });
};

const business: Setup = (getCity, calm, say) => {
  let muted = false;
  const city = () => (muted ? null : getCity()?.demo.business);
  const s = stepper('business', calm, (n) => {
    const c = CHANNELS[picked('channel')], words = s.find('#atext');
    if (n === 0) city()?.reset();
    if (n === 1) {
      const b = s.find<HTMLButtonElement>('#torecord'); b.disabled = true; s.find('#ahow').textContent = c.how; s.find('#asent').textContent = c.sent; s.find('#awho').textContent = `${c.who} answers`; words.textContent = '…'; words.lang = c.lang;
      city()?.read(); s.tick('#answer', 800, (i) => { if (i === 2) words.textContent = c.text; }, () => { city()?.reply(); b.disabled = false; say(`${c.who} answered.`); });
    }
    if (n === 2) { s.find('#rwhat').textContent = c.topic; s.find('#rby').textContent = c.name; s.find('#rwho').textContent = c.who; s.find('#rlang').textContent = c.spoken; s.find('#rnext').textContent = c.next; }
  });
  onPick('channel', () => city()?.ask(picked('channel')));
  return quiet(s, (on) => { muted = on; });
};

export const DEMOS: Record<string, Setup> = { banking, hospitality, garments, fitness, business,  retail, insurance, healthcare, logistics, yours };
