import type { ApplianceId, RoomId, XZ } from '../core/types';

/* All units are meters. +x = right, +z = toward the street (viewer), y = up.
 * Models face +z when rotation is 0; rotation is a yaw in radians. */

export const WALL_H = 2.6;
export const DOOR_H = 2.05;

export const LOT = { x0: -24, x1: 24, z0: -18, z1: 18.5 };
export const NAV = { x0: -24, x1: 24, z0: -18, z1: 18.5, cell: 0.25, radius: 0.2 };

export type WallMat =
  | 'siding'
  | 'wallMaster'
  | 'wallBath'
  | 'wallKitchen'
  | 'wallKid'
  | 'wallLiving'
  | 'wallLaundry'
  | 'wallGarage';

export interface Opening {
  kind: 'door' | 'window' | 'arch' | 'garage';
  at: number;
  width: number;
  sill?: number;
  top?: number;
  id?: string;
  /** which end the hinge is on, along the wall axis */
  hinge?: 'start' | 'end';
  /** swing toward +perpendicular (1) or -perpendicular (-1) */
  swing?: 1 | -1;
  exterior?: boolean;
}

export interface WallDef {
  id: string;
  axis: 'x' | 'z';
  at: number;
  from: number;
  to: number;
  thick: number;
  exterior: boolean;
  /** outward normal sign along the perpendicular axis (exterior walls) */
  extNormal?: 1 | -1;
  /** materials for [negative side, positive side] of the perpendicular axis */
  sides: [WallMat, WallMat];
  openings: Opening[];
}

const EXT = 0.26;
const INT = 0.16;
const DW = 1.1;

