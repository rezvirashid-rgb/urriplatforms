import { INDUSTRIES, TOPICS } from '../../shared/enquiry.ts';
import type { Config } from './config.ts';
import type { Row, Store } from './store.ts';

// HubSpot's own numbers for "this belongs to that"
const DEAL_TO_CONTACT = 3, NOTE_TO_CONTACT = 202, NOTE_TO_DEAL = 214;
const link = (id: string, type: number) => ({ to: { id }, types: [{ associationCategory: 'HUBSPOT_DEFINED', associationTypeId: type }] });

export class HubSpotError extends Error {
  status: number; wait: number;
  constructor(status: number, message: string, wait = 0) { super(message); this.status = status; this.wait = wait; }
}
const html = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const splitName = (name: string) => { const at = name.indexOf(' '); return at < 0 ? [name, ''] : [name.slice(0, at), name.slice(at + 1)]; };
const refLine = (row: Row) => `Website reference: ${row.ref}`;
// Enquiries saved before the six industries, or before a topic was asked for, still read well.
const industry = (row: Row) => INDUSTRIES[row.industry] ?? row.industry;
const topic = (row: Row) => TOPICS[row.topic] ?? '';

type Obj = { id: string; properties: Record<string, string | null> };

export function hubspot(cfg: Config['hubspot']) {
  async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
    const r = await fetch(cfg.base + path, {
      method, redirect: 'error', signal: AbortSignal.timeout(12_000),
      headers: { authorization: `Bearer ${cfg.token}`, accept: 'application/json', ...(body ? { 'content-type': 'application/json' } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const raw = await r.text();
    if (r.ok) return JSON.parse(raw) as T;
    let why = ''; try { const j = JSON.parse(raw); why = [j.category, j.message].filter(Boolean).join(': '); } catch { /* not JSON */ }
    throw new HubSpotError(r.status, why || `HTTP ${r.status}`, Number(r.headers.get('retry-after')) || 0);
  }
  const owner = cfg.owner ? { hubspot_owner_id: cfg.owner } : {};

  async function contact(row: Row) {
    const found = await call<Obj>('GET', `/crm/v3/objects/contacts/${encodeURIComponent(row.email)}?idProperty=email&properties=lifecyclestage,phone,company`)
      .catch((e: unknown) => { if (e instanceof HubSpotError && e.status === 404) return null; throw e; });
    if (found) {
      // Anyone can type anyone's address into a form, so what is already there is never replaced. Only gaps are filled.
      const p = found.properties, fill: Record<string, string> = {};
      if (!p.phone && row.phone) fill.phone = row.phone;
      if (!p.company && row.business) fill.company = row.business;
      if (!p.lifecyclestage || p.lifecyclestage === 'subscriber') fill.lifecyclestage = 'lead';
      if (Object.keys(fill).length) await call('PATCH', `/crm/v3/objects/contacts/${found.id}`, { properties: fill });
      return found.id;
    }
    const [firstname, lastname] = splitName(row.name);
    const properties = { email: row.email, firstname, lastname, phone: row.phone, company: row.business, industry: industry(row), message: row.message, lifecyclestage: 'lead', hs_lead_status: 'NEW', ...owner };
    try { return (await call<Obj>('POST', '/crm/v3/objects/contacts', { properties })).id; }
    catch (e) {
      const id = e instanceof HubSpotError && e.status === 409 ? /Existing ID:\s*(\d+)/.exec(e.message)?.[1] : undefined;
      if (id) return id; throw e; // somebody created it a moment ago
    }
  }

  /** After a broken connection the deal may already exist, so look before making a second one. */
  async function earlierDeal(row: Row, contactId: string) {
    const { results } = await call<{ results: { id?: string; toObjectId?: string }[] }>('GET', `/crm/v3/objects/contacts/${contactId}/associations/deals?limit=100`);
    const ids = results.map((r) => String(r.id ?? r.toObjectId)); if (!ids.length) return null;
    const deals = await call<{ results: Obj[] }>('POST', '/crm/v3/objects/deals/batch/read', { properties: ['description'], inputs: ids.map((id) => ({ id })) });
    return deals.results.find((d) => d.properties.description?.includes(refLine(row)))?.id ?? null;
  }
  async function deal(row: Row, contactId: string) {
    const old = row.tries > 0 ? await earlierDeal(row, contactId) : null;
    if (old) return old;
    const description = ['Enquiry from urriplatforms.com', topic(row) && `Asks for: ${topic(row)}`, row.product && `Product: ${row.product}`, `Industry: ${industry(row)}`, row.business && `Business: ${row.business}`, refLine(row)].filter(Boolean).join('\n');
    const properties = { dealname: `Urri Platforms, ${row.product || industry(row)}: ${row.business || row.name}`, pipeline: cfg.pipeline, dealstage: cfg.stage, dealtype: 'newbusiness', description, ...owner };
    return (await call<Obj>('POST', '/crm/v3/objects/deals', { properties, associations: [link(contactId, DEAL_TO_CONTACT)] })).id;
  }
  async function note(row: Row, contactId: string, dealId: string) {
    const facts = [['Name', row.name], ['Email', row.email], ['Phone', row.phone], ['Business', row.business], ['Industry', industry(row)], ['Asks for', topic(row)], ['Product', row.product]].filter(([, v]) => v).map(([k, v]) => `<strong>${k}:</strong> ${html(v!)}`);
    const hs_note_body = `<p><strong>Enquiry from urriplatforms.com</strong></p><p>${facts.join('<br>')}</p><p>${html(row.message).replace(/\n/g, '<br>')}</p>`;
    return (await call<Obj>('POST', '/crm/v3/objects/notes', { properties: { hs_timestamp: new Date(row.created_at).toISOString(), hs_note_body, ...owner }, associations: [link(contactId, NOTE_TO_CONTACT), link(dealId, NOTE_TO_DEAL)] })).id;
  }

  /** Contact, deal, note. Each finished step is remembered, so a retry carries on where it stopped. */
  return async function send(row: Row, store: Store) {
    if (!row.contact_id) store.step(row.id, 'contact_id', (row.contact_id = await contact(row)));
    if (!row.deal_id) store.step(row.id, 'deal_id', (row.deal_id = await deal(row, row.contact_id)));
    if (!row.note_id) store.step(row.id, 'note_id', (row.note_id = await note(row, row.contact_id, row.deal_id)));
    store.sent(row.id);
  };
}

const MINUTE = 60_000;
/** Sends what is waiting: straight after a form arrives, and every minute for anything that failed. */
export function courier(cfg: Config['hubspot'], store: Store, log: (event: object, text: string) => void) {
  const on = !!cfg.token, send = hubspot(cfg);
  let busy: Promise<void> | null = null, again = false, pausedUntil = 0;
  async function round() {
    do {
      again = false;
      for (const row of store.due()) {
        if (Date.now() < pausedUntil) return;
        try { await send(row, store); log({ enquiry: row.id }, 'sent to HubSpot'); }
        catch (e) {
          const err = e instanceof HubSpotError ? e : new HubSpotError(0, e instanceof Error ? e.name : 'unknown');
          // 1, 2, 4 ... minutes, at most six hours. It never gives up.
          store.failed(row.id, Date.now() + Math.min(2 ** Math.min(row.tries, 9) * MINUTE, 360 * MINUTE), `${err.status} ${err.message}`);
          log({ enquiry: row.id, status: err.status }, 'HubSpot did not take it, will try again');
          if (err.status === 401 || err.status === 403 || err.status === 429 || err.status === 0) pausedUntil = Date.now() + Math.max(err.wait * 1000, MINUTE); // every other one would fail too
        }
      }
    } while (again);
  }
  const wake = () => { if (!on) return Promise.resolve(); again = true; return (busy ??= round().finally(() => { busy = null; })); };
  const timer = on ? setInterval(wake, MINUTE).unref() : null;
  return { on, wake, async stop() { if (timer) clearInterval(timer); await busy; } };
}
