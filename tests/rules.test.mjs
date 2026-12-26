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

test('touching is legal, overlaps and overflow are not', () => {
  const f = initialFleet();
  const horizontal = (x, y) => ({ x, y, vertical: false });
  assert.equal(conflict(f, 0, horizontal(2, 2)), '');
  assert.equal(conflict(f, 0, horizontal(3, 2)), '舰船重叠');
  assert.equal(conflict(f, 0, horizontal(6, 0)), '超出海域');
  assert.equal(conflict(f, 0, horizontal(-1, 0)), '超出海域');
  assert.ok(conflict(f, 2, { x: 0, y: 8, vertical: true }));
  assert.ok(!valid(f.slice(0, 4)));
});

test('rotation can fit along edges, but cannot pass through another ship', () => {
  const f = initialFleet();
  f[0] = { x: 0, y: 0, vertical: false };
  assert.deepEqual(rotated(f, 0), { x: 2, y: 0, vertical: true });
  f[4] = { x: 2, y: 1, vertical: false };
  assert.ok(valid(f));
  assert.equal(rotated(f, 0), null);
  assert.deepEqual(f[0], { x: 0, y: 0, vertical: false });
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
