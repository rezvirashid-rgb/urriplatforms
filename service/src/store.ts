import { chmodSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { Enquiry } from '../../shared/enquiry.ts';

export interface Row extends Enquiry {
  id: number; ref: string; created_at: number; spam: string | null;
  contact_id: string | null; deal_id: string | null; note_id: string | null;
  sent_at: number | null; tries: number; next_try: number; last_error: string | null;
}
export type Store = ReturnType<typeof openStore>;

/** Every enquiry is written here first. HubSpot gets a copy afterwards. */
export function openStore(dir: string) {
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const file = join(dir, 'enquiries.db'), db = new DatabaseSync(file);
  chmodSync(file, 0o600);
  db.exec(`
    PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL; PRAGMA busy_timeout = 4000; PRAGMA secure_delete = ON;
    CREATE TABLE IF NOT EXISTS enquiries (
      id INTEGER PRIMARY KEY, ref TEXT NOT NULL UNIQUE, created_at INTEGER NOT NULL,
      name TEXT NOT NULL, email TEXT NOT NULL, business TEXT NOT NULL, phone TEXT NOT NULL, industry TEXT NOT NULL, message TEXT NOT NULL,
      spam TEXT, contact_id TEXT, deal_id TEXT, note_id TEXT,
      sent_at INTEGER, tries INTEGER NOT NULL DEFAULT 0, next_try INTEGER NOT NULL DEFAULT 0, last_error TEXT
    ) STRICT;
    CREATE TABLE IF NOT EXISTS seen (day TEXT NOT NULL, page TEXT NOT NULL, event TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, page, event)) STRICT;
    CREATE INDEX IF NOT EXISTS waiting ON enquiries (next_try) WHERE sent_at IS NULL AND spam IS NULL;`);
  // Columns added since the first version. Saved enquiries keep everything they had.
  const has = new Set((db.prepare('PRAGMA table_info(enquiries)').all() as { name: string }[]).map((c) => c.name));
  for (const column of ['topic', 'product']) if (!has.has(column)) db.exec(`ALTER TABLE enquiries ADD COLUMN ${column} TEXT NOT NULL DEFAULT ''`);
  const add = db.prepare('INSERT INTO enquiries (ref, created_at, name, email, business, phone, industry, message, spam, topic, product) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (ref) DO NOTHING');
  const count = db.prepare('INSERT INTO seen (day, page, event, n) VALUES (?, ?, ?, 1) ON CONFLICT (day, page, event) DO UPDATE SET n = n + 1');
  const due = db.prepare('SELECT * FROM enquiries WHERE sent_at IS NULL AND spam IS NULL AND next_try <= ? ORDER BY id LIMIT 20');
  const steps = { contact_id: db.prepare('UPDATE enquiries SET contact_id = ? WHERE id = ?'), deal_id: db.prepare('UPDATE enquiries SET deal_id = ? WHERE id = ?'), note_id: db.prepare('UPDATE enquiries SET note_id = ? WHERE id = ?') };
  const sent = db.prepare('UPDATE enquiries SET sent_at = ?, tries = tries + 1, last_error = NULL WHERE id = ?');
  const failed = db.prepare('UPDATE enquiries SET tries = tries + 1, next_try = ?, last_error = ? WHERE id = ?');
  return {
    /** Sending the same form twice, for example after a lost connection, saves it once. */
    add(ref: string, e: Enquiry, spam: string | null) { return add.run(ref, Date.now(), e.name, e.email, e.business, e.phone, e.industry, e.message, spam, e.topic, e.product).changes === 1; },
    /** One more of something, as a total for the day. Nothing about the visitor is kept. */
    count(page: string, event: string, day = new Date().toISOString().slice(0, 10)) { count.run(day, page, event); },
    visits: (since: string) => db.prepare('SELECT day, page, event, n FROM seen WHERE day >= ? ORDER BY day, page, event').all(since) as unknown as { day: string; page: string; event: string; n: number }[],
    due: (now = Date.now()) => due.all(now) as unknown as Row[],
    step(id: number, name: keyof typeof steps, value: string) { steps[name].run(value, id); },
    sent(id: number) { sent.run(Date.now(), id); },
    failed(id: number, next: number, why: string) { failed.run(next, why.slice(0, 300), id); },
    all: () => db.prepare('SELECT * FROM enquiries ORDER BY id DESC').all() as unknown as Row[],
    /** Marks something wrongly held back as real, so it is sent. */
    release: (id: number) => db.prepare('UPDATE enquiries SET spam = NULL, next_try = 0 WHERE id = ?').run(id).changes,
    retry: () => db.prepare('UPDATE enquiries SET next_try = 0 WHERE sent_at IS NULL').run().changes,
    forget(email: string) { const n = db.prepare('DELETE FROM enquiries WHERE lower(email) = lower(?)').run(email).changes; db.exec('PRAGMA wal_checkpoint(TRUNCATE)'); return n; },
    copy(file: string) { rmSync(file, { force: true }); db.prepare('VACUUM INTO ?').run(file); chmodSync(file, 0o600); },
    ok: () => { db.prepare('SELECT 1').get(); return true; },
    close: () => db.close(),
  };
}
