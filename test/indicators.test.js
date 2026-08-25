const test = require('node:test');
const assert = require('node:assert/strict');
const { sma, rsi, pctChange, momentum } = require('../server/indicators');

test('sma computes simple moving average', () => {
  assert.equal(sma([1, 2, 3, 4, 5], 5), 3);
  assert.equal(sma([10, 20, 30], 2), 25);
  assert.equal(sma([1, 2], 5), null);
});

test('pctChange computes percent change', () => {
  assert.equal(pctChange(110, 100), 10);
  assert.equal(pctChange(90, 100), -10);
  assert.equal(pctChange(100, 0), null);
  assert.equal(pctChange(100, null), null);
});

test('rsi returns 100 when there are no losses', () => {
  const closes = Array.from({ length: 20 }, (_, i) => 100 + i);
  assert.equal(rsi(closes, 14), 100);
});

test('rsi returns null with insufficient data', () => {
  assert.equal(rsi([1, 2, 3], 14), null);
});

test('momentum computes change over N periods', () => {
  const closes = [100, 101, 102, 103, 104, 110];
  assert.equal(Math.round(momentum(closes, 5)), 10);
  assert.equal(momentum([1, 2], 5), null);
});
