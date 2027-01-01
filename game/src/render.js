// Rendering: top-down sheet, house, stones, brush trail, HUD and scoreboard.
import { HACK, HOUSE, SHEET, SHOT_PRESETS, STONE_RADIUS, TEAMS, VIEW } from './config.js';
import { shotPreview, stonesInHouse } from './physics.js';

export const BUTTONS = [
  { id: 'guard', x: 44, y: 392, w: 96, h: 52, label: 'GUARD' },
  { id: 'draw', x: 152, y: 392, w: 96, h: 52, label: 'DRAW' },
  { id: 'takeout', x: 260, y: 392, w: 96, h: 52, label: 'TAKEOUT' },
  { id: 'curl-left', x: 44, y: 516, w: 150, h: 46, label: 'CURL LEFT' },
  { id: 'curl-right', x: 206, y: 516, w: 150, h: 46, label: 'CURL RIGHT' },
  { id: 'throw', x: 44, y: 612, w: 312, h: 64, label: 'THROW STONE' },
];

export function drawGame(ctx, state, time) {
  drawBackdrop(ctx);
  drawSheet(ctx, time);
  drawBrushTrails(ctx, state);
  if (state.phase === 'aim' && state.turn === 'red') drawAimPreview(ctx, state);
  for (const stone of state.stones) if (!stone.removed) drawStone(ctx, stone, time);
  drawParticles(ctx, state);
  if (state.sweeping && state.thrownStone && !state.thrownStone.removed) drawBroom(ctx, state.thrownStone, time);
  drawLeftPanel(ctx, state);
  drawRightPanel(ctx, state);
  drawBanner(ctx, state);
  if (state.phase === 'endScore') drawEndScore(ctx, state);
  if (state.phase === 'matchEnd') drawMatchEnd(ctx, state);
  if (state.help) drawHelp(ctx);
  if (state.paused) drawPaused(ctx);
}

function drawBackdrop(ctx) {
  const grad = ctx.createLinearGradient(0, 0, VIEW.width, VIEW.height);
  grad.addColorStop(0, '#0d1b2e');
  grad.addColorStop(0.55, '#132a44');
  grad.addColorStop(1, '#0a1424');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = 'rgba(255,255,255,0.035)';
  for (let i = 0; i < 90; i++) {
    const x = (i * 173) % VIEW.width;
    const y = (i * 97) % VIEW.height;
    ctx.beginPath(); ctx.arc(x, y, 1.4, 0, Math.PI * 2); ctx.fill();
  }
}

export function drawSheet(ctx, time) {
  const { left, right, top, bottom } = SHEET;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 28;
  ctx.shadowOffsetY = 10;
  const ice = ctx.createLinearGradient(left, top, right, bottom);
  ice.addColorStop(0, '#eef7fb');
  ice.addColorStop(0.5, '#d9edf6');
  ice.addColorStop(1, '#c7e2ef');
  ctx.fillStyle = ice;
  roundRect(ctx, left, top, right - left, bottom - top, 26);
  ctx.fill();
  ctx.restore();

  ctx.save();
  roundRect(ctx, left, top, right - left, bottom - top, 26);
  ctx.clip();
  drawIcePebble(ctx);
  drawSheetLines(ctx);
  drawHouse(ctx);
  drawHack(ctx);
  ctx.fillStyle = 'rgba(20,60,90,0.10)';
  ctx.font = '700 30px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('LAST ROCK', HOUSE.x, 470);
  ctx.font = '600 13px Arial, sans-serif';
  ctx.fillText('H A M M E R   &   H O U S E', HOUSE.x, 492);
  ctx.restore();

  ctx.strokeStyle = '#7fb3cc';
  ctx.lineWidth = 3;
  roundRect(ctx, left, top, right - left, bottom - top, 26);
  ctx.stroke();
}

