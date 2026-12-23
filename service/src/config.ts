import { readFileSync } from 'node:fs';

export interface Config {
  host: string; port: number; dataDir: string; origin: string; secure: boolean;
  /** How many forms one address may send in ten minutes, and everyone together in one minute. */
  perVisitor: number; perMinute: number;
  hubspot: { token: string; base: string; owner: string; pipeline: string; stage: string };
}

export function readConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const token = env.HUBSPOT_TOKEN_FILE ? readFileSync(env.HUBSPOT_TOKEN_FILE, 'utf8').trim() : (env.HUBSPOT_TOKEN ?? '').trim();
  const origin = new URL(env.SITE_ORIGIN || 'https://urriplatforms.com').origin;
  const base = new URL(env.HUBSPOT_API_BASE || 'https://api.hubapi.com');
  // The token may only travel encrypted. Plain http is for the stand-in used by the tests.
  if (base.protocol !== 'https:' && base.hostname !== '127.0.0.1') throw new Error('HUBSPOT_API_BASE must use https');
  return {
    host: env.HOST || '127.0.0.1', port: Number(env.PORT ?? 8787), dataDir: env.DATA_DIR || './data', origin, secure: origin.startsWith('https:'),
    perVisitor: Number(env.PER_VISITOR || 8), perMinute: Number(env.PER_MINUTE || 60),
    hubspot: { token, base: base.origin, owner: (env.HUBSPOT_OWNER_ID ?? '').trim(), pipeline: env.HUBSPOT_PIPELINE || 'default', stage: env.HUBSPOT_STAGE || 'appointmentscheduled' },
  };
}
