// Last Rock — Hammer & House: match flow, input and the game loop.
import { ENDS_IN_MATCH, HACK, HOUSE, SHOT_PRESETS, STONES_PER_END, clamp, otherTeam } from './config.js';
import { launchStone, makeStone, scoreEnd, stepPhysics } from './physics.js';
import { chooseAiShot, describeAiShot } from './ai.js';
import { BUTTONS, drawGame } from './render.js';
import {
  ensureAudio, isMuted, playButton, playHit, playLaunch, playScore,
  playSweep, startRumble, stopRumble, toggleMute,
} from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);

const state = {
  phase: 'aim', stones: [], particles: [], end: 1,
  scores: { red: 0, blue: 0 }, endScores: [],
  hammer: 'red', turn: 'blue', stonesLeft: { red: 6, blue: 6 },
  aimX: HOUSE.x, power: SHOT_PRESETS.draw.power, curl: 0.65, preset: 'draw',
  sweeping: false, thrownStone: null, message: '', banner: '',
  paused: false, help: false, lastScore: { team: null, points: 0 },
  aiTimer: 0, endTimer: 0, frozen: false, sweepSoundTimer: 0,
};

export function newMatch() {
  state.scores = { red: 0, blue: 0 };
  state.endScores = [];
  state.hammer = Math.random() < 0.5 ? 'red' : 'blue';
  startEnd(1, state.hammer);
  state.banner = state.hammer === 'red' ? 'YOU HAVE THE HAMMER' : 'RIVAL HAS THE HAMMER';
}

export function startEnd(end, hammer) {
  state.end = end;
  state.hammer = hammer;
  state.stones = [];
  state.particles = [];
  state.stonesLeft = { red: STONES_PER_END, blue: STONES_PER_END };
  state.turn = otherTeam(hammer);
  state.thrownStone = null;
  state.sweeping = false;
  setupTurn();
}

function setupTurn() {
  state.phase = 'aim';
  state.preset = 'draw';
  state.power = SHOT_PRESETS.draw.power;
  state.aimX = HOUSE.x;
  state.curl = state.turn === 'red' ? 0.65 : -0.65;
  if (state.turn === 'red') {
    const last = state.stonesLeft.red === 1;
    state.message = last
      ? 'Last rock. The end is on this stone — draw, guard or take out.'
      : 'Aim at the house, pick your weight and rotation, then throw.';
    state.banner = last ? 'YOUR LAST ROCK' : '';
  } else {
    state.message = 'The rival skip is reading the house…';
    state.banner = '';
    state.phase = 'aiThink';
    state.aiTimer = 1.15;
  }
}

export function throwStone(team, shot) {
  if (state.stonesLeft[team] <= 0) return;
  ensureAudio();
  const stone = makeStone(team, HACK.x, HACK.y);
  stone.isThrown = true;
  launchStone(stone, shot.aimX, shot.power, shot.curl);
  state.stones.push(stone);
  state.thrownStone = stone;
  state.stonesLeft[team]--;
  state.phase = 'sliding';
  state.sweeping = false;
  state.banner = team === 'red' ? 'STONE AWAY — SWEEP WITH S' : describeAiShot(shot).toUpperCase();
  state.message = team === 'red'
    ? 'Sweep to carry it farther and straighten the curl. Let it curl to bend.'
    : describeAiShot(shot) + '. Watch the line develop.';
  playLaunch();
  startRumble();
}

function afterSlide() {
  stopRumble();
  state.sweeping = false;
  if (state.thrownStone) state.thrownStone.isThrown = false;
  state.thrownStone = null;
  state.banner = '';
  if (state.stonesLeft.red === 0 && state.stonesLeft.blue === 0) {
    finishEnd();
    return;
  }
  state.turn = otherTeam(state.turn);
  setupTurn();
}

export function finishEnd() {
  const result = scoreEnd(state.stones);
  state.lastScore = result;
  const record = { red: 0, blue: 0 };
  if (result.team) {
    record[result.team] = result.points;
    state.scores[result.team] += result.points;
    state.hammer = otherTeam(result.team);
  }
  state.endScores[state.end - 1] = record;
  state.phase = 'endScore';
  state.endTimer = 3.4;
  state.banner = '';
  playScore();
  burst(HOUSE.x, HOUSE.y, result.team === 'blue' ? '#8db4ff' : '#ffd166', 42);
}

