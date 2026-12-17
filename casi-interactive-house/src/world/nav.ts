import type { XZ } from '../core/types';
import { FURNITURE, NAV, POOL, SCENERY, WALLS, FENCES, type WallDef } from './layout';

export interface WallPiece {
  /** axis-aligned rectangle (world) */
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

/** Solid wall pieces (between openings) used for the navmesh. */
export function wallSolidRects(w: WallDef): WallPiece[] {
  const half = w.thick / 2;
  const ops = [...w.openings].filter((o) => o.kind === 'door' || o.kind === 'arch').sort((a, b) => a.at - b.at);
  const rects: WallPiece[] = [];
  let cur = w.from - half;
  const push = (a: number, b: number) => {
    if (b - a < 0.01) return;
    if (w.axis === 'x') rects.push({ x0: a, x1: b, z0: w.at - half, z1: w.at + half });
    else rects.push({ z0: a, z1: b, x0: w.at - half, x1: w.at + half });
  };
  for (const o of ops) {
    push(cur, o.at - o.width / 2);
    cur = o.at + o.width / 2;
  }
  push(cur, w.to + half);
  return rects;
}

class MinHeap {
  keys: number[] = [];
  vals: number[] = [];
  get size() {
    return this.keys.length;
  }
  push(k: number, v: number) {
    const keys = this.keys;
    const vals = this.vals;
    let i = keys.length;
    keys.push(k);
    vals.push(v);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (keys[p] <= k) break;
      keys[i] = keys[p];
      vals[i] = vals[p];
      i = p;
    }
    keys[i] = k;
    vals[i] = v;
  }
  pop(): number {
    const keys = this.keys;
    const vals = this.vals;
    const top = vals[0];
    const lk = keys.pop()!;
    const lv = vals.pop()!;
    const n = keys.length;
    if (n > 0) {
      let i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= n) break;
        if (c + 1 < n && keys[c + 1] < keys[c]) c++;
        if (keys[c] >= lk) break;
        keys[i] = keys[c];
        vals[i] = vals[c];
        i = c;
      }
      keys[i] = lk;
      vals[i] = lv;
    }
    return top;
  }
}

export class NavGrid {
  readonly cell = NAV.cell;
  readonly x0 = NAV.x0;
  readonly z0 = NAV.z0;
  readonly w = Math.ceil((NAV.x1 - NAV.x0) / NAV.cell);
  readonly h = Math.ceil((NAV.z1 - NAV.z0) / NAV.cell);
  readonly blocked = new Uint8Array(this.w * this.h);

  constructor() {
    const r = NAV.radius;
    for (const wall of WALLS) for (const p of wallSolidRects(wall)) this.blockRect(p.x0 - r, p.x1 + r, p.z0 - r, p.z1 + r);
    for (const f of FURNITURE) {
      if (!f.foot) continue;
      this.blockOriented(f.pos, f.foot, f.rot ?? 0, r);
    }
    for (const s of SCENERY) {
      if (!s.foot) continue;
      this.blockRect(s.pos[0] - s.foot / 2 - r, s.pos[0] + s.foot / 2 + r, s.pos[1] - s.foot / 2 - r, s.pos[1] + s.foot / 2 + r);
    }
    this.blockRect(POOL.x0 - r, POOL.x1 + r, POOL.z0 - r, POOL.z1 + r);
    for (const f of FENCES) {
      this.blockRect(Math.min(f.x0, f.x1) - 0.1 - r, Math.max(f.x0, f.x1) + 0.1 + r, Math.min(f.z0, f.z1) - 0.1 - r, Math.max(f.z0, f.z1) + 0.1 + r);
    }
    // walking is limited to the lot area on the sides and beyond the street
    this.blockRect(NAV.x0 - 1, NAV.x1 + 1, 15.0, NAV.z1 + 1);
    this.blockRect(-30, NAV.x0 + 0.3, NAV.z0 - 1, NAV.z1 + 1);
    this.blockRect(NAV.x1 - 0.3, 30, NAV.z0 - 1, NAV.z1 + 1);
    // outside the fenced back yard is unreachable on the sides
    this.blockRect(-24, -18.6, NAV.z0, 7);
    this.blockRect(18.6, 24, NAV.z0, 7);
    this.blockRect(-24, 24, NAV.z0, -15.2);
  }

  private blockRect(x0: number, x1: number, z0: number, z1: number) {
    const ix0 = Math.max(0, Math.floor((x0 - this.x0) / this.cell));
    const ix1 = Math.min(this.w - 1, Math.floor((x1 - this.x0) / this.cell));
    const iz0 = Math.max(0, Math.floor((z0 - this.z0) / this.cell));
    const iz1 = Math.min(this.h - 1, Math.floor((z1 - this.z0) / this.cell));
    for (let iz = iz0; iz <= iz1; iz++) {
      for (let ix = ix0; ix <= ix1; ix++) {
        const cx = this.x0 + (ix + 0.5) * this.cell;
        const cz = this.z0 + (iz + 0.5) * this.cell;
        if (cx >= x0 && cx <= x1 && cz >= z0 && cz <= z1) this.blocked[iz * this.w + ix] = 1;
      }
    }
  }

