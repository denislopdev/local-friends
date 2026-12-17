import * as THREE from 'three';
import { bx, C, cap, cone, cy, grp, M, num, place, shadowed, sp, str, tor, type Builder, type ModelResult, boxGeo } from '../kit';

const result = (root: THREE.Group, parts: Record<string, THREE.Object3D> = {}): ModelResult => ({ root, parts });

export const sofa: Builder = () => {
  const root = grp();
  const fab = M(C.teal, { rough: 0.95 });
  const fab2 = M('#357f8a', { rough: 0.95 });
  bx(root, 2.2, 0.28, 0.9, fab2, 0, 0.2, 0, 0.06);
  bx(root, 2.2, 0.5, 0.22, fab, 0, 0.55, -0.34, 0.08);
  bx(root, 0.24, 0.42, 0.9, fab, -1.08, 0.4, 0, 0.08);
  bx(root, 0.24, 0.42, 0.9, fab, 1.08, 0.4, 0, 0.08);
  for (const x of [-0.6, 0.6]) {
    bx(root, 0.88, 0.16, 0.64, M('#4aa0ac', { rough: 0.95 }), x, 0.42, 0.08, 0.06);
    bx(root, 0.88, 0.4, 0.14, M('#4aa0ac', { rough: 0.95 }), x, 0.62, -0.26, 0.06).rotation.x = -0.18;
  }
  bx(root, 0.36, 0.32, 0.12, M(C.mustard, { rough: 0.9 }), -0.8, 0.6, -0.05, 0.05).rotation.set(-0.3, 0.3, 0.1);
  bx(root, 0.34, 0.3, 0.12, M(C.rust, { rough: 0.9 }), 0.8, 0.6, -0.05, 0.05).rotation.set(-0.3, -0.3, -0.1);
  for (const x of [-1.0, 1.0]) for (const z of [-0.35, 0.35]) cy(root, 0.03, 0.025, 0.1, M(C.woodDark), x, 0.05, z, 8);
  return result(root);
};

export const armchair: Builder = () => {
  const root = grp();
  const fab = M(C.mustard, { rough: 0.95 });
  bx(root, 0.85, 0.22, 0.8, M('#c98f2b', { rough: 0.95 }), 0, 0.22, 0, 0.06);
  bx(root, 0.85, 0.5, 0.2, fab, 0, 0.55, -0.3, 0.08);
  bx(root, 0.18, 0.34, 0.8, fab, -0.38, 0.4, 0, 0.07);
  bx(root, 0.18, 0.34, 0.8, fab, 0.38, 0.4, 0, 0.07);
  bx(root, 0.52, 0.14, 0.6, M('#efb84e', { rough: 0.95 }), 0, 0.4, 0.05, 0.06);
  for (const x of [-0.35, 0.35]) for (const z of [-0.3, 0.3]) cy(root, 0.03, 0.025, 0.1, M(C.woodDark), x, 0.05, z, 8);
  return result(root);
};

export const coffeeTable: Builder = () => {
  const root = grp();
  const wood = M(C.woodMid, { rough: 0.55 });
  bx(root, 1.0, 0.05, 0.5, wood, 0, 0.4, 0, 0.02);
  bx(root, 0.9, 0.03, 0.4, M(C.woodDark), 0, 0.18, 0, 0.01);
  for (const x of [-0.44, 0.44]) for (const z of [-0.2, 0.2]) cy(root, 0.025, 0.02, 0.4, M(C.woodDark), x, 0.2, z, 8);
  bx(root, 0.22, 0.02, 0.3, M('#e56b6f'), -0.25, 0.435, 0.0, 0.004);
  bx(root, 0.2, 0.02, 0.28, M('#6d9dc5'), -0.24, 0.455, 0.0, 0.004).rotation.y = 0.3;
  cy(root, 0.05, 0.04, 0.09, M('#f6f1e8'), 0.25, 0.47, 0.05, 12);
  return result(root);
};

