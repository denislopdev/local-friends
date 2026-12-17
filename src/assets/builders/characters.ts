import * as THREE from 'three';
import { siteConfig } from '../../config/site.config';
import { bx, cap, cone, cy, grp, M, place, shadowed, sp, capGeo, sphGeo } from '../kit';

export interface HumanSpec {
  skin: string;
  hair: string;
  hairStyle: 'short' | 'long' | 'ponytail' | 'cap';
  shirt: string;
  pants: string;
  shoes: string;
  scale: number;
  headScale: number;
  dress?: string;
  hat?: string;
  vest?: string;
  beard?: boolean;
  glasses?: boolean;
}

export interface HumanRig {
  root: THREE.Group;
  body: THREE.Group;
  spine: THREE.Group;
  head: THREE.Group;
  armL: THREE.Group;
  elbowL: THREE.Group;
  armR: THREE.Group;
  elbowR: THREE.Group;
  legL: THREE.Group;
  kneeL: THREE.Group;
  legR: THREE.Group;
  kneeR: THREE.Group;
  handR: THREE.Group;
  eyes: THREE.Mesh[];
  legLen: number;
  height: number;
}

const limb = (parent: THREE.Object3D, len: number, r: number, mat: THREE.Material) => {
  const m = shadowed(new THREE.Mesh(capGeo(r, Math.max(0.01, len - 2 * r), 6), mat));
  m.position.y = -len / 2;
  parent.add(m);
  return m;
};

