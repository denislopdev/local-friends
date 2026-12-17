import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { buildModel } from '../assets/registry';
import { sim } from '../sim/sim';

export function VanView() {
  const ref = useRef<THREE.Group>(null);
  const model = useMemo(() => buildModel('van'), []);
  useEffect(() => {
    model.root.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
  }, [model]);
  useFrame((s) => {
    const g = ref.current;
    if (!g) return;
    const v = sim.van;
    g.visible = v.visible;
    if (!v.visible) return;
    g.position.set(v.x, 0, v.z);
    g.rotation.y = v.yaw;
    const bob = v.moving ? Math.sin(s.clock.elapsedTime * 14) * 0.008 : 0;
    g.position.y = bob;
    const open = v.rearOpen;
    const L = model.parts.rearL;
    const R = model.parts.rearR;
    if (L) L.rotation.y = open * 1.9;
    if (R) R.rotation.y = -open * 1.9;
  });
  return (
    <group ref={ref} visible={false}>
      <primitive object={model.root} />
    </group>
  );
}