export const tvUnit: Builder = () => {
  const root = grp();
  bx(root, 1.6, 0.45, 0.45, M(C.woodMid, { rough: 0.55 }), 0, 0.225, 0, 0.02);
  bx(root, 0.76, 0.36, 0.02, M(C.woodDark), -0.4, 0.23, 0.225, 0.005);
  bx(root, 0.76, 0.36, 0.02, M(C.woodDark), 0.4, 0.23, 0.225, 0.005);
  bx(root, 0.15, 0.03, 0.12, M(C.black), 0, 0.465, 0, 0.01);
  bx(root, 1.4, 0.8, 0.05, M('#111417', { rough: 0.25 }), 0, 0.9, 0, 0.02);
  const screenMat = new THREE.MeshStandardMaterial({ color: '#0b0f12', emissive: new THREE.Color('#223344'), emissiveIntensity: 0.0, roughness: 0.2 });
  const screen = shadowed(new THREE.Mesh(boxGeo(1.32, 0.72, 0.01, 0), screenMat), false, false);
  place(root, screen, 0, 0.9, 0.03);
  return result(root, { screen });
};

export const floorLamp: Builder = () => {
  const root = grp();
  cy(root, 0.12, 0.14, 0.03, M(C.black), 0, 0.015, 0, 14);
  cy(root, 0.015, 0.015, 1.5, M(C.black), 0, 0.75, 0, 8);
  const shade = cy(root, 0.14, 0.2, 0.28, M('#fff2cf', { emissive: '#ffd37a', emissiveIntensity: 0.9, opacity: 0.95 }), 0, 1.6, 0, 16);
  shade.castShadow = false;
  return result(root, { shade });
};

export const tableLamp: Builder = () => {
  const root = grp();
  cy(root, 0.05, 0.06, 0.04, M(C.woodDark), 0, 0.02, 0, 10);
  cy(root, 0.012, 0.012, 0.2, M(C.woodDark), 0, 0.14, 0, 6);
  const shade = cy(root, 0.07, 0.11, 0.14, M('#fff2cf', { emissive: '#ffd37a', emissiveIntensity: 0.9 }), 0, 0.3, 0, 12);
  shade.castShadow = false;
  return result(root, { shade });
};

export const plant: Builder = (o) => {
  const s = num(o?.size, 1);
  const root = grp();
  cy(root, 0.2 * s, 0.14 * s, 0.32 * s, M('#c4623f', { rough: 0.8 }), 0, 0.16 * s, 0, 14);
  cy(root, 0.19 * s, 0.19 * s, 0.03 * s, M('#4a3426'), 0, 0.32 * s, 0, 14);
  const leafM = [M('#4f9d4a', { rough: 0.8 }), M('#3a8541', { rough: 0.8 }), M('#6fb55a', { rough: 0.8 })];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const l = sp(root, 0.13 * s, leafM[i % 3], Math.cos(a) * 0.14 * s, (0.5 + (i % 3) * 0.15) * s, Math.sin(a) * 0.14 * s, 8, 6);
    l.scale.set(0.6, 1.6, 0.35);
    l.rotation.set(Math.sin(a) * 0.5, -a, Math.cos(a) * 0.5);
  }
  return result(root);
};

export const rug: Builder = (o) => {
  const w = num(o?.w, 2);
  const d = num(o?.d, 1.4);
  const root = grp();
  const col = str(o?.color, '#c9a27a');
  bx(root, w, 0.015, d, M(col, { rough: 1 }), 0, 0.008, 0, 0.005);
  bx(root, w - 0.25, 0.018, d - 0.25, M('#f1e6d0', { rough: 1 }), 0, 0.01, 0, 0.005);
  bx(root, w - 0.5, 0.02, d - 0.5, M(col, { rough: 1 }), 0, 0.012, 0, 0.005);
  return result(root);
};

