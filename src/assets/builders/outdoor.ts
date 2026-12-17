import * as THREE from 'three';
import { siteConfig } from '../../config/site.config';
import { logoCanvas } from '../logoCanvas';
import { bx, C, cone, cy, grp, M, num, place, shadowed, sp, str, tor, type Builder, type ModelResult, boxGeo } from '../kit';

const result = (root: THREE.Group, parts: Record<string, THREE.Object3D> = {}): ModelResult => ({ root, parts });

export const tree: Builder = (o) => {
  const kind = str(o?.kind, 'round');
  const root = grp();
  cy(root, 0.14, 0.2, 1.4, M('#7d5238', { rough: 0.9 }), 0, 0.7, 0, 8);
  if (kind === 'pine') {
    const cols = ['#2f7a45', '#3b8b4f', '#2a6d3f'];
    for (let i = 0; i < 4; i++) {
      const c = cone(root, 1.1 - i * 0.22, 1.1, M(cols[i % 3], { rough: 0.9, flat: true }), 0, 1.5 + i * 0.7, 0, 7);
      c.rotation.y = i * 0.5;
    }
  } else {
    const cols = ['#5fae4e', '#6dbd57', '#4e9a46'];
    const pos: Array<[number, number, number, number]> = [
      [0, 2.4, 0, 1.15],
      [0.7, 2.1, 0.2, 0.8],
      [-0.7, 2.2, -0.1, 0.85],
      [0.1, 2.9, 0.3, 0.75],
      [-0.2, 2.1, 0.7, 0.7],
    ];
    pos.forEach(([x, y, z, r], i) => sp(root, r, M(cols[i % 3], { rough: 0.9, flat: true }), x, y, z, 8, 6));
  }
  return result(root);
};

export const bush: Builder = () => {
  const root = grp();
  const m = [M('#4f9d4a', { rough: 0.9, flat: true }), M('#5fae4e', { rough: 0.9, flat: true })];
  sp(root, 0.45, m[0], 0, 0.4, 0, 8, 6);
  sp(root, 0.35, m[1], 0.4, 0.3, 0.05, 8, 6);
  sp(root, 0.32, m[1], -0.38, 0.3, -0.05, 8, 6);
  return result(root);
};

export const flowers: Builder = (o) => {
  const root = grp();
  const c = M(str(o?.color, '#ff6f91'), { rough: 0.6 });
  const stem = M('#3f8f3e');
  for (let i = 0; i < 7; i++) {
    const x = Math.cos(i * 2.4) * 0.32;
    const z = Math.sin(i * 2.4) * 0.18;
    cy(root, 0.008, 0.008, 0.22, stem, x, 0.11, z, 4);
    sp(root, 0.05, c, x, 0.25, z, 6, 4);
  }
  return result(root);
};

export const bbq: Builder = () => {
  const root = grp();
  const dark = M('#262b2f', { rough: 0.5, metal: 0.3 });
  bx(root, 0.9, 0.5, 0.55, dark, 0, 0.7, 0, 0.06);
  bx(root, 0.94, 0.12, 0.6, M('#3a4147', { metal: 0.4 }), 0, 1.0, -0.02, 0.05);
  const lid = grp(root, 0, 1.0, -0.28);
  bx(lid, 0.92, 0.22, 0.58, M('#303539', { metal: 0.4, rough: 0.4 }), 0, 0.1, 0.28, 0.1);
  bx(lid, 0.5, 0.03, 0.04, M(C.steel, { metal: 0.9 }), 0, 0.18, 0.6, 0.01);
  for (const x of [-0.38, 0.38]) cy(root, 0.025, 0.025, 0.5, M('#6a7177', { metal: 0.8 }), x, 0.25, 0.22, 6);
  for (const x of [-0.38, 0.38]) cy(root, 0.04, 0.04, 0.04, M(C.black), x, 0.03, -0.2, 8);
  for (let i = 0; i < 3; i++) cy(root, 0.025, 0.025, 0.04, M(C.steel), -0.2 + i * 0.2, 0.7, 0.3, 8).rotation.x = Math.PI / 2;
  bx(root, 0.8, 0.02, 0.36, M('#4a4f54', { metal: 0.7 }), 0, 1.07, 0.05, 0.004);
  return result(root, { lid });
};

export const lounger: Builder = () => {
  const root = grp();
  const frame = M('#e8e4da', { rough: 0.5 });
  const cushion = M('#2f9bb0', { rough: 0.9 });
  bx(root, 0.62, 0.08, 1.2, cushion, 0, 0.36, 0.45, 0.04);
  const back = bx(root, 0.62, 0.08, 0.8, cushion, 0, 0.62, -0.55, 0.04);
  back.rotation.x = 0.7;
  bx(root, 0.66, 0.04, 1.2, frame, 0, 0.31, 0.45, 0.01);
  for (const x of [-0.28, 0.28]) {
    cy(root, 0.02, 0.02, 0.3, frame, x, 0.15, 0.95, 6);
    cy(root, 0.02, 0.02, 0.3, frame, x, 0.15, -0.1, 6);
  }
  return result(root);
};