  private blockOriented(pos: XZ, foot: [number, number], rot: number, r: number) {
    const hw = foot[0] / 2 + r;
    const hd = foot[1] / 2 + r;
    const ext = Math.abs(Math.cos(rot)) * hw + Math.abs(Math.sin(rot)) * hd;
    const exz = Math.abs(Math.sin(rot)) * hw + Math.abs(Math.cos(rot)) * hd;
    const ix0 = Math.max(0, Math.floor((pos[0] - ext - this.x0) / this.cell));
    const ix1 = Math.min(this.w - 1, Math.floor((pos[0] + ext - this.x0) / this.cell));
    const iz0 = Math.max(0, Math.floor((pos[1] - exz - this.z0) / this.cell));
    const iz1 = Math.min(this.h - 1, Math.floor((pos[1] + exz - this.z0) / this.cell));
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    for (let iz = iz0; iz <= iz1; iz++) {
      for (let ix = ix0; ix <= ix1; ix++) {
        const dx = this.x0 + (ix + 0.5) * this.cell - pos[0];
        const dz = this.z0 + (iz + 0.5) * this.cell - pos[1];
        // world -> local (inverse yaw)
        const lx = dx * c - dz * s;
        const lz = dx * s + dz * c;
        if (Math.abs(lx) <= hw && Math.abs(lz) <= hd) this.blocked[iz * this.w + ix] = 1;
      }
    }
  }

  cellX(x: number) {
    return Math.floor((x - this.x0) / this.cell);
  }
  cellZ(z: number) {
    return Math.floor((z - this.z0) / this.cell);
  }

  isWalkable(x: number, z: number): boolean {
    const ix = this.cellX(x);
    const iz = this.cellZ(z);
    if (ix < 0 || iz < 0 || ix >= this.w || iz >= this.h) return false;
    return this.blocked[iz * this.w + ix] === 0;
  }

  /** nearest walkable cell centre to a world position (ring search) */
  snap(p: XZ): XZ | null {
    const ix = this.cellX(p[0]);
    const iz = this.cellZ(p[1]);
    if (this.isWalkable(p[0], p[1])) return p;
    for (let ring = 1; ring < 24; ring++) {
      let best: XZ | null = null;
      let bd = Infinity;
      for (let dz = -ring; dz <= ring; dz++) {
        for (let dx = -ring; dx <= ring; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== ring) continue;
          const jx = ix + dx;
          const jz = iz + dz;
          if (jx < 0 || jz < 0 || jx >= this.w || jz >= this.h || this.blocked[jz * this.w + jx]) continue;
          const wx = this.x0 + (jx + 0.5) * this.cell;
          const wz = this.z0 + (jz + 0.5) * this.cell;
          const d = (wx - p[0]) ** 2 + (wz - p[1]) ** 2;
          if (d < bd) {
            bd = d;
            best = [wx, wz];
          }
        }
      }
      if (best) return best;
    }
    return null;
  }

  lineClear(a: XZ, b: XZ): boolean {
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const len = Math.hypot(dx, dz);
    const n = Math.max(1, Math.ceil(len / 0.08));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      if (!this.isWalkable(a[0] + dx * t, a[1] + dz * t)) return false;
    }
    return true;
  }

  /** A* path (smoothed). Returns null if unreachable. */
  findPath(from: XZ, to: XZ): XZ[] | null {
    const s = this.snap(from);
    const g = this.snap(to);
    if (!s || !g) return null;
    const sx = this.cellX(s[0]);
    const sz = this.cellZ(s[1]);
    const gx = this.cellX(g[0]);
    const gz = this.cellZ(g[1]);
    const w = this.w;
    const total = w * this.h;
    const gScore = new Float32Array(total).fill(Infinity);
    const came = new Int32Array(total).fill(-1);
    const closed = new Uint8Array(total);
    const open = new MinHeap();
    const start = sz * w + sx;
    const goal = gz * w + gx;
    gScore[start] = 0;
    open.push(0, start);
    const D = 1;
    const DD = Math.SQRT2;
    const hfn = (ix: number, iz: number) => {
      const dx = Math.abs(ix - gx);
      const dz = Math.abs(iz - gz);
      return D * (dx + dz) + (DD - 2 * D) * Math.min(dx, dz);
    };
    let found = false;
    while (open.size) {
      const cur = open.pop();
      if (closed[cur]) continue;
      closed[cur] = 1;
      if (cur === goal) {
        found = true;
        break;
      }
      const cx = cur % w;
      const cz = (cur / w) | 0;
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dz === 0) continue;
          const nx = cx + dx;
          const nz = cz + dz;
          if (nx < 0 || nz < 0 || nx >= w || nz >= this.h) continue;
          const ni = nz * w + nx;
          if (this.blocked[ni] || closed[ni]) continue;
          if (dx !== 0 && dz !== 0) {
            if (this.blocked[cz * w + nx] || this.blocked[nz * w + cx]) continue;
          }
          const ng = gScore[cur] + (dx !== 0 && dz !== 0 ? DD : D);
          if (ng < gScore[ni]) {
            gScore[ni] = ng;
            came[ni] = cur;
            open.push(ng + hfn(nx, nz), ni);
          }
        }
      }
    }
    if (!found) return null;
    const cells: XZ[] = [];
    for (let c = goal; c !== -1; c = came[c]) {
      cells.push([this.x0 + ((c % w) + 0.5) * this.cell, this.z0 + (((c / w) | 0) + 0.5) * this.cell]);
      if (c === start) break;
    }
    cells.reverse();
    // string pulling
    const out: XZ[] = [from];
    let anchor = 0;
    for (let i = 2; i < cells.length; i++) {
      if (!this.lineClear(cells[anchor], cells[i])) {
        out.push(cells[i - 1]);
        anchor = i - 1;
      }
    }
    out.push(cells[cells.length - 1]);
    if (out.length > 1 && Math.hypot(out[1][0] - out[0][0], out[1][1] - out[0][1]) < 0.05) out.shift();
    return out;
  }
}

let shared: NavGrid | null = null;
export function getNav(): NavGrid {
  if (!shared) shared = new NavGrid();
  return shared;
}
