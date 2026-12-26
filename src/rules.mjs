// Coordinates use a zero-based column and row. Only the UI formats them as A1–J10.
export const SIZE = 10;
export const SHIPS = [
  { id: 'carrier', name: '航空母舰', length: 5 },
  { id: 'battleship', name: '战列舰', length: 4 },
  { id: 'cruiser', name: '巡洋舰', length: 3 },
  { id: 'submarine', name: '潜艇', length: 3 },
  { id: 'destroyer', name: '驱逐舰', length: 2 },
];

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
    fleet.length === SHIPS.length &&
    SHIPS.every((_, i) => {
      const p = fleet[i];
      return p && typeof p.vertical === 'boolean' && !conflict(fleet, i, p);
    })
  );
}

// Pivot near the middle, sliding along the new axis if a shore or ship blocks one end.
// The old pivot must always stay occupied. A failed rotation never mutates the fleet.
export function rotated(fleet, i) {
  const p = fleet[i],
    mid = Math.floor((SHIPS[i].length - 1) / 2);
  const pivot = cells(i, p)[mid];
  const offsets = cells(i, p)
    .map((_, k) => k)
    .sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid));
  for (const offset of offsets) {
    const candidate = {
      x: pivot.x - (p.vertical ? offset : 0),
      y: pivot.y - (p.vertical ? 0 : offset),
      vertical: !p.vertical,
    };
    if (!conflict(fleet, i, candidate)) return candidate;
  }
  return null;
}

export function randomFleet(random = Math.random) {
  const fleet = [];
  function place(i) {
    if (i === SHIPS.length) return true;
    const options = [];
    for (const vertical of [false, true])
      for (let y = 0; y < SIZE; y++)
        for (let x = 0; x < SIZE; x++) {
          const pose = { x, y, vertical };
          if (!conflict(fleet, i, pose)) options.push(pose);
        }
    // Draw without replacement, backing up if a later ship cannot fit.
    while (options.length) {
      const n = Math.floor(random() * options.length);
      fleet.push(options.splice(n, 1)[0]);
      if (place(i + 1)) return true;
      fleet.pop();
    }
    return false;
  }
  if (!place(0)) throw new Error('无法完成布阵');
  return fleet;
}
