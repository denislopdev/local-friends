export type SimEvent =
  | { type: 'footstep'; x: number; z: number; kid: boolean }
  | { type: 'door'; id: string; open: boolean }
  | { type: 'broke'; id: string }
  | { type: 'fixed'; id: string }
  | { type: 'use'; id: string }
  | { type: 'van'; phase: 'arrive' | 'park' | 'leave' }
  | { type: 'tool'; kind: 'inspect' | 'repair' }
  | { type: 'repairDone'; id: string }
  | { type: 'cheer' }
  | { type: 'bark' }
  | { type: 'meow' }
  | { type: 'splash' }
  | { type: 'disaster' }
  | { type: 'click' };

type L = (e: SimEvent) => void;
const ls = new Set<L>();
export const simBus = {
  on(l: L) {
    ls.add(l);
    return () => ls.delete(l);
  },
  emit(e: SimEvent) {
    ls.forEach((l) => l(e));
  },
};
