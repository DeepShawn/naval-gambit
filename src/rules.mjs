// Coordinates use a zero-based column and row. Only the UI formats them as A1–J10.
export const SIZE = 10;
export const SHIPS = [
  { id: 'carrier', name: '航空母舰', callSign: '鲲鹏', length: 5 },
  { id: 'battleship', name: '战列舰', callSign: '泰山', length: 4 },
  { id: 'cruiser', name: '巡洋舰', callSign: '长风', length: 3 },
  { id: 'submarine', name: '潜艇', callSign: '潜渊', length: 3 },
  { id: 'destroyer', name: '驱逐舰', callSign: '惊鸿', length: 2 },
];

export function emptyFleet() {
  return SHIPS.map(() => null);
}

// Stable reference layout for tests and diagnostic tools.
export function initialFleet() {
  return [
    { x: 1, y: 2, vertical: false },
    { x: 7, y: 1, vertical: true },
    { x: 4, y: 6, vertical: false },
    { x: 1, y: 5, vertical: true },
    { x: 6, y: 8, vertical: false },
  ];
}

export function inside({ x, y }) {
  return Number.isInteger(x) && Number.isInteger(y) && x >= 0 && x < SIZE && y >= 0 && y < SIZE;
}

export function coordinate({ x, y }) {
  return inside({ x, y }) ? String.fromCharCode(65 + x) + (y + 1) : '—';
}

export function cells(i, { x, y, vertical }) {
  return Array.from({ length: SHIPS[i].length }, (_, k) => ({ x: vertical ? x : x + k, y: vertical ? y + k : y }));
}

export function extent(i, pose) {
  const line = cells(i, pose);
  return coordinate(line[0]) + ' – ' + coordinate(line[line.length - 1]);
}

export function occupant(fleet, cell, ignore = -1) {
  return fleet.findIndex((p, i) => p && i !== ignore && cells(i, p).some((c) => c.x === cell.x && c.y === cell.y));
}

// The buffer is clipped at the coast and includes all four diagonals.
// It is only a placement constraint. It never marks a shot on either board.
export function perimeter(line) {
  const protectedCells = new Map();
  for (const { x, y } of line) {
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const c = { x: x + dx, y: y + dy };
        if (inside(c)) protectedCells.set(c.y * SIZE + c.x, c);
      }
  }
  for (const { x, y } of line) protectedCells.delete(y * SIZE + x);
  return [...protectedCells.values()];
}

function bounds(i, { x, y, vertical }) {
  const n = SHIPS[i].length - 1;
  return [x, y, x + (vertical ? 0 : n), y + (vertical ? n : 0)];
}

export function conflict(fleet, i, pose, explain = false) {
  if (!pose || typeof pose.vertical !== 'boolean') return '舰位无效';
  const [left, top, right, bottom] = bounds(i, pose);
  if (!inside(pose) || right >= SIZE || bottom >= SIZE) return '超出海域';
  let adjacent = false,
    example = null;
  for (let j = 0; j < fleet.length; j++) {
    if (i === j || !fleet[j]) continue;
    const [x, y, r, b] = bounds(j, fleet[j]);
    // On a grid of axis-aligned ships the maximum axis gap is the
    // minimum Chebyshev distance between any two occupied squares.
    const gap = Math.max(left - r, x - right, top - b, y - bottom);
    if (gap <= 0) return '舰船重叠';
    if (gap !== 1) continue;
    adjacent = true;
    if (explain) {
      // Project the two intervals onto one another to identify the
      // nearest occupied pair. Prefer a shared edge over a corner.
      const a = { x: Math.max(left, Math.min(right, x)), y: Math.max(top, Math.min(bottom, y)) };
      const c = { x: Math.max(x, Math.min(r, left)), y: Math.max(y, Math.min(b, top)) };
      const diagonal = a.x !== c.x && a.y !== c.y;
      if (!example || !diagonal) example = { a, c, diagonal };
    }
  }
  if (example) {
    const { a, c, diagonal } = example;
    return coordinate(a) + (diagonal ? ' 斜贴 ' : ' 紧贴 ') + coordinate(c) + '，需空一格';
  }
  return adjacent ? '舰间需空一格' : '';
}

export function valid(fleet) {
  return (
    Array.isArray(fleet) &&
    fleet.length === SHIPS.length &&
    SHIPS.every((_, i) => {
      const p = fleet[i];
      return p && typeof p.vertical === 'boolean' && !conflict(fleet, i, p);
    })
  );
}

// Rotation may slide inward at the shore only. An adjacent ship must
// never push the selected ship to a surprising new square.
export function rotationCandidate(fleet, i) {
  const p = fleet[i];
  if (!p) return null;
  const length = SHIPS[i].length,
    mid = Math.floor((length - 1) / 2);
  const pivot = cells(i, p)[mid];
  const start = (v) => Math.min(SIZE - length, Math.max(0, v - mid));
  return {
    x: p.vertical ? start(pivot.x) : pivot.x,
    y: p.vertical ? pivot.y : start(pivot.y),
    vertical: !p.vertical,
  };
}
export function rotated(fleet, i) {
  const pose = rotationCandidate(fleet, i);
  return pose && !conflict(fleet, i, pose) ? pose : null;
}

// Each of a ship's two orientations has the same number of legal starts.
// Draw five independent poses, rejecting the entire set on any conflict.
const slots = SHIPS.map(({ length }) => {
  const poses = [];
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x <= SIZE - length; x++) {
      poses.push({ x, y, vertical: false }, { x: y, y: x, vertical: true });
    }
  return poses;
});
export function randomFleet(random = Math.random) {
  for (let pass = 0; pass < 4096; pass++) {
    const fleet = slots.map((options) => options[Math.floor(random() * options.length)]);
    if (valid(fleet)) return fleet.map((p) => ({ ...p }));
  }
  // A stuck random source must not hang the page.
  return initialFleet();
}
