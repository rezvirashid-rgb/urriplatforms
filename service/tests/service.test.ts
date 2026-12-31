import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { check } from '../../shared/enquiry.ts';
import { readConfig } from '../src/config.ts';
import { makeApp, network } from '../src/app.ts';
import { fakeHubSpot } from './hubspot-double.ts';

const cleanup: (() => unknown)[] = []; after(async () => { for (const f of cleanup.reverse()) await f(); });
const good = { name: 'Nadia Karim', email: 'nadia@example.com', business: 'Karim Stores', phone: '+880 1700-000000', industry: 'retail-distribution-supply-chain', message: 'We run three shops and lose track of stock.' };
async function start(env: Record<string, string> = {}) {
  const hs = await fakeHubSpot(), dir = mkdtempSync(join(tmpdir(), 'urri-'));
  const made = await makeApp(readConfig({ DATA_DIR: dir, HUBSPOT_API_BASE: hs.url, HUBSPOT_TOKEN: 'test-token', ...env }), true);
  cleanup.push(() => rmSync(dir, { recursive: true }), () => hs.close(), () => made.app.close());
  const send = (body: object = {}, headers: Record<string, string> = {}, ip = '203.0.113.5') => made.app.inject({ method: 'POST', url: '/api/enquiry', remoteAddress: ip, headers: { origin: 'https://urriplatforms.com', 'sec-fetch-site': 'same-origin', ...headers }, payload: { ...good, ref: randomUUID(), took: 9000, ...body } });
  return { ...made, hs, send, dir };
}
/** Lets every waiting enquiry be tried again at once. */
const later = async (s: Awaited<ReturnType<typeof start>>) => { s.store.retry(); await s.post.wake(); };

