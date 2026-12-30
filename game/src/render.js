// Rink rendering: harbour-arena sheet seen from above, granite stones with
// turning handles, brush trails, scoreboard, and every overlay screen.

import { VIEW, SHEET, TEAMS, MATCH, WEIGHT_ZONES } from './config.js';
import { distanceToButton, inHouse } from './physics.js';

export const TITLE_BUTTONS = [
  { id: 'solo',    x: 390, y: 408, w: 230, h: 58, label: '▶  PLAY vs SKIP AI', hint: 'key 1' },
  { id: 'hotseat', x: 660, y: 408, w: 230, h: 58, label: '▶  2 PLAYERS',       hint: 'key 2' },
  { id: 'difficulty', x: 515, y: 482, w: 250, h: 44, label: '', hint: 'key 3' },
];

// Deterministic ice pebble so the sheet looks the same on every load.
const PEBBLE = (() => {
  let seed = 20261228;
  const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  return Array.from({ length: 2600 }, () => ({
    x: SHEET.left + rnd() * (SHEET.right - SHEET.left),
    y: SHEET.top + rnd() * (SHEET.bottom - SHEET.top),
    r: 0.6 + rnd() * 1.5, a: 0.05 + rnd() * 0.13,
  }));
})();

const FONT = '"Segoe UI", system-ui, sans-serif';

export function drawScene(ctx, game, time) {
  drawArena(ctx);
  drawSheet(ctx, time);
  drawBrushTrail(ctx, game);
  drawStoneTracks(ctx, game);
  if (game.phase === 'aim' || game.phase === 'charge') drawAim(ctx, game, time);
  for (const stone of game.stones) if (stone.live) drawStone(ctx, stone, game, time);
  drawShotMarker(ctx, game, time);
  if (game.sweeping && game.delivered) drawBroom(ctx, game.delivered, time);
  drawParticles(ctx, game);
  drawScoreboard(ctx, game);
  drawBottomBar(ctx, game, time);
  if (game.banner && !['title', 'endSummary', 'gameOver'].includes(game.phase)) drawBanner(ctx, game);
  if (game.phase === 'title') drawTitle(ctx, game, time);
  if (game.phase === 'endSummary') drawEndSummary(ctx, game);
  if (game.phase === 'gameOver') drawGameOver(ctx, game, time);
  if (game.help) drawHelp(ctx);
  if (game.paused && game.phase !== 'title') drawPaused(ctx);
}

function drawArena(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, '#0d2c47'); g.addColorStop(0.5, '#081f36'); g.addColorStop(1, '#051627');
  ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Bunting across the top of the hall.
  const colours = ['#d93a2b', '#f2b705', '#2e7fb8', '#e8f2f8'];
  for (let i = 0; i < 40; i++) {
    const x = i * 32 + 6, sag = Math.sin(i / 39 * Math.PI) * 7;
    ctx.fillStyle = colours[i % 4];
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 20, 0); ctx.lineTo(x + 10, 15 + sag); ctx.closePath(); ctx.fill();
  }
  // Sponsor boards flanking the sheet (original harbour businesses).
  board(ctx, SHEET.left, SHEET.bottom + 6, 300, 22, 'TIDEWATER GRANITE CO.', '#123a5c');
  board(ctx, 940, SHEET.bottom + 6, 304, 22, 'HARBOUR LIGHT BROOMS', '#5c2e12');
}

