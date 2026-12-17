import { siteConfig } from '../config/site.config';
import { APPLIANCE_BY_ID, APPLIANCE_IDS } from '../core/appliances';
import { isBroken, isHealthy, getGame, useGame } from '../core/store';
import { track } from '../core/events';
import type { ApplianceId, CharacterId, TechPhase, XZ } from '../core/types';
import { DOORS } from '../world/doors';
import { FRONT_DOOR_IN, SPOT_BY_ID, VAN } from '../world/layout';
import { Agent, type SimContext } from './agent';
import { simBus } from './bus';

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const easeOut = (t: number) => 1 - (1 - t) * (1 - t) * (1 - t);
const easeIn = (t: number) => t * t * t;

export const REPAIR_SECONDS = 4.6;
const INSPECT_SECONDS = 2.2;

export const FREQ_RANGE: Record<string, [number, number]> = {
  rare: [90, 150],
  normal: [40, 80],
  often: [18, 36],
};

export interface VanState {
  visible: boolean;
  x: number;
  z: number;
  yaw: number;
  rearOpen: number;
  moving: boolean;
  speed: number;
}

const VAN_REAR_WALK: XZ = [VAN.park[0] + 3.2, 13.55];

export class Sim {
  minutes = siteConfig.game.startHour * 60;
  day = 1;
  simTime = 0;
  agents: Agent[] = [];
  readonly byId: Record<string, Agent> = {};
  readonly occupied = new Map<string, string>();
  doorOpen: Record<string, number> = Object.fromEntries(DOORS.map((d) => [d.id, 0]));
  van: VanState = { visible: false, x: VAN.start[0], z: VAN.start[1], yaw: VAN.yaw, rearOpen: 0, moving: false, speed: 0 };
  tech: Agent;
  private lastPush = 0;
  private nextBreak = 25;
  private timeTween: { t: number; dur: number; from: number; delta: number } | null = null;
  private fixedTimers = new Map<ApplianceId, number>();
  private queuedBreaks: Array<{ id: ApplianceId; at: number }> = [];

  // technician state
  private phaseTimer = 0;
  private recall = false;
  private lastProgressPush = 0;
  private repairClock = 0;
  caseHidden = true;

  constructor() {
    for (const kind of siteConfig.game.characters) this.add(kind);
    this.tech = new Agent('tech', 'tech');
    this.tech.visible = false;
    this.tech.mode = 'script';
    this.byId.tech = this.tech;
    this.placeAll();
  }

  private add(kind: CharacterId) {
    const a = new Agent(kind, kind);
    this.agents.push(a);
    this.byId[kind] = a;
  }

  get hour() {
    return (this.minutes / 60) % 24;
  }

  get ctx(): SimContext {
    const g = getGame();
    const mult = g.speedMode === 'fast' ? siteConfig.game.fastMultiplier : g.speedMode === 'normal' ? 1 : 0;
    return { hour: this.hour, minPerSec: siteConfig.game.minutesPerSecond * mult, agents: this.agents, occupied: this.occupied };
  }

  /** all agents including the technician, for door/collision logic */
  get everyone(): Agent[] {
    return this.agents.concat(this.tech.visible ? [this.tech] : []);
  }

  placeAll() {
    const ctx = this.ctx;
    this.occupied.clear();
    this.agents.forEach((a, i) => {
      a.placeIntoPlan(ctx);
      if (a.mode === 'idle') {
        a.teleport(2 + i * 0.6, 2.5, 0, 0);
      }
    });
  }

  replanAll() {
    this.placeAll();
  }

  /* ------------------------------------------------------------- time */

  setTimeOfDay(hour: number, animate = true) {
    const target = ((hour % 24) + 24) % 24;
    const cur = this.hour;
    let delta = target - cur;
    if (delta <= 0.01) delta += 24;
    if (!animate) {
      this.minutes = (this.minutes + delta * 60) % 1440;
      this.replanAll();
      return;
    }
    this.timeTween = { t: 0, dur: 1.8, from: this.minutes, delta: delta * 60 };
  }

  get isDaytime() {
    return this.hour >= 6.5 && this.hour < 19.5;
  }

  toggleDayNight() {
    this.setTimeOfDay(this.isDaytime ? 22.0 : 10.0);
  }