function nextEndOrMatch() {
  if (state.end < ENDS_IN_MATCH) {
    startEnd(state.end + 1, state.hammer);
    state.banner = `END ${state.end} — ${state.hammer === 'red' ? 'YOUR' : 'RIVAL'} HAMMER`;
    return;
  }
  if (state.scores.red === state.scores.blue) {
    startEnd(ENDS_IN_MATCH + 1, state.hammer);
    state.banner = 'TIED — EXTRA END';
    state.message = 'Scores level. One extra end decides the match.';
    return;
  }
  state.phase = 'matchEnd';
  state.banner = '';
}

function burst(x, y, colour, count) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 40 + Math.random() * 150;
    state.particles.push({
      x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 30,
      size: 2 + Math.random() * 3.5, life: 1, colour,
    });
  }
}

function update(dt, time) {
  for (const particle of state.particles) {
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy += 130 * dt;
    particle.life -= dt * 0.85;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  if (state.paused || state.frozen) return;

  if (state.phase === 'aiThink') {
    state.aiTimer -= dt;
    if (state.aiTimer <= 0) throwStone('blue', chooseAiShot(state));
    return;
  }
  if (state.phase === 'sliding') {
    const events = [];
    const sweepingNow = state.sweeping && state.thrownStone?.team === 'red';
    const moving = stepPhysics(state.stones, dt, sweepingNow, events);
    for (const event of events) {
      if (event.type === 'hit') {
        playHit(event.strength);
        burst(event.x, event.y, '#ffffff', Math.round(5 + event.strength * 12));
      }
      if (event.type === 'out') burst(event.x, Math.max(60, event.y), '#b9d6ea', 10);
    }
    if (sweepingNow) {
      state.sweepSoundTimer -= dt;
      if (state.sweepSoundTimer <= 0) { playSweep(); state.sweepSoundTimer = 0.22; }
    }
    if (!moving) afterSlide();
    return;
  }
  if (state.phase === 'endScore') {
    state.endTimer -= dt;
    if (state.endTimer <= 0) nextEndOrMatch();
  }
}

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * canvas.width / rect.width,
    y: (event.clientY - rect.top) * canvas.height / rect.height,
  };
}

function pressButton(id) {
  ensureAudio();
  playButton();
  if (state.phase === 'matchEnd' && id === 'throw') { newMatch(); return; }
  if (state.phase !== 'aim' || state.turn !== 'red') return;
  if (SHOT_PRESETS[id]) {
    state.preset = id;
    state.power = SHOT_PRESETS[id].power;
  } else if (id === 'curl-left') state.curl = -0.75;
  else if (id === 'curl-right') state.curl = 0.75;
  else if (id === 'throw') {
    throwStone('red', { aimX: state.aimX, power: state.power, curl: state.curl, kind: state.preset });
  }
}

canvas.addEventListener('pointermove', (event) => {
  const point = canvasPoint(event);
  if (state.phase === 'aim' && state.turn === 'red' && point.x > 380 && point.x < 900) {
    state.aimX = clamp(point.x, 452, 828);
  }
});

