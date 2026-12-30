// The Marigold skip: reads the house, calls a shot — draw, guard, freeze or
// take-out — then solves aim against the same curl physics the player faces.

import { SHEET, PHYSICS, chargeForDistance } from './config.js';
import { makeStone, stepStones, stoneSpeed, distanceToButton, inHouse, clamp } from './physics.js';

export const DIFFICULTIES = [
  { id: 'club',   label: 'CLUB',   angleError: 0.011, weightError: 0.045, aggression: 0.45 },
  { id: 'league', label: 'LEAGUE', angleError: 0.006, weightError: 0.026, aggression: 0.65 },
  { id: 'skip',   label: 'SKIP',   angleError: 0.003, weightError: 0.014, aggression: 0.82 },
];

/**
 * Decide the AI's shot. `stones` are live stones, `stonesLeft` counts this
 * team's remaining deliveries including this one, `hammer` says who holds it.
 * Returns { angle, charge, spin, call, sweepUntil } ready to deliver.
 */
export function planShot(stones, team, stonesLeft, hammer, difficulty, rng) {
  const mine = stones.filter(s => s.team === team && s.live);
  const theirs = stones.filter(s => s.team !== team && s.live);
  const houseMine = mine.filter(inHouse).sort((a, b) => distanceToButton(a) - distanceToButton(b));
  const houseTheirs = theirs.filter(inHouse).sort((a, b) => distanceToButton(a) - distanceToButton(b));
  const shotStone = [...houseMine, ...houseTheirs].sort((a, b) => distanceToButton(a) - distanceToButton(b))[0];
  const lastStone = stonesLeft === 1;
  const spin = rng() < 0.5 ? -1 : 1;

  // Take-out: they hold shot, the stone is reachable, and the end is late
  // enough (or we hold hammer and can afford the exchange).
  if (shotStone && shotStone.team !== team && houseTheirs.length > 0) {
    const guarded = theirs.some(s => s.live && !inHouse(s)
      && s.x > SHEET.hogFarX - 40 && s.x < shotStone.x - 30
      && Math.abs(s.y - shotStone.y) < 46);
    const worthIt = lastStone || stonesLeft <= 2 || rng() < difficulty.aggression;
    if (!guarded && worthIt) {
      const charge = clamp(chargeForDistance(shotStone.x - SHEET.hackX + 330), 0.62, 0.98);
      return finish(shotStone.x, shotStone.y, charge, spin, 'Take-out on the shot stone', difficulty, rng, 0);
    }
    // Freeze: draw in behind their shot stone and sit on it.
    if (!lastStone || hammer === team) {
      const tx = shotStone.x - SHEET.stoneRadius * 2 - 4;
      const charge = clamp(chargeForDistance(tx - SHEET.hackX), 0.3, 0.75);
      return finish(tx, shotStone.y, charge, spin, 'Freeze to the shot stone', difficulty, rng, 0.75);
    }
  }

  // Guard: we hold shot — protect it with a stone in front of the house.
  if (shotStone && shotStone.team === team && !lastStone && houseMine.length >= 1) {
    const gx = SHEET.houseX - SHEET.houseRadius - 66;
    const charge = clamp(chargeForDistance(gx - SHEET.hackX), 0.18, 0.55);
    return finish(gx, shotStone.y + (rng() - 0.5) * 26, charge, spin,
      'Guard in front of the house', difficulty, rng, 0.4);
  }

  // Draw: to the button, or to a counting spot beside our own stone.
  const offset = houseMine.length > 0 && rng() < 0.5
    ? { x: SHEET.houseX + 34, y: SHEET.houseY + (rng() < 0.5 ? -62 : 62) }
    : { x: SHEET.houseX + (rng() - 0.5) * 30, y: SHEET.houseY + (rng() - 0.5) * 44 };
  const charge = clamp(chargeForDistance(offset.x - SHEET.hackX), 0.3, 0.72);
  const call = lastStone && hammer === team ? 'Hammer draw for the point' : 'Draw to the button';
  return finish(offset.x, offset.y, charge, spin, call, difficulty, rng, 0.8);
}

/** Solve the aim angle that puts the curling stone through (tx, ty), then add human error. */
function finish(tx, ty, charge, spin, call, difficulty, rng, sweepUntil) {
  let angle = Math.atan2(ty - SHEET.centreY, tx - SHEET.hackX);
  for (let i = 0; i < 14; i++) {
    const yAtTarget = simulateYAtX(angle, charge, spin, tx);
    const err = ty - yAtTarget;
    if (Math.abs(err) < 1.5) break;
    angle += err / Math.max(200, tx - SHEET.hackX);
    angle = clamp(angle, -PHYSICS.maxAimAngle, PHYSICS.maxAimAngle);
  }
  const gauss = () => (rng() + rng() + rng() - 1.5) / 1.5;
  return {
    angle: clamp(angle + gauss() * difficulty.angleError, -PHYSICS.maxAimAngle, PHYSICS.maxAimAngle),
    charge: clamp(charge + gauss() * difficulty.weightError, 0.08, 1),
    spin, call, sweepUntil, targetX: tx,
  };
}

/** Where a ghost delivery crosses x = tx (or stops, if it never gets there). */
function simulateYAtX(angle, charge, spin, tx) {
  const ghost = makeStone(0, SHEET.hackX, SHEET.centreY);
  const speed = PHYSICS.minWeight + (PHYSICS.maxWeight - PHYSICS.minWeight) * charge;
  ghost.vx = Math.cos(angle) * speed;
  ghost.vy = Math.sin(angle) * speed;
  ghost.spin = spin;
  let prev = { x: ghost.x, y: ghost.y };
  for (let t = 0; t < 9 && stoneSpeed(ghost) > PHYSICS.minSpeed; t += 1 / 60) {
    prev = { x: ghost.x, y: ghost.y };
    stepStones([ghost], 1 / 60, ghost, false);
    if (prev.x < tx && ghost.x >= tx) {
      const f = (tx - prev.x) / Math.max(1e-6, ghost.x - prev.x);
      return prev.y + (ghost.y - prev.y) * f;
    }
  }
  return ghost.y;
}
