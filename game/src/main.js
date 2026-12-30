// Tidewater Curling — match flow: ends, hammer, turns, delivery, sweeping,
// the AI skip's replies, scoring, and the staged scenes used for screenshots.

import { VIEW, SHEET, TEAMS, MATCH, PHYSICS, weightZoneName, speedForCharge } from './config.js';
import { makeStone, stepStones, anyStoneMoving, retireOutOfPlay, scoreEnd, previewPath, stoneSpeed, clamp } from './physics.js';
import { planShot, DIFFICULTIES } from './ai.js';
import { drawScene, TITLE_BUTTONS } from './render.js';
import { RinkAudio } from './audio.js';

const canvas = document.getElementById('rink');
const ctx = canvas.getContext('2d');
document.getElementById('fallback').remove();
const audio = new RinkAudio();
const params = new URLSearchParams(location.search);

let rngState = (Number(params.get('seed')) || 987654321) >>> 0;
function rng() { rngState = (rngState * 1664525 + 1013904223) >>> 0; return rngState / 4294967296; }

const game = {
  mode: 'solo', difficulty: 1, difficultyLabel: DIFFICULTIES[1].label,
  phase: 'title', stones: [], end: 1, hammer: 0, turnTeam: 1,
  thrown: [0, 0], scores: [0, 0], endScores: [],
  aimAngle: 0, charge: 0.45, spin: 1, preview: [],
  delivered: null, sweeping: false, sweepHeat: 0, brushTrail: [],
  particles: [], banner: null, commentary: '', hint: '',
  help: false, paused: false, winner: -1, mouse: { x: 640, y: 348 },
  aiTimer: 0, aiPlan: null, chargeDir: 1, settleTimer: 0, shotNumber: 0,
};

function isHumanTurn() {
  return game.mode === 'hotseat' || game.turnTeam !== MATCH.aiTeam;
}

function startMatch(mode) {
  game.mode = mode;
  game.scores = [0, 0]; game.endScores = [];
  game.end = 1; game.hammer = rng() < 0.5 ? 0 : 1;
  startEnd();
  showBanner(`END 1 — ${TEAMS[game.hammer].name} HAS THE HAMMER`,
    mode === 'hotseat' ? 'Two players, one sheet. Ember throws first stone after Marigold… in turn order.'
      : 'You are Ember. Out-draw the Marigold skip.');
}

function startEnd() {
  game.stones = []; game.thrown = [0, 0]; game.shotNumber = 0;
  game.delivered = null; game.brushTrail = []; game.particles = [];
  game.turnTeam = 1 - game.hammer; // hammer throws last, so the other team leads
  beginTurn();
}

function beginTurn() {
  game.phase = 'aim';
  game.aimAngle = 0; game.charge = 0.45; game.spin = game.turnTeam === 0 ? 1 : -1;
  game.sweepHeat = 0; game.sweeping = false; game.delivered = null;
  game.shotNumber++;
  const who = game.mode === 'solo' && game.turnTeam === MATCH.aiTeam
    ? 'Marigold skip is reading the house…' : `${TEAMS[game.turnTeam].name} to throw`;
  const last = game.thrown[game.turnTeam] === MATCH.stonesPerTeam - 1;
  game.commentary = last && game.hammer === game.turnTeam
    ? `🔨 Hammer stone — ${who.toLowerCase()}` : who;
  game.hint = isHumanTurn()
    ? 'Aim with mouse / ←→ · Q/E handle · hold mouse or SPACE for weight, release to deliver'
    : 'The skip calls the shot…';
  if (!isHumanTurn()) {
    const stonesLeft = MATCH.stonesPerTeam - game.thrown[game.turnTeam];
    game.aiPlan = planShot(game.stones, game.turnTeam, stonesLeft, game.hammer,
      DIFFICULTIES[game.difficulty], rng);
    game.aiTimer = 1.15;
    game.commentary = `Marigold calls: “${game.aiPlan.call}.”`;
  }
  refreshPreview();
}

