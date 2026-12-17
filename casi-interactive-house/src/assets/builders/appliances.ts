import * as THREE from 'three';
import { bx, C, cy, grp, M, num, place, sp, str, tor, type ModelResult, type Builder, cone, shadowed, sphGeo } from '../kit';

const result = (root: THREE.Group, parts: Record<string, THREE.Object3D> = {}): ModelResult => ({ root, parts });

const handle = (parent: THREE.Object3D, x: number, y: number, z: number, len: number, vertical = true) => {
  const m = M(C.steel, { metal: 0.85, rough: 0.3 });
  if (vertical) bx(parent, 0.025, len, 0.03, m, x, y, z + 0.015, 0.01);
  else bx(parent, len, 0.025, 0.03, m, x, y, z + 0.015, 0.01);
};

const knob = (parent: THREE.Object3D, x: number, y: number, z: number, r = 0.022, col = C.black) => {
  const k = cy(parent, r, r, 0.03, M(col, { rough: 0.4 }), x, y, z, 12);
  k.rotation.x = Math.PI / 2;
  return k;
};

export const fridge: Builder = (o) => {
  const root = grp();
  const color = str(o?.color, '#f1f4f6');
  const body = M(color, { rough: 0.3, metal: 0.1 });
  const w = 0.9;
  const h = 1.85;
  const d = 0.7;
  bx(root, w, h, d, body, 0, h / 2, 0, 0.03);
  // freezer door (top) fixed
  bx(root, w - 0.03, 0.55, 0.05, M(color, { rough: 0.28, metal: 0.15 }), 0, h - 0.33, d / 2 + 0.005, 0.02);
  handle(root, -0.34, h - 0.5, d / 2 + 0.03, 0.3);
  // ice dispenser panel
  bx(root, 0.2, 0.22, 0.012, M('#27323a', { rough: 0.3 }), 0.17, h - 0.28, d / 2 + 0.033, 0.01);
  bx(root, 0.12, 0.05, 0.016, M('#5be6ff', { emissive: '#3bc9e6', emissiveIntensity: 0.6 }), 0.17, h - 0.28, d / 2 + 0.04, 0.01);
  // interior (visible when door open)
  bx(root, w - 0.1, 1.15, 0.02, M('#dff1f7', { rough: 0.5 }), 0, 0.64, d / 2 + 0.002, 0.005);
  for (let i = 0; i < 3; i++) bx(root, w - 0.12, 0.02, 0.4, M('#bfe3ee', { opacity: 0.8 }), 0, 0.3 + i * 0.35, d / 2 - 0.18, 0.004);
  // main (fridge) door pivots at the left hinge
  const door = grp(root, -w / 2 + 0.015, 0, d / 2 + 0.005);
  bx(door, w - 0.03, 1.2, 0.05, M(color, { rough: 0.28, metal: 0.15 }), (w - 0.03) / 2, 0.66, 0.0, 0.02);
  handle(door, w - 0.1, 0.95, 0.025, 0.4);
  bx(root, 0.88, 0.04, 0.02, M(C.darkSteel), 0, 0.045, d / 2 - 0.01);
  for (const x of [-0.35, 0.35]) bx(root, 0.06, 0.04, 0.06, M(C.darkSteel), x, 0.02, -d / 2 + 0.1);
  return result(root, { door });
};