canvas.addEventListener('pointerdown', (event) => {
  ensureAudio();
  const point = canvasPoint(event);
  const button = BUTTONS.find((b) => point.x >= b.x && point.x <= b.x + b.w && point.y >= b.y && point.y <= b.y + b.h);
  if (button) { pressButton(button.id); return; }
  if (state.phase === 'sliding') state.sweeping = true;
});
window.addEventListener('pointerup', () => { state.sweeping = false; });

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(key)) event.preventDefault();
  ensureAudio();
  if (key === 'p') state.paused = !state.paused;
  else if (key === 'h') state.help = !state.help;
  else if (key === 'm') { toggleMute(); state.message = isMuted() ? 'Sound off.' : 'Sound on.'; }
  else if (key === 'r') newMatch();
  else if (key === 's') state.sweeping = true;
  else if (state.phase === 'aim' && state.turn === 'red') {
    if (key === 'arrowleft') state.aimX = clamp(state.aimX - 12, 452, 828);
    else if (key === 'arrowright') state.aimX = clamp(state.aimX + 12, 452, 828);
    else if (key === 'arrowup') state.power = clamp(state.power + 0.03, 0.15, 1);
    else if (key === 'arrowdown') state.power = clamp(state.power - 0.03, 0.15, 1);
    else if (key === 'q') state.curl = -0.75;
    else if (key === 'e') state.curl = 0.75;
    else if (key === '1') pressButton('guard');
    else if (key === '2') pressButton('draw');
    else if (key === '3') pressButton('takeout');
    else if (key === ' ' || key === 'enter') pressButton('throw');
  } else if (state.phase === 'matchEnd' && (key === ' ' || key === 'enter')) newMatch();
});
window.addEventListener('keyup', (event) => {
  if (event.key.toLowerCase() === 's') state.sweeping = false;
});

function placeStone(team, x, y) {
  const stone = makeStone(team, x, y);
  stone.angle = (x + y) % 3;
  state.stones.push(stone);
  return stone;
}

export function setupShotScene(name) {
  newMatch();
  state.end = 3;
  state.hammer = 'red';
  state.scores = { red: 3, blue: 2 };
  state.endScores = [{ red: 2, blue: 0 }, { red: 0, blue: 2 }, undefined, undefined];
  state.stones = [];
  placeStone('blue', 612, 168);
  placeStone('red', 668, 214);
  placeStone('blue', 700, 150);
  placeStone('red', 574, 238);
  placeStone('blue', 640, 286);
  placeStone('red', 716, 252);
  placeStone('blue', 548, 190);
  state.stonesLeft = { red: 1, blue: 0 };
  state.turn = 'red';

  if (name === 'aim') {
    state.phase = 'aim';
    state.preset = 'takeout';
    state.power = SHOT_PRESETS.takeout.power;
    state.aimX = 612;
    state.curl = -0.55;
    state.banner = 'YOUR LAST ROCK';
    state.message = 'Take out the blue shot rock, or draw past it for two.';
    return;
  }
  if (name === 'end') {
    state.stonesLeft = { red: 0, blue: 0 };
    state.lastScore = { team: 'red', points: 2, ranked: [] };
    state.endScores[2] = { red: 2, blue: 0 };
    state.scores = { red: 5, blue: 2 };
    state.phase = 'endScore';
    state.endTimer = 999;
    state.banner = '';
    state.message = 'Measured. Crimson counts two.';
    return;
  }
  if (name === 'sweep') {
    state.end = 4;
    state.scores = { red: 5, blue: 4 };
    state.endScores = [{ red: 2, blue: 0 }, { red: 0, blue: 2 }, { red: 3, blue: 2 }, undefined];
  }
  // cover / sweep: a swept stone curling toward the house, brush trail behind it.
  const thrown = placeStone('red', name === 'sweep' ? 612 : 596, name === 'sweep' ? 356 : 430);
  thrown.isThrown = true;
  thrown.moving = true;
  thrown.vx = 18;
  thrown.vy = -150;
  thrown.spin = 0.75;
  thrown.trail = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    thrown.trail.push({
      x: 640 - Math.sin(t * 1.15) * 58 + t * 14,
      y: 706 - t * (706 - thrown.y),
      swept: t > 0.42,
    });
  }
  state.thrownStone = thrown;
  state.stonesLeft.red = 0;
  state.phase = 'sliding';
  state.sweeping = true;
  state.frozen = true;
  state.curl = 0.75;
  state.preset = 'draw';
  state.power = SHOT_PRESETS.draw.power;
  state.banner = name === 'sweep' ? 'END 4 · SWEEP IT IN!' : 'END 3 · YOUR LAST ROCK';
  state.message = 'Sweeping hard — carry it past the guard and bend it in.';
}

window.lastRockState = state;
const shot = params.get('shot');
if (shot) setupShotScene(shot);
else newMatch();

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - lastTime) / 1000);
  lastTime = now;
  update(dt, now);
  drawGame(ctx, state, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