export const WALLS: WallDef[] = [
  // back wall (z = -5), outside is -z
  { id: 'back-master', axis: 'x', at: -5, from: -8, to: -3, thick: EXT, exterior: true, extNormal: -1, sides: ['siding', 'wallMaster'], openings: [{ kind: 'window', at: -5.5, width: 1.6 }] },
  { id: 'back-bath', axis: 'x', at: -5, from: -3, to: 0.5, thick: EXT, exterior: true, extNormal: -1, sides: ['siding', 'wallBath'], openings: [{ kind: 'window', at: -1.2, width: 0.8, sill: 1.3, top: 2.0 }] },
  { id: 'back-kitchen', axis: 'x', at: -5, from: 0.5, to: 8, thick: EXT, exterior: true, extNormal: -1, sides: ['siding', 'wallKitchen'], openings: [
    { kind: 'window', at: 3.3, width: 1.6, sill: 1.05, top: 2.1 },
    { kind: 'door', id: 'door-back', at: 7.0, width: 1.2, hinge: 'start', swing: 1, exterior: true },
  ] },
  { id: 'back-garage', axis: 'x', at: -5, from: 8, to: 14, thick: EXT, exterior: true, extNormal: -1, sides: ['siding', 'wallGarage'], openings: [{ kind: 'window', at: 12, width: 1.2 }] },
  // front wall (z = 5), outside is +z
  { id: 'front-kid', axis: 'x', at: 5, from: -8, to: -5, thick: EXT, exterior: true, extNormal: 1, sides: ['wallKid', 'siding'], openings: [{ kind: 'window', at: -6.5, width: 1.2 }] },
  { id: 'front-living', axis: 'x', at: 5, from: -5, to: 4, thick: EXT, exterior: true, extNormal: 1, sides: ['wallLiving', 'siding'], openings: [
    { kind: 'window', at: -3.4, width: 1.6 },
    { kind: 'window', at: 0.9, width: 1.6 },
    { kind: 'door', id: 'door-front', at: 3.0, width: DW, hinge: 'start', swing: -1, exterior: true },
  ] },
  { id: 'front-laundry', axis: 'x', at: 5, from: 4, to: 8, thick: EXT, exterior: true, extNormal: 1, sides: ['wallLaundry', 'siding'], openings: [{ kind: 'window', at: 6.0, width: 1.2 }] },
  { id: 'front-garage', axis: 'x', at: 5, from: 8, to: 14, thick: EXT, exterior: true, extNormal: 1, sides: ['wallGarage', 'siding'], openings: [{ kind: 'garage', at: 11, width: 4.4, top: 2.2 }] },
  // west wall (x = -8), outside is -x
  { id: 'west-master', axis: 'z', at: -8, from: -5, to: 0, thick: EXT, exterior: true, extNormal: -1, sides: ['siding', 'wallMaster'], openings: [{ kind: 'window', at: -3.2, width: 1.4 }] },
  { id: 'west-kid', axis: 'z', at: -8, from: 0, to: 5, thick: EXT, exterior: true, extNormal: -1, sides: ['siding', 'wallKid'], openings: [{ kind: 'window', at: 2.0, width: 1.2 }] },
  // east wall of the garage (x = 14), outside is +x
  { id: 'east-garage', axis: 'z', at: 14, from: -5, to: 5, thick: EXT, exterior: true, extNormal: 1, sides: ['wallGarage', 'siding'], openings: [{ kind: 'window', at: -1.5, width: 1.2 }] },
  // interior
  { id: 'i-master-bath', axis: 'z', at: -3, from: -5, to: 0, thick: INT, exterior: false, sides: ['wallMaster', 'wallBath'], openings: [{ kind: 'door', id: 'door-bath-master', at: -2.5, width: DW, hinge: 'start', swing: 1 }] },
  { id: 'i-bath-kitchen', axis: 'z', at: 0.5, from: -5, to: 0, thick: INT, exterior: false, sides: ['wallBath', 'wallKitchen'], openings: [] },
  { id: 'i-kid-living', axis: 'z', at: -5, from: 0, to: 5, thick: INT, exterior: false, sides: ['wallKid', 'wallLiving'], openings: [{ kind: 'door', id: 'door-kid', at: 1.5, width: DW, hinge: 'start', swing: -1 }] },
  { id: 'i-living-laundry', axis: 'z', at: 4, from: 0, to: 5, thick: INT, exterior: false, sides: ['wallLiving', 'wallLaundry'], openings: [] },
  { id: 'i-kitchen-garage', axis: 'z', at: 8, from: -5, to: 0, thick: INT, exterior: false, sides: ['wallKitchen', 'wallGarage'], openings: [] },
  { id: 'i-laundry-garage', axis: 'z', at: 8, from: 0, to: 5, thick: INT, exterior: false, sides: ['wallLaundry', 'wallGarage'], openings: [{ kind: 'door', id: 'door-garage', at: 2.5, width: DW, hinge: 'start', swing: -1 }] },
  { id: 'i-master-kid', axis: 'x', at: 0, from: -8, to: -5, thick: INT, exterior: false, sides: ['wallMaster', 'wallKid'], openings: [] },
  { id: 'i-master-living', axis: 'x', at: 0, from: -5, to: -3, thick: INT, exterior: false, sides: ['wallMaster', 'wallLiving'], openings: [{ kind: 'door', id: 'door-master', at: -4, width: DW, hinge: 'start', swing: 1 }] },
  { id: 'i-bath-living', axis: 'x', at: 0, from: -3, to: 0.5, thick: INT, exterior: false, sides: ['wallBath', 'wallLiving'], openings: [{ kind: 'door', id: 'door-bath', at: -1.2, width: DW, hinge: 'start', swing: -1 }] },
  { id: 'i-kitchen-living', axis: 'x', at: 0, from: 0.5, to: 4, thick: INT, exterior: false, sides: ['wallKitchen', 'wallLiving'], openings: [{ kind: 'arch', at: 2.25, width: 3.5, top: 2.15 }] },
  { id: 'i-kitchen-laundry', axis: 'x', at: 0, from: 4, to: 8, thick: INT, exterior: false, sides: ['wallKitchen', 'wallLaundry'], openings: [{ kind: 'door', id: 'door-laundry', at: 6.0, width: DW, hinge: 'start', swing: -1 }] },
];

export interface RoomDef {
  id: RoomId;
  name: string;
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  floor: 'wood' | 'tile' | 'concrete' | 'woodDark';
  light: [number, number, number];
  lightColor: string;
}