function refreshPreview() {
  game.preview = previewPath(game.aimAngle, game.charge, game.spin);
}

function deliver(angle, charge, spin) {
  const stone = makeStone(game.turnTeam, SHEET.hackX, SHEET.centreY);
  const speed = speedForCharge(charge);
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.spin = spin;
  stone.angle = spin * 0.5;
  game.stones.push(stone);
  game.delivered = stone;
  game.thrown[game.turnTeam]++;
  game.phase = 'sliding';
  game.sweepHeat = 0;
  game.commentary = `${TEAMS[game.turnTeam].name} delivers — ${weightZoneName(charge).toLowerCase()} weight, ${spin > 0 ? 'out-turn' : 'in-turn'}.`;
  game.hint = isHumanTurn()
    ? 'Hold mouse / S to sweep: farther and straighter. Ease off to let it curl.'
    : 'Watch the line…';
}

function finishShot() {
  retireOutOfPlay(game.stones, game.delivered);
  const d = game.delivered;
  if (d && d.hogged) {
    game.commentary = 'Hogged! Short of the far hog line — stone removed.';
    showBanner('HOGGED', 'The stone never crossed the far hog line.');
  } else if (d && !d.live) {
    game.commentary = 'Through the house and out the back.';
  } else {
    const { team, points } = scoreEnd(game.stones);
    game.commentary = team === -1 ? 'House is empty — nobody counting yet.'
      : `${TEAMS[team].name} sits ${points} counting.`;
  }
  game.delivered = null; game.sweeping = false;
  const done = game.thrown[0] >= MATCH.stonesPerTeam && game.thrown[1] >= MATCH.stonesPerTeam;
  if (done) { finishEnd(); return; }
  game.turnTeam = 1 - game.turnTeam;
  game.phase = 'banner';
  game.settleTimer = 0.85;
}

function finishEnd() {
  const { team, points } = scoreEnd(game.stones);
  const row = [0, 0];
  if (team >= 0) { row[team] = points; game.scores[team] += points; }
  game.endScores[game.end - 1] = row;
  if (team === -1) {
    showBanner(`END ${game.end} — BLANKED`, `${TEAMS[game.hammer].name} keeps the hammer.`);
    game.commentary = 'Blank end — hammer stays put.';
  } else {
    showBanner(`END ${game.end} — ${TEAMS[team].name} SCORES ${points}`,
      `Match score ${game.scores[0]} — ${game.scores[1]}. Hammer passes to ${TEAMS[1 - team].name}.`);
    game.commentary = `${TEAMS[team].name} takes ${points} from the end.`;
    game.hammer = 1 - team;
    if (points >= 3) audio.cheer(true); else audio.cheer(false);
  }
  game.phase = 'endSummary';
}

function nextEndOrFinal() {
  if (game.end >= MATCH.ends) {
    game.winner = game.scores[0] === game.scores[1] ? -1 : (game.scores[0] > game.scores[1] ? 0 : 1);
    game.phase = 'gameOver';
    game.commentary = game.winner === -1 ? 'Honours even on the harbour sheet.'
      : `${TEAMS[game.winner].name} takes the match ${game.scores[0]} — ${game.scores[1]}.`;
    game.hint = 'ENTER / R play again · T title screen';
    audio.cheer(true);
    return;
  }
  game.end++;
  startEnd();
  showBanner(`END ${game.end}`, `${TEAMS[game.hammer].name} holds the hammer and throws last.`);
}

function showBanner(title, sub) {
  game.banner = { title, sub, ttl: 2.6 };
}

function burst(x, y, strength) {
  for (let i = 0; i < 10 + strength * 16; i++) {
    const a = rng() * Math.PI * 2, v = 30 + rng() * 130 * strength;
    game.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      r: 1.4 + rng() * 2.4, life: 0.55 + rng() * 0.4, colour: '#ffffff',
    });
  }
}