const bed = (w: number, l: number, blanket: string, pillows: number): ModelResult => {
  const root = grp();
  const frame = M(C.woodDark, { rough: 0.6 });
  bx(root, w + 0.1, 0.22, l + 0.05, frame, 0, 0.2, 0, 0.02);
  bx(root, w + 0.1, 0.9, 0.08, frame, 0, 0.55, -l / 2 - 0.0, 0.03);
  bx(root, w + 0.1, 0.45, 0.07, frame, 0, 0.35, l / 2, 0.03);
  bx(root, w, 0.2, l - 0.05, M('#f4f1ea', { rough: 1 }), 0, 0.42, 0.02, 0.06);
  bx(root, w + 0.02, 0.07, l * 0.62, M(blanket, { rough: 1 }), 0, 0.54, l * 0.17, 0.03);
  bx(root, w + 0.04, 0.025, l * 0.1, M('#f4f1ea', { rough: 1 }), 0, 0.58, l * 0.05, 0.01);
  for (let i = 0; i < pillows; i++) {
    const x = pillows === 1 ? 0 : -w / 4 + (i * w) / 2;
    bx(root, w / (pillows === 1 ? 1.8 : 2.4), 0.12, 0.34, M('#ffffff', { rough: 1 }), x, 0.58, -l / 2 + 0.28, 0.05);
  }
  return result(root);
};
export const bedDouble: Builder = () => bed(1.6, 2.0, C.blue, 2);
export const bedSingle: Builder = () => bed(0.9, 1.85, C.rust, 1);

export const nightstand: Builder = () => {
  const root = grp();
  bx(root, 0.4, 0.5, 0.38, M(C.woodMid, { rough: 0.6 }), 0, 0.25, 0, 0.015);
  bx(root, 0.34, 0.16, 0.02, M(C.woodDark), 0, 0.35, 0.19, 0.006);
  bx(root, 0.34, 0.16, 0.02, M(C.woodDark), 0, 0.15, 0.19, 0.006);
  const lamp = tableLampModel();
  lamp.position.set(0, 0.5, 0);
  root.add(lamp);
  return result(root, { shade: lamp.children[2] });
};
function tableLampModel() {
  const r = tableLamp();
  return r.root;
}

export const wardrobe: Builder = () => {
  const root = grp();
  bx(root, 1.4, 2.0, 0.62, M('#e8dcc6', { rough: 0.6 }), 0, 1.0, 0, 0.02);
  for (let i = 0; i < 2; i++) {
    bx(root, 0.66, 1.9, 0.025, M('#f4ead6', { rough: 0.55 }), -0.34 + i * 0.68, 1.0, 0.315, 0.01);
    bx(root, 0.02, 0.28, 0.025, M(C.steel, { metal: 0.9 }), -0.08 + i * 0.16, 1.0, 0.34, 0.005);
  }
  return result(root);
};

export const desk: Builder = () => {
  const root = grp();
  bx(root, 1.2, 0.04, 0.6, M(C.woodLight, { rough: 0.55 }), 0, 0.72, 0, 0.015);
  bx(root, 0.04, 0.7, 0.56, M(C.woodMid), -0.56, 0.36, 0, 0.01);
  bx(root, 0.04, 0.7, 0.56, M(C.woodMid), 0.56, 0.36, 0, 0.01);
  bx(root, 0.3, 0.02, 0.22, M('#9aa6ad', { metal: 0.6 }), -0.2, 0.75, -0.05, 0.005);
  bx(root, 0.3, 0.2, 0.01, M('#1f2a30', { emissive: '#2b4a66', emissiveIntensity: 0.5 }), -0.2, 0.86, -0.17, 0.004).rotation.x = -0.15;
  // drawings
  bx(root, 0.22, 0.004, 0.3, M('#fff6d8'), 0.3, 0.745, 0.05, 0.001).rotation.y = 0.3;
  cy(root, 0.03, 0.03, 0.08, M(C.pink), 0.45, 0.78, -0.2, 8);
  return result(root);
};

