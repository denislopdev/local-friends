import { siteConfig } from '../config/site.config';

/** Analytics / owner hook: every important action is announced here. */
export type CasiEventName =
  | 'session_start'
  | 'interaction'
  | 'appliance_broken'
  | 'technician_called'
  | 'repair_completed'
  | 'disaster_mode'
  | 'share'
  | 'booking_opened'
  | 'booking_submitted'
  | 'booking_not_configured'
  | 'deep_link';

type Listener = (name: CasiEventName, detail: Record<string, unknown>) => void;
const listeners = new Set<Listener>();
export const onTrack = (l: Listener) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const sessionId = Math.random().toString(36).slice(2) + Date.now().toString(36);

export function track(name: CasiEventName, detail: Record<string, unknown> = {}) {
  const payload = { name, ...detail };
  try {
    window.dispatchEvent(new CustomEvent('casi:event', { detail: payload }));
    const dl = (window as unknown as { dataLayer?: unknown[] }).dataLayer;
    if (Array.isArray(dl)) dl.push({ event: `casi_${name}`, ...detail });
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l(name, detail));
  const api = siteConfig.integrations.statsApiUrl;
  if (api && name !== 'interaction') {
    try {
      const body = JSON.stringify({ type: name, sessionId, ...detail });
      fetch(api.replace(/\/$/, '') + '/event', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => undefined);
    } catch {
      /* ignore */
    }
  }
}
