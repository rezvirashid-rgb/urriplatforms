import gsap from 'gsap';

/** Timed actions that belong to one building and can all be stopped at once. */
export function acts(calm: boolean) {
  const live = new Set<gsap.core.Tween>();
  return {
    /** Calls `fn` with 0 to 1 over `seconds`. Jumps to the end for visitors who asked for less motion. */
    run(seconds: number, fn: (u: number) => void, o: { delay?: number; ease?: string; done?: () => void } = {}) {
      if (calm) { fn(1); o.done?.(); return; }
      const s = { u: 0 };
      const t = gsap.to(s, {
        u: 1, duration: seconds, delay: o.delay ?? 0, ease: o.ease ?? 'sine.inOut',
        onUpdate: () => fn(s.u), onComplete: () => { live.delete(t); fn(1); o.done?.(); },
      });
      live.add(t);
    },
    stop() { live.forEach((t) => t.kill()); live.clear(); },
  };
}
/** Overshoots a little before it settles. */
export const spring = 'back.out(1.6)';
