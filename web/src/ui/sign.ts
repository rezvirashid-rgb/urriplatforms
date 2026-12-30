import type { Sign } from '../city/city';

/** Ignores the slow breathing of the camera, so buttons stay put under the pointer. */
const calm = (v: number, slack: number) => Math.sign(v) * Math.max(0, Math.abs(v) - slack);
const hold = (v: number, most: number) => Math.max(-most, Math.min(most, v));

/** Moves the open sign with its building and draws the line that ties them together. */
export function setupSign(stage: HTMLElement) {
  const line = stage.querySelector<SVGPathElement>('#leader path')!, dot = stage.querySelector<SVGCircleElement>('#leader circle')!, leader = document.getElementById('leader')!;
  let sign: HTMLElement | null = null, box = { x: 0, y: 0, w: 0, tall: false }, ease = { x: 0, y: 0 }, last = '', then = 0;
  function measure() {
    if (!sign) return;
    const t = sign.querySelector<HTMLElement>('.ptitle')!;
    box = { x: sign.offsetLeft, y: sign.offsetTop + t.offsetTop + t.offsetHeight / 2, w: sign.offsetWidth, tall: stage.clientWidth / stage.clientHeight < 0.95 };
  }
  new ResizeObserver(measure).observe(stage);
  return {
    /** Called when another building opens. */
    open(id: string) {
      sign?.style.removeProperty('transform'); last = ''; stage.classList.remove('tied');
      sign = document.getElementById(`panel-${id}`); if (!sign) return;
      leader.style.color = getComputedStyle(sign).getPropertyValue(stage.dataset.time === 'day' ? '--deep' : '--acc'); if (id === 'travel' && stage.dataset.time === 'day') leader.style.color = '#1c1230';
      stage.classList.toggle('folded', sign.classList.contains('folded')); measure();
    },
    measure,
    drop() { sign?.style.removeProperty('transform'); stage.classList.remove('tied'); },
    move(s: Sign) {
      if (!sign) return;
      const t = performance.now(), k0 = 1 - Math.exp(-Math.min(1, (t - then) / 1000) * 9); then = t;
      // The sign hangs beside the building: it swings when the camera walks around it, and drifts when the building moves on screen.
      const tx = hold(calm(s.x - s.rx, 40) * 0.35, box.tall ? 10 : 34) - (1 - Math.cos(s.turn)) * 26, ty = hold(calm(s.y - s.ry, 24) * 0.35, 22);
      ease.x += (tx - ease.x) * k0; ease.y += (ty - ease.y) * k0; if (Math.abs(tx - ease.x) < 0.3) ease.x = tx; if (Math.abs(ty - ease.y) < 0.3) ease.y = ty;
      const ry = box.tall ? hold(-s.turn * 9, 5) : -5 + hold(-s.turn * 24, 17), rx = hold(s.tilt * 14, 7), k = 1 + hold((1 - s.zoom) * 0.05, 0.02);
      const now = `perspective(1300px) translate3d(${ease.x.toFixed(1)}px, ${ease.y.toFixed(1)}px, 0) rotateX(${rx.toFixed(1)}deg) rotateY(${ry.toFixed(1)}deg) scale(${k.toFixed(3)})`; if (now !== last) sign.style.transform = last = now;
      const x0 = box.x + ease.x + (box.tall ? 40 : -8), y0 = box.y + ease.y - (box.tall ? 34 : 0), away = box.tall ? y0 - s.y > 24 : x0 - s.x > 40;
      stage.classList.toggle('tied', s.seen && away);
      if (!s.seen || !away) return;
      const mid = box.tall ? `L ${x0.toFixed(1)} ${(s.y + (y0 - s.y) * 0.5).toFixed(1)}` : `L ${(x0 - Math.min(90, (x0 - s.x) * 0.4)).toFixed(1)} ${y0.toFixed(1)}`;
      line.setAttribute('d', `M ${x0.toFixed(1)} ${y0.toFixed(1)} ${mid} L ${s.x.toFixed(1)} ${s.y.toFixed(1)}`); dot.setAttribute('cx', s.x.toFixed(1)); dot.setAttribute('cy', s.y.toFixed(1));
    },
  };
}
