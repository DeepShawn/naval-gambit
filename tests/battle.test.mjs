import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initialFleet, cells, randomFleet, SHIPS } from '../src/rules.mjs';
import { Battle, key, point, OPEN, MISS, HIT, SUNK } from '../src/battle.mjs';
import { chooseTarget } from '../src/ai.mjs';
test('a hit passes the turn, a repeated shot or invalid turn does not', () => {
  const b = new Battle(initialFleet(), initialFleet());
  const a = { x: 1, y: 2 },
    c = { x: 0, y: 9 };
  assert.equal(b.shoot(1, a), null);
  assert.equal(b.shoot(0, { x: -1, y: 1 }), null);
  assert.deepEqual(b.shoot(0, a), { side: 0, cell: a, hit: true, sunk: null, winner: null });
  assert.equal(b.turn, 1);
  assert.equal(b.shoot(0, c), null);
  assert.equal(b.shoot(1, c).hit, false);
  assert.equal(b.report(0).marks[key(c)], MISS);
  assert.equal(b.shoot(0, a), null);
  assert.equal(b.turn, 0);
  assert.equal(b.moves, 2);
  assert.ok(b.canShoot(0, c));
});
test('two distinct hidden fleets with the same visible hits give the same report', () => {
  const first = initialFleet(),
    second = initialFleet();
  second[0] = { x: 1, y: 0, vertical: true };
  second[3] = { x: 1, y: 6, vertical: true };
  const a = new Battle(first, first),
    b = new Battle(first, second);
  const cell = { x: 1, y: 2 };
  assert.deepEqual(a.shoot(0, cell), b.shoot(0, cell));
  const intel = a.report(1);
  assert.deepEqual(intel, b.report(1));
  assert.equal(intel.marks[key(cell)], HIT);
  assert.ok(!intel.wrecks.some(Boolean));
  intel.marks.fill(SUNK);
  assert.equal(a.report(1).marks[0], OPEN);
});
test('only the last segment sinks each ship, last wreck wins, game then freezes', () => {
  const f = initialFleet(),
    b = new Battle(f, f);
  let k = 0;
  f.forEach((pose, i) => {
    const line = cells(i, pose);
    line.forEach((c, j) => {
      const s = b.shoot(0, c);
      const last = j === line.length - 1;
      assert.equal(s.sunk, last ? i : null);
      if (last) {
        assert.deepEqual(b.report(1).wrecks[i], pose);
        for (const p of line) assert.equal(b.report(1).marks[key(p)], SUNK);
      }
      if (k !== 16) assert.ok(b.shoot(1, point(k)));
      k++;
    });
  });
  assert.equal(b.winner, 0);
  assert.equal(b.report(1).remaining, 0);
  assert.equal(b.moves, 33);
  assert.equal(b.shoot(0, point(99)), null);
  assert.equal(b.shoot(1, point(99)), null);
});
test('random players can finish legal games without any repeated shot', () => {
  for (let i = 0; i < 30; i++) {
    const b = new Battle(randomFleet(), randomFleet());
    while (b.winner === null) {
      const s = b.turn;
      const cell = chooseTarget(b.report(1 - s));
      assert.ok(b.shoot(s, cell));
      assert.ok(b.moves <= 199);
    }
    assert.equal(
      b.report(1 - b.winner).hits,
      SHIPS.reduce((a, s) => a + s.length, 0)
    );
  }
});

test('both sides reject contact but shots near a wreck remain legal', () => {
  const invalid = initialFleet();
  invalid[0] = { x: 2, y: 0, vertical: false };
  assert.throws(() => new Battle(invalid, initialFleet()));
  assert.throws(() => new Battle(initialFleet(), invalid));
  const b = new Battle(initialFleet(), initialFleet());
  b.shoot(0, point(86));
  b.shoot(1, point(0));
  assert.equal(b.shoot(0, point(87)).sunk, 4);
  b.shoot(1, point(1));
  assert.equal(b.report(1).marks[75], OPEN);
  assert.equal(b.shoot(0, point(75)).hit, false);
});
