import { Suspense, useEffect, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useGame, getGame } from '../core/store';
import { qualitySettings } from '../core/quality';
import { sim } from '../sim/sim';
import { actions } from '../sim/actions';
import { CameraRig } from './CameraRig';
import { Characters } from './Characters';
import { Furniture } from './Furniture';
import { Doors, Floors, Walls } from './House';
import { Lighting } from './Lighting';
import { Clouds, Fences, Ground, Patches, Pool } from './Outdoors';
import { snapshotBridge } from './snapshot';
import { VanView } from './Van';

function SimDriver() {
  useFrame((_s, dt) => {
    sim.update(dt);
  });
  return null;
}

function Bridge() {
  const { gl, scene, camera } = useThree();
  const frames = useRef(0);
  useEffect(() => {
    snapshotBridge.attach({ gl, scene, camera });
    const el = gl.domElement;
    const lost = (e: Event) => {
      e.preventDefault();
      useGame.getState().set({ contextLost: true });
    };
    const restored = () => useGame.getState().set({ contextLost: false });
    el.addEventListener('webglcontextlost', lost);
    el.addEventListener('webglcontextrestored', restored);
    return () => {
      snapshotBridge.attach(null);
      el.removeEventListener('webglcontextlost', lost);
      el.removeEventListener('webglcontextrestored', restored);
    };
  }, [gl, scene, camera]);
  useFrame(() => {
    frames.current++;
    if (frames.current === 4) useGame.getState().set({ ready: true, loadProgress: 1, loadLabel: 'Ready' });
  });
  return null;
}

/** Drops the quality level when the frame rate stays low (auto mode only). */
function QualityMonitor() {
  const { gl, scene } = useThree();
  const acc = useRef({ t: 0, n: 0, bad: 0 });
  const pinned = new URLSearchParams(location.search).has('quality');
  useFrame((_s, dt) => {
    if (pinned) return;
    const g = getGame();
    if (g.qualityPref !== 'auto' || !g.ready || document.hidden) return;
    const a = acc.current;
    a.t += dt;
    a.n++;
    if (a.t >= 3) {
      const fps = a.n / a.t;
      a.bad = fps < 24 ? a.bad + 1 : 0;
      a.t = 0;
      a.n = 0;
      if (a.bad >= 2 && g.quality !== 'low') {
        const next = g.quality === 'high' ? 'medium' : 'low';
        g.set({ quality: next });
        g.toast(`Graphics quality lowered to ${next} for smoother play.`, 'info');
        a.bad = 0;
      }
    }
  });
  const quality = useGame((s) => s.quality);
  useEffect(() => {
    const q = qualitySettings(quality);
    gl.setPixelRatio(q.dpr);
    gl.shadowMap.enabled = q.shadows;
    scene.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
      if (!m) return;
      (Array.isArray(m) ? m : [m]).forEach((x) => (x.needsUpdate = true));
    });
  }, [quality, gl, scene]);
  return null;
}

export default function Scene() {
  const quality = useGame((s) => s.quality);
  const q = qualitySettings(quality);
  return (
    <Canvas
      key={q.antialias ? 'aa' : 'noaa'}
      shadows={q.shadows ? 'soft' : false}
      dpr={q.dpr}
      camera={{ fov: 30, near: 0.5, far: 600, position: [40, 40, 40] }}
      gl={{ antialias: q.antialias, powerPreference: 'high-performance', preserveDrawingBuffer: new URLSearchParams(location.search).has('debug') }}
      onPointerMissed={() => actions.select(null, false)}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
        gl.outputColorSpace = THREE.SRGBColorSpace;
      }}
      style={{ touchAction: 'none' }}
    >
      <Suspense fallback={null}>
        <Lighting />
        <Ground />
        <Patches />
        <Pool />
        <Fences />
        <Clouds />
        <Floors />
        <Walls />
        <Doors />
        <Furniture />
        <Characters />
        <VanView />
        <CameraRig />
        <SimDriver />
        <Bridge />
        <QualityMonitor />
      </Suspense>
    </Canvas>
  );
}