test('an enquiry becomes a contact, a deal and a note', async () => {
  const s = await start({ HUBSPOT_OWNER_ID: '42' }), r = await s.send();
  assert.equal(r.statusCode, 201); assert.deepEqual(r.json(), { ok: true }); await s.post.wake();
  const [c] = [...s.hs.contacts.values()], [d] = [...s.hs.deals.values()];
  assert.deepEqual([c!.firstname, c!.lastname, c!.email, c!.lifecyclestage, c!.hubspot_owner_id], ['Nadia', 'Karim', 'nadia@example.com', 'lead', '42']);
  assert.equal(d!.dealname, 'Urri Platforms, Retail, distribution and supply chain: Karim Stores'); assert.equal(d!.dealstage, 'appointmentscheduled');
  assert.match(s.hs.notes[0]!.body, /lose track of stock/); assert.ok(s.store.all()[0]!.sent_at);
});
test('nothing is lost while HubSpot is down, and nothing is doubled afterwards', async () => {
  const s = await start(); s.hs.state.fail = () => 503;
  assert.equal((await s.send()).statusCode, 201); await s.post.wake();
  assert.equal(s.store.all()[0]!.sent_at, null); assert.match(s.store.all()[0]!.last_error!, /503/); assert.ok(s.store.all()[0]!.next_try > Date.now());
  s.hs.state.fail = (c) => (c === 'POST /crm/v3/objects/notes' ? 500 : undefined); await later(s);
  s.hs.state.fail = () => undefined; await later(s); await later(s);
  assert.deepEqual([s.hs.contacts.size, s.hs.deals.size, s.hs.notes.length], [1, 1, 1]); assert.ok(s.store.all()[0]!.sent_at);
});
test('a deal whose answer got lost is found again, not made twice', async () => {
  const s = await start(); s.hs.state.fail = (c) => (c === 'POST /crm/v3/objects/deals' ? 'lost' : undefined);
  await s.send(); await s.post.wake(); assert.equal(s.hs.deals.size, 1); assert.equal(s.store.all()[0]!.deal_id, null);
  s.hs.state.fail = () => undefined;
  // a broken connection pauses sending for a minute, so continue in a fresh start, as after a restart
  const again = await makeApp(readConfig({ DATA_DIR: s.dir, HUBSPOT_API_BASE: s.hs.url, HUBSPOT_TOKEN: 'test-token' }), true); again.store.retry(); await again.post.wake();
  assert.equal(s.hs.deals.size, 1); assert.equal(s.hs.notes.length, 1); await again.app.close();
});
test('a stranger cannot overwrite an existing contact', async () => {
  const s = await start(); s.hs.contacts.set('7', { email: good.email, firstname: 'Real', phone: '111', company: '', lifecyclestage: 'customer', message: 'old' });
  await s.send(); await s.post.wake(); const c = s.hs.contacts.get('7')!;
  assert.deepEqual([c.firstname, c.phone, c.company, c.lifecyclestage, c.message], ['Real', '111', 'Karim Stores', 'customer', 'old']); assert.equal(s.hs.deals.size, 1);
});
test('without a token everything is kept, and sent once there is one', async () => {
  const s = await start({ HUBSPOT_TOKEN: '' }); await s.send(); await s.post.wake(); assert.equal(s.hs.calls.length, 0);
  const again = await makeApp(readConfig({ DATA_DIR: s.dir, HUBSPOT_API_BASE: s.hs.url, HUBSPOT_TOKEN: 'test-token' }), true); await again.post.wake(); assert.equal(s.hs.notes.length, 1); await again.app.close();
});
test('a wrong token stops after one try', async () => {
  const s = await start({ HUBSPOT_TOKEN: 'wrong' }); await s.send(); await s.post.wake(); await s.send({ email: 'b@example.com' }); await s.post.wake(); assert.equal(s.hs.calls.length, 1); assert.equal(s.store.all().length, 2);
});
test('pressing send twice saves one enquiry', async () => {
  const s = await start(), ref = randomUUID(); await Promise.all([s.send({ ref }), s.send({ ref }), s.send({ ref })]); await s.post.wake();
  assert.equal(s.store.all().length, 1); assert.equal(s.hs.deals.size, 1);
});
test('robots get a polite answer and are held back, not deleted', async () => {
  const s = await start();
  for (const b of [{ website: 'http://spam' }, { took: 300 }, { took: undefined }]) assert.equal((await s.send(b)).statusCode, 201);
  await s.post.wake(); assert.equal(s.hs.calls.length, 0); assert.equal(s.store.all().filter((r) => r.spam).length, 3);
  s.store.release(1); await s.post.wake(); assert.equal(s.hs.deals.size, 1);
});
test('wrong details are explained field by field, and nothing is saved', async () => {
  const s = await start(), r = await s.send({ name: ' ', email: 'nadia@', industry: 'toString', message: 'hi', phone: 'call me' });
  assert.equal(r.statusCode, 422); assert.deepEqual(Object.keys(r.json().fields).sort(), ['email', 'industry', 'message', 'name', 'phone']); assert.equal(s.store.all().length, 0);
  for (const payload of ['null', '[]', '"x"', '{', '{"name":{"a":1}}', '{"__proto__":{"a":1}}']) assert.ok([400, 422].includes((await s.app.inject({ method: 'POST', url: '/api/enquiry', headers: { 'content-type': 'application/json', origin: 'https://urriplatforms.com' }, payload, remoteAddress: `198.51.100.${payload.length}` })).statusCode), payload);
});
test('other websites cannot post here', async () => {
  const s = await start();
  assert.equal((await s.send({}, { 'sec-fetch-site': 'cross-site', origin: 'https://evil.example' })).statusCode, 403);
  assert.equal((await s.app.inject({ method: 'POST', url: '/api/enquiry', headers: { origin: 'https://evil.example' }, payload: good })).statusCode, 403); assert.equal(s.store.all().length, 0);
  assert.equal((await s.send()).headers['access-control-allow-origin'], undefined);
});
test('limits: per visitor, per IPv6 home, for everyone, and by size', async () => {
  const s = await start({ PER_VISITOR: '3' }); const codes = async (ips: string[]) => { const out = []; for (const ip of ips) out.push((await s.send({}, {}, ip)).statusCode); return out; };
  assert.deepEqual(await codes(['203.0.113.9', '203.0.113.9', '203.0.113.9', '203.0.113.9', '203.0.113.10']), [201, 201, 201, 429, 201]);
  assert.deepEqual(await codes(['2001:db8:1:2::1', '2001:db8:1:2::2', '2001:db8:1:2::3', '2001:db8:1:2::4', '2001:db8:1:3::1']), [201, 201, 201, 429, 201]);
  assert.equal(network('2a01:4f8::1:2:3'), network('2a01:04f8:0:0:9:9:9:9')); assert.equal(network('::1'), '0:0:0:0'); assert.equal(network('::ffff:1.2.3.4'), '::ffff:1.2.3.4');
  assert.equal((await s.send({ message: 'x'.repeat(30_000) }, {}, '192.0.2.1')).statusCode, 413);
  const t = await start({ PER_MINUTE: '2' }); assert.deepEqual([(await t.send({}, {}, '192.0.2.2')).statusCode, (await t.send({}, {}, '192.0.2.3')).statusCode, (await t.send({}, {}, '192.0.2.4')).statusCode], [201, 201, 429]);
});
test('a visitor cannot fake their address, but the proxy is believed', async () => {
  const s = await start({ PER_VISITOR: '1' });
  assert.equal((await s.send({}, { 'x-forwarded-for': '192.0.2.50' }, '203.0.113.77')).statusCode, 201); assert.equal((await s.send({}, { 'x-forwarded-for': '192.0.2.51' }, '203.0.113.77')).statusCode, 429);
  assert.equal((await s.send({}, { 'x-forwarded-for': '192.0.2.60' }, '127.0.0.1')).statusCode, 201); assert.equal((await s.send({}, { 'x-forwarded-for': '192.0.2.61' }, '127.0.0.1')).statusCode, 201);
});
test('the form also works without JavaScript', async () => {
  const s = await start(), form = (o: Record<string, string>) => s.app.inject({ method: 'POST', url: '/api/enquiry', headers: { origin: 'https://urriplatforms.com', 'content-type': 'application/x-www-form-urlencoded' }, payload: new URLSearchParams(o).toString() });
  const r = await form({ ...good, website: '' }); assert.equal(r.statusCode, 303); assert.equal(r.headers.location, '/thanks/'); assert.equal(s.store.all()[0]!.spam, null);
  assert.equal((await form({ ...good, email: 'x' })).headers.location, '/not-sent/');
});
test('what visitors type is data, never markup or commands', async () => {
  const s = await start(); await s.send({ name: `Robert'); DROP TABLE enquiries;--`, business: '<img src=x onerror=alert(1)>', message: '<script>alert(1)</script>\nline two' }); await s.post.wake();
  assert.ok(!/<script|<img/.test(s.hs.notes[0]!.body)); assert.match(s.hs.notes[0]!.body, /<br>line two/); assert.equal(s.store.all().length, 1);
});
test('words are cleaned gently: Bangla and emoji stay whole', () => {
  const name = '\u09B0\u200D\u09CD\u09AF\u09BE\u09AC 👩‍💻'; assert.equal(check({ ...good, name }).value.name, name.normalize('NFC'));
  assert.equal(check({ ...good, name: 'A\u202Eb\r\nBcc: x' }).value.name, 'A b Bcc: x'); assert.equal(check({ ...good, message: 'one\r\n\r\ntwo\u0000 \u202Ethree' }).value.message, 'one\n\ntwo three');
  for (const email of ['a@b', 'a b@c.de', 'a@b..de', 'a@b.de,c@d.ef', '<a@b.de>', 'a\u200d@b.de']) assert.ok(check({ ...good, email }).errors.email, email);
  for (const email of ["o'hara+x@mail.example.co.uk", 'r.k@example.com.bd']) assert.equal(check({ ...good, email }).errors.email, undefined, email);
});
test('the file is private, the token must travel encrypted, and forgetting works', async () => {
  const s = await start(); await s.send(); assert.equal(statSync(join(s.dir, 'enquiries.db')).mode & 0o777, 0o600);
  assert.throws(() => readConfig({ HUBSPOT_API_BASE: 'http://api.example.com' })); await s.post.wake(); assert.equal(s.store.forget('NADIA@example.com'), 1); assert.equal(s.store.all().length, 0);
});
test('a demo request needs no message, and carries the product through to HubSpot', async () => {
  const s = await start(); assert.equal((await s.send({ topic: 'demo', product: 'POS Software', message: '' })).statusCode, 201); await s.post.wake();
  assert.deepEqual([s.store.all()[0]!.topic, s.store.all()[0]!.product], ['demo', 'POS Software']);
  assert.equal([...s.hs.deals.values()][0]!.dealname, 'Urri Platforms, POS Software: Karim Stores');
  assert.match(s.hs.notes[0]!.body, /Request a demo/); assert.match(s.hs.notes[0]!.body, /POS Software/);
  assert.equal((await s.send({ topic: 'sales', message: '' })).statusCode, 422); assert.equal((await s.send({ topic: 'free money' })).statusCode, 422);
});
test('enquiries saved by the first version are kept and still sent', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'urri-old-')), db = new DatabaseSync(join(dir, 'enquiries.db'));
  db.exec(`CREATE TABLE enquiries (id INTEGER PRIMARY KEY, ref TEXT NOT NULL UNIQUE, created_at INTEGER NOT NULL, name TEXT NOT NULL, email TEXT NOT NULL, business TEXT NOT NULL, phone TEXT NOT NULL, industry TEXT NOT NULL, message TEXT NOT NULL,
    spam TEXT, contact_id TEXT, deal_id TEXT, note_id TEXT, sent_at INTEGER, tries INTEGER NOT NULL DEFAULT 0, next_try INTEGER NOT NULL DEFAULT 0, last_error TEXT) STRICT;
    INSERT INTO enquiries (ref, created_at, name, email, business, phone, industry, message) VALUES ('old', 1, 'Old Friend', 'old@example.com', '', '', 'retail', 'From before the change.');`);
  db.close();
  const hs = await fakeHubSpot(), made = await makeApp(readConfig({ DATA_DIR: dir, HUBSPOT_API_BASE: hs.url, HUBSPOT_TOKEN: 'test-token' }), true);
  cleanup.push(() => rmSync(dir, { recursive: true }), () => hs.close(), () => made.app.close());
  await made.post.wake(); assert.equal(made.store.all()[0]!.name, 'Old Friend'); assert.ok(made.store.all()[0]!.sent_at); assert.equal([...hs.deals.values()][0]!.dealname, 'Urri Platforms, retail: Old Friend');
});
test('visit counts keep a page, an event and a total, and nothing about the visitor', async () => {
  const s = await start(), ours = { 'sec-fetch-site': 'same-origin' };
  const see = (payload: object, headers: Record<string, string> = ours) => s.app.inject({ method: 'POST', url: '/api/seen', headers, payload });
  for (const r of [await see({ e: 'view', p: '/' }), await see({ e: 'view', p: '/' }), await see({ e: 'whatsapp', p: '/products/pos-software/' })]) assert.equal(r.statusCode, 204);
  await see({ e: 'view', p: '/made-up/' }); await see({ e: 'hacked', p: '/' }); await see({ e: 'view', p: '/' }, { 'sec-fetch-site': 'cross-site' }); await see({ e: 'view', p: '/' }, { ...ours, dnt: '1' }); await see({ e: 'view', p: '/' }, { ...ours, 'sec-gpc': '1' });
  assert.deepEqual(s.store.visits('2000-01-01').map((r) => [r.page, r.event, r.n]), [['/', 'view', 2], ['/products/pos-software/', 'whatsapp', 1]]);
  assert.deepEqual(Object.keys(s.store.visits('2000-01-01')[0]!), ['day', 'page', 'event', 'n']);
});