  /* ----------------------------------------------------------- update */

  update(realDt: number) {
    const g = getGame();
    const dt = Math.min(realDt, 0.05);
    const mode = g.speedMode;
    const moveScale = mode === 'pause' ? 0 : mode === 'fast' ? 2 : 1;
    const mult = mode === 'pause' ? 0 : mode === 'fast' ? siteConfig.game.fastMultiplier : 1;

    // time tween (day/night button) runs even when paused for feedback
    if (this.timeTween) {
      const tw = this.timeTween;
      tw.t += dt;
      const k = clamp(tw.t / tw.dur, 0, 1);
      const e = k * k * (3 - 2 * k);
      const abs = tw.from + tw.delta * e;
      this.setMinutes(abs);
      if (k >= 1) {
        this.timeTween = null;
        this.replanAll();
      }
    } else if (mult > 0) {
      this.setMinutes(this.minutes + dt * siteConfig.game.minutesPerSecond * mult);
    }

    const now = performance.now();
    if (now - this.lastPush > 250) {
      this.lastPush = now;
      if (Math.abs(g.minutes - this.minutes) > 0.01 || g.day !== this.day) useGame.setState({ minutes: this.minutes, day: this.day });
    }

    if (moveScale === 0) {
      this.updateDoors(dt);
      return;
    }
    const sdt = dt * moveScale;
    this.simTime += sdt;
    const ctx = this.ctx;
    const everyone = this.everyone;
    for (const a of this.agents) {
      a.rateScale = moveScale;
      a.update(dt, ctx, everyone);
    }
    this.updateTech(sdt, everyone);
    this.updateDoors(dt);
    this.updateAppliances(sdt);
    this.updateRandomBreakdown(sdt);
  }

  private setMinutes(m: number) {
    let v = m;
    while (v >= 1440) {
      v -= 1440;
      this.day += 1;
    }
    this.minutes = v;
  }

  private updateDoors(dt: number) {
    const people = this.everyone;
    for (const d of DOORS) {
      let want = 0;
      for (const a of people) {
        if (!a.visible) continue;
        if (Math.hypot(a.x - d.x, a.z - d.z) < 1.05) {
          want = 1;
          break;
        }
      }
      const cur = this.doorOpen[d.id];
      const next = cur + (want - cur) * Math.min(1, dt * 7);
      if (cur < 0.15 && next >= 0.15) simBus.emit({ type: 'door', id: d.id, open: true });
      if (cur > 0.85 && next <= 0.85 && want === 0) simBus.emit({ type: 'door', id: d.id, open: false });
      this.doorOpen[d.id] = Math.abs(next - want) < 0.01 ? want : next;
    }
  }

  private updateAppliances(dt: number) {
    const g = getGame();
    for (const [id, t] of [...this.fixedTimers]) {
      const left = t - dt;
      if (left <= 0) {
        this.fixedTimers.delete(id);
        if (g.appl[id].state === 'fixed') g.setAppl(id, { state: g.appl[id].users > 0 ? 'inUse' : 'working', progress: 0 });
        this.updateDisasterFlag();
      } else this.fixedTimers.set(id, left);
    }
    // scheduled disaster breaks
    if (this.queuedBreaks.length) {
      this.queuedBreaks = this.queuedBreaks.filter((q) => {
        if (this.simTime >= q.at) {
          this.breakAppliance(q.id, 'disaster', true);
          return false;
        }
        return true;
      });
    }
  }

  updateDisasterFlag() {
    const g = getGame();
    if (!g.disaster) return;
    const any = APPLIANCE_IDS.some((id) => isBroken(g.appl[id].state) || g.appl[id].state === 'fixed') || this.queuedBreaks.length > 0;
    if (!any) g.set({ disaster: false });
  }

  private updateRandomBreakdown(dt: number) {
    const freq = siteConfig.game.breakdownFrequency;
    if (freq === 'off') return;
    this.nextBreak -= dt;
    if (this.nextBreak > 0) return;
    const [a, b] = FREQ_RANGE[freq] ?? FREQ_RANGE.normal;
    this.nextBreak = a + Math.random() * (b - a);
    const g = getGame();
    const brokenCount = APPLIANCE_IDS.filter((id) => isBroken(g.appl[id].state)).length;
    if (brokenCount >= 2 || g.tech.phase !== 'idle') {
      this.nextBreak = 12;
      return;
    }
    const id = this.randomHealthy();
    if (id) {
      this.breakAppliance(id, 'random');
      g.toast(`Oops! The ${APPLIANCE_BY_ID[id].name} just broke.`, 'warn');
    }
  }

