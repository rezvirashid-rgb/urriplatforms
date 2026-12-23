import { existsSync } from 'node:fs';
import { readConfig } from './config.ts';
import { makeApp } from './app.ts';

if (existsSync('.env')) process.loadEnvFile('.env');
const cfg = readConfig(), { app, post } = await makeApp(cfg);
await app.listen({ host: cfg.host, port: cfg.port });
app.log.info(post.on ? 'HubSpot is on' : 'No HubSpot token: enquiries are saved and wait here');
void post.wake();
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => { void app.close().then(() => process.exit(0)); });