function drawIcePebble(ctx) {
  ctx.fillStyle = 'rgba(90,140,170,0.16)';
  for (let i = 0; i < 520; i++) {
    const x = SHEET.left + ((i * 167 + 41) % (SHEET.right - SHEET.left));
    const y = SHEET.top + ((i * 211 + 73) % (SHEET.bottom - SHEET.top));
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 26; i++) {
    const y = SHEET.top + 24 + i * 28;
    ctx.beginPath();
    ctx.moveTo(SHEET.left + 18, y);
    ctx.bezierCurveTo(540, y - 8, 740, y + 8, SHEET.right - 18, y - 3);
    ctx.stroke();
  }
}

function drawSheetLines(ctx) {
  ctx.strokeStyle = 'rgba(30,80,120,0.55)';
  ctx.lineWidth = 2;
  line(ctx, HOUSE.x, SHEET.top + 8, HOUSE.x, SHEET.bottom - 8);
  line(ctx, SHEET.left + 10, HOUSE.y, SHEET.right - 10, HOUSE.y);
  ctx.strokeStyle = '#c62f3b';
  ctx.lineWidth = 4;
  line(ctx, SHEET.left + 8, 356, SHEET.right - 8, 356);
  line(ctx, SHEET.left + 8, 84, SHEET.right - 8, 84);
  ctx.fillStyle = 'rgba(30,80,120,0.75)';
  ctx.font = '700 12px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('HOG LINE', SHEET.left + 16, 348);
  ctx.fillText('BACK LINE', SHEET.left + 16, 76);
  ctx.textAlign = 'right';
  ctx.fillText('TEE LINE', SHEET.right - 16, HOUSE.y - 10);
}

export function drawHouse(ctx) {
  const rings = [
    [HOUSE.radius, '#2456c8'],
    [82, '#f4fbff'],
    [52, '#c62f3b'],
    [24, '#f4fbff'],
  ];
  for (const [radius, colour] of rings) {
    ctx.beginPath();
    ctx.arc(HOUSE.x, HOUSE.y, radius, 0, Math.PI * 2);
    ctx.fillStyle = colour;
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,50,80,0.25)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(HOUSE.x, HOUSE.y, 7, 0, Math.PI * 2);
  ctx.fillStyle = '#12306e';
  ctx.fill();
}

function drawHack(ctx) {
  ctx.fillStyle = '#31465c';
  roundRect(ctx, HACK.x - 34, HACK.y + 16, 68, 12, 5); ctx.fill();
  ctx.fillStyle = '#5b7894';
  roundRect(ctx, HACK.x - 24, HACK.y + 8, 16, 12, 3); ctx.fill();
  roundRect(ctx, HACK.x + 8, HACK.y + 8, 16, 12, 3); ctx.fill();
  ctx.fillStyle = 'rgba(30,80,120,0.75)';
  ctx.font = '700 12px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HACK', HACK.x, HACK.y + 48);
}

export function drawStone(ctx, stone, time) {
  const team = TEAMS[stone.team];
  ctx.save();
  ctx.translate(stone.x, stone.y);
  ctx.fillStyle = 'rgba(20,45,70,0.28)';
  ctx.beginPath(); ctx.ellipse(4, 7, STONE_RADIUS + 2, STONE_RADIUS - 3, 0, 0, Math.PI * 2); ctx.fill();
  const granite = ctx.createRadialGradient(-6, -7, 3, 0, 0, STONE_RADIUS + 2);
  granite.addColorStop(0, '#f2f4f6');
  granite.addColorStop(0.55, '#aeb8c0');
  granite.addColorStop(1, '#68737d');
  ctx.beginPath(); ctx.arc(0, 0, STONE_RADIUS, 0, Math.PI * 2);
  ctx.fillStyle = granite; ctx.fill();
  ctx.strokeStyle = '#46525c'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = 'rgba(70,85,98,0.55)';
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + stone.angle;
    ctx.fillRect(Math.cos(a) * 11 - 1, Math.sin(a) * 11 - 1, 2.4, 2.4);
  }
  ctx.rotate(stone.angle);
  ctx.fillStyle = team.main;
  ctx.beginPath(); ctx.arc(0, 0, 10.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = team.dark; ctx.lineWidth = 2; ctx.stroke();
  ctx.strokeStyle = team.light;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-7, 3); ctx.quadraticCurveTo(0, -8, 8, -2); ctx.stroke();
  ctx.restore();
  if (stone.isThrown && stone.moving) {
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(stone.x, stone.y, STONE_RADIUS + 5 + Math.sin(time / 90) * 1.5, 0, Math.PI * 2); ctx.stroke();
  }
}

