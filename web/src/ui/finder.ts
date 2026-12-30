/** Narrows the product list to what the visitor types. Every word has to match somewhere in the product's own text. */
export function setupFinder() {
  const box = document.getElementById('find')!, input = document.getElementById('search') as HTMLInputElement, found = document.getElementById('found')!;
  const items = [...document.querySelectorAll<HTMLElement>('#index li')], groups = [...document.querySelectorAll<HTMLElement>('#index section')];
  box.hidden = false;
  input.addEventListener('input', () => {
    const words = input.value.toLowerCase().split(/\s+/).filter(Boolean); let n = 0;
    items.forEach((li) => { const ok = words.every((w) => li.dataset.words!.includes(w)); li.hidden = !ok; if (ok) n++; });
    groups.forEach((g) => { g.hidden = !g.querySelector('li:not([hidden])'); });
    found.textContent = !words.length ? '' : n ? `${n} ${n === 1 ? 'product fits' : 'products fit'}` : 'Nothing fits yet. Tell us below and we will answer.';
  });
}
