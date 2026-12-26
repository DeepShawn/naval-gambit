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
    { x: 3, y: 5, vertical: false },
    { x: 1, y: 6, vertical: true },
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

export function conflict(fleet, i, pose) {
  const line = cells(i, pose);
  if (!line.every(inside)) return '超出海域';
  if (line.some((c) => occupant(fleet, c, i) >= 0)) return '舰船重叠';
  return '';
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
  // Choose from legal placements, so even a constant random source terminates.
  for (let i = 0; i < SHIPS.length; i++) {
    const options = [];
    for (const vertical of [false, true]) {
      for (let y = 0; y < SIZE; y++) {
        for (let x = 0; x < SIZE; x++) {
          const pose = { x, y, vertical };
          if (!conflict(fleet, i, pose)) options.push(pose);
        }
      }
    }
    fleet.push(options[Math.floor(random() * options.length)]);
  }
  return fleet;
}
