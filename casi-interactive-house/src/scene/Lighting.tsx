import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { getGame } from '../core/store';
import { qualitySettings } from '../core/quality';
import { roomAt, ROOMS } from '../world/layout';
import { sim } from '../sim/sim';
import { glassMat, lampBulb, lampShade, lightState } from './shared';

const DAY_SKY = new THREE.Color('#9fd6f2');
const DUSK_SKY = new THREE.Color('#f3a679');
const NIGHT_SKY = new THREE.Color('#0d1a2e');

const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

interface LightSpec {
  key: string;
  pos: [number, number, number];
  color: string;
  room?: string;
  base: number;
  dist: number;
}

const SPECS: LightSpec[] = [
  { key: 'living', pos: [-0.8, 2.3, 2.8], color: '#ffd9a8', room: 'living', base: 5.5, dist: 9 },
  { key: 'kitchen', pos: [4.2, 2.3, -2.2], color: '#fff0d0', room: 'kitchen', base: 5.5, dist: 9 },
  { key: 'master', pos: [-5.5, 2.3, -2.2], color: '#ffcf9a', room: 'master', base: 4.5, dist: 7 },
  { key: 'kid', pos: [-6.5, 2.3, 2.5], color: '#ffd9b0', room: 'kid', base: 4, dist: 6 },
  { key: 'bath', pos: [-1.2, 2.3, -2.4], color: '#e8f4ff', room: 'bath', base: 3.5, dist: 6 },
  { key: 'laundry', pos: [6, 2.3, 2.5], color: '#f2f6ff', room: 'laundry', base: 3.5, dist: 6 },
  { key: 'garage', pos: [11, 2.3, 0], color: '#e6efff', room: 'garage', base: 5, dist: 9 },
  { key: 'yard', pos: [4.7, 2.7, -9], color: '#ffe2a8', base: 9, dist: 14 },
  { key: 'front', pos: [4.4, 2.7, 9.5], color: '#ffe2a8', base: 9, dist: 14 },
];

