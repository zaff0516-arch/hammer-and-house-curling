// Stone physics: ice friction, curl from rotation, sweeping and collisions.
import { HOUSE, SHEET, STONE_RADIUS, distance } from './config.js';

export function makeStone(team, x, y) {
  return {
    team, x, y, vx: 0, vy: 0, spin: 0, angle: 0,
    moving: false, removed: false, trail: [], id: Math.random().toString(36).slice(2, 8),
  };
}

export function launchStone(stone, aimX, power, curl) {
  const dx = aimX - stone.x;
  const dy = HOUSE.y - stone.y;
  const len = Math.hypot(dx, dy) || 1;
  const speed = 90 + power * 230;
  stone.vx = (dx / len) * speed;
  stone.vy = (dy / len) * speed;
  stone.spin = curl;
  stone.moving = true;
  stone.trail = [{ x: stone.x, y: stone.y }];
  return stone;
}

export function stepPhysics(stones, dt, sweeping, events) {
  const active = stones.filter((s) => !s.removed);
  for (const stone of active) {
    const speed = Math.hypot(stone.vx, stone.vy);
    if (speed < 0.01) { stone.moving = false; continue; }
    stone.moving = true;
    const swept = sweeping && stone.isThrown;
    const friction = swept ? 34 : 58;
    // Curl bends the line sideways; sweeping straightens and carries it farther.
    const curlAccel = stone.spin * (swept ? 5.5 : 13) * Math.min(1, speed / 180);
    const px = -stone.vy / speed;
    const py = stone.vx / speed;
    stone.vx += px * curlAccel * dt;
    stone.vy += py * curlAccel * dt;
    const nextSpeed = Math.max(0, speed - friction * dt);
    const scale = speed > 0 ? nextSpeed / speed : 0;
    stone.vx *= scale;
    stone.vy *= scale;
    stone.x += stone.vx * dt;
    stone.y += stone.vy * dt;
    stone.angle += stone.spin * dt * 1.7;
    if (stone.isThrown) {
      stone.trail.push({ x: stone.x, y: stone.y, swept });
      if (stone.trail.length > 260) stone.trail.shift();
    }
    if (nextSpeed < 4) { stone.vx = 0; stone.vy = 0; stone.moving = false; }
  }
  resolveCollisions(active, events);
  removeOutOfPlay(active, events);
  return active.some((s) => Math.hypot(s.vx, s.vy) > 4);
}

export function resolveCollisions(stones, events) {
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i];
      const b = stones[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = STONE_RADIUS * 2;
      if (dist === 0 || dist >= minDist) continue;
      const nx = dx / dist;
      const ny = dy / dist;
      const overlap = (minDist - dist) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const rvx = b.vx - a.vx;
      const rvy = b.vy - a.vy;
      const closing = rvx * nx + rvy * ny;
      if (closing >= 0) continue;
      const restitution = 0.93;
      const impulse = -(1 + restitution) * closing / 2;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      const tangent = -ny * rvx + nx * rvy;
      a.spin = clampSpin(a.spin + tangent * 0.004);
      b.spin = clampSpin(b.spin - tangent * 0.004);
      a.moving = b.moving = true;
      events.push({ type: 'hit', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, strength: Math.min(1, Math.abs(closing) / 260) });
    }
  }
}

function clampSpin(value) {
  return Math.max(-1.4, Math.min(1.4, value));
}

export function removeOutOfPlay(stones, events) {
  for (const stone of stones) {
    const outSide = stone.x < SHEET.left - 6 || stone.x > SHEET.right + 6;
    const outBack = stone.y < SHEET.top + 18;
    if ((outSide || outBack) && Math.hypot(stone.vx, stone.vy) > 0) {
      stone.removed = true;
      stone.moving = false;
      events.push({ type: 'out', x: stone.x, y: stone.y, team: stone.team });
    }
  }
}

export function stonesInHouse(stones) {
  return stones
    .filter((s) => !s.removed && distance(s, HOUSE) <= HOUSE.radius + STONE_RADIUS * 0.55)
    .sort((a, b) => distance(a, HOUSE) - distance(b, HOUSE));
}

export function scoreEnd(stones) {
  const ranked = stonesInHouse(stones);
  if (!ranked.length) return { team: null, points: 0, ranked };
  const winner = ranked[0].team;
  let points = 0;
  for (const stone of ranked) {
    if (stone.team !== winner) break;
    points++;
  }
  return { team: winner, points, ranked };
}

export function shotPreview(aimX, power, curl) {
  const ghost = makeStone('red', 640, 706);
  launchStone(ghost, aimX, power, curl);
  const points = [];
  const events = [];
  for (let i = 0; i < 900; i++) {
    const moving = stepPhysics([ghost], 1 / 60, false, events);
    if (i % 9 === 0) points.push({ x: ghost.x, y: ghost.y });
    if (!moving || ghost.removed) break;
  }
  return { points, rest: { x: ghost.x, y: ghost.y } };
}