export const ROOMS: RoomDef[] = [
  { id: 'master', name: 'Master Bedroom', x0: -8, x1: -3, z0: -5, z1: 0, floor: 'wood', light: [-5.5, 2.3, -2.2], lightColor: '#ffcf9a' },
  { id: 'bath', name: 'Bathroom', x0: -3, x1: 0.5, z0: -5, z1: 0, floor: 'tile', light: [-1.2, 2.3, -2.4], lightColor: '#e8f4ff' },
  { id: 'kitchen', name: 'Kitchen & Dining', x0: 0.5, x1: 8, z0: -5, z1: 0, floor: 'tile', light: [4.2, 2.3, -2.2], lightColor: '#fff0d0' },
  { id: 'kid', name: 'Kid Room', x0: -8, x1: -5, z0: 0, z1: 5, floor: 'wood', light: [-6.5, 2.3, 2.5], lightColor: '#ffd9b0' },
  { id: 'living', name: 'Living Room', x0: -5, x1: 4, z0: 0, z1: 5, floor: 'woodDark', light: [-0.8, 2.3, 2.8], lightColor: '#ffd9a8' },
  { id: 'laundry', name: 'Laundry', x0: 4, x1: 8, z0: 0, z1: 5, floor: 'tile', light: [6, 2.3, 2.5], lightColor: '#f2f6ff' },
  { id: 'garage', name: 'Garage', x0: 8, x1: 14, z0: -5, z1: 5, floor: 'concrete', light: [11, 2.3, 0], lightColor: '#e6efff' },
];

export interface FurnitureDef {
  id: string;
  model: string;
  pos: XZ;
  y?: number;
  rot?: number;
  /** footprint [width, depth] in local space, used for the navmesh. */
  foot?: [number, number];
  opts?: Record<string, number | string>;
  appliance?: ApplianceId;
  scale?: number;
}

const P = Math.PI;
const H = P / 2;

