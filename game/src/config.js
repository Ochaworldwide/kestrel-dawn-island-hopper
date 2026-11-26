// Kestrel Dawn: Island Hopper — shared constants.
// Distances are metres, speeds metres/second, angles radians unless a name
// says otherwise. Heading 0 is north (toward -z), 90 degrees is east (+x).

export const WORLD = {
  islandX: 0,
  islandZ: -250,
  islandRX: 1450,
  islandRZ: 1550,
  seaLevel: 0,
  landHeight: 2,
};

/** The runway: a north-south strip. Land along heading 0 or 180 on it. */
export const RUNWAY = {
  x: 0,
  zNorth: -90,
  zSouth: 490,
  halfWidth: 18,
  heading: 0,
};

/** The six mission rings, flown in order. y is altitude above sea level. */
export const RINGS = [
  { x: 0, z: -260, y: 78, label: 'Harbour Gate' },
  { x: 330, z: -820, y: 105, label: 'Village Climb' },
  { x: 760, z: -480, y: 88, label: 'Lighthouse Run' },
  { x: 430, z: 180, y: 115, label: 'Orchard Turn' },
  { x: -180, z: 330, y: 80, label: 'South Fields' },
  { x: -620, z: -180, y: 125, label: 'Quarry Ridge' },
];
export const RING_RADIUS = 30;
export const RING_PASS_DIST = 36;

export const PLANE = {
  minSpeed: 0,
  maxSpeed: 82,
  stallSpeed: 24,
  takeOffSpeed: 27,
  maxLandingSpeed: 34,
  maxLandingSink: 4.5,
  throttleRate: 0.55,
  pitchMax: 0.46,
  rollMax: 1.05,
};

export const SCORE = {
  perRing: 500,
  timeBonusMax: 3000,
  timeBonusPerSecond: 5,
  landingBonus: 750,
};
