import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { M } from '../assets/kit';
import { floorGeo, tex } from '../assets/textures';
import { siteConfig } from '../config/site.config';
import { useGame } from '../core/store';
import { DOORS } from '../world/doors';
import { DOOR_H, ROOMS, WALLS, WALL_H, type Opening, type WallDef, type WallMat } from '../world/layout';
import { sim } from '../sim/sim';
import { glassMat, wallHeights } from './shared';

/* ---------------------------------------------------------------- materials */

const wallColors: Record<Exclude<WallMat, 'siding'>, string> = {
  wallMaster: '#b9cfe0',
  wallBath: '#cfe7e2',
  wallKitchen: '#f3e2b8',
  wallKid: '#f9d0c4',
  wallLiving: '#eadfc9',
  wallLaundry: '#d5e8d0',
  wallGarage: '#c5cacd',
};

const wallMatCache = new Map<string, THREE.MeshStandardMaterial>();
function wallMaterial(key: WallMat): THREE.MeshStandardMaterial {
  let m = wallMatCache.get(key);
  if (m) return m;
  if (key === 'siding') {
    m = new THREE.MeshStandardMaterial({ color: '#d9e6ec', roughness: 0.85 });
    m.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float l = fract(vWP.y * 5.0);
          float line = smoothstep(0.0, 0.1, l) * (1.0 - smoothstep(0.93, 1.0, l));
          diffuseColor.rgb *= 0.8 + 0.2 * line;`,
        );
    };
  } else {
    m = new THREE.MeshStandardMaterial({ color: wallColors[key], roughness: 0.9 });
  }
  wallMatCache.set(key, m);
  return m;
}
const mTop = M('#e8e3da', { rough: 0.9 });
const trim = M('#f8f5ef', { rough: 0.5 });

const unitBox = new THREE.BoxGeometry(1, 1, 1);

/* ---------------------------------------------------------------- pieces */

interface Piece {
  /** centre along the wall axis (world coordinate) */
  c: number;
  len: number;
  y0: number;
  y1: number;
  thick: number;
  zOff?: number;
  kind: 'wall' | 'trim' | 'glass' | 'garage';
}

function wallPieces(w: WallDef): Piece[] {
  const half = w.thick / 2;
  const ops = [...w.openings].sort((a, b) => a.at - b.at);
  const out: Piece[] = [];
  const solid = (a: number, b: number) => {
    if (b - a > 0.01) out.push({ c: (a + b) / 2, len: b - a, y0: 0, y1: WALL_H, thick: w.thick, kind: 'wall' });
  };
  let cur = w.from - half;
  for (const o of ops) {
    const a = o.at - o.width / 2;
    const b = o.at + o.width / 2;
    solid(cur, a);
    cur = b;
    const top = o.top ?? (o.kind === 'window' ? 2.1 : DOOR_H);
    const sill = o.sill ?? (o.kind === 'window' ? 0.9 : 0);
    if (o.kind === 'window') {
      out.push({ c: o.at, len: o.width, y0: 0, y1: sill, thick: w.thick, kind: 'wall' });
      out.push({ c: o.at, len: o.width, y0: top, y1: WALL_H, thick: w.thick, kind: 'wall' });
      out.push({ c: o.at, len: o.width - 0.08, y0: sill + 0.04, y1: top - 0.04, thick: 0.03, kind: 'glass' });
      // frame
      const t = 0.06;
      out.push({ c: o.at, len: o.width + 0.06, y0: sill - 0.03, y1: sill + 0.03, thick: w.thick + 0.06, kind: 'trim' });
      out.push({ c: o.at, len: o.width + 0.06, y0: top - 0.03, y1: top + 0.03, thick: w.thick + 0.04, kind: 'trim' });
      out.push({ c: a + 0.01, len: t, y0: sill, y1: top, thick: w.thick + 0.04, kind: 'trim' });
      out.push({ c: b - 0.01, len: t, y0: sill, y1: top, thick: w.thick + 0.04, kind: 'trim' });
      out.push({ c: o.at, len: 0.04, y0: sill, y1: top, thick: 0.05, kind: 'trim' });
    } else if (o.kind === 'door' || o.kind === 'arch') {
      out.push({ c: o.at, len: o.width, y0: top, y1: WALL_H, thick: w.thick, kind: 'wall' });
      if (o.kind === 'door') {
        out.push({ c: a + 0.025, len: 0.05, y0: 0, y1: top, thick: w.thick + 0.04, kind: 'trim' });
        out.push({ c: b - 0.025, len: 0.05, y0: 0, y1: top, thick: w.thick + 0.04, kind: 'trim' });
        out.push({ c: o.at, len: o.width, y0: top - 0.04, y1: top + 0.02, thick: w.thick + 0.04, kind: 'trim' });
      } else {
        out.push({ c: o.at, len: o.width, y0: top - 0.05, y1: top + 0.03, thick: w.thick + 0.05, kind: 'trim' });
      }
    } else if (o.kind === 'garage') {
      out.push({ c: o.at, len: o.width, y0: top, y1: WALL_H, thick: w.thick, kind: 'wall' });
      out.push({ c: o.at, len: o.width - 0.04, y0: 0, y1: top, thick: 0.08, kind: 'garage' });
      out.push({ c: a + 0.04, len: 0.08, y0: 0, y1: top, thick: w.thick + 0.04, kind: 'trim' });
      out.push({ c: b - 0.04, len: 0.08, y0: 0, y1: top, thick: w.thick + 0.04, kind: 'trim' });
    }
  }
  solid(cur, w.to + half);
  return out;
}

const garageMat = M('#eef1f3', { rough: 0.5 });
const garagePanelMat = M('#d4d9dd', { rough: 0.6 });

interface WallRuntime {
  def: WallDef;
  group: THREE.Group;
  meshes: Array<{ mesh: THREE.Mesh; p: Piece }>;
  cur: number;
}

function buildWall(def: WallDef): WallRuntime {
  const group = new THREE.Group();
  if (def.axis === 'x') group.position.set(0, 0, def.at);
  else {
    group.position.set(def.at, 0, 0);
    group.rotation.y = Math.PI / 2;
  }
  const neg = wallMaterial(def.sides[0]);
  const pos = wallMaterial(def.sides[1]);
  const wallMats = [mTop, mTop, mTop, mTop, pos, neg];
  const meshes: WallRuntime['meshes'] = [];
  for (const p of wallPieces(def)) {
    let mat: THREE.Material | THREE.Material[];
    switch (p.kind) {
      case 'wall':
        mat = wallMats;
        break;
      case 'trim':
        mat = trim;
        break;
      case 'glass':
        mat = glassMat;
        break;
      default:
        mat = garageMat;
    }
    const mesh = new THREE.Mesh(unitBox, mat);
    mesh.castShadow = p.kind !== 'glass';
    mesh.receiveShadow = p.kind !== 'glass';
    mesh.renderOrder = p.kind === 'glass' ? 5 : 0;
    // local x runs along world x (axis x) or along -z (axis z)
    mesh.position.x = def.axis === 'x' ? p.c : -p.c;
    mesh.scale.set(p.len, 1, p.thick);
    group.add(mesh);
    meshes.push({ mesh, p });
    if (p.kind === 'garage') {
      for (let i = 1; i < 5; i++) {
        const line = new THREE.Mesh(unitBox, garagePanelMat);
        line.scale.set(p.len * 0.98, 0.03, 0.05);
        line.position.set(mesh.position.x, (p.y1 / 5) * i, p.thick / 2);
        line.userData.panelY = (p.y1 / 5) * i;
        group.add(line);
        meshes.push({ mesh: line, p: { c: p.c, len: p.len, y0: line.userData.panelY - 0.015, y1: line.userData.panelY + 0.015, thick: 0.05, kind: 'trim' } });
      }
    }
  }
  return { def, group, meshes, cur: WALL_H };
}

function applyHeight(rt: WallRuntime, h: number) {
  for (const { mesh, p } of rt.meshes) {
    const top = Math.min(p.y1, h);
    if (top <= p.y0 + 0.004) {
      mesh.visible = false;
      continue;
    }
    mesh.visible = true;
    mesh.scale.y = top - p.y0;
    mesh.position.y = (top + p.y0) / 2;
    if (p.kind === 'trim' && mesh.userData.panelY !== undefined) mesh.position.z = p.thick / 2;
  }
}

const HALF_H = 1.25;
const LOW_H = 0.1;

export function Walls() {
  const wallMode = useGame((s) => s.wallMode);
  const modeRef = useRef(wallMode);
  modeRef.current = wallMode;
  const { camera } = useThree();
  const runtimes = useMemo(() => WALLS.map(buildWall), []);
  const hidden = useRef<Record<string, boolean>>({});

  useEffect(() => {
    for (const r of runtimes) {
      wallHeights[r.def.id] = WALL_H;
      applyHeight(r, r.cur);
    }
    return () => {
      for (const r of runtimes) r.group.traverse((o) => ((o as THREE.Mesh).geometry = unitBox));
    };
  }, [runtimes]);

  const dir = useMemo(() => new THREE.Vector3(), []);
  const lookTarget = useRef(new THREE.Vector3(2, 0, -0));

  useFrame((state, dt) => {
    const mode = modeRef.current;
    dir.set(camera.position.x - lookTarget.current.x, 0, camera.position.z - lookTarget.current.z);
    // camera direction measured from the house centre
    dir.set(camera.position.x - 3, 0, camera.position.z - 0).normalize();
    for (const r of runtimes) {
      const d = r.def;
      let target = WALL_H;
      if (mode === 'off') target = LOW_H;
      else if (mode === 'half') target = HALF_H;
      else {
        // full: hide walls that face the camera
        const nx = d.axis === 'z' ? 1 : 0;
        const nz = d.axis === 'x' ? 1 : 0;
        const dot = nx * dir.x + nz * dir.z;
        const was = hidden.current[d.id] ?? false;
        let hide: boolean;
        if (d.exterior) {
          const out = (d.extNormal ?? 1) * dot;
          hide = was ? out > 0.0 : out > 0.12;
        } else {
          hide = was ? Math.abs(dot) > 0.4 : Math.abs(dot) > 0.5;
        }
        hidden.current[d.id] = hide;
        if (hide) target = LOW_H + (d.exterior ? 0 : 0.15);
      }
      const diff = target - r.cur;
      if (Math.abs(diff) > 0.002) {
        r.cur += diff * Math.min(1, dt * 6);
        if (Math.abs(target - r.cur) < 0.01) r.cur = target;
        applyHeight(r, r.cur);
      }
      wallHeights[d.id] = r.cur;
    }
    void state;
  });

  return (
    <group name="walls">
      {runtimes.map((r) => (
        <primitive key={r.def.id} object={r.group} />
      ))}
    </group>
  );
}

/* ---------------------------------------------------------------- doors */

const doorWood = M('#a8693f', { rough: 0.55 });
const doorGlass = M('#cfe8f2', { opacity: 0.5, rough: 0.1 });
const knobMat = M('#d9b45a', { metal: 0.9, rough: 0.3 });

function doorWallId(id: string) {
  const w = WALLS.find((wl) => wl.openings.some((o) => o.id === id))!;
  return w.id;
}

export function Doors() {
  const doors = useMemo(
    () =>
      DOORS.map((d) => {
        const op = WALLS.flatMap((w) => w.openings).find((o: Opening) => o.id === d.id)!;
        void op;
        const hingeX = d.axis === 'x' ? (d.hinge === 'start' ? d.x - d.width / 2 : d.x + d.width / 2) : d.x;
        const hingeZ = d.axis === 'z' ? (d.hinge === 'start' ? d.z - d.width / 2 : d.z + d.width / 2) : d.z;
        const base = d.axis === 'x' ? (d.hinge === 'start' ? 0 : Math.PI) : d.hinge === 'start' ? -Math.PI / 2 : Math.PI / 2;
        const g = new THREE.Group();
        g.position.set(hingeX, 0, hingeZ);
        g.rotation.y = base;
        const inner = new THREE.Group();
        g.add(inner);
        const w = d.width - 0.07;
        const leaf = new THREE.Mesh(unitBox, doorWood);
        leaf.scale.set(w, DOOR_H - 0.05, 0.05);
        leaf.position.set(w / 2 + 0.02, (DOOR_H - 0.05) / 2, 0);
        leaf.castShadow = true;
        inner.add(leaf);
        if (d.exterior) {
          const gl = new THREE.Mesh(unitBox, doorGlass);
          gl.scale.set(w * 0.5, 0.7, 0.06);
          gl.position.set(w / 2 + 0.02, 1.4, 0);
          inner.add(gl);
        }
        const knob = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), knobMat);
        knob.position.set(w - 0.06, 1.0, 0.045);
        inner.add(knob);
        const knob2 = knob.clone();
        knob2.position.z = -0.045;
        inner.add(knob2);
        // world direction of local +z after base rotation
        const lz = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), base);
        const wp = d.axis === 'x' ? new THREE.Vector3(0, 0, d.swing) : new THREE.Vector3(d.swing, 0, 0);
        const localSign = Math.sign(lz.dot(wp)) || 1;
        return { d, g, inner, localSign, wallId: doorWallId(d.id) };
      }),
    [],
  );

  useFrame(() => {
    for (const r of doors) {
      const open = sim.doorOpen[r.d.id] ?? 0;
      r.inner.rotation.y = -r.localSign * open * 1.75;
      const h = wallHeights[r.wallId] ?? WALL_H;
      const s = Math.min(1, h / DOOR_H);
      r.inner.scale.y = Math.max(0.001, s);
      r.g.visible = s > 0.06;
    }
  });
  return (
    <group name="doors">
      {doors.map((r) => (
        <primitive key={r.d.id} object={r.g} />
      ))}
    </group>
  );
}

/* ---------------------------------------------------------------- floors */

export function Floors() {
  const items = useMemo(
    () =>
      ROOMS.map((r) => {
        const w = r.x1 - r.x0;
        const d = r.z1 - r.z0;
        let map: THREE.Texture;
        let tile = 3;
        switch (r.floor) {
          case 'wood':
            map = tex.wood('#d9ae7a');
            tile = 3.2;
            break;
          case 'woodDark':
            map = tex.wood('#a9774c', 'wood-dark');
            tile = 3.2;
            break;
          case 'tile':
            map = r.id === 'bath' ? tex.tile('#dff0f4', '#bcdbe4', 'tileBath') : r.id === 'laundry' ? tex.tile('#e9eef0', '#cdd7db', 'tileL') : tex.tile('#f4efe3', '#dcd3bf', 'tileK');
            tile = 1.2;
            break;
          default:
            map = tex.concrete();
            tile = 2.5;
        }
        const mat = new THREE.MeshStandardMaterial({ map, roughness: r.floor === 'tile' ? 0.35 : 0.7 });
        return { r, geo: floorGeo(w, d, tile), mat };
      }),
    [],
  );
  useEffect(
    () => () => {
      items.forEach((i) => {
        i.geo.dispose();
        i.mat.dispose();
      });
    },
    [items],
  );
  return (
    <group name="floors">
      {items.map(({ r, geo, mat }) => (
        <mesh key={r.id} geometry={geo} material={mat} rotation-x={-Math.PI / 2} position={[(r.x0 + r.x1) / 2, 0.03, (r.z0 + r.z1) / 2]} receiveShadow />
      ))}
      <mesh position={[3, 0.012, 0]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[22.6, 10.6]} />
        <meshStandardMaterial color="#7d868b" roughness={0.9} />
      </mesh>
    </group>
  );
}

export const _unused = siteConfig;
