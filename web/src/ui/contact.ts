import { cue } from '../city/cue';
import { check, INDUSTRIES, type Field } from '../../../shared/enquiry';
import { industryOf } from '../data/industries';
import { SITE, wa } from '../data/site';
import { seen } from './seen';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const FIELDS: Field[] = ['name', 'email', 'topic', 'business', 'phone', 'industry', 'message'];

export function setupContact(calm: () => boolean, preview: boolean) {
  const form = $<HTMLFormElement>('enquiry'), button = $<HTMLButtonElement>('send'), oops = $('oops'), industry = $<HTMLSelectElement>('f-industry');
  const input = (f: Field) => $<HTMLInputElement>(`f-${f}`);
  form.noValidate = true; // our own words instead of the browser's bubbles
  const topic = $<HTMLSelectElement>('f-topic'), product = $<HTMLInputElement>('f-product'), own = product.value;
  let chosen = false, tried = false, last = '', ref: string | undefined;
  /** The product the message is about, shown above the fields and used in the WhatsApp links. */
  function about(name: string) {
    product.value = name; $('about-name').textContent = name; $('about').hidden = !name;
    document.querySelectorAll<HTMLAnchorElement>('a[data-event=whatsapp]').forEach((a) => { a.href = wa(name || undefined); });
  }
  const needs = () => { $('l-message').querySelector('small')!.hidden = topic.value !== 'demo'; $<HTMLTextAreaElement>('f-message').required = topic.value !== 'demo'; };
  topic.addEventListener('change', needs); needs();
  $('about-clear').addEventListener('click', () => { about(''); topic.focus(); });

  const values = () => Object.fromEntries(new FormData(form)) as Record<string, string>;
  function show(errors: Partial<Record<Field, string>>) {
    for (const f of FIELDS) { const e = $(`e-${f}`), why = errors[f]; e.textContent = why ?? ''; e.hidden = !why; input(f).ariaInvalid = why ? 'true' : null; }
    return FIELDS.find((f) => errors[f]);
  }
  form.addEventListener('input', () => { if (tried) show(check(values()).errors); });
  industry.addEventListener('change', () => { chosen = true; });

  /** Says what went wrong and offers email with the words already filled in, so nothing has to be typed twice. */
  function fail(text: string) {
    const v = check(values()).value, a = document.createElement('a');
    a.href = `mailto:${SITE.email}?subject=${encodeURIComponent(v.product ? `${v.product} enquiry` : `${INDUSTRIES[v.industry]} enquiry`)}&body=${encodeURIComponent(`${v.message.slice(0, 1500)}\n\n${v.name}\n${v.business}\n${v.phone}`.trim())}`; a.textContent = 'send it by email';
    oops.replaceChildren(`${text} Your words are still here. You can try again or `, a, '.'); oops.hidden = false;
  }
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); if (button.disabled) return;
    tried = true; oops.hidden = true;
    const typed = values(), { value, errors } = check(typed), first = show(errors);
    if (first) { input(first).focus(); return; }
    if (preview) { fail('This is a preview, so nothing was sent.'); return; }
    // The same words keep the same number, so trying again after a lost connection never makes a second enquiry.
    const words = JSON.stringify(value); if (words !== last) { last = words; ref = crypto.randomUUID?.(); }
    button.disabled = true; button.textContent = 'Sending…';
    try {
      const r = await fetch(form.action, { method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(20_000), body: JSON.stringify({ ...value, website: typed.website, ref, took: Math.round(performance.now()) }) });
      if (r.status === 201) { seen('form-sent'); done(value.name, value.email); }
      else if (r.status === 422) { const wrong = show(((await r.json()) as { fields: Partial<Record<Field, string>> }).fields); if (wrong) input(wrong).focus(); }
      else fail(r.status === 429 ? 'Too many messages have come from your connection in the last few minutes.' : 'That did not go through.');
    } catch { fail('We could not reach our server.'); }
    button.disabled = false; button.textContent = 'Send';
  });
  function done(name: string, email: string) {
    $('sent-title').textContent = `Thank you, ${name}`; $('sent-to').textContent = email;
    cue('reply'); form.hidden = true; $('sent').hidden = false; $('sent-title').focus({ preventScroll: true });
    form.reset(); about(own); needs(); tried = chosen = false; last = ''; show({});
  }
  $('more').addEventListener('click', () => { $('sent').hidden = true; form.hidden = false; input('name').focus(); });

  return {
    /** Follows the building the visitor is in, until they choose for themselves. */
    place(view: string) { if (!chosen) industry.value = view === 'yours' ? 'other' : industryOf(view)?.id ?? (view in INDUSTRIES ? view : ''); },
    /** Brings the visitor from anywhere on the page to the form. */
    ask(of: { place?: string; product?: string; topic?: string; words?: string }) {
      if (of.place) { chosen = false; this.place(of.place); chosen = true; }
      if (of.product !== undefined) about(of.product);
      if (of.topic) { topic.value = of.topic; needs(); }
      $('sent').hidden = true; form.hidden = false;
      const m = input('message'); if (of.words && !m.value.trim()) m.value = `${of.words}\n`;
      $('contact').scrollIntoView({ behavior: calm() ? 'auto' : 'smooth' });
      (FIELDS.map(input).find((i) => !i.value && i.required) ?? m).focus({ preventScroll: true });
    },
  };
}
