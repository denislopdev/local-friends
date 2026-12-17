import type { ApplianceId, CharacterId, XZ } from '../core/types';
import { getGame } from '../core/store';
import { getNav } from '../world/nav';
import { SPOT_BY_ID, type PoseAnim, type Spot } from '../world/layout';
import { pickActivity, type Step } from './schedule';
import { simBus } from './bus';

export type AgentKind = CharacterId | 'tech';
export type AgentMode = 'idle' | 'walk' | 'enter' | 'doing' | 'leave' | 'react' | 'script';

export interface Overlay {
  anim: string;
  t: number;
}

const SPEED: Record<AgentKind, number> = { man: 1.45, woman: 1.4, child: 1.25, dog: 2.1, cat: 1.7, tech: 1.7 };
const RADIUS: Record<AgentKind, number> = { man: 0.26, woman: 0.24, child: 0.19, dog: 0.24, cat: 0.15, tech: 0.26 };

/** poses in which the body is parked inside furniture / water: no collision */
const GHOST_ANIMS = new Set<string>(['sleep', 'sit', 'tv', 'eat', 'sunbathe', 'swim', 'bathe', 'petSleep', 'petSwim']);

const norm = (a: number) => {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
};

export interface SimContext {
  hour: number;
  /** game minutes per real second (already includes the speed multiplier) */
  minPerSec: number;
  agents: Agent[];
  occupied: Map<string, string>;
}

export class Agent {
  readonly pet: boolean;
  readonly radius: number;
  x = 0;
  z = 0;
  y = 0;
  yaw = 0;
  anim: string = 'stand';
  moving = false;
  speedNow = 0;
  path: XZ[] = [];
  pi = 0;
  mode: AgentMode = 'idle';
  spot: Spot | null = null;
  steps: Step[] = [];
  step: Step | null = null;
  timer = 0;
  untilHour: number | undefined;
  tween: { t: number; dur: number; fx: number; fz: number; fy: number; fyaw: number; tx: number; tz: number; ty: number; tyaw: number } | null = null;
  overlay: Overlay | null = null;
  bubble: { text: string; t: number } | null = null;
  reactTarget: ApplianceId | null = null;
  pendingReact: ApplianceId | null = null;
  stuck = 0;
  blocked = 0;
  onArrive: (() => void) | null = null;
  arriveRadius = 0.15;
  hasCase = false;
  visible = true;
  stepFoot = 0;
  /** accumulated walking phase for animation */
  phase = 0;
  usingAppliance: ApplianceId | null = null;
  stuckEvents = 0;

  constructor(
    readonly id: string,
    readonly kind: AgentKind,
  ) {
    this.pet = kind === 'dog' || kind === 'cat';
    this.radius = RADIUS[kind];
  }

  teleport(x: number, z: number, yaw = this.yaw, y = 0) {
    this.x = x;
    this.z = z;
    this.yaw = yaw;
    this.y = y;
    this.path = [];
    this.moving = false;
  }

  /** brief pass-through window used only to break a real deadlock */
  passThrough = 0;

  get ghost() {
    return this.passThrough > 0 || (this.mode === 'doing' && GHOST_ANIMS.has(this.anim));
  }

  say(text: string, secs = 1.8) {
    this.bubble = { text, t: secs };
  }

  /** Walk to a world point; calls cb when there. Returns false when unreachable. */
  walkTo(p: XZ, cb?: () => void, radius = 0.15): boolean {
    const path = getNav().findPath([this.x, this.z], p);
    if (!path) return false;
    this.path = path;
    this.pi = path.length > 1 ? 1 : 0;
    this.onArrive = cb ?? null;
    this.arriveRadius = radius;
    this.moving = true;
    this.stuck = 0;
    return true;
  }

  private releaseSpot(ctx: SimContext) {
    if (this.spot && ctx.occupied.get(this.spot.id) === this.id) ctx.occupied.delete(this.spot.id);
    if (this.usingAppliance) {
      const g = getGame();
      const a = g.appl[this.usingAppliance];
      const users = Math.max(0, a.users - 1);
      g.setAppl(this.usingAppliance, { users, ...(users === 0 && a.state === 'inUse' ? { state: 'working' as const, since: performance.now() } : {}) });
      this.usingAppliance = null;
    }
  }

