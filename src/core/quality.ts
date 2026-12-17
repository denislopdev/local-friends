import type { QualityLevel } from './types';

export interface QualitySettings {
  level: QualityLevel;
  dpr: number;
  shadows: boolean;
  shadowMap: number;
  particles: number;
  antialias: boolean;
  pointLights: number;
  effectCap: number;
  grass: boolean;
}

export function isMobile(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (matchMedia?.('(pointer:coarse)').matches ?? false);
}

export function detectQuality(): QualityLevel {
  const q = new URLSearchParams(location.search).get('quality');
  if (q === 'low' || q === 'medium' || q === 'high') return q;
  const nav = navigator as Navigator & { deviceMemory?: number };
  const cores = nav.hardwareConcurrency ?? 4;
  const mem = nav.deviceMemory ?? 8;
  if (cores <= 2 || mem <= 2) return 'low';
  if (isMobile()) return cores >= 8 && mem >= 6 ? 'medium' : 'low';
  if (cores <= 4 || mem <= 4) return 'medium';
  return 'high';
}

export function qualitySettings(level: QualityLevel): QualitySettings {
  const dpr = typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1;
  switch (level) {
    case 'low':
      return { level, dpr: 1, shadows: false, shadowMap: 512, particles: 14, antialias: false, pointLights: 4, effectCap: 3, grass: false };
    case 'medium':
      return { level, dpr: Math.min(dpr, 1.5), shadows: true, shadowMap: 1024, particles: 24, antialias: true, pointLights: 7, effectCap: 5, grass: true };
    default:
      return { level, dpr: Math.min(dpr, 2), shadows: true, shadowMap: 2048, particles: 36, antialias: true, pointLights: 9, effectCap: 8, grass: true };
  }
}

export function webglSupported(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}
