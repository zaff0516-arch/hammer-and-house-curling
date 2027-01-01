// Last Rock — Hammer & House: sheet geometry, teams and shot weights.
export const VIEW = { width: 1280, height: 800 };
export const SHEET = { left: 392, right: 888, top: 46, bottom: 762 };
export const HOUSE = { x: 640, y: 196, radius: 112 };
export const HACK = { x: 640, y: 706 };
export const STONE_RADIUS = 17;
export const ENDS_IN_MATCH = 4;
export const STONES_PER_END = 6;

export const TEAMS = {
  red: { id: 'red', name: 'YOU', label: 'Crimson', main: '#c62f3b', dark: '#7e1620', light: '#ff8a7a' },
  blue: { id: 'blue', name: 'RIVAL', label: 'Cobalt', main: '#2456c8', dark: '#12306e', light: '#8db4ff' },
};

export const SHOT_PRESETS = {
  guard: { label: 'GUARD', power: 0.44, hint: 'Stop in front of the house' },
  draw: { label: 'DRAW', power: 0.63, hint: 'Slide into the rings' },
  takeout: { label: 'TAKEOUT', power: 0.88, hint: 'Hit and remove a rival stone' },
};

export function otherTeam(team) {
  return team === 'red' ? 'blue' : 'red';
}

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