function board(ctx, x, y, w, h, text, bg) {
  ctx.fillStyle = bg; roundRect(ctx, x, y, w, h, 5); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  ctx.font = `700 13px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, x + w / 2, y + h / 2 + 1);
}

function drawSheet(ctx, time) {
  const { left, right, top, bottom, centreY } = SHEET;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 26; ctx.shadowOffsetY = 8;
  const ice = ctx.createLinearGradient(left, top, right, bottom);
  ice.addColorStop(0, '#dceef8'); ice.addColorStop(0.45, '#eef7fc'); ice.addColorStop(1, '#d4e9f5');
  ctx.fillStyle = ice;
  roundRect(ctx, left, top, right - left, bottom - top, 14); ctx.fill();
  ctx.restore();
  ctx.save();
  roundRect(ctx, left, top, right - left, bottom - top, 14); ctx.clip();
  // Pebble texture and faint skate scratches.
  ctx.fillStyle = '#ffffff';
  for (const p of PEBBLE) { ctx.globalAlpha = p.a; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(120,165,195,.07)'; ctx.lineWidth = 1;
  for (let i = 0; i < 26; i++) {
    const y = top + 18 + i * 19;
    ctx.beginPath(); ctx.moveTo(left + 30 + (i % 5) * 60, y);
    ctx.bezierCurveTo(420, y + 8, 820, y - 8, right - 40, y + 4); ctx.stroke();
  }
  // House rings: 12ft blue, 8ft white, 4ft red, button white.
  const ringColours = ['#2e6fb0', '#f4f9fc', '#c93b30', '#f4f9fc'];
  SHEET.rings.forEach((r, i) => {
    ctx.beginPath(); ctx.arc(SHEET.houseX, SHEET.houseY, r, 0, 7);
    ctx.fillStyle = ringColours[i]; ctx.fill();
    ctx.strokeStyle = 'rgba(20,50,80,.35)'; ctx.lineWidth = 1.5; ctx.stroke();
  });
  ctx.beginPath(); ctx.arc(SHEET.houseX, SHEET.houseY, 4, 0, 7); ctx.fillStyle = '#20303f'; ctx.fill();
  // Lines: centre, tee, hog lines (red), back line.
  line(ctx, left, centreY, right, centreY, 'rgba(46,111,176,.4)', 2);
  line(ctx, SHEET.houseX, top, SHEET.houseX, bottom, 'rgba(46,111,176,.35)', 2);
  line(ctx, SHEET.hogNearX, top, SHEET.hogNearX, bottom, 'rgba(201,59,48,.75)', 5);
  line(ctx, SHEET.hogFarX, top, SHEET.hogFarX, bottom, 'rgba(201,59,48,.75)', 5);
  line(ctx, SHEET.backLineX, top, SHEET.backLineX, bottom, 'rgba(32,48,63,.55)', 3);
  label(ctx, 'HOG LINE', SHEET.hogFarX, top + 16, '#a02c22');
  label(ctx, 'BACK LINE', SHEET.backLineX - 4, bottom - 14, '#41586c');
  label(ctx, '12', SHEET.houseX, SHEET.houseY - 128, 'rgba(255,255,255,.9)');
  label(ctx, '8', SHEET.houseX, SHEET.houseY - 76, '#7d99ae');
  label(ctx, '4', SHEET.houseX, SHEET.houseY - 34, 'rgba(255,255,255,.92)');
  // The hack: two footholds at the delivery end.
  for (const dy of [-26, 26]) {
    ctx.fillStyle = '#33475c';
    roundRect(ctx, SHEET.hackX - 30, centreY + dy - 9, 34, 18, 5); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.25)';
    roundRect(ctx, SHEET.hackX - 30, centreY + dy - 9, 34, 6, 3); ctx.fill();
  }
  label(ctx, 'HACK', SHEET.hackX - 13, centreY + 58, '#5b7a92');
  ctx.restore();
  ctx.strokeStyle = 'rgba(160,205,235,.8)'; ctx.lineWidth = 2;
  roundRect(ctx, left, top, right - left, bottom - top, 14); ctx.stroke();
}

function drawBrushTrail(ctx, game) {
  // The swept line: a glossy melted streak that fades behind the stone.
  for (const p of game.brushTrail) {
    ctx.globalAlpha = p.a * 0.5;
    ctx.fillStyle = '#9fd4ef';
    ctx.beginPath(); ctx.ellipse(p.x, p.y, 30, 15, p.rot, 0, 7); ctx.fill();
    ctx.globalAlpha = p.a * 0.75;
    ctx.fillStyle = '#eaf7ff';
    ctx.beginPath(); ctx.ellipse(p.x, p.y, 17, 7, p.rot, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawStoneTracks(ctx, game) {
  ctx.lineCap = 'round';
  for (const s of game.stones) {
    if (!s.live || s.trail.length < 2) continue;
    ctx.strokeStyle = 'rgba(90,140,175,.28)'; ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(s.trail[0].x, s.trail[0].y);
    for (const p of s.trail) ctx.lineTo(p.x, p.y);
    ctx.lineTo(s.x, s.y); ctx.stroke();
  }
}

function drawAim(ctx, game, time) {
  const team = TEAMS[game.turnTeam];
  // Ghost stone in the hack.
  drawStoneBody(ctx, SHEET.hackX, SHEET.centreY, team, game.spin * 0.6, 0.92);
  // Predicted line with curl, dotted.
  const pts = game.preview;
  pts.forEach((p, i) => {
    if (i % 2) return;
    ctx.globalAlpha = 0.85 - i / Math.max(1, pts.length) * 0.55;
    ctx.fillStyle = team.stone;
    ctx.beginPath(); ctx.arc(p.x, p.y, 4.2, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 1.4; ctx.stroke();
  });
  ctx.globalAlpha = 1;
  if (pts.length) {
    const end = pts[pts.length - 1];
    const pulse = 15 + Math.sin(time * 5) * 3;
    ctx.strokeStyle = team.stone; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(end.x, end.y, pulse, 0, 7); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(end.x - pulse - 7, end.y); ctx.lineTo(end.x - 6, end.y);
    ctx.moveTo(end.x + 6, end.y); ctx.lineTo(end.x + pulse + 7, end.y);
    ctx.moveTo(end.x, end.y - pulse - 7); ctx.lineTo(end.x, end.y - 6);
    ctx.moveTo(end.x, end.y + 6); ctx.lineTo(end.x, end.y + pulse + 7);
    ctx.stroke();
  }
  // Curl arrow beside the hack.
  const dir = game.spin;
  ctx.strokeStyle = '#17557f'; ctx.fillStyle = '#17557f'; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(SHEET.hackX - 58, SHEET.centreY, 24, dir > 0 ? 2.4 : -2.4, dir > 0 ? 5.6 : -5.6, dir < 0);
  ctx.stroke();
  const tipA = dir > 0 ? 5.6 : -5.6;
  const tx = SHEET.hackX - 58 + Math.cos(tipA) * 24, ty = SHEET.centreY + Math.sin(tipA) * 24;
  ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx - 11, ty - dir * 3); ctx.lineTo(tx - 3, ty - dir * 12);
  ctx.closePath(); ctx.fill();
  label(ctx, dir > 0 ? 'OUT-TURN ↷' : 'IN-TURN ↶', SHEET.hackX - 58, SHEET.centreY + 48, '#17557f');
}

export function drawStone(ctx, stone, game, time) {
  drawStoneBody(ctx, stone.x, stone.y, TEAMS[stone.team], stone.angle, 1);
  if (inHouse(stone)) { // counting stones wear a small white pip
    ctx.fillStyle = 'rgba(255,255,255,.95)';
    ctx.beginPath(); ctx.arc(stone.x, stone.y - SHEET.stoneRadius - 8, 3, 0, 7); ctx.fill();
  }
}

function drawStoneBody(ctx, x, y, team, angle, alpha) {
  const r = SHEET.stoneRadius;
  ctx.save(); ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(25,55,80,.30)';
  ctx.beginPath(); ctx.ellipse(x + 4, y + 7, r * 1.02, r * 0.82, 0, 0, 7); ctx.fill();
  const granite = ctx.createRadialGradient(x - 6, y - 7, 3, x, y, r);
  granite.addColorStop(0, '#9fb2bf'); granite.addColorStop(0.65, '#64798a'); granite.addColorStop(1, '#3d4f5f');
  ctx.fillStyle = granite;
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(15,30,45,.55)'; ctx.lineWidth = 1.5; ctx.stroke();
  // Granite speckle.
  ctx.fillStyle = 'rgba(255,255,255,.35)';
  for (let i = 0; i < 9; i++) {
    const a = i * 2.399, d = 4 + (i % 4) * 3.4;
    ctx.beginPath(); ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, 1.1, 0, 7); ctx.fill();
  }
  // Coloured top and handle, turning with the stone's rotation.
  const top = ctx.createRadialGradient(x - 4, y - 5, 2, x, y, r * 0.72);
  top.addColorStop(0, team.light); top.addColorStop(0.6, team.stone); top.addColorStop(1, team.dark);
  ctx.fillStyle = top;
  ctx.beginPath(); ctx.arc(x, y, r * 0.72, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
  ctx.fillStyle = team.dark;
  roundRect(ctx, -r * 0.58, -3.4, r * 1.16, 6.8, 3.4); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.45)';
  roundRect(ctx, -r * 0.58, -3.4, r * 1.16, 2.6, 1.3); ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,.75)';
  ctx.beginPath(); ctx.ellipse(x - 7, y - 9, 5, 3, -0.6, 0, 7); ctx.fill();
  ctx.restore();
}

function drawShotMarker(ctx, game, time) {
  const counting = game.stones.filter(inHouse)
    .sort((a, b) => distanceToButton(a) - distanceToButton(b));
  if (!counting.length || game.phase === 'title') return;
  const shot = counting[0];
  const pulse = SHEET.stoneRadius + 6 + Math.sin(time * 4) * 2;
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5;
  ctx.setLineDash([6, 5]);
  ctx.beginPath(); ctx.arc(shot.x, shot.y, pulse, time * 0.8, time * 0.8 + 7); ctx.stroke();
  ctx.setLineDash([]);
  label(ctx, 'SHOT', shot.x, shot.y - pulse - 12, '#173a55');
}

function drawBroom(ctx, stone, time) {
  const speed = Math.hypot(stone.vx, stone.vy) || 1;
  const ux = stone.vx / speed, uy = stone.vy / speed;
  const wiggle = Math.sin(time * 26) * 13;
  const bx = stone.x + ux * 46 - uy * wiggle;
  const by = stone.y + uy * 46 + ux * wiggle;
  // Handle trailing back toward the sweeper.
  ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx - ux * 58 + uy * 30, by - uy * 58 - ux * 30); ctx.stroke();
  // Brush head with bristles, scrubbing across the line.
  ctx.save(); ctx.translate(bx, by); ctx.rotate(Math.atan2(uy, ux));
  ctx.fillStyle = '#17557f'; roundRect(ctx, -7, -26, 14, 52, 5); ctx.fill();
  ctx.strokeStyle = '#e8d9a0'; ctx.lineWidth = 2;
  for (let i = -24; i <= 24; i += 4) {
    ctx.beginPath(); ctx.moveTo(6, i); ctx.lineTo(15 + Math.sin(time * 26 + i) * 3, i + 2); ctx.stroke();
  }
  ctx.restore();
  // Spray of ice crystals.
  ctx.fillStyle = 'rgba(255,255,255,.9)';
  for (let i = 0; i < 7; i++) {
    const a = time * 9 + i * 1.7;
    ctx.beginPath();
    ctx.arc(bx + Math.cos(a) * (18 + (i % 3) * 7), by + Math.sin(a) * (14 + (i % 4) * 5), 1.8, 0, 7);
    ctx.fill();
  }
}

function drawParticles(ctx, game) {
  for (const p of game.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.colour;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawScoreboard(ctx, game) {
  ctx.fillStyle = 'rgba(6,26,44,.92)';
  roundRect(ctx, 24, 22, VIEW.width - 48, 58, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(242,183,5,.55)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.textBaseline = 'middle';
  // Match title.
  ctx.textAlign = 'left'; ctx.fillStyle = '#f2b705';
  ctx.font = `800 19px ${FONT}`;
  ctx.fillText('⚓ TIDEWATER CURLING', 44, 44);
  ctx.fillStyle = '#9fc3dd'; ctx.font = `600 12px ${FONT}`;
  ctx.fillText(game.mode === 'hotseat' ? '2 PLAYERS · HOTSEAT' : `YOU vs SKIP AI · ${game.difficultyLabel}`, 44, 65);
  // Team blocks with score, stones left, hammer.
  teamBlock(ctx, 360, 0, game);
  ctx.fillStyle = '#eaf4fb'; ctx.font = `800 30px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillText(`${game.scores[0]} — ${game.scores[1]}`, 640, 52);
  teamBlock(ctx, 720, 1, game);
  // End indicator.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#eaf4fb'; ctx.font = `800 21px ${FONT}`;
  ctx.fillText(`END ${Math.min(game.end, MATCH.ends)} / ${MATCH.ends}`, 1236, 44);
  ctx.fillStyle = '#9fc3dd'; ctx.font = `600 12px ${FONT}`;
  ctx.fillText(game.phase === 'title' ? 'CLUB FORMAT · 6 STONES EACH'
    : `${TEAMS[game.turnTeam].name} TO THROW`, 1236, 65);
}