  /** Release everything (used on reset). */
  clear(ctx: SimContext) {
    this.releaseSpot(ctx);
    this.spot = null;
    this.step = null;
    this.steps = [];
    this.tween = null;
    this.overlay = null;
    this.bubble = null;
    this.pendingReact = null;
    this.reactTarget = null;
    this.mode = 'idle';
    this.path = [];
    this.moving = false;
    this.anim = 'stand';
    this.y = 0;
  }

  private stepViable(st: Step, ctx: SimContext): Spot | null {
    if (st.appliance) {
      const s = getGame().appl[st.appliance].state;
      if (s === 'broken' || s === 'awaiting' || s === 'repairing') return null;
    }
    const ids = Array.isArray(st.spot) ? st.spot : [st.spot];
    for (const id of ids) {
      const sp = SPOT_BY_ID[id];
      if (!sp) continue;
      const occ = ctx.occupied.get(id);
      if (!occ || occ === this.id) return sp;
    }
    return null;
  }

  private nextStep(ctx: SimContext) {
    for (;;) {
      const st = this.steps.shift();
      if (!st) {
        const act = pickActivity(this.kind as CharacterId, ctx.hour);
        if (!act) {
          this.timer = 5;
          this.mode = 'doing';
          this.anim = this.pet ? 'petSit' : 'stand';
          return;
        }
        this.steps = act.steps.map((s) => ({ ...s }));
        const first = this.steps.shift()!;
        if (!this.beginStep(first, ctx)) {
          this.steps = [];
          this.timer = 2;
          this.mode = 'doing';
          this.anim = this.pet ? 'petSit' : 'stand';
        }
        return;
      }
      if (this.beginStep(st, ctx)) return;
    }
  }

  private beginStep(st: Step, ctx: SimContext, teleportIn = false): boolean {
    const sp = this.stepViable(st, ctx);
    if (!sp) return false;
    this.step = st;
    this.spot = sp;
    ctx.occupied.set(sp.id, this.id);
    this.stepFoot = 0;
    if (teleportIn) {
      this.teleport(sp.pos[0], sp.pos[1], sp.yaw, sp.y);
      this.startDoing(ctx);
      return true;
    }
    const ok = this.walkTo(sp.approach, () => this.enterSpot(), 0.12);
    if (!ok) {
      ctx.occupied.delete(sp.id);
      this.spot = null;
      this.step = null;
      return false;
    }
    this.mode = 'walk';
    this.anim = 'walk';
    return true;
  }

  /** place the agent straight into the first step of an activity suited for the current hour */
  placeIntoPlan(ctx: SimContext) {
    this.clear(ctx);
    const act = pickActivity(this.kind as CharacterId, ctx.hour);
    if (!act) return;
    this.steps = act.steps.map((s) => ({ ...s }));
    for (let guard = 0; guard < 4 && this.steps.length; guard++) {
      const first = this.steps.shift()!;
      if (this.beginStep(first, ctx, true)) return;
    }
  }

  private enterSpot() {
    const sp = this.spot;
    if (!sp) return;
    this.mode = 'enter';
    this.moving = false;
    this.anim = 'stand';
    this.tween = { t: 0, dur: 0.7, fx: this.x, fz: this.z, fy: this.y, fyaw: this.yaw, tx: sp.pos[0], tz: sp.pos[1], ty: sp.y, tyaw: sp.yaw };
  }

  private startDoing(ctx: SimContext) {
    const sp = this.spot!;
    const st = this.step!;
    this.mode = 'doing';
    this.anim = st.anim ?? sp.anim;
    this.moving = false;
    this.untilHour = st.untilHour;
    this.timer = st.min + Math.random() * (st.max - st.min);
    if (st.appliance) {
      const g = getGame();
      const a = g.appl[st.appliance];
      this.usingAppliance = st.appliance;
      g.setAppl(st.appliance, { users: a.users + 1, ...(a.state === 'working' || a.state === 'fixed' ? { state: 'inUse' as const, since: performance.now() } : {}) });
      simBus.emit({ type: 'use', id: st.appliance });
    }
    if (this.anim === 'swim' || this.anim === 'petSwim') simBus.emit({ type: 'splash' });
    void ctx;
  }

