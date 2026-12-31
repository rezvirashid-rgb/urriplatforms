import { seen } from './seen';
import type { setupContact } from './contact';

/** What every page shares: the menu, the buttons that lead to the form, the phone bar and the counts. */
export function setupChrome(contact: ReturnType<typeof setupContact>, calm: () => boolean, words: (place: string) => string = () => '') {
  const top = document.getElementById('top')!, menu = document.getElementById('menu')!, solutions = top.querySelector<HTMLDetailsElement>('.solutions')!;
  const bar = document.getElementById('actbar')!, form = document.getElementById('contact')!;
  top.classList.add('ready');

  function show(open: boolean) { top.classList.toggle('open', open); menu.setAttribute('aria-expanded', String(open)); if (!open) solutions.open = false; else solutions.open = true; }
  menu.addEventListener('click', (e) => { e.preventDefault(); show(!top.classList.contains('open')); });
  menu.addEventListener('keydown', (e) => { if (e.key === ' ') { e.preventDefault(); menu.click(); } });
  document.addEventListener('click', (e) => {
    const at = e.target as Element;
    if (!at.closest('#top')) show(false);
    const link = at.closest<HTMLAnchorElement>('a');
    if (!link) return;
    const event = link.dataset.topic === 'demo' ? 'request-demo' : link.dataset.topic === 'sales' ? 'contact-sales' : link.dataset.event === 'whatsapp' || link.dataset.event === 'explore' ? link.dataset.event : link.protocol === 'tel:' ? 'call' : null;
    if (event) seen(event);
    // Links to the form bring the visitor there with the right things already chosen. The address stays as it is.
    const part = link.getAttribute('href');
    if (part !== '#contact' && part !== '#industries' && part !== '#solutions') return;
    if (e.defaultPrevented && link !== menu) return;
    const target = document.getElementById(part.slice(1));
    if (!target || link === menu) return;
    e.preventDefault(); show(false);
    if (part === '#contact') contact.ask({ place: link.dataset.enquire, product: link.dataset.about, topic: link.dataset.topic, words: link.dataset.enquire ? words(link.dataset.enquire) : '' });
    else target.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth' });
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || (!solutions.open && !top.classList.contains('open'))) return;
    e.stopImmediatePropagation(); const inside = top.contains(document.activeElement);
    const wasPhone = top.classList.contains('open'); show(false);
    if (inside) (wasPhone ? menu : solutions.querySelector('summary')!).focus();
  }, true);

  // The bar at the foot of a phone screen appears once the first screen is behind, and leaves when the form is in view.
  let formSeen = false;
  const place = () => bar.classList.toggle('on', scrollY > innerHeight * 0.7 && !formSeen);
  new IntersectionObserver(([x]) => { formSeen = x.isIntersecting; place(); }).observe(form);
  addEventListener('scroll', place, { passive: true }); place();

  seen('view');
}
