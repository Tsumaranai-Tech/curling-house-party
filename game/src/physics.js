// Stone physics: ice friction, handle curl that bites as the stone slows,
// sweeping that melts the line straight, and granite collisions.

import { SHEET, PHYSICS } from './config.js';

let nextStoneId = 1;

export function makeStone(team, x, y) {
  return {
    id: nextStoneId++, team, x, y, vx: 0, vy: 0,
    spin: 0,            // -1 in-turn (curls down-screen), +1 out-turn, set at delivery
    angle: 0,           // handle rotation, for drawing
    live: true,         // false once out of play
    touched: false,     // has made contact this shot (hog-line rule)
    trail: [],          // recent positions, drawn as the stone's track
  };
}

export function stoneSpeed(stone) { return Math.hypot(stone.vx, stone.vy); }
export function anyStoneMoving(stones) { return stones.some(s => s.live && stoneSpeed(s) > PHYSICS.minSpeed); }

/**
 * Advance every live stone by dt seconds.
 * `sweeping` applies to the delivered stone only: less friction, less curl.
 * Returns collision events [{x, y, strength}] for sound and particles.
 */
export function stepStones(stones, dt, delivered, sweeping) {
  const events = [];
  const sub = Math.max(1, Math.ceil(dt / (1 / 240)));
  const h = dt / sub;
  for (let i = 0; i < sub; i++) {
    for (const s of stones) {
      if (!s.live) continue;
      const speed = stoneSpeed(s);
      if (speed <= 0) continue;
      const isDelivered = delivered && s.id === delivered.id;
      const swept = isDelivered && sweeping && speed > 46;
      // Curl: lateral acceleration grows as the stone slows — the classic late break.
      if (s.spin !== 0 && speed > PHYSICS.minSpeed) {
        const bite = Math.max(0, 1 - speed / 430);
        const curl = PHYSICS.curlAccel * bite * bite * s.spin * (swept ? PHYSICS.sweepCurlFactor : 1);
        const px = -s.vy / speed, py = s.vx / speed; // left of travel
        s.vx += px * curl * h;
        s.vy += py * curl * h;
      }
      // Friction opposes travel; a swept line is a film of water.
      const drag = PHYSICS.friction * (swept ? PHYSICS.sweepFrictionFactor : 1);
      const newSpeed = Math.max(0, speed - drag * h);
      if (newSpeed < PHYSICS.minSpeed * 0.55) { s.vx = 0; s.vy = 0; }
      else { s.vx *= newSpeed / speed; s.vy *= newSpeed / speed; }
      s.x += s.vx * h;
      s.y += s.vy * h;
      s.angle += s.spin * h * (0.35 + speed / 260);
    }
    collideStones(stones, events);
  }
  for (const s of stones) {
    if (!s.live) continue;
    const last = s.trail[s.trail.length - 1];
    if (stoneSpeed(s) > 20 && (!last || Math.hypot(s.x - last.x, s.y - last.y) > 7)) {
      s.trail.push({ x: s.x, y: s.y });
      if (s.trail.length > 90) s.trail.shift();
    }
  }
  return events;
}

/** Equal-mass elastic collisions with a whisper of energy loss and spin transfer. */
function collideStones(stones, events) {
  const r = SHEET.stoneRadius;
  for (let i = 0; i < stones.length; i++) {
    const a = stones[i];
    if (!a.live) continue;
    for (let j = i + 1; j < stones.length; j++) {
      const b = stones[j];
      if (!b.live) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      if (dist === 0 || dist >= r * 2) continue;
      const nx = dx / dist, ny = dy / dist;
      const overlap = r * 2 - dist;
      a.x -= nx * overlap / 2; a.y -= ny * overlap / 2;
      b.x += nx * overlap / 2; b.y += ny * overlap / 2;
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rel <= 0) continue;
      const impulse = rel * (1 + PHYSICS.restitution) / 2;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      // A struck stone picks up a little of the striker's handle.
      b.spin = clamp(b.spin + a.spin * 0.25, -1, 1);
      a.spin *= 0.72;
      a.touched = b.touched = true;
      if (rel > 26) events.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, strength: Math.min(1, rel / 340) });
    }
  }
}

/** Remove stones that have left play: over a side line, through the back, or short of the far hog. */
export function retireOutOfPlay(stones, delivered) {
  const r = SHEET.stoneRadius;
  for (const s of stones) {
    if (!s.live || stoneSpeed(s) > PHYSICS.minSpeed) continue;
    if (s.y < SHEET.top + r * 0.4 || s.y > SHEET.bottom - r * 0.4) s.live = false;
    else if (s.x > SHEET.backLineX + r) s.live = false;
    else if (s.x < SHEET.left + r) s.live = false;
  }
  // Hog-line rule: the delivered stone must fully cross the far hog line,
  // unless it made contact on the way.
  if (delivered && delivered.live && !delivered.touched
      && stoneSpeed(delivered) <= PHYSICS.minSpeed
      && delivered.x + r < SHEET.hogFarX) {
    delivered.live = false;
    delivered.hogged = true;
  }
}

export function distanceToButton(stone) {
  return Math.hypot(stone.x - SHEET.houseX, stone.y - SHEET.houseY);
}

export function inHouse(stone) {
  return stone.live && distanceToButton(stone) <= SHEET.houseRadius + SHEET.stoneRadius;
}

/**
 * Score an end: the team owning the closest stone counts every one of its
 * stones nearer the button than the opponent's best. Returns {team, points}
 * with team -1 for a blank end.
 */
export function scoreEnd(stones) {
  const counting = stones.filter(inHouse)
    .map(s => ({ team: s.team, d: distanceToButton(s) }))
    .sort((a, b) => a.d - b.d);
  if (counting.length === 0) return { team: -1, points: 0 };
  const winner = counting[0].team;
  let points = 0;
  for (const c of counting) {
    if (c.team !== winner) break;
    points++;
  }
  return { team: winner, points };
}

/** Simulate a delivery's path (no collisions) for the aim preview. */
export function previewPath(angle, charge, spin) {
  const ghost = makeStone(0, SHEET.hackX, SHEET.centreY);
  const speed = PHYSICS.minWeight + (PHYSICS.maxWeight - PHYSICS.minWeight) * charge;
  ghost.vx = Math.cos(angle) * speed;
  ghost.vy = Math.sin(angle) * speed;
  ghost.spin = spin;
  const points = [];
  const stones = [ghost];
  for (let t = 0; t < 9 && stoneSpeed(ghost) > PHYSICS.minSpeed; t += 1 / 30) {
    stepStones(stones, 1 / 30, ghost, false);
    if (points.length === 0 || Math.hypot(ghost.x - points[points.length - 1].x, ghost.y - points[points.length - 1].y) > 16) {
      points.push({ x: ghost.x, y: ghost.y });
    }
    if (ghost.x > SHEET.right || ghost.y < SHEET.top || ghost.y > SHEET.bottom) break;
  }
  return points;
}

export function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
