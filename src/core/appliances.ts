import type { ApplianceId, ApplianceMeta } from './types';

export const APPLIANCES: ApplianceMeta[] = [
  {
    id: 'fridge',
    type: 'refrigerator',
    name: 'Refrigerator',
    room: 'kitchen',
    breakdown: 'warm',
    workingText: 'Keeps the family snacks nicely chilled.',
    brokenText: 'The fridge stopped cooling! It is sweating, dripping and the ice cream is having a very bad day.',
    shareCaption: 'My Fridge Gave Up on Cold!',
  },
  {
    id: 'freezer',
    type: 'freezer',
    name: 'Freezer',
    room: 'kitchen',
    breakdown: 'ice',
    workingText: 'Quietly keeping the peas frozen.',
    brokenText: 'The freezer is covered in ice - it started its own little ice age!',
    shareCaption: 'My Fridge Started an Ice Age!',
  },
  {
    id: 'oven',
    type: 'oven',
    name: 'Oven',
    room: 'kitchen',
    breakdown: 'smoke',
    workingText: 'Ready for dinner (and the occasional cookie).',
    brokenText: 'Smoke is puffing out of the oven. Dinner is going to be... crispy.',
    shareCaption: 'Breakfast Went Terribly Wrong!',
  },
  {
    id: 'cooktop',
    type: 'cooktop',
    name: 'Cooktop',
    room: 'kitchen',
    breakdown: 'flare',
    workingText: 'Four burners, zero complaints.',
    brokenText: 'The burners are flaring up like a tiny dragon. Soup anyone?',
    shareCaption: 'Dinner Turned Into a Dragon Show!',
  },
  {
    id: 'hood',
    type: 'rangeHood',
    name: 'Range Hood',
    room: 'kitchen',
    breakdown: 'smoke',
    workingText: 'Whisks cooking smells away.',
    brokenText: 'The range hood gave up sucking - the smoke just hangs around the kitchen.',
    shareCaption: 'My Kitchen Is Now a Smoke Machine!',
  },
  {
    id: 'dishwasher',
    type: 'dishwasher',
    name: 'Dishwasher',
    room: 'kitchen',
    breakdown: 'suds',
    workingText: 'Sparkling dishes, no hands needed.',
    brokenText: 'Soap bubbles are escaping the dishwasher and taking over the kitchen floor!',
    shareCaption: 'I Turned My Kitchen Into a Bubble Bath!',
  },
  {
    id: 'microwave',
    type: 'microwave',
    name: 'Microwave',
    room: 'kitchen',
    breakdown: 'sparks',
    workingText: 'Reheats yesterday\'s pizza in seconds.',
    brokenText: 'The microwave is throwing a tiny fireworks show. Please do not microwave the foil!',
    shareCaption: 'My Microwave Started a Fireworks Show!',
  },
  {
    id: 'coffee',
    type: 'coffeeMachine',
    name: 'Coffee Machine',
    room: 'kitchen',
    breakdown: 'coffee',
    workingText: 'The morning hero of every family.',
    brokenText: 'The coffee machine is spraying coffee everywhere. Morning is cancelled!',
    shareCaption: 'My Coffee Machine Went Rogue!',
  },
  {
    id: 'toaster',
    type: 'toaster',
    name: 'Toaster',
    room: 'kitchen',
    breakdown: 'toast',
    workingText: 'Golden-brown toast on demand.',
    brokenText: 'The toaster keeps launching burnt toast into the air!',
    shareCaption: 'Breakfast Went Terribly Wrong!',
  },
  {
    id: 'washer',
    type: 'washer',
    name: 'Washing Machine',
    room: 'laundry',
    breakdown: 'leak',
    workingText: 'Spinning through the family laundry.',
    brokenText: 'The washing machine is leaking! There is water all over the laundry floor.',
    shareCaption: 'I Broke the Washing Machine!',
  },
  {
    id: 'dryer',
    type: 'dryer',
    name: 'Dryer',
    room: 'laundry',
    breakdown: 'stuck',
    workingText: 'Warm, fluffy towels coming up.',
    brokenText: 'The dryer stopped spinning and is shaking out lint puffs. The socks are stuck!',
    shareCaption: 'My Dryer Ate All My Socks!',
  },
  {
    id: 'garageFridge',
    type: 'refrigerator',
    name: 'Garage Fridge',
    room: 'garage',
    breakdown: 'warm',
    workingText: 'The extra fridge for drinks and leftovers.',
    brokenText: 'The garage fridge stopped cooling. The drinks are getting warm and the floor is wet!',
    shareCaption: 'My Garage Fridge Quit on Me!',
  },
  {
    id: 'garageFreezer',
    type: 'freezer',
    name: 'Garage Freezer',
    room: 'garage',
    breakdown: 'ice',
    workingText: 'Bulk steaks and ice-cream tubs, safe and frozen.',
    brokenText: 'The garage freezer is frosting over like a glacier!',
    shareCaption: 'My Freezer Started an Ice Age!',
  },
];

export const APPLIANCE_IDS = APPLIANCES.map((a) => a.id);
export const APPLIANCE_BY_ID = Object.fromEntries(APPLIANCES.map((a) => [a.id, a])) as Record<ApplianceId, ApplianceMeta>;

export const GENERIC_CAPTIONS = ['Can You Break More Than Me?', 'CASI to the Rescue!', 'Break It Virtually. Fix It Professionally.'];

export function isApplianceId(v: string): v is ApplianceId {
  return (APPLIANCE_IDS as string[]).includes(v);
}

/** Short URL-friendly aliases for deep links, e.g. ?break=washing-machine */
export const ALIASES: Record<string, ApplianceId> = {
  washer: 'washer',
  'washing-machine': 'washer',
  washingmachine: 'washer',
  dryer: 'dryer',
  fridge: 'fridge',
  refrigerator: 'fridge',
  freezer: 'freezer',
  oven: 'oven',
  stove: 'cooktop',
  cooktop: 'cooktop',
  hood: 'hood',
  rangehood: 'hood',
  dishwasher: 'dishwasher',
  microwave: 'microwave',
  coffee: 'coffee',
  coffeemachine: 'coffee',
  toaster: 'toaster',
  garagefridge: 'garageFridge',
  garagefreezer: 'garageFreezer',
};

export function parseApplianceId(v: string): ApplianceId | null {
  const k = v.trim().toLowerCase().replace(/[_\s]/g, '');
  if (ALIASES[k]) return ALIASES[k];
  const found = APPLIANCE_IDS.find((i) => i.toLowerCase() === k);
  return found ?? null;
}
