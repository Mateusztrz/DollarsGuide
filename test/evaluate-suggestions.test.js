const test = require('node:test');
const assert = require('node:assert/strict');
const { evaluateEntry } = require('../scripts/evaluate-suggestions');

function bar(date, close) {
  return { date, open: close, high: close, low: close, close, volume: 1000 };
}

test('evaluateEntry computes return once enough sessions have passed', () => {
  const history = [
    bar('2026-08-20', 100),
    bar('2026-08-21', 101),
    bar('2026-08-22', 102),
    bar('2026-08-23', 103),
    bar('2026-08-24', 104),
    bar('2026-08-25', 110),
  ];
  const entry = { date: '2026-08-20', priceAtSuggestion: 100 };
  const outcome = evaluateEntry(entry, history, 5);
  assert.ok(outcome);
  assert.equal(outcome.evaluatedDate, '2026-08-25');
  assert.equal(outcome.priceAfter, 110);
  assert.equal(outcome.returnPct, 10);
  assert.equal(outcome.hit, true);
});

test('evaluateEntry returns null when not enough sessions have passed yet', () => {
  const history = [bar('2026-08-20', 100), bar('2026-08-21', 101)];
  const entry = { date: '2026-08-20', priceAtSuggestion: 100 };
  assert.equal(evaluateEntry(entry, history, 5), null);
});

test('evaluateEntry returns null when the suggestion date is not in the history window', () => {
  const history = [bar('2026-08-21', 101), bar('2026-08-22', 102)];
  const entry = { date: '2026-08-01', priceAtSuggestion: 100 };
  assert.equal(evaluateEntry(entry, history, 5), null);
});

test('evaluateEntry marks a loss as not a hit', () => {
  const history = [bar('2026-08-20', 100), bar('2026-08-21', 90)];
  const entry = { date: '2026-08-20', priceAtSuggestion: 100 };
  const outcome = evaluateEntry(entry, history, 1);
  assert.equal(outcome.returnPct, -10);
  assert.equal(outcome.hit, false);
});
