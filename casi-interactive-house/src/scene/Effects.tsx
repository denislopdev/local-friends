import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { APPLIANCE_BY_ID } from '../core/appliances';
import { getGame, useGame } from '../core/store';
import type { ApplianceId, BreakdownKind } from '../core/types';
import { siteConfig } from '../config/site.config';
import { qualitySettings } from '../core/quality';

type V3 = [number, number, number];

interface Emitter {
  n: number;
  rate: number;
  life: [number, number];
  size: [number, number];
  grow: number;
  colors: string[];
  origin: V3;
  spread: V3;
  vel: V3;
  velRand: V3;
  g: number;
  opacity: number;
  basic?: boolean;
}

interface Puddle {
  center: V3;
  r: number;
  color: string;
  opacity?: number;
}

interface Layout {
  emitters: Emitter[];
  puddle?: Puddle;
  ice?: { w: number; h: number; z: number; y: number };
  toast?: V3;
  flames?: V3[];
}

const L = (e: Partial<Emitter> & { colors: string[] }): Emitter => ({
  n: 28,
  rate: 10,
  life: [0.8, 1.4],
  size: [0.05, 0.09],
  grow: 1,
  origin: [0, 0, 0],
  spread: [0, 0, 0],
  vel: [0, 1, 0],
  velRand: [0.2, 0.2, 0.2],
  g: 0,
  opacity: 1,
  ...e,
});

const SMOKE = ['#6b6f73', '#8c9195', '#4d5155'];
const WATER = ['#7fd4ff', '#bfeaff', '#57b9f0'];

