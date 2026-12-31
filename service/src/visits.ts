// npm run visits            the last 30 days
// npm run visits -- 7       the last 7 days
import { existsSync } from 'node:fs';
import { readConfig } from './config.ts';
import { openStore } from './store.ts';

if (existsSync('.env')) process.loadEnvFile('.env');
const days = Math.max(1, Number(process.argv[2]) || 30), since = new Date(Date.now() - (days - 1) * 86_400_000).toISOString().slice(0, 10);
const store = openStore(readConfig().dataDir), rows = store.visits(since);
store.close();
const total = (by: (r: (typeof rows)[number]) => string) => {
  const sums = new Map<string, number>();
  for (const r of rows) sums.set(by(r), (sums.get(by(r)) ?? 0) + r.n);
  return [...sums].sort((a, b) => b[1] - a[1]);
};
if (!rows.length) console.log(`Nothing counted since ${since}.`);
else {
  console.log(`Since ${since}`);
  console.table(Object.fromEntries(total((r) => r.event)));
  console.table(total((r) => `${r.page}  ${r.event}`).slice(0, 40).map(([what, n]) => ({ what, n })));
}