export const patioTable: Builder = () => {
  const root = grp();
  cy(root, 0.6, 0.6, 0.05, M('#e9e4d6', { rough: 0.4 }), 0, 0.75, 0, 20);
  cy(root, 0.04, 0.04, 0.72, M('#8c949a', { metal: 0.7 }), 0, 0.37, 0, 8);
  cy(root, 0.3, 0.3, 0.03, M('#8c949a', { metal: 0.7 }), 0, 0.02, 0, 14);
  cy(root, 0.02, 0.02, 2.0, M('#8c949a', { metal: 0.7 }), 0, 1.8, 0, 6);
  const umb = cone(root, 1.4, 0.5, M('#ff8a3d', { rough: 0.8, side: THREE.DoubleSide }), 0, 2.7, 0, 8);
  umb.castShadow = true;
  const rim = cone(root, 1.4, 0.5, M('#fff3e0', { rough: 0.8, side: THREE.DoubleSide, flat: true }), 0, 2.7, 0, 8);
  rim.rotation.y = Math.PI / 8;
  rim.scale.set(1.01, 0.98, 1.01);
  rim.visible = false;
  return result(root);
};

export const vanModel: Builder = () => {
  const root = grp();
  const brand = siteConfig.company.brand;
  const body = M('#f6f7f8', { rough: 0.3, metal: 0.2 });
  const stripe = M(brand.primary, { rough: 0.4 });
  // body (length along z, +z is the front)
  bx(root, 2.0, 1.2, 4.6, body, 0, 1.1, -0.2, 0.15);
  bx(root, 1.96, 0.6, 1.4, body, 0, 0.95, 2.35, 0.2);
  bx(root, 2.04, 0.22, 4.0, stripe, 0, 0.9, -0.3, 0.04);
  bx(root, 2.0, 0.2, 4.7, M('#2b3135'), 0, 0.5, -0.2, 0.06);
  const glass = M('#243947', { rough: 0.1, metal: 0.4 });
  const ws = bx(root, 1.7, 0.55, 0.05, glass, 0, 1.55, 1.99, 0.03);
  ws.rotation.x = -0.45;
  bx(root, 0.04, 0.45, 0.8, glass, 1.0, 1.55, 1.55, 0.02);
  bx(root, 0.04, 0.45, 0.8, glass, -1.0, 1.55, 1.55, 0.02);
  bx(root, 0.5, 0.18, 0.05, M('#fff6c8', { emissive: '#ffe9a0', emissiveIntensity: 0.5 }), -0.7, 0.75, 3.07, 0.02);
  bx(root, 0.5, 0.18, 0.05, M('#fff6c8', { emissive: '#ffe9a0', emissiveIntensity: 0.5 }), 0.7, 0.75, 3.07, 0.02);
  bx(root, 2.05, 0.2, 0.2, M('#aeb6bb', { metal: 0.7 }), 0, 0.5, 3.0, 0.05);
  // roof rack + beacon
  bx(root, 1.7, 0.05, 2.6, M('#444c52', { metal: 0.6 }), 0, 1.76, -0.4, 0.02);
  cy(root, 0.1, 0.1, 0.1, M(brand.accent, { emissive: brand.accent, emissiveIntensity: 0.9 }), 0, 1.84, 0.7, 10);
  // wheels
  for (const x of [-1.0, 1.0]) for (const z of [-1.4, 1.9]) {
    const wh = cy(root, 0.4, 0.4, 0.25, M('#1c1f22', { rough: 0.9 }), x, 0.4, z, 16);
    wh.rotation.z = Math.PI / 2;
    const hub = cy(root, 0.22, 0.22, 0.27, M('#c9d1d6', { metal: 0.8, rough: 0.3 }), x, 0.4, z, 12);
    hub.rotation.z = Math.PI / 2;
  }
  // logo panels on both sides
  const tex = new THREE.CanvasTexture(logoCanvas(640, 280, { onDark: false, tagline: false }));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const lm = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.5 });
  const geo = new THREE.PlaneGeometry(2.8, 1.2);
  const p1 = new THREE.Mesh(geo, lm);
  p1.position.set(1.011, 1.25, -0.5);
  p1.rotation.y = Math.PI / 2;
  root.add(p1);
  const p2 = new THREE.Mesh(geo, lm);
  p2.position.set(-1.011, 1.25, -0.5);
  p2.rotation.y = -Math.PI / 2;
  root.add(p2);
  // rear doors (hinged) so the technician can take the case out; rear is -z
  const rearL = grp(root, -0.98, 1.1, -2.52);
  const rearR = grp(root, 0.98, 1.1, -2.52);
  bx(rearL, 0.96, 1.1, 0.04, M('#eceff1', { rough: 0.4 }), 0.49, 0, 0, 0.02);
  bx(rearR, 0.96, 1.1, 0.04, M('#eceff1', { rough: 0.4 }), -0.49, 0, 0, 0.02);
  // slider side door on +x side facing house? (-z is rear; the house side is determined by yaw)
  return result(root, { rearL, rearR });
};

export const toolCase: Builder = () => {
  const root = grp();
  bx(root, 0.34, 0.24, 0.1, M('#d9482f', { rough: 0.5 }), 0, 0, 0, 0.03);
  bx(root, 0.12, 0.03, 0.04, M(C.steel, { metal: 0.9 }), 0, 0.14, 0, 0.01);
  bx(root, 0.04, 0.05, 0.11, M('#f2c14e'), -0.1, 0.0, 0.0, 0.01);
  bx(root, 0.04, 0.05, 0.11, M('#f2c14e'), 0.1, 0.0, 0.0, 0.01);
  return result(root);
};
void place;
void shadowed;
void boxGeo;
void tor;
void num;
