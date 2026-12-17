import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

/** Small toolkit used by all procedural model builders. Geometry and material
 *  instances are cached and shared, so cloned models reuse GPU resources. */

const geoCache = new Map<string, THREE.BufferGeometry>();
const matCache = new Map<string, THREE.MeshStandardMaterial>();

export interface MatOpts {
  rough?: number;
  metal?: number;
  emissive?: string;
  emissiveIntensity?: number;
  opacity?: number;
  flat?: boolean;
  side?: THREE.Side;
}

export function M(color: string, o: MatOpts = {}): THREE.MeshStandardMaterial {
  const key = `${color}|${o.rough ?? 0.7}|${o.metal ?? 0}|${o.emissive ?? ''}|${o.emissiveIntensity ?? 1}|${o.opacity ?? 1}|${o.flat ? 1 : 0}|${o.side ?? 0}`;
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color,
      roughness: o.rough ?? 0.7,
      metalness: o.metal ?? 0,
      flatShading: !!o.flat,
      side: o.side ?? THREE.FrontSide,
    });
    if (o.emissive) {
      m.emissive = new THREE.Color(o.emissive);
      m.emissiveIntensity = o.emissiveIntensity ?? 1;
    }
    if (o.opacity !== undefined && o.opacity < 1) {
      m.transparent = true;
      m.opacity = o.opacity;
      m.depthWrite = false;
    }
    matCache.set(key, m);
  }
  return m;
}

export function boxGeo(w: number, h: number, d: number, r = 0): THREE.BufferGeometry {
  const key = `b${w}|${h}|${d}|${r}`;
  let g = geoCache.get(key);
  if (!g) {
    const rr = Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001);
    g = rr > 0.004 ? new RoundedBoxGeometry(w, h, d, 2, rr) : new THREE.BoxGeometry(w, h, d);
    geoCache.set(key, g);
  }
  return g;
}
export function cylGeo(rt: number, rb: number, h: number, seg = 16): THREE.BufferGeometry {
  const key = `c${rt}|${rb}|${h}|${seg}`;
  let g = geoCache.get(key);
  if (!g) {
    g = new THREE.CylinderGeometry(rt, rb, h, seg);
    geoCache.set(key, g);
  }
  return g;
}
export function sphGeo(r: number, ws = 14, hs = 10): THREE.BufferGeometry {
  const key = `s${r}|${ws}|${hs}`;
  let g = geoCache.get(key);
  if (!g) {
    g = new THREE.SphereGeometry(r, ws, hs);
    geoCache.set(key, g);
  }
  return g;
}
export function torGeo(r: number, t: number, seg = 24): THREE.BufferGeometry {
  const key = `t${r}|${t}|${seg}`;
  let g = geoCache.get(key);
  if (!g) {
    g = new THREE.TorusGeometry(r, t, 8, seg);
    geoCache.set(key, g);
  }
  return g;
}
export function coneGeo(r: number, h: number, seg = 8): THREE.BufferGeometry {
  const key = `n${r}|${h}|${seg}`;
  let g = geoCache.get(key);
  if (!g) {
    g = new THREE.ConeGeometry(r, h, seg);
    geoCache.set(key, g);
  }
  return g;
}
export function capGeo(r: number, len: number, seg = 8): THREE.BufferGeometry {
  const key = `p${r}|${len}|${seg}`;
  let g = geoCache.get(key);
  if (!g) {
    g = new THREE.CapsuleGeometry(r, len, 4, seg);
    geoCache.set(key, g);
  }
  return g;
}

export function shadowed<T extends THREE.Mesh>(m: T, cast = true, receive = true): T {
  m.castShadow = cast;
  m.receiveShadow = receive;
  return m;
}

export function place<T extends THREE.Object3D>(parent: THREE.Object3D, o: T, x = 0, y = 0, z = 0): T {
  o.position.set(x, y, z);
  parent.add(o);
  return o;
}

/** Box centred at (x,y,z). */
export function bx(parent: THREE.Object3D, w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0, r = 0.012): THREE.Mesh {
  return place(parent, shadowed(new THREE.Mesh(boxGeo(w, h, d, r), mat)), x, y, z);
}
export function cy(parent: THREE.Object3D, rt: number, rb: number, h: number, mat: THREE.Material, x = 0, y = 0, z = 0, seg = 16): THREE.Mesh {
  return place(parent, shadowed(new THREE.Mesh(cylGeo(rt, rb, h, seg), mat)), x, y, z);
}
export function sp(parent: THREE.Object3D, r: number, mat: THREE.Material, x = 0, y = 0, z = 0, ws = 14, hs = 10): THREE.Mesh {
  return place(parent, shadowed(new THREE.Mesh(sphGeo(r, ws, hs), mat)), x, y, z);
}
export function cap(parent: THREE.Object3D, r: number, len: number, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  return place(parent, shadowed(new THREE.Mesh(capGeo(r, len), mat)), x, y, z);
}
export function cone(parent: THREE.Object3D, r: number, h: number, mat: THREE.Material, x = 0, y = 0, z = 0, seg = 8): THREE.Mesh {
  return place(parent, shadowed(new THREE.Mesh(coneGeo(r, h, seg), mat)), x, y, z);
}
export function tor(parent: THREE.Object3D, r: number, t: number, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  return place(parent, shadowed(new THREE.Mesh(torGeo(r, t), mat)), x, y, z);
}
export function grp(parent?: THREE.Object3D, x = 0, y = 0, z = 0): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent?.add(g);
  return g;
}

export interface ModelResult {
  root: THREE.Group;
  parts: Record<string, THREE.Object3D>;
}

export type Builder = (opts?: Record<string, number | string>) => ModelResult;

export const num = (v: number | string | undefined, d: number) => (typeof v === 'number' ? v : d);
export const str = (v: number | string | undefined, d: string) => (typeof v === 'string' ? v : d);

/** Palette */
export const C = {
  white: '#f2f4f5',
  cream: '#f1e6d0',
  steel: '#b4bdc3',
  darkSteel: '#6d777e',
  black: '#23282c',
  glass: '#2a3b46',
  woodLight: '#d9ae7a',
  woodMid: '#b9824f',
  woodDark: '#7d5238',
  sage: '#8cb09b',
  teal: '#3f8f9b',
  mustard: '#e3a63a',
  rust: '#c9623b',
  navy: '#34506b',
  blue: '#5b8db8',
  pink: '#e98ca7',
  grass: '#6fae52',
  leaf: '#58a04a',
  leafDark: '#3d7f3e',
  skin: '#f1c9a5',
  rubber: '#2c2f33',
};
