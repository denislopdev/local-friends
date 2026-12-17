import { APPLIANCE_BY_ID, parseApplianceId } from './core/appliances';
import { track } from './core/events';
import { getGame, isBroken, useGame } from './core/store';
import type { ApplianceId, WallMode } from './core/types';
import { siteConfig } from './config/site.config';
import { actions } from './sim/actions';
import { sim } from './sim/sim';
import { cameraApi } from './scene/cameraApi';

/**
 * Supported links (all optional, combinable):
 *   ?break=washer,dishwasher   start with these appliances broken
 *   ?disaster=1                start in Disaster Mode
 *   ?focus=fridge              select + zoom to an appliance
 *   ?time=night|day|HH         set the time of day
 *   ?walls=off|half|full       wall mode
 *   ?book=1&appliance=washer   open the booking form
 *   ?challenge=3               "a friend broke 3 appliances" challenge banner
 */
export function applyDeepLink() {
  const q = new URLSearchParams(location.search);
  const g = getGame();
  let used = false;

  const walls = q.get('walls');
  if (walls === 'off' || walls === 'half' || walls === 'full') {
    g.set({ wallMode: walls as WallMode });
  }

  const time = q.get('time');
  if (time) {
    used = true;
    if (time === 'night') sim.setTimeOfDay(22.5, false);
    else if (time === 'day') sim.setTimeOfDay(11, false);
    else if (!isNaN(Number(time))) sim.setTimeOfDay(Number(time), false);
    g.set({ minutes: sim.minutes });
  }

  const ids: ApplianceId[] = [];
  for (const raw of (q.get('break') ?? '').split(',')) {
    const id = parseApplianceId(raw.trim());
    if (id && !ids.includes(id)) ids.push(id);
  }
  if (ids.length) {
    used = true;
    ids.forEach((id) => sim.breakAppliance(id, 'deeplink', true));
    g.toast(ids.length > 1 ? 'A friend shared a breakdown scenario with you!' : `Shared scenario: the ${APPLIANCE_BY_ID[ids[0]].name} is broken!`, 'warn');
  }

  if (q.get('disaster') === '1') {
    used = true;
    setTimeout(() => actions.disasterMode(), 600);
  }

  const focus = parseApplianceId(q.get('focus') ?? '') ?? (ids.length === 1 ? ids[0] : null);
  if (focus) {
    used = true;
    setTimeout(() => actions.select(focus, true), 500);
  }

  const ch = q.get('challenge');
  if (ch) {
    used = true;
    useGame.setState({ challenge: ch });
  }

  if (q.get('book') === '1') {
    used = true;
    const a = parseApplianceId(q.get('appliance') ?? '');
    setTimeout(() => (a ? actions.bookingForAppliance(a) : actions.openBooking({ source: 'deeplink' })), 400);
  }

  if (used) track('deep_link', { query: location.search.slice(1, 120) });
  void cameraApi;
}

/** Canonical link used by the share card (keeps the visitor's current scenario). */
export function buildShareUrl(extra: Record<string, string> = {}): string {
  const g = getGame();
  const broken = (Object.keys(g.appl) as ApplianceId[]).filter((id) => isBroken(g.appl[id].state));
  const base = location.protocol.startsWith('http') && !/^(localhost|127\.|192\.168\.)/.test(location.hostname) ? location.origin + location.pathname : siteConfig.company.siteUrl;
  const u = new URL(base);
  if (broken.length) u.searchParams.set('break', broken.join(','));
  if (g.disaster) u.searchParams.set('disaster', '1');
  for (const [k, v] of Object.entries(extra)) u.searchParams.set(k, v);
  return u.toString();
}
