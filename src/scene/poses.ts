import type { HumanRig, PetRig } from '../assets/builders/characters';

export interface Joints {
  aLx: number;
  aLz: number;
  eL: number;
  aRx: number;
  aRz: number;
  eR: number;
  hL: number;
  kL: number;
  hR: number;
  kR: number;
  spX: number;
  hdX: number;
  hdY: number;
  bodyY: number;
  bodyPitch: number;
  bodyZ: number;
  eyes: number;
}

export const zeroJoints = (): Joints => ({
  aLx: 0,
  aLz: -0.1,
  eL: -0.15,
  aRx: 0,
  aRz: 0.1,
  eR: -0.15,
  hL: 0,
  kL: 0,
  hR: 0,
  kR: 0,
  spX: 0,
  hdX: 0,
  hdY: 0,
  bodyY: 0,
  bodyPitch: 0,
  bodyZ: 0,
  eyes: 1,
});

export interface PoseInput {
  anim: string;
  moving: boolean;
  speed: number;
  phase: number;
  t: number;
  hasCase: boolean;
}

const sin = Math.sin;
const cos = Math.cos;

export function humanTarget(rig: HumanRig, p: PoseInput): Joints {
  const j = zeroJoints();
  const t = p.t;
  const H = rig.height;
  let anim = p.anim;
  if (p.moving) anim = 'walk';
  switch (anim) {
    case 'walk': {
      const k = Math.min(1, p.speed / 1.2);
      const ph = p.phase;
      j.hL = sin(ph) * 0.75 * k;
      j.hR = -sin(ph) * 0.75 * k;
      j.kL = Math.max(0, -cos(ph)) * 0.95 * k;
      j.kR = Math.max(0, cos(ph)) * 0.95 * k;
      j.aLx = -sin(ph) * 0.65 * k;
      j.aRx = sin(ph) * 0.65 * k;
      j.eL = -0.2 - 0.3 * k;
      j.eR = -0.2 - 0.3 * k;
      j.bodyY = Math.abs(sin(ph)) * 0.035 * k;
      j.spX = 0.06 * k;
      if (p.hasCase) {
        j.aRx = -0.05;
        j.aRz = 0.12;
        j.eR = -0.1;
      }
      break;
    }
    case 'use':
      j.aLx = -0.9;
      j.aRx = -0.9 + sin(t * 5) * 0.12;
      j.eL = -0.7;
      j.eR = -0.7;
      j.spX = 0.08;
      j.hdX = 0.12;
      break;
    case 'cook':
      j.aLx = -0.9;
      j.aRx = -1.0 + sin(t * 7) * 0.2;
      j.aRz = 0.2 + cos(t * 7) * 0.15;
      j.eL = -0.9;
      j.eR = -0.9;
      j.spX = 0.14;
      j.hdX = 0.2;
      break;
    case 'wash':
      j.aLx = -1.7;
      j.aRx = -1.9 + sin(t * 9) * 0.25;
      j.eL = -1.5;
      j.eR = -1.4;
      j.aLz = -0.35;
      j.aRz = 0.35;
      j.hdX = 0.1;
      j.hdY = sin(t * 2) * 0.2;
      break;
    case 'sit':
      j.bodyY = -rig.legLen + 0.07;
      j.hL = j.hR = -1.5;
      j.kL = j.kR = 1.5;
      j.aLx = -0.5;
      j.aRx = -0.5;
      j.eL = -1.1;
      j.eR = -1.1;
      j.hdY = sin(t * 0.7) * 0.15;
      break;
    case 'tv':
      j.bodyY = -rig.legLen + 0.07;
      j.hL = j.hR = -1.5;
      j.kL = j.kR = 1.5;
      j.aLx = -0.4;
      j.aRx = -0.4;
      j.eL = -1.3;
      j.eR = -1.3;
      j.hdY = sin(t * 0.5) * 0.12;
      j.hdX = -0.05 + sin(t * 1.1) * 0.03;
      j.spX = -0.08;
      break;
    case 'eat':
      j.bodyY = -rig.legLen + 0.07;
      j.hL = j.hR = -1.5;
      j.kL = j.kR = 1.5;
      j.aLx = -0.8;
      j.aRx = -0.9 - sin(t * 3) * 0.45;
      j.eL = -1.2;
      j.eR = -1.5;
      j.hdX = 0.1 + sin(t * 3) * 0.08;
      break;
    case 'bathe':
      j.bodyY = -rig.legLen + 0.07;
      j.hL = j.hR = -1.1;
      j.kL = j.kR = 0.5;
      j.aLx = -1.9 + sin(t * 3) * 0.2;
      j.aRx = -0.9;
      j.eL = -1.2;
      j.eR = -1.1;
      j.hdX = -0.1;
      break;
    case 'sleep':
      j.bodyPitch = -Math.PI / 2;
      j.bodyZ = H * 0.5;
      j.bodyY = 0.14;
      j.aLz = -0.18;
      j.aRz = 0.18;
      j.eL = -0.1;
      j.eR = -0.1;
      j.spX = sin(t * 1.6) * 0.02;
      j.eyes = 0.12;
      break;
    case 'sunbathe':
      j.bodyPitch = -1.0;
      j.bodyZ = H * 0.46;
      j.bodyY = 0.28;
      j.aLx = -2.6;
      j.aRx = -2.6;
      j.aLz = -0.5;
      j.aRz = 0.5;
      j.eL = -1.6;
      j.eR = -1.6;
      j.kL = 0.1 + sin(t * 0.8) * 0.05;
      j.kR = 0.05;
      j.eyes = 0.2;
      break;
    case 'swim': {
      j.bodyPitch = 1.35;
      j.bodyZ = -H * 0.46;
      j.bodyY = 0.12;
      j.aLx = sin(t * 4) * 2.2 - 1.0;
      j.aRx = -sin(t * 4) * 2.2 - 1.0;
      j.aLz = -0.3;
      j.aRz = 0.3;
      j.eL = -0.3;
      j.eR = -0.3;
      j.hL = sin(t * 9) * 0.45;
      j.hR = -sin(t * 9) * 0.45;
      j.hdX = -0.9;
      j.hdY = sin(t * 2) * 0.25;
      break;
    }
    case 'tinker':
      j.spX = 0.38;
      j.hdX = 0.25;
      j.aLx = -1.2;
      j.aRx = -1.3 + sin(t * 8) * 0.45;
      j.eL = -0.9;
      j.eR = -1.1;
      break;
    case 'bbq':
      j.spX = 0.1;
      j.aLx = -1.0;
      j.aRx = -1.1 + sin(t * 3.5) * 0.3;
      j.eL = -1.0;
      j.eR = -0.9;
      j.hdY = sin(t * 1.2) * 0.3;
      break;
    case 'play':
      j.bodyY = Math.abs(sin(t * 5)) * 0.13;
      j.aLx = sin(t * 5) * 0.9 - 0.6;
      j.aRx = -sin(t * 5) * 0.9 - 0.6;
      j.eL = -0.6;
      j.eR = -0.6;
      j.hL = -0.15;
      j.hR = -0.15;
      j.kL = 0.3;
      j.kR = 0.3;
      j.hdY = sin(t * 2) * 0.3;
      break;
    case 'cheer':
      j.bodyY = Math.abs(sin(t * 9)) * 0.22;
      j.aLx = -2.9;
      j.aRx = -2.9;
      j.aLz = -0.4 - sin(t * 9) * 0.2;
      j.aRz = 0.4 + sin(t * 9) * 0.2;
      j.eL = -0.3;
      j.eR = -0.3;
      j.hdX = -0.15;
      break;
    case 'surprised':
      j.bodyY = 0.09;
      j.aLx = -0.5;
      j.aRx = -0.5;
      j.aLz = -1.0;
      j.aRz = 1.0;
      j.eL = -0.6;
      j.eR = -0.6;
      j.hdX = -0.3;
      j.spX = -0.18;
      j.kL = 0.15;
      j.kR = 0.15;
      break;
    case 'annoyed':
      j.aLx = 0.25;
      j.aRx = 0.25;
      j.aLz = -0.7;
      j.aRz = 0.7;
      j.eL = -1.9;
      j.eR = -1.9;
      j.hdY = sin(t * 6) * 0.4;
      j.hdX = 0.15;
      j.spX = 0.05;
      break;
    case 'wave':
      j.aRx = -2.7;
      j.aRz = 0.5 + sin(t * 9) * 0.35;
      j.eR = -0.4;
      j.hdY = sin(t * 3) * 0.1;
      break;
    case 'inspect':
      j.spX = 0.34;
      j.hdX = 0.3;
      j.hdY = sin(t * 2.5) * 0.35;
      j.aRx = -1.5;
      j.eR = -1.7;
      j.aLx = -0.8;
      j.eL = -0.8;
      break;
    case 'fix':
      j.spX = 0.3;
      j.hdX = 0.25;
      j.bodyY = -0.14;
      j.hL = -0.9;
      j.hR = -0.7;
      j.kL = 1.5;
      j.kR = 1.4;
      j.aLx = -1.2;
      j.aRx = -1.4 + sin(t * 10) * 0.5;
      j.eL = -0.9;
      j.eR = -1.0;
      break;
    default:
      j.bodyY = 0;
      j.hdY = sin(t * 0.6) * 0.1;
      j.aLx = sin(t * 1.2) * 0.03;
  }
  return j;
}