export const FURNITURE: FurnitureDef[] = [
  // ---- kitchen
  { id: 'fridge', model: 'fridge', pos: [1.4, -4.6], foot: [0.9, 0.7], appliance: 'fridge' },
  { id: 'freezer', model: 'freezerUpright', pos: [2.3, -4.6], foot: [0.8, 0.7], appliance: 'freezer' },
  { id: 'sinkCounter', model: 'sinkCounter', pos: [3.3, -4.675], foot: [1.2, 0.65], opts: { w: 1.2 } },
  { id: 'dishwasher', model: 'dishwasher', pos: [4.2, -4.675], foot: [0.6, 0.65], appliance: 'dishwasher' },
  { id: 'cooktopBase', model: 'counterBase', pos: [4.95, -4.675], foot: [0.9, 0.65], opts: { w: 0.9 } },
  { id: 'cooktop', model: 'cooktop', pos: [4.95, -4.675], y: 0.9, appliance: 'cooktop' },
  { id: 'hood', model: 'hood', pos: [4.95, -4.8], y: 1.55, appliance: 'hood' },
  { id: 'oven', model: 'ovenTower', pos: [5.75, -4.65], foot: [0.7, 0.7], appliance: 'oven' },
  { id: 'eastCounter', model: 'counterBase', pos: [7.675, -3.2], rot: -H, foot: [2.2, 0.65], opts: { w: 2.2 } },
  { id: 'coffee', model: 'coffeeMachine', pos: [7.6, -3.75], y: 0.9, rot: -H, appliance: 'coffee' },
  { id: 'microwave', model: 'microwave', pos: [7.55, -2.6], y: 0.9, rot: -H, appliance: 'microwave' },
  { id: 'island', model: 'island', pos: [4.6, -2.2], foot: [2.6, 0.9] },
  { id: 'toaster', model: 'toaster', pos: [3.9, -2.2], y: 0.94, appliance: 'toaster' },
  { id: 'fruitBowl', model: 'fruitBowl', pos: [5.3, -2.2], y: 0.94 },
  { id: 'diningTable', model: 'diningTable', pos: [1.9, -1.9], foot: [1.7, 0.9] },
  { id: 'chairN1', model: 'chair', pos: [1.45, -2.8], rot: 0, foot: [0.5, 0.5] },
  { id: 'chairN2', model: 'chair', pos: [2.35, -2.8], rot: 0, foot: [0.5, 0.5] },
  { id: 'chairS1', model: 'chair', pos: [1.45, -1.0], rot: P, foot: [0.5, 0.5] },
  { id: 'chairS2', model: 'chair', pos: [2.35, -1.0], rot: P, foot: [0.5, 0.5] },
  { id: 'kitchenPlant', model: 'plant', pos: [0.95, -0.4], foot: [0.45, 0.45], opts: { size: 0.8 } },
  // ---- laundry
  { id: 'washer', model: 'washer', pos: [4.8, 4.62], rot: P, foot: [0.7, 0.7], appliance: 'washer' },
  { id: 'dryer', model: 'dryer', pos: [5.6, 4.62], rot: P, foot: [0.7, 0.7], appliance: 'dryer' },
  { id: 'laundryCabinet', model: 'cabinetTall', pos: [4.8, 0.35], foot: [1.2, 0.6], opts: { w: 1.2 } },
  { id: 'laundryCounter', model: 'counterBase', pos: [7.675, 4.0], rot: -H, foot: [1.6, 0.65], opts: { w: 1.6 } },
  { id: 'laundryBasket', model: 'laundryBasket', pos: [7.2, 1.0], foot: [0.5, 0.5] },
  // ---- living room
  { id: 'rug', model: 'rug', pos: [-1.5, 3.0], opts: { w: 3.4, d: 2.2 } },
  { id: 'sofa', model: 'sofa', pos: [-1.5, 1.9], foot: [2.3, 0.95] },
  { id: 'coffeeTable', model: 'coffeeTable', pos: [-1.5, 3.65], foot: [1.0, 0.5] },
  { id: 'tvUnit', model: 'tvUnit', pos: [-1.5, 4.7], rot: P, foot: [1.7, 0.5] },
  { id: 'armchairA', model: 'armchair', pos: [-3.5, 3.0], rot: H, foot: [0.9, 0.9] },
  { id: 'armchairB', model: 'armchair', pos: [0.6, 3.1], rot: -H, foot: [0.9, 0.9] },
  { id: 'floorLamp', model: 'floorLamp', pos: [-4.4, 0.8], foot: [0.35, 0.35] },
  { id: 'plantLiving', model: 'plant', pos: [-4.5, 4.4], foot: [0.55, 0.55], opts: { size: 1.2 } },
  { id: 'plantLiving2', model: 'plant', pos: [2.2, 4.5], foot: [0.5, 0.5], opts: { size: 1.0 } },
  { id: 'console', model: 'console', pos: [3.7, 1.8], rot: -H, foot: [1.0, 0.4] },
  { id: 'catTower', model: 'catTower', pos: [1.6, 4.55], foot: [0.5, 0.5] },
  { id: 'dogBed', model: 'dogBed', pos: [1.5, 1.0] },
  { id: 'dogBowl', model: 'petBowls', pos: [2.7, 1.0] },
  // ---- kid room
  { id: 'kidBed', model: 'bedSingle', pos: [-7.2, 3.95], rot: P, foot: [0.95, 1.95] },
  { id: 'kidNight', model: 'nightstand', pos: [-6.35, 4.65], rot: P, foot: [0.4, 0.4] },
  { id: 'kidDesk', model: 'desk', pos: [-7.6, 0.9], rot: H, foot: [1.2, 0.6] },
  { id: 'kidChair', model: 'chair', pos: [-6.8, 0.9], rot: -H, foot: [0.45, 0.45] },
  { id: 'toyBox', model: 'toyBox', pos: [-6.1, 2.8], foot: [0.7, 0.45] },
  { id: 'kidRug', model: 'rug', pos: [-6.4, 2.0], opts: { w: 1.6, d: 1.2, color: '#e8b04a' } },
  // ---- master bedroom
  { id: 'masterBed', model: 'bedDouble', pos: [-5.5, -3.9], foot: [1.7, 2.1] },
  { id: 'nightL', model: 'nightstand', pos: [-6.65, -4.65], foot: [0.45, 0.45] },
  { id: 'nightR', model: 'nightstand', pos: [-4.35, -4.65], foot: [0.45, 0.45] },
  { id: 'wardrobe', model: 'wardrobe', pos: [-7.65, -1.2], rot: H, foot: [1.4, 0.65] },
  { id: 'masterRug', model: 'rug', pos: [-5.5, -2.0], opts: { w: 2.2, d: 1.5, color: '#9fb7c9' } },
  // ---- bathroom
  { id: 'bathtub', model: 'bathtub', pos: [-2.15, -4.5], foot: [1.7, 0.8] },
  { id: 'shower', model: 'shower', pos: [0.0, -4.5], foot: [1.0, 1.0] },
  { id: 'vanity', model: 'vanity', pos: [0.25, -2.2], rot: -H, foot: [1.0, 0.5] },
  { id: 'toilet', model: 'toilet', pos: [-2.55, -0.4], rot: P, foot: [0.45, 0.7] },
  // ---- garage
  { id: 'car', model: 'car', pos: [11.0, 0.6], foot: [1.95, 4.3] },
  { id: 'garageFridge', model: 'fridge', pos: [8.6, -4.55], foot: [0.9, 0.7], appliance: 'garageFridge', opts: { color: '#cfd8dc' } },
  { id: 'garageFreezer', model: 'freezerChest', pos: [9.8, -4.55], foot: [1.1, 0.7], appliance: 'garageFreezer' },
  { id: 'workbench', model: 'workbench', pos: [13.6, -2.5], rot: -H, foot: [2.4, 0.7] },
  { id: 'garageShelf', model: 'shelves', pos: [13.75, -4.4], rot: -H, foot: [0.9, 0.4] },
  { id: 'toolChest', model: 'toolChest', pos: [8.5, 4.2], rot: H, foot: [0.6, 0.5] },
  // ---- outdoors: back yard
  { id: 'bbq', model: 'bbq', pos: [5.2, -6.8], foot: [1.0, 0.6] },
  { id: 'loungerA', model: 'lounger', pos: [-2.0, -12.7], rot: H, foot: [1.9, 0.7] },
  { id: 'loungerB', model: 'lounger', pos: [0.4, -12.7], rot: H, foot: [1.9, 0.7] },
  { id: 'patioTable', model: 'patioTable', pos: [6.2, -10.0], foot: [1.2, 1.2] },
  { id: 'patioChairA', model: 'chair', pos: [6.2, -8.9], rot: P, foot: [0.5, 0.5], opts: { outdoor: 1 } },
  { id: 'patioChairB', model: 'chair', pos: [6.2, -11.1], rot: 0, foot: [0.5, 0.5], opts: { outdoor: 1 } },
  { id: 'ball', model: 'ball', pos: [-9.5, -6.5] },
  { id: 'doghouse', model: 'doghouse', pos: [-12, -4.5], rot: H, foot: [1.0, 1.0] },
  // ---- front yard
  { id: 'mailbox', model: 'mailbox', pos: [6.3, 10.6], foot: [0.3, 0.3] },
  { id: 'lampFront', model: 'lampPost', pos: [4.4, 9.5], foot: [0.3, 0.3] },
  { id: 'lampYard', model: 'lampPost', pos: [4.7, -9.0], foot: [0.3, 0.3] },
];

