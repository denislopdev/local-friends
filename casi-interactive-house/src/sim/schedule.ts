import type { ApplianceId, CharacterId } from '../core/types';
import type { PoseAnim } from '../world/layout';

export interface Step {
  spot: string | string[];
  /** duration range in game minutes */
  min: number;
  max: number;
  appliance?: ApplianceId;
  /** stay until this hour of day (sleeping) */
  untilHour?: number;
  anim?: PoseAnim;
}

export interface Activity {
  id: string;
  who: CharacterId;
  from: number;
  to: number;
  weight: number;
  steps: Step[];
}

const S = (spot: string | string[], min: number, max: number, extra: Partial<Step> = {}): Step => ({ spot, min, max, ...extra });

const DINE = ['dineS1', 'dineS2', 'dineN1', 'dineN2'];
const SOFA = ['sofa1', 'sofa3', 'sofa2', 'armA', 'armB'];
const SOFA_ONLY = ['sofa2', 'sofa1', 'sofa3'];
const POOL = ['pool1', 'pool2', 'pool3'];
const LOUNGE = ['loungeA', 'loungeB'];
const PATIO = ['patioA', 'patioB'];

let n = 0;
const act = (who: CharacterId, from: number, to: number, weight: number, steps: Step[]): Activity => ({ id: `${who}-${n++}`, who, from, to, weight, steps });

