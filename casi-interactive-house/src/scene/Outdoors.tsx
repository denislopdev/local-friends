import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { M } from '../assets/kit';
import { tex } from '../assets/textures';
import { FENCES, GROUND_PATCHES, LOT, POOL } from '../world/layout';
import { useGame } from '../core/store';

export function Ground() {
  const { geo, mats } = useMemo(() => {
    const shape = new THREE.Shape();
    // shape y = -world z
    shape.moveTo(LOT.x0, -LOT.z1);
    shape.lineTo(LOT.x1, -LOT.z1);
    shape.lineTo(LOT.x1, -LOT.z0);
    shape.lineTo(LOT.x0, -LOT.z0);
    shape.closePath();
    const hole = new THREE.Path();
    hole.moveTo(POOL.x0, -POOL.z1);
    hole.lineTo(POOL.x0, -POOL.z0);
    hole.lineTo(POOL.x1, -POOL.z0);
    hole.lineTo(POOL.x1, -POOL.z1);
    hole.closePath();
    shape.holes.push(hole);
    const g = new THREE.ExtrudeGeometry(shape, { depth: 0.6, bevelEnabled: false });
    const grass = tex.grass().clone();
    grass.repeat.set(1 / 5, 1 / 5);
    grass.needsUpdate = true;
    const top = new THREE.MeshStandardMaterial({ map: grass, roughness: 1 });
    const side = new THREE.MeshStandardMaterial({ color: '#6b4a32', roughness: 1 });
    return { geo: g, mats: [top, side] };
  }, []);
  useEffect(() => () => geo.dispose(), [geo]);
  return <mesh geometry={geo} material={mats} rotation-x={-Math.PI / 2} position={[0, -0.6, 0]} receiveShadow />;
}

const patchTex = {
  asphalt: () => tex.asphalt(),
  concrete: () => tex.concrete(),
  path: () => tex.pavers('#c9b9a0'),
  deck: () => tex.deck(),
  sidewalk: () => tex.pavers('#cfd2d4'),
  soil: () => tex.concrete(),
};

export function Patches() {
  const items = useMemo(() => {
    type R = { x0: number; x1: number; z0: number; z1: number };
    const out: Array<{ p: (typeof GROUND_PATCHES)[number]; r: R; mat: THREE.MeshStandardMaterial }> = [];
    for (const p of GROUND_PATCHES) {
      const rects: R[] = [];
      const hit = p.x0 < POOL.x1 && p.x1 > POOL.x0 && p.z0 < POOL.z1 && p.z1 > POOL.z0;
      if (hit) {
        rects.push({ x0: p.x0, x1: p.x1, z0: p.z0, z1: POOL.z0 });
        rects.push({ x0: p.x0, x1: p.x1, z0: POOL.z1, z1: p.z1 });
        rects.push({ x0: p.x0, x1: POOL.x0, z0: POOL.z0, z1: POOL.z1 });
        rects.push({ x0: POOL.x1, x1: p.x1, z0: POOL.z0, z1: POOL.z1 });
      } else rects.push(p);
      for (const r of rects) {
        const t = patchTex[p.mat]().clone();
        const size = p.mat === 'asphalt' ? 6 : p.mat === 'deck' ? 4 : 2.2;
        t.repeat.set((r.x1 - r.x0) / size, (r.z1 - r.z0) / size);
        t.offset.set(r.x0 / size, r.z0 / size);
        t.needsUpdate = true;
        out.push({ p, r, mat: new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 }) });
      }
    }
    return out;
  }, []);
  const dashes = useMemo(() => Array.from({ length: 24 }, (_, i) => -23 + i * 2), []);
  return (
    <group name="patches">
      {items.map(({ p, r, mat }, i) => (
        <mesh key={i} material={mat} rotation-x={-Math.PI / 2} position={[(r.x0 + r.x1) / 2, p.y, (r.z0 + r.z1) / 2]} receiveShadow renderOrder={1}>
          <planeGeometry args={[r.x1 - r.x0, r.z1 - r.z0]} />
        </mesh>
      ))}
      {dashes.map((x) => (
        <mesh key={x} rotation-x={-Math.PI / 2} position={[x + 1, 0.02, 16.1]}>
          <planeGeometry args={[1.2, 0.14]} />
          <meshStandardMaterial color="#f2c94c" />
        </mesh>
      ))}
      <mesh position={[0, 0.06, 13.05]}>
        <boxGeometry args={[48, 0.12, 0.18]} />
        <meshStandardMaterial color="#b8bcc0" />
      </mesh>
    </group>
  );
}