  randomHealthy(): ApplianceId | null {
    const g = getGame();
    const list = APPLIANCE_IDS.filter((id) => isHealthy(g.appl[id].state) && g.appl[id].state !== 'fixed');
    if (!list.length) return null;
    return list[Math.floor(Math.random() * list.length)];
  }

  /* -------------------------------------------------------- breakdowns */

  breakAppliance(id: ApplianceId, source: string, silentCap = false): boolean {
    const g = getGame();
    const a = g.appl[id];
    if (!(a.state === 'working' || a.state === 'inUse' || a.state === 'fixed')) return false;
    this.fixedTimers.delete(id);
    g.setAppl(id, { state: 'broken', since: performance.now(), progress: 0 });
    track('appliance_broken', { applianceId: id, source });
    simBus.emit({ type: 'broke', id });
    this.reactToBreak(id);
    void silentCap;
    return true;
  }

  private reactToBreak(id: ApplianceId) {
    const spot = Object.values(SPOT_BY_ID).find((s) => s.appliance === id);
    const awake = this.agents.filter((a) => a.anim !== 'sleep' && a.anim !== 'petSleep');
    const humans = awake.filter((a) => !a.pet);
    let responder: Agent | null = null;
    let best = Infinity;
    for (const h of humans) {
      if (h.reactTarget && h.mode === 'react') continue;
      const d = spot ? Math.hypot(h.x - spot.approach[0], h.z - spot.approach[1]) : 0;
      if (d < best) {
        best = d;
        responder = h;
      }
    }
    if (!responder && humans.length) responder = humans[0];
    for (const a of awake) {
      if (a === responder) {
        a.say('!?', 1.6);
        a.reactTo(id);
        continue;
      }
      if (a.pet) {
        a.overlay = { anim: 'petPlay', t: 1.5 };
        a.say(a.kind === 'dog' ? 'Woof!' : '!?', 1.6);
        simBus.emit({ type: a.kind === 'dog' ? 'bark' : 'meow' });
      } else {
        if (!a.ghost) a.overlay = { anim: 'surprised', t: 1.4 };
        a.say('!', 1.6);
      }
    }
  }

  cheerAll() {
    for (const a of this.agents) {
      if (a.anim === 'sleep' || a.anim === 'petSleep') continue;
      if (!a.ghost) a.overlay = { anim: a.pet ? 'petPlay' : 'cheer', t: 2.4 };
      a.say(a.pet ? '♥' : 'Yay!', 2.4);
    }
    simBus.emit({ type: 'cheer' });
  }

  scheduleDisaster(ids: ApplianceId[]) {
    ids.forEach((id, i) => this.queuedBreaks.push({ id, at: this.simTime + 0.2 + i * 0.45 }));
  }

  /* -------------------------------------------------------- technician */

  private setPhase(p: TechPhase) {
    const g = getGame();
    useGame.setState({ tech: { ...g.tech, phase: p } });
  }

  callTechnician(): 'started' | 'queued' | 'nothing' {
    const g = getGame();
    const broken = APPLIANCE_IDS.filter((id) => g.appl[id].state === 'broken');
    const pending = g.tech.queue.length > 0;
    if (!broken.length && !pending && g.tech.phase === 'idle') return 'nothing';
    const queue = [...g.tech.queue];
    for (const id of broken) {
      g.setAppl(id, { state: 'awaiting' });
      if (!queue.includes(id)) queue.push(id);
    }
    useGame.setState({ tech: { ...useGame.getState().tech, queue } });
    track('technician_called', { count: broken.length });
    if (g.tech.phase === 'idle') {
      this.startArrival();
      return 'started';
    }
    if (g.tech.phase === 'departing') this.recall = true;
    if (g.tech.phase === 'returning') this.nextTarget();
    return 'queued';
  }

