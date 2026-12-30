// Tidewater Curling — sheet geometry, teams, and match format.
// The sheet runs left (hack) to right (house) so the whole rink fits a 16:9 window.

export const VIEW = { width: 1280, height: 720 };

export const SHEET = {
  left: 36, right: 1244, top: 92, bottom: 604,          // ice surface
  centreY: 348,                                          // centre line
  hackX: 168,                                            // delivery point
  hogNearX: 452, hogFarX: 884,                           // hog lines
  backLineX: 1216,
  houseX: 1052, houseY: 348, houseRadius: 148,           // the 12-foot ring
  rings: [148, 99, 50, 17],                              // 12ft, 8ft, 4ft, button
  stoneRadius: 17,
};

export const TEAMS = [
  { id: 'ember',    name: 'EMBER',    short: 'EMB', stone: '#d93a2b', dark: '#8f1d12', light: '#ff8a70', ink: '#ffd9cf' },
  { id: 'marigold', name: 'MARIGOLD', short: 'MAR', stone: '#f2b705', dark: '#9a7200', light: '#ffe27a', ink: '#fff3c4' },
];

export const MATCH = {
  ends: 6,                 // club format: six ends
  stonesPerTeam: 6,        // six stones each per end — brisk, still tactical
  aiTeam: 1,               // in solo mode the player is Ember, the AI is Marigold
};

export const PHYSICS = {
  friction: 54,            // px/s^2 of ice drag on a running stone
  sweepFrictionFactor: 0.52, // sweeping melts a film of water: far less drag
  sweepCurlFactor: 0.42,   // ...and the stone holds its line instead of curling
  curlAccel: 30,           // max lateral curl acceleration as the stone slows
  restitution: 0.94,       // granite-on-granite bounce
  minSpeed: 9,             // below this a stone is at rest
  minWeight: 150,          // slowest delivery (px/s)
  maxWeight: 590,          // fastest delivery: a firm take-out
  maxAimAngle: 0.24,       // radians either side of straight down the sheet
};

// Weight presets shown on the power meter, as fractions of the charge bar.
export const WEIGHT_ZONES = [
  { upTo: 0.30, label: 'GUARD' },
  { upTo: 0.58, label: 'DRAW' },
  { upTo: 0.80, label: 'HIT & ROLL' },
  { upTo: 1.01, label: 'TAKE-OUT' },
];

export function weightZoneName(fraction) {
  for (const zone of WEIGHT_ZONES) if (fraction <= zone.upTo) return zone.label;
  return 'TAKE-OUT';
}

/** Delivery speed for a charge fraction 0..1. */
export function speedForCharge(fraction) {
  return PHYSICS.minWeight + (PHYSICS.maxWeight - PHYSICS.minWeight) * fraction;
}

/** Charge fraction whose stone, unswept and unobstructed, stops after `distance` px. */
export function chargeForDistance(distance) {
  const speed = Math.sqrt(2 * PHYSICS.friction * Math.max(0, distance));
  return (speed - PHYSICS.minWeight) / (PHYSICS.maxWeight - PHYSICS.minWeight);
}