export const chair: Builder = (o) => {
  const outdoor = num(o?.outdoor, 0) === 1;
  const root = grp();
  const wood = M(outdoor ? '#e9e4d6' : C.woodMid, { rough: 0.6 });
  bx(root, 0.44, 0.05, 0.44, M(outdoor ? '#2f7d8c' : '#c98f5a', { rough: 0.7 }), 0, 0.43, 0, 0.02);
  bx(root, 0.44, 0.5, 0.04, wood, 0, 0.7, -0.2, 0.015);
  for (const x of [-0.19, 0.19]) for (const z of [-0.19, 0.19]) cy(root, 0.02, 0.018, 0.42, wood, x, 0.21, z, 6);
  return result(root);
};

export const toyBox: Builder = () => {
  const root = grp();
  bx(root, 0.7, 0.4, 0.45, M('#e0524d', { rough: 0.6 }), 0, 0.2, 0, 0.03);
  bx(root, 0.72, 0.04, 0.47, M('#f2c14e'), 0, 0.42, 0, 0.015);
  const blocks = ['#3f8f9b', '#e3a63a', '#7bc24f'];
  blocks.forEach((c, i) => bx(root, 0.12, 0.12, 0.12, M(c), -0.2 + i * 0.2, 0.5, 0.02 * i, 0.01).rotation.y = i * 0.7);
  sp(root, 0.07, M('#f2f2f2'), 0.28, 0.51, -0.1);
  return result(root);
};

export const diningTable: Builder = () => {
  const root = grp();
  bx(root, 1.7, 0.05, 0.9, M(C.woodLight, { rough: 0.5 }), 0, 0.75, 0, 0.02);
  for (const x of [-0.78, 0.78]) for (const z of [-0.38, 0.38]) cy(root, 0.04, 0.03, 0.72, M(C.woodMid), x, 0.36, z, 8);
  // vase + flowers
  cy(root, 0.05, 0.04, 0.16, M('#8fc1d4', { opacity: 0.85 }), 0, 0.86, 0, 10);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.26;
    cy(root, 0.004, 0.004, 0.18, M('#4d8f3e'), Math.cos(a) * 0.02, 0.98, Math.sin(a) * 0.02, 4);
    sp(root, 0.032, M(['#ff6f91', '#ffd166', '#ff9f68', '#c77dff', '#ff6f91'][i]), Math.cos(a) * 0.04, 1.08, Math.sin(a) * 0.04, 8, 6);
  }
  // place settings
  for (const x of [-0.45, 0.45]) {
    cy(root, 0.11, 0.1, 0.015, M('#f6f1e8'), x, 0.785, 0.28, 14);
    cy(root, 0.11, 0.1, 0.015, M('#f6f1e8'), x, 0.785, -0.28, 14);
  }
  return result(root);
};

export const bathtub: Builder = () => {
  const root = grp();
  const white = M('#f7f9fa', { rough: 0.2 });
  bx(root, 1.7, 0.55, 0.8, white, 0, 0.275, 0, 0.1);
  bx(root, 1.5, 0.06, 0.6, M('#a9dcf0', { rough: 0.05, opacity: 0.85 }), 0, 0.5, 0, 0.03);
  cy(root, 0.015, 0.015, 0.2, M(C.steel, { metal: 0.9 }), 0.7, 0.65, -0.3, 8);
  bx(root, 0.015, 0.015, 0.12, M(C.steel, { metal: 0.9 }), 0.7, 0.74, -0.24, 0.004);
  // rubber duck
  const duck = grp(root, -0.3, 0.54, 0.05);
  sp(duck, 0.06, M('#ffd23f', { rough: 0.5 }), 0, 0.04, 0);
  sp(duck, 0.04, M('#ffd23f', { rough: 0.5 }), 0.05, 0.1, 0);
  bx(duck, 0.04, 0.015, 0.03, M('#ff8a3d'), 0.1, 0.1, 0, 0.005);
  return result(root);
};