function teamBlock(ctx, x, teamIndex, game) {
  const team = TEAMS[teamIndex];
  const active = game.turnTeam === teamIndex && game.phase !== 'title' && game.phase !== 'gameOver';
  if (active) {
    ctx.fillStyle = 'rgba(255,255,255,.10)';
    roundRect(ctx, x - 12, 28, 196, 46, 9); ctx.fill();
  }
  drawStoneBody(ctx, x + 14, 51, team, 0.4, 1);
  ctx.textAlign = 'left'; ctx.fillStyle = team.ink;
  ctx.font = `800 17px ${FONT}`;
  ctx.fillText(team.name, x + 40, 44);
  // Stones remaining as pips.
  const left = MATCH.stonesPerTeam - game.thrown[teamIndex];
  for (let i = 0; i < MATCH.stonesPerTeam; i++) {
    ctx.fillStyle = i < left ? team.stone : 'rgba(255,255,255,.18)';
    ctx.beginPath(); ctx.arc(x + 46 + i * 15, 64, 5, 0, 7); ctx.fill();
  }
  if (game.hammer === teamIndex) {
    ctx.fillStyle = '#f2b705'; ctx.font = `800 12px ${FONT}`;
    ctx.fillText('🔨 HAMMER', x + 142, 44);
  }
}