// ---- per-frame update -------------------------------------------------------

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  if (!game.paused && !game.help) update(dt);
  drawScene(ctx, game, now / 1000);
  requestAnimationFrame(frame);
}

function update(dt) {
  if (game.staged) return; // screenshot scenes hold their pose
  if (game.banner) { game.banner.ttl -= dt; if (game.banner.ttl <= 0) game.banner = null; }
  for (const p of game.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.92; p.vy *= 0.92; p.life -= dt * 1.6;
  }
  game.particles = game.particles.filter(p => p.life > 0);
  for (const p of game.brushTrail) p.a -= dt * 0.16;
  game.brushTrail = game.brushTrail.filter(p => p.a > 0.02);

  if (game.phase === 'aim' && !isHumanTurn()) {
    // The skip settles over the shot, aim line swinging onto the call.
    const plan = game.aiPlan;
    const k = Math.min(1, dt * 3.2);
    game.aimAngle += (plan.angle - game.aimAngle) * k;
    game.charge += (plan.charge - game.charge) * k;
    game.spin = plan.spin;
    refreshPreview();
    game.aiTimer -= dt;
    if (game.aiTimer <= 0) deliver(plan.angle, plan.charge, plan.spin);
  }

  if (game.phase === 'charge') {
    game.charge += game.chargeDir * dt * 0.62;
    if (game.charge >= 1) { game.charge = 1; game.chargeDir = -1; }
    if (game.charge <= 0.04) { game.charge = 0.04; game.chargeDir = 1; }
    refreshPreview();
  }

  if (game.phase === 'sliding') {
    const d = game.delivered;
    const humanSweep = keys.sweep || mouseDown;
    if (isHumanTurn()) {
      game.sweeping = humanSweep && d && stoneSpeed(d) > 46 && game.sweepHeat < 1;
    } else {
      // AI sweepers work while the stone is short of its called weight.
      const plan = game.aiPlan;
      const projectedStop = d ? d.x + (d.vx * d.vx) / (2 * PHYSICS.friction) : 0;
      game.sweeping = !!(d && plan && stoneSpeed(d) > 60 && game.sweepHeat < 1
        && plan.sweepUntil > 0 && projectedStop < (plan.targetX || SHEET.houseX) - 8);
    }
    if (game.sweeping) {
      game.sweepHeat = Math.min(1, game.sweepHeat + dt * 0.34);
      if (d) game.brushTrail.push({
        x: d.x + d.vx * 0.09, y: d.y + d.vy * 0.09,
        rot: Math.atan2(d.vy, d.vx), a: 0.95,
      });
    } else {
      game.sweepHeat = Math.max(0, game.sweepHeat - dt * 0.22);
    }
    const events = stepStones(game.stones, dt, d, game.sweeping);
    for (const e of events) { audio.clack(0.25 + e.strength * 0.75); burst(e.x, e.y, e.strength); }
    retireOutOfPlay(game.stones, null);
    const speed = d ? stoneSpeed(d) : 0;
    audio.setLevels(speed / 900, game.sweeping ? 0.3 : 0);
    if (!anyStoneMoving(game.stones)) {
      audio.setLevels(0, 0);
      finishShot();
    }
  } else {
    audio.setLevels(0, 0);
  }

  if (game.phase === 'banner') {
    game.settleTimer -= dt;
    if (game.settleTimer <= 0) beginTurn();
  }
}

// ---- input ------------------------------------------------------------------

let mouseDown = false;
const keys = { sweep: false };

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) / rect.width * VIEW.width,
    y: (event.clientY - rect.top) / rect.height * VIEW.height,
  };
}

canvas.addEventListener('mousemove', (event) => {
  game.mouse = canvasPoint(event);
  if (game.phase === 'aim' && isHumanTurn() && !game.help) {
    const angle = Math.atan2(game.mouse.y - SHEET.centreY, Math.max(60, game.mouse.x - SHEET.hackX));
    game.aimAngle = clamp(angle, -PHYSICS.maxAimAngle, PHYSICS.maxAimAngle);
    refreshPreview();
  }
});

