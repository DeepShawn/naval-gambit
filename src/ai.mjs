import { OPEN, MISS, HIT, SUNK, point, key } from './battle.mjs';
import { SHIPS, SIZE, inside, cells } from './rules.mjs';

// These tables are independent of the players. Adjacent ships are legal, so
// even the immediate neighbours of a wreck can contain an intact vessel.
const lines = SHIPS.map((_, i) => {
  const result = [];
  for (const vertical of [true, false]) {
    for (let y = 0; y < SIZE; y++)
      for (let x = 0; x < SIZE; x++) {
        const line = cells(i, { x, y, vertical });
        if (line.every(inside)) result.push(line.map(key));
      }
  }
  return result;
});
function neighbours(marks) {
  const options = new Set();
  marks.forEach((value, k) => {
    if (value !== HIT) return;
    const { x, y } = point(k);
    for (const [dx, dy] of [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ]) {
      const c = { x: x + dx, y: y + dy };
      if (inside(c) && marks[key(c)] === OPEN) options.add(key(c));
    }
  });
  return [...options];
}

// A placement-density estimate, normalized per remaining ship. Concentrate
// on lines explaining unsunk hits, with a bonus for aligned hits.
export function density({ marks, wrecks }) {
  const score = new Float64Array(SIZE * SIZE);
  lines.forEach((placements, i) => {
    if (wrecks[i]) return;
    let count = 0;
    const weights = new Float64Array(score.length);
    for (const line of placements) {
      if (line.some((k) => marks[k] === SUNK || marks[k] === MISS)) continue;
      const hits = line.reduce((n, k) => n + Number(marks[k] === HIT), 0);
      if (hits === line.length) continue;
      count++;
      const weight = hits ? 72 * 12 ** (hits - 1) : 1;
      for (const k of line) if (marks[k] === OPEN) weights[k] += weight;
    }
    if (count)
      weights.forEach((s, k) => {
        score[k] += s / count;
      });
  });
  return score;
}

export function chooseTarget(report, difficulty = 'easy', random = Math.random) {
  const { marks } = report;
  let options = [];
  marks.forEach((value, i) => {
    if (value === OPEN) options.push(i);
  });
  if (!options.length) return null;
  if (difficulty === 'normal') {
    const near = neighbours(marks);
    if (near.length) options = near;
  } else if (difficulty === 'hard') {
    const scores = density(report);
    const best = Math.max(...scores);
    options = options.filter((i) => scores[i] >= best - 1e-10);
  }
  return point(options[Math.floor(random() * options.length)]);
}