export const ACTIVITIES: Activity[] = [
  // ---------------------------------------------------------------- man
  act('man', 22.5, 6.5, 1, [S('bedMan', 0, 0, { untilHour: 6.5 })]),
  act('man', 6.5, 9, 3, [S('shower', 12, 18), S('coffee', 5, 8, { appliance: 'coffee' }), S('toaster', 4, 6, { appliance: 'toaster' }), S(DINE, 20, 30)]),
  act('man', 6.5, 9, 1, [S('vanity', 6, 9), S('coffee', 5, 8, { appliance: 'coffee' }), S(DINE, 20, 30)]),
  act('man', 9, 12, 3, [S('garageFridge', 3, 5, { appliance: 'garageFridge' }), S('workbench', 40, 70)]),
  act('man', 9, 12, 2, [S('carHood', 30, 50)]),
  act('man', 9, 12, 2, [S('plant', 8, 12), SOFA_ONLY.length ? S(SOFA, 40, 60) : S(SOFA, 40, 60)]),
  act('man', 9, 12, 1, [S('coffee', 5, 8, { appliance: 'coffee' }), S(PATIO, 30, 50)]),
  act('man', 12, 13.5, 3, [S('microwave', 5, 7, { appliance: 'microwave' }), S(DINE, 25, 35)]),
  act('man', 12, 13.5, 1, [S('fridge', 3, 5, { appliance: 'fridge' }), S(DINE, 25, 35)]),
  act('man', 13.5, 17, 5, [S(POOL, 40, 70)]),
  act('man', 13.5, 17, 2, [S(LOUNGE, 40, 60)]),
  act('man', 13.5, 17, 2, [S('workbench', 40, 60)]),
  act('man', 13.5, 17, 1, [S(PATIO, 40, 60)]),
  act('man', 17, 18.5, 3, [S('fridge', 3, 4, { appliance: 'fridge' }), S('bbq', 45, 65)]),
  act('man', 18.5, 19.8, 1, [S(DINE, 40, 50)]),
  act('man', 19.8, 22.5, 4, [S(SOFA, 60, 100)]),
  act('man', 19.8, 22.5, 2, [S('fridge', 3, 5, { appliance: 'fridge' }), S(SOFA, 40, 60)]),
  // -------------------------------------------------------------- woman
  act('woman', 22.5, 6.7, 1, [S('bedWoman', 0, 0, { untilHour: 6.7 })]),
  act('woman', 6.7, 9, 3, [S('wardrobe', 5, 8), S('vanity', 8, 12), S('cooktop', 15, 20, { appliance: 'cooktop' }), S(DINE, 20, 30)]),
  act('woman', 6.7, 9, 2, [S('vanity', 8, 12), S('oven', 8, 12, { appliance: 'oven' }), S('cooktop', 10, 15, { appliance: 'cooktop' }), S(DINE, 20, 30), S('dishwasher', 6, 9, { appliance: 'dishwasher' })]),
  act('woman', 9, 11.5, 4, [S('basket', 4, 6), S('washer', 6, 8, { appliance: 'washer' }), S('sink', 8, 12)]),
  act('woman', 9, 12, 2, [S('dishwasher', 8, 10, { appliance: 'dishwasher' }), S('sink', 8, 12)]),
  act('woman', 9, 12, 2, [S('plant', 8, 12), S('armA', 40, 60)]),
  act('woman', 11, 17, 3, [S('washer', 4, 6, { appliance: 'washer' }), S('dryer', 6, 8, { appliance: 'dryer' }), S('basket', 5, 8)]),
  act('woman', 11.5, 13.5, 3, [S('fridge', 3, 4, { appliance: 'fridge' }), S('microwave', 4, 6, { appliance: 'microwave' }), S(DINE, 25, 35)]),
  act('woman', 13.5, 17, 4, [S(LOUNGE, 45, 70)]),
  act('woman', 13.5, 17, 2, [S(['armA', 'armB'], 40, 60)]),
  act('woman', 13.5, 17, 2, [S(PATIO, 40, 60)]),
  act('woman', 13.5, 17, 1, [S('freezer', 3, 4, { appliance: 'freezer' }), S('coffee', 5, 7, { appliance: 'coffee' }), S(SOFA, 30, 50)]),
  act('woman', 17, 18.5, 3, [S('fridge', 3, 4, { appliance: 'fridge' }), S('cooktop', 20, 25, { appliance: 'cooktop' }), S('oven', 10, 15, { appliance: 'oven' })]),
  act('woman', 18.5, 19.8, 1, [S(DINE, 40, 50)]),
  act('woman', 19.8, 22.5, 3, [S('dishwasher', 8, 10, { appliance: 'dishwasher' }), S(SOFA, 60, 90)]),
  act('woman', 19.8, 22.5, 2, [S('tub', 30, 40), S('vanity', 8, 10)]),
  // -------------------------------------------------------------- child
  act('child', 21, 7.2, 1, [S('kidBed', 0, 0, { untilHour: 7.2 })]),
  act('child', 7.2, 8.8, 2, [S('fridge', 3, 4, { appliance: 'fridge' }), S('toaster', 4, 6, { appliance: 'toaster' }), S(DINE, 20, 30)]),
  act('child', 7.2, 8.8, 1, [S('vanity', 5, 8), S(DINE, 20, 30)]),
  act('child', 8.8, 12, 3, [S('toyBox', 35, 60)]),
  act('child', 8.8, 12, 2, [S('kidDesk', 40, 60)]),
  act('child', 8.8, 12, 3, [S('play1', 35, 60)]),
  act('child', 8.8, 12, 1, [S(SOFA, 40, 50)]),
  act('child', 12, 13.3, 2, [S('fridge', 3, 4, { appliance: 'fridge' }), S(DINE, 25, 30)]),
  act('child', 13.3, 17.5, 4, [S(POOL, 40, 70)]),
  act('child', 13.3, 17.5, 3, [S('play1', 35, 55)]),
  act('child', 13.3, 17.5, 2, [S('toyBox', 30, 50)]),
  act('child', 17.5, 18.5, 2, [S(SOFA_ONLY, 35, 50)]),
  act('child', 18.5, 19.8, 1, [S(DINE, 40, 50)]),
  act('child', 19.8, 21, 2, [S(SOFA_ONLY, 30, 50)]),
  act('child', 19.8, 21, 1, [S('toyBox', 25, 35)]),
  // ---------------------------------------------------------------- dog
  act('dog', 21, 7, 1, [S('dogBed', 0, 0, { untilHour: 7 })]),
  act('dog', 7, 21, 3, [S('dogBed', 30, 60)]),
  act('dog', 7, 21, 2, [S('dogBowl', 4, 6)]),
  act('dog', 7, 21, 2, [S('doghouse', 30, 50)]),
  act('dog', 12, 18, 3, [S('petPool', 25, 40)]),
  act('dog', 7, 21, 3, [S(['petPlay1', 'petPlay2'], 25, 40)]),
  act('dog', 7, 21, 1, [S(['petStroll1', 'petStroll2'], 8, 14)]),
  // ---------------------------------------------------------------- cat
  act('cat', 21, 7, 1, [S('catBed', 0, 0, { untilHour: 7 })]),
  act('cat', 7, 21, 3, [S('catTower', 40, 70)]),
  act('cat', 7, 21, 2, [S('catRug', 30, 60)]),
  act('cat', 7, 21, 2, [S('catBed', 40, 60)]),
  act('cat', 7, 21, 1, [S('dogBowl', 3, 5)]),
];

export function inHours(h: number, from: number, to: number) {
  return from <= to ? h >= from && h < to : h >= from || h < to;
}

export function pickActivity(who: CharacterId, hour: number, rnd = Math.random): Activity | null {
  const list = ACTIVITIES.filter((a) => a.who === who && inHours(hour, a.from, a.to));
  if (!list.length) return null;
  const total = list.reduce((s, a) => s + a.weight, 0);
  let r = rnd() * total;
  for (const a of list) {
    r -= a.weight;
    if (r <= 0) return a;
  }
  return list[0];
}