export interface SceneryDef {
  model: string;
  pos: XZ;
  scale?: number;
  rot?: number;
  opts?: Record<string, number | string>;
  foot?: number;
}

export const SCENERY: SceneryDef[] = [
  { model: 'tree', pos: [-12.5, -10], scale: 1.3, foot: 0.8, opts: { kind: 'round' } },
  { model: 'tree', pos: [-15, 2], scale: 1.1, foot: 0.8, opts: { kind: 'pine' } },
  { model: 'tree', pos: [16, -10.5], scale: 1.25, foot: 0.8, opts: { kind: 'round' } },
  { model: 'tree', pos: [16.5, 1], scale: 1.0, foot: 0.8, opts: { kind: 'pine' } },
  { model: 'tree', pos: [-10, 8.5], scale: 1.0, foot: 0.8, opts: { kind: 'round' } },
  { model: 'tree', pos: [-16, 9], scale: 1.2, foot: 0.8, opts: { kind: 'pine' } },
  { model: 'tree', pos: [15.5, 9], scale: 1.1, foot: 0.8, opts: { kind: 'round' } },
  { model: 'tree', pos: [9, -13], scale: 1.0, foot: 0.8, opts: { kind: 'pine' } },
  { model: 'tree', pos: [-6.5, -14], scale: 0.9, foot: 0.8, opts: { kind: 'pine' } },
  { model: 'bush', pos: [-7, 5.9], scale: 1, foot: 0.6 },
  { model: 'bush', pos: [-5.4, 5.9], scale: 0.9, foot: 0.6 },
  { model: 'bush', pos: [-2.2, 5.9], scale: 1, foot: 0.6 },
  { model: 'bush', pos: [0.5, 5.9], scale: 0.9, foot: 0.6 },
  { model: 'bush', pos: [5.2, 5.9], scale: 1, foot: 0.6 },
  { model: 'bush', pos: [7.2, 5.9], scale: 0.9, foot: 0.6 },
  { model: 'bush', pos: [-9, -2], scale: 1, foot: 0.6 },
  { model: 'bush', pos: [-9, -6], scale: 0.9, foot: 0.6 },
  { model: 'flowers', pos: [-3.8, 5.95], scale: 1, opts: { color: '#ff6f91' } },
  { model: 'flowers', pos: [1.9, 5.95], scale: 1, opts: { color: '#ffd166' } },
  { model: 'flowers', pos: [6.2, 5.95], scale: 1, opts: { color: '#c77dff' } },
  { model: 'flowers', pos: [-8, -13.8], scale: 1.2, opts: { color: '#ff9f68' } },
  { model: 'flowers', pos: [14, -12.8], scale: 1.2, opts: { color: '#ff6f91' } },
];

