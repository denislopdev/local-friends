import { APPLIANCE_IDS } from './core/appliances';
import { getLocalStats } from './core/stats';
import { useGame } from './core/store';
import { cameraApi } from './scene/cameraApi';
import { actions } from './sim/actions';
import { sim } from './sim/sim';
import { snapshotBridge } from './scene/snapshot';
import { NavGrid } from './world/nav';
import { getNav } from './world/nav';
import { SPOTS } from './world/layout';

/** Test hooks, only installed with ?debug in the URL. */
export function installDebug() {
  const api = {
    store: useGame,
    camera: cameraApi,
    sim,
    actions,
    APPLIANCE_IDS,
    /** advance the simulation without waiting for real time */
    ff(seconds: number, step = 0.05) {
      for (let t = 0; t < seconds; t += step) sim.update(step);
    },
    agents() {
      return sim.agents.map((a) => ({ id: a.id, x: +a.x.toFixed(2), z: +a.z.toFixed(2), anim: a.anim, mode: a.mode, stuck: a.stuckEvents }));
    },
    tech() {
      const a = sim.tech;
      return { x: +a.x.toFixed(2), z: +a.z.toFixed(2), visible: a.visible, phase: useGame.getState().tech.phase };
    },
    stats: getLocalStats,
    snapshotOk: () => snapshotBridge.available(),
    /** Every activity spot must be reachable from the front door. */
    reachability() {
      const nav: NavGrid = getNav();
      const bad: string[] = [];
      for (const s of SPOTS) {
        const p = nav.findPath([3, 6.2], s.approach);
        if (!p) bad.push(s.id);
      }
      return { total: SPOTS.length, unreachable: bad };
    },
  };
  (window as unknown as { __casi: typeof api }).__casi = api;
}