  private startArrival() {
    this.van = { visible: true, x: VAN.start[0], z: VAN.start[1], yaw: VAN.yaw, rearOpen: 0, moving: true, speed: 0 };
    this.vanT = 0;
    this.setPhase('arriving');
    simBus.emit({ type: 'van', phase: 'arrive' });
  }
  private vanT = 0;

  private updateTech(dt: number, everyone: Agent[]) {
    const g = getGame();
    const phase = g.tech.phase;
    const tech = this.tech;
    if (phase === 'idle') return;
    if (tech.visible) {
      tech.rateScale = 1;
      tech.update(dt, this.ctx, everyone);
    }
    switch (phase) {
      case 'arriving': {
        this.vanT += dt / 5.2;
        const t = clamp(this.vanT, 0, 1);
        const e = easeOut(t);
        const prev = this.van.x;
        this.van.x = VAN.start[0] + (VAN.park[0] - VAN.start[0]) * e;
        this.van.speed = Math.abs(this.van.x - prev) / Math.max(dt, 1e-4);
        if (t >= 1) {
          this.van.moving = false;
          this.van.speed = 0;
          this.phaseTimer = 0.9;
          this.setPhase('parked');
          simBus.emit({ type: 'van', phase: 'park' });
        }
        break;
      }
      case 'parked': {
        this.van.rearOpen = clamp(this.van.rearOpen + dt * 1.6, 0, 1);
        this.phaseTimer -= dt;
        if (this.phaseTimer <= 0) {
          tech.visible = true;
          tech.hasCase = false;
          tech.mode = 'script';
          tech.anim = 'walk';
          tech.teleport(VAN.park[0] + 0.3, 13.5, 0);
          tech.say('CASI Technician!', 2.5);
          this.setPhase('exiting');
          tech.walkTo(VAN_REAR_WALK, () => {
            tech.anim = 'use';
            tech.yaw = Math.PI / 2 * -1;
            this.phaseTimer = 1.1;
            this.pickup = true;
            simBus.emit({ type: 'tool', kind: 'inspect' });
          }, 0.2);
        }
        break;
      }
      case 'exiting': {
        if (this.pickup) {
          this.phaseTimer -= dt;
          if (this.phaseTimer <= 0) {
            this.pickup = false;
            tech.hasCase = true;
            this.setPhase('toDoor');
            tech.anim = 'walk';
            tech.walkTo(FRONT_DOOR_IN, () => this.nextTarget(), 0.25);
          }
        }
        break;
      }
      case 'toAppliance':
        break;
      case 'inspecting': {
        this.phaseTimer -= dt;
        tech.anim = 'inspect';
        if (this.phaseTimer <= 0) this.beginRepair();
        break;
      }
      case 'repairing': {
        const id = g.tech.target!;
        this.phaseTimer -= dt;
        tech.anim = 'fix';
        this.repairClock += dt;
        if (this.repairClock > 0.55) {
          this.repairClock = 0;
          simBus.emit({ type: 'tool', kind: 'repair' });
        }
        const progress = clamp(1 - this.phaseTimer / REPAIR_SECONDS, 0, 1);
        const nowMs = performance.now();
        if (nowMs - this.lastProgressPush > 80) {
          this.lastProgressPush = nowMs;
          g.setAppl(id, { progress });
        }
        if (this.phaseTimer <= 0) this.finishRepair(id);
        break;
      }
      case 'celebrating': {
        this.phaseTimer -= dt;
        tech.anim = 'wave';
        if (this.phaseTimer <= 0) this.nextTarget();
        break;
      }
      case 'returning':
        break;
      case 'departing': {
        this.vanT += dt / 4.6;
        const t = clamp(this.vanT, 0, 1);
        const prev = this.van.x;
        this.van.x = VAN.park[0] + (VAN.end[0] - VAN.park[0]) * easeIn(t);
        this.van.speed = Math.abs(this.van.x - prev) / Math.max(dt, 1e-4);
        this.van.rearOpen = clamp(this.van.rearOpen - dt * 2, 0, 1);
        if (t >= 1) {
          this.van.visible = false;
          this.van.moving = false;
          this.setPhase('idle');
          if (this.recall || getGame().tech.queue.length) {
            this.recall = false;
            this.startArrival();
          }
        }
        break;
      }
    }
  }
  private pickup = false;

