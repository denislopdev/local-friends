import { create } from 'zustand';
import { APPLIANCE_IDS } from './appliances';
import type { ApplianceId, ApplianceState, QualityLevel, TechPhase, WallMode } from './types';
import { siteConfig } from '../config/site.config';

export interface ApplianceRuntime {
  state: ApplianceState;
  /** performance.now() ms when state last changed */
  since: number;
  /** 0..1 repair progress */
  progress: number;
  users: number;
}

export interface Toast {
  id: number;
  text: string;
  kind: 'info' | 'warn' | 'good';
  action?: { label: string; run: () => void };
  ttl: number;
}

export interface BookingPrefill {
  applianceType?: string;
  problem?: string;
  source?: string;
}

export type SpeedMode = 'pause' | 'normal' | 'fast';

export interface GameState {
  ready: boolean;
  loadProgress: number;
  loadLabel: string;
  webglOk: boolean;
  contextLost: boolean;

  minutes: number;
  day: number;
  speedMode: SpeedMode;

  wallMode: WallMode;
  selected: ApplianceId | null;
  hovered: ApplianceId | null;
  soundOn: boolean;
  volume: number;
  qualityPref: 'auto' | QualityLevel;
  quality: QualityLevel;
  fullscreen: boolean;

  modal: null | 'booking' | 'stats' | 'share' | 'about';
  bookingPrefill: BookingPrefill;
  menuOpen: boolean;
  dockOpen: boolean;
  toasts: Toast[];
  offer: boolean;
  challenge: string | null;

  appl: Record<ApplianceId, ApplianceRuntime>;
  disaster: boolean;
  tech: { phase: TechPhase; target: ApplianceId | null; queue: ApplianceId[]; completed: number };

  set: (p: Partial<GameState>) => void;
  setAppl: (id: ApplianceId, p: Partial<ApplianceRuntime>) => void;
  toast: (text: string, kind?: Toast['kind'], opts?: { action?: Toast['action']; ttl?: number }) => void;
  dismissToast: (id: number) => void;
}

const initialAppl = (): Record<ApplianceId, ApplianceRuntime> =>
  Object.fromEntries(APPLIANCE_IDS.map((id) => [id, { state: 'working', since: 0, progress: 0, users: 0 } as ApplianceRuntime])) as Record<
    ApplianceId,
    ApplianceRuntime
  >;

let toastId = 1;

export const useGame = create<GameState>((set, get) => ({
  ready: false,
  loadProgress: 0,
  loadLabel: 'Starting...',
  webglOk: true,
  contextLost: false,

  minutes: siteConfig.game.startHour * 60,
  day: 1,
  speedMode: 'normal',

  wallMode: siteConfig.game.startWallMode,
  selected: null,
  hovered: null,
  soundOn: false,
  volume: 0.7,
  qualityPref: 'auto',
  quality: 'high',
  fullscreen: false,

  modal: null,
  bookingPrefill: {},
  menuOpen: false,
  dockOpen: false,
  toasts: [],
  offer: false,
  challenge: null,

  appl: initialAppl(),
  disaster: false,
  tech: { phase: 'idle', target: null, queue: [], completed: 0 },

  set: (p) => set(p),
  setAppl: (id, p) => set((s) => ({ appl: { ...s.appl, [id]: { ...s.appl[id], ...p } } })),
  toast: (text, kind = 'info', opts) => {
    const id = toastId++;
    set((s) => ({ toasts: [...s.toasts.slice(-2), { id, text, kind, action: opts?.action, ttl: opts?.ttl ?? 4200 }] }));
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

export const initialApplState = initialAppl;
export const isBroken = (s: ApplianceState) => s === 'broken' || s === 'awaiting' || s === 'repairing';
export const isHealthy = (s: ApplianceState) => s === 'working' || s === 'inUse' || s === 'fixed';
export const getGame = () => useGame.getState();