canvas.addEventListener('mousedown', (event) => {
  audio.unlock();
  game.mouse = canvasPoint(event);
  mouseDown = true;
  if (game.help) { game.help = false; return; }
  if (game.phase === 'title') {
    for (const b of TITLE_BUTTONS) {
      if (game.mouse.x >= b.x && game.mouse.x <= b.x + b.w
          && game.mouse.y >= b.y && game.mouse.y <= b.y + b.h) {
        if (b.id === 'difficulty') cycleDifficulty();
        else startMatch(b.id);
      }
    }
    return;
  }
  if (game.phase === 'aim' && isHumanTurn()) {
    game.phase = 'charge';
    game.charge = 0.04; game.chargeDir = 1;
  }
});

window.addEventListener('mouseup', () => {
  if (mouseDown && game.phase === 'charge' && isHumanTurn()) {
    deliver(game.aimAngle, game.charge, game.spin);
  }
  mouseDown = false;
});

function cycleDifficulty() {
  game.difficulty = (game.difficulty + 1) % DIFFICULTIES.length;
  game.difficultyLabel = DIFFICULTIES[game.difficulty].label;
}

window.addEventListener('keydown', (event) => {
  audio.unlock();
  const key = event.key.toLowerCase();
  if ([' ', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown'].includes(key)) event.preventDefault();
  if (key === 'h') { game.help = !game.help; return; }
  if (key === 'm') { game.commentary = audio.toggleMute() ? 'Sound off.' : 'Sound on.'; return; }
  if (game.help) return;
  if (key === 'p' && game.phase !== 'title') { game.paused = !game.paused; return; }
  if (game.paused) return;
  if (key === 't') { game.phase = 'title'; game.banner = null; return; }
  if (key === 'r') { startMatch(game.mode); return; }

  if (game.phase === 'title') {
    if (key === '1') startMatch('solo');
    else if (key === '2') startMatch('hotseat');
    else if (key === '3') cycleDifficulty();
    return;
  }
  if (game.phase === 'endSummary' && (key === 'enter' || key === ' ')) { nextEndOrFinal(); return; }
  if (game.phase === 'gameOver' && (key === 'enter' || key === ' ')) { startMatch(game.mode); return; }

  if (key === 's' || key === 'shift') keys.sweep = true;
  if ((game.phase === 'aim' || game.phase === 'charge') && isHumanTurn()) {
    if (key === 'arrowleft' || key === 'a') game.aimAngle = clamp(game.aimAngle - 0.004, -PHYSICS.maxAimAngle, PHYSICS.maxAimAngle);
    if (key === 'arrowright' || key === 'd') game.aimAngle = clamp(game.aimAngle + 0.004, -PHYSICS.maxAimAngle, PHYSICS.maxAimAngle);
    if (key === 'arrowup') game.charge = clamp(game.charge + 0.02, 0.04, 1);
    if (key === 'arrowdown') game.charge = clamp(game.charge - 0.02, 0.04, 1);
    if (key === 'q') game.spin = -1;
    if (key === 'e') game.spin = 1;
    if (key === ' ' && game.phase === 'aim' && !event.repeat) {
      game.phase = 'charge'; game.charge = 0.04; game.chargeDir = 1;
    }
    refreshPreview();
  }
});

window.addEventListener('keyup', (event) => {
  const key = event.key.toLowerCase();
  if (key === 's' || key === 'shift') keys.sweep = false;
  if (key === ' ' && game.phase === 'charge' && isHumanTurn()) {
    deliver(game.aimAngle, game.charge, game.spin);
  }
});

// ---- staged scenes for screenshots (?shot=cover|aim|score|title) ------------
// Real game states, arranged deterministically so screenshots show a complete
// end: both teams in the house, a guard, a brush trail, hammer and score.

function stageStone(team, x, y, angle) {
  const s = makeStone(team, x, y);
  s.angle = angle; s.touched = true;
  game.stones.push(s);
  return s;
}

function stageMatch() {
  game.mode = 'solo';
  game.end = 4; game.hammer = 0; game.scores = [4, 3];
  game.endScores = [[2, 0], [0, 2], [2, 1]];
  game.thrown = [5, 5];
  game.turnTeam = 0;
}

function stageHouse() {
  stageStone(0, SHEET.houseX - 14, SHEET.houseY + 10, 0.7);    // Ember shot stone
  stageStone(1, SHEET.houseX + 44, SHEET.houseY - 38, 2.1);    // Marigold counter
  stageStone(0, SHEET.houseX + 78, SHEET.houseY + 52, 1.3);
  stageStone(1, SHEET.houseX - 92, SHEET.houseY - 64, 0.2);
  stageStone(0, SHEET.houseX - 196, SHEET.houseY - 26, 2.8);   // centre guard
  stageStone(1, SHEET.houseX - 238, SHEET.houseY + 88, 1.9);   // corner guard
  stageStone(1, SHEET.houseX + 108, SHEET.houseY + 96, 0.9);
  stageStone(0, SHEET.houseX + 30, SHEET.houseY - 118, 2.4);
}

function stageShot(name) {
  if (name === 'title') { game.phase = 'title'; game.commentary = 'Welcome to the harbour sheet.'; game.hint = 'Press 1 to play the skip AI, 2 for two players, H for how to play.'; return; }
  stageMatch();
  if (name === 'cover') {
    // Mid-delivery: Ember's hammer stone running, brooms down, trail behind.
    stageHouse();
    game.thrown = [6, 6];
    const runner = stageStone(0, 742, SHEET.centreY - 34, 1.1);
    runner.vx = 215; runner.vy = 26; runner.spin = 1;
    game.delivered = runner;
    game.phase = 'sliding'; game.sweeping = true; game.sweepHeat = 0.45;
    for (let i = 0; i < 26; i++) {
      const t = i / 26;
      game.brushTrail.push({
        x: 742 - t * 330, y: SHEET.centreY - 34 - Math.sin(t * 2.2) * 26 - t * 18,
        rot: 0.12, a: 0.95 - t * 0.55,
      });
      runner.trail.push({ x: 742 - t * 330, y: SHEET.centreY - 30 - Math.sin(t * 2.2) * 22 });
    }
    game.commentary = '🔨 Hammer stone running — Ember sweeping hard!';
    game.hint = 'Hold mouse / S to sweep: farther and straighter. Ease off to let it curl.';
  } else if (name === 'aim') {
    stageHouse();
    game.thrown = [4, 5];
    game.phase = 'charge';
    game.aimAngle = -0.052; game.charge = 0.59; game.spin = 1;
    game.commentary = 'Ember calls the hit-and-roll on the Marigold counter.';
    game.hint = 'Aim with mouse / ←→ · Q/E handle · hold mouse or SPACE for weight, release to deliver';
    refreshPreview();
  } else if (name === 'score') {
    stageHouse();
    stageStone(0, SHEET.houseX - 52, SHEET.houseY + 58, 1.6);
    game.thrown = [6, 6];
    game.scores = [6, 3];
    game.endScores = [[2, 0], [0, 2], [2, 1], [2, 0]];
    game.banner = { title: 'END 4 — EMBER SCORES 2', sub: 'Match score 6 — 3. Hammer passes to MARIGOLD.', ttl: 999 };
    game.phase = 'endSummary';
    game.commentary = 'Ember takes 2 from the end.';
    game.hint = 'Closest stone scores — the dashed ring marks shot stone.';
  }
}

const shot = params.get('shot');
if (shot) { game.staged = true; stageShot(shot); }
else {
  game.commentary = 'Welcome to the harbour sheet.';
  game.hint = 'Press 1 to play the skip AI, 2 for two players, H for how to play.';
}
requestAnimationFrame(frame);
