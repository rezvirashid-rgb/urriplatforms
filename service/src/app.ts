import { randomUUID } from 'node:crypto';
import Fastify, { LogController, type FastifyReply, type FastifyRequest } from 'fastify';
import formbody from '@fastify/formbody';
import rateLimit from '@fastify/rate-limit';
import { check } from '../../shared/enquiry.ts';
import { EVENTS, PAGES } from '../../shared/pages.ts';
import type { Config } from './config.ts';
import { openStore } from './store.ts';
import { courier } from './hubspot.ts';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/** The first half of an IPv6 address, written out in full; any other address as it is. */
export function network(ip: string) {
  if (!ip.includes(':') || ip.includes('.')) return ip;
  const [head = '', tail] = ip.split('%')[0]!.split('::'), a = head.split(':').filter(Boolean), b = (tail ?? '').split(':').filter(Boolean);
  return [...a, ...Array<string>(tail === undefined ? 0 : 8 - a.length - b.length).fill('0'), ...b].slice(0, 4).map((x) => parseInt(x, 16).toString(16)).join(':');
}

export async function makeApp(cfg: Config, quiet = false) {
  const store = openStore(cfg.dataDir);
  const app = Fastify({
    logger: quiet ? false : { level: 'info' }, logController: new LogController({ disableRequestLogging: true }), // visitors' addresses and words stay out of the log
    trustProxy: ['loopback', 'uniquelocal'], bodyLimit: 24 * 1024, requestTimeout: 15_000,
  });
  const post = courier(cfg.hubspot, store, (event, text) => app.log.info(event, text));

  await app.register(formbody);
  await app.register(rateLimit, { global: false });
  // One home or office with IPv6 has billions of addresses, so count its whole network as one.
  const visitor = (req: FastifyRequest) => network(req.ip);
  const everyone = { from: 0, n: 0 };

  /** Without JavaScript the browser sends a plain form and expects a page back. */
  const plain = (req: FastifyRequest) => !!req.headers['content-type']?.startsWith('application/x-www-form-urlencoded');
  const answer = (req: FastifyRequest, reply: FastifyReply, code: number, body: object) =>
    plain(req) ? reply.redirect(code < 300 ? '/thanks/' : '/not-sent/', 303) : reply.code(code).send(body);

  app.addHook('onSend', async (_req, reply) => { reply.headers({ 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; frame-ancestors 'none'", 'referrer-policy': 'no-referrer' }); });
  app.setNotFoundHandler((_req, reply) => reply.code(404).send({ error: 'not found' }));
  app.setErrorHandler((e: { statusCode?: number; code?: string }, req, reply) => {
    const code = e.statusCode && e.statusCode >= 400 && e.statusCode < 500 ? e.statusCode : 500;
    if (code === 500) app.log.error({ code: e.code }, 'request failed');
    return answer(req, reply, code, { error: code === 429 ? 'too many' : code === 500 ? 'server' : 'refused' });
  });

  app.get('/api/health', async () => ({ ok: store.ok() }));

  /** Visit counts: a page and a thing that happened, added to the day's total. Nothing about the visitor is read or kept. */
  app.post('/api/seen', { config: { rateLimit: { max: 120, timeWindow: '10 minutes', keyGenerator: visitor } } }, async (req, reply) => {
    const { e, p } = (req.body && typeof req.body === 'object' ? req.body : {}) as { e?: unknown; p?: unknown };
    const ours = req.headers['sec-fetch-site'] ? req.headers['sec-fetch-site'] === 'same-origin' : req.headers.origin === cfg.origin;
    const asked = req.headers.dnt === '1' || req.headers['sec-gpc'] === '1';
    if (ours && !asked && (EVENTS as readonly unknown[]).includes(e) && (PAGES as readonly unknown[]).includes(p)) store.count(p as string, e as string);
    return reply.code(204).send();
  });

  app.post('/api/enquiry', { config: { rateLimit: { max: cfg.perVisitor, timeWindow: '10 minutes', keyGenerator: visitor } } }, async (req, reply) => {
    // Only our own pages may post here.
    const site = req.headers['sec-fetch-site'], origin = req.headers.origin;
    if (site ? site !== 'same-origin' : origin !== undefined && origin !== cfg.origin) return answer(req, reply, 403, { error: 'refused' });
    const now = Date.now(); if (now - everyone.from > 60_000) { everyone.from = now; everyone.n = 0; }
    if (++everyone.n > cfg.perMinute) return answer(req, reply, 429, { error: 'too many' });

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const { value, errors } = check(body);
    if (Object.keys(errors).length) return answer(req, reply, 422, { error: 'check', fields: errors });

    // Suspected robots get the same answer as people. Their message is kept aside, not thrown away, in case we are wrong.
    const took = Number(body.took);
    const spam = body.website ? 'filled the hidden field' : !plain(req) && !(took >= 2000) ? 'sent too fast' : !site && !origin ? 'not from a browser' : null;
    const ref = typeof body.ref === 'string' && UUID.test(body.ref) ? body.ref : randomUUID();
    store.add(ref, value, spam);
    if (!spam) void post.wake();
    return answer(req, reply, 201, { ok: true });
  });

  app.addHook('onClose', async () => { await post.stop(); store.close(); });
  return { app, store, post };
}