export interface GroundPatch {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  mat: 'asphalt' | 'concrete' | 'path' | 'deck' | 'sidewalk' | 'soil';
  y: number;
}

export const POOL = { x0: -4, x1: 3, z0: -11.8, z1: -8.2 };

export const GROUND_PATCHES: GroundPatch[] = [
  { x0: -24, x1: 24, z0: 13, z1: 18.5, mat: 'asphalt', y: 0.01 },
  { x0: -24, x1: 24, z0: 11.2, z1: 13, mat: 'sidewalk', y: 0.012 },
  { x0: 8.4, x1: 13.6, z0: 5, z1: 11.2, mat: 'concrete', y: 0.012 },
  { x0: 2.4, x1: 3.6, z0: 5, z1: 11.2, mat: 'path', y: 0.014 },
  { x0: -6.2, x1: 8.6, z0: -13.4, z1: -5, mat: 'deck', y: 0.02 },
  { x0: 6.2, x1: 7.8, z0: -5.4, z1: -5, mat: 'path', y: 0.02 },
];

export const FENCES = [
  { x0: -18, z0: -15, x1: 18, z1: -15 },
  { x0: -18, z0: -15, x1: -18, z1: 6 },
  { x0: 18, z0: -15, x1: 18, z1: 6 },
];

/* ---------------------------------------------------------------- spots */

export type PoseAnim =
  | 'stand'
  | 'use'
  | 'cook'
  | 'wash'
  | 'sit'
  | 'tv'
  | 'eat'
  | 'sleep'
  | 'sunbathe'
  | 'swim'
  | 'tinker'
  | 'bbq'
  | 'play'
  | 'bathe'
  | 'petSit'
  | 'petLie'
  | 'petSleep'
  | 'petSwim'
  | 'petEat'
  | 'petPlay';

export interface Spot {
  id: string;
  room: RoomId;
  approach: XZ;
  pos: XZ;
  y: number;
  yaw: number;
  anim: PoseAnim;
  appliance?: ApplianceId;
  pet?: boolean;
}

const face = (from: XZ, to: XZ) => Math.atan2(to[0] - from[0], to[1] - from[1]);

