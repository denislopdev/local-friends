import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { Builder, ModelResult } from './kit';
import * as A from './builders/appliances';
import * as F from './builders/furniture';
import * as O from './builders/outdoor';
import { overrides, type GltfOverride } from './overrides';

/**
 * ASSET REGISTRY
 * --------------
 * Every visible object in the world asks for a model by id. An id resolves to
 * either a procedural builder (default) or a GLB file from overrides.ts.
 * Swapping art never touches simulation or UI code.
 */
export const procedural: Record<string, Builder> = {
  fridge: A.fridge,
  freezerUpright: A.freezerUpright,
  freezerChest: A.freezerChest,
  ovenTower: A.ovenTower,
  cooktop: A.cooktop,
  hood: A.hood,
  dishwasher: A.dishwasher,
  microwave: A.microwave,
  coffeeMachine: A.coffeeMachine,
  toaster: A.toaster,
  washer: A.washer,
  dryer: A.dryer,
  counterBase: A.counterBase,
  sinkCounter: A.sinkCounter,
  island: A.island,
  cabinetTall: A.cabinetTall,
  fruitBowl: A.fruitBowl,
  toolChest: A.toolChest,
  sofa: F.sofa,
  armchair: F.armchair,
  coffeeTable: F.coffeeTable,
  tvUnit: F.tvUnit,
  floorLamp: F.floorLamp,
  tableLamp: F.tableLamp,
  plant: F.plant,
  rug: F.rug,
  bedDouble: F.bedDouble,
  bedSingle: F.bedSingle,
  nightstand: F.nightstand,
  wardrobe: F.wardrobe,
  desk: F.desk,
  chair: F.chair,
  toyBox: F.toyBox,
  diningTable: F.diningTable,
  bathtub: F.bathtub,
  shower: F.shower,
  vanity: F.vanity,
  toilet: F.toilet,
  laundryBasket: F.laundryBasket,
  console: F.consoleTable,
  catTower: F.catTower,
  dogBed: F.dogBed,
  petBowls: F.petBowls,
  workbench: F.workbench,
  shelves: F.shelves,
  car: F.car,
  mailbox: F.mailbox,
  lampPost: F.lampPost,
  ball: F.ball,
  doghouse: F.doghouse,
  tree: O.tree,
  bush: O.bush,
  flowers: O.flowers,
  bbq: O.bbq,
  lounger: O.lounger,
  patioTable: O.patioTable,
  van: O.vanModel,
  toolCase: O.toolCase,
};

const gltfCache = new Map<string, { scene: THREE.Object3D; cfg: GltfOverride }>();

export function hasModel(id: string) {
  return !!procedural[id];
}

export function buildModel(id: string, opts?: Record<string, number | string>): ModelResult {
  const ov = overrides[id];
  const loaded = ov ? gltfCache.get(id) : undefined;
  if (loaded) {
    const root = new THREE.Group();
    const inner = cloneSkinned(loaded.scene);
    inner.scale.setScalar(loaded.cfg.scale ?? 1);
    if (loaded.cfg.offset) inner.position.fromArray(loaded.cfg.offset);
    inner.rotation.y = loaded.cfg.rotY ?? 0;
    inner.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    root.add(inner);
    const parts: Record<string, THREE.Object3D> = {};
    for (const [k, nodeName] of Object.entries(loaded.cfg.parts ?? {})) {
      const n = inner.getObjectByName(nodeName);
      if (n) parts[k] = n;
    }
    return { root, parts };
  }
  const b = procedural[id];
  if (!b) throw new Error(`Unknown model id: ${id}`);
  return b(opts);
}

/** Loads all GLB overrides (if any). Procedural models need no loading. */
export async function preloadOverrides(onProgress?: (done: number, total: number) => void): Promise<void> {
  const entries = Object.entries(overrides);
  if (!entries.length) return;
  const loader = new GLTFLoader();
  let done = 0;
  await Promise.all(
    entries.map(async ([id, cfg]) => {
      try {
        const g = await loader.loadAsync(cfg.url);
        gltfCache.set(id, { scene: g.scene, cfg });
      } catch (e) {
        console.warn(`[assets] could not load override "${id}", using procedural model`, e);
      }
      onProgress?.(++done, entries.length);
    }),
  );
}