export function applyHuman(rig: HumanRig, j: Joints, k: number, cur: Joints) {
  (Object.keys(j) as Array<keyof Joints>).forEach((key) => {
    cur[key] += (j[key] - cur[key]) * k;
  });
  rig.armL.rotation.set(cur.aLx, 0, cur.aLz);
  rig.armR.rotation.set(cur.aRx, 0, cur.aRz);
  rig.elbowL.rotation.x = cur.eL;
  rig.elbowR.rotation.x = cur.eR;
  rig.legL.rotation.x = cur.hL;
  rig.legR.rotation.x = cur.hR;
  rig.kneeL.rotation.x = cur.kL;
  rig.kneeR.rotation.x = cur.kR;
  rig.spine.rotation.x = cur.spX;
  rig.head.rotation.set(cur.hdX, cur.hdY, 0);
  rig.body.position.set(0, cur.bodyY, cur.bodyZ);
  rig.body.rotation.x = cur.bodyPitch;
  for (const e of rig.eyes) e.scale.y = cur.eyes;
}

/* -------------------------------------------------------------- pets */

export interface PetJoints {
  bodyY: number;
  pitch: number;
  headX: number;
  headY: number;
  tail: number;
  tailY: number;
  l0: number;
  l1: number;
  l2: number;
  l3: number;
  eyes: number;
}
export const zeroPet = (): PetJoints => ({ bodyY: 0, pitch: 0, headX: 0, headY: 0, tail: 0, tailY: 0, l0: 0, l1: 0, l2: 0, l3: 0, eyes: 1 });