export function buildHuman(spec: HumanSpec): HumanRig {
  const s = spec.scale;
  const root = new THREE.Group();
  const body = grp(root);
  const skin = M(spec.skin, { rough: 0.7 });
  const shirt = M(spec.shirt, { rough: 0.85 });
  const pants = M(spec.pants, { rough: 0.85 });
  const shoes = M(spec.shoes, { rough: 0.6 });
  const hair = M(spec.hair, { rough: 0.8 });

  const thigh = 0.32 * s;
  const shin = 0.31 * s;
  const legLen = thigh + shin;
  const torso = 0.5 * s;
  const hipY = legLen;

  const spine = grp(body, 0, hipY, 0);
  // torso
  const t = shadowed(new THREE.Mesh(capGeo(0.17 * s, torso - 0.34 * s + 0.12 * s, 8), shirt));
  t.position.y = torso / 2 + 0.02 * s;
  t.scale.set(1, 1, 0.78);
  spine.add(t);
  if (spec.dress) {
    const sk = cy(spine, 0.17 * s, 0.3 * s, 0.34 * s, M(spec.dress, { rough: 0.9 }), 0, -0.02 * s, 0, 14);
    sk.scale.set(1, 1, 0.9);
  }
  if (spec.vest) {
    const v = shadowed(new THREE.Mesh(capGeo(0.178 * s, torso - 0.5 * s + 0.1 * s, 8), M(spec.vest, { rough: 0.8 })));
    v.position.y = torso / 2 + 0.03 * s;
    v.scale.set(1, 0.9, 0.82);
    spine.add(v);
  }
  // belt
  bx(spine, 0.34 * s, 0.05 * s, 0.24 * s, M('#2b2f33'), 0, 0.01 * s, 0, 0.01);

  // head
  const head = grp(spine, 0, torso + 0.02 * s, 0);
  const hs = spec.headScale;
  const headMesh = sp(head, 0.2 * s * hs, skin, 0, 0.18 * s * hs, 0, 18, 14);
  headMesh.scale.set(1, 1.02, 0.96);
  // face
  const eyes: THREE.Mesh[] = [];
  const eyeMat = M('#1b1f23', { rough: 0.3 });
  for (const x of [-0.075, 0.075]) {
    const e = sp(head, 0.028 * s * hs, eyeMat, x * s * hs, 0.2 * s * hs, 0.185 * s * hs, 8, 6);
    e.castShadow = false;
    eyes.push(e);
    sp(head, 0.01 * s * hs, M('#ffffff', { rough: 0.3 }), x * s * hs + 0.008, 0.21 * s * hs, 0.208 * s * hs, 6, 4).castShadow = false;
  }
  const cheek = M('#f09a8f', { rough: 0.8 });
  for (const x of [-0.12, 0.12]) sp(head, 0.028 * s * hs, cheek, x * s * hs, 0.145 * s * hs, 0.165 * s * hs, 6, 4).scale.set(1, 0.6, 0.4);
  const smile = shadowed(new THREE.Mesh(new THREE.TorusGeometry(0.035 * s * hs, 0.006 * s * hs, 4, 10, Math.PI), M('#8a3b3b')), false, false);
  smile.position.set(0, 0.13 * s * hs, 0.19 * s * hs);
  smile.rotation.z = Math.PI;
  head.add(smile);
  sp(head, 0.03 * s * hs, skin, -0.2 * s * hs, 0.17 * s * hs, 0, 6, 4);
  sp(head, 0.03 * s * hs, skin, 0.2 * s * hs, 0.17 * s * hs, 0, 6, 4);
  // hair
  if (spec.hairStyle === 'short') {
    const h = sp(head, 0.212 * s * hs, hair, 0, 0.2 * s * hs, -0.02 * s * hs, 16, 10);
    h.scale.set(1, 0.85, 0.95);
    h.position.y += 0.035 * s * hs;
  } else if (spec.hairStyle === 'long') {
    const h = sp(head, 0.215 * s * hs, hair, 0, 0.2 * s * hs, -0.03 * s * hs, 16, 10);
    h.scale.set(1, 0.88, 0.98);
    h.position.y += 0.03 * s * hs;
    const back = cap(head, 0.16 * s * hs, 0.2 * s * hs, hair, 0, 0.02 * s * hs, -0.1 * s * hs);
    back.scale.set(1, 1, 0.8);
  } else if (spec.hairStyle === 'ponytail') {
    const h = sp(head, 0.212 * s * hs, hair, 0, 0.2 * s * hs, -0.02 * s * hs, 16, 10);
    h.scale.set(1, 0.85, 0.95);
    h.position.y += 0.035 * s * hs;
    const tail = cap(head, 0.05 * s * hs, 0.16 * s * hs, hair, 0, 0.12 * s * hs, -0.24 * s * hs);
    tail.rotation.x = -0.5;
    sp(head, 0.045 * s * hs, M('#ff6f91'), 0, 0.22 * s * hs, -0.2 * s * hs, 6, 4);
  }
  if (spec.hat) {
    const capM = M(spec.hat, { rough: 0.6 });
    const dome = sp(head, 0.215 * s * hs, capM, 0, 0.23 * s * hs, -0.005, 16, 8);
    dome.scale.set(1, 0.7, 1);
    const brim = bx(head, 0.26 * s * hs, 0.02 * s * hs, 0.16 * s * hs, capM, 0, 0.2 * s * hs, 0.22 * s * hs, 0.01);
    brim.rotation.x = 0.1;
    bx(head, 0.1 * s * hs, 0.05 * s * hs, 0.012, M('#ffffff'), 0, 0.28 * s * hs, 0.21 * s * hs, 0.004);
  }
  if (spec.beard) {
    const b = sp(head, 0.14 * s * hs, hair, 0, 0.08 * s * hs, 0.08 * s * hs, 10, 8);
    b.scale.set(1, 0.7, 0.7);
  }
  if (spec.glasses) {
    const gm = M('#222');
    for (const x of [-0.075, 0.075]) {
      const r = new THREE.Mesh(new THREE.TorusGeometry(0.045 * s * hs, 0.006 * s * hs, 4, 12), gm);
      r.position.set(x * s * hs, 0.2 * s * hs, 0.2 * s * hs);
      head.add(r);
    }
  }

  // arms
  const arm = (side: 1 | -1) => {
    const sh = grp(spine, side * 0.2 * s, torso - 0.06 * s, 0);
    limb(sh, 0.27 * s, 0.05 * s, shirt);
    sp(sh, 0.055 * s, shirt, 0, 0, 0, 8, 6);
    const el = grp(sh, 0, -0.27 * s, 0);
    limb(el, 0.25 * s, 0.042 * s, skin);
    const hand = grp(el, 0, -0.26 * s, 0);
    sp(hand, 0.05 * s, skin, 0, 0, 0, 8, 6);
    return { sh, el, hand };
  };
  const aL = arm(-1);
  const aR = arm(1);

  // legs
  const leg = (side: 1 | -1) => {
    const hip = grp(body, side * 0.09 * s, hipY, 0);
    limb(hip, thigh, 0.065 * s, pants);
    const kn = grp(hip, 0, -thigh, 0);
    limb(kn, shin, 0.055 * s, pants);
    const foot = bx(kn, 0.1 * s, 0.07 * s, 0.2 * s, shoes, 0, -shin + 0.0, 0.05 * s, 0.03);
    foot.castShadow = true;
    return { hip, kn };
  };
  const lL = leg(-1);
  const lR = leg(1);

  const height = hipY + torso + 0.02 * s + 0.4 * s * hs;
  return {
    root,
    body,
    spine,
    head,
    armL: aL.sh,
    elbowL: aL.el,
    armR: aR.sh,
    elbowR: aR.el,
    legL: lL.hip,
    kneeL: lL.kn,
    legR: lR.hip,
    kneeR: lR.kn,
    handR: aR.hand,
    eyes,
    legLen: hipY,
    height,
  };
}

export const HUMAN_SPECS: Record<string, HumanSpec> = {
  man: { skin: '#d9a47a', hair: '#2e2420', hairStyle: 'short', shirt: '#c9623b', pants: '#3f4a5a', shoes: '#4a3426', scale: 1.0, headScale: 1.0, beard: true },
  woman: { skin: '#f1c9a5', hair: '#7a4a2d', hairStyle: 'long', shirt: '#8e5fb4', pants: '#3b4a63', shoes: '#c9623b', scale: 0.93, headScale: 1.02, dress: '#6f4a92' },
  child: { skin: '#e5b58f', hair: '#a9743f', hairStyle: 'ponytail', shirt: '#ffd23f', pants: '#4a90d9', shoes: '#e0524d', scale: 0.66, headScale: 1.3 },
  tech: {
    skin: '#e6b48d',
    hair: '#2b2623',
    hairStyle: 'cap',
    shirt: siteConfig.company.brand.primary,
    pants: '#26323a',
    shoes: '#1c1f22',
    scale: 1.0,
    headScale: 1.0,
    hat: siteConfig.company.brand.primary,
    vest: siteConfig.company.brand.accent,
    glasses: true,
  },
};

