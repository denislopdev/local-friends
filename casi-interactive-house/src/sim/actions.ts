import { siteConfig } from '../config/site.config';
import { services } from '../config/services.config';
import { APPLIANCE_BY_ID, APPLIANCE_IDS } from '../core/appliances';
import { isBroken, isHealthy, getGame, useGame, type SpeedMode } from '../core/store';
import { track } from '../core/events';
import type { ApplianceId, WallMode } from '../core/types';
import { cameraApi } from '../scene/cameraApi';
import { simBus } from './bus';
import { sim } from './sim';

export const actions = {
  select(id: ApplianceId | null, focus = true) {
    useGame.setState({ selected: id });
    if (id && focus) cameraApi.focusAppliance(id);
    if (id) track('interaction', { action: 'select', applianceId: id });
  },

  setSpeed(mode: SpeedMode) {
    useGame.setState({ speedMode: mode });
    track('interaction', { action: 'speed', mode });
  },

  setWalls(mode: WallMode) {
    useGame.setState({ wallMode: mode });
    track('interaction', { action: 'walls', mode });
  },

  toggleDayNight() {
    sim.toggleDayNight();
    track('interaction', { action: 'daynight' });
  },

  setHour(h: number) {
    sim.setTimeOfDay(h);
  },

  breakSelectedOrRandom(): ApplianceId | null {
    const g = getGame();
    const id = g.selected;
    if (id) {
      if (!isHealthy(g.appl[id].state) || g.appl[id].state === 'fixed') {
        if (g.appl[id].state === 'fixed') {
          sim.breakAppliance(id, 'user');
          g.toast(`${APPLIANCE_BY_ID[id].name}: broken again!`, 'warn');
          return id;
        }
        g.toast(`${APPLIANCE_BY_ID[id].name} is already out of order.`, 'info');
        return null;
      }
      sim.breakAppliance(id, 'user');
      g.toast(`You broke the ${APPLIANCE_BY_ID[id].name}!`, 'warn');
      return id;
    }
    return actions.nextBreakdown();
  },

  breakAppliance(id: ApplianceId, source = 'user'): boolean {
    const g = getGame();
    if (!sim.breakAppliance(id, source)) {
      g.toast(`${APPLIANCE_BY_ID[id].name} is already out of order.`, 'info');
      return false;
    }
    g.toast(`You broke the ${APPLIANCE_BY_ID[id].name}!`, 'warn');
    return true;
  },

  nextBreakdown(): ApplianceId | null {
    const g = getGame();
    const id = sim.randomHealthy();
    if (!id) {
      g.toast('Everything is already broken! Call the technician.', 'info');
      return null;
    }
    sim.breakAppliance(id, 'next');
    g.toast(`Next breakdown: ${APPLIANCE_BY_ID[id].name}!`, 'warn');
    cameraApi.focusAppliance(id);
    useGame.setState({ selected: id });
    return id;
  },

  callTechnician() {
    const g = getGame();
    const r = sim.callTechnician();
    if (r === 'nothing') {
      g.toast('Nothing is broken right now. Press "Break It!" first.', 'info');
    } else if (r === 'started') {
      g.toast('Virtual CASI technician is on the way!', 'good');
    } else {
      g.toast('Technician notified - the new job is added to the list.', 'good');
    }
    track('interaction', { action: 'call_tech' });
    return r;
  },

  disasterMode() {
    const g = getGame();
    const healthy = APPLIANCE_IDS.filter((id) => isHealthy(g.appl[id].state) && g.appl[id].state !== 'fixed');
    if (!healthy.length) {
      g.toast('Everything is already broken! Call the technician.', 'info');
      return;
    }
    // always-funny core set first, then random extras
    const preferred: ApplianceId[] = ['washer', 'dishwasher', 'freezer', 'toaster'];
    const picks: ApplianceId[] = preferred.filter((id) => healthy.includes(id));
    const rest = healthy.filter((id) => !picks.includes(id)).sort(() => Math.random() - 0.5);
    while (picks.length < siteConfig.game.disasterCount && rest.length) picks.push(rest.pop()!);
    const n = Math.min(picks.length, siteConfig.game.disasterCount);
    sim.scheduleDisaster(picks.slice(0, n));
    useGame.setState({ disaster: true });
    track('disaster_mode', { count: n });
    simBus.emit({ type: 'disaster' });
    g.toast('DISASTER MODE! Everything is going wrong...', 'warn');
    cameraApi.reset();
  },

  resetHouse() {
    sim.resetHouse();
    useGame.setState({ selected: null });
    getGame().toast('House reset. Everything works again.', 'info');
    track('interaction', { action: 'reset' });
  },

  openBooking(prefill: { applianceType?: string; problem?: string; source?: string } = {}) {
    useGame.setState({ modal: 'booking', bookingPrefill: prefill });
    track('booking_opened', { source: prefill.source ?? 'button', applianceType: prefill.applianceType });
  },

  bookingForAppliance(id: ApplianceId) {
    const a = APPLIANCE_BY_ID[id];
    const broken = isBroken(getGame().appl[id].state);
    actions.openBooking({ applianceType: services[a.type].label, source: 'card', problem: broken ? a.brokenText : '' });
  },

  closeModal() {
    useGame.setState({ modal: null });
  },

  toggleSound() {
    useGame.setState((s) => ({ soundOn: !s.soundOn }));
  },
};
