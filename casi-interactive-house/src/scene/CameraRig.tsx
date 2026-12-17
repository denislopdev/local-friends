import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import gsap from 'gsap';
import { cameraApi } from './cameraApi';
import { applianceInfo } from './Furniture';
import { APPLIANCE_BY_ID } from '../core/appliances';
import { useGame } from '../core/store';
import type { ApplianceId } from '../core/types';
import type { OrbitControls as OC } from 'three-stdlib';

const HOME_TARGET = new THREE.Vector3(3, 0.6, -0.5);
const HOME_AZ = THREE.MathUtils.degToRad(38);
const HOME_POLAR = THREE.MathUtils.degToRad(56);
const BOUNDS = { x: [-26, 26], z: [-20, 22] };

function homeDistance(aspect: number): number {
  // Perspective FOV is 30deg vertical; the diorama spans about 38 x 26 m on the ground.
  const vfov = THREE.MathUtils.degToRad(30);
  const hfov = 2 * Math.atan(Math.tan(vfov / 2) * aspect);
  const needV = 21 / Math.tan(vfov / 2);
  const needH = 24 / Math.tan(hfov / 2);
  return Math.max(46, Math.min(needV, 120), Math.min(needH, 130));
}

export function CameraRig() {
  const { camera, size, gl } = useThree();
  const controls = useRef<OC>(null);
  const tween = useRef<gsap.core.Tween | null>(null);
  const aspect = size.width / size.height;
  const home = useRef(homeDistance(aspect));
  home.current = homeDistance(aspect);
  const initialised = useRef(false);

  const sph = useRef(new THREE.Spherical());
  const place = (az: number, polar: number, dist: number, target: THREE.Vector3) => {
    sph.current.set(dist, polar, az);
    const p = new THREE.Vector3().setFromSpherical(sph.current).add(target);
    camera.position.copy(p);
    controls.current?.target.copy(target);
    camera.lookAt(target);
  };

  const current = () => {
    const c = controls.current;
    const t = c ? c.target.clone() : HOME_TARGET.clone();
    const off = camera.position.clone().sub(t);
    const s = new THREE.Spherical().setFromVector3(off);
    return { t, s };
  };

  const animateTo = (az: number, polar: number, dist: number, target: THREE.Vector3, dur = 1.1) => {
    tween.current?.kill();
    const { t, s } = current();
    // shortest azimuth path
    let daz = az - s.theta;
    daz = ((((daz + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;
    const state = { k: 0 };
    const a0 = s.theta;
    const p0 = s.phi;
    const r0 = s.radius;
    const t0 = t.clone();
    if (controls.current) controls.current.enabled = false;
    tween.current = gsap.to(state, {
      k: 1,
      duration: dur,
      ease: 'power2.inOut',
      onUpdate: () => {
        const k = state.k;
        place(a0 + daz * k, p0 + (polar - p0) * k, r0 + (dist - r0) * k, t0.clone().lerp(target, k));
      },
      onComplete: () => {
        if (controls.current) controls.current.enabled = true;
      },
    });
  };

  useEffect(() => {
    if (!initialised.current) {
      initialised.current = true;
      place(HOME_AZ, HOME_POLAR, home.current, HOME_TARGET);
    }
    cameraApi.attach({
      focusAppliance(id: ApplianceId) {
        const info = applianceInfo[id];
        if (!info) return;
        const meta = APPLIANCE_BY_ID[id];
        void meta;
        const c = info.center.clone();
        // look at the appliance from in front of it, slightly above
        const az = info.yaw + THREE.MathUtils.degToRad(22);
        animateTo(az, THREE.MathUtils.degToRad(68), id === 'hood' || id === 'oven' ? 7.5 : 8.5, new THREE.Vector3(c.x, c.y, c.z));
        useGame.getState().set({ dockOpen: false });
      },
      focusPoint(x, y, z, d = 12) {
        animateTo(current().s.theta, THREE.MathUtils.degToRad(60), d, new THREE.Vector3(x, y, z));
      },
      reset() {
        animateTo(HOME_AZ, HOME_POLAR, home.current, HOME_TARGET.clone(), 1.0);
      },
      rotate(deg) {
        const { s, t } = current();
        animateTo(s.theta + THREE.MathUtils.degToRad(deg), s.phi, s.radius, t, 0.6);
      },
      zoom(f) {
        const { s, t } = current();
        const d = THREE.MathUtils.clamp(s.radius * f, 7, 135);
        animateTo(s.theta, s.phi, d, t, 0.35);
      },
      getView() {
        const { s } = current();
        return { az: s.theta, dist: s.radius, polar: s.phi };
      },
    });
    return () => {
      cameraApi.attach(null);
      tween.current?.kill();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // re-fit on aspect change if user hasn't moved much
  const lastAspect = useRef(aspect);
  useEffect(() => {
    if (Math.abs(lastAspect.current - aspect) > 0.05) {
      lastAspect.current = aspect;
      const { s, t } = current();
      const maxD = home.current * 1.1;
      if (s.radius > maxD) place(s.theta, s.phi, maxD, t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aspect]);

  // keyboard panning/rotation
  useEffect(() => {
    const keys = new Set<string>();
    const down = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.matches?.('input,textarea,select')) return;
      keys.add(e.key.toLowerCase());
      if (e.key === 'q') cameraApi.rotate(-30);
      if (e.key === 'e') cameraApi.rotate(30);
      if (e.key === '+' || e.key === '=') cameraApi.zoom(0.8);
      if (e.key === '-') cameraApi.zoom(1.25);
      if (e.key === '0') cameraApi.reset();
    };
    const up = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    const iv = setInterval(() => {
      const c = controls.current;
      if (!c || !c.enabled) return;
      let dx = 0;
      let dz = 0;
      if (keys.has('arrowleft') || keys.has('a')) dx -= 1;
      if (keys.has('arrowright') || keys.has('d')) dx += 1;
      if (keys.has('arrowup') || keys.has('w')) dz -= 1;
      if (keys.has('arrowdown') || keys.has('s')) dz += 1;
      if (!dx && !dz) return;
      const az = current().s.theta;
      const step = 0.35;
      const mx = (dx * Math.cos(az) + dz * Math.sin(az)) * step;
      const mz = (-dx * Math.sin(az) + dz * Math.cos(az)) * step;
      c.target.x += mx;
      c.target.z += mz;
      camera.position.x += mx;
      camera.position.z += mz;
    }, 16);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      clearInterval(iv);
    };
  }, [camera]);

  // keep target inside bounds
  useFrame(() => {
    const c = controls.current;
    if (!c) return;
    const t = c.target;
    const cx = THREE.MathUtils.clamp(t.x, BOUNDS.x[0], BOUNDS.x[1]);
    const cz = THREE.MathUtils.clamp(t.z, BOUNDS.z[0], BOUNDS.z[1]);
    const cy = THREE.MathUtils.clamp(t.y, -0.5, 6);
    if (cx !== t.x || cz !== t.z || cy !== t.y) {
      camera.position.add(new THREE.Vector3(cx - t.x, cy - t.y, cz - t.z));
      t.set(cx, cy, cz);
    }
  });

  useEffect(() => {
    gl.domElement.style.touchAction = 'none';
  }, [gl]);

  return (
    <OrbitControls
      ref={controls as never}
      makeDefault
      enableDamping
      dampingFactor={0.09}
      rotateSpeed={0.7}
      zoomSpeed={0.9}
      panSpeed={0.9}
      minDistance={6}
      maxDistance={135}
      minPolarAngle={THREE.MathUtils.degToRad(12)}
      maxPolarAngle={THREE.MathUtils.degToRad(84)}
      screenSpacePanning={false}
      mouseButtons={{ LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN }}
      touches={{ ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN }}
    />
  );
}