const LAYOUTS: Record<ApplianceId, Layout> = {
  washer: {
    emitters: [L({ n: 36, rate: 30, life: [0.7, 1.1], size: [0.04, 0.08], colors: WATER, origin: [0, 0.22, 0.36], spread: [0.3, 0.05, 0.02], vel: [0, 1.3, 1.5], velRand: [0.4, 0.3, 0.4], g: 5 })],
    puddle: { center: [0, 0.015, 0.95], r: 1.3, color: '#6cc7f5', opacity: 0.75 },
  },
  fridge: {
    emitters: [
      L({ n: 14, rate: 6, life: [0.7, 1.0], size: [0.03, 0.05], colors: ['#9fdcff', '#c8ecff'], origin: [0, 0.14, 0.44], spread: [0.35, 0, 0.02], vel: [0, 0, 0.1], velRand: [0.05, 0.05, 0.1], g: 5 }),
      L({ n: 10, rate: 3, life: [1.6, 2.4], size: [0.08, 0.14], grow: 2.4, colors: ['#ffffff', '#ffe9d6'], origin: [0, 1.1, 0.42], spread: [0.3, 0.3, 0.02], vel: [0, 0.3, 0.1], velRand: [0.1, 0.1, 0.1], opacity: 0.35 }),
    ],
    puddle: { center: [0, 0.015, 0.8], r: 0.75, color: '#8fd3f5', opacity: 0.7 },
  },
  garageFridge: {
    emitters: [
      L({ n: 14, rate: 6, life: [0.7, 1.0], size: [0.03, 0.05], colors: ['#9fdcff', '#c8ecff'], origin: [0, 0.14, 0.44], spread: [0.35, 0, 0.02], vel: [0, 0, 0.1], velRand: [0.05, 0.05, 0.1], g: 5 }),
      L({ n: 10, rate: 3, life: [1.6, 2.4], size: [0.08, 0.14], grow: 2.4, colors: ['#ffffff', '#ffe9d6'], origin: [0, 1.1, 0.42], spread: [0.3, 0.3, 0.02], vel: [0, 0.3, 0.1], velRand: [0.1, 0.1, 0.1], opacity: 0.35 }),
    ],
    puddle: { center: [0, 0.015, 0.8], r: 0.75, color: '#8fd3f5', opacity: 0.7 },
  },
  freezer: {
    emitters: [L({ n: 18, rate: 9, life: [1.4, 2.2], size: [0.1, 0.16], grow: 2.4, colors: ['#e6fbff', '#cdeffc'], origin: [0, 0.15, 0.45], spread: [0.35, 0, 0.05], vel: [0, 0.0, 0.3], velRand: [0.1, 0.05, 0.1], g: 0.2, opacity: 0.45 })],
    ice: { w: 0.8, h: 1.7, z: 0.4, y: 0 },
    puddle: { center: [0, 0.012, 0.65], r: 0.55, color: '#dff6ff', opacity: 0.8 },
  },
  garageFreezer: {
    emitters: [L({ n: 18, rate: 9, life: [1.4, 2.2], size: [0.1, 0.16], grow: 2.4, colors: ['#e6fbff', '#cdeffc'], origin: [0, 0.8, 0.4], spread: [0.5, 0, 0.05], vel: [0, 0.1, 0.3], velRand: [0.1, 0.05, 0.1], g: 0.2, opacity: 0.45 })],
    ice: { w: 1.1, h: 0.8, z: 0.36, y: 0 },
    puddle: { center: [0, 0.012, 0.7], r: 0.6, color: '#dff6ff', opacity: 0.8 },
  },
  oven: {
    emitters: [L({ n: 26, rate: 13, life: [1.6, 2.4], size: [0.1, 0.15], grow: 3, colors: SMOKE, origin: [0, 1.28, 0.38], spread: [0.2, 0, 0.04], vel: [0, 0.55, 0.15], velRand: [0.1, 0.1, 0.1], opacity: 0.55 })],
  },
  hood: {
    emitters: [L({ n: 26, rate: 12, life: [1.8, 2.6], size: [0.1, 0.16], grow: 3, colors: SMOKE, origin: [0, -0.05, 0.2], spread: [0.3, 0, 0.1], vel: [0, 0.18, 0.12], velRand: [0.15, 0.05, 0.1], opacity: 0.5 })],
  },
  dishwasher: {
    emitters: [L({ n: 34, rate: 18, life: [2.2, 3.2], size: [0.07, 0.15], grow: 1.3, colors: ['#ffffff', '#e6f6ff', '#d4efff'], origin: [0, 0.4, 0.4], spread: [0.25, 0.2, 0.04], vel: [0, 0.25, 0.55], velRand: [0.18, 0.15, 0.18], g: 0.5, opacity: 0.92 })],
    puddle: { center: [0, 0.03, 0.85], r: 1.1, color: '#f3fbff', opacity: 0.9 },
  },
  dryer: {
    emitters: [L({ n: 20, rate: 8, life: [1.1, 1.6], size: [0.04, 0.08], grow: 1.5, colors: ['#e8e1d4', '#cfc6b6', '#f4efe6'], origin: [0, 0.5, 0.36], spread: [0.25, 0.2, 0.02], vel: [0, 0.8, 0.6], velRand: [0.4, 0.3, 0.3], g: 1.8, opacity: 0.9 })],
  },
  microwave: {
    emitters: [L({ n: 36, rate: 50, life: [0.25, 0.45], size: [0.014, 0.03], grow: 0.6, colors: ['#ffd25a', '#ff9a3d', '#fff3b0'], origin: [0, 0.15, 0.1], spread: [0.14, 0.08, 0.05], vel: [0, 0.5, 1.0], velRand: [1.3, 1.0, 1.0], g: 4, opacity: 1, basic: true })],
  },
  toaster: {
    emitters: [L({ n: 16, rate: 6, life: [1.2, 1.8], size: [0.05, 0.09], grow: 2.6, colors: SMOKE, origin: [0, 0.2, 0], spread: [0.08, 0, 0.03], vel: [0, 0.5, 0], velRand: [0.1, 0.1, 0.1], opacity: 0.5 })],
    toast: [0, 0.2, 0],
  },
  cooktop: {
    emitters: [L({ n: 16, rate: 6, life: [1.2, 1.8], size: [0.06, 0.1], grow: 2.6, colors: SMOKE, origin: [0, 0.18, 0], spread: [0.3, 0, 0.2], vel: [0, 0.6, 0], velRand: [0.1, 0.1, 0.1], opacity: 0.5 })],
    flames: [
      [-0.22, 0.05, -0.14],
      [0.22, 0.05, -0.14],
      [-0.22, 0.05, 0.14],
      [0.22, 0.05, 0.14],
    ],
  },
  coffee: {
    emitters: [
      L({ n: 28, rate: 28, life: [0.6, 0.9], size: [0.025, 0.045], colors: ['#6b3f22', '#8a5430', '#5a3219'], origin: [0, 0.26, 0.12], spread: [0.02, 0, 0.02], vel: [0, 0.9, 0.9], velRand: [0.5, 0.3, 0.5], g: 6 }),
      L({ n: 10, rate: 4, life: [1.2, 1.8], size: [0.05, 0.09], grow: 2.2, colors: ['#ffffff'], origin: [0, 0.3, 0.1], spread: [0.05, 0, 0.05], vel: [0, 0.4, 0], velRand: [0.05, 0.05, 0.05], opacity: 0.3 }),
    ],
    puddle: { center: [0, 0.01, 0.2], r: 0.4, color: '#6b3f22', opacity: 0.9 },
  },
};

