import { WALLS } from './layout';

export interface DoorDef {
  id: string;
  /** centre of the opening */
  x: number;
  z: number;
  axis: 'x' | 'z';
  width: number;
  hinge: 'start' | 'end';
  swing: 1 | -1;
  exterior: boolean;
  thick: number;
}

export const DOORS: DoorDef[] = WALLS.flatMap((w) =>
  w.openings
    .filter((o) => o.kind === 'door' && o.id)
    .map((o) => ({
      id: o.id!,
      x: w.axis === 'x' ? o.at : w.at,
      z: w.axis === 'x' ? w.at : o.at,
      axis: w.axis,
      width: o.width,
      hinge: o.hinge ?? 'start',
      swing: o.swing ?? 1,
      exterior: !!o.exterior,
      thick: w.thick,
    })),
);
