import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seaPoint, station, lastFleet, rememberFleet, CELL } from '../src/deployment.mjs';
import { emptyFleet, initialFleet, SHIPS, conflict, rotated, randomFleet, valid, cells } from '../src/rules.mjs';

test('section 3.2: both seas have the same orientation and correct world coordinates', () => {
  for (const [x, y, X, Z] of [
    [0, 0, -45, -105],
    [9, 0, 45, -105],
    [0, 9, -45, -15],
    [9, 9, 45, -15],
    [1, 6, -35, -45],
  ]) {
    assert.deepEqual(seaPoint({ x, y }), { x: X, z: Z });
    assert.deepEqual(seaPoint({ x, y }, true), { x: X, z: Z - 300 });
  }
});
test('a stationed hull covers only the assigned squares, in both orientations', () => {
  assert.equal(CELL, 10);
  for (const [i, s] of SHIPS.entries()) {
    assert.equal(station(i, null), null);
    for (const vertical of [false, true]) {
      for (let y = 0; y < 10; y++)
        for (let x = 0; x < 10; x++) {
          const pose = { x, y, vertical };
          if (conflict([], i, pose)) continue;
          const a = station(i, pose),
            b = station(i, pose, true);
          assert.equal(a.length, 10 * s.length - 2);
          assert.equal(a.yaw, vertical ? Math.PI / 2 : 0);
          assert.ok(a.width <= 9);
          assert.deepEqual(b, { ...a, z: a.z - 300 });
          cells(i, pose).forEach((c, j) => {
            const d = (j - (s.length - 1) / 2) * 10;
            assert.deepEqual(seaPoint(c), { x: a.x + (vertical ? 0 : d), z: a.z + (vertical ? d : 0) });
          });
        }
    }
  }
});
test('empty or partial layouts cannot start, edge rotations clamp without evading a conflict', () => {
  const dock = emptyFleet();
  assert.equal(dock.length, 5);
  assert.equal(valid(dock), false);
  assert.equal(rotated(dock, 1), null);
  assert.equal(conflict(dock, 0, { x: 5, y: 0, vertical: false }), '');
  assert.equal(conflict(dock, 0, { x: 6, y: 0, vertical: false }), '超出海域');
  assert.equal(conflict(dock, 4, { x: 0, y: 9, vertical: true }), '超出海域');
  dock[0] = { x: 5, y: 9, vertical: false };
  assert.deepEqual(rotated(dock, 0), { x: 7, y: 5, vertical: true });
  dock[0] = { x: 2, y: 5, vertical: false };
  dock[4] = { x: 4, y: 2, vertical: false };
  assert.equal(rotated(dock, 0), null);
  assert.equal(valid(dock), false);
});
test('random placement independently draws all five positions and retries a whole invalid set', () => {
  const values = Array(5).fill(0);
  const expected = initialFleet();
  for (const [i, { x, y, vertical }] of expected.entries()) {
    const starts = 11 - SHIPS[i].length;
    const index = ((vertical ? x : y) * starts + (vertical ? y : x)) * 2 + Number(vertical);
    values.push((index + 0.5) / (20 * starts));
  }
  let n = 0;
  assert.deepEqual(
    randomFleet(() => values[n++]),
    expected
  );
  assert.equal(n, 10);
  let seed = 313;
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  for (let i = 0; i < 50; i++) assert.ok(valid(randomFleet(rand)));
});
test('remember only complete layouts, reject malformed, invalid, or unavailable storage', () => {
  const store = {
    getItem() {
      return this.payload;
    },
    setItem(k, v) {
      this.payload = v;
    },
  };
  assert.equal(lastFleet(store), null);
  assert.equal(rememberFleet(initialFleet(), store), true);
  assert.equal(rememberFleet(emptyFleet(), store), false);
  const loaded = lastFleet(store);
  assert.deepEqual(loaded, initialFleet());
  loaded[0].x = 2;
  assert.ok(valid(lastFleet(store)));
  for (const payload of ['bad', 'null', '{}', '[1,2,3]', JSON.stringify(loaded)]) {
    store.payload = payload;
    assert.equal(lastFleet(store), null);
  }
  const blocked = {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('blocked');
    },
  };
  assert.equal(lastFleet(blocked), null);
  assert.equal(rememberFleet(initialFleet(), blocked), false);
});