export function drawBrushTrails(ctx, state) {
  for (const stone of state.stones) {
    if (!stone.trail || stone.trail.length < 2) continue;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 1; i < stone.trail.length; i++) {
      const a = stone.trail[i - 1];
      const b = stone.trail[i];
      ctx.strokeStyle = b.swept ? 'rgba(255,255,255,0.88)' : 'rgba(120,170,200,0.30)';
      ctx.lineWidth = b.swept ? 22 : 9;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    ctx.restore();
  }
}

export function drawBroom(ctx, stone, time) {
  const speed = Math.hypot(stone.vx, stone.vy) || 1;
  const aheadX = stone.x + (stone.vx / speed) * 34;
  const aheadY = stone.y + (stone.vy / speed) * 34;
  const sway = Math.sin(time / 42) * 13;
  const px = -stone.vy / speed;
  const py = stone.vx / speed;
  ctx.save();
  ctx.translate(aheadX + px * sway, aheadY + py * sway);
  ctx.rotate(Math.atan2(stone.vy, stone.vx) + Math.PI / 2);
  ctx.strokeStyle = '#7a4a21';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(0, -58); ctx.stroke();
  ctx.fillStyle = '#e8b64c';
  roundRect(ctx, -27, -8, 54, 15, 5); ctx.fill();
  ctx.strokeStyle = '#b9822e';
  ctx.lineWidth = 2;
  for (let x = -22; x <= 22; x += 6) line(ctx, x, 6, x + 3, 15);
  ctx.restore();
  ctx.fillStyle = '#12306e';
  ctx.font = '800 15px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SWEEPING!', stone.x, stone.y - 34);
}