export const freezerUpright: Builder = () => {
  const root = grp();
  const body = M('#e9f1f5', { rough: 0.3, metal: 0.1 });
  const w = 0.8;
  const h = 1.7;
  const d = 0.7;
  bx(root, w, h, d, body, 0, h / 2, 0, 0.03);
  bx(root, w - 0.1, h - 0.15, 0.02, M('#d7ecf5'), 0, h / 2, d / 2 + 0.002, 0.005);
  const door = grp(root, -w / 2 + 0.015, 0, d / 2 + 0.005);
  bx(door, w - 0.03, h - 0.1, 0.05, M('#eef5f8', { rough: 0.25, metal: 0.15 }), (w - 0.03) / 2, h / 2, 0, 0.02);
  handle(door, w - 0.1, 0.95, 0.025, 0.5);
  for (let i = 0; i < 5; i++) bx(door, 0.3, 0.012, 0.008, M('#b9cdd6'), 0.4, 0.4 + i * 0.22, 0.03, 0.002);
  bx(door, 0.18, 0.08, 0.01, M('#74e0ff', { emissive: '#3bc9e6', emissiveIntensity: 0.5 }), 0.4, h - 0.3, 0.03, 0.005);
  return result(root, { door });
};

export const freezerChest: Builder = () => {
  const root = grp();
  const w = 1.1;
  const d = 0.7;
  bx(root, w, 0.82, d, M('#f1f4f6', { rough: 0.3 }), 0, 0.41, 0, 0.04);
  bx(root, w - 0.1, 0.05, d - 0.1, M('#cfeaf4'), 0, 0.82, 0, 0.01);
  const lid = grp(root, 0, 0.84, -d / 2 + 0.02);
  bx(lid, w + 0.02, 0.1, d + 0.02, M('#e7edf0', { rough: 0.28 }), 0, 0.02, d / 2 - 0.02, 0.04);
  bx(lid, 0.4, 0.03, 0.04, M(C.steel, { metal: 0.8, rough: 0.3 }), 0, 0.09, d - 0.02, 0.01);
  bx(root, 0.14, 0.05, 0.02, M('#5be6ff', { emissive: '#3bc9e6', emissiveIntensity: 0.6 }), 0.4, 0.7, d / 2 + 0.003, 0.005);
  for (const x of [-0.45, 0.45]) for (const z of [-0.28, 0.28]) cy(root, 0.04, 0.04, 0.05, M(C.black), x, 0.025, z, 8);
  return result(root, { lid });
};

export const ovenTower: Builder = () => {
  const root = grp();
  const cab = M(C.sage, { rough: 0.6 });
  bx(root, 0.7, 1.95, 0.7, cab, 0, 0.975, 0, 0.02);
  // oven front
  bx(root, 0.6, 0.62, 0.03, M(C.steel, { metal: 0.7, rough: 0.35 }), 0, 1.05, 0.35, 0.015);
  const door = grp(root, 0, 0.78, 0.36);
  bx(door, 0.58, 0.5, 0.04, M(C.steel, { metal: 0.75, rough: 0.3 }), 0, 0.25, 0, 0.012);
  bx(door, 0.46, 0.34, 0.02, M('#202a30', { rough: 0.15, metal: 0.3 }), 0, 0.25, 0.022, 0.01);
  bx(door, 0.5, 0.025, 0.03, M(C.steel, { metal: 0.9, rough: 0.2 }), 0, 0.46, 0.04, 0.01);
  bx(root, 0.58, 0.12, 0.02, M(C.black, { rough: 0.3 }), 0, 1.45, 0.365, 0.01);
  for (let i = 0; i < 4; i++) knob(root, -0.2 + i * 0.13, 1.45, 0.38, 0.022, C.steel);
  bx(root, 0.1, 0.04, 0.01, M('#ff7a3d', { emissive: '#ff5a1d', emissiveIntensity: 0.5 }), 0.2, 1.45, 0.378, 0.004);
  // drawers below
  bx(root, 0.62, 0.34, 0.03, M('#7ea78d', { rough: 0.55 }), 0, 0.45, 0.35, 0.012);
  handle(root, 0, 0.55, 0.36, 0.3, false);
  bx(root, 0.62, 0.3, 0.03, M('#7ea78d', { rough: 0.55 }), 0, 0.13, 0.35, 0.012);
  bx(root, 0.62, 0.3, 0.03, M('#7ea78d', { rough: 0.55 }), 0, 1.75, 0.35, 0.012);
  handle(root, 0, 1.85, 0.36, 0.3, false);
  return result(root, { door });
};

