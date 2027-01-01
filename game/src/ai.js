// Rival skip: reads the house and picks a draw, guard or take-out.
import { HOUSE, distance } from './config.js';
import { scoreEnd, stonesInHouse } from './physics.js';

export function chooseAiShot(state, random = Math.random) {
  const ranked = stonesInHouse(state.stones);
  const score = scoreEnd(state.stones);
  const stonesLeft = state.stonesLeft.blue;
  const playerBest = ranked.find((s) => s.team === 'red');
  const aiBest = ranked.find((s) => s.team === 'blue');
  const jitter = (amount) => (random() * 2 - 1) * amount;

  // Last stone: take out the shot rock, or draw for the win.
  if (stonesLeft === 1 && playerBest && score.team === 'red') {
    return takeoutAt(playerBest, jitter);
  }
  // Protect a lead late in the end with a guard.
  if (score.team === 'blue' && aiBest && stonesLeft <= 2 && random() < 0.72) {
    return { kind: 'guard', aimX: aiBest.x + jitter(16), power: 0.43 + jitter(0.025), curl: aiBest.x >= HOUSE.x ? -0.55 : 0.55 };
  }
  // Remove an exposed player stone sitting in front.
  const exposed = state.stones.find((s) => !s.removed && s.team === 'red'
    && s.y > HOUSE.y + 70 && s.y < HOUSE.y + 190 && Math.abs(s.x - HOUSE.x) < 90);
  if (exposed && random() < 0.62) return takeoutAt(exposed, jitter);
  // Otherwise draw toward the button, favouring the open side.
  const side = aiBest && aiBest.x > HOUSE.x ? -1 : 1;
  return {
    kind: 'draw',
    aimX: HOUSE.x + side * (18 + random() * 34) + jitter(12),
    power: 0.615 + jitter(0.028),
    curl: side * (0.45 + random() * 0.4),
  };
}

function takeoutAt(target, jitter) {
  return {
    kind: 'takeout',
    aimX: target.x + jitter(7),
    power: 0.87 + jitter(0.04),
    curl: target.x >= HOUSE.x ? -0.25 : 0.25,
  };
}

export function describeAiShot(shot) {
  if (shot.kind === 'takeout') return 'Rival calls the take-out';
  if (shot.kind === 'guard') return 'Rival puts up a guard';
  return 'Rival draws to the house';
}

export function closestStone(stones, team) {
  return stones
    .filter((s) => !s.removed && s.team === team)
    .sort((a, b) => distance(a, HOUSE) - distance(b, HOUSE))[0] || null;
}