export function drawAimPreview(ctx, state) {
  const preview = shotPreview(state.aimX, state.power, state.curl);
  ctx.save();
  ctx.fillStyle = 'rgba(198,47,59,0.85)';
  preview.points.forEach((point, i) => {
    if (i % 2) return;
    ctx.beginPath(); ctx.arc(point.x, point.y, 3.2, 0, Math.PI * 2); ctx.fill();
  });
  ctx.strokeStyle = '#c62f3b';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(preview.rest.x, preview.rest.y, STONE_RADIUS, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(preview.rest.x - 10, preview.rest.y); ctx.lineTo(preview.rest.x + 10, preview.rest.y);
  ctx.moveTo(preview.rest.x, preview.rest.y - 10); ctx.lineTo(preview.rest.x, preview.rest.y + 10);
  ctx.stroke();
  ctx.restore();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(13,30,50,0.88)';
  roundRect(ctx, x, y, w, h, 20); ctx.fill();
  ctx.strokeStyle = 'rgba(140,190,225,0.35)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 20); ctx.stroke();
}

function drawLeftPanel(ctx, state) {
  panel(ctx, 24, 24, 344, 752);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f4fbff';
  ctx.font = '900 39px Georgia, serif';
  ctx.fillText('LAST ROCK', 44, 76);
  ctx.fillStyle = '#9fd0ee';
  ctx.font = '700 15px Arial, sans-serif';
  ctx.fillText('HAMMER & HOUSE CURLING', 46, 102);
  ctx.fillStyle = '#d7e9f5';
  ctx.font = '15px Arial, sans-serif';
  wrapText(ctx, 'Out-draw, out-guard and out-hit the rival skip over four ends. Last stone wins ends.', 46, 132, 300, 21);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 17px Arial, sans-serif';
  ctx.fillText(state.phase === 'aim' && state.turn === 'red' ? 'CALL YOUR SHOT' : 'SHOT CALL', 44, 202);
  ctx.fillStyle = '#b9d6ea';
  ctx.font = '14px Arial, sans-serif';
  wrapText(ctx, state.message, 44, 228, 302, 20);

  drawPowerMeter(ctx, state);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 14px Arial, sans-serif';
  ctx.fillText('SHOT TYPE', 44, 382);
  for (const button of BUTTONS.slice(0, 3)) {
    drawButton(ctx, button, state.preset === button.id, state.phase === 'aim' && state.turn === 'red');
  }
  ctx.fillStyle = '#b9d6ea';
  ctx.font = '13px Arial, sans-serif';
  ctx.fillText(SHOT_PRESETS[state.preset].hint, 44, 466);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 14px Arial, sans-serif';
  ctx.fillText('ROTATION', 44, 500);
  drawButton(ctx, BUTTONS[3], state.curl < 0, state.phase === 'aim' && state.turn === 'red');
  drawButton(ctx, BUTTONS[4], state.curl > 0, state.phase === 'aim' && state.turn === 'red');
  ctx.fillStyle = '#b9d6ea';
  ctx.font = '13px Arial, sans-serif';
  ctx.fillText('Aim with mouse or ← →. Power with ↑ ↓.', 44, 590);
  const canThrow = state.phase === 'aim' && state.turn === 'red';
  drawButton(ctx, BUTTONS[5], canThrow, canThrow, true);
  ctx.fillStyle = '#9fd0ee';
  ctx.font = '13px Arial, sans-serif';
  ctx.fillText('Hold S or mouse to sweep. Space throws.', 44, 706);
  ctx.fillText('P pause · M mute · H help · R restart', 44, 730);
}

function drawPowerMeter(ctx, state) {
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 14px Arial, sans-serif';
  ctx.fillText('WEIGHT', 44, 292);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(ctx, 44, 306, 312, 24, 12); ctx.fill();
  const grad = ctx.createLinearGradient(44, 0, 356, 0);
  grad.addColorStop(0, '#57b6e8');
  grad.addColorStop(0.58, '#ffd166');
  grad.addColorStop(1, '#e63946');
  ctx.fillStyle = grad;
  roundRect(ctx, 44, 306, 312 * state.power, 24, 12); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 13px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${Math.round(state.power * 100)}%`, 200, 323);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#b9d6ea';
  ctx.font = '12px Arial, sans-serif';
  ctx.fillText('guard', 44, 348);
  ctx.textAlign = 'center'; ctx.fillText('draw', 200, 348);
  ctx.textAlign = 'right'; ctx.fillText('take-out', 356, 348);
  ctx.textAlign = 'left';
}

function drawButton(ctx, button, active, enabled, big = false) {
  ctx.save();
  ctx.globalAlpha = enabled ? 1 : 0.42;
  ctx.fillStyle = active ? (big ? '#c62f3b' : '#2456c8') : 'rgba(255,255,255,0.10)';
  roundRect(ctx, button.x, button.y, button.w, button.h, 13); ctx.fill();
  ctx.strokeStyle = active ? '#ffffff' : 'rgba(160,205,235,0.45)';
  ctx.lineWidth = active ? 2.5 : 1.5;
  roundRect(ctx, button.x, button.y, button.w, button.h, 13); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 ${big ? 21 : 14}px Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(button.label, button.x + button.w / 2, button.y + button.h / 2 + (big ? 7 : 5));
  ctx.restore();
}

function drawRightPanel(ctx, state) {
  panel(ctx, 912, 24, 344, 752);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 25px Georgia, serif';
  ctx.fillText(`END ${Math.min(state.end, 4)} OF 4`, 936, 66);
  drawHammerBadge(ctx, state, 936, 84);
  drawScoreboard(ctx, state);
  drawTeamCard(ctx, state, 'red', 936, 330);
  drawTeamCard(ctx, state, 'blue', 936, 438);
  drawHouseReadout(ctx, state);
  ctx.fillStyle = '#9fd0ee';
  ctx.font = '13px Arial, sans-serif';
  wrapText(ctx, 'Closest stone scores. Every stone nearer than the rival best adds a point. Blank end keeps the hammer.', 936, 682, 296, 19);
}

function drawHammerBadge(ctx, state, x, y) {
  const team = TEAMS[state.hammer];
  ctx.fillStyle = team.main;
  roundRect(ctx, x, y, 296, 42, 12); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 16px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`HAMMER: ${team.name} HAS LAST STONE`, x + 148, y + 27);
  ctx.textAlign = 'left';
}

export function drawScoreboard(ctx, state) {
  const x = 936;
  const y = 146;
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  roundRect(ctx, x, y, 296, 158, 14); ctx.fill();
  ctx.font = '800 13px Arial, sans-serif';
  ctx.fillStyle = '#9fd0ee';
  ctx.textAlign = 'left';
  ctx.fillText('TEAM', x + 14, y + 28);
  for (let end = 1; end <= 4; end++) {
    ctx.textAlign = 'center';
    ctx.fillText(String(end), x + 92 + end * 34, y + 28);
  }
  ctx.fillText('TOT', x + 266, y + 28);
  for (const [row, teamId] of ['red', 'blue'].entries()) {
    const team = TEAMS[teamId];
    const rowY = y + 66 + row * 48;
    ctx.fillStyle = team.main;
    ctx.beginPath(); ctx.arc(x + 22, rowY - 5, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 15px Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(team.name, x + 38, rowY);
    ctx.font = '700 16px Arial, sans-serif';
    for (let end = 1; end <= 4; end++) {
      const value = state.endScores[end - 1]?.[teamId];
      ctx.textAlign = 'center';
      ctx.fillStyle = end === state.end ? '#ffd166' : '#d7e9f5';
      ctx.fillText(value === undefined ? '·' : String(value), x + 92 + end * 34, rowY);
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 21px Arial, sans-serif';
    ctx.fillText(String(state.scores[teamId]), x + 266, rowY);
  }
}

function drawTeamCard(ctx, state, teamId, x, y) {
  const team = TEAMS[teamId];
  const active = state.turn === teamId && state.phase !== 'matchEnd';
  ctx.fillStyle = active ? 'rgba(255,209,102,0.16)' : 'rgba(255,255,255,0.07)';
  roundRect(ctx, x, y, 296, 92, 14); ctx.fill();
  ctx.strokeStyle = active ? '#ffd166' : 'rgba(160,205,235,0.25)';
  ctx.lineWidth = active ? 2.5 : 1.5;
  roundRect(ctx, x, y, 296, 92, 14); ctx.stroke();
  ctx.fillStyle = team.main;
  ctx.beginPath(); ctx.arc(x + 28, y + 30, 15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 19px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${team.name} · ${team.label}`, x + 54, y + 37);
  ctx.fillStyle = '#b9d6ea';
  ctx.font = '13px Arial, sans-serif';
  ctx.fillText(active ? (teamId === 'red' ? 'Your stone — call it' : 'Rival is thinking…') : 'Waiting', x + 54, y + 58);
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.arc(x + 28 + i * 30, y + 76, 9, 0, Math.PI * 2);
    ctx.fillStyle = i < state.stonesLeft[teamId] ? team.main : 'rgba(255,255,255,0.14)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.stroke();
  }
}