export const cooktop: Builder = () => {
  const root = grp();
  bx(root, 0.88, 0.04, 0.58, M('#15191c', { rough: 0.1, metal: 0.3 }), 0, 0.02, 0, 0.01);
  const burners: THREE.Object3D[] = [];
  const pos: Array<[number, number, number]> = [
    [-0.22, -0.14, 0.085],
    [0.22, -0.14, 0.07],
    [-0.22, 0.14, 0.07],
    [0.22, 0.14, 0.085],
  ];
  pos.forEach(([x, z, r]) => {
    const b = tor(root, r, 0.012, M('#3a4248', { metal: 0.7, rough: 0.4 }), x, 0.045, z);
    b.rotation.x = Math.PI / 2;
    burners.push(b);
    cy(root, r * 0.55, r * 0.55, 0.012, M('#262b30'), x, 0.048, z, 12);
  });
  for (let i = 0; i < 4; i++) knob(root, -0.3 + i * 0.2, 0.03, 0.3, 0.02, C.steel).rotation.x = Math.PI / 2;
  // pot
  const pot = grp(root, -0.22, 0.05, -0.14);
  cy(pot, 0.11, 0.1, 0.14, M('#b9c3c9', { metal: 0.8, rough: 0.3 }), 0, 0.07, 0, 14);
  cy(pot, 0.1, 0.1, 0.02, M('#e8d9b0'), 0, 0.14, 0, 14);
  bx(pot, 0.1, 0.02, 0.02, M(C.black), 0.15, 0.1, 0, 0.005);
  return result(root, { burners: grp(root), pot });
};

export const hood: Builder = () => {
  const root = grp();
  const body = M(C.steel, { metal: 0.75, rough: 0.3 });
  const canopy = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.5, 0.28, 4, 1), body));
  canopy.rotation.y = Math.PI / 4;
  canopy.scale.set(1.0, 1, 0.75);
  place(root, canopy, 0, 0.08, 0.05);
  bx(root, 0.3, 0.9, 0.25, body, 0, 0.55, -0.03, 0.01);
  bx(root, 0.5, 0.015, 0.3, M('#fff3c4', { emissive: '#ffe08a', emissiveIntensity: 0.8 }), 0, -0.065, 0.1, 0.004);
  return result(root, { canopy });
};

export const dishwasher: Builder = () => {
  const root = grp();
  bx(root, 0.6, 0.86, 0.6, M(C.darkSteel, { metal: 0.3 }), 0, 0.43, -0.02, 0.02);
  bx(root, 0.6, 0.04, 0.65, M('#f2efe9', { rough: 0.3 }), 0, 0.88, 0, 0.01);
  const door = grp(root, 0, 0.05, 0.3);
  bx(door, 0.58, 0.72, 0.04, M(C.steel, { metal: 0.75, rough: 0.3 }), 0, 0.36, 0.0, 0.015);
  bx(door, 0.5, 0.06, 0.02, M(C.black, { rough: 0.2 }), 0, 0.64, 0.03, 0.008);
  for (let i = 0; i < 3; i++) bx(door, 0.03, 0.025, 0.012, M('#7cf0ff', { emissive: '#35d2ea', emissiveIntensity: 0.7 }), -0.1 + i * 0.1, 0.64, 0.045, 0.004);
  handle(door, 0, 0.55, 0.02, 0.4, false);
  // interior racks (peek when open)
  bx(root, 0.5, 0.02, 0.45, M('#9aa6ad', { metal: 0.6 }), 0, 0.3, 0.05, 0.004);
  return result(root, { door });
};