  private leaveSpot(ctx: SimContext) {
    const sp = this.spot;
    if (!sp) {
      this.mode = 'idle';
      return;
    }
    this.releaseSpot(ctx);
    this.mode = 'leave';
    this.anim = 'stand';
    this.tween = { t: 0, dur: 0.5, fx: this.x, fz: this.z, fy: this.y, fyaw: this.yaw, tx: sp.approach[0], tz: sp.approach[1], ty: 0, tyaw: this.yaw };
  }

  /** Called when an appliance breaks near this agent. */
  reactTo(id: ApplianceId) {
    this.pendingReact = id;
  }

  update(dt: number, ctx: SimContext, others: Agent[]) {
    if (this.bubble) {
      this.bubble.t -= dt;
      if (this.bubble.t <= 0) this.bubble = null;
    }
    if (this.overlay) {
      this.overlay.t -= dt;
      if (this.overlay.t <= 0) this.overlay = null;
      else if (!this.ghost) {
        this.moving = false;
        this.speedNow = 0;
        return;
      }
    }

    if (this.pendingReact && (this.mode === 'doing' || this.mode === 'walk' || this.mode === 'idle')) {
      if (this.anim === 'sleep' || this.anim === 'petSleep') this.pendingReact = null;
      else this.beginReaction(ctx);
    }

    switch (this.mode) {
      case 'idle':
        this.anim = 'stand';
        this.nextStep(ctx);
        break;
      case 'walk':
      case 'react':
      case 'script':
        this.follow(dt, others);
        break;
      case 'enter':
      case 'leave': {
        const tw = this.tween;
        if (!tw) {
          this.mode = 'idle';
          break;
        }
        tw.t += dt;
        const k = Math.min(1, tw.t / tw.dur);
        const e = k * k * (3 - 2 * k);
        this.x = tw.fx + (tw.tx - tw.fx) * e;
        this.z = tw.fz + (tw.tz - tw.fz) * e;
        this.y = tw.fy + (tw.ty - tw.fy) * e;
        this.yaw = tw.fyaw + norm(tw.tyaw - tw.fyaw) * e;
        if (k >= 1) {
          this.tween = null;
          if (this.mode === 'enter') this.startDoing(ctx);
          else {
            this.spot = null;
            this.step = null;
            this.mode = 'idle';
          }
        }
        break;
      }
      case 'doing': {
        if (this.untilHour !== undefined) {
          const h = ctx.hour;
          const u = this.untilHour;
          // wake when the hour reaches u (sleep windows wrap past midnight)
          const left = (u - h + 24) % 24;
          if (left > 12 || left < 0.01) {
            this.untilHour = undefined;
            this.leaveSpot(ctx);
          }
          break;
        }
        this.timer -= dt * ctx.minPerSec;
        if (this.timer <= 0) {
          if (this.spot) this.leaveSpot(ctx);
          else this.mode = 'idle';
        }
        break;
      }
    }
  }

  private beginReaction(ctx: SimContext) {
    const id = this.pendingReact!;
    this.pendingReact = null;
    this.reactTarget = id;
    if (this.spot) {
      const sp = this.spot;
      if (this.mode === 'doing') {
        this.x = sp.approach[0];
        this.z = sp.approach[1];
        this.y = 0;
      }
      this.releaseSpot(ctx);
      this.spot = null;
      this.step = null;
      this.steps = [];
    }
    const target = Object.values(SPOT_BY_ID).find((s) => s.appliance === id);
    if (!target) {
      this.mode = 'idle';
      return;
    }
    this.mode = 'react';
    this.anim = 'walk';
    const ok = this.walkTo(
      [target.approach[0], target.approach[1] + (target.approach[1] > target.pos[1] ? 0 : 0)],
      () => {
        this.mode = 'idle';
        this.yaw = target.yaw;
        this.overlay = { anim: 'annoyed', t: 3.2 };
        this.say(this.kind === 'dog' ? 'Woof!' : this.pet ? 'Mrrow!' : '#$%!', 3);
        if (this.kind === 'dog') simBus.emit({ type: 'bark' });
        if (this.kind === 'cat') simBus.emit({ type: 'meow' });
      },
      0.35,
    );
    if (!ok) this.mode = 'idle';
  }