function drawBottomBar(ctx, game, time) {
  ctx.fillStyle = 'rgba(6,26,44,.92)';
  roundRect(ctx, 24, 634, VIEW.width - 48, 68, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(140,190,225,.35)'; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.textBaseline = 'middle';
  // Commentary / shot call.
  ctx.textAlign = 'left'; ctx.fillStyle = '#eaf4fb';
  ctx.font = `700 16px ${FONT}`;
  ctx.fillText(game.commentary || '', 44, 656);
  ctx.fillStyle = '#9fc3dd'; ctx.font = `600 12.5px ${FONT}`;
  ctx.fillText(game.hint || '', 44, 682);
  // Weight meter with named zones while aiming or charging.
  if (game.phase === 'aim' || game.phase === 'charge') {
    const x = 700, y = 648, w = 330, h = 20;
    let start = 0;
    for (const zone of WEIGHT_ZONES) {
      const zw = (Math.min(zone.upTo, 1) - start) * w;
      ctx.fillStyle = ['#2e7fb8', '#35a06b', '#e08a1e', '#c93b30'][WEIGHT_ZONES.indexOf(zone)];
      ctx.globalAlpha = 0.32; ctx.fillRect(x + start * w, y, zw, h); ctx.globalAlpha = 1;
      ctx.fillStyle = '#dceef8'; ctx.font = `700 10.5px ${FONT}`; ctx.textAlign = 'center';
      ctx.fillText(zone.label, x + start * w + zw / 2, y + h + 12);
      start = Math.min(zone.upTo, 1);
    }
    ctx.fillStyle = '#f2b705';
    ctx.fillRect(x, y, game.charge * w, h);
    ctx.strokeStyle = 'rgba(255,255,255,.65)'; ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = '#eaf4fb'; ctx.font = `800 13px ${FONT}`; ctx.textAlign = 'left';
    ctx.fillText(`WEIGHT ${Math.round(game.charge * 100)}%`, x, y - 12);
    ctx.fillText(game.spin > 0 ? 'HANDLE: OUT-TURN ↷  (Q/E)' : 'HANDLE: IN-TURN ↶  (Q/E)', x + 150, y - 12);
  }
  // Sweep heat while a stone runs.
  if (game.phase === 'sliding') {
    const x = 700, y = 652, w = 330, h = 18;
    ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.fillRect(x, y, w, h);
    const heat = game.sweepHeat;
    ctx.fillStyle = heat > 0.75 ? '#c93b30' : '#35a06b';
    ctx.fillRect(x, y, heat * w, h);
    ctx.strokeStyle = 'rgba(255,255,255,.65)'; ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = '#eaf4fb'; ctx.font = `800 13px ${FONT}`; ctx.textAlign = 'left';
    ctx.fillText(game.sweeping ? 'SWEEPING! HOLD THE LINE…' : 'BROOM READY — HOLD MOUSE / S TO SWEEP', x, y - 13);
  }
  ctx.textAlign = 'right'; ctx.fillStyle = '#7fa6c2'; ctx.font = `600 12px ${FONT}`;
  ctx.fillText('H help · P pause · M sound · R restart', 1236, 686);
}

function drawBanner(ctx, game) {
  const a = Math.min(1, game.banner.ttl);
  ctx.save(); ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(6,26,44,.88)';
  roundRect(ctx, 390, 118, 500, 86, 14); ctx.fill();
  ctx.strokeStyle = '#f2b705'; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff'; ctx.font = `800 30px ${FONT}`;
  ctx.fillText(game.banner.title, 640, 148);
  ctx.fillStyle = '#bcd9ee'; ctx.font = `600 15px ${FONT}`;
  ctx.fillText(game.banner.sub, 640, 180);
  ctx.restore();
}

function drawTitle(ctx, game, time) {
  ctx.fillStyle = 'rgba(4,18,32,.66)';
  ctx.fillRect(0, 80, VIEW.width, 548);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f2b705'; ctx.font = `700 17px ${FONT}`;
  ctx.fillText('⚓  THE HARBOUR SHEET PRESENTS  ⚓', 640, 150);
  ctx.fillStyle = '#ffffff'; ctx.font = `900 76px ${FONT}`;
  ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 5;
  ctx.fillText('TIDEWATER CURLING', 640, 212);
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.fillStyle = '#bcd9ee'; ctx.font = `italic 600 21px ${FONT}`;
  ctx.fillText('Granite on glass — draw, guard, freeze, and take out.', 640, 262);
  // Two hero stones.
  const bob = Math.sin(time * 2) * 4;
  drawStoneBody(ctx, 372, 330 + bob, TEAMS[0], time * 0.5, 1);
  drawStoneBody(ctx, 908, 330 - bob, TEAMS[1], -time * 0.5, 1);
  ctx.fillStyle = '#eaf4fb'; ctx.font = `700 16px ${FONT}`;
  ctx.fillText('6 ends · 6 stones each · hammer decides the last word', 640, 332);
  ctx.font = `600 14.5px ${FONT}`; ctx.fillStyle = '#9fc3dd';
  ctx.fillText('Mouse aims · hold & release sets weight · Q/E handle · hold mouse or S to sweep', 640, 362);
  for (const b of TITLE_BUTTONS) {
    const hover = game.mouse.x >= b.x && game.mouse.x <= b.x + b.w
      && game.mouse.y >= b.y && game.mouse.y <= b.y + b.h;
    ctx.fillStyle = hover ? '#f2b705' : 'rgba(10,42,68,.95)';
    roundRect(ctx, b.x, b.y, b.w, b.h, 12); ctx.fill();
    ctx.strokeStyle = '#f2b705'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = hover ? '#173a55' : '#ffffff';
    ctx.font = `800 ${b.id === 'difficulty' ? 16 : 19}px ${FONT}`;
    const text = b.id === 'difficulty' ? `AI SKIP: ${game.difficultyLabel}  (${b.hint})` : `${b.label}  (${b.hint})`;
    ctx.fillText(text, b.x + b.w / 2, b.y + b.h / 2);
  }
  ctx.fillStyle = '#7fa6c2'; ctx.font = `600 13px ${FONT}`;
  ctx.fillText('Closest stone scores. Sweep to stretch a draw and straighten the curl.', 640, 566);
}

function drawEndSummary(ctx, game) {
  panel(ctx, 340, 150, 600, 380);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff'; ctx.font = `900 38px ${FONT}`;
  ctx.fillText(game.banner ? game.banner.title : 'END COMPLETE', 640, 198);
  ctx.fillStyle = '#bcd9ee'; ctx.font = `600 16px ${FONT}`;
  ctx.fillText(game.banner ? game.banner.sub : '', 640, 234);
  drawScoreTable(ctx, game, 640, 286);
  ctx.fillStyle = '#f2b705'; ctx.font = `800 17px ${FONT}`;
  ctx.fillText(game.end >= MATCH.ends ? 'Press ENTER for the final result' : `Press ENTER — end ${game.end + 1} awaits`, 640, 492);
}

function drawGameOver(ctx, game, time) {
  ctx.fillStyle = 'rgba(4,18,32,.6)';
  ctx.fillRect(0, 80, VIEW.width, 548);
  panel(ctx, 330, 120, 620, 440);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  // Trophy.
  const bob = Math.sin(time * 2.4) * 5;
  ctx.save(); ctx.translate(640, 196 + bob);
  ctx.fillStyle = '#f2b705';
  ctx.beginPath(); ctx.moveTo(-34, -30); ctx.lineTo(34, -30); ctx.lineTo(26, 16); ctx.quadraticCurveTo(0, 34, -26, 16); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#f2b705'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.arc(-42, -12, 15, 1.2, 4.4); ctx.stroke();
  ctx.beginPath(); ctx.arc(42, -12, 15, -1.3, 1.9); ctx.stroke();
  ctx.fillRect(-6, 26, 12, 18); ctx.fillRect(-24, 44, 48, 9);
  ctx.fillStyle = '#fff3c4'; ctx.font = `900 26px ${FONT}`; ctx.fillText('★', 0, -4);
  ctx.restore();
  const winner = game.winner;
  ctx.fillStyle = '#ffffff'; ctx.font = `900 42px ${FONT}`;
  ctx.fillText(winner === -1 ? 'A DRAWN MATCH' : `${TEAMS[winner].name} WINS!`, 640, 292);
  ctx.fillStyle = '#bcd9ee'; ctx.font = `700 19px ${FONT}`;
  ctx.fillText(`Final score  ${game.scores[0]} — ${game.scores[1]}  over ${MATCH.ends} ends`, 640, 330);
  drawScoreTable(ctx, game, 640, 372);
  ctx.fillStyle = '#f2b705'; ctx.font = `800 17px ${FONT}`;
  ctx.fillText('Press ENTER or R to play again · T for the title screen', 640, 528);
}

function drawScoreTable(ctx, game, cx, y) {
  const colW = 52, x0 = cx - (MATCH.ends + 2) * colW / 2;
  ctx.font = `700 13px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#9fc3dd';
  ctx.fillText('', x0 + colW / 2, y);
  for (let e = 0; e < MATCH.ends; e++) ctx.fillText(`E${e + 1}`, x0 + colW * (e + 1.5), y);
  ctx.fillText('TOTAL', x0 + colW * (MATCH.ends + 1.5), y);
  TEAMS.forEach((team, t) => {
    const ry = y + 30 + t * 34;
    ctx.fillStyle = team.stone;
    roundRect(ctx, x0 + 4, ry - 13, colW - 8, 26, 6); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.font = `800 13px ${FONT}`;
    ctx.fillText(team.short, x0 + colW / 2, ry);
    ctx.font = `700 16px ${FONT}`;
    for (let e = 0; e < MATCH.ends; e++) {
      const v = game.endScores[e] ? game.endScores[e][t] : null;
      ctx.fillStyle = v ? '#ffffff' : '#5f7f97';
      ctx.fillText(v === null ? '·' : String(v), x0 + colW * (e + 1.5), ry);
    }
    ctx.fillStyle = '#f2b705'; ctx.font = `900 19px ${FONT}`;
    ctx.fillText(String(game.scores[t]), x0 + colW * (MATCH.ends + 1.5), ry);
  });
}

function drawHelp(ctx) {
  panel(ctx, 300, 108, 680, 492);
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff'; ctx.font = `900 30px ${FONT}`;
  ctx.fillText('HOW TO PLAY', 348, 148);
  const rows = [
    ['Aim', 'Mouse, or ← → for fine adjustment. The dotted line shows the curl.'],
    ['Handle', 'Q = in-turn ↶ · E = out-turn ↷. The stone breaks late as it slows.'],
    ['Weight', 'Hold mouse / SPACE to charge, release to deliver. Watch the zones.'],
    ['Sweep', 'Hold mouse / S while your stone runs: it travels farther and straighter.'],
    ['Scoring', 'Closest stone to the button scores one per stone inside the rival best.'],
    ['Hammer', 'Last stone of the end. Score and you give it up; blank and you keep it.'],
    ['Rules', 'Over a side or back line is out. Short of the far hog line is hogged.'],
    ['Keys', '1 solo · 2 hotseat · 3 AI level · P pause · M mute · R restart · H help'],
  ];
  rows.forEach(([k, v], i) => {
    const y = 196 + i * 44;
    ctx.fillStyle = '#f2b705'; ctx.font = `800 16px ${FONT}`;
    ctx.fillText(k.toUpperCase(), 348, y);
    ctx.fillStyle = '#dceef8'; ctx.font = `600 15.5px ${FONT}`;
    ctx.fillText(v, 452, y);
  });
  ctx.fillStyle = '#9fc3dd'; ctx.font = `600 14px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillText('Press H or click to close', 640, 566);
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(4,18,32,.55)'; ctx.fillRect(0, 80, VIEW.width, 548);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff'; ctx.font = `900 44px ${FONT}`;
  ctx.fillText('PAUSED', 640, 330);
  ctx.fillStyle = '#bcd9ee'; ctx.font = `600 16px ${FONT}`;
  ctx.fillText('Press P to resume', 640, 376);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(6,26,44,.94)';
  roundRect(ctx, x, y, w, h, 18); ctx.fill();
  ctx.strokeStyle = 'rgba(242,183,5,.7)'; ctx.lineWidth = 2; ctx.stroke();
}

function line(ctx, x1, y1, x2, y2, colour, width) {
  ctx.strokeStyle = colour; ctx.lineWidth = width;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}

function label(ctx, text, x, y, colour) {
  ctx.fillStyle = colour; ctx.font = `800 12px ${FONT}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
