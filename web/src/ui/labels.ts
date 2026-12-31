/** One building name on the city. `x`, `y` is the point over the building, in pixels of the stage. */
export interface Tag { el: HTMLElement; x: number; y: number; w: number; h: number; lift: number }
const GAP = 5;

/**
 * Gives every name its own space: one that would cover another is lifted above it (or, at the top edge, set below), and its
 * stem grows to keep pointing at the building. Call with the same list every frame; `ease` lets names glide, 1 puts them at once.
 */
export function spread(tags: Tag[], W: number, H: number, ease = 1) {
  const placed: { x: number; y: number; w: number; h: number }[] = [];
  // nearest buildings (lowest on screen) keep their place
  for (const t of [...tags].sort((a, b) => b.y - a.y)) {
    const x = Math.min(Math.max(t.x, t.w / 2 + 6), W - t.w / 2 - 6);
    const home = Math.min(Math.max(t.y, t.h + 4), H - 4);
    const clash = (y: number) => placed.find((p) => Math.abs(x - p.x) < (t.w + p.w) / 2 + GAP && y > p.y - p.h - GAP && y - t.h < p.y + GAP);
    let y = home;
    for (let c; (c = clash(y)) && y >= t.h + 4;) y = c.y - c.h - GAP;
    if (y < t.h + 4) { y = home; for (let c; (c = clash(y)) && y < H;) y = c.y + t.h + GAP + 1; }
    t.lift += (y - home - t.lift) * ease;
    if (Math.abs(y - home - t.lift) < 0.5) t.lift = y - home;
    placed.push({ x, y, w: t.w, h: t.h });
    const at = home + t.lift;
    t.el.style.transform = `translate(${x.toFixed(1)}px, ${at.toFixed(1)}px) translate(-50%, -100%)`;
    t.el.style.setProperty('--stem', `${Math.max(10, t.y - at + 16).toFixed(1)}px`);
  }
}