  private follow(dt: number, others: Agent[]) {
    if (this.passThrough > 0) this.passThrough = Math.max(0, this.passThrough - dt);
    if (this.path.length === 0 || this.pi >= this.path.length) {
      this.finishPath();
      return;
    }
    const wp = this.path[this.pi];
    let dx = wp[0] - this.x;
    let dz = wp[1] - this.z;
    let dist = Math.hypot(dx, dz);
    const last = this.pi === this.path.length - 1;
    if (dist <= (last ? this.arriveRadius : 0.12)) {
      this.pi++;
      if (this.pi >= this.path.length) {
        this.finishPath();
        return;
      }
      dx = this.path[this.pi][0] - this.x;
      dz = this.path[this.pi][1] - this.z;
      dist = Math.hypot(dx, dz);
    }
    const dirx = dx / (dist || 1);
    const dirz = dz / (dist || 1);
    let speed = SPEED[this.kind] * this.rateScale;
    // avoid other agents
    let lateralX = 0;
    let lateralZ = 0;
    let blockedNow = false;
    for (const o of others) {
      if (o === this || !o.visible || o.ghost || this.passThrough > 0) continue;
      const ox = o.x - this.x;
      const oz = o.z - this.z;
      const d = Math.hypot(ox, oz);
      const minD = this.radius + o.radius;
      if (d > minD + 0.7) continue;
      const ahead = (ox * dirx + oz * dirz) / (d || 1);
      if (ahead > 0.15 && d < minD + 0.5) {
        const k = Math.max(0.12, (d - minD * 0.8) / (0.5 + minD * 0.2));
        speed *= Math.min(1, k);
        const side = dirx * oz - dirz * ox > 0 ? -1 : 1;
        lateralX += -dirz * side * 0.9;
        lateralZ += dirx * side * 0.9;
        if (d < minD * 1.05) blockedNow = true;
      }
    }
    this.blocked = blockedNow ? this.blocked + dt : Math.max(0, this.blocked - dt);
    const step = Math.min(dist, speed * dt);
    let mx = dirx * step + lateralX * speed * dt * 0.6;
    let mz = dirz * step + lateralZ * speed * dt * 0.6;
    const nav = getNav();
    let nx = this.x + mx;
    let nz = this.z + mz;
    if (nav.isWalkable(this.x, this.z) && !nav.isWalkable(nx, nz)) {
      if (nav.isWalkable(this.x + mx, this.z)) nz = this.z;
      else if (nav.isWalkable(this.x, this.z + mz)) nx = this.x;
      else {
        nx = this.x;
        nz = this.z;
      }
    }
    // hard separation: never overlap another walking/standing agent
    for (const o of others) {
      if (o === this || !o.visible || o.ghost || this.passThrough > 0) continue;
      const minD = (this.radius + o.radius) * 0.92;
      const d = Math.hypot(nx - o.x, nz - o.z);
      const cur = Math.hypot(this.x - o.x, this.z - o.z);
      if (d < minD && d < cur + 0.001) {
        nx = this.x;
        nz = this.z;
        break;
      }
    }
    mx = nx - this.x;
    mz = nz - this.z;
    const moved = Math.hypot(mx, mz);
    if (moved > 1e-4) {
      const targetYaw = Math.atan2(mx, mz);
      this.yaw += norm(targetYaw - this.yaw) * Math.min(1, dt * 12);
    }
    this.x = nx;
    this.z = nz;
    this.speedNow = dt > 0 ? moved / dt : 0;
    this.phase += moved * (this.pet ? 7 : 4.2);
    this.moving = true;
    if (moved < speed * dt * 0.15) this.stuck += dt;
    else this.stuck = Math.max(0, this.stuck - dt * 2);
    if (this.stuck > 6 || this.blocked > 4) {
      // deadlock breaker: re-path, and if still stuck jump to the next waypoint
      this.stuck = 0;
      this.blocked = 0;
      this.stuckEvents++;
      this.passThrough = 3;
      const goal = this.path[this.path.length - 1];
      const np = getNav().findPath([this.x, this.z], goal);
      if (np) {
        this.path = np;
        this.pi = np.length > 1 ? 1 : 0;
      } else {
        this.x = goal[0];
        this.z = goal[1];
      }
    }
  }

  rateScale = 1;

  private finishPath() {
    this.moving = false;
    this.speedNow = 0;
    const cb = this.onArrive;
    this.onArrive = null;
    this.path = [];
    if (cb) cb();
    else if (this.mode === 'walk') this.mode = 'idle';
  }
}