export const shower: Builder = () => {
  const root = grp();
  bx(root, 1.0, 0.1, 1.0, M('#eef2f4', { rough: 0.25 }), 0, 0.05, 0, 0.03);
  const glass = M('#bfe6f2', { opacity: 0.28, rough: 0.05, metal: 0.1 });
  bx(root, 1.0, 2.0, 0.025, glass, 0, 1.1, 0.49, 0.004);
  bx(root, 0.025, 2.0, 1.0, glass, -0.49, 1.1, 0, 0.004);
  bx(root, 1.0, 0.04, 0.04, M(C.steel, { metal: 0.9 }), 0, 2.1, 0.49, 0.01);
  bx(root, 0.04, 2.0, 0.04, M(C.steel, { metal: 0.9 }), 0.49, 1.1, 0.49, 0.01);
  cy(root, 0.012, 0.012, 0.4, M(C.steel, { metal: 0.9 }), 0.2, 1.9, -0.46, 6);
  cy(root, 0.09, 0.09, 0.02, M(C.steel, { metal: 0.9 }), 0.2, 2.12, -0.3, 14);
  return result(root);
};

export const vanity: Builder = () => {
  const root = grp();
  bx(root, 0.95, 0.8, 0.46, M('#d9c6a6', { rough: 0.6 }), 0, 0.4, 0, 0.02);
  bx(root, 1.0, 0.04, 0.5, M('#f3f3f3', { rough: 0.2 }), 0, 0.82, 0, 0.01);
  cy(root, 0.15, 0.12, 0.05, M('#ffffff', { rough: 0.15 }), 0, 0.85, 0.02, 20);
  cy(root, 0.012, 0.012, 0.2, M(C.steel, { metal: 0.9 }), 0, 0.95, -0.15, 8);
  bx(root, 0.012, 0.012, 0.12, M(C.steel, { metal: 0.9 }), 0, 1.05, -0.09, 0.004);
  bx(root, 0.7, 0.8, 0.025, M('#cfeaf5', { rough: 0.05, metal: 0.6, emissive: '#9fd8ee', emissiveIntensity: 0.18 }), 0, 1.5, -0.22, 0.01);
  bx(root, 0.74, 0.84, 0.02, M(C.woodDark), 0, 1.5, -0.235, 0.01);
  return result(root);
};

export const toilet: Builder = () => {
  const root = grp();
  const w = M('#f7f9fa', { rough: 0.2 });
  bx(root, 0.38, 0.4, 0.2, w, 0, 0.5, -0.22, 0.05);
  cy(root, 0.2, 0.15, 0.4, w, 0, 0.2, 0.05, 16).scale.set(0.9, 1, 1.3);
  cy(root, 0.19, 0.19, 0.04, M('#ffffff', { rough: 0.2 }), 0, 0.42, 0.06, 16).scale.set(0.9, 1, 1.3);
  return result(root);
};

export const laundryBasket: Builder = () => {
  const root = grp();
  cy(root, 0.26, 0.2, 0.5, M('#d1b280', { rough: 0.95 }), 0, 0.25, 0, 14);
  cy(root, 0.23, 0.23, 0.03, M('#f6f1e8', { rough: 1 }), 0, 0.5, 0, 12);
  ['#5b8db8', '#e98ca7', '#f2c14e'].forEach((c, i) => sp(root, 0.11, M(c, { rough: 1 }), Math.cos(i * 2.1) * 0.1, 0.55, Math.sin(i * 2.1) * 0.1, 8, 6));
  return result(root);
};

export const consoleTable: Builder = () => {
  const root = grp();
  bx(root, 1.0, 0.05, 0.38, M(C.woodMid, { rough: 0.5 }), 0, 0.8, 0, 0.015);
  for (const x of [-0.45, 0.45]) for (const z of [-0.15, 0.15]) cy(root, 0.025, 0.02, 0.78, M(C.woodDark), x, 0.39, z, 6);
  bx(root, 0.2, 0.04, 0.14, M('#c9623b'), -0.25, 0.85, 0, 0.01);
  const lamp = tableLamp().root;
  lamp.position.set(0.28, 0.83, 0);
  root.add(lamp);
  return result(root, { shade: lamp.children[2] });
};

