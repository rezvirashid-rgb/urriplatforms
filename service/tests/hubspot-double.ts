import http from 'node:http';
/** Stands in for HubSpot. It is strict about what the real one is strict about, and can be told to fail. */
export async function fakeHubSpot() {
  const contacts = new Map<string, Record<string, string>>(), deals = new Map<string, Record<string, string>>(), notes: { body: string; to: string[] }[] = [], owned = new Map<string, string[]>();
  const known = { contacts: ['email', 'firstname', 'lastname', 'phone', 'company', 'industry', 'message', 'lifecyclestage', 'hs_lead_status', 'hubspot_owner_id'], deals: ['dealname', 'pipeline', 'dealstage', 'dealtype', 'description', 'hubspot_owner_id'], notes: ['hs_timestamp', 'hs_note_body', 'hubspot_owner_id'] };
  let next = 100; const calls: string[] = [];
  /** Return a status to refuse, 'lost' to do the work but drop the answer. */
  const state = { fail: (_call: string): number | 'lost' | undefined => undefined };
  const server = http.createServer(async (q, r) => {
    let raw = ''; for await (const c of q) raw += c;
    const body = raw ? JSON.parse(raw) : null, url = new URL(q.url!, 'http://x'), call = `${q.method} ${url.pathname}`; calls.push(call);
    const say = (code: number, o: object) => { if (lost) { q.socket.destroy(); return; } r.writeHead(code, { 'content-type': 'application/json' }).end(JSON.stringify(o)); };
    const f = state.fail(call), lost = f === 'lost';
    if (typeof f === 'number') return void r.writeHead(f, { 'content-type': 'application/json' }).end(JSON.stringify({ status: 'error', category: 'TEST', message: 'refused' }));
    if (q.headers.authorization !== 'Bearer test-token') return say(401, { category: 'INVALID_AUTHENTICATION', message: 'no' });
    const [, , , , type, id, more] = url.pathname.split('/') as [string, string, string, string, 'contacts' | 'deals' | 'notes', string?, string?];
    const bad = Object.keys(body?.properties && !Array.isArray(body.properties) ? body.properties : {}).find((k) => !known[type]?.includes(k));
    if (bad) return say(400, { category: 'VALIDATION_ERROR', message: `Property "${bad}" does not exist` });
    if (type === 'contacts' && more === 'associations') return say(200, { results: (owned.get(id!) ?? []).map((d) => ({ id: d, type: 'contact_to_deal' })) });
    if (type === 'contacts' && q.method === 'GET') { const e = decodeURIComponent(id!); const hit = [...contacts].find(([, p]) => p.email === e); return hit ? say(200, { id: hit[0], properties: hit[1] }) : say(404, { message: 'not found' }); }
    if (type === 'contacts' && q.method === 'PATCH') { Object.assign(contacts.get(id!)!, body.properties); return say(200, { id, properties: contacts.get(id!) }); }
    if (type === 'deals' && id === 'batch') return say(200, { results: body.inputs.map((i: { id: string }) => ({ id: i.id, properties: deals.get(i.id) })) });
    const made = String(next++), to: [string, number][] = (body.associations ?? []).map((a: { to: { id: string }; types: { associationTypeId: number }[] }) => [a.to.id, a.types[0]!.associationTypeId]);
    if (type === 'contacts') { const same = [...contacts].find(([, p]) => p.email === body.properties.email); if (same) return say(409, { message: `Contact already exists. Existing ID: ${same[0]}` }); contacts.set(made, body.properties); }
    if (type === 'deals') { if (to[0]?.[1] !== 3 || !contacts.has(to[0][0])) return say(400, { message: 'bad association' }); deals.set(made, body.properties); owned.set(to[0][0], [...(owned.get(to[0][0]) ?? []), made]); }
    if (type === 'notes') { if (to.map(([, t]) => t).join() !== '202,214' || !deals.has(to[1]![0])) return say(400, { message: 'bad association' }); notes.push({ body: body.properties.hs_note_body, to: to.map(([i]) => i) }); }
    say(201, { id: made, properties: body.properties });
  });
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
  return { url: `http://127.0.0.1:${(server.address() as { port: number }).port}`, contacts, deals, notes, calls, state, close: () => new Promise((ok) => { server.closeAllConnections(); server.close(ok); }) };
}