function use(id: string, room: RoomId, approach: XZ, target: XZ, anim: PoseAnim, appliance?: ApplianceId): Spot {
  return { id, room, approach, pos: approach, y: 0, yaw: face(approach, target), anim, appliance };
}
function seat(id: string, room: RoomId, approach: XZ, pos: XZ, y: number, yaw: number, anim: PoseAnim = 'sit'): Spot {
  return { id, room, approach, pos, y, yaw, anim };
}
function pet(id: string, room: RoomId, approach: XZ, pos: XZ, y: number, yaw: number, anim: PoseAnim): Spot {
  return { id, room, approach, pos, y, yaw, anim, pet: true };
}

export const SPOTS: Spot[] = [
  // kitchen
  use('fridge', 'kitchen', [1.4, -3.75], [1.4, -4.6], 'use', 'fridge'),
  use('freezer', 'kitchen', [2.3, -3.75], [2.3, -4.6], 'use', 'freezer'),
  use('sink', 'kitchen', [3.3, -3.8], [3.3, -4.7], 'wash'),
  use('dishwasher', 'kitchen', [4.2, -3.8], [4.2, -4.7], 'use', 'dishwasher'),
  use('cooktop', 'kitchen', [4.95, -3.8], [4.95, -4.7], 'cook', 'cooktop'),
  use('oven', 'kitchen', [5.75, -3.8], [5.75, -4.7], 'use', 'oven'),
  use('coffee', 'kitchen', [6.7, -3.7], [7.6, -3.75], 'use', 'coffee'),
  use('microwave', 'kitchen', [6.7, -2.6], [7.55, -2.6], 'use', 'microwave'),
  use('toaster', 'kitchen', [3.9, -1.3], [3.9, -2.2], 'use', 'toaster'),
  seat('dineN1', 'kitchen', [1.45, -3.55], [1.45, -2.85], 0.45, 0, 'eat'),
  seat('dineN2', 'kitchen', [2.35, -3.55], [2.35, -2.85], 0.45, 0, 'eat'),
  seat('dineS1', 'kitchen', [1.45, -0.4], [1.45, -0.95], 0.45, P, 'eat'),
  seat('dineS2', 'kitchen', [2.35, -0.4], [2.35, -0.95], 0.45, P, 'eat'),
  // laundry
  use('washer', 'laundry', [4.8, 3.65], [4.8, 4.62], 'use', 'washer'),
  use('dryer', 'laundry', [5.6, 3.65], [5.6, 4.62], 'use', 'dryer'),
  use('basket', 'laundry', [6.6, 1.0], [7.2, 1.0], 'use'),
  // living
  seat('sofa1', 'living', [-2.2, 2.85], [-2.2, 1.98], 0.46, 0, 'tv'),
  seat('sofa2', 'living', [-1.5, 2.85], [-1.5, 1.98], 0.46, 0, 'tv'),
  seat('sofa3', 'living', [-0.8, 2.85], [-0.8, 1.98], 0.46, 0, 'tv'),
  seat('armA', 'living', [-2.7, 3.0], [-3.5, 3.0], 0.44, H, 'tv'),
  seat('armB', 'living', [-0.35, 3.1], [0.6, 3.1], 0.44, -H, 'tv'),
  use('plant', 'living', [-3.9, 4.0], [-4.5, 4.4], 'use'),
  pet('dogBed', 'living', [1.5, 1.7], [1.5, 1.0], 0.12, 0.6, 'petSleep'),
  pet('dogBowl', 'living', [2.7, 1.7], [2.7, 1.0], 0, P, 'petEat'),
  pet('catTower', 'living', [1.6, 3.9], [1.6, 4.55], 1.18, P, 'petSit'),
  pet('catRug', 'living', [-2.7, 2.8], [-2.7, 3.5], 0, 0.5, 'petLie'),
  // kid room
  seat('kidBed', 'kid', [-6.25, 3.4], [-7.2, 3.95], 0.62, P, 'sleep'),
  seat('kidDesk', 'kid', [-6.1, 0.9], [-6.8, 0.9], 0.44, -H, 'sit'),
  use('toyBox', 'kid', [-6.1, 2.2], [-6.1, 2.8], 'play'),
  pet('catBed', 'kid', [-6.25, 3.1], [-7.2, 3.15], 0.55, 0.3, 'petSleep'),
  // master
  seat('bedMan', 'master', [-4.0, -3.4], [-5.05, -3.75], 0.62, 0, 'sleep'),
  seat('bedWoman', 'master', [-6.95, -3.4], [-5.95, -3.75], 0.62, 0, 'sleep'),
  use('wardrobe', 'master', [-6.8, -1.2], [-7.65, -1.2], 'use'),
  // bathroom
  seat('shower', 'bath', [0.0, -3.4], [0.0, -4.4], 0, P, 'wash'),
  use('vanity', 'bath', [-0.55, -2.2], [0.25, -2.2], 'wash'),
  seat('tub', 'bath', [-2.15, -3.5], [-2.15, -4.45], 0.12, P, 'bathe'),
  // garage
  use('garageFridge', 'garage', [8.6, -3.75], [8.6, -4.55], 'use', 'garageFridge'),
  use('garageFreezer', 'garage', [9.8, -3.75], [9.8, -4.55], 'use', 'garageFreezer'),
  use('workbench', 'garage', [12.8, -2.5], [13.6, -2.5], 'tinker'),
  use('carHood', 'garage', [11.0, 3.6], [11.0, 2.75], 'tinker'),
  // back yard
  use('bbq', 'yard', [5.2, -5.9], [5.2, -6.8], 'bbq'),
  seat('patioA', 'yard', [6.2, -8.1], [6.2, -8.95], 0.44, P, 'sit'),
  seat('patioB', 'yard', [6.2, -12.0], [6.2, -11.05], 0.44, 0, 'sit'),
  seat('loungeA', 'yard', [-2.0, -13.8], [-2.0, -12.7], 0.42, H, 'sunbathe'),
  seat('loungeB', 'yard', [0.4, -13.8], [0.4, -12.7], 0.42, H, 'sunbathe'),
  seat('pool1', 'yard', [-2.5, -7.4], [-2.5, -9.5], -0.32, 0.4, 'swim'),
  seat('pool2', 'yard', [0.0, -7.4], [0.0, -10.2], -0.32, 3.4, 'swim'),
  seat('pool3', 'yard', [1.8, -7.4], [1.8, -9.0], -0.32, 0.1, 'swim'),
  pet('petPool', 'yard', [-1.0, -7.4], [-1.0, -9.2], -0.28, 0.3, 'petSwim'),
  use('play1', 'yard', [-9, -7.5], [-9.5, -6.5], 'play'),
  pet('petPlay1', 'yard', [-8.2, -5.5], [-8.2, -5.5], 0, 0, 'petPlay'),
  pet('petPlay2', 'yard', [-11, -8], [-11, -8], 0, 0, 'petPlay'),
  pet('doghouse', 'yard', [-10.8, -4.5], [-12, -4.5], 0.1, H, 'petSleep'),
  pet('petStroll1', 'front', [-6, 9], [-6, 9], 0, 0, 'petSit'),
  pet('petStroll2', 'front', [6.5, 8.5], [6.5, 8.5], 0, 0, 'petSit'),
];

/** Standing spot used to reach an appliance (the range hood is serviced from the cooktop spot). */
export function spotForAppliance(id: ApplianceId): Spot | undefined {
  const key: ApplianceId = id === 'hood' ? 'cooktop' : id;
  return SPOTS.find((s) => s.appliance === key);
}

export const SPOT_BY_ID = Object.fromEntries(SPOTS.map((s) => [s.id, s])) as Record<string, Spot>;

export const ENTRY_POINT: XZ = [3.0, 6.2];
export const FRONT_DOOR_IN: XZ = [3.0, 3.8];

export function roomAt(x: number, z: number): RoomId {
  for (const r of ROOMS) if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) return r.id;
  return z > 5 ? 'front' : 'yard';
}

/* ---------------------------------------------------------------- van */
export const VAN = {
  start: [34, 14.9] as XZ,
  park: [4.2, 14.9] as XZ,
  exit: [3.0, 12.4] as XZ,
  end: [-34, 14.9] as XZ,
  /** the van drives toward -x, so its yaw is -PI/2 */
  yaw: -Math.PI / 2,
};
