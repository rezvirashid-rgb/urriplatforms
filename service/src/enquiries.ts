// For the person who looks after the server:
//   npm run enquiries                     what came in, and whether HubSpot has it
//   npm run enquiries -- release 12       number 12 is not spam, send it
//   npm run enquiries -- retry            try everything that is waiting again now
//   npm run enquiries -- forget a@b.com   delete everything from this address (delete it in HubSpot too)
//   npm run enquiries -- copy /data/x.db  write a complete copy for the backup, also while the service runs
import { existsSync } from 'node:fs';
import { readConfig } from './config.ts';
import { openStore } from './store.ts';

if (existsSync('.env')) process.loadEnvFile('.env');
const store = openStore(readConfig().dataDir), [what, arg = ''] = process.argv.slice(2);
if (what === 'release') console.log(store.release(Number(arg)) ? 'It will be sent within a minute.' : 'No enquiry has that number.');
else if (what === 'retry') console.log(`${store.retry()} waiting.`);
else if (what === 'copy' && arg) { store.copy(arg); console.log(store.all().length); }
else if (what === 'forget' && arg) console.log(`${store.forget(arg)} deleted here. Delete the contact in HubSpot as well.`);
else if (what) { console.error('Unknown command. Use release, retry, forget or copy, or nothing for the list.'); process.exitCode = 1; }
else console.table(store.all().map((r) => ({ number: r.id, when: new Date(r.created_at).toISOString().slice(0, 16), name: r.name, email: r.email, asks: r.topic, product: r.product, industry: r.industry, state: r.spam ? `held: ${r.spam}` : r.sent_at ? 'in HubSpot' : r.last_error ? `waiting: ${r.last_error}` : 'waiting' })));
store.close();
