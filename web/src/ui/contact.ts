import { cue } from '../city/cue';
import { check, INDUSTRIES, type Field } from '../../../shared/enquiry';
import { EMAIL } from '../data/places';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const FIELDS: Field[] = ['name', 'email', 'business', 'phone', 'industry', 'message'];

export function setupContact(calm: () => boolean, preview: boolean) {
  const form = $<HTMLFormElement>('enquiry'), button = $<HTMLButtonElement>('send'), oops = $('oops'), industry = $<HTMLSelectElement>('f-industry');
  const input = (f: Field) => $<HTMLInputElement>(`f-${f}`);
  form.noValidate = true; // our own words instead of the browser's bubbles
  let chosen = false, tried = false, last = '', ref: string | undefined;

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
    a.href = `mailto:${EMAIL}?subject=${encodeURIComponent(`${INDUSTRIES[v.industry]} enquiry`)}&body=${encodeURIComponent(`${v.message.slice(0, 1500)}\n\n${v.name}\n${v.business}\n${v.phone}`.trim())}`; a.textContent = 'send it by email';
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
      if (r.status === 201) done(value.name, value.email);
      else if (r.status === 422) { const wrong = show(((await r.json()) as { fields: Partial<Record<Field, string>> }).fields); if (wrong) input(wrong).focus(); }
      else fail(r.status === 429 ? 'Too many messages have come from your connection in the last few minutes.' : 'That did not go through.');
    } catch { fail('We could not reach our server.'); }
    button.disabled = false; button.textContent = 'Send';
  });
  function done(name: string, email: string) {
    $('sent-title').textContent = `Thank you, ${name}`; $('sent-to').textContent = email;
    cue('reply'); form.hidden = true; $('sent').hidden = false; $('sent-title').focus({ preventScroll: true });
    form.reset(); tried = chosen = false; last = ''; show({});
  }
  $('more').addEventListener('click', () => { $('sent').hidden = true; form.hidden = false; input('name').focus(); });

  return {
    /** Follows the building the visitor is in, until they choose for themselves. */
    place(id: string) { if (!chosen) industry.value = id === 'yours' ? 'other' : id in INDUSTRIES ? id : ''; },
    /** Brings the visitor from a building to the form. */
    ask(about?: string, trade?: string) {
      if (about) { chosen = false; this.place(about); chosen = true; }
      $('sent').hidden = true; form.hidden = false;
      const m = input('message'); if (trade && !m.value.trim()) m.value = `${trade}\n`;
      $('contact').scrollIntoView({ behavior: calm() ? 'auto' : 'smooth' });
      (FIELDS.map(input).find((i) => !i.value && i.required) ?? m).focus({ preventScroll: true });
    },
  };
}
