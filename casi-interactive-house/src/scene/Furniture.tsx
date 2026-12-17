import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { buildModel } from '../assets/registry';
import { APPLIANCE_BY_ID } from '../core/appliances';
import { getGame, useGame } from '../core/store';
import type { ApplianceId } from '../core/types';
import { FURNITURE, SCENERY, type FurnitureDef } from '../world/layout';
import { sim } from '../sim/sim';
import { actions } from '../sim/actions';
import { ApplianceEffects } from './Effects';
import { lampShade, lampBulb } from './shared';

const freeze = (o: THREE.Object3D) => {
  o.updateMatrix();
  o.traverse((c) => {
    c.matrixAutoUpdate = false;
    c.updateMatrix();
  });
};

export const applianceInfo: Partial<Record<ApplianceId, { pos: THREE.Vector3; top: number; yaw: number; center: THREE.Vector3 }>> = {};

function StaticModel({ def }: { def: FurnitureDef }) {
  const m = useMemo(() => {
    const r = buildModel(def.model, def.opts);
    r.root.position.set(def.pos[0], def.y ?? 0, def.pos[1]);
    r.root.rotation.y = def.rot ?? 0;
    if (def.scale) r.root.scale.setScalar(def.scale);
    r.root.updateMatrixWorld(true);
    return r;
  }, [def]);
  const screen = m.parts.screen as THREE.Mesh | undefined;
  useEffect(() => {
    if (!screen) {
      freeze(m.root);
    } else {
      m.root.updateMatrixWorld(true);
    }
  }, [m, screen]);
  useFrame((s) => {
    if (!screen) return;
    const watching = sim.agents.some((a) => a.anim === 'tv' && a.mode === 'doing');
    const mat = screen.material as THREE.MeshStandardMaterial;
    if (watching) {
      const t = s.clock.elapsedTime;
      mat.emissive.setHSL((t * 0.12) % 1, 0.55, 0.5);
      mat.emissiveIntensity = 0.7 + Math.sin(t * 4) * 0.15;
    } else mat.emissiveIntensity = 0;
  });
  return <primitive object={m.root} />;
}

const hlHover = new THREE.Color('#ffd27a');
const hlSelect = new THREE.Color('#5ee0ff');

const markerTex = (() => {
  const cache = new Map<string, THREE.CanvasTexture>();
  return (txt: string, bg: string) => {
    const k = txt + bg;
    let t = cache.get(k);
    if (!t) {
      const c = document.createElement('canvas');
      c.width = c.height = 128;
      const x = c.getContext('2d')!;
      x.fillStyle = bg;
      x.beginPath();
      x.arc(64, 64, 54, 0, Math.PI * 2);
      x.fill();
      x.strokeStyle = '#fff';
      x.lineWidth = 8;
      x.stroke();
      x.fillStyle = '#fff';
      x.font = '800 78px system-ui, sans-serif';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillText(txt, 64, 70);
      t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      cache.set(k, t);
    }
    return t;
  };
})();

