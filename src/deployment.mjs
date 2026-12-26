import { SHIPS, valid, cells } from './rules.mjs';

// Shared by the 3D sea and the chart. The Z axis points towards the observer.
export const CELL = 10;
export const HELM = { x: 0, y: 22, z: 27.4 };
export function seaPoint({ x, y }, enemy = false) {
  return { x: CELL * (x - 4.5), z: CELL * y - (enemy ? 405 : 105) };
}
const beam = [9, 7, 5.5, 4, 4],
  height = [10, 11, 9, 5, 7];
export function station(i, pose, enemy = false) {
  if (!pose) return null;
  const squares = cells(i, pose);
  const a = seaPoint(squares[0], enemy),
    b = seaPoint(squares.at(-1), enemy);
  return {
    x: (a.x + b.x) / 2,
    z: (a.z + b.z) / 2,
    yaw: pose.vertical ? Math.PI / 2 : 0,
    length: SHIPS[i].length * CELL - 2,
    width: beam[i],
    height: height[i],
  };
}

// Only a validated, confirmed solo layout goes into this independent slot.
// Never restore an automatic draft, an opponent, or a hotseat layout.
const slot = 'naval-gambit:formation:v1';
export function lastFleet(store) {
  try {
    const fleet = JSON.parse((store ?? window.localStorage).getItem(slot));
    if (valid(fleet)) return fleet.map(({ x, y, vertical }) => ({ x, y, vertical }));
  } catch {}
  return null;
}
export function rememberFleet(fleet, store) {
  if (!valid(fleet)) return false;
  try {
    (store ?? window.localStorage).setItem(
      slot,
      JSON.stringify(fleet.map(({ x, y, vertical }) => ({ x, y, vertical })))
    );
    return true;
  } catch {
    return false;
  }
}