  private nextTarget() {
    const g = getGame();
    const tech = this.tech;
    const queue = g.tech.queue.filter((id) => g.appl[id].state === 'awaiting' || g.appl[id].state === 'broken');
    if (!queue.length) {
      useGame.setState({ tech: { ...g.tech, queue: [], target: null } });
      this.returnToVan();
      return;
    }
    // nearest first
    let best = queue[0];
    let bd = Infinity;
    for (const id of queue) {
      const sp = Object.values(SPOT_BY_ID).find((s) => s.appliance === id);
      if (!sp) continue;
      const d = Math.hypot(tech.x - sp.approach[0], tech.z - sp.approach[1]);
      if (d < bd) {
        bd = d;
        best = id;
      }
    }
    const sp = Object.values(SPOT_BY_ID).find((s) => s.appliance === best)!;
    useGame.setState({ tech: { ...useGame.getState().tech, target: best, queue: queue.filter((q) => q !== best), phase: 'toAppliance' } });
    tech.anim = 'walk';
    const ok = tech.walkTo(sp.approach, () => {
      tech.yaw = sp.yaw;
      tech.anim = 'inspect';
      this.phaseTimer = INSPECT_SECONDS;
      this.setPhase('inspecting');
      tech.say('Let me take a look...', 2.0);
      simBus.emit({ type: 'tool', kind: 'inspect' });
    }, 0.4);
    if (!ok) {
      // unreachable (should not happen): repair remotely so the sequence cannot lock up
      this.phaseTimer = INSPECT_SECONDS;
      this.setPhase('inspecting');
    }
  }

  private beginRepair() {
    const g = getGame();
    const id = g.tech.target!;
    g.setAppl(id, { state: 'repairing', progress: 0 });
    this.phaseTimer = REPAIR_SECONDS;
    this.repairClock = 0;
    this.setPhase('repairing');
    this.tech.say('Fixing it!', 2.0);
  }

  private finishRepair(id: ApplianceId) {
    const g = getGame();
    g.setAppl(id, { state: 'fixed', progress: 1, since: performance.now() });
    this.fixedTimers.set(id, 6);
    useGame.setState({ tech: { ...useGame.getState().tech, completed: useGame.getState().tech.completed + 1 } });
    track('repair_completed', { applianceId: id });
    simBus.emit({ type: 'repairDone', id });
    simBus.emit({ type: 'fixed', id });
    this.cheerAll();
    this.tech.anim = 'wave';
    this.tech.say('All fixed!', 2);
    this.phaseTimer = 1.8;
    this.setPhase('celebrating');
  }

  private returnToVan() {
    const tech = this.tech;
    this.setPhase('returning');
    tech.anim = 'walk';
    const arrive = () => {
      tech.anim = 'use';
      tech.visible = false;
      tech.hasCase = false;
      tech.teleport(VAN.park[0], 13.5);
      this.vanT = 0;
      this.setPhase('departing');
      simBus.emit({ type: 'van', phase: 'leave' });
      const g = getGame();
      g.set({ offer: true });
      g.toast('We fix more than virtual appliances.', 'good', {
        ttl: 9000,
        action: {
          label: 'Book a Real Technician',
          run: () => g.set({ modal: 'booking', bookingPrefill: { source: 'after-repair' } }),
        },
      });
    };
    if (!tech.walkTo(VAN_REAR_WALK, arrive, 0.25)) arrive();
  }

  /* ----------------------------------------------------------- reset */

  resetHouse() {
    const g = getGame();
    this.queuedBreaks = [];
    this.fixedTimers.clear();
    this.recall = false;
    this.pickup = false;
    this.van.visible = false;
    this.van.rearOpen = 0;
    this.van.moving = false;
    this.tech.visible = false;
    this.tech.hasCase = false;
    this.tech.path = [];
    this.tech.mode = 'script';
    for (const a of this.agents) a.clear(this.ctx);
    const appl = { ...g.appl };
    for (const id of APPLIANCE_IDS) appl[id] = { state: 'working', since: 0, progress: 0, users: 0 };
    useGame.setState({ appl, disaster: false, offer: false, tech: { phase: 'idle', target: null, queue: [], completed: 0 } });
    this.nextBreak = 30;
    this.placeAll();
  }
}

export const sim = new Sim();
