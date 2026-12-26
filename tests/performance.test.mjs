import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FrameBudget } from '../src/performance.mjs';
test('drop rendering cost on slow frames, ignore tab stalls and slowly recover', () => {
  const budget = new FrameBudget();
  const ratio = () => budget.ratio(1194, 834, 2);
  const frames = (n, dt) => {
    for (let i = 0; i < n; i++) budget.sample(dt);
  };
  const original = ratio();
  frames(30, 2000);
  assert.equal(budget.quality, 2);
  frames(52, 33);
  assert.equal(budget.quality, 1);
  assert.ok(ratio() < original);
  frames(53, 33);
  assert.equal(budget.quality, 0);
  frames(60, 16.67);
  assert.equal(budget.quality, 0);
  frames(1200, 16.67);
  assert.equal(budget.quality, 2);
  assert.equal(ratio(), original);
});
