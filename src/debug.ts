import { APPLIANCE_IDS } from './core/appliances';
import { getLocalStats } from './core/stats';
import { useGame } from './core/store';
import { cameraApi } from './scene/cameraApi';
import { siteConfig } from './config/site.config';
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
    siteConfig,
    stats: getLocalStats,
    /** Runs the sim headlessly and reports collisions / agents inside solid cells. */
    audit(seconds: number) {
      const nav = getNav();
      let minDist = Infinity;
      let solid = 0;
      const bad: Record<string, number> = {};
      let samples = 0;
      const moved: Record<string, number> = {};
      const last: Record<string, [number, number]> = {};
      for (let t = 0; t < seconds; t += 0.05) {
        sim.update(0.05);
        if (Math.round(t * 20) % 10 !== 0) continue;
        const all = sim.everyone;
        samples++;
        for (const a of all) {
          if (!a.visible) continue;
          const l = last[a.id];
          if (l) moved[a.id] = (moved[a.id] ?? 0) + Math.hypot(a.x - l[0], a.z - l[1]);
          last[a.id] = [a.x, a.z];
          if (!a.ghost && !nav.isWalkable(a.x, a.z) && (a.mode === 'walk' || a.mode === 'react' || a.mode === 'idle')) {
            solid++;
            const k = `${a.id}:${a.mode}:${a.anim}@${a.x.toFixed(1)},${a.z.toFixed(1)}`;
            bad[k] = (bad[k] ?? 0) + 1;
          }
        }
        for (let i = 0; i < all.length; i++)
          for (let j = i + 1; j < all.length; j++) {
            const a = all[i];
            const b = all[j];
            if (!a.visible || !b.visible || a.ghost || b.ghost) continue;
            minDist = Math.min(minDist, Math.hypot(a.x - b.x, a.z - b.z));
          }
      }
      return { bad: Object.entries(bad).sort((x, y) => y[1] - x[1]).slice(0, 12), samples, minDist: +minDist.toFixed(2), solid, moved: Object.fromEntries(Object.entries(moved).map(([k, v]) => [k, +v.toFixed(1)])), stuck: sim.agents.map((a) => a.stuckEvents) };
    },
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