export const catTower: Builder = () => {
  const root = grp();
  bx(root, 0.5, 0.06, 0.5, M('#c9b18a', { rough: 1 }), 0, 0.03, 0, 0.02);
  cy(root, 0.06, 0.06, 0.9, M('#d9c8a3', { rough: 1 }), 0, 0.5, 0, 10);
  bx(root, 0.46, 0.06, 0.46, M('#7e6b4f', { rough: 1 }), 0, 1.0, 0, 0.02);
  bx(root, 0.36, 0.1, 0.36, M('#e2a9a0', { rough: 1 }), 0, 1.07, 0, 0.04);
  return result(root);
};

export const dogBed: Builder = () => {
  const root = grp();
  const t = tor(root, 0.38, 0.1, M('#7a5c8e', { rough: 1 }), 0, 0.1, 0);
  t.rotation.x = Math.PI / 2;
  cy(root, 0.36, 0.36, 0.08, M('#e8d9f2', { rough: 1 }), 0, 0.05, 0, 20);
  return result(root);
};

export const petBowls: Builder = () => {
  const root = grp();
  for (const [x, c] of [[-0.16, '#e0524d'], [0.16, '#4a90d9']] as Array<[number, string]>) {
    cy(root, 0.11, 0.08, 0.07, M(c, { rough: 0.5 }), x, 0.035, 0, 14);
    cy(root, 0.085, 0.085, 0.01, M('#b98a5b'), x, 0.07, 0, 12);
  }
  return result(root);
};

export const workbench: Builder = () => {
  const root = grp();
  bx(root, 2.4, 0.06, 0.7, M(C.woodLight, { rough: 0.6 }), 0, 0.9, 0, 0.02);
  bx(root, 2.3, 0.7, 0.6, M('#5f6a70', { rough: 0.6 }), 0, 0.45, -0.02, 0.02);
  for (let i = 0; i < 3; i++) bx(root, 0.7, 0.2, 0.02, M('#7f8a90'), -0.75 + i * 0.75, 0.7, 0.3, 0.006);
  // pegboard
  bx(root, 2.2, 0.8, 0.04, M('#cdb892', { rough: 0.9 }), 0, 1.6, -0.34, 0.01);
  const tools: Array<[number, number, string, number, number]> = [
    [-0.8, 1.7, '#c0392b', 0.04, 0.3],
    [-0.5, 1.65, C.steel, 0.03, 0.35],
    [-0.1, 1.7, '#e3a63a', 0.05, 0.25],
    [0.3, 1.62, '#3f8f9b', 0.04, 0.4],
    [0.7, 1.7, C.darkSteel, 0.06, 0.2],
  ];
  tools.forEach(([x, y, c, w, h]) => bx(root, w, h, 0.03, M(c, { metal: 0.4 }), x, y, -0.3, 0.01));
  bx(root, 0.2, 0.12, 0.2, M('#d94c3d', { rough: 0.5, metal: 0.3 }), 0.9, 1.0, 0, 0.02);
  bx(root, 0.3, 0.06, 0.1, M('#e3a63a'), -0.4, 0.96, 0.05, 0.01);
  return result(root);
};

export const shelves: Builder = () => {
  const root = grp();
  for (let i = 0; i < 4; i++) bx(root, 0.9, 0.04, 0.4, M('#b5a07d', { rough: 0.7 }), 0, 0.3 + i * 0.55, 0, 0.01);
  for (const x of [-0.43, 0.43]) bx(root, 0.04, 2.0, 0.4, M('#8a7658'), x, 1.0, 0, 0.01);
  const boxes = ['#c9623b', '#3f8f9b', '#e3a63a', '#7bc24f', '#5b8db8'];
  for (let r = 0; r < 4; r++) for (let i = 0; i < 2; i++) bx(root, 0.28, 0.2, 0.26, M(boxes[(r + i) % 5]), -0.2 + i * 0.4, 0.43 + r * 0.55, 0, 0.015);
  return result(root);
};