/* ------------------------------------------------------------- animals */

export interface PetRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  tail: THREE.Group;
  legs: THREE.Group[]; // FL FR BL BR
  eyes: THREE.Mesh[];
  kind: 'dog' | 'cat';
  bodyLen: number;
  legLen: number;
}

export function buildPet(kind: 'dog' | 'cat'): PetRig {
  const dog = kind === 'dog';
  const root = new THREE.Group();
  const body = grp(root);
  const coat = M(dog ? '#e0a84e' : '#9aa3ab', { rough: 0.95 });
  const coat2 = M(dog ? '#f3d29a' : '#c9d0d6', { rough: 0.95 });
  const dark = M(dog ? '#6b4423' : '#5d666d', { rough: 0.95 });
  const s = dog ? 1 : 0.62;
  const legLen = 0.3 * s;
  const bodyLen = 0.5 * s;
  const hipY = legLen + 0.12 * s;
  const torso = shadowed(new THREE.Mesh(capGeo(0.14 * s, bodyLen, 8), coat));
  torso.rotation.x = Math.PI / 2;
  torso.position.set(0, hipY, 0);
  body.add(torso);
  const belly = sp(body, 0.12 * s, coat2, 0, hipY - 0.04 * s, 0.06 * s, 8, 6);
  belly.scale.set(1, 0.8, 1.6);
  if (!dog) {
    for (let i = 0; i < 3; i++) {
      const st = bx(body, 0.2 * s, 0.014, 0.025 * s, dark, 0, hipY + 0.13 * s, -0.12 * s + i * 0.12 * s, 0.003);
      st.rotation.z = 0;
    }
  }
  // head
  const head = grp(body, 0, hipY + 0.14 * s, 0.34 * s);
  sp(head, 0.15 * s, coat, 0, 0.06 * s, 0.03 * s, 14, 10);
  if (dog) {
    const snout = bx(head, 0.1, 0.08, 0.13, coat2, 0, 0.0, 0.17, 0.035);
    sp(head, 0.028, M('#1b1b1b'), 0, 0.035, 0.24, 6, 4);
    for (const x of [-1, 1]) {
      const ear = bx(head, 0.06, 0.15, 0.1, dark, x * 0.13, 0.08, -0.01, 0.025);
      ear.rotation.z = x * 0.35;
    }
    void snout;
    const tongue = bx(head, 0.04, 0.01, 0.05, M('#ee7f8e'), 0, -0.03, 0.22, 0.004);
    tongue.visible = true;
  } else {
    sp(head, 0.02, M('#e99'), 0, 0.03 * s, 0.15 * s, 6, 4);
    for (const x of [-1, 1]) {
      const ear = cone(head, 0.05, 0.12, coat, x * 0.08, 0.17 * s, 0.0, 4);
      ear.rotation.z = -x * 0.15;
      for (let k = -1; k <= 1; k += 2) {
        const w = bx(head, 0.1, 0.002, 0.002, M('#ddd'), x * 0.09, 0.03 + k * 0.01, 0.14, 0.0005);
        w.rotation.z = x * k * 0.12;
      }
    }
  }
  const eyes: THREE.Mesh[] = [];
  for (const x of [-1, 1]) {
    const e = sp(head, 0.022 * (dog ? 1 : 0.8), M(dog ? '#1b1f23' : '#2fae55', { rough: 0.3 }), x * 0.065 * (dog ? 1 : 0.7), 0.09 * (dog ? 1 : 0.65), 0.12 * (dog ? 1 : 0.75), 8, 6);
    e.castShadow = false;
    eyes.push(e);
  }
  // tail
  const tail = grp(body, 0, hipY + 0.04 * s, -0.3 * s);
  const tl = cap(tail, 0.035 * s, (dog ? 0.28 : 0.4) * s, dog ? coat : dark, 0, 0.1 * s, -0.04);
  tl.rotation.x = -0.6;
  // legs
  const legs: THREE.Group[] = [];
  const lx = 0.09 * s;
  const lz = [0.18 * s, -0.18 * s];
  for (const z of lz) {
    for (const x of [-lx, lx]) {
      const lg = grp(body, x, hipY - 0.02 * s, z);
      const l = shadowed(new THREE.Mesh(capGeo(0.04 * s, legLen * 0.9, 6), coat));
      l.position.y = -legLen / 2 + 0.02 * s;
      lg.add(l);
      sp(lg, 0.045 * s, coat2, 0, -legLen + 0.03 * s, 0.015, 6, 4);
      legs.push(lg);
    }
  }
  return { root, body, head, tail, legs, eyes, kind, bodyLen, legLen };
}
void place;
void sphGeo;