function ApplianceView({ def }: { def: FurnitureDef }) {
  const id = def.appliance!;
  const meta = APPLIANCE_BY_ID[id];
  const grp = useRef<THREE.Group>(null);
  const model = useMemo(() => buildModel(def.model, def.opts), [def]);
  const mats = useMemo(() => {
    const list: Array<{ m: THREE.MeshStandardMaterial; e: THREE.Color; ei: number }> = [];
    const seen = new Map<THREE.Material, THREE.MeshStandardMaterial>();
    model.root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const src = mesh.material as THREE.MeshStandardMaterial;
      let c = seen.get(src);
      if (!c) {
        c = src.clone();
        seen.set(src, c);
        list.push({ m: c, e: c.emissive.clone(), ei: c.emissiveIntensity });
      }
      mesh.material = c;
    });
    return { list, map: seen };
  }, [model]);
  const marker = useMemo(() => {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: markerTex('!', '#e0392f'), transparent: true, depthTest: false }));
    m.scale.setScalar(0.5);
    m.renderOrder = 30;
    m.visible = false;
    return m;
  }, []);
  const bar = useMemo(() => {
    const g = new THREE.Group();
    const bg = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.12), new THREE.MeshBasicMaterial({ color: '#14323a', depthTest: false, transparent: true }));
    const fg = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.08), new THREE.MeshBasicMaterial({ color: '#52e08a', depthTest: false }));
    fg.position.z = 0.001;
    bg.renderOrder = 31;
    fg.renderOrder = 32;
    g.add(bg, fg);
    g.userData.fg = fg;
    g.visible = false;
    return g;
  }, []);
  const hl = useRef({ k: 0 });
  const anim = useRef({ door: 0, drum: 0, lid: 0, shake: 0, bread: 0 });
  const box = useMemo(() => {
    model.root.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(model.root);
    return b;
  }, [model]);

  useEffect(() => {
    const p = new THREE.Vector3(def.pos[0], def.y ?? 0, def.pos[1]);
    const rot = def.rot ?? 0;
    const size = box.getSize(new THREE.Vector3());
    applianceInfo[id] = { pos: p, top: (def.y ?? 0) + size.y, yaw: rot, center: new THREE.Vector3(def.pos[0], (def.y ?? 0) + size.y * 0.55, def.pos[1]) };
    marker.position.set(0, size.y + 0.45, 0);
    bar.position.set(0, size.y + 0.3, 0);
  }, [def, id, box, marker, bar]);

  useEffect(
    () => () => {
      mats.list.forEach((x) => x.m.dispose());
    },
    [mats],
  );

  const size = useMemo(() => box.getSize(new THREE.Vector3()), [box]);

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const g = getGame();
    const a = g.appl[id];
    const t = state.clock.elapsedTime;
    const hovered = g.hovered === id;
    const selected = g.selected === id;
    const targetK = selected ? 0.5 + Math.sin(t * 4) * 0.12 : hovered ? 0.3 : 0;
    hl.current.k += (targetK - hl.current.k) * Math.min(1, dt * 12);
    const k = hl.current.k;
    const col = selected ? hlSelect : hlHover;
    const paused = g.speedMode === 'pause';
    const inUse = a.state === 'inUse';
    const broken = a.state === 'broken' || a.state === 'awaiting';
    for (const x of mats.list) {
      if (k > 0.002) {
        x.m.emissive.copy(x.e).lerp(col, 0.0).add(col.clone().multiplyScalar(k * 0.45));
        x.m.emissiveIntensity = Math.max(x.ei, 1);
      } else {
        x.m.emissive.copy(x.e);
        x.m.emissiveIntensity = x.ei;
      }
    }
    const P = model.parts;
    const st = anim.current;
    const sm = (cur: number, target: number, sp = 8) => cur + (target - cur) * Math.min(1, dt * sp);
    if (!paused) {
      switch (meta.type) {
        case 'refrigerator':
        case 'freezer':
          if (P.door) {
            st.door = sm(st.door, inUse ? 1 : 0, 5);
            P.door.rotation.y = -st.door * 1.55;
          }
          if (P.lid) {
            st.lid = sm(st.lid, inUse ? 1 : 0, 5);
            P.lid.rotation.x = -st.lid * 1.3;
          }
          break;
        case 'oven':
          st.door = sm(st.door, inUse ? 1 : 0, 5);
          if (P.door) P.door.rotation.x = st.door * 1.45;
          break;
        case 'dishwasher':
          st.door = sm(st.door, inUse ? 1 : 0, 5);
          if (P.door) P.door.rotation.x = st.door * 1.25;
          break;
        case 'microwave':
          st.door = sm(st.door, inUse ? 1 : 0, 6);
          if (P.door) P.door.rotation.y = -st.door * 1.7;
          if (P.glass) (P.glass as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>).material.emissiveIntensity = inUse && st.door < 0.2 ? 0.9 : broken ? 0.5 + Math.random() * 0.8 : 0;
          break;
        case 'washer':
          if (P.drum) {
            st.drum += inUse ? dt * 9 : broken ? 0 : 0;
            P.drum.rotation.z = st.drum;
          }
          if (inUse && P.drum) st.shake = sm(st.shake, 1, 5);
          else st.shake = sm(st.shake, 0, 8);
          if (grp.current) grp.current.rotation.z = Math.sin(t * 40) * 0.006 * st.shake;
          break;
        case 'dryer':
          if (P.drum) {
            st.drum += inUse ? dt * 6 : 0;
            P.drum.rotation.z = st.drum;
          }
          st.shake = sm(st.shake, broken ? 1 : 0, 6);
          if (grp.current) grp.current.rotation.z = Math.sin(t * 38) * 0.012 * st.shake;
          break;
        case 'toaster':
          st.bread = sm(st.bread, inUse ? 1 : 0, 6);
          if (P.bread) {
            P.bread.position.y = 0.12 + st.bread * 0.08;
            P.bread.visible = !broken;
          }
          break;
        case 'cooktop': {
          const hot = inUse || (broken && a.state !== 'repairing');
          for (const x of mats.list) if (x.m.color.getHexString() === '3a4248') x.m.emissive.set(hot ? '#ff4d1a' : '#000000').multiplyScalar(hot ? 0.7 + Math.sin(t * 8) * 0.2 : 0);
          if (P.pot) P.pot.visible = true;
          break;
        }
        default:
          break;
      }
    }
    // marker
    const showMarker = broken || a.state === 'repairing';
    marker.visible = showMarker && !selected;
    if (marker.visible) {
      (marker.material as THREE.SpriteMaterial).map = markerTex(a.state === 'awaiting' ? '...' : a.state === 'repairing' ? '*' : '!', a.state === 'awaiting' ? '#e6a31a' : a.state === 'repairing' ? '#2c8fdc' : '#e0392f');
      const s = 0.45 + Math.sin(t * 6) * 0.04;
      marker.scale.setScalar(s);
    }
    bar.visible = a.state === 'repairing';
    if (bar.visible) {
      const fg = bar.userData.fg as THREE.Mesh;
      fg.scale.x = Math.max(0.01, a.progress);
      fg.position.x = -0.38 + 0.38 * a.progress;
      bar.quaternion.copy(state.camera.quaternion);
    }
  });

  return (
    <group
      ref={grp}
      position={[def.pos[0], def.y ?? 0, def.pos[1]]}
      rotation={[0, def.rot ?? 0, 0]}
      onPointerOver={(e) => {
        e.stopPropagation();
        useGame.setState({ hovered: id });
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        if (getGame().hovered === id) useGame.setState({ hovered: null });
        document.body.style.cursor = '';
      }}
      onClick={(e) => {
        e.stopPropagation();
        actions.select(id);
      }}
    >
      <primitive object={model.root} />
      <primitive object={marker} />
      <primitive object={bar} />
      <ApplianceEffects id={id} size={[size.x, size.y, size.z]} />
    </group>
  );
}

export function Furniture() {
  return (
    <group name="furniture">
      {FURNITURE.map((f) => (f.appliance ? <ApplianceView key={f.id} def={f} /> : <StaticModel key={f.id} def={f} />))}
      {SCENERY.map((s, i) => (
        <StaticModel key={`sc${i}`} def={{ id: `sc${i}`, model: s.model, pos: s.pos, rot: s.rot, scale: s.scale, opts: s.opts }} />
      ))}
    </group>
  );
}

useGame.subscribe(() => undefined);
void lampShade;
void lampBulb;