export const car: Builder = () => {
  const root = grp();
  const paint = M('#cf4a3f', { rough: 0.25, metal: 0.4 });
  bx(root, 1.8, 0.55, 4.2, paint, 0, 0.55, 0, 0.18);
  bx(root, 1.6, 0.5, 2.2, paint, 0, 1.0, -0.2, 0.2);
  const glass = M('#243947', { rough: 0.1, metal: 0.4 });
  bx(root, 1.62, 0.36, 0.05, glass, 0, 1.0, 0.92, 0.03).rotation.x = -0.35;
  bx(root, 1.62, 0.36, 0.05, glass, 0, 1.0, -1.32, 0.03).rotation.x = 0.35;
  bx(root, 1.64, 0.34, 1.8, glass, 0, 1.02, -0.2, 0.06);
  bx(root, 1.82, 0.1, 0.1, M('#e8e8e8', { metal: 0.7 }), 0, 0.42, 2.1, 0.03);
  bx(root, 0.4, 0.14, 0.04, M('#fff6c8', { emissive: '#ffe9a0', emissiveIntensity: 0.4 }), -0.6, 0.62, 2.1, 0.02);
  bx(root, 0.4, 0.14, 0.04, M('#fff6c8', { emissive: '#ffe9a0', emissiveIntensity: 0.4 }), 0.6, 0.62, 2.1, 0.02);
  bx(root, 0.4, 0.12, 0.04, M('#b81d1d', { emissive: '#8a1010', emissiveIntensity: 0.4 }), -0.6, 0.62, -2.1, 0.02);
  bx(root, 0.4, 0.12, 0.04, M('#b81d1d', { emissive: '#8a1010', emissiveIntensity: 0.4 }), 0.6, 0.62, -2.1, 0.02);
  for (const x of [-0.9, 0.9]) for (const z of [-1.3, 1.3]) {
    const wh = cy(root, 0.34, 0.34, 0.22, M('#1c1f22', { rough: 0.9 }), x, 0.34, z, 16);
    wh.rotation.z = Math.PI / 2;
    const hub = cy(root, 0.18, 0.18, 0.24, M('#c9d1d6', { metal: 0.8, rough: 0.3 }), x, 0.34, z, 12);
    hub.rotation.z = Math.PI / 2;
  }
  return result(root);
};

export const mailbox: Builder = () => {
  const root = grp();
  cy(root, 0.03, 0.03, 1.0, M(C.woodDark), 0, 0.5, 0, 8);
  bx(root, 0.2, 0.18, 0.4, M(C.teal, { rough: 0.5 }), 0, 1.08, 0, 0.05);
  bx(root, 0.02, 0.1, 0.03, M('#e0524d'), 0.12, 1.15, 0.1, 0.004);
  return result(root);
};

export const lampPost: Builder = () => {
  const root = grp();
  cy(root, 0.04, 0.05, 2.4, M('#2c3338', { metal: 0.5 }), 0, 1.2, 0, 8);
  const head = sp(root, 0.16, M('#fff6d0', { emissive: '#ffd98a', emissiveIntensity: 0.9 }), 0, 2.5, 0, 12, 8);
  head.castShadow = false;
  cy(root, 0.2, 0.1, 0.06, M('#2c3338'), 0, 2.72, 0, 10);
  return result(root, { bulb: head });
};

export const ball: Builder = () => {
  const root = grp();
  sp(root, 0.14, M('#e0524d', { rough: 0.4 }), 0, 0.14, 0);
  const stripe = tor(root, 0.14, 0.015, M('#ffffff'), 0, 0.14, 0);
  stripe.rotation.x = Math.PI / 2;
  return result(root);
};

export const doghouse: Builder = () => {
  const root = grp();
  bx(root, 0.9, 0.7, 0.9, M('#c9623b', { rough: 0.7 }), 0, 0.35, 0, 0.02);
  const roof = cone(root, 0.82, 0.5, M('#7d3f2b', { rough: 0.8 }), 0, 0.95, 0, 4);
  roof.rotation.y = Math.PI / 4;
  bx(root, 0.36, 0.42, 0.03, M('#1e1a18'), 0, 0.22, 0.46, 0.01);
  return result(root);
};
void cap;
