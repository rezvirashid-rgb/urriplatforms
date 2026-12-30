import { cue } from '../city/cue';

/** Shared behaviour of every demo panel: one step at a time, a progress line, and timers that stop when the visitor leaves. */
export function stepper(id: string, calm: () => boolean, enter: (step: number) => void) {
  const panel = document.getElementById(`panel-${id}`)!;
  const steps = [...panel.querySelectorAll<HTMLElement>('.step')];
  const marks = [...panel.querySelector('.steps')!.children] as HTMLElement[];
  let step = 0, timers: number[] = [];
  const stop = () => { timers.forEach(clearTimeout); timers = []; };

  const me = {
    panel,
    get step() { return step; },
    find: <T extends HTMLElement>(sel: string) => panel.querySelector<T>(sel)!,
    after(ms: number, fn: () => void) { timers.push(window.setTimeout(fn, calm() ? 0 : ms)); },
    /** Ticks off a list one line at a time. */
    tick(sel: string, gap: number, each: (i: number) => void, done: () => void) {
      const items = [...panel.querySelectorAll<HTMLElement>(`${sel} li`)];
      items.forEach((li) => li.classList.remove('done'));
      items.forEach((li, i) => me.after(gap * (i + 1), () => { li.classList.add('done'); cue('step', null, { rate: 1 + i * 0.06 }); each(i); if (i === items.length - 1) done(); }));
    },
    set(n: number, focus = true) {
      stop(); step = Math.min(Math.max(n, 0), steps.length - 1);
      steps.forEach((s, i) => { s.hidden = i !== step; });
      marks.forEach((m, i) => { m.classList.toggle('past', i < step); if (i === step) m.setAttribute('aria-current', 'step'); else m.removeAttribute('aria-current'); });
      enter(step); panel.scrollTop = 0;
      if (focus) (steps[step].querySelector<HTMLElement>('input:checked, button:not([disabled]), a') ?? panel.querySelector<HTMLElement>('.ptitle'))?.focus({ preventScroll: true });
    },
  };
  panel.querySelectorAll('[data-next]').forEach((b) => b.addEventListener('click', () => me.set(step + 1)));
  panel.querySelectorAll('[data-again]').forEach((b) => b.addEventListener('click', () => me.set(0)));
  return me;
}
export const bdt = (n: number) => `BDT ${new Intl.NumberFormat('en-IN').format(Math.round(n))}`;
/** Table rows built from text, never from markup. */
export const rows = (lines: [string, string][]) => lines.map(([name, value]) => {
  const tr = document.createElement('tr'), th = document.createElement('th'), td = document.createElement('td');
  th.scope = 'row'; th.textContent = name; td.textContent = value; tr.append(th, td); return tr;
});
/** What every demo offers to the page around it. */
export interface Demo { begin(): void; rejoin(): void }
