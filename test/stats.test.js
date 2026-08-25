const test = require('node:test');
const assert = require('node:assert/strict');
const { computeStats } = require('../scripts/stats');

test('computeStats returns null when nothing has been evaluated yet', () => {
  assert.equal(computeStats([]), null);
  assert.equal(computeStats([{ outcome: null }]), null);
});

test('computeStats aggregates hit rate and average return', () => {
  const log = [
    { outcome: { returnPct: 10, hit: true } },
    { outcome: { returnPct: -4, hit: false } },
    { outcome: null },
  ];
  const stats = computeStats(log);
  assert.equal(stats.total, 2);
  assert.equal(stats.hits, 1);
  assert.equal(stats.hitRate, 50);
  assert.equal(stats.avgReturnPct, 3);
});
