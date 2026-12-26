import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SHIPS,
  cells,
  coordinate,
  conflict,
  extent,
  initialFleet,
  occupant,
  perimeter,
  randomFleet,
  rotated,
  valid,
} from '../src/rules.mjs';

test('10 × 10 chart and conventional fleet', () => {
  assert.equal(coordinate({ x: 9, y: 9 }), 'J10');
  assert.equal(coordinate({ x: 10, y: 9 }), '—');
  assert.deepEqual(
    SHIPS.map((s) => s.length),
    [5, 4, 3, 3, 2]
  );
  const fleet = initialFleet();
  assert.ok(valid(fleet));
  assert.equal(extent(0, fleet[0]), 'B3 – F3');
  assert.equal(occupant(fleet, { x: 7, y: 4 }), 1);
  assert.equal(occupant(fleet, { x: 5, y: 2 }), 0);
  assert.equal(occupant(fleet, { x: 6, y: 2 }), -1);
});

test('ships cannot overlap, touch on an edge or corner, or leave the sea', () => {
  const f = initialFleet();
  const horizontal = (x, y) => ({ x, y, vertical: false });
  assert.equal(conflict(f, 0, horizontal(2, 2)), '舰间需空一格');
  assert.equal(conflict(f, 0, horizontal(2, 0)), '舰间需空一格');
  assert.equal(conflict(f, 0, horizontal(1, 0)), '');
  assert.equal(conflict(f, 0, horizontal(0, 0)), '');
  assert.equal(conflict(f, 0, horizontal(3, 2)), '舰船重叠');
  assert.equal(conflict(f, 0, horizontal(6, 0)), '超出海域');
  assert.equal(conflict(f, 0, horizontal(-1, 0)), '超出海域');
  assert.ok(conflict(f, 2, { x: 0, y: 8, vertical: true }));
  assert.ok(!valid(f.slice(0, 4)));
});

test('rotation can fit along edges, but cannot pass through another ship', () => {
  const f = initialFleet();
  f[0] = { x: 1, y: 0, vertical: false };
  assert.deepEqual(rotated(f, 0), { x: 3, y: 0, vertical: true });
  f[4] = { x: 4, y: 2, vertical: false };
  assert.ok(valid(f));
  assert.equal(rotated(f, 0), null);
  assert.deepEqual(f[0], { x: 1, y: 0, vertical: false });
});

test('perimeter respects corners, parallel and perpendicular neighbours and a shared free gap', () => {
  const edge = [{ x: 0, y: 0, vertical: false }];
  assert.deepEqual(perimeter(cells(0, edge[0])).map(coordinate).sort(), ['A2', 'B2', 'C2', 'D2', 'E2', 'F1', 'F2']);
  for (const vertical of [true, false]) {
    for (const x of [0, 2, 4, 5]) {
      assert.equal(conflict(edge, 4, { x, y: 1, vertical }), '舰间需空一格');
      assert.equal(conflict(edge, 4, { x, y: 2, vertical }), '');
    }
  }
  const f = initialFleet();
  f.forEach((_, i) => {
    for (const vertical of [true, false])
      for (let x = 0; x < 10; x++)
        for (let y = 0; y < 10; y++) {
          const p = { x, y, vertical };
          const legal = cells(i, p).every(
            (a) =>
              a.x < 10 &&
              a.y < 10 &&
              f.every(
                (other, j) =>
                  i === j || cells(j, other).every((b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) > 1)
              )
          );
          assert.equal(!conflict(f, i, p), legal);
        }
  });
});
test('random placement and repeated rotations keep 17 distinct squares', () => {
  assert.ok(valid(randomFleet(() => 0)));
  for (let k = 0; k < 200; k++) {
    const f = randomFleet();
    assert.ok(valid(f));
    for (let i = 0; i < f.length; i++) {
      f[i] = rotated(f, i) ?? f[i];
      assert.ok(valid(f));
    }
    assert.equal(new Set(f.flatMap((p, i) => cells(i, p).map(coordinate))).size, 17);
  }
});

test('placement feedback locates an actual pair of touching cells', () => {
  const f = initialFleet();
  const place = (x, y) => conflict(f, 0, { x, y, vertical: false }, true);
  assert.equal(place(2, 2), 'G3 紧贴 H3，需空一格');
  assert.equal(place(2, 0), 'G1 斜贴 H2，需空一格');
  assert.equal(place(3, 1), '舰船重叠');
  assert.equal(place(1, 0), '');
  assert.equal(place(9, 9), '超出海域');
});