export const microwave: Builder = () => {
  const root = grp();
  bx(root, 0.5, 0.3, 0.38, M('#dfe4e7', { rough: 0.35, metal: 0.2 }), 0, 0.15, 0, 0.02);
  const door = grp(root, -0.25, 0.15, 0.19);
  bx(door, 0.36, 0.26, 0.025, M('#c7cfd4', { metal: 0.4, rough: 0.3 }), 0.19, 0, 0, 0.012);
  const glass = bx(door, 0.3, 0.2, 0.012, M('#1c262c', { rough: 0.1, metal: 0.3, emissive: '#ffd47a', emissiveIntensity: 0.0 }), 0.19, 0, 0.012, 0.006);
  bx(root, 0.1, 0.26, 0.02, M(C.black, { rough: 0.3 }), 0.2, 0.15, 0.195, 0.008);
  for (let i = 0; i < 3; i++) bx(root, 0.05, 0.02, 0.012, M(C.steel), 0.2, 0.08 + i * 0.07, 0.21, 0.004);
  bx(root, 0.07, 0.03, 0.012, M('#7cf0ff', { emissive: '#35d2ea', emissiveIntensity: 0.6 }), 0.2, 0.24, 0.205, 0.004);
  return result(root, { door, glass });
};

export const coffeeMachine: Builder = () => {
  const root = grp();
  const dark = M('#2a2f33', { rough: 0.35, metal: 0.3 });
  bx(root, 0.3, 0.04, 0.34, dark, 0, 0.02, 0, 0.01);
  bx(root, 0.26, 0.34, 0.14, dark, 0, 0.21, -0.1, 0.03);
  bx(root, 0.28, 0.1, 0.28, dark, 0, 0.36, 0.0, 0.03);
  bx(root, 0.16, 0.25, 0.08, M('#9bd3e8', { opacity: 0.55, rough: 0.1 }), 0.0, 0.2, -0.2, 0.02);
  cy(root, 0.03, 0.04, 0.07, M(C.steel, { metal: 0.8 }), 0, 0.3, 0.1, 10);
  bx(root, 0.14, 0.03, 0.18, M(C.steel, { metal: 0.6 }), 0, 0.045, 0.08, 0.005);
  const cup = grp(root, 0, 0.06, 0.1);
  cy(cup, 0.04, 0.032, 0.07, M('#f6f1e8'), 0, 0.035, 0, 12);
  cy(cup, 0.034, 0.034, 0.005, M('#5a3a22', { rough: 0.3 }), 0, 0.068, 0, 12);
  sp(root, 0.012, M('#ff7a3d', { emissive: '#ff5a1d', emissiveIntensity: 0.8 }), 0.1, 0.38, 0.15, 8, 6);
  return result(root, { cup });
};

export const toaster: Builder = () => {
  const root = grp();
  const chrome = M('#c9d1d6', { metal: 0.9, rough: 0.2 });
  bx(root, 0.3, 0.17, 0.17, chrome, 0, 0.1, 0, 0.05);
  bx(root, 0.2, 0.012, 0.03, M('#15181a'), 0, 0.186, 0.025, 0.004);
  bx(root, 0.2, 0.012, 0.03, M('#15181a'), 0, 0.186, -0.025, 0.004);
  bx(root, 0.03, 0.03, 0.03, M(C.black), 0.17, 0.14, 0.0, 0.01);
  bx(root, 0.02, 0.05, 0.015, M(C.black), -0.17, 0.11, 0.0, 0.005);
  const bread = grp(root, 0, 0.12, 0.025);
  const slice = bx(bread, 0.14, 0.14, 0.022, M('#d9a25b', { rough: 0.9 }), 0, 0.05, 0, 0.012);
  bx(bread, 0.12, 0.12, 0.024, M('#e8c98e', { rough: 0.95 }), 0, 0.05, 0, 0.012);
  slice.name = 'crust';
  for (const x of [-0.08, 0.08]) bx(root, 0.03, 0.02, 0.03, M(C.black), x, 0.01, 0.05, 0.005);
  return result(root, { bread });
};