const sphere = new THREE.IcosahedronGeometry(1, 1);
const tmp = new THREE.Object3D();
const col = new THREE.Color();

function ParticleSystem({ em, intensityRef, quality, sparkle }: { em: Emitter; intensityRef: { current: number }; quality: number; sparkle?: boolean }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const n = Math.max(6, Math.min(em.n, quality));
  const data = useMemo(
    () => ({
      pos: new Float32Array(n * 3),
      vel: new Float32Array(n * 3),
      age: new Float32Array(n).fill(999),
      life: new Float32Array(n).fill(1),
      size: new Float32Array(n),
      acc: 0,
      cursor: 0,
    }),
    [n],
  );
  const mat = useMemo(() => {
    const m = em.basic
      ? new THREE.MeshBasicMaterial({ transparent: em.opacity < 1, opacity: em.opacity })
      : new THREE.MeshLambertMaterial({ transparent: em.opacity < 1, opacity: em.opacity, depthWrite: em.opacity >= 0.9 });
    return m;
  }, [em]);
  const geo = sphere;

  useEffect(() => {
    const im = mesh.current;
    if (!im) return;
    for (let i = 0; i < n; i++) {
      col.set(em.colors[i % em.colors.length]);
      im.setColorAt(i, col);
      tmp.scale.setScalar(0);
      tmp.updateMatrix();
      im.setMatrixAt(i, tmp.matrix);
    }
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.instanceMatrix.needsUpdate = true;
    im.frustumCulled = false;
  }, [em, n]);

  useFrame((_s, rawDt) => {
    const im = mesh.current;
    if (!im) return;
    if (getGame().speedMode === 'pause') return;
    const dt = Math.min(rawDt, 0.05) * (getGame().speedMode === 'fast' ? 1.6 : 1);
    const inten = intensityRef.current;
    data.acc += em.rate * inten * dt;
    while (data.acc >= 1) {
      data.acc -= 1;
      const i = data.cursor++ % n;
      const r = () => Math.random() * 2 - 1;
      data.pos[i * 3] = em.origin[0] + r() * em.spread[0];
      data.pos[i * 3 + 1] = em.origin[1] + r() * em.spread[1];
      data.pos[i * 3 + 2] = em.origin[2] + r() * em.spread[2];
      data.vel[i * 3] = em.vel[0] + r() * em.velRand[0];
      data.vel[i * 3 + 1] = em.vel[1] + r() * em.velRand[1];
      data.vel[i * 3 + 2] = em.vel[2] + r() * em.velRand[2];
      data.age[i] = 0;
      data.life[i] = em.life[0] + Math.random() * (em.life[1] - em.life[0]);
      data.size[i] = em.size[0] + Math.random() * (em.size[1] - em.size[0]);
    }
    for (let i = 0; i < n; i++) {
      const a = (data.age[i] += dt);
      const L = data.life[i];
      if (a >= L) {
        tmp.scale.setScalar(0);
      } else {
        data.vel[i * 3 + 1] -= em.g * dt;
        data.pos[i * 3] += data.vel[i * 3] * dt;
        data.pos[i * 3 + 1] += data.vel[i * 3 + 1] * dt;
        data.pos[i * 3 + 2] += data.vel[i * 3 + 2] * dt;
        if (data.pos[i * 3 + 1] < 0.02 && em.g > 0) {
          data.pos[i * 3 + 1] = 0.02;
          data.vel[i * 3 + 1] *= -0.15;
        }
        const k = a / L;
        const grow = 1 + (em.grow - 1) * k;
        const fade = k > 0.7 ? 1 - (k - 0.7) / 0.3 : Math.min(1, k * 8);
        tmp.position.set(data.pos[i * 3], data.pos[i * 3 + 1], data.pos[i * 3 + 2]);
        tmp.scale.setScalar(data.size[i] * grow * fade);
      }
      tmp.updateMatrix();
      im.setMatrixAt(i, tmp.matrix);
      if (a >= L) {
        // keep position valid for next spawn
      } else if (tmp.position) {
        /* matrix already set */
      }
    }
    im.instanceMatrix.needsUpdate = true;
  });
  void sparkle;
  return <instancedMesh ref={mesh} args={[geo, mat, n]} castShadow={false} receiveShadow={false} />;
}

