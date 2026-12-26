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
test('density follows lines of hits, even alongside a wreck', () => {
  const intel = fresh();
  intel.marks[44] = HIT;
  intel.marks[45] = HIT;
  intel.marks[43] = MISS;
  intel.marks[36] = intel.marks[37] = SUNK;
  intel.wrecks[4] = { x: 6, y: 3, vertical: false };
  assert.deepEqual(chooseTarget(intel, 'hard'), point(46));
  assert.equal(density(intel)[44], 0);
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