function drawHouseReadout(ctx, state) {
  const ranked = stonesInHouse(state.stones);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 15px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('HOUSE READ', 936, 566);
  ctx.fillStyle = '#b9d6ea';
  ctx.font = '14px Arial, sans-serif';
  if (!ranked.length) {
    ctx.fillText('No stones in the house yet.', 936, 592);
    return;
  }
  const leader = TEAMS[ranked[0].team];
  ctx.fillText(`Shot rock: ${leader.name}`, 936, 592);
  let counting = 0;
  for (const stone of ranked) {
    if (stone.team !== ranked[0].team) break;
    counting++;
  }
  ctx.fillText(`Counting now: ${counting} before rival best`, 936, 616);
}

function drawBanner(ctx, state) {
  if (!state.banner) return;
  ctx.save();
  ctx.fillStyle = 'rgba(10,25,42,0.88)';
  roundRect(ctx, 452, 18, 376, 44, 22); ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  roundRect(ctx, 452, 18, 376, 44, 22); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 18px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(state.banner, 640, 47);
  ctx.restore();
}

function drawEndScore(ctx, state) {
  overlay(ctx);
  const result = state.lastScore;
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 42px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(`END ${state.end} COMPLETE`, 640, 330);
  ctx.font = '700 24px Arial, sans-serif';
  ctx.fillStyle = '#ffd166';
  const text = result.team
    ? `${TEAMS[result.team].name} scores ${result.points}`
    : 'Blank end — hammer stays';
  ctx.fillText(text, 640, 382);
  ctx.fillStyle = '#d7e9f5';
  ctx.font = '17px Arial, sans-serif';
  ctx.fillText(`Match score  YOU ${state.scores.red} — ${state.scores.blue} RIVAL`, 640, 426);
  ctx.fillText('Next end starting…', 640, 466);
}

