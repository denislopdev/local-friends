import { siteConfig } from '../config/site.config';
import { onTrack, sessionId } from './events';

/** Local (this device) counters persisted in localStorage + optional global API. */

const KEY = 'casi.stats.v1';

export interface LocalStats {
  visits: number;
  interactiveSessions: number;
  appliancesBroken: number;
  techniciansCalled: number;
  repairsCompleted: number;
  shares: number;
  bookingRequests: number;
  totalSessionMs: number;
  endedSessions: number;
}

const blank: LocalStats = {
  visits: 0,
  interactiveSessions: 0,
  appliancesBroken: 0,
  techniciansCalled: 0,
  repairsCompleted: 0,
  shares: 0,
  bookingRequests: 0,
  totalSessionMs: 0,
  endedSessions: 0,
};

let stats: LocalStats = { ...blank };
const subs = new Set<() => void>();
const sessionStart = Date.now();
let interacted = false;
let started = false;

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) stats = { ...blank, ...JSON.parse(raw) };
  } catch {
    stats = { ...blank };
  }
}
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(stats));
  } catch {
    /* storage may be blocked */
  }
  subs.forEach((s) => s());
}

export function getLocalStats(): LocalStats & { avgSessionSeconds: number } {
  const cur = Date.now() - sessionStart;
  const avg = (stats.totalSessionMs + cur) / (stats.endedSessions + 1) / 1000;
  return { ...stats, avgSessionSeconds: Math.round(avg) };
}
export function subscribeStats(fn: () => void) {
  subs.add(fn);
  return () => subs.delete(fn);
}
export function resetLocalStats() {
  stats = { ...blank, visits: 1 };
  save();
}

export function startStats() {
  if (started) return;
  started = true;
  load();
  stats.visits += 1;
  save();
  onTrack((name) => {
    switch (name) {
      case 'interaction':
        if (!interacted) {
          interacted = true;
          stats.interactiveSessions += 1;
          save();
        }
        return;
      case 'appliance_broken':
        stats.appliancesBroken += 1;
        break;
      case 'technician_called':
        stats.techniciansCalled += 1;
        break;
      case 'repair_completed':
        stats.repairsCompleted += 1;
        break;
      case 'share':
        stats.shares += 1;
        break;
      case 'booking_submitted':
        stats.bookingRequests += 1;
        break;
      default:
        return;
    }
    save();
  });
  const endSession = () => {
    try {
      const raw = localStorage.getItem(KEY);
      const base: LocalStats = raw ? { ...blank, ...JSON.parse(raw) } : stats;
      base.totalSessionMs += Date.now() - sessionStart;
      base.endedSessions += 1;
      localStorage.setItem(KEY, JSON.stringify(base));
    } catch {
      /* ignore */
    }
  };
  let ended = false;
  const once = () => {
    if (ended) return;
    ended = true;
    endSession();
  };
  window.addEventListener('pagehide', once);
  heartbeat();
}

/* ------------------------------------------------------------- global API */

export interface GlobalStats {
  onlineVisitors: number | null;
  totalVisitors: number | null;
  interactiveSessions: number | null;
  appliancesBroken: number | null;
  techniciansCalled: number | null;
  repairsCompleted: number | null;
  shares: number | null;
  bookingRequests: number | null;
  avgSessionSeconds: number | null;
}

export const statsApiConfigured = () => !!siteConfig.integrations.statsApiUrl;

const num = (v: unknown): number | null => (typeof v === 'number' && isFinite(v) ? v : null);

export async function fetchGlobalStats(): Promise<{ ok: boolean; data?: GlobalStats; error?: string }> {
  const base = siteConfig.integrations.statsApiUrl;
  if (!base) return { ok: false, error: 'not-configured' };
  try {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 6000);
    const res = await fetch(base.replace(/\/$/, '') + '/stats', { signal: ctl.signal });
    clearTimeout(t);
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
    const j = await res.json();
    return {
      ok: true,
      data: {
        onlineVisitors: num(j.onlineVisitors),
        totalVisitors: num(j.totalVisitors),
        interactiveSessions: num(j.interactiveSessions),
        appliancesBroken: num(j.appliancesBroken),
        techniciansCalled: num(j.techniciansCalled),
        repairsCompleted: num(j.repairsCompleted),
        shares: num(j.shares),
        bookingRequests: num(j.bookingRequests),
        avgSessionSeconds: num(j.avgSessionSeconds),
      },
    };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'network error' };
  }
}

function heartbeat() {
  const base = siteConfig.integrations.statsApiUrl;
  if (!base) return;
  const ping = () => {
    try {
      fetch(base.replace(/\/$/, '') + '/heartbeat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId }),
        keepalive: true,
      }).catch(() => undefined);
    } catch {
      /* ignore */
    }
  };
  ping();
  setInterval(ping, 30000);
}