export function Pool() {
  const water = useRef<THREE.Mesh>(null);
  const caustics = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const x = c.getContext('2d')!;
    x.fillStyle = '#3cc6e8';
    x.fillRect(0, 0, 256, 256);
    x.strokeStyle = 'rgba(255,255,255,0.35)';
    x.lineWidth = 3;
    for (let i = 0; i < 22; i++) {
      x.beginPath();
      const cx = Math.random() * 256;
      const cy = Math.random() * 256;
      x.moveTo(cx, cy);
      x.bezierCurveTo(cx + 30, cy - 20, cx + 50, cy + 20, cx + 80, cy);
      x.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(3, 2);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  useFrame((s) => {
    if (!water.current) return;
    const m = water.current.material as THREE.MeshStandardMaterial;
    if (m.map) {
      m.map.offset.x = s.clock.elapsedTime * 0.02;
      m.map.offset.y = Math.sin(s.clock.elapsedTime * 0.3) * 0.05;
    }
  });
  const w = POOL.x1 - POOL.x0;
  const d = POOL.z1 - POOL.z0;
  const cx = (POOL.x0 + POOL.x1) / 2;
  const cz = (POOL.z0 + POOL.z1) / 2;
  const tile = M('#e7f5f8', { rough: 0.4 });
  return (
    <group>
      {/* basin */}
      <mesh position={[cx, -0.58, cz]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[w, d]} />
        <meshStandardMaterial color="#8fdcf0" roughness={0.5} />
      </mesh>
      <mesh position={[cx, -0.3, POOL.z0]} material={tile}>
        <boxGeometry args={[w, 0.6, 0.04]} />
      </mesh>
      <mesh position={[cx, -0.3, POOL.z1]} material={tile}>
        <boxGeometry args={[w, 0.6, 0.04]} />
      </mesh>
      <mesh position={[POOL.x0, -0.3, cz]} material={tile}>
        <boxGeometry args={[0.04, 0.6, d]} />
      </mesh>
      <mesh position={[POOL.x1, -0.3, cz]} material={tile}>
        <boxGeometry args={[0.04, 0.6, d]} />
      </mesh>
      {/* water */}
      <mesh ref={water} position={[cx, -0.09, cz]} rotation-x={-Math.PI / 2} renderOrder={3}>
        <planeGeometry args={[w, d]} />
        <meshStandardMaterial map={caustics} transparent opacity={0.78} roughness={0.1} metalness={0.2} emissive="#1d8fb0" emissiveIntensity={0.15} depthWrite={false} />
      </mesh>
      {/* coping */}
      {[
        [cx, POOL.z0 - 0.17, w + 0.7, 0.34],
        [cx, POOL.z1 + 0.17, w + 0.7, 0.34],
        [POOL.x0 - 0.17, cz, 0.34, d],
        [POOL.x1 + 0.17, cz, 0.34, d],
      ].map(([x, z, ww, dd], i) => (
        <mesh key={i} position={[x, 0.04, z]} castShadow receiveShadow>
          <boxGeometry args={[ww, 0.08, dd]} />
          <meshStandardMaterial color="#efe9dc" roughness={0.6} />
        </mesh>
      ))}
      {/* ladder */}
      <group position={[POOL.x1 - 0.5, 0, POOL.z1 + 0.05]}>
        {[-0.18, 0.18].map((x) => (
          <mesh key={x} position={[x, 0.3, 0]}>
            <cylinderGeometry args={[0.02, 0.02, 0.8, 6]} />
            <meshStandardMaterial color="#c9d1d6" metalness={0.9} roughness={0.2} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

export function Fences() {
  const boards = useMemo(() => {
    const list: Array<{ x: number; z: number; ry: number }> = [];
    for (const f of FENCES) {
      const len = Math.hypot(f.x1 - f.x0, f.z1 - f.z0);
      const n = Math.floor(len / 0.17);
      const ry = f.x0 === f.x1 ? Math.PI / 2 : 0;
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        list.push({ x: f.x0 + (f.x1 - f.x0) * t, z: f.z0 + (f.z1 - f.z0) * t, ry });
      }
    }
    return list;
  }, []);
  const ref = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const im = ref.current;
    if (!im) return;
    const o = new THREE.Object3D();
    boards.forEach((b, i) => {
      o.position.set(b.x, 0.7 + ((i * 37) % 5) * 0.012, b.z);
      o.rotation.set(0, b.ry, 0);
      o.scale.set(1, 1 + ((i * 13) % 4) * 0.015, 1);
      o.updateMatrix();
      im.setMatrixAt(i, o.matrix);
      im.setColorAt(i, new THREE.Color().setHSL(0.08, 0.38, 0.5 + ((i * 7) % 5) * 0.014));
    });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
  }, [boards]);
  return (
    <group name="fences">
      <instancedMesh ref={ref} args={[undefined, undefined, boards.length]} castShadow receiveShadow>
        <boxGeometry args={[0.15, 1.4, 0.05]} />
        <meshStandardMaterial roughness={0.8} />
      </instancedMesh>
      {FENCES.map((f, i) => {
        const len = Math.hypot(f.x1 - f.x0, f.z1 - f.z0);
        const alongX = f.x0 === f.x1 ? false : true;
        return [0.35, 1.05].map((y) => (
          <mesh key={`${i}-${y}`} position={[(f.x0 + f.x1) / 2, y, (f.z0 + f.z1) / 2 + (alongX ? 0.04 : 0)]} rotation-y={alongX ? 0 : Math.PI / 2} castShadow>
            <boxGeometry args={[len, 0.07, 0.04]} />
            <meshStandardMaterial color="#8a5a39" roughness={0.9} />
          </mesh>
        ));
      })}
    </group>
  );
}

/** Soft white clouds drifting slowly outside the diorama. */
export function Clouds() {
  const groupRef = useRef<THREE.Group>(null);
  const specs = useMemo(
    () => [
      { x: -40, y: 22, z: -20, s: 1.4 },
      { x: 20, y: 26, z: -34, s: 1.8 },
      { x: 42, y: 20, z: 10, s: 1.2 },
      { x: -28, y: 24, z: 34, s: 1.5 },
      { x: 0, y: 28, z: -50, s: 2 },
    ],
    [],
  );
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, transparent: true, opacity: 0.92, flatShading: true }), []);
  useFrame((s) => {
    const g = groupRef.current;
    if (!g) return;
    const t = s.clock.elapsedTime;
    g.children.forEach((c, i) => {
      c.position.x = specs[i].x + Math.sin(t * 0.02 + i) * 6;
    });
    const dark = useGame.getState().minutes;
    const h = (dark / 60) % 24;
    const night = h < 5.5 || h > 20;
    mat.color.set(night ? '#6c7a98' : '#ffffff');
  });
  return (
    <group ref={groupRef} name="clouds">
      {specs.map((c, i) => (
        <group key={i} position={[c.x, c.y, c.z]} scale={c.s}>
          {[
            [0, 0, 0, 3],
            [3, -0.3, 0.4, 2.4],
            [-3, -0.4, -0.3, 2.2],
            [1.2, 0.9, 0, 2.1],
          ].map(([x, y, z, r], j) => (
            <mesh key={j} position={[x, y, z]} material={mat}>
              <icosahedronGeometry args={[r, 1]} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}
