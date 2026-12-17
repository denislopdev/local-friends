/**
 * ============================================================================
 *  CASI APPLIANCES - SERVICES & PRICES CATALOG  (owner-editable)
 * ============================================================================
 *
 *  For every appliance type:
 *    serviced        true  = CASI repairs this appliance type for real.
 *                    false = virtual only: the site will NOT offer a real
 *                            repair booking for it.
 *                    >>> OWNER TO CONFIRM <<< which types you really service.
 *                    Until confirmed, all types below default to true so the
 *                    demo is complete, except small countertop appliances
 *                    (coffee machine, toaster), which default to virtual-only.
 *    diagnosticFee   a number in CAD (e.g. 89) or null. null shows "Request a Quote".
 *    repairFrom      a number in CAD or null. null shows "Request a Quote".
 *    repairInfo      short, general, non-binding description of real repairs.
 *
 *  No real prices were invented: every price is null until you supply it.
 * ============================================================================
 */

export type ApplianceType =
  | 'refrigerator'
  | 'freezer'
  | 'oven'
  | 'cooktop'
  | 'rangeHood'
  | 'dishwasher'
  | 'microwave'
  | 'coffeeMachine'
  | 'toaster'
  | 'washer'
  | 'dryer';

export interface ServiceEntry {
  label: string;
  serviced: boolean;
  diagnosticFee: number | null;
  repairFrom: number | null;
  repairInfo: string;
}

export const services: Record<ApplianceType, ServiceEntry> = {
  refrigerator: {
    label: 'Refrigerator',
    serviced: true,
    diagnosticFee: null,
    repairFrom: null,
    repairInfo:
      'A fridge that stops cooling can have many causes (for example fans, door seals, defrost parts or controls). A technician diagnoses it on site and explains the options before any work.',
  },
  freezer: {
    label: 'Freezer',
    serviced: true,
    diagnosticFee: null,
    repairFrom: null,
    repairInfo:
      'Heavy frost or ice build-up in a freezer often points to a defrost or door-seal problem. A technician can inspect it and explain the repair options.',
  },
  oven: {
    label: 'Oven',
    serviced: true,
    diagnosticFee: null,
    repairFrom: null,
    repairInfo:
      'Ovens that smoke, heat unevenly or do not heat can have element, sensor or control issues. If you smell gas or see real smoke, stop using it and call a professional.',
  },
  cooktop: {
    label: 'Cooktop',
    serviced: true,
    diagnosticFee: null,
    repairFrom: null,
    repairInfo:
      'Burners that will not light, click constantly or heat unevenly are common cooktop complaints. A technician can inspect igniters, elements and controls.',
  },
  rangeHood: {
    label: 'Range Hood',
    serviced: true,
    diagnosticFee: null,
    repairFrom: null,
    repairInfo:
      'A range hood that does not pull smoke away may have a fan, motor or filter issue. A technician can check it.',
  },
  dishwasher: {
    label: 'Dishwasher',
    serviced: true,
    diagnosticFee: null,
    repairFrom: null,
    repairInfo:
      'Too many suds, leaks or poor draining in a dishwasher can come from the wrong detergent, drain or pump problems, or door seals. A technician can find the cause.',
  },
  microwave: {
    label: 'Microwave',
    serviced: true,
    diagnosticFee: null,
    repairFrom: null,
    repairInfo:
      'A microwave that sparks should be unplugged and not used. Many microwaves are not worth repairing - a technician can advise honestly.',
  },
  coffeeMachine: {
    label: 'Coffee Machine',
    serviced: false,
    diagnosticFee: null,
    repairFrom: null,
    repairInfo: 'Small countertop appliances are shown here for fun. Confirm in services.config.ts if CASI repairs them.',
  },
  toaster: {
    label: 'Toaster',
    serviced: false,
    diagnosticFee: null,
    repairFrom: null,
    repairInfo: 'Small countertop appliances are shown here for fun. Confirm in services.config.ts if CASI repairs them.',
  },
  washer: {
    label: 'Washing Machine',
    serviced: true,
    diagnosticFee: null,
    repairFrom: null,
    repairInfo:
      'A leaking washer can come from hoses, the door seal, the pump or the drain. A technician can find the source and explain what is needed.',
  },
  dryer: {
    label: 'Dryer',
    serviced: true,
    diagnosticFee: null,
    repairFrom: null,
    repairInfo:
      'A dryer that does not spin or heat can have belt, motor, thermal-fuse or vent problems. A technician can diagnose it on site.',
  },
};

/** Short bullet list shown in the crawlable "Services" section. */
export const servicesList = (Object.keys(services) as ApplianceType[])
  .filter((k) => services[k].serviced)
  .map((k) => services[k].label);

export function priceText(value: number | null): string {
  return value === null ? 'Request a Quote' : `$${value} CAD`;
}
