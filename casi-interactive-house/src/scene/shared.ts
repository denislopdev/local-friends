import * as THREE from 'three';
import { M } from '../assets/kit';

/** Mutable state shared between scene components (read every frame, no React re-render). */
export const wallHeights: Record<string, number> = {};

export const glassMat = new THREE.MeshStandardMaterial({
  color: '#bfe3f2',
  transparent: true,
  opacity: 0.28,
  roughness: 0.05,
  metalness: 0.1,
  emissive: new THREE.Color('#ffd9a0'),
  emissiveIntensity: 0,
  depthWrite: false,
});

/** Global lamp glow (all lamps share these materials). */
export const lampShade = M('#fff2cf', { emissive: '#ffd37a', emissiveIntensity: 0.9 });
export const lampBulb = M('#fff6d0', { emissive: '#ffd98a', emissiveIntensity: 0.9 });

export const lightState = { dark: 0 };
