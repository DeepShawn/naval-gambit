import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initialFleet, randomFleet } from '../src/rules.mjs';
import { Battle, key, point, OPEN, MISS, HIT, SUNK } from '../src/battle.mjs';
import { chooseTarget, density } from '../src/ai.mjs';
const fresh = () => new Battle(initialFleet(), initialFleet()).report(0);

test('ordinary search ignores sunk ships and never wraps across rows', () => {
  const intel = fresh();
  intel.marks[9] = HIT;
  intel.marks[20] = SUNK;
  intel.marks[8] = MISS;
  assert.deepEqual(
    chooseTarget(intel, 'normal', () => 0),
    point(19)
  );
  assert.deepEqual(
    chooseTarget(intel, 'easy', () => 0),
    point(0)
  );
  intel.marks[9] = SUNK;
  assert.deepEqual(
    chooseTarget(intel, 'normal', () => 0),
    point(0)
  );
});
test('density follows lines of hits and respects the perimeter of wrecks', () => {
  const intel = fresh();
  intel.marks[44] = HIT;
  intel.marks[45] = HIT;
  intel.marks[43] = MISS;
  intel.marks[26] = intel.marks[27] = SUNK;
  intel.wrecks[4] = { x: 6, y: 2, vertical: false };
  assert.deepEqual(chooseTarget(intel, 'hard'), point(46));
  const scores = density(intel);
  for (const k of [44, 45, 15, 16, 17, 18, 25, 28, 35, 36, 37, 38, 53, 54, 55, 56]) assert.equal(scores[k], 0);
});
test('a short slot becomes impossible when the destroyer sinks', () => {
  const intel = fresh();
  for (const k of [2, 10, 11]) intel.marks[k] = MISS;
  assert.ok(density(intel)[0] > 0);
  intel.wrecks[4] = { x: 7, y: 8, vertical: true };
  intel.marks[87] = intel.marks[97] = SUNK;
  assert.equal(density(intel)[0], 0);
});
test('all strategies work with only public marks and wrecks, including a full board', () => {
  for (const difficulty of ['easy', 'normal', 'hard']) {
    const { marks, wrecks } = fresh();
    const publicOnly = new Proxy(
      { marks, wrecks },
      {
        get(o, k) {
          assert.ok(Object.hasOwn(o, k));
          return o[k];
        },
      }
    );
    for (let i = 0; i < 100; i++) {
      const k = key(chooseTarget(publicOnly, difficulty));
      assert.equal(marks[k], OPEN);
      marks[k] = MISS;
    }
    assert.equal(chooseTarget(publicOnly, difficulty), null);
  }
});
test('strategies can complete entire matches on repeatable boards', () => {
  let seed = 91452;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (const difficulty of ['easy', 'normal', 'hard']) {
    for (let i = 0; i < 16; i++) {
      const b = new Battle(randomFleet(random), randomFleet(random));
      while (b.winner === null) {
        const s = b.turn;
        assert.ok(b.shoot(s, chooseTarget(b.report(1 - s), difficulty, random)));
        assert.ok(b.moves <= 199);
      }
      assert.equal(b.report(1 - b.winner).hits, 17);
    }
  }
});

test('normal and hard leave all cells around a sunken ship untouched', () => {
  const report = fresh();
  report.marks[0] = report.marks[1] = SUNK;
  report.wrecks[4] = { x: 0, y: 0, vertical: false };
  report.marks[3] = HIT;
  for (const level of ['normal', 'hard']) {
    for (const r of [0, 0.1, 0.5, 0.99])
      assert.ok(![2, 10, 11, 12, 14].includes(key(chooseTarget(report, level, () => r))));
  }
});