const washerLike = (dryer: boolean): ModelResult => {
  const root = grp();
  const white = M('#f4f6f7', { rough: 0.28, metal: 0.1 });
  bx(root, 0.68, 0.88, 0.66, white, 0, 0.44, 0, 0.04);
  bx(root, 0.68, 0.16, 0.05, M('#e4e9ec', { rough: 0.3 }), 0, 0.8, 0.32, 0.02);
  for (let i = 0; i < 3; i++) knob(root, -0.2 + i * 0.1, 0.8, 0.355, 0.026, i === 0 ? C.steel : C.darkSteel);
  bx(root, 0.14, 0.06, 0.012, M('#1c262c', { rough: 0.2 }), 0.2, 0.8, 0.352, 0.006);
  bx(root, 0.1, 0.03, 0.008, M('#7cf0ff', { emissive: '#35d2ea', emissiveIntensity: 0.8 }), 0.2, 0.8, 0.36, 0.004);
  const door = grp(root, 0, 0.4, 0.33);
  const ring = tor(door, 0.24, 0.035, M(dryer ? '#c9d1d6' : '#e6ebee', { metal: 0.6, rough: 0.25 }));
  ring.scale.set(1, 1, 1.4);
  const glass = cy(door, 0.22, 0.22, 0.03, M('#9fd0e4', { opacity: 0.5, rough: 0.05, metal: 0.2 }), 0, 0, 0.0, 24);
  glass.rotation.x = Math.PI / 2;
  const drumHolder = grp(root, 0, 0.4, 0.29);
  const drum = grp(drumHolder);
  const dcol = dryer ? '#7c868c' : '#8a949a';
  const dd = cy(drum, 0.21, 0.21, 0.04, M(dcol, { metal: 0.8, rough: 0.4 }), 0, 0, 0, 24);
  dd.rotation.x = Math.PI / 2;
  // laundry blobs so rotation is visible
  const cols = dryer ? ['#f2a65a', '#f6d28a', '#d97b66'] : ['#5b8db8', '#e98ca7', '#f6f1e8'];
  cols.forEach((c, i) => {
    const a = (i / 3) * Math.PI * 2;
    const s = sp(drum, 0.065, M(c, { rough: 0.95 }), Math.cos(a) * 0.11, Math.sin(a) * 0.11, 0.03, 8, 6);
    s.scale.set(1.2, 1, 0.6);
  });
  bx(root, 0.58, 0.02, 0.03, M('#d4dade'), 0, 0.03, 0.32, 0.005);
  for (const x of [-0.28, 0.28]) for (const z of [-0.27, 0.27]) cy(root, 0.03, 0.03, 0.03, M(C.black), x, 0.015, z, 8);
  return result(root, { door, drum, glass });
};
export const washer: Builder = () => washerLike(false);
export const dryer: Builder = () => washerLike(true);

const cabinetColor = C.sage;
export const counterBase: Builder = (o) => {
  const w = num(o?.w, 1);
  const root = grp();
  const cab = M(cabinetColor, { rough: 0.6 });
  bx(root, w, 0.86, 0.62, cab, 0, 0.43, -0.015, 0.012);
  bx(root, w + 0.03, 0.04, 0.67, M('#efe9de', { rough: 0.35 }), 0, 0.88, 0, 0.012);
  const n = Math.max(1, Math.round(w / 0.5));
  const dw = w / n;
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + dw * (i + 0.5);
    bx(root, dw - 0.03, 0.74, 0.025, M('#a3c4ae', { rough: 0.55 }), x, 0.45, 0.305, 0.01);
    bx(root, 0.1, 0.018, 0.02, M(C.steel, { metal: 0.9, rough: 0.25 }), x, 0.76, 0.33, 0.005);
  }
  bx(root, w, 0.08, 0.58, M('#4c5b57'), 0, 0.04, -0.01, 0.005);
  return result(root);
};

