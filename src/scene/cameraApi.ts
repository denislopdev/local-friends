import type { ApplianceId } from '../core/types';

/** Bridge between UI/sim code and the camera rig living inside the Canvas. */
export interface CameraHandlers {
  focusAppliance(id: ApplianceId): void;
  focusPoint(x: number, y: number, z: number, dist?: number): void;
  reset(): void;
  rotate(deg: number): void;
  zoom(factor: number): void;
  getView(): { az: number; dist: number; polar: number };
}

let handlers: CameraHandlers | null = null;
export const cameraApi = {
  attach(h: CameraHandlers | null) {
    handlers = h;
  },
  focusAppliance: (id: ApplianceId) => handlers?.focusAppliance(id),
  focusPoint: (x: number, y: number, z: number, d?: number) => handlers?.focusPoint(x, y, z, d),
  reset: () => handlers?.reset(),
  rotate: (d: number) => handlers?.rotate(d),
  zoom: (f: number) => handlers?.zoom(f),
  getView: () => handlers?.getView() ?? { az: 0, dist: 0, polar: 0 },
};
