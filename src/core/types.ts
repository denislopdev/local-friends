import type { ApplianceType } from '../config/services.config';

export type ApplianceId =
  | 'fridge'
  | 'freezer'
  | 'oven'
  | 'cooktop'
  | 'hood'
  | 'dishwasher'
  | 'microwave'
  | 'coffee'
  | 'toaster'
  | 'washer'
  | 'dryer'
  | 'garageFridge'
  | 'garageFreezer';

export type ApplianceState = 'working' | 'inUse' | 'broken' | 'awaiting' | 'repairing' | 'fixed';

export type BreakdownKind =
  | 'leak'
  | 'warm'
  | 'ice'
  | 'smoke'
  | 'suds'
  | 'stuck'
  | 'sparks'
  | 'toast'
  | 'flare'
  | 'coffee';

export type RoomId = 'master' | 'bath' | 'kitchen' | 'kid' | 'living' | 'laundry' | 'garage' | 'yard' | 'front';

export type WallMode = 'off' | 'half' | 'full';
export type QualityLevel = 'low' | 'medium' | 'high';
export type CharacterId = 'man' | 'woman' | 'child' | 'dog' | 'cat';

export type TechPhase =
  | 'idle'
  | 'arriving'
  | 'parked'
  | 'exiting'
  | 'toDoor'
  | 'toAppliance'
  | 'inspecting'
  | 'repairing'
  | 'celebrating'
  | 'returning'
  | 'departing';

export interface ApplianceMeta {
  id: ApplianceId;
  type: ApplianceType;
  name: string;
  room: RoomId;
  breakdown: BreakdownKind;
  /** Funny short description shown on the card when broken. */
  brokenText: string;
  /** Caption used on the share card. */
  shareCaption: string;
  /** Short line shown when the appliance works. */
  workingText: string;
}

export type XZ = [number, number];