export const sinkCounter: Builder = (o) => {
  const r = counterBase(o);
  const root = r.root;
  bx(root, 0.52, 0.015, 0.36, M(C.steel, { metal: 0.9, rough: 0.25 }), 0, 0.89, 0.02, 0.004);
  bx(root, 0.46, 0.02, 0.3, M('#8d989e', { metal: 0.8, rough: 0.4 }), 0, 0.885, 0.02, 0.004);
  cy(root, 0.012, 0.012, 0.24, M(C.steel, { metal: 0.9, rough: 0.2 }), 0, 1.0, -0.22, 8);
  const spout = bx(root, 0.012, 0.012, 0.16, M(C.steel, { metal: 0.9, rough: 0.2 }), 0, 1.12, -0.14, 0.004);
  spout.rotation.x = 0;
  bx(root, 0.04, 0.012, 0.012, M(C.steel), 0.05, 1.12, -0.22, 0.004);
  return result(root);
};

export const island: Builder = () => {
  const root = grp();
  bx(root, 2.5, 0.86, 0.8, M('#7fa38d', { rough: 0.6 }), 0, 0.43, -0.02, 0.015);
  bx(root, 2.62, 0.05, 0.9, M('#d6a672', { rough: 0.5 }), 0, 0.885, 0, 0.015);
  for (let i = 0; i < 4; i++) bx(root, 0.58, 0.72, 0.02, M('#9bbfa9', { rough: 0.55 }), -0.9 + i * 0.6, 0.45, 0.4, 0.01);
  for (let i = 0; i < 4; i++) bx(root, 0.1, 0.018, 0.02, M(C.steel, { metal: 0.9 }), -0.9 + i * 0.6, 0.76, 0.42, 0.005);
  return result(root);
};

export const cabinetTall: Builder = (o) => {
  const w = num(o?.w, 1.2);
  const root = grp();
  bx(root, w, 0.86, 0.58, M(cabinetColor, { rough: 0.6 }), 0, 0.43, 0, 0.012);
  bx(root, w + 0.02, 0.04, 0.6, M('#efe9de'), 0, 0.88, 0, 0.01);
  bx(root, w, 0.9, 0.34, M(cabinetColor, { rough: 0.6 }), 0, 1.75, -0.12, 0.012);
  const n = Math.max(2, Math.round(w / 0.4));
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (w / n) * (i + 0.5);
    bx(root, w / n - 0.03, 0.74, 0.02, M('#a3c4ae'), x, 0.45, 0.29, 0.008);
    bx(root, w / n - 0.03, 0.8, 0.02, M('#a3c4ae'), x, 1.75, 0.06, 0.008);
  }
  return result(root);
};

export const fruitBowl: Builder = () => {
  const root = grp();
  cy(root, 0.13, 0.08, 0.06, M('#c98b58'), 0, 0.03, 0, 14);
  const cols = ['#e04b3c', '#f2b134', '#7bc24f', '#e04b3c'];
  cols.forEach((c, i) => sp(root, 0.038, M(c, { rough: 0.5 }), Math.cos(i * 1.6) * 0.06, 0.08, Math.sin(i * 1.6) * 0.06, 8, 6));
  return result(root);
};

export const toolChest: Builder = () => {
  const root = grp();
  bx(root, 0.55, 0.9, 0.45, M('#c0392b', { rough: 0.5 }), 0, 0.45, 0, 0.02);
  for (let i = 0; i < 4; i++) {
    bx(root, 0.5, 0.17, 0.02, M('#a83225'), 0, 0.12 + i * 0.2, 0.225, 0.006);
    bx(root, 0.2, 0.02, 0.02, M(C.steel, { metal: 0.9 }), 0, 0.17 + i * 0.2, 0.24, 0.004);
  }
  bx(root, 0.58, 0.04, 0.48, M('#8a8f94', { metal: 0.6 }), 0, 0.92, 0, 0.01);
  return result(root);
};
void sphGeo;
void cone;