function drawMatchEnd(ctx, state) {
  overlay(ctx);
  const won = state.scores.red > state.scores.blue;
  ctx.fillStyle = '#ffd166';
  ctx.font = '900 54px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(won ? 'YOU TAKE THE HAMMER HOME' : 'RIVAL TAKES THE MATCH', 640, 320);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 30px Arial, sans-serif';
  ctx.fillText(`YOU ${state.scores.red} — ${state.scores.blue} RIVAL`, 640, 382);
  ctx.fillStyle = '#d7e9f5';
  ctx.font = '18px Arial, sans-serif';
  ctx.fillText('Press R or click THROW STONE for a rematch', 640, 438);
}

function drawHelp(ctx) {
  overlay(ctx);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 36px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('HOW TO PLAY', 640, 238);
  ctx.font = '17px Arial, sans-serif';
  ctx.fillStyle = '#d7e9f5';
  const lines = [
    'Aim with the mouse or ← →. Set weight with ↑ ↓ or a shot preset.',
    'Choose curl, then Space or THROW STONE to deliver.',
    'While your stone slides, hold S or the mouse to sweep:',
    'sweeping carries it farther and straightens the curl.',
    'Guards protect, draws score, take-outs remove rival stones.',
    'Four ends, six stones each. Hammer throws last.',
  ];
  lines.forEach((text, i) => ctx.fillText(text, 640, 292 + i * 34));
  ctx.fillStyle = '#ffd166';
  ctx.fillText('Press H to close', 640, 532);
}

function drawPaused(ctx) {
  overlay(ctx);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 44px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED', 640, 400);
}

function overlay(ctx) {
  ctx.fillStyle = 'rgba(6,16,30,0.45)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

function drawParticles(ctx, state) {
  for (const particle of state.particles) {
    ctx.globalAlpha = Math.max(0, particle.life);
    ctx.fillStyle = particle.colour;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = String(text).split(' ');
  let lineText = '';
  let cursorY = y;
  for (const word of words) {
    const test = lineText ? `${lineText} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && lineText) {
      ctx.fillText(lineText, x, cursorY);
      lineText = word;
      cursorY += lineHeight;
    } else lineText = test;
  }
  if (lineText) ctx.fillText(lineText, x, cursorY);
}

function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}

export function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}