export function Lighting() {
  const { scene } = useThree();
  const sun = useRef<THREE.DirectionalLight>(null);
  const hemi = useRef<THREE.HemisphereLight>(null);
  const amb = useRef<THREE.AmbientLight>(null);
  const lights = useRef<Array<THREE.PointLight | null>>([]);
  const sunMesh = useRef<THREE.Mesh>(null);
  const moonMesh = useRef<THREE.Mesh>(null);
  const stars = useRef<THREE.Points>(null);
  const quality = getGame().quality;
  const q = qualitySettings(quality);
  const specs = useMemo(() => SPECS.slice(0, q.pointLights), [q.pointLights]);
  const sky = useMemo(() => new THREE.Color(), []);
  const lv = useRef<number[]>(specs.map(() => 0));

  useEffect(() => {
    scene.background = sky.clone();
    scene.fog = new THREE.Fog('#9fd6f2', 140, 260);
  }, [scene, sky]);

  const starGeo = useMemo(() => {
    const n = 220;
    const p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const u = Math.random();
      const v = Math.random() * 0.9 + 0.1;
      const th = u * Math.PI * 2;
      const r = 200;
      p[i * 3] = Math.cos(th) * r * Math.sqrt(1 - v * v);
      p[i * 3 + 1] = v * r;
      p[i * 3 + 2] = Math.sin(th) * r * Math.sqrt(1 - v * v);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    return g;
  }, []);

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const hour = sim.hour;
    const phi = ((hour - 6) / 12) * Math.PI; // 0 at sunrise, pi at sunset
    const elev = Math.sin(phi); // sun elevation (-1..1)
    const sunUp = smooth(-0.08, 0.3, elev);
    const dark = 1 - smooth(-0.12, 0.28, elev);
    lightState.dark = dark;
    const dusk = smooth(-0.15, 0.1, elev) * (1 - smooth(0.1, 0.45, elev));

    // sky colour
    sky.copy(NIGHT_SKY).lerp(DAY_SKY, sunUp);
    if (dusk > 0) sky.lerp(DUSK_SKY, dusk * 0.7);
    (scene.background as THREE.Color).copy(sky);
    if (scene.fog) (scene.fog as THREE.Fog).color.copy(sky);

    // celestial light: sun by day, moon at night
    const light = sun.current;
    if (light) {
      const isDay = elev > -0.02;
      const az = phi; // sweep east (+x) to west (-x)
      const e = isDay ? Math.max(0.18, elev) : Math.max(0.3, -elev);
      const dist = 60;
      const hx = Math.cos(az) * (isDay ? 1 : -1);
      light.position.set(hx * dist * 0.8 + 3, e * dist * 0.75 + 6, 22 + (isDay ? 0 : -10));
      light.target.position.set(3, 0, 0);
      light.target.updateMatrixWorld();
      if (isDay) {
        light.color.set('#fff3dc').lerp(new THREE.Color('#ffb070'), dusk);
        light.intensity = 2.6 * sunUp + 0.3 * dusk;
      } else {
        light.color.set('#8fb0ff');
        light.intensity = 0.55 * smooth(-0.02, 0.4, -elev) + 0.18;
      }
      light.castShadow = q.shadows;
    }
    if (hemi.current) {
      hemi.current.intensity = 0.35 + 0.75 * sunUp;
      hemi.current.color.copy(sky).lerp(new THREE.Color('#ffffff'), 0.4);
      hemi.current.groundColor.set('#7a8a5a').lerp(new THREE.Color('#1e2733'), dark * 0.7);
    }
    if (amb.current) amb.current.intensity = 0.16 + 0.34 * sunUp;

    // sun and moon discs
    const sd = 150;
    if (sunMesh.current) {
      sunMesh.current.position.set(Math.cos(phi) * sd, Math.sin(phi) * sd * 0.6 + 4, -40);
      sunMesh.current.visible = elev > -0.12;
      ((sunMesh.current.material as THREE.MeshBasicMaterial).color as THREE.Color).set('#fff2b0').lerp(new THREE.Color('#ff9a4d'), dusk);
    }
    if (moonMesh.current) {
      moonMesh.current.position.set(-Math.cos(phi) * sd, -Math.sin(phi) * sd * 0.6 + 4, -40);
      moonMesh.current.visible = elev < 0.1;
    }
    if (stars.current) {
      (stars.current.material as THREE.PointsMaterial).opacity = Math.max(0, dark - 0.2) * 1.2;
      stars.current.visible = dark > 0.25;
    }

    // interior / exterior lights
    const night = hour >= 22.2 || hour < 6.4;
    const occupied: Record<string, boolean> = {};
    for (const a of sim.agents) {
      if (a.anim === 'sleep' || a.anim === 'petSleep') continue;
      occupied[roomAt(a.x, a.z)] = true;
    }
    specs.forEach((s, i) => {
      const L = lights.current[i];
      if (!L) return;
      let target = 0;
      if (s.room) {
        const on = night ? (occupied[s.room] ? 0.8 : 0) : 1;
        target = dark * on;
        if (s.room === 'garage' && !occupied.garage) target *= 0.4;
      } else {
        target = night ? dark * 0.35 : dark; // yard lamps stay on, dimmer late at night
      }
      lv.current[i] += (target - lv.current[i]) * Math.min(1, dt * 2.5);
      L.intensity = s.base * lv.current[i];
      L.visible = L.intensity > 0.02;
    });
    const glow = (dark * (night ? 0.25 : 0.9));
    lampShade.emissiveIntensity = 0.12 + glow * 0.95;
    lampBulb.emissiveIntensity = 0.1 + dark * 1.0;
    glassMat.emissiveIntensity = glow * 0.55;
    void state;
  });

  return (
    <>
      <ambientLight ref={amb} intensity={0.4} />
      <hemisphereLight ref={hemi} args={['#bfe3ff', '#7a8a5a', 0.9]} />
      <directionalLight
        ref={sun}
        intensity={2.4}
        castShadow={q.shadows}
        shadow-mapSize={[q.shadowMap, q.shadowMap]}
        shadow-camera-left={-30}
        shadow-camera-right={30}
        shadow-camera-top={26}
        shadow-camera-bottom={-26}
        shadow-camera-near={5}
        shadow-camera-far={160}
        shadow-bias={-0.0006}
        shadow-normalBias={0.03}
      />
      {specs.map((s, i) => (
        <pointLight key={s.key} ref={(r) => (lights.current[i] = r)} position={s.pos} color={s.color} intensity={0} distance={s.dist} decay={1.6} />
      ))}
      <mesh ref={sunMesh}>
        <sphereGeometry args={[7, 16, 12]} />
        <meshBasicMaterial color="#fff2b0" fog={false} />
      </mesh>
      <mesh ref={moonMesh}>
        <sphereGeometry args={[5, 16, 12]} />
        <meshBasicMaterial color="#e9eef9" fog={false} />
      </mesh>
      <points ref={stars} geometry={starGeo}>
        <pointsMaterial color="#ffffff" size={1.6} sizeAttenuation={false} transparent opacity={0} fog={false} depthWrite={false} />
      </points>
    </>
  );
}
void ROOMS;
