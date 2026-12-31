import type { Event } from '../../../shared/pages';

/** Tells our own server that something happened. No cookie, no identifier, and nothing if the browser asks not to be tracked. */
export function seen(event: Event, page = location.pathname) {
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  if (document.body.hasAttribute('data-preview') || nav.doNotTrack === '1' || nav.globalPrivacyControl) return;
  try { navigator.sendBeacon('/api/seen', new Blob([JSON.stringify({ e: event, p: page })], { type: 'application/json' })); } catch { /* counting is never worth an error */ }
}