function PuddleMesh({ p, ageRef, intensityRef }: { p: Puddle; ageRef: { current: number }; intensityRef: { current: number } }) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame((_s, dt) => {
    const m = ref.current;
    if (!m) return;
    const speed = getGame().speedMode === 'pause' ? 0 : 1;
    ageRef.current += dt * speed;
    const grow = 1 - Math.exp(-ageRef.current * 0.45);
    const r = Math.max(0.01, p.r * grow * (0.25 + 0.75 * intensityRef.current));
    m.scale.set(r, r * 0.8, 1);
    m.visible = intensityRef.current > 0.01;
  });
  return (
    <mesh ref={ref} position={p.center} rotation-x={-Math.PI / 2} renderOrder={2}>
      <circleGeometry args={[1, 28]} />
      <meshBasicMaterial color={p.color} transparent opacity={p.opacity ?? 0.7} depthWrite={false} polygonOffset polygonOffsetFactor={-2} />
    </mesh>
  );
}

function IceCrystals({ cfg, size, ageRef, intensityRef, count }: { cfg: NonNullable<Layout['ice']>; size: V3; ageRef: { current: number }; intensityRef: { current: number }; count: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const data = useMemo(() => {
    const a: Array<{ x: number; y: number; z: number; s: number; rx: number; ry: number; delay: number }> = [];
    for (let i = 0; i < count; i++) {
      a.push({
        x: (Math.random() - 0.5) * cfg.w,
        y: 0.1 + Math.random() * (cfg.h - 0.1),
        z: cfg.z + Math.random() * 0.1,
        s: 0.04 + Math.random() * 0.08,
        rx: Math.random() * 3,
        ry: Math.random() * 3,
        delay: Math.random() * 6,
      });
    }
    return a;
  }, [cfg, count]);
  const geo = useMemo(() => new THREE.OctahedronGeometry(1, 0), []);
  useFrame(() => {
    const im = ref.current;
    if (!im) return;
    const age = ageRef.current;
    const inten = intensityRef.current;
    data.forEach((d, i) => {
      const k = Math.max(0, Math.min(1, (age - d.delay * 0.45) * 0.7)) * inten;
      tmp.position.set(d.x, d.y, d.z);
      tmp.rotation.set(d.rx, d.ry, 0);
      tmp.scale.set(d.s * k, d.s * 1.8 * k, d.s * k);
      tmp.updateMatrix();
      im.setMatrixAt(i, tmp.matrix);
    });
    im.instanceMatrix.needsUpdate = true;
  });
  void size;
  return (
    <instancedMesh ref={ref} args={[geo, undefined, count]} frustumCulled={false}>
      <meshStandardMaterial color="#bfeaff" emissive="#7fd0ff" emissiveIntensity={0.35} roughness={0.15} transparent opacity={0.85} flatShading />
    </instancedMesh>
  );
}

function FlyingToast({ origin, intensityRef }: { origin: V3; intensityRef: { current: number } }) {
  const ref = useRef<THREE.Mesh>(null);
  const t = useRef(0);
  useFrame((_s, rawDt) => {
    const m = ref.current;
    if (!m) return;
    if (getGame().speedMode === 'pause') return;
    t.current += Math.min(rawDt, 0.05);
    const period = 1.7;
    const k = (t.current % period) / period;
    const h = 4 * k * (1 - k) * 1.5;
    m.position.set(origin[0] + Math.sin(k * 3) * 0.05, origin[1] + 0.06 + h, origin[2] + k * 0.25);
    m.rotation.set(k * 9, k * 5, k * 7);
    m.visible = intensityRef.current > 0.05;
  });
  return (
    <mesh ref={ref}>
      <boxGeometry args={[0.14, 0.14, 0.025]} />
      <meshStandardMaterial color="#2c1c12" roughness={0.9} />
    </mesh>
  );
}

function Flames({ pos, intensityRef }: { pos: V3[]; intensityRef: { current: number } }) {
  const refs = useRef<Array<THREE.Mesh | null>>([]);
  useFrame((s) => {
    const t = s.clock.elapsedTime;
    refs.current.forEach((m, i) => {
      if (!m) return;
      const f = intensityRef.current;
      const s1 = (0.7 + Math.sin(t * 14 + i * 2) * 0.25 + Math.sin(t * 23 + i) * 0.12) * f;
      m.scale.set(0.7 * s1 + 0.01, 1.2 * s1 + 0.01, 0.7 * s1 + 0.01);
    });
  });
  return (
    <>
      {pos.map((p, i) => (
        <mesh key={i} position={[p[0], p[1] + 0.07, p[2]]} ref={(r) => (refs.current[i] = r)}>
          <coneGeometry args={[0.06, 0.16, 7]} />
          <meshBasicMaterial color={i % 2 ? '#ffb23a' : '#ff6a1a'} transparent opacity={0.92} />
        </mesh>
      ))}
    </>
  );
}

export function ApplianceEffects({ id, size }: { id: ApplianceId; size: V3 }) {
  const state = useGame((s) => s.appl[id].state);
  const quality = useGame((s) => s.quality);
  const broken = state === 'broken' || state === 'awaiting' || state === 'repairing';
  const fixed = state === 'fixed';
  const cfg = LAYOUTS[id];
  const q = qualitySettings(quality);
  const intensity = useRef(0);
  const age = useRef(0);
  const full = useRef(true);
  const sparkleRef = useRef(0);

  useFrame((_s, rawDt) => {
    const g = getGame();
    const a = g.appl[id];
    const dt = Math.min(rawDt, 0.05);
    let target = 0;
    if (a.state === 'broken' || a.state === 'awaiting') target = 1;
    else if (a.state === 'repairing') target = Math.max(0.05, 1 - a.progress);
    if (target > 0 && intensity.current === 0) age.current = 0;
    intensity.current += (target - intensity.current) * Math.min(1, dt * (target === 0 ? 3 : 6));
    if (intensity.current < 0.004) intensity.current = 0;
    // concurrency cap: only the N earliest broken appliances get the full particle show
    const cap = Math.min(siteConfig.game.maxActiveEffects, q.effectCap);
    const list = (Object.keys(g.appl) as ApplianceId[])
      .filter((k) => ['broken', 'awaiting', 'repairing'].includes(g.appl[k].state))
      .sort((x, y) => (y === g.selected ? 1 : 0) - (x === g.selected ? 1 : 0) || g.appl[x].since - g.appl[y].since);
    full.current = list.indexOf(id) < cap;
    sparkleRef.current = a.state === 'fixed' ? Math.max(0, 1 - (performance.now() - a.since) / 1800) : 0;
  });

  const active = broken || fixed || intensity.current > 0;
  const kind: BreakdownKind = APPLIANCE_BY_ID[id].breakdown;
  void kind;
  const [, force] = [0, 0];
  void force;
  if (!active) return null;
  return (
    <group name={`fx-${id}`}>
      {cfg.puddle && <PuddleMesh p={cfg.puddle} ageRef={age} intensityRef={intensity} />}
      <FullFx cfg={cfg} fullRef={full} intensity={intensity} age={age} size={size} q={q.particles} id={id} />
      {fixed && <Sparkle intensityRef={sparkleRef} origin={[0, size[1] * 0.6, 0.3]} q={q.particles} />}
    </group>
  );
}

function FullFx({ cfg, fullRef, intensity, age, size, q, id }: { cfg: Layout; fullRef: { current: boolean }; intensity: { current: number }; age: { current: number }; size: V3; q: number; id: ApplianceId }) {
  const gate = useRef({ current: 0 });
  const grp = useRef<THREE.Group>(null);
  useFrame(() => {
    gate.current.current = fullRef.current ? intensity.current : 0;
    if (grp.current) grp.current.visible = fullRef.current;
  });
  void id;
  return (
    <group ref={grp}>
      {cfg.emitters.map((e, i) => (
        <ParticleSystem key={i} em={e} intensityRef={gate.current} quality={q} />
      ))}
      {cfg.ice && <IceCrystals cfg={cfg.ice} size={size} ageRef={age} intensityRef={gate.current} count={Math.round(q * 1.2)} />}
      {cfg.toast && <FlyingToast origin={cfg.toast} intensityRef={gate.current} />}
      {cfg.flames && <Flames pos={cfg.flames} intensityRef={gate.current} />}
    </group>
  );
}

const SPARK_EM: Emitter = L({ n: 30, rate: 60, life: [0.7, 1.2], size: [0.03, 0.06], colors: ['#ffe066', '#7be08a', '#ffffff', '#ff9ec4'], vel: [0, 1.6, 0], velRand: [1.1, 0.8, 1.1], g: 2.5, basic: true, spread: [0.15, 0.1, 0.1] });

function Sparkle({ intensityRef, origin, q }: { intensityRef: { current: number }; origin: V3; q: number }) {
  const em = useMemo(() => ({ ...SPARK_EM, origin }), [origin]);
  return <ParticleSystem em={em} intensityRef={intensityRef} quality={q} sparkle />;
}