export function petTarget(rig: PetRig, p: PoseInput): PetJoints {
  const j = zeroPet();
  const t = p.t;
  let anim = p.anim;
  if (p.moving) anim = 'petWalk';
  const drop = rig.legLen * 0.85;
  switch (anim) {
    case 'petWalk': {
      const ph = p.phase;
      const k = Math.min(1, p.speed / 1.4);
      j.l0 = sin(ph) * 0.8 * k;
      j.l3 = sin(ph) * 0.8 * k;
      j.l1 = -sin(ph) * 0.8 * k;
      j.l2 = -sin(ph) * 0.8 * k;
      j.bodyY = Math.abs(sin(ph)) * 0.025 * k;
      j.tail = 0.2;
      j.tailY = sin(t * 8) * 0.4;
      j.headY = sin(ph * 0.5) * 0.1;
      break;
    }
    case 'petSit':
      j.pitch = -0.55;
      j.bodyY = -drop * 0.6;
      j.l0 = j.l1 = 0.45;
      j.l2 = j.l3 = -1.5;
      j.headX = 0.45;
      j.headY = sin(t * 0.8) * 0.4;
      j.tailY = sin(t * 3) * 0.3;
      break;
    case 'petLie':
      j.bodyY = -drop;
      j.l0 = j.l1 = -1.3;
      j.l2 = j.l3 = 1.2;
      j.headY = sin(t * 0.7) * 0.3;
      j.tail = 0.1;
      j.eyes = 0.7;
      break;
    case 'petSleep':
      j.bodyY = -drop;
      j.l0 = j.l1 = -1.4;
      j.l2 = j.l3 = 1.3;
      j.headX = 0.6;
      j.headY = 0.4;
      j.eyes = 0.08;
      j.bodyY += sin(t * 1.8) * 0.006;
      break;
    case 'petEat':
      j.headX = 0.95;
      j.pitch = 0.12;
      j.headY = sin(t * 6) * 0.08;
      j.tailY = sin(t * 5) * 0.3;
      break;
    case 'petSwim':
      j.bodyY = -drop * 0.7;
      j.l0 = sin(t * 9) * 0.9;
      j.l3 = sin(t * 9) * 0.9;
      j.l1 = -sin(t * 9) * 0.9;
      j.l2 = -sin(t * 9) * 0.9;
      j.headX = -0.3;
      break;
    case 'petPlay':
      j.bodyY = Math.abs(sin(t * 7)) * 0.2;
      j.pitch = -0.3 + sin(t * 7) * 0.2;
      j.l0 = j.l1 = -0.9 + sin(t * 7) * 0.4;
      j.l2 = j.l3 = 0.5;
      j.tailY = sin(t * 14) * 0.7;
      j.headX = -0.2;
      break;
    case 'surprised':
    case 'annoyed':
    case 'cheer':
      j.bodyY = Math.abs(sin(t * 8)) * 0.12;
      j.tailY = sin(t * 12) * 0.6;
      j.headX = -0.2;
      break;
    default:
      j.tailY = sin(t * 2) * 0.25;
      j.headY = sin(t * 0.7) * 0.15;
      j.tail = 0.1;
  }
  return j;
}

export function applyPet(rig: PetRig, j: PetJoints, k: number, cur: PetJoints) {
  (Object.keys(j) as Array<keyof PetJoints>).forEach((key) => {
    cur[key] += (j[key] - cur[key]) * k;
  });
  rig.body.position.y = cur.bodyY;
  rig.body.rotation.x = cur.pitch;
  rig.head.rotation.set(cur.headX, cur.headY, 0);
  rig.tail.rotation.set(cur.tail, cur.tailY, 0);
  rig.legs[0].rotation.x = cur.l0;
  rig.legs[1].rotation.x = cur.l1;
  rig.legs[2].rotation.x = cur.l2;
  rig.legs[3].rotation.x = cur.l3;
  for (const e of rig.eyes) e.scale.y = cur.eyes;
}
